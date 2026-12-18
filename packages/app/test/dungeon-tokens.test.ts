import { describe, expect, it } from "vitest";
import { TOKEN_MAP } from "../src/dungeon-tokens/map.ts";
import { placeOf, reachable, route, sightOf, stopOf, type DungeonMap, type Tile } from "../src/dungeon-tokens/rules.ts";
import { canSpend, newRun, settle, spend } from "../src/dungeon-tokens/state.ts";

/** A straight path two tiles wide, cols 1 and 2, rows 0 to 9, walked north; a minion at (2, 8) looking south three tiles. */
const STRAIGHT: DungeonMap = {
  w: 5,
  d: 10,
  stretches: [{ c0: 1, r0: 0, c1: 2, r1: 9, go: "N" }],
  start: { c: 1, r: 0 },
  goal: [{ c: 1, r: 9 }],
  minions: [{ id: "m", name: "M", c: 2, r: 8, facing: "S", sight: 3, across: [-1, 0], maia: 600 }],
};
const P = placeOf(STRAIGHT);
const none = { beaten: new Set<string>() };
const key = (ts: Tile[]) => ts.map((t) => `${t.c},${t.r}`).sort();

describe("the token dungeon's moves (reachable)", () => {
  it("a pawn steps forward or sideways along the path, never back", () => {
    expect(key(reachable("pawn", { c: 1, r: 3 }, P, none))).toEqual(["1,4", "2,3"]);
    expect(key(reachable("pawn", { c: 2, r: 3 }, P, none))).toEqual(["1,3", "2,4"]);
  });
  it("a pawn at a corner goes either stretch's way forward, never back along either", () => {
    const p = placeOf(TOKEN_MAP);
    // (2, 8): on the first stretch (north) and the second (east): north to (2, 9), east to (3, 8); never south or west.
    expect(key(reachable("pawn", { c: 2, r: 8 }, p, none))).toEqual(["2,9", "3,8"]);
  });
  it("a rook slides until the path's edge or a minion, and never past either", () => {
    // North up col 2 stops before the minion at (2, 8); south to the path's start; east and west are off the path but one tile.
    expect(key(reachable("rook", { c: 2, r: 3 }, P, none))).toEqual(["1,3", "2,0", "2,1", "2,2", "2,4", "2,5", "2,6", "2,7"]);
    // Beaten, the minion's tile is open and the slide goes on to the path's end.
    expect(reachable("rook", { c: 2, r: 3 }, P, { beaten: new Set(["m"]) }).some((t) => t.c === 2 && t.r === 9)).toBe(true);
  });
  it("a bishop slides on the diagonals, a queen both ways", () => {
    expect(key(reachable("bishop", { c: 1, r: 3 }, P, none))).toEqual(["2,2", "2,4"]);
    const q = key(reachable("queen", { c: 1, r: 3 }, P, none));
    expect(q).toContain("2,4");
    expect(q).toContain("1,9");
    expect(q).toContain("2,3");
  });
  it("a knight jumps (the tiles between don't matter) and lands only on the path", () => {
    expect(key(reachable("knight", { c: 1, r: 3 }, P, none))).toEqual(["2,1", "2,5"]);
  });
  it("a king steps one tile any way, back included, so you're never stuck", () => {
    expect(key(reachable("king", { c: 1, r: 3 }, P, none))).toEqual(["1,2", "1,4", "2,2", "2,3", "2,4"]);
  });
  it("on the real map every path tile has a king's move, and the start a pawn's", () => {
    const p = placeOf(TOKEN_MAP);
    expect(reachable("pawn", TOKEN_MAP.start, p, none).length).toBeGreaterThan(0);
    for (let r = 0; r < TOKEN_MAP.d; r++)
      for (let c = 0; c < TOKEN_MAP.w; c++) if (p.path[r * TOKEN_MAP.w + c]) expect(reachable("king", { c, r }, p, none).length).toBeGreaterThan(0);
  });
});

describe("the stop rule (a minion's sight line ends your move)", () => {
  it("the sight line: its length the way it looks, the path's width across, nearest first", () => {
    expect(key(sightOf(STRAIGHT.minions[0]!, P))).toEqual(["1,5", "1,6", "1,7", "2,5", "2,6", "2,7"]);
  });
  it("a slide into the line ends on its first tile (Eric: the queen five ahead stops where the minion sees her)", () => {
    const s = stopOf("queen", { c: 1, r: 2 }, { c: 1, r: 7 }, P, none);
    expect(s.at).toEqual({ c: 1, r: 5 });
    expect(s.minion?.id).toBe("m");
    expect(route("queen", { c: 1, r: 2 }, { c: 1, r: 7 })).toHaveLength(5);
  });
  it("a move that stays out of every line goes all the way", () => {
    expect(stopOf("rook", { c: 1, r: 0 }, { c: 1, r: 4 }, P, none)).toEqual({ at: { c: 1, r: 4 }, minion: null });
  });
  it("a knight's jump only lands: landing outside the line skips the fight, landing in it starts one", () => {
    // A minion looking two tiles: a knight from (1, 2) to (2, 4) lands in its line at r 4.
    const two = placeOf({ ...STRAIGHT, minions: [{ ...STRAIGHT.minions[0]!, sight: 4 }] });
    expect(stopOf("knight", { c: 1, r: 2 }, { c: 2, r: 4 }, two, none).minion?.id).toBe("m");
    expect(stopOf("knight", { c: 1, r: 1 }, { c: 2, r: 3 }, two, none).minion).toBeNull();
  });
  it("a beaten minion sees no one", () => {
    expect(stopOf("rook", { c: 1, r: 2 }, { c: 1, r: 7 }, P, { beaten: new Set(["m"]) }).minion).toBeNull();
  });
  it("on the real map, every minion watches path tiles and stands on the path", () => {
    const p = placeOf(TOKEN_MAP);
    for (const m of TOKEN_MAP.minions) {
      expect(p.path[m.r * TOKEN_MAP.w + m.c]).toBe(1);
      expect(sightOf(m, p).length).toBe(m.sight * m.across.length);
    }
  });
});

describe("tokens and the fight's result", () => {
  it("unlimited tokens stay unlimited; the king is always free", () => {
    const r = newRun({ c: 0, r: 0 });
    expect(canSpend(r.tokens, "queen")).toBe(true);
    expect(spend(r.tokens, "queen")).toEqual(r.tokens);
    expect(canSpend({ ...r.tokens, queen: 0 }, "queen")).toBe(false);
    expect(canSpend({ ...r.tokens, queen: 0 }, "king")).toBe(true);
    expect(spend({ ...r.tokens, rook: 2 }, "rook").rook).toBe(1);
  });
  it("a win leaves you where the move stopped; a loss puts you back where it started, the token given back", () => {
    const r = { ...newRun({ c: 0, r: 0 }), tokens: { ...newRun({ c: 0, r: 0 }).tokens, queen: 1 } };
    const fighting = { ...r, tokens: spend(r.tokens, "queen"), fight: { minion: "m", from: { c: 1, r: 2 }, at: { c: 1, r: 5 }, piece: "queen" as const } };
    const won = settle(fighting, true);
    expect(won.at).toEqual({ c: 1, r: 5 });
    expect(won.beaten).toEqual(["m"]);
    expect(won.tokens.queen).toBe(0);
    const lost = settle(fighting, false);
    expect(lost.at).toEqual({ c: 1, r: 2 });
    expect(lost.beaten).toEqual([]);
    expect(lost.tokens.queen).toBe(1);
  });
});
