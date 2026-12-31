/**
 * How the champions' drawings are put on the board: a boss's own effect art (characters/effects/), or a picture painted here, made once a
 * frame and side onto the pieces' sheets (figures/figure.ts), then copied. Solid things get a rim in their side's color.
 */
import type { Side } from "../../../../chess/src/rush/types.ts";
import { SQUARE } from "../../characters/effects/common.ts";
import { animLength, renderFrame, type Character } from "../../characters/sprite.ts";
import { copy, keep, type Cell } from "../figures/figure.ts";
import type { At, Fx } from "./types.ts";

/** Yours blue, theirs red. */
export const RIM: readonly [string, string] = ["#2f7dff", "#ff3b3b"];

type Rgba = readonly [number, number, number, number];
const rgba = (c: string): Rgba => {
  const n = parseInt(c.slice(1, 7), 16);
  return [n >> 16, (n >> 8) & 255, n & 255, c.length > 7 ? parseInt(c.slice(7), 16) : 255];
};
interface Picture { w: number; h: number; data: Uint8ClampedArray }

/** The picture with two pixels of room all round, and a rim on what's solid in it. */
function rimmed({ w, h, data }: Picture, color: string | null): Picture {
  const [W, H] = [w + 4, h + 4];
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < h; y++) out.set(data.subarray(y * w * 4, (y + 1) * w * 4), ((y + 2) * W + 2) * 4);
  if (!color) return { w: W, h: H, data: out };
  const c = rgba(color);
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3]! > 190;
  for (let y = -1; y <= h; y++)
    for (let x = -1; x <= w; x++)
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) out.set(c, ((y + 2) * W + x + 2) * 4);
  return { w: W, h: H, data: out };
}

/** A drawing with its frames: `ms` of one run through it. */
export interface Clip {
  ms: number;
  /** Its picture at a time (it loops, or holds its last). */
  at(t: number, side: Side): Cell;
  /** Makes its pictures ahead, one a step. */
  steps: (() => void)[];
}
function clip(times: readonly number[], loop: boolean, cell: (i: number, side: Side) => Cell): Clip {
  const ms = times.reduce((a, b) => a + b, 0);
  return {
    ms,
    at(t, side) {
      let left = loop ? ((t % ms) + ms) % ms : Math.min(Math.max(0, t), ms - 1);
      let i = 0;
      while (left >= times[i]!) left -= times[i++]!;
      return cell(i, side);
    },
    steps: ([0, 1] as const).flatMap((side) => times.map((_, i) => () => void cell(i, side))),
  };
}

interface How {
  /** Without a rim: haze, glows, sparks. */
  bare?: boolean;
  look?: string;
  /** Its own colors changed for a side. */
  pal?: (side: Side) => Readonly<Record<string, string>>;
  /** Where it's put, in the drawing's pixels. Left out: its middle. */
  foot?: readonly [number, number];
}
/** One of a boss's own animations. */
export function art(ch: Character, name: string, how: How = {}): Clip {
  const a = ch.anims[name]!;
  const [fx, fy] = how.foot ?? [ch.w / 2, ch.h / 2];
  const c = clip(a.frames.map((f) => f.ms), a.loop, (i, side) =>
    keep(`fx|${ch.id}|${name}|${how.look ?? ""}|${how.pal ? "own" : ""}|${i}|${how.bare && !how.pal ? "" : side}`, [fx + 2, fy + 2], () => rimmed(renderFrame(how.pal ? { ...ch, palette: { ...ch.palette, ...how.pal(side) } } : ch, a.frames[i]!, { look: how.look }), how.bare ? null : RIM[side])));
  return { ...c, ms: animLength(a) };
}

/** Sets a pixel of a picture painted here, from its middle. */
export type Dot = (x: number, y: number, color: string) => void;
/** A picture painted here, `w` by `h` of the drawings' pixels (32 a square), about its middle: `paint` draws frame `i`, `u` 0 to 1 through it. */
export function painted(id: string, size: readonly [number, number], frames: { n: number; ms: number; loop?: true }, paint: (dot: Dot, u: number, i: number, side: Side) => void, bare = false): Clip {
  const [w, h] = size;
  return clip(Array<number>(frames.n).fill(frames.ms), !!frames.loop, (i, side) =>
    keep(`fx|${id}|${i}|${side}`, [w / 2 + 2, h / 2 + 2], () => {
      const data = new Uint8ClampedArray(w * h * 4);
      paint((x, y, color) => {
        const [X, Y] = [Math.round(x + w / 2 - 0.5), Math.round(y + h / 2 - 0.5)];
        if (X >= 0 && Y >= 0 && X < w && Y < h) data.set(rgba(color), (Y * w + X) * 4);
      }, i / frames.n, i, side);
      return rimmed({ w, h, data }, bare ? null : RIM[side]);
    }));
}

/** Copies rows of keys into a picture painted here, their top left at (x, y). */
export function rows(dot: Dot, grid: readonly string[], colors: Readonly<Record<string, string>>, x: number, y: number): void {
  grid.forEach((row, j) => [...row].forEach((k, i) => k !== "." && dot(x + i, y + j, colors[k]!)));
}

/** Puts a clip down with its middle at `at`. `size`: this many times its own. `flip`: upside down (a rocket going down the screen). */
export function stamp(fx: Fx, c: Clip, at: At, o: { t?: number; size?: number; flip?: boolean; alpha?: number } = {}): void {
  const { ctx } = fx;
  const [was, smooth] = [ctx.globalAlpha, ctx.imageSmoothingEnabled];
  ctx.imageSmoothingEnabled = false;
  if (o.alpha !== undefined) ctx.globalAlpha = was * Math.max(0, Math.min(1, o.alpha));
  const s = (fx.sq / SQUARE) * (o.size ?? 1);
  const cell = c.at(o.t ?? fx.ms, fx.side);
  if (o.flip) {
    ctx.save();
    ctx.translate(Math.round(at.x), Math.round(at.y));
    ctx.scale(1, -1);
    copy(ctx, cell, 0, 0, s);
    ctx.restore();
  } else copy(ctx, cell, at.x, at.y, s);
  ctx.globalAlpha = was;
  ctx.imageSmoothingEnabled = smooth;
}

/** Something thrown from the champion's hands to a piece, over `ms`, in an arc this many squares high: where it is now, or null once it's there. */
export function thrown(fx: Fx, from: At, to: At, ms: number, arc = 0.6): At | null {
  const u = fx.ms / ms;
  if (u >= 1) return null;
  return { x: from.x + (to.x - from.x) * u, y: from.y - 0.5 * fx.sq + (to.y - from.y + 0.5 * fx.sq) * u - Math.sin(u * Math.PI) * arc * fx.sq };
}

/** The same number for the same two, 0 to 1. */
export const hash = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
