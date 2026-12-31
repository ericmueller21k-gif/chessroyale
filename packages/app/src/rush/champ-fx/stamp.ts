/**
 * Pictures for the champions' looks: painted once to a small canvas of their own, then only stamped. Ask for one inside `draw` by its name,
 * and it's painted the first time (behind the loading screen: stage.ts `lookSteps` draws every look through once there).
 */
import { renderFrame, type Character } from "../../characters/sprite.ts";

export interface Picture { c: HTMLCanvasElement; w: number; h: number }

/** The one color that says whose something is: yours, theirs. A light and a dark of it for a ramp. */
export const EDGE = ["#7db4ff", "#ff5a5a"] as const;
export const EDGE_LIGHT = ["#c9e0ff", "#ffc2b8"] as const;
export const EDGE_DARK = ["#1f4fa8", "#9c1f2c"] as const;

const made = new Map<string, Picture>();
/** A picture w by h pixels, painted once. Start `id` with the champion's ("grex|rocket"), so his are let go with him (`dropPictures`). */
export function picture(id: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): Picture {
  let p = made.get(id);
  if (!p) {
    const c = document.createElement("canvas");
    [c.width, c.height] = [w, h];
    paint(c.getContext("2d")!);
    made.set(id, (p = { c, w, h }));
  }
  return p;
}
export function dropPictures(but: readonly string[]): void {
  for (const id of made.keys()) if (!but.includes(id.slice(0, id.indexOf("|")))) made.delete(id);
}
/** From rows of keys, as the bosses' parts are written ("." and a space are empty). */
export const pixels = (id: string, rows: readonly string[], palette: Readonly<Record<string, string>>): Picture =>
  picture(id, Math.max(...rows.map((r) => r.length)), rows.length, (g) =>
    rows.forEach((r, y) => [...r].forEach((k, x) => {
      if (k === "." || k === " ") return;
      g.fillStyle = palette[k]!;
      g.fillRect(x, y, 1, 1);
    })));
/** One frame of a boss's own drawing (characters/<id>.ts, or his effects/<id>.ts), whole: its frame's size, so every frame lines up. */
export const frame = (id: string, ch: Character, anim: string, i: number): Picture =>
  picture(`${id}|${anim}|${i}`, ch.w, ch.h, (g) => {
    const { w, h, data } = renderFrame(ch, ch.anims[anim]!.frames[i]!);
    const pic = new ImageData(w, h);
    pic.data.set(data);
    g.putImageData(pic, 0, 0);
  });
/** The frame an animation of his is at. */
export function frameAt(id: string, ch: Character, anim: string, ms: number, loop = ch.anims[anim]!.loop): Picture {
  const { frames } = ch.anims[anim]!;
  let left = loop ? ms % frames.reduce((n, f) => n + f.ms, 0) : ms;
  let i = 0;
  while (i < frames.length - 1 && left >= frames[i]!.ms) left -= frames[i++]!.ms;
  return frame(id, ch, anim, i);
}
/** The same picture with one pixel of its side's color all round it (2 wider and taller). */
export function edged(id: string, p: Picture, side: 0 | 1, color: string = EDGE[side]): Picture {
  return picture(`${id}|edge${color}`, p.w + 2, p.h + 2, (g) => {
    for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]] as const) g.drawImage(p.c, x, y);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, p.w + 2, p.h + 2);
    g.globalCompositeOperation = "source-over";
    g.drawImage(p.c, 1, 1);
  });
}

export interface Stamp {
  /** Its width on the canvas, in the canvas's pixels (its height follows). */
  w: number;
  /** The point of the picture that's put at (x, y), 0 to 1 from its top left. Left out: its middle. */
  ax?: number;
  ay?: number;
  alpha?: number;
  /** Mirrored. */
  flip?: boolean;
  /** Radians, about that point. */
  turn?: number;
  /** Taller or flatter than it is wide: 1 is as painted. */
  tall?: number;
}
/** Puts a picture on the canvas, its pixels square and sharp. */
export function stamp(g: CanvasRenderingContext2D, p: Picture, x: number, y: number, { w, ax = 0.5, ay = 0.5, alpha = 1, flip, turn, tall = 1 }: Stamp): void {
  if (alpha <= 0 || w <= 0) return;
  const h = ((w * p.h) / p.w) * tall;
  const [was, smooth] = [g.globalAlpha, g.imageSmoothingEnabled];
  g.globalAlpha = was * Math.min(1, alpha);
  g.imageSmoothingEnabled = false;
  if (!flip && !turn) g.drawImage(p.c, Math.round(x - w * ax), Math.round(y - h * ay), Math.round(w), Math.round(h));
  else {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    if (turn) g.rotate(turn);
    if (flip) g.scale(-1, 1);
    g.drawImage(p.c, Math.round(-w * ax), Math.round(-h * ay), Math.round(w), Math.round(h));
    g.restore();
  }
  g.globalAlpha = was;
  g.imageSmoothingEnabled = smooth;
}

/** 0 to 1, always the same for the same two numbers: for what should look random and still be the same next frame. */
export const chance = (seed: number, n: number): number => {
  const s = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const clamp = (v: number): number => Math.max(0, Math.min(1, v));
/** How far along from `a` to `b` ms, 0 to 1. */
export const along = (ms: number, a: number, b: number): number => clamp((ms - a) / (b - a));
export const easeOut = (t: number): number => 1 - (1 - t) ** 3;
export const easeIn = (t: number): number => t * t * t;
/** Fast past its end and back to it. */
export const spring = (t: number): number => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
