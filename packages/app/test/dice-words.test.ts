import { describe, expect, it } from "vitest";
import { DICE_MOVES, diceMove, type DiceRoll } from "@chessroyale/core";
import { MOVE_DOCK, diceRow, rollWords } from "../src/components/DiceBlock.tsx";

/** A landed hold of `move` that caught `n` of his pieces (knights first, then pawns). */
const held = (move: string, n: number): DiceRoll => {
  const squares = ["c6", "f6", "a7", "b7", "c7"].slice(0, n);
  return { at: 4, can: { faces: [], moves: [] }, face: "boss", move, done: { squares, pieces: squares.map((_, i) => (i < 2 ? "bn" : "bp")), ply: 8 } };
};

describe("the Dice Block's words (the review of #1305, m3: the count a hold really caught, never a fixed three or five)", () => {
  it("each hold says how many it caught, reading naturally for 1 to 5; the dock's words stay within 25 characters", () => {
    expect(rollWords(held("flurry", 3), "", false)).toBe("Three of his pieces can't move on his next move.");
    expect(rollWords(held("flurry", 5), "", true)).toBe("Five pieces are stunned.");
    expect(rollWords(held("rapidFire", 2), "", false)).toBe("Two of his pieces are dizzy for his next move.");
    expect(rollWords(held("rapidFire", 1), "", false)).toBe("His knight is dizzy for his next move.");
    expect(rollWords(held("flurry", 1), "", true)).toBe("His knight is stunned.");
    for (const move of DICE_MOVES.filter((m) => diceMove(m).hold))
      for (let n = 1; n <= 5; n++) {
        const long = rollWords(held(move, n), "", false);
        const short = rollWords(held(move, n), "", true);
        for (const w of [long, short]) {
          expect(w, `${move} ${n}`).toMatch(/^[A-Z][^.]*\.$/);
          // (No count that isn't the one caught.)
          for (const [k, word] of ["Two", "Three", "Four", "Five"].entries()) if (n !== k + 2) expect(w.includes(word), `${move} ${n}: ${w}`).toBe(false);
        }
        expect(short.length, `${move} ${n}: ${short}`).toBeLessThanOrEqual(25);
      }
    // (Every dock line with the longest piece word, whole within 25.)
    for (const move of DICE_MOVES) for (let n = 0; n <= 5; n++) expect(MOVE_DOCK[move]("bishop", n).length, move).toBeLessThanOrEqual(25);
  });
});

describe("the God King's menu's Dice Block row (the review of #1305, m4)", () => {
  const view = (play: Record<string, unknown>) =>
    ({ phase: { kind: "play", board: { fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1" } }, boss: { towerItems: [{ item: "dice-block", holder: "you", ...play }] } }) as unknown as Parameters<typeof diceRow>[0];
  it("live on your turn; greyed with why when nothing can land (the view's `nothing`), never hidden", () => {
    expect(diceRow(view({}), "you")).toEqual({ state: "roll", note: "Dice Block. Doesn't use your turn." });
    expect(diceRow(view({ nothing: true }), "you")).toEqual({ state: "nothing", note: "Dice Block. Nothing can land now." });
    expect(diceRow(view({ nothing: true, roll: { at: 1, can: { faces: [], moves: [] }, face: "pawn" } }), "you")?.state).toBe("used");
  });
  it("the refilling test switch (Eric, Dec 9): rolled on this turn, it says when it's back; landed on an earlier turn, live again", () => {
    const at = (crowdMoves: number, done: boolean) =>
      ({
        settings: { towerUnlimitedTest: true },
        phase: { kind: "play", board: { fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1" } },
        boss: { crowdMoves, towerItems: [{ item: "dice-block", holder: "you", roll: { at: 2, can: { faces: [], moves: [] }, face: "pawn", ...(done ? { done: { square: "e3" } } : {}) } }] },
      }) as unknown as Parameters<typeof diceRow>[0];
    expect(diceRow(at(2, true), "you")).toEqual({ state: "used", note: "Dice Block. Roll again next turn." });
    expect(diceRow(at(3, false), "you")?.state).toBe("used");
    expect(diceRow(at(3, true), "you")).toEqual({ state: "roll", note: "Dice Block. Doesn't use your turn." });
  });
});
