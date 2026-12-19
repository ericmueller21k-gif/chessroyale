/**
 * The gingerbread man (id "gingerbread-man"), a holiday dungeon minion (Eric's brief, Dec 17; his still, Dec 17): a small flat
 * cookie of a fellow, round head, stubby arms held out, white icing at his wrists and ankles, two gumdrop buttons, a green bow tie and a
 * sprig of holly on his head. Drawn to stand apart from Ginger's own gingerbread sidekick (who wears a scarf and carries a candy cane):
 * darker bake, plainer face, nothing in his hands. Front on, his eyes a little to our right.
 *
 * Frame 40 x 44, his feet at [20, 41], about 29 px tall. A boss battle's moments (boss-beats.ts), each small: he has no powers.
 * - `idle`, `thinking`, `smug`, `rattled`, `victory` loop; `entrance`, `move`, `capture`, `hurt`, `check`, `defeat` play once (his
 *   defeat holds its last frame: he sits down in a heap of crumbs).
 * - `spot` (once): he sees you in the dungeon, a hop with his arms up (the "!" is the dungeon's, not his).
 * - `walk` (loops): he walks up to you in the dungeon, from foot to foot with a little hop (on the spot: the maze moves him).
 * - His attack on a king (`GINGERBREAD_MAN_ATTACK`, at the end): a game of tag, from these same poses.
 */
import type { Anim, Character } from "../../../characters/sprite.ts";
import { lazyAnim } from "../../../characters/sprite.ts";
import { attackOnBeats, kit, lit, moved, type Cv, type Timed } from "./kit.ts";

const W = 40;
const H = 44;
const FX = 20;
const FY = 41;
const K = kit(W, H);

const PALETTE: Record<string, string> = {
  k: "#3a1d10", // outline: a dark bake
  // The cookie: lit, baked, its shade, the deep shade under his chin and arms.
  G: "#d08a4a",
  g: "#b5702f",
  d: "#955522",
  D: "#7a4219",
  // Icing, and its shade; his eyes and their glint; his cheeks.
  i: "#fff6e6",
  I: "#e6d2b8",
  e: "#2a140b",
  x: "#ffffff",
  p: "#e58a6a",
  // Gumdrops: red, its light; green, its light. The bow tie and holly share the greens, the berry the reds.
  r: "#d6323c",
  R: "#ff7a7a",
  n: "#2f8f4e",
  N: "#6fd08a",
};

interface Pose {
  bob?: number;
  /** His eyes: open (default), shut in a blink, wide, happy arcs, or crosses (beaten). */
  eyes?: "blink" | "wide" | "happy" | "x";
  /** A lean to one side (px): he rocks from foot to foot. */
  lean?: number;
  /** His arms' lift (px up): 0 held out, 4 up in the air, below 0 drooping. */
  arms?: number;
  /** His feet off the ground (px): a hop. */
  hop?: number;
  /** How far he has sunk onto the ground (px): sitting down, his legs out in front. */
  sit?: number;
  mouth?: "smile" | "o" | "frown" | "grin";
  /** Crumbs on the ground by him (beaten): how many. */
  crumbs?: number;
}

const dough = lit("G", "g", "d");

function draw(p: Pose): Cv[] {
  const hop = p.hop ?? 0;
  const bob = p.bob ?? 0;
  const lean = p.lean ?? 0;
  const up = p.arms ?? 0;
  const sit = p.sit ?? 0;
  const fy = FY - hop;
  // (Sitting: his body comes down over his legs, which stick out to the sides.)
  const top = fy + sit;
  // His legs and arms: one canvas behind the body, so the body's outline cuts them out.
  const limbs = K.cv();
  for (const s of [-1, 1]) {
    const lx = FX + s * (4.5 + sit * 0.8);
    K.oval(limbs, lx, fy - 4 + Math.min(sit, 1), 3.6 + sit * 0.2, 4.6 - sit * 0.3, dough);
    // Icing at the ankle: a wavy line.
    for (let x = -2; x <= 2; x++) K.put(limbs, lx + x - 0.5, fy - 3 + (Math.abs(x) % 2), "i");
    const ax = FX + s * 10 + lean;
    const ay = top - 15 + bob - up;
    K.oval(limbs, ax, ay, 4.4, 3.2, dough);
    for (let y = -2; y <= 1; y++) K.put(limbs, ax + s * 1.5 - 0.5 + (Math.abs(y) % 2) * s, ay + y, "i");
  }
  for (let i = 0; i < (p.crumbs ?? 0); i++) {
    const [dx, dy] = ([[-15, 0], [14, 0], [-12, -1], [16, -1], [-17, -1], [11, 0]] as const)[i % 6]!;
    K.put(limbs, FX + dx, FY + dy, i % 2 ? "g" : "d");
  }
  // His body: a round, his buttons and bow tie on it.
  const body = K.cv();
  const by = top - 12 + bob;
  const bx = FX + lean * 0.5;
  K.oval(body, bx, by, 7.2, 7, dough);
  const drop = (x: number, y: number, a: string, b: string) => {
    K.box(body, x, y, x + 1, y + 1, a);
    K.put(body, x, y, b);
  };
  drop(Math.round(bx) - 1, by - 2, "r", "R");
  drop(Math.round(bx) - 1, by + 2, "n", "N");
  // His head: a big round over the body.
  const head = K.cv();
  const hx = FX + lean;
  const hy = top - 25 + bob;
  K.oval(head, hx, hy, 8.2, 7.8, dough);
  // The bow tie under his chin.
  const ty = hy + 8;
  K.box(head, hx - 4, ty - 1, hx - 2, ty + 1, "n");
  K.box(head, hx + 1, ty - 1, hx + 3, ty + 1, "n");
  K.put(head, hx - 4, ty - 1, "N");
  K.put(head, hx + 1, ty - 1, "N");
  K.box(head, hx - 1, ty, hx, ty, "N");
  // His face: eyes a little to our right, cheeks, an icing mouth.
  const ey = hy - 2;
  for (const ex of [hx - 4, hx + 3]) {
    if (p.eyes === "blink") K.box(head, ex, ey + 1, ex + 1, ey + 1, "e");
    else if (p.eyes === "happy") {
      K.put(head, ex - 1, ey + 1, "e");
      K.box(head, ex, ey, ex + 1, ey, "e");
      K.put(head, ex + 2, ey + 1, "e");
    } else if (p.eyes === "x") {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [-1, 2], [1, 2]] as const) K.put(head, ex + dx + 0.5, ey + dy, "e");
    } else {
      K.box(head, ex, ey - (p.eyes === "wide" ? 1 : 0), ex + 1, ey + 2, "e");
      K.put(head, ex + 1, ey - (p.eyes === "wide" ? 1 : 0), "x");
    }
  }
  K.box(head, hx - 7, hy + 2, hx - 6, hy + 3, "p");
  K.box(head, hx + 5, hy + 2, hx + 6, hy + 3, "p");
  if (p.mouth === "o") K.box(head, hx - 1, hy + 3, hx, hy + 4, "e");
  else if (p.mouth === "frown") {
    K.put(head, hx - 3, hy + 5, "i");
    K.box(head, hx - 2, hy + 4, hx + 1, hy + 4, "i");
    K.put(head, hx + 2, hy + 5, "i");
  } else if (p.mouth === "grin") {
    K.box(head, hx - 3, hy + 3, hx + 2, hy + 3, "i");
    K.box(head, hx - 2, hy + 4, hx + 1, hy + 4, "i");
  } else {
    K.put(head, hx - 3, hy + 3, "i");
    K.box(head, hx - 2, hy + 4, hx + 1, hy + 4, "i");
    K.put(head, hx + 2, hy + 3, "i");
  }
  // An icing squiggle over his brow, and the holly: two leaves and a berry on top.
  for (let x = -4; x <= 3; x++) K.put(head, hx + x, hy - 6 + (Math.abs(x) % 2), "i");
  const holly = K.cv();
  K.box(holly, hx - 3, hy - 9, hx - 1, hy - 8, "n");
  K.put(holly, hx - 4, hy - 9, "n");
  K.put(holly, hx - 2, hy - 9, "N");
  K.box(holly, hx + 1, hy - 9, hx + 3, hy - 8, "n");
  K.put(holly, hx + 4, hy - 9, "n");
  K.put(holly, hx + 2, hy - 9, "N");
  K.box(holly, hx - 1, hy - 10, hx, hy - 9, "r");
  K.put(holly, hx - 1, hy - 10, "R");
  return [limbs, body, head, holly];
}

const f = (p: Pose, ms: number) => K.frame(draw(p), ms);
const once = (frames: () => ReturnType<typeof f>[]): Anim => lazyAnim(() => ({ loop: false, frames: frames() }));
const loop = (frames: () => ReturnType<typeof f>[]): Anim => lazyAnim(() => ({ loop: true, frames: frames() }));

const idle = loop(() => [f({}, 420), f({ bob: 1 }, 380), f({ lean: 1 }, 420), f({ lean: 1, eyes: "blink" }, 140), f({ bob: 1 }, 380), f({ lean: -1 }, 420)]);
const spot = once(() => [f({ arms: 2, mouth: "o" }, 90), f({ arms: 4, hop: 3, mouth: "o" }, 160), f({ arms: 4, hop: 1, mouth: "o" }, 110), f({ arms: 3, mouth: "o" }, 400)]);
// Walking up to you in the dungeon: from foot to foot, a little hop on each (the maze moves him; he steps on the spot).
const walk = loop(() => [f({ hop: 2, lean: 1, arms: 1 }, 120), f({ lean: 1, bob: 1 }, 100), f({ hop: 2, lean: -1, arms: 1 }, 120), f({ lean: -1, bob: 1 }, 100)]);
// He runs in: three hops, then a wave of both arms.
const entrance = once(() => [
  f({ hop: 6, arms: 3, lean: 2, mouth: "grin" }, 110),
  f({ hop: 1, arms: 1, lean: 1 }, 90),
  f({ hop: 5, arms: 3, lean: -2, mouth: "grin" }, 110),
  f({ hop: 1, arms: 1, lean: -1 }, 90),
  f({ hop: 3, arms: 4, mouth: "grin" }, 110),
  f({ arms: 4, mouth: "grin", eyes: "happy" }, 260),
  f({ arms: 2, mouth: "grin" }, 140),
  f({ arms: 4, mouth: "grin", eyes: "happy" }, 260),
  f({}, 200),
]);
// Thinking: he rocks slowly, looking down at the board.
const thinking = loop(() => [f({ lean: -1, mouth: "o" }, 520), f({ lean: -1, bob: 1, mouth: "o" }, 480), f({ lean: -1, eyes: "blink", mouth: "o" }, 140), f({ lean: 1, mouth: "o" }, 520), f({ lean: 1, bob: 1, mouth: "o" }, 480)]);
const smug = loop(() => [f({ mouth: "grin", eyes: "happy" }, 320), f({ mouth: "grin", eyes: "happy", bob: 1, arms: 1 }, 280), f({ mouth: "grin", eyes: "happy", arms: 2 }, 320), f({ mouth: "grin", eyes: "happy", bob: 1, arms: 1 }, 280)]);
// Rattled: a quick shiver from side to side, his arms held in.
const rattled = loop(() => [f({ lean: -1, eyes: "wide", mouth: "frown", arms: -1 }, 110), f({ lean: 1, eyes: "wide", mouth: "frown", arms: -1 }, 110), f({ lean: -1, eyes: "wide", mouth: "frown", arms: -2 }, 110), f({ lean: 1, eyes: "wide", mouth: "frown", arms: -1 }, 110), f({ eyes: "blink", mouth: "frown", arms: -1 }, 160)]);
const move = once(() => [f({ arms: 1, bob: 1 }, 90), f({ arms: 2, hop: 2 }, 130), f({ arms: 1 }, 120)]);
const capture = once(() => [f({ arms: 2, bob: 1, mouth: "grin" }, 90), f({ arms: 4, hop: 4, mouth: "grin", eyes: "happy" }, 160), f({ arms: 4, hop: 1, mouth: "grin", eyes: "happy" }, 110), f({ arms: 2, mouth: "grin" }, 260)]);
const hurt = once(() => [f({ lean: -2, eyes: "blink", mouth: "o", arms: 2 }, 120), f({ lean: -1, eyes: "blink", mouth: "frown", arms: 1 }, 220), f({ eyes: "wide", mouth: "frown" }, 260)]);
const check = once(() => [f({ arms: 3, mouth: "o", eyes: "wide" }, 110), f({ arms: 4, hop: 2, mouth: "grin" }, 150), f({ arms: 3, mouth: "grin" }, 300)]);
// Beaten: a wobble, then he sits down in his own crumbs and stays there.
const defeat = once(() => [
  f({ lean: -2, eyes: "wide", mouth: "o", arms: 2 }, 160),
  f({ lean: 2, eyes: "wide", mouth: "o", arms: 2 }, 160),
  f({ lean: -1, eyes: "blink", mouth: "frown", sit: 2 }, 140),
  f({ eyes: "x", mouth: "frown", sit: 5, arms: -2, crumbs: 2 }, 160),
  f({ eyes: "x", mouth: "frown", sit: 7, arms: -4, crumbs: 4, bob: 1 }, 200),
  f({ eyes: "x", mouth: "frown", sit: 7, arms: -4, crumbs: 6 }, 900),
]);
const victory = loop(() => [f({ arms: 4, hop: 4, mouth: "grin", eyes: "happy" }, 180), f({ arms: 3, hop: 1, mouth: "grin", eyes: "happy" }, 130), f({ arms: 1, mouth: "grin" }, 160), f({ arms: 3, hop: 1, mouth: "grin", eyes: "happy" }, 130)]);

export const MINION_GINGERBREAD_MAN: Character = {
  id: "gingerbread-man",
  name: "Gingerbread Man",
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

/** The part of him a portrait shows (his head, holly and bow tie), in frame pixels. */
export const GINGERBREAD_MAN_PORTRAIT = { x: 7, y: 4, w: 26, h: 24 } as const;

// ---- His attack on a king (dungeon/holiday/kits.ts: his kit's `kingAttack`; the director, Dec 18: his own poses on the shared beats,
// nothing redrawn). He runs in, three hops as in his entrance, and tags the king ten times, one a beat: a hop at the king with his
// arms up, his near hand on it, then a step back (the board bursts crumbs off the king's square each time: `crumbItem`); then he
// waves and runs off the way he came. The king to our right; the board mirrors him when the king is on his left.

/** Where he stands from the king: frame pixels to a square (a little figure, about a square tall), and squares off (his hand on it at each tag). */
export const GINGERBREAD_MAN_ATTACK_PER_SQUARE = 34;
export const GINGERBREAD_MAN_ATTACK_STAND = 0.76;
/** Room on the left for his run in, on the right for his hop at the king, and above for his hops. */
const A_RUN = 12;
const A_LUNGE = 11;
const A_TOP = 8;
/** His head's canvas among `draw`'s, named so the facing test finds his face (king-attack.test.ts). */
const A_HEAD = 2;
/** A pose of his, `dx` pixels toward the king from where he stands. */
const a = (p: Pose, dx: number): Timed => (ms) => moved(K.frame(draw(p).map((c, i) => (i === A_HEAD ? { cv: c, as: "head" } : c)), ms), A_RUN + dx, A_TOP);

const kingAttack: Anim = attackOnBeats({
  arrive: [a({ hop: 6, arms: 3, lean: 2, mouth: "grin" }, -A_RUN), a({ hop: 1, arms: 1, lean: 1 }, -6), a({ hop: 5, arms: 3, lean: 2, mouth: "grin" }, 0)],
  settle: a({ arms: 3, mouth: "grin" }, 4),
  beat: (i) => [
    [a({ arms: 4, hop: i % 2 ? 1 : 3, lean: 2, mouth: "grin", eyes: "happy" }, A_LUNGE), 0.5],
    [a({ arms: 1, lean: -1, bob: 1, mouth: "grin" }, 4), 0.5],
  ],
  done: a({ arms: 4, mouth: "grin", eyes: "happy" }, 4),
  leave: [a({ hop: 4, arms: 3, lean: -2, mouth: "grin" }, -2), a({ hop: 1, arms: 1, lean: -1 }, -7), a({ hop: 5, arms: 3, lean: -2, mouth: "grin" }, -A_RUN)],
});

/**
 * The gingerbread man for his attack on a king: the same drawing, parts and palette, in a frame wider on both sides (his run in, his
 * hop at the king) and `A_TOP` taller (his hops). Its `idle`, one still, is for the preview.
 */
export const GINGERBREAD_MAN_ATTACK: Character = {
  ...MINION_GINGERBREAD_MAN,
  id: "gingerbread-man-attack",
  name: "Gingerbread Man (his attack)",
  w: W + A_RUN + A_LUNGE + 1,
  // (A row under his feet's outline, so no frame touches the frame's edge.)
  h: H + A_TOP + 1,
  foot: [FX + A_RUN, FY + A_TOP],
  anims: { idle: lazyAnim(() => ({ loop: true, frames: [a({}, 0)(1000)] })), kingAttack },
};
