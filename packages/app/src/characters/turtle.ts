/**
 * The Turtle, a champion (champions.ts), the fourth silly one: a very small lord whose shell is his castle (Eric, Dec 27: "the castle turtle
 * is sick"; docs/decisions/2026-12-27-turtle-champion.md). A rook of cut stone on his back with a flag, a lit window and his banner, and a
 * wooden spoon he carries as the King does his sword. The spoon is his catapult: he throws his own castle's stones with it.
 *
 * In the God King's frame (60 x 60, feet at the bottom center), light from the top left, turned a little toward the board. Only the God
 * King's timing is his (`likeKing`: the frames' times and cues), but for his calm standing loop (`idle`); the moves are his own. He's slow and proud, then
 * suddenly quick. In his Last Stand he pulls in and shuts the gate, only his eyes at the slit, and the blows land on the wall, until it's beaten and he tips onto his
 * back, his legs in the air, and waves a white flag.
 *
 * His stones (`1234`) are the cloth of a chroma; his flag, his banner (`tTuU`) and his castle's battlements and bands (`5678`) are the trim. His skin, belly, spoon and gate keep their
 * colors. The `black` look, his own secondary colors, is a castle at night with a gold flag.
 */
import { canvas, toGrid, type Canvas } from "./paint.ts";
import { chromaLooks } from "./champion-chromas.ts";
import { likeKing } from "./champion-frames.ts";
import { GOD_KING, GOD_KING_BOX, type GodKingAnim, type KingBeat } from "./god-king.ts";
import { lazyAnim, partSize, type Anim, type Character, type Frame, type Layer, type Part, type Speck } from "./sprite.ts";

export const TURTLE_PALETTE = {
  k: "#120d16", // outline
  a: "#c9f28e", // skin, light to dark
  b: "#8fd45c",
  c: "#54a544",
  d: "#2f7038",
  e: "#24522f", // mouth and brows
  h: "#ff9d8a", // blush and tongue
  o: "#231a2a", // eyes, and the dark inside his castle
  O: "#ffffff",
  S: "#cfd3de", // the white flag's folds
  p: "#fff6d8", // belly, light to dark
  q: "#f3dfa8",
  r: "#d3b272",
  R: "#a98550",
  w: "#e9bb7a", // wood
  W: "#b97c40",
  v: "#7d4c25",
  m: "#b9c2d0", // the gate's iron
  M: "#4b5366",
  y: "#fff7c2", // light
  Y: "#ffd34d",
  g: "#ff8f2b",
  1: "#fbf4e6", // his castle's stone
  2: "#d9cfc0",
  3: "#a99d94",
  4: "#6f6568",
  5: "#a99d94", // its two bands, and its battlements light to dark: stone, and his flag's colors in a chroma
  6: "#fbf4e6",
  7: "#d9cfc0",
  8: "#a99d94",
  t: "#7fb8ff", // his flag
  T: "#3a7de6",
  u: "#2453a8",
  U: "#17346e",
} as const;

/** His own secondary colors: the castle at night, and a gold flag. Everything else stays. */
export const TURTLE_BLACK = { 1: "#7c86a6", 2: "#555e7e", 3: "#3a4160", 4: "#232840", 5: "#3a4160", 6: "#7c86a6", 7: "#555e7e", 8: "#3a4160", t: "#ffe08a", T: "#f2b632", u: "#b97a1c", U: "#754812" } as const;

type Pt = readonly [number, number];
const { y: OY, size: SIZE } = GOD_KING_BOX;
/** He stands a pixel right of the King's place, so his feet are on the middle of the reveal's base (e2e/champion-open.spec.ts). */
const ASIDE = 1;
const OX = GOD_KING_BOX.x + ASIDE;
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
const PAD = 34;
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
/** A part of him as he stands, turned a quarter clockwise with all of him: on his back, his head to the right, his castle under him. */
function onBack(l: Layer): Layer {
  const [w] = partSize(PARTS[l.part]!, 1);
  return { ...l, rot: 1, x: OX + 59 - (l.y - OY) - (w - 1), y: OY + (l.x - OX) };
}

const tone = (ramp: string, light: number): string => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor((1 - light) * ramp.length)))]!;
/** A ball's light at (u, v) of its middle, each -1 to 1: 0 dark to 1 lit. */
const ball = (u: number, v: number): number => Math.max(0, Math.min(1, 0.2 + 0.78 * (-0.46 * u - 0.56 * v + 0.69 * Math.sqrt(Math.max(0, 1 - u * u - v * v)))));
function oval(put: Put, cx: number, cy: number, rx: number, ry: number, ramp: string, on: (x: number, y: number, u: number, v: number) => string | null = () => null) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const [u, v] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
      if (u * u + v * v <= 1) put(x, y, on(x, y, u, v) ?? tone(ramp, ball(u, v)));
    }
}
type Joint = readonly [x: number, y: number, r: number];
/** A limb from joint to joint, round, lit from the top left. */
function limb(put: Put, joints: readonly Joint[], ramp: string) {
  const xs = joints.map((j) => j[0]);
  const ys = joints.map((j) => j[1]);
  for (let y = Math.floor(Math.min(...ys) - 8); y <= Math.max(...ys) + 8; y++)
    for (let x = Math.floor(Math.min(...xs) - 8); x <= Math.max(...xs) + 8; x++) {
      let [best, key] = [9, ""];
      for (let i = 0; i + 1 < joints.length; i++) {
        const [[ax, ay, ar], [bx, by, br]] = [joints[i]!, joints[i + 1]!];
        const [dx, dy] = [bx - ax, by - ay];
        const t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / (dx * dx + dy * dy || 1)));
        const r = ar + (br - ar) * t;
        const [u, v] = [(x + 0.5 - ax - dx * t) / r, (y + 0.5 - ay - dy * t) / r];
        const d = Math.hypot(u, v);
        if (d <= 1 && d < best) [best, key] = [d, tone(ramp, ball(u, v))];
      }
      if (key) put(x, y, key);
    }
}
const rows = (put: Put, x: number, y: number, grid: readonly string[]) => grid.forEach((r, j) => [...r].forEach((c, i) => c !== "." && put(x + i, y + j, c)));
const SKIN = "abbccd";
const FAR_SKIN = "bbccdd";

// ---- Him.

/** His legs, a foot lifted or set out by (x, y). */
const leg = ([x, y]: Pt = [0, 0]): Layer =>
  part(`leg:${x},${y}`, (put) => {
    limb(put, [[19.5, 51, 4.8], [19 + x, 55 + y, 4.8]], SKIN);
    rows(put, 12 + x, 55 + y, ["..abbbbbbc..", ".abbbbbbbcc.", "abbbbbbbbccd", "pqcpqcpqcddd"]);
  });
const legFar = ([x, y]: Pt = [0, 0]): Layer =>
  part(`legFar:${x},${y}`, (put) => {
    limb(put, [[35.5, 51, 4.8], [35.5 + x, 55 + y, 4.8]], FAR_SKIN);
    rows(put, 30 + x, 55 + y, ["..bbbbbbcc..", ".bbbbbbbccc.", "bbbbbbbcccdd", "pqcpqcpqcddd"]);
  });
const tail = (): Layer => part("tail", (put) => limb(put, [[48, 51, 3.4], [54, 53, 2.2], [58, 51.5, 1]], "bccdd"));
/** His front: his castle's rim all round, and in it his belly's cream plates, a seam down the middle and three across. */
const trunk = (): Layer =>
  part("trunk", (put) => {
    oval(put, 26.5, 40, 15, 14.6, "1122334", (_, y) => (Math.abs(y - 33) < 1 || Math.abs(y - 41) < 1 || Math.abs(y - 48) < 1 ? "3" : null));
    oval(put, 25.5, 40, 11.8, 12.6, "pppqqqr", (_, y, u, v) => {
      const bow = round(y - 1.8 * (1 - u * u));
      if (u * u + v * v > 0.86) return u + v > 0.2 ? "R" : "r";
      if (bow === 32 || bow === 38 || bow === 44) return v > 0.1 ? "R" : "r";
      return Math.abs(u + 0.1) < 0.045 ? "r" : null;
    });
  });

/** Each pair of eyes: the left one's rows and the right one's, and where each starts. */
const EYES = {
  bright: [11, 9, [".ooo.", "oOOoo", "oOOoo", "ooooo", "ooooo", "oooOo", ".ooo."], 21, 9, ["..oo..", ".oOOo.", "oOOOoo", "oOOooo", "oooooo", ".ooOo.", "..oo.."]],
  // (A row taller than his bright ones: his look.)
  open: [11, 8, [".ooo.", "oOOOo", "oOOoo", "oOOoo", "ooooo", "ooooo", "oooOo", ".ooo."], 21, 8, ["..oo..", ".oOOo.", "oOOOOo", "oOOOoo", "oOOooo", "oooooo", ".ooOo.", "..oo.."]],
  wide: [10, 8, ["..ooo..", ".oOOOo.", "oOOOOOo", "oOooOOo", "oOooOOo", "oOOOOOo", ".oOOOo.", "..ooo.."], 20, 7, ["..oooo..", ".oOOOOo.", "oOOOOOOo", "oOOOOOOo", "oOooOOOo", "oOooOOOo", "oOOOOOOo", ".oOOOOo.", "..oooo.."]],
  shut: [11, 12, ["o...o", ".ooo."], 21, 12, ["o....o", ".oooo."]],
  happy: [11, 11, [".ooo.", "oo.oo", "o...o"], 21, 11, [".oooo.", "oo..oo", "o....o"]],
  tight: [11, 9, ["oo...", ".ooo.", "...oo", ".ooo.", "oo..."], 21, 9, ["....oo", "..ooo.", ".oo...", "..ooo.", "....oo"]],
  dizzy: [11, 10, ["o...o", ".o.o.", "..o..", ".o.o.", "o...o"], 21, 9, ["oo..oo", ".oooo.", "..oo..", ".oooo.", "oo..oo"]],
} as const;
/** Cross brows, down on his bright eyes: each column's lower row, the inner ends low. */
const BROWS: Readonly<Record<number, number>> = { 11: 10, 12: 10, 13: 11, 14: 11, 15: 12, 16: 12, 20: 12, 21: 12, 22: 11, 23: 11, 24: 10, 25: 10, 26: 9, 27: 9 };
/** Whether a pixel is on his crown, inside its edge: his brows never pass it. */
const onCrown = (x: number, y: number) => ((x + 0.5 - 24) / 13) ** 2 + ((y + 0.5 - 15.5) / 11.2) ** 2 < 0.9;
type Eyes = keyof typeof EYES | "fierce";
const MOUTHS = {
  shout: [12, 20, ["ee......ee", "eeeeeeeeee", ".eoooooooe", "..eohhhoe.", "...eeeee.."]],
  oh: [14, 21, [".eee.", "eoooe", "eoooe", ".eee."]],
  frown: [12, 22, ["..eeeeee..", ".e......e.", "e........e"]],
  grit: [12, 21, ["eeeeeeeeee", "eOOeOOeOOe", "eeeeeeeeee"]],
} as const;
type Mouth = keyof typeof MOUTHS | "smile";
/** His head, big and round, his beak a little to the left. `patch`: a bandage round his crown. */
const head = (eyes: Eyes = "bright", mouth: Mouth = "smile", patch = false): Layer =>
  part(`head:${eyes},${mouth}${patch ? ",patch" : ""}`, (put) => {
    limb(put, [[26, 29, 4.6], [24, 22, 5.6]], "ccddd");
    oval(put, 24, 15.5, 13, 11.2, "aabbbccd");
    // His cheeks and beak, lower and wider than his crown.
    oval(put, 20, 20, 11.5, 7, "aabbbbcc", (_, __, u, v) => (v < -0.35 && u > -0.5 ? "." : null));
    put(13, 18, "d"), put(16, 18, "d");
    if (mouth === "smile") for (const [x, y] of [[11, 21], [12, 22], [13, 23], [14, 23], [15, 23], [16, 23], [17, 23], [18, 23], [19, 23], [20, 23], [21, 22], [22, 21]] as const) put(x, y, "e");
    else {
      const [x, y, grid] = MOUTHS[mouth];
      rows(put, x, y, grid);
    }
    rows(put, 25, 19, ["hhh", ".hh"]);
    for (const [x, y] of [[28, 7], [31, 9], [30, 12], [33, 13], [26, 5]] as const) put(x, y, "c");
    if (patch) for (let x = 14; x <= 35; x++) for (let j = 0; j < 4; j++) if (((x + 0.5 - 24) / 13) ** 2 + ((4.5 + j + round((x - 14) / 7) - 15.5) / 11.2) ** 2 <= 1) put(x, 4 + j + round((x - 14) / 7), j === 3 || x > 32 ? "S" : "O");
    const [lx, ly, left, rx, ry, right] = EYES[eyes === "fierce" ? "bright" : eyes];
    const eye: typeof put = eyes === "fierce" ? (x, y, k) => y > (BROWS[x] ?? 0) && put(x, y, k) : put;
    rows(eye, lx, ly, left), rows(eye, rx, ry, right);
    if (eyes === "fierce") for (const [at, y] of Object.entries(BROWS)) for (const up of [0, 1]) if (onCrown(+at, y - up)) put(+at, y - up, "e");
  });

/** More of his neck, for a head held high. */
const neck = (): Layer => part("neck", (put) => limb(put, [[26, 29, 4.6], [25, 24, 5]], "ccddd"));

/** An arm: shoulder, elbow, hand. */
const armOf = (name: "armL" | "armR" | "backL" | "backR", [sx, sy]: Pt, [ex, ey]: Pt, [hx, hy]: Pt): Layer =>
  part(`${name}:${[sx, sy, ex, ey, hx, hy]}`, (put) => limb(put, [[sx, sy, 3.6], [ex, ey, 3.2], [hx, hy, name === "armL" ? 3.5 : 3.6]], SKIN));
const fist = ([x, y]: Pt): Layer => moved(part("fist", (put) => rows(put, 5, 32, [".abb.", "abbbc", "bcbcc", ".ccd."])), x - 7, y - 35);

/** Where his spoon's bowl is from his hand, `deg` clockwise from straight up. */
const BOWL = 18.8;
const along = ([x, y]: Pt, deg: number, by: number): Pt => [x + Math.sin((deg * Math.PI) / 180) * by, y - Math.cos((deg * Math.PI) / 180) * by];
const REST_DEG = -15.6;
/** His wooden spoon in his hand. */
function spoon(hand: Pt, deg: number): Layer {
  const [hx, hy] = [round(hand[0]), round(hand[1])];
  // (Painted at one hand and moved to the others.)
  const l = part(`spoon:${deg}`, (put) => {
    if (deg === REST_DEG) {
      for (let i = 0; i < 17; i++) put(8 - i * 0.28, 37 - i, "w"), put(9 - i * 0.28, 37 - i, "v");
      oval(put, 3, 17, 3.6, 4.6, "wwwWW", (_, __, u, v) => (Math.hypot(u - 0.05, v - 0.05) < 0.5 ? "W" : null));
      return;
    }
    const [dx, dy] = along([0, 0], deg, 1);
    // The handle's shaded side is the one away from the light.
    const steep = Math.abs(dy) > Math.abs(dx);
    for (let t = -2.5; t < 15.5; t += 0.5) {
      const [x, y] = [7.5 + dx * t, 35 + dy * t];
      put(x + (steep ? 1 : 0), y + (steep ? 0 : 1), "v");
    }
    for (let t = -2.5; t < 15.5; t += 0.5) put(7.5 + dx * t, 35 + dy * t, "w");
    const [cx, cy] = [7.5 + dx * BOWL, 35 + dy * BOWL];
    for (let y = Math.floor(cy - 5); y <= cy + 5; y++)
      for (let x = Math.floor(cx - 5); x <= cx + 5; x++) {
        const [px, py] = [x + 0.5 - cx, y + 0.5 - cy];
        const [u, v] = [(px * dy - py * dx) / 3.6, (px * dx + py * dy) / 4.6];
        const d = Math.hypot(u, v);
        if (d <= 1) put(x, y, d < 0.5 ? "W" : px + py > 2.6 ? "W" : "w");
      }
  });
  return moved(l, hx - 7, hy - 35);
}

/** A block of his castle, its middle at a point. */
const stone = ([x, y]: Pt): Layer => moved(part("stone", (put) => rows(put, 0, 0, [".111112.", "11111223", "11222223", "12222233", "22222334", "23333334", ".333444."])), x - 4, y - 3.5);

// ---- His castle.

/** The cracks the blows leave, each a zigzag down from (0 to 1 across, rows below the crown's foot). */
const CRACKS: readonly (readonly Pt[])[] = [
  [[0.24, 1], [0.32, 5], [0.22, 9], [0.3, 14]],
  [[0.86, 12], [0.76, 16], [0.84, 21], [0.78, 25]],
  [[0.6, 0], [0.66, 4], [0.58, 7]],
  [[0.12, 19], [0.2, 22], [0.13, 27], [0.18, 31]],
  [[0.92, 1], [0.84, 4], [0.9, 8]],
];
/** Which of the crown's teeth each wear has knocked off, from the left, and how many cracks show. */
const WEAR = [{ teeth: [], cracks: 0 }, { teeth: [3], cracks: 2 }, { teeth: [0, 3], cracks: 4 }, { teeth: [0, 2, 3], cracks: 5 }] as const;
type Wear = 0 | 1 | 2 | 3;
/** A rook of cut stone round x = `cx`, its crown's top at `top`: battlements, a neck, a wall that bulges as a shell does, a wide foot. */
function rook(put: Put, cx: number, top: number, foot: number, half: number, wear: Wear) {
  const tall = foot - top;
  const gone: readonly number[] = WEAR[wear].teeth;
  const inside = new Set<string>();
  for (let y = top; y <= foot; y++) {
    const r = y - top;
    const wall = half - 2.5 + 1.6 * Math.sin((Math.PI * (r - 10)) / (tall - 14));
    const w = r < 9 ? half + 0.5 : r === 9 ? half - 0.5 : r > tall - 3 ? half + 1.5 : r > tall - 5 ? half : wall;
    for (let x = Math.ceil(cx - w); x < cx + w; x++) {
      const u = (x + 0.5 - cx) / w;
      // The battlements: gaps three wide between four teeth. A tooth knocked off leaves a jagged stump.
      const step = x - Math.ceil(cx - half - 0.5);
      const tooth = step % 8;
      const lost = gone.includes(Math.floor(step / 8));
      if (r < 5 && (tooth >= 5 || (lost && r < 3 + (step % 2)))) continue;
      const light = 0.86 - 0.42 * (u + 0.35) - (r === 9 || r === 10 ? 0.3 : 0) - (r > tall - 3 ? 0.04 : 0);
      let key = tone("1122233", Math.max(0, light));
      if (r === 0 || (r === 5 && tooth >= 5)) key = u < 0.5 ? "1" : "2";
      if (r < 7) key = { 1: "6", 2: "7", 3: "8" }[key] ?? key;
      if (r === 8 || r === tall - 5) key = "5";
      // Courses of stone, each half a block on from the last.
      if (r > 10 && r < tall - 5) {
        const course = Math.floor((r - 11) / 6);
        const joint = (((x - round(cx) + 60 + (course % 2) * 4) % 8) + 8) % 8 === 0;
        if ((r - 11) % 6 === 5 || (joint && Math.abs(x + 0.5 - cx) < w - 2)) key = u > 0.4 ? "4" : "3";
        else if ((r - 11) % 6 === 0 && u < 0.2) key = "1";
      }
      put(x, y, key);
      inside.add(`${x},${y}`);
    }
  }
  for (const line of CRACKS.slice(0, WEAR[wear].cracks))
    line.slice(1).forEach(([x1, y1], j) => {
      const [x0, y0] = line[j]!;
      for (let t = 0; t <= 10; t++) {
        const x = round(cx - half + 2 * half * (x0 + ((x1 - x0) * t) / 10));
        const y = round(top + 5 + y0 + ((y1 - y0) * t) / 10);
        if (inside.has(`${x},${y}`)) put(x, y, "o");
        if (j === 1 && inside.has(`${x + 1},${y}`)) put(x + 1, y, "o");
      }
    });
}
/** On his back: a tiny lit window, arched, and his banner on the wall, a pawn on it. */
const shell = (wear: Wear = 0): Layer =>
  part(`rook:${wear}`, (put) => {
    rook(put, 43, 10, 53, 14, wear);
    rows(put, 47, 23, [".44.", "4YY4", "4yY4", "4Yg4", "4Yg4", "1111"]);
    rows(put, 45, 31, ["vvvvvvvvvv", ".tTTTTTTu.", ".tTTOOTTu.", ".tTTOOTTu.", ".tTTOOTTu.", ".tTOOOOTu.", ".tTTTTTTu.", ".tTTuuTTu.", ".tTu..TTu.", ".Tu....uu."]);
  });

const CLOTH = ["ttTTT.....", "tTTTTTTT..", "TTTTTTTTTu", "TTTTTTTu..", "TTTuu....."] as const;
/** How far each third of the flag is up or down as it flies: phase 0 is flat. */
const FLYING: readonly (readonly [number, number, number])[] = [[0, 0, 0], [0, 1, 1], [0, 1, 0], [0, 0, -1], [0, -1, -1], [0, -1, 0]];
/** His flag on its pole: flying (its phase), hanging limp, or its pole bent by the blows. */
const flag = (as: number | "limp" | "bent" = 0): Layer =>
  part(`flag:${as}`, (put) => {
    if (as === "bent") {
      for (let j = 0; j < 12; j++) put(46 + (11 - j) * 0.45, 2 + j, "v"), put(47 + (11 - j) * 0.45, 2 + j, "W");
      rows(put, 52, 2, ["tTTT......", "TTTTTT....", "uTTTTTT...", ".uTTTu....", "..uu......"]);
      return;
    }
    for (let j = 0; j < 14; j++) put(46, j, "v"), put(47, j, "W");
    if (as === "limp") return rows(put, 48, 1, ["tT..", "tTT.", "TTTu", "TTTu", ".TTu", ".TTu", ".TUu", "..Tu", "..u."]);
    CLOTH.forEach((r, j) => [...r].forEach((c, i) => c !== "." && put(48 + i, 1 + j + FLYING[as % 6]![Math.min(2, Math.floor(i / 3.4))]!, c)));
  });
/** The same flag on the shut castle. */
const SHUT_FLAG: Pt = [-13, 6];

type Peek = "ahead" | "left" | "right" | "shut" | "wide" | "dizzy" | "none";
/** His eyes at the slit, one at each end of it: the rows of one eye. */
const SLIT: Record<Peek, readonly [string, string, string]> = {
  ahead: ["oooo", "ooOO", "ooOo"],
  left: ["oooo", "ooOO", "ooOO"],
  right: ["oooo", "OOoo", "OOoo"],
  wide: ["OOOO", "OooO", "OooO"],
  shut: ["bbbb", "oooo", "bbbb"],
  dizzy: ["obbo", "boob", "obbo"],
  none: ["oooo", "oooo", "oooo"],
};
/** Shut in: his castle on the ground, his eyes at the slit, his gate `up` rows off the ground (20: open). */
const keep = (peek: Peek = "ahead", wear: Wear = 0, up = 0): Layer =>
  part(`keep:${peek},${wear},${up}`, (put) => {
    rook(put, 30, 16, 58, 18, wear);
    const [p, q, r] = SLIT[peek];
    const [s, f] = peek === "none" ? ["o", "o"] : ["b", "c"];
    const line = (eye: string) => `4${s}${s}${eye}${s.repeat(6)}${eye}${s}${s}4`;
    rows(put, 20, 26, ["4".repeat(20), `4${f}${s.repeat(16)}${f}4`, line(p), line(q), line(r), `4${f}${s.repeat(16)}${f}4`, "1".repeat(20)]);
    for (let y = 38; y <= 58; y++)
      for (let x = 21; x <= 38; x++) {
        const arch = y >= 46 || ((x + 0.5 - 30) / 9) ** 2 + ((y - 46) / 8) ** 2 <= 1;
        if (!arch) continue;
        const edge = x === 21 || x === 38 || (y < 46 && ((x + 0.5 - 30) / 7.6) ** 2 + ((y - 46) / 6.8) ** 2 > 1);
        const g = y + up;
        put(x, y, edge ? "4" : g > 58 ? "o" : g === 58 && up ? "M" : (x - 22) % 4 === 0 ? "v" : g === 44 || g === 53 ? ((x - 22) % 4 === 2 ? "m" : "M") : (x - 22) % 4 === 1 ? "w" : "W");
      }
  });
/** His toes sticking out on either side of it. */
const toes = (): Layer[] => [
  part("toeL", (put) => rows(put, 3, 54, ["..abbbbb", ".abbbbbb", "abbbbbbb", "abbbbbcc", "pqcpqcpc"])),
  part("toeR", (put) => rows(put, 49, 54, ["bbbbbc..", "bbbbbcc.", "bbbbbccc", "bbbbcccd", "pqcpqcpd"])),
];
/** Where a blow lands. */
const star = ([x, y]: Pt): Layer => moved(part("star", (put) => rows(put, 0, 0, ["....Y....", "Y...Y...Y", ".Y.yyy.Y.", "..yyyyy..", "YYyyyyyYY", "..yyyyy..", ".Y.yyy.Y.", "Y...Y...Y", "....Y...."]), false), x - 4, y - 4);

// ---- Loose pixels.

const speck = (x: number, y: number, k: string): Speck => [OX + round(x), OY + round(y), k];
/** Chips thrown out from a point, `far` pixels at most, between two directions in degrees (0 up, 90 right). */
function chips([cx, cy]: Pt, far: number, from: number, to: number, n: number, seed: number, keys = "1232"): Speck[] {
  return Array.from({ length: n }, (_, j) => j).flatMap((j) => {
    const a = ((from + (to - from) * ((j + 0.5 * hash(seed, j)) / n)) * Math.PI) / 180;
    const d = far * (0.45 + 0.55 * hash(seed + 1, j));
    const [x, y] = [cx + Math.sin(a) * d, cy - Math.cos(a) * d];
    const k = keys[j % keys.length]!;
    return j % 3 ? [speck(x, y, k)] : [speck(x, y, "1"), speck(x + 1, y, k), speck(x, y + 1, k), speck(x + 1, y + 1, "3")];
  });
}
/** Dust kicked up along the ground on either side of him, `t` from 0 (thick) to 1 (gone). */
function dust(t: number, seed: number, wide = 20): Speck[] {
  const out: Speck[] = [];
  for (let j = 0; j < 8; j++) {
    const side = j % 2 ? 1 : -1;
    const r = (3.6 - (j >> 1) * 0.5) * (1 - 0.5 * t);
    const [cx, cy] = [29 + side * (wide + (j >> 1) * 2.6 + 3 * t), 58.5 - r - hash(seed, j) * 3 - 3 * t];
    for (let y = round(cy - r); y <= Math.min(59, cy + r); y++)
      for (let x = round(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && !(t > 0.4 && (x + y) % 2)) out.push(speck(x, y, x - cx + y - cy < 0 ? "p" : "r"));
  }
  return out;
}
/** A glint: four short rays round a point. */
const glint = ([x, y]: Pt, r: number): Speck[] => [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([ux, uy]) => [speck(x + ux! * r, y + uy! * r, "y"), speck(x + ux! * (r + 1), y + uy! * (r + 1), "Y")]);

// ---- Frames.

interface Pose {
  /** All of him right and down (a lunge, a leap). */
  x?: number;
  y?: number;
  /** Down on his knees: everything but his legs, in pixels. */
  sink?: number;
  head?: Pt;
  eyes?: Eyes;
  mouth?: Mouth;
  patch?: boolean;
  /** His castle a beat behind him (or knocked). */
  shell?: Pt;
  wear?: Wear;
  flag?: Parameters<typeof flag>[0];
  /** His spoon's arm: elbow and hand; and the spoon, degrees clockwise from straight up. */
  arm?: readonly [Pt, Pt];
  deg?: number;
  /** The spoon behind his head. */
  over?: boolean;
  /** A stone in his spoon, this far off the bowl (up). */
  load?: number;
  /** His other arm: elbow and hand. */
  other?: readonly [Pt, Pt];
  step?: Pt;
  stepFar?: Pt;
}
const REST_ARM = [[11, 39], [7, 35]] as const;
const HIP = [[41, 41], [37, 46]] as const;
/** Where the spoon's bowl is in a pose. */
const bowl = ({ arm = REST_ARM, deg = REST_DEG }: Pose): Pt => along([arm[1][0] + 0.5, arm[1][1]], deg, BOWL);

function figure(p: Pose): Layer[] {
  const { x = 0, y = 0, sink = 0, head: [hx, hy] = [0, 0], shell: [sx, sy] = [0, 0], arm = REST_ARM, deg = REST_DEG, other = HIP, wear = 0 } = p;
  const dy = y + sink;
  const his = [...(hy < 0 ? [moved(neck(), x, dy)] : []), moved(head(p.eyes, p.mouth, p.patch), x + hx, dy + hy)];
  const spooned = [
    moved(spoon(arm[1], deg), x, dy),
    ...(p.load === undefined ? [] : [moved(stone(along(bowl(p), 0, 1 + p.load)), x, dy)]),
  ];
  return [
    moved(tail(), x, dy > 0 ? Math.min(3, dy) : dy),
    moved(flag(p.flag), x + sx, dy + sy),
    moved(shell(wear), x + sx, dy + sy),
    moved(legFar(p.stepFar), x, y),
    moved(trunk(), x, dy),
    moved(leg(p.step), x, y),
    moved(armOf("armL", [37, 34], ...other), x, dy),
    ...(p.over ? spooned : []),
    ...his,
    moved(armOf("armR", [18, 34], ...arm), x, dy),
    ...(p.over ? [] : spooned),
    moved(fist(arm[1]), x, dy),
  ];
}

type Drawn = Omit<Frame, "ms" | "cue">;
/** A blow landing: his castle flashes white-red. */
const FLASH: Record<string, string> = { 1: "#ffffff", 2: "#ffe3de", 3: "#ffb3a8", 4: "#e0685c", 5: "#ffb3a8", 6: "#ffffff", 7: "#ffe3de", 8: "#ffb3a8", t: "#ffe3de", T: "#ffb3a8", u: "#e0685c", U: "#e0685c", a: "#ffffff", b: "#ffe3de", c: "#ffb3a8", d: "#e0685c" };
const inside = (s: readonly Speck[]) => s.filter(([x, y]) => y < OY + SIZE && x > 0 && x < GOD_KING.w - 1 && y > 0);
const show = (p: Pose, { specks = [], behind = [], front = [], pal = {} }: { specks?: readonly Speck[]; behind?: readonly Layer[]; front?: readonly Layer[]; pal?: Record<string, string> } = {}): Drawn => ({
  layers: [...behind, ...figure(p), ...front],
  specks: inside(specks),
  pal,
});
/** His window's candle: it flickers. */
const CANDLE: readonly Record<string, string>[] = [{}, { g: "#ffb347" }, { Y: "#ffc23a", y: "#ffe88f" }];

/** The stone held up over his head, his spoon drawn back a little: ready to throw. */
const HELD: Pose = { eyes: "fierce", mouth: "grit", arm: [[8, 32], [5, 23]], deg: -4, load: 0 };
/** Wound up: he leans back, the spoon behind his head. */
const WIND: Pose = { x: 3, sink: 2, head: [2, 2], shell: [1, 1], eyes: "fierce", mouth: "grit", arm: [[8, 27], [6, 14]], deg: 44, load: 0, over: true, flag: 3, stepFar: [3, 0] };
/** The throw: one quick lunge at the board, his spoon flung out to the end. */
const THROW: Pose = { x: -5, sink: 1, head: [-3, 1], shell: [2, -1], eyes: "wide", mouth: "shout", arm: [[9, 30], [0, 28]], deg: -86, flag: 4, step: [-4, 0], stepFar: [4, 0] };
/** The spoon brought down hard before him. */
const WHACK: Pose = { x: -5, sink: 3, head: [-3, 2], shell: [1, -2], eyes: "fierce", mouth: "shout", arm: [[9, 38], [2, 41]], deg: -118, flag: 4, step: [-4, 0], stepFar: [4, 0] };

/** His castle's place in his portraits. */
const BESIDE: Pt = [-13, 0];
const heldFrame = (i: number, p: Partial<Pose> = {}): Drawn => show({ ...HELD, sink: i % 6 >= 3 ? 1 : 0, flag: i, load: i % 3 === 1 ? 1 : 0, mouth: i % 6 >= 3 ? "grit" : "shout", ...p }, { pal: CANDLE[i % 3] });

/** Standing by, a round of 24 beats (4.8 s): he breathes and sways a pixel, blinks once, his flag and candle stir. `look`: in this round he lifts his head slowly, his eyes a little more open, and settles again. */
const ROUND = 24;
const BEAT_MS = 200;
const SWAY = [0, 0, 0, -1, -1, -1, -1, -1, -1, -1, -1, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0] as const;
/** How far his head is up in the look, from beat 5 on. */
const LIFT = [1, 2, 2, 2, 2, 2, 2, 2, 2, 1] as const;
function idleRound(look: boolean): Frame[] {
  return Array.from({ length: ROUND }, (_, i) => i).flatMap((i): Frame[] => {
    const up = look ? (LIFT[i - 5] ?? 0) : 0;
    const p: Pose = { flag: i % 6, sink: i >= 6 && i < 18 ? 1 : 0, head: [up ? -1 : SWAY[i]!, -up], eyes: up ? "open" : "bright" };
    const drawn = { pal: CANDLE[[0, 0, 1, 0, 2, 1][i % 6]!] };
    if (i !== 19) return [{ ms: BEAT_MS, ...show(p, drawn) }];
    return [{ ms: 120, ...show({ ...p, eyes: "shut" }, drawn) }, { ms: BEAT_MS - 120, ...show(p, drawn) }];
  });
}
/** The look comes once in this many rounds: about once a minute (Eric, Dec 30). */
const LOOK_EVERY = 12;
/** (The same 24 drawings over and over, then the round with the look: 24 God King's loops in all.) */
const idle = lazyAnim(() => {
  const calm = idleRound(false);
  return { loop: true, frames: [...Array.from({ length: LOOK_EVERY - 1 }, () => calm).flat(), ...idleRound(true)] };
});

/** The white flag, tied to his spoon under its bowl, waving to the left: the power-ups he leaves you are shown on the other side. */
const whiteFlag = (phase: number): Layer =>
  part(`white:${phase}`, (put) => {
    for (let x = 0; x < 15; x++) {
      const at = (x + phase * 3) % 18;
      const y = x < 2 ? 0 : [0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0, -1, -1, -2, -2, -2, -1, -1][at]!;
      for (let j = 0; j < 9; j++) put(14 - x, j + y, j === 8 || (at > 5 && at < 9) ? "S" : "O");
    }
  });
/** Tipped over: flat on his castle, his legs in the air, first one kicking and then the other. `surrender`: with the white flag. */
function tipped(i: number, { eyes = "dizzy", mouth = "oh", y = 0, surrender = true }: { eyes?: Eyes; mouth?: Mouth; y?: number; surrender?: boolean } = {}): Layer[] {
  const kick = [0, 2, 4, 5, 4, 2][i % 6]!;
  // (Held halfway up the handle, so the flag is no higher than his castle's when he stands: over that is the clock on a phone.)
  const hand: Pt = surrender ? [21 + [0, 1, 1, 0, -1, -1][i % 6]!, 9] : [16, 8];
  const deg = surrender ? [-6, 2, 8, 8, 2, -6][i % 6]! : -50;
  const held = surrender ? along(hand, deg, -10.5) : hand;
  const foot = (name: string, lift: number, ramp: string, x0: number, y0: number): Layer =>
    part(`${name}:${lift}`, (put) => {
      const [fx, fy] = [x0 - 8 + lift * 0.4, y0 - 7 - lift];
      limb(put, [[x0, y0, 4.8], [fx + 1, fy + 2, 4.6]], ramp);
      // The sole, up and to the left, its claws at the tip.
      rows(put, round(fx) - 5, round(fy) - 4, ["..pqp...", ".abbbb..", "pbbbbbb.", "qbbbbbbc", "pbbbbbcc", ".cbbbbc.", "..cccc.."]);
    });
  return [
    foot("backFar", 5 - kick, FAR_SKIN, 9, 31),
    onBack(flag("limp")),
    onBack(shell(3)),
    onBack(trunk()),
    foot("backNear", kick, SKIN, 10, 22),
    armOf("backL", [28, 34], [35, 41], [42, 44]),
    onBack(head(eyes, mouth)),
    ...(surrender ? [moved(whiteFlag(i % 6), along(held, deg, 13)[0] - 15, along(held, deg, 17)[1])] : []),
    armOf("backR", [25, 18], [24, 11], hand),
    spoon(held, deg),
    fist(hand),
  ].map((l) => moved(l, 0, y));
}
const fallenFrame = (i: number): Drawn => ({ layers: tipped(i, { eyes: i % 6 === 4 ? "shut" : "dizzy", mouth: i % 6 < 3 ? "oh" : "frown" }), specks: [] });

/** Shut in: his castle on the ground round him. */
function shutIn({ peek = "ahead", wear = 0, up = 0, x = 0, y = 0, fly = 0, out = true, front = [], behind = [], specks = [], hit = false }: { peek?: Peek; wear?: Wear; up?: number; x?: number; y?: number; fly?: Parameters<typeof flag>[0]; out?: boolean; front?: readonly Layer[]; behind?: readonly Layer[]; specks?: readonly Speck[]; hit?: boolean }): Drawn {
  return { layers: [...behind, moved(flag(fly), ...SHUT_FLAG), ...(out ? toes() : []), keep(peek, wear, up)].map((l) => moved(l, x, y)).concat(front), specks: inside(specks), pal: hit ? FLASH : {} };
}
/** The blows' places on his castle, one after another. */
const BLOWS: readonly Pt[] = [[11, 40], [48, 34], [14, 24], [46, 50], [30, 20], [10, 52], [49, 24]];

/** His Last Stand, by the King's beats: his castle comes down with him in it, the gate slams, the blows land on the wall; then he tips over. */
function lastStandFrame(b: KingBeat, i: number, k: number): Drawn {
  if (b.fallen !== undefined) return fallenFrame(b.fallen);
  if (i === 0) return shutIn({ peek: "wide", up: 14, y: -5, fly: 4, out: false, specks: chips([30, 60], 9, 110, 250, 7, 1, "pr") });
  if (b.arm === "plant" && b.flame !== "dim") {
    // Down on the ground, the gate still open; then it drops shut.
    if (b.crouch === 4) return shutIn({ peek: "wide", up: k ? 8 : 14, fly: 1, specks: [...dust(k * 0.4, 3, 24), ...chips([30, 56], 24, -80, 80, 10, 5, "pr")] });
    return shutIn({ peek: k ? "left" : "shut", fly: 2, specks: dust(0.6 + 0.2 * k, 3, 24) });
  }
  if (b.arm === "guard") {
    const wear = Math.min(3, b.cracks ?? 0) as Wear;
    const tired = b.flame === "dim";
    const fly = wear > 1 ? "bent" : i % 6;
    if (b.hit) {
      const at = BLOWS[(i * 3) % BLOWS.length]!;
      return shutIn({ peek: "shut", wear, x: at[0] < 30 ? 1 : -1, fly, hit: true, front: [star(at)], specks: chips(at, 15, at[0] < 30 ? -150 : 10, at[0] < 30 ? -10 : 150, 11, i) });
    }
    // Before them and between them he looks one way and the other, and shakes his spoon at them over the wall.
    const peek: Peek = tired ? "dizzy" : wear ? (i % 4 < 2 ? "wide" : "left") : (["ahead", "ahead", "left", "left", "ahead", "right", "right", "ahead"] as const)[(i >> 1) % 8]!;
    const shaken = !wear && i % 16 >= 6 && i % 16 < 13;
    const hand: Pt = [17, 17];
    return shutIn({ peek, wear, fly, behind: shaken ? [spoon(hand, i % 2 ? -20 : 6), fist(hand)] : [] });
  }
  // Beaten: the gate hangs open, and his castle reels one way and the other with him.
  if (b.arm === "low") {
    if (!b.dx) return shutIn({ peek: "dizzy", wear: 3, up: 4, fly: "limp", specks: dust(0.5, 9, 24) });
    return shutIn({ peek: k ? "dizzy" : "shut", wear: 3, up: 10, x: b.dx * 2, y: k ? -1 : 0, fly: "limp", specks: chips([30 + b.dx * 3, 22], 20, -100, 100, 6, i + k) });
  }
  // He's out, on his feet for a moment; then over he goes.
  if (b.crouch === 5) return show({ eyes: "dizzy", mouth: "oh", wear: 3, flag: "limp", x: k ? 3 : 0, sink: 2, head: [k ? 4 : -2, 1], arm: [[9, 38], [3, 39]], deg: -108, other: [[42, 36], [48, 32]] }, { specks: dust(0.4 + 0.3 * k, 11) });
  return { layers: tipped(0, { eyes: "wide", mouth: "shout", y: k ? 0 : -7, surrender: false }), specks: k ? inside([...dust(0.1, 13, 24), ...chips([30, 56], 22, -80, 80, 9, 14)]) : [] };
}

/** Tapped with no charges left: he turns his spoon over, and there's nothing in it; he shakes his head, and stands by again (400 ms). */
const cant = lazyAnim(() => ({
  loop: false,
  frames: [
    { ms: 80, ...show({ eyes: "shut", mouth: "frown", arm: [[10, 37], [4, 34]], deg: -100, sink: 1 }) },
    ...[-3, 3, -3].map((x, i) => ({ ms: 80, ...show({ eyes: "shut", mouth: "frown", head: [x, 3], arm: [[10, 37], [4, 34]], deg: -150, sink: 1, other: [[43, 37], [49, 34]], flag: "limp" }, { specks: i < 2 ? [speck(-6 + i, 50 + 4 * i, "r"), speck(-4, 53 + 2 * i, "p")] : [] }) })),
    { ms: 80, ...show({ mouth: "frown" }) },
  ],
}));

const like = (name: GodKingAnim, frame: (b: KingBeat, i: number, k: number) => Drawn, split?: (i: number) => number) => likeKing(name, frame, split);
/** Two pictures for the gate dropping, and (counted from the end, as the blows before them vary) for his reeling and his going over. */
const standSplit = (name: GodKingAnim) => (i: number): number => {
  const left = GOD_KING.anims[name]!.frames.length - i;
  return i === 1 || i === 2 || (left >= 3 && left <= 7) ? 2 : 1;
};
const ANIMS: Record<GodKingAnim | "cant", Anim> = {
  cant,
  idle,
  // His castle lands with a thump, he pops up over the wall, and he's standing there.
  appear: like("appear", (_, i, k) => {
    if (i === 0) return shutIn({ peek: "none", fly: 4, y: k ? 0 : -3, specks: k ? [...dust(0, 1, 24), ...chips([30, 56], 20, -80, 80, 10, 2, "pr")] : [] });
    if (i === 1) return shutIn({ peek: "none", fly: 1, behind: [moved(head("wide", "oh"), 6, k ? -13 : -7)], specks: dust(0.5, 1, 24) });
    return show({ eyes: k ? "bright" : "happy", sink: k ? 0 : 3, flag: 2 }, { specks: dust(0.8, 1) });
  }, () => 2),
  // A stone off his own wall, up into the air; the spoon's there before it comes down.
  raise: like("raise", (_, i, k) => {
    if (i === 0) return show({ sink: 2, eyes: "wide", mouth: "oh", head: [1, 0], arm: [[12, 41], [5, 43]], deg: -60, flag: 3 }, { front: [stone(k ? [22, -6] : [36, 2])], specks: chips([39, 9], 7, -70, 70, 5, 4) });
    if (i === 1) return show({ ...HELD, sink: -1, load: 0, mouth: "shout" }, { specks: glint(bowl(HELD), 9) });
    return show({ ...HELD, flag: 1 + k, load: k ? 0 : 2 }, { specks: k ? [] : glint(bowl(HELD), 11) });
  }, (i) => (i === 1 ? 1 : 2)),
  raised: like("raised", (_, i) => heldFrame(i)),
  // Back behind his head, slowly; then the spoon is out at the end of his arm and the stone is gone.
  point: like("point", (_, i, k) => {
    if (i === 0) return show(WIND);
    if (i === 1) return show(THROW, { specks: chips(LET_GO, 9, -160, -20, 9, 11) });
    if (i === 2) return show({ ...THROW, head: [-3, k], arm: [[9, 30], [0, 28 + k]], deg: k ? -92 : -80 }, { specks: k ? [] : chips(LET_GO, 14, -160, -20, 7, 11) });
    if (i === 3) return show({ ...THROW, x: k ? -1 : -3, shell: [0, 0], eyes: "happy", mouth: "smile", step: [0, 0], stepFar: [0, 0], arm: [[9, 36], [2, 34]], deg: -40 });
    return show({ ...HELD, mouth: "smile", load: 6 }, { specks: chips([5, -2], 7, -70, 70, 4, 12) });
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // One stone a hit: a whack of the spoon, straight down over the wall.
  slash: like("slash", (_, i, k) => {
    if (i === 0) return show({ ...WIND, y: -1, sink: 0, mouth: "shout" });
    if (i === 1) return show({ ...THROW, eyes: "fierce", y: -2, deg: -70 }, { specks: swing(0) });
    if (i === 2) return show({ ...WHACK, sink: 3 - k }, { specks: k ? [] : [...swing(1), ...dust(0.6, 21, 26)] });
    if (i === 3) return show({ ...WHACK, x: k ? -1 : -3, step: [0, 0], stepFar: [0, 0], shell: [0, 0], sink: 2, eyes: k ? "wide" : "fierce", mouth: "grit", arm: [[9, 36], [3, 36]], deg: k ? -40 : -75 }, { front: k ? [stone([28, -5])] : [] });
    return show({ ...HELD, load: 3 }, { specks: chips([5, -1], 7, -70, 70, 4, 22) });
  }, (i) => (i === 2 || i === 3 ? 2 : 1)),
  // The stone tossed over his shoulder, back where it came from.
  lower: like("lower", (_, i, k) =>
    i === 0 ? show({ eyes: "happy", arm: [[9, 36], [6, 29]], deg: k ? 12 : 4, flag: 2 }, { behind: [stone(k ? [38, -3] : [22, -6])] })
    : show({ eyes: k ? "bright" : "happy", shell: [0, k ? 0 : 1], flag: 1 }, { behind: k ? [] : [stone([39, 9])], specks: k ? [] : chips([40, 8], 8, -70, 70, 5, 31) }), () => 2),
  // Down low, then up and away, his short legs running in the air.
  leap: like("leap", (_, i, k) => {
    if (i === 0) return show({ sink: k ? 5 : 3, head: [0, 2], eyes: "fierce", mouth: "grit", arm: [[10, 42], [5, 45]], deg: -70, other: [[42, 40], [46, 46]], flag: "limp" });
    const run: Pt = k % 2 ? [-4, -4] : [2, 0];
    const back: Pt = k % 2 ? [2, 0] : [5, -4];
    return show({ y: i === 1 ? -5 : -8, head: [-1, -1], shell: [0, 2], eyes: "wide", mouth: "shout", arm: [[8, 30], [3, 23]], deg: k % 2 ? -4 : 8, other: [[44, 32], [50, 26]], step: run, stepFar: back, flag: k }, { specks: i === 1 ? dust(0.3 + 0.4 * k, 6) : [] });
  }, (i) => (i === 2 ? 4 : 2)),
  lastStand: like("lastStand", lastStandFrame, standSplit("lastStand")),
  lastStandAttacked: like("lastStandAttacked", lastStandFrame, standSplit("lastStandAttacked")),
  fallen: like("fallen", (_, i) => fallenFrame(i)),
  // He rocks once, twice, flips over onto his feet, and up goes the spoon.
  rise: like("rise", (_, i, k) => {
    if (i === 0) return fallenFrame(0);
    if (i === 1) return { layers: tipped(k ? 3 : 0, { eyes: "wide", mouth: "grit", surrender: false }).map((l) => moved(l, k ? 4 : -4, k ? -2 : -1)), specks: inside(dust(0.5, 41, 24)) };
    if (i === 2) return show({ y: k ? -3 : -9, eyes: k ? "wide" : "tight", mouth: "grit", wear: 1, arm: [[8, 31], [3, 27]], deg: k ? -30 : -70, other: [[44, 34], [50, 30]], step: [-3, -2], stepFar: [4, -2], flag: 4 });
    if (i === 3) return show({ sink: k ? 1 : 4, eyes: "shut", mouth: "smile", flag: 1 }, { specks: dust(k ? 0.8 : 0.2, 43) });
    return heldFrame(k, { mouth: "shout" });
  }, (i) => (i === 0 ? 1 : 2)),
  // His portraits, his castle drawn in behind his head, so its edge is in the picture: the stone up beside his face; and battle-worn, his crown bandaged and his castle in pieces.
  portrait: like("portrait", () => show({ ...HELD, mouth: "shout", arm: [[8, 34], [4, 30]], deg: -4, shell: BESIDE })),
  portraitHurt: like("portraitHurt", () => show({ eyes: "dizzy", mouth: "frown", patch: true, wear: 3, flag: "bent", head: [0, 1], arm: [[13, 39], [9, 35]], deg: -15, shell: BESIDE }, { specks: [...chips([38, 6], 9, -70, 70, 6, 51), speck(12, 26, "3"), speck(9, 12, "2"), speck(8, 13, "3")] })),
};
/** Where the stone leaves his spoon (TURTLE_TIP). */
const LET_GO: Pt = (() => {
  const [x, y] = bowl(THROW);
  return [x + THROW.x!, y + THROW.sink!] as const;
})();
/** The arc his spoon cuts coming down. */
function swing(faded: number): Speck[] {
  return Array.from({ length: 15 }, (_, j) => j).flatMap((j) => {
    if (faded && j % 2) return [];
    const [x, y] = along([4, 32], -8 - j * 7.4, 23);
    return [speck(x, y, faded ? "r" : "y"), speck(x + 1, y + 1, faded ? "R" : "Y")];
  });
}

export const TURTLE: Character = {
  id: "champion-turtle",
  boss: true,
  name: "The Turtle",
  w: GOD_KING.w,
  h: GOD_KING.h,
  foot: GOD_KING.foot,
  palette: TURTLE_PALETTE,
  halo: "#453c50",
  looks: { black: TURTLE_BLACK, ...chromaLooks(({ cloth, trim }) => ({ 1: cloth[0], 2: cloth[1], 3: cloth[2], 4: cloth[3], 5: trim[1], 6: trim[0], 7: trim[1], 8: trim[2], t: trim[0], T: trim[1], u: trim[2], U: trim[3] })) },
  parts: PARTS,
  anims: ANIMS,
};

/** Where his stones leave from, from the top left of his square, in squares: thrown, and off the top of the spoon held up (KING_TIP). */
export const TURTLE_TIP = { point: [(LET_GO[0] + ASIDE) / SIZE, LET_GO[1] / SIZE], raised: [(bowl(HELD)[0] + ASIDE) / SIZE, (bowl(HELD)[1] - 5) / SIZE] } as const;
/** The part of him his banners show. */
export const TURTLE_PORTRAIT = { x: OX - 2, y: OY - 1, w: 50, h: 37 } as const;
