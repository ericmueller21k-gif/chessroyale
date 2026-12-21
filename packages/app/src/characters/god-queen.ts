/**
 * The God Queen: a champion (champions.ts), the God King's counterpart and his equal: white plate with gold trim, a queen's crown with
 * a pearl on each point, long chestnut hair, a blue gown split over a white panel with his gold cross, his white-and-gold cape and his
 * flaming sword. Drawn facing front, light from the top left, in the God King's frame (god-king.ts: 60 x 60, her feet at the bottom center).
 *
 * She plays the God King's beats (`likeKing`). Her sword and its fire are his own (`kingLayers`), in the same hand at the same spots, so
 * her bolt and her slashes start exactly where his do; everything else is hers, and her hair, gown and cape carry each move. The `black`
 * look recolors her armor only, as his does.
 */
import { canvas, edge, inEllipse, line, poly, roundLight, shade, toGrid, type Canvas } from "./paint.ts";
import { joinParts, lazyParts, lieDown, partSize, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";
import { GOD_KING, GOD_KING_BLACK, GOD_KING_BOX, GOD_KING_PALETTE, GOD_KING_PORTRAIT, KING_TIP, kingLayers, type ArmPose, type GodKingAnim, type KingBeat } from "./god-king.ts";
import { chromaLooks } from "./champion-chromas.ts";
import { likeKing } from "./champion-frames.ts";

export const GOD_QUEEN_PALETTE = {
  // (His armor a-d, gold y g G h, blue u U v, cape m M n N, fire, embers, drops and shadow.)
  ...GOD_KING_PALETTE,
  V: "#16244f", // the gown's deepest folds
  l: "#fff3b0", // the gown's and the cape's trim: his gold, on keys of its own for the chromas
  L: "#f2c14e",
  D: "#c48a2c",
  H: "#7f5119",
  P: "#fbf8f1", // the white panel in front, his cape's white whatever her chroma
  Q: "#ddd5ca",
  W: "#aea59d",
  t: "#ffd9b8", // skin
  T: "#eeb48e",
  S: "#c07f63",
  i: "#e08a4c", // hair, light to dark
  I: "#b05a2e",
  j: "#7c3820",
  J: "#4d2018",
  p: "#cf4a50", // lips
  x: "#3a1a1c", // lashes and brows
} as const;

type Pt = readonly [number, number];
const { x: OX, y: OY, size: SIZE } = GOD_KING_BOX;

// ---- Head.

type Face = "calm" | "fierce" | "shut" | "hurt";
/** Her brows, lashes and eyes, 12 wide, from her brow down. */
const EYES_AT: Record<Face, readonly string[]> = {
  calm: ["ttxxttttxxtT", "tttttttttttT", "txxxttttxxxT", "txEetttteExT", "ttteetteetTS"],
  fierce: ["txxttttttxxT", "tttxxttxxttT", "txxxttttxxxT", "txEetttteExT", "ttteetteetTS"],
  shut: ["ttxxttttxxtT", "tttttttttttT", "tttttttttttT", "txtttttttxtT", "ttxxxttxxxTS"],
  hurt: ["ttttxttxtttT", "ttxxttttxxtT", "tttttttttttT", "txxxttttxxxT", "txEetttteExS"],
};
/** Her face and the hair round it, down to her chin. */
const paintFace = (face: Face): Part => ({
  outline: false,
  grid: [
    "....iiiiIIII....",
    "..iiiIIIIIIIjj..",
    ".iiIIIItIIIIIjj.",
    "iiIIttttttTIIIjj",
    ...EYES_AT[face].map((r) => `iI${r}Ij`),
    "iIIttttTTttTSIIj",
    "iIIjtttttttTSjjJ",
    `iIIj${face === "shut" || face === "hurt" ? "ttTppTTS" : "ttppppTS"}jjJJ`,
    "iIIIkttPPTSkjjJJ".replace("PP", "TT"),
    ".iIIjkTTSSkjjjJ.",
  ],
});

/** The queen's crown: five points, a pearl on each, blue stones in its band. */
const crown: Part = {
  grid: [
    ".......ww.......",
    "...w...yg...w...",
    "w..yg.yggG.gG..w",
    "yg.yggguUgGgG.gG",
    "yggggggUvggGGGGG",
    ".yguggggGGGGuGh.",
    ".GGGGGGGGGGGhhh.",
  ],
};

// ---- Hair: locks along curves, each lit on its upper left.

/** A lock from `a` to `d`, bending by `b` and `c`, its half-width going from `r0` to `r1`. */
type Lock = readonly [a: Pt, b: Pt, c: Pt, d: Pt, r0: number, r1: number];
function paintLocks(w: number, h: number, locks: readonly Lock[]): Part {
  const cv = canvas(w, h);
  for (const [a, b, c, d, r0, r1] of locks) {
    const at: { x: number; y: number; nx: number; ny: number; r: number }[] = [];
    for (let s = 0; s <= 60; s++) {
      const t = s / 60;
      const q = 1 - t;
      const on = (k: 0 | 1) => q * q * q * a[k] + 3 * q * q * t * b[k] + 3 * q * t * t * c[k] + t * t * t * d[k];
      const go = (k: 0 | 1) => 3 * q * q * (b[k] - a[k]) + 6 * q * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k]);
      const [gx, gy] = [go(0), go(1)];
      const n = Math.sqrt(gx * gx + gy * gy) || 1;
      at.push({ x: on(0), y: on(1), nx: -gy / n, ny: gx / n, r: r0 + (r1 - r0) * t * t });
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let best: { d: number; over: number } | null = null;
        for (const p of at) {
          const [dx, dy] = [x + 0.5 - p.x, y + 0.5 - p.y];
          const far = Math.sqrt(dx * dx + dy * dy);
          if (far > p.r || (best && far >= best.d)) continue;
          // How far across it, 1 on the side the light comes from.
          best = { d: far, over: ((dx * p.nx + dy * p.ny) / p.r) * (p.nx + p.ny < 0 ? 1 : -1) };
        }
        if (best) cv[y]![x] = best.over > 0.45 ? "i" : best.over > -0.15 ? "I" : best.over > -0.62 ? "j" : "J";
      }
  }
  return { grid: toGrid(cv) };
}

/** Which way her hair and cape go: standing, thrown back as she cuts forward, streaming up as she drops, settling as she lands. */
type Flow = "rest" | "swept" | "up";
/** Her hair behind her, on a 60 x 60 square that starts 8 above her own. */
const HAIR_BACK: Record<Flow, readonly Lock[]> = {
  rest: [
    [[25, 18], [17, 26], [19, 36], [14, 46], 5, 1],
    [[27, 18], [20, 30], [24, 40], [19, 51], 4.5, 1],
    [[34, 18], [45, 26], [40, 40], [50, 51], 6, 1],
    [[35, 17], [50, 24], [45, 36], [56, 44], 5, 0.8],
    [[35, 18], [43, 32], [39, 42], [44, 55], 5, 1],
  ],
  swept: [
    [[25, 18], [19, 26], [24, 34], [22, 42], 4.5, 1],
    [[34, 17], [46, 20], [48, 32], [60, 32], 6, 0.8],
    [[34, 15], [45, 12], [51, 23], [62, 21], 5.5, 0.8],
    [[34, 19], [43, 28], [44, 38], [54, 42], 5, 0.8],
  ],
  up: [
    [[25, 15], [19, 10], [25, 5], [18, 0], 5, 0.8],
    [[33, 13], [34, 6], [43, 5], [44, -4], 6, 0.8],
    [[34, 15], [46, 14], [43, 4], [53, 2], 6, 0.8],
    [[34, 17], [48, 20], [48, 11], [59, 9], 5, 0.8],
  ],
};
/** The lock over each shoulder, in front of her armor, running on from the hair at her face. */
const lockL = (): Part => ({ ...paintLocks(9, 20, [[[5, 0], [2, 6], [6.5, 11], [3.5, 19], 2.2, 0.7]]), outline: false });
const lockR = (): Part => ({ ...paintLocks(11, 24, [[[3.6, 0], [8.5, 7], [3.5, 14], [7, 23], 2.6, 0.7]]), outline: false });

// ---- Body.

/** A pauldron, smaller than his: a gold-rimmed plate with a wing's gold feathers sweeping up and out. */
function paintPauldron(left: boolean): Part {
  const cv = canvas(15, 14);
  const m = (x: number) => (left ? x : 15 - x);
  // Three feathers, the top one longest.
  poly(cv, [[m(3), 10], [m(0), 6.5], [m(1.5), 6], [m(-0.2), 0], [m(4), 4], [m(8), 6]], "g");
  line(cv, Math.floor(m(0.6)), 1, Math.floor(m(3.4)), 5, "y");
  line(cv, Math.floor(m(1.6)), 5, Math.floor(m(3.6)), 8, "G");
  shade(cv, inEllipse(m(8.4), 9, 6.4, 4.8), left ? "GGggy" : "hGGgg", roundLight(m(8.4), 9, 6, 5, 0.1));
  shade(cv, inEllipse(m(8.4), 8, 5.4, 4), "dcbaa", roundLight(m(8.4) - 0.8, 7.6, 7, 5.2, 0.12));
  for (const [x, y, k] of [[8, 6, "y"], [7, 7, "g"], [8, 7, "u"], [9, 7, "G"], [8, 8, "G"]] as const) cv[y]![left ? x : 14 - x] = k;
  return { grid: toGrid(cv) };
}

/** Her breastplate, cut in to her waist, his sun-cross on it, over a gold belt. */
const torso = (): Part => {
  const cv = canvas(18, 16);
  const half = [4.5, 7, 7.6, 7.8, 7.8, 7.8, 7.6, 7.2, 6.6, 6, 5.4, 5, 5, 5.4, 6, 6.8];
  shade(cv, (x, y) => Math.abs(x + 0.5 - 9) <= half[y]!, "dcbba", roundLight(7.6, 6, 9, 10, 0.1));
  // Under the plate, a blue bodice down to the belt.
  for (let y = 9; y < 14; y++)
    for (let x = 0; x < 18; x++) {
      if (cv[y]![x] === "." || y < 9 + Math.max(0, 3 - Math.abs(x - 8.5) * 0.7)) continue;
      cv[y]![x] = x < 6 ? "u" : x < 10 ? "U" : "v";
    }
  // The plate's gold lower edge, dipping to a point.
  for (let x = 2; x < 16; x++) {
    const y = 8 + Math.round(Math.max(0, 3 - Math.abs(x - 8.5) * 0.7));
    if (cv[y]![x] !== ".") cv[y]![x] = x < 8 ? "g" : "G";
  }
  // The gorget.
  for (let x = 5; x <= 12; x++) {
    if (cv[0]![x] !== ".") cv[0]![x] = x < 8 ? "y" : "g";
    cv[1]![x] = x < 9 ? "g" : "G";
  }
  // The sun-cross.
  for (let y = 3; y <= 8; y++) (cv[y]![8] = y < 6 ? "y" : "g"), (cv[y]![9] = "G");
  for (let x = 6; x <= 11; x++) cv[5]![x] = x < 8 ? "y" : x < 10 ? "g" : "G";
  cv[5]![8] = "w";
  // The belt, a blue stone in it.
  for (let x = 0; x < 18; x++)
    for (const y of [14, 15]) if (cv[y]![x] !== ".") cv[y]![x] = x === 8 || x === 9 ? "u" : y === 14 ? (x < 8 ? "y" : "g") : x < 8 ? "g" : "G";
  return { grid: toGrid(cv) };
};

/** The plates at her hips, over the gown. */
const paintTasset = (left: boolean): Part => {
  const cv = canvas(9, 10);
  const m = (x: number) => (left ? x : 9 - x);
  poly(cv, [[m(9), 0], [m(3), 0], [m(0), 6], [m(2.5), 10], [m(7), 7]], "b");
  shade(cv, (x, y) => cv[y]![x] !== ".", left ? "bbaa" : "dccb", (x, y) => 0.95 - 0.06 * x - 0.03 * y);
  edge(cv, 0, 1, "*", left ? "g" : "G");
  return { grid: toGrid(cv) };
};

/**
 * Her gown from the hips to the ground, `drop` pixels shorter as she sinks (it pools out wider): blue, gold-hemmed, split in front over
 * a white panel with his gold cross.
 */
const GOWN_W = 48;
function paintGown(drop: number): Part {
  const h = 26 - drop;
  const c = GOWN_W / 2;
  const cv = canvas(GOWN_W, h);
  const half = (y: number) => 7.5 + (8 + drop * 0.45) * (y / (h - 1)) ** 0.85 + 1.2 * Math.sin((Math.PI * y) / (h - 1));
  // (The hem curves up at the sides, and dips at each fold.)
  const foot = (x: number) => h - 1 - Math.floor(((x + 0.5 - c) / 13) ** 4) - (Math.abs(((x + 20) % 7) - 3) < 1 && Math.abs(x + 0.5 - c) > 6 ? 1 : 0);
  shade(cv, (x, y) => Math.abs(x + 0.5 - c) <= half(y) && y <= foot(x), "VvvUUuu", (x, y) => 0.98 - (0.42 * (x + 0.5 - c + half(y))) / half(y) - 0.004 * y);
  // Folds from the waist, fanning out to the hem.
  for (const [k, key] of [[-0.78, "v"], [-0.52, "v"], [0.55, "V"], [0.8, "V"]] as const)
    for (let y = 5; y < h; y++) {
      const x = Math.floor(c + k * half(y));
      if (cv[y]![x] !== ".") cv[y]![x] = key;
      if (cv[y]![x + 1] !== "." && key === "v") cv[y]![x + 1] = "u";
    }
  // The panel.
  const wide = (y: number) => 2.6 + 2.6 * (y / (h - 1));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < GOWN_W; x++) {
      const d = x + 0.5 - c;
      if (Math.abs(d) > wide(y) + 1 || cv[y]![x] === ".") continue;
      cv[y]![x] = Math.abs(d) > wide(y) ? (d < 0 ? "l" : "D") : d < -1.5 ? "P" : d < 1.6 ? "Q" : "W";
    }
  // The hem, scalloped.
  edge(cv, 0, 1, "*", "L", 2);
  edge(cv, 0, 1, "*", "D");
  for (let x = Math.floor(c + 6); x < GOWN_W; x++) for (let y = 0; y < h; y++) cv[y]![x] = cv[y]![x] === "L" ? "D" : cv[y]![x] === "D" ? "H" : cv[y]![x]!;
  // The cross on the panel.
  const top = Math.max(2, Math.round(h * 0.4));
  for (let y = top; y < Math.min(h - 3, top + 8); y++) (cv[y]![c - 1] = "L"), (cv[y]![c] = "D");
  if (top + 2 < h - 3) for (let x = c - 3; x <= c + 2; x++) cv[top + 2]![x] = x < c - 1 ? "l" : x < c + 1 ? "L" : "D";
  return { grid: toGrid(cv) };
}

/** Her cape, white with a gold edge and a blue lining, as his but cut narrower and whole at the hem. */
const CAPE: Record<Flow, { w: number; h: number; pts: readonly Pt[]; folds: readonly (readonly [Pt, Pt])[] }> = {
  rest: {
    w: 48,
    h: 37,
    pts: [[8, 0], [30, 0], [35, 4], [40, 12], [44, 22], [47, 33], [43, 35], [39, 32], [35, 36], [30, 33], [25, 37], [19, 34], [12, 36], [6, 33], [2, 35], [3, 20], [6, 9]],
    folds: [[[27, 4], [33, 34]], [[31, 5], [39, 34]], [[10, 6], [7, 32]]],
  },
  swept: {
    w: 50,
    h: 36,
    pts: [[8, 0], [29, 0], [36, 5], [43, 11], [50, 15], [49, 22], [46, 25], [44, 31], [38, 31], [33, 35], [25, 33], [18, 36], [11, 32], [6, 33], [5, 18]],
    folds: [[[27, 4], [46, 22]], [[27, 8], [40, 30]], [[10, 6], [9, 30]]],
  },
  up: {
    w: 56,
    h: 34,
    pts: [[18, 34], [13, 27], [9, 20], [2, 17], [5, 13], [11, 13], [18, 17], [26, 19], [36, 17], [43, 11], [49, 3], [51, 8], [55, 7], [55, 14], [51, 21], [46, 28], [39, 34]],
    folds: [[[17, 32], [7, 16]], [[40, 32], [51, 10]], [[37, 32], [46, 12]]],
  },
};
function paintCape(flow: Flow): Part {
  const { w, h, pts, folds } = CAPE[flow];
  const cv = canvas(w, h);
  poly(cv, pts, "M");
  shade(cv, (x, y) => cv[y]![x] !== ".", "nMMmm", (x, y) => 0.98 - 0.013 * x - 0.008 * y);
  for (const [[x0, y0], [x1, y1]] of folds)
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
      const t = (y - y0) / (y1 - y0);
      const x = Math.round(x0 + (x1 - x0) * t * t);
      if (cv[y]?.[x] && cv[y]![x] !== ".") cv[y]![x] = "n";
    }
  if (flow !== "up") {
    edge(cv, 0, 1, "*", "L", 2);
    edge(cv, 0, 1, "*", "D");
  } else edge(cv, 0, -1, "*", "L");
  edge(cv, 1, 0, "*", "D", 2);
  edge(cv, 1, 0, "*", "L");
  return { grid: toGrid(cv) };
}

const hand: Part = { grid: [".bb.", "abbc", "bbcd", ".cd."] };

// ---- Arms: a blue sleeve to the elbow, a white bracer with a gold cuff, slimmer than his.

function paintArm(s: Pt, e: Pt, f: Pt): Placed {
  const x0 = Math.floor(Math.min(s[0], e[0], f[0]) - 3);
  const y0 = Math.floor(Math.min(s[1], e[1], f[1]) - 3);
  const cv: Canvas = canvas(Math.ceil(Math.max(s[0], e[0], f[0]) + 3) - x0 + 1, Math.ceil(Math.max(s[1], e[1], f[1]) + 3) - y0 + 1);
  const seg = (a: Pt, b: Pt, r: number, ramp: (t: number) => string) => {
    const [bx, by] = [b[0] - a[0], b[1] - a[1]];
    const l2 = bx * bx + by * by || 1;
    for (let y = 0; y < cv.length; y++)
      for (let x = 0; x < cv[0]!.length; x++) {
        const [px, py] = [x0 + x - a[0], y0 + y - a[1]];
        const t = Math.max(0, Math.min(1, (px * bx + py * by) / l2));
        const [dx, dy] = [px - t * bx, py - t * by];
        if (Math.sqrt(dx * dx + dy * dy) > r) continue;
        cv[y]![x] = ramp(t)[Math.max(0, Math.min(3, Math.floor((0.62 - (0.4 * dx) / r - (0.4 * dy) / r) * 4)))]!;
      }
  };
  seg(s, e, 2.8, () => "VvUu");
  seg(e, f, 2.6, (t) => (t < 0.18 || (t > 0.66 && t < 0.86) ? "hGgy" : "cbaa"));
  return { part: { grid: toGrid(cv) }, x: x0, y: y0 };
}
interface Placed {
  part: Part;
  x: number;
  y: number;
}
const SHOULDER_R: Pt = [20, 22];
const SHOULDER_L: Pt = [39, 22];
/** Her sword arm's elbow in each of his poses (the fist is his), and her other arm. */
const ELBOW: Record<ArmPose, Pt> = { hold: [14, 29], mid: [12, 26], raise: [8, 14], point: [12, 24], back: [13, 15], across: [12, 25], down: [13, 28], low: [15, 31], guard: [14, 30], plant: [15, 30] };
type Off = "hang" | "cast" | "ward" | "brace";
const OFF_ARM: Record<Off, { e: Pt; f: Pt }> = {
  hang: { e: [43, 29], f: [45, 36] },
  cast: { e: [47, 30], f: [54, 26] },
  ward: { e: [45, 28], f: [42, 22] },
  brace: { e: [44, 29], f: [39, 34] },
};

// ---- Her frames.

const { parts: PARTS, add } = lazyParts();
const HERS = joinParts(PARTS, GOD_KING.parts);
const made = <K extends string>(name: string, keys: readonly K[], paint: (k: K) => Part) => keys.forEach((k) => add(`${name}:${k}`, () => paint(k)));
const FLOWS: readonly Flow[] = ["rest", "swept", "up"];
made("face", ["calm", "fierce", "shut", "hurt"], paintFace);
made("hair", FLOWS, (k) => paintLocks(64, 64, HAIR_BACK[k]));
made("cape", FLOWS, paintCape);
for (let drop = -2; drop <= 10; drop++) add(`gown:${drop}`, () => paintGown(drop));
for (const [name, make] of Object.entries({
  crown: () => crown,
  lockL,
  lockR,
  pauldronL: () => paintPauldron(true),
  pauldronR: () => paintPauldron(false),
  torso,
  tassetL: () => paintTasset(true),
  tassetR: () => paintTasset(false),
  hand: () => hand,
}))
  add(name, make);
const ARMS = new Map<string, Placed>();
/** An arm's layer, painted once for each pose. */
function arm(name: string, s: Pt, e: Pt, f: Pt, dx: number, dy: number): Layer {
  let at = ARMS.get(name);
  if (!at) {
    at = paintArm(s, e, f);
    ARMS.set(name, at);
    PARTS[name] = at.part;
  }
  return { part: name, x: OX + at.x + dx, y: OY + at.y + dy };
}

const EYES: Record<NonNullable<KingBeat["eyes"]>, Record<string, string>> = {
  glow: { e: "#b8720c", E: "#ffe9a0" },
  hot: { e: "#ffd23f", E: "#ffffff" },
  dim: { e: "#7d5a2c", E: "#d9c8a8" },
  out: {},
};
/** A blow landing: her armor, gown and cape flash red-white. */
const FLASH: Record<string, string> = { a: "#ffffff", b: "#ffd9d2", c: "#ff9e8f", d: "#c8453b", m: "#ffffff", M: "#ffd9d2", n: "#ff9e8f", N: "#c8453b", P: "#ffffff", Q: "#ffd9d2", W: "#ff9e8f", u: "#ffd9d2", U: "#ff9e8f", v: "#c8453b", V: "#8f1b1b" };
/** Cracks in her armor and tears in her gown, worse at each level. */
const CRACKS: readonly (readonly Pt[])[] = [
  [[15, 20], [16, 21], [15, 22], [35, 22], [34, 23], [35, 24]],
  [[25, 22], [26, 23], [25, 24], [26, 25], [44, 19], [43, 20], [44, 21]],
  [[21, 39], [20, 40], [21, 41], [38, 44], [39, 45], [38, 46], [39, 47]],
];

interface Look {
  flow?: Flow;
  face?: Face;
  off?: Off;
}
const FLOW_FOR: Partial<Record<ArmPose, Flow>> = { point: "swept", across: "swept", down: "swept" };
const faceFor = (b: KingBeat): Face => (b.eyes === "out" ? "shut" : b.eyes === "dim" ? "hurt" : b.eyes === "hot" || b.arm === "guard" ? "fierce" : "calm");
const offFor = (b: KingBeat): Off => (b.arm === "guard" ? "ward" : b.arm && ["raise", "point", "back", "across"].includes(b.arm) ? "cast" : b.arm === "low" || b.arm === "plant" ? "brace" : "hang");

function queenLayers(b: KingBeat, look: Look = {}): { layers: Layer[]; specks: Speck[] } {
  const up = (b.crouch ?? 0) + (b.bob ?? 0);
  const dx = b.dx ?? 0;
  const wave = b.wave ?? 0;
  const amp = b.waveAmp ?? 1.5;
  const armName = b.arm ?? "hold";
  const offName = look.off ?? offFor(b);
  const flow = look.flow ?? FLOW_FOR[armName] ?? "rest";
  // His sword and his fist's place: hers are the same.
  const his = kingLayers(b).layers;
  const sword = his.filter((l) => /^(blade|hilt):/.test(l.part));
  const fist = his.find((l) => l.part === "fist")!;
  const f: Pt = [fist.x + 2 - OX - dx, fist.y + 2 - OY - up];
  const off = OFF_ARM[offName];
  const A = (part: string, x: number, y: number, extra: Partial<Layer> = {}): Layer => ({ part, x: OX + x, y: OY + y, ...extra });
  const U = (part: string, x: number, y: number, extra: Partial<Layer> = {}): Layer => A(part, x + dx, y + up, extra);
  const ripple = (size: number, len: number, late: number): Partial<Layer> => (size ? { wave: { along: "rows", amp: size, len, phase: wave - late, pin: flow === "up" ? "bottom" : "top" } } : {});
  const cape: Pt = flow === "up" ? [2, -8] : [13, 21];
  const layers: Layer[] = [
    A(`cape:${flow}`, cape[0] + dx, cape[1] + (flow === "up" ? up : Math.min(1, up)), ripple(amp, 24, 0)),
    U(`hair:${flow}`, 0, -8, ripple(amp && amp + 0.6, 26, 0.9)),
    arm(`armL:${offName}`, SHOULDER_L, off.e, off.f, dx, up),
    A(`gown:${Math.max(-2, Math.min(10, up))}`, 30 - GOWN_W / 2 + dx, 33 + Math.max(-2, Math.min(10, up)), ripple(amp ? 1 : 0, 24, 0.5)),
    U("tassetL", 18, 33),
    U("tassetR", 33, 33),
    U("torso", 21, 18),
    arm(`armR:${armName}`, SHOULDER_R, ELBOW[armName], f, dx, up),
    ...sword,
    A("hand", f[0] + dx - 2, f[1] + up - 2),
    A("hand", off.f[0] + dx - 2, off.f[1] + up - 2),
    U("pauldronL", 9, 13),
    U("pauldronR", 36, 13),
    U(`face:${look.face ?? faceFor(b)}`, 22, 6),
    ...(flow === "up" ? [] : [U("lockL", 18, 17, ripple(amp && 1, 16, 1.4)), U("lockR", 33, 17, ripple(amp && 1.2, 16, 1.4))]),
    U("crown", 22, 1),
  ];
  const specks: Speck[] = [];
  for (const crack of CRACKS.slice(0, b.cracks ?? 0)) crack.forEach(([x, y], i) => specks.push([OX + x + dx, OY + y + up, "s"], ...(i % 2 ? [] : [[OX + x + dx + 1, OY + y + up, "w"] as Speck])));
  return { layers, specks };
}

type Drawn = Omit<Frame, "ms" | "cue">;
function draw(b: KingBeat, look: Look = {}, sparks: readonly Speck[] = []): Drawn {
  const { layers, specks } = queenLayers(b, look);
  return { layers, specks: [...specks, ...sparks], pal: { ...EYES[b.eyes ?? "glow"], ...(b.hit ? FLASH : {}) } };
}

/** Fallen: on her side, eyes shut, her hair loose around her, the sword's fire down to embers, her crown rolled off. */
function fallenFrame(i: number): Drawn {
  const { layers, specks } = queenLayers({ arm: "low", flame: "dim", cracks: 3, waveAmp: 0 }, { face: "shut", off: "hang" });
  const keep = (l: Layer) => !/^(hilt|blade|crown|cape|lock)/.test(l.part);
  const turned = lieDown(HERS, { layers: layers.filter(keep), specks }, 0, 0);
  let [x0, x1, y1] = [Infinity, -Infinity, -Infinity];
  for (const l of turned.layers) {
    if (/^(hair|arm|gown)/.test(l.part)) continue;
    const [w, h] = partSize(HERS[l.part]!, l.rot ?? 0);
    [x0, x1, y1] = [Math.min(x0, l.x), Math.max(x1, l.x + w), Math.max(y1, l.y + h)];
  }
  const sx = OX + 27 - Math.round((x0 + x1) / 2);
  const sy = OY + SIZE - 1 - y1;
  const his = GOD_KING.anims.fallen!.frames[i % 6]!.layers.filter((l) => /^(hilt|blade):/.test(l.part));
  return {
    layers: [...turned.layers.map((l) => ({ ...l, x: l.x + sx, y: l.y + sy })), { part: "crown", x: OX - 4, y: OY + SIZE - 17, rot: 3 }, ...his],
    specks: turned.specks.map(([x, y, k]): Speck => [x + sx, y + sy, k]),
    pal: EYES.out,
  };
}

/** One of his animations, drawn as hers: his frames' own light (embers, bursts, the slash's arc) with it, less his armor's cracks. */
const like = (name: GodKingAnim, look: (b: KingBeat, i: number) => Look = () => ({})) =>
  likeKing(name, (b, i) => {
    if (b.fallen !== undefined) return fallenFrame(b.fallen);
    const light = GOD_KING.anims[name]!.frames[i]!.specks ?? [];
    return draw(b, look(b, i), light.slice(kingLayers(b).specks.length));
  });

/** Her Last Stand: she drops with her hair and cape streaming up, and lands in the spread of her gown. */
const lastStand = (b: KingBeat): Look => (b.flame === "flare" && b.arm === "low" ? { flow: "up", off: "cast" } : {});

const ANIMS: Record<GodKingAnim, ReturnType<typeof likeKing>> = {
  idle: like("idle", (_, i) => (i === 4 || i === 19 ? { face: "shut" } : {})),
  appear: like("appear", (_, i) => (i === 0 ? { flow: "up" } : {})),
  raise: like("raise"),
  raised: like("raised"),
  point: like("point"),
  slash: like("slash"),
  lower: like("lower"),
  leap: like("leap"),
  lastStand: like("lastStand", lastStand),
  lastStandAttacked: like("lastStandAttacked", lastStand),
  fallen: like("fallen"),
  rise: like("rise"),
  portrait: like("portrait"),
  portraitHurt: likeKing("portraitHurt", (b) => draw(b, {}, [[OX + 26, OY + 16, "r"], [OX + 26, OY + 17, "R"], [OX + 25, OY + 27, "r"], [OX + 26, OY + 28, "R"], [OX + 14, OY + 24, "r"]])),
};

export const GOD_QUEEN: Character = {
  id: "god-queen",
  boss: true,
  name: "The God Queen",
  w: GOD_KING.w,
  h: GOD_KING.h,
  foot: GOD_KING.foot,
  palette: GOD_QUEEN_PALETTE,
  halo: GOD_KING.halo,
  // A chroma: her gown in its color, the trim on it and on her cape in its partner's, her cape in its deep one.
  looks: { black: GOD_KING_BLACK, ...chromaLooks(({ cloth: [u, U, v, V], trim: [l, L, D, H], cloak: [m, M, n, N] }) => ({ u, U, v, V, l, L, D, H, m, M, n, N })) },
  parts: HERS,
  anims: ANIMS,
};
/** Her sword is his, so her bolts leave from the same spots. */
export const GOD_QUEEN_TIP = KING_TIP;
export const GOD_QUEEN_PORTRAIT = GOD_KING_PORTRAIT;
