/**
 * The T-Rex, a champion (champions.ts), the fifth silly one: the proud king of the dinosaurs, very excited about his toy airplane and touchy
 * about his arms (Eric, Dec 29: "slightly like cute looking, but like still realistic, so he doesn't just look like a psycho";
 * docs/decisions/2026-12-29-t-rex-champion.md). A big animal, heavy in the hip and the tail, with friendly eyes and two very small arms.
 *
 * In the God King's frame (60 x 60, feet at the bottom center), light from the top left, turned toward the board. Only the God King's timing
 * is his (`likeKing`: the frames' times and cues); the moves are his own. His arms can't lift the airplane over his head, so he holds it up
 * on the end of his nose. In his Last Stand he digs in and the blows bounce off his hide, until he goes over on his back, his feet in the air.
 *
 * His hide (`1a234`) is the cloth of a chroma; his stripes (`567`) and his airplane (`tTu`, its wings `890`) are the trim. His belly, teeth,
 * claws, eyes and tongue keep their colors. The `black` look, his own secondary colors, is a dark forest hide with amber stripes.
 */
import { canvas, toGrid, type Canvas } from "./paint.ts";
import { chromaLooks, oklab, type Ramp } from "./champion-chromas.ts";
import { GOD_KING, GOD_KING_BOX, type GodKingAnim, type KingBeat } from "./god-king.ts";
import { likeKing } from "./champion-frames.ts";
import { lazyAnim, partSize, type Anim, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";

export const T_REX_PALETTE = {
  k: "#120f14", // outline
  1: "#a9d06a", // his hide, light to dark
  a: "#a9d06a", // the wider part of its light
  2: "#6fa543",
  3: "#477a36",
  4: "#2c5230",
  5: "#3f6d2c", // his stripes, light to dark
  6: "#2b5226",
  7: "#1d3b22",
  t: "#ff8a72", // his airplane
  T: "#e23f38",
  u: "#a8242f",
  8: "#ff8a72", // and its wings
  9: "#e23f38",
  0: "#a8242f",
  p: "#fbf0cf", // belly, light to dark
  q: "#ecd6a0",
  r: "#c9a970",
  R: "#96774a",
  O: "#ffffff", // teeth and glints
  S: "#e6ddc4", // claws
  s: "#b3a684",
  o: "#1d1620", // pupils, the inside of his nose
  y: "#ffd95a", // his eyes
  Y: "#e8952a",
  h: "#f08a86", // tongue
  H: "#8a2f3c", // the inside of his mouth
  e: "#4e1826",
  m: "#cfd6e2", // the propeller and wheels
  M: "#7a859a",
  w: "#f2c79c", // a plaster
  W: "#cf9a6c",
  c: "#f3e6cf", // dust and stars
  C: "#cdb691",
  g: "#ffe98a",
} as const;

/** His own secondary colors: a dark forest hide with amber stripes, and a yellow airplane. */
export const T_REX_BLACK = { 1: "#5d8a78", a: "#5d8a78", 2: "#345a52", 3: "#223f3d", 4: "#16292b", 5: "#f0a43c", 6: "#c9742a", 7: "#8a4a20", t: "#ffe58a", T: "#f2b632", u: "#b97a1c", 8: "#ffe58a", 9: "#f2b632", 0: "#b97a1c" } as const;

type Pt = readonly [number, number];
const { x: OX, y: OY, size: SIZE } = GOD_KING_BOX;
const round = Math.round;

type Put = (x: number, y: number, key: string) => void;
const PAD = 34;
const PARTS: Record<string, Part> = {};
const places = new Map<string, Layer>();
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
const rows = (put: Put, x: number, y: number, grid: readonly string[]) => grid.forEach((r, j) => [...r].forEach((c, i) => c !== "." && put(x + i, y + j, c)));

// ---- Clay: a shape of round limbs melted together, lit from the top left as one body.

/** A joint of a limb: where, how thick, and how far toward us. */
type Joint = readonly [x: number, y: number, r: number, z?: number];
/** Where a pixel is on the clay: how light (0 to 1), and on the limb nearest: which, how far along it (in pixels), and across (-1 to 1, 1 the side to the right of the way it runs). */
interface Spot {
  light: number;
  limb: number;
  along: number;
  across: number;
  /** How thick that limb is there. */
  r: number;
}
const smax = (a: number, b: number, k: number) => Math.max(a, b) + Math.max(0, k - Math.abs(a - b)) ** 2 / (4 * k);
function clay(put: Put, limbs: readonly (readonly Joint[])[], key: (s: Spot, x: number, y: number) => string, melt = 4) {
  const all = limbs.flat();
  const [x0, x1] = [Math.floor(Math.min(...all.map((j) => j[0] - j[2]))) - 3, Math.ceil(Math.max(...all.map((j) => j[0] + j[2]))) + 3];
  const [y0, y1] = [Math.floor(Math.min(...all.map((j) => j[1] - j[2]))) - 3, Math.ceil(Math.max(...all.map((j) => j[1] + j[2]))) + 3];
  const w = x1 - x0 + 1;
  const at = (px: number, py: number) => {
    let [depth, high] = [-99, -99];
    let [best, limb, along, across, thick] = [-99, 0, 0, 0, 1];
    limbs.forEach((joints, n) => {
      let run = 0;
      for (let i = 0; i < Math.max(1, joints.length - 1); i++) {
        const [ax, ay, ar, az = 0] = joints[i]!;
        const [bx, by, br, bz = 0] = joints[i + 1] ?? joints[i]!;
        const [dx, dy] = [bx - ax, by - ay];
        const long = Math.sqrt(dx * dx + dy * dy);
        const t = long ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (long * long))) : 0;
        const r = ar + (br - ar) * t;
        const [ex, ey] = [px - ax - dx * t, py - ay - dy * t];
        const far = Math.sqrt(ex * ex + ey * ey);
        const q = 1 - (far / r) ** 2;
        const z = az + (bz - az) * t + (q >= 0 ? r * Math.sqrt(q) : -r * Math.sqrt(-q));
        depth = smax(depth, r - far, melt * 0.6);
        high = smax(high, z, melt);
        if (r - far > best) [best, limb, along, across, thick] = [r - far, n, run + t * long, long ? (ey * dx - ex * dy) / long / r : 0, r];
        run += long;
      }
    });
    return { depth, high, limb, along, across, r: thick };
  };
  const field = Array.from({ length: (y1 - y0 + 1) * w }, (_, i) => at(x0 + (i % w) + 0.5, y0 + Math.floor(i / w) + 0.5));
  for (let y = y0 + 1; y < y1; y++)
    for (let x = x0 + 1; x < x1; x++) {
      const i = (y - y0) * w + x - x0;
      const f = field[i]!;
      if (f.depth <= 0) continue;
      const slope = (a: number, b: number) => Math.max(-3, Math.min(3, (Math.max(f.high - 5, field[a]!.high) - Math.max(f.high - 5, field[b]!.high)) / 2));
      const [gx, gy] = [slope(i + 1, i - 1), slope(i + w, i - w)];
      const n = Math.sqrt(gx * gx + gy * gy + 1);
      const light = Math.max(0, Math.min(1, 0.2 + (0.78 * (0.46 * gx + 0.56 * gy + 0.69)) / n));
      const k = key({ light, limb: f.limb, along: f.along, across: f.across, r: f.r }, x, y);
      if (k !== ".") put(x, y, k);
    }
}
const tone = (ramp: string, light: number): string => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor((1 - light) * ramp.length)))]!;
const HIDE = "111aaa22222233344";
const FAR = "2222333333444";
const STRIPE = "5555566666777";
const BELLY = "ppppppqqqqqrrR";
/** Deterministic noise (no trig, so every browser draws the same pixels). */
function hash(a: number, b: number): number {
  let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 13, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** His hide at a light, with a scale's edge here and there: `n` tells one part's scales from another's. */
function hide(light: number, x: number, y: number, n: number, ramp = HIDE): string {
  const [cx, cy] = [Math.floor((x + (Math.floor(y / 3) % 2) * 2) / 5), Math.floor(y / 3)];
  const scale = hash(cx + n * 31, cy) < 0.3 && y % 3 === 1 && (((x + (cy % 2) * 2) % 5) + 5) % 5 < 2;
  return tone(ramp, scale ? light - 0.2 : light);
}
/** A stripe's wedge across the way he runs: every `every` along, widest at his back and pointed at `to` across. */
const striped = (along: number, across: number, every: number, to: number, wide: number) => {
  const off = Math.abs((((along / every) % 1) + 1) % 1 - 0.5) * every;
  return across > to && off < wide * ((across - to) / (1 - to)) ** 0.7;
};
/** Stripes from the right, each pointed at (x, y), `long` to its base and half as thick there as `half`, dipping by `dip` a pixel. */
const wedged = (px: number, py: number, list: readonly (readonly [x: number, y: number, long: number, half: number, dip: number])[]) =>
  list.some(([x, y, long, half, dip]) => px >= x && Math.abs(py - y - (px - x) * dip) < half * Math.min(1, (px - x + 1) / long));

// ---- Him.

/** His tail from his hips to its tip: curled up behind him, up stiff as he throws himself about, or down. */
const TAILS = {
  rest: (out: number) => [[47, 49.5, 7], [53.6 + out * 0.3, 46.5, 5], [56.5 + out * 0.6, 39, 3.5], [55.5 + out, 31.5, 1.7]],
  up: (out: number) => [[47, 45, 7.4], [53.5, 38 + out * 0.4, 5.2], [57, 29 + out * 0.8, 3.4], [59, 20 + out, 1.8]],
  low: (out: number) => [[47, 50.5, 7], [53.5, 53.6, 4.8], [58 + out * 0.5, 55.4, 3], [59.5 + out, 52.5, 1.6]],
} as const satisfies Record<string, (out: number) => readonly Joint[]>;
/** His neck, back and tail in one, his belly to the front. `sway`: how far his tail's tip is out; `lean`: how far his neck is forward; `sink`: how far down he is, so nothing of him goes into the ground. */
const body = (tail: keyof typeof TAILS = "rest", sway = 0, lean = 0, sink = 0): Layer =>
  part(`body:${tail},${sway},${lean},${sink}`, (put) =>
    clay(
      put,
      [
        [[27 + lean, 18, 7], [31 + lean * 0.7, 26, 8.4], [34 + lean * 0.3, 35, 11.5], [39, 44, 11], ...TAILS[tail](sway)],
        [[26 + lean * 0.4, 34, 8], [27, 43, 9.4]],
      ].map((limb) => limb.map(([x, y, r]): Joint => [x!, Math.min(y!, 58.5 - sink - r!), r!])),
      ({ light, limb, along, across, r }, x, y) => {
        const edge = (y < 30 ? 25 + (y - 20) * 0.35 : 28.5 + (y - 30) * 0.12) + lean * Math.max(0, 40 - y) * 0.035;
        if (x < edge && y > 20) return tone(BELLY, light + 0.05 - ((y + Math.floor((x - 22) ** 2 / 26)) % 5 === 0 ? 0.3 : 0));
        if (limb === 0 && striped(along + 3.6, -across, 6, along > 42 ? -0.4 : -0.15, Math.min(1.8, r * 0.55))) return tone(STRIPE, light);
        return hide(light, x, y, 1);
      },
    ),
  );

const leg = ([x, y]: Pt = [0, 0]): Layer =>
  part(`leg:${x},${y}`, (put) => {
    clay(put, [[[39 + x * 0.2, 43 + y * 0.25, 9.4], [40 + x * 0.6, 49 + y * 0.6, 6], [38.5 + x, 55 + y, 4.6]]], ({ light }, px, py) =>
      py > 55 + y && px < 45 + x ? "." : wedged(px - x * 0.2, py - y * 0.25, [[34.5, 36, 9, 1.8, 0.15], [35, 41.7, 9, 1.8, 0.06], [36.5, 47.3, 8, 1.7, -0.04]]) ? tone(STRIPE, light) : hide(light, px, py, 2));
    rows(put, 30 + x, 55 + y, ["...11222233..", ".112222222333.", "11223222322333", "OS22OS22OS2344"]);
  });
const legFar = ([x, y]: Pt = [0, 0]): Layer =>
  part(`legFar:${x},${y}`, (put) => {
    clay(put, [[[24 + x * 0.2, 43 + y * 0.25, 7.4], [22 + x * 0.6, 49 + y * 0.6, 5.4], [20.5 + x, 55 + y, 4.2]]], ({ light }, px, py) => (py > 55 + y ? "." : hide(light, px, py, 3, FAR)));
    rows(put, 12 + x, 55 + y, ["...22333344..", ".223333333444", "2233433343344", "Ss33Ss33Ss344"]);
  });

/** Each eye's rows and where it starts. */
const EYES = {
  bright: [15, 5, ["..ooo..", ".oOOyo.", "oOOoooo", "oyooooo", "oyoooYo", ".oYYYo.", "..ooo.."]],
  down: [15, 5, ["..ooo..", ".oyyyo.", "oyyyyyo", "oOOoooo", "oOooooo", ".ooooo.", "..ooo.."]],
  wide: [14, 4, ["..ooooo..", ".oOOOOOo.", "oOOyyyOOo", "oOyOOoyOo", "oOyOooyOo", "oOyoooyOo", "oOOYYYOOo", ".oOOOOOo.", "..ooooo.."]],
  fierce: [14, 4, ["......oo", "...ooooo", "oooooooo", "oooOOyo.", ".oyOooo.", ".oyooYo.", "..oooo.."]],
  happy: [15, 7, ["..ooo..", ".oo.oo.", "oo...oo"]],
  shut: [15, 8, ["o.....o", ".oo.oo.", "..ooo.."]],
  tight: [15, 6, ["oo.....", ".ooo...", "...ooo.", ".ooo...", "oo....."]],
  dizzy: [15, 5, ["oo...oo", ".oo.oo.", "..ooo..", ".oo.oo.", "oo...oo"]],
  sad: [15, 4, ["ooo....", "oooooo.", "oOOoooo", "oOOoooo", "oyoooYo", ".oYYYo.", "..ooo.."]],
} as const;
type Eyes = keyof typeof EYES;
/** How far down his snout is at `x` when its end is down by `tilt` (up: less than 0). */
const dip = (x: number, tilt: number) => (tilt * Math.max(0, 25 - x)) / 20;
/** His head: the skull and upper jaw. `wear`: his plasters, and a tooth gone. */
const skull = (eyes: Eyes = "bright", tilt = 0, wear = 0): Layer =>
  part(`skull:${eyes},${tilt},${wear}`, (put) => {
    const at = (x: number, y: number, r: number, z = 0): Joint => [x, y + dip(x, tilt), r, z];
    clay(
      put,
      [
        [at(25.5, 11, 9.6), at(14, 12.5, 6.8), at(6, 13, 5.8)],
        [[28, 17.5, 6.6]],
        [at(15, 5.2, 2.6, 5), at(21, 3.6, 3, 5)],
        [at(4.5, 9, 2.6, 3)],
      ],
      ({ light }, x, y) => {
        // The mouth: from under his nose, up at the cheek into a smile.
        if (y > (x < 19 ? 18 : 18 - (x - 19) * 0.6) + dip(x, tilt) && x < 23) return ".";
        if (wedged(x, y, [[23, 2.5, 8, 1.6, 0.4], [24.5, 8.5, 8, 1.6, 0.22], [25.5, 14.2, 8, 1.6, 0.08], [27, 19.5, 7, 1.4, -0.05]])) return tone(STRIPE, light);
        return hide(light, x, y, 4);
      },
      5,
    );
    const by = (x: number) => round(dip(x, tilt));
    rows(put, 2, 9 + by(3), ["oo", ".o"]);
    for (const [x, big] of [[2, 0], [6, 1], [10, 0], [14, 1], [18, 0]] as const) if (!(wear > 1 && x === 10)) rows(put, x, 18 + by(x), big ? ["OOS", "OO.", ".O."] : ["OS", "O."]);
    // The smile goes on into his cheek.
    rows(put, 23, 14, ["...4", "..4.", "44.."]);
    const [x, y, grid] = EYES[eyes];
    rows(put, x, y + by(18), grid);
    if (wear) rows(put, 25, 3, ["...ww", "..wWw", ".wWw.", "wWw..", "ww..."]);
    if (wear > 2) rows(put, 7, 10 + by(8), ["ww..", "wWw.", ".wWw", "..ww"]);
  });
/** How far down his jaw's end hangs at `x`, open by `open`. */
const drop = (x: number, open: number, tilt: number) => (open * (27 - x)) / 20 + dip(x, tilt);
/** His lower jaw, `open` pixels down at its end. */
const jaw = (open = 0, tilt = 0): Layer =>
  part(`jaw:${open},${tilt}`, (put) => {
    const at = (x: number, y: number, r: number): Joint => [x, y + drop(x, open, tilt), r];
    clay(put, [[[28, 17, 5], at(18, 20, 4), at(7, 20.5, 3.4)]], ({ light, across }, x, y) => (across < -0.25 ? tone(BELLY, light - 0.05) : hide(light - 0.12, x, y, 5)), 3);
    if (open > 3) for (const x of [5, 9, 13]) rows(put, x, round(16.6 + (x - 7) * -0.05 + drop(x, open, tilt)), [".O", "OS"]);
  });
/** The inside of his open mouth, and his tongue. */
const maw = (open: number, tilt: number): Layer =>
  part(`maw:${open},${tilt}`, (put) => {
    for (let x = 6; x < 24; x++) {
      const [top, foot] = [round(17 + dip(x, tilt)), round(19 + drop(x, open, tilt))];
      for (let y = top; y < foot; y++) put(x, y, x > 8 && y > foot - 4 - (x > 12 ? 1 : 0) ? "h" : y < top + 2 ? "e" : "H");
    }
  });

/** One of his tiny arms: a shoulder, an elbow and two claws. */
const arm = (hand: Pt, far = false, lean = 0): Layer =>
  part(`arm${far ? "Far" : ""}:${hand},${lean}`, (put) => {
    const [sx, sy] = [(far ? 20 : 24) + lean, far ? 31 : 31.5];
    clay(put, [[[sx, sy, 3], [(sx + hand[0]) / 2 + 1.5, Math.max(sy, hand[1]) + 1.8, 2.2], [hand[0], hand[1], 1.7]]], ({ light }) => tone(far ? FAR : HIDE, light + 0.05), 2);
    rows(put, hand[0] - 4, hand[1] - 2, ["SO..", "..S.", "SO..", "...."]);
  });

/** His toy airplane, its nose to the left: the far wing, the body and the near wing, each cut out from the other. `climb`: its nose up, a row in so many. */
const plane = ([x, y]: Pt, spin = 0, climb = 0): Layer[] => {
  const tip = (put: Put): Put => (climb ? (px, py, k) => put(px, py + round(((px - 9) * climb) / 10), k) : put);
  const name = climb ? `,${climb}` : "";
  return [
    part(`planeFar${name && `:${name}`}`, (put) => rows(tip(put), 8, 0, ["..0000", ".0000.", "0000.."])),
    part(`plane:${((spin % 3) + 3) % 3}${name}`, (put) => {
      const on = tip(put);
      rows(on, 1, 0, [
        "...............tT.",
        "..............tTTu",
        ".......SmM....tTTu",
        "..tttttmMMttttTTTu",
        "yTTTTTTTTTTTTTTTTu",
        "YTTTTTTTTTTTTTuuu.",
        ".uuTTTTTTTuuuuTTu.",
        "...uuuuuuu....uu..",
      ]);
      for (const j of spin % 3 === 0 ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] : spin % 3 === 1 ? [2, 3, 4, 5, 6, 7] : [4, 5]) on(0, j, j === 4 || j === 5 ? "M" : "m");
    }),
    part(`planeNear${name && `:${name}`}`, (put) => rows(tip(put), 4, 5, ["...89999.", "..89OO90.", ".89OO90..", "899990...", "00000...."])),
  ].map((l) => moved(l, x, y));
};
/** Where a blow lands. */
const star = ([x, y]: Pt): Layer => moved(part("star", (put) => rows(put, 0, 0, ["....y....", "y...g...y", ".y.ggg.y.", "..gOOOg..", "yggOOOggy", "..gOOOg..", ".y.ggg.y.", "y...g...y", "....y...."]), false), x - 4, y - 4);

// ---- Loose pixels.

const speck = (x: number, y: number, k: string): Speck => [OX + round(x), OY + round(y), k];
/** Bits thrown out from a point, `far` pixels at most, between two directions in degrees (0 up, 90 right). */
function bits([cx, cy]: Pt, far: number, from: number, to: number, n: number, seed: number, keys = "cCc"): Speck[] {
  return Array.from({ length: n }, (_, j) => j).flatMap((j) => {
    const a = ((from + (to - from) * ((j + 0.5 * hash(seed, j)) / n)) * Math.PI) / 180;
    const d = far * (0.45 + 0.55 * hash(seed + 1, j));
    const [x, y] = [cx + Math.sin(a) * d, cy - Math.cos(a) * d];
    const k = keys[j % keys.length]!;
    return j % 3 ? [speck(x, y, k)] : [speck(x, y, k), speck(x + 1, y, k), speck(x, y + 1, k)];
  });
}
/** Dust kicked up along the ground on either side of `cx`, `t` from 0 (thick) to 1 (gone). */
function dust(t: number, seed: number, wide = 20, cx = 29): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < 8; j++) {
    const side = j % 2 ? 1 : -1;
    const r = (3.8 - (j >> 1) * 0.5) * (1 - 0.5 * t);
    const [x0, y0] = [cx + side * (wide + (j >> 1) * 2.6 + 3 * t), 58.5 - r - hash(seed, j) * 3 - 3 * t];
    for (let y = round(y0 - r); y <= Math.min(59, y0 + r); y++)
      for (let x = round(x0 - r); x <= x0 + r; x++) if ((x - x0) ** 2 + (y - y0) ** 2 <= r * r && !(t > 0.4 && (x + y) % 2)) out.push(speck(x, y, x - x0 + y - y0 < 0 ? "c" : "C"));
  }
  return out;
}
/** A roar's rings, out from his mouth to the left. */
function roar(n: number, y = 22): Speck[] {
  return [0, 1].flatMap((ring) => {
    const r = 5 + ring * 4 + n * 2;
    return Array.from({ length: 7 }, (_, j) => (j - 3) * 13).flatMap((deg) => {
      const a = (deg * Math.PI) / 180;
      return (deg / 13 + ring) % 2 ? [] : [speck(3 - Math.cos(a) * r, y + Math.sin(a) * r, ring ? "C" : "c")];
    });
  });
}

// ---- Frames.

type Drawn = Omit<Frame, "ms" | "cue">;
/** His airplane: in his claws, on the end of his snout (`up` off it), or anywhere. */
type Fly = { at: "hand" | "snout" | Pt; up?: number; spin?: number; climb?: number; over?: boolean };
interface Pose {
  /** All of him right and down (a lunge, a leap). */
  x?: number;
  y?: number;
  /** Down on his knees: everything but his legs, in pixels. */
  sink?: number;
  lean?: number;
  tail?: keyof typeof TAILS;
  sway?: number;
  head?: Pt;
  tilt?: number;
  eyes?: Eyes;
  open?: number;
  wear?: number;
  hand?: Pt;
  handFar?: Pt;
  fly?: Fly | null;
  step?: Pt;
  stepFar?: Pt;
}
const HAND: Pt = [15, 34];
/** Where his airplane is in a pose, from the top left of his square: its own top left corner. */
function planeAt({ x = 0, y = 0, sink = 0, head: [hx, hy] = [0, 0], tilt = 0, hand = HAND, fly }: Pose): Pt {
  const { at = "hand", up = 0 } = fly ?? {};
  if (at === "hand") return [x + hand[0] - 19, y + sink + hand[1] - 8 - up];
  return at === "snout" ? [x + hx - 3, y + sink + hy - 3 + round(dip(6, tilt)) - up] : at;
}
function figure(p: Pose): Layer[] {
  const { x = 0, y = 0, sink = 0, lean = 0, tail, sway = 0, head = [0, 0], tilt = 0, eyes, open = 0, wear = 0, hand = HAND, fly = { at: "hand" } } = p;
  const dy = y + sink;
  const [hx, hy] = [x + head[0] + lean, dy + head[1]];
  const flown = fly ? plane(planeAt(p), fly.spin, fly.climb) : [];
  return [
    moved(legFar(p.stepFar), x, y),
    moved(arm(p.handFar ?? [hand[0] - 4, hand[1]], true, lean), x, dy),
    moved(body(tail, sway, lean, sink > 1 ? sink : 0), x, dy),
    moved(leg(p.step), x, y),
    ...(open > 1 ? [moved(maw(open, tilt), hx, hy)] : []),
    moved(jaw(open, tilt), hx, hy),
    moved(skull(eyes, tilt, wear), hx, hy),
    ...(fly?.over ? [] : flown),
    moved(arm(hand, false, lean), x, dy),
    ...(fly?.over ? flown : []),
  ];
}
/** A blow landing: he flashes white-red. */
const FLASH: Record<string, string> = { 1: "#ffffff", a: "#ffffff", 2: "#ffe3de", 3: "#ffb3a8", 4: "#e0685c", 5: "#ffd0c8", 6: "#ffb3a8", 7: "#e0685c" };
const inside = (s: readonly Speck[]) => s.filter(([x, y]) => y < OY + SIZE && x > 0 && x < GOD_KING.w - 1 && y > 0);
const show = (p: Pose, { specks = [], front = [], hit = false }: { specks?: readonly Speck[]; front?: readonly Layer[]; hit?: boolean } = {}): Drawn => ({ layers: [...figure(p), ...front], specks: inside(specks), pal: hit ? FLASH : {} });

/** Reared up, his nose in the air and his airplane balanced on the end of it: ready. */
const HELD: Pose = { head: [2, -1], tilt: -4, eyes: "fierce", open: 3, tail: "up", hand: [16, 30], handFar: [12, 29], fly: { at: "snout" } };
const heldFrame = (i: number, p: Partial<Pose> = {}): Drawn => {
  const beat = i % 6;
  return show({ ...HELD, sink: beat >= 3 ? 1 : 0, sway: beat % 3 === 1 ? 1 : 0, hand: beat % 2 ? [16, 30] : [16, 31], handFar: beat % 2 ? [12, 30] : [12, 29], fly: { at: "snout", up: [0, 1, 1, 0, 0, 1][beat]!, spin: i }, ...p });
};
/** The throw: his whole body wound back round an arm two inches long. */
const WIND: Pose = { x: 3, sink: 3, lean: 3, head: [2, 1], tilt: -2, eyes: "tight", tail: "low", hand: [20, 32], handFar: [16, 30], step: [3, 0], stepFar: [-1, -5], fly: { at: "hand", climb: 2, spin: 1 } };
/** And all of it flung at the board: the airplane's gone. */
const THROW: Pose = { x: -4, sink: 2, lean: -5, head: [-1, 3], tilt: 2, eyes: "wide", open: 7, tail: "up", hand: [10, 31], handFar: [6, 32], step: [6, -4], stepFar: [-2, 0], fly: null };
/** His foot up, his claws drawn back. */
const REAR: Pose = { x: 2, y: -1, head: [2, -2], tilt: -3, eyes: "fierce", open: 6, tail: "low", hand: [20, 27], handFar: [15, 26], step: [-7, -11], stepFar: [2, 1] };
/** Down it comes. */
const STOMP: Pose = { x: -3, sink: 3, lean: -3, head: [-1, 2], tilt: 2, eyes: "fierce", open: 7, tail: "up", hand: [11, 36], handFar: [7, 37], step: [-8, 0], stepFar: [3, 0] };

const SWAY = [0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0, -1, -1, -2, -2, -2, -1, -1, 0, 0, 1, 1, 1, 0] as const;
/** Standing by: he breathes, his tail sways, he looks his airplane over and flicks its propeller; then he smells something. */
function idleFrame(i: number): Drawn {
  const p: Pose = { sink: i >= 6 && i < 18 ? 1 : 0, sway: SWAY[i % 24]!, fly: { at: "hand", spin: i >= 6 && i < 12 ? i : 0 } };
  if (i === 2 || i === 21) return show({ ...p, eyes: "shut" });
  if (i >= 4 && i < 12) return show({ ...p, eyes: i > 8 ? "happy" : "down", tilt: i === 4 || i === 11 ? 1 : 2 });
  if (i >= 14 && i < 19) return show({ ...p, tilt: i % 2 ? -3 : -2, head: [0, -1], eyes: i < 16 ? "shut" : "bright" }, { specks: i % 2 ? [speck(-1, 6, "c"), speck(-3, 8, "c")] : [] });
  return show(p);
}

// ---- Down.

/** On his back, his legs in the air, first one kicking and then the other, and his airplane down on the end of his nose. */
function tipped(i: number, { eyes = "dizzy", y = 0, landed = true }: { eyes?: Eyes; y?: number; landed?: boolean } = {}): Layer[] {
  const kick = [0, 1, 3, 4, 3, 1][i % 6]!;
  const limbUp = (name: string, x: number, lift: number, far: boolean): Layer =>
    part(`${name}:${lift}`, (put) => {
      const [fx, fy] = [x - 3 + lift * 0.5, 29 - lift];
      clay(put, [[[x, 46, far ? 7.6 : 9.2], [x - 1, 38 - lift * 0.4, far ? 5.4 : 6], [fx + 1, fy + 3, 4.6]]], ({ light }, px, py) => (py < fy + 1 ? "." : hide(light, px, py, 2, far ? FAR : HIDE)));
      // His sole up, his claws to the left.
      rows(put, round(fx) - 7, round(fy) - 2, far ? ["Ss33Ss33Ss33.", "2233433343334", ".223333333344", "...22333344.."] : ["OS11OS11OS11.", "1122322232223", ".112222222333", "...11222233.."]);
    });
  const trunk = part("lying", (put) =>
    clay(put, [[[45, 49, 8], [35, 47.5, 11], [22, 48, 10.6], [11, 52.5, 6], [3, 55.6, 3.6], [-3, 57, 2]]], ({ light, along, across, r }, x, y) => {
      if (y < 44 + (x - 30) ** 2 / 60 && x > 14) return tone(BELLY, light + 0.05 - (x % 5 === 0 ? 0.3 : 0));
      return striped(along, -across, 7, 0.05, r * 0.4) ? tone(STRIPE, light) : hide(light, x, y, 1);
    }),
  );
  // (His head turned a quarter with its nose up: it lies on the back of it.)
  const [open, sag] = [4, 21];
  const up = (l: Layer): Layer => {
    const [w] = partSize(PARTS[l.part]!, 1);
    return moved({ ...l, rot: 1, x: OX + 59 - (l.y - OY) - (w - 1), y: OY + (l.x - OX) }, 1, sag);
  };
  const limp = (name: string, x: number, far: boolean) =>
    part(name, (put) => {
      clay(put, [[[x, 41, 3], [x - 3, 36 + (far ? -1 : 0), 2.2], [x - 6, 37, 1.7]]], ({ light }) => tone(far ? FAR : HIDE, light + 0.05), 2);
      rows(put, x - 10, 36, ["SO", "..", "SO"]);
    });
  return [
    limbUp("upFar", 30, 4 - kick, true),
    limp("limpFar", 44, true),
    trunk,
    limbUp("upNear", 18, kick, false),
    up(maw(open, 0)),
    up(jaw(open, 0)),
    up(skull(eyes, 0, 3)),
    limp("limpNear", 40, false),
    ...(landed ? plane([37, 12], i % 6 === 2 ? 1 : i % 6 === 3 ? 2 : 0) : []),
  ].map((l) => moved(l, 0, y));
}
const fallenFrame = (i: number): Drawn => ({ layers: tipped(i, { eyes: i % 6 === 4 ? "shut" : "dizzy" }), specks: [] });

/** The blows' places on him, one after another. */
const BLOWS: readonly Pt[] = [[8, 9], [45, 40], [22, 40], [30, 6], [54, 44], [36, 50], [12, 16]];
/** His Last Stand, by the King's beats: down with a stomp and a roar, then he holds, and the blows bounce off his hide; at last over he goes, and his airplane comes down on him. */
function lastStandFrame(b: KingBeat, i: number, k: number): Drawn {
  if (b.fallen !== undefined) return fallenFrame(b.fallen);
  if (i === 0) return show({ y: -4, eyes: "fierce", open: 6, tail: "up", hand: [16, 34], handFar: [11, 33], step: [-3, -5], stepFar: [-3, -4], fly: { at: "hand", spin: 1, climb: 3 } });
  if (b.arm === "plant" && b.flame !== "dim") {
    if (b.crouch === 4) return show({ sink: k ? 3 : 5, eyes: "fierce", open: k ? 5 : 2, tail: "low", hand: [16, 35], step: [2, 0], stepFar: [-3, 0] }, { specks: [...dust(k * 0.4, 3, 24), ...bits([28, 57], 24, -80, 80, 10, 5)] });
    return show({ sink: 1, lean: -3, head: [-1, 1], eyes: "tight", open: 9, tail: "up", hand: [15, 40], handFar: [10, 33], fly: { at: "hand", spin: k + 1 }, step: [2, 0], stepFar: [-3, 0] }, { specks: [...roar(k), ...dust(0.6 + 0.2 * k, 3, 24)] });
  }
  if (b.arm === "guard") {
    const wear = Math.min(3, b.cracks ?? 0);
    const tired = b.flame === "dim";
    const stand: Pose = { sink: 2, step: [2, 0], stepFar: [-3, 0], wear, tail: tired ? "low" : "rest", fly: { at: "hand", spin: i } };
    if (b.hit) {
      const at = BLOWS[(i * 3) % BLOWS.length]!;
      const left = at[0] < 28;
      return show({ ...stand, x: left ? 1 : -1, eyes: "tight", open: tired ? 3 : 1, fly: { at: "hand", spin: 0 } }, { hit: true, front: [star(at)], specks: bits(at, 15, left ? -150 : 10, left ? -10 : 150, 11, i, "Ogc") });
    }
    if (tired) return show({ ...stand, sink: 3, head: [0, 1], tilt: 2, eyes: i % 4 < 2 ? "dizzy" : "sad", open: 3 });
    if (wear) return show({ ...stand, eyes: i % 4 < 2 ? "fierce" : "bright", open: i % 4 < 2 ? 4 : 0 });
    // Before them: he waits, stamps a foot and shakes his tiny fists.
    const cross = i % 12 >= 5;
    return show({ ...stand, sink: cross && i % 2 ? 1 : 2, sway: SWAY[i % 24]!, eyes: cross ? "fierce" : "bright", open: cross ? 3 + (i % 2) * 2 : 0, hand: cross ? (i % 2 ? [15, 31] : [15, 35]) : HAND, step: cross && i % 4 === 1 ? [0, -4] : [2, 0] }, { specks: cross && i % 4 === 2 ? dust(0.6, i, 12, 38) : [] });
  }
  // Beaten: he reels, his airplane out of his claws and round his head.
  const loose = (n: number): Fly => ({ at: ([[-4, -12], [20, -16], [38, -8], [18, -2]] as const)[n % 4]!, spin: n, climb: [3, 0, -3, 0][n % 4]!, over: true });
  if (b.arm === "low") {
    if (!b.dx) return show({ sink: 3, wear: 3, head: [0, 2], tilt: 3, eyes: "dizzy", open: 3, tail: "low", hand: [17, 38] });
    return show({ x: b.dx * 2 + (k ? 1 : 0), sink: 2, lean: b.dx, wear: 3, head: [b.dx, k], tilt: b.dx > 0 ? -3 : 3, eyes: "dizzy", open: 4, tail: b.dx > 0 ? "up" : "low", hand: [18, 36], handFar: [13, 37], step: b.dx > 0 ? [2, 0] : [1, -5], stepFar: b.dx > 0 ? [-3, -5] : [-3, 0], fly: loose(b.dx > 0 ? 2 + k : k) });
  }
  if (b.crouch === 5) return show({ x: k ? 4 : 2, sink: k ? 2 : 1, wear: 3, lean: k ? 4 : 2, head: [1, -1], tilt: k ? -6 : -4, eyes: "wide", open: 5, tail: "low", hand: [17, 27], handFar: [12, 26], step: [0, k ? -6 : 0], stepFar: [-5, k ? -9 : -4], fly: loose(1) });
  return { layers: [...tipped(0, { eyes: "wide", y: k ? 0 : -6, landed: false }), ...plane(k ? [37, 2] : [34, -12], k + 1, -3)], specks: k ? inside([...dust(0.1, 13, 24), ...bits([28, 57], 22, -80, 80, 9, 14)]) : [] };
}

/** Tapped with no charges left: his airplane is on the ground, and his arms won't reach; he gives up, and stands by again (400 ms). */
const cant = lazyAnim(() => {
  const reach: Pose = { sink: 5, lean: -4, head: [2, 2], tilt: 1, eyes: "tight", tail: "up", step: [3, 0], stepFar: [4, 0], fly: { at: [-6, 49], over: true } };
  return {
    loop: false,
    frames: [
      ...[0, 1, 2].map((i) => ({ ms: 80, ...show({ ...reach, sink: 5 + (i % 2), hand: i % 2 ? [11, 39] : [13, 36], handFar: i % 2 ? [9, 35] : [6, 38] }, { specks: [speck(24 + i, 1 - i, "m"), speck(28 + i, 3 - i, "m")] }) })),
      { ms: 80, ...show({ ...reach, sink: 3, lean: -2, eyes: "sad", hand: [15, 38], handFar: [10, 38] }) },
      { ms: 80, ...show({ eyes: "sad", sink: 1 }) },
    ],
  };
});

const like = (name: GodKingAnim, frame: (b: KingBeat, i: number, k: number) => Drawn, split?: (i: number) => number) => likeKing(name, frame, split);
/** Two pictures for his landing and his roar, and (counted from the end, as the blows before them vary) for his reeling and his going over. */
const standSplit = (name: GodKingAnim) => (i: number): number => {
  const left = GOD_KING.anims[name]!.frames.length - i;
  return i === 1 || i === 2 || (left >= 3 && left <= 6) ? 2 : 1;
};
const ANIMS: Record<GodKingAnim | "cant", Anim> = {
  cant,
  idle: like("idle", (_, i) => idleFrame(i)),
  // Down on both feet: the ground jumps, he roars, and there he stands.
  appear: like("appear", (_, i, k) => {
    if (i === 0) return show({ sink: k ? 5 : 3, eyes: "tight", tail: "low", hand: [16, 37], step: [2, 0], stepFar: [-3, 0] }, { specks: [...dust(k * 0.3, 1, 24), ...bits([28, 57], 20, -80, 80, 10, 2)] });
    if (i === 1) return show({ sink: 1, head: [0, -1], tilt: -2, eyes: "tight", open: k ? 9 : 6, tail: "up", hand: [16, 38], handFar: [12, 32], fly: { at: "hand", spin: k } }, { specks: [...roar(k, 19), ...dust(0.6, 1, 24)] });
    return show({ eyes: k ? "bright" : "happy" }, { specks: dust(0.8, 1) });
  }, () => 2),
  // A toss, and his airplane comes down on the end of his nose.
  raise: like("raise", (_, i, k) => {
    if (i === 0) return show({ sink: k ? 3 : 2, eyes: "down", tilt: 1, hand: k ? [14, 36] : [15, 35], tail: "low", fly: { at: "hand", spin: k } });
    if (i === 1) return show({ ...HELD, open: 5, hand: [15, 28], fly: { at: "snout", up: 9, spin: 1, climb: 3 } });
    return show({ ...HELD, sink: k ? 1 : 0, open: k ? 3 : 6, fly: { at: "snout", up: k ? 0 : 3, spin: 2 + k } }, { specks: k ? [] : roar(0, 18) });
  }, (i) => (i === 1 ? 1 : 2)),
  raised: like("raised", (_, i) => heldFrame(i)),
  // Wound back slowly; then all of him goes forward, and nearly over.
  point: like("point", (_, i, k) => {
    if (i === 0) return show(WIND);
    if (i === 1) return show(THROW, { specks: dust(0.4, 11, 14, 24) });
    if (i === 2) return show({ ...THROW, x: k ? -5 : -4, sink: 3, head: [-1, k ? 4 : 3], open: k ? 5 : 7, step: k ? [7, -8] : [6, -6], hand: k ? [9, 34] : [10, 32] }, { specks: k ? [] : dust(0.7, 11, 16, 24) });
    if (i === 3) return show({ x: k ? 0 : -2, sink: 1, eyes: "happy", open: k ? 3 : 4, tail: k ? "rest" : "up", hand: [16, 30], handFar: [12, 29], fly: null });
    // (Nose up for it; it's back on it as he stands by again, once the one he threw is off the board.)
    return show({ ...HELD, eyes: "bright", fly: null });
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // One a hit: his airplane up off his nose, both claws across, his foot down; and he's under it again as it lands.
  slash: like("slash", (_, i, k) => {
    if (i === 0) return show({ ...REAR, fly: { at: "snout", up: 6, spin: 1 } });
    if (i === 1) return show({ ...REAR, x: -2, head: [0, -1], hand: k ? [11, 36] : [14, 28], handFar: k ? [7, 37] : [10, 26], step: [-9, k ? -5 : -10], fly: { at: "snout", up: 10, spin: 2 } }, { specks: swipe(k) });
    if (i === 2) return show({ ...STOMP, sink: 3 + (k ? 0 : 1), fly: { at: [0, k ? -15 : -17], spin: k } }, { specks: [...dust(k ? 0.6 : 0.1, 21, 14, 27), ...(k ? [] : [...swipe(2), ...bits([26, 57], 16, -80, 80, 8, 9)])] });
    if (i === 3) return show({ ...STOMP, x: k ? 0 : -2, lean: k ? 0 : -2, sink: 2, open: 4, head: k ? [1, 0] : [0, 1], tilt: k ? -2 : 0, step: k ? [-3, 0] : [-6, 0], hand: [15, 33], handFar: [11, 33], fly: { at: [0, k ? -9 : -13], spin: k + 1 } });
    return show({ ...HELD, fly: { at: "snout", up: 2, spin: 2 } });
  }, (i) => (i && i < 4 ? 2 : 1)),
  // Down off his nose and into his claws.
  lower: like("lower", (_, i, k) =>
    i === 0 ? show({ tilt: k ? 0 : -2, eyes: "happy", hand: [15, 31], fly: { at: k ? [-5, 14] : [-4, 2], spin: 1, climb: k ? -3 : 0, over: true } })
    : show({ eyes: k ? "bright" : "happy", sink: k ? 0 : 1, fly: { at: "hand", spin: k ? 0 : 1 } }), () => 2),
  // Down low, then up, his legs running in the air and his airplane out in front as if it pulled him.
  leap: like("leap", (_, i, k) => {
    if (i === 0) return show({ sink: k ? 5 : 3, head: [0, 1], eyes: "fierce", tail: "low", hand: [16, 37], fly: { at: "hand", spin: k + 1 } });
    return show({ y: i === 1 ? -5 : -8, tilt: -3, eyes: "wide", open: 6, tail: "up", sway: k % 2, hand: [13, 32], handFar: [9, 30], step: k % 2 ? [-6, -4] : [4, -1], stepFar: k % 2 ? [5, -1] : [-5, -4], fly: { at: "hand", spin: k, climb: 4 } }, { specks: i === 1 ? dust(0.3 + 0.4 * k, 6) : [] });
  }, (i) => (i === 2 ? 4 : 2)),
  lastStand: like("lastStand", lastStandFrame, standSplit("lastStand")),
  lastStandAttacked: like("lastStandAttacked", lastStandFrame, standSplit("lastStandAttacked")),
  fallen: like("fallen", (_, i) => fallenFrame(i)),
  // He rocks, once, twice, throws himself onto his feet, shakes it off, and roars.
  rise: like("rise", (_, i, k) => {
    if (i === 0) return fallenFrame(0);
    if (i === 1) return { layers: tipped(k ? 3 : 0, { eyes: k ? "tight" : "wide", landed: false }).map((l) => moved(l, k ? 3 : -2, k ? -2 : -1)).concat(plane(k ? [28, -8] : [34, 4], k + 1, 3)), specks: inside(dust(0.5, 41, 24)) };
    if (i === 2) return show({ y: k ? -3 : -8, eyes: k ? "wide" : "tight", open: 3, wear: 1, tail: "up", hand: [16, 28], handFar: [12, 27], step: [3, -2], stepFar: [-4, -2], fly: { at: k ? [2, -16] : [16, -20], spin: k, over: true } });
    if (i === 3) return show({ sink: k ? 1 : 4, head: [k ? 1 : -1, 0], eyes: "shut", wear: 1, hand: [15, 31], fly: { at: k ? [-3, -6] : [-1, -12], spin: k + 1, over: true } }, { specks: dust(k ? 0.8 : 0.2, 43) });
    return heldFrame(k, { eyes: "fierce", open: k ? 7 : 4 });
  }, (i) => (i === 0 ? 1 : 2)),
  // His portraits: his airplane on the end of his nose; and battle-worn, in plasters, his airplane crashed on his head.
  portrait: like("portrait", () => show({ ...HELD, eyes: "bright", open: 5, tail: "rest", fly: { at: "snout", spin: 1 } })),
  portraitHurt: like("portraitHurt", () => show({ wear: 3, eyes: "dizzy", tilt: 1, open: 3, sink: 1, hand: [15, 36], fly: { at: [19, -8], spin: 1, climb: -4, over: true } }, { specks: bits([28, -4], 11, -70, 70, 5, 51, "cCM") })),
};
/** The marks his claws leave in the air: two short curves before him, then fading. */
function swipe(n: number): Speck[] {
  return [0, 1].flatMap((claw) =>
    Array.from({ length: 11 }, (_, j) => j).flatMap((j) => {
      if ((n === 2 && j % 2) || (n === 0 && j > 6)) return [];
      const [x, y] = [9 - claw * 4 - 9 * Math.sin((j / 10) * Math.PI) * 0.8, 25 + j * 1.7 + claw];
      return [speck(x, y, n === 2 ? "C" : "O"), ...(n === 2 ? [] : [speck(x + 1, y, "g")])];
    }),
  );
}

/** The wider part of his hide's light: its lit color, but for a chroma whose light is another color than its cloth (Inferno, fire on black): there it's the cloth, or he'd be all fire. */
function litOf([lit, own]: Ramp): string {
  const [a, b] = [oklab(lit), oklab(own)];
  return Math.hypot(...a.map((v, i) => v - b[i]!)) > 0.25 ? own : lit;
}

export const T_REX: Character = {
  id: "champion-t-rex",
  boss: true,
  name: "T-Rex",
  w: GOD_KING.w,
  h: GOD_KING.h,
  foot: GOD_KING.foot,
  palette: T_REX_PALETTE,
  halo: "#40473a",
  looks: { black: T_REX_BLACK, ...chromaLooks(({ cloth, trim, wraps }) => ({ 1: cloth[0], a: litOf(cloth), 2: cloth[1], 3: cloth[2], 4: cloth[3], 5: trim[1], 6: trim[1], 7: trim[2], t: trim[0], T: trim[1], u: trim[2], 8: (wraps ?? trim)[0], 9: (wraps ?? trim)[1], 0: (wraps ?? trim)[2] })) },
  parts: PARTS,
  anims: ANIMS,
};

/** Where his airplane leaves from, from the top left of his square, in squares: out of his claws, and off the end of his nose (KING_TIP). */
export const T_REX_TIP = { point: [-8 / SIZE, 30 / SIZE], raised: [6 / SIZE, -9 / SIZE] } as const;
/** The part of him his banners show. */
export const T_REX_PORTRAIT = { x: OX - 6, y: OY - 11, w: 50, h: 37 } as const;
