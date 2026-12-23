import { describe, expect, it } from "vitest";
import { BOSS_POWERS, BOSS_ROSTER, DEFAULT_SETTINGS, MOO_CINEMATIC, RAID_SETTINGS, isPlayable, mulberry32, type BossPowerState, type BossState, type SawCut, type Settings } from "@chessroyale/core";
import {
  BOARD_SAW,
  MatchRunner,
  SPLIT,
  SAW_CUT,
  START_FEN,
  applyMove,
  SAWYER,
  SPLIT_TEST_MOVES,
  bossAllowed,
  chooseCut,
  chooseSplit,
  crowdAllowed,
  favouredHalf,
  fenAtPly,
  gameEndWith,
  inCheck,
  initPowers,
  legalMoves,
  marksStop,
  moveEdges,
  pieceAt,
  powerMomentMs,
  bannerWaitMs,
  powerTurn,
  prepareTurn,
  rageOf,
  sawMarks,
  sanLineToUci,
  splitRoom,
  splitSquare,
  stockfishRefuses,
  trackHalves,
  triggerUltimate,
  withPiece,
  SAW_SWAP,
  SAW_SWAP_TEST_CHECK,
  SAW_SWAP_TEST_MOVES,
  fenAfter,
  sawSwapFen,
  sawyerBattle,
  sawyerTurnMs,
  sideToMove,
  swapPlacement,
  swapSquare,
  boardsAgree,
  judgedBoard,
  runQuickJob,
  lookTrusted,
  plainOf,
  agreedBoard,
  applyRecheck,
  recheckAnchor,
  recheckTargets,
  swapIn,
  swapJudged,
  type Battle,
  type EngineLike,
  type JudgeJob,
  type Opening,
} from "../src/index.ts";
import { recordedGame } from "./boss-kit-lib.ts";

/**
 * Sawyer, the raccoon with a saw: his split pawn (his first move a pawn move, then that pawn sawn in two, a second pawn
 * beside it, both tracked), his saw cuts (an edge between two squares nothing may move straight across, every 4 turns
 * for 3) and the board saw (no move across between the d and e files for 5 turns). Cuts block movement, never attacks;
 * never no move, never the only way out of check. See DECISIONS.md, "Sawyer, built".
 */

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
function fakeEngine(score: (fen: string, m: string) => number = (fen, m) => 0.3 + 0.4 * hash(fen + m)): EngineLike {
  return {
    topMoves: async (fen, n) =>
      legalMoves(fen)
        .map((move) => ({ move, expected: score(fen, move) }))
        .sort((a, b) => b.expected - a.expected || (a.move < b.move ? -1 : 1))
        .slice(0, n),
    scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: score(fen, move) })),
    playAtElo: async (fen) => legalMoves(fen).sort()[0]!,
  };
}
const LINE = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5"]);
const opening = (moves: string[]): Opening => ({ id: "o", eco: "", name: "Test", family: "Test", unusual: false, moves, namedPlies: moves.length, expected: { 10: 0.52, 11: 0.48, 12: 0.52 } });

/** An opening with a pawn of his already gone by move 5 (the Scandinavian): room for his split at once. */
const TRADED = sanLineToUci(["e4", "d5", "exd5", "Qxd5", "Nc3", "Qa5", "d4", "Nf6", "Nf3", "c6", "Bc4", "Bf5"]);

function raid(opts: { patch?: Partial<Settings>; seed?: number; engine?: EngineLike | ((r: () => MatchRunner) => EngineLike); line?: string[] } = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, raidOpening: true, bossFixedElo: 2000, bossId: "sawyer", lastStandLoss: 999, lastStandLossFloor: 999, ...opts.patch } as Settings;
  let runner: MatchRunner | null = null;
  const engine = typeof opts.engine === "function" ? opts.engine(() => runner!) : (opts.engine ?? fakeEngine());
  runner = new MatchRunner({ settings, rng: mulberry32(opts.seed ?? 5), engines: [engine], library: [opening(opts.line ?? TRADED)], entrants: [{ id: "h0", name: "H", isBot: false }] });
  return runner;
}
const fenOf = (r: MatchRunner) => r.boards.get(0)!.fen;
/** One crowd turn: you play `move` (or the first allowed move), then the boss replies. Returns the round's judged best move. */
async function turn(r: MatchRunner, move?: string): Promise<string | undefined> {
  r.deal();
  const allowed = r.crowdAllowed() ?? legalMoves(fenOf(r));
  const res = await r.score(new Map([["h0", { move: move ?? [...allowed].sort()[0]!, thinkMs: 1000 }]]));
  if (r.isOver() || r.stageComplete()) return res.boards[0]?.bestMove;
  await r.playBoss();
  return res.boards[0]?.bestMove;
}
/** A boss state for the rules alone (the crowd White unless said). */
function bossWith(fen: string, powers: Partial<BossPowerState>, crowdSide: "w" | "b" = "w", crowdMoves = 3): BossState {
  return { id: "sawyer", crowdSide, crowdMoves, powers: { ...initPowers(1, fen, crowdSide), turn: crowdMoves + 1, split: { turn: 2, pawn: null, square: null, halves: [] }, ...powers } } as unknown as BossState;
}
const cutOf = (a: string, b: string, at = 4) => ({ a, b, at, until: at + 2 });
/** Two lone kings out of the way: a position for a move's geometry alone (a king's two-file step would castle). */
const KINGS = "k6K/8/8/8/8/8/8/8 w - - 0 1";
/** The board layer stops `move` (`fen`: before it) under a saw cut (sawMarks). */
const cutStops = (move: string, cut: SawCut | null | undefined, fen = KINGS): boolean => !!cut && !!marksStop({ edges: sawMarks({ cut }) }, fen, move);
/** The board layer stops `move` (`fen`: before it) under the board saw (sawMarks). */
const sawnStops = (move: string, fen = KINGS): boolean => !!marksStop({ edges: sawMarks({ boardSaw: { at: 1, until: 1 } }) }, fen, move);

describe("Sawyer: who he is", () => {
  it("is on the roster as sawyer (🪚) with saw cuts and the board saw, playable, and weaker underneath for his pawn", () => {
    const def = BOSS_ROSTER.find((b) => b.id === "sawyer")!;
    expect(def).toMatchObject({ name: "Sawyer", icon: "🪚", kit: "Sawyer", powers: { passive: "cuts", ultimate: "boardsaw" } });
    expect(isPlayable(def)).toBe(true);
    for (const o of BOSS_ROSTER.filter((b) => isPlayable(b) && b.offset === -100)) expect(def.offset).toBeLessThan(o.offset);
  });
});

describe("Sawyer's split pawn", () => {
  it("the new half lands beside the pawn, left or right from the seed; one side free: that side; neither: no split", () => {
    const fen = applyMove(applyMove(START_FEN, "e2e4"), "e7e5");
    const seen = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const sq = splitSquare(fen, "e5", "w", seed)!;
      expect(["d5", "f5"]).toContain(sq);
      expect(splitSquare(fen, "e5", "w", seed)).toBe(sq);
      seen.add(sq);
    }
    expect(seen.size).toBe(2);
    // d5 taken: f5; both taken: none.
    const left = withPiece(fen, "d5", { color: "w", type: "n" });
    for (let seed = 0; seed < 10; seed++) expect(splitSquare(left, "e5", "w", seed)).toBe("f5");
    expect(splitSquare(withPiece(left, "f5", { color: "b", type: "n" }), "e5", "w", 3)).toBeNull();
    // At the board's edge, only one side exists.
    const edge = applyMove(applyMove(START_FEN, "e2e4"), "a7a5");
    expect(splitSquare(edge, "a5", "w", 1)).toBe("b5");
    // A White Sawyer (the crowd Black): his pawn's rank, beside it.
    const white = applyMove(START_FEN, "d2d4");
    expect(["c4", "e4"]).toContain(splitSquare(white, "d4", "b", 9));
  });

  it("my call: never where the new pawn attacks one of the crowd's pieces (a fork or a piece won at once)", () => {
    // His pawn on e5, the crowd's knight on c4: a new pawn on d5 would hit the knight; one on f5 hits nothing.
    const fen = "rnbqkbnr/pppp1ppp/8/4p3/2N5/8/PPPPPPPP/R1BQKBNR w KQkq - 0 3";
    for (let seed = 0; seed < 10; seed++) expect(splitSquare(fen, "e5", "w", seed)).toBe("f5");
    // A knight on g4 as well: neither.
    expect(splitSquare(withPiece(fen, "g4", { color: "w", type: "n" }), "e5", "w", 1)).toBeNull();
    // Hitting a pawn is ordinary chess: allowed.
    const pawns = withPiece(withPiece(fen, "c4", { color: "w", type: "p" }), "g4", { color: "w", type: "p" });
    expect(new Set(Array.from({ length: 20 }, (_, s2) => splitSquare(pawns, "e5", "w", s2)))).toEqual(new Set(["d5", "f5"]));
  });

  it("my call: never where the new pawn gives check (or leaves the crowd without a move)", () => {
    // His pawn on e6 beside the crowd's king on e5: a pawn on d6 or f6 would check it.
    const fen = "4k3/8/4p3/4K3/8/8/8/8 w - - 0 1";
    expect(splitSquare(fen, "e6", "w", 1)).toBeNull();
    // With the king on c5, a pawn on d6 would check it (it attacks c5 and e5); f6 doesn't.
    const fen2 = "4k3/8/4p3/2K5/8/8/8/8 w - - 0 1";
    for (let seed = 0; seed < 10; seed++) expect(splitSquare(fen2, "e6", "w", seed)).toBe("f6");
  });

  it("needs room for another pawn of his: fewer than 8, and fewer than 32 pieces on the board (the engine plays no ninth pawn)", () => {
    expect(splitRoom(START_FEN, "b")).toBe(false);
    expect(splitRoom(START_FEN.replace("pppppppp", "ppp1pppp"), "b")).toBe(true);
    // Seven pawns but a full board (a pawn promoted): no room.
    expect(splitRoom("rnbqkbnr/ppp1pppp/8/8/8/3q4/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "b")).toBe(false);
    expect(splitRoom(START_FEN.replace("PPPPPPPP", "PPPP1PPP"), "b")).toBe(false);
    expect(splitRoom(START_FEN.replace("PPPPPPPP", "PPPP1PPP"), "w")).toBe(true);
    // Seven pawns and a promoted queen, the board not full: an eighth pawn would make more pieces than promotions could
    // have (Stockfish refuses that position: stockfishRefuses), so no room; with the queen gone, room.
    const promoted = "4k3/p1pp1ppp/8/q3p3/8/8/8/3qK3 w - - 0 1";
    expect(splitRoom(promoted, "b")).toBe(false);
    expect(stockfishRefuses(withPiece(promoted, "d5", { color: "b", type: "p" }))).toMatch(/promotions/);
    expect(splitRoom(promoted.replace("3qK3", "4K3"), "b")).toBe(true);
    expect(stockfishRefuses(withPiece(promoted.replace("3qK3", "4K3"), "d5", { color: "b", type: "p" }))).toBeNull();
  });

  it("Eric's call: the pawn he moved when it can split; if not, another of his that can, the most central, from the seed; none: null", () => {
    // His pawn just moved to a5, the crowd's pawn on b5 beside it: no square. His others: c7, e6 and h7.
    const fen = "4k3/2p4p/4p3/pP6/8/8/8/4K3 w - - 0 2";
    expect(splitSquare(fen, "a5", "w", 1)).toBeNull();
    const seen = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      const pick = chooseSplit(fen, "a5", "w", seed, 2)!;
      // e6 is the most central (the e file); c7 (c) and h7 (h) aren't picked.
      expect(pick.pawn).toBe("e6");
      expect(pick.square).toBe(splitSquare(fen, "e6", "w", seed));
      seen.add(pick.square);
    }
    expect(seen).toEqual(new Set(["d6", "f6"]));
    // The pawn he moved can split: always that one, even with a more central pawn about.
    const own = "4k3/2p4p/4p3/p7/8/8/8/4K3 w - - 0 2";
    for (let seed = 0; seed < 10; seed++) expect(chooseSplit(own, "a5", "w", seed, 2)).toEqual({ pawn: "a5", square: "b5" });
    // Two as central (d and e): either, from the seed and the turn; the same answer every time for the same ones.
    const two = "4k3/7p/3pp3/pP6/8/8/8/4K3 w - - 0 2";
    const pawns = new Set<string>();
    for (let seed = 0; seed < 30; seed++) {
      const pick = chooseSplit(two, "a5", "w", seed, 3)!;
      expect(chooseSplit(two, "a5", "w", seed, 3)).toEqual(pick);
      expect(pick).toEqual(pick.pawn === "d6" ? { pawn: "d6", square: "c6" } : { pawn: "e6", square: "f6" });
      pawns.add(pick.pawn);
    }
    expect(pawns).toEqual(new Set(["d6", "e6"]));
    // A pawn whose squares would all fork or check is passed over like a blocked one: e6's d6 and f6 would hit the
    // crowd's knights on c5 and g5; c7's b7 and d7 hit nothing.
    const forks = "4k3/2p4p/4p3/pPN3N1/8/8/8/4K3 w - - 0 2";
    expect(splitSquare(forks, "e6", "w", 1)).toBeNull();
    for (let seed = 0; seed < 10; seed++) expect(chooseSplit(forks, "a5", "w", seed, 2)!.pawn).toBe("c7");
    // No pawn of his can split (a5 and h5 both blocked): null, and no pawn moved: the same search.
    const none = "4k3/8/8/pP4Pp/8/8/8/4K3 w - - 0 2";
    expect(chooseSplit(none, "a5", "w", 1, 2)).toBeNull();
    expect(chooseSplit(none, null, "w", 1, 2)).toBeNull();
  });

  it("no pawn of his can split (or his first move wasn't a pawn's): it waits, and comes on his next pawn move that can (the rules, on a board)", () => {
    const run = (fen: string, move: string, split: BossPowerState["split"]) => {
      const boss = bossWith(fen, { split });
      const b = { state: { boss, boards: [0] }, boards: new Map([[0, { fen, history: [move], bases: [] }]]) };
      SAWYER.afterBossMove!(b as unknown as Parameters<NonNullable<typeof SAWYER.afterBossMove>>[0], move);
      return { split: b.state.boss.powers!.split!, fen: b.boards.get(0)!.fen };
    };
    // His first move, a6-a5: the crowd's pawns beside both of his: no split, waiting.
    const blocked = "4k3/8/8/pP4Pp/8/8/8/4K3 w - - 0 2";
    const first = run(blocked, "a6a5", undefined);
    expect(first.split).toEqual({ turn: 4, pawn: "a5", square: null, halves: [], waiting: true });
    expect(first.fen).toBe(blocked);
    // Waiting, another blocked pawn move: still waiting, nothing changes.
    const still = run(blocked, "h6h5", first.split);
    expect(still.split).toEqual(first.split);
    // Waiting, h5-h4: g4 is free, so h4 is sawn in two now.
    const open = "4k3/8/8/pP4P1/7p/8/8/4K3 w - - 0 3";
    const now = run(open, "h5h4", first.split);
    expect(now.split).toEqual({ turn: 4, pawn: "h4", square: "g4", halves: [{ square: "g4", side: "a" }, { square: "h4", side: "h" }] });
    expect(pieceAt(now.fen, "g4")).toEqual({ color: "b", type: "p" });
    // His first move a king's (a check left him no pawn move, so the rule lifted): it waits too, and comes on his
    // first pawn move with room.
    const king = run("4k3/8/8/pP4P1/7p/8/8/4K3 w - - 0 2", "f7e8", undefined);
    expect(king.split).toEqual({ turn: 4, pawn: null, square: null, halves: [], waiting: true });
    expect(run(open, "h5h4", king.split).split).toMatchObject({ pawn: "h4", square: "g4" });
  });

  it("the pawn he moved can't split: another of his is sawn in two, the moment the same (a whole battle)", async () => {
    // The Scandinavian, 6.Ne5 e6: e6 has no square (d6 would hit the knight on e5, f6 is his knight's), so c6 (to b6;
    // d6 hits the knight too) or f7 (to e7) splits.
    const picked = new Set<string>();
    for (let seed = 1; seed <= 8; seed++) {
      const r = raid({ seed });
      r.deal();
      await r.score(new Map([["h0", { move: "f3e5", thinkMs: 1000 }]]));
      expect(splitSquare(applyMove(fenOf(r), "e7e6"), "e6", "w", 1)).toBeNull();
      r.applyBossMove("e7e6");
      const split = r.boss!.powers!.split!;
      expect(split.waiting).toBeUndefined();
      expect(["c6", "f7"]).toContain(split.pawn);
      expect(split.square).toBe(split.pawn === "f7" ? "e7" : "b6");
      expect(pieceAt(fenOf(r), split.square!)).toEqual({ color: "b", type: "p" });
      expect(r.boss!.powers!.events).toContainEqual({ kind: "split", turn: 2, square: split.square, squares: [split.pawn, split.square] });
      const board = r.boards.get(0)!;
      expect(fenAtPly(board.history, board.history.length, board.bases)).toBe(board.fen);
      picked.add(split.pawn!);
    }
    expect(picked).toEqual(new Set(["c6", "f7"]));
  });

  it("with all 8 of his pawns on the board, the split waits, and comes on his first pawn move once one of them is gone", async () => {
    const r = raid({ line: LINE });
    // 6.Bxc6: his first move must be a pawn's: dxc6. Still 8 pawns: no split yet.
    r.deal();
    await r.score(new Map([["h0", { move: "a4c6", thinkMs: 1000 }]]));
    expect(r.bossAllowed()!.every((m) => pieceAt(fenOf(r), m.slice(0, 2))!.type === "p")).toBe(true);
    r.applyBossMove("d7c6");
    expect(r.boss!.powers!.split).toEqual({ turn: 2, pawn: "c6", square: null, halves: [], waiting: true });
    expect(r.boss!.powers!.events.map((e) => e.kind)).not.toContain("split");
    expect(r.boards.get(0)!.fen.split(" ")[0]!.split("").filter((c) => c === "p").length).toBe(8);
    // Not his first move any more: any move.
    expect(r.bossAllowed()).toBeNull();
    // 7.Nxe5 takes a pawn of his; his next move isn't a pawn's: still waiting.
    r.deal();
    await r.score(new Map([["h0", { move: "f3e5", thinkMs: 1000 }]]));
    r.applyBossMove("d8d4");
    expect(r.boss!.powers!.split!.waiting).toBe(true);
    // His first pawn move after it: the split, and its moment.
    r.deal();
    await r.score(new Map([["h0", { move: "d2d3", thinkMs: 1000 }]]));
    r.applyBossMove("b7b5");
    const split = r.boss!.powers!.split!;
    expect(split.waiting).toBeUndefined();
    expect(split).toMatchObject({ turn: 4, pawn: "b5" });
    expect(["a5", "c5"]).toContain(split.square);
    expect(pieceAt(fenOf(r), split.square!)).toEqual({ color: "b", type: "p" });
    expect(r.boss!.powers!.events).toContainEqual(expect.objectContaining({ kind: "split", turn: 4 }));
    const board = r.boards.get(0)!;
    expect(fenAtPly(board.history, board.history.length, board.bases)).toBe(board.fen);
  });

  it("his first move is a pawn move; then the pawn is sawn in two: a second pawn beside it, a base where it changed", async () => {
    let splits = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const r = raid({ seed });
      expect(r.boss!.id).toBe("sawyer");
      expect(r.boss!.powers!.split).toBeUndefined();
      expect(r.boss!.powers!.nextPassive).toBe(BOSS_POWERS.sawFirst);
      r.deal();
      await r.score(new Map([["h0", { move: [...(r.crowdAllowed() ?? legalMoves(fenOf(r)))].sort()[0]!, thinkMs: 1000 }]]));
      // His turn: only pawn moves.
      const before = fenOf(r);
      const allowed = r.bossAllowed()!;
      expect(allowed.length).toBeGreaterThan(0);
      for (const m of allowed) expect(pieceAt(before, m.slice(0, 2))!.type).toBe("p");
      await r.playBoss();
      const board = r.boards.get(0)!;
      const move = board.lastMove!;
      expect(pieceAt(before, move.slice(0, 2))!.type).toBe("p");
      const split = r.boss!.powers!.split!;
      expect(split.turn).toBe(2);
      const plain = applyMove(before, move);
      // The pawn he moved, unless it had no square to split into (then another of his: see the fallback's tests).
      if (split.pawn !== move.slice(2, 4)) expect(splitSquare(plain, move.slice(2, 4), "w", r.boss!.powers!.seed)).toBeNull();
      if (split.square) {
        splits++;
        expect(split.square[1]).toBe(split.pawn![1]);
        expect(Math.abs(split.square.charCodeAt(0) - split.pawn!.charCodeAt(0))).toBe(1);
        expect(board.fen).toBe(withPiece(plain, split.square, { color: "b", type: "p" }));
        expect(board.bases).toContainEqual({ ply: board.history.length, fen: board.fen });
        expect(fenAtPly(board.history, board.history.length, board.bases)).toBe(board.fen);
        // The two halves, each with its side of the cut.
        expect(split.halves.map((h) => h.square).sort()).toEqual([split.pawn, split.square].sort());
        expect(split.halves.find((h) => h.side === "a")!.square < split.halves.find((h) => h.side === "h")!.square).toBe(true);
        // Its moment as the crowd's 2nd turn begins (after his move shows).
        expect(r.boss!.powers!.events).toContainEqual({ kind: "split", turn: 2, square: split.square, squares: [split.pawn, split.square] });
        expect(r.bossView()!.powers!.split).toEqual(split);
      } else expect(board.fen).toBe(plain);
      // Not his first move any more: anything goes.
      await turn(r);
      expect(r.boss!.powers!.split).toEqual(expect.objectContaining({ turn: 2 }));
    }
    expect(splits).toBeGreaterThan(0);
    expect(powerMomentMs([{ kind: "split" }])).toBe(SPLIT.total + bannerWaitMs("split"));
  });

  it("the moves after it replay from the split, and the game goes on (a move only legal with the new pawn)", async () => {
    const r = raid({ seed: 3 });
    for (let i = 0; i < 6 && !r.isOver(); i++) await turn(r);
    const board = r.boards.get(0)!;
    expect(fenAtPly(board.history, board.history.length, board.bases)).toBe(board.fen);
    expect(gameEndWith(board.history, board.bases)).toBeNull();
    // Every half still listed stands on one of his pawns.
    for (const h of r.boss!.powers!.split!.halves) expect(pieceAt(board.fen, h.square)).toEqual({ color: "b", type: "p" });
  });

  it("tracks the halves through moves, captures (en passant too) and promotion", () => {
    const halves = [
      { square: "d5", side: "a" as const },
      { square: "e5", side: "h" as const },
    ];
    // A half moves: it goes with the move.
    const f1 = "4k3/8/8/4p3/3p4/8/8/4K3 w - - 0 1";
    expect(trackHalves(halves, "d5d4", f1, "b")).toEqual([{ square: "d4", side: "a" }, { square: "e5", side: "h" }]);
    // The crowd takes one: it's gone.
    const f2 = "4k3/8/8/3Pp3/8/8/8/4K3 b - - 0 1";
    expect(trackHalves(halves, "c4d5", f2, "b")).toEqual([{ square: "e5", side: "h" }]);
    // En passant: the half on e5 (just stepped e7-e5) taken by d5xe6.
    const ep = [{ square: "e5", side: "h" as const }];
    const f3 = "4k3/8/4P3/8/8/8/8/4K3 b - - 0 1";
    expect(trackHalves(ep, "d5e6", f3, "b")).toEqual([]);
    // A half promotes: a whole queen now, no half.
    const pro = [{ square: "a2", side: "a" as const }, { square: "h4", side: "h" as const }];
    const f4 = "4k3/8/8/8/7p/8/8/q3K3 w - - 0 1";
    expect(trackHalves(pro, "a2a1q", f4, "b")).toEqual([{ square: "h4", side: "h" }]);
    // Someone else's move leaves them be.
    const f5 = "4k3/8/8/3pp3/8/8/8/3K4 b - - 1 1";
    expect(trackHalves(halves, "e1d1", f5, "b")).toEqual(halves);
  });

  it("in a battle the halves follow the board: taken, they're gone", async () => {
    // The crowd takes a half whenever it can (the engine prefers it).
    const r = raid({
      seed: 2,
      engine: (get) => fakeEngine((fen, m) => (get().boss?.powers?.split?.halves.some((h) => h.square === m.slice(2, 4)) ? 0.99 : 0.3 + 0.4 * hash(fen + m))),
    });
    for (let i = 0; i < 14 && !r.isOver(); i++) {
      r.deal();
      const fen = fenOf(r);
      const allowed = r.crowdAllowed() ?? legalMoves(fen);
      const halves = r.boss!.powers!.split?.halves ?? [];
      const take = allowed.find((m) => halves.some((h) => h.square === m.slice(2, 4)));
      await r.score(new Map([["h0", { move: take ?? [...allowed].sort()[0]!, thinkMs: 1000 }]]));
      for (const h of r.boss!.powers!.split?.halves ?? []) expect(pieceAt(fenOf(r), h.square)).toEqual({ color: "b", type: "p" });
      if (take) expect((r.boss!.powers!.split?.halves ?? []).some((h) => h.square === take.slice(2, 4))).toBe(false);
      if (r.isOver() || r.stageComplete()) break;
      await r.playBoss();
      for (const h of r.boss!.powers!.split?.halves ?? []) expect(pieceAt(fenOf(r), h.square)).toEqual({ color: "b", type: "p" });
    }
  });
});

describe("Sawyer's saw cuts", () => {
  it("block straight moves across their edge: sliders, pawns and the king; a piece still lands from another side", () => {
    // A rook's slide crosses every edge on its way.
    expect(moveEdges("a1a4")).toEqual([{ a: "a1", b: "a2" }, { a: "a2", b: "a3" }, { a: "a3", b: "a4" }]);
    expect(cutStops("a1a4", cutOf("a2", "a3"))).toBe(true);
    expect(cutStops("a1a2", cutOf("a2", "a3"))).toBe(false);
    expect(cutStops("h1d1", cutOf("d1", "e1"))).toBe(true);
    expect(cutStops("d8d1", cutOf("d4", "d5"))).toBe(true);
    // A pawn's push and double step.
    expect(cutStops("e2e4", cutOf("e3", "e4"))).toBe(true);
    expect(cutStops("e2e4", cutOf("e2", "e3"))).toBe(true);
    expect(cutStops("e2e3", cutOf("e3", "e4"))).toBe(false);
    expect(cutStops("e7e5", cutOf("e5", "e6"))).toBe(true);
    // The king's step.
    expect(cutStops("e1e2", cutOf("e1", "e2"))).toBe(true);
    expect(cutStops("e1d1", cutOf("d1", "e1"))).toBe(true);
    // Landing on e4 from d4 (another side) is fine.
    expect(cutStops("d4e4", cutOf("e3", "e4"))).toBe(false);
    expect(cutStops("e5e4", cutOf("e3", "e4"))).toBe(false);
  });

  it("knights jump a cut, and diagonal moves pass at the corners (a bishop, a pawn's capture, the king's diagonal step)", () => {
    expect(moveEdges("g1f3")).toEqual([]);
    expect(moveEdges("b1d2")).toEqual([]);
    expect(cutStops("g1f3", cutOf("g1", "g2"))).toBe(false);
    expect(cutStops("f1c4", cutOf("e1", "e2"))).toBe(false);
    expect(cutStops("e4d5", cutOf("d4", "e4"))).toBe(false);
    expect(cutStops("e1f2", cutOf("e1", "e2"))).toBe(false);
  });

  it("castling: blocked by a cut on the king's way or the rook's", () => {
    const castle = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
    expect(moveEdges("e1g1", castle)).toEqual([{ a: "e1", b: "f1" }, { a: "f1", b: "g1" }, { a: "g1", b: "h1" }]);
    expect(cutStops("e1g1", cutOf("f1", "g1"), castle)).toBe(true);
    expect(cutStops("e1g1", cutOf("g1", "h1"), castle)).toBe(true); // the rook's way
    expect(cutStops("e1c1", cutOf("a1", "b1"), castle)).toBe(true); // the rook's way
    expect(cutStops("e1c1", cutOf("c1", "d1"), castle)).toBe(true);
    expect(cutStops("e1g1", cutOf("c1", "d1"), castle)).toBe(false);
    expect(cutStops("e1g1", cutOf("e1", "e2"), castle)).toBe(false);
    // In a battle: the allowed moves leave out castling across the cut, keep the other side's.
    const allowed = crowdAllowed(bossWith(castle, { cut: cutOf("f1", "g1") }), castle)!;
    expect(allowed).not.toContain("e1g1");
    expect(allowed).toContain("e1c1");
    // And for the boss (Black), the same.
    const black = "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1";
    const his = bossAllowed(bossWith(black, { cut: cutOf("b8", "c8") }), black)!;
    expect(his).not.toContain("e8c8");
    expect(his).toContain("e8g8");
  });

  it("checks still count across a cut (it stops moves, never attacks)", () => {
    // His rook on e8 checks the crowd's king on e1 straight through a cut on e4-e5.
    const fen = "4r1k1/8/8/8/8/8/8/4K3 w - - 0 1";
    const boss = bossWith(fen, { cut: cutOf("e4", "e5") });
    expect(inCheck(fen)).toBe(true);
    const allowed = crowdAllowed(boss, fen) ?? legalMoves(fen);
    // Only real escapes: nothing that ignores the check.
    expect(allowed.sort()).toEqual(legalMoves(fen).sort());
    expect(allowed).not.toContain("e1e2");
    // And a piece pinned across a cut stays pinned (its moves off the line aren't legal at all).
    const pin = "4r1k1/8/8/8/8/8/4N3/4K3 w - - 0 1";
    const pinned = crowdAllowed(bossWith(pin, { cut: cutOf("e4", "e5") }), pin) ?? legalMoves(pin);
    expect(pinned.some((m) => m.startsWith("e2"))).toBe(false);
  });

  it("a side whose only legal moves cross a cut may play them; a cut never blocks the only way out of check", () => {
    // The king's only move, h1-g1, crosses the cut: allowed.
    const only = "7k/8/8/8/8/6p1/6P1/7K w - - 0 1";
    expect(legalMoves(only)).toEqual(["h1g1"]);
    expect(crowdAllowed(bossWith(only, { cut: cutOf("g1", "h1") }), only)).toBeNull();
    // In check, the only escape (h1-h2) crosses the cut: allowed.
    const check = "6k1/8/8/8/8/8/6P1/r6K w - - 0 1";
    expect(inCheck(check)).toBe(true);
    expect(legalMoves(check)).toEqual(["h1h2"]);
    expect(crowdAllowed(bossWith(check, { cut: cutOf("h1", "h2") }), check)).toBeNull();
    // Two ways out, one across the cut: the other one.
    const two = "6k1/8/8/8/8/8/8/r6K w - - 0 1";
    expect(legalMoves(two).sort()).toEqual(["h1g2", "h1h2"]);
    expect(crowdAllowed(bossWith(two, { cut: cutOf("h1", "h2") }), two)).toEqual(["h1g2"]);
    // The board saw, the same: a king whose only moves cross between the d and e files may play them.
    const saw = "2r4k/8/8/8/1n1K4/8/8/8 w - - 0 1";
    expect(legalMoves(saw).sort()).toEqual(["d4e3", "d4e4", "d4e5"]);
    expect(crowdAllowed(bossWith(saw, { boardSaw: { at: 4, until: 8 } }), saw)).toBeNull();
    // The boss is lifted the same way.
    const his = "7k/6p1/6P1/8/8/8/8/7K b - - 0 1";
    expect(legalMoves(his)).toEqual(["h8g8"]);
    expect(bossAllowed(bossWith(his, { cut: cutOf("g8", "h8") }), his)).toBeNull();
  });

  it("are sawn on an edge of the crowd's half that one of its legal moves crosses, from the seed", () => {
    for (const fen of [START_FEN, "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", "2r2rk1/1p1q1ppp/p2p1n2/4p3/4P3/1PN1QP2/P1P3PP/2KR3R w - - 2 18"]) {
      const crossed = new Set(legalMoves(fen).flatMap((m) => moveEdges(m, fen).map((e) => `${e.a}-${e.b}`)));
      const picks = new Set<string>();
      for (let seed = 0; seed < 60; seed++) {
        const e = chooseCut(fen, "w", seed, 3)!;
        expect(Number(e.a[1])).toBeLessThanOrEqual(4);
        expect(Number(e.b[1])).toBeLessThanOrEqual(4);
        expect(crossed.has(`${e.a}-${e.b}`)).toBe(true);
        expect(chooseCut(fen, "w", seed, 3)).toEqual(e);
        picks.add(`${e.a}-${e.b}`);
      }
      expect(picks.size).toBeGreaterThan(2);
    }
    const black = applyMove(START_FEN, "e2e4");
    for (let seed = 0; seed < 20; seed++) expect(Number(chooseCut(black, "b", seed, 3)!.a[1])).toBeGreaterThanOrEqual(5);
  });

  it("every 4 crowd turns from the 3rd, for 3 turns then a turn's gap, blocking both sides; a cut turn is a power turn; the judge plays by it", async () => {
    // The engine likes moves across the cut best: the judge must still pick an allowed one.
    const r = raid({ patch: { bossMaxMoves: 30 }, engine: (get) => fakeEngine((fen, m) => (cutStops(m, get().boss?.powers?.cut, fen) ? 0.97 : 0.3 + 0.4 * hash(fen + m))) });
    const seen: { turn: number; cut: string | null }[] = [];
    let judged = 0;
    for (let i = 0; i < 14 && !r.isOver(); i++) {
      const b = r.boss!;
      const cut = b.powers!.cut ?? null;
      seen.push({ turn: b.powers!.turn, cut: cut ? `${cut.a}-${cut.b}` : null });
      const fen = fenOf(r);
      const allowed = r.crowdAllowed();
      if (cut) {
        for (const m of allowed ?? legalMoves(fen)) if (allowed) expect(cutStops(m, cut, fen)).toBe(false);
        expect(powerTurn(b)).toBe(true);
        expect(r.bossView()!.powers!.cut).toEqual(cut);
        if (cut.at === b.powers!.turn) expect(b.powers!.events).toContainEqual({ kind: "cut", turn: cut.at, square: cut.a, squares: [cut.a, cut.b] });
      } else if (b.powers!.turn > 2) expect(powerTurn(b)).toBe(false);
      const best = await turn(r);
      if (cut && allowed && best) {
        expect(allowed).toContain(best);
        judged++;
      }
      // His own move didn't cross it either, while it was there.
      const board = r.boards.get(0)!;
      const last = board.lastMove!;
      if (cut && cut.until >= r.boss!.crowdMoves) expect(cutStops(last, cut, fenAtPly(board.history, board.history.length - 1, board.bases))).toBe(false);
    }
    const on = seen.filter((s) => s.cut).map((s) => s.turn);
    expect(on.slice(0, 9)).toEqual([3, 4, 5, 7, 8, 9, 11, 12, 13]);
    expect(seen.find((s) => s.turn === 3)!.cut).toBe(seen.find((s) => s.turn === 5)!.cut);
    expect(seen.find((s) => s.turn === 6)!.cut).toBeNull();
    expect(judged).toBeGreaterThan(0);
    expect(powerMomentMs([{ kind: "cut" }])).toBe(SAW_CUT.ms + bannerWaitMs("cut"));
  });
});

describe("Sawyer's board saw", () => {
  it("no move crosses between the d and e files, knights and castling included", () => {
    expect(sawnStops("d4e5")).toBe(true);
    expect(sawnStops("e4d5")).toBe(true);
    expect(sawnStops("d2e4")).toBe(true); // a knight
    expect(sawnStops("g1f3")).toBe(false);
    expect(sawnStops("b1d2")).toBe(false);
    expect(sawnStops("a1h1")).toBe(true);
    expect(sawnStops("e1c1")).toBe(true); // castling long
    expect(sawnStops("e1g1")).toBe(false);
    expect(sawnStops("d1d8")).toBe(false);
    const fen = "r3k2r/pppq1ppp/2n2n2/3pp3/3PP3/2N2N2/PPPQ1PPP/R3K2R w KQkq - 0 1";
    const allowed = crowdAllowed(bossWith(fen, { boardSaw: { at: 4, until: 8 } }), fen)!;
    expect(allowed.length).toBeGreaterThan(0);
    for (const m of allowed) expect(sawnStops(m, fen)).toBe(false);
    expect(allowed).toContain("e1g1");
    expect(allowed).not.toContain("e1c1");
    const black = fen.replace(" w ", " b ");
    for (const m of bossAllowed(bossWith(black, { boardSaw: { at: 4, until: 8 } }), black)!) expect(sawnStops(m, black)).toBe(false);
  });

  it("knows which half favors him on material", () => {
    expect(favouredHalf(START_FEN, "w")).toBeNull();
    // The crowd (White) without its a1 rook: files a-d are his.
    expect(favouredHalf(START_FEN.replace("RNBQKBNR", "1NBQKBNR"), "w")).toBe("a-d");
    // Without its g1 knight: e-h.
    expect(favouredHalf(START_FEN.replace("RNBQKBNR", "RNBQKB1R"), "w")).toBe("e-h");
    // For a Black crowd, the other way round.
    expect(favouredHalf(START_FEN.replace("rnbqkbnr", "rnbqkb1r"), "b")).toBe("e-h");
    expect(favouredHalf(START_FEN.replace("rnbqkbnr", "rnbqkb1r"), "w")).toBeNull();
  });

  it("needs the meter full, turn 10 or later and a half his: the warning, then the saw for 5 turns, then the halves rejoin", () => {
    const even = START_FEN;
    const his = START_FEN.replace("RNBQKBNR", "1NBQKBNR");
    // (No cuts in the way: the passive is held off.)
    const at = (fen: string, turn: number, p: Partial<BossPowerState> = {}) => prepareTurn(bossWith(fen, { turn: turn - 1, charge: 100, nextPassive: 99, ...p }, "w", turn - 1), fen);
    // The meter full, a half his, but turn 9: nothing.
    expect(at(his, 9).powers!.warnAt).toBeUndefined();
    // Turn 10 but no half his: nothing.
    expect(at(even, 10).powers!.warnAt).toBeUndefined();
    // The meter not full: nothing.
    expect(at(his, 10, { charge: 20 }).powers!.warnAt).toBeUndefined();
    // All three: the warning.
    const warned = at(his, 10);
    expect(warned.powers!.warnAt).toBe(10);
    expect(warned.powers!.events).toContainEqual({ kind: "warn", turn: 10 });
    // The next turn, the saw (whatever the material by then: the warning promised it).
    const sawn = prepareTurn({ ...warned, crowdMoves: 10 }, even);
    expect(sawn.powers!.ultAt).toBe(11);
    expect(sawn.powers!.boardSaw).toEqual({ at: 11, until: 15 });
    expect(sawn.powers!.events).toContainEqual({ kind: "boardsaw", turn: 11 });
    expect(rageOf({ ...sawn, crowdMoves: 11 })).toBe(0);
    // Through turn 15, then gone; the meter held empty all the while (nothing gathers), filling again from turn 16.
    let s = sawn;
    for (let t = 12; t <= 17; t++) {
      s = prepareTurn({ ...s, crowdMoves: t - 1, powers: { ...s.powers!, judged: 0.9 } }, even);
      expect(!!s.powers!.boardSaw).toBe(t <= 15);
      expect(powerTurn(s)).toBe(t <= 15);
      expect(s.powers!.ultAt === undefined).toBe(t >= 16);
      if (t <= 16) expect(rageOf(s)).toBe(0);
      else expect(rageOf(s)).toBeGreaterThan(0);
    }
    expect(powerMomentMs([{ kind: "boardsaw" }])).toBe(BOARD_SAW.total + bannerWaitMs("boardsaw"));
  });

  it("the test switch: warned as turn 2 begins and sawn on turn 3, whatever the board; the trigger: as the next turn begins", recordedGame(async () => {
    const r = raid({ patch: { bossPowerTest: "boardsaw" } });
    await turn(r);
    expect(r.boss!.powers!.warnAt).toBe(2);
    await turn(r);
    expect(r.boss!.powers!.ultAt).toBe(3);
    expect(r.boss!.powers!.boardSaw).toEqual({ at: 3, until: 7 });
    for (const m of r.crowdAllowed() ?? []) expect(sawnStops(m, fenOf(r))).toBe(false);
    expect(r.bossView()!.powers!.boardSaw).toEqual({ at: 3, until: 7 });
    // The cut that was due on turn 3 waits through the board saw (turns 3 to 7) and the turn after it: the quiet around an ultimate
    // (BOSS_POWERS.ultQuiet, Eric, Dec 13). Then it comes.
    while (r.boss!.powers!.turn < 9) {
      expect(r.boss!.powers!.cut ?? null, `turn ${r.boss!.powers!.turn}`).toBeNull();
      await turn(r);
    }
    expect(r.boss!.powers!.turn).toBe(9);
    expect(r.boss!.powers!.cut).toBeTruthy();

    const t = raid();
    await turn(t);
    expect(triggerUltimate(t.boss).ok).toBe(true);
    expect(t.triggerUltimate()).toBe(true);
    await turn(t);
    expect(t.boss!.powers!.warnAt).toBeUndefined();
    expect(t.boss!.powers!.boardSaw).toEqual({ at: 3, until: 7 });
    expect(t.triggerUltimate()).toBe(false);
  }));
});

describe("Sawyer's split test switch (?power=split)", () => {
  it("starts a few moves in, a pawn of his gone and the crowd to move, either side; his first move, a pawn's, splits at once", async () => {
    for (const side of ["w", "b"] as const) {
      const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 2000, bossId: "sawyer", lastStandLoss: 999, lastStandLossFloor: 999, bossPowerTest: "split" } as Settings;
      const r = new MatchRunner({ settings, rng: mulberry32(5), engines: [fakeEngine()], library: [opening(LINE)], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: side });
      expect(r.boss!.crowdSide).toBe(side);
      expect(r.boards.get(0)!.history).toEqual(SPLIT_TEST_MOVES[side]);
      expect(fenOf(r).split(" ")[1]).toBe(side);
      const his = side === "w" ? "p" : "P";
      expect([...fenOf(r).split(" ")[0]!].filter((c) => c === his)).toHaveLength(7);
      expect(splitRoom(fenOf(r), side === "w" ? "b" : "w")).toBe(true);
      await turn(r);
      const sp = r.boss!.powers!.split!;
      expect(sp.square, side).toBeTruthy();
      expect(sp.waiting).toBeUndefined();
    }
  });
});

describe("Sawyer's Saw Swap (Eric, Nov 20: once a battle, in check with his king on his half, his half's two 4 x 4 blocks swapped)", () => {
  /** The test switch's battle (?power=sawswap), the crowd on `side`; `patch`: other settings (a tower floor). */
  const swapRaid = (side: "w" | "b", patch: Partial<Settings> = {}) => {
    const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 2000, bossId: "sawyer", lastStandLoss: 999, lastStandLossFloor: 999, bossPowerTest: "sawswap", ...patch } as Settings;
    return new MatchRunner({ settings, rng: mulberry32(5), engines: [fakeEngine()], library: [opening(LINE)], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: side });
  };
  /** The crowd's move now (scored), the boss's reply not yet played. */
  const crowdPlays = async (r: MatchRunner, move: string) => {
    r.deal();
    await r.score(new Map([["h0", { move, thinkMs: 1000 }]]));
  };
  const battleOf = (r: MatchRunner) => (r as unknown as { battle: Battle }).battle;
  /** The test switch's position after the crowd's check, him to move. */
  const checked = (side: "w" | "b") => applyMove(fenAfter([...SAW_SWAP_TEST_MOVES[side]]), SAW_SWAP_TEST_CHECK[side]);

  it("the swap: his half's two 4 x 4 blocks trade places, every piece 4 files over on its own rank, both colors; the rest stays", () => {
    // (The crowd White: Bb5+ against his king on e8; the crowd Black: ...Bb4+ against his king on e1.)
    expect(sawSwapFen(checked("w"), "b")).toBe("kbnrrnbq/ppppppp1/8/5B2/8/2N5/PPPP1PPP/R1BQK1NR b KQ - 0 4");
    expect(sawSwapFen(checked("b"), "w")).toBe("rnbqk1nr/pppp1ppp/4p3/8/5bPP/8/PPPPPP2/KBNRRNBQ w kq - 0 3");
    expect(swapSquare("e8", "b")).toBe("a8");
    expect(swapSquare("b5", "b")).toBe("f5");
    expect(swapSquare("b4", "b")).toBe("b4");
    expect(swapSquare("e1", "w")).toBe("a1");
    expect(swapSquare("d4", "w")).toBe("h4");
    expect(swapSquare("d5", "w")).toBe("d5");
    // (The same swap undoes it, for the screens: the board before it from the one after.)
    for (const side of ["w", "b"] as const) {
      const boss = side === "w" ? "b" : "w";
      expect(swapPlacement(swapPlacement(checked(side), boss), boss)).toBe(checked(side));
    }
  });

  it("his castling rights go (the crowd's stay), en passant goes, the fifty-move count starts again, he's still to move", () => {
    const after = sawSwapFen(checked("w"), "b")!.split(" ");
    expect(after[1]).toBe("b");
    expect(after[2]).toBe("KQ");
    expect(after[3]).toBe("-");
    expect(after[4]).toBe("0");
    // (An en passant square in the position before: gone after.)
    const ep = "rnbqkbnr/ppp1pppp/8/1B6/3pP3/8/PPPP1PPP/RNBQK1NR b KQkq e3 0 3";
    expect(inCheck(ep)).toBe(true);
    expect(sawSwapFen(ep, "b")!.split(" ").slice(2, 4)).toEqual(["KQ", "-"]);
    const black = sawSwapFen(checked("b"), "w")!.split(" ");
    expect(black[2]).toBe("kq");
    expect(stockfishRefuses(sawSwapFen(checked("w"), "b")!)).toBeNull();
    expect(stockfishRefuses(sawSwapFen(checked("b"), "w")!)).toBeNull();
  });

  it("only when it qualifies: in check, his king on his half, and the swap leaves him out of check, the crowd's king safe and a move", () => {
    // Not in check (him to move, the same position before the crowd's check): none.
    const quiet = applyMove(fenAfter([...SAW_SWAP_TEST_MOVES.w]), "g1f3");
    expect(inCheck(quiet)).toBe(false);
    expect(sawSwapFen(quiet, "b")).toBeNull();
    // Not his move: none.
    expect(sawSwapFen(fenAfter([...SAW_SWAP_TEST_MOVES.w]), "b")).toBeNull();
    // His king on the crowd's half (d4, in check from the rook on d1): none.
    expect(sawSwapFen("8/8/8/8/3k4/8/8/3RK3 b - - 0 1", "b")).toBeNull();
    // Still in check after it (the king goes from e8 to a8, where the rook on a1 sees him): none.
    const still = "4k3/8/8/8/8/8/8/R3R1K1 b - - 0 1";
    expect(inCheck(still)).toBe(true);
    expect(sawSwapFen(still, "b")).toBeNull();
    // The crowd's king attacked after it (its king on c7 goes to g7, on his bishop's diagonal from a1): none.
    const exposed = "4k3/2K5/8/8/8/8/8/b3R3 b - - 0 1";
    expect(inCheck(exposed)).toBe(true);
    expect(sawSwapFen(exposed, "b")).toBeNull();
    // (Out of check with a move: it comes, either side.)
    expect(sawSwapFen("4k3/8/8/8/8/8/8/4R1K1 b - - 0 1", "b")).toBe("k7/8/8/8/8/8/8/4R1K1 b - - 0 1");
    expect(sawSwapFen("4r1k1/8/8/8/8/8/8/4K3 w - - 0 1", "w")).toBe("4r1k1/8/8/8/8/8/8/K7 w - - 0 1");
  });

  it("?power=sawswap: a few moves in, the crowd to move; its check lands and he swaps out of it before his move, either side", async () => {
    for (const side of ["w", "b"] as const) {
      const r = swapRaid(side);
      const boss = side === "w" ? "b" : "w";
      expect(r.boss!.crowdSide).toBe(side);
      expect(r.boards.get(0)!.history).toEqual(SAW_SWAP_TEST_MOVES[side]);
      expect(sideToMove(fenOf(r))).toBe(side);
      await crowdPlays(r, SAW_SWAP_TEST_CHECK[side]);
      const board = r.boards.get(0)!;
      const want = sawSwapFen(checked(side), boss)!;
      expect(board.fen, side).toBe(want);
      // (A base at this ply: the history keeps every move; the last move's squares cleared.)
      expect(board.history.at(-1)).toBe(SAW_SWAP_TEST_CHECK[side]);
      expect(board.bases).toContainEqual({ ply: board.history.length, fen: want });
      expect(fenAtPly(board.history, board.history.length, board.bases)).toBe(want);
      expect(board.lastMove).toBeNull();
      const king = side === "w" ? ["e8", "a8"] : ["e1", "a1"];
      expect(r.boss!.powers!.sawSwap).toEqual({ at: 1, king });
      expect(r.boss!.powers!.events).toContainEqual({ kind: "sawSwap", turn: 1, square: king[1], squares: king });
      // (The screens: the view says so, and his thinking holds for the moment.)
      const view = r.bossView()!;
      expect(view.powers!.sawSwap).toEqual({ at: 1, king });
      expect(sawyerTurnMs(view)).toBe(SAW_SWAP.total + bannerWaitMs("sawSwap") + MOO_CINEMATIC.tailPadMs);
      // His move comes from the new position (his first, a pawn's), and the game goes on from it.
      const move = await r.playBoss();
      expect(legalMoves(want)).toContain(move);
      const after = r.boards.get(0)!;
      expect(after.history.at(-1)).toBe(move);
      expect(fenAtPly(after.history, after.history.length - 1, after.bases)).toBe(want);
      // (His first move, a pawn's, splits it after: Sawyer's split, as ever.)
      expect(pieceAt(want, move.slice(0, 2))!.type).toBe("p");
      expect(r.boss!.powers!.events.some((e) => e.kind === "sawSwap")).toBe(false);
      expect(r.bossView()!.powers!.sawSwap).toEqual({ at: 1, king });
      expect(sawyerTurnMs(r.bossView()!)).toBe(0);
    }
  });

  it("once a battle: a second check that would qualify never brings another", async () => {
    for (const side of ["w", "b"] as const) {
      const r = swapRaid(side);
      await crowdPlays(r, SAW_SWAP_TEST_CHECK[side]);
      expect(r.boss!.powers!.sawSwap).toBeTruthy();
      // (The same qualifying check again on the board, him to move: nothing.)
      const b = battleOf(r);
      const board = r.boards.get(0)!;
      r.boards.set(0, { ...board, fen: checked(side) });
      expect(sawyerBattle.sawSwap(b)).toBe(false);
      expect(fenOf(r)).toBe(checked(side));
    }
  });

  it("never on a mate (the crowd's mate stands), never when the battle is over or at the move cap", async () => {
    const r = swapRaid("w");
    const b = battleOf(r);
    // (A mate of his king on his half: e8, the rook on e1 down the open e-file, his own rooks and pawns round him. The swap would take
    // him out.)
    const mate = "3rkr2/3p1p2/8/8/8/8/8/4R1K1 b - - 0 1";
    expect(inCheck(mate)).toBe(true);
    expect(legalMoves(mate)).toEqual([]);
    expect(sawSwapFen(mate, "b")).not.toBeNull();
    const board = r.boards.get(0)!;
    r.boards.set(0, { ...board, fen: mate, history: [], bases: [{ ply: 0, fen: mate }] });
    expect(sawyerBattle.sawSwap(b)).toBe(false);
    // (The move cap reached: nothing.)
    r.boards.set(0, { ...board, fen: checked("w"), history: [], bases: [{ ply: 0, fen: checked("w") }] });
    r.state = { ...r.state, boss: { ...r.boss!, crowdMoves: r.settings.bossMaxMoves } };
    expect(sawyerBattle.sawSwap(b)).toBe(false);
    r.state = { ...r.state, boss: { ...r.boss!, crowdMoves: 1 } };
    const before = r.boss!.powers!;
    expect(sawyerBattle.sawSwap(b)).toBe(true);
    // (The rage meter and his other powers untouched: only the Saw Swap's own record and the turn's events change.)
    const { sawSwap, events, ...rest } = r.boss!.powers!;
    const { sawSwap: none, events: was, ...kept } = before;
    expect(none).toBeUndefined();
    expect(sawSwap).toEqual({ at: 1, king: ["e8", "a8"] });
    expect(events).toEqual([...was, { kind: "sawSwap", turn: before.turn, square: "a8", squares: ["e8", "a8"] }]);
    expect(rest).toEqual(kept);
  });

  it("never on a Battle Tower floor with sawSwapInTower off (Eric: off by default there), and does with it on", async () => {
    expect(BOSS_POWERS.sawSwapInTower).toBe(false);
    for (const side of ["w", "b"] as const) {
      const off = swapRaid(side, { towerFloor: 3 });
      await crowdPlays(off, SAW_SWAP_TEST_CHECK[side]);
      expect(off.boss!.powers!.sawSwap, side).toBeUndefined();
      expect(fenOf(off)).toBe(checked(side));
      const was = BOSS_POWERS.sawSwapInTower;
      Object.assign(BOSS_POWERS as unknown as Record<string, boolean>, { sawSwapInTower: true });
      try {
        const on = swapRaid(side, { towerFloor: 3 });
        await crowdPlays(on, SAW_SWAP_TEST_CHECK[side]);
        expect(on.boss!.powers!.sawSwap, side).toBeTruthy();
        expect(fenOf(on)).toBe(sawSwapFen(checked(side), side === "w" ? "b" : "w"));
      } finally {
        Object.assign(BOSS_POWERS as unknown as Record<string, boolean>, { sawSwapInTower: was });
      }
      // (Off the tower: always.)
      const raid = swapRaid(side);
      await crowdPlays(raid, SAW_SWAP_TEST_CHECK[side]);
      expect(raid.boss!.powers!.sawSwap).toBeTruthy();
    }
  });

  it("his split pawn's halves on his half move with their blocks", () => {
    const r = swapRaid("w");
    const b = battleOf(r);
    const board = r.boards.get(0)!;
    r.boards.set(0, { ...board, fen: checked("w"), history: [], bases: [{ ply: 0, fen: checked("w") }] });
    r.state = { ...r.state, boss: { ...r.boss!, powers: { ...r.boss!.powers!, split: { turn: 2, pawn: "a7", square: "b7", halves: [{ square: "a7", side: "a" }, { square: "b7", side: "h" }] } } } };
    expect(sawyerBattle.sawSwap(b)).toBe(true);
    expect(r.boss!.powers!.split!.halves).toEqual([{ square: "e7", side: "a" }, { square: "f7", side: "h" }]);
    for (const h of r.boss!.powers!.split!.halves) expect(pieceAt(fenOf(r), h.square)).toEqual({ color: "b", type: "p" });
  });

  it("a snapshot keeps it used: restored, the board is the swapped one and it never comes again", recordedGame(async () => {
    const r = swapRaid("b");
    await crowdPlays(r, SAW_SWAP_TEST_CHECK.b);
    const restored = MatchRunner.restore(structuredClone(r.snapshot()), { settings: r.settings, rng: mulberry32(5), engines: [fakeEngine()], library: [opening(LINE)] });
    expect(restored.boss!.powers!.sawSwap).toEqual(r.boss!.powers!.sawSwap);
    expect(restored.boards.get(0)!.fen).toBe(fenOf(r));
    const board = restored.boards.get(0)!;
    restored.boards.set(0, { ...board, fen: checked("b") });
    expect(sawyerBattle.sawSwap(battleOf(restored))).toBe(false);
    // (And the battle plays on from the restored one as from the first: his move from the swapped position.)
    const move = await r.playBoss();
    restored.boards.set(0, board);
    expect(await restored.playBoss()).toBe(move);
  }));

  it("its moment's length: its beats and its banner (POWER_FX, the same solo and online)", () => {
    expect(powerMomentMs([{ kind: "sawSwap" }])).toBe(SAW_SWAP.total + bannerWaitMs("sawSwap"));
    expect(SAW_SWAP.downAt).toBe(SAW_SWAP.cutAt + SAW_SWAP.crossMs);
    expect(SAW_SWAP.landAt).toBe(SAW_SWAP.liftAt + SAW_SWAP.slideMs);
    expect(SAW_SWAP.liftAt).toBeGreaterThanOrEqual(SAW_SWAP.downAt + SAW_SWAP.downMs);
    expect(SAW_SWAP.total).toBeGreaterThan(SAW_SWAP.closeAt);
  });
});

describe("The judge and the Saw Swap (Eric, Nov 21: a check that sets it off is scored on the board after the swap)", () => {
  // The crowd White: Nb5-c7+ forks his king on e8 (his half) and his rook on a8; the swap takes the king to a8, the rook to e8 and the
  // knight to g7, out of check. Nb5-d6+ checks him too (it qualifies as well); Kg1-h1 is quiet. The crowd Black: the mirror,
  // ...Nb4-c2+ against his king on e1 and rook on a1.
  const FORK = { w: "r3k3/8/8/1N6/8/8/8/6K1 w - - 0 1", b: "6k1/8/8/8/1n6/8/8/R3K3 b - - 0 1" } as const;
  const FORK_MOVE = { w: "b5c7", b: "b4c2" } as const;
  const QUIET = { w: "g1h1", b: "g8h8" } as const;
  /**
   * The engine as the test wants it: on the fork's own board, the fork wins the rook (0.9), the quiet move 0.6, any other 0.5; on any
   * other board (the board after the swap, him to move) his best is 0.8, so the crowd's after it is 0.2.
   */
  const engineFor = (side: "w" | "b") => fakeEngine((fen, m) => (fen === FORK[side] ? (m === FORK_MOVE[side] ? 0.9 : m === QUIET[side] ? 0.6 : 0.5) : 0.8));
  const forkRaid = (side: "w" | "b", patch: Partial<Settings> = {}, engine: EngineLike = engineFor(side)) => {
    const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 2000, bossId: "sawyer", lastStandLoss: 999, lastStandLossFloor: 999, ...patch } as Settings;
    const r = new MatchRunner({ settings, rng: mulberry32(5), engines: [engine], library: [opening(LINE)], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: side });
    const board = r.boards.get(0)!;
    r.boards.set(0, { ...board, fen: FORK[side], history: [], bases: [{ ply: 0, fen: FORK[side] }], lastMove: null });
    return r;
  };
  /** The crowd's move scored (and played): the round's scored moves, by move, and its best. */
  const judged = async (r: MatchRunner, move: string) => {
    r.deal();
    const res = await r.score(new Map([["h0", { move, thinkMs: 1000 }]]));
    const b = res.boards[0]!;
    return { best: b.bestMove, score: Object.fromEntries(b.scored.map((m) => [m.move, m])), loss: b.result.players[0]!.loss };
  };

  it("a fork that checks him is scored on the board after the swap, him to move, either side; a quiet move as it stands", async () => {
    for (const side of ["w", "b"] as const) {
      const boss = side === "w" ? "b" : "w";
      const r = forkRaid(side);
      const look = r.judgeAfter();
      expect(look[FORK_MOVE[side]], side).toBe(sawSwapFen(applyMove(FORK[side], FORK_MOVE[side]), boss));
      // (Only moves that set it off: every one checks him, and none is the quiet move.)
      for (const m of Object.keys(look)) expect(inCheck(applyMove(FORK[side], m)), m).toBe(true);
      expect(look[QUIET[side]]).toBeUndefined();
      // Picked, the fork loses: 0.2 after the swap against the quiet move's 0.6 (as plain chess, it was the best by far, at 0.9).
      const { best, score, loss } = await judged(r, FORK_MOVE[side]);
      expect(score[FORK_MOVE[side]]!.expected, side).toBeCloseTo(0.2, 9);
      expect(score[QUIET[side]]!.expected).toBe(0.6);
      expect(best).toBe(QUIET[side]);
      expect(loss).toBeCloseTo(40, 6);
      // (And the swap does come as it lands, as the judge foresaw.)
      expect(r.boss!.powers!.sawSwap).toBeTruthy();
      expect(fenOf(r)).toBe(look[FORK_MOVE[side]]);
    }
  });

  it("once the swap is used, the same fork is scored as it stands (the best, at 0.9), and the quiet move loses against it", async () => {
    for (const side of ["w", "b"] as const) {
      const r = forkRaid(side);
      r.state = { ...r.state, boss: { ...r.boss!, powers: { ...r.boss!.powers!, sawSwap: { at: 1, king: side === "w" ? ["e8", "a8"] : ["e1", "a1"] } } } };
      expect(r.judgeAfter()).toEqual({});
      const { best, score, loss } = await judged(r, QUIET[side]);
      expect(best, side).toBe(FORK_MOVE[side]);
      expect(score[FORK_MOVE[side]]!.expected).toBe(0.9);
      expect(loss).toBeCloseTo(30, 6);
    }
  });

  it("a check that doesn't set it off is scored as it stands: his king on the crowd's half, a swap that leaves him in check, a tower floor", async () => {
    // (His king on e4, the crowd's half: Ra1-a4+.)
    const half = forkRaid("w");
    const board = half.boards.get(0)!;
    const rookCheck = "8/8/8/8/4k3/8/8/R5K1 w - - 0 1";
    half.boards.set(0, { ...board, fen: rookCheck, bases: [{ ply: 0, fen: rookCheck }] });
    expect(inCheck(applyMove(rookCheck, "a1a4"))).toBe(true);
    expect(half.judgeAfter()).toEqual({});
    // (Rg1-e1+: after the swap his king on a8 is still in check from the rook on a1. Ra1-e1+ does set it off.)
    const still = "4k3/8/8/8/8/8/8/R5RK w - - 0 1";
    half.boards.set(0, { ...board, fen: still, bases: [{ ply: 0, fen: still }] });
    expect(inCheck(applyMove(still, "g1e1"))).toBe(true);
    expect(half.judgeAfter().g1e1).toBeUndefined();
    expect(half.judgeAfter().a1e1).toBe(sawSwapFen(applyMove(still, "a1e1"), "b"));
    // (A tower floor with sawSwapInTower off: none, and the fork scores as plain chess's best.)
    const tower = forkRaid("w", { towerFloor: 3 });
    expect(tower.judgeAfter()).toEqual({});
    expect((await judged(tower, QUIET.w)).best).toBe(FORK_MOVE.w);
    // (The move cap: a crowd move that is the battle's last never brings it.)
    const cap = forkRaid("w");
    cap.state = { ...cap.state, boss: { ...cap.boss!, crowdMoves: cap.settings.bossMaxMoves - 1 } };
    expect(cap.judgeAfter()).toEqual({});
  });

  it("a mate stands: a check that mates him is never looked past", () => {
    // (Re1 mates on the e-file: his own rooks and pawns round him; the swap would take him out, but the mate stands.)
    const r = forkRaid("w");
    const board = r.boards.get(0)!;
    const mating = "3rkr2/3p1p2/8/8/8/8/8/R5K1 w - - 0 1";
    r.boards.set(0, { ...board, fen: mating, bases: [{ ply: 0, fen: mating }] });
    expect(legalMoves(applyMove(mating, "a1e1"))).toEqual([]);
    expect(r.judgeAfter().a1e1).toBeUndefined();
  });

  it("the runner takes a scorer's look only for the moves it finds set it off itself (a host's word can't move another move's score)", () => {
    const r = forkRaid("w");
    r.deal();
    const res = r.resolveBoard(0, ["h0"], { h0: QUIET.w }, { bestMove: FORK_MOVE.w, bestExpected: 0.9, expectedAfter: { [FORK_MOVE.w]: 0.9, [QUIET.w]: 0.6 }, swapped: { [QUIET.w]: 0.01, [FORK_MOVE.w]: 0.2, b5a7: 2 } });
    const by = Object.fromEntries(res.scored.map((m) => [m.move, m.expected]));
    expect(by[QUIET.w]).toBe(0.6);
    expect(by[FORK_MOVE.w]).toBe(0.2);
    expect(by.b5a7).toBeUndefined();
    expect(res.bestMove).toBe(QUIET.w);
    // (Its reply on the board without the swap goes with it, for the Last Stand: the move's own number is the swap's.)
    const plain = r.resolveBoard(0, ["h0"], { h0: QUIET.w }, { bestMove: FORK_MOVE.w, bestExpected: 0.9, expectedAfter: { [FORK_MOVE.w]: 0.9, [QUIET.w]: 0.6 } });
    expect(plain.bestMove).toBe(FORK_MOVE.w);
  });

  it("many judges: the job's boards are searched, reported from the crowd's side and checked; two judges' looks must match", async () => {
    const side = "w";
    const r = forkRaid(side);
    const swap = r.judgeAfter();
    const engine = engineFor(side);
    const job: JudgeJob = { id: "j", fen: FORK[side], picks: [FORK_MOVE[side]], bots: [], seed: 1, rules: { botCandidateMoves: 8, botRandomMoveChance: 0, botPowerUpLoss: 2 }, swap };
    const report = await runQuickJob(engine, job);
    expect(report.swap).toEqual(Object.keys(swap).sort().map((move) => ({ move, expected: 1 - 0.8 })));
    const board = judgedBoard(job, report)!;
    expect(board.swapped).toEqual(Object.fromEntries(Object.keys(swap).map((m) => [m, 1 - 0.8])));
    // (The numbers on the board as it stands stay the engine's: the lobby's runner applies the look, once.)
    expect(board.expectedAfter[FORK_MOVE[side]]).toBe(0.9);
    // A look that leaves one out, names another move, or isn't a chance: doesn't hold together. An older app's, with none: as it stands.
    expect(judgedBoard(job, { ...report, swap: report.swap!.slice(1) })).toBeNull();
    expect(judgedBoard(job, { ...report, swap: report.swap!.map((m, i) => (i ? m : { ...m, move: QUIET[side] })) })).toBeNull();
    expect(judgedBoard(job, { ...report, swap: report.swap!.map((m) => ({ ...m, expected: 1.5 })) })).toBeNull();
    const { swap: _none, ...older } = report;
    expect(judgedBoard(job, older)!.swapped).toBeUndefined();
    // Two judges: alike, they agree; a look that differs is a disagreement, and a verdict keeps the look only when both looked exactly
    // alike (one device's look is never trusted alone: the review of #863); else those moves as they stand (plainOf).
    expect(boardsAgree(board, judgedBoard(job, report)!).agree).toBe(true);
    const off = judgedBoard(job, { ...report, swap: report.swap!.map((m) => (m.move === FORK_MOVE[side] ? { ...m, expected: 0.25 } : m)) })!;
    expect(boardsAgree(board, off).agree).toBe(false);
    expect(lookTrusted(board, [judgedBoard(job, report)!]).swapped).toEqual(board.swapped);
    expect(lookTrusted(board, [off])).toEqual(plainOf(board));
    expect(plainOf(board).swapped).toBeUndefined();
    // (Without a look in the job: no searches, no `swap`.)
    const { swap: _s, ...plainJob } = job;
    expect((await runQuickJob(engine, plainJob)).swap).toBeUndefined();
  });

  // ---- The review of #863 ----

  /** A job on the fork for one bot that always plays the best it sees (its temperature near 0, no random moves). */
  const botJob = (swap: Record<string, string>, patch: Partial<JudgeJob> = {}): JudgeJob => ({
    id: "j",
    fen: FORK.w,
    picks: [FORK_MOVE.w],
    bots: [{ skill: 0.001, powerUps: 0 }],
    seed: 1,
    rules: { botCandidateMoves: 8, botRandomMoveChance: 0, botPowerUpLoss: 99 },
    swap,
    ...patch,
  });

  it("finding 3: an older app's report, without the look, beside a newer one's: compared as plain chess, never a disagreement; the board used is the one without it", async () => {
    const swap = forkRaid("w").judgeAfter();
    const job = botJob(swap);
    const engine = engineFor("w");
    const newer = judgedBoard(job, await runQuickJob(engine, job))!;
    const { swap: _s, ...older } = job;
    const old = judgedBoard(job, await runQuickJob(engine, older))!;
    // (The bot: with the look it plays the quiet move, 0.6 against the fork's 0.2 after the swap; as plain chess, the fork at 0.9.)
    expect(newer.botPicks).toEqual([QUIET.w]);
    expect(newer.plainBots).toEqual({ picks: [FORK_MOVE.w], powerUps: [] });
    expect(old.swapped).toBeUndefined();
    expect(old.botPicks).toEqual([FORK_MOVE.w]);
    // The older app abstains on the look: the two agree (as plain chess), either way round.
    expect(boardsAgree(newer, old)).toEqual({ agree: true, diff: 0 });
    expect(boardsAgree(old, newer).agree).toBe(true);
    // The board used: the older app's, without the look (one device's look alone is never used), the bot as plain chess has it.
    expect(agreedBoard(newer, old)).toEqual(old);
    expect(agreedBoard(old, newer)).toEqual(old);
    expect(plainOf(newer)).toEqual(old);
    // Two newer apps alike: the look stands, and their bot's pick with it.
    expect(agreedBoard(newer, judgedBoard(job, await runQuickJob(engine, job))!)).toEqual(newer);
  });

  it("finding 1: one device's look stands only beside another exactly alike; a newer report scores the bots' picks both ways", async () => {
    const swap = forkRaid("w").judgeAfter();
    const job = botJob(swap);
    const report = await runQuickJob(engineFor("w"), job);
    const board = judgedBoard(job, report)!;
    // (A lone judge, or a dispute's verdict with no second look alike: as plain chess, the bot too.)
    expect(lookTrusted(board, [])).toEqual(plainOf(board));
    expect(lookTrusted(board, [null])).toEqual(plainOf(board));
    const lied = judgedBoard(job, { ...report, swap: report.swap!.map((m) => ({ ...m, expected: 1 })) })!;
    expect(lied.botPicks).toEqual([FORK_MOVE.w]);
    expect(lookTrusted(lied, [board])).toEqual(plainOf(lied));
    expect(lookTrusted(board, [judgedBoard(job, report)!])).toEqual(board);
    // (Both ways' bots' picks are scored, so the board without the look always holds together.)
    for (const m of [...board.botPicks, ...board.plainBots!.picks]) expect(board.expectedAfter[m]).toBeDefined();
  });

  it("finding 4: the re-check works on the final numbers, anchored off the moves that set off the swap, and never searches them", async () => {
    const [fork, check, quiet] = [FORK_MOVE.w, "b5d6", QUIET.w];
    // (As plain chess the fork is the best, 0.9; after the swap it's 0.2 and the quiet move, 0.6, is the best.)
    const e = { bestMove: fork, bestExpected: 0.9, expectedAfter: { [fork]: 0.9, [check]: 0.5, [quiet]: 0.6, g1g2: 0.5, g1f1: 0.58 } };
    const swapped = { [fork]: 0.2, [check]: 0.2 };
    const s = DEFAULT_SETTINGS;
    // Before: anchored on the fork, whose number is then thrown away; g1f1 (2 points from the game's best) a close call at 32.
    expect(recheckTargets(e, [fork, "g1g2", "g1f1"], s)).toEqual(["g1f1", "g1g2"]);
    // Now: anchored on the quiet move; g1g2 loses 10 (a close call), g1f1 2 (none); neither check that sets it off is ever searched.
    expect(recheckAnchor(e, swapped)).toBe(quiet);
    expect(recheckTargets(e, [fork, check, "g1g2", "g1f1"], s, [], swapped)).toEqual(["g1g2"]);
    // (A move that sets it off, picked above the anchor, is never one: its number is the board after the swap's.)
    expect(recheckTargets(e, [check, "g1g2"], s, [], { [check]: 0.95 })).toEqual(["g1g2"]);
    expect(recheckTargets({ ...e, bestMove: quiet, bestExpected: 0.6 }, [check, "g1g2"], s, [], { [check]: 0.95 })).toEqual(["g1g2"]);
    // The deep numbers re-anchored on the quiet move; the look's moves keep the board's own numbers (the runner puts the look in).
    const checked = applyRecheck(e, ["g1g2"], [{ move: quiet, expected: 0.62 }, { move: "g1g2", expected: 0.55 }], swapped);
    expect(checked.expectedAfter.g1g2).toBeCloseTo(0.53, 9);
    expect(checked.expectedAfter[fork]).toBe(0.9);
    const final = swapJudged(checked, swapped);
    expect(final.bestMove).toBe(quiet);
    expect(final.expectedAfter[fork]).toBe(0.2);
    // Without a look: exactly as before (anchored on the judge's best).
    expect(applyRecheck(e, ["g1g2"], [{ move: fork, expected: 0.92 }, { move: "g1g2", expected: 0.5 }])).toMatchObject({ expectedAfter: { g1g2: 0.48 } });
    // Solo, end to end: a pick 10 points from the game's best is re-checked with the quiet move, never with the fork or the other check.
    const searched: string[][] = [];
    const base = engineFor("w");
    const r = forkRaid("w", {}, { ...base, scoreMovesAt: async (fen, moves) => (searched.push([...moves]), base.scoreMoves(fen, moves)) });
    const { loss, score } = await judged(r, "g1g2");
    expect(searched).toEqual([[quiet, "g1g2"]]);
    expect(loss).toBeCloseTo(10, 6);
    expect(score[fork]!.expected).toBeCloseTo(0.2, 9);
  });

  it("finding 5: a move that sets it off, outside the bots' top moves, joins their candidates when the judge scores it above them", async () => {
    // (swapIn: b5d6 after the swap at 0.95 joins a list whose best is 0.6; one at 0.3 doesn't; a listed one is re-scored.)
    const list = [{ move: QUIET.w, expected: 0.6 }, { move: "g1g2", expected: 0.5 }];
    expect(swapIn(list, [{ move: "b5d6", expected: 0.95 }]).map((m) => m.move)).toEqual(["b5d6", QUIET.w, "g1g2"]);
    expect(swapIn(list, [{ move: "b5d6", expected: 0.3 }])).toEqual(list);
    expect(swapIn(list, [{ move: "g1g2", expected: 0.7 }]).map((m) => m.move)).toEqual(["g1g2", QUIET.w]);
    // The judge's job: the bots see one top move (the fork, 0.2 after the swap); b5d6, outside it, scores 0.95 after the swap (the best
    // move the judge names): the bot plays it, and the report scores it.
    const swap = forkRaid("w").judgeAfter();
    expect(Object.keys(swap).sort()).toEqual([FORK_MOVE.w, "b5d6"].sort());
    const engine = fakeEngine((fen, m) => (fen === FORK.w ? (m === FORK_MOVE.w ? 0.9 : m === QUIET.w ? 0.6 : 0.5) : fen === swap.b5d6 ? 0.05 : 0.8));
    const job = botJob(swap, { picks: [], rules: { botCandidateMoves: 1, botRandomMoveChance: 0, botPowerUpLoss: 99 } });
    const report = await runQuickJob(engine, job);
    expect(report.top.map((m) => m.move)).toEqual([FORK_MOVE.w]);
    const board = judgedBoard(job, report)!;
    expect(board.botPicks).toEqual(["b5d6"]);
    expect(board.expectedAfter.b5d6).toBe(0.5);
    expect(swapJudged(board, board.swapped!).bestMove).toBe("b5d6");
  });
});
