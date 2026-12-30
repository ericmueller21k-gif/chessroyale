import { describe, expect, it } from "vitest";
import { takenIn } from "../src/captures.ts";
import { newPlyCache, plyRows, type PlyBase } from "../src/move-list.ts";

/** What each side took, in the order shown from the clock: "n p2". */
const taken = (moves: string, bases?: readonly PlyBase[]) => {
  const { w, b } = takenIn(plyRows(newPlyCache(), "k", moves ? moves.split(" ") : [], bases));
  const words = (kinds: typeof w) => kinds.map((k) => `${k.piece}${k.n > 1 ? k.n : ""}`).join(" ");
  return { w: words(w), b: words(b) };
};

describe("the pieces taken (Eric, Dec 30)", () => {
  it("nothing yet: both sides empty", () => {
    expect(taken("")).toEqual({ w: "", b: "" });
    expect(taken("e2e4 e7e5")).toEqual({ w: "", b: "" });
  });

  it("each side's own, one entry a kind, in the order the kinds were first taken", () => {
    // (Black takes a pawn, then a bishop; White a knight.)
    expect(taken("e2e4 g8f6 f1a6 f6e4 b1c3 b7a6 c3e4 d7d5 e4c3")).toEqual({ w: "n", b: "p b" });
    expect(taken("b1c3 g8f6 c3d5 e7e6 d5f6 d8f6 g1f3 f6b2 c1b2 a7a6 b2g7")).toEqual({ w: "n q p", b: "n p" });
  });

  it("en passant takes a pawn", () => {
    expect(taken("e2e4 a7a6 e4e5 d7d5 e5d6")).toEqual({ w: "p", b: "" });
  });

  it("a promoted piece counts as what it was when it was taken: a queen", () => {
    const promo = "h2h4 g7g5 h4g5 h7h6 g5h6 f8g7 h6g7 g8f6 g7h8q";
    expect(taken(promo)).toEqual({ w: "p2 b r", b: "" });
    // (King to e7, a pawn's move, and the king's side opens: the queen on h8 is taken by Black's.)
    expect(taken(`${promo} f6g8 a2a3 e7e6 a3a4 d8f6 a4a5 f6h8`)).toEqual({ w: "p2 b r", b: "q" });
  });

  it("a piece a power removed between moves was never taken", () => {
    // (White's b1 knight is gone from the board before White's third move.)
    const base = { ply: 4, fen: "rnb1kbnr/ppp1pppp/8/3q4/8/8/PPPP1PPP/R1BQKBNR w KQkq - 0 3" };
    expect(taken("e2e4 d7d5 e4d5 d8d5 g1f3", [base])).toEqual({ w: "p", b: "p" });
  });
});
