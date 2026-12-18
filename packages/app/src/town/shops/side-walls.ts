/**
 * A box room's side walls, each drawn as ONE surface (Nov 13, Eric on the Hidden Boss's room: "one long thing that actually makes it look
 * like a 3D room"; then on the walk-up's hall and landing: "build the walls in the room like we did for his room"), not a row of cards
 * seen edge on. The room's layout keeps those squares solid with blank pieces; its scene (`RoomFx`) draws each wall from the back wall's
 * corner forward past the camera: its foot along the floor's edge, its top `wallH` room pixels over the foot as every upright thing is,
 * in thin affine slices, each its strip of the wall's picture (about 70 drawImage calls a wall). Each picture is made once.
 */
import { proj, newPt } from "../camera.ts";
import type { FxDraw } from "./ShopRoom.tsx";

const SQ = 37;
const STRIPS = 72;

/** A wall's picture as the art gives it: rows of palette keys (`.` see-through), `run` squares long, and its palette. */
export type WallGrid = (west: boolean, run: number) => { grid: readonly string[]; palette: Readonly<Record<string, string>> };

/** A wall's picture made once, as a canvas (its palette's colors, `.` see-through). */
function pictureOf(grid: readonly string[], palette: Readonly<Record<string, string>>): HTMLCanvasElement {
  const w = grid[0]!.length;
  const h = grid.length;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const hex = palette[grid[y]![x]!];
      if (!hex) continue;
      const o = (y * w + x) * 4;
      data[o] = parseInt(hex.slice(1, 3), 16);
      data[o + 1] = parseInt(hex.slice(3, 5), 16);
      data[o + 2] = parseInt(hex.slice(5, 7), 16);
      data[o + 3] = hex.length > 7 ? parseInt(hex.slice(7, 9), 16) : 255;
    }
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d")!.putImageData(new ImageData(data, w, h), 0, 0);
  return c;
}

const wa = newPt();
const wb = newPt();
const at = (d: FxDraw, c: number, r: number, out: ReturnType<typeof newPt>) => proj(d.v, c - d.camX, d.camY - r, 0, out);
/**
 * One wall face along column line `c` (squares), from row `r0` to `r1`, in `strips` affine slices: the picture's columns from `x0`
 * (its pixels, 37 a square) on, `wallH` tall. Stops at the first slice off the box or past the camera.
 */
function drawFace(d: FxDraw, pic: HTMLCanvasElement, c: number, r0: number, r1: number, x0: number, strips: number, wallH: number): void {
  const g = d.g;
  g.imageSmoothingEnabled = false;
  for (let i = 0; i < strips; i++) {
    const ra = r0 + (i / strips) * (r1 - r0);
    const rb = r0 + ((i + 1) / strips) * (r1 - r0);
    if (!at(d, c, ra, wa) || !at(d, c, rb, wb)) break;
    const ha = (wallH * wa.k) / SQ;
    const hb = (wallH * wb.k) / SQ;
    const sx = x0 + (ra - r0) * SQ;
    const sw = (rb - ra) * SQ;
    const hm = (ha + hb) / 2;
    // (An affine strip: its two ends' tops, its height the two ends' mean; a hair wider so no seam shows.)
    g.save();
    g.transform((wb.x - wa.x) / sw, (wb.y - hb - (wa.y - ha)) / sw, 0, hm / wallH, wa.x, wa.y - ha - (hm - ha) / 2);
    g.drawImage(pic, sx, 0, sw, wallH, 0, 0, sw + 0.6, wallH);
    g.restore();
    if (wb.x < -50 || wb.x > d.W + 50) break;
  }
}

/** The drawer of a room's two side walls: `n` squares each way, walls `wallH` room pixels tall, their pictures from `gridOf`. */
export function sideWalls(gridOf: WallGrid, n: number, wallH: number): (d: FxDraw) => void {
  const run = n + 2;
  const imgs: (HTMLCanvasElement | null)[] = [null, null];
  const img = (west: boolean): HTMLCanvasElement => {
    const i = west ? 0 : 1;
    const have = imgs[i];
    if (have) return have;
    const { grid, palette } = gridOf(west, run);
    return (imgs[i] = pictureOf(grid, palette));
  };
  return (d: FxDraw) => {
    // (The wall's face: the inner edge of its column of squares.)
    for (const west of [true, false]) drawFace(d, img(west), west ? 0.5 : n - 1.5, 0, run - 0.01, 0, STRIPS, wallH);
  };
}

/**
 * A short wall standing inside a box room, running back from row `r1` to the back wall (row `r0`) along the column line `c` (a square's
 * edge: 3.5 is between columns 3 and 4), one surface as the side walls are, seen from whichever side the camera is on (the Battle
 * Tower's lobby, Dec 9: the walls closing off the clerk's and the seal's areas). The squares behind it are the layout's to keep solid.
 * Drawn as one figure a row (each at its near end, `z`), so whoever stands beside it is drawn in front of the part behind them and behind
 * the part in front of them.
 */
export function innerWall(gridOf: (run: number) => { grid: readonly string[]; palette: Readonly<Record<string, string>> }, c: number, r0: number, r1: number, wallH: number, end?: { px: number; colors: readonly [string, string, string, string] }): readonly { z: number; draw: (d: FxDraw) => void }[] {
  let pic: HTMLCanvasElement | null = null;
  const img = () => {
    if (pic) return pic;
    const { grid, palette } = gridOf(r1 - r0);
    return (pic = pictureOf(grid, palette));
  };
  const out: { z: number; draw: (d: FxDraw) => void }[] = [];
  for (let r = r0; r < r1; r++) {
    const b = Math.min(r + 1, r1);
    out.push({ z: b - 0.001, draw: (d: FxDraw) => drawFace(d, img(), c, r, b, (r - r0) * SQ, 24, wallH) });
  }
  // (Its front end, seen head on: a post `end` room pixels thick, so the wall shows as one at any zoom, not a hairline. Its colors: body,
  // lit edge, deep edge, cap.)
  if (end) {
    const [body, lit, deep, cap] = end.colors;
    const half = end.px / 2 / SQ;
    out.push({
      z: r1 + 0.001,
      draw: (d: FxDraw) => {
        if (!at(d, c - half, r1, wa) || !at(d, c + half, r1, wb)) return;
        const h = (wallH * wa.k) / SQ;
        const px = wa.k / SQ;
        const x0 = Math.round(wa.x);
        const w = Math.max(3, Math.round(wb.x) - x0);
        const e = Math.max(1, Math.round(px));
        const g = d.g;
        g.fillStyle = body;
        g.fillRect(x0, wa.y - h, w, h);
        g.fillStyle = lit;
        g.fillRect(x0, wa.y - h, e, h);
        g.fillStyle = deep;
        g.fillRect(x0 + w - e, wa.y - h, e, h);
        g.fillStyle = cap;
        g.fillRect(x0, wa.y - h, w, Math.max(1, Math.round(3 * px)));
      },
    });
  }
  return out;
}
