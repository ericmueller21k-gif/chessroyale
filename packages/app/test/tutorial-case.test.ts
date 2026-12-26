import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { cleanName } from "../../server/src/accounts.ts";
import { CASE_GAMES, CASE_MOVE, CASE_NAME } from "../src/tutorial/duel/case-games.ts";

/** The 1 v 1 tutorial's example case (tutorial/duel/Case.tsx): what the narrator and the page say of it is so. */
describe("the 1 v 1 tutorial's example case", () => {
  it("has a name no account can have", () => {
    expect(cleanName(CASE_NAME)).not.toBe(CASE_NAME);
    expect(cleanName(CASE_NAME, true)).not.toBe(CASE_NAME);
  });

  it("is ten games, each with an engine's move in it and most of its moves ordinary", () => {
    expect(CASE_GAMES).toHaveLength(10);
    for (const [i, g] of CASE_GAMES.entries()) {
      expect(g.moves, `game ${i + 1}`).toMatch(/^[xo.]+$/);
      expect(g.moves, `game ${i + 1}`).toContain("x");
      expect([...g.moves].filter((m) => m === ".").length, `game ${i + 1}`).toBeGreaterThan(g.moves.length / 2);
    }
  });

  it("fits its longest game in the strip's columns", () => {
    const columns = Number(readFileSync(new URL("../src/tutorial/duel/case.css", import.meta.url), "utf8").match(/repeat\((\d+), 1fr\)/)![1]);
    expect(Math.max(...CASE_GAMES.map((g) => g.moves.length))).toBeLessThanOrEqual(columns);
  });

  it("points at an engine's move in a won game that also misses an easier one: the knight takes a pawn and the queen can be taken", () => {
    const game = CASE_GAMES[CASE_MOVE.game]!;
    expect(game.moves[CASE_MOVE.at]).toBe("x");
    expect(game.moves).toContain("o");
    expect(game.result).toBe("won");
    expect(Number(CASE_MOVE.fen.split(" ")[5])).toBe(CASE_MOVE.at + 1);
    const b = new Chess(CASE_MOVE.fen);
    expect(b.move({ from: CASE_MOVE.move.slice(0, 2), to: CASE_MOVE.move.slice(2) })).toMatchObject({ piece: "n", captured: "p" });
    expect(b.moves({ verbose: true }).some((m) => m.captured === "q")).toBe(true);
  });
});
