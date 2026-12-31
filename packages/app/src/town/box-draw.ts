/**
 * The street town's boxes' roofs, made ready to draw (Nov 5, code round 3; boxes.ts has the geometry; the build bakes them and
 * the engine draws them). Each roof face is painted once, top-down in its own plane at the art's 37 px a square, through the 3D art kit (kit/bake.ts,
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
import { roofTile } from "./town-kit.ts";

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
