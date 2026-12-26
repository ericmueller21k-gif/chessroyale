import { describe, expect, it } from "vitest";
import { HOLIDAY_DUNGEON } from "@chessroyale/core";
import { HOLIDAY_MAZE } from "../src/dungeon-tokens/maze.ts";
import { groupOf, open, placeOf, runGoal, runWay, seenBy, type Tile } from "../src/dungeon-tokens/rules.ts";
import { boardOf, endWalk, land, newRun, runFrom, settle, type Run } from "../src/dungeon-tokens/state.ts";
import { findPath } from "../src/town/world.ts";

/** Running through the Holiday Dungeon (Eric, Dec 26: "You just click on a square to run to it"; settings `HOLIDAY_DUNGEON.walk`). */
const P = placeOf(HOLIDAY_MAZE, true, true);
const way = (r: Run, to: Tile, from: Tile = r.at) => {
  const b = boardOf(r);
  const goal = runGoal(P, b, from, to);
  return goal && findPath({ ...from }, goal, (c, y) => open(P, b, c, y));
};

describe("running through the Holiday Dungeon", () => {
  it("is the way it opens, with no presents and nothing to pick up; the token way's maze keeps both", () => {
    expect(HOLIDAY_DUNGEON.walk).toBe("run");
    expect([P.presents, P.pickups, P.golden]).toEqual([[], [], null]);
    const tokens = placeOf(HOLIDAY_MAZE);
    expect(tokens.presents.length).toBeGreaterThan(5);
    expect(tokens.pickups.length).toBeGreaterThan(5);
    expect(tokens.golden).not.toBeNull();
    // (The same floor: every tile, minion and wall.)
    expect(P.kind).toEqual(tokens.kind);
    expect(P.minions).toEqual(tokens.minions);
  });

  it("every minion on the way to Santa stands in the only way: no run reaches past one before he's beaten", () => {
    const beaten: string[] = [];
    let at: Tile = P.start;
    const met: string[] = [];
    for (;;) {
      const r: Run = { ...newRun(P, 1), beaten: [...beaten], at };
      const b = boardOf(r);
      // Every tile a run can stand on without being seen, as the screen runs: a way ends on the first tile seen.
      const been = new Set([`${at.c},${at.r}`]);
      const seen = new Map<string, Tile>();
      const next: Tile[] = [at];
      while (next.length) {
        const from = next.pop()!;
        for (const [dc, dr] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
          const to = { c: from.c + dc, r: from.r + dr };
          const k = `${to.c},${to.r}`;
          if (been.has(k) || !open(P, b, to.c, to.r)) continue;
          been.add(k);
          const m = seenBy(to, P, b);
          if (m) seen.set(m.id, to);
          else next.push(to);
        }
      }
      expect(been.has(`${P.goal.c},${P.goal.r}`) && !seen.has("santa"), "the goal, with no fight").toBe(false);
      const ahead = [...seen.keys()].filter((id) => !P.minions.find((m) => m.id === id)!.side);
      // (Santa is met only once every other minion on the way is beaten.)
      if (ahead.includes("santa")) {
        for (const m of P.minions) if (!m.boss && !m.side) expect(beaten, m.id).toContain(m.id);
        break;
      }
      expect(ahead.length, `after ${beaten.join(", ") || "none"}`).toBeGreaterThan(0);
      const m = P.minions.find((x) => x.id === ahead[0])!;
      at = seen.get(m.id)!;
      met.push(m.id);
      beaten.push(...groupOf(P, m).map((x) => x.id));
    }
    expect(met.length).toBeGreaterThanOrEqual(5);
  });

  it("a tap far behind a minion's line runs only to the first tile he sees; a tap on him, a wall or the woods runs up beside it", () => {
    const r: Run = { ...newRun(P, 1), at: { c: 17, r: 7 } };
    const b = boardOf(r);
    const up = findPath({ ...r.at }, (c, y) => c === 17 && y === 11, (c, y) => open(P, b, c, y))!;
    expect(up.at(-1)).toMatchObject({ c: 17, r: 11 });
    expect(runWay(P, b, up).at(-1)).toMatchObject({ c: 17, r: 9 });
    // (Jingle himself, at (17, 12): beside him, so his line stops you on the way.)
    expect(runWay(P, b, way(r, { c: 17, r: 12 })!).at(-1)).toMatchObject({ c: 17, r: 9 });
    // The woods next to you: nowhere to go. Woods further on: up beside them.
    expect(way({ ...r, at: P.start }, { c: 9, r: 1 })).toBeNull();
    expect(way({ ...r, at: P.start }, { c: 9, r: 4 })!.at(-1)).toMatchObject({ c: 10, r: 4 });
  });

  it("a lost fight costs nothing: the last tile before he saw you, the lives as they were, him still there, a new run number", () => {
    const start: Run = { ...newRun(P, 1), at: { c: 17, r: 8 }, lives: 0 };
    const at = { c: 17, r: 9 };
    const met = endWalk(start, P, { piece: "king", from: start.at, tiles: [at], minion: seenBy(at, P, boardOf(start)) }).run;
    expect(met.fight).toMatchObject({ minion: "jingle", from: start.at, at });
    const lost = settle(met, P, false);
    expect(lost.over).toBe(false);
    expect(lost.run).toMatchObject({ at: start.at, fight: null, lives: 0, beaten: [], tokens: start.tokens });
    expect(lost.run.id).not.toBe(met.id);
    expect(seenBy(at, P, boardOf(lost.run))?.id).toBe("jingle");
    // Won, he's beaten, and no piece is lit as you stand there.
    const won = settle(met, P, true).run;
    expect(won).toMatchObject({ at, beaten: ["jingle"], fight: null });
    expect(land(won, P, start.at).run.roll).toBe(won.roll);
  });

  it("a run kept in the token way opens where it stood, its minions beaten", () => {
    const old = { ...newRun(placeOf(HOLIDAY_MAZE), 3), at: { c: 17, r: 15 }, beaten: ["jingle"], roll: "queen" as const };
    expect(runFrom(P, JSON.parse(JSON.stringify(old)))).toMatchObject({ at: { c: 17, r: 15 }, beaten: ["jingle"], lives: old.lives });
  });
});
