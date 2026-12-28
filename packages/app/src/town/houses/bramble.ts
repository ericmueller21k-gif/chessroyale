/**
 * Bramble's Honey Tree (Dec 28; Eric picked it of three): a big old hollow oak with a round door, its knothole brimming over with honey
 * that runs down the bark into a jar, a hive hanging from its bough, two round windows, bees going round. Its colors: honey-kit.ts.
 */
import type { Character, Frame, Layer, Part } from "../../characters/sprite.ts";
import { grain, groundShadow, paint, signBoard, signFace, signPost, tuft, WARM, type LightPool, type LightSpot, type Pt } from "./kit.ts";
import { band, bees, bloom, hexIn, honeyRuns, HONEY_PAL, jar, leaves, type Placed } from "./honey-kit.ts";

const W = 144;
const H = 214;
const FOOT = 208;
const CX = 74;

/** The trunk's sides at a height: a stout bole, its roots flaring at the ground, its boughs spreading under the crown. */
const left = (y: number) => 41 - Math.max(0, (y - 162) / 44) ** 2 * 17 - Math.max(0, (98 - y) / 30) ** 2 * 12 + Math.sin(y * 0.11) * 1.4;
const right = (y: number) => 108 + Math.max(0, (y - 160) / 46) ** 2 * 20 + Math.max(0, (98 - y) / 30) ** 2 * 12 + Math.sin(y * 0.09 + 1) * 1.4;
const rootEdge = (x: number) => 205 + 2 * Math.sin(x * 0.42);
const trunk = paint(4, 64, 136, FOOT - 64, (x, y) => {
  const a = left(y);
  const b = right(y);
  if (x < a || x > b || y > rootEdge(x)) return null;
  const u = (x - a) / (b - a);
  // Bark: long furrows that follow the trunk's sides, broken here and there.
  const s = u * 15 + Math.sin(y * 0.07 + u * 5) * 0.55;
  const col = Math.floor(s);
  const f = s - col;
  const broken = grain(col, Math.floor((y + col * 7) / 13), 8) < 0.3;
  let l = 0.86 - 0.72 * u;
  if (f < 0.2 && !broken) return u > 0.7 ? "a" : "b";
  if (f > 0.2 && f < 0.42) l += 0.12;
  if (f > 0.8) l -= 0.14;
  l += (grain(col, Math.floor(y / 9), 5) - 0.5) * 0.2;
  if (grain(x, y, 6) < 0.05) l -= 0.2;
  return band(Math.max(0, Math.min(0.999, l)), "abcde");
});
/** The bough reaching right, the hive on it. */
const bough = paint(98, 86, 44, 26, (x, y) => {
  const t = (x - 98) / 42;
  const c = 104 - t * 9 + Math.sin(t * 5) * 1.5;
  const hw = 5.2 - t * 3;
  const d = y + 0.5 - c;
  if (Math.abs(d) > hw || x > 140) return null;
  return d < -hw * 0.35 ? "d" : d > hw * 0.4 ? "a" : (x * 3 + y) % 9 === 0 ? "b" : "c";
});
const crownBack = leaves(0, 0, 144, 92, [[29, 58, 20, 24], [114, 56, 20, 25], [72, 26, 34, 24], [45, 34, 27, 25], [101, 34, 27, 25]], "gghi", 21);
const crown = leaves(0, 0, 144, 100, [[72, 48, 34, 28], [28, 70, 24, 19], [116, 70, 23, 18], [52, 70, 25, 18], [96, 70, 25, 18], [74, 74, 20, 15]], "ghijJ", 22);

// ---- The knothole, honey brimming out of it and down the bark.
const KX = 58;
const KY = 113;
const knot = paint(KX - 11, KY - 9, 23, 19, (x, y) => {
  const d = Math.hypot((x + 0.5 - KX) / 10.5, (y + 0.5 - KY) / 8.5);
  if (d > 1) return null;
  if (d > 0.7) return x + y < KX + KY - 3 ? "f" : x + y > KX + KY + 6 ? "b" : "d";
  return y > KY + 1 ? "4" : y > KY ? "5" : "x";
});
const runs = honeyRuns(40, KY + 1, 34, 86, [[52, KY + 4, 25, 2.6], [58, KY + 4, 62, 3.6], [64.5, KY + 4, 38, 2.4]], (x, y) => ((x + 0.5 - KX) / 9) ** 2 + ((y + 0.5 - KY - 4) / 4.6) ** 2 < 1 && y > KY + 1);
const catchJar = jar(58, 205, 15, 17);

// ---- The round door: planks, a hexagon of lit glass, a stout ring round it, a stone step.
const DX = 88;
const DY = 180;
const DR = 19;
const ring = paint(DX - DR - 5, DY - DR - 5, 2 * DR + 10, 2 * DR + 9, (x, y) => {
  const dx = x + 0.5 - DX;
  const dy = y + 0.5 - DY;
  const d = Math.hypot(dx, dy);
  if (d > DR + 4.4 || y > 204) return null;
  const block = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 14 + 0.01);
  const edge = ((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 14 - block;
  if (edge < 0.1 && d > DR) return "b";
  return dx + dy < -14 ? "f" : dx + dy > 16 ? "c" : (block % 3 === 0 ? "d" : "e");
});
const door = paint(DX - DR, DY - DR, 2 * DR, 2 * DR, (x, y) => {
  const dx = x + 0.5 - DX;
  const dy = y + 0.5 - DY;
  const d = Math.hypot(dx, dy);
  if (d > DR || y > 202) return null;
  if (d > DR - 1.2) return "a";
  const g = hexIn(x, y, DX, DY - 4, 8.4);
  if (g > 0) return g < 1.6 ? (dx < 0 ? "f" : "c") : Math.abs(dx) < 0.6 || (Math.abs(dy + 4) < 0.6) ? "c" : dx + dy < -5 ? "6" : dx + dy < 1 ? "5" : "4";
  if (Math.hypot(x + 0.5 - DX - 12, y + 0.5 - DY - 5) < 1.9) return dx < 11.8 ? "Y" : "y";
  if ((Math.round(dy) === 9 || Math.round(dy) === -14) && dx < 9) return (x + 1) % 4 === 0 ? "s" : "p"; // iron straps
  const i = ((x - DX + 40) % 6 + 6) % 6;
  return i === 0 ? "b" : i === 1 ? "e" : dx > 8 ? "c" : "d";
});
const step = paint(DX - 20, 202, 41, 6, (x, y) => (y === 202 ? (x < DX + 8 ? "s" : "r") : (x * 5 + y) % 13 === 0 || y === 207 ? "p" : x < DX ? "r" : "q"));

/** A round window under a little shingle brow. */
const win = (cx: number, cy: number, r: number): Placed =>
  paint(cx - r - 3, cy - r - 3, 2 * r + 6, 2 * r + 6, (x, y) => {
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - cy;
    const d = Math.hypot(dx, dy);
    if (d > r + 2.4) return null;
    if (d > r) return dx + dy < -2 ? "f" : dx + dy > 5 ? "c" : "e";
    if (Math.abs(dx) < 0.6 || Math.abs(dy) < 0.6) return "c";
    return dx + dy < -2 ? "6" : dx + dy < 3 ? "5" : "4";
  });
const winL = win(83, 125, 6);
const winR = win(99, 146, 5);

// ---- The hive on its rope: fat rings of straw, a dark way in.
const HX = 125;
const HT = 106;
const rope = paint(HX - 1, 96, 2, 12, (x) => (x === HX - 1 ? "f" : "d"));
const RINGS = [5.5, 9, 11.5, 12.5, 11.5, 8.5];
const hive = paint(HX - 14, HT, 28, 33, (x, y) => {
  const j = y - HT;
  const i = Math.floor(j / 5.5);
  if (i >= RINGS.length) return null;
  const t = (j % 5.5) / 5.5 - 0.45;
  const hw = RINGS[i]! + 0.6 - t * t * 6;
  const dx = x + 0.5 - HX;
  if (Math.abs(dx) > hw) return null;
  if (Math.hypot(dx / 3.4, (y + 0.5 - HT - 20) / 3) < 1) return "x";
  const l = 0.78 - 0.5 * (dx / hw) - (t > 0.3 ? 0.34 : 0) + (t < -0.25 ? 0.12 : 0);
  return band(Math.max(0, Math.min(0.999, l)), "lmnoO");
});
const hiveDrip = honeyRuns(HX - 6, HT + 32, 12, 14, [[HX - 1, HT + 32, 7, 1.8]]);

// ---- The sign on its two posts, at the front left; grass and flowers at the roots.
const BOARD: Pt = [3, 167];
const BW = 44;
const BH = 25;
const board = signBoard(BOARD[0], BOARD[1], BW, BH, "bdef", "STU", "4");
const postL = signPost(BOARD[0] + 5, BOARD[1] + BH - 3, FOOT - 1, "bcde");
const postR = signPost(BOARD[0] + BW - 9, BOARD[1] + BH - 3, FOOT - 1, "bcde");
const shadow = groundShadow(CX, FOOT - 3, 69, 6);
const green: Placed[] = [tuft(8, 207, 8, "jh"), tuft(48, 207, 7, "jh"), tuft(113, 207, 8, "jh"), tuft(136, 207, 9, "jh"), bloom(118, 207, 11, "w"), bloom(126, 207, 14, "R"), bloom(131, 207, 9, "w"), bloom(51, 207, 9, "R")];

const parts: Record<string, Part> = {};
const at: Record<string, Pt> = {};
const add = (name: string, p: Placed) => ((parts[name] = p.part), (at[name] = p.at), name);
const names = [
  add("shadow", shadow), add("crownBack", crownBack), add("bough", bough), add("trunk", trunk), add("rope", rope), add("hive", hive), add("hiveDrip", hiveDrip), add("crown", crown), add("knot", knot), add("runs", runs),
  add("winL", winL), add("winR", winR), add("ring", ring), add("door", door), add("step", step), add("catchJar", catchJar),
  ...green.map((g, i) => add(`green${i}`, g)), add("postL", postL), add("postR", postR), add("board", board),
];
const layers: Layer[] = names.map((part) => ({ part, x: at[part]![0], y: at[part]![1] }));
const N = 12;
const frames: Frame[] = Array.from({ length: N }, (_, f) => ({ ms: 150, layers, specks: bees(f, N, [[125, 118, 14, 7, 0], [110, 98, 12, 5, 0.4], [60, 104, 14, 4, 0.7]]) }));
export const HOUSE_BRAMBLE: Character = { id: "house-bramble", name: "Bramble's Honey Tree", w: W, h: H, foot: [72, FOOT], palette: HONEY_PAL, parts, anims: { idle: { loop: true, frames } } };
export const HOUSE_BRAMBLE_SIGN = signFace(BOARD[0], BOARD[1], BW, BH);
export const HOUSE_BRAMBLE_DOOR = DX;
export const HOUSE_BRAMBLE_LIGHTS: readonly LightSpot[] = [
  { x: DX - 9, y: DY - 14, w: 18, h: 20, keys: "456", color: WARM, strength: 0.85 },
  { x: 76, y: 118, w: 14, h: 14, keys: "456", color: WARM, strength: 0.8 },
  { x: 93, y: 140, w: 12, h: 12, keys: "456", color: WARM, strength: 0.8 },
  { x: 40, y: KY - 1, w: 34, h: 86, keys: "23456", color: "#ffb02e", strength: 0.35 },
];
export const HOUSE_BRAMBLE_POOLS: readonly LightPool[] = [{ x: DX, y: FOOT - 2, rx: 18, ry: 4, color: WARM, strength: 0.3 }];
