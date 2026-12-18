/**
 * The Abominable Snowman's attack on a king (his kit's `kingAttack`: abominable-snowman-kit.ts; components/KingAttack.tsx), in the
 * form of the three minions' (the director, Dec 18: a minion's own poses on the shared beats, nothing redrawn, one small hit effect):
 *
 * He stomps in on two heavy steps, as in his entrance, rears up with a roar, and pounds the king with his near fist ten times, one a
 * beat (KING_ATTACK, packages/chess/src/boss-timing.ts): his fist comes down on the king's head, then lower, by turns, and goes back
 * up over his own head between (the board puffs powder snow off the king's square each time: abominable-snowman-effects.ts). His lights blink with
 * the beats, by a frame's palette. Then he grins with both arms up and lumbers off the way he came. Silent, like the rest of him.
 * The king to our right, where he faces; the board mirrors him when the king is on his left.
 *
 * Nothing here runs each frame: his frames are painted the first time the attack is read (`lazyAnim`), from the same canvases as
 * his match's poses, and kept.
 */
import { lazyAnim, type Anim, type Character, type Frame } from "../../characters/sprite.ts";
import { ABOMINABLE_SNOWMAN_BOSS, ABOMINABLE_SNOWMAN_DARK as DARK, abominableSnowmanPose, type AbominableSnowmanPose as Pose } from "./abominable-snowman.ts";
import { attackOnBeats, moved, type Timed } from "./minions/kit.ts";

/** Where he stands from the king: frame pixels to a square (the minions' own, so he is half again their height beside one), and squares off (his fist on it at each hit, his body clear of it). */
export const ABOMINABLE_SNOWMAN_ATTACK_PER_SQUARE = 34;
export const ABOMINABLE_SNOWMAN_ATTACK_STAND = 1.26;

/** Room on the left for his steps in, and on the right for his lean and his fist on the king. */
const A_RUN = 12;
const A_REACH = 16;
/** How far he stands back from his place between hits, and leans in for one (px). */
const A_BACK = 2;
const A_LUNGE = 8;

type Extra = Partial<Frame>;
/** A pose of his, `dx` pixels toward the king from where he stands. */
const a = (p: Pose, dx: number, extra: Extra = {}): Timed => (ms) => moved(abominableSnowmanPose(p, ms, extra), A_RUN + dx, 0);

/** His fist over his head, ready to come down. */
const UP: Pose = { rise: 1, mouth: "roar", right: [5, -14], left: [-5, 16] };
/** His fist on the king: at its head, or lower. */
const HIGH: Pose = { mouth: "roar", lean: 1, right: [15, 2], left: [-7, 12] };
const LOW: Pose = { mouth: "grin", lean: 1, right: [15, 9], left: [-6, 14] };

const kingAttack: Anim = attackOnBeats({
  arrive: [
    a({ rise: 1, step: 1, left: [-6, 17], right: [1, 19] }, -A_RUN + 2, { pal: DARK.even }),
    a({}, -5, { pal: DARK.even }),
    a({ rise: 1, step: 2, left: [-1, 19], right: [6, 17] }, 0, { pal: DARK.odd }),
  ],
  settle: a(UP, A_BACK, { pal: DARK.none }),
  beat: (i) => [
    [a(i % 2 ? LOW : HIGH, A_LUNGE, { pal: i % 2 ? DARK.odd : DARK.even }), 0.45],
    [i < 9 ? a({ ...UP, mouth: i % 2 ? "roar" : "grin" }, A_BACK, { pal: DARK.none }) : a({ mouth: "grin", left: [-5, 12], right: [5, 12] }, A_BACK, { pal: DARK.none }), 0.55],
  ],
  done: a({ mouth: "grin", eyes: "happy", rise: 1, left: [-6, -10], right: [6, -10] }, A_BACK, { pal: DARK.none }),
  leave: [
    a({ rise: 1, step: 2, left: [-1, 19], right: [6, 17] }, 0, { pal: DARK.odd }),
    a({}, -5, { pal: DARK.odd }),
    a({ rise: 1, step: 1, left: [-6, 17], right: [1, 19] }, -A_RUN + 2, { pal: DARK.even }),
  ],
});

/**
 * Him for his attack on a king: the same drawing, parts and palette, in a frame `A_RUN` wider on the left (his steps in) and
 * `A_REACH` on the right (his fist on the king). Its `idle`, one still, is for the preview.
 */
export const ABOMINABLE_SNOWMAN_ATTACK: Character = {
  ...ABOMINABLE_SNOWMAN_BOSS,
  id: `${ABOMINABLE_SNOWMAN_BOSS.id}-attack`,
  name: "The Abominable Snowman (his attack)",
  w: ABOMINABLE_SNOWMAN_BOSS.w + A_RUN + A_REACH,
  foot: [ABOMINABLE_SNOWMAN_BOSS.foot[0] + A_RUN, ABOMINABLE_SNOWMAN_BOSS.foot[1]],
  anims: { idle: lazyAnim(() => ({ loop: true, frames: [a({}, 0, { pal: DARK.even })(1000)] })), kingAttack },
};
