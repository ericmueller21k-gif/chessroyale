/**
 * What shuts a tile of the maze, built as a solid thing on that tile (Eric, Dec 26: "some of the tiles that get blocked ... need to
 * actually look like something is 3D drawn on the tile"): snowbanks, fences, the woods' edge and the Snowman's wall of ice, as the
 * world engine's blocks. Each fills its tile and shows a bright top, a front and darker sides, so no one wonders which tile is shut.
 * Made once with the world (world.ts `worldOf`); a frame changes none of it. The faces' pictures are on the maze's one page (art.ts).
 */
import type { Block, P2, P3, Pic, RoofFace, WallArt } from "../world/types.ts";
import { ART } from "./art.ts";

/** How much of its color a face keeps: a top, the front (south, toward the camera), a side and the back. */
const TOP = 1;
const FRONT = 0.93;
const SIDE = 0.78;
const BACK = 0.7;
/** How tall each stands (tiles): the woods' floor is low, so the path behind it shows; the rest are a wall to a pawn, who shows over them. */
export const WOODS_H = 0.26;
const BANK_H = 0.52;
const FENCE_H = 0.54;
const ICE_H = 0.56;
/** The sides of a square, counter-clockwise from the south: its two corners (of `corners`) and its shade. */
const SHADES = [FRONT, SIDE, BACK, SIDE] as const;

/** A square's corners round (x, y), `half` its half size, counter-clockwise from the south-west. */
const corners = (x: number, y: number, half: number): [P2, P2, P2, P2] => [
  [x - half, y - half],
  [x + half, y - half],
  [x + half, y + half],
  [x - half, y + half],
];
const up = ([x, y]: P2, z: number): P3 => [x, y, z];
/** A picture's corners as a face's texels: bottom left, bottom right, top right, top left. */
const uvOf = (p: Pic): P2[] => [
  [p.x, p.y + p.h],
  [p.x + p.w, p.y + p.h],
  [p.x + p.w, p.y],
  [p.x, p.y],
];
/** A flat top at height `z` on the square `at`. */
const topOf = (at: readonly P2[], z: number, pic: Pic): RoofFace => ({ pts: at.map((q) => up(q, z)), page: pic.page, uv: uvOf(pic), shade: TOP });

/** A box on its tile: a front, two sides, a back and a top, each a picture. */
const box = (id: string, x: number, y: number, half: number, h: number, side: Pic, top: Pic): Block => {
  const at = corners(x, y, half);
  return { id, foot: at, height: h, walls: at.map((from, i): WallArt => ({ pic: side, from, to: at[(i + 1) % 4]!, h, shade: SHADES[i]! })), roof: [topOf(at, h, top)], fill: false, stays: true };
};

/** A snowbank: a packed mound that fills its tile, its shoulders sloped in to a smaller top. */
export function bankAt(x: number, y: number): Block {
  const foot = corners(x, y, 0.48);
  const lip = corners(x, y, 0.45);
  const top = corners(x, y, 0.3);
  const roof: RoofFace[] = [topOf(top, BANK_H, ART.snowTop)];
  const low = BANK_H * 0.55;
  // (The mound's side below its lip, then its shoulder up to the top: the shoulder catches more light.)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const shade = SHADES[i]!;
    roof.push({ pts: [up(foot[i]!, 0), up(foot[j]!, 0), up(lip[j]!, low), up(lip[i]!, low)], page: 0, uv: uvOf(ART.snowSide), shade });
    roof.push({ pts: [up(lip[i]!, low), up(lip[j]!, low), up(top[j]!, BANK_H), up(top[i]!, BANK_H)], page: 0, uv: uvOf(ART.snowSlope), shade: (shade + TOP) / 2 });
  }
  return { id: `bank ${x},${y}`, foot, height: BANK_H, walls: [null, null, null, null], roof, fill: false, stays: true };
}
/** A fence: planks round all four sides of its tile, snow packed inside them. */
export const fenceAt = (x: number, y: number): Block => box(`fence ${x},${y}`, x, y, 0.48, FENCE_H, ART.planks, ART.fenceTop);
/** The Snowman's wall: courses of ice across its whole tile. The one block that can go (`TokenWorld.draw`), so the one that doesn't stay. */
export const iceAt = (x: number, y: number): Block => ({ ...box(`ice wall ${x},${y}`, x, y, 0.5, ICE_H, ART.iceSide, ART.iceTop), stays: false });

/**
 * A tile of the woods: its floor of snow raised, a step up from the path. `open(dx, dy)`: the tile that way is lower, so the step's
 * side shows there.
 */
export function woodsAt(x: number, y: number, open: (dx: number, dy: number) => boolean): Block {
  const at = corners(x, y, 0.5);
  const ways = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
  return {
    id: `woods ${x},${y}`,
    foot: at,
    height: WOODS_H,
    walls: ways.map(([dx, dy], i) => (open(dx, dy) ? { pic: ART.snowStep, from: at[i]!, to: at[(i + 1) % 4]!, h: WOODS_H, shade: SHADES[i]! } : null)),
    roof: [topOf(at, WOODS_H, ART.woodsTop)],
    fill: false,
    stays: true,
  };
}
