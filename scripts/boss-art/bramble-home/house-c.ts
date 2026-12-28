/**
 * Look C, "the honey jar": he lives in a giant glass jar of honey. A blue checked cloth tied over its lid with a tin stovepipe through it, the
 * jar's paper label for the home's sign, a round-topped door and two hexagon windows let into the glass, a dipper as tall as a door leaning on its
 * side. At night the whole jar glows. Pictures only (honey-kit.ts).
 */
import type { Character, Frame, Layer, Part } from "../../../packages/app/src/characters/sprite.ts";
import { groundShadow, paint, tuft, WARM, type LightPool, type LightSpot, type Pt } from "../../../packages/app/src/town/houses/kit.ts";
import { bees, bloom, cell, dipper, hexIn, honeyRuns, HONEY_PAL, jar, smoke, type Placed } from "./honey-kit.ts";

const W = 144;
const H = 200;
const FOOT = 194;
/** Room over the jar for its pipe's smoke: the whole picture stands this much lower in its frame. */
const SKY = 20;
const CX = 70;
const HALF = 54;
/** The jar: its mouth under the cloth, its shoulders, straight sides, a rounded foot. */
const TOP = 46;
const BOT = 188;
const halfAt = (y: number) => {
  if (y < TOP + 8) return 42;
  if (y < TOP + 26) return 42 + (HALF - 42) * Math.sqrt(1 - ((TOP + 26 - y) / 18) ** 2);
  if (y > BOT - 12) return HALF - 12 + 12 * Math.sqrt(Math.max(0, 1 - ((y - BOT + 12) / 12) ** 2));
  return HALF;
};
const LEVEL = 76;
const BUBBLES: readonly [number, number, number][] = [[33, 146, 2.4], [40, 120, 1.6], [104, 122, 2.6], [111, 136, 1.7], [28, 126, 1.7], [98, 178, 1.8], [44, 178, 2.2], [108, 168, 2.3], [30, 166, 1.6], [92, 118, 1.5]];
const glass = paint(CX - HALF, TOP, 2 * HALF, BOT - TOP, (x, y) => {
  const dx = x + 0.5 - CX;
  const hw = halfAt(y + 0.5);
  if (Math.abs(dx) > hw) return null;
  const e = hw - Math.abs(dx);
  if (e < 1.6) return dx < 0 ? "C" : "A"; // the glass's own edge
  if (e < 3) return dx < 0 ? "B" : "B";
  if (y > BOT - 4) return dx < 10 ? "B" : "A"; // its thick foot
  // The shine down its left side, a short one on the right.
  if (dx > -hw + 7 && dx < -hw + 12 && y > LEVEL - 14 && y < 164 && !(y > 128 && y < 133)) return "6";
  if (dx > -hw + 13 && dx < -hw + 15 && y > LEVEL + 6 && y < 116) return "5";
  if (dx > hw - 9 && dx < hw - 6 && y > LEVEL + 8 && y < 112) return "4";
  const surf = (dx / hw) ** 2;
  const lip = LEVEL + 4 - surf * 4;
  if (y < lip - 7) return dx < -hw * 0.45 ? "C" : dx > hw * 0.6 ? "A" : "B"; // the air over the honey
  if (y < lip) return y < lip - 5 || dx < -10 ? "5" : "4"; // the honey's top, seen over its rim
  for (const [bx, by, r] of BUBBLES) {
    const d = Math.hypot(x + 0.5 - bx, y + 0.5 - by);
    if (d <= r) return x + 0.5 < bx && y + 0.5 < by ? "6" : "5";
  }
  // A piece of the comb hanging in the honey on the right.
  const inComb = Math.hypot((x - 101) / 21, (y - 101) / 13) < 1 && dx < hw - 9;
  if (inComb) return cell(x, y, 9).wall < 1 ? "1" : "2";
  const n = dx / hw + (y - 130) * 0.0025;
  const dither = (x + y) % 2 === 0 ? 0.03 : 0;
  return n + dither > 0.78 ? "1" : n + dither > 0.44 ? "2" : n + dither > -0.42 ? "3" : "4";
});

// ---- The cloth over the lid, tied with string: blue checks, its frill below the string.
const CT = 26;
const TIE = 44;
const cloth = paint(CX - 56, CT, 112, 34, (x, y) => {
  const dx = x + 0.5 - CX;
  const dome = CT + 2 + 7 * (dx / 47) ** 4 * 1.1;
  const fold = Math.sin(dx * 0.52);
  const hem = 55 + fold * 2.2;
  const hw = y < TIE ? 45 + Math.min(3, (y - CT) * 0.3) : 47 + (y - TIE) * 0.6;
  if (Math.abs(dx) > hw || y + 0.5 < dome || y > hem) return null;
  if (y >= TIE - 1 && y <= TIE + 1) return y === TIE + 1 ? "c" : (x + y) % 4 === 0 ? "d" : "f"; // the string
  // The checks bend with the cloth: rows curve over the lid, and the frill's fan out.
  const u = y > TIE ? dx * (47 / hw) : dx;
  const v = y > TIE ? y - TIE : y - dome * 0.7;
  const cu = Math.floor((u + 400) / 6) % 2;
  const cv = Math.floor((v + 40) / 5) % 2;
  const shade = (y > TIE && fold < -0.35) || dx > hw * 0.62;
  if (y > hem - 1.4) return shade ? "W" : "w"; // its hem
  if (cu && cv) return shade ? "F" : "G";
  if (cu || cv) return shade ? "G" : "I";
  return shade ? "W" : "w";
});
const bow = paint(CX - 30, TIE - 6, 20, 20, (x, y) => {
  const dx = x + 0.5 - (CX - 20);
  const dy = y + 0.5 - TIE;
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return "e";
  for (const s of [-1, 1]) {
    const d = Math.hypot((dx - s * 5) / 4.6, (dy + 1.4) / 3.4);
    if (d < 1 && d > 0.45) return dy < -1 ? "f" : "d";
    if (dy > 1 && dy < 12 && Math.abs(dx - s * (1 + dy * 0.45)) < 0.9) return s < 0 ? "f" : "d";
  }
  return null;
});
const PX = 96;
const pipe = paint(PX - 4, 10, 9, 22, (x) => (x < PX - 2 ? "s" : x > PX + 1 ? "p" : "r"));
const pipeCap = paint(PX - 7, 6, 15, 5, (x, y) => (y === 6 ? "s" : x > PX + 2 ? "p" : "q"));

// ---- The label: blank paper, a blue line round it (the game writes the name on it).
const LX = CX - 36;
const LY = 88;
const LW = 72;
const LH = 29;
const label = paint(LX, LY, LW, LH, (x, y) => {
  const i = x - LX;
  const j = y - LY;
  const e = Math.min(i, j, LW - 1 - i, LH - 1 - j);
  if (Math.min(i, LW - 1 - i) + Math.min(j, LH - 1 - j) < 2) return null; // its corners snipped
  if (e === 0) return j === 0 || i === 0 ? "w" : "W";
  if (e === 2) return i > LW - 5 || j > LH - 5 ? "F" : "G";
  return i > LW - 8 && e < 2 ? "W" : e < 2 ? "w" : j === 3 ? "w" : "U";
});

// ---- The door and the two hexagon windows, wooden frames let into the glass.
const DT = 132;
const DB = 187;
const arch = (x: number, y: number, r: number, top: number) => Math.abs(x + 0.5 - CX) <= r && (y >= top + r || Math.hypot(x + 0.5 - CX, y + 0.5 - top - r) <= r);
const frame = paint(CX - 21, DT - 5, 42, DB - DT + 5, (x, y) => (arch(x, y, 20, DT - 5) ? (x < CX - 14 ? "f" : x > CX + 15 ? "c" : y < DT + 4 ? "e" : "d") : null));
const door = paint(CX - 16, DT, 32, DB - DT, (x, y) => {
  if (!arch(x, y, 15.5, DT)) return null;
  const g = hexIn(x, y, CX, DT + 16, 7.6);
  if (g > 0) return g < 1.5 ? "a" : x - CX + (y - DT - 16) < -3 ? "6" : x - CX + (y - DT - 16) < 3 ? "5" : "4";
  if (Math.hypot(x + 0.5 - CX - 10, y + 0.5 - DT - 32) < 2) return x < CX + 10 ? "Y" : "y";
  const i = (x - CX + 16) % 6;
  return i === 0 ? "a" : i === 1 ? "d" : x > CX + 7 ? "b" : "c";
});
const pane = (cx: number, cy: number): Placed =>
  paint(cx - 14, cy - 15, 28, 30, (x, y) => {
    const g = hexIn(x, y, cx, cy, 12.5);
    if (g <= 0) return null;
    const lit = x - cx + (y - cy);
    if (g < 2.6) return lit < -3 ? "f" : lit > 6 ? "c" : "e";
    if (g < 3.4) return "b";
    if (x === cx || y === cy) return "c"; // the bars
    return lit < -6 ? "6" : lit < 4 ? "5" : "4";
  });
const winL = pane(34, 154);
const winR = pane(106, 154);
const stone = paint(CX - 58, 185, 116, FOOT - 185, (x, y) => {
  const j = y - 185;
  const dx = Math.abs(x + 0.5 - CX);
  if (dx > 58 - (j < 2 ? 2 - j : 0)) return null;
  const i = (x + (j > 4 ? 6 : 0)) % 13;
  if (i === 0 || j === 4) return "p";
  return j === 0 || j === 5 ? (x < CX + 20 ? "s" : "r") : x < CX - 10 ? "r" : x < CX + 34 ? "q" : "q";
});
const step = paint(CX - 20, 186, 40, 8, (x, y) => (y === 186 ? "f" : y === 190 ? "b" : y === 191 ? "f" : x > CX + 10 ? "d" : "e"));

const dip = dipper(136, 193, 128, 92, 8.4);
const dipDrip = honeyRuns(114, 92, 30, 44, [[123, 94, 13, 1.9], [128, 95, 26, 2.2], [133.5, 95, 8, 1.8]], (x, y) => ((x + 0.5 - 128.4) / 7) ** 2 + ((y + 0.5 - 94) / 3.4) ** 2 < 1);
const spill = honeyRuns(CX + 6, 50, 34, 30, [[CX + 16, 56, 13, 2.4], [CX + 24, 57, 8, 2]]);
const pots = [jar(11, 193, 15, 16, "GF"), jar(23, 194, 11, 11)];
const green: Placed[] = [tuft(4, 193, 8, "jh"), tuft(121, 193, 7, "jh"), tuft(141, 194, 8, "jh"), bloom(117, 194, 11, "w"), bloom(125, 194, 14, "R"), bloom(3, 194, 13, "w")];
const shadow = groundShadow(CX + 2, FOOT - 3, 69, 6);

const parts: Record<string, Part> = {};
const at: Record<string, Pt> = {};
const add = (name: string, p: Placed) => ((parts[name] = p.part), (at[name] = p.at), name);
const N = 12;
const back = [
  add("shadow", shadow), add("glass", glass), add("pipe", pipe), add("pipeCap", pipeCap), add("cloth", cloth), add("bow", bow), add("spill", spill), add("label", label), add("stone", stone), add("winL", winL), add("winR", winR),
  add("frame", frame), add("door", door), add("step", step), add("dip", dip), add("dipDrip", dipDrip), ...pots.map((j, i) => add(`pot${i}`, j)), ...green.map((g, i) => add(`green${i}`, g)),
];
for (let f = 0; f < N; f++) add(`smoke${f}`, smoke(PX, 4, 16, f, N));
const L = (part: string): Layer => ({ part, x: at[part]![0], y: at[part]![1] + SKY });
const frames: Frame[] = Array.from({ length: N }, (_, f) => ({ ms: 150, layers: [L(`smoke${f}`), ...back.map(L)], specks: bees(f, N, [[126, 82 + SKY, 11, 6, 0], [20, 66 + SKY, 12, 5, 0.5], [112, 60 + SKY, 10, 4, 0.25]]) }));
export const HOUSE_BRAMBLE_C: Character = { id: "house-bramble-c", name: "Bramble's home, look C", w: W, h: H + SKY, foot: [72, FOOT + SKY], palette: HONEY_PAL, parts, anims: { idle: { loop: true, frames } } };
export const SIGN_C = { x: LX + 4, y: LY + 4 + SKY, w: LW - 8, h: LH - 8 } as const;
export const DOOR_C = CX;
export const LIGHTS_C: readonly LightSpot[] = [
  { x: CX - HALF, y: LEVEL - 6 + SKY, w: 2 * HALF, h: BOT - LEVEL + 4, keys: "1234", color: "#ff9a1f", strength: 0.3 },
  { x: 20, y: 138 + SKY, w: 100, h: 32, keys: "456", color: WARM, strength: 0.75 }, // the windows, the door's glass
  { x: LX, y: LY + SKY, w: LW, h: LH, keys: "UwWFG", color: "#ffe2b0", strength: 0.16 }, // the label, so the name reads
];
export const POOLS_C: readonly LightPool[] = [{ x: CX, y: FOOT - 2 + SKY, rx: 46, ry: 6, color: "#ffb02e", strength: 0.35 }];
