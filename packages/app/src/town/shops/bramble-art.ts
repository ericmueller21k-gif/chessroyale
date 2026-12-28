/**
 * Inside Bramble's Honey Tree (Dec 28): a 16 x 16 box room as Moo & Moon's barn's (moo-art.ts), and the inside of a hollow tree: the walls
 * its own wood, grain running up them, a knot here and there, round windows as outside, honeycomb where the bees got in. His counter is at the
 * back under three shelves of honey, the battle spot on a comb rug in the middle (a stump table; your stool has honey on it), honey
 * barrels, a hive and a stove round the edges, and a round door out. His Boss Crate stands on the counter.
 */
import type { Character, Frame, Layer, Part } from "../../characters/sprite.ts";
import { grain, groundShadow, LANTERN_LIGHT, paint, type LightPool, type LightSpot, type Pt } from "../houses/kit.ts";
import { PARK_TABLE, TABLE_BOARD } from "../houses/park.ts";
import { band, bloom, cell, dipper, hexIn, honeyRuns, HONEY_PAL, jar, leaves, type Placed } from "../houses/honey-kit.ts";
import type { ShopPlace } from "./room.ts";

const T = 37;
const WALL_H = 130;
export const SHOP_BRAMBLE_N = 16;

const PAL: Record<string, string> = {
  ...HONEY_PAL,
  D: "#8f4c10", E: "#b5670f", H: "#d08417", K: "#e39d2b", // the comb on the walls: deep to lit
  "@": "#3d2214", "$": "#58341d", t: "#6f4527", u: "#865632", v: "#9f6b40", // the tree's wood inside: its furrows, dark to lit
  L: "#8a6238", M: "#966c40", N: "#a27748", Q: "#ad8252", X: "#6e4a29", // the floor's planks and their joints
  Z: "#d9a23c", z: "#c48a2a", // the rug
  "7": "#8fd0ee", "0": "#c9ecf5", // the sky outside
  "!": "#26242a", "?": "#3f3c45", "#": "#5f5b68", // iron
  "&": "#ff8a2a", "%": "#ffd35a", // fire
};
const PIECES: Record<string, Character> = {};
/** Every piece of the room, by name. */
export const SHOP_BRAMBLE_PIECES: Readonly<Record<string, Character>> = PIECES;
type Bits = (Placed | null)[];
function def(name: string, w: number, h: number, foot: Pt, frames: Bits[], ms = 1000): Character {
  const parts: Record<string, Part> = {};
  const fr: Frame[] = frames.map((bs, f) => ({ ms, layers: bs.filter((b): b is Placed => !!b).map((b, i): Layer => ((parts[`f${f}p${i}`] = b.part), { part: `f${f}p${i}`, x: b.at[0], y: b.at[1] })) }));
  return (PIECES[name] = { id: `shop-bramble-${name}`, name: `Bramble's Honey Tree: ${name}`, w, h, foot, palette: PAL, parts, anims: { idle: { loop: true, frames: fr } } });
}
const mod = (a: number, n: number) => ((a % n) + n) % n;

// ==== The floor: hexagon planks, four across every two squares (so the pattern meets itself), quiet tones.
const plank = (X: number, Y: number): string => {
  const c = cell(X, Y * 0.866, 18.5);
  if (c.wall < 0.75) return "X";
  const tone = grain(mod(c.q, 4), mod(c.r, 4), 12);
  const g = grain(Math.floor(mod(X, 74) / 5), mod(Y, 74), 13);
  return tone < 0.28 ? "L" : tone < 0.6 ? (g > 0.94 ? "L" : "M") : tone < 0.86 ? (g > 0.94 ? "M" : "N") : g > 0.92 ? "N" : "Q";
};
for (const r of [0, 1]) for (const c of [0, 1]) def(`floor-${r}${c}`, T, T, [18, 18], [[paint(0, 0, T, T, (x, y) => plank(x + c * T, y + r * T), false)]]);
/** The battle spot's rug: one big cell of comb, 6 squares by 5, over the planks. */
const RUG = { col: 5, row: 8, w: 6, h: 5 };
const rug = (X: number, Y: number): string => {
  const cx = (RUG.w * T) / 2;
  const cy = (RUG.h * T) / 2;
  const dx = Math.abs(X + 0.5 - cx);
  const dy = Math.abs(Y + 0.5 - cy);
  const d = Math.min(cy - 3 - dy, (cx - 3 - dx - dy * 0.42) * 0.92); // a wide hexagon, points left and right
  if (d < 0) return plank(X + RUG.col * T, Y + RUG.row * T);
  if (d < 2) return "b";
  if (d < 7) return (X + Y) % 6 < 3 ? "o" : "n";
  if (d < 9) return "w";
  if (d < 11) return "c";
  const c = cell(X - cx, (Y - cy) * 0.95, 26);
  return c.wall < 1.4 ? "n" : (X + 2 * Y) % 7 === 0 ? "z" : grain(c.q, c.r, 21) > 0.7 ? "o" : "Z";
};
for (let r = 0; r < RUG.h; r++) for (let c = 0; c < RUG.w; c++) def(`ring-${r}${c}`, T, T, [18, 18], [[paint(0, 0, T, T, (x, y) => rug(x + c * T, y + r * T), false)]]);
/** Sticky paw prints and a spill, on the floor's own tiles where they lie (room pixels). */
const PAWS: readonly Pt[] = [[417, 129], [434, 166], [417, 203], [434, 240]];
const SPILL: Pt = [111, 352];
const markAt = (X: number, Y: number): string | null => {
  for (const [cx, cy] of PAWS) {
    const at = (px: number, py: number, rx: number, ry: number) => ((X + 0.5 - cx - px) / rx) ** 2 + ((Y + 0.5 - cy - py) / ry) ** 2 <= 1;
    if (at(0, 3.5, 4.4, 3)) return X + Y < cx + cy + 2 ? "4" : "3";
    if (at(-5.5, -1, 1.5, 1.8) || at(-2, -4.5, 1.5, 1.9) || at(2, -4.5, 1.5, 1.9) || at(5.5, -1, 1.5, 1.8)) return "3";
  }
  const dx = X + 0.5 - SPILL[0];
  const dy = Y + 0.5 - SPILL[1];
  const a = Math.atan2(dy / 12, dx / 30);
  const d = Math.hypot(dx / 30, dy / 12) / (1 + 0.12 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7));
  if (d > 1) return null;
  if (d > 0.9) return dy < 0 ? "5" : "2";
  return ((dx + 11) / 9) ** 2 + ((dy + 6) / 2.2) ** 2 < 1 ? "6" : d > 0.7 && dy > 0 ? "3" : "4";
};
const MARKED = new Set<string>();
for (let r = 0; r < SHOP_BRAMBLE_N; r++) for (let c = 0; c < SHOP_BRAMBLE_N; c++) {
  let any = false;
  for (let i = 0; i < T * T && !any; i++) any = markAt(c * T + (i % T), r * T + Math.floor(i / T)) !== null;
  if (!any) continue;
  MARKED.add(`${c},${r}`);
  def(`floor-mark-${c}-${r}`, T, T, [18, 18], [[paint(0, 0, T, T, (x, y) => markAt(x + c * T, y + r * T) ?? plank(x + c * T, y + r * T), false)]]);
}

// ==== The walls: the tree's wood. Its grain runs up them in long furrows that wander a little and part round a knot; dark up where the
// hollow narrows, roots along the floor. The back wall is one drawing cut in squares, so nothing on it repeats.
/** The furrows turn with the height once every square on the side walls (only a piece's top 37 px show over the next one down). */
const TURN = (Math.PI * 2) / T;
type Knot = readonly [cx: number, cy: number, rx: number, ry: number];
const wood = (X: number, y: number, knots: readonly Knot[], side = false): string => {
  let push = 0;
  for (const [cx, cy, rx, ry] of knots) {
    const dx = (X + 0.5 - cx) / rx;
    const dy = (y + 0.5 - cy) / ry;
    const d = Math.hypot(dx, dy);
    if (d <= 1) return d < 0.34 ? "@" : d > 0.86 ? (dx + dy < -0.4 ? "v" : "$") : Math.floor(d * 6.5) % 2 ? "$" : dx + dy < 0 ? "u" : "t";
    push += (Math.sign(dx) * 7) / (1 + (d - 1) * 3) ** 2; // the grain parts round it
  }
  const s = (X - push + (side ? 1.4 * Math.sin(y * TURN) : 2.6 * Math.sin(y * 0.045 + X * 0.021) + 1.2 * Math.sin(y * 0.11 + 1))) / 7.4;
  const col = Math.floor(s);
  const f = s - col;
  const g = grain(col, side ? 0 : Math.floor((y + col * 11) / 26), 5);
  if (f < 0.13) return g < 0.25 ? "t" : "@";
  let l = 0.56 + (g - 0.5) * 0.34 + (f < 0.36 ? 0.2 : f > 0.8 ? -0.18 : 0);
  if (grain(X, Math.floor(y / 4), 6) < 0.05) l -= 0.18;
  if (!side) l -= Math.max(0, (26 - y) / 26) * 0.42;
  return band(Math.max(0, Math.min(0.999, l)), "@$tuv");
};
/** Honeycomb the bees built on the wood: whole cells of it round a middle, honey in some. Null off it. */
const combOn = (X: number, y: number, cx: number, cy: number, rx: number, ry: number): string | null => {
  const c = cell(X - cx, y - cy, 13);
  const mx = c.q * 13 + (c.r & 1 ? 6.5 : 0);
  const my = c.r * 13 * 0.866;
  if (Math.hypot(mx / rx, my / ry) > 0.86 + 0.28 * grain(c.q, c.r, 31)) return null;
  if (c.wall < 1.1) return "f";
  if (c.wall < 2.1) return "D";
  const t = grain(c.q, c.r, 33);
  const lit = X - cx - mx + (y - cy - my) < -3 ? 1 : 0;
  return t < 0.24 ? (c.wall < 3.4 ? "D" : "1") : "EHK"[Math.min(2, (t < 0.6 ? 0 : 1) + lit)]!;
};
const BACK_KNOTS: readonly Knot[] = [[161, 88, 8, 12], [430, 60, 9, 13], [24, 70, 7, 10], [574, 92, 7, 11]];
const BACK_COMB = [[58, 34, 30, 22], [404, 96, 26, 24], [190, 24, 26, 15]] as const;
/** The roots along the floor: rounded humps, lit on top. */
const rootTop = (X: number) => WALL_H - 9 - 6 * Math.abs(Math.sin(X * 0.052 + 0.6)) - 3 * Math.abs(Math.sin(X * 0.13));
const rooted = (X: number, y: number, k: string): string => {
  const j = y - rootTop(X);
  return j < 0 ? (j > -2 ? "@" : k) : j < 2 ? "v" : j < 5 ? "u" : y > WALL_H - 3 ? "@" : "t";
};
const backWall = (X: number, y: number): string => {
  let k: string | null = null;
  for (const [cx, cy, rx, ry] of BACK_COMB) k ??= combOn(X, y, cx, cy, rx, ry);
  return rooted(X, y, k ?? wood(X, y, BACK_KNOTS));
};
/** A round window, the meadow in it: the tree's own from outside, bigger. */
const WIN: readonly [cx: number, cy: number, r: number] = [T, 55, 21];
const roundWindow = (): Placed => paint(WIN[0] - 27, WIN[1] - 27, 54, 54, (x, y) => {
  const dx = x + 0.5 - WIN[0];
  const dy = y + 0.5 - WIN[1];
  const d = Math.hypot(dx, dy);
  if (d > WIN[2] + 5) return null;
  if (d > WIN[2]) return dx + dy < -10 ? "f" : dx + dy > 14 ? "c" : d > WIN[2] + 3.8 ? "d" : "e";
  if (d > WIN[2] - 1.2) return "a";
  if (Math.abs(dx) < 1.2 || Math.abs(dy) < 1.2) return dx < 0 && dy < 0 ? "e" : "d";
  const hill = 61 + 3 * Math.sin(x * 0.13);
  return y > hill + 6 ? "i" : y > hill ? "j" : ((x - 27) / 7) ** 2 + ((y - 45) / 3) ** 2 < 1 ? "w" : y > 51 ? "0" : "7";
});
const WINDOWS = [2, 12] as const;
for (let c = 0; c < SHOP_BRAMBLE_N; c++) {
  const win = (WINDOWS as readonly number[]).includes(c);
  if (WINDOWS.some((w) => c === w + 1)) continue;
  const w = win ? 2 * T : T;
  def(`wall-${c}`, w, WALL_H, [win ? T - 1 : 18, WALL_H - 1], [[paint(0, 0, w, WALL_H, (x, y) => backWall(x + c * T, y), false), ...(win ? [roundWindow()] : [])]]);
}
/** The side walls, a square at a time: plain wood, one with a knot, one with comb on it. */
const sideWall = (name: string, on: (x: number, y: number) => string | null) => def(name, T, WALL_H, [18, WALL_H - 1], [[paint(0, 0, T, WALL_H, (x, y) => on(x, y) ?? rooted(x, y, wood(x, y, [], true)), false)]]);
sideWall("wall-side", () => null);
sideWall("wall-side-knot", (x, y) => (y < T ? wood(x, y, [[19, 18, 7, 11]], true) : null));
sideWall("wall-side-comb", (x, y) => (y < T ? combOn(x, y, 18, 18, 15, 15) : null));
/** The low front wall: a root along the front of the hollow. */
const HEM = 30;
for (const p of [0, 1]) def(`hem-${p}`, T, HEM, [18, HEM - 8], [[paint(0, 0, T, HEM, (x, y) => {
  const X = x + p * T;
  const top = 1.5 + 1.5 * Math.sin(X * TURN * 0.5);
  return y < top ? null : y < top + 2 ? "v" : y < top + 5 ? "u" : y > HEM - 3 ? "@" : grain(Math.floor(X / 9), Math.floor((y + (X >> 2)) / 6), 15) > 0.72 ? "$" : (y + Math.round(2 * Math.sin(X * TURN * 0.5))) % 7 === 0 ? "$" : "t";
}, false)]]);
/** The way out: the tree's round door standing open, the ring round it as outside, the meadow and the path through it. */
const EW = 2 * T;
const EH = 96;
const DOOR = { cy: 47, r: 30, sill: 80 } as const;
def("entrance", EW, EH, [T, EH - 8], [[paint(0, 0, EW, EH, (x, y) => {
  const dx = x + 0.5 - T;
  const dy = y + 0.5 - DOOR.cy;
  const d = Math.hypot(dx, dy);
  if (d < DOOR.r && y < DOOR.sill) {
    if (d > DOOR.r - 1.3) return "a";
    const hill = 52 + 4 * Math.sin(x * 0.09 + 1);
    if (y > hill) return Math.abs(dx) < 5 + (y - hill) * 0.4 ? (grain(x, y, 17) > 0.8 ? "m" : "n") : grain(x >> 1, y, 18) > 0.93 ? "P" : grain(x, y, 19) > 0.8 ? "j" : "i";
    return ((x - 27) / 9) ** 2 + ((y - 33) / 3.5) ** 2 < 1 ? "w" : y > 40 ? "0" : "7";
  }
  if (d < DOOR.r + 7 && y < DOOR.sill) {
    const a = ((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 16;
    return a % 1 < 0.1 ? "b" : d > DOOR.r + 5.8 ? "b" : dx + dy < -20 ? "f" : dx + dy > 24 ? "c" : Math.floor(a) % 3 ? "e" : "d";
  }
  if (y >= DOOR.sill) return y < DOOR.sill + 2 ? "s" : y > EH - 3 ? "p" : (x * 5 + y * 3) % 17 === 0 ? "q" : "r"; // its stone step
  return dy > 0 && y > EH - HEM ? (y < EH - HEM + 2 ? "v" : (x + y) % 9 === 0 ? "$" : "t") : null; // the root wall either side under it
})]]);

// ==== Behind the counter: three shelves of honey, every shade from pale to nearly black, a jar with a cloth lid here and there.
const SHADES: Record<string, string>[] = [{}, { "6": "5", "5": "3", "4": "2", "3": "1", "2": "l" }, { "4": "5", "3": "4", "2": "3" }, { "5": "4", "4": "3", "3": "2", "2": "1" }];
const tint = (b: Placed, m: Record<string, string>): Placed => ({ ...b, part: { ...b.part, grid: b.part.grid.map((r) => [...r].map((k) => m[k] ?? k).join("")) } });
const SW = 6 * T;
const SHH = 104;
def("shelves", SW, SHH, [SW / 2, SHH - 2], [(() => {
  const bits: Placed[] = [paint(0, 4, SW, SHH - 5, (x, y) => (x < 5 || x > SW - 6 ? (x === 0 || x === SW - 5 ? "f" : x % (SW - 5) > 3 ? "b" : "d") : y < 8 ? (y === 4 ? "f" : "d") : x % 24 === 5 ? "x" : "a"))];
  [36, 68, 100].forEach((foot, s) => {
    let x = 9;
    for (let n = 0; x < SW - 16; n++) {
      const g = grain(n, s, 41);
      const w = 11 + Math.floor(grain(n, s, 42) * 3) * 3;
      const h = 15 + Math.floor(grain(n, s, 43) * 9);
      if (x + w > SW - 8) break;
      if (g > 0.1) bits.push(tint(jar(x + w / 2, foot, w, h, g > 0.78 ? "GI" : g > 0.6 ? "wW" : g > 0.45 ? "cd" : ""), SHADES[Math.floor(grain(n, s, 44) * 4)]!));
      x += w + 3;
    }
    bits.push(paint(3, foot, SW - 6, 4, (_x, y) => (y === foot ? "f" : y === foot + 3 ? "b" : "d")));
  });
  bits.push(honeyRuns(40, 39, 150, 26, [[52, 39, 9, 1.4], [57, 39, 5, 1.2], [176, 39, 13, 1.5]], (x, y) => y === 39 && ((x > 48 && x < 61) || (x > 171 && x < 181))));
  bits.push(honeyRuns(110, 71, 20, 20, [[118, 71, 8, 1.5]], (x, y) => y === 71 && x > 113 && x < 123));
  return bits;
})()]);

// ==== His counter: a thick plank top with honey over its edge, comb panels on its front, room on it for the crate.
const CW = 4 * T;
const CH = 46;
def("counter", CW, CH, [CW / 2, CH - 4], [[
  groundShadow(CW / 2, CH - 4, CW / 2 - 1, 3),
  paint(3, 14, CW - 6, CH - 17, (x, y) => {
    const i = mod(x - 3, 35.5);
    if (y < 17) return "a";
    if (i < 4) return i < 1 ? "f" : i > 2.5 ? "b" : "d";
    if (y > CH - 6) return "b";
    const g = hexIn(x, y, 3 + Math.floor((x - 3) / 35.5) * 35.5 + 19.5, 29.5, 9.5);
    return g > 2 ? (x + y < Math.floor((x - 3) / 35.5) * 35.5 + 48 ? "5" : g > 5 ? "4" : "3") : g > 0 ? "f" : i % 8 < 1 ? "b" : "c";
  }),
  paint(0, 2, CW, 13, (x, y) => (y < 10 ? (y === 2 ? "f" : (y - 2) % 4 === 3 ? "d" : grain(Math.floor(x / 9), y, 51) > 0.82 ? "d" : "e") : y === 10 ? "f" : y === 14 ? "b" : "c")),
  honeyRuns(94, 4, 34, 32, [[101, 10, 9, 1.8], [107, 10, 17, 2], [113, 10, 6, 1.6]], (x, y) => ((x + 0.5 - 107) / 11) ** 2 + ((y + 0.5 - 8) / 3.2) ** 2 < 1),
  jar(134, 10, 11, 10, "GI"),
]]);
/** Where his crate stands on it (its foot, in the counter's pixels). */
export const SHOP_BRAMBLE_CRATE_AT: Pt = [26, 9];
/**
 * His Boss Crate on the counter: honey-colored planks, two straps of his wand's blue, a lit cell of comb for its lock, honey oozing from under
 * the lid, a dipper on top. The other homes' crates' size (32 x 30).
 */
const crateBits = (ooze: number): Placed[] => {
  const box = paint(2, 11, 28, 16, (x, y) => {
    const j = y - 11;
    if (x < 5 || x > 26) return x === 2 || x === 27 ? "e" : x === 29 || x === 4 ? "b" : "c";
    if (j === 15) return "b";
    return j % 5 === 4 ? "b" : j % 5 === 0 ? "f" : (x * 5 + j * 3) % 17 === 0 ? "c" : x > 20 ? "d" : "e";
  });
  const lid = paint(1, 8, 30, 4, (x, y) => (y === 8 ? "f" : y === 11 ? "b" : x > 22 ? "c" : "d"));
  const strap = (sx: number) => paint(sx, 8, 3, 19, (x, y) => (y === 26 ? "F" : x === sx ? "I" : x === sx + 1 ? "G" : "F"), false);
  const lock = paint(11, 13, 10, 11, (x, y) => {
    const g = hexIn(x, y, 16, 18.5, 4.6);
    if (g <= 0) return null;
    return g < 1.3 ? (x + y < 34 ? "Y" : "2") : x + y < 33 ? "6" : x + y < 36 ? "4" : "3";
  });
  const honey = honeyRuns(2, 11, 28, 16, [[9.8, 11, 4 + ooze, 1.1], [23.5, 11, 7 - ooze, 1.2]], (x, y) => y === 11 && ((x > 7 && x < 13) || (x > 20 && x < 27)));
  const stick = paint(8, 3, 18, 6, (x, y) => {
    const c = 6.4 - (x - 8) * 0.06;
    if (x < 16) {
      const hw = x === 8 || x === 15 ? 1.4 : 2.6;
      return Math.abs(y + 0.5 - c) > hw ? null : (x - 8) % 2 ? "c" : y < c - 1 ? "f" : "e";
    }
    return Math.abs(y + 0.5 - c) < 1 ? (y < c - 0.4 ? "f" : "d") : null;
  });
  return [groundShadow(16, 27, 15, 2), box, strap(5), strap(24), lid, honey, lock, stick];
};
export const SHOP_BRAMBLE_CRATE: Character = { ...def("crate", 32, 30, [16, 28], [0, 1, 2, 1].map(crateBits), 700), palette: HONEY_PAL };

// ==== The battle spot: a tree-stump table (the park table's size and foot, the board's flat top the renderer's) and two stools; honey on yours.
const stool = (cx: number, foot: number): Placed[] => [
  groundShadow(cx, foot, 14, 2.5),
  ...[-8, 8].map((d) => paint(cx + d - 2, foot - 12, 4, 13, (x) => (x === cx + d - 2 ? "e" : x === cx + d + 1 ? "b" : "c"))),
  paint(cx - 13, foot - 19, 26, 10, (x, y) => {
    const e = ((x + 0.5 - cx) / 13) ** 2;
    const top = ((y + 0.5 - foot + 15.5) / 3.6) ** 2;
    if (e + top <= 1) return e + top < 0.45 && e + top > 0.3 ? "d" : x < cx - 5 ? "f" : "e";
    return e < 1 && y > foot - 16 && y < foot - 12 + 3.6 * Math.sqrt(1 - e) ? (x < cx - 6 ? "d" : x > cx + 6 ? "b" : "c") : null;
  }),
];
const { w: PW, h: PH, foot: PF } = PARK_TABLE;
export const SHOP_BRAMBLE_TABLE: Character = def("stump-table", PW, PH, [PF[0], PF[1]], [[
  groundShadow(PF[0], PF[1] - 1, 20, 3.5),
  ...stool(16, PF[1] - 1), ...stool(PW - 17, PF[1] - 1),
  honeyRuns(PW - 32, PF[1] - 21, 30, 24, [[PW - 25, PF[1] - 14, 8, 1.7], [PW - 19, PF[1] - 14, 13, 2], [PW - 12, PF[1] - 14, 6, 1.6]], (x, y) => ((x + 0.5 - PW + 18) / 10.5) ** 2 + ((y + 0.5 - PF[1] + 16.5) / 3) ** 2 < 1),
  // The stump, up to the board's slab: bark down its side, roots at its foot.
  paint(PF[0] - 16, PF[1] - TABLE_BOARD.top, 32, TABLE_BOARD.top + 1, (x, y) => {
    const j = y - PF[1] + TABLE_BOARD.top;
    const hw = 10.5 + Math.max(0, j - TABLE_BOARD.top + 8) * 0.62 + 0.5 * Math.sin(j * 0.6);
    const d = x + 0.5 - PF[0];
    return Math.abs(d) > hw ? null : (x * 3 + (y >> 2)) % 7 === 0 ? "a" : d < -4 ? "d" : d > 4 ? "b" : "c";
  }),
]]);

/** The slab's and its board's colors (the renderer's keys, as park.ts's): a slice of the tree, cream and honey-brown squares. */
export const SHOP_BRAMBLE_TABLE_PALETTE: Record<string, string> = { k: PAL.k!, "1": PAL.f!, "2": PAL.e!, "3": PAL.c!, "4": PAL.b!, "5": PAL.a!, L: PAL.U!, D: PAL.D!, P: "#fbfbf6", Q: "#262321" };
export const SHOP_BRAMBLE_TABLE_TOP = { piece: "stump-table", palette: SHOP_BRAMBLE_TABLE_PALETTE } as const;

// ==== Round the edges.
/** A honey barrel on its side in a cradle, a brass tap, a jar filling under it. */
def("barrel", 2 * T, 66, [T, 62], [0, 1, 2].map((f): Bits => [
  groundShadow(T, 61, 32, 3.5),
  paint(10, 50, 54, 11, (x, y) => ((x > 13 && x < 20) || (x > 53 && x < 60) || y < 54 ? (y === 50 ? "e" : "c") : null)),
  paint(8, 4, 58, 50, (x, y) => {
    const d = Math.hypot((x + 0.5 - T) / 28, (y + 0.5 - 29) / 24.5);
    if (d > 1) return null;
    if (d > 0.88) return x + y < 58 ? "#" : "?";
    if (d > 0.8) return "a";
    return (x - 9) % 8 === 0 ? "b" : x + y < 48 ? "e" : x + y > 84 ? "c" : "d";
  }),
  paint(T - 8, 15, 16, 14, (x, y) => { const g = hexIn(x, y, T, 22, 6.5); return g <= 0 ? null : g < 1.4 ? "Y" : x + y < T + 20 ? "5" : "4"; }),
  paint(T - 4, 36, 9, 10, (x, y) => (y < 38 ? "Y" : y < 42 || x < T + 1 ? (x < T - 1 ? "Y" : "y") : null)),
  paint(T - 2, 45, 3, 4 + f, () => "4", false),
  jar(T, 62, 15, 13),
]), 380);
/** A straw hive on a stand, its bees about it. */
def("hive", 2 * T, 74, [T, 70], [0, 1, 2, 3].map((f): Bits => [
  groundShadow(T, 69, 24, 3),
  paint(T - 21, 52, 42, 18, (x, y) => (y < 56 ? (y === 52 ? "f" : "d") : Math.abs(x + 0.5 - T) > 13 && Math.abs(x + 0.5 - T) < 18 ? (x < T ? "d" : "b") : null)),
  paint(T - 18, 14, 36, 39, (x, y) => {
    const j = y - 14;
    const hw = 17 * Math.sqrt(1 - Math.max(0, 1 - j / 24) ** 2.2);
    const d = x + 0.5 - T;
    if (Math.abs(d) > hw - (j % 6 === 5 ? 0.8 : 0)) return null;
    if (Math.hypot(d, y + 0.5 - 45) < 4.6 || (Math.abs(d) < 4.6 && y >= 45)) return "x";
    if (j % 6 === 5) return "m";
    return (x + j) % 5 === 0 ? "n" : d < -hw * 0.35 ? "O" : d > hw * 0.45 ? "n" : "o";
  }),
  ...[[12, 18, 0], [60, 30, 1], [55, 10, 3]].map(([bx, by, p]) => {
    const a = ((f + p!) / 4) * Math.PI * 2;
    const X = Math.round(bx! + 4 * Math.cos(a));
    const Y = Math.round(by! + 3 * Math.sin(a));
    return paint(X, Y - 2, 5, 5, (x, y) => (y === Y - 2 ? ((x === X + 1 || x === X + 2) ? "C" : null) : y === Y - 1 ? (x === X + 2 ? "C" : null) : y < Y + 2 && x < X + 4 ? ((x - X) % 2 ? "k" : "4") : null), false);
  }),
]), 160);
/** The stove, its pipe up the wall on the right as outside. */
def("stove", 2 * T, 146, [T, 142], [0, 1].map((f): Bits => [
  groundShadow(T, 141, 26, 3.5),
  paint(T + 2, 0, 11, 92, (x, y) => (y % 30 === 29 ? "!" : x < T + 5 ? "#" : x > T + 9 ? "!" : "?")),
  ...[-16, 12].map((d) => paint(T + d, 132, 5, 10, () => "!")),
  paint(T - 24, 86, 48, 50, (x, y) => {
    const d = x + 0.5 - T;
    const j = y - 86;
    const hw = j < 5 ? 23 : j > 44 ? 21 : 18 + 3.5 * Math.sin(((j - 5) / 39) * Math.PI);
    if (Math.abs(d) > hw) return null;
    if (j < 5) return j === 0 ? "#" : "?";
    if (Math.abs(d) < 11 && j > 14 && j < 34) {
      if (Math.abs(d) > 9 || j < 17 || j > 31) return "#";
      const flame = 31 - (6 + 5 * Math.sin(x * 0.9 + f * 2) + 3 * Math.sin(x * 1.7 + f));
      return j > flame + 4 ? "%" : j > flame ? "&" : "1";
    }
    return d < -hw * 0.5 ? "#" : d > hw * 0.5 ? "!" : "?";
  }),
  paint(T - 20, 73, 20, 14, (x, y) => (y < 77 ? (y === 73 ? "I" : x > T - 19 && x < T - 2 ? "G" : null) : x === T - 20 || x === T - 1 ? null : x < T - 14 ? "I" : x > T - 6 ? "F" : "G")),
]), 260);
def("crock", T, 60, [18, 56], [[groundShadow(18, 55, 13, 2.5), dipper(15, 40, 8, 8, 4), dipper(19, 40, 20, 3, 5), dipper(22, 40, 30, 12, 4), paint(6, 32, 25, 24, (x, y) => {
  const d = x + 0.5 - 18.5;
  const hw = y < 35 ? 12 : 10.5 + 1.6 * Math.sin(((y - 35) / 21) * Math.PI);
  return Math.abs(d) > hw ? null : y > 40 && y < 45 ? "G" : d < -5 ? "w" : d > 5 ? "9" : "W";
})]]);
def("flowers", T, 54, [18, 50], [[groundShadow(18, 49, 12, 2.5), leaves(4, 16, 29, 24, [[12, 28, 8, 8], [24, 27, 8, 9], [18, 33, 10, 7]], "ghijJ", 61), ...([[9, 24, "R"], [17, 18, "w"], [25, 20, "V"], [29, 28, "P"], [14, 31, "4"], [22, 30, "R"]] as const).map(([x, y, k]) => bloom(x, y + 4, 5, k, k === "4" ? "w" : "4")), paint(8, 36, 21, 14, (x, y) => (y < 39 ? (y === 36 ? "f" : "d") : Math.abs(x + 0.5 - 18.5) > 9.5 - (y - 39) * 0.15 ? null : x < 14 ? "I" : x > 23 ? "F" : "G"))]]);
/** Jars waiting to be shelved, on the floor. */
def("jars", 2 * T, 44, [T, 40], [[groundShadow(T, 39, 30, 3), tint(jar(20, 34, 20, 26, "wW"), SHADES[3]!), tint(jar(52, 34, 18, 22, "cd"), SHADES[2]!), jar(36, 40, 22, 28, "GI"), tint(jar(60, 40, 14, 16), SHADES[1]!), honeyRuns(24, 14, 26, 28, [[31, 15, 10, 1.6], [42, 15, 6, 1.4]], (x, y) => y === 15 && x > 27 && x < 46)]]);
/** A lantern that's a jar of honey on a wall post's hook, lit. */
def("lamp", T, WALL_H, [18, WALL_H - 1], [[paint(17, 26, 3, 6, () => "?", false), paint(12, 31, 13, 4, (_x, y) => (y === 31 ? "Y" : "y")), paint(11, 35, 15, 17, (x, y) => (Math.hypot(x + 0.5 - 18.5, y + 0.5 - 44) < 3.2 ? "w" : Math.hypot(x + 0.5 - 18.5, y + 0.5 - 44) < 6 ? "6" : x === 12 ? "6" : "5"))]]);

// ==== The lights, each on its piece (`piece`; x, y in its own pixels), and the pools they throw on the floor.
const DAY = "#ffe2a8";
export const SHOP_BRAMBLE_LIGHTS: readonly (LightSpot & { piece: string })[] = [
  { piece: "lamp", x: 11, y: 35, w: 15, h: 17, keys: "w65", color: LANTERN_LIGHT, strength: 1, flicker: true, halo: 34 },
  { piece: "stove", x: T - 9, y: 103, w: 18, h: 15, keys: "%&", color: "#ff9a3c", strength: 1, flicker: true, halo: 22 },
  ...WINDOWS.map((c) => ({ piece: `wall-${c}`, x: WIN[0] - WIN[2], y: WIN[1] - WIN[2], w: 2 * WIN[2], h: 2 * WIN[2], keys: "70wij", color: DAY, strength: 0.55, halo: 18 })),
  { piece: "entrance", x: T - DOOR.r, y: DOOR.cy - DOOR.r, w: 2 * DOOR.r, h: DOOR.sill - DOOR.cy + DOOR.r, keys: "70wijmnP", color: DAY, strength: 0.5 },
];
export const SHOP_BRAMBLE_POOLS: readonly (LightPool & { piece: string })[] = [
  { piece: "lamp", x: 18, y: WALL_H + 6, rx: 46, ry: 15, color: LANTERN_LIGHT, strength: 0.3 },
  { piece: "stove", x: T, y: 146, rx: 40, ry: 13, color: "#ff9a3c", strength: 0.3 },
  ...WINDOWS.map((c) => ({ piece: `wall-${c}`, x: T, y: WALL_H + 10, rx: 30, ry: 9, color: DAY, strength: 0.18 })),
  { piece: "entrance", x: T, y: EH - 8, rx: 40, ry: 12, color: DAY, strength: 0.25 },
];

// ==== The layout.
const LAYOUT: ShopPlace[] = [];
const at = (name: string, col: number, row: number, solid: boolean, more: Partial<ShopPlace> = {}) => LAYOUT.push({ name, col, row, solid, ...more });
const N = SHOP_BRAMBLE_N;
// -- The floor (every square), the rug, the sticky prints and the spill lying on it.
for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
  const rr = r - RUG.row;
  const rc = c - RUG.col;
  at(rr >= 0 && rr < RUG.h && rc >= 0 && rc < RUG.w ? `ring-${rr}${rc}` : MARKED.has(`${c},${r}`) ? `floor-mark-${c}-${r}` : `floor-${r % 2}${c % 2}`, c, r, false);
}
const FLOOR_COUNT = LAYOUT.length;
// -- The walls: the back on row 0, the sides on columns 0 and 15, the low front on row 15 with the round door in its middle.
for (let c = 0; c < N; c++) if (!WINDOWS.some((w) => c === w + 1)) at(`wall-${c}`, c, 0, true, (WINDOWS as readonly number[]).includes(c) ? { w: 2 } : {});
const SIDE: Readonly<Record<string, string>> = { "0,6": "wall-side-knot", "0,11": "wall-side-comb", "15,4": "wall-side-comb", "15,9": "wall-side-knot", "15,12": "wall-side-comb" };
for (let r = 1; r < N; r++) for (const c of [0, N - 1]) at(SIDE[`${c},${r}`] ?? "wall-side", c, r, true);
for (let c = 1; c < N - 1; c++) if (c < 7 || c > 8) at(`hem-${c % 2}`, c, N - 1, true);
at("entrance", 7, N - 1, false, { exit: true, w: 2 });
at("lamp", 4, 0, false);
at("lamp", 11, 0, false);
// -- The back: three shelves of honey, the counter before them with the crate on it.
at("shelves", 5, 1, true, { w: 6 });
at("counter", 6, 3, true, { w: 4 });
at("crate", 6, 3, false); // on the counter (SHOP_BRAMBLE_CRATE_AT): its place is the counter's
// -- Round the edges.
for (const r of [2, 5, 8]) at("barrel", 1, r, true, { w: 2 });
at("crock", 3, 2, true);
at("stove", 13, 2, true, { w: 2 });
at("jars", 13, 5, true, { w: 2 });
at("hive", 13, 8, true, { w: 2 });
for (const [c, r] of [[14, 10], [14, 13], [1, 11]] as const) at("flowers", c, r, true);
at("jars", 1, 13, true, { w: 2 });
at("jars", 12, 13, true, { w: 2 });
// -- The battle spot.
const TABLE_ROW = 10;
at("stump-table", 7, TABLE_ROW, true, { w: 2 });

/** Where every piece goes: the floor first, then the upright pieces north to south. */
export const SHOP_BRAMBLE_LAYOUT: readonly ShopPlace[] = [...LAYOUT.slice(0, FLOOR_COUNT), ...LAYOUT.slice(FLOOR_COUNT).sort((a, b) => a.row - b.row || a.col - b.col)];
/** Where he and you stand for a challenge: either side of the stump table, clear of its stools (the boss west). */
export const SHOP_BRAMBLE_MARKS = { boss: [5.5, TABLE_ROW], you: [9.5, TABLE_ROW] } as const;
