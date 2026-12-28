/**
 * Look B, "the beehive cottage": fat coils of straw stacked to a rounded top with a honey dipper for its finial, a honeycomb window of seven
 * lit cells over a round-topped door, a plank porch, flowers all round. Pictures only (honey-kit.ts).
 */
import type { Character, Frame, Layer, Part } from "../../../packages/app/src/characters/sprite.ts";
import { grain, groundShadow, lantern, paint, signBoard, signFace, signPost, tuft, WARM, type LightPool, type LightSpot, type Pt } from "../../../packages/app/src/town/houses/kit.ts";
import { band, bees, bloom, cell, dipper, hexIn, honeyRuns, HONEY_PAL, jar, leaves, type Placed } from "./honey-kit.ts";

const W = 144;
const H = 186;
const FOOT = 180;
const CX = 74;
/** The coils, top to bottom: each one's half width; each 19 px tall. */
const COILS = [20, 34, 44, 51, 55, 56, 54];
const CT = 38;
const CH = 19;
const straw = COILS.map((hw0, i): Placed => {
  const top = CT + i * CH;
  return paint(CX - hw0 - 3, top, 2 * hw0 + 6, CH + 2, (x, y) => {
    const t = (y + 0.5 - top) / (CH + 2);
    const u = t * 2 - 1;
    const hw = hw0 + 1.5 - Math.abs(u) ** 3 * 8;
    const dx = x + 0.5 - CX;
    if (Math.abs(dx) > hw) return null;
    const nx = dx / hw0;
    // The straw lies along the coil; a twine binds it slantwise every few pixels.
    const bind = (((dx + 200) * (1 + nx * nx * 0.35) + (y - top) * 0.55) % 13 + 13) % 13;
    let l = 0.63 - 0.34 * nx - 0.12 * nx * nx - (u > 0.5 ? (u - 0.5) * 0.9 : 0) + (u < -0.35 ? 0.14 : 0);
    if (bind < 1.3) l -= 0.32;
    else if (bind < 2.6) l += 0.16;
    else if (grain(Math.floor((x + (y % 3) * 3) / 7), y, 31) < 0.32) l -= 0.18;
    return band(Math.max(0, Math.min(0.999, l)), "lmnoO");
  });
});
const finial = dipper(CX, CT + 6, CX, 3, 7);
const drizzle = honeyRuns(CX - 24, 14, 48, 58, [[CX - 13, CT + 6, 14, 2.3], [CX - 4, CT + 6, 27, 2.8], [CX + 7, CT + 6, 10, 2.2], [CX + 14, CT + 6, 20, 2.3]], (x, y) => ((x + 0.5 - CX) / 18) ** 2 + ((y + 0.5 - CT - 4) / 6) ** 2 < 1 && y > CT - 2);

// ---- The honeycomb window: seven lit cells in a wooden comb.
const WX = CX;
const WY = 97;
const CELL = 15;
const comb = paint(WX - 25, WY - 24, 50, 48, (x, y) => {
  const c = cell(x + 0.5 - WX, y + 0.5 - WY, CELL);
  const own = c.r === 0 ? Math.abs(c.q) <= 1 : Math.abs(c.r) === 1 && (c.q === 0 || c.q === -1);
  if (!own) {
    // The frame's outer edge: a pixel or two past the cells.
    const n = [[-2, 0], [2, 0], [0, -2], [0, 2]].some(([a, b]) => {
      const e = cell(x + a! + 0.5 - WX, y + b! + 0.5 - WY, CELL);
      return e.r === 0 ? Math.abs(e.q) <= 1 : Math.abs(e.r) === 1 && (e.q === 0 || e.q === -1);
    });
    return n ? (x - WX + (y - WY) < 0 ? "f" : "c") : null;
  }
  if (c.wall < 1.5) return x - WX + (y - WY) < 0 ? "e" : "d";
  const lit = grain(c.q + 5, c.r + 5, 3);
  if (c.wall > 2.4 && c.wall < 4.4 && lit > 0.25 && (x * 2 - y) % 9 < 2) return "6";
  return lit < 0.3 ? "3" : lit < 0.7 ? "4" : "5";
});

// ---- The door under a little brow of straw, on a plank porch.
const DL = CX - 15;
const DR = CX + 15;
const DT = 126;
const PORCH = 170;
const arch = (x: number, y: number, r: number, top: number) => Math.abs(x + 0.5 - CX) <= r && (y >= top + r || Math.hypot(x + 0.5 - CX, y + 0.5 - top - r) <= r);
const frame = paint(DL - 5, DT - 5, 40, PORCH - DT + 5, (x, y) => (arch(x, y, 19, DT - 4) ? (x < CX - 13 ? "f" : x > CX + 14 ? "c" : y < DT + 4 ? "e" : "d") : null));
const door = paint(DL, DT, 30, PORCH - DT, (x, y) => {
  if (!arch(x, y, 15, DT)) return null;
  const g = hexIn(x, y, CX, DT + 14, 6.6);
  if (g > 0) return g < 1.4 ? "b" : x - CX + (y - DT - 14) < -2 ? "6" : "5";
  if (Math.hypot(x + 0.5 - CX - 10, y + 0.5 - DT - 27) < 1.9) return x < CX + 10 ? "Y" : "y";
  const i = (x - DL) % 6;
  return i === 0 ? "a" : i === 1 ? "d" : x > CX + 7 ? "b" : "c";
});
const porch = paint(CX - 60, PORCH, 120, FOOT - PORCH, (x, y) => {
  const j = y - PORCH;
  if (j < 3) return j === 0 ? "f" : (x + 3) % 17 === 0 ? "c" : j === 2 ? "d" : "e"; // the deck's edge
  if (j === 3) return "b";
  const i = (x - CX + 60) % 24;
  return i < 5 && x > CX - 57 && x < CX + 57 ? (i === 0 ? "e" : i > 3 ? "b" : "c") : "x"; // its legs, dark under it
});
const step = paint(CX - 19, PORCH + 4, 38, 7, (x, y) => (y === PORCH + 4 ? "f" : y === PORCH + 7 ? "b" : x > CX + 8 ? "d" : "e"));
const lamp = lantern(CX + 27, 139, "a", "54");
const hook = paint(CX + 20, 135, 13, 5, (x, y) => (y < 137 ? (y === 135 ? "d" : "b") : x > CX + 29 && x < CX + 32 ? "a" : null));

const BOARD: Pt = [2, 137];
const BW = 46;
const BH = 25;
const board = signBoard(BOARD[0], BOARD[1], BW, BH, "bdef", "STU", "4");
const postL = signPost(BOARD[0] + 5, BOARD[1] + BH - 3, FOOT - 1, "bcde");
const postR = signPost(BOARD[0] + BW - 9, BOARD[1] + BH - 3, FOOT - 1, "bcde");
const shadow = groundShadow(CX, FOOT - 3, 69, 6);
const bushL = leaves(1, 160, 34, 20, [[16, 173, 14, 9]], "ghijJ", 41);
const bushR = leaves(108, 152, 36, 28, [[126, 169, 16, 13], [117, 173, 10, 8]], "ghijJ", 42);
const DOTS: readonly [number, number, string][] = [[118, 165, "w"], [125, 160, "R"], [132, 166, "w"], [128, 172, "V"], [121, 173, "R"], [136, 173, "R"], [9, 172, "R"], [18, 168, "w"], [25, 174, "V"], [13, 176, "w"]];
const dots = paint(2, 156, 140, 24, (x, y) => {
  for (const [cx, cy, p] of DOTS) if (Math.abs(x - cx) + Math.abs(y - cy) <= 1) return x === cx && y === cy ? "4" : p;
  return null;
}, false);
const jars = [jar(100, 170, 11, 13, "GF"), jar(110, 170, 9, 10)];
const green: Placed[] = [tuft(138, 179, 8, "jh"), tuft(3, 179, 7, "jh"), bloom(140, 180, 13, "P")];

const parts: Record<string, Part> = {};
const at: Record<string, Pt> = {};
const add = (name: string, p: Placed) => ((parts[name] = p.part), (at[name] = p.at), name);
const names = [
  add("shadow", shadow), ...straw.map((s, i) => add(`coil${i}`, s)).reverse(), add("finial", finial), add("drizzle", drizzle), add("comb", comb), add("frame", frame), add("door", door), add("porch", porch), add("step", step),
  add("hook", hook), add("lamp", lamp), ...jars.map((j, i) => add(`jar${i}`, j)), add("bushL", bushL), add("bushR", bushR), add("dots", dots), ...green.map((g, i) => add(`green${i}`, g)), add("postL", postL), add("postR", postR), add("board", board),
];
const layers: Layer[] = names.map((part) => ({ part, x: at[part]![0], y: at[part]![1] }));
const N = 12;
const frames: Frame[] = Array.from({ length: N }, (_, f) => ({ ms: 150, layers, specks: bees(f, N, [[118, 74, 13, 6, 0], [28, 62, 13, 5, 0.5], [128, 146, 9, 4, 0.3]]) }));
export const HOUSE_BRAMBLE_B: Character = { id: "house-bramble-b", name: "Bramble's home, look B", w: W, h: H, foot: [72, FOOT], palette: HONEY_PAL, parts, anims: { idle: { loop: true, frames } } };
export const SIGN_B = signFace(BOARD[0], BOARD[1], BW, BH);
export const DOOR_B = CX;
export const LIGHTS_B: readonly LightSpot[] = [
  { x: WX - 25, y: WY - 24, w: 50, h: 48, keys: "3456", color: WARM, strength: 0.9 },
  { x: CX - 7, y: DT + 7, w: 14, h: 14, keys: "56", color: WARM, strength: 0.8 },
  { x: CX + 27, y: 139, w: 8, h: 12, keys: "54", color: WARM, strength: 0.9, halo: 14, flicker: true },
];
export const POOLS_B: readonly LightPool[] = [{ x: CX, y: FOOT - 2, rx: 20, ry: 4, color: WARM, strength: 0.3 }];
