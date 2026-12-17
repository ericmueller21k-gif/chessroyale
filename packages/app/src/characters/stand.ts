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
import { STAGE_PAWN, STAGE_PAWN_FIGURE, STAGE_RISE } from "./boss-select.ts";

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

/**
 * Where a boss stands on the stage, in % of the spot's width (cqi): his body's middle over the platform's middle and his soles on the
 * platform's line, every boss alike (Eric, Dec 4: "every fucking screen size ... these bosses are standing in the center"; "they should
 * all be down on the platform the same amount"). Both measured from his idle's first frame (characters/stand.ts `bodyOf`: his props, his
 * shadow and his glows left out), so no boss needs a number of his own. His figure aims at STAGE_PAWN pawns tall (Nov 12; the tuning
 * knob is in characters/boss-select.ts), never taller than the room above his feet (a tall one, the giraffe or the Hidden Boss, is held
 * to that room, not cut off), and never so wide that either side of what he draws (a lasso, a rifle) leaves the spot: he's drawn
 * smaller then, his body's middle kept where it is (before Dec 4 he slid aside, off the middle). Worked out once a character.
 */
const PX = 0.8;
/** The old cap (before Nov 11): a figure's head-to-feet height, in cqi. Never drawn smaller than that old size (unless too wide). */
const TALLEST = 56;
/** The platform's middle, in cqi of the spot's width. */
export const FOOT_AT = 50;
/**
 * The room above a boss's feet on the stage, in cqi: its feet sit 12% up from the bottom of the spot (.bs-spot), a spot is 124:96,
 * so the feet are 88% of the spot's height down. The speech bubble sits above the spot now (Nov 12, Eric: "never over the
 * head"), so the whole height is the room, less a sliver for the head's outline.
 */
const STAGE_ROOM = (1 - 0.12) * ((100 * 96) / 124) - 1;
export interface StagePlace {
  /** The canvas's left edge, width and bottom (its soles on the platform's line), in cqi of the spot's width. */
  left: number;
  width: number;
  bottom: number;
  /** His body's middle and soles in frame px, as drawn on the stage (mirrored there when he's turned): what a test measures. */
  mid: number;
  sole: number;
}
const placed = new Map<string, StagePlace>();
export function placeOnStage(ch: Character, idle: string, rise: boolean, mirror: boolean, props: readonly string[] = []): StagePlace {
  const key = `${ch.id}:${rise}:${mirror}:${props.join(",")}`;
  let p = placed.get(key);
  if (!p) {
    const frames = ch.anims[idle]!.frames;
    const body = bodyOf(ch, frames[0]!, props);
    // (What he draws, over every frame of his idle: a saw that swings out further than in his first frame stays on the spot too.)
    let [dx0, dx1, top0] = [body.x0, body.x1, body.drawnTop];
    for (const f of frames) {
      const b = bodyOf(ch, f, props);
      [dx0, dx1, top0] = [Math.min(dx0, b.x0), Math.max(dx1, b.x1), Math.min(top0, b.drawnTop)];
    }
    // (His height is his body's: a prop (Chandy's rifle slung up his back) never sizes a boss. Eric, Nov 18: "why is this mofo so SMALL".)
    const tall = Math.max(1, body.sole + 1 - body.top);
    // (His props stay in the room, though: the rifle's tip under the speech bubble, never cut off at the stage's top.)
    const tallAll = Math.max(tall, body.sole + 1 - top0);
    // (Mirrored about his frame's middle: his body and what he draws go with it.)
    const mid = mirror ? ch.w - body.mid : body.mid;
    const [x0, x1] = mirror ? [ch.w - 1 - dx1, ch.w - 1 - dx0] : [dx0, dx1];
    // (Either side of what he draws stays on the spot, his body's middle on the platform's: the room each side of it.)
    const fit = Math.min(FOOT_AT / Math.max(0.5, mid - x0), (100 - FOOT_AT) / Math.max(0.5, x1 + 1 - mid));
    // (Bigger, never smaller than before: the old size is the floor, the aim is about two pawns tall (STAGE_PAWN), the room above the feet
    // the cap, plus the band the bubble rises into when `rise`. Nov 12.)
    const room = STAGE_ROOM + (rise ? STAGE_RISE : 0);
    const px = Math.min(fit, Math.max(Math.min(PX, TALLEST / tall), Math.min((STAGE_PAWN * STAGE_PAWN_FIGURE) / tall, room / tallAll)));
    placed.set(key, (p = { left: FOOT_AT - mid * px, width: ch.w * px, bottom: -(ch.h - body.sole - 1) * px, mid, sole: body.sole }));
  }
  return p;
}
