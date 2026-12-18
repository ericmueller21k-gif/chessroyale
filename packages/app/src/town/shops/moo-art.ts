/**
 * Inside Moo & Moon's barn (Eric, Dec 17: "literally the inside of a barn ... When you walk in, you're in the center of the row, and on
 * the left and right are 3 different stables ... let's use cows. Stacks of hay for the seats, a big stack of hay that the board sits on.
 * And ... dangling from the ceiling is a cowbell"). A 16 x 16 box room seen as every room is (the camera north, 37 px a square): a
 * concrete aisle up the middle from the door, three cow stalls down each side (plank partitions with iron bars on top, straw bedding, a
 * cow in each, chewing and swishing its tail), the counter at the aisle's far end with Twinkle on it, the barn's big back doors behind.
 * The battle spot is the aisle's middle: the board's big hay stack between two hay-bale seats, the cowbell hanging over it on a rope.
 *
 * Wrangler's barn's walls, posts, front wall, doorway (without his horseshoe), counter, lanterns, hay and barrels (pig-art.ts) are reused
 * recolored: weathered gray boards, Moo's blue trim, a night meadow in the windows and the doorway (Moo & Moon are night folk). The
 * stalls, the cows, the floors, the back doors, the hay table and the cowbell are this room's own.
 */
import type { Character, Frame, Layer, Part } from "../../characters/sprite.ts";
import { grain, groundShadow, LANTERN_LIGHT, paint, type LightPool, type LightSpot, type Pt } from "../houses/kit.ts";
import { PARK_TABLE } from "../houses/park.ts";
import { bale, SHOP_PIG_PIECES } from "./pig-art.ts";
import type { ShopPlace } from "./room.ts";

const T = 37;
/** The room's size in squares, each way. */
export const SHOP_MOO_N = 16;

/** Weathered gray boards, Moo's blue trim, a night meadow outside: Wrangler's pieces' keys recolored. */
const RECOLOR: Record<string, string> = {
  k: "#1e1a22",
  "1": "#262226", // the boards: the gaps, dark, mid-dark, mid, light, bright
  "2": "#3e3739",
  "3": "#585050",
  "4": "#746a66",
  "5": "#94877e",
  "6": "#b9ab9c",
  s: "#3f62b8", // the trim (Wrangler's red): mid, dark, lit
  S: "#27408a",
  u: "#7193e6",
  "7": "#2e3672", // outside: the night sky low, its haze, high; the far hills; the meadow lit and in shade
  "8": "#1d2352",
  "9": "#121638",
  "?": "#262c48",
  "0": "#2c5a3a",
  "!": "#1d3f28",
};
const PALETTE: Record<string, string> = {
  ...RECOLOR,
  o: "#8f6c1f", // straw and hay: deep, mid, light, bright; a bale's edge
  p: "#c29a35",
  q: "#e3c35a",
  Q: "#f6e29a",
  h: "#5e4512",
  r: "#8c5a26", // twine
  R: "#c58f4b",
  t: "#ecc47c",
  a: "#4b4a50", // concrete: a seam, dark, mid, light, a worn spot
  b: "#626168",
  c: "#727177",
  d: "#828187",
  e: "#9796a0",
  m: "#33363d", // iron: dark, mid, light
  M: "#62666f",
  n: "#9ca2ac",
  F: "#efe6d0", // the doors' white braces: lit, shade
  f: "#c9bfa6",
  W: "#f4f1ea", // the cows: white, its shade; black, its lit edge; a Jersey's tan, its shade and dark; pink, its shade; an eye; hooves; horns
  w: "#cfc8bc",
  X: "#2a2426",
  x: "#4a4144",
  J: "#c48a52",
  j: "#9a6436",
  H: "#5e3a22",
  P: "#f0a3a0",
  N: "#c27474",
  E: "#120c0e",
  G: "#3a3032",
  g: "#e2d3a8",
  O: "#8a5a14", // the cowbell's brass: shade, mid, light, shine; its mouth's dark
  Y: "#d09a2a",
  y: "#f2c94c",
  L: "#fff0a8",
  K: "#2a1d10",
  "-": "#0d0e1280", // ground shadow: core, rim
  "+": "#0d0e1244",
};

// ---- A small canvas to draw on, and the pieces.

type Cv = string[][];
type Bit = { part: Part; at: Pt };
const cv = (w: number, h: number): Cv => Array.from({ length: h }, () => Array<string>(w).fill("."));
const put = (c: Cv, x: number, y: number, k: string) => {
  x = Math.round(x);
  y = Math.round(y);
  if (y >= 0 && y < c.length && x >= 0 && x < c[0]!.length) c[y]![x] = k;
};
/** A canvas cropped to what's drawn on it; null if it's empty. */
function crop(c: Cv, outline = true): Bit | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -1;
  let y1 = -1;
  c.forEach((row, y) =>
    row.forEach((k, x) => {
      if (k === ".") return;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }),
  );
  if (x1 < 0) return null;
  return { part: { grid: c.slice(y0, y1 + 1).map((r) => r.slice(x0, x1 + 1).join("")), outline }, at: [x0, y0] };
}
const PIECES: Record<string, Character> = {};
/** A piece of the room: its picture's size and foot, its frames (each its bits, back to front). */
function def(name: string, w: number, h: number, foot: Pt, frames: readonly (Bit | null)[][], ms = 1000): Character {
  const parts: Record<string, Part> = {};
  const fr: Frame[] = frames.map((bs, f) => ({
    ms,
    layers: bs
      .filter((b): b is Bit => b !== null)
      .map((b, i): Layer => {
        const n = `f${f}p${i}`;
        parts[n] = b.part;
        return { part: n, x: b.at[0], y: b.at[1] };
      }),
  }));
  return (PIECES[name] = { id: `shop-moo-${name}`, name: `Moo & Moon's barn: ${name}`, w, h, foot, palette: PALETTE, parts, anims: { idle: { loop: true, frames: fr } } });
}
/** One of Wrangler's barn's pieces in this barn's colors (`drop`: leave out its last layers: the doorway's horseshoe). */
function fromPig(name: string, drop = 0): Character {
  const c = SHOP_PIG_PIECES[name]!;
  const idle = c.anims.idle!;
  const frames = drop ? idle.frames.map((f) => ({ ...f, layers: f.layers.slice(0, f.layers.length - drop) })) : idle.frames;
  return (PIECES[name] = { ...c, id: `shop-moo-${name}`, name: `Moo & Moon's barn: ${name}`, palette: { ...c.palette, ...RECOLOR }, anims: { idle: { ...idle, frames } } });
}
for (const n of ["wall", "wall-win", "wall-post", "wall-side", "wall-side-post", "hem", "hem-post", "counter", "lantern", "lantern-b", "hay-bale", "hay-stack", "barrel", "trough"]) fromPig(n);
fromPig("entrance", 1);

// ==== The floors: the aisle's concrete (a little straw blown about on it), and the stalls' straw bedding. Flat, 37 x 37.

const tile = (name: string, fn: (x: number, y: number) => string) => def(name, T, T, [18, 18], [[paint(0, 0, T, T, fn, false)]]);
const concrete = (seed: number) => (x: number, y: number) => {
  if (y === 0) return "a"; // the slabs' joint, across the aisle
  const s = grain(x, y, seed);
  if (s > 0.985) return "q"; // a bit of straw
  if (s > 0.972 && grain(x - 1, y, seed) > 0.9) return "p";
  if (s < 0.02) return "a";
  const t = grain(Math.floor(x / 3), Math.floor(y / 2), seed + 9);
  return t > 0.82 ? "d" : t < 0.18 ? "b" : grain(x, y, seed + 4) > 0.9 ? "e" : "c";
};
tile("floor-a", concrete(31));
tile("floor-b", concrete(32));
/** The battle spot (its squares named `ring-`, as challenge.ts marksOf finds one): the concrete thick with loose hay round the stack. */
const strewn = (seed: number) => {
  const base = concrete(seed);
  return (x: number, y: number) => {
    const s = grain(Math.floor(x / 2), y, seed + 20);
    return s > 0.8 ? "q" : s > 0.66 ? "p" : s > 0.6 ? "o" : base(x, y);
  };
};
tile("ring-a", strewn(33));
tile("ring-b", strewn(34));
const bedding = (seed: number) => (x: number, y: number) => {
  const s = grain(Math.floor(x / 2), y, seed);
  const u = grain(x, Math.floor(y / 2), seed + 5);
  return s > 0.9 ? "Q" : s > 0.62 ? "q" : u < 0.12 ? "h" : u < 0.42 ? "o" : "p";
};
tile("floor-straw-a", bedding(41));
tile("floor-straw-b", bedding(42));

// ==== The back doors behind the counter: the barn's big double doors, shut, Moo's blue with white X braces, on the back wall's planks.

const WALL_H = 130; // as Wrangler's walls (pig-art.ts)
const BDW = 4 * T;
const BDH = WALL_H + 20;
(() => {
  const c = cv(BDW, BDH);
  const top = 26; // the doors' head
  const foot = BDH - 2;
  const half = BDW / 2;
  for (let y = 0; y < BDH; y++)
    for (let x = 0; x < BDW; x++) {
      if (y < top - 8) {
        // The gable's boards over the doors, a beam under them.
        put(c, x, y, y === 0 ? "k" : (x + 2) % 7 === 0 ? "1" : grain(Math.floor((x + 2) / 7), 3, 51) > 0.6 ? "4" : "3");
        continue;
      }
      if (y < top) {
        put(c, x, y, y === top - 8 ? "6" : y === top - 1 ? "1" : "4"); // the header beam
        continue;
      }
      // Each door: a blue frame, planks inside it, a white X brace across.
      const i = x < half ? x : x - half;
      const dw = half;
      const dh = foot - top;
      const j = y - top;
      const edge = i < 4 || i >= dw - 4 || j < 4 || j >= dh - 4;
      const u = (i - 4) / (dw - 8);
      const v = (j - 4) / (dh - 8);
      const onX = Math.abs(u - v) < 0.045 || Math.abs(u + v - 1) < 0.045;
      let k: string;
      if (edge) k = i === 0 || j === 0 ? "u" : i === dw - 1 || j === dh - 1 ? "S" : "s";
      else if (onX) k = Math.abs(u - v) < 0.02 || Math.abs(u + v - 1) < 0.02 ? "F" : "f";
      else k = (i - 4) % 8 === 0 ? "S" : (i - 4) % 8 === 1 ? "u" : "s";
      if (x === half - 1 || x === half) k = "1"; // where they meet
      put(c, x, y, y > foot ? "2" : k);
    }
  // An iron latch bar across the middle, a handle each side.
  for (let x = half - 14; x <= half + 14; x++) {
    put(c, x, top + 58, "n");
    put(c, x, top + 59, "M");
    put(c, x, top + 60, "m");
  }
  for (const hx of [half - 8, half + 7]) for (let y = top + 50; y <= top + 68; y++) put(c, hx, y, y % 6 === 0 ? "n" : "m");
  def("back-doors", BDW, BDH, [BDW / 2, BDH - 1], [[crop(c, false)]]);
})();

// ==== A stall's partition, along the row: planks below, iron bars above, a top rail, a post at each end (the aisle's taller, capped).
//      Drawn for the west stalls (the aisle to the east); the east stalls' are mirrored.

const PTW = 4 * T;
const PTH = 54;
const PTF = PTH - 4;
(() => {
  const c = cv(PTW, PTH);
  const railY = PTF - 38;
  const plankY = PTF - 20;
  for (let x = 3; x < PTW - 3; x++) {
    // The planks: three boards, each its own tone, lit along their tops.
    for (let y = plankY; y <= PTF; y++) {
      const b = Math.floor((y - plankY) / 7);
      const by = (y - plankY) % 7;
      const tone = grain(b, Math.floor(x / 23), 61);
      put(c, x, y, y === PTF ? "1" : by === 0 ? "1" : by === 1 ? "6" : tone > 0.6 ? "5" : grain(x, y, 62) > 0.9 ? "3" : "4");
    }
    // The top rail and the bars.
    for (let y = railY; y < railY + 4; y++) put(c, x, y, y === railY ? "6" : y === railY + 3 ? "2" : "4");
    if (x % 7 === 3) for (let y = railY + 4; y < plankY; y++) put(c, x, y, "M");
    if (x % 7 === 4) for (let y = railY + 4; y < plankY; y++) put(c, x, y, "m");
  }
  // The posts: at the wall, and taller at the aisle with a cap.
  const postAt = (x0: number, top: number) => {
    for (let y = top; y <= PTF; y++)
      for (let x = x0; x < x0 + 6; x++) put(c, x, y, y === top ? "6" : x === x0 ? "6" : x === x0 + 5 ? "2" : x === x0 + 1 ? "5" : "4");
  };
  postAt(1, railY - 2);
  postAt(PTW - 8, railY - 8);
  for (let x = PTW - 9; x < PTW - 1; x++) put(c, x, railY - 9, "5");
  def("stall-wall", PTW, PTH, [PTW / 2, PTF], [[groundShadow(PTW / 2, PTF, PTW / 2 - 2, 3), crop(c)]]);
})();

// ==== The cows: side on, facing the aisle, chewing, their tails swishing, now and then an ear flicking or a blink. Three looks
//      (a Holstein, a Jersey, a red one with a white face), each in two phases so no two neighbors move together.

type Look = "holstein" | "jersey" | "red";
const CW = 2 * T + 6;
const CH = 58;
const CF = 55; // the ground under its hooves
const COW_FRAMES = 12;
/** Is (x, y) in a box with rounded corners? */
const inBox = (x: number, y: number, x0: number, y0: number, x1: number, y1: number, r: number) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = x < x0 + r ? x0 + r : x > x1 - r ? x1 - r : x;
  const cy = y < y0 + r ? y0 + r : y > y1 - r ? y1 - r : y;
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.5;
};
/** A Holstein's black patches: blobs with ragged edges. */
const PATCHES: readonly (readonly [number, number, number])[] = [
  [24, 27, 8],
  [45, 31, 7],
  [37, 20, 4],
  [70, 18, 4],
  [17, 40, 3],
];
const patch = (x: number, y: number) => PATCHES.some(([px, py, r]) => Math.hypot(x - px, (y - py) * 1.2) < r + (grain(x, y, 71) - 0.5) * 2.4);
function cowFrame(look: Look, f: number): Bit[] {
  const c = cv(CW, CH);
  const ph = (2 * Math.PI * f) / COW_FRAMES;
  const chew = f % 2;
  const blink = f === 9;
  const flick = f === 5 || f === 6;
  const dip = f >= 3 && f <= 5 ? 1 : 0; // its head dips a little to the hay
  const base = look === "jersey" ? "J" : look === "red" ? "j" : "W";
  const shade = look === "jersey" ? "j" : look === "red" ? "H" : "w";
  const coat = (x: number, y: number, face = false): string => {
    if (look === "holstein") return patch(x, y) ? (y < 22 ? "x" : "X") : y > 37 ? "w" : y < 21 ? "W" : grain(x, y, 72) > 0.93 ? "w" : "W";
    if (look === "red" && face) return y > 27 ? "w" : "W"; // a white face
    if (look === "red" && y > 39) return "W"; // and a white belly
    return y > 37 ? shade : y < 21 ? (look === "jersey" ? "J" : "J") : grain(x, y, 73) > 0.92 ? shade : base;
  };
  // The far legs (in shade), then the near ones over the body.
  const leg = (x0: number, far: boolean) => {
    for (let y = 36; y <= CF; y++)
      for (let x = x0; x < x0 + 4; x++) {
        const hoof = y >= CF - 1;
        put(c, x, y, hoof ? "G" : far ? (look === "holstein" ? "w" : shade) : x === x0 ? (look === "holstein" ? "W" : base) : look === "holstein" ? "W" : base);
      }
  };
  leg(21, true);
  leg(51, true);
  // The tail: from the rump, down, swishing at its end; a dark tuft.
  const sw = 3 * Math.sin(ph);
  for (let y = 21; y <= 45; y++) {
    const u = (y - 21) / 24;
    const x = 11 - u * 1.5 + sw * u * u;
    put(c, x, y, look === "holstein" ? "X" : shade);
    if (y >= 41) put(c, x - 1, y, "X");
    if (y >= 42) put(c, x + 1, y, "X");
  }
  // The body: a long rounded barrel, the hip bone and the withers a touch high, the belly round under it.
  for (let y = 16; y <= 44; y++)
    for (let x = 10; x <= 62; x++) {
      const body = inBox(x, y, 12, 20, 61, 41, 7) || inBox(x, y, 14, 17, 24, 24, 3) || inBox(x, y, 50, 18, 60, 26, 3);
      if (body) put(c, x, y, coat(x, y));
    }
  // The udder (a Holstein's and a Jersey's: dairy cows), pink under the belly.
  if (look !== "red")
    for (let y = 40; y <= 46; y++)
      for (let x = 21; x <= 31; x++) if (((x - 26) / 5.5) ** 2 + ((y - 41.5) / 4) ** 2 <= 1 || (y === 46 && (x === 23 || x === 28))) put(c, x, y, y > 43 ? "N" : "P");
  // The neck and the head (lowered a pixel when it dips), the muzzle at its front chewing.
  const hy = dip;
  for (let y = 12; y <= 36; y++)
    for (let x = 56; x <= 79; x++) {
      const neck = inBox(x, y, 56, 19 + hy, 66, 34 + hy, 4);
      const head = inBox(x, y, 63, 13 + hy, 75, 30 + hy, 4);
      const muzzle = inBox(x, y, 69, 23 + hy, 78, 31 + hy + chew, 3);
      if (muzzle) put(c, x, y, look === "jersey" ? (y > 28 + hy ? "H" : "j") : y > 28 + hy ? "N" : "P");
      else if (head) put(c, x, y, coat(x, y, true));
      else if (neck) put(c, x, y, coat(x, y));
    }
  // A white ring round a Jersey's dark muzzle.
  if (look === "jersey") for (let y = 22 + hy; y <= 31 + hy; y++) put(c, 68, y, "W");
  // The ear (sticking back from the head's top; flicked up a moment), the horn, the eye, a nostril.
  const ey = flick ? -2 : 0;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) put(c, 58 + i, 16 + hy + j + ey + (i < 2 ? 1 : 0), i < 2 ? "N" : look === "holstein" ? "X" : shade);
  for (let y = 9; y <= 13; y++) put(c, 66 + (y < 11 ? 1 : 0), y + hy, "g");
  put(c, 70, 18 + hy, blink ? coat(70, 18, true) : "E");
  put(c, 71, 18 + hy, blink ? "E" : "E");
  put(c, 70, 17 + hy, blink ? "E" : look === "holstein" ? "x" : coat(70, 17, true));
  put(c, 76, 26 + hy, "E");
  leg(16, false);
  leg(55, false);
  return [groundShadow(36, CF - 1, 28, 3), crop(c)!];
}
const cowDef = (name: string, look: Look, phase: number) =>
  def(name, CW, CH, [Math.round(CW / 2) - 3, CF], Array.from({ length: COW_FRAMES }, (_, f) => cowFrame(look, (f + phase) % COW_FRAMES)), 230);
cowDef("cow-a", "holstein", 0);
cowDef("cow-b", "jersey", 4);
cowDef("cow-c", "red", 8);
cowDef("cow-d", "holstein", 6);
cowDef("cow-e", "jersey", 10);
cowDef("cow-f", "red", 2);

// ==== The battle spot: the board's big hay stack (three tiers of bales, the board's slab on its top) between two low hay-bale seats, the
//      stack twice their height. The park table's size and foot (park.ts PARK_TABLE: 111 x 50, its foot [55, 44]), the stack's top
//      TABLE_BOARD.top over it, so the board lies on it.

export const SHOP_MOO_TABLE: Character = (() => {
  const { w, h, foot } = PARK_TABLE;
  const c = cv(w, h);
  const [fx, fy] = foot;
  bale(c, 3, fy - 10, 28, 9, 4, 73); // the boss's seat: one low bale
  bale(c, w - 31, fy - 10, 28, 9, 4, 74); // yours
  bale(c, fx - 23, fy - 10, 46, 9, 3, 71); // the stack: a wide tier on the floor,
  bale(c, fx - 19, fy - 18, 38, 8, 3, 72); // a narrower one on it,
  bale(c, fx - 15, fy - 25, 31, 7, 3, 76); // and the top one, its top where the board lies
  for (let n = 0; n < 9; n++) put(c, fx - 25 + Math.floor(grain(n, 3, 75) * 50), fy - 1 - (n % 2), n % 3 ? "q" : "p"); // loose wisps
  const shadows = [groundShadow(fx, fy - 1, 26, 3), groundShadow(17, fy - 1, 15, 2.5), groundShadow(w - 17, fy - 1, 15, 2.5)];
  return def("hay-table", w, h, foot, [[...shadows, crop(c)]]);
})();
/** The board's slab and squares on the stack (the renderer's keys, as park.ts's): his blue rim and front, cream and blue squares. */
export const SHOP_MOO_TABLE_PALETTE: Record<string, string> = { k: "#1e1a22", "1": "#7193e6", "2": "#3f62b8", "3": "#27408a", "4": "#5a4a3a", "5": "#746a66", L: "#f5e6c6", D: "#5d7ad8", P: "#fbfbf6", Q: "#262321" };

// ==== The cowbell, hanging from the rafters on a long rope over the battle spot: brass, a strap loop at its top, its clapper under its
//      mouth. `idle` still; `ring` (his challenge: the star smacks it) swinging and clanking, dying away, its "ring" cue on each clank.

const BW = 2 * T;
const BH = 340;
const BF = BH - 4; // its foot: the battle spot's floor, right under it
/** Where it hangs: its rope's top (off the view's top in the room), and the bell's top this far over the floor. */
const PIVOT: Pt = [BW / 2, 0];
const BELL_UP = 80;
const BELL_H = 22;
/** The bell's mouth's middle over the floor (room pixels): the beam comes out of it. */
export const SHOP_MOO_BELL_MOUTH = BELL_UP - BELL_H;
const ROPE = BF - BELL_UP - PIVOT[1];
/** One picture of it, swung `a` radians (its bottom east), its clapper `cl` px across its mouth, `rings`: its clank's little arcs. */
function bellFrame(a: number, cl: number, rings: number): Bit[] {
  const ax = PIVOT[0] + ROPE * Math.sin(a);
  const ay = PIVOT[1] + ROPE * Math.cos(a);
  const sn = Math.sin(a);
  const cs = Math.cos(a);
  const rope = cv(BW, BH);
  for (let s = 0; s <= ROPE; s++) put(rope, PIVOT[0] + s * sn, PIVOT[1] + s * cs, s % 4 === 0 ? "r" : "R");
  // The bell in its own frame: across (u) and down (v) from where the rope holds it.
  const body = paint(0, Math.floor(ay - 8), BW, BELL_H + 16, (x, y) => {
    const dx = x + 0.5 - ax;
    const dy = y + 0.5 - ay;
    const u = dx * cs - dy * sn;
    const v = dx * sn + dy * cs;
    if (v < 0) return v > -5 && Math.abs(u) < 3 && Math.abs(u) > 0.8 ? "R" : null; // the strap's loop
    if (v > BELL_H + 3) return null;
    if (v > BELL_H) return Math.hypot(u - cl, v - BELL_H - 1.5) < 2.2 ? (u - cl < 0 ? "M" : "m") : null; // the clapper
    const half = 5 + (v / BELL_H) * 4;
    if (Math.abs(u) > half) return null;
    if (v > BELL_H - 2) return "K"; // its mouth's dark rim
    const l = (u + half) / (2 * half); // lit from the left
    return v < 2 ? "O" : l < 0.18 ? "y" : l < 0.32 ? (v < 8 ? "L" : "y") : l > 0.8 ? "O" : "Y";
  });
  const arcs = cv(BW, BH);
  if (rings)
    for (const side of [-1, 1])
      for (let k = 0; k < rings; k++) {
        const r = 14 + 5 * k;
        for (let t = -0.5; t <= 0.5; t += 0.08) put(arcs, ax + side * r * Math.cos(t), ay + BELL_H * 0.55 + r * Math.sin(t), k ? "L" : "y");
      }
  return [crop(rope, false)!, body, ...(rings ? [crop(arcs, false)!] : [])];
}
const RING_FRAMES = 17;
const RING_MS = 70;
/** The swing after the smack: east first (the star hits its west side), each way smaller; a clank as it reaches each end. */
const ringAt = (k: number) => 0.075 * Math.exp(-k / 9) * Math.cos((Math.PI * k) / 4 - Math.PI / 2);
export const SHOP_MOO_COWBELL: Character = (() => {
  const still = def("cowbell", BW, BH, [BW / 2, BF], [bellFrame(0, 0, 0)]);
  const parts = { ...still.parts };
  const frames: Frame[] = Array.from({ length: RING_FRAMES }, (_, k) => {
    const a = ringAt(k);
    const end = k % 4 === 2;
    const layers = bellFrame(a, -Math.sign(a) * 2.4, end ? 2 : k % 4 === 3 ? 1 : 0).map((b, i): Layer => {
      const n = `r${k}p${i}`;
      parts[n] = b.part;
      return { part: n, x: b.at[0], y: b.at[1] };
    });
    return { ms: RING_MS, layers, ...(end ? { cue: "ring" } : {}) };
  });
  return (PIECES.cowbell = { ...still, parts, anims: { ...still.anims, ring: { loop: false, frames } } });
})();

// ==== The lights: the lanterns', the windows' and the doorway's moonlight. Each on its piece (`piece`; x, y in its own pixels).

const MOON = "#b8c8ff";
const LT_TOP = 46; // (Wrangler's lantern's ring: pig-art.ts)
export const SHOP_MOO_LIGHTS: readonly (LightSpot & { piece: string })[] = [
  ...["lantern", "lantern-b"].map((piece) => ({ piece, x: 9, y: LT_TOP + 7, w: 19, h: 8, keys: "lzLZ", color: LANTERN_LIGHT, strength: 1, flicker: true, halo: 34 })),
  { piece: "wall-win", x: 6, y: 24, w: 25, h: 39, keys: "789?0!", color: MOON, strength: 0.35, halo: 16 },
  { piece: "entrance", x: 9, y: 36, w: 56, h: 72, keys: "789?0!35p", color: MOON, strength: 0.35 },
];
export const SHOP_MOO_POOLS: readonly (LightPool & { piece: string })[] = [
  ...["lantern", "lantern-b"].map((piece) => ({ piece, x: 18, y: WALL_H + 2, rx: 46, ry: 15, color: LANTERN_LIGHT, strength: 0.3 })),
  { piece: "entrance", x: T, y: 103, rx: 40, ry: 12, color: MOON, strength: 0.18 },
];

// ==== The layout.

const LAYOUT: ShopPlace[] = [];
const at = (name: string, col: number, row: number, solid: boolean, more: Partial<ShopPlace> = {}) => LAYOUT.push({ name, col, row, solid, ...more });
const N = SHOP_MOO_N;
/** The battle spot's row: the hay table in the aisle's middle. */
const TABLE_ROW = 10;
/** The stalls: three down each side, four squares wide, between their partitions (rows 3, 7, 11; the front wall closes the third). */
const STALL_ROWS = [3, 7, 11] as const;
const inStall = (col: number, row: number) => (col >= 1 && col <= 4) || (col >= N - 5 && col <= N - 2) ? row > STALL_ROWS[0] && row < N - 1 : false;
// -- The floor (every square): straw in the stalls, loose hay on the battle spot, concrete everywhere else.
for (let row = 0; row < N; row++)
  for (let col = 0; col < N; col++) {
    const even = (col + row) % 2 === 0;
    const spot = col >= 5 && col <= 10 && row >= TABLE_ROW - 1 && row <= TABLE_ROW + 1;
    at(inStall(col, row) ? (even ? "floor-straw-a" : "floor-straw-b") : spot ? (even ? "ring-a" : "ring-b") : even ? "floor-a" : "floor-b", col, row, false);
  }
const FLOOR_COUNT = LAYOUT.length;
// -- The walls: the back on row 0 (the big doors in its middle), the sides on columns 0 and 15 (a post where each partition meets them),
//    the low front on row 15 with the doorway in its middle.
const BACK = ["wall-post", "wall", "wall-win", "wall", "wall-win", "wall-post"];
for (let col = 0; col < N; col++) {
  if (col >= 6 && col <= 9) {
    if (col === 6) at("back-doors", 6, 0, true, { w: 4 });
    continue;
  }
  const name = BACK[col < 6 ? col : N - 1 - col]!;
  at(name, col, 0, true, col > 9 && name !== "wall-win" ? { flip: true } : {});
}
for (let row = 1; row < N - 1; row++) {
  const side = (STALL_ROWS as readonly number[]).includes(row) ? "wall-side-post" : "wall-side";
  at(side, 0, row, true);
  at(side, N - 1, row, true, { flip: true });
}
at("hem-post", 0, N - 1, true);
for (let col = 1; col < N - 1; col++) if (col < 7 || col > 8) at("hem", col, N - 1, true);
at("entrance", 7, N - 1, false, { exit: true, w: 2 });
at("hem-post", N - 1, N - 1, true, { flip: true });
// -- The stalls: their partitions (the east side's mirrored), and a cow in each, facing the aisle (the east side's mirrored).
for (const row of STALL_ROWS) {
  at("stall-wall", 1, row, true, { w: 4 });
  at("stall-wall", N - 5, row, true, { w: 4, flip: true });
}
const COWS = [
  ["cow-a", "cow-d"],
  ["cow-b", "cow-e"],
  ["cow-c", "cow-f"],
] as const;
STALL_ROWS.forEach((row, i) => {
  at(COWS[i]![0], 2, row + 2, true, { w: 2 });
  at(COWS[i]![1], N - 4, row + 2, true, { w: 2, flip: true });
});
// -- The far end: the counter (Twinkle on it), hay stacked in the corners, barrels.
at("counter", 6, 3, true, { w: 4 });
at("hay-stack", 1, 1, true, { w: 2 });
at("hay-bale", 3, 1, true);
at("barrel", 4, 2, true);
at("hay-stack", N - 3, 1, true, { w: 2 });
at("hay-bale", N - 4, 1, true);
at("barrel", N - 5, 2, true);
// -- The battle spot in the aisle's middle: the hay table, the cowbell over it; the lanterns down the aisle.
at("hay-table", 7, TABLE_ROW, true, { w: 2 });
at("cowbell", 7, TABLE_ROW, false, { w: 2 });
at("lantern", 5, 5, false);
at("lantern-b", 10, 5, false);
at("lantern-b", 5, 12, false);
at("lantern", 10, 12, false);

/** Where every piece goes: floor tiles first, then the upright pieces north to south. */
export const SHOP_MOO_LAYOUT: readonly ShopPlace[] = [...LAYOUT.slice(0, FLOOR_COUNT), ...LAYOUT.slice(FLOOR_COUNT).sort((a, b) => a.row - b.row || a.col - b.col)];
/** Where you and he stand: either side of the hay table, clear of its seats (the boss west). */
export const SHOP_MOO_MARKS = { boss: [5.5, TABLE_ROW], you: [9.5, TABLE_ROW] } as const;
/** The stalls' partitions stand up whole at their foot (each 4 squares wide, one deep). */
export const SHOP_MOO_PIECES: Readonly<Record<string, Character>> = PIECES;
/** Twinkle, the Shopkeeper, on the counter's middle (raised to its top: ShopDef `lift`), and his squares behind it. */
export const SHOP_MOO_KEEPER_AT: readonly [number, number] = [7.5, 3];
export const SHOP_MOO_KEEPER = [
  { c: 7, r: 2 },
  { c: 8, r: 2 },
] as const;
