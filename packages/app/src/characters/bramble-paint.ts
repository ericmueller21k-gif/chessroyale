/**
 * Painting for the honey bear (Dec 27): furry shapes lit from the top left. A shape is a closed smooth outline through a few points; its
 * light comes from how it bulges (a rounded rim `round` pixels deep), banded into its ramp's keys, never blended; its fur is short ticks a
 * step lighter or darker, and tufts along its edge. Everything is worked out from numbers, so the same shape is drawn the same every time.
 */
import { canvas, toGrid } from "./paint.ts";
import type { Part } from "./sprite.ts";

export type Pt = readonly [number, number];

/** A smooth closed line through `pts` (Catmull-Rom), as short straight steps. */
export function smooth(pts: readonly Pt[], steps = 8): Pt[] {
  const n = pts.length;
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [pts[(i + n - 1) % n]!, pts[i]!, pts[(i + 1) % n]!, pts[(i + 2) % n]!];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const at = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  return out;
}

/** An outline with tufts of fur: every `step` pixels along it a point is pulled `amp` out and a little down. */
export function furry(pts: readonly Pt[], step: number, amp: number): Pt[] {
  const line = smooth(pts, 12);
  const out: Pt[] = [];
  let gone = 0;
  let tuft = false;
  const cx = line.reduce((s, p) => s + p[0], 0) / line.length;
  const cy = line.reduce((s, p) => s + p[1], 0) / line.length;
  line.forEach((p, i) => {
    const q = line[(i + 1) % line.length]!;
    gone += Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (gone < step / 2) return;
    gone = 0;
    tuft = !tuft;
    if (!tuft) return void out.push(p);
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    let [nx, ny] = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
    if (nx * (p[0] - cx) + ny * (p[1] - cy) < 0) [nx, ny] = [-nx, -ny];
    out.push([p[0] + nx * amp, p[1] + ny * amp + amp * 0.7]);
  });
  return out;
}

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface Look {
  /** Palette keys, dark to light. */
  ramp: string;
  /** How deep its rounded rim is, px (bigger: rounder). */
  round?: number;
  /** Lighter or darker as a whole (-1 to 1). */
  bias?: number;
  /** How much of it has fur ticks (0 none to 1). */
  fur?: number;
  /** Another ramp where this says so (a chest patch, a grizzled hump, dark legs). */
  patch?: (x: number, y: number) => string | null;
  /** Where a spot of the shape as it rests is in this pose, so its fur moves with it (it never swims over a moving limb). */
  at?: (p: Pt) => Pt;
}

export interface Painter {
  /** Fills a closed outline, lit and furred. */
  fill: (outline: readonly Pt[], look: Look) => void;
  /** Stamps typed rows (`.` skips) with their top left at (x, y). */
  stamp: (rows: readonly string[], x: number, y: number) => void;
  /** One pixel. */
  dot: (x: number, y: number, key: string) => void;
}

/** How far each of `m` by `n` pixels in `mask` is from the nearest one outside it, no farther than `most`: down the columns, then along the rows. */
function depth(mask: Uint8Array, m: number, n: number, most: number): Float64Array {
  const down = new Uint8Array(m * n);
  for (let x = 0; x < m; x++) {
    let d = 0;
    for (let y = 0; y < n; y++) down[y * m + x] = d = mask[y * m + x] ? Math.min(most, d + 1) : 0;
    d = 0;
    for (let y = n - 1; y >= 0; y--) {
      d = mask[y * m + x] ? Math.min(most, d + 1) : 0;
      if (d < down[y * m + x]!) down[y * m + x] = d;
    }
  }
  const out = new Float64Array(m * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < m; x++) {
      const o = y * m + x;
      if (!mask[o]) continue;
      let best = down[o]! ** 2;
      for (let i = 1; i * i < best; i++) {
        const [l, r] = [x - i < 0 ? 0 : down[o - i]!, x + i >= m ? 0 : down[o + i]!];
        const v = i * i + Math.min(l, r) ** 2;
        if (v < best) best = v;
      }
      out[o] = Math.min(most, Math.sqrt(best));
    }
  return out;
}

/** The scene's size the fur is scattered over: its ticks are at the same spots of a shape in every part and pose. */
const FUR_W = 96;
const FUR_H = 86;
/** The fur's ticks, worked out once for every part: where each is, its step lighter or darker, and how much fur (`Look.fur`) it takes to show. */
let ticks: readonly { p: Pt; by: 1 | -1; from: number }[] | null = null;
function furTicks(): NonNullable<typeof ticks> {
  if (ticks) return ticks;
  const out: { p: Pt; by: 1 | -1; from: number }[] = [];
  for (let gy = 0; gy * 4 < FUR_H; gy++)
    for (let gx = 0; gx * 3 < FUR_W; gx++)
      out.push({ p: [gx * 3 + Math.floor(hash(gx + 7, gy) * 3) + (gy % 2), gy * 4 + Math.floor(hash(gx, gy + 5) * 3)], by: hash(gx + 3, gy + 9) > 0.45 ? 1 : -1, from: hash(gx, gy) });
  return (ticks = out);
}

/** A box of the scene, whole pixels: its top left, its width and height. */
export type Box = readonly [x: number, y: number, w: number, h: number];

/** The box round some outlines, a pixel over on each side, cut at the ground (`ground`: the first row under it). */
export function boxOf(outlines: readonly (readonly Pt[])[], ground: number): Box {
  const xs = outlines.flatMap((o) => o.map((p) => p[0]));
  const ys = outlines.flatMap((o) => o.map((p) => p[1]));
  const [x, y] = [Math.floor(Math.min(...xs)) - 1, Math.floor(Math.min(...ys)) - 1];
  return [x, y, Math.max(1, Math.ceil(Math.max(...xs)) + 1 - x), Math.max(1, Math.min(ground, Math.ceil(Math.max(...ys)) + 1) - y)];
}

/** Which of `m` by `n` pixels from (`x0`, `y0`) are inside an outline (1 in, 0 out), a row at a time. */
export function scan(poly: readonly Pt[], x0: number, y0: number, m: number, n: number): Uint8Array {
  const mask = new Uint8Array(m * n);
  for (let y = 0; y < n; y++) {
    const yc = y + y0 + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i]!;
      const [bx, by] = poly[(i + 1) % poly.length]!;
      if (ay <= yc !== by <= yc) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
    }
    for (let x = 0; x < m; x++) {
      let right = 0;
      for (const v of xs) if (x + x0 + 0.5 < v) right++;
      mask[y * m + x] = right % 2;
    }
  }
  return mask;
}

/** A part painted in the scene's coordinates over `box`; what's drawn past it is cut. */
export function paintBox([X0, Y0, W, H]: Box, draw: (p: Painter) => void, outline = true): Part {
  const cv = canvas(W, H);
  const dot = (x: number, y: number, key: string) => {
    if (cv[y - Y0]?.[x - X0] !== undefined && key !== ".") cv[y - Y0]![x - X0] = key;
  };
  const fill = (poly: readonly Pt[], { ramp, round = 9, bias = 0, fur = 0, patch, at: moved = (p) => p }: Look) => {
    // Only the shape's own box is worked out: `m` by `n` pixels, its top left at (x0, y0) in the scene.
    const clip = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const x0 = clip(Math.floor(Math.min(...poly.map((p) => p[0]))), X0, X0 + W);
    const y0 = clip(Math.floor(Math.min(...poly.map((p) => p[1]))), Y0, Y0 + H);
    const m = clip(Math.ceil(Math.max(...poly.map((p) => p[0]))), X0, X0 + W) - x0;
    const n = clip(Math.ceil(Math.max(...poly.map((p) => p[1]))), Y0, Y0 + H) - y0;
    if (m <= 0 || n <= 0) return;
    const mask = scan(poly, x0, y0, m, n);
    const at = (x: number, y: number) => x >= 0 && y >= 0 && x < m && y < n && mask[y * m + x] === 1;
    const far = depth(mask, m, n, Math.ceil(round));
    const high = new Float64Array(m * n);
    for (let o = 0; o < m * n; o++) {
      if (!mask[o]) continue;
      const t = Math.min(1, far[o]! / round);
      high[o] = round * Math.sqrt(1 - (1 - t) * (1 - t));
    }
    // Smoothed over 5 by 5 (a pixel past the box, for the slope at its edge; nothing under the ground): along the rows, then down the columns.
    const wide = m + 2;
    const rows = new Float64Array(wide * n);
    for (let y = 0; y < n; y++)
      for (let x = -1; x <= m; x++) {
        let sum = 0;
        for (let i = Math.max(0, x - 2); i <= Math.min(m - 1, x + 2); i++) sum += high[y * m + i]!;
        rows[y * wide + x + 1] = sum;
      }
    const softs = new Float64Array(wide * (n + 2));
    for (let y = -1; y <= n && y + y0 < Y0 + H; y++)
      for (let x = 0; x < wide; x++) {
        let sum = 0;
        for (let j = Math.max(0, y - 2); j <= Math.min(n - 1, y + 2); j++) sum += rows[j * wide + x]!;
        softs[(y + 1) * wide + x] = sum / 25;
      }
    const level = new Int16Array(m * n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < m; x++) {
        if (!mask[y * m + x]) continue;
        const o = (y + 1) * (m + 2) + x + 1;
        const gx = (softs[o + 1]! - softs[o - 1]!) / 2;
        const gy = (softs[o + m + 2]! - softs[o - m - 2]!) / 2;
        const lit = (gx * 0.5 + gy * 0.62 + 0.6) / Math.hypot(gx, gy, 1);
        const keys = patch?.(x + x0, y + y0) ?? ramp;
        level[y * m + x] = Math.max(0, Math.min(keys.length - 1, Math.floor((0.5 + 0.55 * (lit - 0.42) + bias) * keys.length)));
      }
    if (fur > 0)
      for (const { p, by, from } of furTicks()) {
        if (from > fur) continue;
        const to = moved(p);
        const [X, Y] = [Math.round(to[0]) - x0, Math.round(to[1]) - y0];
        for (let j = 0; j < 3; j++) {
          const i = j === 2 ? p[0] % 2 : 0;
          if (at(X + i, Y + j)) level[(Y + j) * m + X + i]! += by;
        }
      }
    for (let y = 0; y < n; y++)
      for (let x = 0; x < m; x++) {
        if (!mask[y * m + x]) continue;
        const keys = patch?.(x + x0, y + y0) ?? ramp;
        dot(x + x0, y + y0, keys[Math.max(0, Math.min(keys.length - 1, level[y * m + x]!))]!);
      }
  };
  const stamp = (rows: readonly string[], x: number, y: number) => rows.forEach((row, j) => [...row].forEach((k, i) => dot(x + i, y + j, k)));
  draw({ fill, stamp, dot });
  return { grid: toGrid(cv), outline };
}

/** The outline of a limb through `pts`, `r` its half-width at each point. */
export function limb(pts: readonly Pt[], r: readonly number[]): Pt[] {
  const side = (s: 1 | -1) =>
    pts.map((p, i): Pt => {
      const a = pts[Math.max(0, i - 1)]!;
      const b = pts[Math.min(pts.length - 1, i + 1)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] - (s * (b[1] - a[1]) * r[i]!) / l, p[1] + (s * (b[0] - a[0]) * r[i]!) / l];
    });
  const end = (i: number, j: number): Pt => {
    const [p, q] = [pts[i]!, pts[j]!];
    const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
    return [p[0] + ((p[0] - q[0]) * r[i]!) / l, p[1] + ((p[1] - q[1]) * r[i]!) / l];
  };
  const n = pts.length;
  return [end(0, 1), ...side(1), end(n - 1, n - 2), ...side(-1).reverse()];
}

export const round = (cx: number, cy: number, rx: number, ry: number): Pt[] =>
  Array.from({ length: 12 }, (_, i): Pt => [cx + rx * Math.cos((i * Math.PI) / 6), cy + ry * Math.sin((i * Math.PI) / 6)]);
