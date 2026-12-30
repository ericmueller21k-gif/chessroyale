/**
 * The Stargazer, a champion (champions.ts; Eric, Dec 30: "a star moon, astronomy even … a more anime style … a staff that has … a radiating
 * planet that … hovers above the staff"; docs/decisions/2026-12-30-stargazer-champion.md): a grown young woman with big bright eyes and long
 * sunset-colored hair, in a long night-sky coat with gold star trim, and a staff in both hands with a small ringed planet over its crescent.
 *
 * In the God King's frame (60 x 60, her feet at the bottom center), facing front, light from the top left. Only the God King's timing is
 * hers (`likeKing`: the frames' times and cues). A pose is a set of joints (`Pose`); the staff goes through her right hand at an angle, and
 * her left hand holds it further down (`gripL`), so both stay on it however it swings. Her hair and coat stream with `blow`.
 *
 * The planet shows what's happening (`PLANET`, a frame's own palette change, so no chroma touches it). A chroma's cloth is her coat
 * (`abcd`), its trim the edging and the staff (`yYgG`), its cloak the coat's lining (`nNM`). The `black` look is her own secondary colors.
 */
import { canvas, toGrid, type Canvas } from "./paint.ts";
import { lazyAnim, type Anim, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";
import { GOD_KING, GOD_KING_BOX, type GodKingAnim, type KingBeat } from "./god-king.ts";
import { chromaLooks } from "./champion-chromas.ts";
import { likeKing } from "./champion-frames.ts";

export const STARGAZER_PALETTE = {
  k: "#0c0a18", // outline
  a: "#5f74d8", // the coat, light to dark (the black look swaps these)
  b: "#35449f",
  c: "#232d72",
  d: "#161b4a",
  y: "#fff0ae", // its edging, her star, the belt and the staff
  Y: "#f6c44c",
  g: "#c98c2a",
  G: "#7d4f18",
  n: "#6a4bb0", // the coat's lining
  N: "#47307f",
  M: "#2c1d56",
  l: "#fbf6ff", // her dress under it
  L: "#d9d0ec",
  j: "#a89cc8",
  h: "#ffc3a0", // hair, light to dark
  H: "#f58a78",
  i: "#cf4f6d",
  I: "#87305f",
  t: "#ffe4cf", // skin
  T: "#f2b99c",
  S: "#c27f70",
  B: "#ff9f94", // blush
  x: "#33142e", // lashes and brows
  E: "#ffffff",
  P: "#0c4f66", // her eyes, dark to light
  q: "#17a5a0",
  p: "#8ff5d6",
  m: "#b6434f", // mouth
  1: "#a9b4e6", // the planet, light to dark
  2: "#8291d8",
  3: "#5863b0",
  4: "#30366b",
  5: "#8f7fc0", // its bands and its spot
  6: "#c9bfe8",
  7: "#cfc6ee", // its ring
  8: "#847bb4",
  9: "#7f93ff66", // its light, see-through (none when it's out)
  0: "#7f93ff33",
  f: "#ffffff", // stars and sparks
  F: "#ffeeb0",
  s: "#ffd25c",
  W: "#3a2f52", // scuffs on her coat
  u: "#4f5298", // the suit under her armor, light to dark
  U: "#393c7a",
  v: "#262955",
} as const;

/** Her own secondary colors, the moon to the night: a white coat with a sky-blue lining, its trim steel blue. */
export const STARGAZER_BLACK = { a: "#ffffff", b: "#e9edf8", c: "#bcc4de", d: "#8088ae", y: "#cfe4ff", Y: "#6f9fe8", g: "#3f66b8", G: "#27407e", n: "#8fd0f5", N: "#5799d0", M: "#2f5f97", l: "#47548f", L: "#343f73", j: "#232b54", u: "#5a6596", U: "#434c7c", v: "#2f3660" } as const;

/** What the planet shows: calm, thinking, Play move, a strike, a cheer, losing, the Last Stand's shell. */
type Mood = "calm" | "think" | "move" | "strike" | "cheer" | "out" | "shell";
const mood = (p: string, band: string, ring: string, glow: string): Record<string, string> => {
  const [a, b, c, d] = p.split(" ") as [string, string, string, string];
  const [e, f] = band.split(" ") as [string, string];
  const [g, h] = ring.split(" ") as [string, string];
  const [i, j] = glow.split(" ") as [string, string];
  return { 1: a, 2: b, 3: c, 4: d, 5: e, 6: f, 7: g, 8: h, 9: i, 0: j };
};
export const PLANET: Readonly<Record<Mood, Readonly<Record<string, string>>>> = {
  calm: {},
  think: mood("#e6ecff #a9b8ff #7484ea #4a53b4", "#c9a8ff #f1e2ff", "#ffffff #a9b2f0", "#8fa2ff70 #8fa2ff38"),
  move: mood("#f0ffff #8df3ff #2fc0ee #1679b8", "#d2fff4 #ffffff", "#ffffff #7fe3ff", "#4fdcff88 #4fdcff44"),
  strike: mood("#fff0fb #ff9be0 #ee4fb8 #a3248a", "#ffd0f0 #ffffff", "#ffffff #ff9fdc", "#ff5fc888 #ff5fc844"),
  cheer: mood("#fffbe0 #ffe07a #ffb233 #d9741a", "#fff3b8 #ffffff", "#ffffff #ffdf80", "#ffc44a90 #ffc44a48"),
  out: mood("#5d6078 #45475e #333548 #232433", "#3d3f55 #55586f", "#5a5c74 #3e4056", "#5a5c7440 #5a5c7420"),
  shell: mood("#ffffff #f2f6ff #c3d4ff #8fa6ee", "#ffffff #ffffff", "#ffffff #d8e4ff", "#e2ebffa0 #e2ebff50"),
};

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
/** A ramp's key (light to dark) for a light value, 0 dark to 1 light. */
const lit = (ramp: string, light: number): string => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor((1 - light) * ramp.length)))]!;
const stamp = (cv: Canvas, x: number, y: number, rows: readonly string[]) => rows.forEach((r, j) => [...r].forEach((c, i) => c !== "." && cv[y + j]?.[x + i] !== undefined && (cv[y + j]![x + i] = c)));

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

// ---- Her head: a round face, big eyes, a side-swept fringe, a gold star over one ear.

type Eyes = "open" | "shut" | "wide" | "set" | "hurt" | "happy" | "wink";
type Mouth = "smile" | "grin" | "oh" | "flat" | "grit";
const HAIR = [
  ".........hhhHHHH.......",
  ".......hhhhhHHHHHi.....",
  ".....hhhhhhhHHHHHHii...",
  "....hhhhhhhHHHHHHHHii..",
  "...hhHhhhhHHHHHHiHHHii.",
  "..hhHhhhhhHHHHHiHHHHHi.",
  "..hhHhhhhHHHHHiiHHHHHii",
  ".hhHhhhhHHHHHiittHHiHii",
  ".hhHhhhHHHHiittttttiHiI",
  ".hhHHhHtttttttttttTiHiI",
  "hhHHhittttttttttttTiHiI",
  "hhHHtttttttttttttttHHiI",
  "hhHitttttttttttttttHHiI",
  "hhHitttttttttttttttiHiI",
  "hhHittttttttttttttTiHiI",
  "hhHittttttttttttttTIiiI",
  "hHHittttttttttttttTIiiI",
  "hHHi.ttttttttttttt.IiiI",
  "hHHi..tttttttttttT.IiiI",
  "hHi....ttttttttTT..iiI.",
  "hHi......tttTSS.....iI.",
  "..........TSS..........",
] as const;
/** Her fringe, over her eyes: a few strands across the top and outer corner of the one on our left, a short one by the other. From the head's row 7. */
const FRINGE = [
  ".hhHhhhhHHHHHii..HHiHii",
  ".hhHhhhhHHHii.....HiHiI",
  ".hhHhhHi..........HiHiI",
  "hhHHhHHi..........iHHiI",
  "hhHH.Hi............HHiI",
  "hhHi.Hi............HHiI",
  "hhHi.i............HiHiI",
] as const;
/** Her eyes, 14 wide, big, a light high in each; she looks to our left, at the game. */
const EYES: Record<Eyes, readonly string[]> = {
  open: [".xxxx....xxxx.", "xxPPPx..xPPPxx", ".PEEPE..PEEPE.", ".PEPPE..PEPPE.", ".PPqqE..PPqqE.", ".PqqpE..PqqpE.", "..qpp....qpp.."],
  wide: [".xxxx....xxxx.", "xxEEEx..xEEExx", ".PEPEE..PEPEE.", ".PPqEE..PPqEE.", ".PqpEE..PqpEE.", ".EEEEE..EEEEE.", "..EEE....EEE.."],
  set: ["..............", "xx..........xx", "xxxxx....xxxxx", ".PEEPx..xEEPE.", ".PEqqE..PEqqE.", ".PqqpE..PqqpE.", "..qpp....qpp.."],
  shut: ["..............", "..............", "..............", "..............", "x...x....x...x", ".xxxx....xxxx.", "..x.x....x.x.."],
  happy: ["..............", "..............", "..............", "..xxx....xxx..", ".x...x..x...x.", "..............", ".............."],
  wink: [".xxxx.........", "xxPPPx........", ".PEEPE........", ".PEPPE...xxx..", ".PPqqE..x...x.", ".PqqpE........", "..qpp........."],
  hurt: ["..............", "...xx....xx...", ".xx........xx.", ".xxxx....xxxx.", ".PEqqE..PEqqE.", ".PqqpE..PqqpE.", "..qpp....qpp.."],
};
/** Her mouth, 6 wide. */
const MOUTHS: Record<Mouth, readonly string[]> = {
  smile: ["m....m", ".mmmm."],
  grin: [".mmmm.", "..mm.."],
  oh: ["..mm..", "..mm.."],
  flat: ["......", ".mmmm."],
  grit: ["..mm..", ".m..m."],
};
/** The columns of the drawing left out, so her head is narrower: a strand of each side's hair, and at 4 a column of each eye. */
const CUTS: Record<number, readonly number[]> = { 0: [], 2: [2, 20], 4: [2, 8, 15, 20] };
const HEAD_MID = 12;
const paintHead = (eyes: Eyes, mouth: Mouth): Part => {
  const cv = HAIR.map((r) => [...r]);
  stamp(cv, 5, 9, EYES[eyes]);
  stamp(cv, 5, 15, [eyes === "hurt" ? "" : "BB..........BB"]);
  stamp(cv, 9, 17, MOUTHS[mouth]);
  stamp(cv, 0, 7, FRINGE);
  const out = cv.map((r) => r.filter((_, x) => !CUTS[outfit.slim]!.includes(x)));
  // (Four wide, her eyes keep a square light and one curved lash when they're shut.)
  if (outfit.slim === 4)
    for (const x0 of [5, 11]) {
      const eye = (y: number, row: string) => [...row].forEach((k, i) => /[PEx]/.test(out[y]![x0 + i]!) && (out[y]![x0 + i] = k));
      if (eyes === "open") [["PEEP"], ["PEEP"], ["PPPE"]].forEach(([row], j) => eye(10 + j, j ? row! : "PPPP"));
      if (eyes === "shut") eye(15, "tttt");
    }
  return { grid: toGrid(out) };
};
/** The star in her hair. */
const pin: Part = { grid: ["...y...", "..yyY..", "yyyyYYg", ".yyYYg.", ".yYYgg.", ".Yg.gg."] };

// ---- Hair and cloth along curves.

type Blow = Pt;
const BOX = { w: 116, h: 112, x: 54, y: 46 } as const;
interface Lock {
  /** Its curve: root, two handles, tip. */
  pts: readonly [Pt, Pt, Pt, Pt];
  r: number;
  ramp: string;
  seed: number;
}
/** Locks of hair laid one over the next, each shaded across and with strands along it; the box's own zero is her head's middle, and what's long enough lies on the `floor`. */
function paintLocks(locks: readonly Lock[], phase: number, floor: number): Part {
  const cv = canvas(BOX.w, BOX.h);
  const N = 80;
  for (const { pts: P, r, ramp, seed } of locks) {
    const [tx, ty] = [P[3][0] - P[0][0], P[3][1] - P[0][1]];
    const long = Math.hypot(tx, ty) || 1;
    const spine = Array.from({ length: N + 1 }, (_, n) => {
      const t = n / N;
      const u = 1 - t;
      const q = [0, 1].map((i) => u * u * u * P[0][i]! + 3 * u * u * t * P[1][i]! + 3 * u * t * t * P[2][i]! + t * t * t * P[3][i]!);
      // (The ripple runs across the way the lock goes, more toward its tip.)
      const w = Math.sin((phase / 8) * 2 * Math.PI - t * 5 + seed) * 1.8 * t;
      const thick = t < 0.35 ? r * (0.72 + 0.8 * t) : r * (1 - ((t - 0.35) / 0.65) ** 1.8) + 0.3;
      return { x: q[0]! + (w * -ty) / long, y: Math.min(floor - thick, q[1]! + (w * tx) / long), r: thick };
    });
    const best = new Map<number, [d: number, n: number]>();
    spine.forEach((s, n) => {
      for (let y = Math.max(0, Math.floor(s.y + BOX.y - s.r)); y <= Math.min(BOX.h - 1, s.y + BOX.y + s.r); y++)
        for (let x = Math.max(0, Math.floor(s.x + BOX.x - s.r)); x <= Math.min(BOX.w - 1, s.x + BOX.x + s.r); x++) {
          const d = Math.hypot(x - BOX.x - s.x, y - BOX.y - s.y) / s.r;
          const i = y * BOX.w + x;
          if (d < (best.get(i)?.[0] ?? 1)) best.set(i, [d, n]);
        }
    });
    for (const [i, [d, at]] of best) {
      const [x, y] = [i % BOX.w, Math.floor(i / BOX.w)];
      const s = spine[at]!;
      const [near, back] = [spine[Math.min(N, at + 2)]!, spine[Math.max(0, at - 2)]!];
      const len = Math.hypot(near.x - back.x, near.y - back.y) || 1;
      const [dx, dy] = [(x - BOX.x - s.x) / s.r, (y - BOX.y - s.y) / s.r];
      const across = (dx * (near.y - back.y) - dy * (near.x - back.x)) / len;
      const t = at / N;
      const light = 0.7 - 0.34 * dx - 0.2 * dy + (Math.abs(t - 0.42) < 0.07 ? 0.16 : 0) - (Math.abs(across - 0.3) < 0.13 || Math.abs(across + 0.45) < 0.1 ? 0.24 : 0) - 0.3 * t * t;
      cv[y]![x] = d > 0.86 && s.r > 2.4 && across * (near.y - back.y >= 0 ? 1 : -1) > 0.3 ? ramp.at(-1)! : lit(ramp, light);
    }
  }
  return { grid: toGrid(cv) };
}
/** Her long hair behind her: most of it to her left (our right), waving like a comet's tail. */
const backHair = ([bx, by]: Blow): Lock[] => [
  { pts: [[-7, 2], [-17, 14], [-8 + bx * 0.4, 24 - by * 0.3], [-15 + bx * 0.7, 37 - by * 0.7]], r: 4.6, ramp: "HiiI", seed: 2 },
  { pts: [[6, 0], [24, 14], [5 + bx * 0.5, 26 - by * 0.5], [20 + bx * 0.8, 44 - by]], r: 6, ramp: "HiiI", seed: 1 },
  { pts: [[7, 0], [22, 8], [12 + bx * 0.6, 22 - by * 0.5], [26 + bx * 0.8, 32 - by * 1.1]], r: 5.4, ramp: "hHHiI", seed: 0 },
];
/** Locks moved in toward her head's middle, `by` pixels a side. */
const tucked = (locks: readonly Lock[], by: number): Lock[] => locks.map((l) => ({ ...l, pts: l.pts.map(([x, y]): Pt => [x - Math.sign(l.pts[0][0]) * by, y]) as unknown as Lock["pts"] }));
/** The two locks that frame her face, over her shoulders. */
const frontLocks = ([bx, by]: Blow): Lock[] => [
  { pts: [[-8, 5], [-12, 12], [-6 + bx * 0.2, 17 - by * 0.15], [-10 + bx * 0.35, 25 - by * 0.3]], r: 2.5, ramp: "hhHi", seed: 1 },
  { pts: [[8, 5], [13, 12], [7 + bx * 0.2, 18 - by * 0.15], [12 + bx * 0.35, 27 - by * 0.3]], r: 2.5, ramp: "HHiI", seed: 3 },
];

/** The coat's tails behind her, their lining to us: a piece of night sky, with stars in it. */
function paintTails([bx, by]: Blow, phase: number, H: number): Part {
  const cv = canvas(BOX.w, BOX.h);
  for (let i = 0; i <= H * 2; i++) {
    const v = i / (H * 2);
    const half = 5 + 13 * v ** 0.9;
    const cx = BOX.x + 8 * v + bx * v * v + Math.sin((phase / 8) * 2 * Math.PI - v * 4) * 1.2 * v;
    for (let s = -half * 2; s <= half * 2; s++) {
      const u = s / 2 / half;
      const [x, y] = [round(cx + s / 2), round(20 + v * (H - by) - 1.5 * v * u * u - (u > 0 ? 3 * v * u * u : 0))];
      if (cv[y]?.[x] === undefined) continue;
      const fold = Math.sin(u * 8 + phase * 0.4) * 0.5 + 0.5;
      cv[y]![x] = v > 0.95 ? (u < 0 ? "Y" : "g") : v < 0.25 ? "M" : hash(round(u * 9), round(v * 14)) > 0.93 ? "y" : fold > 0.66 ? "n" : fold > 0.28 ? "N" : "M";
    }
  }
  return { grid: toGrid(cv) };
}

// ---- Her coat: fitted to the waist, then wide and long, open in front over a pale dress.

const GOWN = { w: 72, mid: 36, waist: 11 } as const;
/** Half her width from her shoulders to her waist. */
const BODICE = [3.6, 6.2, 7, 7, 6.8, 6.6, 6.2, 5.6, 5, 4.6, 4.4, 4.6];
/** A constellation on the coat's left side: stars and the lines between them, from the waist's middle. */
const STARS: readonly Pt[] = [[8, 9], [11, 14], [8, 19], [13, 23]];
/** Her shoulders `lean` pixels to a side of her hips; the hem `sway` pixels aside, `flare` wider and `rows` under her shoulders. */
function paintGown(lean: number, sway: number, flare: number, rows: number, phase: number): Part {
  const cv = canvas(GOWN.w, rows);
  const skirt = rows - GOWN.waist - 1;
  const mid = (y: number) => GOWN.mid + (y <= GOWN.waist ? lean * (1 - y / GOWN.waist) : sway * ((y - GOWN.waist) / skirt) ** 1.4);
  for (let y = 0; y < rows; y++) {
    const v = Math.max(0, (y - GOWN.waist) / skirt);
    const half = y <= GOWN.waist ? BODICE[y]! : 4.8 + (9.6 + flare) * v ** 0.72;
    const cx = mid(y);
    for (let x = 0; x < GOWN.w; x++) {
      const nx = x + 0.5 - cx - 0.5;
      const u = nx / half;
      if (Math.abs(u) > 1) continue;
      let k: string;
      if (y <= GOWN.waist) {
        k = lit("abbcd", 0.72 - 0.42 * u - 0.02 * y);
        // Its closed front, edged, down to the belt; a high soft neck.
        if (y === 0) k = nx < 1 ? "y" : "Y";
        const v0 = 3.4 - y * 0.42;
        if (y > 0 && y < 9 && Math.abs(nx) < v0) k = nx < 0 ? "l" : "L";
        else if (y > 0 && y < 9 && Math.abs(nx) < v0 + 1) k = nx < 0 ? "y" : "Y";
        if (y >= 10) k = lit("yYgG", 0.75 - 0.4 * u - (y - 10) * 0.2);
      } else {
        // Folds fan out from the waist; the front opens wider toward the hem.
        const fold = Math.sin(u * 7.5 + 0.6 + Math.sin((phase / 8) * 2 * Math.PI) * 0.35 * v) * 0.5 + 0.5;
        const open = 0.2 + 3.6 * v ** 1.2;
        const front = nx + 1.2 * v;
        if (Math.abs(front) < open) k = v > 0.97 ? "j" : front < -open * 0.2 ? "l" : fold > 0.4 ? "L" : "j";
        else if (Math.abs(front) < open + 1.1) k = front < 0 ? "y" : "Y";
        else k = lit("abbccd", 0.62 - 0.38 * u + 0.3 * (fold - 0.5) - 0.1 * v);
        const hem = rows - 1 - y - 1.2 * u * u;
        if (Math.abs(front) >= open + 1.1) {
          if (hem < 1) k = u < 0 ? "y" : u < 0.5 ? "Y" : "g";
          else if (hem >= 2 && hem < 3 && round(u * 12 + 24) % 4 === 0) k = "y";
        }
        if (y === rows - 1 && Math.abs(u) > 0.9) continue;
      }
      cv[y]![x] = k;
    }
  }
  // The stars on it, joined up.
  const on = ([x, y]: Pt): Pt => [round(mid(GOWN.waist + y) + x * (0.75 + y / 90)), GOWN.waist + y];
  if (rows > 32) {
    STARS.slice(1).forEach((b, i) => {
      const [[x0, y0], [x1, y1]] = [on(STARS[i]!), on(b)];
      for (let n = 1; n < 4; n++) {
        const [X, Y] = [round(x0 + ((x1 - x0) * n) / 4), round(y0 + ((y1 - y0) * n) / 4)];
        if (/[bcd]/.test(cv[Y]?.[X] ?? "")) cv[Y]![X] = "a";
      }
    });
    for (const s of STARS) {
      const [X, Y] = on(s);
      if (/[abcd]/.test(cv[Y]?.[X] ?? "")) cv[Y]![X] = "y";
    }
  }
  return { grid: toGrid(cv) };
}
/** The belt's clasp: a crescent moon on its side. */
const clasp: Part = { grid: [".yy.", "yG..", "yg..", "yYYg", ".gg."], outline: false };

/** A sleeve: fitted to the elbow, then wide, edged at its end. */
function paintArm(s: Pt, e: Pt, h: Pt, bell: boolean): { part: Part; x: number; y: number } {
  const x0 = Math.floor(Math.min(s[0], e[0], h[0]) - 8);
  const y0 = Math.floor(Math.min(s[1], e[1], h[1]) - 8);
  const cv = canvas(Math.ceil(Math.max(s[0], e[0], h[0]) + 8) - x0 + 1, Math.ceil(Math.max(s[1], e[1], h[1]) + 8) - y0 + 1);
  const bone = (a: Pt, b: Pt, r0: number, r1: number, cuff: boolean) => {
    const [bx, by] = [b[0] - a[0], b[1] - a[1]];
    const l2 = bx * bx + by * by || 1;
    const len = Math.sqrt(l2);
    for (let y = 0; y < cv.length; y++)
      for (let x = 0; x < cv[0]!.length; x++) {
        const [px, py] = [x0 + x - a[0], y0 + y - a[1]];
        const along = (px * bx + py * by) / l2;
        // (The cuff is cut straight across; a bell's, a wrist short of her hand.)
        const left = len - along * len;
        if (cuff && left < (bell ? 3.4 : 1.6)) {
          if (bell && left > 0 && Math.abs(px * by - py * bx) / len < 1.5) cv[y]![x] = "t";
          continue;
        }
        const t = Math.max(0, Math.min(1, along));
        const [dx, dy] = [px - t * bx, py - t * by];
        const r = r0 + (r1 - r0) * t ** (bell ? 2.4 : 1.5);
        if (Math.hypot(dx, dy) > r) continue;
        const light = 0.66 - (0.36 * dx) / r - (0.3 * dy) / r;
        cv[y]![x] = cuff && left < (bell ? 5.8 : 3.2) ? (light > 0.5 ? "y" : "Y") : lit("abbcd", light);
      }
  };
  bone(s, e, 2.7, 2.1, false);
  bone(e, h, 2.1, bell ? 6.6 : 3.7, true);
  return { part: { grid: toGrid(cv) }, x: x0, y: y0 };
}
const fist: Part = { grid: [".tt.", "tttT", "tTTS", ".TS."] };
const palm: Part = { grid: [".t.t.", ".tttT", "ttttT", ".tTT.", "..TS."] };
/** A boot's toe under the hem, and the whole of one in the air. */
const toe: Part = { grid: [".abbc.", "abbbcd", "YYYYgg"] };
const boot: Part = { grid: ["yYg", "abc", "abc", "abc", "abc", ".bd", ".d."] };

// ---- Her armor.

/** Cloth hanging from her waist or a shoulder: panels, each by its top edge, its bottom edge and its ramp, its hem in gold. */
interface Panel {
  /** Its top's left and right, its hem's left and right (from her middle), its top and length. */
  top: readonly [number, number];
  hem: readonly [number, number];
  y0: number;
  len: number;
  ramp: string;
  /** The hem's slope: how much longer its outer side is. */
  slant: number;
  stars?: boolean;
}
interface Outfit {
  id: string;
  torso: readonly string[];
  pads: readonly [readonly string[] | null, readonly string[] | null];
  padAt: readonly [Pt, Pt];
  sleeve: string;
  /** How far up her forearm (0 to 1) the gauntlet starts, and its ramp. */
  cuff: number;
  gauntlet: string;
  thigh: string;
  boot: string;
  /** Where the boot starts, down her leg from hip (0) to ankle (1). */
  bootAt: number;
  knee?: readonly string[];
  /** Where her legs start under her shoulders, and how far each foot is from her middle. */
  hipAt?: number;
  stance?: number;
  tails?: readonly Panel[];
  cape?: readonly Panel[];
  flaps?: readonly Panel[];
}
export const outfit = { on: 1, slim: 4 };
const KNIGHT: Outfit = {
  id: "knight",
  torso: [
    ".....yyyYYYg.....",
    "...aabbyYYbbcc...",
    "..aaabbbbbbbccd..",
    "..aabbbbYbbbbcd..",
    "..aabbbYYgbbccd..",
    "..aabYYYYYggccd..",
    "..aabbYYYggbccd..",
    "...abbYYgggbcd...",
    "...cabYbbbgbcd...",
    "....cabbbbccd....",
    ".....yyYYYYg.....",
    ".....abbbccd.....",
    "....ddccccddd....",
    "...yyyyYYYYYgg...",
    "...aabbcyccccd...",
    "..aaabbUyUbcccd..",
    "..aabbUUUUvbccd..",
    "..yYYgUUUvvyYYg..",
  ],
  pads: [
    ["...yyyy..", ".yyaabbY.", "yaaabbbbY", "yaabbbbcg", "yYYYYYYg.", ".aabbbc..", ".YYYYg..."],
    ["..yyYY...", ".YbbbccY.", "ybbbbcccg", "Ybbbccccg", ".gYYYYYgg", "..bbcccd.", "...YYggg."],
  ],
  padAt: [[-12, 1], [4, 1]],
  sleeve: "uUUv",
  cuff: 0.1,
  gauntlet: "abbcd",
  thigh: "uUUv",
  boot: "aabbcd",
  bootAt: 0.42,
  knee: ["..y..", ".yYY.", "yyYYg", ".YYg.", "..g.."],
  cape: [
    { top: [2, 6], hem: [6, 20], y0: 16, len: 19, ramp: "nnNNM", slant: 4 },
  ],
};
const COMET: Outfit = {
  id: "comet",
  torso: [
    ".....yyyYYYg.....",
    "...aabbbbbbcc...",
    "..aabbbYYbbbbcd..",
    "..aabbYYbbbbbcd..",
    "...abbYYbbYbcd...",
    "...abbYYYYgbcd...",
    "....abbYggbcd....",
    "....cabbbbccd....",
    ".....yyYYYgg.....",
    "......bbccd......",
    ".....bbbccdd.....",
    "....yyyYYYYgg....",
    "....bbyYYgccd....",
    "...bbbbyYcccdd...",
    "...bbbbcccccdd...",
    "...bbbc...cddd...",
  ],
  hipAt: 12,
  stance: 3.5,
  pads: [
    ["...yyyyY..", ".yyaaabbY.", "yaaabbbbbg", "yaabbbYYYg", "yabbYYg...", "yYYYg.....", ".Yg......."],
    ["..yyYYY...", ".ynnnNNNg.", "ynnnNNNNMg", "ynnNNNNNMg", ".ynNNNNMMg", "..yYNNNMMg", "....YYNMg.", "......gg.."],
  ],
  padAt: [[-13, 1], [4, 1]],
  sleeve: "bbcd",
  cuff: 0.35,
  gauntlet: "yYgG",
  thigh: "bbcd",
  boot: "lLLj",
  bootAt: 0.48,
  knee: ["..y..", ".yYg.", "....."],
  cape: [{ top: [8, 10], hem: [7, 22], y0: 5, len: 29, ramp: "nnNNM", slant: 4, stars: true }],
};
const MOON: Outfit = {
  id: "moon",
  torso: [
    ".....yyyYYYg.....",
    "...yllllLLLLjg...",
    "..ylllllLLLLLjg..",
    "..yllllgYLLLLjg..",
    "..ylllgYLLLLLjg..",
    "..ylllgYLLyLLjg..",
    "..yLllgYYYgLjjg..",
    "...yLllgggLLjg...",
    "...cyLLLLLLjgd...",
    "....yyLLLLjgg....",
    ".....yYYYYgg.....",
    ".....abbbccd.....",
    "....yyyYYYYgg....",
    "...aabbyYgbccd...",
    "..aaabbUyUbbccd..",
    "..aabbUUUUvbccd..",
    "..aabbUUUvvbccd..",
  ],
  pads: [
    ["..yyyy...", ".yllLLYY.", "yllLLLLjg", "yyyYYYYg.", ".aabbc..."],
    ["..yyYY...", ".YLLLjjY.", "yLLLLjjjg", ".YYYYYggg", "..bbccd.."],
  ],
  padAt: [[-12, 1], [4, 1]],
  sleeve: "abbcd",
  cuff: 0.25,
  gauntlet: "lLLj",
  thigh: "uUUv",
  boot: "llLLj",
  bootAt: 0.45,
  knee: [".yY.", "yYYg", ".Yg."],
  flaps: [
    { top: [-6, -2], hem: [-13, -6], y0: 5, len: 17, ramp: "abbc", slant: 4 },
    { top: [2, 6], hem: [6, 13], y0: 5, len: 17, ramp: "bccd", slant: 4 },
  ],
  tails: [
    { top: [-5, 0], hem: [-10, -1], y0: 4, len: 19, ramp: "nNNM", slant: 0 },
    { top: [0, 5], hem: [1, 10], y0: 4, len: 19, ramp: "NNMM", slant: 0 },
  ],
};
const OUTFITS: readonly Outfit[] = [KNIGHT, COMET, MOON];

/** Her breastplate to her hips, her shoulders `lean` pixels to a side of her hips. */
function paintTorso(O: Outfit, lean: number): Part {
  const cv = canvas(17 + 8, O.torso.length);
  O.torso.forEach((row, y) => {
    const off = 4 + round(lean * Math.max(0, 1 - y / 12));
    [...row].forEach((k, x) => k !== "." && cv[y]![x + off] !== undefined && (cv[y]![x + off] = k));
  });
  return { grid: toGrid(cv) };
}
/** Panels of cloth, `blow` sweeping their hems. In the box of `paintLocks`, their zero its (BOX.x, 4). */
function paintCoat(panels: readonly Panel[], [bx, by]: Blow, phase: number): Part {
  const cv = canvas(BOX.w, 60);
  for (const p of panels) {
    const out = p.hem[0] + p.hem[1] < 0 ? -1 : 1;
    for (let y = 0; y < p.len + p.slant; y++) {
      const v = y / p.len;
      const e = v ** 1.25;
      const [l, r] = [0, 1].map((i) => p.top[i]! + (p.hem[i]! - p.top[i]!) * e + bx * 0.5 * v * v + Math.sin((phase / 8) * 2 * Math.PI - v * 4) * 0.8 * v) as [number, number];
      for (let x = Math.ceil(l); x <= Math.floor(r); x++) {
        const u = (x - l) / Math.max(1, r - l);
        const end = p.len + p.slant * (out > 0 ? u : 1 - u) - 1;
        if (y > end) continue;
        const fold = Math.sin(u * 9 + v * 1.5) * 0.16;
        let k = lit(p.ramp, 0.75 - 0.5 * u + fold);
        if (p.stars && hash(x + 40, y) > 0.955 && v > 0.15) k = "y";
        const rim = out > 0 ? r - x < 1 : x - l < 1;
        if (y > end - 1.6 || rim) k = u < 0.4 ? "y" : u < 0.75 ? "Y" : "g";
        const Y = round(p.y0 + y - by * 0.25 * v * v);
        if (cv[Y]?.[BOX.x + x] !== undefined) cv[Y]![BOX.x + x] = k;
      }
    }
  }
  return { grid: toGrid(cv) };
}
/** Her leg's width a row, from hip to ankle: thigh, knee, calf, ankle. */
const LEG = [6, 6, 6, 5, 5, 5, 5, 4, 4, 4, 5, 5, 5, 4, 4, 3, 3, 3, 3] as const;
/** A leg, painted a row at a time, with a tall boot and its foot. */
function paintLeg(hip: Pt, knee: Pt, foot: Pt, side: -1 | 1, O: Outfit): { part: Part; x: number; y: number } {
  const [x0, y0] = [Math.floor(Math.min(hip[0], knee[0], foot[0])) - 7, Math.floor(hip[1])];
  const cv = canvas(Math.ceil(Math.max(hip[0], knee[0], foot[0])) + 8 - x0, 60 - y0);
  const long = 57 - y0;
  const boot = round(O.bootAt * long);
  for (let j = 0; j < long; j++) {
    const y = y0 + j;
    const up = y < knee[1];
    const cx = up ? hip[0] + ((knee[0] - hip[0]) * (y - y0)) / (knee[1] - y0) : knee[0] + ((foot[0] - knee[0]) * (y - knee[1])) / (foot[1] - knee[1]);
    const w = LEG[Math.min(LEG.length - 1, Math.floor((j / long) * LEG.length))]!;
    const l = round(cx - w / 2) - x0;
    for (let i = 0; i < w; i++) {
      const u = w > 1 ? (i / (w - 1)) * 2 - 1 : 0;
      cv[j]![l + i] = j === boot ? (u < -0.3 ? "y" : u < 0.6 ? "Y" : "g") : lit(j > boot ? O.boot : O.thigh, 0.72 - 0.42 * u - (j < boot ? 0.15 * (j / boot) : 0));
    }
  }
  const pale = O.boot[0] === "l";
  const [A, B, C] = pale ? ["l", "L", "j"] : ["a", "b", "c"];
  const l = round(foot[0] - 1.5) - x0;
  stamp(cv, side < 0 ? l - 2 : l, 57 - y0, side < 0 ? [`.${A}${B}${B}${C}`, `${A}${A}${B}${B}${C}`, "yYYYg"] : [`${A}${B}${B}${C}.`, `${A}${A}${B}${B}${C}`, "yYYYg"]);
  if (O.knee) stamp(cv, round(knee[0] - O.knee[0]!.length / 2) - x0, round(knee[1]) - y0 - 2, O.knee);
  return { part: { grid: toGrid(cv) }, x: x0, y: y0 };
}
/** An arm: a fitted sleeve and a gauntlet, its cuff flared and edged. */
function paintSleeve(s: Pt, e: Pt, h: Pt, O: Outfit): { part: Part; x: number; y: number } {
  const x0 = Math.floor(Math.min(s[0], e[0], h[0]) - 6);
  const y0 = Math.floor(Math.min(s[1], e[1], h[1]) - 6);
  const cv = canvas(Math.ceil(Math.max(s[0], e[0], h[0]) + 6) - x0 + 1, Math.ceil(Math.max(s[1], e[1], h[1]) + 6) - y0 + 1);
  const bone = (a: Pt, b: Pt, r0: number, r1: number, fore: boolean) => {
    const [bx, by] = [b[0] - a[0], b[1] - a[1]];
    const l2 = bx * bx + by * by || 1;
    for (let y = 0; y < cv.length; y++)
      for (let x = 0; x < cv[0]!.length; x++) {
        const [px, py] = [x0 + x - a[0], y0 + y - a[1]];
        const along = (px * bx + py * by) / l2;
        const t = Math.max(0, Math.min(1, along));
        const metal = fore && along >= O.cuff;
        const rim = metal && (along - O.cuff) * Math.sqrt(l2) < 1.2;
        const r = r0 + (r1 - r0) * t + (metal ? 0.75 * (1 - (t - O.cuff)) : 0);
        const [dx, dy] = [px - t * bx, py - t * by];
        if (Math.hypot(dx, dy) > r) continue;
        const light = 0.66 - (0.36 * dx) / r - (0.3 * dy) / r;
        cv[y]![x] = rim ? (light > 0.5 ? "y" : "Y") : lit(metal ? O.gauntlet : O.sleeve, light);
      }
  };
  bone(s, e, 2.4, 1.9, false);
  bone(e, h, 1.9, 1.5, true);
  return { part: { grid: toGrid(cv) }, x: x0, y: y0 };
}
/** Her hand on her hip. */
const hipHand: Part = { grid: [".ttT.", "tttTS", ".TTS."] };

// ---- Her staff and its planet.

/** From her right hand to the staff's end, and from there to the planet's middle. */
const STAFF = { up: 11, down: 26, planet: 25 } as const;
function paintStaff(deg: number, down: number): { part: Part; r: number } {
  const r = 32;
  const cv = canvas(2 * r + 1, 2 * r + 1);
  const [ux, uy] = way(deg);
  // (Its lit side is the one toward the top left.)
  const side = uy + ux <= 0 ? 1 : -1;
  for (let y = 0; y < cv.length; y++)
    for (let x = 0; x < cv.length; x++) {
      const [px, py] = [x - r, y - r];
      const along = px * ux + py * uy;
      const across = (-px * uy + py * ux) * side;
      if (along >= -down && along <= STAFF.up && Math.abs(across) <= 1.02) cv[y]![x] = along < -down + 2.5 || Math.abs(along - STAFF.up + 1) < 1 ? "y" : across < -0.4 ? "Y" : across < 0.5 ? "g" : "G";
      // The crescent on its end, its horns up round the planet.
      const [cx, cy] = [along - STAFF.up - 5.4, across];
      if (Math.hypot(cx, cy) <= 6.3 && Math.hypot(cx - 3.2, cy) > 5.6) cv[y]![x] = cy < -2 ? "y" : cy < 2 ? "Y" : "g";
    }
  return { part: { grid: toGrid(cv) }, r };
}
const PLANET_R = 5.6;
const RING = { rx: 10, ry: 2.7, tilt: -0.32 } as const;
/** The planet, turned `turn` eighths round: bands, a spot, and a tilted ring that goes behind it and before it. */
function paintPlanet(turn: number): Part {
  const n = 25;
  const c = 12;
  const cv = canvas(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const [px, py] = [x - c, y - c];
      const [rx, ry] = [px * Math.cos(RING.tilt) + py * Math.sin(RING.tilt), -px * Math.sin(RING.tilt) + py * Math.cos(RING.tilt)];
      const ball = Math.hypot(px, py) <= PLANET_R;
      if (ball) {
        const light = 0.72 - (0.4 * px) / PLANET_R - (0.42 * py) / PLANET_R;
        const wide = Math.sqrt(Math.max(0.01, 1 - (ry / PLANET_R) ** 2)) * PLANET_R;
        const lon = Math.asin(Math.max(-1, Math.min(1, rx / wide))) / Math.PI + turn / 8;
        const spot = Math.abs((((lon % 1) + 1) % 1) - 0.5) < 0.12 && Math.abs(ry + 2.6) < 1.2;
        const band = Math.abs(ry - 3 + 0.6 * Math.sin(lon * 4 * Math.PI)) < 0.8;
        cv[y]![x] = spot ? "6" : band && light > 0.3 ? "5" : lit("1234", light);
      }
      const d = Math.hypot(rx / RING.rx, ry / RING.ry);
      if (d <= 1.06 && d > 0.8 && (!ball || ry > 0)) cv[y]![x] = rx < 3 ? "7" : "8";
    }
  return { grid: toGrid(cv) };
}
/** Its light at rest: a faint glow close round it, a little wider (`beat` 1) and back, slowly. */
const paintFaint = (beat: number): Part => {
  const cv = canvas(21, 21);
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) if (Math.hypot(x - 10, y - 10) <= 8.3 + beat * 1.2) cv[y]![x] = Math.hypot(x - 10, y - 10) <= 7 + beat * 0.6 ? "9" : "0";
  return { grid: toGrid(cv), outline: false };
};
/** Its light when it's doing something: a soft round glow and eight short rays, longer and shorter by turns. */
const paintGlow = (beat: number): Part => {
  const n = 41;
  const c = 20;
  const cv = canvas(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - c, y - c);
      if (d <= 9.5 + beat * 0.6) cv[y]![x] = d <= 7.8 ? "9" : "0";
    }
  for (let j = 0; j < 8; j++) {
    const [ux, uy] = way(j * 45 + 22);
    for (let d = 11; d <= ((j + beat) % 2 ? 13 : 11); d++) cv[round(c + uy * d)]![round(c + ux * d)] = "9";
  }
  return { grid: toGrid(cv), outline: false };
};

// ---- Poses.

type Limb = readonly [elbow: Pt, hand: Pt];
interface Pose {
  /** Her body's move from standing tall: sideways and down. */
  x?: number;
  y?: number;
  /** Her shoulders and head, sideways from her hips. */
  lean?: number;
  /** Her head's own nod. */
  nod?: Pt;
  /** Elbow and hand, moving with her shoulders: `R` her right (on our left), which the staff goes through. */
  armR: Limb;
  armL: Limb;
  /** Her left hand on the staff, this far under her right one (its place comes from the staff); left out, it's where `armL` says, open. */
  gripL?: number;
  /** The staff's angle (`way`), and how much of it is under her hand. */
  staff: number;
  down?: number;
  /** The planet, moved off its place over the staff. */
  planetAt?: Pt;
  mood?: Mood;
  /** Where her boots are, sideways from standing; and off the ground, how far up the hem is. */
  feet?: readonly [number, number];
  air?: number;
  eyes?: Eyes;
  mouth?: Mouth;
  /** Her hair's and coat's sweep, and their ripple (of 8). */
  blow?: Blow;
  phase?: number;
  sway?: number;
  flare?: number;
  worn?: number;
  hit?: boolean;
  /** Her left hand on her hip. */
  hip?: boolean;
}

/** Her middle; her feet's too. */
const MID = 32;
const TOP = 22;
const SHOULDER_R: Pt = [MID - 5.5, TOP + 3];
const SHOULDER_L: Pt = [MID + 5.5, TOP + 3];
const moved = (p: Pose, [x, y]: Pt): Pt => [x + (p.x ?? 0) + (p.lean ?? 0), y + (p.y ?? 0)];
const onStaff = (p: Pose, along: number): Pt => {
  const [hx, hy] = moved(p, p.armR[1]);
  const [ux, uy] = way(p.staff);
  return [hx + ux * along, hy + uy * along];
};
/** Out, the planet gives no light at all; at rest, a faint one. */
const shines = (p: Pose): boolean => p.mood !== "out";
const rests = (p: Pose): boolean => (p.mood ?? "calm") === "calm";
/** The planet's middle, in her drawing space. */
const planetOf = (p: Pose): Pt => p.planetAt ?? (onStaff(p, STAFF.planet).map(round) as unknown as Pt);
const keyOf = (...l: readonly Pt[]) => l.flat().map((n) => round(n * 2) / 2).join(",");

function figure(p: Pose): Layer[] {
  const [x, y, lean] = [p.x ?? 0, p.y ?? 0, p.lean ?? 0];
  const [nx, ny] = p.nod ?? [0, 0];
  const at = (name: string, X: number, Y: number, extra: Partial<Layer> = {}): Layer => ({ part: name, x: OX + round(X), y: OY + round(Y), ...extra });
  const sx = x + lean;
  const ph = ((Math.floor(p.phase ?? 0) % 8) + 8) % 8;
  const blow = p.blow ?? [0, 0];
  const headAt: Pt = [MID + sx + nx, y + ny + 10];
  const floor = Math.min(60, 58 - headAt[1]);
  const O = OUTFITS[outfit.on]!;
  const cut = outfit.slim / 2;
  const arm = (name: string, root: Pt, [e, h]: Limb): Layer => {
    const m = part(`${O.id}:${name}:${keyOf(root, e, h)}`, () => paintSleeve(root, e, h, O));
    return at(m.part, m.x + sx, m.y + y);
  };
  const grip = p.gripL === undefined ? undefined : onStaff(p, -p.gripL);
  const handL: Pt = grip ? [grip[0] - sx, grip[1] - y] : p.armL[1];
  const down = p.down ?? STAFF.down;
  const staff = part(`staff:${round(p.staff)}:${down}`, () => {
    const s = paintStaff(round(p.staff), down);
    return { part: s.part, x: -s.r, y: -s.r };
  });
  const [hx, hy] = moved(p, p.armR[1]);
  const [plx, ply] = planetOf(p);
  const [f0, f1] = p.feet ?? [0, 0];
  const [sway] = [p.sway ?? 0];
  const legs = ([[-1, f0], [1, f1]] as const).map(([side, f]) => {
    const hip: Pt = [MID + side * 2.9 + x, TOP + (O.hipAt ?? 14) + y];
    const foot: Pt = [MID + side * (O.stance ?? 4.6) + x + f, 57];
    const bend = Math.max(0, 57 - hip[1] - 32 + (O.hipAt ?? 14)) + Math.max(0, y) * 0.5;
    const knee: Pt = [(hip[0] + foot[0]) / 2 + side * (0.3 + bend * 0.5), (hip[1] + foot[1]) / 2 - 0.5];
    const m = part(`${O.id}:leg:${side}:${keyOf(hip, knee, foot)}`, () => paintLeg(hip, knee, foot, side, O));
    return at(m.part, m.x, m.y);
  });
  const [plate, plateAt] = [plain(`${O.id}:torso:${lean}`, () => paintTorso(O, lean)), MID - 8 - 4 + x];
  const pad = (side: 0 | 1): Layer[] => {
    const g = O.pads[side];
    if (!g) return [];
    const [px, py] = O.padAt[side];
    return [at(plain(`${O.id}:pad:${side}`, () => ({ grid: g })), MID + px + sx, TOP + py + y)];
  };
  return [
    ...(O.tails ? [at(plain(`${O.id}:tails:${blow}:${ph}:${sway}`, () => paintCoat(O.tails!, blow, ph)), MID + x - BOX.x, TOP + 11 + y - 4)] : []),
    at(plain(`hair:${cut}:${blow}:${ph}:${floor}`, () => paintLocks(tucked(backHair(blow), cut), ph, floor)), headAt[0] - BOX.x, headAt[1] - BOX.y),
    ...(O.cape ? [at(plain(`${O.id}:cape:${blow}:${ph}`, () => paintCoat(O.cape!, blow, ph)), MID + sx - BOX.x, TOP + y - 4)] : []),
    ...legs,
    ...(O.flaps ? [at(plain(`${O.id}:flaps:${blow}:${ph}`, () => paintCoat(O.flaps!, blow, ph)), MID + x - BOX.x, TOP + 11 + y - 4)] : []),
    at(plate, plateAt, TOP + y),
    ...(O.id === "comet" ? ([[-1, "bbbbc"], [1, "ccddd"]] as const).map(([side, k]) => at(plain(`seam:${side}`, () => ({ grid: [k, k, k], outline: false })), MID + (side < 0 ? -6 : 1) + x, TOP + 14 + y)) : []),
    at(plain(`locks:${cut}:${blow}:${ph}:${floor}`, () => paintLocks(tucked(frontLocks(blow), cut), ph, floor)), headAt[0] - BOX.x, headAt[1] - BOX.y),
    at(plain(`head:${cut}:${p.eyes ?? "open"}:${p.mouth ?? "smile"}`, () => paintHead(p.eyes ?? "open", p.mouth ?? "smile")), headAt[0] - HEAD_MID + cut, headAt[1] - 10),
    at(plain("pin", () => pin), headAt[0] + 5 - cut, headAt[1] - 9),
    arm("armL", SHOULDER_L, [p.armL[0], handL]),
    ...pad(1),
    arm("armR", SHOULDER_R, p.armR),
    ...pad(0),
    at(staff.part, hx + staff.x, hy + staff.y),
    p.gripL === undefined ? at(plain(p.hip ? "hipHand" : "palm", () => (p.hip ? hipHand : palm)), handL[0] + sx - 2, handL[1] + y - (p.hip ? 2 : 3), { flipX: true }) : at(plain("fist", () => fist), handL[0] + sx - 1, handL[1] + y - 1),
    at(plain("fist", () => fist), hx - 2, hy - 1),
    ...(rests(p) ? [at(plain(`faint:${ph >> 2}`, () => paintFaint(ph >> 2)), plx - 10, ply - 10)] : shines(p) ? [at(plain(`glow:${ph % 2}`, () => paintGlow(ph % 2)), plx - 20, ply - 20)] : []),
    at(plain(`planet:${ph}`, () => paintPlanet(ph)), plx - 12, ply - 12),
  ];
}

// ---- Stars, as specks.

const speck = (x: number, y: number, k: string): Speck => [OX + round(x), OY + round(y), k];
/** A four-pointed star, its arms `r` long. */
const star = (x: number, y: number, r: number, hot = true): Speck[] =>
  [[0, 0], ...[[0, -1], [1, 0], [0, 1], [-1, 0]].flatMap(([ux, uy]) => Array.from({ length: r }, (_, d) => [ux! * (d + 1), uy! * (d + 1)]))].map(([dx, dy]) => speck(round(x) + dx!, round(y) + dy!, Math.abs(dx! + dy!) < r * 0.6 || !r ? (hot ? "f" : "F") : hot ? "F" : "s"));
/** Stars flying out from a point, `t` from 0 (new) to 1 (gone). */
function burst([x, y]: Pt, n: number, spread: number, t: number, seed: number): Speck[] {
  return Array.from({ length: n }, (_, j) => {
    const [ux, uy] = way((j * 360) / n + hash(seed, j) * 40);
    const r = spread * (0.5 + 0.5 * hash(seed + 1, j)) * (0.45 + 0.55 * t);
    return star(x + ux * r, y + uy * r, t < 0.35 ? 2 : t < 0.75 ? 1 : 0, j % 2 === 0);
  }).flat();
}
/** Stars circling her, on a tilted orbit about her waist: those before her (`front`) or behind. */
const orbit = (turn: number, n = 7): Speck[] =>
  Array.from({ length: n }, (_, j) => {
    const [ux, uy] = way(((j + turn) * 360) / n);
    // (Behind her they aren't seen, but past her sides.)
    if (uy < 0 && Math.abs(ux) < 0.72) return [];
    return star(30 + ux * 31, 37 + uy * 7 - ux * 5, j % 2 ? 1 : 2, j % 2 === 0);
  }).flat();
/** The arc the planet leaves behind it, from one angle to another about a point. */
function sweep([cx, cy]: Pt, r: number, from: number, to: number, faded: boolean): Speck[] {
  const n = Math.ceil(Math.abs(to - from) / 3);
  return Array.from({ length: n }, (_, i) => {
    const t = i / n;
    if (faded && i % 2) return [];
    const [ux, uy] = way(from + (to - from) * t);
    return Array.from({ length: faded ? 1 : 1 + round(2 * t) }, (_, d) => speck(cx + ux * (r - d), cy + uy * (r - d), faded ? "s" : d ? "F" : "f"));
  }).flat();
}

/** Her dome: stars on a round sky about her, joined by lines, on a rim of faint glass. `gone`: how many stars have gone out. */
const DOME = { x: 30, y: 29, r: 33 } as const;
const NODES: readonly Pt[] = [[-31, 9], [-28, -14], [-13, -30], [8, -32], [25, -21], [32, -1], [29, 14], [-15, -9], [2, -17], [16, -5]];
/** The first of them are on its rim, before her; the rest are behind her, clear of her face. */
const RIM = 7;
const JOINS: readonly Pt[] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [1, 7], [7, 8], [8, 3], [8, 9], [9, 5], [0, 7], [4, 9]];
/** The order its stars go out in under the blows. */
const OUT = [7, 1, 9, 4, 0, 8, 6, 2, 5, 3];
const paintDome = (gone: number, beat: number, glass: boolean): Part => {
  const n = 2 * DOME.r + 5;
  const c = DOME.r + 2;
  const cv = canvas(n, c + 30);
  for (let y = 0; glass && y < cv.length; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - c, y - c);
      if (d <= DOME.r && d > DOME.r - 1) cv[y]![x] = (x * 3 + y * 5 + beat) % 7 < (gone > 5 ? 3 : 5) ? "9" : "0";
      else if (d <= DOME.r - 1 && d > DOME.r - 4 && (x + y) % 2 === 0) cv[y]![x] = "0";
    }
  const dark = new Set(OUT.slice(0, gone));
  for (const [i, j] of JOINS) {
    if (dark.has(i) || dark.has(j) || glass !== (i < RIM && j < RIM)) continue;
    const [[x0, y0], [x1, y1]] = [NODES[i]!, NODES[j]!];
    const m = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let s = 0; s <= m; s++) cv[round(c + y0 + ((y1 - y0) * s) / m)]![round(c + x0 + ((x1 - x0) * s) / m)] = "1";
  }
  NODES.forEach(([x, y], i) => {
    if (dark.has(i) || glass !== i < RIM) return;
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], ...((i + beat) % 2 ? [[2, 0], [-2, 0], [0, 2], [0, -2]] : [])]) if (cv[c + y + dy!]?.[c + x + dx!] !== undefined) cv[c + y + dy!]![c + x + dx!] = Math.abs(dx!) + Math.abs(dy!) > 1 ? "s" : dx || dy ? "F" : "f";
  });
  return { grid: toGrid(cv), outline: false };
};

type Drawn = Omit<Frame, "ms" | "cue">;
/** A blow landing: she flashes red-white. */
const FLASH: Record<string, string> = { a: "#ffffff", b: "#ffd9d2", c: "#ff9e8f", d: "#c8453b", l: "#ffffff", L: "#ffd9d2", j: "#ff9e8f" };
/** Scuffs on her coat, more at each level, from her waist's middle. */
const SCUFFS: readonly (readonly Pt[])[] = [
  [[-6, 8], [-5, 9], [-6, 10], [7, 12], [8, 13]],
  [[-9, 15], [-8, 16], [-8, 17], [5, 5], [6, 6], [10, 17]],
  [[-4, 13], [-5, 14], [-4, 15], [9, 9], [10, 10], [-10, 11], [-11, 12]],
];
function draw(p: Pose, extra: readonly Speck[] = [], behind: readonly Layer[] = [], before: readonly Layer[] = []): Drawn {
  const scuffs = SCUFFS.slice(0, p.worn ?? 0).flat().map(([X, Y]) => speck(MID + X + (p.x ?? 0), Math.min(55, TOP + GOWN.waist + Y + (p.y ?? 0)), "W"));
  // A thread of its own light ties the planet to the staff, unless it's out.
  const thread = p.planetAt || p.mood === "out" ? [] : [15, 17, 19].map((along): Speck => speck(...onStaff(p, along), "7"));
  // (Nothing flies off under the ground, or past the room beside her.)
  const her = figure(p);
  // (The planet and its light, her last layers, are over everything.)
  const last = shines(p) ? -2 : -1;
  return { layers: [...behind, ...her.slice(0, last), ...before, ...her.slice(last)], specks: [...scuffs, ...thread, ...extra].filter(([X, Y]) => Y < OY + SIZE && X <= OX + 65 && X > 0), pal: { ...PLANET[p.mood ?? "calm"], ...(p.hit ? FLASH : {}) } };
}
const inDome = (gone: number, beat: number, p: Pose, extra: readonly Speck[]): Drawn => {
  const [stars, glass] = [false, true].map((g): Layer => ({ part: plain(`dome:${g}:${gone}:${beat}`, () => paintDome(gone, beat, g)), x: OX + DOME.x - DOME.r - 2, y: OY + DOME.y - DOME.r - 2 }));
  return draw(p, extra, [stars!], [glass!]);
};

// ---- Frames.

/** Standing by: the staff slanting before her in both hands, the planet over her right shoulder. */
const STAND: Pose = { armR: [[21, 33], [14, 31]], armL: [[46.5, 31.5], [39, 36]], hip: true, staff: -17, down: 26, feet: [0, 3] };
/** The planet held out beside her head, blazing, and her free hand thrown up. (No higher: over her head, a phone's clock bar hides it.) */
const HIGH: Pose = { x: -1, armR: [[19, 30], [11, 31]], armL: [[46, 21], [49, 11]], staff: -4, down: 24, mood: "cheer", eyes: "happy", mouth: "grin", blow: [2, 9], flare: 2, sway: 1 };
/** Wound up: the staff back over her shoulder, all of her behind it. */
const WIND: Pose = { x: 3, y: 2, lean: 2, armR: [[25, 24], [29, 21]], armL: [[46, 32], [41, 27]], staff: 50, down: 20, eyes: "set", mouth: "flat", blow: [-8, 3], sway: -3, feet: [-2, 3] };
/** Play move: a long step in, the planet thrown out ahead of her. */
const POINT: Pose = { x: -4, y: 3, lean: -5, armR: [[21, 25], [12, 23]], armL: [[42, 34], [30, 31]], gripL: 17, staff: -72, down: 30, mood: "move", eyes: "set", mouth: "grin", blow: [16, 14], sway: 5, flare: 3, feet: [-5, 6] };
/** A strike: a step in, the planet thrust up at the boss. It's right where she held it raised (`HIGH`), as a strike's beam leaves from there. */
const CUT: Pose = { x: -2, y: 2, lean: -2, armR: [[23, 33], [20.5, 27.5]], armL: [[42, 34], [30, 38]], gripL: 13, staff: -20, down: 26, mood: "strike", eyes: "set", mouth: "grin", blow: [12, 13], sway: 5, flare: 3, feet: [-5, 6] };
/** Holding the dome up: both hands on the upright staff, her feet set wide. */
const GUARD: Pose = { y: 3, armR: [[21, 34], [16, 27]], armL: [[38, 36], [19, 34]], gripL: 8, staff: -8, down: 26, mood: "shell", eyes: "set", mouth: "flat", blow: [7, 6], flare: 3, feet: [-3, 4] };
/** Down on her knees, her coat round her, her head bowed; the planet fell and rolled away, dark. */
const DOWN: Pose = { y: 15, flare: 7, armR: [[21, 34], [18, 31]], armL: [[42, 34], [30, 38]], gripL: 7, staff: -28, down: 10, planetAt: [5, 53], mood: "out", eyes: "shut", mouth: "flat", nod: [-2, 3], blow: [2, 14], worn: 3 };

/** Standing by: she breathes, her hair and coat drift, the planet turns; and once a round she looks up at it, thinking, and it brightens. */
export function idleFrame(i: number, k: number): Drawn {
  const base: Pose = { ...STAND, y: i >= 6 && i < 18 ? 1 : 0, phase: i / 3, eyes: i === 3 || i === 20 ? "shut" : "open" };
  if (i < 9 || i > 16) return draw(base);
  const t = (i - 9) * 2 + k; // 0 to 15
  const [px, py] = planetOf(base);
  return draw({ ...base, mood: t > 0 && t < 15 ? "think" : "calm", nod: t > 1 && t < 14 ? [-1, 0] : [0, 0], eyes: t > 8 && t < 14 ? "happy" : "open" }, t > 3 && t < 13 ? star(px + [-9, 8, 3][t % 3]!, py + [6, 7, -9][t % 3]!, t % 2) : []);
}
const raisedFrame = (n: number, p: Partial<Pose> = {}): Drawn => draw({ ...HIGH, y: n % 6 < 3 ? 0 : 1, phase: n, ...p }, orbit(n / 4));
const fallenFrame = (i: number): Drawn => draw({ ...DOWN, y: i >= 2 && i < 5 ? 15 : 16, phase: 0 });

/** Her Last Stand, by the King's beats: a falling star, her dome under the blows, its stars going out, and her down. */
function lastStandFrame(b: KingBeat, i: number, k: number): Drawn {
  if (b.fallen !== undefined) {
    if (b.fallen || k > 2) return fallenFrame(0);
    // The planet rolls away from her, and stops.
    return draw({ ...DOWN, y: 16, phase: [6, 4, 2][k]!, planetAt: [[12, 53], [8, 53], [5, 53]][k] as unknown as Pt, eyes: k ? "shut" : "hurt" });
  }
  if (i === 0) return draw({ ...HIGH, y: -4, air: 5, mood: "shell", staff: -30, eyes: "wide", mouth: "oh", blow: [12, 40], armL: [[44, 22], [50, 14]] }, [...star(44, -6, 2), ...star(52, 4, 1), ...star(38, -14, 1)]);
  if (b.arm === "plant" && b.flame !== "dim") {
    const landed = b.crouch === 4;
    const p: Pose = { ...GUARD, down: landed ? 20 : 24, y: landed ? 9 : 5, flare: landed ? 6 : 4, blow: landed ? [8, 26] : [7, 12], mouth: "grit" };
    return landed ? draw(p, burst([30, 50], 9, 20, 0.2, 3)) : inDome(0, 1, p, burst([30, 50], 9, 30, 0.7, 3));
  }
  if (b.arm === "guard") {
    const worn = b.cracks ?? 0;
    const tired = b.flame === "dim";
    const gone = Math.min(9, worn * 2 + (tired ? 3 : 0));
    const p: Pose = { ...GUARD, y: 3 + (b.bob ?? 0) * 2 + (tired ? 2 : 0), x: b.hit ? 1 : 0, phase: i, worn, hit: b.hit, eyes: b.hit ? "hurt" : "set", mouth: b.hit ? "grit" : "flat", blow: b.hit ? [10, 14] : [4, 6], mood: tired && !b.hit ? "think" : "shell" };
    const [x, y] = NODES[[1, 4, 2, 5, 0, 3][i % 6]!]!;
    return inDome(gone, i % 2, p, b.hit ? [...star(DOME.x + x, DOME.y + y, 4), ...burst([DOME.x + x, DOME.y + y], 4, 8, 0.8, i)] : []);
  }
  // The dome is gone: she sways on the staff, the planet flickering, then goes down on her knees and it drops.
  if (b.arm === "plant") return b.bob === 4 ? draw({ ...DOWN, y: 14, planetAt: [14, 51], phase: 7, eyes: "hurt", mouth: "oh", nod: [-1, 1] }) : draw({ ...DOWN, y: 11, flare: 5, planetAt: [10, 34], phase: 7, eyes: "hurt", mouth: "oh", nod: [0, 0], blow: [3, 8] });
  return draw({ ...GUARD, x: b.dx, lean: (b.dx ?? 0) > 0 ? 2 : -2, y: 5 + (b.bob ?? 0), nod: [0, 1], staff: -14 + 3 * (b.dx ?? 0), mood: (i + k) % 2 ? "out" : "calm", eyes: "hurt", mouth: "oh", worn: 3, blow: [-2 * (b.dx ?? 0), 0], phase: i * 2 + k });
}

const like = (name: GodKingAnim, frame: (b: KingBeat, i: number, k: number) => Drawn, split?: (i: number) => number) => likeKing(name, frame, split);
/** The King's frame, counted from the end (the blows before it vary), in which the planet rolls away; and those she sways in. */
const standSplit = (name: GodKingAnim) => (i: number): number => {
  const left = GOD_KING.anims[name]!.frames.length - i;
  return left === 2 ? 4 : left >= 5 && left <= 7 ? 2 : 1;
};

/** No charges left (400 ms): she shakes her head, and the planet only flickers. */
const cant: Anim = lazyAnim(() => ({
  loop: false,
  frames: ([[0, "out"], [-2, "think"], [2, "out"], [-2, "calm"], [2, "out"], [0, "calm"]] as const).map(([turn, m], i): Frame => ({ ms: i < 4 ? 70 : 60, ...draw({ ...STAND, y: 1, nod: [turn, 0], mood: m, phase: i, eyes: i < 5 ? "shut" : "open", mouth: "flat" }) })),
}));

const ANIMS: Record<GodKingAnim | "cant", Anim> = {
  cant,
  idle: like("idle", (_, i, k) => idleFrame(i, k), (i) => (i >= 9 && i <= 16 ? 2 : 1)),
  // She comes down as a falling star does, and lands with the planet alight.
  appear: like("appear", (_, i, k) => {
    if (i === 0) return draw({ ...HIGH, y: k ? 9 : 4, down: k ? 16 : 21, eyes: "shut", mouth: "smile", blow: k ? [4, 20] : [8, 36], flare: k ? 6 : 1, mood: "shell" }, burst([30, 46], 8, 30, k * 0.4, 1));
    if (i === 1) return draw({ ...STAND, y: 4, mood: "think", blow: [2, 10], flare: 4 }, burst([30, 44], 8, 34, 0.7, 1));
    return draw({ ...STAND, y: 1, mood: "think", mouth: "grin", blow: [1, 3], flare: 1 }, burst([30, 42], 8, 36, 0.95, 1));
  }, (i) => (i ? 1 : 2)),
  // The staff dips low beside her and scoops up, the planet lighting as it comes.
  raise: like("raise", (_, i, k) => {
    if (i === 0) return draw({ ...HIGH, y: 3, armR: [[19, 32], [13, 30]], staff: k ? -125 : -70, down: k ? 8 : 16, mood: "think", eyes: "open", blow: k ? [6, 4] : [-4, 2], flare: 1 }, k ? sweep([13, 32], STAFF.planet, -60, -112, false) : []);
    if (i === 1) return draw({ ...HIGH, y: -1, staff: -45, blow: [2, 12], flare: 4 }, sweep([11, 31], STAFF.planet, -125, -60, false));
    return raisedFrame(k, { y: 0, blow: [4, 12 - 2 * k], flare: 3 });
  }, (i) => (i === 1 ? 1 : 2)),
  raised: like("raised", (_, i, k) => raisedFrame(i * 2 + k), () => 2),
  point: like("point", (_, i, k) => {
    if (i === 0) return draw({ ...WIND, mood: "move" });
    if (i === 1) return draw(POINT, [...sweep([12, 26], STAFF.planet + 2, 20, -50, false), ...burst(planetOf(POINT), 6, 15, 0.2, 2)]);
    if (i === 2) return draw({ ...POINT, phase: 1 + k }, burst(planetOf(POINT), 6, 18, 0.5 + 0.4 * k, 2));
    if (i === 3) return draw({ ...POINT, x: -3, lean: -3, blow: [10, 8], sway: 3, phase: 3, eyes: "open" });
    return draw({ ...HIGH, x: -2, y: 1, armR: [[18, 29], [12, 30]], staff: -14, mood: "move", eyes: "open", blow: [2, 8] });
  }, (i) => (i === 2 ? 2 : 1)),
  // The planet brought round over her and thrust up at the boss, a trail of light behind it.
  slash: like("slash", (_, i, k) => {
    if (i === 0) return draw({ ...WIND, mood: "strike" });
    if (i === 1) return draw({ ...CUT, blow: [8, 10], phase: 1 }, sweep([29, 24], STAFF.planet, 52, -30, false));
    if (i === 2) return draw({ ...CUT, phase: 2 + k }, [...(k ? [] : sweep([29, 24], STAFF.planet, 20, -40, true)), ...burst(planetOf(CUT), 6, 16, 0.2 + 0.5 * k, 5)]);
    if (i === 3) return draw({ ...CUT, blow: [10, 8], phase: 3, sway: 3 }, burst(planetOf(CUT), 6, 18, 0.95, 5));
    return draw({ ...HIGH, x: -2, y: 1, armR: [[18, 29], [12, 30]], staff: -14, mood: "strike", eyes: "set", mouth: "flat", blow: [2, 8] });
  }, (i) => (i === 2 ? 2 : 1)),
  // Down again, her coat settling.
  lower: like("lower", (_, i, k) => (i ? draw({ ...STAND, y: 1, mood: "think", blow: [1, 3], flare: 1 }) : draw({ ...STAND, armR: [[20, 32], [k ? 15 : 13, 30]], staff: k ? -22 : -12, y: 0, mood: "think", blow: [3, 8 - 3 * k], flare: 2 })), (i) => (i ? 1 : 2)),
  // A low dip, and up out of the dock like a rocket, stars under her.
  leap: like("leap", (_, i, k) => {
    if (i === 0) return draw({ ...GUARD, y: 9, flare: 6, mood: "think", blow: [0, 10], staff: -25 });
    const up: Pose = { ...HIGH, x: 0, y: -5, air: 6, mood: "shell", eyes: "wide", mouth: "grin", blow: [2, -6], flare: -2 };
    if (i === 1) return draw(up, burst([31, 54], 7, 14, 0.2, 6));
    return draw({ ...up, y: -7, air: 8, blow: [[2, -4], [-6, 0], [1, 2]][k] as unknown as Blow, flare: k, phase: k * 3 }, burst([31, 52], 7, 20, 0.4 + k * 0.25, 6));
  }, (i) => (i === 2 ? 3 : 1)),
  lastStand: like("lastStand", lastStandFrame, standSplit("lastStand")),
  lastStandAttacked: like("lastStandAttacked", lastStandFrame, standSplit("lastStandAttacked")),
  fallen: like("fallen", (_, i) => fallenFrame(i)),
  // She looks at the planet; it stirs, lifts and lights again, and she gets up with it.
  rise: like("rise", (_, i, k) => {
    if (i === 0) return fallenFrame(0);
    if (i === 1) return draw({ ...DOWN, y: 14, nod: [-2, k ? 1 : 2], eyes: "open", mouth: "flat", mood: k ? "calm" : "out", planetAt: k ? [5, 47] : [5, 53], worn: 2, phase: k });
    if (i === 2) return draw({ ...DOWN, y: k ? 8 : 12, flare: 5, nod: [0, 0], eyes: "open", mouth: "smile", mood: "think", planetAt: k ? [5, 22] : [4, 36], gripL: 10, worn: 1, phase: 2 + k }, star(4, k ? 34 : 48, 1));
    if (i === 3) return draw({ ...STAND, y: k ? 0 : 3, mood: k ? "cheer" : "think", eyes: k ? "happy" : "open", mouth: "grin", blow: [0, 6 + 4 * k], flare: 2 });
    return raisedFrame(k, { y: k ? 0 : -1, blow: [4, 14 - 3 * k], flare: 4 - k });
  }, (i) => (i === 0 ? 1 : i === 4 ? 3 : 2)),
  // Her portraits: the planet alight beside her face; and battle-worn, nearly out.
  portrait: like("portrait", () => draw({ ...STAND, mood: "think", mouth: "grin", blow: [3, 4], phase: 2 }, [...star(-1, 22, 1), ...star(15, -4, 1)])),
  portraitHurt: like("portraitHurt", () => draw({ ...STAND, y: 2, mood: "out", eyes: "hurt", mouth: "grit", worn: 3, phase: 3 })),
};

export const STARGAZER: Character = {
  id: "stargazer",
  boss: true,
  name: "The Stargazer",
  w: GOD_KING.w,
  h: GOD_KING.h,
  foot: GOD_KING.foot,
  palette: STARGAZER_PALETTE,
  halo: "#3a3560",
  looks: {
    black: STARGAZER_BLACK,
    ...chromaLooks(({ cloth: [a, b, c, d], trim: [y, Y, g, G], cloak: [, n, N, M] }) => ({ a, b, c, d, y, Y, g, G, n, N, M })),
  },
  parts: PARTS,
  anims: ANIMS,
};

/** Where her light leaves from, from the top left of her square, in squares: the planet thrown out, and the top of it raised (KING_TIP). */
const inSquares = ([x, y]: Pt): Pt => [x / SIZE, y / SIZE];
export const STARGAZER_TIP = { point: inSquares(planetOf(POINT)), raised: inSquares([planetOf(HIGH)[0] - 2, planetOf(HIGH)[1] - 7]) };
/** The part of her her banners show: the planet beside her face. */
export const STARGAZER_PORTRAIT = { x: OX - 5, y: OY - 5, w: 50, h: 37 } as const;
