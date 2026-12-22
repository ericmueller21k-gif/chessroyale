/**
 * The God Queen: a champion (champions.ts), the God King's counterpart and his equal, and nothing like his width: tall and slender, long
 * golden hair behind her shoulders, a slim winged crown, a fitted white breastplate with his gold cross, a blue skirt split in front over
 * white leggings and tall armored boots, his white cape and his flaming sword. Drawn facing front, light from the top left, in the God
 * King's frame (god-king.ts: 60 x 60, her feet at the bottom center). Eric picked this figure (Dec 22), so her idle stance is the
 * mockup's, pixel for pixel (look A, commit 4dd2477f8 on stills/champion-god-queen).
 *
 * She plays the God King's beats (`likeKing`). His sword is hers, in the same hand at the same spots (`kingLayers`), so her light leaves
 * from where his bolt does. The rest moves in her own way: she lunges, lands low and kneels on legs that bend (`paintLeg`), and her hair,
 * skirt and cape stream with each move (`Flow`). The `black` look recolors her armor only, as his does.
 */
import { canvas, edge, line, poly, toGrid, type Canvas } from "./paint.ts";
import { joinParts, lazyAnim, lazyParts, lazyTable, lieDown, partSize, type Anim, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";
import { GOD_KING, GOD_KING_BLACK, GOD_KING_BOX, GOD_KING_PALETTE, GOD_KING_PORTRAIT, kingLayers, swordTip, type ArmPose, type GodKingAnim, type KingBeat } from "./god-king.ts";
import { chromaLooks } from "./champion-chromas.ts";
import { likeKing } from "./champion-frames.ts";

export const GOD_QUEEN_PALETTE = {
  // (His armor a-d, gold y g G h, blue u U v, cape m M n N, fire, embers, drops and shadow.)
  ...GOD_KING_PALETTE,
  l: "#fff3b0", // the skirt's and the cape's trim: his gold, on keys of its own for the chromas
  L: "#f2c14e",
  Y: "#aea59d", // the cape's lining: its fold's own white, the trim's color in a chroma
  P: "#fbf8f1", // her leggings and her crown's feathers, white whatever her chroma
  Q: "#ddd5ca",
  W: "#aea59d",
  X: "#7a716d",
  t: "#ffe3cc", // skin
  T: "#f3bfa0",
  S: "#cf8c74",
  B: "#f7a99b", // blush
  i: "#fff0b8", // hair, light to dark
  I: "#f0c468",
  j: "#c78a3a",
  J: "#84501f",
  p: "#c2414f", // lips, and their corners
  K: "#dc7f7c",
  x: "#2a1420", // lashes
  E: "#fbf8f1", // her eyes: the whites, the iris, its light and the pupil
  e: "#2f6fe0",
  A: "#8fc4ff",
  C: "#10204f",
} as const;

type Pt = readonly [number, number];
type Bend = readonly [x: number, y: number, r: number];
const { x: OX, y: OY, size: SIZE } = GOD_KING_BOX;

// ---- Painting: every part in her drawing space, cut to its own size after.

const PAD = 24;
interface Placed {
  part: Part;
  x: number;
  y: number;
}
/** Paints a part in her drawing space (from -24 to 84 each way) and cuts it out: its place comes with it. */
function placed(paint: (cv: Canvas) => void): Placed {
  const cv = canvas(SIZE + 2 * PAD, SIZE + 2 * PAD);
  paint(cv);
  let [x0, y0, x1, y1] = [Infinity, Infinity, 0, 0];
  cv.forEach((r, y) => r.forEach((c, x) => c !== "." && ([x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)])));
  return { part: { grid: toGrid(cv.slice(y0, y1 + 1).map((r) => r.slice(x0, x1 + 1))) }, x: x0 - PAD, y: y0 - PAD };
}
const put = (cv: Canvas, x: number, y: number, k: string) => cv[y + PAD]?.[x + PAD] !== undefined && (cv[y + PAD]![x + PAD] = k);
const stamp = (cv: Canvas, x: number, y: number, rows: readonly string[]) => rows.forEach((r, j) => [...r].forEach((c, i) => c !== "." && put(cv, x + i, y + j, c)));
/** A row's cells from `l` to `r`, shaded across: `ramp` light to dark, changing at `cuts` (shares of its width). */
const span = (cv: Canvas, y: number, l: number, r: number, ramp: string, cuts: readonly number[]) => {
  for (let x = l; x < r; x++) put(cv, x, y, ramp[cuts.filter((c) => (x + 0.5 - l) / (r - l) > c).length]!);
};
/** A line over what's painted already. */
const crease = (cv: Canvas, a: Pt, b: Pt, k: string) => {
  const over = canvas(cv[0]!.length, cv.length);
  line(over, ...([a[0], a[1], b[0], b[1]].map((v) => Math.round(v) + PAD) as [number, number, number, number]), "#");
  over.forEach((r, y) => r.forEach((c, x) => c === "#" && cv[y]![x] !== "." && (cv[y]![x] = k)));
};
const mirrored = (rows: readonly string[], keys: Readonly<Record<string, string>>) => rows.map((r) => [...r].reverse().map((c) => keys[c] ?? c).join(""));

/** A limb or a lock along a smooth curve through `pts`: `key` picks each cell's color from how far along it is (0 to 1) and across (1 on its lit side to -1). */
function tube(cv: Canvas, pts: readonly Bend[], key: (along: number, across: number) => string) {
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))]!;
  const on: { x: number; y: number; r: number; nx: number; ny: number; t: number }[] = [];
  for (let i = 0; i < pts.length - 1; i++)
    for (let s = 0; s < 24; s++) {
      const t = s / 24;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const f = (k: 0 | 1 | 2) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      const g = (k: 0 | 1) => 0.5 * (c[k] - a[k] + 2 * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t + 3 * (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t);
      const [gx, gy] = [g(0), g(1)];
      const n = Math.sqrt(gx * gx + gy * gy) || 1;
      on.push({ x: f(0) + PAD, y: f(1) + PAD, r: f(2), nx: -gy / n, ny: gx / n, t: (i + t) / (pts.length - 1) });
    }
  // (Each point visits only the cells it can reach, and a cell keeps its nearest point's color. Every cell for every point took two seconds.)
  const best = cv.map((r) => r.map(() => Infinity));
  for (const p of on)
    for (let y = Math.max(0, Math.floor(p.y - p.r - 1)); y < Math.min(cv.length, p.y + p.r + 1); y++)
      for (let x = Math.max(0, Math.floor(p.x - p.r - 1)); x < Math.min(cv[0]!.length, p.x + p.r + 1); x++) {
        const [dx, dy] = [x + 0.5 - p.x, y + 0.5 - p.y];
        const far = Math.sqrt(dx * dx + dy * dy);
        if (far > p.r || far >= best[y]![x]!) continue;
        best[y]![x] = far;
        cv[y]![x] = key(p.t, ((dx * p.nx + dy * p.ny) / Math.max(0.6, p.r)) * (p.nx + 0.6 * p.ny < 0 ? 1 : -1));
      }
}
const step = (across: number, cuts: readonly number[]) => cuts.filter((c) => across < c).length;

// ---- Head.

type Face = "calm" | "fierce" | "shut" | "hurt";
/** Her face, 9 wide, from her forehead to her chin. */
const FACE: Record<Face, readonly string[]> = {
  calm: ["tttttttTT", "tJJtttJJT", "ttttttttT", "xxxtttxxx", "EwCtttCwE", "teAtttAeT", "BttTTtttB", ".SttttTS.", "..tKpKS..", "...tTS..."],
  fierce: ["tttttttTT", "JJtttttJJ", "ttJJtJJtT", "xxxtttxxx", "EwCtttCwE", "teAtttAeT", "tttTTtttT", ".SttttTS.", "..tpppS..", "...tTS..."],
  shut: ["tttttttTT", "tJJtttJJT", "ttttttttT", "ttttttttT", "xttttttTx", "txxtttxxT", "BttTTtttB", ".SttttTS.", "..tKpKS..", "...tTS..."],
  hurt: ["tttttttTT", "ttJtttJtT", "JJtttttJJ", "xxxtttxtt", "EwCttttxx", "teAtttxxT", "BttTTtttB", ".SttttTS.", "..tpxpS..", "...tTS..."],
};
/** Her hair round her face, parted in the middle, from her crown down. */
const FRINGE = ["....iiIII....", "..iiiIIIIIj..", ".iiIIIIIIIjj.", ".iIIItttIIjj.", "iII.......IjJ", "iI.........jJ", "iI.........jJ", "iI.........jJ", "iI.........jJ", ".I.........j.", ".Ij.......jJ.", "..I.......J.."];
const WING = ["y...", "gy..", "gPy.", ".gPy", ".GPg", "..Gg"];

/** Which way her hair, skirt and cape go: standing, thrown back as she lunges, streaming up as she drops, trailing down as she leaps. */
type Flow = "rest" | "swept" | "up" | "trail";
const FLOWS: readonly Flow[] = ["rest", "swept", "up", "trail"];
/** Her hair behind her, the locks on her right (our left) lighter. */
const HAIR: Record<Flow, readonly (readonly [pts: readonly Bend[], ramp: string])[]> = {
  rest: [
    [[[27, 9, 4], [23.6, 17, 2.8], [22, 28, 2.3], [21.5, 40, 0.7]], "iIjJ"],
    [[[33, 9, 4], [36.4, 17, 2.8], [38, 28, 2.5], [38.5, 41, 0.7]], "IIjJ"],
  ],
  swept: [
    [[[27, 9, 4], [24.5, 15, 2.6], [27, 22, 1.8], [30, 27, 0.6]], "iIjJ"],
    [[[32, 11, 4], [39, 17, 3], [44, 25, 2.6], [53, 29, 0.6]], "IIjJ"],
    [[[32, 8, 4], [40, 10, 3], [47, 17, 2.4], [56, 18, 0.6]], "iIjJ"],
  ],
  up: [
    [[[33, 11, 4.4], [39, 5, 3.6], [44, -3, 3], [52, -9, 0.7]], "IIjJ"],
    [[[31, 8, 5], [34, 0, 4.4], [39, -8, 3.2], [45, -15, 0.7]], "iIjJ"],
    [[[27, 9, 3.6], [27.5, 1, 3], [32, -7, 2.2], [36, -13, 0.7]], "iIjJ"],
  ],
  trail: [
    [[[27, 9, 4], [24.4, 17, 2.6], [25, 29, 2.3], [23, 43, 0.6]], "iIjJ"],
    [[[33, 9, 4], [35.6, 17, 2.6], [36, 30, 2.4], [40, 44, 0.6]], "IIjJ"],
  ],
};
const paintHair = (flow: Flow) => placed((cv) => HAIR[flow].forEach(([pts, ramp]) => tube(cv, pts, (_, across) => ramp[step(across, [0.45, -0.1, -0.6])]!)));

// ---- Body.

/** Her breastplate, cut in to her waist over a blue bodice, his cross on it; her belt has a part of its own. */
const paintTorso = () =>
  placed((cv) => {
    const half = [5, 7, 7, 7, 6, 6, 5, 4, 3, 3, 3, 4, 5, 5];
    half.forEach((h, y) => span(cv, 20 + y, 30 - h, 30 + h, "abbc", [0.34, 0.55, 0.78]));
    for (let y = 27; y <= 33; y++)
      for (let x = 20; x < 40; x++) if (Math.abs(x + 0.5 - 30) < half[y - 20]! && y >= 27 + Math.max(0, 2 - Math.abs(x - 29.5) * 0.8)) put(cv, x, y, x < 28 ? "u" : x < 31 ? "U" : "v");
    for (const [x, y] of [[24, 25], [25, 26], [26, 27], [27, 27], [28, 28], [29, 29]] as const) put(cv, x, y, "g"), put(cv, 59 - x, y, "G");
    stamp(cv, 27, 21, ["..yG..", ".ywgG.", "yggGGh", "..gG..", "..gG..", "..gG.."]);
    stamp(cv, 24, 25, ["cc"]);
    stamp(cv, 34, 24, ["d", "d"]);
    span(cv, 19, 27, 33, "ygG", [0.4, 0.7]);
  });
const paintBelt = () =>
  placed((cv) => {
    span(cv, 31, 26, 34, "ygGG", [0.3, 0.6, 0.9]);
    span(cv, 32, 25, 35, "ygGG", [0.3, 0.6, 0.9]);
    stamp(cv, 29, 31, ["uU", "Uv"]);
  });
const PAULDRON = [".gaag.", "gaabbg", "gabbcG", ".ggGG."];

/** Her skirt's outline, from her hips round its hem (its split in front goes up to her knees), and where the split's gold edges run. */
const SKIRT: Record<Flow, { pts: readonly Pt[]; split: readonly (readonly [Pt, Pt])[] }> = {
  rest: {
    pts: [[25, 33], [35, 33], [37, 37], [40, 45], [43, 54], [39, 55], [36, 53], [35, 48], [32, 42], [30, 39], [28, 42], [25, 48], [23, 53], [20, 55], [16, 54], [20, 44], [23, 37]],
    split: [[[29, 40], [23, 53]], [[31, 40], [36, 53]]],
  },
  swept: {
    pts: [[25, 33], [35, 33], [38, 37], [44, 43], [52, 49], [50, 53], [45, 53], [41, 55], [37, 50], [33, 44], [29, 39], [28, 43], [28, 49], [28, 54], [24, 55], [20, 53], [21, 45], [23, 37]],
    split: [[[28, 40], [28, 54]], [[29, 39], [41, 55]]],
  },
  up: {
    pts: [[25, 33], [35, 33], [40, 36], [47, 38], [53, 37], [52, 42], [47, 45], [42, 45], [36, 44], [30, 39], [25, 44], [19, 46], [13, 46], [8, 43], [8, 38], [14, 39], [20, 37]],
    split: [[[29, 40], [20, 46]], [[31, 40], [41, 45]]],
  },
  trail: {
    pts: [[25, 33], [35, 33], [37, 38], [39, 46], [42, 56], [39, 57], [36, 55], [34, 48], [32, 42], [30, 39], [28, 42], [26, 48], [25, 54], [22, 57], [19, 56], [21, 45], [23, 37]],
    split: [[[29, 40], [25, 54]], [[31, 40], [36, 54]]],
  },
};
/** `drop`: how far her hips have sunk; the hem stays where it hangs and the skirt pools wider. */
const paintSkirt = (flow: Flow, drop: number) =>
  placed((cv) => {
    const sunk = ([x, y]: Pt): Pt => {
      const t = Math.max(0, (y - 33) / 22);
      return [30 + (x - 30) * (1 + 0.035 * drop * t), y + drop * (1 - Math.min(1, t))];
    };
    const { pts, split } = SKIRT[flow];
    poly(cv, pts.map(sunk).map(([x, y]) => [x + PAD, y + PAD] as const), "U");
    // Folds, fanning from her waist to the hem.
    const lean = flow === "swept" ? 0.32 : 0;
    cv.forEach((r, y) =>
      r.forEach((c, x) => {
        if (c === ".") return;
        const down = Math.max(3, y - PAD - 25 - drop);
        const a = flow === "up" ? (x - PAD - 29.5) / 48 : (x - PAD - 29.5) / down / (1 + 0.03 * drop) - lean * Math.min(1, down / 30);
        r[x] = a < -0.4 ? "u" : a < -0.33 ? "U" : a < -0.27 ? "u" : a < -0.2 ? "U" : a < 0.2 ? "v" : a < 0.27 ? "U" : a < 0.32 ? "v" : a < 0.39 ? "U" : "v";
      }),
    );
    edge(cv, 0, 1, "*", "L");
    for (const [a, b] of split) crease(cv, sunk(a), sunk(b), "L");
  });

/** Her cape: white, a gold hem, his sweep to her left. */
const CAPE: Record<Flow, { pts: readonly Pt[]; folds: readonly (readonly [Pt, Pt])[] }> = {
  rest: { pts: [[25, 20], [36, 20], [41, 29], [46, 40], [54, 52], [49, 52], [45, 55], [40, 53], [35, 55], [26, 53], [25, 37]], folds: [[[37, 23], [49, 51]], [[36, 25], [44, 54]]] },
  swept: { pts: [[25, 20], [36, 20], [44, 24], [52, 30], [62, 34], [60, 39], [56, 41], [53, 46], [47, 46], [42, 49], [34, 45], [28, 36]], folds: [[[37, 22], [58, 37]], [[36, 25], [49, 45]]] },
  up: { pts: [[25, 22], [36, 22], [44, 16], [49, 6], [58, -3], [53, -5], [50, -10], [45, -7], [40, -9], [36, 0], [31, 10]], folds: [[[36, 18], [51, -6]], [[34, 16], [43, -5]]] },
  trail: { pts: [[25, 20], [36, 20], [39, 30], [42, 42], [47, 57], [43, 56], [40, 59], [36, 56], [31, 58], [27, 54], [26, 37]], folds: [[[37, 23], [43, 55]], [[35, 25], [38, 57]]] },
};
const paintCape = (flow: Flow) =>
  placed((cv) => {
    const { pts, folds } = CAPE[flow];
    poly(cv, pts.map(([x, y]) => [x + PAD, y + PAD] as const), "Y");
    cv.forEach((r) => r.forEach((c, x) => c !== "." && x - PAD > 38 && (r[x] = "M")));
    folds.forEach(([a, b], i) => crease(cv, a, b, i % 2 ? "m" : "Y"));
    edge(cv, 0, flow === "up" ? -1 : 1, "*", "L");
  });

// ---- Limbs.

/** A slim arm: a blue sleeve, a gauntlet with gold cuffs. */
const paintArm = (s: Pt, e: Pt, f: Pt) =>
  placed((cv) =>
    tube(cv, [[...s, 2.1], [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2, 1.9], [...e, 1.7], [(e[0] + f[0]) / 2, (e[1] + f[1]) / 2, 1.8], [...f, 1.4]], (t, across) => (t < 0.4 ? "uUv" : t < 0.48 || t > 0.9 ? "ygG" : "abc")[step(across, [0.35, -0.3])]!),
  );
const HAND: Part = { grid: ["abb", "abc", ".cc"] };

/** How she stands: her ankles, on the ground or off it (`l` left out: that knee is on the ground, under her skirt), and `tip`: toes down, in the air. */
type Stance = "stand" | "lunge" | "wide" | "kneel" | "air";
const STANCE: Record<Stance, { l?: Pt; r: Pt; tip?: true }> = {
  stand: { l: [26.2, 55], r: [34.8, 55] },
  lunge: { l: [21.2, 55], r: [41, 55] },
  wide: { l: [22.2, 55], r: [39, 55] },
  kneel: { r: [41, 55] },
  air: { l: [27.4, 55], r: [35, 50], tip: true },
};
/** One leg from her hip to her ankle, its knee bending out to `out`: a white legging, a gold-rimmed knee plate, a tall armored boot with a heel. */
function paintLeg(hip: Pt, ankle: Pt, out: -1 | 1, tip: boolean): Placed {
  const [THIGH, SHIN] = out < 0 ? [10.072, 11.002] : [10.127, 11.029];
  const [dx, dy] = [ankle[0] - hip[0], ankle[1] - hip[1]];
  const far = Math.sqrt(dx * dx + dy * dy);
  // (Where the thigh and the shin meet; on tiptoe, straight.)
  const along = far >= THIGH + SHIN ? (far * THIGH) / (THIGH + SHIN) : (far * far + THIGH * THIGH - SHIN * SHIN) / (2 * far);
  const bow = Math.sqrt(Math.max(0, THIGH * THIGH - along * along)) * (far >= THIGH + SHIN ? 0 : 1);
  const [ux, uy] = [dx / far, dy / far];
  const knee: Pt = [hip[0] + ux * along + out * bow * Math.abs(uy), hip[1] + uy * along - bow * out * ux];
  return placed((cv) => {
    tube(cv, [[...hip, 2.7], [(hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2, 2.5], [...knee, 1.9], [(knee[0] + ankle[0]) / 2 + 0.2 * out, knee[1] + (ankle[1] - knee[1]) * 0.32, 2.1], [...ankle, 1.3]], (t, across) => (t < 0.46 ? "PQWX" : "abcd")[step(across, [0.35, -0.25, -0.7])]!);
    stamp(cv, Math.round(knee[0]) - 2, Math.round(knee[1]) - 2, [".yg.", "yaag", "gabG", ".gG."]);
    const [x, y] = [Math.round(ankle[0]), Math.round(ankle[1])];
    if (tip) stamp(cv, x - 1, y, ["aac", "abc", ".aG", ".g."]);
    else if (out < 0) stamp(cv, x - 3, y, ["..aac", ".aabc", "aabcc", "gG..h"]);
    else stamp(cv, x - 1, y, ["aac..", "aabc.", "babbc", "h..gG"]);
  });
}

/**
 * Where her sword is not where his is: `as`, which way it points (as in that pose of his), and her fist. His, raised, reaches over the
 * clock above the dock; hers stays under it, and short of the words in her bubble (the frame's top is 0).
 */
const SWORD: Partial<Record<ArmPose, { as: ArmPose; f: Pt }>> = {
  raise: { as: "raise", f: [10, 31] }, // upright beside her, a salute
  mid: { as: "mid", f: [9, 29] },
  back: { as: "guard", f: [16, 33] },
  point: { as: "point", f: [10, 24] },
  across: { as: "across", f: [5, 30] },
};
const fistOf = (arm: ArmPose): Pt => {
  const fist = kingLayers({ arm }).layers.find((l) => l.part === "fist")!;
  return [fist.x + 2 - OX, fist.y + 2 - OY];
};
/** Her sword's tip in one of his poses. */
function herTip(arm: ArmPose, flame: KingBeat["flame"]): Pt {
  const { as, f } = SWORD[arm] ?? { as: arm, f: fistOf(arm) };
  const [tip, his] = [swordTip(as, flame), fistOf(as)];
  return [tip[0] - his[0] + f[0], tip[1] - his[1] + f[1]];
}

const SHOULDER_R: Pt = [23.5, 21.5];
const SHOULDER_L: Pt = [36.3, 22.5];
/** Her sword arm's elbow in each of his poses (the fist is his), and her other arm. */
const ELBOW: Record<ArmPose, Pt> = { hold: [17, 29], mid: [16, 28], raise: [15.5, 24], point: [15.5, 26], back: [15.5, 29.5], across: [14, 28], down: [15, 29], low: [16, 31], guard: [15.5, 29.5], plant: [16, 30.5] };
type Off = "hang" | "cast" | "ward" | "brace" | "back";
const OFF_ARM: Record<Off, { e: Pt; f: Pt }> = {
  hang: { e: [39.5, 29.5], f: [41.5, 36] },
  cast: { e: [43, 27.5], f: [49.5, 24] },
  ward: { e: [38, 30], f: [30, 33.5] },
  brace: { e: [41.5, 28.5], f: [37, 33] },
  back: { e: [42, 28], f: [48, 32] },
};

// ---- Her frames.

const { parts: PARTS, add } = lazyParts();
const HERS = joinParts(PARTS, GOD_KING.parts);
const PLACES = new Map<string, Pt>();
/** A part painted once for each pose, as a layer where it was painted, moved by (dx, dy). */
function layer(name: string, paint: () => Placed, dx: number, dy: number, extra: Partial<Layer> = {}): Layer {
  let at = PLACES.get(name);
  if (!at) {
    const made = paint();
    PLACES.set(name, (at = [made.x, made.y]));
    PARTS[name] = made.part;
  }
  return { part: name, x: OX + at[0] + dx, y: OY + at[1] + dy, ...extra };
}
add("hand", () => HAND);
add("crown", () => ({ grid: [".....w.....", "g...ygG...G", "yg.gyuGg.gG", "yygygUgGgGG", ".ygggggGGh."] }));

/** Her eyes, his glow only for the moments his blaze: the iris turns to gold, its pupil stays. */
const EYES: Record<NonNullable<KingBeat["eyes"]>, Record<string, string>> = {
  glow: {},
  hot: { e: "#e8901a", A: "#ffe27a", C: "#5a2408" },
  dim: { e: "#4a68a0", A: "#8ba2c8" },
  out: {},
};
/** A blow landing: her armor, clothes and cape flash red-white. */
const FLASH: Record<string, string> = { a: "#ffffff", b: "#ffd9d2", c: "#ff9e8f", d: "#c8453b", m: "#ffffff", M: "#ffd9d2", n: "#ff9e8f", N: "#c8453b", Y: "#ff9e8f", P: "#ffffff", Q: "#ffd9d2", W: "#ff9e8f", X: "#c8453b", u: "#ffd9d2", U: "#ff9e8f", v: "#c8453b" };
/** Cracks in her armor and tears in her skirt, worse at each level. */
const CRACKS: readonly (readonly Pt[])[] = [
  [[22, 20], [23, 21], [22, 22], [33, 25], [32, 26], [33, 27]],
  [[25, 22], [26, 23], [25, 24], [36, 20], [37, 21], [36, 22]],
  [[22, 42], [21, 43], [22, 44], [38, 46], [39, 47], [38, 48], [39, 49]],
];

interface Look {
  flow?: Flow;
  face?: Face;
  off?: Off;
  stance?: Stance;
  /** Her body, apart from her sword and its fist: leaning into a cut, sunk to a knee. */
  lean?: Pt;
  /** Her head turned a pixel (a shake). */
  head?: number;
}
/** How she plays each of his poses, unless an animation says otherwise. */
const POSE: Partial<Record<ArmPose, Look>> = {
  raise: { off: "back" },
  back: { off: "cast" },
  point: { flow: "swept", off: "back", stance: "lunge", lean: [-2, 2] },
  across: { flow: "swept", off: "cast", stance: "lunge", lean: [-2, 2] },
  down: { flow: "swept", off: "back", stance: "lunge", lean: [-2, 2] },
  guard: { off: "ward", stance: "wide", lean: [0, 1] },
  low: { off: "brace" },
  plant: { off: "brace", stance: "wide" },
};
const faceFor = (b: KingBeat): Face => (b.eyes === "out" ? "shut" : b.eyes === "dim" ? "hurt" : b.eyes === "hot" || b.arm === "guard" ? "fierce" : "calm");

function queenLayers(b: KingBeat, look: Look = {}): { layers: Layer[]; specks: Speck[] } {
  const arm = b.arm ?? "hold";
  const { flow = "rest", off = "hang", stance = "stand", lean = [0, 0], head = 0, face = faceFor(b) } = { ...POSE[arm], ...look };
  // (On the ground she never stretches up: her sword would reach the clock.)
  const up = (b.crouch ?? 0) + Math.max(stance === "air" ? -2 : 0, b.bob ?? 0);
  const [dx, dy] = [(b.dx ?? 0) + lean[0], up + lean[1]];
  const wave = b.wave ?? 0;
  const amp = b.waveAmp ?? 1.5;
  // His sword, in her hand (his fist's place, unless SWORD says otherwise).
  const own = SWORD[arm];
  const his = kingLayers(own ? { ...b, arm: own.as } : b).layers;
  const fist = his.find((l) => l.part === "fist")!;
  const f: Pt = own ? [own.f[0] + (b.dx ?? 0), own.f[1] + up] : [fist.x + 2 - OX, fist.y + 2 - OY];
  const sword = his.filter((l) => /^(blade|hilt):/.test(l.part)).map((l) => ({ ...l, x: l.x + OX + f[0] - fist.x - 2, y: l.y + OY + f[1] - fist.y - 2 }));
  const o = OFF_ARM[off];
  const drop = Math.max(-2, Math.min(12, dy));
  const { l, r, tip } = STANCE[stance];
  const hips: Pt = [dx * 0.8, drop];
  const leg = (side: "L" | "R", ankle: Pt) =>
    layer(`leg${side}:${stance}:${hips}`, () => paintLeg([(side === "L" ? 27.6 : 32.4) + hips[0], 34 + hips[1]], ankle, side === "L" ? -1 : 1, !!tip), 0, 0);
  // (Her arm reaches from her shoulder, wherever she leans, to his fist.)
  const s: Pt = [SHOULDER_R[0] + dx, SHOULDER_R[1] + dy + (dy ? 0.5 : 0)];
  const elbow: Pt = [ELBOW[arm][0] + (b.dx ?? 0) + lean[0] / 2, ELBOW[arm][1] + up + lean[1] / 2];
  const ripple = (size: number, len: number, late: number): Partial<Layer> => (size ? { wave: { along: "rows", amp: size, len, phase: wave - late, pin: flow === "up" ? "bottom" : "top" } } : {});
  const layers: Layer[] = [
    layer(`cape:${flow}`, () => paintCape(flow), dx, Math.min(flow === "rest" ? 2 : 9, dy), ripple(amp, 24, 0)),
    layer(`hair:${flow}`, () => paintHair(flow), dx + head, dy, ripple(amp && 1, 26, 0.9)),
    layer(`armL:${off}`, () => paintArm(SHOULDER_L, o.e, o.f), dx, dy),
    ...(l ? [leg("L", l)] : []),
    leg("R", r),
    layer(`skirt:${flow}:${drop}`, () => paintSkirt(flow, drop), dx, 0, ripple(amp ? 0.8 : 0, 24, 0.5)),
    ...(off === "ward" ? [] : [layer(`handL:${off}`, () => placed((cv) => stamp(cv, Math.round(o.f[0]) - 2, Math.round(o.f[1]), HAND.grid)), dx, dy)]),
    layer("torso", paintTorso, dx, dy),
    layer("belt", paintBelt, dx, dy),
    ...(off === "ward" ? [layer("armL:over", () => paintArm(SHOULDER_L, o.e, o.f), dx, dy)] : []),
    layer(`armR:${arm}:${s.map((v, i) => v - f[i]!)}`, () => paintArm([s[0] - f[0], s[1] - f[1]], [elbow[0] - f[0], elbow[1] - f[1]], [0.5, -0.5]), f[0], f[1]),
    ...sword,
    { part: "hand", x: OX + f[0] - 1, y: OY + f[1] - 1 },
    ...(off === "ward" ? [{ part: "hand", x: OX + f[0] - 3, y: OY + f[1] + 2 }] : []),
    layer("neck", () => placed((cv) => stamp(cv, 28, 15, ["tTSS", "ttTS", "ttTS", "ttTS", "tttTS"])), dx, dy),
    layer("pauldronL", () => placed((cv) => stamp(cv, 20, 19, PAULDRON)), dx, dy),
    layer("pauldronR", () => placed((cv) => stamp(cv, 34, 19, mirrored(PAULDRON, { g: "G", a: "b", b: "c", c: "d", G: "h" }))), dx, dy),
    layer("wingL", () => placed((cv) => stamp(cv, 20, 0, WING)), dx + head, dy),
    layer("wingR", () => placed((cv) => stamp(cv, 35, 0, mirrored(WING, { P: "Q", y: "g", g: "G" }))), dx + head, dy),
    layer(`head:${face}`, () => placed((cv) => (stamp(cv, 25, 7, FACE[face]), stamp(cv, 23, 4, FRINGE))), dx + head, dy),
    { part: "crown", x: OX + 24 + dx + head, y: OY + dy },
  ];
  const specks: Speck[] = [];
  for (const crack of CRACKS.slice(0, b.cracks ?? 0))
    crack.forEach(([x0, y0], i) => {
      // (Her skirt's hem doesn't sink with her.)
      const [x, y] = [OX + x0 + dx, OY + y0 + (y0 > 40 ? 0 : dy)];
      specks.push([x, y, "s"], ...(i % 2 ? [] : [[x + 1, y, "w"] as Speck]));
    });
  return { layers, specks };
}

type Drawn = Omit<Frame, "ms" | "cue">;
function draw(b: KingBeat, look: Look = {}, sparks: readonly Speck[] = []): Drawn {
  const { layers, specks } = queenLayers(b, look);
  return { layers, specks: [...specks, ...sparks], pal: { ...EYES[b.eyes ?? "glow"], ...(b.hit ? FLASH : {}) } };
}

/** Fallen: on her side, eyes shut, her hair loose behind her, the sword's fire down to embers, her crown rolled off. */
function fallenFrame(i: number): Drawn {
  const { layers, specks } = queenLayers({ arm: "low", flame: "dim", cracks: 3, waveAmp: 0 }, { face: "shut", off: "hang", flow: "trail" });
  const keep = (l: Layer) => !/^(hilt|blade|crown|cape|wing|armR|hand$)/.test(l.part);
  // (Her sword arm lies along her side.)
  const arm = layer("armR:fallen", () => paintArm(SHOULDER_R, [21, 29], [22.5, 37]), 0, 0);
  const turned = lieDown(HERS, { layers: [arm, ...layers.filter(keep)], specks }, 0, 0);
  let [x0, x1, y1] = [Infinity, -Infinity, -Infinity];
  for (const l of turned.layers) {
    if (/^(hair|armL|skirt|hand)/.test(l.part)) continue;
    const [w, h] = partSize(HERS[l.part]!, l.rot ?? 0);
    [x0, x1, y1] = [Math.min(x0, l.x), Math.max(x1, l.x + w), Math.max(y1, l.y + h)];
  }
  const sx = OX + 30 - Math.round((x0 + x1) / 2);
  const sy = OY + SIZE - 1 - y1;
  const his = GOD_KING.anims.fallen!.frames[i % 6]!.layers.filter((l) => /^(hilt|blade):/.test(l.part));
  return {
    layers: [...turned.layers.map((l) => ({ ...l, x: l.x + sx, y: l.y + sy })), { part: "crown", x: OX - 4, y: OY + SIZE - 12, rot: 3 }, ...his],
    specks: turned.specks.map(([x, y, k]): Speck => [x + sx, y + sy, k]),
    pal: EYES.out,
  };
}

/** One of his animations, drawn as hers: his frames' own light (embers, bursts, the slash's arc) with it, less his armor's cracks. */
const like = (name: GodKingAnim, look: (b: KingBeat, i: number) => Look = () => ({})) =>
  likeKing(name, (b, i) => {
    if (b.fallen !== undefined) return fallenFrame(b.fallen);
    const light = (GOD_KING.anims[name]!.frames[i]!.specks ?? []).slice(kingLayers(b).specks.length);
    const [tip, his] = [herTip(b.arm ?? "hold", b.flame), swordTip(b.arm ?? "hold", b.flame)];
    // (Not the glints at his eyes, hers have their own glow; and none up over the clock or out over the words in her bubble.)
    const moved = light.filter(([x, y]) => x < OX + 14 || x > OX + 46 || y < OY + 4 || y > OY + 22).map(([x, y, k]): Speck => [x + tip[0] - his[0], y + tip[1] - his[1], k]);
    return draw(b, look(b, i), moved.filter(([x, y]) => y >= OY - 2 && (x >= OX - 16 || y > OY + 25)));
  });

/** Down on one knee. */
const KNEEL: Look = { stance: "kneel", lean: [0, 4] };
/** Her Last Stand: she drops with her hair, skirt and cape streaming up, lands low, and at the end sinks to a knee. */
const lastStand = (b: KingBeat): Look =>
  b.flame === "flare" && b.arm === "low" ? { flow: "up", off: "cast", stance: "air" } : b.arm === "plant" && b.eyes !== "hot" ? KNEEL : b.arm === "plant" ? { off: "cast", lean: [0, 2] } : {};

const ANIMS: Record<GodKingAnim | "cant", Anim> = {
  // No charges left: her eyes shut, a small shake of her head, her free hand held up.
  cant: lazyAnim(() => ({ loop: false, frames: [-1, -1, 1, 1, -1, 0].map((head, i) => ({ ms: [60, 70, 70, 70, 70, 60][i]!, ...draw({ arm: "hold", flick: i, waveAmp: 0 }, i < 5 ? { face: "shut", off: "cast", head } : {}) })) })),
  idle: like("idle", (_, i) => (i === 4 || i === 19 ? { face: "shut" } : {})),
  appear: like("appear", (_, i) => (i === 0 ? { flow: "up", off: "cast", lean: [0, 2] } : i === 1 ? { off: "cast" } : {})),
  raise: like("raise"),
  raised: like("raised"),
  point: like("point"),
  slash: like("slash"),
  lower: like("lower"),
  leap: like("leap", (_, i) => (i === 0 ? { stance: "wide", off: "back", lean: [0, 2] } : { flow: "trail", stance: "air", off: "back" })),
  lastStand: like("lastStand", lastStand),
  lastStandAttacked: like("lastStandAttacked", lastStand),
  fallen: like("fallen"),
  rise: like("rise", (_, i) => (i === 1 ? KNEEL : {})),
  // (Both with her sword held out beside her, so the banner shows all of it.)
  portrait: likeKing("portrait", (b) => draw({ ...b, arm: "mid" }, { off: "back" })),
  portraitHurt: likeKing("portraitHurt", (b) => draw({ ...b, arm: "mid" }, {}, [[OX + 26, OY + 18, "r"], [OX + 26, OY + 19, "R"], [OX + 26, OY + 26, "r"], [OX + 27, OY + 27, "R"], [OX + 21, OY + 24, "r"]])),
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
  // A chroma: her skirt, sleeves and bodice in its color, their trim and her cape's lining in its partner's, her cape in its deep one (in Stained Glass, panes too).
  looks: {
    black: GOD_KING_BLACK,
    ...chromaLooks(({ cloth: [u, U, v], trim: [l, L, Y], cloak, glass }) => {
      const [m, M, n, N] = glass ?? cloak;
      return { u, U, v, l, L, Y, m, M, n, N };
    }),
  },
  parts: HERS,
  anims: ANIMS,
};
const inSquares = ([x, y]: Pt): Pt => [x / SIZE, y / SIZE];
export const GOD_QUEEN_TIP: { point: Pt; raised: Pt } = lazyTable(() => ({ point: inSquares(herTip("point", "flare")), raised: inSquares(herTip("raise", "flare")) }));
export const GOD_QUEEN_PORTRAIT = { ...GOD_KING_PORTRAIT, x: OX - 7, y: OY - 2 };
