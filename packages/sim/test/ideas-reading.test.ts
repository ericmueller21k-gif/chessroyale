import { describe, expect, it } from "vitest";
import type { DuelMove } from "@chessroyale/anticheat";
import { CUT, MIN_GAMES, everyMove, hardMoves, shareEvidence, whichMove, whichStored, type FiledGame, type Fits } from "../scripts/anticheat-ideas/reading.ts";

// (Made-up numbers: the person's chances are Maia's own, and no move is preferred inside a class.)
const plain = (j: number) => ({ w: Array.from({ length: 8 }, (_, i) => (i === j + 1 ? 1 : 0)), mu: Array(7).fill(0) as number[], sigma: Array(7).fill(1) as number[] });
const fits: Fits = { near: plain(0), ok: plain(1), seat: Array(8).fill(1) as number[] };
const HARD_ONE = [0.1, 0.1] as const;
const EASY_ONE = [0.6, 0.2] as const;
/** Points a near-best move, a good one and a mistake give away. */
const LOSS = [0, 3, 30] as const;
type Kind = 0 | 1 | 2;
const move = (i: number, kind: Kind, human: readonly [number, number]): DuelMove => ({ ply: 20 + 2 * i, move: kind ? "a2a3" : "e2e4", best: "e2e4", loss: LOSS[kind], rank: kind * 3 + 1, bestExp: 0.55, gap: 3, near: 1, legal: 30, thinkMs: 5000, human });
/** Games of 12 judged moves, every third one hard; `plays` says which kind of move the player finds. */
const games = (n: number, plays: (game: number, i: number, hard: boolean) => Kind): FiledGame[] =>
  Array.from({ length: n }, (_, g) => ({ at: 1000 * (g + 1), level: 1500, moves: Array.from({ length: 12 }, (_, i) => ({ m: move(i, plays(g, i, i % 3 === 2), i % 3 === 2 ? HARD_ONE : EASY_ONE), which: 1 })) }));
// A person at exactly their level: of ten easy ones 6 near the best, 2 good, 2 mistakes; of ten hard ones 1, 1 and 8.
const person = (g: number, i: number, hard: boolean): Kind => {
  const k = (7 * g + 3 * i) % 10;
  const [near, good] = hard ? [1, 2] : [6, 8];
  return k < near ? 0 : k < good ? 1 : 2;
};

describe("the two Readers over many games", () => {
  it("say nothing under the smallest number of games", () => {
    expect(hardMoves(fits)(games(MIN_GAMES - 1, person))).toBeNull();
    expect(everyMove(fits)(games(MIN_GAMES - 1, person))).toBeNull();
  });
  it("speak for a person who plays like their level, and against one who finds the hard moves", () => {
    for (const read of [hardMoves(fits), everyMove(fits)]) {
      expect(read(games(30, person))!.evidence).toBeLessThan(0);
      expect(read(games(30, (g, i, hard) => (hard ? 0 : person(g, i, hard))))!.evidence).toBeGreaterThan(3);
    }
  });
  it("never go up for first moves alone: a person who prepared them reads as before, or lower", () => {
    const own = games(30, person);
    const prepared = games(30, (g, i, hard) => (i < CUT ? 0 : person(g, i, hard)));
    expect(hardMoves(fits)(prepared)!.evidence).toBe(hardMoves(fits)(own)!.evidence);
    expect(everyMove(fits)(prepared)!.evidence).toBeLessThan(0);
  });
  it("an engine on a share of the moves: nothing to go on is 0", () => {
    expect(shareEvidence([])).toBeCloseTo(0);
    expect(shareEvidence([1, 1, 1])).toBeCloseTo(0);
  });
  it("which good move: the engine's habit against the person's, and never a broken number", () => {
    const scored = [{ move: "e2e4", exp: 0.55, rank: 1 }, { move: "d2d4", exp: 0.548, rank: 2 }];
    const seat = [3, 1, 1, 1, 1, 1, 1, 1];
    const e4 = move(0, 0, EASY_ONE);
    expect(whichMove(seat, e4, scored, (m) => (m === "e2e4" ? 0.1 : 0.5))).toBeGreaterThan(1);
    expect(whichMove(seat, e4, scored, (m) => (m === "e2e4" ? 0.5 : 0.1))).toBeLessThan(1);
    // (Maia gives neither any chance: the engine's 3 in 4 against a person's 1 in 2.)
    expect(whichMove(seat, e4, scored, () => 0)).toBeCloseTo(1.5);
    expect(whichMove(seat, e4, scored.slice(0, 1), () => 0)).toBe(1);
  });
  it("which good move, from the stored row: the same number, and nothing where the class's chance covers more than the list", () => {
    const seat = [3, 1, 1, 1, 1, 1, 1, 1];
    const classes = { near: ["e2e4", "d2d4"], good: ["g1f3"] };
    const e4 = { ...move(0, 0, EASY_ONE), near: 2, sound: 3, legal: 20, human: [0.6, 0.1] as const, humanPlayed: 0.1 };
    const scored = [{ move: "e2e4", exp: 0.55, rank: 1 }, { move: "d2d4", exp: 0.548, rank: 2 }, { move: "g1f3", exp: 0.52, rank: 3 }];
    expect(whichStored(seat, e4, classes)).toBeCloseTo(whichMove(seat, e4, scored, (m) => (m === "e2e4" ? 0.1 : 0.5)));
    // (A tie: the second by the list, though both rank 1.)
    expect(whichStored(seat, { ...e4, move: "d2d4", rank: 1 }, classes)).toBeLessThan(whichStored(seat, e4, classes));
    expect(whichStored(seat, { ...e4, sound: 12, legal: 30 }, classes)).toBe(1);
    expect(whichStored(seat, { ...e4, humanPlayed: undefined }, classes)).toBe(1);
  });
});
