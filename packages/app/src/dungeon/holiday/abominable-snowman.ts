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
 *
 * Nothing here runs each frame. The canvases are painted the first time an animation is read (`lazyAnim`), a canvas with the
 * same pixels is one part however many frames use it, and the lights blink by a frame's palette (`pal`), not by new pictures.
 * A game screen doesn't run this file at all: his frames are baked to one picture, `abominable-snowman.png` beside this file
 * (`scripts/bake-dungeon-snowman.ts`, as the town's sidekicks are), which a screen loads once as the dungeon opens and then only
 * picks frames from. `abominable-snowman-sheet.ts` says where each frame is.
 */
import { canvas, ellipse, inEllipse, roundLight, shade, toGrid, type Canvas } from "../../characters/paint.ts";
import { lazyAnim, type Anim, type Character, type Frame, type Layer, type Part } from "../../characters/sprite.ts";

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
const DARK = {
  odd: { "1": "#8a2f2a", "3": "#2a6e38" },
  even: { "2": "#8a6f1e", "4": "#2a568a" },
  none: {},
} as const;

interface Pose {
  /** His body and head rise this many pixels (a breath is 1; his feet stay). */
  rise?: number;
  blink?: boolean;
  mouth?: "smile" | "roar" | "grin";
  /** Each hand, from his shoulder: [right of it, below it], in pixels. Hanging is about [-3, 19] (our left) and [3, 19]. */
  left?: readonly [number, number];
  right?: readonly [number, number];
  /** A step: 1 lifts his right foot (on our left), 2 his left. */
  step?: 1 | 2;
}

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
    if (y >= 0 && y < H && x >= 0 && x < W && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) cv[y]![x] = k;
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

function draw(p: Pose): Canvas[] {
  const up = p.rise ?? 0;
  const by = FY - 20 - up; // his body's middle
  const hx = FX + 1;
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
  shade(body, inEllipse(FX, by, 17.4, 17), FUR, roundLight(FX, by, 17.4, 17, 0.1));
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
  const fx = hx + 2;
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
      head[fy + 4]![tx] = "W";
      head[fy + 3]![tx] = "W";
    }
  } else {
    // The underbite: his lower lip's line, a fang standing up from each end of it.
    const wide = p.mouth === "grin" ? 4 : 3;
    for (let x = fx - wide; x <= fx + wide; x++) head[fy + (Math.abs(x - fx) === wide ? 3 : 4)]![x] = "c";
    for (const tx of [fx - wide + 1, fx + wide - 1]) {
      head[fy + 3]![tx] = "W";
      head[fy + 2]![tx] = "W";
    }
  }

  // The earmuffs: a red band over his head, a round pad on each side.
  const muffs = canvas(W, H);
  for (let x = -11; x <= 11; x++) {
    const y = Math.round(hy - 10.6 * Math.sqrt(Math.max(0, 1 - (x / 12.6) ** 2)) - 1);
    muffs[y]![hx + x] = x < -3 ? "R" : x > 6 ? "D" : "r";
    muffs[y + 1]![hx + x] = x > 4 ? "D" : "r";
  }
  for (const [mx, lightSide] of [[hx - 12, true], [hx + 12, false]] as const) {
    ellipse(muffs, mx, hy + 0.5, 3.2, 4.6, "r");
    for (let y = -3; y <= 3; y++) muffs[hy + y]![mx + (lightSide ? -2 : 1)] = lightSide ? "R" : "D";
  }

  // His arms, in front: fur from each shoulder to a blue hand.
  const arms = canvas(W, H);
  const l = p.left ?? [-3, 19];
  const r = p.right ?? [3, 19];
  for (const [sx, [ox, oy], side] of [[FX - 16, l, -1], [FX + 16, r, 1]] as const) {
    const sy = by - 7;
    const ex = sx + ox;
    const ey = sy + oy;
    limb(arms, sx, sy, ex, ey, 4.8, 4.2);
    const raised = oy < 0;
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
  return [feet, body, head, muffs, arms];
}

const PARTS: Record<string, Part> = {};
const byPixels = new Map<string, string>();

/** A frame of canvases, back to front. A canvas drawn before (the same pixels) is the same part. */
function frame(p: Pose, ms: number, extra: Partial<Frame> = {}): Frame {
  const layers: Layer[] = draw(p).map((cv) => {
    const grid = toGrid(cv);
    const key = grid.join("\n");
    let name = byPixels.get(key);
    if (!name) {
      name = `p${byPixels.size}`;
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
