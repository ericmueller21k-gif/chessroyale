/**
 * Little animations for the champions' looks, over stamp.ts: a boss's own effect (characters/effects/), or a few pictures painted by code,
 * each frame edged in its side's color once and then only stamped.
 */
import { animLength, lazyParts, type Character, type Frame } from "../../../characters/sprite.ts";
import { edged, EDGE, frameAt, mix, stamp } from "../stamp.ts";
import type { At, Fx } from "../types.ts";

export interface Show { loop?: true; tall?: number; alpha?: number; flip?: boolean; turn?: number }
export interface Film {
  /** How long it plays once. */
  readonly ms: number;
  /** Its picture at `ms`, its foot at `at`, `big` times its size; nothing before it starts or once it's over (unless it loops). */
  play(fx: Fx, at: At, ms: number, big?: number, how?: Show): void;
}
interface How {
  /** Its pixels to a square (32, as the bosses' board art). */
  per?: number;
  /** The point of it that's put at `at`: its middle if left out. */
  foot?: readonly [number, number];
  /** The palette key that takes the side's color, in place of an edge all round it. */
  edge?: string;
  /** No side's color: for what's said by the rest of it. */
  plain?: true;
}

/** `who`: the champion's id, so his pictures go with him. */
export function film(who: string, ch: Character, anim: string, how: How = {}): Film {
  const { per = 32, foot = [ch.w / 2, ch.h / 2], edge, plain } = how;
  const inSide = ([0, 1] as const).map((side) => (edge ? { ...ch, halo: undefined, palette: { ...ch.palette, [edge]: EDGE[side] } } : { ...ch, halo: undefined }));
  return {
    get ms() { return animLength(ch.anims[anim]!); },
    play(fx, at, ms, big = 1, { loop, ...show } = {}) {
      if (ms < 0 || (ms >= this.ms && !loop)) return;
      const id = `${who}|${ch.id}${edge ? fx.side : ""}`;
      const a = ch.anims[anim]!;
      const p = frameAt(id, inSide[fx.side]!, anim, ms, loop ?? false);
      const rim = edge || plain ? 0 : 1;
      const pic = rim ? edged(`${id}|${anim}|${frameNo(a.frames, ms, !!loop)}`, p, fx.side) : p;
      stamp(fx.ctx, pic, at.x, at.y, { w: (pic.w / per) * fx.sq * big, ax: (foot[0] + rim) / pic.w, ay: (foot[1] + rim) / pic.h, ...show });
    },
  };
}
function frameNo(frames: readonly Frame[], ms: number, loop: boolean): number {
  let left = loop ? ms % frames.reduce((n, f) => n + f.ms, 0) : ms;
  let i = 0;
  while (i < frames.length - 1 && left >= frames[i]!.ms) left -= frames[i++]!.ms;
  return i;
}

export type Dot = (x: number, y: number, key: string) => void;
/** One of our own: `n` pictures of `w` by `h`, each for `each` ms, painted with palette keys the first time they're shown. `u` is 0 to 1 through them. */
export function drawn(who: string, name: string, palette: Record<string, string>, o: How & { w: number; h: number; n?: number; each?: number; outline?: false }, paint: (dot: Dot, u: number, i: number) => void): Film {
  const { w, h, n = 1, each = 1000, outline } = o;
  const { parts, add } = lazyParts();
  for (let i = 0; i < n; i++)
    add(String(i), () => {
      const rows = Array.from({ length: h }, () => Array<string>(w).fill("."));
      paint((x, y, k) => { const [X, Y] = [Math.floor(x), Math.floor(y)]; if (rows[Y] && X >= 0 && X < w) rows[Y][X] = k; }, i / n, i);
      return { grid: rows.map((r) => r.join("")), outline };
    });
  const frames = Array.from({ length: n }, (_, i): Frame => ({ ms: each, layers: [{ part: String(i), x: 0, y: 0 }] }));
  return film(who, { id: name, name, w, h, foot: [0, 0], palette: { k: "#1a1214", ...palette }, parts, anims: { a: { loop: true, frames } } }, "a", o);
}
/** A round of keys, `r` pixels wide each way: `key` says which by how far out it is (0 to 1) and where. */
export function disc(dot: Dot, cx: number, cy: number, r: number, key: (d: number, x: number, y: number) => string | null, flat = 1): void {
  for (let y = -Math.ceil(r * flat); y <= r * flat; y++)
    for (let x = -Math.ceil(r); x <= r; x++) {
      const d = Math.hypot(x, y / flat) / r;
      const k = d <= 1 ? key(d, x, y) : null;
      if (k) dot(cx + x, cy + y, k);
    }
}
export const between = (a: At, b: At, t: number): At => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });
/** `a` moved by so many squares. */
export const off = (fx: Fx, a: At, x: number, y: number): At => ({ x: a.x + x * fx.sq, y: a.y + y * fx.sq });
