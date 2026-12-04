/**
 * Where a figure's body is in its drawing (Eric, Dec 4: "they should all have the exact same position with their feet in the center ...
 * centered from their body, not from their character drawn model ... And then they should all be down on the platform the same amount.
 * Like just go through and measure it"). Measured from the drawing itself, so a new boss stands right with no edit.
 * docs/decisions/2026-12-04-boss-stage-center.md.
 *
 * Its body: what its frame draws, less its ground shadow (sprite.ts `isGroundShadow`), less what it holds (its kit's `props`: a lollipop,
 * a lasso, Moo's moon) and less what's drawn without an outline (a glow, a spray, an aura, strings). Its middle is the middle of the
 * body's pixels (their mean column): the one rule that reads right for every boss, since the torso and legs, where most of a body's
 * pixels are, sit over it, while a tail on the ground (Smudgy's, Chandy's) or a trunk (Alfil's) moves it only a little. Its soles are its
 * lowest row.
 */
import { frameKeys, isGroundShadow, type Character, type Frame } from "./sprite.ts";

export interface Body {
  /** The middle of its body's pixels, frame px from the frame's left, as the frame draws (before any CSS mirror where it stands). */
  mid: number;
  /** Its soles: the lowest row its body draws in (frame px from the top). */
  sole: number;
  /** The highest row its body draws in. */
  top: number;
  /** What it draws, its props too (no shadow): the highest row and the leftmost and rightmost columns. */
  drawnTop: number;
  x0: number;
  x1: number;
}

const bodies = new WeakMap<Frame, Map<string, Body>>();
/** The body of `ch` in `frame` (its idle's first, for a figure at rest), its `props` (part-name prefixes) left out. Made once. */
export function bodyOf(ch: Character, frame: Frame, props: readonly string[] = []): Body {
  let byProps = bodies.get(frame);
  if (!byProps) bodies.set(frame, (byProps = new Map()));
  const key = `${ch.id}|${ch.mirror ? 1 : 0}|${props.join(",")}`;
  let b = byProps.get(key);
  if (b) return b;
  // (As drawn: a drawing mirrored pixel for pixel (`ch.mirror`) is measured mirrored too.)
  const plain: Character = { ...ch, halo: undefined };
  const noShadow = frame.layers.filter((l) => !isGroundShadow(ch, l.part));
  // (What it draws keeps its halo, the faint ring round a dark boss: it's on screen too.)
  const all = frameKeys(ch, { ...frame, layers: noShadow });
  const own = noShadow.filter((l) => !props.some((p) => l.part.startsWith(p)) && ch.parts[l.part]?.outline !== false);
  const body = frameKeys(plain, { ...frame, specks: undefined, layers: own });
  let sum = 0;
  let n = 0;
  let top = -1;
  let sole = -1;
  body.forEach((row, y) =>
    row.forEach((k, x) => {
      if (k === null) return;
      sum += x + 0.5;
      n++;
      if (top < 0) top = y;
      sole = y;
    }),
  );
  let drawnTop = -1;
  let x0 = ch.w;
  let x1 = -1;
  all.forEach((row, y) =>
    row.forEach((k, x) => {
      if (k === null) return;
      if (drawnTop < 0) drawnTop = y;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
    }),
  );
  if (!n) [sum, n, top, sole] = [ch.foot[0], 1, 0, ch.foot[1]];
  if (x1 < x0) [x0, x1, drawnTop] = [0, ch.w - 1, 0];
  byProps.set(key, (b = { mid: sum / n, sole, top, drawnTop: Math.min(drawnTop, top), x0, x1 }));
  return b;
}
