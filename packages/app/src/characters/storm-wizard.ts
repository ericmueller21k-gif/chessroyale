/**
 * The Storm Wizard: a champion (champions.ts), an old battle-mage in deep-blue robes with silver trim, a tall pointed
 * hat, a long white beard and a gnarled staff whose crystal holds a storm. Drawn facing front, light from the top left,
 * in the God King's frame (god-king.ts: 60 x 60, his feet at the bottom center) and to his size.
 *
 * He plays the God King's beats: every animation has his frames' times and cues (`likeKing`), each drawn in the wizard's
 * own pose. His bolt leaves the crystal. The `black` look, his own secondary colors, recolors his robes and hat only.
 */
import { canvas, edge, inEllipse, line, poly, shade, toGrid } from "./paint.ts";
import { lieDown, partSize, partsOnUse, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";
import { GOD_KING, GOD_KING_BOX, type ArmPose, type GodKingAnim, type KingBeat } from "./god-king.ts";
import { chromaLooks } from "./champion-chromas.ts";
import { likeKing } from "./champion-frames.ts";

export const STORM_WIZARD_PALETTE = {
  k: "#100f1c", // outline
  a: "#7ba0f2", // robes and hat, light to dark (the black look swaps these four)
  b: "#4468cf",
  c: "#2c4599",
  d: "#1d2c69",
  y: "#ffffff", // silver, light to dark
  g: "#d3dcea",
  G: "#95a2ba",
  h: "#5c6880",
  p: "#6a5bb8", // the cloak, light to dark
  P: "#47398a",
  q: "#2e2460",
  m: "#ffffff", // beard, brows and hair, light to dark
  M: "#e2e6ee",
  n: "#b4bccd",
  N: "#848da3",
  t: "#f3c7a0", // skin
  T: "#d59b74",
  S: "#a56d50",
  e: "#6fe6ff", // eyes
  E: "#e8fdff",
  l: "#b98a5a", // the staff's wood
  L: "#83593a",
  j: "#553625",
  f: "#ffffff", // the crystal and its lightning, white-hot to deep blue
  F: "#bdf4ff",
  o: "#5fd0ff",
  O: "#2f8df0",
  u: "#ffd873", // a brass buckle
  U: "#c08a35",
  r: "#e0342c", // the few stylized red drops
  R: "#8f1b1b",
  s: "#0b0a14", // tears in his robes
  z: "#0d0e12", // ground shadow
} as const;

/** Black: charcoal robes, a step lighter than black so he reads on the dark ground. Everything else stays. */
export const STORM_WIZARD_BLACK = { a: "#a4aabd", b: "#6a7085", c: "#474c5e", d: "#2d303d" } as const;

type Pt = readonly [number, number];
const { x: OX, y: OY, size: SIZE } = GOD_KING_BOX;

// ---- Head: his face, the hair under the hat, the hat.

const face: Part = {
  grid: [
    ".nMSSSSSSSSMn.",
    "nMSSSSSSSSSSMn",
    "MmmmmSTTmmmMMn",
    "MmSSSMTTMSSSMN",
    "MSSeESTTSeESTN",
    "MtSeeStTSeeSTN",
    "MttTTttTTTTTSN",
    "MmttttttTTTSMN",
    ".MmmttTTTSMMn.",
    ".MmmmmmmmMMMn.",
  ],
};

/** His nose, over the beard. */
const nose: Part = { grid: ["tT", "tT", "tT", "tT"].map((r, i) => (i > 1 ? `t${r}` : `.${r}`)).concat(".SS"), outline: false };

const hat = (): Part => {
  const cv = canvas(30, 21);
  // The cone, its tip bent over to his left.
  poly(cv, [[6, 17], [9, 11], [11, 6.5], [14, 3.2], [18, 2], [22, 3], [24.5, 5.6], [24, 7.8], [21.4, 6.4], [19.6, 6.8], [20.8, 10], [23.6, 17]], "b");
  shade(cv, (x, y) => cv[y]![x] !== ".", "ddcbba", (x, y) => 0.98 - 0.043 * (x - 5) - (y < 6 && x > 18 ? 0.1 : 0) - 0.006 * y);
  // Creases where it bends and slumps.
  line(cv, 14, 5, 19, 6, "c");
  line(cv, 12, 8, 17, 10, "c");
  line(cv, 17, 10, 20, 9, "d");
  // The silver band, a storm stone in its buckle.
  for (let x = 6; x <= 23; x++)
    for (const y of [13, 14, 15]) {
      if (cv[y]![x] === ".") continue;
      cv[y]![x] = y === 13 ? (x < 13 ? "y" : "g") : y === 14 ? (x < 11 ? "g" : x < 19 ? "G" : "h") : x < 13 ? "G" : "h";
    }
  for (const [x, y, k] of [[14, 12, "g"], [15, 12, "G"], [13, 13, "y"], [14, 13, "F"], [15, 13, "o"], [16, 13, "G"], [13, 14, "g"], [14, 14, "o"], [15, 14, "O"], [16, 14, "h"], [14, 15, "G"], [15, 15, "h"]] as const) cv[y]![x] = k;
  // The brim: wide, dipping at the ends, lit along its top, silver at its rim.
  shade(cv, inEllipse(15, 17.6, 14.8, 2.9), "ddcbba", (x, y) => 1.02 - 0.026 * x - 0.13 * (y - 15));
  for (let x = 0; x < 30; x++)
    for (let y = 20; y > 15; y--)
      if (cv[y]![x] !== ".") {
        cv[y]![x] = x < 10 ? "g" : x < 21 ? "G" : "h";
        break;
      }
  // A silver star on the cone.
  for (const [x, y, k] of [[12, 9, "y"], [11, 10, "g"], [12, 10, "y"], [13, 10, "g"], [12, 11, "g"]] as const) cv[y]![x] = k;
  return { grid: toGrid(cv) };
};

const beard = (): Part => {
  const cv = canvas(16, 23);
  poly(cv, [[0, 0], [16, 0], [16, 5], [15, 9], [13, 14], [11.5, 17], [9.5, 20], [8.2, 23], [7, 19.5], [4.5, 16.5], [3, 13], [1, 9], [0, 5]], "M");
  shade(cv, (x, y) => cv[y]![x] !== ".", "nnMMmm", (x, y) => 0.98 - 0.045 * x - 0.008 * y);
  // Locks: long strands down to the point.
  for (const [x0, to, k] of [[3, 6, "n"], [6, 8, "M"], [9, 8, "n"], [12, 9, "N"]] as const)
    for (let y = 4; y < 21; y++) {
      const x = Math.round(x0 + ((to - x0) * y) / 21 + Math.sin(y / 2.6) * 0.6);
      if (cv[y]?.[x] && cv[y]![x] !== ".") cv[y]![x] = k;
    }
  // The mustache over it, and his mouth.
  for (const [x, y] of [[2, 1], [3, 0], [4, 0], [5, 0], [6, 0], [1, 2], [2, 2], [3, 1], [4, 1], [5, 1], [6, 1], [9, 0], [10, 0], [9, 1], [10, 1], [11, 1], [11, 0], [12, 1], [13, 2]] as const) cv[y]![x] = "m";
  for (const [x, y, k] of [[1, 3, "n"], [2, 3, "n"], [3, 2, "n"], [4, 2, "n"], [5, 2, "N"], [6, 2, "N"], [7, 2, "S"], [8, 2, "S"], [9, 2, "N"], [10, 2, "N"], [11, 2, "n"], [12, 2, "n"], [13, 3, "N"], [14, 3, "N"]] as const) cv[y]![x] = k;
  edge(cv, 1, 0, "*", "N");
  return { grid: toGrid(cv) };
};

// ---- Body.

/** The robe: from his shoulders to a wide hem, a silver-edged stole down the front, folds, a silver hem. */
const robe = (): Part => {
  const cv = canvas(38, 34);
  poly(cv, [[9, 0], [29, 0], [31, 8], [31, 14], [34, 23], [37, 31], [36, 33], [31, 34], [25, 33], [19, 34], [13, 33], [7, 34], [2, 33], [1, 31], [4, 23], [7, 14], [7, 8]], "b");
  shade(cv, (x, y) => cv[y]![x] !== ".", "ddccbba", (x, y) => 0.93 - 0.021 * x - 0.004 * y);
  // Folds widening to the hem.
  for (const [x0, x1, k] of [[10, 5, "c"], [13, 10, "d"], [26, 29, "d"], [29, 34, "d"]] as const)
    for (let y = 13; y < 32; y++) {
      const x = Math.round(x0 + ((x1 - x0) * (y - 13)) / 19);
      if (cv[y]![x] !== ".") cv[y]![x] = k;
      if (y > 20 && cv[y]![x - 1] !== "." && k === "d") cv[y]![x - 1] = "c";
    }
  // The stole: a dark panel between two silver bands, a bolt woven on each.
  for (let y = 0; y < 34; y++) {
    const l = 15 - Math.round(y / 14);
    const r = 22 + Math.round(y / 14);
    for (let x = l; x <= r; x++) if (cv[y]![x] !== ".") cv[y]![x] = x < l + 1 ? "y" : x < l + 2 ? "g" : x > r - 1 ? "h" : x > r - 2 ? "G" : x < 19 ? "c" : "d";
  }
  // The belt, a brass buckle.
  for (let x = 7; x <= 31; x++) {
    if (cv[13]![x] !== ".") cv[13]![x] = x < 15 ? "y" : x < 24 ? "g" : "G";
    if (cv[14]![x] !== ".") cv[14]![x] = x < 13 ? "g" : x < 24 ? "G" : "h";
    if (cv[15]![x] !== ".") cv[15]![x] = x < 19 ? "h" : "h";
  }
  for (let y = 12; y <= 16; y++) for (let x = 17; x <= 21; x++) cv[y]![x] = y === 12 || x === 17 ? "u" : y === 16 || x === 21 ? "U" : "d";
  // The bolt woven on the panel, under the belt.
  for (const [x, y, k] of [[20, 23, "F"], [19, 24, "F"], [18, 25, "o"], [19, 25, "F"], [20, 25, "o"], [19, 26, "o"], [18, 27, "o"], [18, 28, "O"]] as const) cv[y]![x] = k;
  // The hem: two rows of silver.
  edge(cv, 0, 1, "*", "g", 2);
  edge(cv, 0, 1, "*", "G");
  for (let y = 28; y < 34; y++) for (let x = 24; x < 38; x++) if (cv[y]![x] === "g") cv[y]![x] = "G";
    else if (cv[y]![x] === "G" && x > 26) cv[y]![x] = "h";
  return { grid: toGrid(cv) };
};

/** The mantle over his shoulders: two layered points out to the sides, silver-edged, a clasp at each end. */
const mantle = (): Part => {
  const cv = canvas(40, 13);
  poly(cv, [[11, 0], [29, 0], [35, 2], [40, 7], [35, 8], [36, 12], [29, 10], [26, 13], [20, 10.5], [14, 13], [11, 10], [4, 12], [5, 8], [0, 7], [5, 2]], "b");
  shade(cv, (x, y) => cv[y]![x] !== ".", "dccbbaa", (x, y) => 1.04 - 0.018 * x - 0.03 * y);
  edge(cv, 0, 1, "*", "g");
  edge(cv, -1, 0, "*", "y");
  for (let y = 0; y < 13; y++) for (let x = 21; x < 40; x++) if (cv[y]![x] === "g") cv[y]![x] = x > 31 ? "h" : "G";
    else if (cv[y]![x] === "y") cv[y]![x] = "G";
  return { grid: toGrid(cv) };
};

const cloak = (): Part => {
  const cv = canvas(42, 36);
  poly(cv, [[6, 0], [28, 0], [33, 4], [36, 11], [39, 20], [42, 29], [39, 34], [37, 30], [34, 36], [31, 31], [27, 35], [22, 31], [17, 34], [12, 30], [7, 33], [3, 28], [2, 18], [4, 8]], "P");
  shade(cv, (x, y) => cv[y]![x] !== ".", "qPPpp", (x, y) => 0.95 - 0.013 * x - 0.01 * y);
  for (const [x0, bend] of [[22, 7], [29, 7]] as const)
    for (let y = 3; y < 36; y++) {
      const x = Math.round(x0 + (bend * y) / 36 + (y * y) / 260);
      if (cv[y]?.[x] && cv[y]![x] !== ".") cv[y]![x] = "q";
    }
  edge(cv, 1, 0, "*", "G");
  edge(cv, 0, 1, "*", "h");
  return { grid: toGrid(cv) };
};

const paintBoot = (left: boolean): Part => {
  const cv = canvas(10, 5);
  shade(cv, (x, y) => (left ? x >= (y > 2 ? 0 : 2) && x <= 9 : x <= (y > 2 ? 9 : 7)), "jjLLl", (x, y) => 0.95 - 0.07 * x - 0.08 * y);
  cv[2]![left ? 5 : 4] = "g";
  return { grid: toGrid(cv) };
};

const hand: Part = { grid: [".tt.", "tttT", "ttTT", ".TS."] };

const shadow = (): Part => {
  const cv = canvas(34, 3);
  shade(cv, inEllipse(17, 1.5, 17, 1.5), "z", () => 0.5);
  return { grid: toGrid(cv), outline: false };
};

// ---- Sleeves: from the shoulder through the elbow to a wide cuff at the wrist, silver-edged.

interface Placed {
  part: string;
  x: number;
  y: number;
}
function paintSleeve(s: Pt, e: Pt, f: Pt): { part: Part; x: number; y: number } {
  const x0 = Math.floor(Math.min(s[0], e[0], f[0]) - 7);
  const y0 = Math.floor(Math.min(s[1], e[1], f[1]) - 7);
  const cv = canvas(Math.ceil(Math.max(s[0], e[0], f[0]) + 7) - x0 + 1, Math.ceil(Math.max(s[1], e[1], f[1]) + 7) - y0 + 1);
  const seg = (a: Pt, b: Pt, r0: number, r1: number, cuff: boolean) => {
    const bx = b[0] - a[0];
    const by = b[1] - a[1];
    const l2 = bx * bx + by * by || 1;
    const l = Math.sqrt(l2);
    for (let y = 0; y < cv.length; y++)
      for (let x = 0; x < cv[0]!.length; x++) {
        const px = x0 + x - a[0];
        const py = y0 + y - a[1];
        const raw = (px * bx + py * by) / l2;
        // The cuff ends in a straight open mouth; a shoulder or an elbow is round.
        if (cuff && raw > 1) continue;
        const t = Math.max(0, Math.min(1, raw));
        const dx = px - t * bx;
        const dy = py - t * by;
        const d = Math.sqrt(dx * dx + dy * dy);
        const r = r0 + (r1 - r0) * t;
        if (d > r) continue;
        const light = 0.6 - (0.4 * dx) / r - (0.36 * dy) / r;
        const ramp = cuff && (1 - t) * l < 1.6 ? "hGgy" : "dcba";
        cv[y]![x] = ramp[Math.max(0, Math.min(3, Math.floor(light * 4)))]!;
      }
  };
  seg(s, e, 3.4, 3.6, false);
  seg(e, f, 3.4, 5, true);
  return { part: { grid: toGrid(cv) }, x: x0, y: y0 };
}

// ---- The staff: a gnarled shaft through his fist along `dir`, a silver claw and the storm crystal at its head.

type Charge = "lit" | "flare" | "dim";
const HEAD = 24; // from the fist to the crystal's middle
const BUTT = 20;
interface Staff {
  shaft: Part;
  gem: Part;
  r: number;
}
function paintStaff(dir: Pt, butt: number, mode: Charge, flick: number): Staff {
  const r = HEAD + 9;
  const n = Math.sqrt(dir[0] * dir[0] + dir[1] * dir[1]);
  const ux = dir[0] / n;
  const uy = dir[1] / n;
  const shaft = canvas(2 * r + 1, 2 * r + 1);
  const gem = canvas(2 * r + 1, 2 * r + 1);
  // How far across it's lit from: the side facing up and left.
  const side = uy - ux < 0 ? 1 : -1;
  for (let y = 0; y <= 2 * r; y++)
    for (let x = 0; x <= 2 * r; x++) {
      const px = x - r;
      const py = y - r;
      const along = px * ux + py * uy;
      const across = (-px * uy + py * ux) * side;
      const ac = Math.abs(across);
      // Gnarled: it wanders half a pixel, a knot here and there.
      const bend = Math.sin(along / 3.1) * 0.35;
      const knot = Math.abs(along - 9) < 1 || Math.abs(along + 8) < 1 ? 0.7 : 0;
      if (along >= -butt && along <= HEAD - 4 && Math.abs(across - bend) <= 1.3 + knot) shaft[y]![x] = across - bend > 0.35 ? "j" : across - bend > -0.45 ? "L" : "l";
      if (along > HEAD - 8 && along <= HEAD - 5 && ac <= 1.8) shaft[y]![x] = across > 0.6 ? "h" : across > -0.6 ? "G" : "y";
      // The claw: two silver prongs curving round the crystal.
      const g = along - HEAD;
      const ring = Math.sqrt(g * g + across * across * 0.82);
      if (ring > 4 && ring <= 5.5 && g < 2.6 && g > -5.4) shaft[y]![x] = across > 0 ? (g < -2 ? "h" : "G") : g < -2 ? "G" : "y";
      // The crystal: a long cut stone.
      const cut = ac / 2.9 + Math.abs(g) / (g > 0 ? 5.6 : 4.2);
      if (cut <= 1) gem[y]![x] = mode === "dim" ? (cut < 0.4 ? "O" : across < 0 ? "h" : "q") : cut < (mode === "flare" ? 0.6 : 0.36) ? "f" : across < 0.2 ? (cut < 0.8 ? "F" : "o") : cut < 0.6 + (flick % 3) * 0.12 ? "o" : "O";
    }
  return { shaft: { grid: toGrid(shaft) }, gem: { grid: toGrid(gem) }, r };
}

// ---- Poses: the God King's beats, in the wizard's own arms.

/** The staff arm (his right): elbow, fist and the staff's direction. `planted`: its foot on the ground, however low he is. */
type Arm = ArmPose | "dive";
const STAFF_ARM: Record<Arm, { e: Pt; f: Pt; dir: Pt; planted?: true }> = {
  hold: { e: [12, 32], f: [8, 36], dir: [0, -1], planted: true },
  mid: { e: [10, 26], f: [6, 22], dir: [-1, -5] },
  raise: { e: [8, 17], f: [8, 6], dir: [0, -1] },
  point: { e: [10, 25], f: [3, 20], dir: [-1, -1] },
  back: { e: [9, 17], f: [12, 7], dir: [1, -2] },
  across: { e: [10, 27], f: [3, 27], dir: [-1, 0] },
  down: { e: [11, 31], f: [6, 34], dir: [-5, 3] },
  low: { e: [12, 32], f: [9, 36], dir: [0, -1], planted: true },
  guard: { e: [11, 31], f: [6, 33], dir: [0, -1], planted: true },
  plant: { e: [12, 31], f: [9, 33], dir: [0, -1], planted: true },
  // (His Last Stand's dive: the crystal first.)
  dive: { e: [11, 25], f: [7, 27], dir: [0, 1] },
};
const SHOULDER_R: Pt = [18, 27];
const SHOULDER_L: Pt = [42, 27];
type Off = "hang" | "cast" | "ward" | "beard";
const OFF_ARM: Record<Off, { e: Pt; f: Pt }> = {
  hang: { e: [47, 33], f: [48, 39] },
  cast: { e: [50, 27], f: [54, 19] },
  ward: { e: [49, 31], f: [53, 26] },
  beard: { e: [47, 35], f: [39, 36] },
};

const EYES: Record<NonNullable<KingBeat["eyes"]>, Record<string, string>> = {
  glow: {},
  hot: { e: "#d6faff", E: "#ffffff" },
  dim: { e: "#4a7d99", E: "#89b4c7" },
  out: { e: "#a56d50", E: "#a56d50" },
};
/** A blow landing: his robes, cloak and beard flash red-white. */
const FLASH: Record<string, string> = { a: "#ffffff", b: "#ffd9d2", c: "#ff9e8f", d: "#c8453b", m: "#ffffff", M: "#ffd9d2", n: "#ff9e8f", N: "#c8453b", p: "#ffd9d2", P: "#ff9e8f", q: "#c8453b" };

/** Tears in his robes, worse at each level: the hat and mantle, then the chest and a sleeve, then the skirt. */
const TEARS: readonly (readonly Pt[])[] = [
  [[31, 8], [32, 9], [31, 10], [32, 11], [16, 25], [17, 26], [16, 27]],
  [[20, 33], [21, 34], [20, 35], [21, 36], [43, 26], [42, 27], [43, 28], [42, 29]],
  [[18, 47], [19, 48], [18, 49], [19, 50], [41, 45], [40, 46], [41, 47], [40, 48], [41, 49]],
];

const PARTS = partsOnUse({
  face: () => face,
  nose: () => nose,
  hat,
  beard,
  robe,
  mantle,
  cloak,
  bootL: () => paintBoot(true),
  bootR: () => paintBoot(false),
  hand: () => hand,
  shadow,
});
const SLEEVES = new Map<string, Placed>();
function sleeve(name: string, s: Pt, e: Pt, f: Pt): Placed {
  let at = SLEEVES.get(name);
  if (!at) {
    const { part, x, y } = paintSleeve(s, e, f);
    PARTS[name] = part;
    SLEEVES.set(name, (at = { part: name, x, y }));
  }
  return at;
}
const STAFFS = new Map<string, number>();
/** The staff's parts for a direction, a length under the fist and a charge: painted once each. */
function staff(dir: Pt, butt: number, mode: Charge, flick: number): { shaft: string; gem: string; r: number } {
  const key = `${dir[0]},${dir[1]}:${butt}:${mode}:${flick % 3}`;
  let r = STAFFS.get(key);
  if (r === undefined) {
    const made = paintStaff(dir, butt, mode, flick);
    PARTS[`shaft:${key}`] = made.shaft;
    PARTS[`gem:${key}`] = made.gem;
    STAFFS.set(key, (r = made.r));
  }
  return { shaft: `shaft:${key}`, gem: `gem:${key}`, r };
}
/** Where the crystal is in a pose (his drawing space): his bolts start there. */
function crystalAt(arm: Arm, dx = 0, up = 0): Pt {
  const { f, dir } = STAFF_ARM[arm];
  const n = Math.sqrt(dir[0] * dir[0] + dir[1] * dir[1]);
  return [Math.round(f[0] + dx + (dir[0] / n) * HEAD), Math.round(f[1] + up + (dir[1] / n) * HEAD)];
}

/** The way his free hand goes with a beat, unless the frame says. */
const offFor = (b: KingBeat): Off => (b.arm === "guard" ? "ward" : b.arm && ["raise", "point", "back", "across"].includes(b.arm) ? "cast" : "hang");

interface Look {
  arm?: Arm;
  off?: Off;
  /** Eyes shut (a blink). */
  blink?: boolean;
}
function wizardLayers(b: KingBeat, look: Look = {}): { layers: Layer[]; specks: Speck[] } {
  const crouch = b.crouch ?? 0;
  const up = crouch + (b.bob ?? 0);
  const dx = b.dx ?? 0;
  const wave = b.wave ?? 0;
  const A = (part: string, x: number, y: number, extra: Partial<Layer> = {}): Layer => ({ part, x: OX + x, y: OY + y, ...extra });
  const U = (part: string, x: number, y: number, extra: Partial<Layer> = {}): Layer => A(part, x + dx, y + up, extra);
  const armName = look.arm ?? b.arm ?? "hold";
  const arm = STAFF_ARM[armName];
  const offName = look.off ?? offFor(b);
  const off = OFF_ARM[offName];
  const fist: Pt = [arm.f[0] + dx, arm.f[1] + up];
  const { shaft, gem, r } = staff(arm.dir, arm.planted ? SIZE - 1 - fist[1] : BUTT, b.flame ?? "lit", b.flick ?? 0);
  const slR = sleeve(`sleeveR:${armName}`, SHOULDER_R, arm.e, arm.f);
  const slL = sleeve(`sleeveL:${offName}`, SHOULDER_L, off.e, off.f);
  const layers: Layer[] = [
    A("shadow", 13, SIZE - 2),
    A("cloak", 17 + dx, 23 + Math.min(1, up), { wave: { along: "rows", amp: b.waveAmp ?? 1.5, len: 22, phase: wave, pin: "top" } }),
    A("bootL", 18, 54),
    A("bootR", 32, 54),
    // (The hem stays on the ground: a crouch gathers the robe down over it.)
    A("robe", 11 + dx, 24 + Math.min(2, Math.max(0, up)), { wave: { along: "rows", amp: 0.8, len: 26, phase: wave + 1, pin: "top" } }),
    { part: slL.part, x: OX + slL.x + dx, y: OY + slL.y + up },
    A("hand", off.f[0] + dx - 2, off.f[1] + up - 2),
    { part: shaft, x: OX + fist[0] - r, y: OY + fist[1] - r },
    { part: gem, x: OX + fist[0] - r, y: OY + fist[1] - r },
    { part: slR.part, x: OX + slR.x + dx, y: OY + slR.y + up },
    A("hand", fist[0] - 2, fist[1] - 2),
    U("mantle", 10, 24),
    U("face", 23, 17),
    U("beard", 22, 25, { wave: { along: "rows", amp: 1.2, len: 20, phase: wave + 2, pin: "top" } }),
    U("nose", 28, 21),
    U("hat", 15, -1),
  ];
  const specks: Speck[] = [];
  for (const tear of TEARS.slice(0, b.cracks ?? 0)) tear.forEach(([x, y], i) => specks.push([OX + x + dx, OY + y + up, "s"], ...(i % 2 ? [] : [[OX + x + dx + 1, OY + y + up, "a"] as Speck])));
  return { layers, specks };
}

// ---- Lightning as specks.

/** Deterministic noise (no trig, so every browser draws the same pixels). */
function hash(a: number, b: number): number {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** A jagged spark from a point, `n` pixels long, walking outward along (ux, uy). */
function spark([x0, y0]: Pt, ux: number, uy: number, from: number, n: number, seed: number): Speck[] {
  const out: Speck[] = [];
  let side = 0;
  for (let i = 0; i < n; i++) {
    if (i) side += hash(seed, i) < 0.5 ? -1 : 1;
    const d = from + i;
    out.push([OX + Math.round(x0 + ux * d - uy * side * 0.8), OY + Math.round(y0 + uy * d + ux * side * 0.8), i < n / 3 ? "f" : i < (2 * n) / 3 ? "F" : "o"]);
  }
  return out;
}
const DIRS: readonly Pt[] = [[1, 0], [0.7, -0.7], [0, -1], [-0.7, -0.7], [-1, 0], [-0.7, 0.7], [0, 1], [0.7, 0.7]];
/** Sparks crackling off the crystal: `n` of them, `len` long, their ways changing with the frame. */
const crackle = (at: Pt, seed: number, n: number, len: number): Speck[] => Array.from({ length: n }, (_, j) => DIRS[(Math.floor(hash(seed, 1) * 8) + Math.floor((j * 8) / n)) % 8]!).flatMap(([ux, uy], j) => spark(at, ux, uy, 6, len, seed * 11 + j));
/** The ward he holds up against the blows: a half ring of lightning before him, breaking up as it fails (`gaps` of 3). */
function ward(i: number, gaps: number): Speck[] {
  const out: Speck[] = [];
  for (let a = 0; a <= 100; a++) {
    const t = Math.PI * (1.04 + (0.92 * a) / 100);
    if (hash(a >> 3, i % 5) * 3 < gaps) continue;
    const r = 1 + (hash(a >> 1, i) - 0.5) * 0.06;
    out.push([OX + 30 + Math.round(Math.cos(t) * 32 * r), OY + 40 + Math.round(Math.sin(t) * 46 * r), hash(a, i + 9) < 0.35 ? "f" : a % 3 ? "o" : "F"]);
  }
  return out;
}
/** The crescent of lightning his staff cuts in a strike. */
function arc(fade: boolean): Speck[] {
  const out: Speck[] = [];
  for (let a = 0; a <= 44; a++) {
    const t = ((a / 44) * Math.PI) / 2 + 0.15;
    const jag = (hash(a >> 2, 3) - 0.5) * 3;
    const x = SHOULDER_R[0] - Math.round((28 + jag) * Math.sin(t));
    const y = SHOULDER_R[1] - Math.round((29 + jag) * Math.cos(t));
    if (fade && a % 2) continue;
    out.push([OX + x, OY + y, fade ? "o" : "f"], [OX + x + 1, OY + y + 1, fade ? "O" : "F"]);
  }
  return out;
}
/** His eyes blazing: short streaks out to either side. */
const eyeFlare = (b: KingBeat, n: number): Speck[] => Array.from({ length: n }, (_, d): Speck[] => {
  const y = OY + 21 + (b.crouch ?? 0) + (b.bob ?? 0);
  const x = OX + (b.dx ?? 0);
  return [[x + 22 - d, y, d ? "e" : "E"], [x + 37 + d, y, d ? "e" : "E"]];
}).flat();

// ---- Frames.

type Drawn = Omit<Frame, "ms" | "cue">;
function draw(b: KingBeat, look: Look = {}, sparks: readonly Speck[] = []): Drawn {
  const { layers, specks } = wizardLayers(b, look);
  return { layers, specks: [...specks, ...sparks], pal: { ...(look.blink ? { e: "#a56d50", E: "#a56d50", k: "#100f1c" } : EYES[b.eyes ?? "glow"]), ...(b.hit ? FLASH : {}) } };
}
const crystal = (b: KingBeat): Pt => crystalAt(b.arm ?? "hold", b.dx, (b.crouch ?? 0) + (b.bob ?? 0));

/** Fallen: on his side, his robes torn, his eyes shut, the crystal dark but for a last flicker, his hat fallen beside him. */
function fallenFrame(i: number): Drawn {
  const { layers, specks } = wizardLayers({ arm: "low", flame: "dim", cracks: 3, waveAmp: 0 });
  const keep = (l: Layer) => !/^(shaft|gem|hat|shadow|cloak)/.test(l.part);
  const turned = lieDown(PARTS, { layers: layers.filter(keep), specks: specks.slice(14) }, 0, 0);
  // (Set down by the robe and the hand under him: a sleeve's own box is wider than its drawing.)
  let [x0, x1, y1] = [Infinity, -Infinity, -Infinity];
  for (const l of turned.layers) {
    if (l.part.startsWith("sleeve")) continue;
    const [w, h] = partSize(PARTS[l.part]!, l.rot ?? 0);
    [x0, x1, y1] = [Math.min(x0, l.x), Math.max(x1, l.x + w), Math.max(y1, l.y + h)];
  }
  const sx = OX + 36 - Math.round((x0 + x1) / 2);
  const sy = OY + SIZE - 3 - y1;
  const st = staff([-1, 0], 14, "dim", 0);
  const fist: Pt = [44, SIZE - 7];
  const lit = i % 6 === 2 || i % 6 === 3;
  return {
    layers: [
      { part: "shadow", x: OX + 13, y: OY + SIZE - 2 },
      ...turned.layers.map((l) => ({ ...l, x: l.x + sx, y: l.y + sy })),
      { part: "hat", x: OX - 6, y: OY + SIZE - 22 },
      { part: st.shaft, x: OX + fist[0] - st.r, y: OY + fist[1] - st.r },
      { part: st.gem, x: OX + fist[0] - st.r, y: OY + fist[1] - st.r },
    ],
    specks: [...turned.specks.map(([x, y, k]): Speck => [x + sx, y + sy, k]), ...(lit ? spark([fist[0] - HEAD, fist[1]], 0, -1, 4, 3, i) : [])],
    pal: EYES.out,
  };
}

const like = (name: GodKingAnim, frame: (b: KingBeat, i: number) => Drawn) => likeKing(name, (b, i) => (b.fallen !== undefined ? fallenFrame(b.fallen) : frame(b, i)));
const standing = (b: KingBeat, i: number) => draw(b, {}, crackle(crystal(b), i, b.flame === "flare" ? 3 : 1, b.flame === "flare" ? 5 : 3));

const ANIMS: Record<GodKingAnim, ReturnType<typeof likeKing>> = {
  // Standing by: he breathes, his beard and cloak stir, the crystal spits a spark now and then, he blinks and strokes his beard.
  idle: like("idle", (b, i) => draw(b, { blink: i === 4 || i === 16, off: i >= 13 && i <= 21 ? "beard" : "hang" }, i % 6 < 2 ? crackle(crystal(b), i >> 1, 2, 4) : [])),
  appear: like("appear", standing),
  raise: like("raise", (b, i) => draw(b, {}, i ? [...crackle(crystal(b), i, 5, 6 + i), ...eyeFlare(b, 3)] : [])),
  raised: like("raised", (b, i) => draw(b, {}, [...crackle(crystal(b), i, 4, 6), ...spark([OFF_ARM.cast.f[0], OFF_ARM.cast.f[1] + (b.bob ?? 0)], 0, -1, 4, 4, i)])),
  point: like("point", (b, i) => draw(b, {}, i === 1 || i === 2 ? [...crackle(crystal(b), i, 8, 4 + 2 * i), ...eyeFlare(b, 2)] : crackle(crystal(b), i, 2, 4))),
  slash: like("slash", (b, i) => draw(b, {}, i === 1 ? arc(false) : i === 2 ? arc(true) : crackle(crystal(b), i, 2, 4))),
  lower: like("lower", standing),
  leap: like("leap", standing),
  lastStand: like("lastStand", lastStandFrame),
  lastStandAttacked: like("lastStandAttacked", lastStandFrame),
  fallen: like("fallen", (_, i) => fallenFrame(i)),
  rise: like("rise", (b, i) => draw(b, {}, i === 4 ? [...crackle(crystal(b), i, 6, 7), ...eyeFlare(b, 3)] : [])),
  // His portraits: the staff beside his face, its crystal blazing; and battle-worn.
  portrait: like("portrait", (b) => draw({ ...b, arm: "guard" }, { off: "cast" }, [...crackle(crystalAt("guard"), 5, 5, 6), ...eyeFlare(b, 3)])),
  portraitHurt: like("portraitHurt", (b) => draw({ ...b, arm: "guard" }, { off: "hang" }, [[OX + 34, OY + 22, "r"], [OX + 34, OY + 23, "R"], [OX + 25, OY + 30, "r"], [OX + 25, OY + 31, "R"], [OX + 15, OY + 26, "r"]])),
};
/** His Last Stand: the dive and the crash, his ward up over the square, failing under the blows, then his fall. */
function lastStandFrame(b: KingBeat, i: number): Drawn {
  if (b.arm === "guard") return draw(b, {}, [...ward(i, b.flame === "dim" ? 1.9 : b.hit ? 0.2 : 0.5 + (b.cracks ?? 0) * 0.35), ...crackle(crystal(b), i, 2, 3)]);
  if (b.arm === "low" && b.flame === "flare") return draw(b, { arm: "dive", off: "cast" }, crackle(crystalAt("dive", 0, b.bob), i, 4, 5));
  return b.flame === "flare" ? standing(b, i) : draw(b);
}

export const STORM_WIZARD: Character = {
  id: "storm-wizard",
  boss: true,
  name: "The Storm Wizard",
  w: GOD_KING.w,
  h: GOD_KING.h,
  foot: GOD_KING.foot,
  palette: STORM_WIZARD_PALETTE,
  halo: "#26314f",
  // A chroma: his robes and hat in its color, their silver in its partner's, his cloak in its deep one.
  looks: { black: STORM_WIZARD_BLACK, ...chromaLooks(({ cloth: [a, b, c, d], trim: [y, g, G, h], cloak: [p, P, q] }) => ({ a, b, c, d, y, g, G, h, p, P, q })) },
  parts: PARTS,
  anims: ANIMS,
};

/** Where the crystal is, from the top-left of his square, in squares: pointed, and held up (KING_TIP). */
const inSquares = ([x, y]: Pt): Pt => [x / SIZE, y / SIZE];
export const STORM_WIZARD_TIP = { point: inSquares(crystalAt("point")), raised: inSquares(crystalAt("raise")) };
/** The part of him his banners show: the staff's crystal, his hat and face, down to his beard. */
export const STORM_WIZARD_PORTRAIT = { x: OX - 1, y: OY - 2, w: 50, h: 37 } as const;
