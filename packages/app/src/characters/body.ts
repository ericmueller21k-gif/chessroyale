import { renderFrame, type Character } from "./sprite.ts";

/**
 * A boss's body height in his frame's px, from the top of his head to his feet (Eric, Dec 5: "you need to measure and look at ... the
 * boss's head and ... his feet. And then that's how you estimate the size of the pawn"): what your pawn's size is set from where it stands
 * beside him (the result screen: 3/4 of it, end-screen.css `--rd-ph`). Worked out from his idle's drawn pixels, never typed by hand:
 * - his feet: his frame's foot row (`foot[1]`), so the shadow under them doesn't count;
 * - his head: the highest drawn pixel of any idle frame in the columns over his feet (his foot's x, a fifth of his drawing's width each
 *   side, at least 12 px), so a prop held out or slung behind him (Chandy's rifle, Timber's planks) doesn't count above his head.
 * Cached a frame and animation.
 */
const cache = new Map<string, number>();
export function bodyHeight(ch: Character, anim = "idle"): number {
  const key = `${ch.id}|${anim}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const frames = ch.anims[anim]?.frames ?? [];
  const drawn = frames.map((f) => renderFrame(ch, f));
  // (His drawing's width over the idle, for the band over his feet.)
  let x0 = ch.w, x1 = -1;
  for (const { w, h, data } of drawn)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (data[(y * w + x) * 4 + 3]) ((x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)));
  const half = Math.max(12, Math.round((x1 + 1 - x0) / 5));
  const [fx, fy] = ch.foot;
  let top = fy;
  for (const { w, h, data } of drawn)
    for (let y = 0; y < Math.min(h, top); y++)
      for (let x = Math.max(0, fx - half); x <= Math.min(w - 1, fx + half); x++)
        if (data[(y * w + x) * 4 + 3]) {
          top = Math.min(top, y);
          break;
        }
  const h = fy + 1 - top;
  cache.set(key, h);
  return h;
}

/**
 * How many of his frame's rows his soles reach past his foot row's top edge (`foot[1]`) as he comes to rest in an animation (Eric, Dec 26:
 * a boss and your pawn "should be standing on roughly the same pixel"): one played once, its last frame, which is held; a loop, the row
 * most of its frames on the ground end on. His shadow doesn't count, and one drawn off the ground (Folio floats, a frame of a hop) stands
 * on his foot row.
 */
export function soleRows(ch: Character, anim: string): number {
  const key = `sole|${ch.id}|${anim}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const a = ch.anims[anim];
  const at = new Map<number, number>();
  for (const f of a ? (a.loop ? a.frames : a.frames.slice(-1)) : []) {
    const { w, h, data } = renderFrame(ch, f);
    const least = ch.foot[1] - 3;
    let y = h - 1;
    const solid = (row: number) => {
      for (let x = 0; x < w; x++) if (data[(row * w + x) * 4 + 3]! > 200) return true;
      return false;
    };
    while (y >= least && !solid(y)) y--;
    if (y >= least) at.set(y, (at.get(y) ?? 0) + 1);
  }
  const row = [...at].sort((p, q) => q[1] - p[1] || q[0] - p[0])[0]?.[0];
  const rows = row === undefined ? 0 : row + 1 - ch.foot[1];
  cache.set(key, rows);
  return rows;
}
