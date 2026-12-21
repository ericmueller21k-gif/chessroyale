import { describe, expect, it } from "vitest";
import { SEARCH_PUZZLES } from "@chessroyale/core";
import { applyMove, inCheck, legalMoves } from "@chessroyale/chess";
import LIST from "../src/search-puzzles.json" with { type: "json" };
import { autoMove, loadPuzzles, nextPuzzle, puzzleStars, solvedWord, startPuzzle, takeBack, tryMove, yourTurn, type Puzzle } from "../src/search-puzzles.ts";

const PUZZLES: readonly Puzzle[] = LIST;

/**
 * The 1 v 1 search's puzzles (Eric, Dec 17; docs/decisions/2026-12-17-duel-search-puzzles.md): the other side's first move plays
 * itself, a wrong move is taken back, the last right move solves it, and a rating reads as 1 to 5 stars.
 */

// Lichess 0000D: White to move first (Qd6), then Black (you) wins with Rd8 and Qxd8 after the queen trade.
const P: Puzzle = { id: "0000D", fen: "5rk1/1p3ppp/pq3b2/8/8/1P1Q1N2/P4PPP/3R2K1 w - - 2 27", moves: "d3d6 f8d8 d6d8 f6d8", rating: 1460 };

describe("a puzzle on the search", () => {
  it("loads with the other side to move; its first move plays itself and then it's yours, from the other side", () => {
    const s = startPuzzle(P);
    expect(s.you).toBe("b");
    expect(yourTurn(s)).toBe(false);
    const a = autoMove(s);
    expect(a.ply).toBe(1);
    expect(a.lastMove).toBe("d3d6");
    expect(a.fen).toBe(applyMove(P.fen, "d3d6"));
    expect(yourTurn(a)).toBe(true);
    // (Your turn: nothing plays itself.)
    expect(autoMove(a)).toBe(a);
  });

  it("a wrong move shows on the board and is taken back to where you were; the board waits meanwhile", () => {
    const a = autoMove(startPuzzle(P));
    const w = tryMove(a, "b6b5");
    expect(w.wrong?.move).toBe("b6b5");
    expect(w.fen).toBe(applyMove(a.fen, "b6b5"));
    expect(w.ply).toBe(1);
    expect(yourTurn(w)).toBe(false);
    expect(tryMove(w, "f8d8")).toBe(w);
    const back = takeBack(w);
    expect(back.fen).toBe(a.fen);
    expect(back.lastMove).toBe("d3d6");
    expect(yourTurn(back)).toBe(true);
  });

  it("the right moves, with the replies between, solve it", () => {
    let s = autoMove(startPuzzle(P));
    s = tryMove(s, "f8d8");
    expect(s.solved).toBe(false);
    expect(yourTurn(s)).toBe(false);
    s = autoMove(s);
    expect(s.lastMove).toBe("d6d8");
    s = tryMove(s, "f6d8");
    expect(s.solved).toBe(true);
    expect(yourTurn(s)).toBe(false);
  });

  it("any checkmate solves it, as Lichess takes one", () => {
    // White mates on the back rank with either rook: Ra8# is the line, Re8# mates too.
    const mate: Puzzle = { id: "m", fen: "6k1/5ppp/8/8/8/8/5PPP/R3R1K1 b - - 0 1", moves: "g8h8 a1a8", rating: 600 };
    const s = autoMove(startPuzzle(mate));
    expect(tryMove(s, "e1e8").solved).toBe(true);
    expect(tryMove(s, "a1a8").solved).toBe(true);
    expect(tryMove(s, "a1a7").wrong).not.toBeNull();
  });

  it("a promotion the board names in full is the line's", () => {
    const promo: Puzzle = { id: "q", fen: "7k/P7/8/8/8/8/8/K7 b - - 0 1", moves: "h8g7 a7a8q", rating: 900 };
    const s = autoMove(startPuzzle(promo));
    expect(tryMove(s, "a7a8q").solved).toBe(true);
  });
});

describe("rating to stars", () => {
  it("1 to 5 at the bands in settings", () => {
    const [two, three, four, five] = SEARCH_PUZZLES.starsFrom;
    expect(puzzleStars(400)).toBe(1);
    expect(puzzleStars(two - 1)).toBe(1);
    expect(puzzleStars(two)).toBe(2);
    expect(puzzleStars(three)).toBe(3);
    expect(puzzleStars(four)).toBe(4);
    expect(puzzleStars(five)).toBe(5);
    expect(puzzleStars(3000)).toBe(5);
  });
});

describe("the next puzzle", () => {
  it("never the one just solved; one not solved here first; any other once all are", () => {
    const list = PUZZLES.slice(0, 3);
    const [a, b, c] = list.map((p) => p.id);
    for (const r of [0, 0.5, 0.99]) {
      expect(nextPuzzle(new Set([b!]), a!, r, list).id).toBe(c);
      expect(nextPuzzle(new Set([a!, b!, c!]), a!, r, list).id).not.toBe(a);
    }
  });

  it("a solved word never twice running", () => {
    for (const w of SEARCH_PUZZLES.solvedWords) for (const r of [0, 0.5, 0.99]) expect(solvedWord(w, r)).not.toBe(w);
  });
});

describe("the puzzles themselves", () => {
  it("load once, on first call (Hide puzzles: Dec 21), the same list", async () => {
    const first = loadPuzzles();
    expect(loadPuzzles()).toBe(first);
    expect(await first).toEqual(PUZZLES);
  });
  it("100, about 20 for each star, each line legal and at most 4 of your moves, and the last one decides", () => {
    expect(PUZZLES).toHaveLength(100);
    expect(new Set(PUZZLES.map((p) => p.id)).size).toBe(100);
    for (const n of [1, 2, 3, 4, 5]) expect(PUZZLES.filter((p) => puzzleStars(p.rating) === n).length).toBe(20);
    for (const p of PUZZLES) {
      const line = p.moves.split(" ");
      expect(line.length % 2, p.id).toBe(0);
      expect(line.length / 2, p.id).toBeLessThanOrEqual(4);
      let s = startPuzzle(p);
      for (let i = 0; i < line.length; i += 2) {
        s = autoMove(s);
        expect(legalMoves(s.fen), p.id).toContain(line[i + 1]);
        s = tryMove(s, line[i + 1]!);
        expect(s.wrong, p.id).toBeNull();
      }
      expect(s.solved, p.id).toBe(true);
      // (Ends in a mate or a position the line won: at least it ends on your move.)
      expect(inCheck(s.fen) || s.ply === line.length, p.id).toBe(true);
    }
  });
});
