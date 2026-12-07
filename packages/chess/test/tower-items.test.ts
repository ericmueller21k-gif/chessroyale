import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Chess, type Square } from "chess.js";
import { TOWER_SHOP, mulberry32, type PieceItemId, type Settings } from "@chessroyale/core";
import { ITEM_STEP, MatchRunner, NO_MARKS, applyMove, itemCandidates, itemGain, itemRuleHolds, itemScores, itemSquares, legalMoves, mateInOne, pickItem, placedSquare, stockfishRefuses, type UciEngine } from "../src/index.ts";
import { answerStep } from "../src/bosses/index.ts";
import { createNodeEngine } from "../src/node.ts";
import { KIT_OPENING, fakeEngine, kitBattles, kitBosses, kitSettings, runBattle, towerBosses, type KitBattle } from "./boss-kit-lib.ts";

/**
 * The Battle Tower's piece items (Dec 5, the seal's shop, step 2; docs/decisions/2026-12-05-tower-piece-items.md): the rules of where
 * a piece may land, checked with chess.js over many seeded positions (never check, never a hanging piece, never a mate in one it made,
 * never a ninth pawn); each item landing once through the runner's step, the kit's checks on every position; the engine's pick in the
 * swing window.
 */

const ITEMS: PieceItemId[] = ["extra-pawn", "pawn-pair", "reinforcement-bishop", "comeback-knight", "reserve-rook", "queens-return"];
/** The piece each item puts down. */
const PIECE: Record<PieceItemId, string> = { "extra-pawn": "p", "pawn-pair": "p", "reinforcement-bishop": "b", "comeback-knight": "n", "reserve-rook": "r", "queens-return": "q" };
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/** Seeded positions from random games of 6 to 70 plies, the side to move as the crowd (never a game already over). */
function positions(n: number, seed: number): string[] {
  const rng = mulberry32(seed);
  const out: string[] = [];
  while (out.length < n) {
    let fen = new Chess().fen();
    const plies = 6 + Math.floor(rng() * 64);
    for (let i = 0; i < plies; i++) {
      const moves = legalMoves(fen);
      if (!moves.length) break;
      // (Captures more often than at random, so material comes off and the items' rules hold.)
      const takes = moves.filter((m) => new Chess(fen).get(m.slice(2, 4) as Square));
      const pool = takes.length && rng() < 0.45 ? takes : moves;
      fen = applyMove(fen, pool[Math.floor(rng() * pool.length)]!);
    }
    if (legalMoves(fen).length) out.push(fen);
  }
  return out;
}

/** chess.js's word on a candidate: what changed, whose king is attacked, whether the placed piece hangs. */
function judge(before: string, after: string) {
  const b = new Chess(before);
  const a = new Chess(after);
  const crowd = b.turn();
  const them = crowd === "w" ? "b" : "w";
  const square = placedSquare(before, after)!;
  const piece = a.get(square as Square)!;
  const theirKing = a.findPiece({ type: "k", color: them })[0]!;
  const attackers = a.attackers(square as Square, them);
  const hangs = attackers.length > 0 && (attackers.some((s) => VALUE[a.get(s)!.type]! < VALUE[piece.type]!) || a.attackers(square as Square, crowd).length === 0);
  const mates = (fen: string) => legalMoves(fen).some((m) => new Chess(applyMove(fen, m)).isCheckmate());
  return { square, piece, crowd, checks: a.isAttacked(theirKing, crowd), hangs, newMate: !mates(before) && mates(after), turn: a.turn() };
}

describe("tower items: where a piece may land (pure, over many seeded positions)", () => {
  const all = positions(160, 2026_12_05);

  it("every candidate is the item's piece on a square its rule allows, never check, never hanging, never a mate in one it made, a position the engine reads", () => {
    let seen = 0;
    let queens = 0;
    // (v2's three on a quarter of the positions (the Pawn Pair's squares are the Extra Pawn's): the sweep stays about as long as it was.)
    for (const [n, fen] of all.entries())
      for (const id of n % 4 ? ITEMS.slice(0, 1).concat(ITEMS.slice(2, 4)) : ITEMS) {
        const crowd = fen.split(" ")[1] as "w" | "b";
        const list = itemCandidates(id, fen, crowd, 7, 12, NO_MARKS, { looks: 64 });
        for (const after of list) {
          seen++;
          const j = judge(fen, after);
          const where = `${id} in ${fen} as ${after}`;
          expect(j.piece, where).toEqual({ type: PIECE[id], color: crowd });
          expect(j.turn, where).toBe(crowd);
          const mine = crowd === "w" ? Number(j.square[1]) : 9 - Number(j.square[1]);
          if (PIECE[id] === "p") {
            expect(mine, where).toBe(3);
            expect(new Chess(fen).get(`${j.square[0]}${crowd === "w" ? 2 : 7}` as Square), where).toEqual({ type: "p", color: crowd });
          } else if (id === "comeback-knight") expect(mine, where).toBeLessThanOrEqual(4);
          else expect(mine, where).toBe(1);
          // (Queen's Return: no boss piece attacks it, and it attacks none of theirs. Eric, Dec 6: "somewhere safe but not aggressive".)
          if (id === "queens-return") {
            const a = new Chess(after);
            const them = crowd === "w" ? "b" : "w";
            expect(a.attackers(j.square as Square, them), where).toEqual([]);
            const targets = a.board().flat().filter((x) => x && x.color === them).map((x) => x!.square);
            expect(targets.filter((t) => a.attackers(t, crowd).includes(j.square as Square)), where).toEqual([]);
            queens++;
          }
          expect(j.checks, where).toBe(false);
          expect(j.hangs, where).toBe(false);
          expect(j.newMate, where).toBe(false);
          expect(stockfishRefuses(after), where).toBeNull();
          expect([...after.split(" ")[0]!].filter((c) => c === (crowd === "w" ? "P" : "p")).length, where).toBeLessThanOrEqual(8);
        }
      }
    // (Enough cases to mean something.)
    expect(seen).toBeGreaterThan(400);
    expect(queens).toBeGreaterThan(10);
  });

  it("never a square a boss has marked (a pie, a plant, fire)", () => {
    for (const fen of all.slice(0, 40)) {
      const crowd = fen.split(" ")[1] as "w" | "b";
      for (const id of ITEMS) {
        const marked = new Set(itemSquares(id, fen, crowd).filter((_, i) => i % 2 === 0));
        for (const after of itemCandidates(id, fen, crowd, 3, 1, { ...NO_MARKS, marked }, { looks: 64 })) expect(marked.has(placedSquare(fen, after)!)).toBe(false);
      }
    }
  });

  it("the rules: never in check; the pawn only below 8 pawns; the bishop after move 10 and 2 pawns down; the knight after move 12 and 2 pawns down", () => {
    const start = new Chess().fen();
    expect(itemRuleHolds("extra-pawn", start, "w", 30)).toBe(false);
    expect(itemCandidates("extra-pawn", start, "w", 1, 0)).toEqual([]);
    const noE = "rnbqkbnr/pppppppp/8/8/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1";
    expect(itemRuleHolds("extra-pawn", noE, "w", 0)).toBe(true);
    // (Two pawns down: White without its a- and b-pawns.)
    const down2 = "rnbqkbnr/pppppppp/8/8/8/8/2PPPPPP/RNBQKBNR w KQkq - 0 1";
    // (Level material, or a pawn down: the Bishop waits, so it never leaves you more than a pawn up; 2 pawns down after move 10, it lands.
    // The director's call, Dec 6: bishopBehind 1 to 2, the review of #1283.)
    expect(TOWER_SHOP.pieces.bishopBehind).toBe(2);
    expect(itemRuleHolds("reinforcement-bishop", start, "w", 30)).toBe(false);
    expect(itemRuleHolds("reinforcement-bishop", noE, "w", 30)).toBe(false);
    expect(itemRuleHolds("reinforcement-bishop", down2, "w", TOWER_SHOP.pieces.bishopAfter - 1)).toBe(false);
    expect(itemRuleHolds("reinforcement-bishop", down2, "w", TOWER_SHOP.pieces.bishopAfter)).toBe(true);
    expect(itemRuleHolds("comeback-knight", down2, "w", TOWER_SHOP.pieces.knightAfter - 1)).toBe(false);
    expect(itemRuleHolds("comeback-knight", down2, "w", TOWER_SHOP.pieces.knightAfter)).toBe(true);
    expect(itemRuleHolds("comeback-knight", noE, "w", 40)).toBe(false);
    // (In check: never, whatever else holds.)
    const checked = "rnb1kbnr/pppp1ppp/8/4p3/5PPq/8/PPPPP2P/RNBQKBNR w KQkq - 1 3";
    expect(itemRuleHolds("reinforcement-bishop", checked, "w", 20)).toBe(false);
    // (v2: the Pawn Pair as the Extra Pawn; the Rook after move 15 and 4 pawns down (a rook: at most 1 up), the Queen after move 12 and 6
    // down (at most 3 up).)
    expect(itemRuleHolds("pawn-pair", start, "w", 30)).toBe(false);
    expect(itemRuleHolds("pawn-pair", noE, "w", 0)).toBe(true);
    const down4 = "rnbqkbnr/pppppppp/8/8/8/8/4PPPP/RNBQKBNR w KQkq - 0 1";
    const down6 = "rnbqkbnr/pppppppp/8/8/8/8/6PP/RNBQKBNR w KQkq - 0 1";
    expect(itemRuleHolds("reserve-rook", down2, "w", 40)).toBe(false);
    expect(itemRuleHolds("reserve-rook", down4, "w", TOWER_SHOP.pieces.rookAfter - 1)).toBe(false);
    expect(itemRuleHolds("reserve-rook", down4, "w", TOWER_SHOP.pieces.rookAfter)).toBe(true);
    expect(itemRuleHolds("queens-return", down4, "w", 40)).toBe(false);
    expect(itemRuleHolds("queens-return", down6, "w", TOWER_SHOP.pieces.queenAfter - 1)).toBe(false);
    expect(itemRuleHolds("queens-return", down6, "w", TOWER_SHOP.pieces.queenAfter)).toBe(true);
    expect(TOWER_SHOP.pieces.rookBehind - 5).toBeGreaterThanOrEqual(-1);
    expect(TOWER_SHOP.pieces.queenBehind - 9).toBeGreaterThanOrEqual(-3);
    // (A second queen with all 8 pawns is more than promotions could make: no square. Queen's Return also waits while every back-rank
    // square is attacked or attacks.)
    expect(itemCandidates("queens-return", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1", "w", 1, 20)).not.toEqual([]);
    expect(itemCandidates("queens-return", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1".replace("RNBQKBNR", "R1BQKB1R"), "w", 1, 20)).toEqual([]);
    // (Both bishops and all 8 pawns: a third bishop is more than promotions could make: no square.)
    expect(itemCandidates("reinforcement-bishop", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKB1R w KQkq - 0 1", "w", 1, 10)).toEqual([]);
  });

  it("the pick: in the window nearest its target; none in it, the nearest to it; never a line where the crowd is mated", () => {
    const s = { swing: [1, 2] as const, target: 1.5, pawnLogit: 0.95 };
    const at = (gain: number) => 1 / (1 + Math.exp(-gain * 0.95));
    expect(pickItem(0.5, [{ fen: "a", crowd: at(0.4) }, { fen: "b", crowd: at(1.4) }, { fen: "c", crowd: at(1.9) }], s)?.fen).toBe("b");
    expect(pickItem(0.5, [{ fen: "a", crowd: at(0.4) }, { fen: "b", crowd: at(0.8) }], s)?.fen).toBe("b");
    expect(pickItem(0.5, [{ fen: "a", crowd: at(3.5) }, { fen: "b", crowd: at(2.6) }, { fen: "c", crowd: at(6) }], s)?.fen).toBe("b");
    expect(pickItem(0.5, [{ fen: "a", crowd: 0, mated: true }, { fen: "b", crowd: at(4) }], s)?.fen).toBe("b");
    expect(pickItem(0.5, [], s)).toBeNull();
    expect(itemGain(0.5, at(1.5))).toBeCloseTo(1.5, 5);
  });
});

describe("tower items: in the match (the runner's step, the boss kit's checks on every position)", () => {
  const floor = (item: PieceItemId, boss: string, seed: number): KitBattle => ({
    boss,
    seed,
    side: "w",
    test: "",
    triggerFrom: 99,
    strikes: [],
    maxMoves: 40,
    opening: KIT_OPENING,
    patch: { towerFloor: 3, towerItems: [{ item, holder: "you" }] } satisfies Partial<Settings>,
  });

  it("each item lands once, as a turn begins, and the battle goes on; one that never lands is left as it was", async () => {
    const landed: Record<string, number> = {};
    for (const item of ITEMS.filter((i) => ["extra-pawn", "reinforcement-bishop", "comeback-knight"].includes(i)))
      for (const [boss, seed] of [["gingerbread", 3], ["clown", 8], ["grex", 21], ["alfil", 5], ["gardener", 12]] as const) {
        let r: MatchRunner | null = null;
        const run = await runBattle(floor(item, boss, seed), null, (runner) => (r = runner));
        expect(run.failures, `${item} against ${boss}`).toEqual([]);
        const plays = r!.state.towerItems ?? [];
        const lands = plays.filter((p) => p.landed).length;
        expect(lands, `${item} against ${boss}`).toBeLessThanOrEqual(1);
        expect(run.events.has("item"), `${item} against ${boss}: its moment`).toBe(lands === 1);
        if (lands) {
          landed[item] = (landed[item] ?? 0) + 1;
          const l = plays[0]!.landed!;
          // (It landed on a turn its rule held: the bishop never before move 10, the knight never before move 12; both only when 2 pawns down.)
          if (item === "reinforcement-bishop") expect(l.at).toBeGreaterThanOrEqual(TOWER_SHOP.pieces.bishopAfter);
          if (item === "comeback-knight") expect(l.at).toBeGreaterThanOrEqual(TOWER_SHOP.pieces.knightAfter);
          expect(l.piece).toBe(item === "extra-pawn" ? "p" : item === "reinforcement-bishop" ? "b" : "n");
          // (Every replay of the game goes through its base: the view's history replays to the board.)
          expect(r!.bossView()!.towerItems?.[0]?.landed?.square).toBe(l.square);
        }
      }
    // (The pawn lands in most battles; the bishop and the knight only where the crowd fell 2 pawns down, and the bishop in one
    // of these at least.)
    expect(landed["extra-pawn"] ?? 0).toBeGreaterThanOrEqual(3);
    expect(landed["reinforcement-bishop"] ?? 0).toBeGreaterThanOrEqual(1);
  }, 240_000);

  it("online: the host's answer must be one of the server's squares; anything else lands the first (the fallback), and a party's two items each land as a step of their own, the second at the same turn's start or later", async () => {
    const settings = kitSettings({ boss: "gingerbread", test: "", maxMoves: 40 }, {
      towerFloor: 3,
      towerItems: [
        { item: "extra-pawn", holder: "uid-a" },
        { item: "extra-pawn", holder: "uid-b" },
      ],
    });
    const r = new MatchRunner({ settings, rng: mulberry32(4), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    // (Play on with the stand-in engine until the first item is due.)
    let due = r.nextStep();
    for (let i = 0; i < 80 && due?.kind !== ITEM_STEP && !r.isOver(); i++) {
      if (due) await r.playStep();
      else if (r.bossToMove()) await r.playBoss();
      else {
        r.deal();
        const fen = r.boards.get(r.state.boards[0]!)!.fen;
        const takes = legalMoves(fen).filter((m) => new Chess(fen).get(m.slice(2, 4) as Square));
        await r.score(new Map([["h0", { move: takes[0] ?? legalMoves(fen)[0]!, thinkMs: 1000 }]]));
      }
      due = r.nextStep();
    }
    expect(due?.kind).toBe(ITEM_STEP);
    const ask = r.stepAsk() as { candidates: string[]; index: number };
    expect(ask.index).toBe(0);
    const fen = r.boards.get(r.state.boards[0]!)!.fen;
    // (A tab's answer that isn't one of them: the first of them lands.)
    const done = r.applyStep("8/8/8/8/8/8/8/8 w - - 0 1", ITEM_STEP);
    expect(r.boards.get(r.state.boards[0]!)!.fen).toBe(ask.candidates[0]);
    expect(done?.step.moment?.(done.result, ITEM_STEP)).toBe("item");
    expect(r.state.towerItems?.[0]?.landed?.square).toBe(placedSquare(fen, ask.candidates[0]!));
    expect(r.state.boss!.powers!.events.at(-1)).toMatchObject({ kind: "item", item: "extra-pawn" });
    // (The second, uid-b's, is a step of its own, with its own rule and squares: at this same turn's start when its rule holds and it has a
    // square, else a later turn's; never two landing in one step.)
    const next = r.nextStep();
    if (next?.kind === ITEM_STEP) expect((r.stepAsk() as { index: number }).index).toBe(1);
    // (The host's answer goes through answerStep by the step's kind, whichever boss is in focus.)
    expect(await answerStep({ boss: "gingerbread", kind: ITEM_STEP, ask: { candidates: [] } }, [fakeEngine()], fen)).toBe("");
  }, 60_000);
});

describe("tower items v2 (Dec 7): the Pawn Pair, the Reserve Rook and Queen's Return against every tower boss with powers", () => {
  it("each lands as its rule allows (the Pawn Pair up to twice, the others once) through the kit's checks on every position, his powers live", async () => {
    const landed: Record<string, number> = {};
    let pairs = 0;
    const ids = towerBosses();
    for (const [i, id] of ids.entries()) {
      const base = kitBattles(kitBosses().find((d) => d.id === id)!, 30)[0]!;
      // (All three carried in at once (one of each, as v2 carries), the test switch's rules holding at once so the big pieces land in a
      // 30-move kit battle; a ninth pawn or a third rook still never.)
      const k: KitBattle = { ...base, seed: base.seed + i, patch: { ...base.patch, towerFloor: 6, towerItemTest: true, towerItems: (["pawn-pair", "reserve-rook", "queens-return"] as const).map((item) => ({ item, holder: "you" })) } };
      let r: MatchRunner | null = null;
      const run = await runBattle(k, null, (runner) => (r = runner));
      expect(run.failures, id).toEqual([]);
      const plays = r!.state.towerItems ?? [];
      for (const [j, p] of plays.entries()) {
        if (!p.landed) continue;
        const item = ["pawn-pair", "reserve-rook", "queens-return"][j]!;
        landed[item] = (landed[item] ?? 0) + 1;
        expect(p.landed.piece, `${item} against ${id}`).toBe(PIECE[item as PieceItemId]);
        expect(p.lands ?? 1, `${item} against ${id}`).toBeLessThanOrEqual(item === "pawn-pair" ? TOWER_SHOP.pieces.pairLands : 1);
        if (item === "pawn-pair" && p.lands === 2) pairs++;
      }
    }
    // (Each lands against most bosses; the pair lands twice in some battles.)
    for (const item of ["pawn-pair", "reserve-rook", "queens-return"]) expect(landed[item] ?? 0, item).toBeGreaterThanOrEqual(Math.floor(ids.length / 3));
    expect(pairs).toBeGreaterThanOrEqual(1);
  }, 300_000);
});

describe("tower items: a holder gone from a party's floor (the review of #1283)", () => {
  it("dropTowerItems: an item whose holder isn't in the room any more never lands (`gone`), the next one's asked instead; one landed stays landed", async () => {
    // (?item=1's start: a pawn down, so an Extra Pawn's rule holds at once; only one can land, as it makes 8 pawns again.)
    const settings = kitSettings({ boss: "gingerbread", test: "", maxMoves: 40 }, {
      towerFloor: 3,
      towerItemTest: true,
      towerItems: [
        { item: "extra-pawn", holder: "uid-a" },
        { item: "extra-pawn", holder: "uid-b" },
        { item: "extra-pawn", holder: "uid-c" },
      ],
    });
    const r = new MatchRunner({ settings, rng: mulberry32(4), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    expect(r.nextStep()?.kind).toBe(ITEM_STEP);
    expect((r.stepAsk() as { index: number }).index).toBe(0);
    // (Uid-a leaves as it's asked: theirs is dropped, and uid-b's is asked instead; asked again, nothing more is dropped.)
    expect(r.dropTowerItems(new Set(["uid-b", "uid-c"]))).toBe(1);
    expect(r.dropTowerItems(new Set(["uid-b", "uid-c"]))).toBe(0);
    expect((r.stepAsk() as { index: number }).index).toBe(1);
    // (Uid-b is kicked while theirs is asked: the ask changes to uid-c's, so the room asks again under a new key (lobby.ts dropGoneItems)
    // and an answer for uid-b's is never landed on it (the delta review of #1283, finding 4). Uid-c's lands where its own answer says.)
    const before = r.stepAsk() as { candidates: string[]; index: number };
    expect(r.dropTowerItems(new Set(["uid-c"]))).toBe(1);
    const fresh = r.stepAsk() as { candidates: string[]; index: number };
    expect(fresh.index).toBe(2);
    expect(JSON.stringify(fresh)).not.toBe(JSON.stringify(before));
    // (Its answer is a square other than the first, so a fallback would show.)
    expect(fresh.candidates.length).toBeGreaterThan(1);
    const fen = r.boards.get(r.state.boards[0]!)!.fen;
    const pick = fresh.candidates.at(-1)!;
    r.applyStep(pick, ITEM_STEP);
    expect(r.state.towerItems?.map((t) => (t.landed ? "landed" : t.gone ? "gone" : "waiting"))).toEqual(["gone", "gone", "landed"]);
    expect(r.state.towerItems?.[2]?.landed?.square).toBe(placedSquare(fen, pick));
    // (Then everyone leaves: the landed one stays landed; nothing is due.)
    expect(r.dropTowerItems(new Set())).toBe(0);
    expect(r.state.towerItems?.[2]?.landed).toBeTruthy();
    expect(r.nextStep()?.kind).not.toBe(ITEM_STEP);
    expect(r.bossView()!.towerItems?.map((t) => !!t.gone)).toEqual([true, true, false]);
    expect(r.state.boss!.powers!.events.filter((e) => e.kind === "item")).toHaveLength(1);
    // (No items on the floor: nothing to drop.)
    expect(new MatchRunner({ settings: { ...settings, towerItems: undefined }, rng: mulberry32(4), engines: [], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" }).dropTowerItems(new Set())).toBe(0);
  }, 60_000);
});

describe("tower items: the engine's pick (real Stockfish)", () => {
  let engine: UciEngine;
  beforeAll(async () => {
    engine = await createNodeEngine({ nodes: TOWER_SHOP.pieces.nodes, hashMb: 16 });
  }, 60_000);
  afterAll(() => engine?.close());

  it("the pawn lands in or near the window, and the bishop or knight on the square worth least", async () => {
    // (Positions near level (the crowd's expected score 0.2 to 0.8), where the window means something: random games are mostly decided.)
    const level: string[] = [];
    for (const fen of positions(120, 77)) {
      if (level.length >= 12) break;
      if (mateInOne(fen)) continue;
      const top = (await engine.topMovesAt(fen, 1, TOWER_SHOP.pieces.nodes))[0];
      if (top && top.expected > 0.2 && top.expected < 0.8) level.push(fen);
    }
    const gains: Record<PieceItemId, number[]> = { "extra-pawn": [], "pawn-pair": [], "reinforcement-bishop": [], "comeback-knight": [], "reserve-rook": [], "queens-return": [] };
    for (const fen of level)
      for (const id of ITEMS.filter((i) => i !== "pawn-pair")) {
        const crowd = fen.split(" ")[1] as "w" | "b";
        const list = itemCandidates(id, fen, crowd, 9, 11);
        if (list.length < 2) continue;
        const scored = await itemScores([engine], fen, list);
        const pick = scored && pickItem(scored.before, scored.outs);
        if (!scored || !pick) continue;
        gains[id].push(pick.gain);
        const each = scored.outs.filter((o) => !o.mated).map((o) => itemGain(scored.before, o.crowd));
        const [lo, hi] = TOWER_SHOP.pieces.swing;
        const off = (g: number) => (g < lo ? lo - g : g > hi ? g - hi : 0);
        // (No other square comes nearer the window than the pick.)
        expect(Math.min(...each.map(off))).toBeCloseTo(off(pick.gain), 1);
      }
    console.log("tower items' gains (pawns):", JSON.stringify(gains));
    expect(gains["extra-pawn"].length + gains["reinforcement-bishop"].length + gains["comeback-knight"].length).toBeGreaterThan(10);
  }, 240_000);
});
