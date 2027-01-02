import { describe, expect, it } from "vitest";
import { BATTLE_TOWER, BOSS_POWERS, adminFirst, bossDef, isPlayable, menuBosses, mulberry32, type BossPowerState, type BossState, type BrambleState, type Settings } from "@chessroyale/core";
import {
  BRAMBLE_BEATS,
  MatchRunner,
  applyMove,
  bossRules,
  bossTurnHoldMs,
  bossTurnShowMs,
  bossShowMs,
  combAnswer,
  combCells,
  combEaten,
  combExpected,
  combJudged,
  combNow,
  combRanked,
  combSafeMoves,
  combStays,
  combSprung,
  honeyDueAt,
  honeyLands,
  honeyShape,
  jobEscapes,
  jobRanked,
  legalMoves,
  materialOf,
  pieceAt,
  powerMomentMs,
  powerTurn,
  sideToMove,
  type EngineLike,
} from "../src/index.ts";
import { brambleBattle } from "../src/bosses/bramble.ts";
import type { Battle } from "../src/bosses/base.ts";
import { KIT_OPENING, crowdPick, fakeEngine, kitSettings } from "./boss-kit-lib.ts";

/**
 * Bramble (bosses/bramble.ts; docs/decisions/2026-12-27-bramble-rules.md): his honey bubbles (by the battle's clock, popping or
 * landing at the end of his turn, no message saying which; docs/decisions/2026-12-30-bramble-bubbles.md) and his honeycomb (laid at the start of his turn, the first piece of the
 * crowd's to move onto it sealed and eaten), and how the judge, the bots, the hints and the God King count it.
 */

const S = BOSS_POWERS.bramble;
/** His sweep, with its banner's time before it. */
const COMB_MS = powerMomentMs([{ kind: "comb" }]);
const LIGHT = combCells({ color: "light", wiped: [] });
const DARK = combCells({ color: "dark", wiped: [] });

/** A Bramble battle on its own clock, the crowd White unless `side` says. */
function battle(opts: { seed?: number; test?: string; side?: "w" | "b"; engine?: EngineLike; patch?: Partial<Settings> } = {}) {
  let t = 100_000;
  const settings = kitSettings({ boss: "bramble", test: opts.test ?? "", maxMoves: 60 }, opts.patch);
  const r = new MatchRunner({ settings, rng: mulberry32(opts.seed ?? 3), engines: [opts.engine ?? fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: opts.side ?? "w", clock: () => t });
  return { r, tick: (ms: number) => void (t += ms) };
}
const fenOf = (r: MatchRunner) => r.boards.get(r.state.boards[0]!)!.fen;
const his = (r: MatchRunner) => r.boss!.powers!.bramble!;
const kinds = (r: MatchRunner) => r.boss!.powers!.events.map((e) => e.kind).filter((k) => /^(comb|honey)/.test(k));

/** Puts the battle on a position of our own, with his state (and his powers) patched. */
function onPosition(r: MatchRunner, fen: string, bramble: Partial<BrambleState> = {}, powers: Partial<BossPowerState> = {}) {
  const id = r.state.boards[0]!;
  const board = r.boards.get(id)!;
  r.boards.set(id, { ...board, fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== board.history.length), { ply: board.history.length, fen }] });
  const boss = r.state.boss!;
  r.state = { ...r.state, boss: { ...boss, powers: { ...boss.powers!, material: materialOf(fen, boss.crowdSide === "w" ? "b" : "w"), ...powers, bramble: { ...boss.powers!.bramble!, ...bramble } } } };
}
/** The comb down, laid as the battle stands. */
const combOn = (color: "light" | "dark", left: number = S.combTurns) => ({ comb: { color, at: 0, left, wiped: [] } });
async function crowd(r: MatchRunner, move?: string) {
  r.deal();
  const fen = fenOf(r);
  const allowed = r.crowdAllowed() ?? legalMoves(fen);
  const m = move ?? crowdPick(fen, allowed, mulberry32(fen.length * 31 + allowed.length));
  expect(allowed, `${m} in ${fen}`).toContain(m);
  await r.score(new Map([["h0", { move: m, thinkMs: 1000 }]]));
  return m;
}
const anyMove = (r: MatchRunner) => (r.bossAllowed() ?? legalMoves(fenOf(r)))[0]!;

describe("Bramble on the roster", () => {
  it("has his two powers, his kit and his rules, is met by everyone, and is one of the bosses that add pieces", () => {
    const def = bossDef("bramble")!;
    expect(def).toMatchObject({ name: "Bramble", kit: "Bramble", powers: { passive: "honey", ultimate: "honeycomb" } });
    expect(isPlayable(def)).toBe(true);
    expect(adminFirst(def)).toBe(false);
    for (const admin of [false, true]) for (const raid of [false, true]) expect(menuBosses({ admin, raid }).filter((b) => b.id === "bramble")).toHaveLength(1);
    expect(bossRules({ id: "bramble" })?.id).toBe("bramble");
    expect(BATTLE_TOWER.addsPieces).toContain("bramble");
  });
});

describe("his honey bubbles", () => {
  /** A secret of his that does as asked. */
  const secretFor = (want: (st: { secret: number; sent: number; landed: number; queens: true }) => boolean, sent = 0, landed = 0) =>
    Array.from({ length: 500 }, (_, i) => i).find((secret) => want({ secret, sent, landed, queens: true }))!;
  /** The shapes of a battle's first `n` bubbles, and the numbers (from 1) of those that landed; `room`: whether bubble `k` would find a square. */
  const played = (secret: number, n: number, room: (k: number) => boolean = () => true) => {
    const shapes: string[] = [];
    const landed: number[] = [];
    for (let sent = 0; sent < n; sent++) {
      const st = { secret, sent, landed: landed.length, queens: true as const };
      shapes.push(honeyShape(st));
      if (honeyLands(st) && room(sent + 1)) landed.push(sent + 1);
    }
    return { shapes, landed };
  };

  it("the first after a minute of battle time, then one every 90 seconds, asked for at his next turn, gone at its end; several waiting go one a turn", async () => {
    expect([0, 1, 2, 3].map((n) => honeyDueAt(5000, n) - 5000)).toEqual([60_000, 150_000, 240_000, 330_000]);
    const b = battle({ seed: 5 });
    // (His first bubble is the one to land: a pawn. With no answer it pops.)
    onPosition(b.r, fenOf(b.r), { secret: secretFor((st) => honeyLands(st)) });
    await crowd(b.r);
    expect(b.r.balloonAsk()).toBeNull();
    b.r.applyBossMove(anyMove(b.r));
    b.tick(S.honeyFirstSec * 1000 - 1);
    await crowd(b.r);
    expect(b.r.balloonAsk()).toBeNull();
    b.r.applyBossMove(anyMove(b.r));
    b.tick(1);
    await crowd(b.r);
    const ask = b.r.balloonAsk();
    expect(ask).toMatchObject({ shape: "p", blocks: [] });
    // (Decided once a turn: asked again, the same.)
    expect(b.r.balloonAsk()).toEqual(ask);
    b.r.applyBossMove(anyMove(b.r));
    expect(his(b.r)).toMatchObject({ sent: 1, landed: 0, last: { shape: "p", square: null } });
    expect(kinds(b.r)).toEqual(["honeyPop"]);
    await crowd(b.r);
    expect(b.r.balloonAsk()).toBeNull();
    b.r.applyBossMove(anyMove(b.r));
    b.tick(2 * S.honeyEverySec * 1000);
    for (const sent of [2, 3, 3]) {
      await crowd(b.r);
      b.r.balloonAsk();
      b.r.applyBossMove(anyMove(b.r));
      expect(his(b.r).sent).toBe(sent);
    }
  });

  it("one pawn lands from his first four bubbles, each as likely, one more from the 11th to 13th, and never a third", () => {
    const N = 12_000;
    const [first, second]: Record<number, number>[] = [{}, {}];
    for (let i = 0; i < N; i++) {
      const { shapes, landed } = played(i * 7919, 40);
      expect(landed).toHaveLength(2);
      expect(landed.map((k) => shapes[k - 1])).toEqual(["p", "p"]);
      first![landed[0]!] = (first![landed[0]!] ?? 0) + 1;
      second![landed[1]!] = (second![landed[1]!] ?? 0) + 1;
    }
    expect(Object.keys(first!).map(Number)).toEqual([1, 2, 3, 4]);
    expect(Object.keys(second!).map(Number)).toEqual([11, 12, 13]);
    for (const n of Object.values(first!)) expect(Math.abs(n / N - 1 / 4)).toBeLessThan(0.02);
    for (const n of Object.values(second!)) expect(Math.abs(n / N - 1 / 3)).toBeLessThan(0.02);
  });

  it("with no square for it, every second bubble is a pawn that tries again, rooks and queens between them, and one lands soon after a square opens", () => {
    const between: Record<string, number> = {};
    for (let i = 0; i < 600; i++) {
      const secret = i * 7919;
      const pick = played(secret, 4).landed[0]!;
      const { shapes, landed } = played(secret, 40, () => false);
      expect(landed).toEqual([]);
      shapes.slice(pick - 1).forEach((k, n) => (n % 2 ? (between[k] = (between[k] ?? 0) + 1) : expect(k).toBe("p")));
      // (Room from the 7th on: the 7th or 8th lands.)
      const first = played(secret, 40, (k) => k >= 7);
      expect([7, 8]).toContain(first.landed[0]);
      expect(first.landed).toHaveLength(2);
      // (From the 12th on: both, one after the other, and never a third.)
      const late = played(secret, 40, (k) => k >= 12).landed;
      expect(late).toHaveLength(2);
      expect([12, 13]).toContain(late[0]);
      expect(late[1]! - late[0]!).toBeLessThanOrEqual(2);
    }
    const all = Object.values(between).reduce((x, y) => x + y, 0);
    for (const k of ["p", "n", "b", "r", "q"] as const) expect(Math.abs((100 * between[k]!) / all - S.honeyOdds[k]), k).toBeLessThan(2);
  });

  it("a bubble that pops is a pawn, knight, bishop, rook or queen by honeyOdds, from his secret alone; a queen or a rook always pops", () => {
    const N = 40_000;
    const count: Record<string, number> = {};
    for (let i = 0; i < N; i++) {
      const k = honeyShape({ secret: i * 104729, sent: 4 + (i % 6), landed: 1, queens: true });
      count[k] = (count[k] ?? 0) + 1;
    }
    expect(Object.keys(count).sort()).toEqual(["b", "n", "p", "q", "r"]);
    for (const k of ["p", "n", "b", "r", "q"] as const) expect(Math.abs((100 * count[k]!) / N - S.honeyOdds[k])).toBeLessThan(1);
    // (A battle begun before the queens were drawn: an app open since then would find no drawing of one.)
    const queen = secretFor((st) => honeyShape(st) === "q");
    expect(honeyShape({ secret: queen, sent: 0, landed: 0 })).toBe("r");
  });

  it("a queen's bubble asks the host for nothing and pops, whatever square is named", async () => {
    const { r } = await due(secretFor((st) => honeyShape(st) === "q"));
    expect(r.bossView()!.powers!.bramble!.shape).toBe("q");
    expect(r.balloonAsk()).toBeNull();
    r.applyBossMove("e7e6", undefined, { balloon: "a5" });
    expect(kinds(r)).toEqual(["honeyPop"]);
    expect(his(r)).toMatchObject({ sent: 1, landed: 0, last: { shape: "q", square: null } });
  });

  it("a battle begun under the rules before Dec 30 goes on: whatever it had counted, its next bubbles come and none lands past the second", async () => {
    for (const [sent, landed] of [[6, 0], [6, 1], [9, 3]] as const) {
      // (With none landed, a secret that makes this one a pawn.)
      const { r } = await due(secretFor((st) => honeyShape(st) === "p", sent, landed));
      const { queens: _new, ...old } = his(r);
      const boss = r.state.boss!;
      r.state = { ...r.state, boss: { ...boss, powers: { ...boss.powers!, bramble: { ...old, sent, landed, since: -1e9 } } } };
      const ask = r.balloonAsk();
      if (!landed) expect(ask).toMatchObject({ shape: "p" });
      r.applyBossMove("e7e6", undefined, { balloon: "a5" });
      expect(his(r)).toMatchObject({ sent: sent + 1, landed: landed + (landed ? 0 : 1) });
      expect(his(r).last!.shape).not.toBe("q");
    }
  });

  // (Black has lost a pawn and a knight; a7 to h7 and the empty squares behind them are his.)
  const ROOM = "r1bqkb1r/pp1ppppp/2n5/8/3P4/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 6";
  /** A secret whose first bubble is a pawn that lands (or one that pops). */
  const secret = (land: boolean) => secretFor((st) => honeyShape(st) === "p" && honeyLands(st) === land);
  const due = async (land: boolean | number, fen = ROOM) => {
    const b = battle({ seed: 5 });
    await crowd(b.r);
    onPosition(b.r, fen, { secret: typeof land === "number" ? land : secret(land) });
    b.tick(S.honeyFirstSec * 1000 + 1);
    return b;
  };

  it("the ask and the view are the same for a pawn that lands and one that pops; it lands where the engines said, on a base", async () => {
    const seen: string[] = [];
    for (const land of [true, false]) {
      const { r } = await due(land);
      const ask = r.balloonAsk()!;
      seen.push(JSON.stringify([ask, r.bossView()!.powers]));
      const before = materialOf(fenOf(r), "b");
      const end = await r.tigerTurnEnd(fenOf(r), "e7e6", null, ask);
      expect(end.balloon).toBeTruthy();
      r.applyBossMove("e7e6", undefined, end);
      expect(kinds(r)).toEqual([land ? "honeyLand" : "honeyPop"]);
      expect(materialOf(fenOf(r), "b") - before).toBe(land ? 1 : 0);
      if (land) expect(pieceAt(fenOf(r), end.balloon!)).toEqual({ color: "b", type: "p" });
      expect(powerTurn(r.boss!, fenOf(r))).toBe(land);
      // (Nothing holds the battle up.)
      expect(bossTurnShowMs(r.bossView()!)).toBe(bossShowMs(r.bossView()!.lastMove));
    }
    expect(seen[0]).toBe(seen[1]);
    // (The secret is never in a view.)
    expect(seen[0]).not.toContain("secret");
  });

  it("pops with all eight pawns, with a square the guards refuse, and with no answer; none on a floor where another boss adds the pieces", async () => {
    const full = await due(true, "rnbqkb1r/pppppppp/8/8/3P4/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 6");
    full.r.balloonAsk();
    full.r.applyBossMove("e7e6", undefined, { balloon: "e5" });
    expect(kinds(full.r)).toEqual(["honeyPop"]);
    // (e5: attacked by the pawn on d4 and the knight on f3.)
    for (const balloon of ["e5", "zz", null]) {
      const { r } = await due(true);
      r.balloonAsk();
      r.applyBossMove("e7e6", undefined, { balloon });
      expect(kinds(r), String(balloon)).toEqual(["honeyPop"]);
    }
    const off = await due(true);
    onPosition(off.r, ROOM, {}, { noAdd: true });
    expect(off.r.balloonAsk()).toBeNull();
  });

  it("keeps bobbing through the quiet around his ultimate", async () => {
    const { r } = await due(true);
    onPosition(r, ROOM, {}, { warnAt: r.boss!.crowdMoves });
    expect(r.balloonAsk()).toBeNull();
    expect(his(r).sent).toBe(0);
  });
});

describe("his honeycomb: laying it", () => {
  it("is every other square of b2 to g7, 18 of one color", () => {
    expect([LIGHT.length, DARK.length]).toEqual([18, 18]);
    expect(new Set([...LIGHT, ...DARK]).size).toBe(36);
    expect(LIGHT).toContain("b3");
    expect(LIGHT).toContain("e4");
    expect(DARK).toContain("d4");
    expect([...LIGHT, ...DARK].some((sq) => /[ah18]/.test(sq))).toBe(false);
  });

  it("warned a turn ahead, laid before his move shows, his move played too; the same whether or not the moment was shown first", async () => {
    const { r } = battle({ test: "honeycomb" });
    await crowd(r);
    expect(r.hoopsAsk()).toBeNull();
    r.applyBossMove(anyMove(r));
    expect(r.boss!.powers!.events.map((e) => e.kind)).toContain("warn");
    await crowd(r);
    const ask = r.hoopsAsk()!;
    expect(ask).toMatchObject({ comb: true });
    const move = anyMove(r);
    const before = fenOf(r);
    // (No answer, or junk: nothing laid, still warned.)
    expect(r.bossMoveMoment(move, null)).toBe(0);
    expect(r.bossMoveMoment(move, "purple")).toBe(0);
    expect(his(r).comb).toBeNull();
    expect(r.bossMoveMoment(move, "dark")).toBe(COMB_MS);
    expect(fenOf(r)).toBe(before);
    expect(r.bossView()!.powers!.bramble!.comb).toEqual({ cells: DARK, left: S.combTurns });
    expect(kinds(r)).toEqual(["comb"]);
    // (Once: the server asks again as it plays the held move.)
    expect(r.bossMoveMoment(move, "dark")).toBe(0);
    r.applyBossMove(move, undefined, { hoops: "dark" });
    expect(sideToMove(fenOf(r))).toBe("w");
    expect(his(r).comb).toMatchObject({ color: "dark", left: S.combTurns });
    expect(r.boss!.powers!.ults).toBe(1);
    expect(r.hoopsAsk()).toBeNull();
    expect(powerTurn(r.boss!, fenOf(r))).toBe(true);
  });

  /** An engine that scores by what each move's square is worth to `like`: 0.7 there, `off` elsewhere. */
  const likes = (cells: readonly string[], off: number): EngineLike => {
    const ranked = (fen: string, only?: readonly string[]) => (only ?? legalMoves(fen)).map((move) => ({ move, expected: cells.includes(move.slice(2, 4)) ? 0.7 : off })).sort((a, b) => b.expected - a.expected);
    return { topMoves: async (fen, n) => ranked(fen).slice(0, n), topMovesAt: async (fen, n, _k, only) => ranked(fen, only).slice(0, n), scoreMoves: async (fen, m) => ranked(fen, m) };
  };

  it("a kept battle resumed in his sweep: it plays again, so his move waits for it again", async () => {
    const { r } = battle({ test: "honeycomb" });
    await crowd(r);
    r.applyBossMove(anyMove(r));
    await crowd(r);
    expect(r.bossMoveMoment(anyMove(r), "dark")).toBe(COMB_MS);
    const back = MatchRunner.restore(structuredClone(r.snapshot()), { settings: r.settings, rng: mulberry32(5), engines: [fakeEngine()], library: [KIT_OPENING] });
    const holds: number[] = [];
    await back.playBoss(fakeEngine(), async (ms) => void holds.push(ms));
    expect(holds).toEqual([COMB_MS]);
    expect(his(back).comb!.color).toBe("dark");
    // (His next move, the comb lying: no sweep, no wait.)
    await crowd(back);
    await back.playBoss(fakeEngine(), async (ms) => void holds.push(ms));
    expect(holds).toHaveLength(1);
  });

  it("the color more of your moves land on, unless your best move off it costs too much; then the other; no engine: he waits", async () => {
    // (Knights on c3 and f3, pawns on e4 and d4: more of White's moves land on dark cells or light ones, counted here.)
    const fen = "r1bqkb1r/pppp1ppp/2n2n2/4p3/3PP3/2N2N2/PPP2PPP/R1BQKB1R w KQkq - 0 4";
    const on = (cells: readonly string[]) => legalMoves(fen).filter((m) => combSprung(fen, m, cells)).length;
    const [more, less, name, other] = on(LIGHT) > on(DARK) ? ([LIGHT, DARK, "light", "dark"] as const) : ([DARK, LIGHT, "dark", "light"] as const);
    expect(on(more)).toBeGreaterThan(on(less));
    expect(await combAnswer([likes([], 0.5)], fen, 0)).toBe(name);
    // (Not e2: his king may step there.)
    const good = more.filter((sq) => sq !== "e2");
    expect(await combAnswer([likes(good, 0.65)], fen, 0)).toBe(name);
    expect(await combAnswer([likes(good, 0.05)], fen, 0)).toBe(other);
    expect(await combAnswer([], fen, 0)).toBe("");
  });

  it("on a floor of several, the moves the others' walls and ice leave you are the ones he counts", async () => {
    // (White: king h1, rook a1 and a pawn on d4. The rook frozen and the king's squares walled off leave d4-d5 alone, a light square.)
    const fen = "4k3/8/8/8/3P4/8/8/R6K w - - 0 1";
    const wall = (square: string) => ({ square, kind: "pie" as const, noLand: true, binds: "crowd" as const, by: "clown" });
    const layer = { crowd: "w" as const, squares: ["g1", "g2", "h2"].map(wall), edges: [], pieces: [{ square: "a1", kind: "frozen" as const, held: true, binds: "crowd" as const, by: "ginger" }] };
    expect(await combAnswer([likes([], 0.5)], fen, 0)).toBe("light");
    // (Light would leave no move off it at all.)
    expect(await combAnswer([likes([], 0.5)], fen, 0, layer)).toBe("dark");
    expect(await combStays([likes(["d5"], 0.1)], fen, LIGHT, layer)).toBe("");
    // (Laid by the same count: none of light there, dark there.)
    for (const [answer, ms] of [["light", 0], ["dark", BRAMBLE_BEATS.comb.total]] as const) {
      const { r } = battle({ test: "honeycomb" });
      await crowd(r);
      r.applyBossMove(anyMove(r));
      await crowd(r);
      onPosition(r, "4k3/8/8/8/3P4/8/8/R6K b - - 0 1");
      expect(brambleBattle.lay((r as unknown as { battle: Battle }).battle, "e8e7", answer, layer), answer).toBe(ms);
    }
  });

  it("in check, a move that gets you out stays off the comb", async () => {
    // (White's king on e1 checked by the queen on e4: Be2, Be3, Ne2 or Qe2 land on e2 and e3, one of each color.)
    const fen = "4k3/8/8/8/4q3/8/3P1P2/2BQKBN1 w - - 0 1";
    const color = await combAnswer([likes([], 0.5)], fen, 0);
    expect(color).not.toBe("");
    expect(legalMoves(fen).some((m) => !combSprung(fen, m, combCells({ color: color as "light", wiped: [] })))).toBe(true);
  });
});

describe("his honeycomb: what it catches", () => {
  const on = async (fen: string, bramble: Partial<BrambleState>, side: "w" | "b" = "w") => {
    const b = battle({ side });
    if (b.r.bossToMove()) b.r.applyBossMove(anyMove(b.r));
    onPosition(b.r, fen, bramble, { ultAt: b.r.boss!.crowdMoves });
    return b.r;
  };
  const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

  it("the first piece to move onto a cell is eaten before his move, the comb gone; he still plays his move", async () => {
    const r = await on(START, combOn("light"));
    await crowd(r, "e2e4");
    expect(kinds(r)).toEqual(["combSeal", "combEat"]);
    expect(pieceAt(fenOf(r), "e4")).toBeNull();
    expect(his(r)).toMatchObject({ comb: null, sealed: null, eaten: { square: "e4", piece: "p" } });
    expect(r.bossToMove()).toBe(true);
    // (His thinking lasts at least for it.)
    const B = BRAMBLE_BEATS;
    expect(bossTurnHoldMs(r.bossView()!, r.boss!)).toBe(B.net + B.seal + B.turn + B.run + B.bite + B.back + B.calm);
    r.applyBossMove("e7e5");
    expect(sideToMove(fenOf(r))).toBe("w");
    expect(powerTurn(r.boss!, fenOf(r))).toBe(false);
  });

  it("pieces standing on a cell are safe; one that leaves for a plain square is too; four such turns and it dries up", async () => {
    const r = await on(START, combOn("light"));
    // (d2, b2 and f2 are dark, the light cells of the second rank are c2, e2 and g2.)
    for (const [i, m] of ["e2e3", "g1h3", "a2a3", "a3a4"].entries()) {
      await crowd(r, m);
      expect(kinds(r)).toEqual(i === 3 ? ["combDry"] : []);
      if (i < 3) expect(his(r).comb!.left).toBe(3 - i);
      r.applyBossMove(anyMove(r));
    }
    expect(his(r).comb).toBeNull();
    expect(["e2", "c2", "g2"].map((sq) => !!pieceAt(fenOf(r), sq))).toEqual([false, true, true]);
  });

  it("a capture counts, and en passant by the square the pawn lands on", async () => {
    const take = await on("rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", combOn("light"));
    await crowd(take, "e4d5");
    expect(pieceAt(fenOf(take), "d5")).toBeNull();
    const EP = "rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3";
    const ep = await on(EP, combOn("dark"));
    await crowd(ep, "e5d6");
    expect(kinds(ep)).toEqual(["combSeal", "combEat"]);
    expect([pieceAt(fenOf(ep), "d6"), pieceAt(fenOf(ep), "d5")]).toEqual([null, null]);
    // (d5, where the taken pawn stood, is light: it catches nothing.)
    const other = await on(EP, combOn("light"));
    await crowd(other, "e5d6");
    expect(kinds(other)).toEqual([]);
    expect(pieceAt(fenOf(other), "d6")).toMatchObject({ type: "p" });
  });

  it("your king wipes the cell he steps on; castling and a promotion never touch the comb", async () => {
    const r = await on("4k3/8/8/8/8/8/3P4/3QK3 w - - 0 1", combOn("light"));
    await crowd(r, "e1e2");
    expect(kinds(r)).toEqual(["combWipe"]);
    expect(his(r).comb).toMatchObject({ wiped: ["e2"], left: S.combTurns - 1 });
    expect(combNow(r.boss)).not.toContain("e2");
    for (const color of ["light", "dark"] as const) {
      const castle = await on("r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 8", combOn(color));
      await crowd(castle, "e1c1");
      expect(kinds(castle), color).toEqual([]);
      const promo = await on("8/P3k3/8/8/8/8/4K3/8 w - - 0 1", combOn(color));
      await crowd(promo, "a7a8q");
      expect(kinds(promo), color).toEqual([]);
    }
  });

  it("a mating move onto a cell wins: nothing is eaten", async () => {
    const r = await on("r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 4", combOn("light"));
    await crowd(r, "h5f7");
    expect(kinds(r)).toEqual([]);
    expect(pieceAt(fenOf(r), "f7")).toEqual({ color: "w", type: "q" });
    expect(r.finishBossBattle()).toBe("crowd");
  });

  it("a piece whose loss would leave your king in check stays sealed, can't move, and is eaten once it can be", async () => {
    // (The rook on e8 looks down the e-file: the knight that lands on e4 blocks it.)
    const r = await on("4r1k1/8/8/8/8/2N5/PPP5/4K3 w - - 0 1", combOn("light"));
    await crowd(r, "c3e4");
    expect(kinds(r)).toEqual(["combSeal"]);
    expect(his(r)).toMatchObject({ comb: null, sealed: "e4" });
    r.applyBossMove("g8h8");
    expect(kinds(r)).toEqual([]);
    expect(powerTurn(r.boss!, fenOf(r))).toBe(true);
    await crowd(r, "e1d1");
    expect(kinds(r)).toEqual(["combEat"]);
    expect(pieceAt(fenOf(r), "e4")).toBeNull();
    expect(his(r).sealed).toBeNull();
    // (The knight that lands on e5 shields his king from the rook on e1: its moves, each a check, are held.)
    const held = await on("4k3/8/8/8/6N1/8/P7/4R1K1 w - - 0 1", combOn("dark"));
    await crowd(held, "g4e5");
    expect(his(held).sealed).toBe("e5");
    held.applyBossMove("e8d8");
    expect(held.crowdAllowed()!.length).toBeGreaterThan(0);
    expect(held.crowdAllowed()!.some((m) => m.startsWith("e5"))).toBe(false);
    await crowd(held, "a2a3");
    expect(kinds(held)).toEqual(["combEat"]);
  });

  it("a sealed piece is safe from his own moves from the turn it's caught (the held pieces' rule), and he still eats it once he can", async () => {
    // (The rook on e8 looks at your king through the knight on e4: it can't be eaten.)
    const r = await on("4r1k1/8/8/8/8/2N5/PPP5/4K3 w - - 0 1", combOn("light"));
    await crowd(r, "c3e4");
    expect(legalMoves(fenOf(r))).toContain("e8e4");
    expect(r.bossAllowed()).not.toContain("e8e4");
    r.applyBossMove("g8h8");
    await crowd(r, "e1d1");
    expect(kinds(r)).toEqual(["combEat"]);
  });

  it("a sealed piece he can't eat is let go after 2 of your turns: free where it stands, his meter and his bubbles on again", async () => {
    // (The knight on e5 keeps your rook on e1 off his king, which stays on the e-file.)
    const r = await on("4k3/7p/8/8/6N1/8/P7/4R1K1 w - - 0 1", { ...combOn("dark"), since: -1e9 });
    const rules = bossRules(r.boss)!;
    await crowd(r, "g4e5");
    expect(his(r).sealed).toBe("e5");
    r.applyBossMove("h7h6");
    expect(S.sealTurns).toBe(2);
    await crowd(r, "a2a3");
    expect(his(r)).toMatchObject({ sealed: "e5", waited: 1 });
    expect(rules.ultimateRunning!(r.boss!.powers!, r.boss!.powers!.turn, BOSS_POWERS)).toBe(true);
    r.applyBossMove("h6h5");
    await crowd(r, "a3a4");
    expect(kinds(r)).toEqual(["combDry"]);
    expect(his(r)).toMatchObject({ sealed: null, waited: 0, comb: null });
    expect(pieceAt(fenOf(r), "e5")).toEqual({ color: "w", type: "n" });
    r.applyBossMove("h5h4");
    expect((r.crowdAllowed() ?? legalMoves(fenOf(r))).some((m) => m.startsWith("e5"))).toBe(true);
    expect(powerTurn(r.boss!, fenOf(r))).toBe(false);
    expect(rules.ultimateRunning!(r.boss!.powers!, r.boss!.powers!.turn, BOSS_POWERS)).toBe(false);
    // (His bubbles, once the quiet after an ultimate is over.)
    let asked = false;
    for (let i = 0; i < 4 && !asked; i++) {
      await crowd(r, ["g1h1", "h1g1", "g1h1", "h1g1"][i]);
      asked = !!r.balloonAsk();
      if (!asked) r.applyBossMove(["e8d8", "d8e8", "e8d8", "d8e8"][i]!);
    }
    expect(asked).toBe(true);
  });

  it("with no move off it, the comb dries up before your turn, on any of its turns; with one, it stays", async () => {
    // (The review's position: his bishop's check from b6, both answers on dark cells, 3 turns left.)
    const r = await on("4k3/2b5/8/8/8/2P2N2/6PP/5RKR b - - 0 1", combOn("dark", 3));
    r.applyBossMove("c7b6");
    expect(legalMoves(fenOf(r)).every((m) => DARK.includes(m.slice(2, 4)))).toBe(true);
    expect(kinds(r)).toEqual(["combDry"]);
    expect(his(r).comb).toBeNull();
    expect(r.combJob()).toBeNull();
    expect(powerTurn(r.boss!, fenOf(r))).toBe(false);
    const stays = await on("4k3/2b5/8/8/8/2P2N2/6PP/5RKR b - - 0 1", combOn("dark", 3));
    stays.applyBossMove("c7d8");
    expect(his(stays).comb).toMatchObject({ left: 3 });
    // (Another boss's walls count: only the moves they leave you.)
    const b = (stays as unknown as { battle: Parameters<typeof brambleBattle.clear>[0] }).battle;
    brambleBattle.clear(b, () => ["f3d4", "h2h3"]);
    expect(his(stays).comb).not.toBeNull();
    brambleBattle.clear(b, () => ["f3d4"]);
    expect(his(stays).comb).toBeNull();
  });

  it("on its later turns the engine looks again after his move: over combDryPawns to keep off it, it dries up as your turn begins", async () => {
    expect(S.combDryPawns).toBe(3);
    // (Moves onto the comb are worth 60%, moves off it `off`: about 5 and 1.8 pawns worse.)
    const judge = (off: number): EngineLike => {
      const all = (fen: string, only?: readonly string[]) => (only ?? legalMoves(fen)).map((move) => ({ move, expected: combSprung(fen, move, LIGHT) ? 0.6 : off })).sort((a, b) => b.expected - a.expected);
      return { ...fakeEngine(), topMoves: async (fen, n) => all(fen).slice(0, n), topMovesAt: async (fen, n, _nodes, only) => all(fen, only).slice(0, n) };
    };
    for (const [engine, end] of [[judge(0.01), "dry"], [judge(0.2), undefined], [null, undefined]] as const) {
      const b = battle({ engine: engine ?? undefined });
      if (b.r.bossToMove()) b.r.applyBossMove(anyMove(b.r));
      onPosition(b.r, "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1", combOn("light", 3), { ultAt: b.r.boss!.crowdMoves });
      const at = b.r.boss!.crowdMoves;
      b.r.state = { ...b.r.state, boss: { ...b.r.state.boss!, crowdMoves: at + 1 } };
      const ask = b.r.hoopsAsk();
      expect(ask).toMatchObject({ comb: true, cells: LIGHT });
      const got = engine ? await b.r.tigerTurnEnd(fenOf(b.r), "a7a6", ask, null) : {};
      expect(got.hoops).toBe(end);
      // (It never holds his move up as a moment.)
      expect(b.r.bossMoveMoment("a7a6", got.hoops)).toBe(0);
      b.r.applyBossMove("a7a6", undefined, got);
      expect(his(b.r).comb === null).toBe(end === "dry");
      expect(kinds(b.r)).toEqual(end ? ["combDry"] : []);
    }
  });

  it("a sealed piece is followed or let go when another power moves or removes it; the crowd as Black is caught the same way", async () => {
    const r = await on("4r1k1/8/8/8/4N3/8/PPP5/4K3 w - - 0 1", { sealed: "e4" });
    const rules = bossRules(r.boss)!;
    const b = (r as unknown as { battle: Parameters<NonNullable<typeof rules.followBoard>>[0] }).battle;
    rules.followBoard!(b);
    expect(his(r).sealed).toBe("e4");
    onPosition(r, "4r1k1/8/8/8/8/8/PPP5/4K3 w - - 0 1");
    rules.followBoard!(b);
    expect(his(r).sealed).toBeNull();
    const black = await on("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1", combOn("dark"), "b");
    await crowd(black, "e7e5");
    expect(kinds(black)).toEqual(["combSeal", "combEat"]);
    expect(pieceAt(fenOf(black), "e5")).toBeNull();
  });

  it("never eats a piece that would open a check on his own king or leave him no move", () => {
    // (The knight on e5 shields his king from the rook on e1.)
    expect(combEaten("4k3/8/8/4N3/8/8/8/4R1K1 b - - 0 1", "e5")).toBeNull();
    // (His only move is his pawn's capture of the knight on g4.)
    expect(combEaten("k7/2Q5/2K5/7p/6NP/8/8/8 b - - 0 1", "g4")).toBeNull();
  });
});

describe("the judge, the bots, the hints and the God King", () => {
  const FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const top = [
    { move: "e2e4", expected: 0.6 },
    { move: "g1f3", expected: 0.55 },
    { move: "d2d4", expected: 0.54 },
  ];

  it("a piece moved onto the comb counts as gone: the best move is off it", () => {
    // (f3 and e4 are light, d4 dark.)
    const ranked = combRanked(top, FEN, LIGHT);
    expect(ranked.map((m) => m.move)).toEqual(["d2d4", "e2e4", "g1f3"]);
    expect(ranked[0]!.expected).toBe(0.54);
    const judged = combJudged({ bestMove: "e2e4", bestExpected: 0.6, expectedAfter: Object.fromEntries(top.map((m) => [m.move, m.expected])) }, FEN, LIGHT);
    expect(judged).toMatchObject({ bestMove: "d2d4", bestExpected: 0.54 });
    expect(judged.expectedAfter.g1f3).toBeLessThan(judged.expectedAfter.e2e4!);
    expect(combRanked(top, FEN, null)).toEqual(top);
    expect(jobRanked({ fen: FEN, comb: LIGHT }, top)).toEqual(ranked);
    const safe = combSafeMoves(FEN, LIGHT);
    expect(safe).toHaveLength(S.combSafe);
    expect(safe.some((m) => LIGHT.includes(m.slice(2, 4)))).toBe(false);
    expect(jobEscapes({ fen: FEN, comb: LIGHT })).toEqual(safe);
  });

  it("a trade isn't counted twice, a capture is worth what it takes, and a fork that will be eaten wins nothing", () => {
    // (The bishop takes the knight on f6; the pawn on g7 would take back anyway.)
    const trade = "rnbqkb1r/pppp1ppp/5n2/4p1B1/8/3P4/PPP1PPPP/RN1QKBNR w KQkq - 0 3";
    expect(combSprung(trade, "g5f6", DARK)).toEqual({ lost: 0, net: 0 });
    expect(combExpected(0.5, { lost: 0, net: 0 }, 0.5)).toBeCloseTo(0.5);
    // (A quiet knight move to a cell plain chess calls winning, 0.95: no better than the best safe move less a knight.)
    expect(combExpected(0.95, { lost: 3, net: -3 }, 0.5)).toBeLessThan(0.1);
    expect(combExpected(0.5, null, 0.4)).toBe(0.5);
    // (Never better than plain chess has it.)
    expect(combExpected(0.3, { lost: 0, net: 5 }, 0.5)).toBeCloseTo(0.3);
  });

  it("the God King never plays a move onto the comb", async () => {
    const { r } = battle();
    onPosition(r, FEN, combOn("light"));
    r.deal();
    expect(r.combJob()).toEqual(LIGHT);
    const rules = bossRules(r.boss)!;
    for (const m of legalMoves(FEN)) expect(!!rules.kingAvoids!(r.boss as BossState, FEN, m), m).toBe(LIGHT.includes(m.slice(2, 4)));
    r.kingCallers.add("h0");
    // (Even when the judge has a springing move best, as a sacrifice that still wins.)
    const id = r.state.boards[0]!;
    const evaluation = { bestMove: "e2e4", bestExpected: 0.9999, expectedAfter: { e2e4: 0.9999, a2a3: 0.0002, a2a4: 0.0001 } };
    const round = r.resolveBoard(id, r.groups.get(id)!, { h0: null }, evaluation);
    expect(round.result.playedMove).toBe("a2a3");
    // (A mate onto a cell is fine: nothing is eaten.)
    const mate = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 4";
    expect(applyMove(mate, "h5f7")).toBeTruthy();
    expect(rules.kingAvoids!(r.boss as BossState, mate, "h5f7")).toBe(false);
  });
});
