/**
 * The little drawing kit the holiday dungeon's three minions share (design drafts for Eric's stills, Dec 17): a canvas of palette
 * keys, rounds lit from the top left, and frames made of a few canvases stacked back to front, each cut out from the one behind by
 * the sprite kit's own 1-pixel outline (packages/app/src/characters/sprite.ts).
 */
import type { Frame, Layer, Part } from "../../../packages/app/src/characters/sprite.ts";

export type Cv = string[][];

export interface Kit {
  cv: () => Cv;
  put: (c: Cv, x: number, y: number, k: string) => void;
  /** A round: each pixel's key from where it lies in it (u, v from -1 to 1); null leaves the pixel as it is. */
  oval: (c: Cv, cx: number, cy: number, rx: number, ry: number, key: (u: number, v: number) => string | null) => void;
  box: (c: Cv, x0: number, y0: number, x1: number, y1: number, k: string) => void;
  line: (c: Cv, x0: number, y0: number, x1: number, y1: number, k: string) => void;
  /** A frame of canvases, back to front. A canvas drawn before (the same pixels) is the same part. */
  frame: (cvs: readonly (Cv | { cv: Cv; outline: false })[], ms: number, extra?: Partial<Frame>) => Frame;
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
      const outline = Array.isArray(it);
      const grid = c.map((row) => row.join(""));
      const key = (outline ? "o" : "n") + grid.join("\n");
      let name = byPixels.get(key);
      if (!name) {
        name = `p${byPixels.size}`;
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
