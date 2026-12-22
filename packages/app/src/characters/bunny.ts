/**
 * The Bunny: a champion (champions.ts), an ordinary friendly rabbit on his hind legs with tall ears, a round tail, a bow at his neck and
 * a woven basket of colored eggs on one arm. Drawn facing front, light from the top left, in the God King's frame (god-king.ts:
 * 60 x 60, his feet at the bottom center).
 *
 * Only the God King's timing is his (`likeKing`: the frames' times and cues); every move is his own (Eric, Dec 21: "he picks them up and
 * throws them. He does everything with the eggs in the basket"). A pose is a set of joints (`Pose`), so his arms, legs, ears and basket
 * go anywhere. His fur is white, or black in the `black` look and every chroma's secondary colors; a chroma colors his accents (inside the ears,
 * nose, pads, bow, the basket's cloth and ribbon) and his eggs.
 */
import { CHROMAS } from "@chessroyale/core";
import { canvas, ellipse, shade, toGrid } from "./paint.ts";
import { lazyAnim, lazyTable, lieDown, type Anim, type Character, type Frame, type Grid, type Layer, type Part, type Speck } from "./sprite.ts";
import { GOD_KING, GOD_KING_BOX, type GodKingAnim, type KingBeat } from "./god-king.ts";
import { chromaLook, chromaLooks } from "./champion-chromas.ts";
import { likeKing } from "./champion-frames.ts";

export const BUNNY_PALETTE = {
  k: "#120d16", // outline
  a: "#ffffff", // fur, light to dark (the black look swaps these, and n, r)
  b: "#f0ecf2",
  c: "#cfc8dc",
  d: "#a198b6",
  n: "#ffffff", // his muzzle and belly
  r: "#e2dce8", // round his eyes
  i: "#ffd3de", // accents, light to dark: inside his ears, nose, pads, bow, the basket's cloth and ribbon
  I: "#f79ab4",
  j: "#dc6c8c",
  J: "#a8456a",
  o: "#33202c", // eyes, and their light
  O: "#ffffff",
  x: "#8d7488", // mouth
  l: "#edc483", // the basket's straw
  L: "#c78f4c",
  m: "#935e2c",
  M: "#5f3a1c",
  // The eggs: each light, itself, dark and its pattern.
  1: "#c4ecff", 2: "#6cc3f2", 3: "#3a86c4", 4: "#ffffff",
  5: "#fff3b0", 6: "#ffd84f", 7: "#d99a25", 8: "#f0708f",
  g: "#d3f7b5", G: "#86d863", h: "#479a3f", H: "#fff3b0",
  y: "#e7d2ff", Y: "#b48aec", z: "#7a52b8", Z: "#ffd84f",
  f: "#ffffff", // the air behind a throw, a yolk's glint, shell
  F: "#ffe08a",
  w: "#d9d2e2", // dust
  W: "#a79fb5",
  s: "#0a0a10", // ground shadow
} as const;

/** Black fur, his muzzle, belly and the rings round his eyes gray so his face still reads. */
export const BUNNY_BLACK = { a: "#5f5c72", b: "#3e3c4c", c: "#2a2836", d: "#1b1924", n: "#8a869e", r: "#a5a1b8", x: "#2a2632", O: "#ffffff" } as const;

type Pt = readonly [number, number];
const { x: OX, y: OY, size: SIZE } = GOD_KING_BOX;
/** A direction from an angle in degrees: 0 up, 90 to the right, -90 to the left, 180 down. */
const way = (deg: number): Pt => [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];
const round = Math.round;
/** Deterministic noise (no trig, so every browser draws the same pixels). */
function hash(a: number, b: number): number {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** A grid turned any angle about its middle, on a square big enough for it, pixel for pixel. */
function spun(grid: Grid, deg: number): { grid: Grid; r: number } {
  const [w, h] = [grid[0]!.length, grid.length];
  const r = Math.ceil(Math.hypot(w, h) / 2);
  const [sx, sy] = [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
  const cv = canvas(2 * r + 1, 2 * r + 1);
  for (let y = 0; y <= 2 * r; y++)
    for (let x = 0; x <= 2 * r; x++) {
      const [dx, dy] = [x - r, y - r];
      cv[y]![x] = grid[round(-dx * sx + dy * sy + (h - 1) / 2)]?.[round(dx * sy + dy * sx + (w - 1) / 2)] ?? ".";
    }
  return { grid: toGrid(cv), r };
}

// ---- Parts.

/** An ear, its foot at (24, 34) of its canvas, going `from` one angle at the foot `to` another at its tip; the accent inside it. */
const EAR = { w: 49, h: 60, x: 24, y: 34, long: 19 } as const;
function paintEar(from: number, to: number): Part {
  const cv = canvas(EAR.w, EAR.h);
  const spine: (readonly [x: number, y: number, half: number, t: number, nx: number, ny: number])[] = [];
  let [x, y] = [EAR.x + 0.5, EAR.y + 0.5];
  for (let i = 0; i <= 46; i++) {
    const t = i / 46;
    const [ux, uy] = way(from + (to - from) * t);
    spine.push([x, y, 4.7 * Math.min(1, 0.62 + 1.1 * t) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.6) / 0.42) ** 2.4)), t, -uy, ux]);
    x += (ux * EAR.long) / 46;
    y += (uy * EAR.long) / 46;
  }
  for (let Y = 0; Y < EAR.h; Y++)
    for (let X = 0; X < EAR.w; X++) {
      let best = { d: 9, t: 0, dx: 0, dy: 0, u: 0 };
      for (const [sx, sy, half, t, nx, ny] of spine) {
        if (half < 0.4) continue;
        const [dx, dy] = [(X + 0.5 - sx) / half, (Y + 0.5 - sy) / half];
        const d = dx * dx + dy * dy;
        if (d < best.d) best = { d, t, dx, dy, u: dx * nx + dy * ny };
      }
      if (best.d > 1) continue;
      const light = 0.62 - 0.36 * best.dx - 0.2 * best.dy;
      cv[Y]![X] = Math.abs(best.u) < 0.62 && best.t > 0.1 && best.t < 0.9 ? (best.u * (best.dx < 0 === best.u < 0 ? 1 : -1) < -0.3 ? "j" : best.t < 0.24 ? "j" : best.t > 0.45 && light > 0.62 ? "i" : "I") : "dcbaa"[Math.max(0, Math.min(4, Math.floor(light * 5)))]!;
    }
  return { grid: toGrid(cv) };
}

type Eyes = "open" | "down" | "shut" | "wide" | "hurt";
/** Each eye's pixels from its top left, the left one's (the right one's the same, but the hurt pair's mirrored). */
const EYE: Record<Eyes, readonly string[]> = {
  open: [".rrr.", "rOoor", "roooo", "roooo", "rooor", ".rrr."],
  wide: [".ooo.", "oOOoo", "oOOoo", "ooooo", "ooooo", ".ooo."],
  down: [".rrr.", "rrrrr", "rrrrr", "roOor", "roooo", ".ooo."],
  shut: [".....", ".....", "rrrrr", "o...o", ".ooo.", "....."],
  hurt: [".....", "oo...", "..oo.", "...oo", "..oo.", "oo..."],
};
const HEAD = { w: 27, h: 22 } as const;
const paintHead = (eyes: Eyes, sad: boolean): Part => {
  const cv = canvas(HEAD.w, HEAD.h);
  const inside = (x: number, y: number) => ((x + 0.5 - 13.5) / 11.4) ** 2 + ((y + 0.5 - 10) / 10) ** 2 <= 1 || ((x + 0.5 - 13.5) / 13) ** 2 + ((y + 0.5 - 14) / 7.6) ** 2 <= 1;
  shade(cv, inside, "dccbbbaaa", (x, y) => 1.08 - 0.024 * x - 0.031 * y);
  // The muzzle, two soft cheeks.
  for (let y = 12; y < 20; y++)
    for (let x = 6; x < 21; x++) if (((x + 0.5 - 10.6) / 4.2) ** 2 + ((y + 0.5 - 15.8) / 3.5) ** 2 <= 1 || ((x + 0.5 - 16.4) / 4.2) ** 2 + ((y + 0.5 - 15.8) / 3.5) ** 2 <= 1) cv[y]![x] = "n";
  const put = (rows: readonly string[], X: number, Y: number, flip = false) => rows.forEach((row, y) => (flip ? [...row].reverse() : [...row]).forEach((k, x) => k !== "." && (cv[Y + y]![X + x] = k)));
  put(EYE[eyes], 4, 6);
  put(EYE[eyes], 18, 6, eyes === "hurt");
  put(["iIIIj", ".IIj.", "..j.."], 11, 12);
  put(sad ? ["..x..", ".xxx.", "x...x"] : ["..x..", "x.x.x", ".x.x."], 11, 15);
  return { grid: toGrid(cv) };
};

/** His trunk, his shoulders `lean` pixels to a side of his hips: a pear, his belly paler; `squash` rows shorter when he sits low. */
const TRUNK_PAD = 7;
const paintTrunk = (lean: number, squash: number): Part => {
  const half = [6, 7.2, 8, 8.6, 9, 9.4, 9.8, 10.2, 10.6, 11, 11.3, 11.6, 11.8, 12, 12, 11.8, 11.4, 10.8, 9.8, 8.4, 6.2];
  half.splice(6, squash);
  const cv = canvas(24 + 2 * TRUNK_PAD, half.length);
  half.forEach((h, y) => {
    const x0 = TRUNK_PAD + round(lean * Math.max(0, 1 - y / 15));
    for (let x = 0; x < 24; x++) {
      if (Math.abs(x + 0.5 - 12) > h) continue;
      const belly = ((x + 0.5 - 12.4) / 6.8) ** 2 + ((y + 0.5 - 12 + squash) / (8 - squash / 2)) ** 2;
      cv[y]![x0 + x] = belly <= 0.86 ? "n" : belly <= 1.12 ? "c" : "ddcbbba"[Math.max(0, Math.min(6, Math.floor((1.02 - 0.036 * x - 0.014 * y) * 7)))]!;
    }
  });
  return { grid: toGrid(cv) };
};

/** A run of capsules from joint to joint, lit from the top left. */
interface Bone {
  a: Pt;
  b: Pt;
  r0: number;
  r1: number;
}
function paintBones(bones: readonly Bone[]): { part: Part; x: number; y: number } {
  const xs = bones.flatMap((o) => [o.a[0], o.b[0]]);
  const ys = bones.flatMap((o) => [o.a[1], o.b[1]]);
  const x0 = Math.floor(Math.min(...xs) - 8);
  const y0 = Math.floor(Math.min(...ys) - 8);
  const cv = canvas(Math.ceil(Math.max(...xs) + 8) - x0 + 1, Math.ceil(Math.max(...ys) + 8) - y0 + 1);
  for (const { a, b, r0, r1 } of bones) {
    const [bx, by] = [b[0] - a[0], b[1] - a[1]];
    const l2 = bx * bx + by * by || 1;
    for (let y = 0; y < cv.length; y++)
      for (let x = 0; x < cv[0]!.length; x++) {
        const [px, py] = [x0 + x - a[0], y0 + y - a[1]];
        const t = Math.max(0, Math.min(1, (px * bx + py * by) / l2));
        const [dx, dy] = [px - t * bx, py - t * by];
        const r = r0 + (r1 - r0) * t;
        if (dx * dx + dy * dy > r * r) continue;
        cv[y]![x] = "dcbba"[Math.max(0, Math.min(4, Math.floor((0.62 - (0.36 * dx) / r - (0.34 * dy) / r) * 5)))]!;
      }
  }
  return { part: { grid: toGrid(cv) }, x: x0, y: y0 };
}

const paw: Part = { grid: [".abb..", "abbbbc", "abbbbc", "bbcbcc", ".cdcd."] };
/** An open paw, its pads showing: he has just let go. */
const open: Part = { grid: [".ab.ab.", "abIbIbc", "aIbbbIc", "abjIIbc", ".bIIjc.", "..bcc.."] };
/** A long hind foot from the front, its toes a little to the left. */
const foot: Part = { grid: ["....abbbb..", "..aabbbbbb.", ".aabbbbbbbc", "aabbbbbbbbc", "abbdbbdbbcc", ".cccdcccdd."] };
/** The same in the air, its sole and pads to us. */
const sole: Part = { grid: ["..aabb..", ".aIbbIc.", "abIiIbIc", "abbIIbbc", "aIiIIIjc", "aIIIIIjc", "aIIIIjjc", ".bIIIjc.", ".bbbbcc.", "..bccd.."] };
const tail: Part = { grid: ["...abb...", ".aaabbb..", "aaaabbbb.", "aaabbbbbc", "aabbbbbcc", "abbbbbccd", ".bbbcccd.", "..cccdd.."] };
const bow: Part = {
  grid: [".iII.......IIj.", "iIIIIj...jIIIIj", "iIIIjjIIIjjIIIj", "iIIjJiIIjJjjIIj", "iIIIjIIIjjjIIIj", "jIIIIjJjJjIIIIj", ".jIIjIj.IjjIjJ.", "..jj.Ij.Ij.JJ..", "....Ij...Ij....", "....jJ...jJ...."],
};
const shadow = (): Part => {
  const cv = canvas(34, 3);
  ellipse(cv, 17, 1.5, 17, 1.5, "s");
  return { grid: toGrid(cv), outline: false };
};

// ---- His eggs and the basket.

export type EggKind = 0 | 1 | 2 | 3;
/** Each egg's keys (light, itself, dark, its pattern) and where the pattern goes. */
const EGGS: readonly { keys: string; on: (x: number, y: number) => boolean }[] = [
  { keys: "1234", on: (_, y) => y === 3 || y === 6 },
  { keys: "5678", on: (x, y) => (x * 2 + y * 3) % 7 === 1 && y > 0 && y < 8 },
  { keys: "gGhH", on: (x, y) => y === 4 + (x % 2) || y === 7 },
  { keys: "yYzZ", on: (x, y) => y === 4 || ((y === 2 || y === 6) && x % 2 === 1) },
];
const EGG_HALF = [1.5, 2.5, 3, 3.5, 3.5, 3.5, 3.5, 3, 2];
export const eggGrid = (kind: EggKind): Grid => {
  const { keys, on } = EGGS[kind]!;
  return EGG_HALF.map((h, y) =>
    Array.from({ length: 7 }, (_, x) => {
      if (Math.abs(x - 3) > h - 0.2) return ".";
      if (on(x, y)) return keys[3]!;
      const light = 0.95 - 0.09 * x - 0.055 * y;
      return light > 0.66 ? keys[0]! : light > 0.28 ? keys[1]! : keys[2]!;
    }).join(""),
  );
};
/** A broken egg on the ground: its lower half, jagged. */
export const shellGrid = (kind: EggKind): Grid => {
  const [a, b, c, p] = EGGS[kind]!.keys;
  return [`${a}.${b}.${b}.${c}`, `${a}${b}${b}${b}${b}${c}${c}`, `${p}${p}${p}${p}${p}${p}${p}`, `.${b}${b}${b}${c}${c}.`];
};

/** The basket: a rim, woven sides narrowing down, the accent's scalloped cloth over its edge and a ribbon round it. */
const BASKET: Grid = lazyTable(() => {
  const cv = canvas(19, 12);
  for (let y = 0; y < 12; y++) {
    const half = y < 2 ? 9.5 : 9 - (y - 2) * 0.24;
    for (let x = 0; x < 19; x++) {
      if (Math.abs(x - 9) > half) continue;
      const lit = x < 5 ? 0 : x < 13 ? 1 : 2;
      const over = (Math.floor(x / 2) + Math.floor(y / 2)) % 2;
      cv[y]![x] = y < 1 ? "llL"[lit]! : over ? "lLm"[lit]! : "LmM"[lit]!;
      // The cloth's edge, in scallops, and the ribbon.
      if (y >= 1 && y <= 3 && !(y === 3 && x % 4 === 0)) cv[y]![x] = y === 3 ? "j" : x < 6 ? "i" : x < 14 ? "I" : "j";
      if (y === 7 || y === 8) cv[y]![x] = y === 7 ? (x < 6 ? "i" : "I") : x < 14 ? "I" : "j";
    }
  }
  return toGrid(cv);
});
const HANDLE: Grid = lazyTable(() => {
  const cv = canvas(19, 15);
  for (let y = 0; y < 15; y++)
    for (let x = 0; x < 19; x++) {
      const d = Math.hypot((x - 9) / 9.4, (y - 14) / 14);
      if (d <= 1.02 && d > 0.8) cv[y]![x] = (x + y) % 3 ? (x < 9 ? "l" : "L") : "m";
    }
  return toGrid(cv);
});
/** Where the eggs lie in it, back to front, from its rim's middle. */
const HEAP: readonly (readonly [x: number, y: number, deg: number, kind: EggKind])[] = [[0, -5, 8, 3], [-5.5, -2, -24, 0], [5.5, -2, 22, 2], [0, -1, -6, 1]];

const PARTS: Record<string, Part> = {};
const made = new Map<string, { x: number; y: number }>();
/** A part painted the first time a frame draws it, and where its top left goes. */
function part(name: string, paint: () => { part: Part; x?: number; y?: number }): { part: string; x: number; y: number } {
  let at = made.get(name);
  if (!at) {
    const p = paint();
    PARTS[name] = p.part;
    made.set(name, (at = { x: p.x ?? 0, y: p.y ?? 0 }));
  }
  return { part: name, ...at };
}
const plain = (name: string, p: Part): string => part(name, () => ({ part: p })).part;
const at = (name: string, x: number, y: number, extra: Partial<Layer> = {}): Layer => ({ part: name, x: OX + round(x), y: OY + round(y), ...extra });
/** A grid turned `deg`, its middle at (x, y). */
function turnedAt(name: string, grid: () => Grid, [x, y]: Pt, deg: number): Layer {
  const a = ((round(deg / 6) * 6) % 360 + 360) % 360;
  const m = part(`${name}:${a}`, () => {
    const s = spun(grid(), a);
    return { part: { grid: s.grid }, x: -s.r, y: -s.r };
  });
  return at(m.part, round(x) + m.x, round(y) + m.y);
}
const egg = (kind: EggKind, p: Pt, deg = 0): Layer => turnedAt(`egg${kind}`, () => eggGrid(kind), p, deg);
const shell = (kind: EggKind, p: Pt, deg = 0): Layer => turnedAt(`shell${kind}`, () => shellGrid(kind), p, deg);

interface Basket {
  /** Its rim's middle, moving with his shoulders. */
  at: Pt;
  deg?: number;
  /** How many eggs are in it (of 4). */
  eggs?: number;
  /** Its handle folded down out of sight. */
  bare?: boolean;
}
function basketLayers({ at: [x, y], deg = 0, eggs = 4, bare }: Basket): Layer[] {
  const [ux, uy] = way(deg);
  // (dx along its rim, dy down from it.)
  const by = (dx: number, dy: number): Pt => [x - uy * dx - ux * dy, y + ux * dx - uy * dy];
  return [
    ...(bare ? [] : [turnedAt("handle", () => HANDLE, by(0, -7), deg)]),
    ...HEAP.slice(HEAP.length - eggs).map(([dx, dy, a, kind]) => egg(kind, by(dx, dy), deg + a)),
    turnedAt("basket", () => BASKET, by(0, 5.5), deg),
  ];
}

// ---- Poses.

type Limb = readonly [joint: Pt, end: Pt];
/** Each ear's angle at its foot and at its tip: his right one (on our left), then his left. */
type Ears = readonly [number, number, number, number];
const EARS = {
  up: [-10, -4, 10, 4],
  twitch: [-26, -2, 10, 4],
  twitchL: [-10, -4, 24, 40],
  perk: [-5, -7, 5, 7],
  back: [-52, -92, 52, 92],
  droop: [-42, -168, 42, 168],
  one: [-10, -4, 38, 150],
  streamL: [28, 62, 40, 70],
  fly: [-62, -82, 62, 82],
  flap: [-88, -128, 88, 128],
} as const satisfies Record<string, Ears>;
interface Pose {
  /** His body's move from standing tall: sideways and down. His feet stay where they're put. */
  x?: number;
  y?: number;
  /** His shoulders and head, sideways from his hips. */
  lean?: number;
  /** His head's own nod. */
  nod?: Pt;
  /** Elbow and hand, moving with his shoulders: `R` his right (on our left), which throws. */
  armR: Limb;
  armL: Limb;
  /** The egg in his right paw; `open`: it has just left. */
  egg?: EggKind;
  open?: boolean;
  /** Knee and foot, on the ground's own place. */
  legR: Limb;
  legL: Limb;
  /** His trunk drawn in as he settles, so his feet still show under it. */
  settled?: boolean;
  /** Down low: his legs before his trunk. */
  squat?: boolean;
  /** Feet off the ground, their soles showing. */
  air?: "R" | "L" | "both";
  ears?: Ears;
  eyes?: Eyes;
  sad?: boolean;
  basket?: Basket | null;
  /** The basket before all of him: his shield. */
  shield?: boolean;
  /** Eggs broken over him: spots of their colors, more at each level (of 3). */
  mess?: number;
  hit?: boolean;
}

const SHOULDER_R: Pt = [22, 37];
const SHOULDER_L: Pt = [38, 37];
const HIP_R: Pt = [25, 48];
const HIP_L: Pt = [35, 48];
/** Where the eggs' colors run on him, at each level: his brow, an ear and his shoulder, then his chest and cheek, then his belly and arms. */
const MESS: readonly (readonly (readonly [x: number, y: number, k: string])[])[] = [
  [[22, 15], [23, 15], [24, 15], [23, 16], [24, 16], [23, 17], [40, 38], [41, 38], [41, 39], [41, 40]].map(([x, y]) => [x!, y!, "2"] as const),
  [[37, 26], [38, 26], [38, 27], [39, 27], [38, 28], [25, 43], [26, 43], [27, 43], [26, 44], [27, 44], [26, 45], [26, 46]].map(([x, y]) => [x!, y!, "6"] as const),
  [[33, 47], [34, 47], [35, 47], [34, 48], [35, 48], [34, 49], [20, 26], [21, 26], [21, 27], [32, 13], [33, 13], [33, 14]].map(([x, y]) => [x!, y!, "Y"] as const),
];

const keyOf = (l: Limb) => l.flat().map((n) => round(n * 2) / 2).join(",");
/** The lowest a paw goes (the ground), and a basket's rim. */
const LOW = 55;
const RIM = 47;
/** Where a pose's right paw is, in his drawing space. */
const handAt = (p: Pose): Pt => [p.armR[1][0] + (p.x ?? 0) + (p.lean ?? 0), Math.min(LOW, p.armR[1][1] + (p.y ?? 0))];

function figure(p: Pose): { layers: Layer[]; specks: Speck[] } {
  const x = p.x ?? 0;
  const y = p.y ?? 0;
  const sx = x + (p.lean ?? 0);
  const [nx, ny] = p.nod ?? [0, 0];
  const squash = Math.max(0, Math.ceil(y) - (p.settled ? 1 : 6));
  const limb = (name: string, root: Pt, l: Limb, dx: number, dy: number, bones: (root: Pt, l: Limb) => Bone[]): Layer => {
    const m = part(`${name}:${keyOf([root, root])}:${keyOf(l)}`, () => paintBones(bones(root, l)));
    return at(m.part, m.x + dx, m.y + dy);
  };
  const arm = (root: Pt, [e, h]: Limb): Bone[] => [{ a: root, b: e, r0: 4, r1: 3.4 }, { a: e, b: h, r0: 3.4, r1: 2.8 }];
  const leg = (root: Pt, [k, f]: Limb): Bone[] => [{ a: k, b: [f[0], f[1] - 2.5], r0: 3.6, r1: 3 }, { a: root, b: k, r0: 5.6, r1: 5 }];
  const footAt = (side: "R" | "L", [, f]: Limb): Layer =>
    p.air === "both" || p.air === side ? at(plain("sole", sole), f[0] - 4, f[1] - 4, side === "L" ? { flipX: true } : {}) : at(plain("foot", foot), side === "R" ? f[0] - 7 : f[0] - 3, f[1] - 4, side === "L" ? { flipX: true } : {});
  const legs = [limb("legL", [HIP_L[0] + x, Math.min(51, HIP_L[1] + y)], p.legL, 0, 0, leg), footAt("L", p.legL), limb("legR", [HIP_R[0] + x, Math.min(51, HIP_R[1] + y)], p.legR, 0, 0, leg), footAt("R", p.legR)];
  const ears = p.ears ?? EARS.up;
  const ear = (foot: Pt, from: number, to: number) => at(part(`ear:${from}:${to}`, () => ({ part: paintEar(from, to) })).part, foot[0] - EAR.x + sx + nx, foot[1] - EAR.y + y + ny);
  const [hx, hy] = handAt(p);
  const [lx, ly] = [p.armL[1][0] + sx, Math.min(LOW, p.armL[1][1] + y)];
  const basket = p.basket ? basketLayers({ ...p.basket, at: [p.basket.at[0] + sx, Math.min(RIM, p.basket.at[1] + y)] }) : [];
  // (His fingers over the egg he holds.)
  const right = [limb("armR", SHOULDER_R, [p.armR[0], [p.armR[1][0], hy - y]], sx, y, arm), ...(p.egg === undefined ? [] : [egg(p.egg, [hx - 1, hy - 5], -12)]), p.open ? at(plain("open", open), hx - 3, hy - 3) : at(plain("paw", paw), hx - 3, hy - 2)];
  const left = [limb("armL", SHOULDER_L, [p.armL[0], [p.armL[1][0], ly - y]], sx, y, arm)];
  const leftPaw = at(plain("paw", paw), lx - 3, ly - 2, { flipX: true });
  const layers: Layer[] = [
    at(part("shadow", () => ({ part: shadow() })).part, 13, SIZE - 2),
    at(plain("tail", tail), 11 + x, Math.min(50, 45 + y)),
    ear([24, 16], ears[0], ears[1]),
    ear([36, 16], ears[2], ears[3]),
    ...(p.squat ? [] : legs),
    at(part(`trunk:${p.lean ?? 0}:${squash}`, () => ({ part: paintTrunk(p.lean ?? 0, squash) })).part, 18 - TRUNK_PAD + x, 32 + y),
    ...(p.squat ? legs : []),
    ...(p.shield ? [] : [...left, ...basket, leftPaw]),
    at(part(`head:${p.eyes ?? "open"}:${p.sad ? 1 : 0}`, () => ({ part: paintHead(p.eyes ?? "open", !!p.sad) })).part, 17 + sx + nx, 12 + y + ny),
    at(plain("bow", bow), 23 + sx, 33 + y),
    ...(p.shield ? [...left, ...basket, leftPaw] : []),
    ...right,
  ];
  const specks: Speck[] = [];
  for (const spots of MESS.slice(0, p.mess ?? 0)) for (const [X, Y, k] of spots) specks.push([OX + X + round(Y < 32 ? sx + nx : x), OY + Y + round(Y < 32 ? y + ny : y), k]);
  return { layers, specks };
}

// ---- What flies about him, as specks.

const speck = (x: number, y: number, k: string): Speck => [OX + round(x), OY + round(y), k];
/** An egg burst: a splat of its color `r` wide with drops round it and a few bits of shell; `fade` (0 to 1) breaks it up as it runs down. */
function splat([cx, cy]: Pt, r: number, kind: EggKind, seed: number, fade = 0): Speck[] {
  const [a, b, c, p] = EGGS[kind]!.keys as unknown as [string, string, string, string];
  const out: Speck[] = [];
  // A round middle, lobes round its edge, and two runs down.
  const blobs = [[0, 0, r * 0.74], ...Array.from({ length: 7 }, (_, j) => {
    const [ux, uy] = way(j * 51 + 25 * hash(seed, j));
    const d = r * (0.6 + 0.2 * hash(seed + 1, j));
    return [ux * d, uy * d, r * (0.24 + 0.16 * hash(seed + 2, j))];
  })] as [number, number, number][];
  for (const [x, long] of [[-0.35, 1], [0.4, 0.7]] as const) for (let y = 0; y < r * (0.9 + 0.9 * fade * long); y++) blobs.push([x * r, y, Math.max(1, r * 0.17)]);
  for (let y = -r - 2; y <= 2 * r + 2; y++)
    for (let x = -r - 2; x <= r + 2; x++) {
      const depth = Math.max(...blobs.map(([bx, by, br]) => br - Math.hypot(x - bx, y - by)));
      if (depth < 0 || (fade > 0.5 && (x + y) % 2) || (fade > 0.8 && y % 2)) continue;
      out.push(speck(cx + x, cy + y, depth < 1 ? c : x + y < -r * 0.35 && depth < r * 0.55 && depth > 1.4 ? a : b));
    }
  for (let j = 0; j < 9; j++) {
    const [ux, uy] = way(j * 40 + 30 * hash(seed + 3, j));
    const d = r * (1.15 + 0.5 * hash(seed + 4, j)) * (1 + 0.2 * fade);
    const [X, Y] = [cx + ux * d, cy + uy * d + 4 * fade];
    out.push(speck(X, Y, j % 3 ? b : p), ...(j % 3 ? [] : [speck(X + 1, Y, a)]));
  }
  return out;
}
/** The same about (0, 0), for the board (bunny-fx.tsx). */
export const paintSplat = (r: number, kind: EggKind, seed: number, fade: number): Speck[] => splat([0, 0], r, kind, seed, fade).map(([x, y, k]) => [x - OX, y - OY, k]);
/** Sparkles of an egg's color flying out from a point. */
const sparkle = ([x, y]: Pt, n: number, d: number, seed: number): Speck[] =>
  Array.from({ length: n }, (_, j) => {
    const [ux, uy] = way((j * 360) / n + 30 * hash(seed, j));
    const k = ["f", "2", "6", "G", "Y", "I"][j % 6]!;
    return [0, 1].map((e) => speck(x + ux * (d + e), y + uy * (d + e), e ? k : "f"));
  }).flat();
/** The air behind a throw: thin lines along an arc about `c`, from one angle to another. */
function rush([cx, cy]: Pt, r: number, from: number, to: number): Speck[] {
  const out: Speck[] = [];
  const n = Math.ceil((Math.abs(to - from) * Math.PI * r) / 180);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [ux, uy] = way(from + (to - from) * t);
    for (const [d, start] of [[0, 0], [1, 0.45], [4, 0.3], [7, 0.55]] as const) if (t >= start && (t > 0.5 || i % 2 === 0)) out.push(speck(cx + ux * (r - d), cy + uy * (r - d), t > 0.7 ? "f" : "w"));
  }
  return out;
}
/** Dust to either side of his feet, `t` from 0 (thick) to 1 (gone). */
function dust(t: number, seed: number): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < 8; j++) {
    const side = j % 2 ? 1 : -1;
    const r = (3.6 - (j >> 1) * 0.5) * (1 - 0.5 * t);
    const cx = 30 + side * (14 + (j >> 1) * 3.4 + 5 * t);
    const cy = 58 - r - hash(seed, j) * 3 - 2 * t;
    for (let y = round(cy - r); y <= Math.min(59, cy + r); y++)
      for (let x = round(cx - r); x <= cx + r; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 > r * r || (t > 0.4 && (x + y) % 2)) continue;
        out.push(speck(x, y, x - cx + y - cy < 0 ? "f" : "w"));
      }
  }
  return out;
}

// ---- Frames.

/** A blow landing: he flashes red-white, and everything a chroma's cloth colors with him (stained-glass.ts). */
const FLASH: Record<string, string> = (([a, b, c, d]) => ({ a, b, c, d, n: a, r: "#ffd0c8", i: a, I: b, j: c, J: d, 1: a, 2: b, 3: c, 8: c, g: a, G: b, h: c, Z: c }))(["#ffffff", "#ffe3de", "#ffb3a8", "#e0685c"] as const);
type Drawn = Omit<Frame, "ms" | "cue">;
function draw(p: Pose, extra: readonly Speck[] = [], loose: readonly Layer[] = []): Drawn {
  const { layers, specks } = figure(p);
  // (Nothing flies off under the ground.)
  return { layers: [...layers, ...loose], specks: [...specks, ...extra].filter(([, Y]) => Y < OY + SIZE), pal: p.hit ? FLASH : {} };
}

const HANG: Basket = { at: [48, 45] };
/** How far he settles on his haunches to stand by: his ear tips no higher than the God King's crown, clear of the clock over him. */
const REST = 5;
/** Standing by: his basket on his left arm, his right paw at his side. */
const READY: Pose = {
  y: REST,
  settled: true,
  armR: [[16, 43], [16, 49]],
  armL: [[47, 41], [41, 37]],
  legR: [[22, 53], [21, 57]],
  legL: [[38, 53], [39, 57]],
  basket: HANG,
};
/** On his toes with an egg held high. */
const HIGH: Pose = {
  y: -4,
  armR: [[13, 25], [11, 9]],
  armL: [[48, 40], [43, 35]],
  legR: [[23, 52], [22, 57]],
  legL: [[37, 52], [38, 57]],
  ears: EARS.perk,
  eyes: "wide",
  basket: HANG,
};
/** Wound up like a pitcher: his paw far back, his front foot lifted. */
const WIND: Pose = {
  x: 4,
  y: 0,
  lean: 4,
  armR: [[12, 28], [16, 15]],
  armL: [[45, 40], [38, 39]],
  egg: 1,
  legR: [[14, 47], [9, 50]],
  legL: [[39, 53], [41, 57]],
  air: "R",
  ears: EARS.up,
  basket: { at: [46, 46], deg: 10 },
};
/** Where the God King's bolt leaves, and so the egg (KING_TIP). */
const POINT: Pt = [-18, -4];
/** The throw: a hop off his back foot, his arm flung out to the end. */
const THROW: Pose = {
  x: -7,
  y: -5,
  lean: -5,
  armR: [[11, 25], [0, 10]],
  open: true,
  armL: [[49, 42], [50, 34]],
  legR: [[13, 47], [8, 56]],
  legL: [[43, 47], [52, 49]],
  air: "L",
  ears: EARS.streamL,
  eyes: "wide",
  basket: { at: [54, 41], deg: 24 },
};
/** A flat, fast throw to the side. */
const PITCH: Pose = { ...THROW, y: 1, x: -6, armR: [[10, 33], [-1, 31]], legR: [[13, 51], [9, 57]], legL: [[43, 50], [51, 52]] };
/** Landed low, all four squashed. */
const LANDED: Pose = {
  y: 8,
  squat: true,
  armR: [[14, 42], [11, 48]],
  armL: [[47, 38], [45, 32]],
  legR: [[18, 53], [15, 57]],
  legL: [[42, 53], [45, 57]],
  ears: EARS.fly,
  basket: { at: [51, 39] },
};
/** The basket held before him in both paws. */
const SHIELD: Pose = {
  y: 4,
  armR: [[14, 43], [18, 42]],
  armL: [[46, 43], [42, 42]],
  legR: [[19, 53], [16, 57]],
  legL: [[41, 53], [44, 57]],
  ears: EARS.back,
  shield: true,
  basket: { at: [30, 40] },
};
/** Spent: bent over, his ears hanging, the basket nearly on the ground. */
const SPENT: Pose = {
  y: 5,
  lean: -2,
  nod: [-1, 3],
  armR: [[16, 45], [15, 51]],
  armL: [[47, 43], [46, 47]],
  legR: [[21, 54], [18, 57]],
  legL: [[39, 54], [42, 57]],
  ears: EARS.droop,
  eyes: "hurt",
  sad: true,
  mess: 3,
  basket: { at: [50, 42], deg: 14, eggs: 0 },
};

/** An egg tossed from (x, y) and caught again: `s` from 0 to 1. */
const tossed = (kind: EggKind, [x, y]: Pt, high: number, s: number, drift = 0): Layer => egg(kind, [x + drift * Math.sin(2 * Math.PI * s), y - high * 4 * s * (1 - s)], 360 * s);

/** Standing by: he breathes, an ear twitches, he looks through his basket (and shakes his head over it), and he juggles two eggs. */
function idleFrame(i: number, k: number): Drawn {
  const breath = i >= 3 && i < 9 ? 1 : i >= 15 && i < 21 ? 1 : 0;
  const base: Pose = { ...READY, y: REST + breath, eyes: i === 6 ? "shut" : "open", ears: i === 2 || i === 4 ? EARS.twitch : i === 21 ? EARS.twitchL : EARS.up };
  if (i < 7 || i > 21) return draw(base);
  // His paw in among the eggs, his head shaking a little: this one, no, that one.
  if (i < 12) return draw({ ...base, lean: 1, nod: [[2, 3, 2, 3, 2][i - 7]!, 2], eyes: "down", ears: EARS.one, armR: [[23, 47], [[33, 34, 37, 38, 35][i - 7]!, [43, 42, 43, 42, 42][i - 7]!]] });
  if (i === 12) return draw({ ...base, egg: 0, armR: [[15, 44], [17, 42]] });
  // Two eggs from one paw, half a toss apart.
  const t = (i - 13) * 2 + k;
  const s = (t % 8) / 8;
  const hand: Pt = [12, 42 + (t % 4 === 0 ? 2 : t % 4 === 1 ? -1 : 0)];
  const up = (kind: EggKind, u: number) => tossed(kind, [11, 37 + REST + breath], 30, u, -2.5);
  const n = t < 4 ? [up(0, s)] : t >= 16 ? [] : [up(0, s), up(1, (s + 0.5) % 1)];
  return draw({ ...base, nod: [-1, 0], eyes: i % 3 === 0 ? "wide" : "open", armR: [[15, 45], hand] }, [], n);
}

/** On his toes, an egg flying up off his paw and back: `s` of the toss. */
function highFrame(s: number, p: Partial<Pose> = {}): Drawn {
  const pose: Pose = { ...HIGH, ...p, armR: [[13, 25], [11, s < 0.15 || s > 0.85 ? 10 : 8]] };
  const [hx, hy] = handAt(pose);
  return draw(pose, [], [tossed(1, [hx - 1, hy - 5], 28, s)]);
}
const like = (name: GodKingAnim, frame: (b: KingBeat, i: number, k: number) => Drawn, split?: (i: number) => number) => likeKing(name, frame, split);

/** Fallen: on his back, his ears flat out behind him, the basket over, an egg rocking away from it. */
function fallenFrame(i: number): Drawn {
  const p = figure({
    armR: [[15, 40], [8, 44]],
    armL: [[45, 40], [51, 46]],
    legR: [[21, 54], [20, 57]],
    legL: [[39, 54], [40, 57]],
    air: "both",
    ears: [-60, -170, 48, 150],
    eyes: "shut",
    sad: true,
    mess: 3,
    basket: null,
  });
  const down = lieDown(PARTS, { layers: p.layers.filter((l) => l.part !== "shadow" && l.part !== "tail"), specks: p.specks }, OX + 30, OY + 30);
  const [dx, dy] = [-9, 4];
  const roll = [0, 1, 2, 3, 2, 1][i % 6]!;
  return {
    layers: [
      at("shadow", 13, SIZE - 2),
      turnedAt("basket", () => BASKET, [51, 49], 102),
      ...down.layers.map((l) => ({ ...l, x: l.x + dx, y: l.y + dy })),
      shell(2, [40, 57]),
      egg(1, [55 + roll, 55], 90 + roll * 24),
    ],
    specks: down.specks.map(([x, y, k]): Speck => [x + dx, y + dy, k]),
    pal: {},
  };
}

/** The eggs he flung, coming down all round him, `t` hundredths of a second after: each falls, bursts on the ground and fades. */
function rain(t: number): { layers: Layer[]; specks: Speck[] } {
  const layers: Layer[] = [];
  const specks: Speck[] = [];
  for (let j = 0; j < 11; j++) {
    const kind = (j % 4) as EggKind;
    const x = 30 + (j % 2 ? 1 : -1) * (13 + 18 * hash(j, 41));
    const from = 1 + j * 1.05;
    const fall = t - from;
    if (fall < 0) continue;
    const y = -30 + 24 * fall + 3 * fall * fall;
    if (y < 52) layers.push(egg(kind, [x, y], 70 * fall + 40 * j));
    else if (fall < 6) specks.push(...splat([x, 56], 5, kind, j, Math.max(0, (fall - 3) / 3)));
  }
  return { layers, specks };
}

/** His Last Stand, by the King's beats: the dive, the basket flung, its eggs raining, the shield under the blows, then his strength gone and his fall. */
function lastStandFrame(b: KingBeat, i: number): Drawn {
  if (b.fallen !== undefined) return fallenFrame(b.fallen);
  if (i === 0) return draw({ ...HIGH, y: -4, armR: [[12, 27], [19, 9]], armL: [[48, 27], [41, 9]], legR: [[21, 50], [18, 53]], legL: [[39, 50], [42, 53]], air: "both", ears: EARS.fly, basket: { at: [30, 5] } });
  if (b.arm === "plant" && b.flame !== "dim") {
    // He lands and slings the basket over, every egg in it going up.
    const low = b.crouch === 4;
    const eggs = ([[-27, -6, 0], [-15, -18, 1], [0, -25, 2], [14, -16, 3], [28, -4, 1], [-24, 10, 3], [25, 12, 0]] as const).map(([x, y, kind], j) => egg(kind, [30 + x * (low ? 0.8 : 1.15), y * (low ? 0.7 : 1.15) + (low ? 4 : -4)], j * 50 + (low ? 0 : 60)));
    return draw({ ...LANDED, y: low ? 9 : 5, armR: [[12, 28], [20, 8]], armL: [[48, 28], [40, 8]], ears: EARS.back, eyes: "wide", shield: true, basket: { at: [30, 9], deg: low ? 156 : 180, eggs: 0, bare: true } }, [...dust(low ? 0 : 0.5, 3), ...sparkle([30, 6], 10, low ? 20 : 30, 2)], eggs);
  }
  if (b.arm === "guard") {
    const tired = b.flame === "dim";
    const worn = b.cracks ?? 0;
    const hurt = !!b.hit;
    const before = !worn && !hurt ? rain(i - 3) : { layers: [], specks: [] };
    const jolt = hurt ? (i % 4 < 2 ? 5 : -5) : 0;
    const p: Pose = { ...SHIELD, y: 4 + (b.bob ?? 0) * 2 + worn, eyes: hurt ? "hurt" : tired ? "shut" : i % 8 < 5 ? "open" : "wide", sad: worn > 0, mess: worn, hit: b.hit, basket: { at: [30, 41 - (hurt ? 2 : 0)], deg: jolt, bare: true, eggs: [4, 3, 2, 0][worn]! } };
    if (!hurt) return draw(p, before.specks, before.layers);
    // The blow breaks an egg on the basket.
    const c: Pt = [30 + 26 * (hash(i, 5) - 0.5), 44 + 14 * (hash(i, 6) - 0.5)];
    const kind: EggKind = i % 2 ? 1 : 3; // (The two the flash leaves in color.)
    return draw(p, splat(c, 7, kind, i), [shell(kind, [c[0] - 10, c[1] - 9], -40), shell(kind, [c[0] + 10, c[1] - 8], 150)]);
  }
  // Spent, reeling, then sitting down with a bump.
  if (b.arm === "plant") return draw({ ...SPENT, y: b.bob === 4 ? 9 : 8, x: b.dx, squat: true, armR: [[15, 43], [23, 46]], armL: [[47, 41], [51, 45]], legR: [[20, 54], [13, 54]], legL: [[40, 54], [46, 54]], air: "both", nod: [-1, b.bob === 4 ? 5 : 3], eyes: b.eyes === "out" ? "shut" : "hurt", basket: { at: [54, 37], deg: 24, eggs: 0, bare: true } });
  return draw({ ...SPENT, x: b.dx, y: 4 + (b.bob ?? 0) });
}

/** Sitting, his feet out before him. */
const SITTING: Pose = { y: 8, squat: true, armR: [[16, 42], [25, 45]], armL: [[44, 42], [35, 45]], legR: [[20, 54], [13, 54]], legL: [[40, 54], [47, 54]], air: "both", basket: null };

/** Tapped with no charges left: he looks through his basket, shakes his head, and stands by again (400 ms, champions.ts). */
const cant = lazyAnim(() => ({
  loop: false,
  frames: [
    { ms: 90, ...draw({ ...READY, lean: 1, nod: [3, 2], eyes: "down", ears: EARS.one, armR: [[23, 47], [36, 42]] }) },
    ...[-3, 3, -3].map((x) => ({ ms: 75, ...draw({ ...READY, nod: [x, 1], eyes: "shut" as const, sad: true, ears: x < 0 ? ([-4, 40, 16, 60] as const) : ([-16, -60, 4, -40] as const) }) })),
    { ms: 85, ...draw({ ...READY, nod: [0, 1], sad: true, ears: EARS.one }) },
  ],
}));

const ANIMS: Record<GodKingAnim | "cant", Anim> = {
  cant,
  idle: like("idle", (_, i, k) => idleFrame(i, k), (i) => (i >= 13 && i <= 21 ? 2 : 1)),
  // He lands in a squash, his eggs jumping out of the basket and back in as he stands up.
  appear: like("appear", (_, i) => [
    draw({ ...LANDED, basket: { at: [51, 39], eggs: 1 } }, dust(0, 1), [egg(0, [45, 22], 20), egg(2, [57, 24], -30)]),
    draw({ ...READY, y: -3, ears: EARS.droop, eyes: "wide", basket: { at: [48, 44], eggs: 2 } }, dust(0.6, 1), [egg(0, [46, 30], 60)]),
    draw({ ...READY, y: REST + 1 }),
  ][i]!),
  // His paw goes into the basket and comes out over his head with an egg.
  raise: like("raise", (_, i, k) => [
    draw({ ...READY, y: REST + 1, lean: 2, nod: [2, 2], eyes: "down", ears: EARS.one, armR: [[24, 47], [37, 42]] }),
    draw({ ...HIGH, egg: 1, armR: [[12, 27], [11, 10]] }, sparkle([10, 1], 10, 8, 3)),
    highFrame(0.12 + 0.2 * k),
  ][i]!, (i) => (i === 2 ? 2 : 1)),
  raised: like("raised", (_, i, k) => highFrame((((i * 2 + k) / 12) * 2 + 0.5) % 1, { y: i % 3 === 0 ? -3 : -4, ears: i % 3 === 0 ? EARS.up : EARS.perk }), () => 2),
  point: like("point", (_, i, k) => {
    if (i === 0) return draw({ ...WIND, eyes: "wide" });
    if (i === 1) return draw(THROW, [...rush([8, 28], 34, 30, -36), ...sparkle(POINT, 8, 5, 4)]);
    if (i === 2) return draw(THROW, sparkle(POINT, 10, 6 + 4 * k, 4));
    if (i === 3) return draw({ ...THROW, y: k ? 1 : -2, armR: [[10, 36], [4, 45]], open: false, ears: k ? EARS.up : EARS.streamL, legL: [[41, 51], [46, 56]], air: undefined });
    return highFrame(0.5, { y: -1 });
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // One fast throw a slash. Its egg is on its way from the first frame (bunny-fx.tsx draws it from FX_MS.lead before the hit), so his paw is empty.
  slash: like("slash", (_, i, k) => {
    const gone: Pt = [-9, 29];
    if (i === 0) return draw({ ...THROW, y: -2 });
    if (i === 1) return draw(PITCH, [...rush([10, 34], 27, 10, -88), ...sparkle(gone, 8, 4, 4)]);
    if (i === 2) return draw(PITCH, sparkle(gone, 8, 6 + 3 * k, 4));
    if (i === 3) return draw({ ...PITCH, armR: [[11, 40], [6, 47]], open: false, ears: EARS.up, y: k ? 0 : 1 });
    return highFrame(0.5, { y: -1 });
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // The egg caught and laid back in the basket.
  lower: like("lower", (_, i, k) => (i ? draw({ ...READY, y: REST, lean: 1, nod: [2, 1], eyes: "down", egg: undefined, armR: [[24, 47], [36, 42]] }) : draw({ ...READY, y: k ? REST - 1 : 1, egg: 1, armR: k ? [[14, 42], [20, 39]] : [[12, 34], [10, 24]], ears: EARS.perk })), (i) => (i ? 1 : 2)),
  // Down on his haunches, then one great hop, his ears beating like wings.
  leap: like("leap", (_, i, k) => {
    if (i === 0) return draw({ ...LANDED, y: 9, ears: EARS.back, eyes: "wide", armL: [[47, 41], [43, 36]], basket: { at: [50, 42] } });
    const up: Pose = { ...HIGH, y: -7, armR: [[13, 30], [8, 20]], armL: [[47, 32], [49, 24]], legR: [[24, 50], [21, 54]], legL: [[36, 50], [39, 54]], air: "both", basket: { at: [51, 35], deg: 6 } };
    if (i === 1) return draw({ ...up, ears: EARS.droop }, dust(0.3, 6));
    return draw({ ...up, legR: [[21, 47], [18, 51]], legL: [[39, 47], [42, 51]], ears: k % 2 ? EARS.fly : EARS.flap }, k ? [] : dust(0.7, 6));
  }, (i) => (i === 2 ? 4 : 1)),
  lastStand: like("lastStand", lastStandFrame),
  lastStandAttacked: like("lastStandAttacked", lastStandFrame),
  fallen: like("fallen", (_, i) => fallenFrame(i)),
  // He sits up, shakes the color off, gathers his eggs and holds one up.
  rise: like("rise", (_, i, k) => {
    const over = turnedAt("basket", () => BASKET, [54, 49], 102);
    if (i === 0) return fallenFrame(0);
    if (i === 1) return draw({ ...SITTING, ears: k ? EARS.one : EARS.droop, eyes: k ? "open" : "shut", mess: 2 }, [], [over]);
    if (i === 2) return draw({ ...SITTING, y: 6, nod: [k ? 2 : -2, 0], ears: k ? EARS.flap : EARS.fly, eyes: "shut", mess: k ? 0 : 1 }, [...sparkle([30, 24], 12, k ? 28 : 21, 7)], [over]);
    if (i === 3) return draw({ ...READY, y: 4 - 2 * k, lean: 1, nod: [2, 2], eyes: "down", ears: EARS.one, armR: k ? [[24, 47], [37, 41]] : [[21, 49], [32, 54]], egg: k ? undefined : 1, basket: { at: [48, 43], eggs: 2 + k } });
    return highFrame(k / 4 + 0.1, { y: k === 0 ? -2 : -4 });
  }, (i) => (i === 0 ? 1 : i === 4 ? 4 : 2)),
  // His portraits: an egg held up beside his face; and battle-worn, spattered with color.
  portrait: like("portrait", () => draw({ ...READY, y: 4, armR: [[13, 38], [10, 28]], egg: 1, ears: [-22, -42, 22, 42], basket: { at: [48, 42] } })),
  portraitHurt: like("portraitHurt", () => draw({ ...READY, y: 4, armR: [[13, 40], [12, 32]], ears: [-26, -60, 38, 150], eyes: "hurt", sad: true, mess: 3, basket: { at: [48, 42], eggs: 1 } })),
};

/**
 * A chroma's two looks: its color on his accents and most of his eggs, its trim in their stripes and dots. The same colors on white fur
 * and on black; only the three darkest chromas' accents are lit up on black, where they would
 * vanish, as Pearl's would on white: his accents take its lilac.
 */
const dressed = chromaLooks(({ cloth: [a, b, c, d], trim: [p, q, r, s] }) => ({ i: a, I: b, j: c, J: d, 1: a, 2: b, 3: c, 4: q, 5: p, 6: q, 7: r, 8: b, g: a, G: b, h: c, H: p, y: p, Y: q, z: s, Z: c }));
const PEARL = { i: "#f1e8ff", I: "#cbb2f2", j: "#a486d6", J: "#7657aa" };
const LIT: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  midnight: { i: "#a3b1ec", I: "#5767a6", j: "#3b4a86", J: "#26315e" },
  royal: { i: "#c09af2", I: "#8f52da", j: "#6426b0", J: "#42147a" },
  inferno: { i: "#ffc46b", I: "#ff8420", j: "#c22a14", J: "#6e1a10" },
};
const CHROMA_LOOKS = Object.fromEntries(
  CHROMAS.flatMap(({ id }) => {
    const colors = () => ({ ...dressed[chromaLook(id, "primary")], ...(id === "pearl" && PEARL) });
    return [
      [chromaLook(id, "primary"), lazyTable(colors)],
      [chromaLook(id, "secondary"), lazyTable(() => ({ ...colors(), ...LIT[id], ...BUNNY_BLACK }))],
    ];
  }),
);

export const BUNNY: Character = {
  id: "bunny",
  boss: true,
  name: "The Bunny",
  w: GOD_KING.w,
  h: GOD_KING.h,
  foot: GOD_KING.foot,
  palette: BUNNY_PALETTE,
  halo: "#453c50",
  looks: { black: BUNNY_BLACK, ...CHROMA_LOOKS },
  parts: PARTS,
  anims: ANIMS,
};

/** Where his eggs leave from, from the top-left of his square, in squares: thrown, and tossed up over his head (KING_TIP). */
export const BUNNY_TIP = { point: [POINT[0] / SIZE, POINT[1] / SIZE], raised: [10 / SIZE, -28 / SIZE] } as const;
/** The part of him his banners show. */
export const BUNNY_PORTRAIT = { x: OX + 4, y: OY + 1, w: 50, h: 37 } as const;
