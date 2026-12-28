/**
 * What Bramble's home drawings share (Dec 28, looks for Eric to pick; wired to nothing): his colors, honey running down a thing, a
 * honeycomb's cells, a bee, a dipper. The houses' own helpers are the game's (town/houses/kit.ts); light from the top left as every home.
 */
import type { Part, Speck } from "../../../packages/app/src/characters/sprite.ts";
import { grain, paint, type Pt } from "../../../packages/app/src/town/houses/kit.ts";

export type Placed = { part: Part; at: Pt };

/** Honey dark to its shine (his own, characters/bramble.ts), wood, leaves, straw, stone, his wand's blue. */
export const HONEY_PAL: Record<string, string> = {
  k: "#1a0f08",
  "1": "#8a4306", "2": "#c96f0a", "3": "#f0a011", "4": "#ffc832", "5": "#ffe98f", "6": "#fffbe6", // honey
  a: "#2f1c10", b: "#4e2f1a", c: "#6f4727", d: "#926238", e: "#b5824e", f: "#d6a973", // wood and bark
  g: "#1f3a1e", h: "#33602b", i: "#56893a", j: "#86b04a", J: "#b9d468", // leaves
  l: "#5c390f", m: "#8f5f1b", n: "#c08a2c", o: "#e2b346", O: "#f8dd8a", // straw
  p: "#4a4446", q: "#6e6866", r: "#958e86", s: "#bdb5a8", // stone
  F: "#17508f", G: "#2f86d8", I: "#9ad3ff", // his wand's blue
  A: "#5f7f8e", B: "#9cc3cf", C: "#dff3f6", // glass
  S: "#c9a56a", T: "#e8cc95", U: "#f7e4b8", // a sign's face
  w: "#fff8ea", W: "#dccdb0", // cream cloth, its shade
  x: "#26140a", // the dark inside
  R: "#d8506a", P: "#f3a3b4", V: "#8d6bc4", // flowers
  y: "#f7cf3a", Y: "#ffe98f", // brass
  "8": "#e8e4dc", "9": "#b7b0a6", // smoke
  "-": "#0d0e1280", "+": "#0d0e1244",
};

export const band = (l: number, ramp: string): string => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(l * ramp.length)))]!;

/** The honeycomb (pointy cells `s` across flat to flat): which cell (x, y) is in, and how near its wall (0 the wall, up to s / 2). */
export function cell(x: number, y: number, s: number): { id: string; q: number; r: number; wall: number } {
  const v = s * 0.866;
  let best = { id: "", q: 0, r: 0, d: 1e9, wall: 0 };
  const r0 = Math.round(y / v);
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    const off = r & 1 ? s / 2 : 0;
    const q0 = Math.round((x - off) / s);
    for (let q = q0 - 1; q <= q0 + 1; q++) {
      const dx = x - (q * s + off);
      const dy = y - r * v;
      const d = dx * dx + dy * dy;
      if (d < best.d) best = { id: `${q},${r}`, q, r, d, wall: s / 2 - Math.max(Math.abs(dx), Math.abs(dx) / 2 + Math.abs(dy) * 0.866) };
    }
  }
  return best;
}
/** Is (x, y) in a hexagon round (cx, cy), `r` to its flat sides (points up)? How far inside its edge. */
export const hexIn = (x: number, y: number, cx: number, cy: number, r: number): number => {
  const dx = Math.abs(x + 0.5 - cx);
  const dy = Math.abs(y + 0.5 - cy);
  return r - Math.max(dx, dx / 2 + dy * 0.866);
};

/** One run of honey: where it starts, how long, its half width; it ends in a fat drop. */
export type Run = readonly [x: number, y: number, len: number, half: number];
/** Honey running down a wall: glossy, lit down its left, its drops round at their ends. `sheet`: a pool it runs out of. */
export function honeyRuns(x0: number, y0: number, w: number, h: number, runs: readonly Run[], sheet?: (x: number, y: number) => boolean): Placed {
  return paint(x0, y0, w, h, (x, y) => {
    const X = x + 0.5;
    const Y = y + 0.5;
    let hit: { t: number; end: number } | null = null;
    for (const [rx, ry, len, half] of runs) {
      const j = Y - ry;
      if (j < 0 || j > len + half + 1) continue;
      const wob = Math.sin((ry + j) * 0.16 + rx) * 0.6;
      const near = len - j;
      const hw = near < half * 2.2 ? half + 0.9 : half * (0.78 + 0.22 * Math.min(1, near / 12));
      const c = rx + wob;
      if (near >= 0 ? Math.abs(X - c) <= hw : Math.hypot(X - c, near) <= hw) {
        hit = { t: (X - c) / hw, end: near };
        break;
      }
    }
    if (!hit && sheet?.(x, y)) hit = { t: sheet(x - 1, y) && sheet(x, y - 1) ? (sheet(x + 2, y) && sheet(x, y + 2) ? 0 : 0.8) : -0.6, end: 99 };
    if (!hit) return null;
    if (hit.end < 5 && hit.end > 1 && hit.t < -0.15 && hit.t > -0.75) return "6";
    if (hit.t < -0.35) return "5";
    if (hit.t > 0.45) return "2";
    return hit.t > 0.05 || hit.end < 2 ? "3" : "4";
  });
}

/** A tiny bee in the air (loose pixels, its wings up or down by turns), flying to our left or right. */
export function bee(x: number, y: number, up: boolean, left = false): Speck[] {
  const s = left ? -1 : 1;
  return [
    [x, y, "4"], [x + s, y, "k"], [x + 2 * s, y, "4"], [x + 3 * s, y, "k"],
    [x, y + 1, "3"], [x + s, y + 1, "k"], [x + 2 * s, y + 1, "3"],
    [x + s, y - 1, up ? "C" : "B"], ...(up ? ([[x, y - 2, "C"], [x + 2 * s, y - 1, "C"]] as Speck[]) : ([[x + 2 * s, y - 1, "C"]] as Speck[])),
  ];
}
/** A few bees each going round its own small loop, `n` frames. */
export const bees = (f: number, n: number, loops: readonly (readonly [cx: number, cy: number, rx: number, ry: number, at: number])[]): Speck[] =>
  loops.flatMap(([cx, cy, rx, ry, at]) => {
    const a = ((f / n + at) % 1) * Math.PI * 2;
    return bee(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a * 2) * ry), f % 2 === 0, Math.sin(a) > 0);
  });

/** An open jar of honey, `w` across and `h` tall, its foot at (cx, foot). `lid`: a cloth cap of these two keys. */
export const jar = (cx: number, foot: number, w: number, h: number, lid = ""): Placed =>
  paint(Math.floor(cx - w / 2), foot - h, w, h, (x, y) => {
    const i = x - Math.floor(cx - w / 2);
    const j = y - (foot - h);
    if (j < 2) return lid ? lid[(i >> 1) % 2 ^ j % 2]! : i > 0 && i < w - 1 ? (j ? "B" : "C") : null;
    if ((j === 2 || j === h - 1) && (i === 0 || i === w - 1)) return null;
    if (j === 2) return "B";
    if (i === 1 && j > 3 && j < h - 2) return "6";
    return i >= w - 2 ? "2" : j < 5 ? "5" : i < w / 2 ? "4" : "3";
  });

/** A honey dipper on end from (x0, foot) leaning to (x1, top): its ridged head at the top, honey on it. */
export function dipper(x0: number, foot: number, x1: number, top: number, r = 6): Placed {
  const L = Math.hypot(x1 - x0, foot - top);
  const ux = (x1 - x0) / L;
  const uy = (top - foot) / L;
  const R = Math.ceil(r);
  return paint(Math.min(x0, x1) - R - 2, top - 2, Math.abs(x1 - x0) + 2 * R + 4, foot - top + 3, (x, y) => {
    const X = x + 0.5 - x0;
    const Y = y + 0.5 - foot;
    const s = X * ux + Y * uy;
    const t = X * -uy + Y * ux;
    if (s < 0 || s > L) return null;
    const head = L - s;
    if (head < r * 3.2) {
      const g = Math.floor(head / 2.5);
      const u = (head - r * 1.6) / (r * 1.6);
      const hw = r * Math.sqrt(Math.max(0, 1 - u * u * 0.8)) * (head % 2.5 < 0.9 && g > 0 ? 0.72 : 1);
      if (Math.abs(t) > hw) return null;
      if (head % 2.5 < 0.9 && g > 0) return "b";
      return t < -hw * 0.3 ? "f" : t > hw * 0.45 ? "c" : "e";
    }
    if (Math.abs(t) > 1.7) return null;
    return t < -0.4 ? "f" : t > 0.8 ? "c" : "d";
  });
}

/** Leaves in clumps over the ellipse blobs (cx, cy, rx, ry): each lit from the top left, a ragged edge, clumps told apart by shade. */
export function leaves(x0: number, y0: number, w: number, h: number, blobs: readonly (readonly [number, number, number, number])[], ramp: string, seed: number): Placed {
  return paint(x0, y0, w, h, (x, y) => {
    let top: { d: number; nx: number; ny: number; i: number } | null = null;
    blobs.forEach(([cx, cy, rx, ry], i) => {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      const a = Math.atan2(ny, nx);
      const edge = 1 + 0.07 * Math.sin(a * 9 + i * 2) + 0.05 * Math.sin(a * 17 + i);
      const d = Math.hypot(nx, ny) / edge;
      if (d <= 1) top = { d, nx, ny, i }; // (the later blob stands in front)
    });
    if (!top) return null;
    const { d, nx, ny } = top as { d: number; nx: number; ny: number };
    const gx = Math.floor((x + (Math.floor(y / 3) % 2) * 2) / 4);
    const g = grain(gx, Math.floor(y / 3), seed);
    let l = 0.52 - 0.34 * nx - 0.42 * ny + (g - 0.5) * 0.34;
    if (d > 0.88 && ny > 0) l -= 0.22;
    if ((x + (Math.floor(y / 3) % 2) * 2) % 4 === 0 && y % 3 === 2) l -= g > 0.55 ? 0.16 : 0; // a leaf's edge
    return band(Math.max(0, Math.min(0.999, l)), ramp);
  });
}
/** A little flower on a stem. */
export const bloom = (cx: number, foot: number, h: number, petal: string, heart = "4"): Placed =>
  paint(cx - 2, foot - h, 5, h, (x, y) => {
    const dx = x - cx;
    const j = y - (foot - h);
    if (j < 3) return dx === 0 && j === 1 ? heart : Math.abs(dx) + Math.abs(j - 1) === 1 ? petal : null;
    return dx === 0 ? "i" : j === h - 3 && dx === 1 ? "j" : j === h - 2 && dx === -1 ? "j" : null;
  });
/** Smoke puffs rising from (x, y), frame `f` of `n`. */
export function smoke(x0: number, y0: number, rise: number, f: number, n: number): Placed {
  const puffs = [0, 1, 2].map((i) => {
    const t = (f / n + i / 3) % 1;
    return { t, x: x0 + t * 13 + Math.sin(t * 7) * 1.5, y: y0 - t * rise, r: 1.8 + t * 2.4 };
  });
  return paint(x0 - 5, y0 - rise - 5, 26, rise + 6, (x, y) => {
    for (const p of puffs) {
      const dx = x + 0.5 - p.x;
      const dy = y + 0.5 - p.y;
      if (Math.hypot(dx, dy) > p.r) continue;
      if (p.t > 0.8 && grain(x, y, 30 + f) < 0.45) return null;
      return dx + dy > p.r * 0.35 ? "9" : "8";
    }
    return null;
  }, false);
}
