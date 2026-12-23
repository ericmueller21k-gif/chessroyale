import { describe, expect, it } from "vitest";
import { BATTLE_TOWER, BOSS_POWERS, BOSS_ROSTER, adminFirst, adminFirstBosses, bossDef, canPick, chooseBoss, finishFloor, floorBoss, floorUnlocks, isPlayable, menuBosses, mulberry32, newRun, startFloor, towerPool, unlockBosses, unlockFloor, unlockReady, type BossDef, type PowerEvent } from "@chessroyale/core";
import { FINISHERS, FINISHER_BLOCK_MS, FINISHER_TEST, MatchRunner, POWER_FX, STORM_SCENE, STRANGER, STRANGER_FX, bossRules, bossThinkMs, hisLoss, strangerTurnMs, finisherOf, firePick, icePick, icedSquares, burnAll, burnJudged, burnLoss, burnSquares, chooseStrike, crowdAllowed, frostfireOutcome, legalMoves, pieceAt, prepareTurn, stormCheck, stormCode, stormFair, stormFirst, triggerUltimate, type EngineLike, type MoveScore } from "../src/index.ts";
import { KIT_OPENING, fakeEngine, kitSettings, recordedGame, withUltQuiet } from "./boss-kit-lib.ts";
import { powerRoll } from "../src/bosses/base.ts";
import { WELL_SCENE, pickWell, ultInPlay, wellCandidates, wellFrom, wellMoved } from "../src/bosses/stranger.ts";
import { kingAttacked } from "../src/rules.ts";
import { materialOf } from "../src/bosses/base.ts";
import { floorUltimates, type BossPowerState, type Settings } from "@chessroyale/core";

/**
 * The Stranger's rules (docs/decisions/2026-11-27-stranger-rules.md; bosses/stranger.ts): his Frostfire strike (its pick, the freeze for
 * one turn, the flee turn, the burn of your piece on the tile, never his nor a king: 2026-11-29-stranger-no-self-burn.md, the judge's
 * view), his storm, and his Battle Tower floors and unlock (core tower.ts).
 */

const fenOf = (r: MatchRunner) => r.boards.get(r.state.boards[0]!)!.fen;
const strangerOf = (r: MatchRunner) => r.boss!.powers!.stranger ?? null;

function battle(seed = 7, side: "w" | "b" = "w", test = "", engines: EngineLike[] = [fakeEngine()]) {
  const settings = kitSettings({ boss: "stranger", test, maxMoves: 60 });
  return new MatchRunner({ settings: { ...settings, bossUnfinished: true }, rng: mulberry32(seed), engines, library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: side });
}

async function crowdMove(r: MatchRunner, pick?: (fen: string, allowed: string[]) => string) {
  r.deal();
  const fen = fenOf(r);
  const allowed = r.crowdAllowed() ?? legalMoves(fen);
  const move = pick ? pick(fen, allowed) : [...allowed].sort()[0]!;
  return r.score(new Map([["h0", { move, thinkMs: 1000 }]]));
}

/** A crowd that opens its queen's diagonal first (e2, then d2), so the piece he strikes (the queen) has a move off its tile. */
const OPENERS = ["e2e4", "e2e3", "d2d4", "d2d3"];
const opener = (_fen: string, allowed: string[]) => OPENERS.find((m) => allowed.includes(m)) ?? [...allowed].sort()[0]!;

/** Plays until the crowd's turn `turn` has been dealt, the crowd picking `pick` (the first allowed move without one). */
async function untilTurn(r: MatchRunner, turn: number, pick?: (fen: string, allowed: string[]) => string) {
  for (let i = 0; i < 80 && !r.stageComplete(); i++) {
    if (r.bossToMove()) {
      await r.playBoss();
      continue;
    }
    r.deal();
    if (r.boss!.crowdMoves + 1 >= turn) return;
    await crowdMove(r, pick);
  }
}

describe("the Frostfire strike's pick", () => {
  it("your most valuable piece but the king; ties the most central, then the seed", () => {
    // White (the crowd): queen a1, rooks d4 and h1, king e1: the queen is the most valuable.
    expect(chooseStrike("4k3/8/8/8/3R4/8/8/Q3K2R w - - 0 1", "w", 1, 3)).toEqual({ square: "a1", piece: "q" });
    // Two rooks: d4 is more central than h1.
    expect(chooseStrike("4k3/8/8/8/3R4/8/8/4K2R w - - 0 1", "w", 1, 3)).toEqual({ square: "d4", piece: "r" });
    // Never the king: a bare king has nothing to strike.
    expect(chooseStrike("4k3/8/8/8/8/8/8/4K3 w - - 0 1", "w", 1, 3)).toBeNull();
  });

  it("never a piece whose burning would be illegal now (its king's last shield), nor one whose freeze leaves no move", () => {
    // The e2 rook stands between your e1 king and his e8 rook: burning it would open your king; the a3 knight is struck instead.
    expect(chooseStrike("4r1k1/8/8/8/8/N7/4R3/4K3 w - - 0 1", "w", 1, 3)).toEqual({ square: "a3", piece: "n" });
    // Your only move is the h-pawn's (king boxed in by his rook): freezing it would leave none, so nothing is struck.
    expect(chooseStrike("6k1/8/8/8/8/6rp/7P/7K w - - 0 1", "w", 1, 3)).toBeNull();
  });
});

describe("the burn on its tile", () => {
  it("burns your piece there; spares his own (Eric, Nov 29: 'No, his pieces should not burn') and a king; nothing there, nothing", () => {
    // Him (Black) to move: your d4 knight on the tile burns.
    const fen = "4k3/8/8/8/3N4/8/8/4K3 b - - 0 1";
    const out = frostfireOutcome(fen, "d4")!;
    expect(out.spared).toBeUndefined();
    expect([out.piece, out.side]).toEqual(["n", "w"]);
    expect(pieceAt(out.fen, "d4")).toBeNull();
    // His own piece on the tile: spared, as a king is, the board unchanged. Either side's raid (him White: your d4 knight his).
    for (const his of ["4k3/8/8/8/3n4/8/8/4K3 b - - 0 1", "4k3/8/8/8/3N4/8/8/4K3 w - - 0 1"]) {
      const kept = frostfireOutcome(his, "d4")!;
      expect([kept.piece, kept.side === his.split(" ")[1], kept.spared, kept.fen]).toEqual(["n", true, true, his]);
    }
    // (And a queen of his: every kind of his spared.)
    expect(frostfireOutcome("4k3/8/8/8/3q4/8/8/4K3 b - - 0 1", "d4")).toMatchObject({ piece: "q", side: "b", spared: true });
    // A king on the tile: spared, the board unchanged.
    expect(frostfireOutcome("4k3/8/8/8/3K4/8/8/8 b - - 0 1", "d4")).toMatchObject({ piece: "k", spared: true, fen: "4k3/8/8/8/3K4/8/8/8 b - - 0 1" });
    expect(frostfireOutcome(fen, "c3")).toBeNull();
  });

  it("spares a piece whose loss would leave your king open to his piece", () => {
    // Your e2 knight shields your e1 king from his e8 rook; him to move: burning it would leave the side not to move in check.
    const out = frostfireOutcome("4r1k1/8/8/8/8/8/4N3/4K3 b - - 0 1", "e2")!;
    expect(out.spared).toBe(true);
  });

  it("spares his own piece pinned to his king: the gap would check him (the review of #1000, S2)", () => {
    // His e7 knight on the tile, pinned to his e8 king by your e1 rook; him to move: burning it would check him through the gap.
    const fen = "4k3/4n3/8/8/8/8/8/4R1K1 b - - 0 1";
    expect(frostfireOutcome(fen, "e7")).toMatchObject({ piece: "n", side: "b", spared: true, fen });
  });

  it("spares a piece whose loss would hand him a promotion he didn't have (the review of #1000, SF2: the `handed` guard)", () => {
    // Your d1 knight stands in front of his d2 pawn; him to move: burning it would open d1 to d2-d1=Q.
    expect(frostfireOutcome("4k3/8/8/8/8/8/3p4/K2N4 b - - 0 1", "d1")).toMatchObject({ piece: "n", side: "w", spared: true });
  });

  it("never strikes your piece on your back rank with his pawn right behind it: the burn would hand him the promotion", () => {
    // Your e1 queen, his e2 pawn behind it (burning e1 would let it promote there): the a3 knight is struck instead.
    expect(chooseStrike("4k3/8/8/8/8/N7/4p3/K3Q3 w - - 0 1", "w", 1, 3)).toEqual({ square: "a3", piece: "n" });
  });

  it("no strike, and no event, when its burn would fall at the move cap (no burn comes then)", async () => {
    // (The test switch strikes as crowd turn 2 begins, its burn on turn 3.)
    const capped = (maxMoves: number) => new MatchRunner({ settings: kitSettings({ boss: "stranger", test: "frostfire", maxMoves }), rng: mulberry32(5), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    const open = capped(4);
    await untilTurn(open, 2, opener);
    expect(strangerOf(open)!.strike).toMatchObject({ turn: 2, burnAt: 3 });
    const last = capped(3);
    await untilTurn(last, 2, opener);
    expect(last.boss!.crowdMoves + 1).toBe(2);
    expect(strangerOf(last)?.strike ?? null).toBeNull();
    expect(last.boss!.powers!.events.some((e) => e.kind === "frostfire")).toBe(false);
    expect(bossRules(last.boss)!.powerTurn!(last.boss!)).toBe(false);
  });

  it("the storm's fire marks the same (one rule for every burn of his): your piece on a mark burns, his spared", () => {
    // Him (Black) to move: marks on your c3 knight, his d4 knight and the empty e5. Yours burns, his stays, e5 burns empty.
    const fen = "4k3/8/8/8/3n4/2N5/8/4K3 b - - 0 1";
    const out = burnAll(fen, ["e5", "d4", "c3"]);
    expect(out.burnt).toEqual([{ square: "c3", piece: "n", side: "w" }, { square: "d4", piece: "n", side: "b", spared: true }, { square: "e5" }]);
    expect([pieceAt(out.fen, "c3"), pieceAt(out.fen, "d4")]).toEqual([null, { color: "b", type: "n" }]);
  });

  it("the judge's loss for a move that leaves his piece on a burning square is 0 (never a gain); your piece moved onto it still counts", () => {
    // Your move with his d4 knight on the tile (he took the frozen piece there): a quiet move loses nothing, and gains nothing.
    const fen = "4k3/8/8/8/3n4/8/4N3/4K3 w - - 0 1";
    expect(burnLoss(fen, "e1d1", "d4", "w")).toBe(0);
    expect(burnLoss(fen, "e1d1", ["d4", "a8"], "w")).toBe(0);
    // Your e2 knight takes him on the tile: yours stands on it as it burns, a knight lost (his was taken by the move, not the burn).
    expect(burnLoss(fen, "e2d4", "d4", "w")).toBe(3);
    // The judge's view: no move scored up for leaving his piece there.
    const evaluation = { bestMove: "e2c3", bestExpected: 0.45, expectedAfter: { e1d1: 0.4, e2c3: 0.45 } };
    expect(burnJudged(evaluation, fen, "d4", "w")).toEqual(evaluation);
  });

  it("the judge counts a piece left on the tile as gone, and one moved off it as saved", () => {
    const fen = "4k3/8/8/8/3N4/8/8/4K3 w - - 0 1";
    expect(burnLoss(fen, "e1e2", "d4", "w")).toBe(3);
    expect(burnLoss(fen, "d4f5", "d4", "w")).toBe(0);
    const evaluation = { bestMove: "e1e2", bestExpected: 0.6, expectedAfter: { e1e2: 0.6, d4f5: 0.55 } };
    const judged = burnJudged(evaluation, fen, "d4", "w");
    expect(judged.bestMove).toBe("d4f5");
    expect(judged.expectedAfter.e1e2!).toBeLessThan(0.6);
  });
});

describe("the strike in a battle: frozen a turn, thawed a turn, then the tile burns", () => {
  it("comes with his move as crowd turn strikeFrom begins; the piece can't move that turn, can the next; then the burn", async () => {
    const r = battle(11, "w");
    const s = BOSS_POWERS.stranger;
    await untilTurn(r, s.strikeFrom, opener);
    const st = strangerOf(r)!.strike!;
    expect(st).toMatchObject({ turn: s.strikeFrom, frozenUntil: s.strikeFrom, burnAt: s.strikeFrom + 1 });
    expect(r.boss!.powers!.events.some((e) => e.kind === "frostfire" && e.square === st.square)).toBe(true);
    // Frozen: no move of it allowed this turn; its ice shown.
    const allowed = r.crowdAllowed() ?? legalMoves(fenOf(r));
    expect(allowed.some((m) => m.startsWith(st.square))).toBe(false);
    expect(icedSquares(r.boss, fenOf(r))).toContain(st.square);
    await crowdMove(r, opener);
    await r.playBoss();
    // The flee turn: thawed (it may move), no ice; the judge weighs the tile.
    r.deal();
    const before = pieceAt(fenOf(r), st.square);
    expect(before?.color, "the struck piece still there, yours").toBe("w");
    expect((r.crowdAllowed() ?? legalMoves(fenOf(r))).some((m) => m.startsWith(st.square))).toBe(true);
    expect(icedSquares(r.boss, fenOf(r))).not.toContain(st.square);
    // Leave it there (a move of another piece): the burn takes it as the move lands.
    await crowdMove(r, (_fen, ms) => ms.filter((m) => !m.startsWith(st.square)).sort()[0]!);
    const burn = strangerOf(r)!.burn!;
    expect(burn).toMatchObject({ at: st.burnAt, square: st.square, piece: before!.type, side: "w" });
    expect(burn.spared).toBeUndefined();
    expect(strangerOf(r)!.strike).toBeNull();
    expect(pieceAt(fenOf(r), st.square)).toBeNull();
    expect(r.boss!.powers!.events.some((e) => e.kind === "frostfireBurn" && e.square === st.square)).toBe(true);
  });

  it("a piece moved off on the flee turn is saved: the tile burns empty", async () => {
    const r = battle(5, "w", "frostfire");
    await untilTurn(r, 2, opener);
    const st = strangerOf(r)!.strike!;
    expect(st.turn).toBe(2);
    await crowdMove(r, opener);
    await r.playBoss();
    r.deal();
    const fen = fenOf(r);
    expect(pieceAt(fen, st.square)?.color, "the struck piece still there, yours").toBe("w");
    const off = (r.crowdAllowed() ?? legalMoves(fen)).filter((m) => m.startsWith(st.square)).sort();
    expect(off.length, "a move off its tile").toBeGreaterThan(0);
    const kind = pieceAt(fen, st.square)!.type;
    await crowdMove(r, () => off[0]!);
    const burn = strangerOf(r)!.burn!;
    expect(burn).toMatchObject({ at: st.burnAt, square: st.square });
    expect(burn.piece).toBeUndefined();
    expect(pieceAt(fenOf(r), off[0]!.slice(2, 4))?.type).toBe(kind);
  });

  it("his piece on the tile as it burns is spared (he took the frozen piece, his only move): shown as spared, no base, nothing he lost, no block", async () => {
    const r = battle(5, "w", "frostfire");
    await untilTurn(r, 2, opener);
    const st = strangerOf(r)!.strike!;
    expect([st.turn, st.square, st.burnAt]).toEqual([2, "d1", 3]);
    await crowdMove(r, opener);
    // (His move: his knight takes your frozen queen on its tile, on a board set up for it. A frozen piece is safe from his next move
    // (the held pieces' rule, Eric, Dec 4), so here it checks him and taking it is his only move: the rule lifts.)
    const board = r.boards.get(r.state.boards[0]!)!;
    const set = "8/8/6pp/7k/5P1p/8/1n5P/3Q3K b - - 0 1";
    r.boards.set(board.id, { ...board, fen: set, bases: [...(board.bases ?? []).filter((x) => x.ply !== board.history.length), { ply: board.history.length, fen: set }] });
    expect(legalMoves(set)).toEqual(["b2d1"]);
    expect(r.boss!.heldSafe).toEqual({ at: 2, squares: ["d1"] });
    r.applyBossMove("b2d1", false, {});
    r.deal();
    expect(pieceAt(fenOf(r), "d1")).toEqual({ color: "b", type: "n" });
    expect(r.boss!.crowdMoves + 1).toBe(st.burnAt);
    expect(burnSquares(r.boss)).toEqual(["d1"]);
    // The flee turn: the judge counts nothing for leaving his knight there.
    expect(burnLoss(fenOf(r), "h2h3", burnSquares(r.boss), "w")).toBe(0);
    const bases = r.boards.get(board.id)!.bases!.length;
    await crowdMove(r, () => "h2h3");
    expect(strangerOf(r)!.burn).toEqual({ at: st.burnAt, square: "d1", piece: "n", side: "b", spared: true });
    expect(pieceAt(fenOf(r), "d1")).toEqual({ color: "b", type: "n" });
    expect(r.boards.get(board.id)!.bases!.length, "no base: the board unchanged").toBe(bases);
    expect(r.boss!.powers!.events.find((e) => e.kind === "frostfireBurn")).toMatchObject({ square: "d1", shape: "n", fizzled: ["d1"] });
    // Nothing of his lost to your move or the burn: no block in his thinking, only the burn's moment.
    expect(hisLoss(r.boards.get(board.id)!, "w")).toBe(0);
    expect(strangerTurnMs(r.bossView())).toBe(STRANGER_FX.frostfireBurn);
  });

  it("the frozen turn and the flee turn are power turns (no fair-play signal, no Last Stand); the turn after isn't", async () => {
    const r = battle(11, "w");
    const s = BOSS_POWERS.stranger;
    await untilTurn(r, s.strikeFrom);
    expect(bossRules(r.boss)!.powerTurn!(r.boss!), "the frozen turn").toBe(true);
    await untilTurn(r, s.strikeFrom + 1);
    expect(bossRules(r.boss)!.powerTurn!(r.boss!), "the flee turn").toBe(true);
    await untilTurn(r, s.strikeFrom + 2);
    expect(strangerOf(r)!.strike).toBeNull();
    expect(bossRules(r.boss)!.powerTurn!(r.boss!), "the turn after the burn").toBe(false);
  });

  it("the test switch strikes from his first move, then again on the turn after the burn", async () => {
    const r = battle(3, "w", "frostfire");
    await untilTurn(r, 2);
    expect(strangerOf(r)!.strike?.turn).toBe(2);
    expect(strangerOf(r)!.next).toBe(4);
    await untilTurn(r, 4);
    expect(strangerOf(r)!.burn?.at).toBe(3);
    expect(strangerOf(r)!.strike?.turn).toBe(4);
  });
});

describe("his ultimate, the Storm of Two Worlds (Eric, Nov 27; docs/decisions/2026-11-27-stranger-storm.md)", () => {
  const S = BOSS_POWERS.stranger;
  const ms = (pairs: [string, number][]): MoveScore[] => pairs.map(([move, expected]) => ({ move, expected }));
  /** Every legal move scored, the listed ones as given, the rest at `rest` (an engine's top lines over the whole position). */
  const scored = (fen: string, given: [string, number][], rest = 0.2): MoveScore[] =>
    legalMoves(fen).map((move) => ({ move, expected: given.find(([m]) => m === move)?.[1] ?? rest })).sort((a, b) => b.expected - a.expected || (a.move < b.move ? -1 : 1));

  it("the fairness check: the best move under the storm within fairPawns of the best without it; the next best within decentPawns (or the position's own)", () => {
    const top = ms([["a", 0.6], ["b", 0.55], ["c", 0.3]]);
    // (All open: fair.)
    expect(stormFair(top, (m) => m.expected, 3).fair).toBe(true);
    // (The best taken away, the next 0.55: 0.2 pawns of log-odds from 0.6, within fairPawns; then c at 0.32, 1.16 pawns: within decentPawns.)
    expect(stormFair(ms([["a", 0.6], ["b", 0.55], ["c", 0.32]]), (m) => (m.move === "a" ? null : m.expected), 3).fair).toBe(true);
    // (Its next at 0.3, 1.25 pawns and a hair: past decentPawns.)
    expect(stormFair(ms([["a", 0.6], ["b", 0.55], ["c", 0.29]]), (m) => (m.move === "b" ? null : m.expected), 3).fair).toBe(false);
    // (Only the best left: no decent move. Unfair, unless the position has only one legal move.)
    expect(stormFair(top, (m) => (m.move === "a" ? m.expected : null), 3).fair).toBe(false);
    expect(stormFair(top, (m) => (m.move === "a" ? m.expected : null), 1).fair).toBe(true);
    // (The best costs 2 pawns under the storm: unfair.)
    expect(stormFair(top, (m) => (m.move === "a" ? 0.17 : null), 3).fair).toBe(false);
    // (A position with one good move of its own: its next best is the bar, not decentPawns.)
    const sharp = ms([["a", 0.6], ["b", 0.1], ["c", 0.08]]);
    expect(stormFair(sharp, (m) => (m.move === "b" ? null : m.expected), 3).fair).toBe(true);
    // (But its next best taken too, the rest far worse: unfair.)
    expect(stormFair(ms([["a", 0.6], ["b", 0.1], ["c", 0.03]]), (m) => (m.move === "b" ? null : m.expected), 3).fair).toBe(false);
  });

  it("an ice turn: two of your pieces free, one the piece of the engine's best move, your king never frozen; the check passes on it", () => {
    // White (you): king e1, rooks a1 and h1, knights b1 and g1, bishops c1 and f1, pawns a2 to h2 (the opening), the engine's best Ng1-f3.
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const top = scored(fen, [["g1f3", 0.56], ["e2e4", 0.55], ["d2d4", 0.55], ["c2c4", 0.54]], 0.48);
    for (let order = 0; order < 12; order++) {
      const a = icePick(fen, top, order);
      expect(a.squares).toContain("g1");
      expect(a.squares).toHaveLength(S.iceFree);
      expect(a.squares).not.toContain("e1");
      const ok = stormCheck(fen, "ice", stormCode(a))!;
      expect(ok.free).toEqual([...a.squares].sort());
      // (Frozen: every other piece but the king.)
      expect(ok.squares).toHaveLength(15 - S.iceFree);
      expect(ok.squares).not.toContain("e1");
    }
    // (The same order, the same pick: solo and online alike.)
    expect(icePick(fen, top, 5)).toEqual(icePick(fen, top, 5));
  });

  it("an ice turn whose picks all fail the check: the milder one, the pieces of your top three moves free", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const top = scored(fen, [["g1f3", 0.56], ["e2e4", 0.55], ["d2d4", 0.55]], 0.48);
    const a = icePick(fen, top, 3, { ...S, fairPawns: -1 } as unknown as typeof S);
    expect(a.mild).toBe(true);
    expect([...a.squares].sort()).toEqual(["d2", "e2", "g1"]);
    expect(stormCheck(fen, "ice", stormCode(a))).toMatchObject({ mild: true, free: ["d2", "e2", "g1"] });
  });

  it("a fire turn: 3 or 4 marks, never his pieces or a king, at most one of yours (the piece of the engine's best move), never where that move lands", () => {
    // You: Ke1, Nd4, pawns a2 b2 g2 h2; him: Ke8, Rd8. The engine's best: the knight off d4 to f5.
    const fen = "3rk3/8/8/8/3N4/8/PP4PP/4K3 w - - 0 1";
    const top = scored(fen, [["d4f5", 0.6], ["d4b5", 0.55], ["d4e6", 0.5], ["a2a3", 0.45]], 0.3);
    const crowdOn = (sq: string) => pieceAt(fen, sq)?.color === "w";
    let withPiece = 0;
    for (let order = 0; order < 30; order++) {
      const a = firePick(fen, top, order);
      expect(stormCheck(fen, "fire", stormCode(a)), `order ${order}`).not.toBeNull();
      expect(a.squares.length).toBeGreaterThanOrEqual(a.mild ? 1 : 3);
      expect(a.squares.length).toBeLessThanOrEqual(4);
      expect(a.squares).not.toContain("f5");
      expect(a.squares.some((sq) => pieceAt(fen, sq)?.color === "b" || pieceAt(fen, sq)?.type === "k")).toBe(false);
      const mine = a.squares.filter(crowdOn);
      expect(mine.length).toBeLessThanOrEqual(1);
      if (mine.length) {
        expect(mine).toEqual(["d4"]);
        withPiece++;
      }
      // (The best move loses nothing to the burn: the knight off its mark, onto none.)
      expect(burnLoss(fen, "d4f5", a.squares, "w")).toBe(0);
    }
    expect(withPiece).toBeGreaterThan(0);
  });

  it("the server's check refuses what the rules don't allow: his piece, a king, two of your pieces above a pawn, too many, an ice that leaves no move", () => {
    const fen = "3rk3/8/8/8/3N4/2B5/PP4PP/4K3 w - - 0 1";
    expect(stormCheck(fen, "fire", "d8 e5 e6")).toBeNull();
    expect(stormCheck(fen, "fire", "e1 e5 e6")).toBeNull();
    expect(stormCheck(fen, "fire", "d4 c3 e6")).toBeNull();
    expect(stormCheck(fen, "fire", "d4 a2 b2 e6")).toEqual({ squares: ["a2", "b2", "d4", "e6"] });
    expect(stormCheck(fen, "fire", "a3 b3 c4 e5 e6")).toBeNull();
    expect(stormCheck(fen, "fire", "z9")).toBeNull();
    expect(stormCheck(fen, "fire", "")).toBeNull();
    expect(stormCheck(fen, "ice", "e1")).toBeNull();
    expect(stormCheck(fen, "ice", "d8")).toBeNull();
    expect(stormCheck(fen, "ice", "d4 c3")).toMatchObject({ free: ["c3", "d4"], squares: ["a2", "b2", "g2", "h2"] });
    // (Your king boxed in by his rook, the h-pawn's capture your only move: freeing only the blocked a-pawn leaves none.)
    expect(stormCheck("6k1/8/8/8/p7/P5rp/7P/7K w - - 0 1", "ice", "a3")).toBeNull();
    expect(stormCheck("6k1/8/8/8/p7/P5rp/7P/7K w - - 0 1", "ice", "h2")).toEqual({ squares: ["a3"], free: ["h2"] });
  });

  it("from the test switch: the warning, then three turns, Ice and Fire by turns, the first from the seed; the ice holds, the fire burns; his Frostfire waits", async () => {
    const kinds = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = battle(seed, "w", "storm");
      const seen: string[] = [];
      for (let i = 0; i < 40 && !r.stageComplete() && r.boss!.crowdMoves < 7; i++) {
        if (r.bossToMove()) {
          await r.playBoss();
          continue;
        }
        r.deal();
        const p = r.boss!.powers!;
        const turn = r.boss!.crowdMoves + 1;
        const ev = p.events.filter((e) => e.turn === turn);
        if (turn === 2) expect(ev.map((e) => e.kind)).toContain("warn");
        if (ev.some((e) => e.kind === "storm")) expect(turn).toBe(3);
        const fen = fenOf(r);
        const ice = ev.find((e) => e.kind === "stormIce");
        const fire = ev.find((e) => e.kind === "stormFire");
        if (turn >= 3 && turn <= 5) {
          expect(!!ice !== !!fire, `turn ${turn}`).toBe(true);
          seen.push(ice ? "ice" : "fire");
          expect(bossRules(r.boss)!.powerTurn!(r.boss!)).toBe(true);
          // (No Frostfire strike shares the storm.)
          expect(ev.some((e) => e.kind === "frostfire")).toBe(false);
        } else expect(!!ice || !!fire).toBe(false);
        if (ice) {
          // Only the king's and the free pieces' moves; the frozen ones drawn as ice.
          const free = p.stranger!.pick!.free!;
          const allowed = r.crowdAllowed() ?? legalMoves(fen);
          expect(allowed.every((m) => free.includes(m.slice(0, 2)) || pieceAt(fen, m.slice(0, 2))?.type === "k")).toBe(true);
          expect(new Set(icedSquares(r.boss, fen))).toEqual(new Set(ice.squares));
        }
        const allowed = r.crowdAllowed() ?? legalMoves(fen);
        // (On a fire turn, a move onto a mark when there is one: it burns.)
        const onMark = fire ? allowed.find((m) => fire.squares!.includes(m.slice(2, 4)) && pieceAt(fen, m.slice(0, 2))?.type !== "k") : undefined;
        await r.score(new Map([["h0", { move: onMark ?? [...allowed].sort()[0]!, thinkMs: 1000 }]]));
        if (fire) {
          const burn = r.boss!.powers!.events.find((e) => e.kind === "stormBurn");
          expect(burn?.squares).toEqual(fire.squares);
          const after = fenOf(r);
          for (const b of r.boss!.powers!.stranger!.scorch!.burnt) if (b.piece && !b.spared) expect(pieceAt(after, b.square)).toBeNull();
          if (onMark) expect(r.boss!.powers!.stranger!.scorch!.burnt.find((b) => b.square === onMark.slice(2, 4))?.side).toBe("w");
        }
      }
      expect(seen).toHaveLength(3);
      expect(seen[0]).toBe(stormFirst(r.boss!.powers!.seed, 0));
      expect(seen[1]).not.toBe(seen[0]);
      expect(seen[2]).toBe(seen[0]);
      kinds.add(seen[0]!);
      expect(r.boss!.powers!.ults).toBe(1);
      expect(r.boss!.powers!.ultAt).toBeUndefined();
    }
    // (Sometimes he starts with fire, sometimes with ice.)
    expect(kinds).toEqual(new Set(["fire", "ice"]));
  });

  it("up to twice a battle: the trigger brings a second after the first; then it refuses, his meter spent and shown", async () => {
    const r = battle(4, "w");
    let storms = 0;
    for (let i = 0; i < 80 && !r.stageComplete() && r.boss!.crowdMoves < 24; i++) {
      if (r.bossToMove()) {
        await r.playBoss();
        continue;
      }
      r.deal();
      const p = r.boss!.powers!;
      if (p.events.some((e) => e.kind === "storm" && e.turn === r.boss!.crowdMoves + 1)) storms++;
      if (r.boss!.crowdMoves >= 3 && p.ultAt === undefined && !p.ultNext && storms < 2) expect(r.triggerUltimate()).toBe(true);
      await crowdMove(r);
    }
    expect(storms).toBe(2);
    expect(r.boss!.powers!.ults).toBe(2);
    expect(r.triggerUltimate()).toBe(false);
    expect(STRANGER.spentMeterShown).toBe(true);
  });

  it("his Frostfire waits from each storm's warning to stormRest turns after it, then strikes again on its cadence, after his last storm too", recordedGame(async () => {
    // (Dec 14: after his last storm its warning is never cleared, and read alone it held his Frostfire for the rest of the battle.)
    const S = BOSS_POWERS.stranger;
    const hold = Math.round(S.stormTurns) + Math.round(S.stormRest);
    for (const seed of [5, 6]) {
      const r = battle(seed, "w");
      const seen = new Set<string>();
      const came: { kind: string; turn: number }[] = [];
      const note = () => {
        for (const e of r.boss!.powers!.events) {
          const key = `${e.turn}:${e.kind}`;
          if (["warn", "storm", "frostfire"].includes(e.kind) && !seen.has(key)) {
            seen.add(key);
            came.push({ kind: e.kind, turn: e.turn });
          }
        }
      };
      for (let i = 0; i < 200 && !r.stageComplete() && r.boss!.crowdMoves < 50; i++) {
        if (r.bossToMove()) {
          // (His meter full after your 8th and 20th moves: each storm warned the usual way.)
          const p = r.boss!.powers!;
          if ([8, 20].includes(r.boss!.crowdMoves) && p.warnAt === undefined && p.ultAt === undefined) r.state = { ...r.state, boss: { ...r.state.boss!, powers: { ...p, charge: (p.charge ?? 0) + 10_000 } } };
          await r.playBoss();
          note();
          continue;
        }
        await crowdMove(r);
        note();
      }
      const at = (kind: string) => came.filter((c) => c.kind === kind).map((c) => c.turn);
      const [w1, w2] = at("warn");
      const [s1, s2] = at("storm");
      expect(at("storm"), `seed ${seed}`).toHaveLength(2);
      expect(r.boss!.powers!.ults).toBe(Math.round(S.stormMax));
      const strikes = at("frostfire");
      // From each warning to stormRest turns after its storm: no strike.
      for (const [w, s] of [[w1!, s1!], [w2!, s2!]] as const) for (const t of strikes) expect(t >= w && t < s + hold, `seed ${seed}: a strike on ${t}, warned ${w}, storm ${s}`).toBe(false);
      // Before the first: from strikeFrom, every strikeEvery.
      expect(strikes[0]).toBe(S.strikeFrom);
      // After the last: from the first turn its rest allows, every strikeEvery, to the end of the battle.
      const after = strikes.filter((t) => t > s2!);
      expect(after[0], `seed ${seed}`).toBe(s2! + hold);
      expect(after.length, `seed ${seed}`).toBeGreaterThanOrEqual(5);
      for (let i = 1; i < 4; i++) expect(after[i]! - after[i - 1]!, `seed ${seed}`).toBe(S.strikeEvery);
    }
  }));

  it("the storm's ask comes with his move before each of its turns, never during a Frostfire strike; a calm turn without an answer", async () => {
    const r = battle(6, "w", "storm");
    await untilTurn(r, 2);
    await crowdMove(r);
    // (His move before turn 3: the ask for its first turn.)
    expect(r.bossToMove()).toBe(true);
    const ask = r.stormAsk()!;
    expect(ask.kind).toBe(stormFirst(r.boss!.powers!.seed, 0));
    // (His move without an answer: the turn calm, nothing frozen or marked, the storm still on.)
    const fen = fenOf(r);
    r.applyBossMove(legalMoves(fen).sort()[0]!, false, { storm: "" });
    r.deal();
    expect(r.boss!.powers!.stranger!.pick).toMatchObject({ turn: 3, kind: ask.kind, squares: [], calm: true });
    expect(r.boss!.powers!.events.some((e) => e.kind === "storm")).toBe(true);
    expect(icedSquares(r.boss, fenOf(r))).toEqual([]);
  });

  it("its opening scene runs 10 to 12 s from his leap (Eric: \"10 to 12 seconds is actually a pretty good time\"), the same solo and online", () => {
    expect(STORM_SCENE.ms).toBeGreaterThanOrEqual(10_000);
    expect(STORM_SCENE.ms).toBeLessThanOrEqual(12_000);
    expect(POWER_FX.storm).toBe(STORM_SCENE.ms);
    const order = [STORM_SCENE.upAt, STORM_SCENE.landAt, STORM_SCENE.drawnAt, STORM_SCENE.fireAt, STORM_SCENE.iceAt, STORM_SCENE.gripAt, STORM_SCENE.fullAt, STORM_SCENE.pullAt, STORM_SCENE.leapAt, STORM_SCENE.homeAt, STORM_SCENE.ms];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(STORM_SCENE.healAt + STORM_SCENE.healMs).toBeLessThanOrEqual(STORM_SCENE.ms);
  });
});

describe("his other ultimate, Gravity Well (Eric, Dec 10; docs/decisions/2026-12-10-stranger-gravity-well.md)", () => {
  const S = BOSS_POWERS.stranger;
  const ring = (sq: string) => Math.max(Math.abs("abcdefgh".indexOf(sq[0]!) - 3.5), Math.abs(Number(sq[1]) - 1 - 3.5));
  const axis = (sq: string) => [Math.abs("abcdefgh".indexOf(sq[0]!) - 3.5), Math.abs(Number(sq[1]) - 1 - 3.5)] as const;
  const letters = (fen: string) => [...fen.split(" ")[0]!.replace(/[\d/]/g, "")].sort().join("");
  // A middlegame with him (Black) to move: pieces of both sides on the outer rings, castling rights on both sides.
  const MID = "r1bqk2r/pp2bppp/2n1pn2/3p4/3P4/2N1PN2/PP2BPPP/R1BQK2R b KQkq - 4 8";
  /** An engine that finds every position that isn't `base()` better for the side to move by `gain` (his, after the well). */
  const tilted = (base: () => string, gain = 0.68): EngineLike => ({ ...fakeEngine(), topMovesAt: async (fen) => [{ move: [...legalMoves(fen)].sort()[0]!, expected: fen === base() ? 0.5 : gain }] });

  it("every candidate is a legal position: pieces of both sides pulled 1 or 2 squares from the outer rings toward the middle onto empty squares, never a king", () => {
    const sides = new Set<string>();
    for (const seed of [1, 2, 3]) {
      const list = wellCandidates(MID, "w", seed, 8);
      expect(list.length, `seed ${seed}`).toBeGreaterThan(4);
      expect(wellCandidates(MID, "w", seed, 8)).toEqual(list);
      for (const c of list) {
        const why = `seed ${seed}: ${c.fen}`;
        expect(c.moves.length, why).toBeGreaterThanOrEqual(S.wellMin);
        expect(c.moves.length, why).toBeLessThanOrEqual(S.wellPieces[1]);
        expect(wellMoved(MID, c.fen), why).toBe(c.moves.length);
        // The same pieces, the same side to move, no en passant, and a position chess.js and the engine take.
        expect(letters(c.fen), why).toBe(letters(MID));
        expect(c.fen.split(" ")[1], why).toBe("b");
        expect(c.fen.split(" ")[3], why).toBe("-");
        expect(legalMoves(c.fen).length, why).toBeGreaterThan(0);
        expect(kingAttacked(c.fen, "w") || kingAttacked(c.fen, "b"), why).toBe(false);
        expect(/[pP]/.test(c.fen.split(" ")[0]!.split("/")[0]! + c.fen.split(" ")[0]!.split("/")[7]!), why).toBe(false);
        const tos = new Set<string>();
        for (const m of c.moves) {
          sides.add(m.side);
          expect(m.piece, why).not.toBe("k");
          expect(pieceAt(MID, m.from), why).toMatchObject({ type: m.piece, color: m.side });
          expect(pieceAt(c.fen, m.to), why).toMatchObject({ type: m.piece, color: m.side });
          // From an outer ring, a ring further in, neither its file nor its rank further out, at most wellReach squares away.
          expect(ring(m.from), why).toBeGreaterThanOrEqual(2.5);
          expect(ring(m.to), why).toBeLessThan(ring(m.from));
          expect(axis(m.to)[0], why).toBeLessThanOrEqual(axis(m.from)[0]);
          expect(axis(m.to)[1], why).toBeLessThanOrEqual(axis(m.from)[1]);
          expect(Math.max(Math.abs(m.to.charCodeAt(0) - m.from.charCodeAt(0)), Math.abs(Number(m.to[1]) - Number(m.from[1]))), why).toBeLessThanOrEqual(S.wellReach);
          expect(tos.has(m.to), why).toBe(false);
          tos.add(m.to);
        }
        // Castling rights go with a rook pulled off its corner, and only then.
        const rights = c.fen.split(" ")[2]!;
        for (const [corner, right] of [["a1", "Q"], ["h1", "K"], ["a8", "q"], ["h8", "k"]] as const) expect(rights.includes(right), `${why} ${corner}`).toBe(!c.moves.some((m) => m.from === corner));
      }
    }
    expect([...sides].sort()).toEqual(["b", "w"]);
  });

  it("a bare board has nothing to pull: no candidates, and the kings never move", () => {
    expect(wellCandidates("4k3/8/8/8/8/8/8/4K3 b - - 0 1", "w", 1, 5)).toEqual([]);
  });

  it("the pick favors him inside the band, the most pieces pulled first; never one better for you, never past the cap, never a forced mate", () => {
    const at = (loss: number) => 1 / (1 + Math.exp(loss * BOSS_POWERS.bouncePawnLogit));
    // Inside the band (0.3 to 1.5 pawns): the one that pulled more pieces, even further from the target.
    expect(pickWell(0.5, [{ fen: "a", crowd: at(0.8), moved: 6 }, { fen: "b", crowd: at(1.3), moved: 9 }])?.fen).toBe("b");
    // The same count: nearest the target.
    expect(pickWell(0.5, [{ fen: "a", crowd: at(0.7), moved: 8 }, { fen: "b", crowd: at(1.4), moved: 8 }])?.fen).toBe("a");
    // Past the cap, better for you, or a forced mate: never.
    expect(pickWell(0.5, [{ fen: "a", crowd: at(2.2), moved: 10 }, { fen: "b", crowd: at(-0.4), moved: 10 }, { fen: "c", crowd: at(0.8), moved: 10, mate: true }])).toBeNull();
    // None inside: the nearest below it.
    expect(pickWell(0.5, [{ fen: "a", crowd: at(0.05), moved: 10 }, { fen: "b", crowd: at(0.2), moved: 6 }])).toEqual({ fen: "b", loss: 0.2 });
  });

  it("the engine's pick is one of the candidates, in his favor; with no engine nothing moves", async () => {
    const list = wellCandidates(MID, "w", 2, 8).map((c) => c.fen);
    const pick = await wellFrom([tilted(() => MID)], MID, list);
    expect(list).toContain(pick!.fen);
    expect(pick!.loss).toBeGreaterThanOrEqual(S.wellLoss[0]);
    expect(pick!.loss).toBeLessThanOrEqual(S.wellLoss[1]);
    expect(wellMoved(MID, pick!.fen)).toBe(Math.max(...list.map((c) => wellMoved(MID, c))));
    expect(await wellFrom([], MID, list)).toBeNull();
    // An engine that finds every candidate better for you: nothing moves.
    expect(await wellFrom([tilted(() => MID, 0.4)], MID, list)).toBeNull();
  });

  it("the second pass: when the proper look finds none of the first wellConfirm inside the band, the next wellConfirm are looked at too", async () => {
    const list = wellCandidates(MID, "w", 2, 8).map((c) => c.fen);
    expect(list.length).toBeGreaterThan(2 * S.wellConfirm);
    // An engine whose glance likes every candidate (0.68 for him, in the band); its proper look finds them all too strong for him
    // (0.95, past the band's top) but `ok`.
    const looks: string[] = [];
    const engine = (ok: (fen: string) => boolean): EngineLike => ({
      ...fakeEngine(),
      topMovesAt: async (fen, _n, nodes) => {
        if (nodes === BOSS_POWERS.bounceNodes && fen !== MID) looks.push(fen);
        return [{ move: [...legalMoves(fen)].sort()[0]!, expected: fen === MID ? 0.5 : nodes === BOSS_POWERS.bounceNodes && !ok(fen) ? 0.95 : 0.68 }];
      },
    });
    // The first pass's order: the same engine with every proper look fine tells which candidates it confirms first.
    await wellFrom([engine(() => true)], MID, list);
    const first = [...looks];
    expect(first.length).toBe(S.wellConfirm);
    // None of those is fine now, one of the rest is: the second pass finds it.
    looks.length = 0;
    const later = list.filter((c) => !first.includes(c));
    const good = new Set<string>();
    const run = await wellFrom([engine((fen) => good.has(fen) || (!first.includes(fen) && good.size === 0 && !!good.add(fen)))], MID, list);
    expect(looks.length).toBe(2 * S.wellConfirm);
    expect(looks.slice(0, S.wellConfirm)).toEqual(first);
    expect(later).toContain(run!.fen);
    expect([...good]).toEqual([run!.fen]);
    expect(run!.loss).toBeGreaterThanOrEqual(S.wellLoss[0]);
    // None fine anywhere: two passes, then nothing moves.
    looks.length = 0;
    expect(await wellFrom([engine(() => false)], MID, list)).toBeNull();
    expect(looks.length).toBe(2 * S.wellConfirm);
  });

  /** Plays a `?power=gravity` battle to the well's step: his turn after the crowd's 2nd move. */
  async function toWell(seed: number, base: { fen: string }, patch: Partial<Settings> = {}, test = "gravity") {
    const settings = kitSettings({ boss: "stranger", test, maxMoves: 60 }, patch);
    const engine = tilted(() => base.fen);
    const r = new MatchRunner({ settings: { ...settings, bossUnfinished: true }, rng: mulberry32(seed), engines: [engine], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    for (let i = 0; i < 20 && !r.nextStep("hisTurn"); i++) {
      if (r.bossToMove()) await r.playBoss();
      else {
        // (Without the test switch: the admins' trigger, once his Frostfire can't be under way.)
        if (!test && r.boss!.crowdMoves === 1) expect(r.triggerUltimate()).toBe(true);
        await crowdMove(r);
      }
    }
    base.fen = fenOf(r);
    return { r, engine };
  }

  it("from the test switch: warned on your 2nd turn, it comes at the start of his turn after your move, once a battle; his storm never comes; his Frostfire waits", async () => {
    const base = { fen: "" };
    const { r, engine } = await toWell(3, base);
    expect(strangerOf(r)!.ult).toBe("gravity");
    expect(r.boss!.crowdMoves).toBe(2);
    expect(r.boss!.powers!.warnAt).toBe(2);
    expect(r.nextStep("hisTurn")!.kind).toBe("gravity");
    const done = await r.playStep([engine], "hisTurn");
    const well = strangerOf(r)!.well!;
    expect(done!.result).toEqual(well);
    expect(well.before).toBe(base.fen);
    expect(well.at).toBe(2);
    expect(well.moves.length).toBeGreaterThanOrEqual(S.wellMin);
    // The board is the picked position (a base at this ply), still his move; the meter is spent.
    const board = r.boards.get(r.state.boards[0]!)!;
    expect(board.fen).not.toBe(base.fen);
    expect(board.bases?.at(-1)).toEqual({ ply: board.history.length, fen: board.fen });
    expect(r.bossToMove()).toBe(true);
    expect(r.boss!.powers!.events.map((e) => e.kind)).toContain("gravity");
    expect(r.boss!.powers!.ults).toBe(1);
    expect(r.nextStep("hisTurn")).toBeNull();
    // The rest of the battle: no second well, no storm, the trigger refuses; his Frostfire waits stormRest turns after it.
    const kinds = new Set<string>();
    for (let i = 0; i < 40 && !r.stageComplete() && r.boss!.crowdMoves < 12; i++) {
      if (r.bossToMove()) {
        expect(r.nextStep("hisTurn")).toBeNull();
        await r.playBoss();
        continue;
      }
      r.deal();
      const turn = r.boss!.crowdMoves + 1;
      for (const e of r.boss!.powers!.events.filter((x) => x.turn === turn)) {
        kinds.add(e.kind);
        if (e.kind === "frostfire") expect(turn).toBeGreaterThan(well.at + S.stormRest);
      }
      expect(r.triggerUltimate()).toBe(false);
      await crowdMove(r);
    }
    expect(kinds.has("frostfire")).toBe(true);
    for (const k of ["storm", "stormIce", "stormFire", "gravity", "warn"]) expect(kinds.has(k), k).toBe(false);
    expect(STRANGER_FX.gravity).toBe(WELL_SCENE.ms);
    expect(POWER_FX.gravity).toBe(WELL_SCENE.ms);
  });

  it("solo and online agree: the host's answer to the server's ask lands the position solo's own engines pick; anything else moves nothing", async () => {
    const a = { fen: "" };
    const b = { fen: "" };
    const c = { fen: "" };
    const solo = await toWell(5, a);
    const online = await toWell(5, b);
    const bad = await toWell(5, c);
    expect(b.fen).toBe(a.fen);
    await solo.r.playStep([solo.engine], "hisTurn");
    // Online: the server works out the candidates (the ask), the host's engines answer with one, the server checks it against its list.
    const due = online.r.nextStep("hisTurn")!;
    const ask = online.r.stepAsk("hisTurn") as { candidates: string[] };
    expect(ask.candidates).toEqual(wellCandidates(b.fen, "w", online.r.boss!.powers!.seed, 2).map((x) => x.fen));
    const answer = await due.step.answer!([online.engine], b.fen, ask, due.kind);
    expect(ask.candidates).toContain(answer);
    online.r.applyStep(answer, "gravity", "hisTurn");
    expect(fenOf(online.r)).toBe(fenOf(solo.r));
    expect(strangerOf(online.r)!.well!.moves).toEqual(strangerOf(solo.r)!.well!.moves);
    // A position that isn't one of the candidates (an old tab, a cheat): the well comes, nothing moves.
    bad.r.applyStep(a.fen.replace("b KQkq", "b -").replace("RNBQKBNR", "RNBQKBRN"), "gravity", "hisTurn");
    expect(fenOf(bad.r)).toBe(c.fen);
    expect(strangerOf(bad.r)!.well).toMatchObject({ moves: [], loss: null });
    expect(bad.r.boss!.powers!.ults).toBe(1);
  });

  it("which ultimate comes first on which floor: the storm on 10, Gravity Well on 20, Soul Blade from 30; outside the tower the storm", async () => {
    expect(Object.keys(BATTLE_TOWER.bossFloors).map(Number)).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90]);
    expect(floorUltimates(10, "stranger")).toEqual(["storm"]);
    expect(floorUltimates(20, "stranger")?.[0]).toBe("gravity");
    for (const f of [30, 40, 50, 60, 70, 80, 90]) expect(floorUltimates(f, "stranger")?.[0], `floor ${f}`).toBe("soulblade");
    for (const f of [0, 5, 21, 100]) expect(floorUltimates(f, "stranger")).toBeNull();
    expect(floorUltimates(20, "gingerbread")).toBeNull();
    expect(floorUltimates(undefined, "stranger")).toBeNull();
    const ultOn = (patch: Partial<Settings>, test = "") => {
      const r = new MatchRunner({ settings: { ...kitSettings({ boss: "stranger", test, maxMoves: 60 }, patch), bossUnfinished: true }, rng: mulberry32(9), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
      return ultInPlay(r.boss!.powers);
    };
    expect(ultOn({ towerFloor: 20 })).toBe("gravity");
    expect(ultOn({ towerFloor: 40 })).toBe("soulblade");
    expect(ultOn({ towerFloor: 10 })).toBe("storm");
    expect(ultOn({ towerFloor: 30 })).toBe("soulblade");
    expect(ultOn({})).toBe("storm");
    expect(ultOn({}, "gravity")).toBe("gravity");
    expect(ultOn({ towerFloor: 30 }, "gravity")).toBe("gravity");
    // On floor 20 the trigger brings the well (no test switch): his storm never comes.
    const base = { fen: "" };
    const { r } = await toWell(11, base, { towerFloor: 20 }, "");
    expect(r.nextStep("hisTurn")!.kind).toBe("gravity");
    expect(r.boss!.powers!.events.some((e) => e.kind === "storm")).toBe(false);
  });
});

describe("his Battle Tower floors and unlock", () => {
  it("never at random, never in a deck; on every tenth floor alone for every climb (live since his storm, Nov 27; every tenth since Dec 10)", () => {
    const def = bossDef("stranger")!;
    expect(def.kit).toBe("Stranger");
    expect(isPlayable(def)).toBe(false);
    for (let i = 0; i < 40; i++) expect(chooseBoss(i / 40).id).not.toBe("stranger");
    // (Live: no longer admins first. Everyone's climb meets him on his floors, an admin's the same.)
    expect(adminFirst(def)).toBe(false);
    const pool = towerPool();
    expect(pool).toContain("stranger");
    expect(floorBoss(10, pool)).toBe("stranger");
    expect(towerPool(undefined, undefined, { admin: true })).toEqual(pool);
    let run = newRun(77, pool);
    for (let f = 1; f < 52; f++) {
      const ids = run.floors[f - 1]!;
      if (BATTLE_TOWER.bossFloors[f]) expect(ids, `floor ${f}`).toEqual(["stranger"]);
      else expect(ids, `floor ${f}`).not.toContain("stranger");
      const start = startFloor(run, pool)!;
      expect(start.run.floors[f - 1]).toEqual(ids);
      run = finishFloor(start.run, "won", pool);
    }
    // Resting (a kill switch): his floor deals two bosses from the deck, as the pattern says.
    const off = towerPool(["stranger"]);
    let r2 = newRun(77, off);
    for (let f = 1; f < 10; f++) r2 = finishFloor(startFloor(r2, off)!.run, "won", off);
    expect(r2.floors[9]).toHaveLength(2);
    expect(r2.floors[9]).not.toContain("stranger");
  });

  it("his picker card for everyone, locked until won; never one of an admin's plain tiles; a test's server (unfinished) meets him too", () => {
    // (Santa's card after his, Dec 21: unlocked by his dungeon match, never by a floor.)
    expect(unlockBosses().map((b) => b.id)).toEqual(["stranger", "santa"]);
    expect(unlockBosses(BOSS_ROSTER, false, true).map((b) => b.id)).toEqual(["stranger", "santa"]);
    expect(unlockBosses(BOSS_ROSTER, true).map((b) => b.id)).toEqual(["stranger", "santa"]);
    expect(unlockBosses().filter((b) => b.unlock === "tower").map((b) => b.id)).toEqual(["stranger"]);
    expect(towerPool(undefined, BOSS_ROSTER, { unfinished: true })).toContain("stranger");
    // (An admin's tiles are the bosses in the game for admins first but him: he's his card, locked until won.)
    expect(adminFirstBosses().map((b) => b.id)).not.toContain("stranger");
    expect(menuBosses({ admin: true, raid: false }).map((b) => b.id)).not.toContain("stranger");
    // (A floor the tower dealt him, or a pick the unlock allowed: the runner meets him, never a stand-in.)
    expect(chooseBoss(0.5, "stranger").id).toBe("stranger");
    expect([unlockReady(bossDef("stranger")), unlockReady(bossDef("stranger"), false, true)]).toEqual([true, true]);
  });

  it("unlocked only by a floor of his own won with him on it (Eric: \"you have to beat him to unlock him\"); picked only then", () => {
    expect(unlockFloor("stranger")).toBe(10);
    expect(unlockFloor("gingerbread")).toBeNull();
    // His floors, him on them: each unlocks him (10 the first; 30 and 50 too, beaten there after a life spent on 10).
    for (const f of [10, 30, 50]) expect(floorUnlocks(f, ["stranger"]), `floor ${f}`).toEqual(["stranger"]);
    // Any other floor won: nothing (floor 11 climbed past his 10 with a life spent on it; floor 9).
    expect(floorUnlocks(11, ["clown", "gingerbread"])).toEqual([]);
    expect(floorUnlocks(9, ["clown"])).toEqual([]);
    // His floor dealt to others (no art yet, or resting): beating them isn't beating him.
    expect(floorUnlocks(10, ["clown", "gingerbread"])).toEqual([]);
    const def = bossDef("stranger")!;
    // An admin (admins first): his once won, never before.
    expect(canPick(def, [], false, true)).toBe(false);
    expect(canPick(def, floorUnlocks(10, ["stranger"]), false, true)).toBe(true);
    // Anyone (and the server's online picks, which pass no admin): once won, as an admin; never before.
    expect(canPick(def, [])).toBe(false);
    expect(canPick(def, ["stranger"])).toBe(true);
    expect(canPick(def, ["stranger"], true)).toBe(true);
    expect(canPick(bossDef("gingerbread"), [])).toBe(true);
  });
});

describe("the strike's state survives a turn's set-up untouched when nothing is due", () => {
  it("prepareTurn before strikeFrom: no strike, no event", async () => {
    const r = battle(2, "w");
    r.deal();
    const p = prepareTurn(r.boss!, fenOf(r));
    expect(p?.powers?.stranger?.strike ?? null).toBeNull();
    expect(crowdAllowed(r.boss, fenOf(r))).toBeNull();
  });
});

describe("his finisher (Eric, Nov 27: a capture of a piece that isn't a pawn shows as his leap and a finisher, then the move)", () => {
  /** His battle on `fen` (him to move), after a crowd move so his powers have a turn. */
  async function onPosition(fen: string, crowd: "w" | "b" = "w") {
    const r = battle(5, crowd);
    await crowdMove(r);
    const id = r.state.boards[0]!;
    const board = r.boards.get(id)!;
    // (The same position before the crowd's last move too: nothing of his just lost, no block to wait for.)
    const ply = board.history.length;
    r.boards.set(id, { ...board, fen, bases: [...(board.bases ?? []).filter((x) => x.ply < ply - 1), { ply: ply - 1, fen }, { ply, fen }] });
    // (His material counted from this position: the swap isn't a loss of his, which would fill his meter and bring the quiet around an
    // ultimate, BOSS_POWERS.ultQuiet.)
    r.state = { ...r.state, boss: { ...r.boss!, crowdSide: crowd, powers: { ...r.boss!.powers!, material: materialOf(fen, crowd === "w" ? "b" : "w") } } };
    return r;
  }
  const finishers = (r: MatchRunner) => r.boss!.powers!.events.filter((e) => e.kind === "finisher");

  it("a capture of your knight, bishop, rook or queen holds his move for it; a pawn, a quiet move or another boss: none", async () => {
    // Black (him) to move: his pawn on c5 (or his rook on d8) can take your knight on d4.
    const fen = "3r2k1/8/8/2p5/3N4/8/7P/3QK3 b - - 0 1";
    const r = await onPosition(fen);
    expect(r.bossMoveMoment("g8f7")).toBe(0);
    expect(r.bossMoveMoment("c5d4")).toBe(STRANGER_FX.finisher);
    expect(finishers(r)).toEqual([{ kind: "finisher", turn: r.boss!.powers!.turn, square: "d4", shape: "n", pick: expect.any(Number), move: "c5d4" }]);
    // (Marked once: the server asks again as it plays the held move.)
    expect(r.bossMoveMoment("c5d4")).toBe(0);
    expect(finishers(r)).toHaveLength(1);
    // A pawn taken: no finisher (his slash plays where he stands).
    const r2 = await onPosition("6k1/8/8/2p5/3P4/8/8/4K3 b - - 0 1");
    expect(r2.bossMoveMoment("c5d4")).toBe(0);
    expect(finishers(r2)).toEqual([]);
    // Each kind but the pawn and the king, by the same rook.
    for (const [type, at] of [["b", "d4"], ["r", "d4"], ["q", "d4"]] as const) {
      const rr = await onPosition(`3r2k1/8/8/8/3${type.toUpperCase()}4/8/8/4K3 b - - 0 1`);
      expect(rr.bossMoveMoment("d8d4"), type).toBe(STRANGER_FX.finisher);
      expect(finishers(rr)[0]).toMatchObject({ square: at, shape: type });
    }
  });

  it("its pick is the seed's (the same on every device) and plays one of four finishers; the move itself is an ordinary capture", async () => {
    const fen = "3r2k1/8/8/8/3Q4/8/8/4K3 b - - 0 1";
    const a = await onPosition(fen);
    const b = await onPosition(fen);
    a.bossMoveMoment("d8d4");
    b.bossMoveMoment("d8d4");
    expect(finishers(a)[0]!.pick).toBe(finishers(b)[0]!.pick);
    expect(FINISHERS).toEqual(["flame", "ice", "cut", "frostfire"]);
    expect(FINISHERS.map((_, i) => finisherOf(i))).toEqual([...FINISHERS]);
    expect(finisherOf(4097)).toBe("ice");
    // (Every pick across many seeds and turns: all four come up.)
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) seen.add(finisherOf(Math.floor(powerRollFor(seed) * 4096)));
    expect([...seen].sort()).toEqual([...FINISHERS].sort());
    a.applyBossMove("d8d4");
    expect(pieceAt(fenOf(a), "d4")).toEqual({ color: "b", type: "r" });
    // (His move shown, the crowd's turn's events are its own: the finisher doesn't play again after the move.)
    expect(finishers(a)).toEqual([]);
    expect(POWER_FX.finisher).toBe(STRANGER_FX.finisher);
  });

  it("none inside the quiet around his ultimate (BOSS_POWERS.ultQuiet): his warning's turn, his storm's, nor his turn before the warning; the capture a plain move", async () => {
    const fen = "3r2k1/8/8/2p5/3N4/8/7P/3QK3 b - - 0 1";
    const patched = async (patch: Partial<BossPowerState>) => {
      const r = await onPosition(fen);
      r.state = { ...r.state, boss: { ...r.boss!, powers: { ...r.boss!.powers!, ...patch } } };
      return r;
    };
    const turn = (await onPosition(fen)).boss!.powers!.turn;
    // (His warning's turn; his storm's own turn; his meter full as your next turn begins: the look ahead.)
    for (const [why, patch] of [
      ["the warning's turn", { warnAt: turn }],
      ["the storm's turn", { warnAt: turn - 1, ultAt: turn }],
      ["the turn before the warning", { charge: BOSS_POWERS.rageFull }],
    ] as const) {
      const r = await patched(patch);
      expect(r.calm(true), why).toBe(true);
      expect(r.bossMoveMoment("c5d4"), why).toBe(0);
      expect(finishers(r), why).toEqual([]);
    }
    // (The quiet off: the finisher, as ever.)
    await withUltQuiet({ on: false }, async () => {
      const r = await patched({ warnAt: turn });
      expect(r.bossMoveMoment("c5d4")).toBe(STRANGER_FX.finisher);
    });
  });
});

describe("the quiet around his ultimate and his Frostfire (BOSS_POWERS.ultQuiet; the review of #1396, items 4 and the gaps)", () => {
  const s = BOSS_POWERS.stranger;

  it("no strike starts on his warning's turn: it comes at the first turn after the quiet", async () => {
    const r = battle(11, "w");
    await untilTurn(r, s.strikeFrom - 1, opener);
    // (His warning out as this turn began: crowd turn strikeFrom, when the strike is due, is quiet too.)
    r.state = { ...r.state, boss: { ...r.boss!, powers: { ...r.boss!.powers!, warnAt: r.boss!.powers!.turn } } };
    await crowdMove(r, opener);
    await r.playBoss();
    expect(r.boss!.powers!.turn).toBe(s.strikeFrom);
    expect(strangerOf(r)?.strike ?? null).toBeNull();
    expect(r.boss!.powers!.events.some((e) => e.kind === "frostfire")).toBe(false);
  });

  it("a burn due inside a quiet around an ultimate (a floor's: the side's) waits a turn each quiet turn; the judge weighs it only on the turn it comes", async () => {
    const r = battle(11, "w");
    await untilTurn(r, s.strikeFrom, opener);
    const st = strangerOf(r)!.strike!;
    expect(st.burnAt).toBe(s.strikeFrom + 1);
    // (His turn after the frozen turn: the flee turn, the burn's, sets up next.)
    await crowdMove(r, opener);
    expect(r.bossToMove()).toBe(true);
    const fen = fenOf(r);
    const quiet = prepareTurn(r.boss!, fen, "", BOSS_POWERS, null, false, undefined, { calm: true });
    expect(quiet.powers!.stranger!.strike).toMatchObject({ square: st.square, burnAt: st.burnAt + 1 });
    expect(burnSquares(quiet)).toEqual([]);
    // (Not quiet: it burns after that turn's move, as ever.)
    const loud = prepareTurn(r.boss!, fen);
    expect(loud.powers!.stranger!.strike).toMatchObject({ burnAt: st.burnAt });
    expect(burnSquares(loud)).toEqual([st.square]);
  });
});

describe("what he lost to the crowd's last move (hisLoss: his block and its wait)", () => {
  const after = "rnbqkb1r/pppp1ppp/5B2/4p3/3PP3/8/PPP2PPP/RN1QKBNR b KQkq - 0 4";
  it("counts his knight taken, and nothing when the board has just gone back past the move (a base that goes back)", () => {
    const board = { fen: after, history: ["g5f6"], bases: [{ ply: 0, fen: FINISHER_TEST.w }] };
    expect(hisLoss(board, "w")).toBe(3);
    expect(strangerTurnMs({ id: "stranger", crowdSide: "w", board })).toBe(FINISHER_BLOCK_MS);
    expect(strangerTurnMs({ id: "grex", crowdSide: "w", board })).toBe(0);
    const rewound = { ...board, bases: [...board.bases, { ply: 1, fen: after, from: 0 }] };
    expect(hisLoss(rewound, "w")).toBe(0);
    expect(strangerTurnMs({ id: "stranger", crowdSide: "w", board: rewound })).toBe(0);
  });
});

describe("the finisher's test switch (?power=finisher, finisher-<kind>)", () => {
  it("starts where your bishop takes his knight; he takes it back, his finisher on it, the kind forced by finisher-<kind>", async () => {
    for (const side of ["w", "b"] as const)
      for (const test of ["finisher", "finisher-cut"]) {
        const r = battle(9, side, test);
        r.deal();
        expect(fenOf(r)).toBe(FINISHER_TEST[side]);
        // Your bishop takes his knight.
        const take = side === "w" ? "g5f6" : "g4f3";
        await crowdMove(r, () => take);
        expect(r.bossToMove()).toBe(true);
        // His move takes your bishop back (the test move), held for his finisher.
        // (Your bishop took his knight: his block plays in his thinking, which lasts at least as long; the finisher holds his move alone.)
        expect(strangerTurnMs(r.bossView())).toBe(FINISHER_BLOCK_MS);
        expect(bossThinkMs(r.bossView()!, false, strangerTurnMs(r.bossView()))).toBe(FINISHER_BLOCK_MS);
        let held = 0;
        let event: PowerEvent | undefined;
        const move = await r.playBoss(undefined, async (ms) => {
          held = ms;
          event = r.boss!.powers!.events.find((x) => x.kind === "finisher");
        });
        expect(move.slice(2, 4)).toBe(side === "w" ? "f6" : "f3");
        expect(held).toBe(STRANGER_FX.finisher);
        // (The event carries the held move: the board shows it from the finisher's kill.)
        expect(event?.move).toBe(move);
        r.deal();
        expect(pieceAt(fenOf(r), move.slice(2, 4))?.color).toBe(side === "w" ? "b" : "w");
      }
  });

  it("the forced kind is the event's pick (finisher-ice: the ice)", async () => {
    const r = battle(9, "w", "finisher-ice");
    r.deal();
    await crowdMove(r, () => "g5f6");
    await r.playBoss(undefined, async () => {
      const e = r.boss!.powers!.events.find((x) => x.kind === "finisher")!;
      expect(finisherOf(e.pick)).toBe("ice");
    });
  });
});

/** The roll his finisher's pick is made from, at a seed (his first crowd turn, d4). */
const powerRollFor = (seed: number) => powerRoll(seed, "finisher", 1, "d4");
