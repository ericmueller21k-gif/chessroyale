/**
 * The little snowman (id "little-snowman"), a holiday dungeon minion (Eric's brief, Dec 17; his still, Dec 17): two snowballs,
 * coal eyes and a coal smile, a carrot nose, a small black top hat with a red band, a red scarf with a white stripe and two twig arms.
 * Three-quarters, facing our right.
 *
 * Frame 40 x 44, his foot at [19, 41], about 32 px to the top of his hat. A boss battle's moments (boss-beats.ts), each small: he has
 * no powers.
 * - `idle`, `thinking`, `smug`, `rattled`, `victory` loop; `entrance`, `move`, `capture`, `hurt`, `check`, `defeat` play once (his
 *   defeat holds its last frame: he melts into a low heap, his hat over his eyes).
 * - `spot` (once): he sees you in the dungeon: his twig arms go up and his hat jumps.
 * - `walk` (loops): he shuffles up to you in the dungeon, his hat bouncing and his scarf swinging (on the spot: the maze moves him).
 * - His attack on a king (`LITTLE_SNOWMAN_ATTACK`, at the end): a snowball fight, from these same poses.
 */
import type { Anim, Character, Speck } from "../../../characters/sprite.ts";
import { lazyAnim } from "../../../characters/sprite.ts";
import { attackOnBeats, kit, lit, moved, type Cv, type Timed } from "./kit.ts";

const W = 40;
const H = 44;
const FX = 19;
const FY = 41;
const K = kit(W, H);

const PALETTE: Record<string, string> = {
  k: "#27324a", // outline: a deep winter blue, softer than black on snow
  // Snow: lit, white, its blue shade, the deep shade under his head.
  W: "#ffffff",
  w: "#eef4fb",
  s: "#cfdcee",
  S: "#a9bcd8",
  // Coal, and its glint; the carrot, its shade.
  c: "#1c1f29",
  x: "#ffffff",
  o: "#f08a2a",
  O: "#c8641a",
  // The hat: black, its sheen; the band and scarf: red, its light, its shade; the scarf's stripe.
  h: "#22242e",
  H: "#3c4052",
  r: "#d6323c",
  R: "#f06a6a",
  d: "#a3202c",
  i: "#fff6e6",
  // The twigs.
  t: "#6b4426",
  T: "#8a5a34",
};

interface Pose {
  bob?: number;
  /** His eyes: open (default), shut in a blink, wide, or happy arcs. */
  eyes?: "blink" | "wide" | "happy";
  /** The hat's lift off his head (px; below 0 it comes down over his eyes). */
  hat?: number;
  /** The scarf end's swing (px, to our right). */
  swing?: number;
  /** His arms' lift (px up at their tips; below 0 they droop). */
  arms?: number;
  /** A lean of his head (px, to our right). */
  lean?: number;
  /** How far he has melted (px): his head sinks and his base spreads. */
  melt?: number;
  mouth?: "smile" | "o" | "frown" | "grin";
}

const snow = lit("W", "w", "s", [-0.85, 0.5]);

function draw(p: Pose): Cv[] {
  const bob = p.bob ?? 0;
  const up = p.arms ?? 0;
  const melt = p.melt ?? 0;
  const lean = p.lean ?? 0;
  // The twig arms, behind the snow.
  const arms = K.cv();
  const ay = FY - 13 + bob + melt;
  K.line(arms, FX - 8, ay, FX - 15, ay - 4 - up, "t");
  K.line(arms, FX - 13, ay - 3 - up * 0.8, FX - 13, ay - 7 - up, "t");
  K.put(arms, FX - 15, ay - 4 - up, "T");
  K.line(arms, FX + 8, ay, FX + 16, ay - 4 - up, "t");
  K.line(arms, FX + 13, ay - 3 - up * 0.8, FX + 13, ay - 7 - up, "t");
  K.put(arms, FX + 16, ay - 4 - up, "T");
  // The base: a wide ball, flat where it sits, two coal buttons toward our right. Melting, it spreads and sinks.
  const base = K.cv();
  K.oval(base, FX, FY - 8 + melt * 0.55, 9.6 + melt * 0.7, 8.2 - melt * 0.55, (u, v) => (v > 0.82 ? "S" : snow(u, v)));
  K.box(base, FX + 2, FY - 11 + bob + melt, FX + 3, FY - 10 + bob + melt, "c");
  if (melt < 4) K.box(base, FX + 2, FY - 6 + melt * 0.5, FX + 3, FY - 5 + melt * 0.5, "c");
  // His head: a rounder ball over it.
  const head = K.cv();
  const hx = FX + 1 + lean;
  const hy = FY - 21 + bob + melt * 1.4;
  K.oval(head, hx, hy, 7.8, 7.2, snow);
  const ex = hx + 1;
  for (const x of [ex - 3, ex + 3]) {
    if (p.eyes === "blink") K.box(head, x, hy - 1, x + 1, hy - 1, "c");
    else if (p.eyes === "happy") {
      K.put(head, x - 1, hy - 1, "c");
      K.box(head, x, hy - 2, x + 1, hy - 2, "c");
      K.put(head, x + 2, hy - 1, "c");
    } else {
      K.box(head, x, hy - 3 - (p.eyes === "wide" ? 1 : 0), x + 1, hy - 1, "c");
      K.put(head, x, hy - 3 - (p.eyes === "wide" ? 1 : 0), "x");
    }
  }
  if (p.mouth === "o") K.box(head, ex, hy + 4, ex + 1, hy + 5, "c");
  else if (p.mouth === "frown") for (const [dx, dy] of [[-3, 5], [-1, 4], [1, 4], [3, 5]] as const) K.put(head, ex + dx, hy + dy, "c");
  else if (p.mouth === "grin") for (const [dx, dy] of [[-4, 2], [-3, 4], [-1, 5], [1, 5], [3, 4], [4, 2]] as const) K.put(head, ex + dx, hy + dy, "c");
  else for (const [dx, dy] of [[-3, 3], [-1, 4], [1, 4], [3, 3]] as const) K.put(head, ex + dx, hy + dy, "c");
  // The scarf: round his neck, its end hanging at his front, striped.
  const scarf = K.cv();
  const sy = hy + 7;
  for (let x = -7; x <= 7; x++) {
    const y = sy + (Math.abs(x) > 5 ? -1 : 0);
    K.put(scarf, hx + x, y, x < -3 ? "R" : x > 4 ? "d" : "r");
    K.put(scarf, hx + x, y + 1, x > 3 ? "d" : "r");
  }
  const sw = p.swing ?? 0;
  const end = Math.max(3, 8 - Math.round(melt));
  for (let y = 2; y <= end; y++) {
    const x = hx - 5 + Math.round((sw * y) / 8);
    K.box(scarf, x, sy + y, x + 2, sy + y, y === end - 2 ? "i" : y === end ? "d" : "r");
    if (y !== end - 2) K.put(scarf, x, sy + y, "R");
  }
  // The carrot, over the scarf's line: it points to our right.
  const nose = K.cv();
  K.box(nose, hx + 2, hy + 1, hx + 4, hy + 2, "o");
  K.box(nose, hx + 5, hy + 1, hx + 8, hy + 1, "o");
  K.box(nose, hx + 5, hy + 2, hx + 6, hy + 2, "O");
  K.put(nose, hx + 2, hy + 2, "O");
  // The top hat: a brim, a crown, a red band.
  const hat = K.cv();
  const ty = hy - 7 - (p.hat ?? 0);
  K.box(hat, hx - 7, ty, hx + 6, ty + 1, "h");
  K.box(hat, hx - 4, ty - 7, hx + 4, ty - 1, "h");
  K.box(hat, hx - 4, ty - 2, hx + 4, ty - 1, "r");
  K.put(hat, hx - 4, ty - 2, "R");
  K.box(hat, hx - 3, ty - 6, hx - 3, ty - 3, "H");
  K.box(hat, hx - 6, ty, hx - 2, ty, "H");
  return [arms, base, head, scarf, nose, hat];
}

const f = (p: Pose, ms: number) => K.frame(draw(p), ms);
const once = (frames: () => ReturnType<typeof f>[]): Anim => lazyAnim(() => ({ loop: false, frames: frames() }));
const loop = (frames: () => ReturnType<typeof f>[]): Anim => lazyAnim(() => ({ loop: true, frames: frames() }));

const idle = loop(() => [f({}, 460), f({ bob: 1, hat: 1, swing: 1 }, 380), f({ bob: 1, swing: 1 }, 300), f({ eyes: "blink" }, 140), f({}, 460), f({ bob: 1, hat: 1, swing: -1 }, 380)]);
const spot = once(() => [f({ arms: 2, mouth: "o" }, 90), f({ arms: 5, hat: 3, mouth: "o" }, 160), f({ arms: 5, hat: 1, mouth: "o" }, 110), f({ arms: 4, mouth: "o" }, 400)]);
// Walking up to you in the dungeon: he has no feet, so he shuffles, his hat bouncing and his scarf swinging (the maze moves him).
const walk = loop(() => [f({ bob: 1, hat: 1, swing: 1, arms: 1 }, 130), f({ swing: 2 }, 100), f({ bob: 1, hat: 1, swing: -1, arms: 1 }, 130), f({}, 100)]);
// He pops up out of the snow: from a low heap to his full height, then tips his hat.
const entrance = once(() => [
  f({ melt: 6, hat: -2, arms: -3 }, 160),
  f({ melt: 4, hat: -1, arms: -1, eyes: "blink" }, 120),
  f({ melt: 2, eyes: "wide", mouth: "o" }, 110),
  f({ bob: -1, hat: 2, arms: 3, eyes: "wide", mouth: "o" }, 130),
  f({ arms: 2, mouth: "grin" }, 160),
  f({ hat: 3, arms: 4, mouth: "grin", eyes: "happy" }, 280),
  f({ hat: 1, arms: 2, mouth: "grin" }, 140),
  f({}, 200),
]);
// Thinking: his head tips from side to side, his scarf swinging slowly.
const thinking = loop(() => [f({ lean: -1, mouth: "o" }, 560), f({ lean: -1, mouth: "o", swing: -1, bob: 1 }, 480), f({ lean: -1, mouth: "o", eyes: "blink" }, 140), f({ lean: 1, mouth: "o" }, 560), f({ lean: 1, mouth: "o", swing: 1, bob: 1 }, 480)]);
const smug = loop(() => [f({ mouth: "grin", eyes: "happy" }, 340), f({ mouth: "grin", eyes: "happy", hat: 1, bob: 1, arms: 1 }, 300), f({ mouth: "grin", eyes: "happy", hat: 2, arms: 2, swing: 1 }, 340), f({ mouth: "grin", eyes: "happy", hat: 1, bob: 1, arms: 1 }, 300)]);
// Rattled: he starts to drip, shivering, his hat rattling on his head.
const rattled = loop(() => [f({ lean: -1, eyes: "wide", mouth: "frown", melt: 1, hat: 1, arms: -1 }, 110), f({ lean: 1, eyes: "wide", mouth: "frown", melt: 1, arms: -1 }, 110), f({ lean: -1, eyes: "wide", mouth: "frown", melt: 1, hat: 1, arms: -2 }, 110), f({ lean: 1, eyes: "wide", mouth: "frown", melt: 1, arms: -1 }, 110), f({ eyes: "blink", mouth: "frown", melt: 1, arms: -1 }, 170)]);
const move = once(() => [f({ arms: 1, bob: 1 }, 90), f({ arms: 3, hat: 1, swing: 1 }, 140), f({ arms: 1 }, 120)]);
const capture = once(() => [f({ arms: 2, bob: 1, mouth: "grin" }, 90), f({ arms: 5, hat: 3, mouth: "grin", eyes: "happy", swing: 2 }, 170), f({ arms: 5, hat: 1, mouth: "grin", eyes: "happy" }, 110), f({ arms: 2, mouth: "grin" }, 260)]);
const hurt = once(() => [f({ lean: -2, eyes: "blink", mouth: "o", arms: 3, hat: 2 }, 120), f({ lean: -1, eyes: "blink", mouth: "frown", arms: 1, hat: 1 }, 220), f({ eyes: "wide", mouth: "frown" }, 260)]);
const check = once(() => [f({ arms: 3, mouth: "o", eyes: "wide", hat: 1 }, 110), f({ arms: 5, hat: 2, mouth: "grin" }, 150), f({ arms: 3, mouth: "grin" }, 300)]);
// Beaten: he melts, a little at a time, until his hat sits on a low heap.
const defeat = once(() => [
  f({ lean: -1, eyes: "wide", mouth: "o", arms: 2, hat: 2 }, 180),
  f({ eyes: "wide", mouth: "frown", melt: 1, arms: -1 }, 160),
  f({ eyes: "blink", mouth: "frown", melt: 3, arms: -2 }, 170),
  f({ eyes: "blink", mouth: "frown", melt: 5, arms: -3, hat: -1 }, 180),
  f({ eyes: "blink", mouth: "frown", melt: 6, arms: -4, hat: -2 }, 220),
  f({ eyes: "blink", mouth: "frown", melt: 7, arms: -4, hat: -3 }, 900),
]);
const victory = loop(() => [f({ arms: 5, hat: 3, mouth: "grin", eyes: "happy", swing: 2 }, 190), f({ arms: 4, hat: 1, mouth: "grin", eyes: "happy" }, 130), f({ arms: 2, mouth: "grin", bob: 1 }, 170), f({ arms: 4, hat: 1, mouth: "grin", eyes: "happy", swing: -1 }, 130)]);

export const MINION_LITTLE_SNOWMAN: Character = {
  id: "little-snowman",
  name: "Little Snowman",
  w: W,
  h: H,
  foot: [FX, FY],
  palette: PALETTE,
  halo: "#2a2030",
  parts: K.parts,
  // (Drawn in a match as a boss is: the page draws no ground shadow under it. sprite.ts `boss`.)
  boss: true,
  anims: { idle, entrance, thinking, move, capture, hurt, check, smug, rattled, defeat, victory, spot, walk },
};

/** The part of him a portrait shows (his hat, head and scarf), in frame pixels. */
export const LITTLE_SNOWMAN_PORTRAIT = { x: 7, y: 4, w: 26, h: 26 } as const;

// ---- His attack on a king (dungeon/holiday/kits.ts: his kit's `kingAttack`; the director, Dec 18: his own poses on the shared beats,
// nothing redrawn). He pops up out of the snow beside the king, as in his entrance, and throws ten snowballs, one a beat, at the king's
// head and then lower by turns (the board bursts each on the king's square: `snowItem`); then he tips his hat and melts back down.
// The king to our right, where he faces; the board mirrors him when the king is on his left.

/** Where he stands from the king: frame pixels to a square (a little figure, about a square tall), and squares off (his body clear of it). */
export const SNOWMAN_ATTACK_PER_SQUARE = 34;
export const SNOWMAN_ATTACK_STAND = 1.1;
/** Room on the right for a snowball's flight to the king. */
const A_REACH = 22;
/** His head's canvas among `draw`'s, named so the facing test finds his face (king-attack.test.ts). */
const A_HEAD = 2;
/** The middle of a snowball on the king: a little past the king's middle, at its head or lower. */
const A_KING_X = FX + Math.round(SNOWMAN_ATTACK_STAND * SNOWMAN_ATTACK_PER_SQUARE) + 2;
const A_KING_Y = (i: number) => FY - (i % 2 ? 12 : 21);
/** His throwing hand: the tip of his near twig, his arms up. */
const A_HAND: readonly [number, number] = [FX + 16, FY - 22];

/** A snowball, five pixels across, lit from the top left, in his own snow and outline. */
function snowball(x: number, y: number): Speck[] {
  const rows = [".kkk.", "kWwsk", "kwwsk", "kssSk", ".kkk."];
  return rows.flatMap((row, dy) => [...row].flatMap((k, dx): Speck[] => (k === "." ? [] : [[x - 2 + dx, y - 2 + dy, k]])));
}
/** The snowball halfway to the king, a little above its line. */
const flying = (i: number): Speck[] => snowball(Math.round((A_HAND[0] + A_KING_X) / 2), Math.round((A_HAND[1] + A_KING_Y(i)) / 2) - 4);
const a = (p: Pose, specks?: Speck[]): Timed => (ms) => moved(K.frame(draw(p).map((c, i) => (i === A_HEAD ? { cv: c, as: "head" } : c)), ms), 0, 0, specks);

const kingAttack: Anim = attackOnBeats({
  arrive: [a({ melt: 6, hat: -2, arms: -3 }), a({ melt: 4, hat: -1, arms: -1, eyes: "blink" }), a({ melt: 2, eyes: "wide", mouth: "o" })],
  settle: a({ arms: 4, hat: 1, mouth: "grin" }, flying(0)),
  beat: (i) => [
    [a({ arms: 5, hat: 2, swing: 2, mouth: "grin", eyes: "happy" }, snowball(A_KING_X, A_KING_Y(i))), 0.35],
    [a({ arms: 1, bob: 1, mouth: "grin" }), 0.3],
    [i < 9 ? a({ arms: 4, hat: 1, mouth: "grin" }, flying(i + 1)) : a({ arms: 2, mouth: "grin" }), 0.35],
  ],
  done: a({ hat: 3, arms: 4, mouth: "grin", eyes: "happy" }),
  leave: [a({ melt: 2, mouth: "grin" }), a({ melt: 4, hat: -1, arms: -1, eyes: "blink" }), a({ melt: 6, hat: -2, arms: -3, eyes: "blink" })],
});

/**
 * The little snowman for his attack on a king: the same drawing, parts and palette, in a frame `A_REACH` wider on the right (his
 * snowballs' flight). Its `idle`, one still, is for the preview.
 */
export const LITTLE_SNOWMAN_ATTACK: Character = {
  ...MINION_LITTLE_SNOWMAN,
  id: "little-snowman-attack",
  name: "Little Snowman (his attack)",
  w: W + A_REACH,
  anims: { idle: lazyAnim(() => ({ loop: true, frames: [a({})(1000)] })), kingAttack },
};
