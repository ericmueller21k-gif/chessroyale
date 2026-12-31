/**
 * Small pictures for the champions' looks: painted once at 40 pixels a square onto the figures' shared sheets (figures/figure.ts), then
 * copied. `side` 0 is yours (blue), 1 theirs (red).
 */
import { cellOf, copy, keep, type Cell } from "../figures/figure.ts";
import { ART } from "../figures/pieces.ts";
import { renderFrame, type Character } from "../../characters/sprite.ts";
import type { Fx } from "./types.ts";

export { ART };
/** The rim round a thing, in its side's color, as on the champions themselves. */
export const RIM = ["#7db4ff", "#ff5a5a"] as const;
/** A side's own color in a drawing: `s` dark, `S` middle, `t` light. */
export const SIDE = [{ s: "#2554a8", S: "#3d7fe0", t: "#a4ccff" }, { s: "#8f1f24", S: "#e2483f", t: "#ffb0a0" }] as const;

export interface Put { /** Times its own size. */ size?: number; /** Turned, radians. */ turn?: number; alpha?: number; /** Squashed or stretched. */ sx?: number; sy?: number }
/** A picture with its foot at (x, y) of the canvas. `art`: its pixels to a square. */
export function put(fx: Fx, c: Cell, x: number, y: number, o: Put = {}, art = ART): void {
  const { ctx: g, sq } = fx;
  const s = (sq / art) * (o.size ?? 1);
  if (s <= 0 || (o.alpha ?? 1) <= 0) return;
  const [was, smooth] = [g.globalAlpha, g.imageSmoothingEnabled];
  g.globalAlpha = was * Math.min(1, o.alpha ?? 1);
  g.imageSmoothingEnabled = false;
  if (o.turn || (o.sx ?? 1) !== 1 || (o.sy ?? 1) !== 1) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    if (o.turn) g.rotate(o.turn);
    g.scale(o.sx ?? 1, o.sy ?? 1);
    copy(g, c, 0, 0, s);
    g.restore();
  } else copy(g, c, x, y, s);
  g.globalAlpha = was;
  g.imageSmoothingEnabled = smooth;
}

/** A frame of a boss's own effect drawing, with a rim in the side's color. `skip`: layers left out (a shadow). */
export function frameCell(ch: Character, anim: string, i: number, side: 0 | 1 | null, foot: readonly [number, number], skip?: RegExp): Cell {
  return keep(`fx|${ch.id}|${anim}|${i}|${side}`, foot, () => {
    const f = ch.anims[anim]!.frames[i]!;
    return renderFrame({ ...ch, halo: side === null ? undefined : RIM[side] }, skip ? { ...f, layers: f.layers.filter((l) => !skip.test(l.part)) } : f);
  });
}
/** A picture typed or painted as rows of keys, its middle or its foot at `foot`. */
export const rowsCell = (id: string, rows: () => readonly string[], palette: Record<string, string>, foot: readonly [number, number], outline = true, halo?: string): Cell =>
  cellOf(`fx|${id}`, rows, palette, foot, outline, halo);

/** 0 to 1 through a span, held at its ends. */
export const part = (ms: number, from: number, to: number): number => Math.max(0, Math.min(1, (ms - from) / (to - from)));
export const easeOut = (t: number): number => 1 - (1 - t) ** 3;
/** The same number for the same two, 0 to 1. */
export const dice = (a: number, b: number): number => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
