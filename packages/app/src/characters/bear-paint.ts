/**
 * Painting for the honey bear (Dec 27): furry shapes lit from the top left. A shape is a closed smooth outline through a few points; its
 * light comes from how it bulges (a rounded rim `round` pixels deep), banded into its ramp's keys, never blended; its fur is short ticks a
 * step lighter or darker, and tufts along its edge. Everything is worked out from numbers, so the same shape is drawn the same every time.
 */
import { canvas, inPoly, toGrid, type Canvas } from "./paint.ts";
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
}

export interface Painter {
  cv: Canvas;
  /** Fills a closed outline, lit and furred. */
  fill: (outline: readonly Pt[], look: Look) => void;
  /** Stamps typed rows (`.` skips) with their top left at (x, y). */
  stamp: (rows: readonly string[], x: number, y: number) => void;
  /** One pixel. */
  dot: (x: number, y: number, key: string) => void;
}

/** A part painted in a `w` x `h` scene, cut to its own pixels: the part and where its top left goes. */
export function paintPart(w: number, h: number, draw: (p: Painter) => void, outline = true): { part: Part; x: number; y: number } {
  const cv = canvas(w, h);
  const dot = (x: number, y: number, key: string) => {
    if (cv[y]?.[x] !== undefined && key !== ".") cv[y]![x] = key;
  };
  const fill = (poly: readonly Pt[], { ramp, round = 9, bias = 0, fur = 0, patch }: Look) => {
    const inside = inPoly(poly);
    const mask: boolean[][] = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => inside(x, y)));
    const at = (x: number, y: number) => mask[y]?.[x] ?? false;
    const r = Math.ceil(round);
    const high = mask.map((row, y) =>
      row.map((m, x) => {
        if (!m) return 0;
        let d = r;
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (!at(x + i, y + j)) d = Math.min(d, Math.hypot(i, j));
        const t = Math.min(1, d / round);
        return round * Math.sqrt(1 - (1 - t) * (1 - t));
      }),
    );
    const soft = high.map((row, y) =>
      row.map((_, x) => {
        let s = 0;
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) s += high[y + j]?.[x + i] ?? 0;
        return s / 25;
      }),
    );
    const level = mask.map((row, y) =>
      row.map((m, x) => {
        if (!m) return 0;
        const gx = ((soft[y]![x + 1] ?? 0) - (soft[y]![x - 1] ?? 0)) / 2;
        const gy = ((soft[y + 1]?.[x] ?? 0) - (soft[y - 1]?.[x] ?? 0)) / 2;
        const len = Math.hypot(gx, gy, 1);
        const lit = (gx * 0.5 + gy * 0.62 + 0.6) / len;
        const keys = patch?.(x, y) ?? ramp;
        return Math.max(0, Math.min(keys.length - 1, Math.floor((0.5 + 0.55 * (lit - 0.42) + bias) * keys.length)));
      }),
    );
    if (fur > 0)
      for (let gy = 0; gy * 4 < h; gy++)
        for (let gx = 0; gx * 3 < w; gx++) {
          if (hash(gx, gy) > fur) continue;
          const x = gx * 3 + Math.floor(hash(gx + 7, gy) * 3) + (gy % 2);
          const y = gy * 4 + Math.floor(hash(gx, gy + 5) * 3);
          const by = hash(gx + 3, gy + 9) > 0.45 ? 1 : -1;
          for (const [i, j] of [[0, 0], [0, 1], [x % 2, 2]] as const) if (at(x + i, y + j)) level[y + j]![x + i]! += by;
        }
    mask.forEach((row, y) =>
      row.forEach((m, x) => {
        if (!m) return;
        const keys = patch?.(x, y) ?? ramp;
        cv[y]![x] = keys[Math.max(0, Math.min(keys.length - 1, level[y]![x]!))]!;
      }),
    );
  };
  const stamp = (rows: readonly string[], x: number, y: number) => rows.forEach((row, j) => [...row].forEach((k, i) => dot(x + i, y + j, k)));
  draw({ cv, fill, stamp, dot });
  let [x0, y0, x1, y1] = [w, h, -1, -1];
  cv.forEach((row, y) => row.forEach((k, x) => k !== "." && ([x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)])));
  if (x1 < 0) return { part: { grid: ["."], outline }, x: 0, y: 0 };
  return { part: { grid: toGrid(cv.slice(y0, y1 + 1).map((row) => row.slice(x0, x1 + 1))), outline }, x: x0, y: y0 };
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
