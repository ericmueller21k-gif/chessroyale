import { describe, expect, it } from "vitest";
import { START_FEN } from "@chessroyale/chess";
import { everyBossUi, foldShownBoard } from "../src/components/BossPowers.tsx";
import type { ShownBoard } from "../src/components/PowerParts.tsx";

/**
 * Whose board shows when two bosses on a floor answer in the same frame (review of #1077, should-fix 2): BOSS_UI's order, read by
 * shownBoardOf and joltOf, used to be written into Boss.tsx's chain. A list sorted by name, or a new boss put first, fails here.
 */
describe("the bosses' screens, in order: who wins a shown board", () => {
  const AFTER = "8/8/8/8/8/8/8/K6k w - - 0 1";
  const ask = (s: ShownBoard | null, seen?: string[]) => (fen: string) => (seen?.push(fen), s);

  it("the earlier answer wins, and the fold stops there", () => {
    const later: string[] = [];
    const r = foldShownBoard([ask({ fen: AFTER, still: true }), ask({ fen: START_FEN }, later)], START_FEN);
    expect(r.top).toEqual({ fen: AFTER, still: true });
    expect(r.under).toBeNull();
    expect(later).toEqual([]);
  });

  it("an answer under the rest is the position the next one starts from, its stillness and last move kept", () => {
    const next: string[] = [];
    const r = foldShownBoard([ask({ fen: AFTER, still: true, lastMove: "a2a1", under: true }), ask(null, next), ask({ fen: START_FEN, lastMove: null }, next)], START_FEN);
    expect(next).toEqual([AFTER, AFTER]);
    expect(r.under).toEqual({ fen: AFTER, still: true, lastMove: "a2a1" });
    expect(r.top).toEqual({ fen: START_FEN, lastMove: null });
    expect(r.fen).toBe(AFTER);
    // (No one else answers: the board is the one under, with nothing on top.)
    expect(foldShownBoard([ask({ fen: AFTER, under: true }), ask(null)], START_FEN)).toEqual({ fen: AFTER, under: { fen: AFTER, still: false, lastMove: undefined }, top: null });
    expect(foldShownBoard([ask(null)], START_FEN)).toEqual({ fen: START_FEN, under: null, top: null });
  });

  it("the bosses that show a board, in the old chain's order (Chandy's and the Stranger's under everyone's; the Saw Swap at Sawyer's place, Nov 29; Boingo's tower's piece at his, Dec 14)", () => {
    const ids = [...everyBossUi()].map((u) => u.id);
    expect(ids.slice(0, 9)).toEqual(["chandy", "stranger", "gingerbread", "clown", "grex", "hollow", "bigboy", "sawyer", "pig"]);
    expect([...everyBossUi()].filter((u) => u.shownBoard).map((u) => u.id)).toEqual(["chandy", "stranger", "clown", "bigboy", "sawyer", "pig", "alfil", "hopper", "smudgy", "gardener", "folio", "timber", "zebra", "birdie", "dash", "santa"]);
    // (Santa's Sleigh Ride, Dec 18: the dungeon's boss, never on a floor with another, so his board comes after everyone's.)
    // (The jolts' order: Big Boy's bounce, then Sawyer's board saw, then Alfil's Slam.)
    expect([...everyBossUi()].filter((u) => u.jolt).map((u) => u.id)).toEqual(["bigboy", "sawyer", "alfil"]);
  });
});
