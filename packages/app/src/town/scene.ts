/**
 * The town's scene (Dec 6, the town engine, PR 1: walls; notes/town-engine-plan.md on claude/director-notes, section 2).
 *
 * What stands still is drawn by the GPU from a few numbers a part, not worked out on the CPU strip by strip. A wall is the first kind:
 * until now render.ts cut each wall into up to `boxStripsFine` (24) strips every frame, worked out each strip's affine (`wallAffine`),
 * wrote its quad into the painter's stream (`drawT`) and, at night, its cut out of the light layer (`coverT`). Now a wall drawn is one
 * **row** of numbers (its foot's two ends on screen and their scales, its near cut, its strip count, its picture's place on the atlas,
 * its alpha, step, smoothing and snow) and its strips are **slots**: `SLOTS` vertex ids a row, which the vertex shader (scene-gl.ts)
 * turns into the very corners the CPU worked out, with the same formulas, number for number (`wallAt`, `wallAffine` below are the CPU's
 * copy, which the old path and the tests use; the shader's is `sceneGlsl`).
 *
 * Rows are taken a draw at a time (`SceneRows.take`), so the same wall drawn twice in a frame, or drawn on the canvas and cut out of a
 * light layer, takes two rows; they come back when every stream that used them has been drawn. Nothing about a wall is kept on the
 * GPU between frames but the slots' pattern: everything that places a strip changes with the camera.
 *
 * The next kinds plug into the same rows (PR 3, roofs and signs; PR 5, props): a kind is the row's first number, and the shader's
 * switch on it (`KIND`). A row has room for 32 numbers; a wall uses 24.
 *
 * Pure: no WebGL here (scene-gl.ts has the shader and the textures), so the CPU's math and the row's layout are unit-tested.
 */
import { TOWN_FEEL } from "./feel.ts";
import { clamp } from "./camera.ts";
import type { WallPlan } from "./boxes.ts";

/** A part's kind: the row's first number (0, a row not written). */
export const KIND = { wall: 1 } as const;

/** Texels (RGBA, float) a row; rows a line of the rows' texture; the texture's width. */
export const ROW_TEXELS = 8;
export const ROW_FLOATS = ROW_TEXELS * 4;
export const ROWS_A_LINE = 64;
export const ROWS_W = ROW_TEXELS * ROWS_A_LINE;

/** The most strips a wall has (boxes.ts: `boxStripsFine`), and its slots: four corners a strip. */
export const STRIPS = TOWN_FEEL.boxStripsFine;
export const SLOTS = STRIPS * 4;

/**
 * A wall's row, float by float (texel by texel: the shader reads them four at a time).
 * t0: kind, flags' low 16 bits, flags' high bits, alpha (0 to 255)
 * t1: scale (device pixels a CSS pixel), x0, y0, k0
 * t2: x1, y1, k1, s0
 * t3: s1, strips, the picture's width, its height
 * t4: its foot's y, tall (0, 1), seam (0, 1), its place on its texture: ox
 * t5: oy, k (1, or 0.5 from a far copy), the texture's width, height
 */
export const W_ = {
  kind: 0,
  flagsLo: 1,
  flagsHi: 2,
  alpha: 3,
  scale: 4,
  x0: 5,
  y0: 6,
  k0: 7,
  x1: 8,
  y1: 9,
  k1: 10,
  s0: 11,
  s1: 12,
  strips: 13,
  pw: 14,
  ph: 15,
  foot: 16,
  tall: 17,
  seam: 18,
  ox: 19,
  oy: 20,
  kt: 21,
  tw: 22,
  th: 23,
} as const;

/** What a wall's picture is drawn from: its place on its texture (texels), the texture's size and the copy's scale (`uvOf`'s). */
export interface TexPlace {
  ox: number;
  oy: number;
  tw: number;
  th: number;
  k: number;
}

/** The picture's size and foot (a `Character`'s, as render.ts passes it). */
export interface WallArt {
  readonly w: number;
  readonly h: number;
  readonly foot: readonly [number, number];
}

/**
 * The rows of a frame: a float array the size of the rows' texture, taken one at a time, and which of them were written since they
 * were last sent to the GPU (`lo` to `hi`). The painter gives them all back when every stream holding one has been drawn.
 */
export class SceneRows {
  readonly f: Float32Array;
  used = 0;
  lo = Infinity;
  hi = 0;
  constructor(readonly cap: number) {
    this.f = new Float32Array(cap * ROW_FLOATS);
  }
  /** The next row (-1: none left; the painter draws what it holds and gives them all back). */
  take(): number {
    if (this.used >= this.cap) return -1;
    const r = this.used++;
    if (r < this.lo) this.lo = r;
    if (r + 1 > this.hi) this.hi = r + 1;
    return r;
  }
  /** Every row back (the streams holding them are drawn). */
  reset(): void {
    this.used = 0;
  }
  /** Sent: none waits. */
  sent(): void {
    this.lo = Infinity;
    this.hi = 0;
  }
}

/**
 * Writes wall `w`'s row `r` into `f`: its picture `ch` placed `tp` on its texture, `alpha` (0 to 1) strong, drawn with `flags` (the
 * painter's), `scale` device pixels a CSS pixel; `tall` (a side: the strip's height at its nearer end's scale) and `seam` (each strip
 * but the last half a pixel wider, so strips meet: the canvas's draw, not a light layer's cut).
 */
export function writeWall(f: Float32Array, r: number, w: WallPlan, ch: WallArt, tp: TexPlace, alpha: number, flags: number, scale: number, tall: boolean, seam: boolean): void {
  const o = r * ROW_FLOATS;
  f[o + W_.kind] = KIND.wall;
  f[o + W_.flagsLo] = flags & 0xffff;
  f[o + W_.flagsHi] = flags >>> 16;
  // (As the painter packs a picture's color: white times its alpha, premultiplied, a byte a channel.)
  f[o + W_.alpha] = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
  f[o + W_.scale] = scale;
  f[o + W_.x0] = w.x0;
  f[o + W_.y0] = w.y0;
  f[o + W_.k0] = w.k0;
  f[o + W_.x1] = w.x1;
  f[o + W_.y1] = w.y1;
  f[o + W_.k1] = w.k1;
  f[o + W_.s0] = w.s0;
  f[o + W_.s1] = w.s1;
  f[o + W_.strips] = w.strips;
  f[o + W_.pw] = ch.w;
  f[o + W_.ph] = ch.h;
  f[o + W_.foot] = ch.foot[1];
  f[o + W_.tall] = tall ? 1 : 0;
  f[o + W_.seam] = seam ? 1 : 0;
  f[o + W_.ox] = tp.ox;
  f[o + W_.oy] = tp.oy;
  f[o + W_.kt] = tp.k;
  f[o + W_.tw] = tp.tw;
  f[o + W_.th] = tp.th;
}

/**
 * Where on screen a wall's picture column `s0` of the way along stands (perspective-correct between its ends): x, y and its scale k
 * into `q`. (Its drawn part only: a wall cut at the camera's near plane runs s0..s1 of its picture between its ends.)
 */
export function wallAt(w: WallPlan, s0: number, q: Float64Array): void {
  const s = (s0 - w.s0) / (w.s1 - w.s0 || 1);
  const a = (1 - s) * w.k0;
  const c = s * w.k1;
  const d = a + c || 1;
  q[0] = (a * w.x0 + c * w.x1) / d;
  q[1] = (a * w.y0 + c * w.y1) / d;
  q[2] = (w.k0 * w.k1) / ((1 - s) * w.k1 + s * w.k0 || 1);
}

/**
 * The affine (into `m`: a, b, c, d, e, f) drawing a wall's picture columns u0..u1 between where they stand: its foot exact at both, its
 * height at the nearer end's scale (`tall`: so a strip's top steps up under the roof's eave, never down from it) or their mean.
 * `q` is scratch (3).
 */
export function wallAffine(w: WallPlan, ch: WallArt, u0: number, u1: number, tall: boolean, m: Float64Array, q: Float64Array): void {
  const pw = ch.w;
  wallAt(w, clamp(u0 / pw, w.s0, w.s1), q);
  const xa = q[0]!;
  const ya = q[1]!;
  const ka = q[2]!;
  wallAt(w, clamp(u1 / pw, w.s0, w.s1), q);
  const xb = q[0]!;
  const yb = q[1]!;
  const kb = q[2]!;
  const ua = clamp(u0, w.s0 * pw, w.s1 * pw);
  const du = Math.max(1e-3, clamp(u1, w.s0 * pw, w.s1 * pw) - ua);
  const sc = (tall ? Math.max(ka, kb) : (ka + kb) / 2) / TOWN_FEEL.housePxPerSquare;
  m[0] = (xb - xa) / du;
  m[1] = (yb - ya) / du;
  m[2] = 0;
  m[3] = sc;
  m[4] = xa - ua * m[0];
  m[5] = ya - ua * m[1] - ch.foot[1] * sc;
}

/** Strip `j`'s picture columns u0..u1 of a wall (its drawn part, s0..s1, in `strips` equal strips): into `uu`. */
export function stripCols(w: WallPlan, ch: WallArt, j: number, uu: Float64Array): void {
  const pw = ch.w;
  const n = w.strips;
  const p0 = w.s0 * pw;
  const pr = (w.s1 - w.s0) * pw;
  uu[0] = p0 + (j * pr) / n;
  uu[1] = p0 + ((j + 1) * pr) / n;
}

/**
 * The box on screen (CSS px: x0, y0, x1, y1 into `bb`) of a wall's strips as render.ts drew them (each strip's four corners through
 * its affine, the seam not counted): what a side's tap box and its tests read. The strips' affines only, none of their drawing.
 */
export function wallBox(w: WallPlan, ch: WallArt, tall: boolean, bb: Float64Array, m: Float64Array, q: Float64Array, uu: Float64Array): void {
  bb[0] = bb[1] = Infinity;
  bb[2] = bb[3] = -Infinity;
  for (let j = 0; j < w.strips; j++) {
    stripCols(w, ch, j, uu);
    const u0 = uu[0]!;
    const u1 = uu[1]!;
    wallAffine(w, ch, u0, u1, tall, m, q);
    for (let c = 0; c < 4; c++) {
      const X = c & 1 ? u1 : u0;
      const Y = c & 2 ? ch.h : 0;
      const x = m[0]! * X + m[2]! * Y + m[4]!;
      const y = m[1]! * X + m[3]! * Y + m[5]!;
      if (x < bb[0]!) bb[0] = x;
      if (y < bb[1]!) bb[1] = y;
      if (x > bb[2]!) bb[2] = x;
      if (y > bb[3]!) bb[3] = y;
    }
  }
}

/**
 * A box on screen (CSS px, into `bb`) that holds all of a wall's drawing, worked out from its ends alone: its foot runs between them,
 * and no strip is taller than the larger end's scale makes it (a pixel more each way for the seams and rounding). For a quick test
 * against the lights (render.ts: a wall cuts the light layer only where it may cover a light). Not tight; never too small.
 */
export function wallReach(w: WallPlan, ch: WallArt, bb: Float64Array): void {
  const K = Math.max(Math.abs(w.k0), Math.abs(w.k1)) / TOWN_FEEL.housePxPerSquare;
  const foot = ch.foot[1];
  const lo = Math.min(0, -foot, ch.h - foot);
  const hi = Math.max(0, -foot, ch.h - foot);
  bb[0] = Math.min(w.x0, w.x1) - 1;
  bb[2] = Math.max(w.x0, w.x1) + 1;
  bb[1] = Math.min(w.y0, w.y1) + K * lo - 1;
  bb[3] = Math.max(w.y0, w.y1) + K * hi + 1;
}

/**
 * (Tests) Strip `j`'s corner `c` (0 top left, 1 top right, 2 bottom right, 3 bottom left: the painter's `drawImage` order) of the wall
 * in row `r`, as the shader works it out (scene-gl.ts `sceneGlsl`), in float64: its place in device pixels and its texture point.
 */
export function rowCorner(f: Float32Array, r: number, j: number, c: number, out: Float64Array): void {
  const o = r * ROW_FLOATS;
  const g = (k: number) => f[o + k]!;
  const s0 = g(W_.s0);
  const s1 = g(W_.s1);
  const n = g(W_.strips);
  const pw = g(W_.pw);
  const ph = g(W_.ph);
  const p0 = s0 * pw;
  const pr = (s1 - s0) * pw;
  const k0 = g(W_.k0);
  const k1 = g(W_.k1);
  // (Edge i of n: its column, where it stands and its scale, from the nearer end; the wall's own ends as they are.)
  const edge = (i: number) => {
    const u = i === 0 ? p0 : p0 + (i * pr) / n;
    const s = i === 0 ? 0 : i === n ? 1 : i / n;
    const a = (1 - s) * k0;
    const cc = s * k1;
    const d = a + cc === 0 ? 1 : a + cc;
    const dx = g(W_.x1) - g(W_.x0);
    const dy = g(W_.y1) - g(W_.y0);
    const x = s <= 0.5 ? g(W_.x0) + (cc / d) * dx : g(W_.x1) - (a / d) * dx;
    const y = s <= 0.5 ? g(W_.y0) + (cc / d) * dy : g(W_.y1) - (a / d) * dy;
    const kd = (1 - s) * k1 + s * k0;
    return [u, x, y, i === 0 ? k0 : i === n ? k1 : (k0 * k1) / (kd === 0 ? 1 : kd)] as const;
  };
  const A = edge(j);
  const B = edge(j + 1);
  const ua = clamp(A[0], s0 * pw, s1 * pw);
  const du = Math.max(1e-3, clamp(B[0], s0 * pw, s1 * pw) - ua);
  const sc = (g(W_.tall) > 0.5 ? Math.max(A[3], B[3]) : (A[3] + B[3]) / 2) / TOWN_FEEL.housePxPerSquare;
  const m0 = (B[1] - A[1]) / du;
  const m1 = (B[2] - A[2]) / du;
  const sw = B[0] - A[0];
  const seam = g(W_.seam) > 0.5 && j < n - 1 ? 0.6 / Math.max(0.01, Math.sqrt(m0 * m0 + m1 * m1)) : 0;
  const right = c === 1 || c === 2;
  const Y = c >= 2 ? ph : 0;
  const t = right ? A[0] - ua + (sw - du) + seam : A[0] - ua;
  const scale = g(W_.scale);
  out[0] = scale * ((right ? B[1] : A[1]) + t * m0);
  out[1] = scale * ((right ? B[2] : A[2]) + t * m1 + sc * (Y - g(W_.foot)));
  const U = right ? B[0] : A[0];
  out[2] = (g(W_.ox) + U * g(W_.kt)) / g(W_.tw);
  out[3] = (g(W_.oy) + Y * g(W_.kt)) / g(W_.th);
}
