/**
 * Inside Chub & Chirp's Grassland: their burrow (Dec 17; Eric: "honestly, you can just do whatever you want"; the mockup helper's plan,
 * claude/boss-rooms-mockups stills/PLAN.md, section 3). Hollow's cave (hollow-art.ts) as an earthen burrow, for the least new code: its
 * floor's shape, its rock walls, the passage and the bend to the counter in its own hollow, the lanterns, the fire pit, the armchair and
 * the counter, every piece recolored from frosted charcoal to packed earth with moss and hanging roots, the frozen pond a clover lawn
 * (the battle spot, its marks theirs: a carrot for them, your gold star). Hollow's own things are left out so it reads as theirs: his tree
 * of presents, sled, stocking and heap, his string of bulbs, the telescope in the crack and the advent calendar behind the counter.
 * Their knoll with its burrow arch running on deeper, shamrocks and flowers are cut from their home (houses/hopper.ts, its own pixels);
 * carrot crates and a pile of carrots are drawn here at the room's 37 px a square. Bun & Bug keep the shop, in the dog's spot.
 *
 * A later change to Hollow's cave shows up here too (the recolor imports his pieces): copy the pieces over if the two should part.
 */
import type { Character, Frame, Layer, Part } from "../../characters/sprite.ts";
import { HOUSE_HOPPER } from "../houses/hopper.ts";
import { paint, type Pt } from "../houses/kit.ts";
import * as H from "./hollow-art.ts";
import { carrotAt } from "./hopper-intro-art.ts";
import { isFloor, type ShopPlace } from "./room.ts";

/** Hollow's keys, recolored: his rock to packed earth, his snow and frost to moss and grass, his ice to clover, his plum chair to Chub's scarf. */
const EARTH: Readonly<Record<string, string>> = {
  n: "#22160d", // packed earth: deepest to a lit edge (his rock's keys)
  d: "#3a2716",
  c: "#523720",
  C: "#6b4a2b",
  h: "#86603a",
  H: "#a27a4e",
  w: "#6f9e44", // moss and grass: lit, shade, deep (his snow and frost)
  W: "#4a7f2a",
  X: "#34592a",
  i: "#86c13a", // the clover lawn: mid, shade, deep, light (his ice); hanging roots and moss on the walls (his icicles)
  I: "#62a02a",
  j: "#447a1f",
  J: "#b3de5f",
  a: "#5a4030", // the burrow's floor: ground, dark, light; pebbles lit, in shade
  "%": "#4a3426",
  e: "#6a4c38",
  o: "#7e5e44",
  O: "#3f2c20",
  M: "#17492f", // the armchair: Chub's scarf, dark to lit
  N: "#22694a",
  E: "#2f8c5f",
  À: "#e8732a", // the tin of spare bulbs in the niche: carrots now (orange, dark, light; a green top)
  Á: "#a8471a",
  Â: "#f79a3d",
  Ã: "#e8732a",
  Ä: "#a8471a",
  Å: "#f79a3d",
  Ç: "#447a1f",
};
/** The lawn's own (the battle spot's tiles): no ice cracks or glints, a pink clover blossom where his frozen bulb lay, their carrot mark. */
const LAWN: Readonly<Record<string, string>> = {
  j: "#62a02a",
  J: "#86c13a",
  s: "#d77c95",
  S: "#f2a5bd",
  P: "#447a1f", // the boss's mark (his bulb): a carrot, its leafy top
  Q: "#e8732a",
  U: "#f79a3d",
};

const recolor = (c: Character, over: Readonly<Record<string, string>>): Character => ({ ...c, id: `${c.id}-hopper`, palette: { ...c.palette, ...over } });
/** Hollow's backdrop behind the counter: the rock and its niche alone (each frame's first layer); his calendar and bulbs left out. */
const bare = (c: Character): Character => ({
  ...c,
  anims: { idle: { loop: true, frames: c.anims.idle!.frames.map((f): Frame => ({ ...f, layers: f.layers.filter((l) => /p0$/.test(l.part)) })) } },
});

/** A piece cut from their home: only the named layers (a name ending in * takes every numbered one), cropped, its foot at its bottom middle. */
function cut(names: readonly string[], id: string): Character {
  const house = HOUSE_HOPPER;
  const want = (p: string) => names.some((n) => (n.endsWith("*") ? p.startsWith(n.slice(0, -1)) : p === n));
  const frames0 = house.anims.idle!.frames;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of frames0[0]!.layers) {
    if (!want(l.part)) continue;
    const g = house.parts[l.part]!.grid;
    x0 = Math.min(x0, l.x - 2);
    y0 = Math.min(y0, l.y - 2);
    x1 = Math.max(x1, l.x + Math.max(...g.map((r) => r.length)) + 2);
    y1 = Math.max(y1, l.y + g.length + 1);
  }
  const parts = Object.fromEntries(Object.entries(house.parts).filter(([n]) => want(n)));
  const frames: Frame[] = frames0.map((f) => ({ ms: f.ms, layers: f.layers.filter((l) => want(l.part)).map((l): Layer => ({ ...l, x: l.x - x0, y: l.y - y0 })) }));
  const w = x1 - x0, h = y1 - y0;
  return { id: `shop-hopper-${id}`, name: `Chub & Chirp's burrow: ${id}`, w, h, foot: [Math.round(w / 2), h - 1], palette: house.palette, parts, anims: { idle: { loop: true, frames } } };
}

// ==== Carrots at the room's scale: a crate heaped with them, and a few lying in a pile.

const PAL: Record<string, string> = {
  k: "#1b150e", // outline (theirs)
  R: "#e8732a", // a carrot: orange, dark, light, its shine
  K: "#a8471a",
  J: "#f79a3d",
  P: "#ffc97e",
  a: "#2b5218", // its leaves: dark to light
  b: "#447a1f",
  c: "#62a02a",
  d: "#86c13a",
  "4": "#24180f", // the crate's old wood: dark to light
  "5": "#3f2a1a",
  "6": "#5f4128",
  "7": "#83603b",
  "8": "#a9845a",
  "-": "#0d0e1280", // ground shadow: core, rim
  "+": "#0d0e1244",
};
const one = (name: string, w: number, h: number, foot: Pt, parts: Record<string, { part: Part; at: Pt }>): Character => ({
  id: `shop-hopper-${name}`,
  name: `Chub & Chirp's burrow: ${name}`,
  w,
  h,
  foot,
  palette: PAL,
  parts: Object.fromEntries(Object.entries(parts).map(([n, p]) => [n, p.part])),
  anims: { idle: { loop: true, frames: [{ ms: 1000, layers: Object.entries(parts).map(([part, p]): Layer => ({ part, x: p.at[0], y: p.at[1] })) }] } },
});

/** A wooden crate heaped with carrots, their tops sticking up: one square. */
export const SHOP_HOPPER_CARROT_CRATE: Character = (() => {
  const W = 37, Hh = 44, F = Hh - 3;
  const box = paint(4, F - 18, 29, 18, (x, y) => {
    const j = y - (F - 18);
    if (j < 2) return "8"; // its top rim
    if (x % 9 === 4 || x === 4 || x === 32) return x < 18 ? "7" : "5"; // the corner posts and slats' joins
    return j % 6 === 1 ? "4" : x < 18 ? "6" : "5";
  });
  const tops = paint(2, 0, 33, F - 15, (x, y) => {
    for (const [cx, cy, a] of [[9, 14, -1.9], [18, 10, -1.6], [27, 15, -1.25], [13, 19, -2.2], [24, 20, -1.0]] as const) {
      const k = carrotAt(x + 0.5, y + 0.5, cx, cy + 6, a + Math.PI, 13);
      if (k) return k;
    }
    return null;
  });
  const shadow = paint(2, F - 2, 33, 5, (x, y) => (Math.hypot((x + 0.5 - 18.5) / 16, (y + 0.5 - (F + 0.5)) / 2.4) < 1 ? (Math.hypot((x + 0.5 - 18.5) / 12, (y + 0.5 - (F + 0.5)) / 1.6) < 1 ? "-" : "+") : null), false);
  return one("carrot-crate", W, Hh, [18, F], { shadow, tops, box });
})();
/** A few carrots lying in a pile on the floor, their leaves every way: one square. */
export const SHOP_HOPPER_CARROT_PILE: Character = (() => {
  const W = 37, Hh = 22, F = Hh - 4;
  const pile = paint(0, 0, W, Hh, (x, y) => {
    for (const [cx, cy, a] of [[12, 15, 0.25], [24, 16, 2.9], [17, 11, 0.55]] as const) {
      const k = carrotAt(x + 0.5, y + 0.5, cx, cy, a, 14);
      if (k) return k;
    }
    if (y >= F && Math.hypot((x + 0.5 - 18.5) / 15, (y + 0.5 - F - 0.5) / 2) < 1) return "+";
    return null;
  });
  return one("carrot-pile", W, Hh, [18, F], { pile });
})();

// ==== The room: Hollow's layout with his things taken out and theirs put in.

const place = (name: string, col: number, row: number, solid: boolean, more: Partial<ShopPlace> = {}): ShopPlace => ({ name, col, row, solid, ...more });
const GONE = new Set(["showpiece", "sled", "pile", "stocking-rock", "crate", "bulbs", "bulbs-b", "bulbs-c", "bulbs-step"]);

/** Every piece by name: Hollow's recolored (the battle spot's tiles their lawn), his backdrop bare, theirs added. */
export const SHOP_HOPPER_PIECES: Readonly<Record<string, Character>> = {
  ...Object.fromEntries(
    Object.entries(H.SHOP_HOLLOW_PIECES)
      .filter(([n]) => !GONE.has(n) && n !== "rock-crack")
      .map(([n, c]) => [n, recolor(n === "backdrop" ? bare(c) : c, n.startsWith("circle-") ? { ...EARTH, ...LAWN } : EARTH)]),
  ),
  knoll: cut(["shadow", "knoll", "stone*", "flat*"], "knoll"),
  "shamrocks-w": cut(["shamrock0", "shamrock1", "shamrock2", "clump0"], "shamrocks-w"),
  "shamrocks-e": cut(["shamrock3", "shamrock4", "shamrock5", "clump1"], "shamrocks-e"),
  "blooms-w": cut(["daisy3", "blossom3", "flower2"], "blooms-w"),
  "blooms-e": cut(["daisy4", "blossom1", "flower1"], "blooms-e"),
  "carrot-crate": SHOP_HOPPER_CARROT_CRATE,
  "carrot-pile": SHOP_HOPPER_CARROT_PILE,
};

const THEIRS: readonly ShopPlace[] = [
  place("knoll", 14, 8, true, { w: 3, d: 2 }), // where his tree stood: their burrow running on deeper
  place("carrot-crate", 12, 5, true), // where his sled was
  place("carrot-crate", 13, 5, true),
  place("carrot-pile", 2, 3, true), // where his heap was, behind the counter's end
  place("shamrocks-w", 2, 5, false),
  place("blooms-w", 9, 14, false),
  place("shamrocks-e", 16, 13, false),
  place("blooms-e", 16, 10, false),
  place("shamrocks-w", 11, 16, false),
];
const KEPT = H.SHOP_HOLLOW_LAYOUT.filter((p) => !GONE.has(p.name)).map((p) => (p.name === "rock-crack" ? { ...p, name: "rock-back" } : p));
/**
 * Where every piece goes: Hollow's floor and rock (his crack a plain face), the counter, lanterns, fire and chair; their knoll and
 * carrots. The floor first, then the upright pieces north to south, as his.
 */
export const SHOP_HOPPER_LAYOUT: readonly ShopPlace[] = [
  ...KEPT.filter((p) => isFloor(p.name)),
  ...[...KEPT.filter((p) => !isFloor(p.name)), ...THEIRS].sort((a, b) => a.row - b.row || a.col - b.col),
];

/** His lanterns and fire, and the candle in the niche; his bulbs', tree's, sled's, crate's and crack's lights went with them. */
export const SHOP_HOPPER_LIGHTS = H.SHOP_HOLLOW_LIGHTS.filter((l) => ["lantern", "lantern-b", "fire-pit"].includes(l.piece) || (l.piece === "backdrop" && l.keys === "yYf"));
export const SHOP_HOPPER_POOLS = H.SHOP_HOLLOW_POOLS.filter((p) => p.piece !== "showpiece");
/** The grass outside the burrow's mouth. */
export const SHOP_HOPPER_OUTSIDE = "#4f7a32";
export const SHOP_HOPPER_FLOOR = H.SHOP_HOLLOW_FLOOR;
export const SHOP_HOPPER_MARKS = H.SHOP_HOLLOW_MARKS;
export const SHOP_HOPPER_CRATE_AT = H.SHOP_HOLLOW_CRATE_AT;
