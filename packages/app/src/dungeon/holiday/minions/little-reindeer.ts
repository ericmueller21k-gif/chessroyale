/**
 * The little reindeer (id "little-reindeer"), a holiday dungeon minion (Eric's brief, Dec 17; his still, Dec 17): a fawn with a
 * big round head, small forked antlers, a dark nose, pale spots on his back, a cream belly and tail, and a red collar with a gold bell.
 * Side on, facing our right, his head turned a little to us.
 *
 * Frame 44 x 44, his feet at [20, 41], about 33 px to the tips of his antlers. A boss battle's moments (boss-beats.ts), each small: he
 * has no powers.
 * - `idle`, `thinking`, `smug`, `rattled`, `victory` loop; `entrance`, `move`, `capture`, `hurt`, `check`, `defeat` play once (his
 *   defeat holds its last frame: he folds his legs and lies down, his head hung low).
 * - `spot` (once): he sees you in the dungeon: his head comes up and he hops.
 * - `walk` (loops): he trots up to you in the dungeon (on the spot: the maze moves him).
 * - His attack on a king (`LITTLE_REINDEER_ATTACK`, at the end): a little charge, from these same poses.
 */
import type { Anim, Character } from "../../../characters/sprite.ts";
import { lazyAnim } from "../../../characters/sprite.ts";
import { attackOnBeats, kit, lit, moved, type Cv, type Timed } from "./kit.ts";

const W = 44;
const H = 44;
const FX = 20;
const FY = 41;
const K = kit(W, H);

const PALETTE: Record<string, string> = {
  k: "#3a2616", // outline: a dark fawn brown
  // His coat: lit, fawn, its shade, the deep shade; cream for his muzzle, belly, spots and tail.
  F: "#e0b07a",
  f: "#c8935a",
  d: "#a87644",
  D: "#8a5d34",
  c: "#fff0d8",
  C: "#ecd3ae",
  // Hooves and antlers; his eyes and their glint; the insides of his ears and his cheek.
  h: "#4a3020",
  a: "#8a6238",
  A: "#b08a56",
  e: "#22140c",
  x: "#ffffff",
  p: "#eaa08a",
  // His nose: dark, its glint. The collar: red, its light; its bell is gold.
  n: "#3a2418",
  N: "#8a6a58",
  r: "#e0303a",
  R: "#ff8a8a",
  g: "#f2c75a",
  G: "#b98a2e",
};

interface Pose {
  bob?: number;
  /** His eyes: open (default), shut in a blink, wide, or happy arcs. */
  eyes?: "blink" | "wide" | "happy";
  /** His head's lift (px up; below 0 it hangs). */
  lift?: number;
  /** His near ear flicked back; both ears down (`"down"`). */
  flick?: boolean | "down";
  /** His tail up (a wag). */
  wag?: boolean;
  /** His feet off the ground (px): a hop. */
  hop?: number;
  /** How far his legs have folded under him (px): lying down at 7. */
  fold?: number;
  mouth?: "smile" | "o" | "frown" | "grin";
}

const coat = lit("F", "f", "d");

function draw(p: Pose): Cv[] {
  const hop = p.hop ?? 0;
  const bob = p.bob ?? 0;
  const fold = p.fold ?? 0;
  const fy = FY - hop;
  const by = fy - 11 + bob + fold;
  // The far legs, behind the body, a shade darker. (Folded: hidden under him.)
  const far = K.cv();
  if (fold < 6)
    for (const x of [FX - 5, FX + 5]) {
      K.box(far, x, by + 3, x + 2, fy - 2, "d");
      K.box(far, x, fy - 1, x + 2, fy, "h");
    }
  // His tail: a cream stub at his back, up on a wag.
  const tail = K.cv();
  K.oval(tail, FX - 10, by - 3 - (p.wag ? 2 : 0), 2.4, 2.4, (u, v) => (u + v > 0.3 ? "C" : "c"));
  // His body: a round barrel, a cream belly, pale spots on his back, the near legs under it (folded: tucked out in front).
  const body = K.cv();
  if (fold < 6)
    for (const x of [FX - 8, FX + 2]) {
      K.box(body, x, by + 3, x + 2, fy - 2, "f");
      K.box(body, x + 2, by + 3, x + 2, fy - 2, "d");
      K.box(body, x, fy - 1, x + 2, fy, "h");
    }
  else {
    K.box(body, FX + 6, fy - 2, FX + 11, fy, "f");
    K.box(body, FX + 12, fy - 2, FX + 13, fy, "h");
    K.box(body, FX - 12, fy - 2, FX - 8, fy, "d");
  }
  K.oval(body, FX - 1, by, 9.4, 6.4, (u, v) => (v > 0.45 && u > -0.6 ? (v > 0.8 ? "C" : "c") : coat(u, v)));
  for (const [dx, dy] of [[-6, -3], [-3, -4], [-1, -2], [-5, -1]] as const) K.put(body, FX + dx, by + dy, "c");
  // The collar, at the base of his neck, and its bell.
  const lift = p.lift ?? 0;
  const hx = FX + 8;
  const hy = Math.min(by - 11 - lift, fy - 9);
  // His antlers, behind his head: two small forks.
  const antlers = K.cv();
  for (const [ax, lean] of [[hx - 4, -1], [hx + 3, 1]] as const) {
    K.line(antlers, ax, hy - 6, ax + lean, hy - 12, "a");
    K.line(antlers, ax + lean, hy - 9, ax + lean * 3, hy - 11, "a");
    K.put(antlers, ax + lean, hy - 12, "A");
    K.put(antlers, ax + lean * 3, hy - 11, "A");
  }
  // His ears: leaves out to the sides, pink inside; the near one back on a flick, both hanging when he's low.
  const ears = K.cv();
  const drop = p.flick === "down" ? 3 : 0;
  K.oval(ears, hx - 8, hy - 4 + drop, 3.2, 2.2, (u) => (u > 0 ? "p" : "f"));
  if (p.flick === true) K.oval(ears, hx + 7, hy - 6, 2.2, 3.2, (u, v) => (v > 0 ? "p" : "f"));
  else K.oval(ears, hx + 8, hy - 4 + drop, 3.2, 2.2, (u) => (u < 0 ? "p" : "f"));
  // His head: big and round; a cream muzzle to our right with his dark nose on its end.
  const head = K.cv();
  K.oval(head, hx, hy, 7.6, 7, coat);
  K.oval(head, hx + 4, hy + 3, 5, 3.6, (u, v) => (u + v > 0.9 ? "C" : "c"));
  K.box(head, hx + 7, hy + 1, hx + 9, hy + 3, "n");
  K.put(head, hx + 7, hy + 1, "N");
  for (const x of [hx - 2, hx + 4]) {
    if (p.eyes === "blink") K.box(head, x, hy - 1, x + 1, hy - 1, "e");
    else if (p.eyes === "happy") {
      K.put(head, x - 1, hy - 1, "e");
      K.box(head, x, hy - 2, x + 1, hy - 2, "e");
      K.put(head, x + 2, hy - 1, "e");
    } else {
      K.box(head, x, hy - 3 - (p.eyes === "wide" ? 1 : 0), x + 1, hy - 1, "e");
      K.put(head, x, hy - 3 - (p.eyes === "wide" ? 1 : 0), "x");
    }
  }
  K.box(head, hx - 5, hy + 1, hx - 4, hy + 2, "p");
  if (p.mouth === "o") K.box(head, hx + 4, hy + 5, hx + 5, hy + 5, "e");
  else if (p.mouth === "frown") {
    K.box(head, hx + 3, hy + 5, hx + 4, hy + 5, "D");
    K.put(head, hx + 2, hy + 6, "D");
  } else if (p.mouth === "grin") {
    K.box(head, hx + 2, hy + 5, hx + 6, hy + 5, "D");
    K.put(head, hx + 1, hy + 4, "D");
  } else K.box(head, hx + 3, hy + 5, hx + 5, hy + 5, "D");
  const collar = K.cv();
  for (let x = -5; x <= 3; x++) K.box(collar, hx + x - 2, hy + 8 + (x < -3 ? -1 : 0), hx + x - 2, hy + 9 + (x < -3 ? -1 : 0), x < -3 ? "R" : "r");
  K.box(collar, hx - 2, hy + 10, hx - 1, hy + 11, "g");
  K.put(collar, hx - 1, hy + 11, "G");
  return [far, tail, body, antlers, ears, collar, head];
}

const f = (p: Pose, ms: number) => K.frame(draw(p), ms);
const once = (frames: () => ReturnType<typeof f>[]): Anim => lazyAnim(() => ({ loop: false, frames: frames() }));
const loop = (frames: () => ReturnType<typeof f>[]): Anim => lazyAnim(() => ({ loop: true, frames: frames() }));

const idle = loop(() => [f({}, 440), f({ bob: 1 }, 380), f({ wag: true }, 200), f({ eyes: "blink" }, 140), f({ flick: true, wag: true }, 200), f({ bob: 1 }, 380)]);
const spot = once(() => [f({ lift: 1, mouth: "o" }, 90), f({ lift: 2, hop: 3, mouth: "o", wag: true }, 160), f({ lift: 2, hop: 1, mouth: "o" }, 110), f({ lift: 2, mouth: "o", wag: true }, 400)]);
// Walking up to you in the dungeon: a trot on the spot, his tail up on every other step (the maze moves him).
const walk = loop(() => [f({ hop: 2, lift: 1, wag: true }, 110), f({ bob: 1 }, 100), f({ hop: 2, lift: 1 }, 110), f({ bob: 1, wag: true }, 100)]);
// He trots in: three hops, then a shake of his bell and a wag.
const entrance = once(() => [
  f({ hop: 5, lift: 1, wag: true, mouth: "grin" }, 110),
  f({ hop: 1 }, 90),
  f({ hop: 4, lift: 1, wag: true, mouth: "grin" }, 110),
  f({ hop: 1 }, 90),
  f({ hop: 3, lift: 2, wag: true, mouth: "grin" }, 110),
  f({ lift: 2, mouth: "grin", eyes: "happy", wag: true }, 240),
  f({ lift: 1, mouth: "grin", flick: true }, 140),
  f({ lift: 2, mouth: "grin", eyes: "happy", wag: true }, 240),
  f({}, 200),
]);
// Thinking: his head low over the board, an ear flicking.
const thinking = loop(() => [f({ lift: -1, mouth: "o" }, 560), f({ lift: -1, mouth: "o", bob: 1 }, 480), f({ lift: -1, mouth: "o", flick: true }, 180), f({ lift: -1, mouth: "o", eyes: "blink" }, 140), f({ lift: -1, mouth: "o", bob: 1 }, 480)]);
const smug = loop(() => [f({ lift: 1, mouth: "grin", eyes: "happy" }, 320), f({ lift: 2, mouth: "grin", eyes: "happy", wag: true, bob: 1 }, 280), f({ lift: 1, mouth: "grin", eyes: "happy", flick: true }, 320), f({ lift: 2, mouth: "grin", eyes: "happy", wag: true, bob: 1 }, 280)]);
// Rattled: his knees knock and his ears hang, his tail tucked.
const rattled = loop(() => [f({ eyes: "wide", mouth: "frown", flick: "down", fold: 1 }, 110), f({ eyes: "wide", mouth: "frown", flick: "down", bob: 1 }, 110), f({ eyes: "wide", mouth: "frown", flick: "down", fold: 1, lift: -1 }, 110), f({ eyes: "wide", mouth: "frown", flick: "down", bob: 1 }, 110), f({ eyes: "blink", mouth: "frown", flick: "down", fold: 1 }, 170)]);
const move = once(() => [f({ bob: 1 }, 90), f({ hop: 2, lift: 1, wag: true }, 130), f({ lift: 1 }, 120)]);
const capture = once(() => [f({ bob: 1, mouth: "grin" }, 90), f({ hop: 4, lift: 2, mouth: "grin", eyes: "happy", wag: true }, 160), f({ hop: 1, lift: 2, mouth: "grin", eyes: "happy" }, 110), f({ lift: 1, mouth: "grin", wag: true }, 260)]);
const hurt = once(() => [f({ lift: 2, eyes: "blink", mouth: "o", flick: true }, 120), f({ lift: -1, eyes: "blink", mouth: "frown", flick: "down" }, 220), f({ eyes: "wide", mouth: "frown", flick: "down" }, 260)]);
const check = once(() => [f({ lift: 2, mouth: "o", eyes: "wide" }, 110), f({ lift: 2, hop: 2, mouth: "grin", wag: true }, 150), f({ lift: 1, mouth: "grin", wag: true }, 300)]);
// Beaten: his legs fold under him and he lies down, his head hung low.
const defeat = once(() => [
  f({ lift: 2, eyes: "wide", mouth: "o", flick: true }, 180),
  f({ eyes: "wide", mouth: "frown", flick: "down", fold: 2 }, 160),
  f({ eyes: "blink", mouth: "frown", flick: "down", fold: 4, lift: -1 }, 170),
  f({ eyes: "blink", mouth: "frown", flick: "down", fold: 7, lift: -2 }, 200),
  f({ eyes: "blink", mouth: "frown", flick: "down", fold: 7, lift: -4 }, 900),
]);
const victory = loop(() => [f({ hop: 4, lift: 2, mouth: "grin", eyes: "happy", wag: true }, 180), f({ hop: 1, lift: 2, mouth: "grin", eyes: "happy" }, 130), f({ lift: 1, mouth: "grin", wag: true }, 160), f({ hop: 1, lift: 2, mouth: "grin", eyes: "happy", flick: true }, 130)]);

export const MINION_LITTLE_REINDEER: Character = {
  id: "little-reindeer",
  name: "Little Reindeer",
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

/** The part of him a portrait shows (his antlers, head and collar), in frame pixels. */
export const LITTLE_REINDEER_PORTRAIT = { x: 15, y: 5, w: 26, h: 26 } as const;

// ---- His attack on a king (dungeon/holiday/kits.ts: his kit's `kingAttack`; the director, Dec 18: his own poses on the shared beats,
// nothing redrawn). He trots in, three hops as in his entrance, and charges the king ten times, one a beat: a butt with his head low,
// then a hop that lands on it, by turns (the board strikes a gold spark off the king's square each time: `hoofItem`); then a wag,
// and he hops back the way he came. The king to our right, where he faces; the board mirrors him when the king is on his left.

/** Where he stands from the king: frame pixels to a square (a little figure, about a square tall), and squares off (his nose on it at each charge). */
export const LITTLE_REINDEER_ATTACK_PER_SQUARE = 34;
export const LITTLE_REINDEER_ATTACK_STAND = 0.8;
/** Room on the left for his trot in, on the right for his charge, and above for his hops. */
const A_RUN = 10;
const A_LUNGE = 10;
const A_TOP = 6;
/** His head's canvas among `draw`'s (the last), named so the facing test finds his face (king-attack.test.ts). */
const A_HEAD = 6;
/** A pose of his, `dx` pixels toward the king from where he stands. */
const a = (p: Pose, dx: number): Timed => (ms) => moved(K.frame(draw(p).map((c, i) => (i === A_HEAD ? { cv: c, as: "head" } : c)), ms), A_RUN + dx, A_TOP);

const kingAttack: Anim = attackOnBeats({
  arrive: [a({ hop: 5, lift: 1, wag: true, mouth: "grin" }, -A_RUN), a({ hop: 1 }, -5), a({ hop: 4, lift: 1, wag: true, mouth: "grin" }, 0)],
  settle: a({ lift: 2, mouth: "grin" }, 3),
  beat: (i) =>
    i % 2
      ? [[a({ lift: 1, mouth: "grin", eyes: "happy" }, A_LUNGE), 0.5], [a({ lift: 1, bob: 1, wag: true }, 3), 0.5]]
      : [[a({ lift: -2, mouth: "o", flick: true }, A_LUNGE), 0.5], [a({ hop: 4, lift: 2, wag: true, mouth: "grin" }, 5), 0.5]],
  done: a({ lift: 2, mouth: "grin", eyes: "happy", wag: true }, 3),
  leave: [a({ hop: 4, lift: 1, wag: true }, -2), a({ hop: 1 }, -6), a({ hop: 5, lift: 1, wag: true, mouth: "grin" }, -A_RUN)],
});

/**
 * The little reindeer for his attack on a king: the same drawing, parts and palette, in a frame wider on both sides (his trot in, his
 * charge) and `A_TOP` taller (his hops). Its `idle`, one still, is for the preview.
 */
export const LITTLE_REINDEER_ATTACK: Character = {
  ...MINION_LITTLE_REINDEER,
  id: "little-reindeer-attack",
  name: "Little Reindeer (his attack)",
  w: W + A_RUN + A_LUNGE,
  // (A row under his hooves' outline, so no frame touches the frame's edge.)
  h: H + A_TOP + 1,
  foot: [FX + A_RUN, FY + A_TOP],
  anims: { idle: lazyAnim(() => ({ loop: true, frames: [a({}, 0)(1000)] })), kingAttack },
};
