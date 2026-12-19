import { describe, expect, it } from "vitest";
import { DUNGEON_TOKENS } from "@chessroyale/core";
import { HOLIDAY_MAZE } from "../src/dungeon-tokens/maze.ts";
import { placeOf, reachable, sightOf, stopOf, walkOf, walkable, type MazeData, type Place, type Tile } from "../src/dungeon-tokens/rules.ts";
import { canSpend, newRun, openPresent, settle, spend, themeOf } from "../src/dungeon-tokens/state.ts";

/**
 * A small maze, north first (r 6 at the top):
 *   r6  #######
 *   r5  #..M..#    M at (3, 5) looks south 2 tiles
 *   r4  #.....#
 *   r3  #.#i..#    (2, 3) woods, (3, 3) ice
 *   r2  #..f..#    (3, 2) a fence
 *   r1  #.S...#
 *   r0  #######
 */
const SMALL: MazeData = {
  id: "small",
  music: "dungeon-holiday",
  rows: ["#######", "#..M..#", "#.....#", "#.#i..#", "#..f..#", "#.S...#", "#######"],
  minions: { M: { id: "m", name: "M", facing: "S", sight: 2, across: [0], maia: 600 } },
};
const P = placeOf(SMALL);
const none = { beaten: new Set<string>() };
const key = (ts: Tile[]) => ts.map((t) => `${t.c},${t.r}`).sort();
const path = (ts: Tile[]) => ts.map((t) => `${t.c},${t.r}`);

describe("the token maze's moves (reachable)", () => {
  it("reads the maze: the start, the minion, the kinds", () => {
    expect(P.start).toEqual({ c: 2, r: 1 });
    expect(P.minions[0]).toMatchObject({ id: "m", c: 3, r: 5 });
    expect(walkable(P, 3, 2)).toBe(false);
    expect(walkable(P, 3, 3)).toBe(true);
  });
  it("a pawn steps up or sideways, never down", () => {
    expect(key(reachable("pawn", { c: 2, r: 2 }, P, none))).toEqual(["1,2"]);
    expect(key(reachable("pawn", { c: 4, r: 2 }, P, none))).toEqual(["4,3", "5,2"]);
  });
  it("a rook slides until woods, an obstacle or a minion", () => {
    // From (3, 4): north stops before the minion at (3, 5); south onto the ice, then the fence stops it.
    expect(key(reachable("rook", { c: 3, r: 4 }, P, none))).toEqual(["1,4", "2,4", "3,3", "4,4", "5,4"]);
  });
  it("a diagonal step needs one of its corners open (the pawn walks it as a staircase)", () => {
    // From (1, 2) north-east to (2, 3)? That's woods. To (2, 1): south-east, corners (1, 1) and (2, 2): open.
    expect(key(reachable("bishop", { c: 1, r: 2 }, P, none))).toEqual(["2,1"]);
  });
  it("a knight reaches the end of an L it can walk", () => {
    expect(key(reachable("knight", { c: 4, r: 1 }, P, none))).toEqual(["2,2", "3,3", "5,3"]);
    // From (1, 1) every L ends in the woods or on the fence.
    expect(reachable("knight", { c: 1, r: 1 }, P, none)).toEqual([]);
  });
  it("a king steps one tile any way, down included, so you're never stuck", () => {
    expect(key(reachable("king", { c: 2, r: 2 }, P, none))).toEqual(["1,1", "1,2", "1,3", "2,1", "3,1"]);
  });
});

describe("walking four ways (Eric: \"your guy doesn't run diagonally\")", () => {
  it("a diagonal plays as a staircase, up first, across first only where up is blocked", () => {
    expect(path(walkOf("bishop", { c: 4, r: 1 }, { c: 5, r: 2 }, P, none))).toEqual(["4,2", "5,2"]);
    // (2, 2) to (1, 3): up first is (2, 3), woods, so across first.
    expect(path(walkOf("king", { c: 2, r: 2 }, { c: 1, r: 3 }, P, none))).toEqual(["1,2", "1,3"]);
  });
  it("a knight walks its L: the long side first, else the short side first", () => {
    expect(path(walkOf("knight", { c: 4, r: 1 }, { c: 5, r: 3 }, P, none))).toEqual(["4,2", "4,3", "5,3"]);
  });
  it("a slider that stops on ice slides on until something stops it", () => {
    // A rook from (3, 4) down to the ice at (3, 3): the fence at (3, 2) stops it there. From (1, 3) east... (2, 3) is woods.
    expect(path(walkOf("rook", { c: 3, r: 4 }, { c: 3, r: 3 }, P, none))).toEqual(["3,3"]);
    const icy = placeOf({ ...SMALL, rows: ["#######", "#.....#", "#.....#", "#.iii.#", "#.....#", "#.S...#", "#######"], minions: {} });
    expect(path(walkOf("rook", { c: 1, r: 3 }, { c: 2, r: 3 }, icy, none))).toEqual(["2,3", "3,3", "4,3", "5,3"]);
    expect(path(walkOf("king", { c: 1, r: 3 }, { c: 2, r: 3 }, icy, none))).toEqual(["2,3"]);
  });
});

describe("the stop rule (Eric: \"No skipping minions\")", () => {
  it("the sight line: its length the way it looks, nearest first, never through woods", () => {
    expect(path(sightOf(P.minions[0]!, P))).toEqual(["3,4", "3,3"]);
  });
  it("a slide into the line ends on the first tile it walks there", () => {
    const s = stopOf("rook", { c: 1, r: 4 }, { c: 5, r: 4 }, P, none);
    expect(s.at).toEqual({ c: 3, r: 4 });
    expect(s.minion?.id).toBe("m");
    expect(path(s.walk)).toEqual(["2,4", "3,4"]);
  });
  it("a knight's L and a staircase's corners count: no piece skips a line", () => {
    // A knight from (4, 2) to (2, 3)? woods. From (4, 2) to (3, 4): long side first walks (4, 3), (4, 4), then (3, 4): in the line.
    expect(stopOf("knight", { c: 4, r: 2 }, { c: 3, r: 4 }, P, none).minion?.id).toBe("m");
    // A bishop from (4, 2) to (2, 4) walks (4, 3), (3, 3): in the line at (3, 3).
    expect(stopOf("bishop", { c: 4, r: 2 }, { c: 2, r: 4 }, P, none).at).toEqual({ c: 3, r: 3 });
  });
  it("a beaten minion sees no one", () => {
    expect(stopOf("rook", { c: 1, r: 4 }, { c: 5, r: 4 }, P, { beaten: new Set(["m"]) }).minion).toBeNull();
  });
});

/** The tiles reachable from the start walking four ways, never through `block`. */
function walkFrom(p: Place, block: Set<string>): Set<string> {
  const seen = new Set([`${p.start.c},${p.start.r}`]);
  const todo = [p.start];
  while (todo.length) {
    const t = todo.pop()!;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const n = `${t.c + dc},${t.r + dr}`;
      if (walkable(p, t.c + dc, t.r + dr) && !seen.has(n) && !block.has(n)) (seen.add(n), todo.push({ c: t.c + dc, r: t.r + dr }));
    }
  }
  return seen;
}

describe("the Holiday Dungeon's maze", () => {
  const H = placeOf(HOLIDAY_MAZE);
  const goal = `${H.goal[0]!.c},${H.goal[0]!.r}`;
  it("the goal can be reached once the minions are beaten", () => {
    expect(walkFrom(H, new Set()).has(goal)).toBe(true);
  });
  it("no way to the goal gets around a minion, and none to the golden present around the snowman", () => {
    for (const m of H.minions) {
      const block = new Set([...sightOf(m, H), m].map((t) => `${t.c},${t.r}`));
      const s = walkFrom(H, block);
      if (m.side) expect(s.has(`${H.golden!.c},${H.golden!.r}`), m.id).toBe(false);
      else expect(s.has(goal), m.id).toBe(false);
    }
  });
  it("the side boss guards the golden present and plays at 1800 or higher", () => {
    const a = H.minions.find((m) => m.side)!;
    expect(a.id).toBe("abominable-snowman");
    expect(Math.max(a.maia, DUNGEON_TOKENS.sideMaiaMin)).toBeGreaterThanOrEqual(1800);
    expect(H.golden).not.toBeNull();
  });
});

describe("a minion's fight's music (Eric, Dec 19: \"keep the music running for the dungeon except for vs Santa\")", () => {
  it("every Holiday minion's fight names the maze's music; one with a theme of its own (Santa's) names that", () => {
    expect(HOLIDAY_MAZE.music).toBe("dungeon-holiday");
    for (const m of Object.values(HOLIDAY_MAZE.minions)) expect(themeOf(m, HOLIDAY_MAZE)).toBe("dungeon-holiday");
    expect(themeOf({ theme: "santa" }, HOLIDAY_MAZE)).toBe("santa");
  });
});

describe("tokens, lives and presents", () => {
  it("tokens are unlimited by default (Eric: \"for now just make it unlimited\"); switched on, they count down; the king is always free", () => {
    const r = newRun(P);
    expect(Object.values(r.tokens).every((n) => n === null)).toBe(true);
    expect(spend(r.tokens, "queen")).toEqual(r.tokens);
    expect(canSpend(r.tokens, "queen")).toBe(true);
    expect(spend({ ...r.tokens, rook: 2 }, "rook").rook).toBe(1);
    expect(canSpend({ ...r.tokens, queen: 0 }, "queen")).toBe(false);
    expect(canSpend({ ...r.tokens, queen: 0 }, "king")).toBe(true);
  });
  it("a win leaves you where the move stopped; a loss costs the extra life and puts you back, token returned; a second loss starts over", () => {
    // (Counts switched on: the queen's token was spent on the move.)
    const r0 = { ...newRun(P), tokens: { ...newRun(P).tokens, queen: 0 } };
    const fighting = { ...r0, fight: { minion: "m", from: { c: 1, r: 4 }, at: { c: 3, r: 4 }, piece: "queen" as const } };
    const won = settle(fighting, P, true).run;
    expect(won.at).toEqual({ c: 3, r: 4 });
    expect(won.beaten).toEqual(["m"]);
    const lost = settle(fighting, P, false);
    expect(lost.over).toBe(false);
    expect(lost.run).toMatchObject({ at: { c: 1, r: 4 }, lives: DUNGEON_TOKENS.lives - 1, fight: null });
    expect(lost.run.tokens.queen).toBe(1);
    const again = settle({ ...lost.run, lives: 0, fight: fighting.fight }, P, false);
    expect(again.over).toBe(true);
    expect(again.run.at).toEqual(P.start);
  });
  it("a present opens once when a move ends on it; its prize by weight; a trap sends you back", () => {
    const H = placeOf(HOLIDAY_MAZE);
    const t = H.presents[0]!;
    const back = { c: t.c, r: t.r - 2 };
    const r = { ...newRun(H), at: t };
    // (Counts switched on, so the prize shows: 3 pawns.)
    const counted = { ...r, tokens: { ...r.tokens, pawn: 3 } };
    const first = openPresent(counted, H, back, () => 0); // weight 0: the first entry, pawn tokens
    expect(first.prize).toEqual({ kind: "tokens", piece: "pawn", n: 2 });
    expect(first.run.tokens.pawn).toBe(5);
    expect(openPresent(first.run, H, back, () => 0).prize).toBeNull();
    const trap = openPresent(r, H, back, () => 0.999);
    expect(trap.prize).toEqual({ kind: "trap", to: back });
    expect(trap.run.at).toEqual(back);
    const gold = openPresent({ ...newRun(H), at: H.golden! }, H, back);
    expect(gold.prize).toEqual({ kind: "golden" });
    expect(gold.run.golden).toBe(true);
  });
});
