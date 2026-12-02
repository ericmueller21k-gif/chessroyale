/**
 * The street town's boxes' roofs, made ready to draw (Nov 5, code round 3; boxes.ts has the geometry and the frame's plan, render.ts
 * draws it). Each roof face is painted once, top-down in its own plane at the art's 37 px a square, through the 3D art kit (kit/bake.ts,
 * Nov 6): its tile (town-kit.ts ROOF_TILES in the box's roof palette, or a hedge's own top), its ink edge round it (not a dome's or a
 * vault's own seams) and a flat roof's light parapet rim: every pixel a palette color. A box's faces are packed into a sheet (a big
 * roof's into two or three): **one roof texture a building**, whichever way it stands and the camera faces.
 *
 * Its light (Nov 28, the town's structure, phase 3; docs/decisions/2026-11-28-town-roofs-one-texture.md): a step of the palette's
 * ramps quantized from n . L, and the light stays with the camera, so a slope's step changes as the camera turns. A flat face's never
 * does: it's painted at its step (box-geom.ts `flatFace`). Every other face is painted at the base, and the shader takes it a step
 * darker or lighter as it's drawn (paint.ts `Ctx.step`: the same color, worked out a pixel instead of painted ahead). Until phase 3
 * every roof was painted once a camera quarter, each face whole and again in triangles: 10.6 of a player's town's 29.9 million baked
 * pixels. A face whose perspective needs two affines is now cut along its diagonal as it's drawn (`halves`, paint.ts `Ctx.drawPoly`).
 *
 * Painting a box is a few milliseconds: the build does it (scripts/bake-town.ts), never the device.
 */
import { frameKeys, type Character } from "../characters/sprite.ts";
import { FLAT_STEP, flatFace, geomOf, type FaceGeom, type RoofBox, type RoofInst } from "./box-geom.ts";
import { bakeFace, rampsOf, type Cut, type Ramps } from "./kit/bake.ts";
import type { Piece } from "./kit/draw.ts";
import { roofTile } from "./town-kit.ts";

export type { Piece };
/** A box's roof as painted: a piece a face (its texture's (0, 0) at the piece's `ox`, `oy` on its sheet). */
export interface RoofArt {
  faces: Piece[];
}

/** A flat roof's parapet rim (the trim's light cream, BASE.g), a palette color under its own key. */
const RIM = "#f7f1e3";
export const RIM_KEY = "%";

/** A tile's palette keys (37 x 37, or a box's own: a run of hedge's tops side by side) and its palette's ramps, by tile and palette. */
export interface Tile {
  w: number;
  h: number;
  keys: (string | null)[][];
  ramps: Ramps;
}
const tiles = new Map<string, Tile>();
export function tileOf(box: RoofBox, tex: FaceGeom["tex"], own: Character | null): Tile {
  const key = own ? `own:${own.id}` : `${box.id}:${tex}`;
  let t = tiles.get(key);
  if (!t) {
    const ch = own ?? roofTile(tex, { ...box.roofPal }, `${tex}-${box.id}`);
    t = { w: ch.w, h: ch.h, keys: frameKeys(ch, ch.anims.idle!.frames[0]!), ramps: rampsOf({ ...ch.palette, [RIM_KEY]: RIM }) };
    tiles.set(key, t);
  }
  return t;
}
/** A face's texel: its tile's key at texture point (X, Y), the tile's rows along the face's first edge (u) or across it (t). */
export const tileTexel = (fg: FaceGeom, tile: Tile) => (X: number, Y: number): string | null => {
  const a = fg.rows === "u" ? X : Y;
  const b = fg.rows === "u" ? Y : X;
  return tile.keys[((b % tile.h) + tile.h) % tile.h]![((a % tile.w) + tile.w) % tile.w] ?? "k";
};

/**
 * Box `b`'s roof (its art `box`) as pixels: every face, once (a flat one at its step, the others at the base). Pure (no canvas): the
 * build's bake runs it in Node (paint-jobs.ts).
 */
export function roofCuts(b: RoofInst, box: RoofBox): Cut[] {
  return geomOf(box).faces.map((fg) => {
    const tile = tileOf(box, fg.tex, b.tile);
    const p = bakeFace(fg, tileTexel(fg, tile), tile.ramps, flatFace(fg) ? FLAT_STEP : 0, { soft: fg.soft, rim: fg.rim ? RIM_KEY : undefined });
    return { w: p.w, h: p.h, data: p.data, ox: 1 - fg.tx0, oy: 1 - fg.ty0 };
  });
}

/**
 * How far past its diagonal each half of a face is drawn (texels), under the other half: no seam opens between two affines. (As the
 * triangles' own pictures were cut until phase 3: kit/bake.ts `triPixels`.)
 */
const OVER = 1.2;
/** A convex polygon (x, y each) cut to the side of the line a x + b y + c >= 0. */
function cutPoly(pts: number[], a: number, b: number, c: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < pts.length; i += 2) {
    const j = (i + 2) % pts.length;
    const di = a * pts[i]! + b * pts[i + 1]! + c;
    const dj = a * pts[j]! + b * pts[j + 1]! + c;
    if (di >= 0) out.push(pts[i]!, pts[i + 1]!);
    if (di >= 0 !== dj >= 0) {
      const t = di / (di - dj);
      out.push(pts[i]! + (pts[j]! - pts[i]!) * t, pts[i + 1]! + (pts[j + 1]! - pts[i + 1]!) * t);
    }
  }
  return out;
}
const halfCache = new WeakMap<FaceGeom, [Float64Array, Float64Array]>();
/**
 * A four-cornered face's picture in two halves, for when one affine can't draw it (boxes.ts `FacePlan.whole`): the picture's
 * rectangle (its margin pixel included: the picture's own clear pixels are the face's outline, never this cut) cut along the diagonal
 * from corner 0 to corner 2, each half OVER texels past it. In the texture's points (x, y each); the first half is corners 0, 1, 2's,
 * the second 0, 2, 3's. Worked out once a face.
 */
export function halves(fg: FaceGeom): [Float64Array, Float64Array] {
  let h = halfCache.get(fg);
  if (h) return h;
  const x0 = fg.tx0 - 1;
  const y0 = fg.ty0 - 1;
  const rect = [x0, y0, x0 + fg.tw + 2, y0, x0 + fg.tw + 2, y0 + fg.th + 2, x0, y0 + fg.th + 2];
  // The diagonal as a line, its positive side corner 1's.
  let a = fg.ty[2]! - fg.ty[0]!;
  let b = fg.tx[0]! - fg.tx[2]!;
  const len = Math.hypot(a, b) || 1;
  a /= len;
  b /= len;
  let c = -(a * fg.tx[0]! + b * fg.ty[0]!);
  if (a * fg.tx[1]! + b * fg.ty[1]! + c < 0) ((a = -a), (b = -b), (c = -c));
  h = [new Float64Array(cutPoly(rect, a, b, c + OVER)), new Float64Array(cutPoly(rect, -a, -b, -c + OVER))];
  halfCache.set(fg, h);
  return h;
}
