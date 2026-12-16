/**
 * Inside the town shop (Dec 12; the mockup Eric approved Nov 28, stills/town-shop-mockup, "there's no questions"): the board keeper's
 * room behind the shop's door on Colosseum Row (shop-front.ts). A box room of 10 x 10 squares, seen as the Battle Tower's lobby is (the
 * camera looks north, things stand upright at their foot, 37 px a square), built as that lobby is (tower-art.ts): every piece its own
 * Character `shop-pawnshop-<name>`, floor tiles first in the layout, the back wall's pieces on row 0, the side walls one surface each
 * (SHOP_PAWNSHOP_SIDE_WALL_GRID, drawn by the room's scene with their shelves of boxes), the front row's hem and the way out.
 *
 * In the shop front's own colors: emerald, gold and cream. The back wall: a felt panel in a gold frame with six boards hung on it and its
 * head (the game writes BOARD SKINS on it); the keeper (a little polar bear: the game's own sprite, not drawn here) behind his counter
 * (the game writes BOARDS on its plaque); the back corners: the God King's stand (purple, a crown) and the seasonal stall (a striped
 * awning, a garland), curtains drawn (the game writes COMING SOON on their cards). The middle: a long table with the other six boards on
 * stands, a white plinth each side of it; by the way in, a low table each side (the scene puts the plinths' and tables' items on them,
 * and the two shoppers). A red rug before the counter; a parquet floor. Every board's two colors are core's (boards.ts).
 */
import { BOARD_SKINS } from "@chessroyale/core";
import { renderFrame, type Character, type Frame, type Part } from "../../characters/sprite.ts";
import type { ShopPlace } from "./room.ts";
import { noteArtIn } from "./load-slice.ts";
import { grain, groundShadow, signBoard, signFace, type LightPool, type LightSpot, type Pt } from "../houses/kit.ts";

const T = 37;
/** The room's size in squares, each way. */
export const SHOP_PAWNSHOP_N = 10;
const N = SHOP_PAWNSHOP_N;

/** A board's two colors as palette keys: the light square's, the dark square's (by its place in core's BOARD_SKINS). */
const BOARD_KEYS = "ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØ";
const boardKeys = (id: string): [string, string] => {
  const i = BOARD_SKINS.findIndex((b) => b.id === id);
  return [BOARD_KEYS[2 * i]!, BOARD_KEYS[2 * i + 1]!];
};

const PALETTE: Record<string, string> = {
  k: "#0d1511", // outline
  // Emerald, darkest to lit (the shop front's body).
  "1": "#0f2a20",
  "2": "#173f31",
  "3": "#1d5a45",
  "4": "#2b7a5d",
  "5": "#4b9a7a",
  // Gold: pale light, gold, mid, deep, dark.
  Y: "#ffe08a",
  G: "#f2c75a",
  y: "#dcae45",
  g: "#b98a2e",
  h: "#7a5a18",
  // Cream and the plaster: white, cream, its shade, pale warm, its shade.
  W: "#ffffff",
  C: "#f6f1e6",
  c: "#e7dcc6",
  P: "#efe3c6",
  p: "#ddcfae",
  // The parquet: light plank, its grain, mid plank, its grain, the sheen, the seams.
  A: "#dcbc8e",
  a: "#cfac7c",
  B: "#c49d6c",
  b: "#b08959",
  j: "#e8cfa6",
  q: "#8f6a43",
  // The board wall's felt: green, its shade.
  F: "#1f4a3a",
  f: "#183b2e",
  // The God King's stand: purple, darkest to lit.
  u: "#2e1a5c",
  U: "#4a2d8f",
  i: "#6d4cc0",
  I: "#9a7fdc",
  // The seasonal stall: the awning's red, its shade, its cream; the garland's green, its shade; its berries.
  R: "#d84545",
  r: "#a83232",
  w: "#fbf3e6",
  e: "#e9dcc4",
  t: "#3f8f4a",
  T: "#2c6b36",
  // Wood (the stall, the tables): dark, mid, deep, pale, lit.
  n: "#7a4e2b",
  N: "#a87443",
  m: "#56341a",
  o: "#d2a46a",
  O: "#e6c08c",
  // The rug: red, its dark, its gold border.
  E: "#9c2c37",
  d: "#6e1c26",
  D: "#c9a24a",
  // The plinths: white, its shade, its deeper shade.
  s: "#f2f3f5",
  S: "#cfd4db",
  v: "#a3abb6",
  // The street through the doors: the sky, its haze, the pavement, its joints, the far town.
  z: "#eaf6fc",
  Z: "#bfe0f2",
  x: "#d9dcdf",
  X: "#b4b9bf",
  V: "#9fb7c9",
  // Shadows on the floor (see-through): core, rim.
  "-": "#0e101466",
  "+": "#0e101433",
  // The boxes on the side walls' shelves: a blue, a rose, a mustard, a teal (their shades are the outline's).
  "6": "#5b7fc4",
  "7": "#d77d8e",
  "8": "#d9a93b",
  "9": "#4aa6a0",
  // (MOCKUP ONLY, claude/forge-mockup) The walrus's forge: brick, its shade, the mortar; the hood's iron, lit, dark; soot; the fire's
  // white-hot, yellow, orange, red; the coals.
  K: "#a24d36",
  J: "#7c3727",
  M: "#cbb59a",
  L: "#454c56",
  l: "#69737f",
  Q: "#2b2f36",
  "#": "#241a17",
  "0": "#fff4c2",
  "~": "#ffd45a",
  "*": "#ff9a2e",
  "!": "#d8542a",
  H: "#5a1d12",
  ...Object.fromEntries(BOARD_SKINS.flatMap((b, i) => [[BOARD_KEYS[2 * i]!, b.light], [BOARD_KEYS[2 * i + 1]!, b.dark]])),
};

type Cv = string[][];
type Bit = { part: Part; at: Pt };
const cv = (w: number, h: number): Cv => Array.from({ length: h }, () => Array<string>(w).fill("."));
const put = (c: Cv, x: number, y: number, k: string) => {
  x = Math.floor(x);
  y = Math.floor(y);
  if (y >= 0 && y < c.length && x >= 0 && x < c[0]!.length) c[y]![x] = k;
};
const rect = (c: Cv, x: number, y: number, w: number, h: number, k: string) => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(c, x + i, y + j, k);
};
const fill = (c: Cv, fn: (x: number, y: number) => string | null) => c.forEach((row, y) => row.forEach((_, x) => (row[x] = fn(x, y) ?? row[x]!)));
const hash = (x: number, y: number, seed = 1) => grain(x, y, seed);
const mod = (a: number, n: number) => ((a % n) + n) % n;
const whole = (c: Cv, outline = false): Bit => ({ part: { grid: c.map((r) => r.join("")), outline }, at: [0, 0] });
/** A canvas cropped to what's drawn on it, as a Bit (outlined by default); null if empty. */
const cropBit = (c: Cv, outline = true): Bit | null => {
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
};

interface Piece {
  name: string;
  sq: readonly [number, number];
  w: number;
  h: number;
  foot: Pt;
  frames: Bit[][];
  ms: number;
}
const PIECES: Record<string, Piece> = {};
function toChar(p: Piece): Character {
  const parts: Record<string, Part> = {};
  const frames: Frame[] = p.frames.map((bits, f) => ({
    ms: p.ms,
    layers: bits.map((b, i) => {
      const n = `f${f}p${i}`;
      parts[n] = b.part;
      return { part: n, x: b.at[0], y: b.at[1] };
    }),
  }));
  return { id: `shop-pawnshop-${p.name}`, name: `The town shop: ${p.name}`, w: p.w, h: p.h, foot: p.foot, palette: PALETTE, parts, anims: { idle: { loop: true, frames } } };
}
function def(name: string, sq: readonly [number, number], w: number, h: number, foot: Pt, frames: Bit[][], ms = 1000): void {
  PIECES[name] = { name, sq, w, h, foot, frames, ms };
}

// ==== The floor: a warm parquet, planks running across in two shades, their ends staggered; the rug's tiles before the counter.

/** A parquet tile's pixel: three planks a tile (12 px each), a seam between them, the ends staggered by the tile and the plank. */
function parquet(x: number, y: number, seed: number): string {
  const plank = Math.floor(y / 12.34);
  const py = y - Math.round(plank * 12.34);
  if (py === 0) return "q";
  const end = Math.floor(hash(plank, seed, 3) * 30) + 4;
  if (x === end) return "q";
  const dark = (plank + (x > end ? 1 : 0) + seed) % 2 === 0;
  if (py === 1) return dark ? "a" : "j";
  if ((x * 7 + py * 3 + plank * 11 + seed) % 23 === 0) return dark ? "b" : "a";
  return dark ? "B" : "A";
}
const tileDef = (name: string, fn: (x: number, y: number) => string) => {
  const c = cv(T, T);
  fill(c, fn);
  def(name, [1, 1], T, T, [18, 18], [[whole(c)]]);
};
for (let k = 0; k < 3; k++) tileDef(`floor-${k}`, (x, y) => parquet(x, y, k));
/** The rug: deep red, a gold border on its outside (its north side as drawn: turned for the other sides), a quiet diamond inside. */
const RUG_B = 5;
const rugIn = (x: number, y: number): string => {
  const d = Math.abs(mod(x, 18) - 9) + Math.abs(mod(y, 18) - 9);
  return d === 6 ? "d" : d < 2 ? "D" : "E";
};
const rugEdge = (x: number, y: number): string => (y < 1 ? "d" : y < RUG_B - 1 ? "D" : y < RUG_B ? "d" : rugIn(x, y));
tileDef("rug", rugIn);
// (Each side and corner drawn as it lies, none turned: its border on its outer sides.)
tileDef("rug-n", rugEdge);
tileDef("rug-s", (x, y) => rugEdge(x, T - 1 - y));
const rugCorner = (x: number, y: number): string => (x < RUG_B && y >= x ? rugEdge(y, x) : rugEdge(x, y));
tileDef("rug-nw", rugCorner);
tileDef("rug-ne", (x, y) => rugCorner(T - 1 - x, y));
tileDef("rug-sw", (x, y) => rugCorner(x, T - 1 - y));
tileDef("rug-se", (x, y) => rugCorner(T - 1 - x, T - 1 - y));
/** The doormat inside the doors, two squares: emerald, ribbed, a gold edge. */
const matPx = (x: number, y: number, west: boolean): string => {
  const mx = west ? x : T - 1 - x;
  if (mx < 3 || y < 4 || y > 32) return parquet(x, y, 1);
  if (mx === 3 || y === 4 || y === 32) return "k";
  if (mx === 4 || y === 5 || y === 31) return "g";
  return y % 3 === 0 ? "2" : "3";
};
tileDef("floor-door", (x, y) => matPx(x, y, true));
tileDef("floor-door-b", (x, y) => matPx(x, y, false));

// ==== The walls: cream plaster over an emerald dado to about a third of their height, a gold rail between, a green frieze at the top.

const WALL_H = 130;
const RAIL = 86;
const BASE = 122;
function wallKey(x: number, y: number): string {
  if (y === 0) return "Y";
  if (y === 1) return "G";
  if (y === 2) return "g";
  if (y < 10) {
    // The frieze: emerald, little gold diamonds on it.
    const dx = Math.abs(mod(x, 12) - 6);
    const d = dx + Math.abs(y - 6);
    if (d === 0) return "G";
    if (d === 2) return "g";
    return "3";
  }
  if (y === 10) return "g";
  if (y === 11) return "h";
  if (y < RAIL) return y < 14 ? "c" : "C";
  if (y < RAIL + 4) return ["Y", "G", "g", "h"][y - RAIL]!;
  if (y < BASE) {
    // The dado: emerald panels, one a square, recessed.
    const lx = mod(x, T);
    if (lx < 4 || lx > 32 || y < RAIL + 8 || y > BASE - 5) return "3";
    if (lx === 4 || y === RAIL + 8) return "2";
    if (lx === 32 || y === BASE - 5) return "5";
    return "4";
  }
  if (y === BASE) return "g";
  return y === WALL_H - 1 ? "1" : "2";
}
function wallCv(w: number): Cv {
  const c = cv(w, WALL_H);
  fill(c, (x, y) => wallKey(x, y));
  return c;
}
/** A plain square of the wall. */
def("wall", [1, 1], T, WALL_H, [18, WALL_H - 1], [[whole(wallCv(T))]]);
/** A blank piece: solid, drawn as nothing. */
def("wall-none", [1, 1], 1, 1, [0, 0], [[whole(cv(1, 1))]]);

/**
 * A shelf of small boxes on the plaster, its board at `y`, from `x0` to `x1` (wall pixels): a wooden board on two gold brackets, boxes
 * of the four colors standing on it, each a fixed height by its place.
 */
function shelf(c: Cv, x0: number, x1: number, y: number, seed: number) {
  for (let x = x0; x <= x1; x++) {
    put(c, x, y, "O");
    put(c, x, y + 1, "N");
    put(c, x, y + 2, "n");
  }
  for (const bx of [x0 + 4, x1 - 5]) rect(c, bx, y + 3, 2, 4, "g");
  let x = x0 + 2;
  let i = 0;
  while (x < x1 - 8) {
    const w = 6 + Math.floor(hash(i, seed, 7) * 5);
    const h = 6 + Math.floor(hash(i, seed, 8) * 8);
    const col = "6789"[Math.floor(hash(i, seed, 9) * 4)]!;
    for (let yy = y - h; yy < y; yy++)
      for (let xx = x; xx < x + w; xx++) put(c, xx, yy, xx === x || yy === y - h ? "k" : xx === x + w - 1 ? "k" : yy === y - h + 2 && (col === "8" || col === "6") ? "W" : col);
    x += w + 1 + Math.floor(hash(i, seed, 10) * 3);
    i++;
  }
}
/** A side wall's picture, one surface `run` squares long (side-walls.ts): plaster over the dado, two shelves of boxes along it. */
export function SHOP_PAWNSHOP_SIDE_WALL_GRID(west: boolean, run: number): { grid: string[]; palette: Record<string, string> } {
  const c = wallCv(run * T);
  // (The shelves run from the back corner to two squares short of the front: the doors' row stays plain.)
  const end = Math.max(40, (run - 2) * T);
  shelf(c, 14, end, 44, west ? 1 : 2);
  shelf(c, 14, end, 72, west ? 3 : 4);
  return { grid: c.map((r) => r.join("")), palette: PALETTE };
}
/** The height of the walls (room pixels). */
export const SHOP_PAWNSHOP_WALL_H = WALL_H;

// ==== The board wall (4 squares, the back wall's middle): a felt panel in a gold frame, six boards hung on it (four over, one each side
// of its head below them), its head a gold-framed plate (the game writes BOARD SKINS on it).

/** A board as hung or stood: a gold frame round 4 x 4 squares of `sq` px in its two colors (by its id in core's BOARD_SKINS). */
function miniBoard(c: Cv, x0: number, y0: number, sq: number, id: string, frame = "hgG") {
  const [l, d] = boardKeys(id);
  const n = 4 * sq;
  for (let y = 0; y < n + 2; y++)
    for (let x = 0; x < n + 2; x++) {
      const edge = x === 0 || y === 0 || x === n + 1 || y === n + 1;
      const k = edge ? (x === 0 || y === 0 ? frame[2]! : frame[0]!) : (Math.floor((x - 1) / sq) + Math.floor((y - 1) / sq)) % 2 === 0 ? l : d;
      put(c, x0 + x, y0 + y, k);
    }
}
const BW = 4 * T;
/** The board wall's head (its pixels): where the game writes. */
const HEAD = { x: 46, y: 52, w: 56, h: 26 } as const;
{
  const back = wallCv(BW);
  const f = cv(BW, WALL_H);
  const X0 = 6;
  const X1 = BW - 7;
  const Y0 = 13;
  const Y1 = 84;
  for (let y = Y0; y <= Y1; y++)
    for (let x = X0; x <= X1; x++) {
      const e = Math.min(x - X0, y - Y0, X1 - x, Y1 - y);
      const k = e === 0 ? (x === X0 || y === Y0 ? "Y" : "h") : e === 1 ? "G" : e === 2 ? (x === X0 + 2 || y === Y0 + 2 ? "g" : "y") : (x + y) % 5 === 0 ? "f" : "F";
      put(f, x, y, k);
    }
  // A small gold crest over the frame.
  for (let i = 0; i < 3; i++) for (let x = BW / 2 - 12 + i * 4; x <= BW / 2 + 12 - i * 4; x++) put(f, x, Y0 - 1 - i, i === 2 ? "Y" : "G");
  // The six boards on it: Gold, Paragon, Illustrious, Sublime over; Walnut and Radiant either side of the head.
  const top = ["gold-board", "paragon-board", "illustrious-board", "sublime-board"];
  const step = (X1 - X0 - 6 - 4 * 26) / 5;
  top.forEach((id, i) => miniBoard(f, Math.round(X0 + 3 + step + i * (26 + step)), Y0 + 6, 6, id));
  miniBoard(f, Math.round(X0 + 3 + step), Y0 + 38, 6, "walnut");
  miniBoard(f, Math.round(X0 + 3 + step + 3 * (26 + step)), Y0 + 38, 6, "radiant-board");
  const head = signBoard(HEAD.x, HEAD.y, HEAD.w, HEAD.h, "hgGY", "123", "Y");
  def("board-wall", [4, 1], BW, WALL_H, [Math.floor(BW / 2), WALL_H - 1], [[whole(back), cropBit(f)!, head]]);
}
/** Where the game writes on the board wall's head. */
export const SHOP_PAWNSHOP_WALL_SIGN = signFace(HEAD.x, HEAD.y, HEAD.w, HEAD.h);

// ==== The counter (4 squares, facing south): emerald, a gold top edge and band, a brass plaque on its front (the game writes BOARDS on
// it), a small brass bell on its top. 32 px tall: the bear's face, eyeshade and apron show over it.

const CW = 4 * T;
const CH = 38;
const CFOOT = CH - 3;
const CTOP = 6;
const PLQ = { x: 52, y: 14, w: 44, h: 14 } as const;
/** Where the game writes on the counter's plaque. */
export const SHOP_PAWNSHOP_COUNTER_SIGN = signFace(PLQ.x, PLQ.y, PLQ.w, PLQ.h);
{
  const c = cv(CW, CH);
  for (let y = CTOP; y <= CFOOT; y++)
    for (let x = 0; x < CW; x++) {
      let k: string;
      if (y < CTOP + 4) k = y === CTOP ? "5" : "4";
      else if (y === CTOP + 4) k = "G";
      else if (y === CTOP + 5) k = "g";
      else if (y === CTOP + 8 || y === CTOP + 13) k = "g";
      else if (y > CTOP + 8 && y < CTOP + 13) k = mod(x, 6) < 3 ? "G" : "2";
      else if (y >= CFOOT - 3) k = y === CFOOT - 3 ? "g" : "1";
      else k = mod(x, 9) === 0 ? "2" : mod(x, 9) === 1 ? "4" : "3";
      if (x === 0 && y > CTOP + 3) k = k === "G" || k === "g" ? k : "4";
      if (x === CW - 1 && y > CTOP + 5) k = "1";
      put(c, x, y, k);
    }
  const plaque = signBoard(PLQ.x, PLQ.y, PLQ.w, PLQ.h, "hgGY", "gGY", "h");
  const bell = cv(CW, CH);
  for (let y = 1; y <= CTOP + 2; y++)
    for (let x = 116; x <= 130; x++) {
      const X = x + 0.5 - 123.5;
      const Y = y + 0.5 - (CTOP + 2);
      if (y === CTOP + 2) {
        if (Math.abs(X) < 6) put(bell, x, y, Math.abs(X) > 5 ? "h" : "g");
        continue;
      }
      if (Math.hypot(X / 4.5, Y / 5) <= 1) put(bell, x, y, X + Y < -3.5 ? "Y" : X > 2 ? "g" : "G");
    }
  rect(bell, 123, 0, 1, 2, "g");
  def("counter", [4, 1], CW, CH, [Math.floor(CW / 2), CFOOT], [[groundShadow(CW / 2, CFOOT, CW / 2 - 2, 3), whole(c, true), plaque, cropBit(bell)!]]);
}

// ==== The two "coming" stalls in the back corners (2 squares each, facing south, standing on row 2 and reaching back over row 1): a
// canopy over two posts, curtains drawn behind a card (the game writes COMING SOON on it), a counter under it. The God King's: purple
// drapes, a gold crown on its canopy and its counter. The seasonal one: a red and cream striped awning, a garland of green along its
// counter, a wreath on its front.

const STW = 2 * T;
const STH = 118;
const STF = STH - 3;
/** The card on a stall (its pixels): where the game writes. */
const CARD = { x: 17, y: 44, w: 40, h: 22 } as const;
/** A small gold crown, its foot's middle at (cx, y1), `s` px a step. */
function crown(c: Cv, cx: number, y1: number, s: number) {
  const w = 6 * s;
  for (let y = y1 - 2 * s; y <= y1; y++) for (let x = cx - w / 2; x < cx + w / 2; x++) put(c, x, y, y === y1 ? "g" : "G");
  for (const px of [0, 2.5, 5]) for (let y = y1 - 4 * s; y < y1 - 2 * s; y++) for (let x = 0; x < s; x++) put(c, cx - w / 2 + px * s + x, y, y === y1 - 4 * s ? "Y" : "G");
}
function stall(name: string, king: boolean) {
  const c = cv(STW, STH);
  const CAN0 = 8;
  const CAN1 = 26;
  const CTR = 78;
  // The back: drawn curtains, folds of the stall's color.
  for (let y = CAN1; y < CTR; y++)
    for (let x = 6; x < STW - 6; x++) {
      const fold = mod(x - 6, 8);
      put(c, x, y, king ? (fold < 2 ? "u" : fold < 5 ? "U" : "i") : fold < 2 ? "c" : fold < 5 ? "e" : "w");
    }
  // The posts.
  for (let y = CAN0; y <= STF; y++)
    for (const x0 of [2, STW - 7]) for (let x = x0; x < x0 + 5; x++) put(c, x, y, king ? (x === x0 ? "Y" : x === x0 + 4 ? "g" : "G") : x === x0 ? "O" : x === x0 + 4 ? "m" : "N");
  // The canopy: the King's drapes in a gold-edged swag; the season's red and cream stripes, scalloped.
  for (let y = CAN0; y <= CAN1 + 3; y++)
    for (let x = 0; x < STW; x++) {
      const stripe = Math.floor(x / 8) % 2 === 0;
      const scallop = y > CAN1 && Math.hypot(mod(x, 8) - 3.5, y - CAN1) > 4;
      if (scallop) continue;
      if (king) put(c, x, y, y === CAN0 ? "Y" : y === CAN0 + 1 ? "G" : y >= CAN1 - 1 ? "g" : mod(x, 8) < 2 ? "U" : "i");
      else put(c, x, y, y === CAN0 ? "k" : stripe ? (y > CAN1 - 2 ? "r" : "R") : y > CAN1 - 2 ? "e" : "w");
    }
  if (king) crown(c, STW / 2, CAN0 + 13, 2);
  // The counter: the King's purple with a gold top and a big crown; the season's planks, a garland and a wreath.
  for (let y = CTR; y <= STF; y++)
    for (let x = 2; x < STW - 2; x++) {
      const k = king ? (y < CTR + 3 ? (y === CTR ? "Y" : "G") : mod(x, 10) === 0 ? "u" : "U") : y < CTR + 3 ? (y === CTR ? "O" : "o") : mod(x, 9) === 0 ? "m" : y % 13 === 0 ? "n" : "N";
      put(c, x, y, k);
    }
  if (king) crown(c, STW / 2, CTR + 26, 3);
  else {
    for (let x = 3; x < STW - 3; x++) {
      const y = CTR + 4 + Math.round(3 * Math.abs(Math.sin((x / (STW - 6)) * Math.PI * 3)));
      put(c, x, y, "t");
      put(c, x, y + 1, "T");
      if (x % 7 === 3) put(c, x, y + 2, "R");
    }
    for (let a = 0; a < 64; a++) {
      const th = (a / 64) * Math.PI * 2;
      for (const r of [7, 8, 9]) put(c, STW / 2 + Math.cos(th) * r, CTR + 22 + Math.sin(th) * r, r === 9 ? "T" : "t");
    }
    put(c, STW / 2, CTR + 13, "R");
    put(c, STW / 2 + 1, CTR + 13, "R");
  }
  const card = signBoard(CARD.x, CARD.y, CARD.w, CARD.h, "hgGY", "pcW", "h");
  def(name, [2, 1], STW, STH, [STW / 2, STF], [[groundShadow(STW / 2, STF, STW / 2, 3), whole(c, true), card]]);
}
stall("stall-king", true);
stall("stall-season", false);
/** Where the game writes on a stall's card. */
export const SHOP_PAWNSHOP_STALL_SIGN = signFace(CARD.x, CARD.y, CARD.w, CARD.h);

// ==== (MOCKUP ONLY, claude/forge-mockup, Dec 16) The walrus's forge, in the seasonal stall's corner (columns 7-8, row 1, reaching up
// over the back wall): a brick hearth with an arched fire mouth (its flames four frames, 120 ms each), an iron hood over it with a
// plate (the game writes FORGE on it), and a chimney up through the ceiling. The walrus stands before it on row 2 (his own sprite:
// characters/sidekicks/walrus.ts, the room's second keeper), his anvil in front of him.
const FW = 2 * T;
const FH = 120;
const FF = FH - 3;
/** The hood's plate (its pixels): where the game writes. */
const FPLATE = { x: 21, y: 40, w: 32, h: 16 } as const;
/** The fire's mouth: its box in the forge's pixels (the light's box). */
const FMOUTH = { x: 17, y: FF - 40, w: 40, h: 28 } as const;
function forge() {
  const frames: Bit[][] = [];
  for (let f = 0; f < 4; f++) {
    const c = cv(FW, FH);
    // The chimney: a round iron pipe up through the top, its bands.
    for (let y = 0; y < 34; y++) for (let x = 28; x < 46; x++) put(c, x, y, y % 11 === 3 ? "Q" : x < 31 ? "l" : x > 42 ? "Q" : "L");
    // The hood: iron, wide at its foot, narrowing up to the chimney; rivets along its foot.
    for (let y = 30; y <= 62; y++) {
      const half = 9 + (y - 30) * 0.86;
      for (let x = Math.round(FW / 2 - half); x <= Math.round(FW / 2 + half); x++) {
        const edgeL = x < FW / 2 - half + 2;
        const edgeR = x > FW / 2 + half - 2;
        put(c, x, y, y >= 60 ? "Q" : edgeL ? "l" : edgeR ? "Q" : "L");
      }
    }
    for (let x = 6; x < FW - 6; x += 6) put(c, x, 60, "y");
    // The hearth: bricks in courses, the mortar between, lit at its left.
    for (let y = 63; y <= FF; y++)
      for (let x = 3; x < FW - 3; x++) {
        const row = Math.floor((y - 63) / 5);
        const off = row % 2 ? 4 : 0;
        const mortar = (y - 63) % 5 === 4 || (x + off) % 9 === 0;
        put(c, x, y, mortar ? "M" : x < 6 ? "K" : x > FW - 7 ? "J" : (hash(Math.floor((x + off) / 9), row, 7) > 0.6 ? "J" : "K"));
      }
    // Its top edge: a stone ledge.
    for (let x = 1; x < FW - 1; x++) {
      put(c, x, 63, "P");
      put(c, x, 64, "p");
    }
    // The mouth: an arch of soot, the coals at its foot, the flames over them (this frame's).
    const mx0 = FMOUTH.x;
    const mx1 = FMOUTH.x + FMOUTH.w;
    const my0 = FMOUTH.y;
    const my1 = FMOUTH.y + FMOUTH.h;
    const cx = (mx0 + mx1) / 2;
    for (let y = my0 - 2; y <= my1; y++)
      for (let x = mx0 - 2; x <= mx1 + 2; x++) {
        const archY = my0 + 8 - Math.sqrt(Math.max(0, 1 - ((x - cx) / (FMOUTH.w / 2)) ** 2)) * 8;
        if (y < archY - 2 || x < mx0 - 2 || x > mx1 + 2) continue;
        const rim = y < archY || x < mx0 || x > mx1;
        put(c, x, y, rim ? "P" : "#");
      }
    for (let x = mx0; x <= mx1; x++) {
      for (let y = my1 - 4; y <= my1; y++) put(c, x, y, hash(x, y, 30 + f) > 0.55 ? "!" : "H");
      // The flames: each column's height by the frame, white-hot at its root.
      const hgt = 5 + Math.round(13 * Math.abs(Math.sin(x * 0.55 + f * 1.7)) * (0.55 + 0.45 * hash(x, f, 31)));
      for (let k = 0; k < hgt; k++) {
        const y = my1 - 4 - k;
        const t = k / hgt;
        put(c, x, y, t < 0.25 ? "0" : t < 0.55 ? "~" : t < 0.85 ? "*" : "!");
      }
    }
    // A few sparks rising out of the mouth (this frame's).
    for (let i = 0; i < 3; i++) put(c, mx0 + 6 + hash(i, f, 33) * (FMOUTH.w - 12), my0 - 1 - hash(i, f, 34) * 6, i % 2 ? "~" : "*");
    // The tongs hung on the hearth's left; a poker leaning at its right.
    for (let y = 68; y < 92; y++) {
      put(c, 8, y, "Q");
      put(c, 11 + (y > 84 ? 1 : 0), y, "Q");
    }
    for (let i = 0; i < 30; i++) put(c, FW - 9 + i * 0.12, FF - 2 - i, "L");
    const plate = signBoard(FPLATE.x, FPLATE.y, FPLATE.w, FPLATE.h, "hgGY", "pcW", "h");
    frames.push([groundShadow(FW / 2, FF, FW / 2, 3), whole(c, true), plate]);
  }
  def("forge", [2, 1], FW, FH, [FW / 2, FF], frames, 120);
}
forge();
/** Where the game writes on the forge's plate. */
export const SHOP_PAWNSHOP_FORGE_SIGN = signFace(FPLATE.x, FPLATE.y, FPLATE.w, FPLATE.h);

// ==== The boards table (4 squares): a long pale-wood table, six boards on little stands along it (the other six: Pearlescent,
// Transcendent, Slate, Lagoon, Blossom, Graphite), each leaning back a touch.

const TBW = 4 * T;
const TBH = 60;
const TBF = TBH - 3;
const TOP = 30;
{
  const c = cv(TBW, TBH);
  // The legs and the apron under the top.
  for (const x0 of [6, TBW - 11]) rect(c, x0, TOP + 6, 5, TBF - TOP - 6, "n");
  for (const x0 of [6, TBW - 11]) rect(c, x0, TOP + 6, 1, TBF - TOP - 6, "N");
  rect(c, 4, TOP + 5, TBW - 8, 4, "N");
  rect(c, 4, TOP + 8, TBW - 8, 1, "m");
  // The top: seen a little from above, a lit front edge.
  for (let y = TOP - 4; y <= TOP + 4; y++) for (let x = 0; x < TBW; x++) put(c, x, y, y < TOP + 2 ? (y === TOP - 4 ? "o" : "O") : y === TOP + 2 ? "W" : "o");
  const ids = ["pearlescent-board", "transcendent-board", "slate", "lagoon", "blossom", "graphite"];
  ids.forEach((id, i) => {
    const x0 = 6 + i * 23;
    // Its stand: a little gold foot and a prop behind.
    rect(c, x0 + 3, TOP - 2, 16, 2, "g");
    rect(c, x0 + 3, TOP - 2, 16, 1, "G");
    miniBoard(c, x0 + 1, TOP - 25, 5, id, "kkk");
  });
  def("table", [4, 1], TBW, TBH, [Math.floor(TBW / 2), TBF], [[groundShadow(TBW / 2, TBF, TBW / 2 - 2, 3), whole(c, true)]]);
}

// ==== The plinths (1 square each): a white pedestal, a gold band near its top (the scene stands its item on it).

const PLH = 40;
const PLF = PLH - 3;
/** How high a plinth's top stands over its foot (room pixels): where the scene stands its item. */
export const SHOP_PAWNSHOP_PLINTH_TOP = PLF - 6;
{
  const c = cv(T, PLH);
  for (let y = 6; y <= PLF; y++)
    for (let x = 6; x < T - 6; x++) {
      const k = y < 10 ? (y === 6 ? "W" : "s") : y > 13 && y < 17 ? (y === 14 ? "G" : "y") : x < 10 ? "s" : x > T - 10 ? "v" : "S";
      put(c, x, y, k);
    }
  for (let x = 4; x < T - 4; x++) put(c, x, PLF, "v");
  def("plinth", [1, 1], T, PLH, [18, PLF], [[groundShadow(18, PLF, 14, 3), whole(c, true)]]);
}

// ==== The low tables by the way in (2 squares each): dark wood, a cream cloth over the top (the scene stands three items on each).

const LTW = 2 * T;
const LTH = 34;
const LTF = LTH - 3;
/** How high a low table's top stands over its foot (room pixels). */
export const SHOP_PAWNSHOP_LOW_TOP = LTF - 9;
{
  const c = cv(LTW, LTH);
  for (const x0 of [5, LTW - 10]) rect(c, x0, 14, 5, LTF - 14, "n");
  for (let y = 6; y <= 14; y++) for (let x = 1; x < LTW - 1; x++) put(c, x, y, y < 9 ? (y === 6 ? "W" : "C") : y === 14 ? "p" : mod(x, 6) === 0 ? "c" : "C");
  def("low-table", [2, 1], LTW, LTH, [LTW / 2, LTF], [[groundShadow(LTW / 2, LTF, LTW / 2 - 2, 3), whole(c, true)]]);
}

// ==== The front: the hem (the front wall's low top, seen from inside) and the way out (glass doors in gold frames, open on the street).

const HEM_H = 24;
{
  const c = cv(T, HEM_H);
  fill(c, (x, y) => (y < 4 ? ["Y", "G", "g", "h"][y]! : y >= HEM_H - 5 ? (y === HEM_H - 5 ? "g" : "2") : mod(x, T) === 4 ? "2" : mod(x, T) === 32 ? "5" : y === 7 ? "2" : y === HEM_H - 7 ? "5" : "4"));
  def("hem", [1, 1], T, HEM_H, [18, HEM_H - 1], [[whole(c, true)]]);
}
const poly = (c: Cv, pts: readonly Pt[], fn: (x: number, y: number) => string | null) => {
  const ys = pts.map((p) => p[1]);
  const xs = pts.map((p) => p[0]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++)
    for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i]!;
        const [xj, yj] = pts[j]!;
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) {
        const k = fn(x, y);
        if (k) put(c, x, y, k);
      }
    }
};
const ENW = 2 * T;
const ENH = 110;
const ENF = ENH - 1;
{
  const day = cv(ENW, ENH);
  for (let y = 14; y <= ENF; y++)
    for (let x = 8; x <= 65; x++) {
      let k: string;
      const tower = 44 - Math.floor(hash(Math.floor(x / 7), 0, 5) * 16);
      if (y < 58) k = y >= tower && x % 7 !== 0 ? (y === tower ? "Z" : "V") : y > 48 ? "Z" : "z";
      else if (y < 60) k = "V";
      else k = (y - 60) % 9 === 0 ? "X" : "x";
      put(day, x, y, k);
    }
  const f = cv(ENW, ENH);
  for (let y = 3; y <= 13; y++) for (let x = 0; x < ENW; x++) put(f, x, y, y === 3 ? "G" : y === 4 ? "g" : y === 13 ? "g" : x === 0 ? "5" : "3");
  for (let y = 14; y <= ENF; y++)
    for (const [x0, x1] of [[0, 7], [66, 73]] as [number, number][]) for (let x = x0; x <= x1; x++) put(f, x, y, x === 7 ? "G" : x === 66 ? "g" : x === 0 ? "5" : x === 73 ? "2" : "4");
  for (let x = 8; x <= 65; x++) {
    put(f, x, ENF - 1, "G");
    put(f, x, ENF, "g");
  }
  const doors = cv(ENW, ENH);
  const door = (pts: Pt[], glass: [number, number]) =>
    poly(doors, pts, (x, y) => {
      if (y < 22 || y > ENF - 8 || x < glass[0] || x > glass[1]) return "G";
      return (x + y) % 11 === 0 ? "W" : "z";
    });
  door([[8, 15], [21, 21], [21, ENF - 3], [8, ENF]], [10, 18]);
  door([[65, 15], [52, 21], [52, ENF - 3], [65, ENF]], [55, 63]);
  for (let y = 21; y < ENF - 3; y++) {
    put(doors, 20, y, "g");
    put(doors, 53, y, "g");
  }
  rect(doors, 19, 54, 1, 10, "h");
  rect(doors, 54, 54, 1, 10, "h");
  def("entrance", [2, 1], ENW, ENH, [37, ENF], [[groundShadow(37, ENF - 1, 36, 3), cropBit(day, false)!, cropBit(f)!, cropBit(doors)!]]);
}

// (The tower's, Nov 19) A 2-wide piece stands at its exact middle, a 1-wide one half a pixel east of its square's: the way out gets one more
// column, a copy of its last as drawn, so it meets the hem east of it with no see-through seam.
function widen(name: string): void {
  const p = PIECES[name]!;
  const key = new Map(Object.entries(PALETTE).map(([k, hex]) => [(hex.length === 7 ? hex + "ff" : hex).toLowerCase(), k]));
  const ch = toChar(p);
  p.frames = p.frames.map((bits, f) => {
    const { w, data } = renderFrame(ch, ch.anims.idle!.frames[f]!);
    const col = Array.from({ length: p.h }, (_, y) => {
      const o = (y * w + p.w - 1) * 4;
      if (data[o + 3] === 0) return ".";
      const hex = "#" + [0, 1, 2, 3].map((i) => data[o + i]!.toString(16).padStart(2, "0")).join("");
      return key.get(hex) ?? ".";
    });
    return [...bits, { part: { grid: col, outline: false }, at: [p.w, 0] }];
  });
  p.w += 1;
}
widen("entrance");

// ==== The lights: the day through the doors; a warm pool before the counter.

export const SHOP_PAWNSHOP_LIGHTS: readonly (LightSpot & { piece: string })[] = [
  { piece: "entrance", x: 8, y: 14, w: 58, h: 60, keys: "zZV", color: "#e8f4ff", strength: 0.35, halo: 26 },
  // (MOCKUP ONLY) The forge's fire: a warm flickering glow round its mouth.
  { piece: "forge", x: FMOUTH.x, y: FMOUTH.y, w: FMOUTH.w, h: FMOUTH.h, keys: "0~*", color: "#ffb24a", strength: 0.55, flicker: true, halo: 34 },
];
export const SHOP_PAWNSHOP_POOLS: readonly (LightPool & { piece: string })[] = [
  { piece: "counter", x: 74, y: CFOOT + 30, rx: 80, ry: 22, color: "#ffe2a0", strength: 0.14 },
  { piece: "forge", x: FW / 2, y: FF + 30, rx: 60, ry: 20, color: "#ffa040", strength: 0.18 },
];

// ==== The layout.

const LAYOUT: ShopPlace[] = [];
const at = (name: string, col: number, row: number, solid: boolean, more: Partial<ShopPlace> = {}) => {
  const p = PIECES[name]!;
  LAYOUT.push({ name, col, row, solid, ...(p.sq[0] > 1 ? { w: p.sq[0] } : {}), ...(p.sq[1] > 1 ? { d: p.sq[1] } : {}), ...more });
};
/** The rug: columns 3-6, rows 4-5, before the counter. */
const RUG = { c0: 3, c1: 6, r0: 4, r1: 5 } as const;
// -- The floor (every square): the parquet, the rug, the mat inside the doors.
for (let row = 0; row < N; row++)
  for (let col = 0; col < N; col++) {
    if (row === N - 2 && (col === 4 || col === 5)) at(col === 4 ? "floor-door" : "floor-door-b", col, row, false);
    else if (col >= RUG.c0 && col <= RUG.c1 && row >= RUG.r0 && row <= RUG.r1) {
      const west = col === RUG.c0;
      const east = col === RUG.c1;
      const north = row === RUG.r0;
      const south = row === RUG.r1;
      if ((west || east) && (north || south)) at(`rug-${north ? "n" : "s"}${west ? "w" : "e"}`, col, row, false);
      else if (north || south) at(north ? "rug-n" : "rug-s", col, row, false);
      else at("rug", col, row, false);
    } else at(`floor-${Math.floor(hash(col, row, 4) * 3)}`, col, row, false);
  }
const FLOOR_COUNT = LAYOUT.length;
// -- The back wall (row 0): the corners blank; plain wall behind the stalls (1-2, 7-8); the board wall (3-6).
at("wall-none", 0, 0, true);
for (const c of [1, 2, 7, 8]) at("wall", c, 0, true);
at("board-wall", 3, 0, true);
at("wall-none", N - 1, 0, true);
// -- The side walls: one surface each, drawn by the scene (SHOP_PAWNSHOP_SIDE_WALL_GRID); here, solid blanks.
for (let row = 1; row < N - 1; row++) {
  at("wall-none", 0, row, true);
  at("wall-none", N - 1, row, true);
}
// -- The stalls (columns 1-2 and 7-8, row 2, reaching back over row 1: solid blanks there).
at("stall-king", 1, 2, true);
// (MOCKUP ONLY, claude/forge-mockup: the seasonal stall's corner is the walrus's forge, on row 1; he stands on row 2.)
at("forge", 7, 1, true);
for (const c of [1, 2]) at("wall-none", c, 1, true);
// -- The counter (columns 3-6, row 3, facing south); the keeper stands behind it on row 2; the rest behind it is the staff's, solid.
at("counter", 3, 3, true);
for (const [c, r] of [[3, 1], [4, 1], [5, 1], [6, 1], [3, 2], [6, 2]] as const) at("wall-none", c, r, true);
// -- The boards table (columns 3-6, row 6) and its plinths (2 and 7).
at("table", 3, 6, true);
at("plinth", 2, 6, true);
at("plinth", 7, 6, true);
// -- The low tables by the way in (columns 1-2 and 7-8, row 8).
at("low-table", 1, 8, true);
at("low-table", 7, 8, true);
// -- The front: the hem, and the way out at columns 4-5.
at("wall-none", 0, N - 1, true);
at("wall-none", N - 1, N - 1, true);
for (let col = 1; col < N - 1; col++) if (col !== 4 && col !== 5) at("hem", col, N - 1, true, col >= 5 ? { flip: true } : {});
at("entrance", 4, N - 1, false, { exit: true });

/** Where every piece goes: floor tiles first, then the upright pieces north to south. */
export const SHOP_PAWNSHOP_LAYOUT: readonly ShopPlace[] = [...LAYOUT.slice(0, FLOOR_COUNT), ...LAYOUT.slice(FLOOR_COUNT).sort((a, b) => a.row - b.row || a.col - b.col)];
/** Every piece by its name, each its own Character `shop-pawnshop-<name>`. */
export const SHOP_PAWNSHOP_PIECES: Readonly<Record<string, Character>> = Object.fromEntries(Object.values(PIECES).map((p) => [p.name, toChar(p)]));
/** The keeper's squares (behind the counter, row 2) and where he stands (square coordinates). */
export const SHOP_PAWNSHOP_KEEPER: readonly { c: number; r: number }[] = [
  { c: 4, r: 2 },
  { c: 5, r: 2 },
];
export const SHOP_PAWNSHOP_KEEPER_AT = [4.5, 2.5] as const;
/** (MOCKUP ONLY) The walrus's squares (before his forge, row 2) and where he stands. */
export const SHOP_PAWNSHOP_SMITH: readonly { c: number; r: number }[] = [
  { c: 7, r: 2 },
  { c: 8, r: 2 },
];
export const SHOP_PAWNSHOP_SMITH_AT = [7.35, 2.55] as const;
/** The two shoppers' squares (the scene draws them: a pawn in a Beanie and Scarf by the God King's stand, one in a Party Hat by the season's). */
export const SHOP_PAWNSHOP_SHOPPERS: readonly { c: number; r: number }[] = [
  { c: 1, r: 4 },
  // (MOCKUP ONLY: a row nearer, out from before the walrus's anvil.)
  { c: 8, r: 5 },
];
/** The camera's fixed look at the town's zoom (the room seen whole). */
export const SHOP_PAWNSHOP_CAM = { x: 4.5, y: 4.0 } as const;

export type { LightPool, LightSpot };

noteArtIn("shop");
