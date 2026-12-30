/**
 * The Octopus, a champion (champions.ts), the sixth silly one (Eric, Dec 30: "a cute octopus that's holding onto a pneumatic drill with like
 * two of his tentacles like on top", and a sailor hat; docs/decisions/2026-12-30-octopus-champion.md): a round head with big eyes, a white
 * round hat, and a drill as tall as he is. Eight arms, always: two on its handles, two round its body, two he stands on, two loose.
 *
 * In the God King's frame (60 x 60, his feet at the bottom center), facing front, light from the top left. Only the God King's timing is his
 * (`likeKing`: the frames' times and cues). An arm is a curve through its points (`Path`), thick at his head and curled at its tip, its suckers
 * on one side; the ones on the drill are worked out from where the drill is, so it moves and they hold on.
 *
 * His skin (`1234`) is the cloth of a chroma; the drill's body and his hat's band (`5678`) are the trim. His hat, eyes, suckers, the drill's
 * steel and rubber and his ink keep their colors. The `black` look is his own secondary colors.
 */
import { canvas, toGrid, type Canvas } from "./paint.ts";
import { chromaLooks } from "./champion-chromas.ts";
import { likeKing } from "./champion-frames.ts";
import { GOD_KING, GOD_KING_BOX, type GodKingAnim, type KingBeat } from "./god-king.ts";
import { lazyAnim, lazyTable, type Anim, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";

export const OCTOPUS_PALETTE = {
  k: "#120d16", // outline
  1: "#ffb59a", // skin, light to dark
  2: "#ff7a62",
  3: "#d24a4a",
  4: "#8f2c40",
  5: "#ffe98a", // the drill's body and the hat's band, light to dark
  6: "#ffc62e",
  7: "#d98a1c",
  8: "#935516",
  p: "#ffe9d8", // suckers
  P: "#f0b9a6",
  h: "#ff5f7a", // blush, and his tongue
  e: "#4a1830", // round his eyes, his mouth and lids
  O: "#ffffff", // eyes
  S: "#c9d2ea",
  o: "#1d1430",
  W: "#ffffff", // hat
  w: "#dfe4f2",
  v: "#a9b1cc",
  V: "#777f9f",
  m: "#eef2f8", // steel, light to dark
  M: "#aab4c6",
  n: "#6b7488",
  N: "#3a4052",
  r: "#a39fbd", // rubber
  R: "#5c5876",
  i: "#6f63a8", // ink, light to dark
  I: "#453a78",
  j: "#2b2350",
  c: "#efe4d2", // chips and dust
  C: "#bba98f",
  y: "#fff7c2", // light
  Y: "#ffd34d",
} as const;

/** His own secondary colors. */
export const OCTOPUS_BLACK = { 1: "#c9b8ff", 2: "#9377ec", 3: "#6748bd", 4: "#402a80", 5: "#a6ffd9", 6: "#33d6a0", 7: "#1a9576", 8: "#115c4e" } as const;

type Pt = readonly [number, number];
const { x: OX, y: OY, size: SIZE } = GOD_KING_BOX;
const round = Math.round;
/** Deterministic noise (no trig, so every browser draws the same pixels). */
function hash(a: number, b: number): number {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---- Painting. Everything is placed in his square's pixels: (0, 0) its top left corner, the ground at 59.

type Put = (x: number, y: number, key: string) => void;
/** Room round his square for what reaches out of it. */
const PAD = 38;
const PARTS: Record<string, Part> = {};
const places = new Map<string, Layer>();
/** A part painted the first time a frame draws it, cut to what's on it, where it stands. The same name is the same pixels. */
function part(name: string, paint: (put: Put) => void, outline = true): Layer {
  let at = places.get(name);
  if (!at) {
    const side = SIZE + 2 * PAD;
    const cv: Canvas = canvas(side, side);
    let [x0, y0, x1, y1] = [side, side, 0, 0];
    paint((x, y, key) => {
      const [X, Y] = [round(x) + PAD, round(y) + PAD];
      if (key === "." || X < 0 || Y < 0 || X >= side || Y >= side) return;
      cv[Y]![X] = key;
      [x0, y0, x1, y1] = [Math.min(x0, X), Math.min(y0, Y), Math.max(x1, X), Math.max(y1, Y)];
    });
    PARTS[name] = { grid: toGrid(cv.slice(y0, y1 + 1).map((r) => r.slice(x0, x1 + 1))), ...(outline ? {} : { outline: false }) };
    places.set(name, (at = { part: name, x: OX + x0 - PAD, y: OY + y0 - PAD }));
  }
  return at;
}
const moved = (l: Layer, x = 0, y = 0): Layer => (x || y ? { ...l, x: l.x + round(x), y: l.y + round(y) } : l);
const tone = (ramp: string, light: number): string => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor((1 - light) * ramp.length)))]!;
/** A ball's light at (u, v) of its middle, each -1 to 1: 0 dark to 1 lit. */
const ball = (u: number, v: number): number => Math.max(0, Math.min(1, 0.2 + 0.78 * (-0.46 * u - 0.56 * v + 0.69 * Math.sqrt(Math.max(0, 1 - u * u - v * v)))));
const rows = (put: Put, x: number, y: number, grid: readonly string[]) => grid.forEach((r, j) => [...r].forEach((c, i) => c !== "." && put(x + i, y + j, c)));
/** A picture turned `deg` clockwise about (px, py) of its own, that point at (x, y): each pixel takes the one under it, so it stays sharp. */
function turned(put: Put, grid: readonly string[], [px, py]: Pt, [x, y]: Pt, deg: number) {
  const [s, c] = [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
  const far = Math.ceil(Math.hypot(grid[0]!.length, grid.length));
  for (let Y = -far; Y <= far; Y++)
    for (let X = -far; X <= far; X++) {
      const key = grid[Math.floor(py + Y * c - X * s + 0.5)]?.[Math.floor(px + X * c + Y * s + 0.5)];
      if (key && key !== ".") put(x + X, y + Y, key);
    }
}

// ---- His arms.

type Path = readonly Pt[];
/** Points along the curve through `path`. */
function curve(path: Path): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b, c, d] = [path[Math.max(0, i - 1)]!, path[i]!, path[i + 1]!, path[Math.min(path.length - 1, i + 2)]!];
    for (let j = 0; j < 14; j++) {
      const t = j / 14;
      out.push([0, 1].map((n) => 0.5 * (2 * b[n]! + (c[n]! - a[n]!) * t + (2 * a[n]! - 5 * b[n]! + 4 * c[n]! - d[n]!) * t * t + (3 * b[n]! - a[n]! - 3 * c[n]! + d[n]!) * t * t * t)) as unknown as Pt);
    }
  }
  return [...out, path[path.length - 1]!];
}
type ArmName = "standL" | "standR" | "freeL" | "freeR" | "holdL" | "holdR" | "hugL" | "hugR";
/** One arm along `path`, `r0` thick at his head to `r1` at its tip; its suckers on its left as it goes (1) or its right (-1). */
/** `from`: only its end, from this much of it on (0 to 1): what passes in front of the drill, the rest being behind it. */
const arm = (name: ArmName, path: Path, side: 1 | -1, r0 = 3.3, r1 = 1.5, from = 0): Layer =>
  part(`${name}${from ? "End" : ""}:${path.map(([x, y]) => `${round(x * 2) / 2},${round(y * 2) / 2}`)}`, (put) => {
    const line = curve(path.map(([x, y]) => [round(x * 2) / 2, round(y * 2) / 2]));
    const long: number[] = [0];
    line.slice(1).forEach(([x, y], i) => long.push(long[i]! + Math.hypot(x - line[i]![0], y - line[i]![1])));
    const all = long[long.length - 1]!;
    const [xs, ys] = [line.map((p) => p[0]), line.map((p) => p[1])];
    const drawn = new Map<string, readonly [number, number, string]>();
    for (let y = Math.floor(Math.min(...ys) - 5); y <= Math.max(...ys) + 5; y++)
      for (let x = Math.floor(Math.min(...xs) - 5); x <= Math.max(...xs) + 5; x++) {
        let [best, at] = [1.0001, -1];
        line.forEach(([cx, cy], i) => {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / (r0 + ((r1 - r0) * long[i]!) / all);
          if (d < best) [best, at] = [d, i];
        });
        if (at < 0 || long[at]! < all * from) continue;
        const [cx, cy] = line[at]!;
        const r = r0 + ((r1 - r0) * long[at]!) / all;
        const [u, v] = [(x + 0.5 - cx) / r, (y + 0.5 - cy) / r];
        const [a, b] = [line[Math.max(0, at - 1)]!, line[Math.min(line.length - 1, at + 1)]!];
        const across = ((u * (b[1] - a[1]) - v * (b[0] - a[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)) * side;
        // (A row of round suckers down one side, none where the arm comes out from under his head.)
        const s = long[at]! % 3.6;
        const sucker = across > 0.3 && across < 1 && s < 1.9 && long[at]! > 5;
        drawn.set(`${x},${y}`, [x, y, sucker ? (u + v > 0.5 ? "P" : "p") : tone("1122233", ball(u, v))]);
      }
    // (A pixel sticking out on its own is left off: it would put a spur on his outline.)
    for (const [x, y, key] of drawn.values()) if ([[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([i, j]) => drawn.has(`${x + i!},${y + j!}`)).length > 1) put(x, y, key);
  });

// ---- The drill: rubber grips on a bar, a yellow body with its slits, a steel collar and a chisel. Its middle is the bar's middle.
// (Exported for his effects, octopus-fx.tsx.)

export const DRILL = [
  "rrrrrrrrrr....mmMMMnn....rrrrrrrrrR",
  "rRrRrRrRrRmmmmmmMMMnnmmmmRrRrRrRrRR",
  "RRRRRRRRRRmMMMM55567nnMMMRRRRRRRRRR",
  ".RRRRRRRR....55566666777...RRRRRRR.",
  "...........5556666666778...........",
  "...........556NNNNNNN778...........",
  "...........5566666666778...........",
  "...........556NNNNNNN778...........",
  "...........5566666666778...........",
  "...........556NNNNNNN778...........",
  "...........5566666666778...........",
  "...........5566666666778...........",
  "...........5566666666778...........",
  "...........5666666667788...........",
  "............66666667788............",
  "............mmmMMMMnnn.............",
  "............mmmMMMMnnn.............",
  "..............mmMMnn...............",
  ".............mmMMMMnn..............",
  ".............NNNNNNNN..............",
  "...............mMMn................",
  "...............mMMn................",
  "...............mMMn................",
  "...............mMMn................",
  "...............mMMn................",
  "...............mMMn................",
  "...............mMMn................",
  "..............mmMMnn...............",
  "..............mmMMnn...............",
  "...............mMMn................",
  "................MM.................",
] as const;
const [BAR_X, BAR_Y] = [17, 1];
/** The drill's place: its bar's middle, and which way its point is, degrees round to the left from straight down. */
interface Drill {
  at: Pt;
  deg?: number;
}
const DRILL_LONG = DRILL.length - 1 - BAR_Y;
/** Standing on its point on the ground. */
const STOOD: Drill = { at: [30, 59 - DRILL_LONG] };
/** A place on the drill: `u` across it (to its right as it stands), `v` down it from the bar. */
function on({ at: [x, y], deg = 0 }: Drill, u: number, v: number): Pt {
  const [s, c] = [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
  return [x + u * c - v * s, y + u * s + v * c];
}
const drill = ({ at: [x, y], deg = 0 }: Drill): Layer => moved(part(`drill:${deg}`, (put) => turned(put, DRILL, [BAR_X, BAR_Y], [0, 0], deg)), x, y);

// ---- His head and his hat.

type Eyes = "bright" | "down" | "left" | "wide" | "fierce" | "shut" | "happy" | "tight" | "dizzy" | "sad" | "joltUp" | "joltDown";
type Mouth = "smile" | "grin" | "oh" | "shout" | "grit" | "flat" | "frown";
const [EYE_L, EYE_R, EYE_Y] = [23.5, 36.5, 15];
/** Where his pupils look, and how big they are. */
const LOOKS: Partial<Record<Eyes, readonly [x: number, y: number, rx: number, ry: number]>> = {
  bright: [0.3, 0.4, 2.9, 3.7],
  left: [-1.4, 0.2, 2.7, 3.5],
  down: [0, 1.9, 2.8, 2.9],
  wide: [0, 0, 1.6, 2],
  // (Shaken: his eyes go up as he comes down, and down as he goes up.)
  joltUp: [0, -2.4, 1.7, 2.1],
  joltDown: [0, 2.4, 1.7, 2.1],
  fierce: [-0.8, 0.8, 2.6, 3],
  sad: [0, 1.2, 2.8, 3.1],
};
const LINES: Partial<Record<Eyes, readonly string[]>> = {
  shut: ["e.......e", ".ee...ee.", "...eee..."],
  happy: ["...eee...", ".eeeeeee.", "eee...eee", "e.......e"],
  tight: ["ee.......", "..eee....", ".....eee.", "..eee....", "ee......."],
  dizzy: [".eeeee.", "e.....e", "e.eee.e", "e.e.e.e", "e.ee..e", "e....e.", ".eeee.."],
};
const MOUTHS: Record<Mouth, readonly string[]> = {
  smile: ["e.......e", ".e.....e.", "..eeeee.."],
  grin: ["eeeeeeeee", "eOOOOOOOe", ".ehhhhhe.", "..eeeee.."],
  oh: ["..eee..", ".eoooe.", ".eoooe.", "..eee.."],
  shout: [".eeeeeeeee.", "eoooooooooe", "eoohhhhhooe", ".ehhhhhhhe.", "..eeeeeee.."],
  grit: ["eeeeeeeee", "eOeOeOeOe", "eeeeeeeee"],
  flat: [".eeeeeee."],
  frown: ["..eeeee..", ".e.....e.", "e.......e"],
};
/** His head: big and round, wider at the cheeks. `squash`: flatter and wider, in pixels. `worn`: plasters from the blows. */
const head = (eyes: Eyes = "bright", mouth: Mouth = "smile", squash = 0, worn = 0): Layer =>
  part(`head:${eyes},${mouth},${squash},${worn}`, (put) => {
    const [cy, rx, ry] = [15.5 + squash, 15.2 + squash * 0.7, 12.8 - squash];
    for (let y = 0; y < 34; y++)
      for (let x = 8; x < 52; x++) {
        const [u, v] = [(x + 0.5 - 30) / rx, (y + 0.5 - cy) / ry];
        // (Cheeks: below its middle it keeps its width longer.)
        const d = Math.abs(u) ** (v > 0 ? 2.6 : 2) + Math.abs(v) ** (v > 0 ? 2.4 : 2);
        if (d > 1) continue;
        put(x, y, tone("1122222334", ball(u * 0.96, v * 0.96)));
      }
    // A few spots on his crown.
    for (const [x, y, k] of [[42, 14, "4"], [43, 14, "4"], [42, 15, "4"], [43, 18, "4"], [40, 11, "3"], [41, 11, "3"], [15, 14, "2"]] as const) put(x, y - 1 + squash, k);
    const look = LOOKS[eyes];
    for (const cx of [EYE_L, EYE_R]) {
      const left = cx === EYE_L;
      if (!look) {
        const grid = LINES[eyes]!;
        const g = eyes === "tight" && !left ? grid.map((r) => [...r].reverse().join("")) : grid;
        rows(put, cx - g[0]!.length / 2, EYE_Y - (g.length >> 1) + squash, g);
        continue;
      }
      const [dx, dy, px, py] = look;
      const Y = EYE_Y + squash;
      for (let y = Y - 7; y <= Y + 7; y++)
        for (let x = Math.floor(cx - 7); x <= cx + 7; x++) {
          const at = (rx2: number, ry2: number, ox = 0, oy = 0) => ((x + 0.5 - cx - ox) / rx2) ** 2 + ((y + 0.5 - Y - oy) / ry2) ** 2 <= 1;
          if (!at(5.6, 6.4)) continue;
          let key = at(4.7, 5.5) ? "O" : "e";
          if (key === "O" && at(px, py, dx, dy)) key = "o";
          // A lid across the top: slanted in for a scowl, out for sorrow.
          const lid = eyes === "fierce" ? Y - 3.4 + (left ? 1 : -1) * (x + 0.5 - cx) * 0.45 : eyes === "sad" ? Y - 2.6 - (left ? 1 : -1) * (x + 0.5 - cx) * 0.45 : -99;
          if (y + 0.5 < lid) key = y + 1.5 < lid ? "3" : "e";
          put(x, y, key);
        }
      // Two lights in each pupil.
      if (eyes !== "wide") {
        const [X, T] = [round(cx + dx - 2), round(Y + dy - 2.6)];
        rows(put, X, T, eyes === "fierce" || eyes === "sad" ? ["..", "OO", "OO"] : ["OO", "OO"]);
        put(X + 3, T + 4, "S");
      }
    }
    for (const x of [15, 41]) rows(put, x, 21 + squash, [".hh.", "hhhh"]);
    const m = MOUTHS[mouth];
    rows(put, 30 - Math.ceil(m[0]!.length / 2) + 0, 22 + squash - (m.length > 4 ? 1 : 0), m);
    if (worn) rows(put, 38, 7 + squash, ["..WW.", ".WwW.", "WwW..", "WW..."]);
    if (worn > 1) rows(put, 13, 19 + squash, ["WW..", ".WwW", "..WW"]);
    if (worn > 2) rows(put, 27, 8 + squash, ["WwwwW", "WWWWW"]);
  });

const CROWN = ["......WWWWWWWWWw.......", "....WWWWWWWWWWwwww.....", "...WWWWWWWWWWWwwwwv....", "...WWWWWWWWWWwwwwvv....", "...WWWWWWWWWWwwwwvv...."] as const;
const BRIM = ["WWWWWWWWWWWWWWWWwwwwwww", "WWWWWWWWWWWWWWWwwwwwwvv", ".566666666666666667777.", ".566666666666666677778.", ".WWWWWWWWWWWWwwwwwwvvv.", "..WWWWWWWWWwwwwwwwvvv.."] as const;
/** His hat, `deg` round from level, its middle at the bottom at (x, y). */
const hat = ([x, y]: Pt, deg = 0): Layer[] => [
  moved(part(`crown:${deg}`, (put) => turned(put, CROWN, [11, 9], [0, 0], deg)), x, y),
  moved(part(`brim:${deg}`, (put) => turned(put, BRIM, [11, 5], [0, 0], deg)), x, y),
];
/** Where it sits on his head. */
const HAT: Pt = [31, 7];

// ---- Loose pixels, and his ink.

const speck = (x: number, y: number, k: string): Speck => [OX + round(x), OY + round(y), k];
/** Chips thrown out from a point, `far` pixels at most, between two directions in degrees (0 up, 90 right). */
function chips([cx, cy]: Pt, far: number, from: number, to: number, n: number, seed: number, keys = "cCcn"): Speck[] {
  return Array.from({ length: n }, (_, j) => j).flatMap((j) => {
    const a = ((from + (to - from) * ((j + 0.5 * hash(seed, j)) / n)) * Math.PI) / 180;
    const d = far * (0.45 + 0.55 * hash(seed + 1, j));
    const [x, y] = [cx + Math.sin(a) * d, cy - Math.cos(a) * d];
    const k = keys[j % keys.length]!;
    return j % 3 ? [speck(x, y, k)] : [speck(x, y, "c"), speck(x + 1, y, k), speck(x, y + 1, k), speck(x + 1, y + 1, "C")];
  });
}
/** Dust round the chisel, `t` from 0 (thick) to 1 (gone). */
function dust(t: number, seed: number, wide = 12, mid = 30): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < 8; j++) {
    const side = j % 2 ? 1 : -1;
    const r = (3.4 - (j >> 1) * 0.5) * (1 - 0.5 * t);
    const [cx, cy] = [mid + side * (wide + (j >> 1) * 2.6 + 3 * t), 58.5 - r - hash(seed, j) * 3 - 3 * t];
    for (let y = round(cy - r); y <= Math.min(59, cy + r); y++)
      for (let x = round(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && !(t > 0.4 && (x + y) % 2)) out.push(speck(x, y, x - cx + y - cy < 0 ? "c" : "C"));
  }
  return out;
}
/** A glint: four short rays round a point. */
const glint = ([x, y]: Pt, r: number): Speck[] => [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([ux, uy]) => [speck(x + ux! * r, y + uy! * r, "y"), speck(x + ux! * (r + 1), y + uy! * (r + 1), "Y")]);
/** Lines beside something that rattles. */
const rattle = ([x, y]: Pt, w: number, n: number): Speck[] => [-1, 1].flatMap((s) => [0, 1, 2].map((j) => speck(x + s * (w + (n + j) % 2), y + j - 1, "m")));
/** A cloud of ink about him: round puffs, `size` 0 to 1, rolling as `n` goes. */
const ink = (size: number, n: number): Layer =>
  part(`ink:${size},${n % 4}`, (put) => {
    const puffs = [[8, 48, 8], [52, 48, 8], [2, 54, 5], [58, 54, 5], [18, 52, 8], [42, 52, 8], [30, 54, 7]] as const;
    puffs.forEach(([x, y, r], j) => {
      const R = (r + [0, 0.7, 1, 0.5][(n + j) % 4]!) * size;
      const [cx, cy] = [30 + (x - 30) * (0.4 + 0.6 * size), Math.min(59 - R, y)];
      for (let Y = Math.floor(cy - R); Y <= cy + R; Y++)
        for (let X = Math.floor(cx - R); X <= cx + R; X++) {
          const [u, v] = [(X + 0.5 - cx) / R, (Y + 0.5 - cy) / R];
          if (u * u + v * v <= 1) put(X, Y, tone("iIIjj", ball(u, v)));
        }
    });
  });
/** Where a blow lands. */
const star = ([x, y]: Pt): Layer => moved(part("star", (put) => rows(put, 0, 0, ["....Y....", "Y...Y...Y", ".Y.yyy.Y.", "..yyyyy..", "YYyyyyyYY", "..yyyyy..", ".Y.yyy.Y.", "Y...Y...Y", "....Y...."]), false), x - 4, y - 4);

// ---- Frames.

interface Pose {
  /** His head right and down, his arms' roots with it. The ones on the ground stay. */
  x?: number;
  y?: number;
  squash?: number;
  eyes?: Eyes;
  mouth?: Mouth;
  worn?: number;
  drill?: Drill;
  /** His hat off his head, right and down, and turned; null: not drawn with him. */
  hat?: { by?: Pt; deg?: number } | null;
  /** An arm somewhere else: its points from its root on, in his square; roots move with his head. */
  arms?: Partial<Record<ArmName, Path>>;
  /** His loose arms' sway, each -2 to 2. */
  sway?: readonly [number, number];
  /** The drill over his head: his arms go up behind him, and only their ends come round its front. */
  over?: boolean;
  /** Loose or standing arms in front of the drill, not behind it. */
  front?: readonly ArmName[];
}
/** Where each arm comes out from under his head. */
const ROOTS: Record<ArmName, Pt> = { standL: [21, 27], standR: [39, 27], freeL: [18, 22], freeR: [42, 22], holdL: [21, 25], holdR: [39, 25], hugL: [21, 28], hugR: [39, 28] };
const SIDES: Record<ArmName, 1 | -1> = { standL: -1, standR: 1, freeL: 1, freeR: -1, holdL: 1, holdR: -1, hugL: 1, hugR: -1 };
const STAND: Pick<Record<ArmName, Path>, "standL" | "standR"> = {
  standL: [[13, 36], [10, 48], [6.5, 56], [2, 56.5], [0.5, 53]],
  standR: [[47, 36], [50, 48], [53.5, 56], [58, 56.5], [59.5, 53]],
};
const free = (side: -1 | 1, sway: number): Path => ([[19, 27], [25, 24], [28 + sway * 0.5, 16 - sway * 0.5], [25 + sway, 11 - sway * 0.5], [22 + sway, 14]] as const).map(([x, y]): Pt => [30 + side * x, y]);

/** How much of an arm round the drill is behind it. */
const [HUG_FRONT, OVER_FRONT] = [0.62, 0.84];

function figure(p: Pose): Layer[] {
  const { x = 0, y = 0, squash = 0, drill: d = STOOD, sway = [0, 1], hat: h = {} } = p;
  const path = (name: ArmName, rest: () => Path, from = 0): Layer => {
    const [rx, ry] = ROOTS[name];
    return arm(name, [[rx + x, ry + y + squash], ...(p.arms?.[name] ?? rest())], SIDES[name], name.startsWith("hold") ? 2.3 : name.startsWith("hug") ? 2.2 : 3.3, 1.5, from);
  };
  const shift = (pts: Path): Path => pts.map(([X, Y]): Pt => [X + x, Y + y]);
  const hold = (s: -1 | 1): Path => [on(d, s * 9.8, -2.6), on(d, s * 9.8, 0.6), on(d, s * 9.4, 3.4), on(d, s * 7.6, 4.2)];
  const hug = (s: -1 | 1, v: number): Path => [on(d, s * 11.5, 6), on(d, s * 11.5, v - 4), on(d, s * 7.5, v), on(d, s * 2.5, v + 0.4), on(d, -s * 1.5, v - 0.6)];
  const hugs: Record<"hugL" | "hugR", () => Path> = { hugL: () => hug(-1, 16), hugR: () => hug(1, 19.5) };
  const loose: Record<string, () => Path> = { standL: () => STAND.standL, standR: () => STAND.standR, freeL: () => shift(free(-1, sway[0])), freeR: () => shift(free(1, sway[1])) };
  const front = p.front ?? [];
  const some = (his: boolean) => (["standL", "standR", "freeL", "freeR"] as const).filter((n) => front.includes(n) === his).map((n) => path(n, loose[n]!));
  // (The two round the drill go behind its bar and come round its front.)
  const hugsAt = (from: number) => [path("hugL", hugs.hugL, from), path("hugR", hugs.hugR, from)];
  const holdsAt = (from: number) => [path("holdL", () => hold(-1), from), path("holdR", () => hold(1), from)];
  const [bx, by] = h?.by ?? [0, 0];
  const top = [moved(head(p.eyes, p.mouth, squash, p.worn), x, y), ...(h ? hat([HAT[0] + x + bx, HAT[1] + y + squash * 2 + by], h.deg) : [])];
  return p.over
    ? [...some(false), ...hugsAt(0), ...holdsAt(0), ...top, drill(d), ...hugsAt(OVER_FRONT), ...holdsAt(OVER_FRONT), ...some(true)]
    : [...some(false), ...hugsAt(0), drill(d), ...hugsAt(HUG_FRONT), ...holdsAt(0), ...some(true), ...top];
}

type Drawn = Omit<Frame, "ms" | "cue">;
/** A blow landing: he flashes white-red. */
const FLASH: Record<string, string> = { 1: "#ffffff", 2: "#ffe3de", 3: "#ffb3a8", 4: "#e0685c" };
const inside = (s: readonly Speck[]) => s.filter(([x, y]) => y < OY + SIZE && x > 0 && x < GOD_KING.w - 1 && y > 0);
const show = (p: Pose, { specks = [], behind = [], front = [], hit = false }: { specks?: readonly Speck[]; behind?: readonly Layer[]; front?: readonly Layer[]; hit?: boolean } = {}): Drawn => ({
  layers: [...behind, ...figure(p), ...front],
  specks: inside(specks),
  pal: hit ? FLASH : {},
});

/** The drill held up over his head, its point at the board, and all of him pleased about it: ready. */
const UP: Drill = { at: [46, -12], deg: 94 };
const HELD_ARMS = (d: Drill): Pose["arms"] => ({
  hugL: [[12, 20], [8, 8], on(d, 11, 17.5), on(d, 5, 16.5), on(d, 1, 16.5)],
  hugR: [[50, 20], [48, 8], on(d, 13, 9), on(d, 5, 9.5), on(d, 0, 9.5)],
  holdL: [[14, 24], [13, 10], [22, 2], on(d, 8, 13), on(d, 3, 13)],
  holdR: [[52, 25], [58, 12], on(d, 13, -4), on(d, 11, 1), on(d, 8, 3)],
});
const HELD: Pose = { over: true, drill: UP, arms: HELD_ARMS(UP), eyes: "fierce", mouth: "grin", sway: [1, 0] };
const heldFrame = (i: number, p: Partial<Pose> = {}): Drawn => {
  const beat = STEADY ? 0 : i % 6;
  const d: Drill = { ...UP, at: [UP.at[0] + (beat % 2), UP.at[1] + (beat >= 3 ? 1 : 0)] };
  return show({ ...HELD, y: beat >= 3 ? 1 : 0, drill: d, arms: HELD_ARMS(d), sway: beat < 3 ? [1, -1] : [-1, 1], ...p }, { specks: beat % 3 === 1 ? rattle(on(d, 0, 30), 2, i) : [] });
};

/** With reduced motion nothing of him shakes: each shake holds its first picture. */
const STEADY = !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
/** Riding it as it hammers: up on its bar, his legs in the air. `n` counts the blows. */
function riding(n: number, p: Partial<Pose> = {}, thin = false): Drawn {
  const [down, x] = STEADY ? [1, 0] : [n % 2, n % 4 < 2 ? 0 : 1];
  const d: Drill = { at: [27 + x, STOOD.at[1] + (down ? 1 : -3)] };
  return show(
    {
      x: -3 + x, y: down ? 0 : -5, eyes: down ? "joltUp" : "joltDown", mouth: "shout", drill: d, hat: { by: [down ? 0 : 1, down ? -6 : -1], deg: down ? -8 : 6 }, sway: down ? [2, -2] : [-2, 2],
      arms: { standL: down ? [[12, 34], [6, 40], [-1, 42], [-5, 39], [-3, 36]] : [[12, 36], [7, 44], [1, 48], [-4, 46], [-3, 42]], standR: down ? [[46, 36], [51, 44], [57, 48], [61, 45], [59, 42]] : [[46, 34], [52, 40], [59, 42], [62, 38], [59, 36]] },
      ...p,
    },
    { specks: [...chips([27 + x, 56], down ? 17 : 12, -75, 75, thin ? 5 : 10, n + 3), ...dust(thin ? 0.7 : down ? 0.1 : 0.4, n, 7, 27)] },
  );
}
/** The drill jabbed down at the board's side: up, and down. */
const JAB_UP: Pose = { x: 3, y: -4, eyes: "fierce", mouth: "shout", drill: { at: [30, 20], deg: 38 }, sway: [2, 1], hat: { by: [1, 0], deg: 8 } };
const JAB: Pose = { x: -4, y: 4, squash: 1, eyes: "tight", mouth: "grit", drill: { at: [26, 34], deg: 38 }, sway: [-2, -2], hat: { by: [0, -5], deg: -8 } };
const JAB_AT: Pt = on(JAB.drill!, 0, DRILL_LONG);

/** Round it like a pole, his hat in the air: `n` 0 to 3, out to the right, round the back, out to the left, and down. */
function spun(n: number, p: Partial<Pose> = {}): Drawn {
  const at = ([[8, 5], [3, -1], [-10, 5], [0, 1]] as const)[n % 4]!;
  const s = n % 4 === 2 ? -1 : 1;
  const reach: Path = [[30 + s * 22, 30], [30 + s * 27, 27], [30 + s * 30, 20], [30 + s * 27, 15], [30 + s * 24, 18]];
  const swung: Partial<Record<ArmName, Path>> = n % 4 === 3 || n % 4 === 1 ? {} : {
    standL: [[30 + s * 16, 40], [30 + s * 21, 46], [30 + s * 27, 45], [30 + s * 29, 41], [30 + s * 26, 40]],
    standR: [[30 + s * 14, 42], [30 + s * 18, 51], [30 + s * 23, 55], [30 + s * 27, 53], [30 + s * 26, 50]],
    [s > 0 ? "freeR" : "freeL"]: reach,
  };
  return show({ x: at[0], y: at[1], eyes: "happy", mouth: "grin", hat: { by: [[2, -9], [4, -15], [3, -10], [0, -3]][n % 4] as unknown as Pt, deg: [20, -14, -26, 6][n % 4] }, sway: n % 2 ? [2, 2] : [-2, -2], arms: swung, ...p });
}

const SWAY = [0, 0, 1, 1, 2, 2, 1, 1, 0, 0, -1, -1, -2, -2, -1, -1] as const;
/** Standing by: his loose arms sway and he looks about; then he looks his drill over and gives it a rub, and it shines. */
function idleFrame(i: number): Drawn {
  const p: Pose = { y: i >= 6 && i < 18 ? 1 : 0, sway: [SWAY[(i >> 1) % 16]!, SWAY[((i >> 1) + 6) % 16]!] };
  if (i === 2 || i === 22) return show({ ...p, eyes: "shut" });
  if (i < 7 || i > 19) return show({ ...p, eyes: i === 5 || i === 6 ? "left" : "bright" });
  if (i === 7) return show({ ...p, eyes: "down", front: ["freeR"], arms: { freeR: [[52, 29], [54, 37], [48, 41], [44, 37]] } });
  if (i < 16) {
    const rub = [0, 2, 4, 2][i % 4]!;
    return show({ ...p, eyes: i > 12 ? "happy" : "down", front: ["freeR"], arms: { freeR: [[50, 28], [51, 35], [43, 38], [34 + rub, 37 - (i % 4 === 2 ? 1 : 0)], [31 + rub, 34]] } });
  }
  return show({ ...p, eyes: "happy", mouth: i < 19 ? "grin" : "smile" }, { specks: i < 18 ? glint([25, 36], i - 15) : [] });
}

// ---- Down.

/** Every arm he has round it: his Last Stand. */
const CLINGING = (d: Drill): Pose["arms"] => ({
  standL: [[17, 36], [18, 44], on(d, -5, 19), on(d, 1, 20), on(d, 5, 18)],
  standR: [[43, 36], [44, 46], on(d, 5, 22), on(d, -1, 23), on(d, -5, 21)],
  freeL: [[11, 28], [12, 36], on(d, -7, 9), on(d, 0, 10), on(d, 6, 8)],
  freeR: [[49, 28], [48, 38], on(d, 8, 13), on(d, 1, 14), on(d, -5, 12)],
});
/** His drill at the top of a blow. */
const JOLTED: Drill = { at: [30, STOOD.at[1] - 3] };
/** Where his drill came to a stop: its point in the ground behind him. */
const STUCK: Drill = { at: [44, 28], deg: 12 };
/** In a heap: his arms every way, his hat down over his eyes, and one arm still on his drill, stuck in the ground behind him. */
function heap(i: number, { hatUp = 0, eyes = "dizzy", mouth = "flat", y = 0 }: { hatUp?: number; eyes?: Eyes; mouth?: Mouth; y?: number } = {}): Layer[] {
  const t = [0, 1, 2, 2, 1, 0][i % 6]!;
  const at = (name: ArmName, path: Path) => arm(name, path, SIDES[name]);
  return [
    at("freeR", [[42, 50], [53, 47], [58, 38], on(STUCK, 13.5, 3), on(STUCK, 12, -2), on(STUCK, 9, 1 + t * 0.5)]),
    drill(STUCK),
    arm("freeR", [[42, 50], [53, 47], [58, 38], on(STUCK, 13.5, 3), on(STUCK, 12, -2), on(STUCK, 9, 1 + t * 0.5)], SIDES.freeR, 3.3, 1.5, 0.72),
    at("freeL", [[17, 49], [10, 41], [4, 40], [1 + t * 0.5, 44], [4, 47]]),
    at("standL", [[20, 53], [9, 52], [0, 56], [-4, 53], [-2, 50]]),
    at("standR", [[41, 53], [50, 50], [56, 55], [59, 52], [57, 49]]),
    at("hugL", [[24, 54], [16, 57.5], [8, 57], [5, 54], [9, 53]]),
    at("hugR", [[37, 54], [44, 57.5], [53, 57.5], [55, 54], [51, 53]]),
    moved(head(eyes, mouth, 4, 3), 0, 26 + y),
    at("holdL", [[19, 48], [13, 47], [12, 54], [20, 56], [27, 54]]),
    at("holdR", [[42, 47], [48, 48], [46, 56], [37, 57], [32, 54]]),
    ...hat([30, 41 + (t > 1 ? 1 : 0) - hatUp + y], -7),
  ];
}
const fallenFrame = (i: number): Drawn => ({ layers: heap(i), specks: i % 6 > 2 ? inside([speck(3 - (i % 6), 44 - (i % 6), "i"), speck(5 - (i % 6), 43 - (i % 6), "I")]) : [], pal: {} });

/** The blows' places on him, one after another. */
const BLOWS: readonly Pt[] = [[10, 38], [48, 30], [18, 12], [46, 46], [32, 4], [8, 48], [50, 16]];
/** His Last Stand, by the King's beats: down on his drill's point; a puff of ink about him, and he holds on with all eight; then the drill runs off with him. */
function lastStandFrame(b: KingBeat, i: number, k: number): Drawn {
  if (b.fallen !== undefined) return fallenFrame(b.fallen);
  const cling: Pose = { y: 1, squash: 1, drill: STOOD, arms: CLINGING(STOOD), front: ["standL", "standR", "freeL", "freeR"] };
  /** His drill hammering on in the ink, and him with it, his hat a beat behind. */
  const high = i % 2 === 1 && !STEADY;
  const jolt: Pose = high ? { ...cling, y: -1, squash: 0, drill: JOLTED, arms: CLINGING(JOLTED), eyes: "joltDown" } : { ...cling, eyes: "joltUp", hat: { by: [0, -3], deg: 4 } };
  if (i === 0) return riding(0, { y: -8, drill: { at: [30, STOOD.at[1] - 5] }, x: 0, eyes: "fierce", sway: [2, 2] }, true);
  if (b.arm === "plant" && b.flame !== "dim") {
    if (b.crouch === 4) return show({ ...cling, y: k ? 2 : 4, squash: k ? 2 : 3, eyes: "tight", mouth: "grit", hat: { by: [0, k ? -2 : -6] } }, { specks: [...dust(k * 0.4, 3, 18), ...chips([30, 56], 24, -80, 80, 10, 5)] });
    return show({ ...cling, eyes: "tight", mouth: "oh" }, { front: [ink(k ? 0.85 : 0.5, k)] });
  }
  if (b.arm === "guard") {
    const n = STEADY ? 0 : i;
    const worn = Math.min(3, b.cracks ?? 0);
    const tired = b.flame === "dim";
    const cloud = (at: number) => ink([1, 0.9, 0.8, 0.65][worn]!, at);
    if (b.hit) {
      const at = BLOWS[(i * 3) % BLOWS.length]!;
      const left = at[0] < 30;
      return show({ ...cling, x: STEADY ? 0 : left ? 1 : -1, squash: 2, worn, eyes: "tight", mouth: tired ? "oh" : "grit", hat: STEADY ? {} : { by: [left ? 1 : -1, -2], deg: left ? 7 : -7 } }, { hit: true, front: [cloud(n), star(at)], specks: chips(at, 15, left ? -150 : 10, left ? -10 : 150, 11, i, "iIjc") });
    }
    if (tired) return show({ ...cling, worn, eyes: n % 4 < 2 ? "dizzy" : "sad", mouth: "frown" }, { front: [cloud(n)] });
    if (worn) return show({ ...jolt, worn, mouth: "grit" }, { front: [cloud(n)], specks: chips([30, 46], 16, -80, 80, 6, n, "cCc") });
    // Before them: he looks one way and the other over his ink, and shakes an arm at them.
    const cross = i % 12 >= 6;
    const arms = jolt.arms!;
    return show({ ...jolt, ...(cross || i % 12 < 3 ? {} : { eyes: "left" }), mouth: cross ? "shout" : "grit", arms: cross ? { ...arms, freeL: n % 2 ? [[8, 24], [3, 16], [5, 9], [10, 10], [10, 14]] : [[7, 26], [0, 20], [-2, 12], [2, 8], [5, 12]] } : arms }, { front: [cloud(n >> 1)], specks: chips([30, 46], 16, -80, 80, 6, n, "cCc") });
  }
  // Beaten: his drill starts up by itself, and off it goes, one way and the other, with him on the end of it.
  if (b.arm === "low") {
    if (!b.dx) return show({ ...cling, worn: 3, eyes: "down", mouth: "oh" }, { specks: [...rattle([30, 34], 12, k), ...dust(0.5, 9)] });
    const s = b.dx > 0 ? 1 : -1;
    const d: Drill = { at: [30 + s * (k ? 9 : 5), STOOD.at[1] - (k ? 5 : 2)], deg: -s * (k ? 24 : 14) };
    return show(
      { x: -s * (k ? 9 : 6), y: k ? 3 : 0, worn: 3, eyes: "wide", mouth: "shout", drill: d, hat: { by: [-s * 4, k ? -12 : -7], deg: -s * 20 }, sway: [2, -2], arms: { standL: [[20 - s * 14, 36], [20 - s * 18, 45], [20 - s * 22, 49], [20 - s * 25, 46], [20 - s * 23, 43]], standR: [[38 - s * 6, 40], [38 - s * 11, 49], [38 - s * 16, 55], [38 - s * 20, 54], [38 - s * 20, 50]] } },
      { specks: [...chips(on(d, 0, DRILL_LONG), 14, -80, 80, 7, i + k), ...dust(0.4, i, 6, on(d, 0, DRILL_LONG)[0])] },
    );
  }
  if (b.crouch === 5) return show({ x: k ? 4 : 0, y: k ? -8 : -4, worn: 3, eyes: "wide", mouth: "shout", drill: { at: [k ? 34 : 32, k ? 22 : 24], deg: k ? 60 : 38 }, hat: { by: [3, k ? -14 : -10], deg: k ? 40 : 24 }, sway: [2, 2], arms: { standL: [[14, 34], [8, 42], [2, 42], [0, 37], [3, 36]], standR: [[48, 32], [55, 38], [61, 36], [62, 31], [59, 31]] } }, { specks: dust(0.4 + 0.3 * k, 11) });
  return { layers: heap(0, { eyes: k ? "dizzy" : "tight", mouth: "oh", hatUp: k ? 8 : 20, y: k ? 0 : -5 }), specks: k ? inside([...dust(0.1, 13, 20), ...chips([30, 56], 22, -80, 80, 9, 14)]) : [], pal: {} };
}

/** Tapped with no charges left: it coughs, and stops; he holds it up and looks into its point (400 ms). */
const cant = lazyAnim((): Anim => {
  const peek: Drill = { at: [36, 45], deg: 132 };
  const into: Pose = { x: 3, y: 1, eyes: "left", mouth: "flat", drill: peek, arms: { hugL: [[15, 34], [18, 43], on(peek, -8, 10), on(peek, -2, 12), on(peek, 5, 11)], hugR: [[48, 38], [46, 48], on(peek, 9, 5), on(peek, 2, 7), on(peek, -4, 6)], holdL: [[14, 30], [9, 38], on(peek, -7, 19), on(peek, -1, 20), on(peek, 5, 19)], holdR: [[52, 33], [53, 46], on(peek, 9, -3), on(peek, 8, 1), on(peek, 6, 4)] } };
  const puff = (n: number) => [speck(18 - n, 48 - n * 2, "v"), speck(17 - n, 47 - n * 2, "S"), speck(19 - n, 46 - n * 2, "S"), speck(41 + n, 49 - n * 2, "v"), speck(42 + n, 47 - n * 2, "S")];
  return {
    loop: false,
    frames: [
      { ms: 60, ...show({ y: -1, drill: { at: [31, STOOD.at[1] - 1] }, eyes: "down", hat: { by: [0, -2] } }, { specks: [...rattle([31, 38], 11, 0), ...puff(0)] }) },
      { ms: 60, ...show({ y: 1, drill: { at: [29, STOOD.at[1]] }, eyes: "down", mouth: "oh" }, { specks: [...rattle([29, 38], 11, 1), ...puff(1)] }) },
      { ms: 90, ...show(into, { specks: puff(3) }) },
      { ms: 110, ...show({ ...into, x: 1, eyes: "wide", mouth: "oh" }) },
      { ms: 80, ...show({ eyes: "sad", mouth: "frown", sway: [-2, -2] }) },
    ],
  };
});

const like = (name: GodKingAnim, frame: (b: KingBeat, i: number, k: number) => Drawn, split?: (i: number) => number) => likeKing(name, frame, split);
/** Two pictures for his landing and his ink, and (counted from the end, as the blows before them vary) for the drill running off and his going over. */
const standSplit = (name: GodKingAnim) => (i: number): number => {
  const left = GOD_KING.anims[name]!.frames.length - i;
  return i === 1 || i === 2 || (left >= 3 && left <= 7) ? 2 : 1;
};
const ANIMS: Record<GodKingAnim | "cant", Anim> = {
  cant,
  idle: like("idle", (_, i) => idleFrame(i)),
  // Down on his drill's point, and his hat comes down after him.
  appear: like("appear", (_, i, k) => {
    if (i === 0) return show({ y: k ? 4 : 2, squash: k ? 3 : 1, eyes: "tight", mouth: "grit", sway: [2, 2], hat: { by: [0, k ? -12 : -9], deg: 8 } }, { specks: [...dust(k * 0.3, 1, 14), ...chips([30, 56], 20, -80, 80, 10, 2)] });
    if (i === 1) return show({ y: k ? -1 : 1, squash: k ? 0 : 1, eyes: "wide", mouth: "oh", sway: [1, 1], hat: { by: [0, k ? -4 : -9], deg: k ? 2 : -6 } }, { specks: dust(0.5, 1, 14) });
    return show({ eyes: k ? "bright" : "happy", mouth: "grin", hat: { by: [0, k ? 0 : 1] } }, { specks: dust(0.8, 1, 14) });
  }, () => 2),
  // A heave, and it's up over his head.
  raise: like("raise", (_, i, k) => {
    if (i === 0) return show({ y: 3, squash: 2, eyes: "tight", mouth: "grit", drill: { at: [30 + k * 2, 30 - k * 3], deg: k * 20 }, sway: [-2, -2] });
    if (i === 1) return show({ ...HELD, y: -2, mouth: "shout", drill: { ...UP, at: [46, -16] }, arms: HELD_ARMS({ ...UP, at: [46, -16] }) }, { specks: glint(on({ ...UP, at: [46, -16] }, 0, 28), 3) });
    return show({ ...HELD, squash: k ? 0 : 1 }, { specks: glint(on(UP, 0, 28), k ? 7 : 5) });
  }, (i) => (i === 1 ? 1 : 2)),
  raised: like("raised", (_, i) => heldFrame(i)),
  // Down it comes, and he's on it as it hammers.
  point: like("point", (_, i, k) => {
    if (i === 0) return show({ x: 1, y: -3, eyes: "fierce", mouth: "shout", drill: { at: [32, 14], deg: 30 }, sway: [2, 2], hat: { by: [0, -3], deg: 6 } });
    if (i === 1) return riding(1 - k);
    if (i === 2) return riding(k + 2);
    if (i === 3) return riding(k + 1, { eyes: "happy", mouth: "grin" }, true);
    return show({ y: 1, squash: 1, eyes: "happy", mouth: "grin", drill: { at: [32, 20], deg: 36 }, sway: [0, 0] });
  }, (i) => (i === 1 ? 2 : i === 2 ? 4 : i === 3 ? 2 : 1)),
  // One burst a hit: up, and down on it with all he has.
  slash: like("slash", (_, i, k) => {
    if (i === 0) return show(JAB_UP);
    if (i === 1) return show(JAB, { specks: [...chips(JAB_AT, 18, -110, 60, 12, 21), ...dust(0.1, 21, 6, JAB_AT[0])] });
    if (i === 2 && STEADY) return show(JAB);
    if (i === 2) return show({ ...JAB, x: k % 2 ? -3 : -5, y: k % 2 ? 0 : 4, eyes: k % 2 ? "joltDown" : "joltUp", mouth: "shout", drill: { deg: 38, at: [26 + (k % 2), 34 - (k % 2) * 4] }, hat: { by: [0, k % 2 ? -2 : -7], deg: k % 2 ? 6 : -6 }, sway: k % 2 ? [2, 0] : [-2, -1] }, { specks: [...chips(JAB_AT, 20, -110, 60, 9, 24 + k), ...dust(k % 2 ? 0.4 : 0.1, 22 + k, 6, JAB_AT[0])] });
    if (i === 3) return show({ ...JAB, x: k ? 0 : -3, y: 1, squash: 0, eyes: k ? "bright" : "fierce", mouth: "grin", drill: { deg: 38, at: [28, 31] }, hat: { by: [0, k ? 0 : -2] }, sway: [0, 0] }, { specks: k ? [] : dust(0.7, 25, 6, JAB_AT[0]) });
    return show({ ...JAB_UP, x: 1, y: 0, drill: { at: [36, 12], deg: 60 }, hat: {}, mouth: "grin" });
  }, (i) => (i === 2 ? 3 : i === 3 ? 2 : 1)),
  // Its point on the ground, and once round it, his hat in the air.
  lower: like("lower", (_, i, k) => spun(i * 2 + k), () => 2),
  // Down low, then up on it as on a pogo stick.
  leap: like("leap", (_, i, k) => {
    if (i === 0) return show({ y: k ? 4 : 2, squash: k ? 3 : 1, eyes: "fierce", mouth: "grit", sway: [-2, -2] });
    const up = i === 1 ? -6 - k * 3 : -9;
    const kick = k % 2;
    return show({ y: up, eyes: "wide", mouth: "shout", drill: { at: [30, STOOD.at[1] + up] }, sway: kick ? [2, -1] : [-1, 2], hat: { by: [0, i === 1 ? 0 : -4 - kick], deg: kick ? 6 : -4 }, arms: { standL: [[14, 34 + up], [10, 44 + up], [6 - kick * 3, 52 + up], [3 - kick * 4, 56 + up], [1 - kick * 4, 53 + up]], standR: [[46, 34 + up], [50, 44 + up], [51 + kick * 3, 52 + up], [55 + kick * 4, 56 + up], [57 + kick * 4, 53 + up]] } }, { specks: i === 1 ? [...dust(0.3 + 0.4 * k, 6), ...chips([30, 57], 10, -70, 70, 6, 7)] : [] });
  }, (i) => (i === 2 ? 4 : 2)),
  lastStand: like("lastStand", lastStandFrame, standSplit("lastStand")),
  lastStandAttacked: like("lastStandAttacked", lastStandFrame, standSplit("lastStandAttacked")),
  fallen: like("fallen", (_, i) => fallenFrame(i)),
  // He looks out from under his hat, pulls himself up his drill, goes once round it, and up it goes.
  rise: like("rise", (_, i, k) => {
    if (i === 0) return fallenFrame(0);
    if (i === 1) return { layers: heap(1, { hatUp: k ? 15 : 9, eyes: k ? "wide" : "bright", mouth: k ? "oh" : "flat" }), specks: [], pal: {} };
    if (i === 2) return show({ y: k ? 5 : 11, squash: k ? 2 : 3, worn: 1, eyes: "tight", mouth: "grit", sway: [-2, -2] }, { specks: dust(0.6, 41) });
    if (i === 3) return spun(k, { worn: 1 });
    return k ? heldFrame(k, { mouth: "shout" }) : show({ y: 2, squash: 1, eyes: "fierce", mouth: "grin", drill: { at: [34, 14], deg: 40 } });
  }, (i) => (i === 0 ? 1 : 2)),
  // His portraits: an arm to his hat; and battle-worn.
  portrait: like("portrait", () => show({ eyes: "fierce", mouth: "grin", drill: { at: [30, 27] }, sway: [1, 0] })),
  portraitHurt: like("portraitHurt", () => show({ y: 1, eyes: "sad", mouth: "frown", worn: 3, hat: { by: [2, 0], deg: 18 }, sway: [-2, -2], drill: { at: [30, 29] } }, { specks: chips([14, 8], 9, -120, 0, 4, 51, "iIj") })),
};

const looks = chromaLooks(({ cloth, trim }) => ({ 1: cloth[0], 2: cloth[1], 3: cloth[2], 4: cloth[3], 5: trim[0], 6: trim[1], 7: trim[2], 8: trim[3] }));
/** Two dark colorings are stronger on him: with so much skin, Cobalt's passed for Midnight and Royal's for dark Midnight. */
const STRONGER = {
  "cobalt-secondary": { 1: "#3f63d6", 2: "#142f94", 3: "#0c1f6c", 4: "#061046" },
  "royal-secondary": { 1: "#643497", 2: "#3a1865", 3: "#270f46", 4: "#18082e" },
} as const;
const stronger = (look: keyof typeof STRONGER) => lazyTable(() => ({ ...looks[look], ...STRONGER[look] }));

export const OCTOPUS: Character = {
  id: "champion-octopus",
  boss: true,
  name: "The Octopus",
  w: GOD_KING.w,
  h: GOD_KING.h,
  foot: GOD_KING.foot,
  palette: OCTOPUS_PALETTE,
  halo: "#453c50",
  looks: { black: OCTOPUS_BLACK, ...looks, "cobalt-secondary": stronger("cobalt-secondary"), "royal-secondary": stronger("royal-secondary") },
  parts: PARTS,
  anims: ANIMS,
};

/** Where his chips fly from, from the top left of his square, in squares: beside his drill's bar as it hammers, and its point as he holds it up (KING_TIP). */
export const OCTOPUS_TIP = { point: [-8 / SIZE, 34 / SIZE], raised: [on(UP, 0, DRILL_LONG)[0] / SIZE, on(UP, 0, DRILL_LONG)[1] / SIZE] } as const;
/** The part of him his banners show. */
export const OCTOPUS_PORTRAIT = { x: OX + 5, y: OY - 3, w: 50, h: 37 } as const;
