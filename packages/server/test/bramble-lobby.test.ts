import { describe, expect, it } from "vitest";
import { BOSS_POWERS, DEFAULT_SETTINGS, RAID_SETTINGS, mulberry32, type Settings } from "@chessroyale/core";
import { powerMomentMs, hoopsAnswer, honeyLands, honeyShape, applyMove, legalMoves, sanLineToUci, type BoardScore, type MatchRunner, type Opening, type ServerMessage } from "@chessroyale/chess";
import { fakeEngine } from "../../chess/test/boss-kit-lib.ts";
import { LobbyCore, newLobbyRecord } from "../src/lobby.ts";

/**
 * Bramble online (docs/decisions/2026-12-27-bramble-rules.md): his bubble and his honeycomb asked of the host with his move, on the
 * requests Babur's use; the comb shown before his move, which is held for it; the judge told its cells; nothing sent that says what a
 * bubble will do.
 */

type Msg = ServerMessage;
/** His sweep, with its banner's time before it. */
const COMB_MS = powerMomentMs([{ kind: "comb" }]);
const line = sanLineToUci(["e4", "d5", "exd5", "Qxd5", "Nc3", "Qa5", "d4", "Nf6", "Nf3", "c6", "Bc4", "Bf5", "Bd2", "e6", "Qe2", "Bb4"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, eco: "B01", name: `O${i}`, family: `F${i}`, unusual: false, moves: line, namedPlies: line.length, expected: Object.fromEntries(line.map((_, p) => [p + 1, 0.5])) }) as unknown as Opening);

function lobby(patch: Partial<Settings> = {}) {
  let now = 1_000_000;
  const sent: Msg[] = [];
  const settings = { ...DEFAULT_SETTINGS, roundsPerStage: 1, firstStageRounds: 1, boardIntroSeconds: 0, ...RAID_SETTINGS, lastStandFrom: 999, bossId: "bramble", bossUnfinished: true, bossStumbleBelow: 0, raidOpening: true, ...patch } as Settings;
  const core = new LobbyCore(newLobbyRecord("BEAR", now), { now: () => now, send: (id, msg) => void (id === "p1" && sent.push(msg as Msg)), icon: () => undefined }, library, mulberry32(7), settings);
  core.connect(undefined, "P1", "computer", false, 1500);
  core.message("p1", { t: "start" });
  const last = <T extends Msg["t"]>(t: T, from = 0) => sent.slice(from).reverse().find((m) => m.t === t) as Extract<Msg, { t: T }> | undefined;
  const advance = (ms: number) => {
    now += ms;
    if (core.nextAlarm && core.nextAlarm <= now) core.alarm();
  };
  const runner = () => (core as unknown as { runner: MatchRunner }).runner;
  /** The crowd's move, scored; the scoring jobs' `comb` as sent. Then the request for his move. */
  const crowdPlays = (want?: (moves: string[]) => string) => {
    for (let i = 0; i < 12 && core.save().phase !== "play"; i++) advance(5_000);
    const r = last("round")!;
    const ok = r.boss?.powers?.allowed ?? legalMoves(r.board!.fen);
    const from = sent.length;
    core.message("p1", { t: "pick", key: r.key, move: want ? want(ok) : (ok.find((m) => m === "a2a3" || m === "h2h3" || m === "a3a4" || m === "h3h4") ?? ok[0]!) });
    for (let i = 0; i < 6 && !last("scoreRequest", from); i++) advance(5_000);
    const req = last("scoreRequest", from)!;
    const boards: BoardScore[] = req.jobs.map((j) => {
      const exp = Object.fromEntries((j.allowed ?? legalMoves(j.fen)).map((m) => [m, 0.5]));
      return { boardId: j.boardId, bestMove: Object.keys(exp)[0]!, bestExpected: 0.5, expectedAfter: exp, botPicks: {}, botThinkMs: {} };
    });
    core.message("p1", { t: "scores", key: req.key, boards });
    for (let i = 0; i < 12 && !last("bossRequest", from); i++) advance(5_000);
    return { jobs: req.jobs, ask: last("bossRequest", from)! };
  };
  advance(1000);
  advance(60_000);
  return { core, sent, last, advance, runner, crowdPlays };
}

/** A secret whose first bubble lands if it finds a square, and one whose first is a queen (it pops). */
const secretFor = (want: (st: { secret: number; sent: number; landed: number; queens: true }) => boolean) => Array.from({ length: 200 }, (_, secret) => secret).find((secret) => want({ secret, sent: 0, landed: 0, queens: true }))!;
const LANDS = secretFor((st) => honeyLands(st));
const QUEEN = secretFor((st) => honeyShape(st) === "q");
function withSecret(r: MatchRunner, secret: number): void {
  const boss = r.state.boss!;
  r.state = { ...r.state, boss: { ...boss, powers: { ...boss.powers!, bramble: { ...boss.powers!.bramble!, secret } } } };
}

describe("Bramble online", () => {
  it("his honeycomb: asked with his move, shown before it while the move is held, then in every scoring job", async () => {
    const L = lobby({ bossPowerTest: "honeycomb" });
    let { ask } = L.crowdPlays();
    for (let i = 0; i < 6 && !ask.hoops; i++) {
      L.core.message("p1", { t: "bossMove", key: ask.key, move: (ask.allowed ?? legalMoves(ask.fen))[0]! });
      ({ ask } = L.crowdPlays());
    }
    expect(ask.hoops).toMatchObject({ comb: true });
    const move = (ask.allowed ?? legalMoves(ask.fen))[0]!;
    const { answer } = await hoopsAnswer([fakeEngine()], applyMove(ask.fen, move), ask.hoops!, ask.balloon ?? null);
    expect(["light", "dark"]).toContain(answer);
    const from = L.sent.length;
    L.core.message("p1", { t: "bossMove", key: ask.key, move, hoops: answer });
    // (The comb first, his move not yet played.)
    const shown = L.last("boss", from)!;
    expect(shown.boss.powers!.events.map((e) => e.kind)).toContain("comb");
    expect(shown.boss.powers!.bramble!.comb!.cells).toHaveLength(18);
    expect(L.runner().bossToMove()).toBe(true);
    L.advance(COMB_MS);
    expect(L.runner().bossToMove()).toBe(false);
    expect(L.runner().boss!.powers!.bramble!.comb).toMatchObject({ color: answer, left: BOSS_POWERS.bramble.combTurns });
    // (Off it: his next move asks whether it still leaves you a sound one, naming its cells. An old app's answer, a color, changes nothing.)
    const off = L.crowdPlays((moves) => moves.find((m) => !L.runner().combJob()!.includes(m.slice(2, 4)))!);
    expect(off.ask.hoops).toEqual({ order: 0, comb: true, cells: L.runner().combJob() });
    L.core.message("p1", { t: "bossMove", key: off.ask.key, move: (off.ask.allowed ?? legalMoves(off.ask.fen))[0]!, hoops: "light" });
    expect(L.runner().bossToMove()).toBe(false);
    expect(L.runner().boss!.powers!.bramble!.comb).toMatchObject({ color: answer, left: BOSS_POWERS.bramble.combTurns - 1 });
    // (Your move onto a cell: the job names the cells, and the piece is eaten.)
    const cells = L.runner().combJob()!;
    const legal = L.runner().crowdAllowed() ?? legalMoves(L.runner().bossView()!.board.fen);
    const kingFrom = L.runner().boss!.crowdSide === "w" ? /^e1|^g1/ : /^e8|^g8/;
    const onto = legal.find((m) => cells.includes(m.slice(2, 4)) && !kingFrom.test(m))!;
    const { jobs } = L.crowdPlays(() => onto);
    expect(jobs[0]!.comb).toEqual(cells);
    expect(L.runner().boss!.powers!.bramble).toMatchObject({ comb: null });
    expect(L.runner().boss!.powers!.events.map((e) => e.kind)).toContain("combSeal");
    expect(L.runner().combJob()).toBeNull();
  });

  it("the host's move replaced by another: what came with it is dropped, so a bubble's square for the other position lands nothing", async () => {
    const turn = async (played: (move: string) => string) => {
      const L = lobby({ bossPowerTest: "", bossStageTest: 4 });
      withSecret(L.runner(), LANDS);
      const { ask } = L.crowdPlays();
      expect(ask.balloon).toBeTruthy();
      // (The first of his moves: the one that plays when the host's is refused. The square is right for both, so only the drop tells.)
      const move = (ask.allowed ?? legalMoves(ask.fen))[0]!;
      const { land } = await hoopsAnswer([fakeEngine()], applyMove(ask.fen, move), null, ask.balloon!);
      L.core.message("p1", { t: "bossMove", key: ask.key, move: played(move), balloon: land!.square });
      expect(L.runner().bossToMove()).toBe(false);
      return { last: L.runner().boss!.powers!.bramble!.last!.square, square: land!.square };
    };
    const own = await turn((m) => m);
    expect(own.last).toBe(own.square);
    expect((await turn(() => "a1a1")).last).toBeNull();
  });

  it("his bubble: a pawn's asked for with his move, popping with no answer; no message carries his secret or what it will do", () => {
    const L = lobby({ bossPowerTest: "" });
    // (The one to land pops with no answer; the next, a pawn here too, tries again.)
    withSecret(L.runner(), secretFor((st) => honeyLands(st) && honeyShape({ ...st, sent: 1 }) === "p"));
    let asked = 0;
    for (let i = 0; i < 8; i++) {
      L.advance(20_000);
      const { ask } = L.crowdPlays();
      if (ask.balloon) {
        asked++;
        expect(ask.balloon).toMatchObject({ blocks: [] });
        expect(Object.keys(ask.balloon).sort()).toEqual(["blocks", "order", "shape"]);
      }
      L.core.message("p1", { t: "bossMove", key: ask.key, move: (ask.allowed ?? legalMoves(ask.fen))[0]! });
      L.advance(COMB_MS);
      if (L.runner().boss?.result) break;
    }
    expect(asked).toBeGreaterThan(0);
    expect(L.runner().boss!.powers!.bramble!.sent).toBe(asked);
    expect(JSON.stringify(L.sent)).not.toMatch(/"secret"|"asked"|"queens"|"landed"/);
  });

  it("a queen's bubble: everyone sees a queen, the host is asked for no square, and it pops", () => {
    const L = lobby({ bossPowerTest: "", bossStageTest: 4 });
    withSecret(L.runner(), QUEEN);
    const { ask } = L.crowdPlays();
    expect(L.runner().bossView()!.powers!.bramble!.shape).toBe("q");
    expect(ask.balloon).toBeUndefined();
    L.core.message("p1", { t: "bossMove", key: ask.key, move: (ask.allowed ?? legalMoves(ask.fen))[0]!, balloon: "a5" });
    expect(L.runner().boss!.powers!.bramble).toMatchObject({ sent: 1, landed: 0, last: { shape: "q", square: null } });
  });
});
