/**
 * The town shop's blacksmith (Dec 16 mockup, built Dec 17: docs/areas/scoresheets.md), a walrus (Eric, Dec 16: "add a blacksmith walrus with a
 * hammer and an anvil/fire oven thing etc and a welder mask"). He works the forge in the shop's back right corner (shops/pawnshop-art.ts,
 * the `forge` piece behind him: its fire is the piece's) and forges etchings onto items. His card says "Forge" (shops.ts TOWN_SHOP.aside).
 *
 * Drawn as the board keeper is (sidekicks/pawnkeeper.ts): three-quarters, facing our right, light from the top left, a soft outline, at
 * the room's own pixel size (a room pixel each, as the shop's polar bear is). A big round walrus in a brown leather apron with brass
 * rivets, his welder's mask pushed up on his head (its dark green window facing the ceiling), ivory tusks under a whiskered muzzle, a
 * hammer in his near flipper and his anvil before him on a stump, a bar of hot metal on it.
 * - `idle` (loops, about 3.4 s): two strikes on the hot bar (the hammer up, the swing, the strike with a burst of sparks and the bar
 *   glowing white-hot, the sparks falling), a rest with a blink, and a breath.
 * - `wave` (once, as his card opens): the hammer raised high, a nod; `talk` (loops while his line shows): his muzzle bobs.
 * - `etch` (once, Dec 30): your item on the anvil in the hot bar's place (scoresheets/Forge.tsx draws it behind him, in `ETCH_ITEM`), struck
 *   three times, the last from higher (cues `clang`, `clang`, `last`), then the hammer raised.
 */
import type { Anim, Character, Frame, Layer, Part } from "./sprite.ts";
import { lazyAnim } from "./sprite.ts";

const PALETTE: Record<string, string> = {
  k: "#2a1a14", // outline: a deep brown, softer than black
  // His hide: lit, warm tan, shade, deeper shade, deepest (under his chin and belly).
  W: "#e6b48c",
  w: "#cf9670",
  s: "#b47a56",
  S: "#93603f",
  d: "#74482e",
  // His muzzle: pale, its shade; the whiskers' dots; his nose; his eyes and their glint.
  M: "#f1d2b4",
  m: "#d8b090",
  o: "#7a4c33",
  n: "#3a2119",
  e: "#1a1d24",
  x: "#ffffff",
  // His tusks: ivory, their shade.
  T: "#fbf6e8",
  t: "#d6c9a8",
  // The welder's mask: lit steel, steel, its shade; the window's dark green, its glint; the strap.
  Q: "#79818d",
  q: "#545b66",
  r: "#363b43",
  v: "#1d4a35",
  V: "#5fbf8a",
  b: "#24282e",
  // The apron: leather lit, leather, its shade; the brass rivets and buckle.
  L: "#8f5a33",
  l: "#6b3e22",
  h: "#4b2a16",
  g: "#e2b75a",
  // The hammer: the handle's wood, its shade; the head's lit steel, steel, its shade.
  H: "#b07a43",
  j: "#7a4e2b",
  I: "#d7dde3",
  i: "#9ba4ae",
  u: "#646c77",
  // The anvil: its lit edge, iron, its shade, its dark; the stump's wood, its shade, its rings.
  A: "#97a2ad",
  a: "#5f6873",
  c: "#3f464f",
  C: "#272b31",
  z: "#a26a3a",
  Z: "#75492a",
  y: "#d8a86a",
  // The hot bar on the anvil: white-hot, yellow, orange, red (the glow frames swap them brighter).
  "1": "#fff4c2",
  "2": "#ffd45a",
  "3": "#ff9a2e",
  "4": "#d8542a",
};

const W = 84;
const H = 66;
const FX = 30;
const FY = 63;

type Cv = string[][];
const cv = (): Cv => Array.from({ length: H }, () => Array<string>(W).fill("."));
const put = (c: Cv, x: number, y: number, k: string) => {
  x = Math.round(x);
  y = Math.round(y);
  if (y >= 0 && y < H && x >= 0 && x < W) c[y]![x] = k;
};
/** A fixed scatter in 0..1 (as the bear's): an edge's bumps stay put on a round as it moves. */
const hash = (x: number, y: number, seed: number) => {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** A round, each pixel's key from where it lies in it (u, v from -1 to 1); `fuzz` roughens its edge (a walrus's hide: a little). */
function oval(c: Cv, cx: number, cy: number, rx: number, ry: number, key: (u: number, v: number) => string | null, fuzz = 0, seed = 1) {
  for (let y = Math.floor(cy - ry - 2); y <= Math.ceil(cy + ry + 2); y++)
    for (let x = Math.floor(cx - rx - 2); x <= Math.ceil(cx + rx + 2); x++) {
      const u = (x + 0.5 - cx) / rx;
      const v = (y + 0.5 - cy) / ry;
      const dd = Math.sqrt(u * u + v * v);
      const lim = fuzz ? 1 + fuzz * (hash(Math.round(x - cx), Math.round(y - cy), seed) - 0.45) : 1;
      if (dd > lim) continue;
      const k = key(Math.max(-1, Math.min(1, u)), Math.max(-1, Math.min(1, v)));
      if (k) put(c, x, y, k);
    }
}
/** A thick line from (x0, y0) to (x1, y1), `w` px across; `key(t, side)` its color along it (t 0..1) and across it (-1..1). */
function bar(c: Cv, x0: number, y0: number, x1: number, y1: number, w: number, key: (t: number, side: number) => string) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const nx = -(y1 - y0) / (len || 1);
  const ny = (x1 - x0) / (len || 1);
  const steps = Math.ceil(len * 2) + 1;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    for (let s = -w / 2; s <= w / 2; s += 0.5) put(c, x0 + (x1 - x0) * t + nx * s, y0 + (y1 - y0) * t + ny * s, key(t, (2 * s) / w));
  }
}
/** His hide lit from the top left: lit, tan, shade, deeper shade by how far down and right. */
const hide = (u: number, v: number) => {
  const t = u * 0.8 + v;
  return t < -0.95 ? "W" : t < 0.1 ? "w" : t < 0.8 ? "s" : "S";
};
/** A few short creases on his hide (fixed to the round). */
function creases(c: Cv, cx: number, cy: number, rx: number, ry: number, seed: number, n: number) {
  for (let i = 0; i < n; i++) {
    const a = hash(i, 1, seed) * Math.PI * 2;
    const r = 0.4 + 0.45 * hash(i, 2, seed);
    const x = cx + Math.cos(a) * rx * r;
    const y = cy + Math.sin(a) * ry * r;
    put(c, x, y, "s");
    put(c, x + 1, y, "S");
  }
}

/** The hammer's three poses: raised over his head, mid-swing, down on the bar. */
type Swing = "up" | "mid" | "down" | "rest" | "high" | "item";
interface Pose {
  /** How far he sinks (px): a breath, a strike's follow-through. */
  bob?: number;
  swing?: Swing;
  blink?: boolean;
  /** Sparks: 0 none, 1 the burst at the strike, 2 falling, 3 the last few. */
  sparks?: 0 | 1 | 2 | 3;
  /** His muzzle up a pixel (talking). */
  mouth?: boolean;
  /** His head tipped down a pixel (a nod). */
  nod?: boolean;
  /** No hot bar on the anvil: your item lies there (`etch`), and the sparks fly from its top. */
  bare?: boolean;
}

/** The anvil's top's middle and the hot bar on it (frame pixels). */
const ANV = { x: FX + 33, top: FY - 19 } as const;
/** Your item's box on the anvil as he etches it (frame pixels): its foot on the anvil's face. */
export const ETCH_ITEM = { x: ANV.x - 13, y: ANV.top - 24, size: 26 } as const;
/** How far over the anvil's face the hammer meets an item. */
const ITEM_UP = 17;

function draw(p: Pose): Part {
  const c = cv();
  const bob = p.bob ?? 0;
  const swing = p.swing ?? "rest";
  // ---- The anvil on its stump, before him to our right (drawn first: he stands behind its near edge only at his flipper).
  // The stump: a short round of wood, its rings on top.
  for (let y = FY - 9; y <= FY; y++)
    for (let x = ANV.x - 8; x <= ANV.x + 8; x++) {
      const edge = x === ANV.x - 8 ? "y" : x === ANV.x + 8 ? "Z" : (x - ANV.x + 30) % 5 === 0 ? "Z" : "z";
      put(c, x, y, y === FY - 9 ? "y" : edge);
    }
  // The anvil: a waist, a body, its flat face on top and its horn out to our right.
  for (let y = ANV.top + 6; y <= FY - 10; y++) for (let x = ANV.x - 4; x <= ANV.x + 4; x++) put(c, x, y, x === ANV.x - 4 ? "a" : x >= ANV.x + 3 ? "C" : "c");
  for (let y = ANV.top + 1; y <= ANV.top + 5; y++)
    for (let x = ANV.x - 9; x <= ANV.x + 6; x++) put(c, x, y, y === ANV.top + 1 ? "A" : x <= ANV.x - 8 ? "a" : y === ANV.top + 5 || x >= ANV.x + 5 ? "C" : "c");
  // The horn: a taper out to our right.
  for (let x = ANV.x + 7; x <= ANV.x + 15; x++) {
    const th = Math.max(1, Math.round(3.6 - (x - ANV.x - 7) * 0.4));
    for (let y = ANV.top + 1; y <= ANV.top + th; y++) put(c, x, y, y === ANV.top + 1 ? "A" : "c");
  }
  // The heel, a step back to our left; its feet at the waist's foot.
  for (let x = ANV.x - 12; x <= ANV.x - 10; x++) for (let y = ANV.top + 1; y <= ANV.top + 3; y++) put(c, x, y, y === ANV.top + 1 ? "A" : "a");
  for (let x = ANV.x - 7; x <= ANV.x + 7; x++) put(c, x, FY - 10, x < ANV.x - 5 ? "a" : "C");
  // The hot bar on its face: white-hot at the strike, cooling to its ends.
  if (!p.bare)
    for (let x = ANV.x - 6; x <= ANV.x + 3; x++)
      for (let y = ANV.top - 1; y <= ANV.top; y++) {
        const d = Math.abs(x - (ANV.x - 1));
        put(c, x, y, d <= 1 ? "1" : d <= 3 ? "2" : d <= 4 ? "3" : "4");
      }

  // ---- Him.
  const by = FY - 17 + bob;
  // His flippers (feet): broad and flat, the far one behind.
  oval(c, FX - 7, FY - 2, 7, 2.6, (u, v) => (v > 0.3 ? "d" : u < -0.2 ? "s" : "S"), 0.15, 11);
  oval(c, FX + 6, FY - 1.6, 7.5, 2.8, (u, v) => (v > 0.3 ? "S" : u < -0.2 ? "w" : "s"), 0.15, 12);
  // His far flipper (arm), on his hip behind the body.
  oval(c, FX - 15, by + 1, 4, 7.5, (u, v) => (v > 0.5 ? "d" : u < 0 ? "s" : "S"), 0.2, 13);
  // His body: a big round barrel, wider than tall.
  oval(c, FX, by, 17, 15, hide, 0.12, 14);
  creases(c, FX - 4, by - 2, 12, 11, 15, 7);
  // The apron: a leather bib on his chest and a skirt to his knees, a seam, brass rivets at the bib's corners, a pocket with a rivet.
  oval(c, FX + 3, by + 5, 12.5, 9, (u, v) => (v < -0.3 && Math.abs(u) > 0.5 ? null : u < -0.6 ? "L" : u > 0.55 || v > 0.72 ? "h" : "l"));
  for (let y = by - 10; y <= by; y++) for (let x = FX - 3; x <= FX + 9; x++) put(c, x, y, x === FX - 3 ? "L" : x === FX + 9 ? "h" : "l");
  for (let y = by - 10; y <= by + 12; y += 2) put(c, FX + 3, y, "h");
  put(c, FX - 3, by - 10, "g");
  put(c, FX + 9, by - 10, "g");
  for (let x = FX + 5; x <= FX + 11; x++) {
    put(c, x, by + 4, "L");
    for (let y = by + 5; y <= by + 8; y++) put(c, x, y, x === FX + 11 || y === by + 8 ? "h" : "l");
  }
  put(c, FX + 5, by + 4, "g");
  // The apron's strap: over his shoulder to the bib.
  for (let i = 0; i <= 6; i++) put(c, FX - 3 - i * 0.6, by - 10 - i, "h");

  // ---- His near flipper and the hammer: by the swing.
  // (Where his flipper holds it, and where the hammer's head is.)
  const shx = FX + 11;
  const shy = by - 6;
  const hold: Record<Swing, { hx: number; hy: number; ex: number; ey: number }> = {
    high: { hx: FX + 13, hy: by - 26, ex: FX + 7, ey: by - 38 },
    up: { hx: FX + 15, hy: by - 18, ex: FX + 10, ey: by - 29 },
    mid: { hx: FX + 20, hy: by - 10, ex: FX + 29, ey: by - 17 },
    down: { hx: FX + 22, hy: ANV.top - 5, ex: ANV.x - 1, ey: ANV.top - 4 },
    item: { hx: FX + 20, hy: ANV.top - ITEM_UP - 1, ex: ANV.x - 1, ey: ANV.top - ITEM_UP },
    rest: { hx: FX + 21, hy: ANV.top - 3, ex: ANV.x - 1, ey: ANV.top - 3 },
  };
  const hd = hold[swing];
  // The handle: from his flipper out to the head, a little past his grip.
  const hl = Math.hypot(hd.ex - hd.hx, hd.ey - hd.hy);
  const ux = (hd.ex - hd.hx) / hl;
  const uy = (hd.ey - hd.hy) / hl;
  bar(c, hd.hx - ux * 2, hd.hy - uy * 2, hd.ex, hd.ey, 1.6, (_t, s) => (s < 0 ? "H" : "j"));
  // The head: a short steel block across the handle's end.
  const px = -uy;
  const py = ux;
  bar(c, hd.ex - px * 4, hd.ey - py * 4, hd.ex + px * 3.5, hd.ey + py * 3.5, 4, (t, s) => (s < -0.4 ? "I" : t > 0.8 || s > 0.5 ? "u" : "i"));
  // His arm: from his shoulder to his grip, a fat round of hide; his flipper round the handle.
  for (let t = 0; t <= 1; t += 0.08) oval(c, shx + (hd.hx - shx) * t, shy + (hd.hy - shy) * t, 4.2, 4.2, (u) => (u < 0 ? "w" : "s"), 0.12, 31);
  oval(c, hd.hx, hd.hy, 4.2, 3.6, (u, v) => (v > 0.4 ? "S" : u + v < -0.2 ? "W" : "w"), 0.12, 32);

  // ---- His head: small and round on his shoulders, his muzzle toward our right.
  const hx = FX + 3;
  const hy = by - 15 + (p.nod ? 1 : 0);
  oval(c, hx, hy, 11.5, 9.5, hide, 0.12, 23);
  // His muzzle: two puffy pads out past his cheek (the far one behind), whisker dots on them, his nose over them.
  const mx = hx + 9;
  const my = hy + 3 - (p.mouth ? 1 : 0);
  oval(c, mx + 3, my, 4.4, 3.8, (u, v) => (v > 0.35 ? "m" : "M"), 0, 25);
  oval(c, mx - 1, my + 0.5, 5.4, 4.6, (u, v) => (v > 0.4 ? "m" : "M"), 0, 26);
  for (const [dx, dy] of [[-3, 0], [-1, -1], [1, 0], [-2, 2], [0, 1.5], [3, -0.5], [5, 0.5], [4, 2]] as const) put(c, mx + dx, my + dy, "o");
  for (let x = mx; x <= mx + 2; x++) put(c, x, my - 4, "n");
  put(c, mx + 1, my - 5, "n");
  // His tusks: long ivory down from under the pads.
  for (const [tx, len] of [[mx - 1, 9], [mx + 3, 8]] as const)
    for (let y = my + 4; y <= my + 4 + len; y++) {
      const off = Math.round((y - my - 4) * 0.12);
      put(c, tx + off, y, "T");
      if (y < my + 4 + len) put(c, tx + 1 + off, y, "t");
    }
  // His eyes: small and black, a glint each; the far one smaller. Shut, a short line.
  for (const [ex, ey, big] of [[hx + 4, hy - 3, true], [hx - 3, hy - 3, false]] as const) {
    if (p.blink) {
      put(c, ex, ey + 1, "n");
      put(c, ex + 1, ey + 1, "n");
      continue;
    }
    for (let y = ey; y <= ey + 1; y++) for (let x = ex; x <= ex + (big ? 1 : 0); x++) put(c, x, y, "e");
    put(c, ex, ey, "x");
  }
  // His brow: a crease of shade over each eye.
  put(c, hx + 4, hy - 5, "s");
  put(c, hx + 5, hy - 5, "s");
  // The welder's mask, pushed up on top of his head: a steel plate tilted back, its window facing up, its strap down past his far eye.
  for (let i = 0; i < 18; i++) {
    const x = hx - 10 + i;
    const top = Math.round(hy - 12 - 2.2 * Math.sin((i / 17) * Math.PI) + i * 0.12);
    for (let y = top - 1; y <= top + 5; y++) put(c, x, y, y === top - 1 ? "Q" : y === top + 5 ? "r" : i < 3 ? "Q" : "q");
  }
  // Its window: a dark green strip on the plate's face, a glint.
  for (let i = 4; i <= 12; i++) {
    const x = hx - 10 + i;
    const top = Math.round(hy - 12 - 2.2 * Math.sin((i / 17) * Math.PI) + i * 0.12);
    put(c, x, top + 1, "v");
    put(c, x, top + 2, i === 6 || i === 7 ? "V" : "v");
    put(c, x, top + 3, "v");
  }
  // The strap: from the plate's back down round his head to behind his far eye.
  for (let i = 0; i <= 7; i++) put(c, hx - 10 + i * 0.25, hy - 8 + i, "b");
  for (let i = 0; i <= 3; i++) put(c, hx + 7 + i * 0.3, hy - 9 + i, "b");
  // Its hinge: a brass bolt at the plate's side, where it tips up.
  put(c, hx - 8, hy - 8, "g");
  put(c, hx - 7, hy - 8, "g");

  // ---- Sparks off the strike: a burst, then falling and fading.
  const sp = p.sparks ?? 0;
  if (sp) {
    const n = sp === 1 ? 14 : sp === 2 ? 11 : 5;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * (0.08 + 0.84 * hash(i, 3, 41));
      const r = (sp === 1 ? 4 : sp === 2 ? 9 : 13) + hash(i, 4, 41) * (sp === 1 ? 6 : 8);
      const x = ANV.x - 1 + Math.cos(a) * r * 1.3;
      const y = ANV.top - (p.bare ? ITEM_UP - 3 : 3) + Math.sin(a) * r * 0.8 + (sp - 1) * (sp - 1) * 2.5 * hash(i, 5, 41);
      const k = sp === 1 ? (i % 3 === 0 ? "1" : "2") : sp === 2 ? (i % 2 ? "2" : "3") : "3";
      put(c, x, y, k);
      if (sp === 1 && i % 2 === 0) put(c, x - Math.cos(a), y - Math.sin(a), "2");
    }
  }
  return { grid: c.map((r) => r.join("")), outline: true };
}

const parts: Record<string, Part> = {};
let n = 0;
const fr = (ms: number, p: Pose, more: Partial<Frame> = {}): Frame => {
  const name = `p${n++}`;
  let made: Part | null = null;
  Object.defineProperty(parts, name, { enumerable: true, get: () => (made ??= draw(p)) });
  return { ms, layers: [{ part: name, x: 0, y: 0 } as Layer], ...more };
};
/** The bar white-hot right after a strike (its yellow and orange brighter). */
const HOT = { "2": "#fff0a0", "3": "#ffc24a", "4": "#ff8a3a" };

/** Two strikes, a rest with a blink, a breath. */
const idle: Anim = lazyAnim(() => ({
  loop: true,
  frames: [
    fr(300, { swing: "up" }),
    fr(70, { swing: "mid" }),
    fr(90, { swing: "down", bob: 1, sparks: 1 }, { cue: "clang", pal: HOT }),
    fr(90, { swing: "down", bob: 1, sparks: 2 }, { pal: HOT }),
    fr(110, { swing: "rest", sparks: 3 }),
    fr(200, { swing: "mid" }),
    fr(260, { swing: "up" }),
    fr(70, { swing: "mid" }),
    fr(90, { swing: "down", bob: 1, sparks: 1 }, { cue: "clang", pal: HOT }),
    fr(90, { swing: "down", bob: 1, sparks: 2 }, { pal: HOT }),
    fr(110, { swing: "rest", sparks: 3 }),
    fr(500, { swing: "rest" }),
    fr(120, { swing: "rest", blink: true }),
    fr(400, { swing: "rest", bob: -1 }),
    fr(400, { swing: "rest" }),
    fr(200, { swing: "mid" }),
  ],
}));
/** His card opens: the hammer raised high, a nod. */
const wave: Anim = lazyAnim(() => ({
  loop: false,
  frames: [fr(120, { swing: "up" }), fr(160, { swing: "high" }), fr(200, { swing: "high", nod: true }), fr(200, { swing: "high" }), fr(160, { swing: "up" }), fr(200, { swing: "rest" })],
}));
/** His line: his muzzle bobs, the hammer at rest. */
const talk: Anim = lazyAnim(() => ({
  loop: true,
  frames: [fr(140, { swing: "rest", mouth: true }), fr(120, { swing: "rest" }), fr(160, { swing: "rest", mouth: true }), fr(220, { swing: "rest" })],
}));
/** Your item, struck three times: the last from higher and harder (its cue is `last`), then the hammer up as its etching shows. */
const etch: Anim = lazyAnim(() => {
  const strike = (cue: string): Frame[] => [
    fr(60, { swing: "mid", bare: true }),
    fr(100, { swing: "item", bob: 1, sparks: 1, bare: true }, { cue }),
    fr(90, { swing: "item", bob: 1, sparks: 2, bare: true }),
    fr(110, { swing: "mid", sparks: 3, bare: true }),
  ];
  return {
    loop: false,
    frames: [
      fr(420, { swing: "up", bare: true }),
      ...strike("clang"),
      fr(380, { swing: "up", bare: true }),
      ...strike("clang"),
      fr(220, { swing: "up", bare: true }),
      fr(320, { swing: "high", bob: -1, bare: true }),
      ...strike("last"),
      fr(500, { swing: "up", bare: true }),
    ],
  };
});

export const SIDEKICK_WALRUS: Character = {
  id: "sidekick-walrus-smith",
  name: "The town shop's blacksmith walrus",
  w: W,
  h: H,
  foot: [FX, FY],
  palette: PALETTE,
  halo: "#2a1a14",
  parts,
  anims: { idle, wave, talk, etch },
};
