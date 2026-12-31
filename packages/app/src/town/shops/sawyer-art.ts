/**
 * Inside Sawyer's Woodshed (Dec 17, the boss rooms' plan, claude/boss-rooms-mockups stills/PLAN.md §2): Timber's lodge (timber-art.ts)
 * as a weathered workshop. Its walls, posts, plank floor, the end-grain octagon, the stove, plank stacks, sawhorse, chopping block (a
 * stump with a red axe in it), log piles, toolbox, counter, entrance and lights are Timber's pieces recolored to a gray-brown shed in
 * Sawyer's saw red and hard-hat yellow. His windows are boarded up (one patched with tin), and the octagon's emblem is his blade.
 * Timber's carvings, sale signs, display table, giant king and crate are left out; Sawyer's own big blades lean on the walls. Chip
 * keeps the shop, standing on the counter (shops.ts). Drawn at the room's 37 px a square, as every room's pieces are (figures sharp).
 */
import type { Character, Part } from "../../characters/sprite.ts";
import { groundShadow, paint } from "../houses/kit.ts";
import { SHOP_TIMBER_CRATE_AT, SHOP_TIMBER_LAYOUT, SHOP_TIMBER_LIGHTS, SHOP_TIMBER_MARKS, SHOP_TIMBER_PIECES, SHOP_TIMBER_POOLS } from "./timber-art.ts";
import type { ShopPlace } from "./room.ts";

const T = 37;
/** Timber's colors as the shed's: weathered boards and logs, a dusty floor, his saw's red, his hard hat's yellow. */
const SHED: Record<string, string> = {
  a: "#33261f", // boards and logs, dark to light; bark's crevices
  b: "#4d3a2e",
  c: "#67503f",
  d: "#826752",
  e: "#9e8269",
  x: "#1f1611",
  o: "#9c141a", // his saw's red (for Timber's hat orange): shadow, mid, light, highlight
  O: "#e1262c",
  L: "#ff6b57",
  l: "#ffb0a0",
  R: "#e1262c", // red handles
  r: "#9c141a",
  Y: "#f6c21c", // his hard hat's yellow: mid, shadow, light
  y: "#d39a0b",
  Z: "#fff3ad",
  f: "#8f7255", // a dusty, darker plank floor
  m: "#866a4e",
  g: "#a3876a",
  i: "#765b40",
  n: "#4c3520",
  p: "#c9a070", // dimmer daylight at the door
  P: "#e0bd8a",
};
const recolor = (c: Character): Character => ({ ...c, id: c.id.replace("shop-timber-", "shop-sawyer-"), name: c.name.replace("Timber's", "Sawyer's"), palette: { ...c.palette, ...SHED } });
/** A piece with its first layer's picture changed pixel by pixel (`fn` from its key at x, y; null keeps it). */
function repaint(c: Character, fn: (x: number, y: number, k: string) => string | null): Character {
  const l0 = c.anims.idle!.frames[0]!.layers[0]!;
  const grid = c.parts[l0.part]!.grid.map((row, y) => [...row].map((k, x) => fn(x + l0.x, y + l0.y, k) ?? k).join(""));
  const parts: Record<string, Part> = { ...c.parts, [l0.part]: { ...c.parts[l0.part]!, grid } };
  return { ...c, parts };
}

// ==== His windows boarded up: planks nailed across the glass, the dark shed behind them in the gaps; the dam window patched with tin.

/** The window's glass in a back-wall piece (timber-art.ts wallCv: 6 to 30 across, 19 to 95 down from the wall's top). */
const GX0 = 6;
const GX1 = 30;
const GT = 19;
const GB = 95;
/** The planks: each one's top (from the glass's top), height and slant (px over its width). */
const PLANKS: readonly [number, number, number][] = [[1, 9, 1], [15, 8, -1], [28, 9, 0], [44, 8, 2], [58, 9, -1], [70, 7, 0]];
function boarded(x: number, y: number, tin: boolean): string | null {
  if (x < GX0 - 2 || x > GX1 + 2 || y < GT || y > GB) return null;
  const gx = x - GX0;
  const gy = y - GT;
  // (The dam window's lower half: a sheet of ridged tin, bolted at its corners.)
  if (tin && gy >= 40 && gy <= 72 && x >= GX0 - 1 && x <= GX1 + 1) {
    const corner = (x - GX0 < 1 || GX1 - x < 1) && (gy - 40 < 2 || 72 - gy < 2);
    if (corner) return "T";
    if (gy === 40) return "s";
    if (gy === 72) return "T";
    return x % 3 === 0 ? "s" : x % 3 === 1 ? "S" : "T";
  }
  for (const [top, h, slant] of PLANKS) {
    const t = top + Math.round((slant * gx) / (GX1 - GX0));
    const j = gy - t;
    if (j < 0 || j >= h) continue;
    if ((x === GX0 || x === GX1) && j === Math.floor(h / 2)) return "T"; // a nail at each end
    if (j === 0) return "e";
    if (j === h - 1) return "b";
    return (x * 7 + top) % 11 === 0 ? "c" : "d";
  }
  if (x < GX0 || x > GX1) return null; // (the frame, beside the planks)
  return (x + y) % 5 === 0 ? "a" : "x"; // the dark through the gaps
}
const board = (c: Character, up: number, tin = false) => repaint(recolor(c), (x, y) => boarded(x, y - up, tin));

// ==== The octagon's emblem: his blade in place of Timber's hammer and saw (the rim of yellow and dark varnish stays).

/** The emblem's middle in each of its four tiles' own pixels (its middle is the corner they share). */
const EMBLEM_MID: Readonly<Record<string, readonly [number, number]>> = { "emblem-nw": [T, T], "emblem-ne": [0, T], "emblem-sw": [T, 0], "emblem-se": [0, 0] };
/**
 * A circular saw blade `r` across its teeth (24 of them): steel lit from the top left, a steel flange ringed in red round the arbor hole, four slots; turned
 * `turn` radians clockwise (the light stays put: the wipe's blades spin, intros/sawyer.ts). Keys: s S T (steel), R r (red), k, v.
 */
export function bladeAt(dx: number, dy: number, r: number, turn = 0): string | null {
  const d = Math.hypot(dx, dy);
  const a = Math.atan2(dy, dx) - turn;
  const tooth = ((a + Math.PI) / (2 * Math.PI)) * 24;
  const edge = r - 3 + 3 * (1 - (tooth - Math.floor(tooth))); // each tooth's slope, its point leading
  if (d > edge) return null;
  if (d > r - 3.6) return "T"; // the teeth's set
  if (d < r * 0.08 + 1) return "k"; // the arbor hole
  if (d < r * 0.2) return dx + dy < 0 ? "s" : "S"; // the steel flange
  if (d < r * 0.2 + 1) return "T";
  if (d < r * 0.2 + 2.2) return dx + dy < 0 ? "R" : "r"; // a thin ring of his red
  // Four slots, curling out from the collar.
  const s = ((a + d * 0.06 + Math.PI * 2) % (Math.PI / 2)) / (Math.PI / 2);
  if (d > r * 0.45 && d < r * 0.75 && s < 0.06) return "T";
  const lit = (dx + dy) / Math.max(1, d);
  if (lit < -0.75 && d > r * 0.5 && d < r * 0.62) return "v"; // its shine
  return lit < -0.3 ? "s" : lit > 0.55 ? "T" : "S";
}
function emblem(c: Character, mid: readonly [number, number]): Character {
  return repaint(recolor(c), (x, y) => {
    const dx = x + 0.5 - mid[0];
    const dy = y + 0.5 - mid[1];
    const d = Math.hypot(dx, dy);
    if (d > 29) return null; // (the rim)
    return bladeAt(dx, dy, 24) ?? (d > 27 ? "q" : dx + dy < -26 ? "w" : "Q");
  });
}

// ==== His big blade: leaning on a wall or a post, on its edge, as on his woodshed's gable.

const BW = 40;
const BH = 42;
const BF = BH - 3;
const SHOP_SAWYER_BLADE: Character = (() => {
  const cx = BW / 2;
  const cy = BF - 18;
  const disc = paint(cx - 19, cy - 19, 39, 39, (x, y) => bladeAt(x + 0.5 - cx, y + 0.5 - cy, 18.5));
  const sh = groundShadow(cx, BF - 1, 15, 3);
  const layers = [sh, disc].map((b, i) => ({ part: `p${i}`, x: b.at[0], y: b.at[1] }));
  return {
    id: "shop-sawyer-blade",
    name: "Sawyer's shop: blade",
    w: BW,
    h: BH,
    foot: [cx, BF],
    palette: { ...SHOP_TIMBER_PIECES["wall"]!.palette, ...SHED },
    parts: { p0: sh.part, p1: disc.part },
    anims: { idle: { loop: true, frames: [{ ms: 1000, layers }] } },
  };
})();

// ==== The pieces and the layout.

const GONE = new Set(["king-big", "queen-big", "knight-big", "sale-sign", "display-table", "showpiece", "carving-rough", "crate"]);
const P = SHOP_TIMBER_PIECES;
/** Every piece by its name: Timber's recolored (his windows boarded, his emblem Sawyer's blade), and the blade. */
export const SHOP_SAWYER_PIECES: Readonly<Record<string, Character>> = {
  ...Object.fromEntries(Object.entries(P).filter(([n]) => !GONE.has(n)).map(([n, c]) => [n, EMBLEM_MID[n] ? emblem(c, EMBLEM_MID[n]!) : recolor(c)])),
  wall: board(P["wall"]!, 0),
  "wall-b": board(P["wall-b"]!, 0, true),
  "wall-pillar": board(P["wall-pillar"]!, 20),
  blade: SHOP_SAWYER_BLADE,
};
const at = (name: string, col: number, row: number, more: Partial<ShopPlace> = {}): ShopPlace => {
  const w = Math.round((SHOP_SAWYER_PIECES[name]!.w + 2) / T);
  return { name, col, row, solid: true, ...(w > 1 ? { w } : {}), ...more };
};
const KEPT = SHOP_TIMBER_LAYOUT.filter((p) => !GONE.has(p.name));
const tile = (p: ShopPlace) => /^(floor|circle|emblem)-/.test(p.name);
/**
 * Where every piece goes: Timber's floor, walls and shop as laid out, his showroom's pieces out, Sawyer's blades, stumps and logs in;
 * floor tiles first, then the upright pieces north to south (as Timber's).
 */
export const SHOP_SAWYER_LAYOUT: readonly ShopPlace[] = [
  ...KEPT.filter(tile),
  ...[
    ...KEPT.filter((p) => !tile(p)),
    at("blade", 6, 1),
    at("blade", 13, 1),
    at("log-pile", 15, 3),
    at("blade", 18, 6),
    at("chopping-block", 3, 9),
    at("chopping-block", 16, 9),
    at("log-pile", 2, 12),
    at("sawhorse", 2, 14),
  ].sort((a, b) => a.row - b.row || a.col - b.col),
];
export const SHOP_SAWYER_MARKS = SHOP_TIMBER_MARKS;
export const SHOP_SAWYER_CRATE_AT = SHOP_TIMBER_CRATE_AT;
export const SHOP_SAWYER_LIGHTS = SHOP_TIMBER_LIGHTS;
export const SHOP_SAWYER_POOLS = SHOP_TIMBER_POOLS;
