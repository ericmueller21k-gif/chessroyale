/**
 * The little drawing kit the holiday dungeon's minions share (their designs: Eric's stills, Dec 17): a canvas of palette
 * keys, rounds lit from the top left, and frames made of a few canvases stacked back to front, each cut out from the one behind by
 * the sprite kit's own 1-pixel outline (packages/app/src/characters/sprite.ts).
 */
import { KING_ATTACK } from "@chessroyale/chess";
import type { Anim, Frame, Layer, Part, Speck } from "../../../characters/sprite.ts";
import { lazyAnim } from "../../../characters/sprite.ts";

export type Cv = string[][];

export interface Kit {
  cv: () => Cv;
  put: (c: Cv, x: number, y: number, k: string) => void;
  /** A round: each pixel's key from where it lies in it (u, v from -1 to 1); null leaves the pixel as it is. */
  oval: (c: Cv, cx: number, cy: number, rx: number, ry: number, key: (u: number, v: number) => string | null) => void;
  box: (c: Cv, x0: number, y0: number, x1: number, y1: number, k: string) => void;
  line: (c: Cv, x0: number, y0: number, x1: number, y1: number, k: string) => void;
  /**
   * A frame of canvases, back to front. A canvas drawn before (the same pixels) is the same part. `as` names its part (the head, so a
   * test can find it: `as: "head"` makes "head12").
   */
  frame: (cvs: readonly (Cv | { cv: Cv; outline?: false; as?: string })[], ms: number, extra?: Partial<Frame>) => Frame;
  parts: Record<string, Part>;
}

export function kit(W: number, H: number): Kit {
  const parts: Record<string, Part> = {};
  const byPixels = new Map<string, string>();
  const cv = (): Cv => Array.from({ length: H }, () => Array<string>(W).fill("."));
  const put = (c: Cv, x: number, y: number, k: string) => {
    x = Math.round(x);
    y = Math.round(y);
    if (y >= 0 && y < H && x >= 0 && x < W) c[y]![x] = k;
  };
  const oval: Kit["oval"] = (c, cx, cy, rx, ry, key) => {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const u = (x + 0.5 - cx) / rx;
        const v = (y + 0.5 - cy) / ry;
        if (u * u + v * v > 1) continue;
        const k = key(u, v);
        if (k) put(c, x, y, k);
      }
  };
  const box: Kit["box"] = (c, x0, y0, x1, y1, k) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(c, x, y, k);
  };
  const line: Kit["line"] = (c, x0, y0, x1, y1, k) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) put(c, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, k);
  };
  const frame: Kit["frame"] = (cvs, ms, extra = {}) => {
    const layers: Layer[] = cvs.map((it) => {
      const c = Array.isArray(it) ? it : it.cv;
      const outline = Array.isArray(it) || it.outline !== false;
      const as = Array.isArray(it) ? undefined : it.as;
      const grid = c.map((row) => row.join(""));
      const key = `${as ?? ""}${outline ? "o" : "n"}${grid.join("\n")}`;
      let name = byPixels.get(key);
      if (!name) {
        name = `${as ?? "p"}${byPixels.size}`;
        byPixels.set(key, name);
        parts[name] = outline ? { grid } : { grid, outline: false };
      }
      return { part: name, x: 0, y: 0 };
    });
    return { layers, ms, ...extra };
  };
  return { cv, put, oval, box, line, frame, parts };
}

/** Lit from the top left: the first key where the light falls, the last in the shade. */
export const lit =
  (hi: string, mid: string, lo: string, at: readonly [number, number] = [-0.75, 0.55]) =>
  (u: number, v: number): string => {
    const t = u * 0.7 + v;
    return t < at[0] ? hi : t < at[1] ? mid : lo;
  };

/** A frame in a bigger frame: every layer moved by (dx, dy), with specks in the bigger frame's own pixels. */
export const moved = (f: Frame, dx: number, dy: number, specks?: readonly Speck[]): Frame => ({
  ...f,
  layers: f.layers.map((l) => ({ ...l, x: l.x + dx, y: l.y + dy })),
  ...(specks?.length ? { specks: [...specks] } : {}),
});

/** A frame once its time is known. */
export type Timed = (ms: number) => Frame;

/**
 * A minion's attack on a king, on the shared beats (KING_ATTACK, packages/chess/src/boss-timing.ts), made the first time it's read:
 * an empty frame, it comes in (three frames, there by `landAt`), settles, then lands a hit on each of the ten beats (`beat(i)`: the
 * frames of one beat, the first the hit; their shares of the beat), a last pose, and it leaves (three frames), ending empty. It lasts
 * `KING_ATTACK.ms` exactly.
 */
export function attackOnBeats(a: { arrive: readonly [Timed, Timed, Timed]; settle: Timed; beat: (i: number) => readonly (readonly [Timed, number])[]; done: Timed; leave: readonly [Timed, Timed, Timed] }): Anim {
  return lazyAnim(() => {
    const A = KING_ATTACK;
    const frames: Frame[] = [{ ms: 100, layers: [] }, a.arrive[0](120), a.arrive[1](120), a.arrive[2](A.landAt - 340), a.settle(A.lashAt - A.landAt)];
    for (let i = 0; i < A.lashes; i++) {
      const parts = a.beat(i);
      let left: number = A.lashEveryMs;
      parts.forEach(([f, share], n) => {
        const ms = n === parts.length - 1 ? left : Math.round(A.lashEveryMs * share);
        left -= ms;
        frames.push(f(ms));
      });
    }
    frames.push(a.done(A.leaveAt - (A.lashAt + A.lashes * A.lashEveryMs)), a.leave[0](150), a.leave[1](110), a.leave[2](A.ms - A.leaveAt - 310), { ms: 50, layers: [] });
    return { loop: false, frames };
  });
}
