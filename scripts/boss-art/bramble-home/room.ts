/**
 * Inside Bramble's honey jar (look C's inside; a picture for Eric, wired to nothing). A 16 x 16 box room as Moo & Moon's barn's (moo-art.ts):
 * the walls are glowing comb behind a wooden frame, the floor's hexagon planks, his counter at the back under three shelves of honey,
 * the battle spot on a comb rug in the middle (your stool has honey on it), honey barrels, a hive and a stove round the edges.
 * Its layout and pieces have the rooms' own shapes, so a build job can start from them.
 */
import type { Character, Frame, Layer, Part } from "../../../packages/app/src/characters/sprite.ts";
import { grain, groundShadow, paint, type Pt } from "../../../packages/app/src/town/houses/kit.ts";
import { PARK_TABLE } from "../../../packages/app/src/town/houses/park.ts";
import { bloom, cell, dipper, hexIn, honeyRuns, HONEY_PAL, jar, leaves, type Placed } from "./honey-kit.ts";
import { BRAMBLE_CRATE } from "./things.ts";

const T = 37;
const WALL_H = 130;
export const SHOP_BRAMBLE_N = 16;

const PAL: Record<string, string> = {
  ...HONEY_PAL,
  D: "#8f4c10", E: "#b5670f", H: "#d08417", K: "#e39d2b", // the walls' comb: deep to lit
  L: "#8a6238", M: "#966c40", N: "#a27748", Q: "#ad8252", X: "#6e4a29", // the floor's planks and their joints
  Z: "#d9a23c", z: "#c48a2a", // the rug
  "7": "#8fd0ee", "0": "#c9ecf5", // the sky outside
  "!": "#26242a", "?": "#3f3c45", "#": "#5f5b68", // iron
  "&": "#ff8a2a", "%": "#ffd35a", // fire
};
export const SHOP_BRAMBLE_PIECES: Record<string, Character> = {};
type Bits = (Placed | null)[];
function def(name: string, w: number, h: number, foot: Pt, frames: Bits[], ms = 1000): Character {
  const parts: Record<string, Part> = {};
  const fr: Frame[] = frames.map((bs, f) => ({ ms, layers: bs.filter((b): b is Placed => !!b).map((b, i): Layer => ((parts[`f${f}p${i}`] = b.part), { part: `f${f}p${i}`, x: b.at[0], y: b.at[1] })) }));
  return (SHOP_BRAMBLE_PIECES[name] = { id: `shop-bramble-${name}`, name: `Bramble's honey jar: ${name}`, w, h, foot, palette: PAL, parts, anims: { idle: { loop: true, frames: fr } } });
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
/** Sticky paw prints, and a spill: flat on the floor. */
const paw = (cx: number, cy: number): Placed => paint(cx - 6, cy - 7, 12, 13, (x, y) => {
  const at = (px: number, py: number, rx: number, ry: number) => ((x + 0.5 - px) / rx) ** 2 + ((y + 0.5 - py) / ry) ** 2 <= 1;
  if (at(cx, cy + 2, 4, 3.2)) return x + y < cx + cy ? "4" : "3";
  return at(cx - 4, cy - 2, 1.5, 1.7) || at(cx - 1.4, cy - 4.4, 1.4, 1.8) || at(cx + 1.6, cy - 4.4, 1.4, 1.8) || at(cx + 4.2, cy - 2, 1.5, 1.7) ? "3" : null;
}, false);
def("paws", T, 2 * T, [18, 55], [[paw(11, 14), paw(25, 32), paw(11, 50), paw(25, 68)]]);
def("spill", 2 * T, T, [T, 18], [[paint(4, 4, 66, 30, (x, y) => {
  const a = Math.atan2((y - 19) / 12, (x - 37) / 30);
  const d = Math.hypot((x + 0.5 - 37) / 30, (y + 0.5 - 19) / 12) / (1 + 0.12 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7));
  if (d > 1) return null;
  if (d > 0.9) return y < 19 ? "5" : "2";
  return ((x - 26) / 9) ** 2 + ((y - 13) / 2.2) ** 2 < 1 ? "6" : d > 0.7 && y > 19 ? "3" : "4";
}, false)]]);

// ==== The walls: the comb lit from behind over a plank wainscot, a beam along the top, posts.
const BEAM = 13;
const SILL = 82;
const combAt = (X: number, Y: number): string => {
  const c = cell(X, Y * 0.866, 18.5);
  if (c.wall < 1.3) return "b";
  if (c.wall < 2.3) return "D";
  const t = grain(mod(c.q, 8), mod(c.r, 2), 5);
  const base = t < 0.3 ? 0 : t < 0.72 ? 1 : 2;
  const cx = X - (c.q * 18.5 + (c.r & 1 ? 9.25 : 0));
  const cy = Y - (c.r * 0.866 * 18.5) / 0.866;
  return "DEHK"[Math.min(3, base + (cx + cy < -4 ? 1 : 0))]!;
};
const wainscot = (x: number, y: number, X: number): string => {
  if (y < SILL + 5) return y === SILL ? "f" : y === SILL + 4 ? "a" : "d";
  if (y > WALL_H - 7) return y === WALL_H - 6 ? "e" : y === WALL_H - 1 ? "a" : "c";
  const i = mod(X, 9.25);
  return i < 1 ? "a" : i < 2 ? "e" : grain(Math.floor(X / 9.25) % 8, Math.floor(y / 9), 8) > 0.72 ? "c" : "d";
};
const wallAt = (x: number, y: number, X: number): string => (y < BEAM ? (y === 0 ? "f" : y < 3 ? "e" : y === BEAM - 1 ? "a" : y > BEAM - 4 ? "b" : grain(Math.floor(X / 6), y, 9) > 0.8 ? "c" : "d") : y < SILL ? combAt(X, y - BEAM) : wainscot(x, y, X));
const post = (x0: number, w: number, y0: number, y1: number): Placed => paint(x0, y0, w, y1 - y0, (x, y) => {
  const i = x - x0;
  return i === 0 ? "f" : i < 3 ? "e" : i > w - 3 ? "b" : grain(i, Math.floor(y / 7), 14) > 0.75 ? "c" : "d";
});
for (const p of [0, 1]) def(`wall-${p}`, T, WALL_H, [18, WALL_H - 1], [[paint(0, 0, T, WALL_H, (x, y) => wallAt(x, y, x + p * T), false)]]);
for (const p of [0, 1]) def(`wall-post-${p}`, T, WALL_H, [18, WALL_H - 1], [[paint(0, 0, T, WALL_H, (x, y) => wallAt(x, y, x + p * T), false), post(13, 11, 1, WALL_H - 1)]]);
/** A side wall's piece: only its top 37 px show over the next one down, so its comb meets itself every square. */
def("wall-side", T, WALL_H, [18, WALL_H - 1], [[paint(0, 0, T, WALL_H, (x, y) => (y < SILL ? combAt(x, y) : wainscot(x, y, x)), false), post(0, 6, 0, WALL_H), post(T - 6, 6, 0, WALL_H)]]);
/** A hexagon window (the ones look C has outside), the meadow in it. */
def("wall-win", 2 * T, WALL_H, [T - 1, WALL_H - 1], [[
  paint(0, 0, 2 * T, WALL_H, (x, y) => wallAt(x, y, x), false),
  paint(T - 24, 20, 48, 56, (x, y) => {
    const g = hexIn(x, y, T, 47, 21);
    if (g < 0) return null;
    if (g < 4) return x + y < T + 44 ? "f" : x + y > T + 60 ? "c" : "e";
    if (g < 5) return "a";
    if (Math.abs(x + 0.5 - T) < 1 || Math.abs(y + 0.5 - 47) < 1) return "d";
    const hill = 53 + 3 * Math.sin(x * 0.13);
    return y > hill + 5 ? "i" : y > hill ? "j" : ((x - 28) / 7) ** 2 + ((y - 39) / 3) ** 2 < 1 ? "w" : y > 44 ? "0" : "7";
  }),
]]);
/** The low front wall and the way out: a round-topped doorway as outside. */
const HEM = 30;
def("hem", T, HEM, [18, HEM - 8], [[paint(0, 0, T, HEM, (x, y) => (y < 5 ? (y === 0 ? "f" : y === 4 ? "a" : "e") : x % 9 === 0 ? "a" : x % 9 === 1 ? "e" : y > HEM - 4 ? "b" : "d"), false)]]);
const EW = 2 * T;
const EH = 96;
def("entrance", EW, EH, [T, EH - 8], [[paint(0, 0, EW, EH, (x, y) => {
  const dx = Math.abs(x + 0.5 - T);
  const arch = (r: number) => (y < 38 ? Math.hypot(dx, (y + 0.5 - 38) * 1.0) < r : dx < r);
  if (!arch(36.5)) return null;
  if (!arch(27)) return arch(28) ? "a" : !arch(35) ? (x < T ? "f" : "c") : Math.floor((y < 38 ? Math.atan2(38 - y, x - T) * 34 : y) / 11) % 2 ? "d" : "e";
  if (y > EH - 6) return "c";
  const hill = 52 + 4 * Math.sin(x * 0.09 + 1);
  if (y > hill) return dx < 5 + (y - hill) * 0.3 ? (grain(x, y, 17) > 0.8 ? "m" : "n") : grain(x >> 1, y, 18) > 0.93 ? "P" : grain(x, y, 19) > 0.8 ? "j" : "i";
  return ((x - 26) / 9) ** 2 + ((y - 30) / 3.5) ** 2 < 1 ? "w" : y > 38 ? "0" : "7";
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
SHOP_BRAMBLE_PIECES.crate = BRAMBLE_CRATE;

// ==== The battle spot: a tree-stump table (the park table's size and foot, its board where every home's is) and two stools; honey on yours.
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
def("table", PW, PH, [PF[0], PF[1]], [[
  groundShadow(PF[0], PF[1] - 1, 20, 3.5),
  ...stool(16, PF[1] - 1), ...stool(PW - 17, PF[1] - 1),
  honeyRuns(PW - 32, PF[1] - 21, 30, 24, [[PW - 25, PF[1] - 14, 8, 1.7], [PW - 19, PF[1] - 14, 13, 2], [PW - 12, PF[1] - 14, 6, 1.6]], (x, y) => ((x + 0.5 - PW + 18) / 10.5) ** 2 + ((y + 0.5 - PF[1] + 16.5) / 3) ** 2 < 1),
  paint(PF[0] - 13, PF[1] - 16, 26, 17, (x, y) => {
    const j = y - PF[1] + 16;
    const hw = 9 + Math.max(0, j - 10) * 0.7;
    const d = x + 0.5 - PF[0];
    return Math.abs(d) > hw ? null : (x * 3 + (y >> 2)) % 7 === 0 ? "a" : d < -4 ? "d" : d > 4 ? "b" : "c";
  }),
  paint(PF[0] - 16, PF[1] - 42, 32, 33, (x, y) => {
    const i = x - PF[0] + 16;
    const j = y - PF[1] + 42;
    if (j >= 30) return j === 30 ? "e" : j === 32 ? "b" : "c";
    if (i >= 4 && i < 28 && j >= 3 && j < 27) return (Math.floor((i - 4) / 3) + Math.floor((j - 3) / 3)) % 2 ? "c" : "U";
    return i === 0 || j === 0 ? "f" : i === 31 ? "c" : (i === 3 || i === 28) && j > 1 && j < 28 ? "b" : (j === 2 || j === 27) && i > 2 && i < 29 ? "b" : "e";
  }),
]]);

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

// ==== The layout: the rooms' own shape (a piece, its square, its width in squares).
type Place = { name: string; col: number; row: number; w?: number; flip?: boolean };
const layout: Place[] = [];
const N = SHOP_BRAMBLE_N;
for (let r = 0; r < N; r++) for (let c = 1; c < N - 1; c++) {
  const rr = r - RUG.row;
  const rc = c - RUG.col;
  layout.push({ name: rr >= 0 && rr < RUG.h && rc >= 0 && rc < RUG.w ? `ring-${rr}${rc}` : `floor-${r % 2}${c % 2}`, col: c, row: r });
}
layout.push({ name: "paws", col: 11, row: 6 }, { name: "paws", col: 11, row: 4 }, { name: "spill", col: 2, row: 9, w: 2 });
const POSTS = [0, 4, 11, 15];
for (let c = 0; c < N; c++) {
  if (c === 2 || c === 12) { layout.push({ name: "wall-win", col: c, row: 0, w: 2 }); c++; continue; }
  layout.push({ name: POSTS.includes(c) ? `wall-post-${c % 2}` : `wall-${c % 2}`, col: c, row: 0 });
}
layout.push({ name: "lamp", col: 4, row: 0 }, { name: "lamp", col: 11, row: 0 }, { name: "shelves", col: 5, row: 1, w: 6 });
const props: Place[] = [
  { name: "barrel", col: 1, row: 2, w: 2 }, { name: "barrel", col: 1, row: 5, w: 2 }, { name: "barrel", col: 1, row: 8, w: 2 }, { name: "crock", col: 3, row: 2 },
  { name: "stove", col: 13, row: 2, w: 2 }, { name: "jars", col: 13, row: 5, w: 2 }, { name: "hive", col: 13, row: 8, w: 2 }, { name: "flowers", col: 14, row: 10 }, { name: "flowers", col: 14, row: 13 },
  { name: "flowers", col: 1, row: 11 }, { name: "jars", col: 1, row: 13, w: 2 }, { name: "jars", col: 12, row: 13, w: 2 },
  { name: "counter", col: 6, row: 3, w: 4 }, { name: "crate", col: 6, row: 3 }, { name: "table", col: 7, row: 10, w: 2 },
];
for (let r = 1; r < N; r++) for (const c of [0, N - 1]) props.push({ name: "wall-side", col: c, row: r });
for (let c = 1; c < N - 1; c++) if (c !== 7 && c !== 8) props.push({ name: "hem", col: c, row: N - 1 });
props.push({ name: "entrance", col: 7, row: N - 1, w: 2 });
layout.push(...props.sort((a, b) => a.row - b.row));
export const SHOP_BRAMBLE_LAYOUT = layout;
/** Where he and you stand for a challenge, and the clerk behind the counter (squares). */
export const SHOP_BRAMBLE_MARKS = { boss: [5.5, 10], you: [9.5, 10], keeper: [7.5, 2.4] } as const;
