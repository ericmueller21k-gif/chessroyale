import { afterEach, describe, expect, it, vi } from "vitest";
import { DUNGEON_TOKENS } from "@chessroyale/core";
import { groupName } from "../src/dungeon-tokens/DungeonTokens.tsx";
import { HOLIDAY_MAZE } from "../src/dungeon-tokens/maze.ts";
import { byWall, groupOf, lastDirOf, placeOf, reachable, seenBy, sightOf, stopOf, walkOf, walkUps, walkable, wallOn, type MazeData, type Place, type Tile } from "../src/dungeon-tokens/rules.ts";
import { SPECIALS, boardOf, breakWall, callOff, canSpend, endWalk, grab, keyOf, land, loadRun, newRun, openPresent, rollAfter, runFrom, settle, spend, startMove, themeOf, tread, usable, wallAs } from "../src/dungeon-tokens/state.ts";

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
  it("a pawn steps any of the four ways, back too (Eric, Dec 20: never back could lock you in)", () => {
    expect(key(reachable("pawn", { c: 2, r: 2 }, P, none, "N"))).toEqual(["1,2", "2,1"]);
    expect(key(reachable("pawn", { c: 4, r: 2 }, P, none, "N"))).toEqual(["4,1", "4,3", "5,2"]);
  });
  it("a pawn goes two tiles in a line any way but the way you last moved (Eric, Dec 19); with no move yet, two every way", () => {
    // From (4, 1): north (4, 2), (4, 3); east (5, 1) and then woods; west (3, 1), (2, 1).
    expect(key(reachable("pawn", { c: 4, r: 1 }, P, none))).toEqual(["2,1", "3,1", "4,2", "4,3", "5,1"]);
    expect(key(reachable("pawn", { c: 4, r: 1 }, P, none, null))).toEqual(["2,1", "3,1", "4,2", "4,3", "5,1"]);
    // The way you just moved: one tile only that way, two the others.
    expect(key(reachable("pawn", { c: 4, r: 1 }, P, none, "W"))).toEqual(["3,1", "4,2", "4,3", "5,1"]);
    expect(key(reachable("pawn", { c: 4, r: 1 }, P, none, "N"))).toEqual(["2,1", "3,1", "4,2", "5,1"]);
    // A last move south (woods south anyway) or east (woods two east anyway) takes nothing away.
    expect(key(reachable("pawn", { c: 4, r: 1 }, P, none, "S"))).toEqual(["2,1", "3,1", "4,2", "4,3", "5,1"]);
    expect(key(reachable("pawn", { c: 4, r: 1 }, P, none, "E"))).toEqual(["2,1", "3,1", "4,2", "4,3", "5,1"]);
  });
  it("a pawn's two-step never jumps woods, a fence or a minion", () => {
    // From (2, 1) north: (2, 2), then woods at (2, 3).
    expect(key(reachable("pawn", { c: 2, r: 1 }, P, none))).toEqual(["1,1", "2,2", "3,1", "4,1"]);
    // From (2, 2) east: the fence at (3, 2) stops it, so (4, 2) behind it can't be reached (south: one, then woods).
    expect(key(reachable("pawn", { c: 2, r: 2 }, P, none))).toEqual(["1,2", "2,1"]);
    // From (3, 3) north: (3, 4), then the minion on (3, 5). Beaten, it no longer stands in the way.
    expect(reachable("pawn", { c: 3, r: 3 }, P, none).map((t) => `${t.c},${t.r}`)).toContain("3,4");
    expect(key(reachable("pawn", { c: 3, r: 3 }, P, none))).not.toContain("3,5");
    expect(key(reachable("pawn", { c: 3, r: 3 }, P, { beaten: new Set(["m"]) }))).toContain("3,5");
  });
  it("a pawn's two-step walks both tiles: a minion's line stops it on the first tile seen, and ice doesn't slide it", () => {
    // From (5, 4) two west: (4, 4), then (3, 4), which M sees.
    expect(stopOf("pawn", { c: 5, r: 4 }, { c: 3, r: 4 }, P, none)).toMatchObject({ at: { c: 3, r: 4 }, minion: { id: "m" } });
    expect(path(walkOf("pawn", { c: 5, r: 4 }, { c: 3, r: 4 }, P, none))).toEqual(["4,4", "3,4"]);
    // From (5, 3) two west ends on the ice at (3, 3): a pawn stops there.
    expect(path(walkOf("pawn", { c: 5, r: 3 }, { c: 3, r: 3 }, P, none))).toEqual(["4,3", "3,3"]);
  });
  it("a move's way is its last step's: a straight move's, a staircase's, a knight's L's", () => {
    expect(lastDirOf({ c: 4, r: 1 }, walkOf("pawn", { c: 4, r: 1 }, { c: 4, r: 3 }, P, none))).toBe("N");
    expect(lastDirOf({ c: 4, r: 1 }, walkOf("rook", { c: 4, r: 1 }, { c: 2, r: 1 }, P, none))).toBe("W");
    // The bishop's (4, 1) to (5, 2) walks up first, then across: east.
    expect(lastDirOf({ c: 4, r: 1 }, walkOf("bishop", { c: 4, r: 1 }, { c: 5, r: 2 }, P, none))).toBe("E");
    // The knight's (4, 1) to (5, 3): the long side up, then the short side east.
    expect(lastDirOf({ c: 4, r: 1 }, walkOf("knight", { c: 4, r: 1 }, { c: 5, r: 3 }, P, none))).toBe("E");
    expect(lastDirOf({ c: 4, r: 1 }, [])).toBeNull();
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
  it("no way to the goal gets around a minion (or a pair), and none to the golden present around the snowman", () => {
    for (const m of H.minions) {
      // (A pair is met and beaten together: its two tiles and both sights. `groupOf`.)
      const block = new Set(groupOf(H, m).flatMap((x) => [...sightOf(x, H), x]).map((t) => `${t.c},${t.r}`));
      const s = walkFrom(H, block);
      if (m.side) expect(s.has(`${H.golden!.c},${H.golden!.r}`), m.id).toBe(false);
      else expect(s.has(goal), m.id).toBe(false);
    }
  });
  it("the pair, Cocoa and Nutmeg, stand side by side between Sprout and Holly at Maia 750, and the way to the goal passes their sight", () => {
    const by = (id: string) => H.minions.find((m) => m.id === id)!;
    const [cocoa, nutmeg] = [by("cocoa"), by("nutmeg")];
    expect([cocoa.pair, nutmeg.pair]).toEqual(["nutmeg", "cocoa"]);
    expect(groupOf(H, nutmeg).map((m) => m.id)).toEqual(["cocoa", "nutmeg"]);
    expect(groupName(groupOf(H, cocoa))).toBe("Cocoa and Nutmeg");
    expect(groupOf(H, by("holly")).map((m) => m.id)).toEqual(["holly"]);
    expect([cocoa.maia, nutmeg.maia, cocoa.side, nutmeg.side]).toEqual([750, 750, undefined, undefined]);
    // (Side by side, both looking down the corridor, each seeing its own column.)
    expect(nutmeg.r).toBe(cocoa.r);
    expect(Math.abs(nutmeg.c - cocoa.c)).toBe(1);
    expect(sightOf(cocoa, H).length).toBeGreaterThan(0);
    expect(sightOf(nutmeg, H).length).toBeGreaterThan(0);
    // (Between Sprout and Holly: past Sprout's sight nothing of theirs is reached, and past theirs nothing of Holly's.)
    const keys = (ms: readonly { c: number; r: number }[]) => ms.map((t) => `${t.c},${t.r}`);
    const past = (ids: string[]) => walkFrom(H, new Set(keys(ids.flatMap((id) => [...sightOf(by(id), H), by(id)]))));
    const pairSight = keys([...sightOf(cocoa, H), ...sightOf(nutmeg, H)]);
    expect(pairSight.some((k) => past(["sprout"]).has(k))).toBe(false);
    expect(pairSight.every((k) => past([]).has(k))).toBe(true);
    expect(keys(sightOf(by("holly"), H)).some((k) => past(["cocoa", "nutmeg"]).has(k))).toBe(false);
    // (No one else sees the tiles they see: either of them seeing you is their fight, never Holly's or Sprout's.)
    for (const t of [...sightOf(cocoa, H), ...sightOf(nutmeg, H)]) expect(["cocoa", "nutmeg"]).toContain(seenBy(t, H, { beaten: new Set(["jingle", "tinsel", "sprout"]) })?.id);
  });
  it("a pair's fight: either one stops you, a win beats both, a loss beats neither", () => {
    const cocoa = H.minions.find((m) => m.id === "cocoa")!;
    const nutmeg = H.minions.find((m) => m.id === "nutmeg")!;
    const beaten = ["jingle", "tinsel", "sprout"];
    for (const m of [cocoa, nutmeg]) {
      // (Into its column from the tile south of its sight, its far tile first.)
      const far = sightOf(m, H)[sightOf(m, H).length - 1]!;
      const start = { ...newRun(H, 3), at: { c: far.c, r: far.r - 1 }, beaten, lives: 1, tokens: { pawn: 3, knight: null, bishop: null, rook: null, queen: null } };
      const mv = startMove(start, H, "pawn", far);
      expect(mv?.walk.minion?.id, m.id).toBe(m.id);
      const waiting = endWalk(mv!.run, H, mv!.walk).run;
      expect(waiting.fight?.minion).toBe(m.id);
      const won = settle(waiting, H, true).run;
      expect([...won.beaten].sort()).toEqual([...beaten, "cocoa", "nutmeg"].sort());
      expect(won.at).toEqual(far);
      const lost = settle(waiting, H, false);
      expect(lost.over).toBe(false);
      expect(lost.run.beaten).toEqual(beaten);
      expect(lost.run.lives).toBe(0);
      expect(lost.run.at).toEqual(start.at);
      expect(lost.run.tokens.pawn).toBe(3);
      // (Beaten, neither sees you any more.)
      expect(stopOf("pawn", start.at, far, H, { beaten: new Set(won.beaten) }).minion).toBeNull();
    }
  });
  it("a pair walk up together, each to its own tile beside you, never onto you", () => {
    const g = groupOf(H, H.minions.find((m) => m.id === "cocoa")!);
    for (const t of [...sightOf(g[0]!, H), ...sightOf(g[1]!, H)]) {
      const w = walkUps(H, g, t);
      const ends = g.map((m, i) => w[i]![w[i]!.length - 1] ?? m);
      expect(`${ends[0]!.c},${ends[0]!.r}`).not.toBe(`${ends[1]!.c},${ends[1]!.r}`);
      for (const [i, e] of ends.entries()) {
        expect(Math.max(Math.abs(e.c - t.c), Math.abs(e.r - t.r)), `${g[i]!.id} to ${t.c},${t.r}`).toBe(1);
        expect(w[i]!.some((x) => x.c === t.c && x.r === t.r)).toBe(false);
      }
    }
  });
  it("the side boss guards the golden present and plays at 1800 or higher", () => {
    const a = H.minions.find((m) => m.side)!;
    expect(a.id).toBe("abominable-snowman");
    expect(Math.max(a.maia, DUNGEON_TOKENS.sideMaiaMin)).toBeGreaterThanOrEqual(1800);
    expect(H.golden).not.toBeNull();
  });
});

describe("the Abominable Snowman's wall of ice (Eric, Dec 19: he \"waits behind a wall\")", () => {
  const H = placeOf(HOLIDAY_MAZE);
  const a = H.minions.find((m) => m.id === "abominable-snowman")!;
  const w = H.wall!;
  /** The corridor's tile in front of the wall, the side away from him: where you stand to meet it. */
  const tip: Tile = { c: w.c, r: 2 * w.r - a.r };
  const goal = `${H.goal[0]!.c},${H.goal[0]!.r}`;
  /** Every tile a pawn can reach from the start, minions beaten, with the wall as `wall` says. */
  function reached(wall: boolean): Set<string> {
    const b = { beaten: new Set(H.minions.map((m) => m.id)), wall };
    const seen = new Set([`${H.start.c},${H.start.r}`]);
    const todo: Tile[] = [H.start];
    while (todo.length) for (const t of reachable("pawn", todo.pop()!, H, b)) if (!seen.has(`${t.c},${t.r}`)) (seen.add(`${t.c},${t.r}`), todo.push(t));
    return seen;
  }

  it("stands right in front of him, with his name, off the way to Santa: the goal is reached past it, the golden present isn't", () => {
    expect([w.guard, w.c, Math.abs(w.r - a.r)]).toEqual([a.id, a.c, 1]);
    // (South of him: the camera looks north, so the wall is drawn in front of him and he behind it. The golden present is behind him.)
    expect([w.r < a.r, H.golden!.c === a.c && H.golden!.r > a.r, a.facing]).toEqual([true, true, "S"]);
    expect(reached(true).has(goal)).toBe(true);
    expect(reached(true).has(`${H.golden!.c},${H.golden!.r}`)).toBe(false);
    expect(reached(true).has(`${tip.c},${tip.r}`)).toBe(true);
    // (Broken, the pocket behind him opens: past him, once he's beaten.)
    expect(reached(false).has(`${H.golden!.c},${H.golden!.r}`)).toBe(true);
  });

  it("while it stands it blocks every move and his sight, so nobody is stopped at it; next to it, you're by the wall", () => {
    const up = { beaten: new Set<string>(), wall: true };
    expect(wallOn(H, up, w.c, w.r)).toBe(true);
    expect(sightOf(a, H, up)).toEqual([]);
    expect(seenBy(tip, H, up)).toBeNull();
    for (const piece of ["pawn", "king", "rook", "queen"] as const) expect(reachable(piece, tip, H, up).some((t) => t.c === w.c && t.r === w.r), piece).toBe(false);
    expect(byWall(H, up, tip)).toBe(true);
    expect(byWall(H, up, { c: tip.c + 1, r: tip.r })).toBe(false);
    // (A run kept before the wall loads with it standing: its board says so.)
    expect(boardOf(newRun(H, 1)).wall).toBe(true);
  });

  it("broken, it's path: he comes through it at once, his fight waiting with nothing spent; a loss keeps you there; his sight is its tile alone", () => {
    const run = { ...newRun(H, 1), at: tip, beaten: H.minions.filter((m) => m.id !== a.id).map((m) => m.id) };
    expect(wallAs(run, false)).toBe(run);
    const down = boardOf({ ...run, wallDown: true });
    expect(wallOn(H, down, w.c, w.r)).toBe(false);
    // (Down, he sees its tile alone: never the corridor, which is on the way to Santa.)
    expect(sightOf(a, H, down).map((t) => `${t.c},${t.r}`)).toEqual([`${w.c},${w.r}`]);
    expect(byWall(H, down, tip)).toBe(false);
    const met = breakWall(run, H);
    expect(met.wallDown).toBe(true);
    expect(met.fight).toMatchObject({ minion: a.id, from: tip, at: tip, piece: "king" });
    expect(met.tokens).toEqual(run.tokens);
    const lost = settle(met, H, false).run;
    expect([lost.at, lost.tokens, lost.wallDown]).toEqual([tip, run.tokens, true]);
    expect(callOff(met).at).toEqual(tip);
    expect(settle(met, H, true).run.beaten).toContain(a.id);
    // (Broken somewhere else in the maze: no fight, the wall just down.)
    expect(breakWall({ ...run, at: H.start }, H).fight).toBeNull();
    // (The server's word for the account: the run follows it either way.)
    expect(wallAs(met, true)).toBe(met);
    expect(wallAs(met, false).wallDown).toBe(false);
  });
});

describe("a minion's fight's music (Eric, Dec 19: \"keep the music running for the dungeon except for vs Santa\")", () => {
  it("every Holiday minion's fight names the maze's music; one with a theme of its own (Santa's) names that", () => {
    expect(HOLIDAY_MAZE.music).toBe("dungeon-holiday");
    for (const m of Object.values(HOLIDAY_MAZE.minions)) expect(themeOf(m, HOLIDAY_MAZE), m.id).toBe(m.boss ? "santa" : "dungeon-holiday");
    expect(Object.values(HOLIDAY_MAZE.minions).filter((m) => m.boss).map((m) => m.id)).toEqual(["santa"]);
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
  it("two extra lives (Eric, Dec 21): the third loss starts the run over; a run kept from when there was one keeps the lives it had", () => {
    const fight = { minion: "m", from: { c: 1, r: 4 }, at: { c: 3, r: 4 }, piece: "queen" as const };
    const lives: number[] = [];
    let run = newRun(P);
    for (let over = false; !over; ) {
      lives.push(run.lives);
      ({ run, over } = settle({ ...run, fight }, P, false));
    }
    expect(lives).toEqual([2, 1, 0]);
    expect(run.lives).toBe(2);
    for (const had of [1, 0]) expect(runFrom(P, { ...newRun(P), lives: had })!.lives).toBe(had);
  });
  it("a win leaves you where the move stopped; a loss costs an extra life and puts you back, token returned; a loss with none left starts over", () => {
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
  it("a present opened before it moved is opened where it stands now, so none is opened twice; the ones not opened still open", () => {
    const H = placeOf(HOLIDAY_MAZE);
    const moved = Object.entries(HOLIDAY_MAZE.moved!);
    expect(moved.map(([was]) => was)).toEqual(["13,29", "3,10", "1,8", "5,1"]);
    const at = (k: string): Tile => ({ c: Number(k.split(",")[0]), r: Number(k.split(",")[1]) });
    for (const [was, now] of moved) {
      // (Its new tile holds the present and its old one none.)
      expect([H.presents.some((t) => keyOf(t) === now), H.presents.some((t) => keyOf(t) === was)]).toEqual([true, false]);
      const kept = runFrom(H, { ...newRun(H), opened: ["18,11", was] })!;
      expect(kept.opened).toEqual(["18,11", now]);
      expect(openPresent({ ...kept, at: at(now) }, H, H.start).prize).toBeNull();
      expect(openPresent({ ...kept, at: at(was) }, H, H.start).prize).toBeNull();
      const other = moved.find(([k]) => k !== was)![1];
      expect(openPresent({ ...kept, at: at(other) }, H, H.start, () => 0).prize).not.toBeNull();
      // (Loaded again, or opened in a tab still on the old map: once in the list, as the server asks of it.)
      expect(runFrom(H, { ...kept, opened: [now, was] })!.opened).toEqual([now]);
    }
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

describe("the trail and the last move's way, kept with the run (Dec 19)", () => {
  afterEach(() => vi.unstubAllGlobals());
  const count = (t: string) => [...t].filter((x) => x === "1").length;
  it("a new run has walked only the start and has no last way", () => {
    const r = newRun(P);
    expect(r.last).toBeNull();
    expect(count(r.trail)).toBe(1);
    expect(r.trail[P.start.r * P.w + P.start.c]).toBe("1");
    const t = tread(r, P, [{ c: 3, r: 1 }, { c: 4, r: 1 }]);
    expect(count(t.trail)).toBe(3);
    expect(tread(t, P, [{ c: 4, r: 1 }])).toBe(t);
  });
  it("a won fight makes the move's way your last; a lost one leaves your last way as it was", () => {
    const fighting = { ...newRun(P), last: "W" as const, fight: { minion: "m", from: { c: 1, r: 4 }, at: { c: 3, r: 4 }, piece: "rook" as const, dir: "E" as const } };
    expect(settle(fighting, P, true).run.last).toBe("E");
    expect(settle(fighting, P, false).run.last).toBe("W");
    // (A fight kept before Dec 19 has no way: the last one stays.)
    expect(settle({ ...fighting, fight: { ...fighting.fight, dir: undefined } }, P, true).run.last).toBe("W");
  });
  it("a run kept before the trail loads with a trail where you stand, no last way, and a roll", () => {
    const m = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
    const { trail: _t, last: _l, roll: _r, seed: _s, next: _n, grabbed: _g, ...old } = { ...newRun(P), at: { c: 4, r: 4 } };
    m.set("hunchess.tokenMaze.small.v1", JSON.stringify(old));
    const r = loadRun(P);
    expect(r.at).toEqual({ c: 4, r: 4 });
    expect(r.last).toBeNull();
    expect(r.trail.length).toBe(P.w * P.d);
    expect(r.trail[4 * P.w + 4]).toBe("1");
    expect(SPECIALS).toContain(r.roll);
    expect(r.grabbed).toEqual([]);
    // A damaged trail or way is mended the same way.
    m.set("hunchess.tokenMaze.small.v1", JSON.stringify({ ...old, trail: "x", last: "up" }));
    expect(loadRun(P)).toMatchObject({ last: null });
    expect(loadRun(P).trail.length).toBe(P.w * P.d);
  });
});

describe("the roll: one special piece lit after each move (Eric, Dec 19)", () => {
  it("is drawn from the run's seed, so a seed replays the same rolls", () => {
    const a = newRun(P, 7);
    const b = newRun(P, 7);
    expect(a.roll).toBe(b.roll);
    let x = a;
    let y = b;
    for (let i = 0; i < 20; i++) {
      x = rollAfter(x, P).run;
      y = rollAfter(y, P).run;
      expect(x.roll).toBe(y.roll);
    }
    expect(SPECIALS).toContain(a.roll);
  });
  it("draws every special piece, the king included, at about equal odds whatever tokens you hold", () => {
    const n: Record<string, number> = {};
    let r = { ...newRun(P, 1), tokens: { pawn: null, knight: 9, bishop: 0, rook: null, queen: 1 } };
    for (let i = 0; i < 5000; i++) {
      r = rollAfter(r, P).run;
      n[r.roll] = (n[r.roll] ?? 0) + 1;
    }
    for (const k of SPECIALS) expect(n[k]! / 5000, k).toBeGreaterThan(0.17);
    for (const k of SPECIALS) expect(n[k]! / 5000, k).toBeLessThan(0.23);
  });
  it("only the pawn and the lit piece can be used", () => {
    const r = { ...newRun(P, 3), at: { c: 4, r: 1 }, roll: "rook" as const };
    expect(usable(r, P, "pawn")).toBe(true);
    expect(usable(r, P, "rook")).toBe(true);
    for (const k of ["knight", "bishop", "queen", "king"] as const) expect(usable(r, P, k), k).toBe(false);
    // (A lit piece with no tokens is greyed too: that turn it's pawns only.)
    expect(usable({ ...r, tokens: { ...r.tokens, rook: 0 } }, P, "rook")).toBe(false);
  });
  it("stuck (neither the pawn nor the lit piece can move), it's rolled again for free; never past the cap", () => {
    // (No tokens but the king's, who is always free: the free rolls go on until the king is lit.)
    const none0 = { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0 };
    for (let seed = 0; seed < 20; seed++) expect(rollAfter({ ...newRun(P, seed), tokens: none0 }, P).run.roll).toBe("king");
    // (Walled in, nothing can move: the cap, then the king.)
    const shut = placeOf({ id: "shut", rows: ["###", "#S#", "###"], minions: {} });
    const out = rollAfter(newRun(shut, 5), shut);
    expect(out.rerolls).toBe(DUNGEON_TOKENS.rerollsMax + 1);
    expect(out.run.roll).toBe("king");
  });
  /** The settings a test switches, put back after. */
  const switched = <T,>(k: Partial<Record<"stuck" | "outOfTokens", string>>, fn: () => T): T => {
    const s = DUNGEON_TOKENS as unknown as Record<string, unknown>;
    const old = { stuck: s.stuck, outOfTokens: s.outOfTokens };
    Object.assign(s, k);
    try {
      return fn();
    } finally {
      Object.assign(s, old);
    }
  };
  it("with stuck \"held\" (the balance sim, Dec 19), a stuck roll lights a piece you hold that can move, else the king", () => {
    const rooks = { pawn: 0, knight: 0, bishop: 0, rook: 2, queen: 0 };
    const rolls = switched({ stuck: "held" }, () => Array.from({ length: 30 }, (_, seed) => rollAfter({ ...newRun(P, seed), tokens: rooks }, P)));
    // (Drawn the king, it stays: he's free. Anything else you can't use lights the rook, the one piece you hold.)
    expect(new Set(rolls.map((x) => x.run.roll))).toEqual(new Set(["rook", "king"]));
    expect(rolls.every((x) => x.rerolls <= 1)).toBe(true);
    expect(rolls.some((x) => x.rerolls === 1 && x.run.roll === "rook")).toBe(true);
    const empty = switched({ stuck: "held" }, () => rollAfter({ ...newRun(P, 4), roll: "queen", tokens: { ...rooks, rook: 0 } }, P));
    expect(empty.run.roll).toBe("king");
  });
  it("a move's steps (startMove, endWalk, land): the token spent, the walk, a fight waiting, and with outOfTokens \"over\" an empty tray starts over", () => {
    const r = { ...newRun(P, 2), tokens: { pawn: 1, knight: 0, bishop: 0, rook: 0, queen: 0 } };
    const m = startMove(r, P, "pawn", { c: 2, r: 2 })!;
    expect(m.run.tokens.pawn).toBe(0);
    expect(path(m.walk.tiles)).toEqual(["2,2"]);
    const e = endWalk(m.run, P, m.walk);
    expect(e.run).toMatchObject({ at: { c: 2, r: 2 }, last: "N", fight: null });
    expect(e.back).toEqual({ c: 2, r: 1 });
    // (Today an empty tray plays on: the stuck roll ends on the king.)
    expect(land(e.run, P, e.back!).broke).toBe(false);
    const over = switched({ outOfTokens: "over" }, () => land(e.run, P, e.back!));
    expect(over.broke).toBe(true);
    expect(over.run.at).toEqual(P.start);
    // (A walk into a minion's line: its fight waits, nothing lands.)
    const seen = startMove({ ...newRun(P, 2), at: { c: 1, r: 3 }, roll: "rook" }, P, "rook", { c: 1, r: 4 })!;
    const up = startMove({ ...seen.run, at: { c: 1, r: 4 } }, P, "rook", { c: 5, r: 4 })!;
    expect(up.walk.minion?.id).toBe("m");
    const w = endWalk(up.run, P, up.walk);
    expect(w.back).toBeNull();
    expect(w.run.fight).toMatchObject({ minion: "m", from: { c: 1, r: 4 }, at: { c: 3, r: 4 }, piece: "rook" });
  });
});

describe("pieces to pick up (Eric, Dec 19)", () => {
  /** r3 "#...#", r2 "#.n.#" (a knight to pick up at (2, 2)), r1 "#.S.#". */
  const PK = placeOf({ id: "pick", rows: ["#####", "#...#", "#.n.#", "#.S.#", "#####"], minions: {} });
  it("the maze reads them, and the Holiday maze has six on paths", () => {
    expect(PK.pickups).toEqual([{ c: 2, r: 2, piece: "knight" }]);
    expect(walkable(PK, 2, 2)).toBe(true);
    const H = placeOf(HOLIDAY_MAZE);
    expect(H.pickups.length).toBe(6);
    expect(new Set(H.pickups.map((k) => k.piece))).toEqual(new Set(["knight", "bishop", "rook", "queen"]));
  });
  it("walking over one mid-move picks it up: a token of it, and the next roll lights it", () => {
    const r = { ...newRun(PK, 9), tokens: { pawn: null, knight: 1, bishop: null, rook: null, queen: null } };
    const walk = walkOf("rook", PK.start, { c: 2, r: 3 }, PK, none);
    expect(path(walk)).toEqual(["2,2", "2,3"]);
    const g = grab(r, PK, walk);
    expect(g.got).toEqual(["knight"]);
    expect(g.run).toMatchObject({ grabbed: ["2,2"], next: "knight" });
    expect(g.run.tokens.knight).toBe(2);
    // (Picked up once: walking there again takes nothing.)
    expect(grab(g.run, PK, walk).got).toEqual([]);
    for (let seed = 0; seed < 10; seed++) {
      const after = rollAfter({ ...g.run, at: { c: 2, r: 3 }, seed }, PK).run;
      expect(after.roll).toBe("knight");
      expect(after.next).toBeNull();
    }
  });
});
