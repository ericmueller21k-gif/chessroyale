import { describe, expect, it } from "vitest";
import { withoutPiece, fenAfter } from "@chessroyale/chess";
import { ChallengeTracker, challengeMoves } from "../src/match-challenges.ts";

describe("match challenges on the device (Dec 18)", () => {
  it("reads a board's moves as the challenges do: castling, en passant, a promotion, a check", () => {
    // 1.e4 d5 2.e5 f5 3.exf6 (en passant) Nh6 4.fxg7 Ng8 5.gxh8=Q; then castling and a check in another game.
    const ep = challengeMoves(["e2e4", "d7d5", "e4e5", "f7f5", "e5f6", "g8h6", "f6g7", "h6g8", "g7h8q"], undefined, 0);
    expect(ep[4]).toMatchObject({ color: "w", piece: "p", captured: "p", flags: "e" });
    expect(ep[6]).toMatchObject({ piece: "p", captured: "p", flags: "c" });
    expect(ep[8]).toMatchObject({ piece: "p", captured: "r", promotion: "q", flags: "cp" });
    expect(ep[1]).toMatchObject({ color: "b", flags: "b" });
    const castle = challengeMoves(["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6", "e1g1", "f8c5", "c4f7"], undefined, 0);
    expect(castle[6]).toMatchObject({ piece: "k", flags: "k" });
    expect(castle[8]).toMatchObject({ piece: "b", captured: "p", check: true });
    // (From a later ply: the moves before it don't count.)
    expect(challengeMoves(["e2e4", "e7e5", "g1f3"], undefined, 2)).toHaveLength(1);
  });

  it("a position a power changed (a base): the moves after it read from there, and the burned piece isn't a capture", () => {
    const history = ["e2e4", "e7e5", "d1h5"];
    const burned = withoutPiece(fenAfter(history.slice(0, 2)), "f7");
    const moves = challengeMoves([...history, "g7g6", "h5e5"], [{ ply: 2, fen: burned }], 0);
    expect(moves.filter((m) => m.captured)).toHaveLength(1);
    expect(moves[4]).toMatchObject({ piece: "q", captured: "p", check: true });
  });

  it("the tracker: progress as the board grows, each done once with its time, and the result at the end", () => {
    const t = new ChallengeTracker(["same-piece-2", "capture-pawns", "promote"]);
    const h1 = ["g1f3", "e7e5"];
    expect(t.update(h1, undefined, 0, "w", 1000)).toEqual([]);
    const h2 = [...h1, "f3e5"];
    expect(t.update(h2, undefined, 0, "w", 2000)).toEqual(["same-piece-2"]);
    expect(t.progress.find((p) => p.id === "capture-pawns")).toMatchObject({ count: 1, goal: 6 });
    // (Read again, unchanged: nothing new.)
    expect(t.update(h2, undefined, 0, "w", 3000)).toEqual([]);
    expect(t.doneAt.get("same-piece-2")).toBe(2000);
    expect(t.finish("w", true)).toMatchObject({ cleared: true, rewards: [{ piece: "p", count: 1 }] });
  });
});
