/**
 * Small pictures for the champions' looks: painted once at 40 pixels a square onto the figures' shared sheets (figures/figure.ts), then
 * copied. `side` 0 is yours (blue), 1 theirs (red).
 */
import { cellOf, copy, keep, type Cell } from "./sheet.ts";
import { ART } from "../figures/pieces.ts";
import { renderFrame, type Character } from "../../characters/sprite.ts";
import type { Fx, Look } from "./types.ts";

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

/** A wall made of one picture a file: it drops in file by file, is worn in three steps, and breaks into bits or sinks away. */
export interface Barrier {
  /** The picture of a file, its foot at the middle of its bottom. `worn` 0 whole, 1 cracked, 2 broken into; `left`, `right`: the wall ends here. */
  cell(side: 0 | 1, worn: number, left: boolean, right: boolean): Cell;
  /** Drawn on each file, `mid` its middle: something that moves. */
  over?(fx: Fx, x: number, mid: number, i: number, worn: number, squash: number): void;
  /** Half its height, in squares. */
  half: number;
  /** What flies when it breaks. */
  bits: readonly (() => Cell)[];
}
/** It stands on its owner's side of its line: its foot is this far under the line, for the side walking up the screen and the one walking down. */
const FOOT_AT = { "1": 0.42, "-1": 0.06 } as const;
export const barrier = (w: Barrier): Look => ({
  wall(fx, at, width, life) {
    const n = Math.max(1, Math.round(width / fx.sq));
    const worn = life > 0.66 ? 0 : life > 0.33 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const ms = fx.ms - i * 45;
      if (ms < 0) return;
      const fall = part(ms, 0, 130);
      const squash = Math.sin(part(ms, 130, 300) * Math.PI) * 0.16;
      const [x, foot] = [at.x + (i + 0.5) * fx.sq, at.y + (FOOT_AT[fx.up] - (1 - fall * fall) * 1.6) * fx.sq];
      put(fx, w.cell(fx.side, worn, i === 0, i === n - 1), x, foot, { sx: 1 + (n === 1 ? squash : 0), sy: 1 - squash });
      w.over?.(fx, x, foot - w.half * fx.sq * (1 - squash), i, worn, squash);
    }
  },
  end: {
    ms: 480,
    draw(fx, at, why) {
      const { sq, ms } = fx;
      const t = ms / 480;
      if (why === "time") {
        // (It sinks as one: a file doesn't know where the wall ends.)
        const down = part(ms, 0, 260);
        if (down === 1) return;
        const foot = at.y + FOOT_AT[fx.up] * sq;
        put(fx, w.cell(fx.side, 0, false, false), at.x, foot, { sy: 1 - down });
        return w.over?.(fx, at.x, foot - w.half * sq * (1 - down), 0, 0, down);
      }
      const y0 = at.y + (FOOT_AT[fx.up] - w.half) * sq;
      for (let i = 0; i < 10; i++) {
        const [from, a, far] = [(i % 5) / 5 - 0.4, dice(fx.seed + i, 1) * Math.PI * 2, 0.25 + dice(i, fx.seed + 2) * 0.5];
        const x = at.x + (from + Math.cos(a) * far * easeOut(t)) * sq;
        const y = y0 + (Math.sin(a) * far * 0.5 * easeOut(t) - Math.sin(t * Math.PI) * 0.5 + t * t * 0.35) * sq;
        put(fx, w.bits[i % w.bits.length]!(), x, y, { size: 2 - t * 0.6, turn: i % 3 ? 0 : t * 5, alpha: 2.6 - 2.6 * t });
      }
    },
  },
});
