/**
 * The token dungeon's map (Dec 18): a winding path two tiles wide, entered at the south, the goal at the north, with four minions along
 * it, each watching the stretch you come up. Long stretches between them, so you travel to the next one. The rules are in rules.ts; the
 * look is world.ts's.
 *
 *   start (2, 1) → north → east → north (Jingle) → west → north (Tinsel) → east (Sprout) → north (Holly) → west → north → the goal
 */
import type { DungeonMap } from "./rules.ts";

export const TOKEN_MAP: DungeonMap = {
  w: 14,
  d: 39,
  stretches: [
    { c0: 2, r0: 1, c1: 3, r1: 9, go: "N" },
    { c0: 2, r0: 8, c1: 10, r1: 9, go: "E" },
    { c0: 9, r0: 8, c1: 10, r1: 17, go: "N" },
    { c0: 3, r0: 16, c1: 10, r1: 17, go: "W" },
    { c0: 3, r0: 16, c1: 4, r1: 25, go: "N" },
    { c0: 3, r0: 24, c1: 11, r1: 25, go: "E" },
    { c0: 10, r0: 24, c1: 11, r1: 33, go: "N" },
    { c0: 5, r0: 32, c1: 11, r1: 33, go: "W" },
    { c0: 5, r0: 32, c1: 6, r1: 37, go: "N" },
  ],
  start: { c: 2, r: 1 },
  goal: [
    { c: 5, r: 37 },
    { c: 6, r: 37 },
  ],
  minions: [
    { id: "jingle", name: "Jingle", c: 10, r: 16, facing: "S", sight: 4, across: [-1, 0], maia: 600 },
    { id: "tinsel", name: "Tinsel", c: 4, r: 23, facing: "S", sight: 4, across: [-1, 0], maia: 700 },
    { id: "sprout", name: "Sprout", c: 9, r: 24, facing: "W", sight: 4, across: [0, 1], maia: 900 },
    { id: "holly", name: "Holly", c: 11, r: 31, facing: "S", sight: 4, across: [-1, 0], maia: 1200 },
  ],
};
