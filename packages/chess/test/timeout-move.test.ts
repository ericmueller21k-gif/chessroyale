import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, RAID_SETTINGS, TIMEOUT_MOVE, modeSettings, mulberry32, type Settings } from "@chessroyale/core";
import { MatchRunner, START_FEN, flagMove, sanLineToUci, legalMoves, materialSlips, timeoutChoices, timeoutMove, type EngineLike, type Opening, type ScoredMove } from "../src/index.ts";

/**
 * The move played when your time runs out (TIMEOUT_MOVE; Eric, Dec 2: "a move that ... doesn't lose you the game, but it
 * shouldn't be like a top engine move", the same in every mode; docs/decisions/2026-12-02-timeout-move.md).
 */

const S = TIMEOUT_MOVE;
/** White's knight on d5 is attacked by the c6 pawn: only its four retreats (b4, c3, e3, f4) leave nothing to be taken. */
const KNIGHT = "rnbqkbnr/pp1ppppp/2p5/3N4/8/8/PPPPPPPP/R1BQKBNR w KQkq - 0 3";
const RETREATS = ["d5b4", "d5c3", "d5e3", "d5f4"];
/** White's rook guards the back rank: every rook move up the d-file lets Re1 mate. */
const BACK_RANK = "4r1k1/5ppp/8/8/8/8/P4PPP/3R2K1 w - - 0 1";
/** The judge's numbers: each move's loss, its expected score from a level game's 0.5 (or `top`'s, the best's). */
const scored = (...xs: [string, number][]): ScoredMove[] => xs.map(([move, loss]) => ({ move, loss, expected: 0.5 - loss / 100 }));
const from = (top: number, ...xs: [string, number][]): ScoredMove[] => xs.map(([move, loss]) => ({ move, loss, expected: top - loss / 100 }));
const hangs = (fen: string, best: string, m: string) => materialSlips(fen, best, [m], S.materialPawns).get(m) === "gave";

describe("the timeout move's rule", () => {
  it("is one settings block: skip the top 3, a loss of at most 10 points, no material given up, the game kept from level", () => {
    expect(TIMEOUT_MOVE).toEqual({ skipTop: 3, lossCap: 10, materialPawns: 1, level: 0.5 });
  });

  it("never one of the judge's top skipTop moves while a safe one is below them; one at random of those, seeded, one draw", () => {
    const list = scored(["e2e4", 0], ["d2d4", 1], ["g1f3", 2], ["c2c4", 3], ["b1c3", 12], ["e2e3", 4], ["g2g3", 9]);
    // (b1c3 loses more than lossCap: never.)
    expect(timeoutChoices(START_FEN, null, list)).toEqual(["c2c4", "e2e3", "g2g3"]);
    const seen = new Set<string>();
    for (let seed = 0; seed < 60; seed++) {
      let draws = 0;
      const m = timeoutMove(START_FEN, null, list, (n) => (draws++, Math.floor(mulberry32(seed)() * n)))!;
      expect(draws).toBe(1);
      expect(list.slice(0, S.skipTop).map((x) => x.move)).not.toContain(m);
      seen.add(m);
    }
    expect([...seen].sort()).toEqual(["c2c4", "e2e3", "g2g3"]);
  });

  it("never hangs a piece while a safe move exists, the judge's loss for it whatever", () => {
    // (Every move here loses little by these numbers; the exchange check still keeps the ones leaving the knight to be taken out.)
    const list = scored(["d5c3", 0], ["d5e3", 1], ["d5f4", 2], ["e2e4", 3], ["d5b4", 4], ["g1f3", 5], ["c2c4", 6]);
    expect(timeoutChoices(KNIGHT, null, list)).toEqual(["d5b4"]);
    for (const m of ["e2e4", "g1f3", "c2c4"]) expect(hangs(KNIGHT, "d5c3", m)).toBe(true);
  });

  it("nothing safe close enough below the top: the least-bad one below it that keeps the game; else the weakest top move that does", () => {
    // (A piece of theirs to take, the best at 0.85: d5f4 passes it up, but the game stays level: it, the least-bad safe one below.)
    expect(timeoutChoices(KNIGHT, null, from(0.85, ["d5c3", 0], ["d5e3", 1], ["e2e4", 2], ["g1f3", 3], ["d5f4", 34], ["d5b4", 40]))).toEqual(["d5f4"]);
    // (A recapture you need, the best at 0.5: passing it up leaves 0.2, so the weakest top move that keeps the game plays.)
    expect(timeoutChoices(KNIGHT, null, from(0.5, ["d5c3", 0], ["g1f3", 3], ["d5e3", 4], ["d5b4", 25], ["d5f4", 30]))).toEqual(["d5e3"]);
    // (Every move below the top leaves the knight to be taken: the same, so a forced move is still found.)
    expect(timeoutChoices(KNIGHT, null, scored(["d5c3", 0], ["d5e3", 1], ["e2e4", 2], ["g1f3", 3], ["c2c4", 4]))).toEqual(["d5e3"]);
    // (Nothing below or in the top keeps the game but the best: it.)
    expect(timeoutChoices(KNIGHT, null, from(0.5, ["d5c3", 0], ["d5e3", 30], ["d5b4", 30], ["d5f4", 40]))).toEqual(["d5c3"]);
  });

  it("keeps to the moves allowed, measured from the best of them; none allowed, nothing", () => {
    const list = scored(["e2e4", 0], ["d2d4", 1], ["g1f3", 2], ["c2c4", 3], ["e2e3", 4]);
    // (e2e4 not allowed: d2d4 is the best open, g1f3, c2c4 and e2e3 the top 3 from it.)
    expect(timeoutChoices(START_FEN, ["d2d4", "g1f3", "c2c4", "e2e3"], list)).toEqual(["e2e3"]);
    expect(timeoutMove(START_FEN, [], list, () => 0)).toBeNull();
  });

  it("without the judge's numbers (Squads): any move that gives up nothing and allows no mate in one; never `exclude` unless nothing else may", () => {
    expect(timeoutChoices(KNIGHT, null, [])).toEqual(RETREATS);
    // (The back rank: the rook's moves up the d-file give up nothing but let Re1 mate.)
    const back = timeoutChoices(BACK_RANK, null, []);
    expect(back.length).toBeGreaterThan(5);
    for (const m of ["d1d2", "d1d3", "d1d4", "d1d5", "d1d6", "d1d7", "d1d8", "d1e1"]) expect(back).not.toContain(m);
    expect(timeoutChoices(KNIGHT, null, [], S, ["d5b4", "d5c3", "d5e3"])).toEqual(["d5f4"]);
    expect(timeoutChoices(KNIGHT, ["d5c3"], [], S, ["d5c3"])).toEqual(["d5c3"]);
    // (Nothing safe, here both moves allowed letting Re1 mate: the one the exchange check rates best, the first of equals.)
    expect(timeoutChoices(BACK_RANK, ["d1d3", "d1d2"], [])).toEqual(["d1d2"]);
  });

  it("Dash's flag is the timeout move, drawn with his seed and the turn", () => {
    const list = scored(["e2e4", 0], ["d2d4", 1], ["g1f3", 2], ["c2c4", 3], ["e2e3", 4], ["g2g3", 9]);
    const allowed = legalMoves(START_FEN);
    const seen = new Set<string>();
    for (let seed = 0; seed < 100; seed++) {
      const m = flagMove(seed, 7, START_FEN, allowed, list)!;
      expect(timeoutChoices(START_FEN, allowed, list)).toContain(m);
      expect(flagMove(seed, 7, START_FEN, allowed, list)).toBe(m);
      seen.add(m);
    }
    expect(seen.size).toBe(3);
    expect(flagMove(3, 7, KNIGHT, legalMoves(KNIGHT), [])).toMatch(/^d5(b4|c3|e3|f4)$/);
  });
});

/** The judge's stand-in: every legal move, a point apart by a hash, best first, so the top 8 all lie within lossCap. */
const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const ranked = (fen: string) =>
  legalMoves(fen)
    .map((move) => ({ move, h: hash(fen + move) }))
    .sort((a, b) => a.h - b.h)
    .map((x, i) => ({ move: x.move, expected: 0.55 - 0.01 * i }));
const tight: EngineLike = {
  topMoves: async (fen, n) => ranked(fen).slice(0, n),
  scoreMoves: async (fen, moves) => ranked(fen).filter((m) => moves.includes(m.move)),
};
const library: Opening[] = [{ id: "start", eco: "", name: "Starting position", family: "Starting position", unusual: false, moves: ["e2e4"], namedPlies: 1, expected: { 0: 0.5, 1: 0.5 } }];
const humans = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `h${i}`, name: `H${i}`, isBot: false }));

describe("the timeout move in a match (the runner: solo's and the lobby's)", () => {
  it("50 v 50: the pick made for each miss and the team's move when nobody picked are the timeout move, never the engine's top 3", async () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, ...modeSettings("crowd"), lobbySize: 6, groupSize: 6 };
    let turns = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const runner = new MatchRunner({ settings, rng: mulberry32(seed), engines: [tight], library, entrants: humans(6) });
      for (let i = 0; i < 3; i++) {
        runner.deal();
        const b = (await runner.score(new Map())).boards[0]!;
        const from = timeoutChoices(b.fenBefore, null, b.scored);
        expect(from.length).toBeGreaterThan(0);
        expect(b.scored.slice(0, S.skipTop).map((m) => m.move)).not.toContain(b.result.playedMove);
        expect(from).toContain(b.result.playedMove);
        expect(b.result.players.every((p) => p.move === null && from.includes(p.defaultMove!))).toBe(true);
        turns++;
      }
    }
    expect(turns).toBe(18);
  });

  it("a boss raid nobody picked: the timeout move, never the engine's best, the same on every replay; no Last Stand on it", async () => {
    const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 2000, bossId: "grex" } as Settings;
    const play = async () => {
      const lib: Opening[] = [{ ...library[0]!, moves: sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1"]), namedPlies: 11, expected: { 10: 0.52 } }];
      const runner = new MatchRunner({ settings, rng: mulberry32(4), engines: [tight], library: lib, entrants: humans(6) });
      runner.deal();
      return (await runner.score(new Map())).boards[0]!;
    };
    const b = await play();
    expect(b.result.playedMove).not.toBe(b.bestMove);
    expect(b.scored.slice(0, S.skipTop).map((m) => m.move)).not.toContain(b.result.playedMove);
    expect(timeoutChoices(b.fenBefore, null, b.scored)).toContain(b.result.playedMove);
    expect(b.lastStand).toBeUndefined();
    expect((await play()).result.playedMove).toBe(b.result.playedMove);
  });
});
