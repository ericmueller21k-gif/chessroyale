/**
 * What the champions' drawings here share: a boss's own effect animation (characters/effects/) or a few rows of pixels, each frame painted
 * once to the pieces' sheets with a rim in its side's color, then only copied.
 */
import { animLength, lazyParts, renderFrame, type Character, type Frame } from "../../characters/sprite.ts";
import { copy, keep, type Cell } from "../figures/figure.ts";
import type { At, Fx } from "./types.ts";

/** The rim that says whose it is: yours blue, theirs red. */
export const EDGE: readonly [string, string] = ["#2f86ff", "#ff3b3b"];

export interface Film {
  /** How long it plays, and how many pictures it has. */
  ms: number;
  /** The picture at `ms`, the middle of its frame at `at`; `big`: a square of its art is this many squares. */
  play(fx: Fx, at: At, ms: number, big?: number, how?: { loop?: true; tall?: number; alpha?: number; flip?: boolean }): void;
  /** Paints its pictures ahead, one a step. */
  steps: (() => void)[];
}

/** `per`: its pixels to a square. `foot`: what sits at `at`, the frame's middle if left out. `edge`: the palette key that takes the side's color, in place of a rim. */
export function film(ch: Character, anim: string, o: { per?: number; foot?: readonly [number, number]; edge?: string } = {}): Film {
  const per = o.per ?? 32;
  const foot = o.foot ?? ([ch.w / 2, ch.h / 2] as const);
  const cell = (side: 0 | 1, i: number): Cell =>
    keep(`champ|${ch.id}|${anim}|${i}|${side}`, foot, () => renderFrame(o.edge ? { ...ch, halo: undefined, palette: { ...ch.palette, [o.edge]: EDGE[side] } } : { ...ch, halo: EDGE[side] }, ch.anims[anim]!.frames[i]!));
  return {
    get ms() { return animLength(ch.anims[anim]!); },
    get steps() { return ([0, 1] as const).flatMap((side) => ch.anims[anim]!.frames.map((_, i) => () => void cell(side, i))); },
    play(fx, at, ms, big = 1, how = {}) {
      const a = ch.anims[anim]!;
      const long = animLength(a);
      if (ms < 0 || (ms >= long && !how.loop)) return;
      let left = ms % long;
      let i = 0;
      while (i < a.frames.length - 1 && left >= a.frames[i]!.ms) left -= a.frames[i++]!.ms;
      stamp(fx, cell(fx.side, i), at, (fx.sq / per) * big, how.tall, how.alpha, how.flip);
    },
  };
}

/** Copies one picture; `tall` squashes or stretches it from its foot. */
function stamp({ ctx: g }: Fx, c: Cell, at: At, s: number, tall = 1, alpha = 1, flip = false): void {
  const [was, smooth] = [g.globalAlpha, g.imageSmoothingEnabled];
  g.imageSmoothingEnabled = false;
  g.globalAlpha = was * alpha;
  if (tall === 1 && !flip) copy(g, c, at.x, at.y, s);
  else {
    g.save();
    g.translate(Math.round(at.x), Math.round(at.y));
    g.scale(flip ? -1 : 1, tall);
    copy(g, c, 0, 0, s);
    g.restore();
  }
  g.globalAlpha = was;
  g.imageSmoothingEnabled = smooth;
}

export type Dot = (x: number, y: number, key: string) => void;
/**
 * A drawing of our own: `n` pictures of `w` by `h`, each for `each` ms, painted with palette keys the first time they're shown. `u` is 0 to 1
 * through them. Leave 2 pixels free all round for the outline and the rim.
 */
export function drawn(id: string, palette: Record<string, string>, o: { w: number; h: number; n: number; each: number; per?: number; foot?: readonly [number, number]; outline?: false; edge?: string }, paint: (dot: Dot, u: number, i: number) => void): Film {
  const { parts, add } = lazyParts();
  for (let i = 0; i < o.n; i++)
    add(String(i), () => {
      const rows = Array.from({ length: o.h }, () => Array<string>(o.w).fill("."));
      paint((x, y, k) => { const [X, Y] = [Math.floor(x), Math.floor(y)]; if (rows[Y] && X >= 0 && X < o.w) rows[Y][X] = k; }, i / o.n, i);
      return { grid: rows.map((r) => r.join("")), outline: o.outline };
    });
  const frames = Array.from({ length: o.n }, (_, i): Frame => ({ ms: o.each, layers: [{ part: String(i), x: 0, y: 0 }] }));
  return film({ id: `champ-${id}`, name: id, w: o.w, h: o.h, foot: [0, 0], palette: { k: "#1a1214", ...palette }, parts, anims: { a: { loop: true, frames } } }, "a", { per: o.per, foot: o.foot, edge: o.edge });
}

export const mix = (a: At, b: At, t: number): At => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
/** The same again for the same seed: 0 to 1. */
export const chance = (seed: number, i: number): number => { const s = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return s - Math.floor(s); };
/** 0 to 1 and a little past it on the way: something popping up. */
export const popUp = (t: number): number => (t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
