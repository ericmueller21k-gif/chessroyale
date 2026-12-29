/**
 * The Sumo Wrestler, a champion (champions.ts; Eric, Dec 29: "he can have paint on his body … his belt color would change as well … his
 * headband can also be part of that"; docs/decisions/2026-12-29-sumo-champion.md): big, round and solid, with a topknot, a tied headband, a
 * wide belt with its front strings, and bold painted bands on his chest, shoulders, arms and legs.
 *
 * In the God King's frame (60 x 60, his feet at the bottom center), facing front, light from the top left. Only the God King's timing is his
 * (`likeKing`: the frames' times and cues). He's slow and heavy, then all of him goes at once: a leg lifted high and held, a stomp, an open
 * palm. In his Last Stand he digs in and is pushed back until his heel is on the rope, and holds there. A pose is a set of joints (`Pose`).
 *
 * His paint and headband (`1234`) are the cloth of a chroma, his belt and its strings (`5678`) the trim. His skin (`abcde`) is never a
 * chroma's: light in every primary coloring and dark in every secondary one, as the Bunny's fur is white and black. The `black` look is his
 * own secondary colors.
 */
import { CHROMAS } from "@chessroyale/core";
import { canvas, toGrid } from "./paint.ts";
import { lazyAnim, lazyTable, type Anim, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";
import { GOD_KING, GOD_KING_BOX, type GodKingAnim, type KingBeat } from "./god-king.ts";
import { chromaLook, chromaLooks } from "./champion-chromas.ts";
import { likeKing } from "./champion-frames.ts";

export const SUMO_PALETTE = {
  k: "#120d16", // outline
  a: "#ffe3c8", // skin, light to dark, and its creases (the black look swaps these five, and r)
  b: "#f7c8a2",
  c: "#dc9c74",
  d: "#b06f50",
  e: "#7d4836",
  1: "#ff9a6b", // paint and headband, light to dark
  2: "#ee4f2c",
  3: "#bd2f22",
  4: "#86201f",
  5: "#6f86c9", // belt and strings, light to dark
  6: "#3c4f96",
  7: "#28366d",
  8: "#1a2348",
  h: "#5b5266", // hair, light to dark
  H: "#2f2937",
  u: "#1b1721",
  O: "#ffffff", // eyes and teeth
  o: "#2b1a1c",
  m: "#6b2a2a", // his mouth
  M: "#d9695f",
  w: "#f0d79a", // the ring's rope
  W: "#c9a257",
  v: "#8c6632",
  f: "#ffffff", // what a push throws off
  F: "#e8edf6",
  p: "#efe6d6", // dust
  q: "#c6b9a6",
  s: "#bfe6ff", // sweat
} as const;

/** Dark skin, and paint that shows on it: white, with a red belt. */
const DARK = { a: "#c98a5e", b: "#9c6240", c: "#74442c", d: "#52301f", e: "#351d14" } as const;
export const SUMO_BLACK = { ...DARK, 1: "#ffffff", 2: "#f3ead9", 3: "#cdbfa8", 4: "#978871", 5: "#ff8a66", 6: "#dc3f2b", 7: "#a42822", 8: "#6d1b1c" } as const;

type Pt = readonly [number, number];
const { x: OX, y: OY, size: SIZE } = GOD_KING_BOX;
const round = Math.round;
/** A direction from an angle in degrees: 0 up, 90 to the right, -90 to the left, 180 down. */
const way = (deg: number): Pt => [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];
/** Deterministic noise (no trig, so every browser draws the same pixels). */
function hash(a: number, b: number): number {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const SKIN = "dccbba";
const PAINT = "433221";
const BELT = "877665";
/** A ramp's key for a light value, 0 dark to 1 light. */
const lit = (ramp: string, light: number): string => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(light * ramp.length)))]!;

const PARTS: Record<string, Part> = {};
const made = new Map<string, Pt>();
/** A part painted the first time a frame draws it, and where its top left goes. */
function part(name: string, paint: () => { part: Part; x?: number; y?: number }): { part: string; x: number; y: number } {
  let at = made.get(name);
  if (!at) {
    const p = paint();
    PARTS[name] = p.part;
    made.set(name, (at = [p.x ?? 0, p.y ?? 0]));
  }
  return { part: name, x: at[0], y: at[1] };
}
const plain = (name: string, paint: () => Part): string => part(name, () => ({ part: paint() })).part;

// ---- His head: topknot, headband, an open face.

type Eyes = "open" | "shut" | "wide" | "set" | "hurt" | "happy";
type Mouth = "smile" | "grin" | "shout" | "grit" | "flat" | "oh";
/** Brows and eyes, 16 wide, from the row under his headband. */
const EYES: Record<Eyes, readonly string[]> = {
  open: [".uuuu......uuuu.", "................", "..OooO....OooO..", "..OooO....OooO..", "..OooO....OooO.."],
  wide: [".uuuu......uuuu.", "................", ".OooOk....kOooO.", ".OooOk....kOooO.", ".OOOO......OOOO."],
  set: [".uuu........uuu.", "..uuuu....uuuu..", ".kkkkuu..uukkkk.", ".kOooO....OooOk.", "..OooO....OooO.."],
  shut: ["..uuuu....uuuu..", "................", ".k...k....k...k.", "..kkk......kkk..", "................"],
  happy: [".uuuu......uuuu.", "................", "..kkk......kkk..", ".k...k....k...k.", "................"],
  hurt: ["...uuu....uuu...", ".uu..........uu.", ".kkk........kkk.", "...kkk....kkk...", ".kkk........kkk."],
};
/** His mouth, 10 wide. */
const MOUTHS: Record<Mouth, readonly string[]> = {
  smile: ["k........k", ".kk....kk.", "...kkkk..."],
  grin: ["kkkkkkkkkk", ".kOOOOOOk.", "..kkkkkk.."],
  shout: [".kkkkkkkk.", ".kOOOOOOk.", ".kmmMMmmk.", "..kkkkkk.."],
  grit: ["..kkkkkk..", ".kOkOOkOk.", "..kkkkkk.."],
  flat: ["..........", "..kkkkkk..", ".........."],
  oh: ["....kk....", "...kmmk...", "....kk...."],
};
const HEAD_W = 28;
const HEAD_MID = 14;
const paintHead = (eyes: Eyes, mouth: Mouth): Part => {
  const cv = canvas(HEAD_W, 27);
  // His face: a wide jaw.
  for (let y = 6; y < 27; y++)
    for (let x = 0; x < HEAD_W; x++) {
      const nx = (x + 0.5 - HEAD_MID) / 10.8;
      const ny = (y + 0.5 - 16) / (y < 16 ? 9 : 9.4);
      if (Math.abs(nx) ** 2.5 + Math.abs(ny) ** 2.5 > 1) continue;
      const hair = y < 10 || (y < 15 && Math.abs(nx) > 0.86);
      const light = 0.74 - 0.34 * nx - 0.34 * ny;
      cv[y]![x] = hair ? ((x * 2 + y) % 7 === 0 && nx < 0.3 ? "h" : nx > 0.45 ? "u" : "H") : lit(SKIN, light);
    }
  // Ears.
  for (const [x, y, k] of [[2, 15, "b"], [2, 16, "b"], [2, 17, "c"], [3, 15, "b"], [3, 16, "c"], [3, 17, "c"], [3, 18, "c"], [25, 15, "c"], [25, 16, "c"], [25, 17, "d"], [24, 15, "c"], [24, 16, "d"], [24, 17, "d"], [24, 18, "d"]] as const) cv[y]![x] = k;
  // The headband, its curve following his brow.
  for (let x = 0; x < HEAD_W; x++) {
    const top = 9 + (Math.abs(x + 0.5 - HEAD_MID) < 6 ? 1 : 0);
    for (let y = 0; y < 3; y++) if (cv[top + y]![x] !== ".") cv[top + y]![x] = y === 0 ? (x < 16 ? "1" : "2") : y === 1 ? (x < 22 ? "2" : "3") : x < 8 ? "2" : "3";
  }
  EYES[eyes].forEach((row, y) => [...row].forEach((k, x) => k !== "." && (cv[13 + y]![6 + x] = k)));
  // His nose, and a stroke of paint on each cheek.
  for (const [x, y, k] of [[13, 17, "b"], [14, 17, "c"], [12, 18, "c"], [13, 18, "b"], [14, 18, "c"], [15, 18, "d"], [13, 19, "d"], [14, 19, "d"]] as const) cv[y]![x] = k;
  for (const [x, y] of [[6, 19], [7, 19], [8, 19], [5, 20], [6, 20], [7, 20]] as const) {
    cv[y]![x] = "2";
    cv[y]![27 - x] = "3";
  }
  MOUTHS[mouth].forEach((row, y) => [...row].forEach((k, x) => k !== "." && (cv[21 + y]![9 + x] = k)));
  return { grid: toGrid(cv) };
};

/** His topknot: tied at the back of his crown and folded forward. A part of its own, so it can bounce. */
const knot: Part = { grid: ["..hhhHHu..", "hhhHHHHHuu", ".uHHHHHuu.", "...1223...", "...HHHu..."] };

/** The two short ends of his headband, from its knot; `lift` 0 hanging to 3 flying. */
const paintTails = (lift: number, phase: number): Part => {
  const cv = canvas(12, 16);
  for (const [n, drop, seed, colors] of [[7, 3, 2, "333"], [9, 0, 0, "223"]] as const)
    for (let x = 0; x < n; x++) {
      const y = 7 + drop + x * (0.9 - lift * 0.55) + Math.sin(phase * (Math.PI / 2) + seed - x * 0.7) * 0.9 * (x / n);
      for (let d = 0; d < 3; d++) {
        const Y = round(y) + d;
        if (Y >= 0 && Y < 16) cv[Y]![x] = colors[d]!;
      }
    }
  return { grid: toGrid(cv) };
};

// ---- His trunk, his belt on it.

const PAD = 8;
const TRUNK_MID = 21 + PAD;
const TRUNK_H = 37;
/** Half his width, from his shoulders down. */
const HALF = [8, 12, 14.5, 16, 17, 17.6, 18, 18, 17.8, 17.6, 17.6, 17.9, 18.3, 18.8, 19.3, 19.7, 20, 20.1, 20.1, 20, 19.7, 19.3, 18.8, 18.2, 17.6, 17, 16.4, 15.6, 14.6] as const;
/** The brush's short strokes, high on each side of his chest: from its press to its lift, clear of his arms. */
const STROKES = [[[3.2, 5.8], [6.2, 4]], [[3.2, 11], [6.2, 9.2]]] as const;
/** Is this paint on his trunk? `x` from his middle, `y` from his shoulders. */
function painted(x: number, y: number): boolean {
  // One thick ring on his belly, its bottom behind his belt: thicker on one side, where the brush pressed.
  const [rx, ry] = [x / 12.6, (y - 22) / 8.2];
  const r = Math.hypot(rx, ry);
  if (r < 1 && r > 0.58 + 0.08 * rx) return true;
  return STROKES.some(([[ax, ay], [bx, by]]) => {
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((Math.abs(x) - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(Math.abs(x) - ax - dx * t, y - ay - dy * t) < 1.3 - 0.2 * t;
  });
}
/** His shoulders `lean` pixels to a side of his hips; `swell`, his breath in. */
const paintTrunk = (lean: number, swell: number, rows: number): Part => {
  const cv = canvas(42 + 2 * PAD, TRUNK_H);
  const mid = (y: number) => TRUNK_MID + round(lean * Math.max(0, 1 - y / 24));
  HALF.forEach((half, y) => {
    const h = half + (y > 3 && y < 24 ? swell * 0.6 : 0);
    for (let x = -24; x < 24; x++) {
      const cx = x + 0.5;
      if (Math.abs(cx) > h) continue;
      const [nx, ny] = [cx / 20, (y - 13) / 15];
      // Rounder over his chest and his belly.
      const light = 0.72 - 0.36 * nx - 0.26 * ny - 0.16 * nx * nx;
      const belly = 22.8 - 3.6 * (Math.abs(cx) / 18) ** 2;
      let key: string;
      if (y >= belly) key = y < belly + 1 ? "8" : lit(BELT, 0.8 - 0.4 * nx - (y - belly) * 0.075);
      else key = lit(painted(cx, y) ? PAINT : SKIN, light - (y > belly - 2 ? 0.16 : 0));
      cv[y]![mid(y) + x] = key;
    }
  });
  const at = (x: number, y: number, k: string) => {
    const row = cv[y]!;
    const X = mid(y) + x;
    // (A crease under paint is the paint's own shadow.)
    if (row[X] !== ".") row[X] = /[1-4]/.test(row[X]!) ? "3" : k;
  };
  // Under his chest, down its middle, and his navel.
  for (const s of [-1, 1]) for (const [x, y] of [[3, 13], [4, 13], [5, 14], [6, 14], [7, 14], [8, 14], [9, 13], [10, 13], [11, 12]] as const) at(s < 0 ? -x - 1 : x, y, s < 0 ? "c" : "d");
  at(-1, 19, "d");
  at(0, 19, "d");
  // The belt's middle: the wide front piece that goes down between his legs, its knot over it.
  for (let y = 28; y < TRUNK_H - 1; y++) {
    const h = 9.5 - (y - 28) * 0.85;
    for (let x = -10; x < 10; x++) if (Math.abs(x + 0.5) <= h) cv[y]![TRUNK_MID + x] = lit(BELT, 0.66 - x * 0.035 - (y - 28) * 0.05);
  }
  // Its folds.
  for (let x = -17; x < 17; x++) {
    const y = round(26.4 - 3.4 * (Math.abs(x + 0.5) / 18) ** 2);
    if (/[5-8]/.test(cv[y]![TRUNK_MID + x]!)) cv[y]![TRUNK_MID + x] = "8";
    if (/[5-8]/.test(cv[y + 1]![TRUNK_MID + x]!) && x < 6) cv[y + 1]![TRUNK_MID + x] = "5";
  }
  // (Low down, what's under the ground isn't drawn.)
  return { grid: toGrid(cv.slice(0, rows)) };
};
/** The strings that hang from the front of his belt, in the shade of each other. */
const STRINGS = ["585868687", "586868687", "586868787", "686868787", "586868787", "686878787", "687878788", "7.7.7.8.8"] as const;

// ---- His arms and legs: runs of capsules, their bands painted round them.

interface Bone {
  a: Pt;
  b: Pt;
  r0: number;
  r1: number;
  /** Where its painted bands are, from one joint (0) to the other (1). */
  bands: readonly (readonly [number, number])[];
}
function paintBones(bones: readonly Bone[]): { part: Part; x: number; y: number } {
  const xs = bones.flatMap((o) => [o.a[0], o.b[0]]);
  const ys = bones.flatMap((o) => [o.a[1], o.b[1]]);
  const x0 = Math.floor(Math.min(...xs) - 9);
  const y0 = Math.floor(Math.min(...ys) - 9);
  const cv = canvas(Math.ceil(Math.max(...xs) + 9) - x0 + 1, Math.ceil(Math.max(...ys) + 9) - y0 + 1);
  for (const { a, b, r0, r1, bands } of bones) {
    const [bx, by] = [b[0] - a[0], b[1] - a[1]];
    const l2 = bx * bx + by * by || 1;
    const len = Math.sqrt(l2);
    for (let y = 0; y < cv.length; y++)
      for (let x = 0; x < cv[0]!.length; x++) {
        const [px, py] = [x0 + x - a[0], y0 + y - a[1]];
        const t = Math.max(0, Math.min(1, (px * bx + py * by) / l2));
        const [dx, dy] = [px - t * bx, py - t * by];
        const r = r0 + (r1 - r0) * t;
        const d = Math.hypot(dx, dy);
        if (d > r) continue;
        const light = 0.62 - (0.36 * dx) / r - (0.36 * dy) / r;
        // (A band bows round the limb.)
        const along = ((px * bx + py * by) / l2) * len + 0.9 * (d / r) ** 2;
        cv[y]![x] = lit(bands.some(([from, to]) => along >= from * len && along <= to * len) ? PAINT : SKIN, light);
      }
  }
  return { part: { grid: toGrid(cv) }, x: x0, y: y0 };
}

/** His hands: open, its fingers up, toward the board; closed; and laid flat, its fingers down. */
const HANDS = {
  open: { grid: ["..aa.ab.b..", "..ab.ab.bb.", "a.ab.ab.bb.", "ab.bbbbbbc.", "abbbbbbbbc.", ".abbccbbbc.", ".bbcbbcbcc.", "..bbbbbbc..", "...bbccc..."], at: [5, 6] },
  fist: { grid: [".aaab..", "aabbbbc", "abcbcbc", "bbcbcbc", "bbbbbcd", ".bcccd."], at: [3, 3] },
  flat: { grid: [".aabbb..", "aabbbbbc", "abbbbbbc", "abcbcbcc", "b.bcbccd", "...c.c.."], at: [4, 2] },
  /** Thrust out at what's in front of him, so it's big: the heel of his palm and every finger. */
  push: { grid: ["....aa.ab....", "..a.aa.ab.b..", ".aa.aa.ab.bb.", ".aa.ab.ab.bb.", ".aabab.bb.bb.", "..aabbbbbbbc.", "a.abbbbbbbbc.", "aaabbcccbbbc.", "aabbcbbbcbbc.", ".abbbbbbbbcc.", "..bbbbbbbcc..", "...bbbcccc..."], at: [7, 7] },
  /** Laid against the other one. */
  clap: { grid: [".ab.", "aabb", "aabb", "abbc", "abbc", "bbbc", "bbcc", ".bc."], at: [3, 6] },
} as const satisfies Record<string, { grid: readonly string[]; at: Pt }>;
type Hand = keyof typeof HANDS;
/** A bare foot, its toes to the left; and the same in the air. */
const foot: Part = { grid: ["....abbbc..", "..aabbbbcc.", ".aabbbbbccc", "abbcbcbcccd", "bcbcbcccddd"] };
const toes: Part = { grid: [".aabb.", "aabbbc", "abbbbc", "abbbcc", "bbbccd", "b.b.c."] };

/** The sole of the one he lifts, its toes up; and a foot tucked under him as he sits. */
const sole: Part = { grid: ["a.ab.b.b", "aabbbbbb", "abbbbbbc", "aabbbbcc", ".abccbc.", ".abbbbc.", ".abbbcc.", "..bbcc.."] };
const under: Part = { grid: ["..abbbb.", "aabbbbbc", "bcbbbbcc", ".bcbcccd"] };

// ---- Poses.

type Limb = readonly [joint: Pt, end: Pt];
interface Pose {
  /** His body's move from standing by: sideways and down. His feet stay where they're put. */
  x?: number;
  y?: number;
  /** His shoulders and head, sideways from his hips. */
  lean?: number;
  /** His head's own move. */
  nod?: Pt;
  /** Elbow and hand, moving with his shoulders: `R` his right (on our left, the board's side). */
  armR: Limb;
  armL: Limb;
  handR?: Hand;
  handL?: Hand;
  /** Knee and ankle, on the ground's own place. */
  legR: Limb;
  legL: Limb;
  /** The feet off the ground. */
  air?: "R" | "L" | "both";
  /** His left one lifted high, its sole to us. */
  high?: boolean;
  /** Down on the ground, his legs before his belly: crossed, or flung out as he lands. */
  seated?: "crossed" | "out";
  /** An arm behind him, not before. */
  behind?: "R" | "L" | "both";
  eyes?: Eyes;
  mouth?: Mouth;
  /** His breath, in (1) or out (0). */
  swell?: number;
  /** The headband's ends: hanging (0) to flying (3), and their wave. */
  lift?: number;
  phase?: number;
  /** His strings swung aside, in pixels. */
  swing?: number;
  /** His topknot's lag behind his head. */
  bounce?: number;
  /** Paint rubbed off by the blows, more at each level (3). */
  worn?: number;
  hit?: boolean;
}

const SHOULDER_R: Pt = [14.5, 26];
const SHOULDER_L: Pt = [45.5, 26];
const HIP_R: Pt = [21, 45];
const HIP_L: Pt = [39, 45];
/** Where the blows have rubbed his paint off, at each level, in his drawing space. */
const WORN: readonly (readonly Pt[])[] = [
  [[24, 25], [25, 24], [24, 24], [35, 28], [36, 28], [21, 37], [22, 36]],
  [[35, 24], [36, 24], [36, 23], [37, 27], [27, 34], [28, 34], [28, 35], [38, 37], [38, 36]],
  [[25, 28], [26, 29], [24, 29], [33, 26], [32, 26], [34, 34], [35, 35], [35, 34], [20, 39], [21, 39], [40, 39], [39, 39]],
];

const key = (l: Limb) => l.flat().map((n) => round(n * 2) / 2).join(",");
type Drawn = Omit<Frame, "ms" | "cue">;

function figure(p: Pose): { layers: Layer[]; specks: Speck[] } {
  const [x, y, lean] = [p.x ?? 0, p.y ?? 0, p.lean ?? 0];
  const [nx, ny] = p.nod ?? [0, 0];
  const at = (name: string, X: number, Y: number, extra: Partial<Layer> = {}): Layer => ({ part: name, x: OX + round(X), y: OY + round(Y), ...extra });
  const limb = (name: string, root: Pt, l: Limb, dx: number, dy: number, bones: (root: Pt, l: Limb) => Bone[]): Layer => {
    const m = part(`${name}:${key([root, root])}:${key(l)}`, () => paintBones(bones(root, l)));
    return at(m.part, m.x + dx, m.y + dy);
  };
  const arm = (root: Pt, [e, h]: Limb): Bone[] => [
    { a: e, b: h, r0: 4.8, r1: 3.8, bands: [[0.12, 0.56]] },
    { a: root, b: e, r0: 6.2, r1: 5, bands: [[0.22, 0.66]] },
  ];
  const leg = (root: Pt, [k, f]: Limb): Bone[] => [
    { a: k, b: f, r0: 5.6, r1: 4.4, bands: [[0.42, 0.95]] },
    { a: root, b: k, r0: 8, r1: 6.4, bands: [[0.42, 0.86]] },
  ];
  const [sx, sy] = [x + lean, y - (p.swell ?? 0)];
  const up = (side: "R" | "L") => p.air === "both" || p.air === side;
  const footAt = (side: "R" | "L", [, f]: Limb): Layer =>
    p.high && side === "L" ? at(plain("sole", () => sole), f[0] - 4, f[1] - 6, { flipX: true }) : up(side) ? at(plain("toes", () => toes), f[0] - 3, f[1] - 1, side === "L" ? { flipX: true } : {}) : at(plain("foot", () => foot), side === "R" ? f[0] - 7 : f[0] - 3, f[1] - 0, side === "L" ? { flipX: true } : {});
  const legAt = (l: Limb, root: Pt): [Pt, Limb] => [[root[0] + x, Math.min(51, root[1] + y)], l];
  const sat = (root: Pt, k: Pt, f: Pt): Bone[] => [
    { a: root, b: k, r0: 5.6, r1: 5, bands: [[0.1, 0.6]] },
    { a: k, b: f, r0: 4.4, r1: 3, bands: [[0.26, 0.56]] },
  ];
  const on = (name: string, bones: Bone[]): Layer => {
    const m = part(name, () => paintBones(bones));
    return at(m.part, m.x + x, m.y);
  };
  const seat = !p.seated ? [] : p.seated === "crossed"
    ? [at(plain("under", () => under), 14 + x, 55), on("sat:L", sat([45, 52], [53, 54], [28, 56])), at(plain("under", () => under), 38 + x, 55, { flipX: true }), on("sat:R", sat([15, 52], [7, 54], [34, 56]))]
    : [on("out:L", sat([44, 53], [53, 52], [58, 48])), on("out:R", sat([16, 53], [7, 52], [2, 48])), at(plain("sole", () => sole), -2 + x, 39), at(plain("sole", () => sole), 54 + x, 39, { flipX: true })];
  const legs = p.seated ? seat : [limb("legL", ...legAt(p.legL, HIP_L), 0, 0, leg), footAt("L", p.legL), limb("legR", ...legAt(p.legR, HIP_R), 0, 0, leg), footAt("R", p.legR)];
  const hand = (kind: Hand, [, h]: Limb, flip: boolean): Layer => {
    const { grid, at: [hx, hy] } = HANDS[kind];
    return at(plain(`hand:${kind}`, () => ({ grid })), h[0] + sx - (flip ? grid[0]!.length - 1 - hx : hx), h[1] + sy - hy, flip ? { flipX: true } : {});
  };
  const armR = [limb("armR", SHOULDER_R, p.armR, sx, sy, arm), hand(p.handR ?? "open", p.armR, false)];
  const armL = [limb("armL", SHOULDER_L, p.armL, sx, sy, arm), hand(p.handL ?? "open", p.armL, true)];
  const [backR, backL] = [p.behind === "R" || p.behind === "both", p.behind === "L" || p.behind === "both"];
  const swell = p.swell ?? 0;
  const ph = (((p.phase ?? 0) % 4) + 4) % 4;
  const lift = p.lift ?? 0;
  const rows = Math.min(TRUNK_H, 41 - y + swell);
  const hung = Math.max(1, Math.min(STRINGS.length, 13 - y));
  const eyes = p.eyes ?? "open";
  const mouth = p.mouth ?? "smile";
  const layers: Layer[] = [
    ...(backR ? armR : []),
    ...(backL ? armL : []),
    at(plain(`tails:${lift}:${ph}`, () => paintTails(lift, ph)), 40 + sx + nx, 1 + sy + ny),
    ...(p.seated ? [] : legs),
    at(plain(`trunk:${lean}:${swell}:${rows}`, () => paintTrunk(lean, swell, rows)), 30 - TRUNK_MID + x, 19 + y - swell),
    at(plain(`strings:${hung}`, () => ({ grid: STRINGS.slice(0, hung), outline: false })), 26 + x + (p.swing ?? 0) / 2, 46 + y, { wave: { along: "rows", amp: Math.min(2, Math.abs(p.swing ?? 0)), len: 30, phase: (p.swing ?? 0) < 0 ? Math.PI : 0, pin: "top" } }),
    ...(p.seated ? legs : []),
    at(plain(`head:${eyes}:${mouth}`, () => paintHead(eyes, mouth)), 30 - HEAD_MID + sx + nx, -3 + sy + ny),
    at(plain("knot", () => knot), 25 + sx + nx, -1 + sy + ny - (p.bounce ?? 0)),
    ...(backL ? [] : armL),
    ...(backR ? [] : armR),
  ];
  const specks: Speck[] = WORN.slice(0, p.worn ?? 0).flatMap((spots) => spots.map(([X, Y], i): Speck => [OX + X + round(sx), OY + Y + round(sy), i % 3 ? "b" : "c"]));
  return { layers, specks };
}
const speck = (x: number, y: number, k: string): Speck => [OX + round(x), OY + round(y), k];
function draw(p: Pose, extra: readonly Speck[] = []): Drawn {
  const { layers, specks } = figure(p);
  // (Nothing flies off under the ground.)
  return { layers, specks: [...specks, ...extra].filter(([, Y]) => Y <= OY + SIZE), pal: p.hit ? FLASH : {} };
}
/** A blow landing: he flashes red-white. */
const FLASH: Record<string, string> = { a: "#ffffff", b: "#ffe1da", c: "#ffb3a5", d: "#d8604f", 1: "#ffffff", 2: "#ffd9d2", 3: "#ff9e8f", 4: "#c8453b" };

/** The whole picture moved sideways, his feet too: pushed over the ground. */
const slid = (d: Drawn, dx: number): Drawn => ({ ...d, layers: d.layers.map((l) => ({ ...l, x: l.x + round(dx) })), specks: (d.specks ?? []).map(([x, y, k]): Speck => [x + round(dx), y, k]) });

// ---- What he kicks up, as specks, and his ring.

/** Dust rolling out from under him, `t` from 0 (thick) to 1 (gone): round puffs to both sides of `mid`, or to one. */
function dust(t: number, seed: number, mid = 30, side: -1 | 0 | 1 = 0, wide = 10): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < 10; j++) {
    const s = side || (j % 2 ? 1 : -1);
    const r = (4.8 - (j >> 1) * 0.5) * (1 - 0.5 * t) * (0.8 + 0.4 * hash(seed + 2, j));
    // (None goes past the room there is beside him.)
    const far = hash(seed + 3, j) * 4;
    const cx = Math.max(-6 + r + far, Math.min(62 - r - far, mid + s * (wide + (j >> 1) * 4 + 7 * t + hash(seed, j) * 3)));
    const cy = 59 - r - hash(seed + 1, j) * (3 + 6 * t);
    for (let y = round(cy - r); y <= Math.min(59, cy + r); y++)
      for (let x = Math.max(-33, round(cx - r)); x <= Math.min(65, cx + r); x++) {
        const [dx, dy] = [x - cx, y - cy];
        if (dx * dx + dy * dy > r * r || (t > 0.45 && (x + y) % 2) || (t > 0.75 && x % 2)) continue;
        out.push(speck(x, y, (dx + r * 0.35) ** 2 + (dy + r * 0.35) ** 2 < r * r * 0.7 ? "p" : "q"));
      }
  }
  return out;
}
/** The air a palm throws ahead of it: a bow, open toward him, `r` tall. */
function gust([x, y]: Pt, r: number, thin: boolean): Speck[] {
  const out: Speck[] = [];
  for (let d = -r; d <= r; d++) {
    if (thin && d % 2) continue;
    const back = round((d * d) / (r * 1.7));
    out.push(speck(x + back, y + d, "f"));
    if (!thin && Math.abs(d) < r - 1) out.push(speck(x + back + 1, y + d, "F"));
  }
  return out;
}
/** Short strokes flying out from a point: a slap. */
const slap = ([x, y]: Pt, n: number, from: number, to: number, turn = 0): Speck[] =>
  Array.from({ length: n }, (_, j) => {
    const [ux, uy] = way((j * 360) / n + turn);
    return Array.from({ length: to - from }, (_, d) => speck(x + ux * (from + d), y + uy * (from + d), d ? "F" : "f"));
  }).flat();
/** Drops of sweat off his brow. */
const sweat = (x: number, y: number, t: number): Speck[] => [[-13, 0, -1], [12, -2, 1], [14, 3, 1]].flatMap(([dx, dy, s]) => [speck(x + dx! + s! * 4 * t, y + dy! + 5 * t * t, "s"), speck(x + dx! + s! * 4 * t, y + dy! + 1 + 5 * t * t, "s")]);

/** The rope of his ring, round him on the ground: twisted straw. */
const RING = { x: 29, y: 51, rx: 32, ry: 6.4 } as const;
const paintRing = (): Part => {
  const cv = canvas(66, 18);
  const [cx, cy] = [33, 8];
  for (let i = 0; i < 400; i++) {
    const a = (i / 400) * 2 * Math.PI;
    const [x, y] = [cx + RING.rx * Math.cos(a) - 0.5, cy + RING.ry * Math.sin(a)];
    for (let d = 0; d < 3; d++) {
      const [X, Y] = [round(x), round(y) + d];
      if (cv[Y]?.[X] !== undefined) cv[Y]![X] = d === 2 ? "v" : (i >> 3) % 2 ? "W" : d ? "W" : "w";
    }
  }
  return { grid: toGrid(cv) };
};
const inRing = (d: Drawn): Drawn => ({ ...d, layers: [{ part: plain("ring", paintRing), x: OX + RING.x - 33, y: OY + RING.y - 8 }, ...d.layers] });

// ---- Frames.

/** Standing by: low and wide, his hands on his knees. */
const READY: Pose = {
  y: 1,
  armR: [[7.5, 36], [11, 44]],
  armL: [[52.5, 36], [49, 44]],
  handR: "flat",
  handL: "flat",
  legR: [[13, 49], [12, 55]],
  legL: [[47, 49], [48, 55]],
};
/** One leg lifted high to the side and held there, all his weight on the other, an open palm up over his head. */
const LIFT: Pose = {
  x: -6,
  y: -1,
  lean: -3,
  armR: [[8.5, 15], [11, 3]],
  armL: [[56, 30], [51, 37]],
  handL: "flat",
  legR: [[15, 49], [18, 55]],
  legL: [[46, 41], [57, 34]],
  air: "L",
  high: true,
  eyes: "set",
  mouth: "flat",
  lift: 2,
  swing: -2,
};
/** On its way up or down. */
const HALFWAY: Pose = { ...LIFT, x: -3, y: 0, lean: -2, armR: [[6, 20], [7, 9]], armL: [[55, 33], [52, 41]], legR: [[14, 49], [16, 55]], legL: [[47, 46], [57, 45]], lift: 1, swing: -1 };
/** Wound up: sunk low, both palms back by his chest. */
const LOADED: Pose = {
  x: 1,
  y: 5,
  lean: 2,
  armR: [[4, 34], [12, 28]],
  armL: [[56, 34], [47, 29]],
  legR: [[12, 51], [10, 55]],
  legL: [[48, 51], [51, 55]],
  eyes: "set",
  mouth: "grit",
};
/** His push: all of him behind one open palm. */
const PUSH: Pose = {
  x: -5,
  y: 4,
  lean: -5,
  armR: [[4, 26], [-7, 25]],
  armL: [[56, 32], [54, 41]],
  handR: "push",
  handL: "fist",
  legR: [[7, 49], [4, 55]],
  legL: [[42, 51], [52, 55]],
  eyes: "set",
  mouth: "shout",
  lift: 3,
  swing: 3,
};
/** The other palm, across him. */
const PUSH_L: Pose = { ...PUSH, x: -4, lean: -6, armR: [[5, 35], [13, 31]], armL: [[27, 31], [-1, 27]], handR: "fist", handL: "push", nod: [-1, 0] };
/** Both at once. */
const PUSH_BOTH: Pose = { ...PUSH, x: -6, y: 5, armR: [[3, 24], [-7, 21]], armL: [[24, 34], [-3, 33]], handL: "push" };
/** Landed: down on his haunches, his palms on the ground's side of his knees. */
const LANDED: Pose = { ...READY, y: 7, armR: [[4, 34], [3, 43]], armL: [[56, 34], [57, 43]], handR: "open", handL: "open", legR: [[10, 51], [10, 55]], legL: [[50, 51], [50, 55]], eyes: "shut", mouth: "grit", lift: 3, bounce: -2 };
/** Dug in: leaning into it, both palms out, his back leg braced. */
const BRACED: Pose = {
  x: -2,
  y: 5,
  lean: -4,
  armR: [[7, 27], [1, 27]],
  armL: [[28, 36], [9, 36]],
  handR: "push",
  handL: "push",
  legR: [[9, 50], [9, 55]],
  legL: [[42, 50], [47, 55]],
  eyes: "set",
  mouth: "grit",
  lift: 2,
};
/** Sitting where he dropped, his legs crossed, his hands on his knees. */
const SEATED: Pose = {
  y: 7,
  seated: "crossed",
  armR: [[6, 35], [8, 44]],
  armL: [[54, 35], [52, 44]],
  handR: "flat",
  handL: "flat",
  legR: READY.legR,
  legL: READY.legL,
  worn: 3,
};

/** Standing by: he breathes, slow and deep; he blinks; and once a round he claps his palms together and bows his head. */
function idleFrame(i: number, k: number): Drawn {
  const swell = i >= 5 && i < 9 || i >= 17 && i < 22 ? 1 : 0;
  const base: Pose = { ...READY, swell, phase: i >> 1, eyes: i === 3 || i === 20 ? "shut" : "open" };
  if (i < 9 || i > 16) return draw(base);
  const t = (i - 9) * 2 + k; // 0 to 15
  if (t === 0 || t === 15) return draw({ ...base, armR: [[6, 35], [12, 38]], armL: [[54, 35], [48, 38]], handR: "open", handL: "open" });
  if (t < 4 || t > 12) return draw({ ...base, y: 0, armR: [[5, 34], [12, 28 + (t === 1 || t === 14 ? 4 : 0)]], armL: [[55, 34], [48, 28 + (t === 1 || t === 14 ? 4 : 0)]], handR: "open", handL: "open" });
  const bow = t >= 6 && t <= 10;
  return draw({ ...base, y: 0, nod: [0, bow ? 2 : 0], eyes: bow ? "shut" : "open", bounce: t === 6 ? 1 : 0, armR: [[8, 37], [28.5, 34]], armL: [[52, 37], [31.5, 34]], handR: "clap", handL: "clap" }, t === 4 ? slap([30, 29], 7, 7, 10, 25) : t === 5 ? slap([30, 29], 7, 10, 11, 25) : []);
}
/** Holding his leg up: he sways a little over his foot. */
const held = (i: number, p: Partial<Pose> = {}): Drawn => draw({ ...LIFT, y: i % 6 < 3 ? -1 : 0, legL: i % 6 < 3 ? LIFT.legL : [[46, 42], [57, 35]], phase: i, ...p });

/** His arms going round as he teeters: his right, his left. */
const REELING: readonly (readonly [Limb, Limb])[] = [[[[4, 20], [5, 9]], [[55, 33], [56, 41]]], [[[2, 28], [-6, 26]], [[55, 23], [55, 13]]], [[[4, 34], [-1, 41]], [[55, 18], [53, 8]]], [[[2, 24], [-3, 16]], [[55, 29], [56, 20]]]];
/** Sitting down hard, and bowing: he keeps his manners. */
const fallenFrame = (i: number): Drawn => inRing(draw({ ...SEATED, nod: [0, 5], eyes: "shut", mouth: "flat", swell: i >= 2 && i < 5 ? 1 : 0 }));

/** His Last Stand, by the King's beats: down with a thump in his ring, dug in under the blows and pushed to its edge, then off balance and down. */
function lastStandFrame(name: "lastStand" | "lastStandAttacked"): (b: KingBeat, i: number, k: number) => Drawn {
  return (b, i, k) => {
    if (b.fallen !== undefined) return b.fallen ? fallenFrame(0) : k ? inRing(draw({ ...SEATED, nod: [0, k > 2 ? 5 : 2], eyes: k > 2 ? "shut" : "hurt", mouth: "flat" }, k === 1 ? dust(0.8, 9, 30, 0, 14) : [])) : inRing(draw({ ...SEATED, nod: [0, 0], bounce: -1, eyes: "hurt", mouth: "oh" }, dust(0.3, 9, 30, 0, 14)));
    if (i === 0) return draw({ ...LANDED, y: -6, armR: [[4, 20], [4, 9]], armL: [[56, 20], [56, 9]], legR: [[11, 42], [14, 49]], legL: [[49, 42], [46, 49]], air: "both", eyes: "wide", mouth: "shout", bounce: 2 });
    if (b.arm === "plant" && b.flame !== "dim") return inRing(draw({ ...LANDED, y: b.crouch === 4 ? 8 : 5, eyes: b.crouch === 4 ? "shut" : "set" }, dust(b.crouch === 4 ? 0.05 : 0.6, 3, 30, 0, 14)));
    const last = GOD_KING.anims[name]!.frames.length;
    if (b.arm === "guard") {
      const first = 3;
      const far = Math.max(0, Math.min(1, (i - first - 10) / (last - first - 20)));
      const tired = b.flame === "dim";
      const p: Pose = { ...BRACED, y: 5 + (b.bob ?? 0), lean: b.hit ? -2 : -4, phase: i, worn: b.cracks, eyes: b.hit ? "hurt" : "set", hit: b.hit, swell: !b.hit && i % 12 > 6 ? 1 : 0, lift: b.hit ? 3 : 2 };
      const skid = b.hit ? dust(0.55, i, 50, 1, 2).filter(([x]) => x < OX + 60) : [];
      // (On the a-file of a phone he's by the screen's edge: he starts no further left than this, so his palm isn't cut.)
      const pushed = slid(draw(p, [...(b.hit ? slap([-6, 34], 7, 3, 7, i * 20) : []), ...(tired && !b.hit ? sweat(28, 14, (i % 4) / 4) : [])]), -1 + 9 * far);
      return inRing({ ...pushed, specks: [...pushed.specks!, ...(b.hit ? dust(0.55, i, 50, 1, 2) : [])] });
    }
    // His heel is over the rope: he teeters on one leg, his arms going round.
    if (b.arm === "low" && b.dx === undefined) return inRing(slid(draw({ ...BRACED, y: 6, eyes: "hurt", worn: 3 }, sweat(28, 14, 0.5)), 8));
    if (b.arm === "low") {
      const [r, l] = REELING[(i * 2 + k) % 4]!;
      return inRing(slid(draw({ ...READY, x: b.dx, y: 1, lean: b.dx! > 0 ? 3 : -3, armR: r, armL: l, handR: "open", handL: "open", legR: [[13, 44], [10, 48]], legL: [[41, 49], [40, 55]], air: "R", eyes: "wide", mouth: "oh", worn: 3, lift: 3, bounce: k }, sweat(30, 10, k ? 0.8 : 0.2)), 3));
    }
    // Down he goes.
    const drop = b.bob === 4;
    return inRing(slid(draw({ ...SEATED, seated: drop ? "out" : undefined, y: drop ? 7 : 5, armR: [[3, 24], [2, 14]], armL: [[57, 24], [58, 14]], handR: "open", handL: "open", legR: [[11, 48], [5, 50]], legL: [[48, 50], [50, 55]], air: "R", eyes: "wide", mouth: "oh", lift: 3, bounce: 2 }), drop ? 0 : 2));
  };
}

/** No charges left: he folds his arms and shakes his head (400 ms). */
const REFUSES: Pose = { ...READY, y: 0, armR: [[8, 38], [33, 32]], armL: [[52, 38], [27, 35]], handR: "fist", handL: "fist", eyes: "shut", mouth: "flat" };
const cant = lazyAnim((): Anim => ({
  loop: false,
  frames: [
    { ms: 70, ...draw({ ...REFUSES, y: 1, bounce: -1 }) },
    { ms: 60, ...draw({ ...REFUSES, nod: [-2, 0] }) },
    { ms: 70, ...draw({ ...REFUSES, nod: [2, 0], phase: 1 }) },
    { ms: 70, ...draw({ ...REFUSES, nod: [-2, 0], phase: 2 }) },
    { ms: 70, ...draw({ ...REFUSES, nod: [1, 0], phase: 3 }) },
    { ms: 60, ...draw({ ...REFUSES, eyes: "open", mouth: "smile" }) },
  ],
}));

const like = (name: GodKingAnim, frame: (b: KingBeat, i: number, k: number) => Drawn, split?: (i: number) => number) => likeKing(name, frame, split);
/** Two pictures for his reeling (counted from the end, as the blows before it vary) and four for his bow. */
const standSplit = (name: GodKingAnim) => (i: number): number => {
  const left = GOD_KING.anims[name]!.frames.length - i;
  return left === 2 ? 4 : left >= 5 && left <= 7 ? 2 : 1;
};

const ANIMS: Record<GodKingAnim | "cant", Anim> = {
  cant,
  idle: like("idle", (_, i, k) => idleFrame(i, k), (i) => (i >= 9 && i <= 16 ? 2 : 1)),
  // He lands on his haunches, the dust going out from under him, and settles.
  appear: like("appear", (_, i) => [draw(LANDED, dust(0, 1, 30, 0, 14)), draw({ ...LANDED, y: 4, eyes: "open", bounce: 1 }, dust(0.5, 1, 30, 0, 14)), draw({ ...READY, y: 2, mouth: "grin" }, dust(0.85, 1, 30, 0, 14))][i]!),
  // His weight goes over, and up comes the leg.
  raise: like("raise", (_, i, k) => [draw({ ...READY, x: -1, y: 4, armR: [[5, 34], [10, 27]], handR: "open", eyes: "set", mouth: "flat" }), draw(HALFWAY), draw({ ...LIFT, legL: k ? LIFT.legL : [[46, 40], [57, 32]], y: k ? -1 : -2, bounce: k ? 0 : 1 }, k ? [] : slap([4, 0], 7, 8, 11, 25))][i]!, (i) => (i === 2 ? 2 : 1)),
  raised: like("raised", (_, i) => held(i)),
  // Down comes the foot, and all of him goes into one palm.
  point: like("point", (_, i, k) => {
    if (i === 0) return draw(LOADED, dust(0.2, 5, 51, 1, 0));
    if (i === 1) return draw(PUSH, [...gust([-25, 24], 7, false), ...dust(0.4, 6, 52, 1, 0)]);
    if (i === 2) return draw({ ...PUSH, x: k ? -5 : -6, phase: 1 + k }, k ? [] : gust([-30, 24], 10, true));
    if (i === 3) return draw(k ? { ...PUSH, x: -2, y: 2, lean: -2, armR: [[5, 32], [3, 24]], handR: "open", mouth: "flat", lift: 1 } : { ...PUSH, x: -4, armR: [[4, 28], [-4, 26]], mouth: "grit", phase: 3 });
    return draw(HALFWAY);
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // A palm, the other palm, then both.
  slash: like("slash", (_, i, k) => {
    if (i === 0) return draw({ ...LOADED, mouth: "shout" });
    if (i === 1) return draw(PUSH, gust([-25, 24], 6, false));
    if (i === 2) return k ? draw({ ...PUSH_L, x: -6 }, gust([-22, 26], 6, false)) : draw({ ...PUSH_L, armL: [[34, 33], [12, 29]], armR: [[4, 31], [-1, 28]], handR: "open" });
    if (i === 3) return k ? draw({ ...PUSH_BOTH, x: -5, phase: 2 }, gust([-28, 27], 10, true)) : draw({ ...PUSH_BOTH, phase: 1 }, [...gust([-25, 27], 9, false), ...dust(0.4, 7, 52, 1, 0)]);
    return draw({ ...HALFWAY, mouth: "grit" });
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // The stomp.
  lower: like("lower", (_, i, k) => (i ? draw({ ...READY, y: k ? 1 : 3, bounce: k ? 0 : 1 }, dust(k ? 0.9 : 0.6, 8, 32, 0, 14)) : k ? draw({ ...READY, x: 1, y: 5, bounce: -2, armR: [[5, 34], [9, 42]], eyes: "shut", mouth: "grit", lift: 2 }, dust(0.1, 8, 32, 0, 14)) : draw({ ...HALFWAY, eyes: "set" })), () => 2),
  // Down on his haunches, then all of him leaves the ground.
  leap: like("leap", (_, i, k) => {
    if (i === 0) return draw({ ...LANDED, y: 8, eyes: "set", lift: 0, bounce: 0 });
    const up: Pose = { ...LANDED, y: -5, armR: [[4, 18], [6, 6]], armL: [[56, 18], [54, 6]], legR: [[15, 49], [13, 53]], legL: [[45, 49], [47, 53]], air: "both", eyes: "wide", mouth: "shout", lift: 0, bounce: -2 };
    if (i === 1) return draw(up, dust(0.3, 6, 30, 0, 10));
    return draw({ ...up, y: -7, legR: [[11, 41 + (k % 2)], [14, 48 + (k % 2)]], legL: [[49, 42 - (k % 2)], [46, 49 - (k % 2)]], armR: [[3, 21], [k % 2 ? 1 : 3, 10]], armL: [[56, 21], [k % 2 ? 56 : 54, 10]], lift: 3, phase: k, bounce: 1 }, k ? [] : dust(0.8, 6, 30, 0, 10));
  }, (i) => (i === 2 ? 4 : 1)),
  lastStand: like("lastStand", lastStandFrame("lastStand"), standSplit("lastStand")),
  lastStandAttacked: like("lastStandAttacked", lastStandFrame("lastStandAttacked"), standSplit("lastStandAttacked")),
  fallen: like("fallen", (_, i) => fallenFrame(i)),
  // He looks up, puts his hands to his knees, stands, and his leg goes up again.
  rise: like("rise", (_, i, k) => {
    if (i === 0) return fallenFrame(0);
    if (i === 1) return inRing(draw({ ...SEATED, y: k ? 6 : 7, nod: [0, k ? 0 : 2], eyes: k ? "set" : "open", mouth: k ? "grit" : "flat", worn: 2 }));
    if (i === 2) return draw({ ...LANDED, y: k ? 4 : 7, armR: READY.armR, armL: READY.armL, handR: "flat", handL: "flat", eyes: "set", worn: 1, lift: 0, bounce: 0 }, k ? dust(0.8, 11) : []);
    if (i === 3) return draw(k ? HALFWAY : { ...READY, x: -1, y: 3, eyes: "set", mouth: "flat", armR: [[5, 32], [9, 24]], handR: "open" });
    return k ? held(k) : draw({ ...LIFT, y: -2, legL: [[46, 40], [57, 32]], bounce: 1 }, slap([4, 0], 7, 8, 11, 25));
  }, (i) => (i === 0 ? 1 : 2)),
  // His portraits: a palm up beside his face; and battle-worn.
  portrait: like("portrait", () => draw({ ...READY, y: 5, armR: [[6, 35], [6, 22]], handR: "open", eyes: "set", mouth: "smile", lift: 1 })),
  portraitHurt: like("portraitHurt", () => draw({ ...READY, y: 6, nod: [0, 1], eyes: "hurt", mouth: "grit", worn: 3 }, sweat(30, 14, 0.3))),
};

/**
 * A chroma's two looks: its color on his paint and headband, its partner's on his belt, the same on light skin and on dark. Only where a color would
 * be lost on one of them does it change.
 */
const dressed = chromaLooks(({ cloth: [a, b, c, d], trim: [e, f, g, h] }) => ({ 1: a, 2: b, 3: c, 4: d, 5: e, 6: f, 7: g, 8: h }));
type Look = Readonly<Record<string, string>>;
const ON_LIGHT: Readonly<Record<string, Look>> = {
  // (White would vanish on his skin: the lilac is there, and his belt is white.)
  pearl: { 1: "#d9c4fa", 2: "#a583dc", 3: "#8060b8", 4: "#5c4290", 5: "#ffffff", 6: "#f5f0fb", 7: "#d6c9ec", 8: "#a898c8" },
};
const ON_DARK: Readonly<Record<string, Look>> = {
  red: { 1: "#ff9384", 2: "#f0483f", 3: "#c02a2a", 4: "#87191f" },
  sage: { 1: "#e2ecd0", 2: "#b9cba2", 3: "#8fa37a", 4: "#647754" },
  cobalt: { 1: "#8fb6ff", 2: "#4a82f5", 3: "#2a58d0", 4: "#193a98" },
  // (The two darkest the other way round: his belt is dark, and its partner is on his skin.)
  midnight: { 1: "#eaf1ff", 2: "#bcd2ff", 3: "#8ea8e0", 4: "#647cb4", 5: "#5767a6", 6: "#323f74", 7: "#212b54", 8: "#131a35" },
  inferno: { 1: "#ffc46b", 2: "#ff8420", 3: "#d2551a", 4: "#8e2c14", 5: "#6a4144", 6: "#3d2325", 7: "#271618", 8: "#140b0d" },
  royal: { 1: "#d3b0ff", 2: "#a266ea", 3: "#7a3cc8", 4: "#532094" },
};
const CHROMA_LOOKS = Object.fromEntries(
  CHROMAS.flatMap(({ id }) => {
    const colors = () => dressed[chromaLook(id, "primary")]!;
    return [
      [chromaLook(id, "primary"), lazyTable(() => ({ ...colors(), ...ON_LIGHT[id] }))],
      [chromaLook(id, "secondary"), lazyTable(() => ({ ...colors(), ...ON_DARK[id], ...DARK }))],
    ];
  }),
);

export const SUMO: Character = {
  id: "sumo",
  boss: true,
  name: "The Sumo Wrestler",
  w: GOD_KING.w,
  h: GOD_KING.h,
  foot: GOD_KING.foot,
  palette: SUMO_PALETTE,
  halo: "#453c50",
  looks: { black: SUMO_BLACK, ...CHROMA_LOOKS },
  parts: PARTS,
  anims: ANIMS,
};

/** Where his push leaves his palm, and his palm held up over his head, from the top left of his square, in squares (KING_TIP). */
export const SUMO_TIP = { point: [-19 / SIZE, 28 / SIZE], raised: [4 / SIZE, -4 / SIZE] } as const;
/** The part of him his banners show. */
export const SUMO_PORTRAIT = { x: OX + 1, y: OY + 0, w: 50, h: 37 } as const;
