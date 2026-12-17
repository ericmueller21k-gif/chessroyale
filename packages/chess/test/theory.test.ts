import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { START_FEN, applyMove, legalMoves } from "../src/rules.ts";
import { isTheory, theoryInfo, theoryPlies } from "../src/theory.ts";
import { duelCountFrom, duelJudgePlies, duelPositions } from "../src/duel/judge.ts";
import { stockfishRefuses } from "../src/uci.ts";

const BOOK = FAIRPLAY.signals.bookPlies;
/** The Najdorf's main line to 5...a6: ten plies of theory every master knows. */
const NAJDORF = ["e2e4", "c7c5", "g1f3", "d7d6", "d2d4", "c5d4", "f3d4", "g8f6", "b1c3", "a7a6"];
/** The Ruy Lopez's closed main line to 9.h3: seventeen plies. */
const RUY = ["e2e4", "e7e5", "g1f3", "b8c6", "f1b5", "a7a6", "b5a4", "g8f6", "e1g1", "f8e7", "f1e1", "b7b5", "a4b3", "d7d6", "c2c3", "e8g8", "h2h3"];

/** A line, then a long legal game from it: a move picked from the legal ones by a simple generator. */
function game(start: readonly string[], plies = 40, seed = 5): string[] {
  let fen = START_FEN;
  for (const m of start) fen = applyMove(fen, m);
  const moves = [...start];
  let x = seed;
  for (let i = 0; i < plies; i++) {
    const legal = legalMoves(fen);
    if (!legal.length) break;
    x = (x * 1103515245 + 12345) % 2147483648;
    const m = legal[x % legal.length]!;
    moves.push(m);
    fen = applyMove(fen, m);
  }
  return moves;
}
const after = (moves: readonly string[]) => moves.reduce((f, m) => applyMove(f, m), START_FEN);

describe("opening theory (Dec 1): a move into a known position is never evidence", () => {
  it("the set is shipped: thousands of positions, masters' and our named openings'", () => {
    const { size, bar } = theoryInfo();
    expect(size).toBeGreaterThan(10_000);
    expect(bar).toBeGreaterThan(0);
    expect(isTheory(after(["e2e4"]))).toBe(true);
    expect(isTheory(after(NAJDORF))).toBe(true);
    // (A named opening masters hardly play: the Grob, and the Bongcloud.)
    expect(isTheory(after(["g2g4"]))).toBe(true);
    expect(isTheory(after(["e2e4", "e7e5", "e1e2"]))).toBe(true);
  });

  it("a game in theory isn't scored until a move leaves it; that move and every one after it are", () => {
    // (White's king steps out of the Najdorf: ply 10 leaves theory, so it's the first scored.)
    const moves = game([...NAJDORF, "e1d2"]);
    expect(isTheory(after([...NAJDORF, "e1d2"]))).toBe(false);
    expect(theoryPlies(moves)).toBe(NAJDORF.length);
    expect(duelCountFrom(moves)).toBe(NAJDORF.length);
    expect(duelJudgePlies(moves)[0]).toBe(NAJDORF.length);
    // (Deeper theory: the Ruy Lopez's main line is never scored; Black's rook stepping out of it, 9...Ra7, is.)
    const ruy = game([...RUY, "a8a7"]);
    expect(theoryPlies(ruy)).toBe(RUY.length);
    expect(duelJudgePlies(ruy)[0]).toBe(RUY.length);
  });

  it("once out of theory everything counts, even a move back into a known position", () => {
    // (Both knights out and back: the starting position again after ply 4, but ply 3 left theory.)
    const moves = ["g1f3", "g8f6", "f3g1", "f6g8", "e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "c2c3", "g8f6"];
    expect(isTheory(after(moves.slice(0, 3)))).toBe(false);
    expect(isTheory(after(moves.slice(0, 4)))).toBe(true);
    expect(isTheory(after(moves))).toBe(true);
    expect(theoryPlies(moves)).toBe(2);
    expect(duelJudgePlies(moves)[0]).toBe(BOOK);
  });

  it("the book still never counts, theory or not; a game that's all theory has nothing to score", () => {
    const random = game([], 40, 7);
    expect(theoryPlies(random)).toBeLessThan(BOOK);
    expect(duelJudgePlies(random)[0]).toBe(BOOK);
    expect(duelJudgePlies(RUY)).toEqual([]);
    // (Another start, as no ranked game has: no theory.)
    expect(theoryPlies(["e2e4"], "8/8/8/8/8/8/4K3/4k3 w - - 0 1")).toBe(0);
  });

  it("the cap counts from the book as before theory: theory only takes plies away, and a long game's last scored ply stays where it was (review of #1131, nit 4)", () => {
    const moves = game([...RUY, "a8a7"], 60);
    const fens = duelPositions(moves);
    for (const max of [10, 30, FAIRPLAY.duel.maxPlies]) {
      // (The list as it was before theory: from the book, the first `max` plies that can be scored.)
      const old: number[] = [];
      for (let p = BOOK; p < moves.length && old.length < max; p++) if (legalMoves(fens[p]!).length > 1 && !stockfishRefuses(fens[p]!)) old.push(p);
      expect(duelJudgePlies(moves, BOOK, max)).toEqual(old.filter((p) => p >= RUY.length));
    }
    expect(duelJudgePlies(moves, BOOK, 10).at(-1)).toBe(BOOK + 9);
  });

  it("the set's hashes match nothing one move outside it: the review's colliding line leaves theory at 7.Ne5 (review of #1131, finding 1)", () => {
    expect(theoryInfo().until).toMatch(/^\d{4}-\d{2}$/);
    // (1.c4 c5 2.g3 Nc6 3.Nc3 g6 4.Bg2 Bg7 5.Nf3 e6 6.O-O Nge7 is masters' theory; 7.Ne5 never played there.)
    const english = ["c2c4", "c7c5", "g2g3", "b8c6", "b1c3", "g7g6", "f1g2", "f8g7", "g1f3", "e7e6", "e1g1", "g8e7"];
    expect(theoryPlies(english)).toBe(english.length);
    expect(theoryPlies([...english, "f3e5", "e8g8"])).toBe(english.length);
  });
});
