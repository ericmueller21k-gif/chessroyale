import { describe, expect, it } from "vitest";
import { DUNGEON_TOKENS } from "@chessroyale/core";
import { newPt, newView, proj } from "../src/town/camera.ts";
import { HOLIDAY_MAZE } from "../src/dungeon-tokens/maze.ts";
import { placeOf, walkable, type Place, type Tile } from "../src/dungeon-tokens/rules.ts";
import { CLEAR_NEAR, LOWER, OX, OY, covers, viewOf, worldOf } from "../src/dungeon-tokens/world.ts";

/**
 * The token maze's camera (Eric, Dec 19: "you're always like centered ... even when you move one tile, the screen moves one tile"; "I can
 * barely see where I'm going now", his pawn at the bend onto the ice with tall spruces over the path). The camera is on your pawn, at
 * one spot on the screen in every box (world.ts `viewOf`), and from any tile you can stand on, no tree the camera keeps covers a tile of
 * the path within 3 tiles of you. Pure geometry: the camera's math (town/camera.ts `proj`) and the world's trees (`worldOf`).
 */
const PHONES = [
  [360, 640],
  [390, 844],
] as const;
// The middle of the town's frame on a computer, under the maze's bar (Dec 22): 1024 x 768, 1280 x 800, 1366 x 768, 1536 x 730, 1920 x 1080
// and 2000 x 1030 windows. The computer camera is used in all of them.
const FRAMED = [
  [512, 664],
  [768, 748],
  [854, 664],
  [984, 626],
  [1368, 976],
  [1448, 926],
] as const;
const SIZES = [...PHONES, [430, 932], [768, 1024], [900, 700], [1366, 768], [1920, 1080], ...FRAMED] as const;
const cams = { tall: { ...DUNGEON_TOKENS.cam.tall }, wide: { ...DUNGEON_TOKENS.cam.wide } };

/** Every walkable tile of `p`. */
const tilesOf = (p: Place): Tile[] => {
  const out: Tile[] = [];
  for (let r = 0; r < p.d; r++) for (let c = 0; c < p.w; c++) if (walkable(p, c, r)) out.push({ c, r });
  return out;
};

/**
 * Each path tile within `CLEAR_NEAR` of a tile you can stand on (round it) and on the screen, with the camera on you in a W × H box, that
 * a tree the camera keeps covers (world.ts `covers`). Without `clearNear` (main before Dec 19): 52 on a phone, 87 on a laptop.
 */
function covered(p: Place, W: number, H: number): string[] {
  const v = newView();
  viewOf(v, W, H, cams);
  // (The trees: a drift or a candy cane lies on the ground in front of a path by design.)
  const trees = worldOf(p).sprites.filter((s) => s.cut && LOWER.has(s.pic as never));
  const t = newPt();
  const f = newPt();
  const n = CLEAR_NEAR;
  const out: string[] = [];
  for (const you of tilesOf(p))
    for (const at of tilesOf(p)) {
      const dc = at.c - you.c;
      const dr = at.r - you.r;
      if (dc * dc + dr * dr > n * n || (dc === 0 && dr === 0)) continue;
      if (!proj(v, dc, dr, 0, t) || t.x < 0 || t.x > W || t.y < 0 || t.y > H) continue;
      const s = trees.find((s) => covers(v, s, you, at, t, f));
      if (s) out.push(`you (${you.c}, ${you.r}): (${at.c}, ${at.r}) under the tree at (${(s.x - OX).toFixed(1)}, ${(s.y - OY).toFixed(1)}), ${s.h.toFixed(1)} high`);
    }
  return out;
}

describe("the token maze's camera", () => {
  it("puts your pawn at the same spot in every key size: in the middle across, youAt of the way down", () => {
    const pt = newPt();
    for (const [W, H] of SIZES) {
      const v = newView();
      viewOf(v, W, H, cams);
      expect(proj(v, 0, 0, 0, pt), `${W} × ${H}`).toBe(true);
      expect(pt.x, `${W} × ${H}: across`).toBeCloseTo(W / 2, 3);
      expect(pt.y / H, `${W} × ${H}: down`).toBeCloseTo(DUNGEON_TOKENS.youAt, 3);
    }
  });

  for (const [W, H] of SIZES)
    it(`hides no path tile within ${CLEAR_NEAR} of you behind a tree, from any tile you can stand on (${W} × ${H}, the maze before and after its last stretch opens)`, () => {
      for (const p of [placeOf(HOLIDAY_MAZE, false), placeOf(HOLIDAY_MAZE)]) {
        const bad = covered(p, W, H);
        expect(bad.slice(0, 12), `${bad.length} covered`).toEqual([]);
      }
    });
});
