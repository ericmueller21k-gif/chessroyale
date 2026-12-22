/**
 * The Storm Wizard: a champion (champions.ts), an old battle-mage in deep-blue robes with silver trim, a tall pointed
 * hat, a long white beard and a gnarled staff whose crystal holds a storm. Drawn facing front, light from the top left,
 * in the God King's frame (god-king.ts: 60 x 60, his feet at the bottom center) and to his size.
 *
 * Only the God King's timing is his (`likeKing`: the frames' times and cues); every move is his own: he raises a small cloud over his
 * palm as he waits, calls the storm down into his crystal and hangs off the ground under it, swings a lash of lightning, rides a
 * whirlwind into his Last Stand and holds the square inside a cyclone, and loses his hat as he falls and puts it back on as he gets up.
 * His bolt leaves the crystal; his own storm on the board is storm-wizard-fx.tsx. The `black` look, his own secondary colors, recolors his robes and hat only.
 */
import { canvas, edge, fromGrid, inEllipse, line, poly, shade, toGrid } from "./paint.ts";
import { lazyAnim, lieDown, partSize, partsOnUse, type Anim, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";
import { GOD_KING, GOD_KING_BOX, type GodKingAnim, type KingBeat } from "./god-king.ts";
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
  w: "#d5deee", // storm clouds and wind, light to dark
  W: "#98a5c4",
  x: "#626e90",
  X: "#3d4664",
} as const;

/** His own secondary: silver robes and a dark cloak, far from every chroma (the charcoal before was close to Pearl's plum gray). */
export const STORM_WIZARD_BLACK = { a: "#dfe5f0", b: "#a9b2c4", c: "#7d869b", d: "#555d71", p: "#3b4256", P: "#2a3040", q: "#1b1f2b" } as const;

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

/** His bald crown with his hat gone, white hair over his ears. */
const bare: Part = {
  grid: [
    ".....ttttttT....",
    "...tttttttTTTT..",
    "..tmtttttttTTTS.",
    ".mttttttttTTTTSn",
    "mmttttttttTTTTSM",
    "mMMttttttTTTTSMn",
    "mmMttttttTTTTMMn",
    "MmMMtttttTTTMMMn",
    "nMMmttttTTTSMMnn",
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
  // The stole: a dark panel between two silver bands.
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
function paintStaff([ux, uy]: Pt, butt: number, mode: Charge, flick: number): { shaft: Part; gem: Part; r: number } {
  const r = HEAD + 9;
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

const STAFFS = new Map<string, number>();
/** The staff's parts at an angle, a length under the fist and a charge: painted once each. */
function staff(deg: number, butt: number, mode: Charge, flick: number): { shaft: string; gem: string; r: number } {
  const key = `${deg}:${butt}:${mode}:${flick % 3}`;
  let r = STAFFS.get(key);
  if (r === undefined) {
    const made = paintStaff(way(deg), butt, mode, flick);
    PARTS[`shaft:${key}`] = made.shaft;
    PARTS[`gem:${key}`] = made.gem;
    STAFFS.set(key, (r = made.r));
  }
  return { shaft: `shaft:${key}`, gem: `gem:${key}`, r };
}

// ---- Poses. A pose is a set of joints, a wind and what his hat is doing, so every beat of the God King's is a move of his own.

type Limb = readonly [elbow: Pt, fist: Pt];
interface Pose {
  /** His body sideways, and down as his knees bend: the hem stays on the ground, the robe gathering over it. */
  x?: number;
  y?: number;
  /** Off the ground by this much, robe and all. */
  lift?: number;
  /** His shoulders and head, sideways from his hem. */
  lean?: number;
  /** His head's own nod. */
  nod?: Pt;
  /** The staff arm (his right, on our left), the staff's angle from straight up (clockwise, in degrees), and whether its foot is on the ground. */
  armR: Limb;
  staff: number;
  planted?: boolean;
  armL: Limb;
  /** His left arm before his beard (stroking it, or at his hat). */
  over?: boolean;
  /** The wind: how hard it blows his beard, robe, cloak and hat to our right (less than 0: to our left), and its flutter (of 8). */
  wind?: number;
  phase?: number;
  /** The cloak streaming out behind him, off his back. */
  fly?: boolean;
  /** The cloak blown up over him (he's coming down). */
  falling?: boolean;
  /** On his head, off it (gone), or somewhere else: its top left, its quarter turns. */
  hat?: "on" | "off" | { x: number; y: number; rot?: 0 | 1 | 2 | 3; before?: boolean };
  eyes?: keyof typeof EYES;
  charge?: Charge;
  flick?: number;
  tears?: number;
  hit?: boolean;
}

const SHOULDER_R: Pt = [18, 27];
const SHOULDER_L: Pt = [42, 27];

const EYES = {
  glow: {},
  hot: { e: "#d6faff", E: "#ffffff" },
  dim: { e: "#4a7d99", E: "#89b4c7" },
  shut: { e: "#a56d50", E: "#a56d50" },
} as const satisfies Record<string, Record<string, string>>;
/** A blow landing: his robes, cloak and beard flash red-white. */
const FLASH: Record<string, string> = { a: "#ffffff", b: "#ffd9d2", c: "#ff9e8f", d: "#c8453b", m: "#ffffff", M: "#ffd9d2", n: "#ff9e8f", N: "#c8453b", p: "#ffd9d2", P: "#ff9e8f", q: "#c8453b" };
/** A shape of lightning: all of him white-hot. */
const BLAZE: Record<string, string> = Object.fromEntries(Object.keys(STORM_WIZARD_PALETTE).filter((k) => !"kzwWxXfFoO".includes(k)).map((k) => [k, "dcjNnqPhSRUL".includes(k) ? "#bdf4ff" : "#ffffff"]));

/** Tears in his robes, worse at each level: a sleeve, then the chest, then the skirt. */
const TEARS: readonly (readonly Pt[])[] = [
  [[16, 25], [17, 26], [16, 27], [43, 26], [42, 27], [43, 28]],
  [[20, 33], [21, 34], [20, 35], [21, 36], [38, 30], [39, 31], [38, 32]],
  [[18, 47], [19, 48], [18, 49], [19, 50], [41, 45], [40, 46], [41, 47], [40, 48], [41, 49]],
];

const PARTS = partsOnUse({
  face: () => face,
  bare: () => bare,
  nose: () => nose,
  mantle,
  bootL: () => paintBoot(true),
  bootR: () => paintBoot(false),
  hand: () => hand,
  shadow,
});
const placed = new Map<string, { x: number; y: number }>();
/** A part painted the first time a frame draws it, and where its top left goes. */
function part(name: string, paint: () => { part: Part; x?: number; y?: number }): { part: string; x: number; y: number } {
  let at = placed.get(name);
  if (!at) {
    const p = paint();
    PARTS[name] = p.part;
    placed.set(name, (at = { x: p.x ?? 0, y: p.y ?? 0 }));
  }
  return { part: name, ...at };
}

/** A part's rows slid sideways: `by(t)` pixels at `t` of the way down it. */
function slid(p: Part, by: (t: number) => number): { part: Part; x: number } {
  const n = p.grid.length;
  const steps = p.grid.map((_, y) => Math.round(by(n < 2 ? 0 : y / (n - 1))));
  const lo = Math.min(...steps);
  const w = Math.max(...p.grid.map((r) => r.length));
  const hi = Math.max(...steps);
  return { part: { ...p, grid: p.grid.map((r, y) => ".".repeat(steps[y]! - lo) + r.padEnd(w, ".") + ".".repeat(hi - steps[y]!)) }, x: lo };
}
/** The flutter `t` of the way along cloth, at a phase of 8. */
const flutter = (phase: number, t: number, turns = 1): number => Math.sin((phase * Math.PI) / 4 - t * turns * 2 * Math.PI);
const eighth = (n = 0): number => ((Math.round(n) % 8) + 8) % 8;
/** A wind in eighths, so one like another shares its cloth. */
const gust = (w = 0): number => Math.round(w * 8) / 8;

/** The bolt woven on the robe's panel: a zigzag, drawn once the robe is bent, so it keeps its shape in every pose. */
const WOVEN = ["..FF", ".FF.", "FFF.", "..Fo", ".Fo.", "Fo..", "O..."] as const;
/** The robe, `down` rows of its skirt gathered up, its top `lean` over, its hem in the wind. */
const robeIn = (down: number, lean: number, wind: number, phase: number) =>
  part(`robe:${down}:${lean}:${wind}:${phase}`, () => {
    const grid = robe().grid;
    // (The gathered rows come evenly out of the skirt, under the belt and over the hem.)
    const gone = new Set(Array.from({ length: down }, (_, i) => 17 + Math.round((i * 13) / Math.max(1, down))));
    const { part: p, x } = slid({ grid: grid.filter((_, y) => !gone.has(y)) }, (t) => lean * Math.max(0, 1 - t * 1.4) + wind * 5 * t * t + (0.6 + Math.abs(wind) * 1.2) * t * flutter(phase, t));
    // (Its place is the panel's, between its silver bands, on the row its middle is on; a skirt gathered too short for it has none.)
    const top = p.grid.length - 4 - WOVEN.length;
    const mid = p.grid[top + 3]!.indexOf("gc") + 2;
    if (top < 17 || mid < 2) return { part: p, x };
    const cv = fromGrid(p.grid);
    WOVEN.forEach((row, j) => [...row].forEach((k, i) => k !== "." && (cv[top + j]![mid + i] = k)));
    return { part: { ...p, grid: toGrid(cv) }, x };
  });
/** His beard, `long` rows of it: on his knees its end is on the ground. */
const beardIn = (long: number, wind: number, phase: number) => part(`beard:${long}:${wind}:${phase}`, () => slid({ grid: beard().grid.slice(0, long) }, (t) => wind * 13 * t ** 1.5 + (0.9 + Math.abs(wind) * 1.6) * t * flutter(phase, t, 1.2)));
/** The silver crescent moon on his hat, drawn once the cone is bent, as the robe's bolt is. */
const MOON = [".yyd.", "yyddd", "yyddd", "yyddy", ".yyg."] as const;
/** The hat, its cone bent by the wind. */
const hatIn = (wind: number, phase: number) =>
  part(`hat:${wind}:${phase}`, () => {
    const plain = hat();
    const { part: p, x } = slid(plain, (t) => (t > 0.6 ? 0 : wind * 5 * ((0.6 - t) / 0.6) ** 1.3 + Math.abs(wind) * (0.6 - t) * 2 * flutter(phase, t)));
    const cv = fromGrid(p.grid);
    const edgeAt = (grid: Part["grid"]) => grid[9]!.search(/[^.]/);
    MOON.forEach((row, j) => [...row].forEach((k, i) => k !== "." && (cv[7 + j]![12 + i + edgeAt(p.grid) - edgeAt(plain.grid)] = k)));
    return { part: { ...p, grid: toGrid(cv) }, x };
  });
/** The cloak hanging at his back. */
const cloakIn = (down: number, wind: number, phase: number) =>
  part(`cloak:${down}:${wind}:${phase}`, () => {
    const grid = cloak().grid;
    return slid({ grid: grid.slice(0, 14).concat(grid.slice(14 + down)) }, (t) => wind * 7 * t * t + (1.2 + Math.abs(wind)) * t * flutter(phase + 2, t));
  });
/** The cloak streaming out to our right, its torn end beating; `up`: how high its end flies. */
const flyingCloak = (up: number, phase: number) =>
  part(`flying:${up}:${phase}`, () => {
    const cv = canvas(32, 48);
    const mid = 24;
    for (let x = 0; x < 30; x++) {
      const t = x / 29;
      const beat = flutter(phase, t, 1.1) * 3.4 * t;
      const top = mid - 9 * (1 - t) - up * t ** 1.3 + beat + 1.5 * t;
      const low = mid + 11 - up * 0.55 * t + 7 * Math.sin(t * Math.PI * 0.8) + beat * 1.2;
      // (Its end is torn into three points.)
      for (let y = Math.round(top); y <= Math.round(low); y++) {
        const v = (y - top) / Math.max(1, low - top);
        if (t > 0.72 && Math.abs(((v * 3) % 1) - 0.5) * 2 > 1.25 - (t - 0.72) * 4) continue;
        const fold = Math.sin(v * 9 - t * 3 + (phase * Math.PI) / 8);
        if (cv[y]) cv[y]![x] = v < 0.07 ? "G" : fold > 0.55 ? "p" : fold > -0.35 ? "P" : "q";
      }
    }
    return { part: { grid: toGrid(cv) }, y: -mid };
  });

const near = (p: Pt) => p.map((n) => Math.round(n * 2) / 2).join(",");
/** Which way an angle points (0 is up, clockwise). */
const way = (deg: number): Pt => [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];
const upBy = (p: Pose): number => (p.y ?? 0) - (p.lift ?? 0);
const fistOf = (p: Pose): Pt => [Math.round(p.armR[1][0] + (p.x ?? 0) + (p.lean ?? 0)), Math.round(p.armR[1][1] + upBy(p))];
const palmOf = (p: Pose): Pt => [Math.round(p.armL[1][0] + (p.x ?? 0) + (p.lean ?? 0)), Math.round(p.armL[1][1] + upBy(p))];
/** Where the crystal is in a pose (his drawing space): his bolts start there. */
function crystalOf(p: Pose): Pt {
  const [fx, fy] = fistOf(p);
  const [ux, uy] = way(p.staff);
  return [Math.round(fx + ux * HEAD), Math.round(fy + uy * HEAD)];
}

function figure(p: Pose): { layers: Layer[]; specks: Speck[] } {
  const x = p.x ?? 0;
  const lift = p.lift ?? 0;
  const lean = p.lean ?? 0;
  const down = Math.max(0, Math.round(p.y ?? 0));
  const up = upBy(p);
  const [nx, ny] = p.nod ?? [0, 0];
  const wind = gust(p.wind);
  const phase = eighth(p.phase);
  const hx = x + lean + nx;
  const hy = up + ny;
  const A = (at: { part: string; x: number; y: number }, X: number, Y: number, extra: Partial<Layer> = {}): Layer => ({ part: at.part, x: OX + Math.round(X + at.x), y: OY + Math.round(Y + at.y), ...extra });
  const P = (name: string, X: number, Y: number, extra: Partial<Layer> = {}): Layer => A({ part: name, x: 0, y: 0 }, X, Y, extra);
  const sleeve = (side: string, s: Pt, [e, f]: Limb): Layer => {
    const m = part(`sleeve${side}:${near(e)}:${near(f)}`, () => paintSleeve(s, e, f));
    return A(m, x + lean, up);
  };
  const fist = fistOf(p);
  const st = staff(p.staff, p.planted ? SIZE - 1 - fist[1] : BUTT, p.charge ?? "lit", p.flick ?? 0);
  const left = [sleeve("L", SHOULDER_L, p.armL), P("hand", palmOf(p)[0] - 2, palmOf(p)[1] - 2)];
  const hatAt = p.hat ?? "on";
  const loose = typeof hatAt === "object" ? P(hatIn(0, 0).part, hatAt.x, hatAt.y, { rot: hatAt.rot ?? 0 }) : null;
  const layers: Layer[] = [
    P("shadow", 13, SIZE - 2),
    p.fly ? A(flyingCloak(p.falling ? 16 : 5 + Math.min(8, down), phase), 32 + x + lean, 34 + up) : A(cloakIn(Math.min(down, 20), wind, phase), 17 + x + lean, 23 + up),
    P("bootL", 18 + (lift ? x : 0), 54 - lift),
    P("bootR", 32 + (lift ? x : 0), 54 - lift),
    ...(loose && typeof hatAt === "object" && hatAt.before === false ? [loose] : []),
    A(robeIn(Math.min(down, 13), lean, wind, phase), 11 + x, 24 + up),
    ...(p.over ? [] : left),
    { part: st.shaft, x: OX + fist[0] - st.r, y: OY + fist[1] - st.r },
    { part: st.gem, x: OX + fist[0] - st.r, y: OY + fist[1] - st.r },
    sleeve("R", SHOULDER_R, p.armR),
    P("hand", fist[0] - 2, fist[1] - 2),
    P("mantle", 10 + x + lean, 24 + up),
    P("face", 23 + hx, 17 + hy),
    ...(hatAt === "on" ? [] : [P("bare", 22 + hx, 10 + hy)]),
    A(beardIn(Math.min(23, SIZE - 27 - hy), wind, phase), 22 + hx, 25 + hy),
    P("nose", 28 + hx, 21 + hy),
    ...(p.over && loose ? left : []),
    ...(hatAt === "on" ? [A(hatIn(wind, phase), 15 + hx, hy - 1)] : loose && typeof hatAt === "object" && hatAt.before !== false ? [loose] : []),
    ...(p.over && !loose ? left : []),
  ];
  const specks: Speck[] = [];
  // (A tear low in the skirt keeps its place as he crouches.)
  for (const tear of TEARS.slice(0, p.tears ?? 0))
    tear.forEach(([X, Y], i) => specks.push([OX + X + x + lean, OY + Math.min(SIZE - 5, Y + up), "s"], ...(i % 2 ? [] : [[OX + X + x + lean + 1, OY + Math.min(SIZE - 5, Y + up), "a"] as Speck])));
  return { layers, specks };
}

// ---- His storm: lightning, clouds, wind and rain. Specks are drawn before him; a `backdrop` behind.

/** Deterministic noise, 0 to 1. */
export function hash(a: number, b: number): number {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const speck = (x: number, y: number, k: string): Speck => [OX + Math.round(x), OY + Math.round(y), k];
/** Specks as a part drawn behind him, painted once a `name`. */
function backdrop(name: string, make: () => readonly Speck[], outline = false): Layer {
  const m = part(name, () => {
    const all = make();
    const xs = all.map(([x]) => x);
    const ys = all.map(([, y]) => y);
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
    const cv = canvas(Math.max(...xs) - x0 + 1, Math.max(...ys) - y0 + 1);
    for (const [x, y, k] of all) cv[y - y0]![x - x0] = k;
    return { part: { grid: toGrid(cv), outline }, x: x0, y: y0 };
  });
  return m;
}
/** A lightning bolt from one point to another: jagged, white-hot, a blue edge, `forks` splitting off it. */
function lightning(a: Pt, b: Pt, seed: number, { forks = 0, thin = false, rough = 0.16 } = {}): Speck[] {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy) || 1;
  const n = Math.max(2, Math.round(len / 5));
  const pts: Pt[] = Array.from({ length: n + 1 }, (_, i) => {
    const off = i === 0 || i === n ? 0 : (hash(seed, i) - 0.5) * 2 * Math.min(6, len * rough);
    return [a[0] + (dx * i) / n - (dy / len) * off, a[1] + (dy * i) / n + (dx / len) * off];
  });
  const edge: Speck[] = [];
  const core: Speck[] = [];
  for (let i = 0; i < n; i++) {
    const [p, q] = [pts[i]!, pts[i + 1]!];
    const m = Math.max(1, Math.ceil(Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]))));
    for (let j = 0; j < m; j++) {
      const [x, y] = [p[0] + ((q[0] - p[0]) * j) / m, p[1] + ((q[1] - p[1]) * j) / m];
      core.push(speck(x, y, thin ? (hash(seed + i, j) < 0.4 ? "f" : "F") : "f"));
      if (!thin) edge.push(speck(x + 1, y, "F"), speck(x - 1, y, "o"));
    }
  }
  const branches = Array.from({ length: forks }, (_, j) => {
    const p = pts[1 + Math.floor(hash(seed, 40 + j) * (n - 1))]!;
    const turn = (j % 2 ? 1 : -1) * (0.5 + 0.5 * hash(seed, 50 + j));
    const l = len * (0.2 + 0.2 * hash(seed, 60 + j));
    const [ux, uy] = [dx / len, dy / len];
    return lightning(p, [p[0] + (ux * Math.cos(turn) - uy * Math.sin(turn)) * l, p[1] + (ux * Math.sin(turn) + uy * Math.cos(turn)) * l], seed + 90 + j, { thin: true });
  });
  return [...branches.flat(), ...edge, ...core];
}
/** A star of light at the crystal, `r` long. */
function star([x, y]: Pt, r: number): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < 8; j++) {
    const [ux, uy] = way(j * 45);
    for (let d = 2; d <= (j % 2 ? r * 0.55 : r); d++) out.push(speck(x + ux * d, y + uy * d, d < r * 0.5 ? "f" : d < r * 0.8 ? "F" : "o"));
  }
  return out;
}
/** Sparks crackling off the crystal: `n` of them, `len` long, their ways changing with `seed`. */
const crackle = ([x, y]: Pt, seed: number, n: number, len: number): Speck[] =>
  Array.from({ length: n }, (_, j) => {
    const [ux, uy] = way(hash(seed, 1) * 360 + (j * 360) / n + hash(seed, j + 2) * 30);
    return lightning([x + ux * 5, y + uy * 5], [x + ux * (5 + len), y + uy * (5 + len)], seed * 11 + j, { thin: true, rough: 0.3 });
  }).flat();
/** Lightning jumping over his head from the crystal to his free hand: up and over, in an arch. */
function over(a: Pt, b: Pt, high: number, seed: number): Speck[] {
  const n = 7;
  const at = (i: number): Pt => {
    const t = i / n;
    const j = i === 0 || i === n ? 0 : 1;
    return [a[0] + (b[0] - a[0]) * t + j * (hash(seed, i) - 0.5) * 4, a[1] + (b[1] - a[1]) * t - high * 4 * t * (1 - t) + j * (hash(seed, i + 20) - 0.5) * 5];
  };
  return Array.from({ length: n }, (_, i) => lightning(at(i), at(i + 1), seed * 7 + i, { thin: i % 3 === 1, rough: 0.2 })).flat();
}
/** A storm cloud about a point, `w` wide: round heaps lit from the top left, its belly dark, or lit from inside (`lit`); it turns with `phase`. */
export function cloud([cx, cy]: Pt, w: number, phase: number, lit = false): Speck[] {
  const n = Math.max(4, Math.round(w / 3.4));
  const heaps = Array.from({ length: n }, (_, j) => {
    const t = (j + 0.5) / n;
    const mound = Math.sin(t * Math.PI);
    const r = (w * 0.105 + w * 0.075 * hash(j, 3)) * (0.75 + 0.5 * mound);
    return [cx - w / 2 + r * 0.8 + (w - 1.6 * r) * t, cy - mound * w * 0.09 * (j % 2 ? 1 : 0.1) + 0.7 * Math.sin((phase * Math.PI) / 4 + j * 2), r] as const;
  });
  const out: Speck[] = [];
  const base = cy + w * 0.13;
  const side = Math.max(1, w * 0.06);
  for (let y = Math.floor(cy - w * 0.42); y <= base; y++)
    for (let x = Math.floor(cx - w / 2 - side); x <= cx + w / 2 + side; x++) {
      let i = n - 1;
      while (i >= 0 && (x - heaps[i]![0]) ** 2 + (y - heaps[i]![1]) ** 2 > heaps[i]![2] ** 2) i--;
      const heap = heaps[i];
      if (!heap) continue;
      const [hx, hy, r] = heap;
      const l = 0.54 - (0.32 * (x - hx)) / r - (0.42 * (y - hy)) / r - 0.12 * ((y - cy) / (w * 0.2));
      out.push(speck(x, y, lit && l < 0.42 ? (l < 0.16 ? "f" : "F") : l > 0.92 ? "w" : l > 0.68 ? "W" : l > 0.4 ? "x" : "X"));
    }
  return out;
}
/** Rain under a cloud: short falling strokes, `n` columns of them. */
const rain = ([cx, cy]: Pt, w: number, h: number, t: number, n: number): Speck[] =>
  Array.from({ length: n }, (_, j) => {
    const x = cx - w / 2 + ((j + 0.5) * w) / n;
    const y = cy + ((hash(j, 5) + t) % 1) * h;
    return [speck(x, y, "F"), speck(x, y + 1, "o")];
  }).flat();
/**
 * The cyclone he stands in: ribbons of wind turning round him, from a narrow foot to a wide mouth, the near half before him and the far
 * half behind. `gaps` (0 to 1) of them are gone as it fails.
 */
function cyclone(turn: number, side: "front" | "back", { gaps = 0, foot = 13, mouth = 28, top = -4, cx = 29, bottom = 57, ribbons = 17 } = {}): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < ribbons; j++) {
    if (hash(j, 77) < gaps) continue;
    const t = (j + 0.5) / ribbons;
    const y0 = bottom + (top - bottom) * t;
    const r = foot + (mouth - foot) * t ** 0.8;
    const from = j * 137.5 + turn * (1.25 - 0.35 * t);
    const long = 120 + 60 * hash(j, 73);
    const n = Math.ceil((long * Math.PI * r) / 180);
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const a = ((from + long * s) * Math.PI) / 180;
      const near = Math.sin(a) > 0;
      if (near !== (side === "front")) continue;
      const x = cx + Math.cos(a) * r;
      const y = y0 + Math.sin(a) * r * 0.2 - 3 * s;
      const head = s > 0.78;
      if (s < 0.25 && i % 2) continue;
      // (Before his face the wind is thin, so his eyes stay clear.)
      const face = near && Math.abs(x - cx) < 11 && y > 13 && y < 26;
      if (face) continue;
      out.push(speck(x, y, near ? (head ? "y" : s > 0.4 ? "w" : "W") : head ? "W" : "x"));
      if (s > 0.35 && s < 0.95) out.push(speck(x, y + 1, near ? (head ? "w" : "W") : "X"));
    }
  }
  return out.filter(([, y]) => y < OY + SIZE);
}
/** What the wind carries round with it: leaves of paper from his spell books, and grit. */
const dust = (t: number, n: number, seed: number): Speck[] =>
  Array.from({ length: n }, (_, j) => {
    const s = j % 2 ? 1 : -1;
    const x = 30 + s * (8 + 16 * t + 7 * hash(seed, j));
    const y = 58 - (3 + 9 * hash(seed + 1, j)) * t;
    const k = t < 0.4 ? "w" : t < 0.75 ? "W" : "x";
    return t < 0.6 ? [speck(x, y, k), speck(x + 1, y, k), speck(x, y - 1, "w")] : [speck(x, y, k)];
  }).flat();
/** Lightning running out along the ground to both sides of a point. */
const ground = (x: number, reach: number, seed: number): Speck[] => [-1, 1].flatMap((s) => lightning([x + s * 5, 58], [x + s * reach, 57], seed + s, { thin: reach > 26, rough: 0.12 })).filter(([, y]) => y < OY + SIZE);
/** His eyes blazing: short streaks out to either side. */
const eyeFlare = (p: Pose, n: number): Speck[] => {
  const [nx, ny] = p.nod ?? [0, 0];
  const x = (p.x ?? 0) + (p.lean ?? 0) + nx;
  return Array.from({ length: n }, (_, d) => [speck(x + 22 - d, 21 + upBy(p) + ny, d ? "e" : "E"), speck(x + 37 + d, 21 + upBy(p) + ny, d ? "e" : "E")]).flat();
};
/** The whip of lightning his staff drags through the air: a thick crescent about `c` between two angles, sparks thrown off it; `fade` breaks it up. */
function whip([cx, cy]: Pt, r: number, from: number, to: number, seed: number, fade = false): Speck[] {
  const at = (t: number, out = 0): Pt => {
    const [ux, uy] = way(from + (to - from) * t);
    return [cx + ux * (r + out), cy + uy * (r + out)];
  };
  const n = 9;
  const pts = Array.from({ length: n + 1 }, (_, i) => at(i / n, i === 0 || i === n ? 0 : (hash(seed, i) - 0.5) * 7));
  const bolt = pts.slice(1).flatMap((q, i) => lightning(pts[i]!, q, seed + i, { thin: fade || i < 2, rough: 0.12 }));
  const forks = fade ? [] : [3, 5, 7].flatMap((i) => lightning(pts[i]!, at(i / n + 0.05, 8 + 4 * hash(seed, i + 30)), seed + 40 + i, { thin: true }));
  return [...forks, ...bolt].filter((_, i) => !fade || i % 3);
}

// ---- Frames.

type Drawn = Omit<Frame, "ms" | "cue">;
function draw(p: Pose, sparks: readonly Speck[] = [], behind: readonly Layer[] = [], pal: Record<string, string> = {}, before: readonly Layer[] = []): Drawn {
  const { layers, specks } = figure(p);
  // (Nothing flies off under the ground.)
  return { layers: [...behind, ...layers, ...before], specks: [...specks, ...sparks].filter(([, y]) => y < OY + SIZE), pal: { ...EYES[p.eyes ?? "glow"], ...(p.hit ? FLASH : {}), ...pal } };
}
/** The same picture turned about, left for right, about his middle: half a turn of a spin. */
function mirrored(d: Drawn): Drawn {
  const mid = 2 * (OX + 30);
  return {
    ...d,
    layers: d.layers.map((l) => ({ ...l, flipX: !l.flipX, x: mid - l.x - partSize(PARTS[l.part]!, l.rot ?? 0)[0] })),
    specks: (d.specks ?? []).map(([x, y, k]): Speck => [mid - x - 1, y, k]),
  };
}
/** A cloud as a part, outlined, so it's drawn before him or behind. */
const cloudAt = (at: Pt, w: number, phase: number, lit = false): Layer => backdrop(`cloud:${near(at)}:${w}:${eighth(phase)}:${lit}`, () => cloud(at, w, eighth(phase), lit), true);
const cycloneBehind = (turn: number, opts: Parameters<typeof cyclone>[2] = {}): Layer => backdrop(`cyclone:${turn}:${JSON.stringify(opts)}`, () => cyclone(turn, "back", opts));

/** Standing by, the staff planted. */
const STAND: Pose = { armR: [[12, 32], [8, 36]], staff: 0, planted: true, armL: [[47, 33], [48, 39]] };
/** The staff up over his head, off the ground on his own wind. */
const RAISED: Pose = { lift: 6, armR: [[8, 20], [8, 9]], staff: 0, armL: [[50, 27], [54, 19]], wind: 0.625, fly: true, eyes: "hot", charge: "flare" };
/** The bolt: his whole weight behind the staff. */
const THRUST: Pose = { x: -1, y: 3, lean: -3, armR: [[11, 23], [6, 18]], staff: -48, armL: [[50, 30], [55, 25]], wind: 1, fly: true, eyes: "hot", charge: "flare" };
/** Wound back for a blow, the crystal behind his shoulder. */
const WOUND: Pose = { y: 2, lean: 3, armR: [[9, 17], [11, 7]], staff: 32, armL: [[50, 29], [52, 20]], wind: -0.375, eyes: "hot", charge: "flare" };
/** In the eye of his cyclone, the staff planted, his hand held up against the blows. */
const EYE: Pose = { y: 1, armR: [[11, 31], [5, 32]], staff: 0, planted: true, armL: [[49, 31], [53, 25]], wind: 0.5 };
/** Spent: all his weight on the staff. */
const SPENT: Pose = { y: 5, lean: -4, nod: [-1, 2], armR: [[13, 32], [10, 31]], staff: -4, planted: true, armL: [[46, 34], [45, 41]], eyes: "dim", charge: "dim", tears: 3 };
/** On his knees. */
const KNEELING: Pose = { y: 11, lean: -2, nod: [0, 1], armR: [[12, 30], [8, 27]], staff: 0, planted: true, armL: [[46, 35], [47, 42]] };

/** Standing by: he breathes, the wind comes and goes in his beard and robes, he blinks; and he raises a small storm cloud over his palm, lets it rain and closes his hand on it. */
function idleFrame(i: number): Drawn {
  const breath = i >= 6 && i < 18 ? 1 : 0;
  const wind = [0, 0, 0.125, 0.25, 0.375, 0.375, 0.25, 0.125][Math.floor(((i + 14) % 24) / 3)]!;
  const p: Pose = { ...STAND, y: breath, wind, phase: i / 3 + (i % 3 ? 0 : 0), flick: i, eyes: i === 3 || i === 21 ? "shut" : "glow" };
  const spit = i % 6 < 2 ? crackle(crystalOf(p), i >> 1, 2, 4) : [];
  if (i < 8 || i > 19) return draw(p, spit);
  const up = i === 8 || i === 19 ? 0.5 : 1;
  const conjure: Pose = { ...p, armL: [[48, 33 - 2 * up], [48 + 3 * up, 39 - 8 * up]], nod: i > 9 && i < 19 ? [1, 0] : [0, 0] };
  const [px, py] = palmOf(conjure);
  const above: Pt = [px, py - 10];
  if (i === 8) return draw(conjure, spit);
  if (i === 19) return draw(conjure, [speck(px - 3, py - 6, "W"), speck(px + 2, py - 8, "x"), speck(px + 4, py - 5, "W")]);
  const w = [7, 11, 15, 16, 16, 16, 16, 16, 14, 9][i - 9]!;
  const flash = i === 13 || i === 16;
  return draw(conjure, [...(i > 10 && i < 18 ? rain([px, py - 6], 9, 5, i * 0.31, 4) : []), ...(flash ? lightning([px, py - 7], [px + (i === 13 ? -1 : 1), py - 1], i, { thin: true }) : [])], [], {}, [cloudAt(above, w, i, flash)]);
}
/** The staff up, the storm turning about its crystal: a cloud over it, lightning from cloud to crystal and over his head to his hand. */
function stormFrame(n: number, extra: Partial<Pose> = {}): Drawn {
  const p: Pose = { ...RAISED, lift: 6 + (n % 12 >= 6 ? 1 : 0), phase: n, flick: n, wind: [0.625, 0.625, 0.75, 0.875, 0.875, 0.75][(n >> 1) % 6], ...extra };
  const c = crystalOf(p);
  const beat = n % 6;
  return draw(
    p,
    [
      ...(beat < 2 ? lightning([c[0] + (n % 12 < 6 ? 8 : -7), c[1] - 9], [c[0], c[1] - 3], n, { forks: 1 }) : crackle(c, n, 3, 5)),
      ...(beat === 3 || beat === 4 ? over([c[0] + 3, c[1]], [palmOf(p)[0], palmOf(p)[1] - 3], 6, n) : crackle([palmOf(p)[0], palmOf(p)[1] - 3], n + 3, 1, 3)),
      ...cyclone(n * 60, "front", { foot: 9, mouth: 15, top: 49, bottom: 58, ribbons: 4, gaps: 0.1 }),
    ],
    [cloudAt([c[0], c[1] - 8], 28, n, beat < 2)],
  );
}

/** Fallen: on his side, his robes torn, his eyes shut, his hat a little way off and the crystal dark, with one small cloud left to rain on him. */
function fallenFrame(i: number): Drawn {
  const p: Pose = { ...STAND, armL: [[47, 34], [46, 41]], charge: "dim", tears: 3, eyes: "shut", hat: "off" };
  const { layers, specks } = figure(p);
  const keep = (l: Layer) => !/^(shaft|gem|shadow|cloak)/.test(l.part);
  const turned = lieDown(PARTS, { layers: layers.filter(keep), specks }, 0, 0);
  // (Set down by the robe: a sleeve's own box is wider than its drawing.)
  let [x0, x1, y1] = [Infinity, -Infinity, -Infinity];
  for (const l of turned.layers) {
    if (l.part.startsWith("sleeve")) continue;
    const [w, h] = partSize(PARTS[l.part]!, l.rot ?? 0);
    [x0, x1, y1] = [Math.min(x0, l.x), Math.max(x1, l.x + w), Math.max(y1, l.y + h)];
  }
  const sx = OX + 38 - Math.round((x0 + x1) / 2);
  const sy = OY + SIZE - 2 - y1;
  const st = staff(-90, 14, "dim", 0);
  const fist: Pt = [46, SIZE - 7];
  const sky: Pt = [36 + [0, 0, 1, 1, 1, 0][i % 6]!, 3];
  return {
    layers: [
      ...turned.layers.map((l) => ({ ...l, x: l.x + sx, y: l.y + sy })),
      { part: hatIn(0, 0).part, x: OX - 6, y: OY + SIZE - 22 },
      { part: st.shaft, x: OX + fist[0] - st.r, y: OY + fist[1] - st.r },
      { part: st.gem, x: OX + fist[0] - st.r, y: OY + fist[1] - st.r },
      cloudAt(sky, 24, i % 6 < 3 ? 0 : 2, i % 6 === 4),
    ],
    specks: [...turned.specks.slice(-14).map(([x, y, k]): Speck => [x + sx, y + sy, k]), ...rain([sky[0], sky[1] + 4], 18, 14, (i % 6) / 6, 6)],
    pal: EYES.shut,
  };
}

/** His Last Stand, by the God King's beats: down in his own whirlwind, the cyclone up round the square, breaking up under the blows, then his hat gone and his fall. */
function lastStandFrame(b: KingBeat, i: number): Drawn {
  if (b.fallen !== undefined) return fallenFrame(b.fallen);
  // The dive: the crystal first, a bolt running down ahead of him.
  if (i === 0) {
    const p: Pose = { lift: 6, armR: [[11, 25], [6, 24]], staff: 180, armL: [[49, 22], [53, 14]], fly: true, falling: true, wind: 0.5, eyes: "hot", charge: "flare" };
    return draw(p, [...lightning([6, 46], [8, 59], 3, { forks: 2 }), ...lightning([8, -34], [6, 8], 5, { forks: 1 }), ...cyclone(40, "front", { foot: 20, mouth: 24, top: 10, ribbons: 7 })], [cycloneBehind(40, { foot: 20, mouth: 24, top: 10, ribbons: 7 })]);
  }
  // The crash: the staff driven into the ground, lightning out along it, the dust thrown up.
  if (b.arm === "plant" && b.flame !== "dim") {
    const low = b.crouch === 4;
    const p: Pose = { ...KNEELING, y: low ? 11 : 6, armR: [[12, 27], [9, 23]], armL: [[49, 27], [54, 19]], wind: low ? 0.75 : 0.5, phase: i, fly: low, eyes: "hot", charge: "flare" };
    return draw(p, low ? [...star(crystalOf(p), 9), ...ground(12, 30, 5), ...dust(0.25, 14, 2)] : [...crackle(crystalOf(p), i, 5, 7), ...ground(12, 24, 9), ...dust(0.6, 16, 2), ...cyclone(60, "front", { gaps: 0.45 })], low ? [] : [cycloneBehind(60, { gaps: 0.45 })]);
  }
  if (b.arm === "guard") {
    const tired = b.flame === "dim";
    const cracks = b.cracks ?? 0;
    const turn = (i % 9) * 40;
    const gaps = tired ? 0.62 : 0.14 * cracks;
    const p: Pose = { ...EYE, y: 1 + (b.bob ?? 0) * 2 + (tired ? 2 : 0), wind: tired ? 0.25 : 0.5, phase: i, tears: cracks, eyes: b.hit ? "dim" : b.eyes === "hot" ? "hot" : "glow", charge: tired ? (i % 3 ? "dim" : "lit") : "flare", flick: i, hit: b.hit };
    // (Each blow meets the wind at its own place, and lightning leaps from the crystal to meet it.)
    const a = hash(i, 5) * 2 - 1;
    const at: Pt = [30 + a * 23, 14 + Math.abs(a) * 22 + hash(i, 6) * 6];
    return draw(p, [...cyclone(turn, "front", { gaps }), ...(b.hit ? [...(tired ? [] : lightning(crystalOf(p), at, i, { forks: 1 })), ...star(at, tired ? 4 : 6)] : crackle(crystalOf(p), i, tired ? 1 : 3, 4))], [cycloneBehind(turn, { gaps })]);
  }
  // On his knees: his hat goes, then he does.
  if (b.arm === "plant") {
    const last = b.eyes === "out";
    return draw({ ...KNEELING, x: b.dx, y: last ? 13 : 11, lean: last ? -5 : -3, nod: last ? [-1, 3] : [0, 1], staff: last ? -14 : 0, eyes: last ? "shut" : "dim", charge: "dim", tears: 3, hat: last ? { x: -7, y: 35, before: false } : { x: -13, y: 10, rot: 3, before: false } }, last ? dust(0.7, 6, 4) : []);
  }
  // Spent, reeling on the staff, a last curl of wind leaving him.
  const p: Pose = { ...SPENT, x: b.dx, y: 4 + (b.bob ?? 0), phase: i, wind: b.dx ? (b.dx < 0 ? 0.25 : -0.25) : 0 };
  return draw(p, [...cyclone((i % 9) * 40, "front", { gaps: 0.85 }), ...(i % 2 ? crackle(crystalOf(p), i, 1, 3) : [])]);
}

/** The God King's animation, drawn as his: `split` frames of it hold several pictures. */
const like = (name: GodKingAnim, frame: (b: KingBeat, i: number, k: number) => Drawn, split?: (i: number) => number) => likeKing(name, frame, split);

/** No charges left: he lifts the staff, the crystal sputters out, and the one small cloud it coughs up rains on his hat (400 ms). */
const cantFrames = (): Frame[] => {
  const up: Pose = { ...STAND, planted: false, armR: [[12, 30], [8, 30]], wind: 0.125 };
  const tired: Pose = { ...STAND, y: 2, lean: 1, nod: [0, 1], charge: "dim", armL: [[48, 33], [51, 36]] };
  const c = crystalOf(tired);
  const drizzle = (k: number) => rain([c[0] + 7 + 5 * k, c[1] - 5], 10, 9, 0.3 + 0.4 * k, 4);
  return [
    { ms: 60, ...draw({ ...up, eyes: "hot", charge: "flare" }, crackle(crystalOf(up), 4, 4, 4)) },
    { ms: 60, ...draw({ ...up, y: 1, charge: "lit", phase: 1, flick: 1 }, crackle(crystalOf(up), 6, 1, 2)) },
    { ms: 80, ...draw({ ...tired, phase: 2 }, [], [], {}, [cloudAt([c[0], c[1] - 7], 9, 1)]) },
    { ms: 90, ...draw({ ...tired, phase: 3, nod: [-1, 1] }, drizzle(0), [], {}, [cloudAt([c[0] + 7, c[1] - 9], 14, 2)]) },
    { ms: 110, ...draw({ ...tired, phase: 4, nod: [-1, 2], eyes: "shut" }, drizzle(1), [], {}, [cloudAt([c[0] + 13, c[1] - 10], 13, 3)]) },
  ];
};

const ANIMS: Record<GodKingAnim, ReturnType<typeof likeKing>> & { cant: Anim } = {
  cant: lazyAnim(() => ({ loop: false, frames: cantFrames() })),
  idle: like("idle", (_, i) => idleFrame(i)),
  // A bolt out of the sky, and he's what it left: a shape of light, then himself, low, then up, sparks running off him.
  appear: like("appear", (_, i, k) => {
    const low: Pose = { ...KNEELING, y: 10, armL: [[48, 32], [52, 30]], wind: 0.25, eyes: "hot", charge: "flare" };
    if (i === 0) return draw(low, [...lightning([26, -36], [30, k ? 12 : 57], 8 + k, { forks: k ? 2 : 4 }), ...(k ? ground(30, 22, 4) : star([30, 52], 10))], [], k ? {} : BLAZE);
    if (i === 1) return draw({ ...low, y: 5, phase: 2 }, [...crackle(crystalOf({ ...low, y: 5 }), 3, 4, 6), ...ground(30, 27, 6), ...dust(0.5, 10, 7)]);
    return draw({ ...STAND, wind: 0.25, phase: 4 }, [...crackle(crystalOf(STAND), 5, 2, 4), ...dust(0.9, 8, 7)]);
  }, (i) => (i === 0 ? 2 : 1)),
  // The staff swept up, and the sky answers: a bolt down into the crystal, the cloud closing over it.
  raise: like("raise", (_, i, k) => {
    if (i === 0) return draw({ ...STAND, y: 4, lean: 1, armR: [[10, 30], [4, 30]], staff: -62, planted: false, wind: -0.25, eyes: "hot", charge: "flare" }, crackle([-17, 23], 2, 3, 4));
    if (i === 1) {
      const p: Pose = { ...RAISED, lift: 3, wind: 0.375, phase: 1 };
      const c = crystalOf(p);
      return draw(p, [...lightning([c[0] + 7, -37], [c[0], c[1] - 3], 4, { forks: 2 }), ...star(c, 9), ...eyeFlare(p, 3)]);
    }
    const p: Pose = { ...RAISED, lift: 5 + k, phase: 2 + k, flick: k };
    const c = crystalOf(p);
    return draw(p, [...(k ? over([c[0] + 3, c[1]], [palmOf(p)[0], palmOf(p)[1] - 3], 6, 5) : crackle(c, 4, 6, 7)), ...eyeFlare(p, 2), ...dust(0.4 + 0.4 * k, 10, 3)], [cloudAt([c[0], c[1] - 9], k ? 26 : 18, k, true)]);
  }, (i) => (i === 2 ? 2 : 1)),
  raised: like("raised", (_, i, k) => stormFrame(i * 2 + k), () => 2),
  // The storm drawn back into the crystal, then let go with all his weight, the gale of it in his beard.
  point: like("point", (_, i, k) => {
    if (i === 0) return draw(WOUND, [...crackle(crystalOf(WOUND), 3, 7, 5), ...eyeFlare(WOUND, 2)]);
    const p: Pose = { ...THRUST, phase: i * 2 + k, flick: i + k, x: i === 1 ? -2 : -1 };
    const c = crystalOf(p);
    if (i === 1) return draw(p, [...star(c, 10), ...eyeFlare(p, 3), ...ground(30, 24, 2)]);
    if (i === 2) return draw(p, [...crackle(c, 7 + k, 7, 7 + 2 * k), ...over([c[0] + 3, c[1] - 1], [palmOf(p)[0], palmOf(p)[1] - 3], 7, 12 + k), ...star(c, 7 - 2 * k), ...dust(0.4 + 0.4 * k, 8, 5)]);
    if (i === 3) return draw({ ...p, y: 2, lean: -2, wind: 0.75 - 0.25 * k, charge: "lit", eyes: "glow" }, [...crackle(c, 9 + k, 2, 4), speck(c[0] - 2, c[1] - 7 - 2 * k, "w"), speck(c[0] - 1, c[1] - 8 - 2 * k, "W"), speck(c[0] + 1, c[1] - 11 - 2 * k, "W"), speck(c[0], c[1] - 13 - 2 * k, "x")]);
    return stormFrame(2, { lift: 3, wind: 0.5 });
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // The staff swung like a whip with a bolt for its lash: down across his front, then back up through it.
  slash: like("slash", (_, i, k) => {
    const c: Pt = [14, 25];
    const cut: Pose = { x: -1, y: 3, lean: -3, armR: [[10, 27], [5, 27]], staff: -92, armL: [[50, 28], [55, 21]], wind: 0.75, fly: true, eyes: "hot", charge: "flare" };
    if (i === 0) return draw(WOUND, [...crackle(crystalOf(WOUND), 5, 5, 5), ...eyeFlare(WOUND, 2)]);
    if (i === 1) return draw(cut, [...whip(c, 33, 28, -88, 3), ...star(crystalOf(cut), 6)]);
    if (i === 2 && !k) return draw({ ...cut, phase: 2, armR: [[11, 31], [6, 33]], staff: -122 }, [...whip(c, 33, -30, -118, 6), ...ground(-4, 14, 3)]);
    if (i === 2) return draw({ ...cut, phase: 3, armR: [[10, 24], [5, 21]], staff: -62 }, [...whip(c, 30, -125, -60, 9), ...star(crystalOf({ ...cut, armR: [[10, 24], [5, 21]], staff: -62 }), 5)]);
    if (i === 3) return draw({ ...cut, phase: 4 + k, armR: [[9, 19], [7, 11]], staff: -25 + 12 * k, y: 2 - k, lean: -2, eyes: "glow" }, whip(c, 31, -100, -30 + 15 * k, 9, true).filter((_, n) => !k || n % 2));
    return stormFrame(2, { lift: 3, wind: 0.5 });
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // The storm let go, the staff brought down and its foot set on the ground.
  lower: like("lower", (_, i, k) => {
    if (i) return draw({ ...STAND, y: 1, wind: 0.125, phase: 4 }, [...ground(8, 14, 3), ...crackle(crystalOf(STAND), 2, 1, 4)]);
    const p: Pose = { ...STAND, planted: false, armR: k ? [[10, 26], [6, 25]] : [[8, 19], [7, 13]], staff: k ? -6 : -10, wind: 0.375 - 0.125 * k, phase: 1 + k };
    const c = crystalOf(p);
    return draw(p, crackle(c, k, 2, 4), k ? [] : [cloudAt([c[0] + 2, c[1] - 10], 14, 1)]);
  }, (i) => (i ? 1 : 2)),
  // The wind gathers at his hem, takes him up, and spins him round on it.
  leap: like("leap", (_, i, k) => {
    if (i === 0) return draw({ ...STAND, y: 7, armR: [[11, 32], [6, 32]], armL: [[49, 32], [54, 34]], wind: 0.25, eyes: "hot", charge: "flare" }, [...cyclone(20, "front", { foot: 22, mouth: 26, top: 44, ribbons: 6 }), ...dust(0.3, 12, 5)], [cycloneBehind(20, { foot: 22, mouth: 26, top: 44, ribbons: 6 })]);
    const n = i === 1 ? 0 : k + 1;
    const p: Pose = { ...RAISED, lift: i === 1 ? 7 : 14, armR: [[8, 21], [8, 13]], phase: n * 2, wind: n % 2 ? 0.75 : 0.5 };
    const funnel = { foot: 4, mouth: 24, top: 24, bottom: 58, ribbons: 13 };
    const d = draw(p, [...cyclone(n * 80, "front", funnel), ...crackle(crystalOf(p), n, 3, 5), ...(i === 1 ? dust(0.6, 14, 5) : [])], [cycloneBehind(n * 80, funnel)]);
    return n % 2 ? mirrored(d) : d;
  }, (i) => (i === 2 ? 4 : 1)),
  lastStand: like("lastStand", lastStandFrame),
  lastStandAttacked: like("lastStandAttacked", lastStandFrame),
  fallen: like("fallen", (_, i) => fallenFrame(i)),
  // Up on his knees, a hand for his hat, the hat back on his head, and the sky's answer in the crystal again.
  rise: like("rise", (_, i, k) => {
    if (i === 0) return fallenFrame(0);
    if (i === 1) return draw({ ...KNEELING, y: k ? 11 : 13, lean: k ? -1 : -4, nod: k ? [1, 1] : [-1, 3], tears: 1, eyes: k ? "dim" : "shut", charge: "dim", hat: k ? { x: 34, y: 33 } : { x: -5, y: 39 }, armL: k ? [[47, 34], [47, 40]] : [[46, 35], [47, 42]] });
    if (i === 2) return k ? draw({ ...KNEELING, y: 6, lean: 0, nod: [0, 1], tears: 1, over: true, armL: [[50, 22], [44, 13]] }, [speck(14, 14, "w"), speck(12, 11, "W"), speck(47, 13, "w"), speck(50, 10, "W")]) : draw({ ...KNEELING, y: 8, lean: 0, nod: [0, 0], tears: 1, over: true, armL: [[51, 21], [46, 10]], hat: { x: 18, y: -5 } });
    if (i === 3) return draw({ ...STAND, y: k ? 0 : 3, armR: k ? [[9, 22], [6, 15]] : [[12, 31], [8, 33]], planted: !k, armL: k ? [[50, 28], [54, 22]] : [[50, 22], [43, 13]], over: !k, wind: 0.25 + 0.125 * k, phase: k * 2, eyes: k ? "hot" : "glow", charge: k ? "flare" : "lit" }, k ? crackle([6, -9], 3, 4, 5) : []);
    if (k) return stormFrame(k * 2 + 1);
    const p: Pose = { ...RAISED, phase: 1 };
    const c = crystalOf(p);
    return draw(p, [...lightning([c[0] + 6, -37], [c[0], c[1] - 3], 4, { forks: 2 }), ...star(c, 9), ...eyeFlare(p, 3)]);
  }, (i) => (i === 0 ? 1 : i === 4 ? 3 : 2)),
  // His portraits: the storm at his back, his beard in the wind and lightning in his hand; and battle-worn, his hat singed.
  portrait: like("portrait", () => {
    const p: Pose = { ...EYE, y: 0, armL: [[47, 29], [46, 19]], wind: 0.625, phase: 2, eyes: "hot", charge: "flare" };
    // (One cloud, whole inside the banner's crop: STORM_WIZARD_PORTRAIT.)
    return draw(p, [...crackle(crystalOf(p), 5, 5, 6), ...lightning([41, 10], [45, 16], 8, { forks: 1 }), ...eyeFlare(p, 3)], [], {}, [cloudAt([39, 8], 19, 1, true)]);
  }),
  portraitHurt: like("portraitHurt", () => {
    const p: Pose = { ...EYE, y: 1, armL: [[47, 33], [48, 39]], wind: 0.125, tears: 3, eyes: "dim", charge: "lit", nod: [-1, 1] };
    return draw(p, [...([[34, 22, "r"], [34, 23, "R"], [25, 30, "r"], [25, 31, "R"], [15, 26, "r"], [31, 8, "s"], [32, 9, "s"], [31, 10, "s"], [32, 11, "s"], [27, 5, "s"], [28, 4, "s"]] as const).map(([x, y, k]) => speck(x, y, k)), ...[0, 1, 2, 3].map((j) => speck(35 + (j % 2), 1 - 2 * j, j < 2 ? "W" : "x"))]);
  }),
};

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
export const STORM_WIZARD_TIP = { point: inSquares(crystalOf(THRUST)), raised: inSquares(crystalOf(RAISED)) };
/** The part of him his banners show: the staff's crystal, his hat and face, down to his beard. */
export const STORM_WIZARD_PORTRAIT = { x: OX - 1, y: OY - 2, w: 50, h: 37 } as const;
