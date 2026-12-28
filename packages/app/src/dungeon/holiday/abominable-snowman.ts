/**
 * The Abominable Snowman (id "minion-abominable-snowman"), the Holiday Dungeon's mini boss: he guards the gold present (Eric,
 * Dec 18: "it's an abominable snowman, it really just a glorified minion"). A minion with more to him, so he is drawn the way the
 * three minions are (their design drafts: branch `claude/dungeon-stills`, `scripts/dungeon-stills/minions/`), about half again
 * their height: a big round heap of shaggy white fur with long arms, wide feet and a small blue face (a heavy brow, an underbite
 * with two little fangs), red earmuffs and a string of Christmas lights he has tangled round himself. Christmas cute, not scary.
 * Three-quarters, facing our right, lit from the top left.
 *
 * Frame 64 x 62, the ground between his feet at [31, 58], about 47 px to the top of his earmuffs' band.
 * - `idle` (loops): a breath, a blink, his arms swinging a little, the lights blinking in turn.
 * - `walk` (loops): he lumbers on the spot, a foot lifting at a time and his arms swinging (whatever shows him moves him).
 * - `spot` (once): he sees you. He ducks, rears up with both arms over his head and roars (cue "roar"), then settles with a grin.
 * - In his match (`ABOMINABLE_SNOWMAN_BOSS`), a boss battle's moments (boss-beats.ts), each small:
 *   `thinking`, `smug`, `rattled` and `victory` loop; `entrance`, `move`, `capture`, `hurt`, `check` and `defeat` play once
 *   (beaten, he sits down with a thump, his lights go out and his earmuffs slip, and he holds that); and his powers' (Dec 21):
 *   `throw` (his Snowball) and `roar` (his Avalanche), each once.
 *
 * Nothing here runs each frame. The canvases are painted the first time an animation is read (`lazyAnim`), a canvas with the
 * same pixels is one part however many frames use it, and the lights blink by a frame's palette (`pal`), not by new pictures.
 * The dungeon's map doesn't run this file at all: his map frames (idle, walk, spot) are baked to one picture,
 * `abominable-snowman.png` beside this file (`scripts/bake-dungeon-snowman.ts`, as the town's sidekicks are), which a screen loads
 * once as the dungeon opens and then only picks frames from. `abominable-snowman-sheet.ts` says where each frame is. His match
 * draws him as it draws every boss (components/BossCharacter.tsx): a moment's frames are painted the first time that moment is
 * read, and kept.
 */
import { canvas, ellipse, inEllipse, roundLight, shade, toGrid, type Canvas } from "../../characters/paint.ts";
import { lazyAnim, type Anim, type Character, type Frame, type Layer, type Part, type Speck } from "../../characters/sprite.ts";
import { attackOnBeats, type Timed } from "./minions/kit.ts";

const W = 64;
const H = 62;
const FX = 31;
const FY = 58;

export const ABOMINABLE_SNOWMAN_PALETTE: Record<string, string> = {
  k: "#27324a", // outline: the little snowman's deep winter blue
  // Fur: lit, white, its blue shade, the deep shade (the little snowman's snow, so the two read as kin).
  W: "#ffffff",
  w: "#eef4fb",
  s: "#cfdcee",
  S: "#a9bcd8",
  // His skin (face, hands, soles): light, mid, shade.
  B: "#a9cdf0",
  b: "#7fa9da",
  d: "#5a80b6",
  // His fangs (white whatever color his fur is: his champion's chromas).
  f: "#ffffff",
  // Eyes and brow, their glint; inside his mouth, his tongue; his cheeks.
  c: "#1c2233",
  x: "#ffffff",
  m: "#3a2238",
  p: "#e8788a",
  q: "#d9a3c8",
  // The earmuffs: red, its light, its shade.
  r: "#d6323c",
  R: "#f06a6a",
  D: "#a3202c",
  // The string of lights: its wire, and four bulbs (red, gold, green, blue).
  g: "#2c6b45",
  "1": "#ff5a4f",
  "2": "#ffd23f",
  "3": "#4fd06a",
  "4": "#4fa8ff",
};

/** The bulbs that are dark on a frame: the odd pair, or the even pair (a frame's `pal`). */
export const DARK = {
  odd: { "1": "#8a2f2a", "3": "#2a6e38" },
  even: { "2": "#8a6f1e", "4": "#2a568a" },
  none: {},
  /** Every bulb dark (beaten: his lights go out). */
  all: { "1": "#8a2f2a", "3": "#2a6e38", "2": "#8a6f1e", "4": "#2a568a" },
} as const;

export interface SnowmanPose {
  /** His body and head rise this many pixels (a breath is 1; his feet stay). */
  rise?: number;
  blink?: boolean;
  /** His eyes, when they aren't open or shut in a blink: wide, or happy arcs. */
  eyes?: "wide" | "happy";
  mouth?: "smile" | "roar" | "grin" | "o" | "frown";
  /**
   * Each hand, from his shoulder: [right of it, below it], in pixels. Hanging is about [-3, 19] (our left) and [3, 19]. A hand above
   * its shoulder points up, one below it down; a third entry says which when it isn't that.
   */
  left?: Hand;
  right?: Hand;
  /** A lean of his head (px, to our right). */
  lean?: number;
  /** He sits lower by this much: his body spreads, and his head and shoulders come down twice as far. */
  sit?: number;
  /** His earmuffs off their place: [right, down], in pixels (they jump when he is hit, and slip when he is beaten). */
  muffs?: readonly [number, number];
  /** A step: 1 lifts his right foot (on our left), 2 his left. */
  step?: 1 | 2;
  /** His champion's alone (characters/snowman.ts): taller by this much (an even number), and how far his face sits right of his head's middle (2). */
  tall?: number;
  face?: number;
}
type Pose = SnowmanPose;

export type Hand = readonly [number, number, ("up" | "down")?];

const FUR = "SswwWW";
const SKIN = "dbbBB";

/** A shaggy limb: fur along a line from (x0, y0) to (x1, y1), `r0` wide at its start and `r1` at its end. */
function limb(cv: Canvas, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy || 1;
  const inside = (x: number, y: number) => {
    const t = Math.max(0, Math.min(1, ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / len2));
    const r = r0 + (r1 - r0) * t;
    return (x + 0.5 - x0 - dx * t) ** 2 + (y + 0.5 - y0 - dy * t) ** 2 <= r * r;
  };
  const light = (x: number, y: number) => {
    const t = Math.max(0, Math.min(1, ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / len2));
    const r = r0 + (r1 - r0) * t;
    return 0.56 - (0.42 * (x + 0.5 - x0 - dx * t)) / r - (0.5 * (y + 0.5 - y0 - dy * t)) / r;
  };
  shade(cv, inside, FUR, light);
}

/** Tufts: a pixel of fur past the outline, so his edge is shaggy. Each is [x, y, key]; one that would stand apart from the fur is left out. */
function tufts(cv: Canvas, at: readonly (readonly [number, number, string])[]): void {
  const filled = (x: number, y: number) => (cv[y]?.[x] ?? ".") !== ".";
  for (const [x, y, k] of at)
    if (y >= 0 && y < cv.length && x >= 0 && x < cv[0]!.length && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) cv[y]![x] = k;
}

/** Short strokes of shade in lit fur, on a fixed pattern, so the fur has a nap without noise. */
function nap(cv: Canvas, x0: number, y0: number, x1: number, y1: number): void {
  for (let y = y0; y <= y1; y += 5)
    for (let x = x0 + ((y - y0) % 2 ? 3 : 0); x <= x1; x += 7) {
      if (cv[y]?.[x] === "w" && cv[y + 1]?.[x] === "w" && cv[y + 2]?.[x - 1] === "w") {
        cv[y]![x] = "s";
        cv[y + 1]![x] = "s";
        cv[y + 2]![x - 1] = "s";
      }
    }
}

/** Where he's drawn: the canvases' size and the ground between his feet on them. */
interface Room {
  w: number;
  h: number;
  foot: readonly [number, number];
}
const HIS: Room = { w: W, h: H, foot: [FX, FY] };

/** His canvases, back to front: feet, body, head, earmuffs, arms (`apart`: each arm on its own, our left one first). */
export function draw(p: SnowmanPose, { w: W, h: H, foot: [FX, FY] }: Room = HIS, apart = false): Canvas[] {
  const sit = p.sit ?? 0;
  const tall = p.tall ?? 0;
  const up = (p.rise ?? 0) + tall - 2 * sit;
  const by = FY - 20 - (p.rise ?? 0) - tall / 2 + sit; // his body's middle
  const hx = FX + 1 + (p.lean ?? 0);
  const hy = FY - 37 - up; // his head's middle

  // His feet: wide, furry on top, three blue toes at the front of each. They move only when he walks (a lifted foot is 2 px up).
  const feet = canvas(W, H);
  [FX - 10, FX + 11].forEach((fx, i) => {
    const fy = FY - (p.step === i + 1 ? 2 : 0);
    shade(feet, inEllipse(fx, fy - 4, 8.2, 4.4), FUR, roundLight(fx, fy - 4, 8.2, 4.4, 0.08));
    for (const t of [-5, 0, 5]) {
      ellipse(feet, fx + t + 1, fy - 1.6, 2, 1.7, "b");
      if (feet[fy - 3]![fx + t] !== ".") feet[fy - 3]![fx + t] = "B";
    }
  });

  // His body: a pear of fur, the lights slung from his left shoulder (our right) to his hip.
  const body = canvas(W, H);
  const brx = 17.4 + sit * 0.5;
  const bry = 17 + tall / 2 - sit;
  shade(body, inEllipse(FX, by, brx, bry), FUR, roundLight(FX, by, brx, bry, 0.1));
  nap(body, FX - 13, by - 9, FX + 12, by + 10);
  tufts(body, [
    [FX - 18, by + 4, "w"], [FX - 18, by + 9, "s"], [FX - 16, by + 13, "s"], [FX - 12, by + 16, "S"], [FX - 6, by + 17, "S"],
    [FX + 1, by + 17, "S"], [FX + 8, by + 16, "S"], [FX + 14, by + 13, "S"], [FX + 17, by + 8, "S"], [FX + 18, by + 3, "s"],
  ]);
  const wire: [number, number][] = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    wire.push([Math.round(FX + 12 - 25 * t), Math.round(by - 9 + 15 * t + 4 * Math.sin(Math.PI * t))]);
  }
  for (const [x, y] of wire) if (body[y]?.[x] && body[y]![x] !== ".") body[y]![x] = "g";
  ["1", "2", "3", "4", "1", "2"].forEach((k, i) => {
    const [x, y] = wire[2 + i * 4]!;
    for (const [ox, oy] of [[0, 1], [1, 1], [0, 2], [1, 2]] as const) if (body[y + oy]?.[x + ox] && body[y + oy]![x + ox] !== ".") body[y + oy]![x + ox] = k;
  });

  // His head: a round of fur with a blue face low on it, a heavy brow of fur over his eyes.
  const head = canvas(W, H);
  shade(head, inEllipse(hx, hy, 12.2, 10.4), FUR, roundLight(hx, hy, 12.2, 10.4, 0.12));
  tufts(head, [
    [hx - 3, hy - 11, "W"], [hx + 1, hy - 11, "W"], [hx + 5, hy - 11, "w"], [hx - 13, hy + 2, "w"], [hx - 12, hy + 6, "s"],
    [hx + 12, hy + 5, "S"], [hx + 13, hy + 1, "s"],
  ]);
  const fx = hx + (p.face ?? 2);
  const fy = hy + 2;
  shade(head, inEllipse(fx, fy, 8.2, 6.2), SKIN, roundLight(fx, fy, 8.2, 6.2, 0.14));
  // The brow: fur hanging over the top of his face, a dark line under it.
  for (let x = fx - 7; x <= fx + 7; x++) {
    const sag = Math.abs(x - fx) < 2 ? 1 : 0;
    head[fy - 5 + sag]![x] = x < fx ? "W" : "w";
    head[fy - 4 + sag]![x] = Math.abs(x - fx) > 5 ? "w" : "c";
  }
  for (const ex of [fx - 4, fx + 3]) {
    if (p.blink) {
      head[fy - 1]![ex] = "c";
      head[fy - 1]![ex + 1] = "c";
    } else if (p.eyes === "happy") {
      head[fy - 1]![ex - 1] = "c";
      head[fy - 2]![ex] = "c";
      head[fy - 2]![ex + 1] = "c";
      head[fy - 1]![ex + 2] = "c";
    } else if (p.eyes === "wide") {
      for (const [ox, oy] of [[0, -2], [1, -2], [0, -1], [1, -1], [0, 0], [1, 0]] as const) head[fy + oy]![ex + ox] = "c";
      head[fy - 2]![ex] = "x";
      head[fy - 2]![ex + 1] = "x";
    } else {
      for (const [ox, oy] of [[0, -2], [1, -2], [0, -1], [1, -1]] as const) head[fy + oy]![ex + ox] = "c";
      head[fy - 2]![ex] = "x";
    }
  }
  head[fy]![fx] = "d";
  head[fy]![fx + 1] = "d";
  head[fy + 1]![fx - 6] = "q";
  head[fy + 1]![fx - 5] = "q";
  head[fy + 1]![fx + 6] = "q";
  head[fy + 1]![fx + 5] = "q";
  if (p.mouth === "roar") {
    ellipse(head, fx + 0.5, fy + 3.6, 4.4, 2.6, "m");
    head[fy + 5]![fx] = "p";
    head[fy + 5]![fx + 1] = "p";
    head[fy + 5]![fx - 1] = "p";
    for (const tx of [fx - 3, fx + 3]) {
      head[fy + 4]![tx] = "f";
      head[fy + 3]![tx] = "f";
    }
  } else if (p.mouth === "o") {
    for (const [ox, oy] of [[0, 3], [1, 3], [0, 4], [1, 4]] as const) head[fy + oy]![fx + ox] = "m";
    for (const tx of [fx - 2, fx + 3]) head[fy + 3]![tx] = "f";
  } else {
    // The underbite: his lower lip's line, a fang standing up from each end of it. A frown turns the line's ends down.
    const wide = p.mouth === "grin" ? 4 : 3;
    const ends = p.mouth === "frown" ? 5 : 3;
    for (let x = fx - wide; x <= fx + wide; x++) head[fy + (Math.abs(x - fx) === wide ? ends : 4)]![x] = "c";
    for (const tx of [fx - wide + 1, fx + wide - 1]) {
      head[fy + 3]![tx] = "f";
      head[fy + 2]![tx] = "f";
    }
  }

  // The earmuffs: a red band over his head, a round pad on each side.
  const muffs = canvas(W, H);
  const [mdx, mdy] = p.muffs ?? [0, 0];
  const my = hy + mdy;
  for (let x = -11; x <= 11; x++) {
    const y = Math.round(my - 10.6 * Math.sqrt(Math.max(0, 1 - (x / 12.6) ** 2)) - 1);
    muffs[y]![hx + mdx + x] = x < -3 ? "R" : x > 6 ? "D" : "r";
    muffs[y + 1]![hx + mdx + x] = x > 4 ? "D" : "r";
  }
  for (const [mx, lightSide] of [[hx + mdx - 12, true], [hx + mdx + 12, false]] as const) {
    ellipse(muffs, mx, my + 0.5, 3.2, 4.6, "r");
    for (let y = -3; y <= 3; y++) muffs[my + y]![mx + (lightSide ? -2 : 1)] = lightSide ? "R" : "D";
  }

  // His arms, in front: fur from each shoulder to a blue hand.
  const both = canvas(W, H);
  const armsOf = apart ? [both, canvas(W, H)] : [both];
  const l: Hand = p.left ?? [-3, 19];
  const r: Hand = p.right ?? [3, 19];
  for (const [sx, [ox, oy, dir], side] of [[FX - 16, l, -1], [FX + 16, r, 1]] as const) {
    const arms = side > 0 ? armsOf.at(-1)! : both;
    const sy = FY - 27 - up;
    const ex = sx + ox;
    const ey = sy + oy;
    limb(arms, sx, sy, ex, ey, 4.8, 4.2);
    const raised = dir ? dir === "up" : oy < 0;
    // A tuft at his elbow, on the outside.
    tufts(arms, [[Math.round((sx + ex) / 2) + side * 6, Math.round((sy + ey) / 2) + 1, "s"]]);
    // His hand: a blue mitt at the limb's end, three short fingers past it.
    const hyy = ey + (raised ? -3 : 3);
    shade(arms, inEllipse(ex, hyy, 4.6, 3.6), SKIN, roundLight(ex, hyy, 4.6, 3.6, 0.12));
    for (const f of [-3, 0, 3]) {
      const tip = hyy + (raised ? -4 : 4);
      arms[Math.round(tip)]![Math.round(ex + f)] = "b";
      arms[Math.round(tip)]![Math.round(ex + f) + (f < 0 ? 1 : f > 0 ? -1 : 0)] = "b";
    }
  }
  return [feet, body, head, muffs, ...armsOf];
}

const PARTS: Record<string, Part> = {};
const byPixels = new Map<string, string>();

/** His head's canvas among `draw`'s. */
const HEAD = 2;

/**
 * A frame of canvases, back to front. A canvas drawn before (the same pixels) is the same part. `head`: his head's part is named
 * "head…" (his attack on a king: the facing test finds his face by it), kept apart from the map's and the match's parts.
 */
function frame(p: Pose, ms: number, extra: Partial<Frame> = {}, head = false): Frame {
  const layers: Layer[] = draw(p).map((cv, i) => {
    const grid = toGrid(cv);
    const named = head && i === HEAD;
    const key = (named ? "head:" : "") + grid.join("\n");
    let name = byPixels.get(key);
    if (!name) {
      name = `${named ? "head" : "p"}${byPixels.size}`;
      byPixels.set(key, name);
      PARTS[name] = { grid };
    }
    return { part: name, x: 0, y: 0 };
  });
  return { layers, ms, ...extra };
}

const idle: Anim = lazyAnim(() => ({
  loop: true,
  frames: [
    frame({}, 480, { pal: DARK.even }),
    frame({ rise: 1, left: [-4, 18], right: [4, 18] }, 420, { pal: DARK.even }),
    frame({ rise: 1, left: [-4, 18], right: [4, 18] }, 320, { pal: DARK.odd }),
    frame({ blink: true }, 140, { pal: DARK.odd }),
    frame({}, 480, { pal: DARK.odd }),
    frame({ rise: 1, left: [-2, 18], right: [2, 18] }, 420, { pal: DARK.even }),
  ],
}));

const walk: Anim = lazyAnim(() => ({
  loop: true,
  frames: [
    frame({ rise: 1, step: 1, left: [-6, 17], right: [1, 19] }, 170, { pal: DARK.even }),
    frame({}, 150, { pal: DARK.even }),
    frame({ rise: 1, step: 2, left: [-1, 19], right: [6, 17] }, 170, { pal: DARK.odd }),
    frame({}, 150, { pal: DARK.odd }),
  ],
}));

const UP: Pose = { rise: 2, mouth: "roar", left: [-5, -16], right: [5, -16] };
const spot: Anim = lazyAnim(() => ({
  loop: false,
  frames: [
    frame({ left: [-6, 15], right: [6, 15], blink: true }, 110, { pal: DARK.none }),
    frame({ rise: 1, mouth: "roar", left: [-6, -5], right: [6, -5] }, 90, { pal: DARK.none }),
    frame(UP, 120, { pal: DARK.none, cue: "roar" }),
    frame(UP, 90, { pal: DARK.odd, shake: [1, 0] }),
    frame(UP, 90, { pal: DARK.even, shake: [-1, 0] }),
    frame(UP, 260, { pal: DARK.none }),
    frame({ rise: 1, mouth: "grin", left: [-5, 10], right: [5, 10] }, 120, { pal: DARK.none }),
    frame({ mouth: "grin" }, 420, { pal: DARK.none }),
  ],
}));

// His match's moments (a boss battle's: boss-beats.ts). Small ones: he has no powers.
const once = (frames: () => Frame[]): Anim => lazyAnim(() => ({ loop: false, frames: frames() }));
const loop = (frames: () => Frame[]): Anim => lazyAnim(() => ({ loop: true, frames: frames() }));
const GRIN: Pose = { mouth: "grin", eyes: "happy" };

// He stomps in on two heavy steps, beats his chest twice and grins.
const entrance = once(() => [
  frame({ rise: 1, step: 1, left: [-6, 17], right: [1, 19] }, 150, { pal: DARK.even }),
  frame({}, 110, { pal: DARK.even, shake: [0, 1] }),
  frame({ rise: 1, step: 2, left: [-1, 19], right: [6, 17] }, 150, { pal: DARK.odd }),
  frame({}, 110, { pal: DARK.odd, shake: [0, 1] }),
  frame({ rise: 1, mouth: "roar", left: [11, 3], right: [6, -5] }, 130, { pal: DARK.none }),
  frame({ rise: 1, mouth: "roar", left: [-6, -5], right: [-11, 3] }, 130, { pal: DARK.none }),
  frame({ rise: 1, mouth: "roar", left: [11, 3], right: [6, -5] }, 130, { pal: DARK.even }),
  frame({ rise: 1, mouth: "roar", left: [-6, -5], right: [-11, 3] }, 130, { pal: DARK.odd }),
  frame({ ...GRIN, left: [-5, 12], right: [5, 12] }, 140, { pal: DARK.none }),
  frame({ mouth: "grin" }, 280, { pal: DARK.none }),
]);
// Thinking: a hand at his chin, his head tipping slowly from side to side.
const CHIN: Hand = [-7, 4, "up"];
const thinking = loop(() => [
  frame({ lean: -1, mouth: "o", right: CHIN }, 560, { pal: DARK.even }),
  frame({ lean: -1, mouth: "o", right: CHIN, rise: 1 }, 480, { pal: DARK.even }),
  frame({ lean: -1, mouth: "o", right: CHIN, blink: true }, 140, { pal: DARK.odd }),
  frame({ lean: 1, mouth: "o", right: CHIN }, 560, { pal: DARK.odd }),
  frame({ lean: 1, mouth: "o", right: CHIN, rise: 1 }, 480, { pal: DARK.even }),
]);
// Pleased with himself: he rubs his hands together, bouncing a little.
const smug = loop(() => [
  frame({ ...GRIN, left: [10, 12], right: [-10, 12] }, 340, { pal: DARK.even }),
  frame({ ...GRIN, rise: 1, left: [11, 10], right: [-9, 12] }, 300, { pal: DARK.even }),
  frame({ ...GRIN, left: [10, 12], right: [-10, 12] }, 340, { pal: DARK.odd }),
  frame({ ...GRIN, rise: 1, left: [9, 12], right: [-11, 10] }, 300, { pal: DARK.odd }),
]);
// Rattled: he holds his earmuffs on and shivers, his lights flickering.
const HOLD: Pose = { eyes: "wide", mouth: "frown", left: [4, -8], right: [-4, -8] };
const rattled = loop(() => [
  frame({ ...HOLD, lean: -1 }, 110, { pal: DARK.even }),
  frame({ ...HOLD, lean: 1 }, 110, { pal: DARK.odd }),
  frame({ ...HOLD, lean: -1, rise: 1 }, 110, { pal: DARK.even }),
  frame({ ...HOLD, lean: 1 }, 110, { pal: DARK.odd }),
  frame({ ...HOLD, eyes: undefined, blink: true }, 170, { pal: DARK.all }),
]);
// His move: a short shove with one arm.
const move = once(() => [
  frame({ right: [6, 12] }, 90, { pal: DARK.even }),
  frame({ rise: 1, right: [8, 3], left: [-4, 18] }, 140, { pal: DARK.even }),
  frame({ right: [4, 16] }, 120, { pal: DARK.odd }),
]);
// A capture: his arms go wide, then clap shut on the piece.
const capture = once(() => [
  frame({ rise: 1, mouth: "grin", left: [-7, -4], right: [7, -4] }, 100, { pal: DARK.none }),
  frame({ ...GRIN, left: [11, 9], right: [-11, 9] }, 170, { pal: DARK.none, shake: [0, 1] }),
  frame({ ...GRIN, rise: 1, left: [11, 8], right: [-11, 8] }, 110, { pal: DARK.even }),
  frame({ mouth: "grin", left: [6, 14], right: [-6, 14] }, 260, { pal: DARK.odd }),
]);
// A piece of his taken: he flinches, his earmuffs jumping.
const hurt = once(() => [
  frame({ sit: 1, lean: -2, blink: true, mouth: "o", muffs: [0, -2], left: [-5, 12], right: [5, 12] }, 120, { pal: DARK.all, shake: [-1, 0] }),
  frame({ sit: 1, lean: -1, blink: true, mouth: "frown", muffs: [0, -1], left: [-4, 16], right: [4, 16] }, 220, { pal: DARK.odd }),
  frame({ eyes: "wide", mouth: "frown" }, 260, { pal: DARK.even }),
]);
// Check: he points at your king and roars.
const check = once(() => [
  frame({ rise: 1, eyes: "wide", mouth: "o", right: [8, -2] }, 110, { pal: DARK.none }),
  frame({ rise: 2, mouth: "roar", right: [8, -8], left: [-5, 16] }, 150, { pal: DARK.none, shake: [1, 0] }),
  frame({ rise: 1, mouth: "grin", right: [8, -5] }, 240, { pal: DARK.none }),
  frame({ mouth: "grin" }, 160, { pal: DARK.even }),
]);
// Beaten: he staggers, sits down with a thump, and stays there with his lights out and his earmuffs slipped.
const DOWN: Pose = { sit: 5, blink: true, mouth: "frown", lean: 1, muffs: [2, 3], left: [-3, 8], right: [3, 8] };
const defeat = once(() => [
  frame({ lean: -1, eyes: "wide", mouth: "o", muffs: [0, -2], left: [-7, -3], right: [7, -3] }, 180, { pal: DARK.none }),
  frame({ sit: 1, eyes: "wide", mouth: "frown", left: [-4, 16], right: [4, 16] }, 160, { pal: DARK.odd }),
  frame({ sit: 2, blink: true, mouth: "frown", left: [-5, 16], right: [5, 16] }, 170, { pal: DARK.even }),
  frame({ sit: 4, blink: true, mouth: "frown", muffs: [1, 2], left: [-5, 10], right: [5, 10] }, 180, { pal: DARK.all, shake: [0, 1] }),
  frame(DOWN, 220, { pal: DARK.all }),
  frame(DOWN, 900, { pal: DARK.all }),
]);
// He won: both arms pump over his head, every light on.
const victory = loop(() => [
  frame({ ...GRIN, rise: 2, left: [-5, -16], right: [5, -16] }, 190, { pal: DARK.none }),
  frame({ ...GRIN, rise: 1, left: [-6, -10], right: [6, -10] }, 130, { pal: DARK.odd }),
  frame({ mouth: "grin", left: [-6, -4], right: [6, -4] }, 170, { pal: DARK.none }),
  frame({ ...GRIN, rise: 1, left: [-6, -10], right: [6, -10] }, 130, { pal: DARK.even }),
]);

// His powers (Dec 21; his rules: packages/chess/src/bosses/snowman.ts). His Snowball: he winds up over his head and hurls it (the
// board flies Ginger's ice bolt onto your piece). His Avalanche: he rears up and roars, as when he spots you, and the snow comes down.
const THROW_UP: Hand = [3, -15];
const throwBall = once(() => [
  frame({ rise: 1, mouth: "grin", left: [-4, 16], right: THROW_UP }, 220, { pal: DARK.even }),
  frame({ rise: 1, mouth: "grin", left: [-4, 16], right: [5, -12] }, 120, { pal: DARK.even }),
  frame({ eyes: "wide", mouth: "roar", left: [-5, 14], right: [7, -4] }, 160, { pal: DARK.odd, shake: [-1, 0] }),
  frame({ mouth: "grin", left: [-4, 16], right: [6, 12] }, 260, { pal: DARK.none }),
]);
const roar = once(() => [
  frame({ left: [-6, 15], right: [6, 15], blink: true }, 140, { pal: DARK.none }),
  frame({ rise: 1, mouth: "roar", left: [-6, -5], right: [6, -5] }, 100, { pal: DARK.none }),
  frame(UP, 160, { pal: DARK.odd, shake: [1, 0] }),
  frame(UP, 120, { pal: DARK.even, shake: [-1, 0] }),
  frame(UP, 120, { pal: DARK.odd, shake: [1, 0] }),
  frame(UP, 360, { pal: DARK.none }),
  frame({ rise: 1, mouth: "grin", left: [-5, 10], right: [5, 10] }, 140, { pal: DARK.none }),
  frame({ ...GRIN }, 400, { pal: DARK.none }),
]);

export const ABOMINABLE_SNOWMAN: Character = {
  id: "minion-abominable-snowman",
  name: "The Abominable Snowman",
  w: W,
  h: H,
  foot: [FX, FY],
  palette: ABOMINABLE_SNOWMAN_PALETTE,
  halo: "#2a2030",
  parts: PARTS,
  anims: { idle, walk, spot },
};

/**
 * Him in his match: the same drawing (his parts, his palette, his id) with a boss battle's moments. His walk and the moment he spots
 * you are the map's, so they stay out of it: a match sizes a figure by every animation it has (characters/side-size.ts, the phone's bar).
 */
export const ABOMINABLE_SNOWMAN_BOSS: Character = {
  ...ABOMINABLE_SNOWMAN,
  // (A figure in a match goes by its boss's roster id: boss-kits.test.ts. The map's figure keeps its own.)
  id: "abominable-snowman",
  // (Drawn in a match as a boss is: the page draws no ground shadow under it. sprite.ts `boss`.)
  boss: true,
  anims: { idle, entrance, thinking, move, capture, hurt, check, smug, rattled, defeat, victory, throw: throwBall, roar },
};

/** The part of him a portrait shows (his earmuffs, face and shoulders), in frame pixels. */
export const ABOMINABLE_SNOWMAN_PORTRAIT = { x: 14, y: 4, w: 36, h: 36 } as const;

// ---- His attack on a king (his kit's `kingAttack`: the God King's save, his mate, the loss screen). His own poses on the shared beats
// (KING_ATTACK), nothing redrawn: he rears up roaring as he does when he spots you, then hurls ten big snowballs, one a beat, at the
// king's head and then lower by turns (the board bursts each on the king's square: effects.ts `bigSnowItem`), and
// beats his chest as he sinks back. The king to our right, where he faces; the board mirrors him when the king is on his left.

/** Where he stands from the king: frame pixels to a square (the minions' 34: he is half again their height), and squares off. */
export const ABOMINABLE_SNOWMAN_ATTACK_PER_SQUARE = 34;
export const ABOMINABLE_SNOWMAN_ATTACK_STAND = 1.3;
/** Room on the right for a snowball's flight to the king. */
const A_REACH = 26;
/** The middle of a snowball on the king: a little past the king's middle, at its head or lower. */
const A_KING_X = FX + Math.round(ABOMINABLE_SNOWMAN_ATTACK_STAND * ABOMINABLE_SNOWMAN_ATTACK_PER_SQUARE) + 2;
const A_KING_Y = (i: number) => FY - (i % 2 ? 12 : 22);
/** His throwing hand (on our right) raised over his head with a snowball, and thrown out toward the king. */
const WIND: Hand = [3, -15];
const THROW: Hand = [10, -4];
/** Where the snowball sits in his raised hand, and where it leaves his thrown hand. */
const A_HELD: readonly [number, number] = [FX + 16 + WIND[0], FY - 27 + WIND[1] - 7];
const A_LET_GO: readonly [number, number] = [FX + 16 + THROW[0] + 3, FY - 27 + THROW[1] - 4];

/** A big snowball, seven pixels across, lit from the top left, in his own fur's whites and outline. */
function snowball(x: number, y: number): Speck[] {
  const rows = [".kkkkk.", "kWWwwsk", "kWwwwsk", "kwwwssk", "kwwssSk", "ksssSSk", ".kkkkk."];
  return rows.flatMap((row, dy) => [...row].flatMap((k, dx): Speck[] => (k === "." ? [] : [[x - 3 + dx, y - 3 + dy, k]])));
}
/** The snowball halfway from his hand to the king, a little above its line. */
const flying = (i: number): Speck[] => snowball(Math.round((A_LET_GO[0] + A_KING_X) / 2), Math.round((A_LET_GO[1] + A_KING_Y(i)) / 2) - 4);
const a =
  (p: Pose, specks?: Speck[], pal: Readonly<Record<string, string>> = DARK.none): Timed =>
  (ms) =>
    frame(p, ms, { pal, ...(specks?.length ? { specks } : {}) }, true);

const kingAttack: Anim = attackOnBeats({
  arrive: [
    a({ left: [-6, 15], right: [6, 15], blink: true }),
    a({ rise: 1, mouth: "roar", left: [-6, -5], right: [6, -5] }, undefined, DARK.odd),
    a(UP, undefined, DARK.even),
  ],
  settle: a({ rise: 1, mouth: "grin", left: [-4, 16], right: WIND }, snowball(...A_HELD)),
  beat: (i) => [
    [a({ eyes: "wide", mouth: "roar", left: [-5, 14], right: THROW }, snowball(A_KING_X, A_KING_Y(i)), i % 2 ? DARK.odd : DARK.even), 0.35],
    [a({ mouth: "grin", left: [-4, 16], right: [6, 12] }, undefined, i % 2 ? DARK.even : DARK.odd), 0.3],
    [i < 9 ? a({ rise: 1, mouth: "grin", left: [-4, 16], right: WIND }, snowball(...A_HELD)) : a({ mouth: "grin" }), 0.35],
  ],
  done: a({ ...GRIN, left: [11, 3], right: [-11, 3] }),
  leave: [a({ mouth: "grin", left: [-6, -5], right: [-11, 3] }), a({ sit: 2, blink: true, mouth: "grin", left: [-5, 16], right: [5, 16] }, undefined, DARK.odd), a({ sit: 4, blink: true, left: [-5, 10], right: [5, 10] }, undefined, DARK.all)],
});

/**
 * The Abominable Snowman for his attack on a king: the same drawing, parts and palette, in a frame `A_REACH` wider on the right (his
 * snowballs' flight). Its `idle`, one still, is for the preview.
 */
export const ABOMINABLE_SNOWMAN_ATTACK: Character = {
  ...ABOMINABLE_SNOWMAN_BOSS,
  id: "abominable-snowman-attack",
  name: "Abominable Snowman (his attack)",
  w: W + A_REACH,
  anims: { idle: lazyAnim(() => ({ loop: true, frames: [a({})(1000)] })), kingAttack },
};
