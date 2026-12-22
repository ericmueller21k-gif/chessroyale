// Drawing bench for the God Queen's standing looks: every part on one canvas in the God King's box coordinates (60 x 60), offset by PAD.
import { canvas, toGrid, poly, edge, line, type Canvas } from "/home/user/chessroyale/packages/app/src/characters/paint.ts";
export type Pt = readonly [number, number];
export const PAD = 14, W = 90, H = 76;
export const cvs = () => canvas(W, H);
export const px = (cv: Canvas, x: number, y: number, k: string) => { const X = x + PAD, Y = y + PAD; if (cv[Y]?.[X] !== undefined) cv[Y]![X] = k; };
export const get = (cv: Canvas, x: number, y: number) => cv[y + PAD]?.[x + PAD] ?? ".";
export const stamp = (cv: Canvas, x: number, y: number, rows: readonly string[]) => rows.forEach((r, j) => [...r].forEach((c, i) => c !== "." && c !== " " && px(cv, x + i, y + j, c)));
/** Points along a Catmull-Rom curve with a radius at each. */
export function curve(pts: readonly (readonly [number, number, number])[], n = 24) {
  const out: { x: number; y: number; r: number; nx: number; ny: number; t: number }[] = [];
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))]!;
  for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < n; s++) {
    const t = s / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const f = (k: 0 | 1 | 2) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
    const g = (k: 0 | 1) => 0.5 * (c[k] - a[k] + 2 * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t + 3 * (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t);
    const [gx, gy] = [g(0), g(1)], l = Math.hypot(gx, gy) || 1;
    out.push({ x: f(0), y: f(1), r: f(2), nx: -gy / l, ny: gx / l, t: (i + t) / (pts.length - 1) });
  }
  return out;
}
/** A tube along a curve; ramp light to dark, lit on the side toward the top left. `cuts`: thresholds. */
export function tube(cv: Canvas, pts: readonly (readonly [number, number, number])[], ramp: string | ((t: number, over: number) => string), cuts: readonly number[] = [0.45, -0.1, -0.6]) {
  const c = curve(pts);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let best: { d: number; o: number; t: number } | null = null;
    for (const p of c) {
      const dx = x - PAD + 0.5 - p.x, dy = y - PAD + 0.5 - p.y, far = Math.hypot(dx, dy);
      if (far > p.r || (best && far >= best.d)) continue;
      const s = p.nx * 1 + p.ny * 0.6 < 0 ? 1 : -1;
      best = { d: far, o: ((dx * p.nx + dy * p.ny) / Math.max(0.6, p.r)) * s, t: p.t };
    }
    if (!best) continue;
    if (typeof ramp === "function") { const k = ramp(best.t, best.o); if (k) cv[y]![x] = k; continue; }
    let i = 0; while (i < cuts.length && best.o < cuts[i]!) i++;
    cv[y]![x] = ramp[Math.min(i, ramp.length - 1)]!;
  }
}
/** Rows from y0: [left, right) edges; shaded across by ramp (light to dark) at the given fractions. */
export function rows(cv: Canvas, y0: number, spans: readonly (readonly [number, number])[], ramp: string, cuts: readonly number[]) {
  spans.forEach(([l, r], j) => { for (let x = l; x < r; x++) { const f = (x + 0.5 - l) / (r - l); let i = 0; while (i < cuts.length && f > cuts[i]!) i++; px(cv, x, y0 + j, ramp[Math.min(i, ramp.length - 1)]!); } });
}
export const shift = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [x + PAD, y + PAD] as const);
export const shape = (cv: Canvas, pts: readonly Pt[], k: string) => poly(cv, shift(pts), k);
export const seg = (cv: Canvas, a: Pt, b: Pt, k: string, on = "") => { const t = cvs(); line(t, a[0] + PAD, a[1] + PAD, b[0] + PAD, b[1] + PAD, "#"); t.forEach((r, y) => r.forEach((c, x) => { if (c === "#" && cv[y]![x] !== "." && (!on || on.includes(cv[y]![x]!))) cv[y]![x] = k; })); };
export { edge, toGrid };
