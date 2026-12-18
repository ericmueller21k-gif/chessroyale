/**
 * The town shop's board keeper (id "sidekick-pawn-keeper", Dec 12, Eric: "He could be a polar bear. Little fuzzy polar bear would be
 * funny."): a little round polar bear, all soft white fur, in the shop's own colors, an emerald apron with a gold pocket and a green
 * shopkeeper's eyeshade over his eyes. He stands behind the counter of the board shop (shops/pawnshop-art.ts); "Shopkeeper" is no name
 * of his: his tag says what he sells. Not a town bot.
 *
 * Three-quarters, facing our right, light from the top left, in a 60 x 60 frame, his feet at [28, 57]. His head, eyeshade and the
 * apron's bib sit in his top 30 px, so they show over the counter. His fur is fuzzy: every round of him has a tufted edge (fixed to the
 * round, so it doesn't crawl as he breathes) and a few short strokes of shade on it.
 * - `idle` (loops, about 4 s): he breathes, blinks, sniffs (his nose twitches up) and gives one ear a flick.
 * - `walk` (loops, 4 x 120 ms): a waddle; `sit` (loops): sat down low; `wave` (once): a paw up. The bake needs them
 *   (scripts/bake-sidekicks.ts); the shop shows his idle.
 */
import type { Anim, Character, Frame, Layer, Part } from "../sprite.ts";
import { lazyAnim } from "../sprite.ts";

const PALETTE: Record<string, string> = {
  k: "#1d2633", // outline: a deep blue-gray, softer than black on white fur
  // His fur: lit, white, its cool shade, deeper shade, deepest (under his chin and arm).
  W: "#ffffff",
  w: "#f3f6f9",
  s: "#dfe7ef",
  S: "#c3d0dd",
  d: "#a4b4c6",
  // His nose and eyes: black, a glint; his mouth's line; the inside of his ears, his cheeks' blush.
  n: "#1a1d24",
  x: "#ffffff",
  m: "#55606f",
  p: "#e9b9bd",
  P: "#d89aa1",
  // The apron: emerald, deep, lit (the shop front's); its gold pocket edge and strap buckle, their shade.
  a: "#1d5a45",
  A: "#2b7a5d",
  L: "#4b9a7a",
  g: "#f2c75a",
  G: "#b98a2e",
  // The eyeshade: see-through green, its rim, its band.
  v: "#3fa06c",
  V: "#2a7a50",
  b: "#1f4a33",
};

const W = 60;
const H = 60;
const FX = 28;
const FY = 57;

type Cv = string[][];
const cv = (): Cv => Array.from({ length: H }, () => Array<string>(W).fill("."));
const put = (c: Cv, x: number, y: number, k: string) => {
  x = Math.round(x);
  y = Math.round(y);
  if (y >= 0 && y < H && x >= 0 && x < W) c[y]![x] = k;
};
/** A fixed scatter of (x, y) in 0..1: the fur's tufts stay put on a round as it moves. */
const hash = (x: number, y: number, seed: number) => {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/**
 * A round of fur, each pixel's key from where it lies in it (u, v from -1 to 1). `fuzz`: how tufted its edge (0, a clean edge): a
 * pixel just past the edge is fur too where its scatter says so, and one just inside it isn't, in the round's own pixels (`seed`).
 */
function oval(c: Cv, cx: number, cy: number, rx: number, ry: number, key: (u: number, v: number) => string | null, fuzz = 0, seed = 1) {
  for (let y = Math.floor(cy - ry - 2); y <= Math.ceil(cy + ry + 2); y++)
    for (let x = Math.floor(cx - rx - 2); x <= Math.ceil(cx + rx + 2); x++) {
      const u = (x + 0.5 - cx) / rx;
      const v = (y + 0.5 - cy) / ry;
      const d = Math.sqrt(u * u + v * v);
      const lim = fuzz ? 1 + fuzz * (hash(Math.round(x - cx), Math.round(y - cy), seed) - 0.45) : 1;
      if (d > lim) continue;
      const k = key(Math.max(-1, Math.min(1, u)), Math.max(-1, Math.min(1, v)));
      if (k) put(c, x, y, k);
    }
}
/** White fur lit from the top left: lit, white, shade, deeper shade by how far down and right. */
const fur = (u: number, v: number) => {
  const t = u * 0.8 + v;
  return t < -0.95 ? "W" : t < 0.15 ? "w" : t < 0.85 ? "s" : "S";
};
/** A few short strokes of shade on the fur (fixed to the round), as tufts. */
function strokes(c: Cv, cx: number, cy: number, rx: number, ry: number, seed: number, n: number) {
  for (let i = 0; i < n; i++) {
    const a = hash(i, 1, seed) * Math.PI * 2;
    const r = 0.35 + 0.5 * hash(i, 2, seed);
    const x = cx + Math.cos(a) * rx * r;
    const y = cy + Math.sin(a) * ry * r;
    const lit = Math.cos(a) * 0.8 + Math.sin(a) < -0.3;
    put(c, x, y, lit ? "s" : "S");
    put(c, x + 1, y - 1, lit ? "s" : "S");
  }
}

interface Pose {
  /** How far he sinks (px): a breath, a waddle's step, sitting. */
  bob?: number;
  /** His head's own lift (px, up): a sniff. */
  lift?: number;
  blink?: boolean;
  /** His nose twitched up a pixel (a sniff). */
  sniff?: boolean;
  /** His near ear flicked back. */
  flick?: boolean;
  /** His near paw raised (a wave), 0 down to 1 up. */
  wave?: number;
  /** His feet's offsets (back, front), for a waddle. */
  feet?: readonly [number, number];
}

function draw(p: Pose): Part {
  const c = cv();
  const bob = p.bob ?? 0;
  const [fb, ff] = p.feet ?? [0, 0];
  // His feet: short round paws, the far one behind, the pads' shade under them.
  oval(c, FX - 6 + fb, FY - 2, 5.5, 3, (u, v) => (v > 0.3 ? "S" : u < -0.2 ? "w" : "s"), 0.25, 11);
  oval(c, FX + 6 + ff, FY - 2, 6, 3.2, (u, v) => (v > 0.3 ? "S" : u < -0.2 ? "W" : "w"), 0.25, 12);
  // His far arm, at his side behind the body.
  const by = FY - 14 + bob;
  oval(c, FX - 11, by + 2, 4, 7.5, (u, v) => (v > 0.5 ? "d" : u < 0 ? "s" : "S"), 0.3, 13);
  // His body: a round pear of fur, the apron over its front.
  oval(c, FX, by, 13, 12.5, fur, 0.22, 14);
  strokes(c, FX, by, 13, 12.5, 15, 9);
  // The apron: a bib on his chest and a round skirt to his knees, a gold-edged pocket, gold buttons at the bib's corners.
  oval(c, FX + 3, by + 4, 10, 7.5, (u, v) => (v < -0.35 && Math.abs(u) > 0.55 ? null : u < -0.55 ? "L" : u > 0.6 || v > 0.7 ? "a" : "A"));
  for (let y = by - 8; y <= by; y++)
    for (let x = FX - 2; x <= FX + 8; x++) put(c, x, y, x === FX - 2 ? "L" : x === FX + 8 ? "a" : "A");
  for (let x = FX + 1; x <= FX + 6; x++) {
    put(c, x, by + 3, "g");
    for (let y = by + 4; y <= by + 7; y++) put(c, x, y, x === FX + 6 || y === by + 7 ? "a" : "A");
  }
  put(c, FX + 1, by + 3, "G");
  put(c, FX - 2, by - 8, "g");
  put(c, FX + 8, by - 8, "g");
  // His head: big and round over the body, his snout toward our right.
  const hx = FX + 1;
  const hy = by - 17 - (p.lift ?? 0);
  // His ears: small rounds on top, the near one flicked back on a flick; their insides pink.
  const ear = (ex: number, ey: number, near: boolean) =>
    oval(c, ex, ey, 3.8, 3.6, (u, v) => (Math.hypot(u + 0.1, v + 0.15) < 0.5 ? (near ? "p" : "P") : u + v < -0.3 ? "w" : "s"), 0.35, near ? 21 : 22);
  ear(hx - 7, hy - 9, false);
  ear(hx + 4 + (p.flick ? -1 : 0), hy - 10 + (p.flick ? 1 : 0), true);
  oval(c, hx, hy, 12, 10.5, fur, 0.25, 23);
  strokes(c, hx - 3, hy + 1, 8, 7, 24, 5);
  // His snout: a soft round out past his cheek, a shade under it; his nose on its tip, a glint; his mouth under it.
  const mx = hx + 9;
  const my = hy + 3;
  oval(c, mx, my, 6, 4.4, (u, v) => (v > 0.4 ? "s" : u + v < -0.5 ? "W" : "w"), 0.12, 25);
  const ny = my - 3 - (p.sniff ? 1 : 0);
  for (let y = ny; y <= ny + 2; y++) for (let x = mx + 1; x <= mx + 4; x++) if (!(y === ny + 2 && (x === mx + 1 || x === mx + 4))) put(c, x, y, "n");
  put(c, mx + 2, ny, "x");
  put(c, mx + 2, ny + 3, "m");
  put(c, mx + 2, ny + 4, "m");
  put(c, mx + 1, ny + 5, "m");
  put(c, mx, ny + 5, "m");
  put(c, mx + 3, ny + 5, "m");
  // His cheek's blush.
  put(c, hx + 2, hy + 4, "p");
  put(c, hx + 3, hy + 4, "p");
  // His eyes: round and black, a glint each; the far one smaller. Shut, a short line.
  for (const [ex, ey, big] of [[hx + 4, hy - 2, true], [hx - 4, hy - 2, false]] as const) {
    if (p.blink) {
      for (let x = ex - (big ? 1 : 0); x <= ex + 1; x++) put(c, x, ey + 1, "m");
      continue;
    }
    for (let y = ey; y <= ey + 2; y++) for (let x = ex; x <= ex + (big ? 1 : 0); x++) put(c, x, y, "n");
    put(c, ex, ey, "x");
  }
  // The eyeshade: a green see-through visor on his brow over his eyes, its band round his head.
  for (let x = hx - 11; x <= hx + 5; x++) {
    const y = Math.round(hy - 6 - 1.2 * Math.sin(((x - hx + 11) / 16) * Math.PI));
    put(c, x, y, "b");
  }
  for (let x = hx + 3; x <= hx + 13; x++) {
    const y0 = Math.round(hy - 8 + (x - hx - 3) * 0.25);
    for (let y = y0; y <= y0 + 2; y++) put(c, x, y, y === y0 + 2 || x === hx + 13 ? "V" : y === y0 ? "b" : "v");
  }
  // His near arm: resting on the counter's edge before him (as he stands), or raised in a wave.
  const w = p.wave ?? 0;
  const ax = FX + 10;
  const ay = by - 2;
  const px = ax + 5 + w * 1;
  const py = ay + 9 - w * 20;
  for (let t = 0; t <= 1; t += 0.1) oval(c, ax + (px - ax) * t, ay + (py - ay) * t, 3.6, 3.6, (u) => (u < 0 ? "w" : "s"), 0.3, 31);
  // His paw: a round, its pads' shade on its underside.
  oval(c, px, py, 4, 3.4, (u, v) => (v > 0.4 ? "S" : u + v < -0.2 ? "W" : "w"), 0.3, 32);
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

/** A breath: in (up a pixel), held, out. */
const idle: Anim = lazyAnim(() => ({
  loop: true,
  frames: [
    fr(500, {}),
    fr(300, { bob: -1 }),
    fr(400, { bob: -1 }),
    fr(300, {}),
    fr(120, { blink: true }),
    fr(500, {}),
    fr(160, { lift: 1 }),
    fr(110, { lift: 1, sniff: true }),
    fr(110, { lift: 1 }),
    fr(110, { lift: 1, sniff: true }),
    fr(260, {}),
    fr(300, { bob: -1 }),
    fr(140, { bob: -1, flick: true }),
    fr(300, { bob: -1 }),
    fr(400, {}),
  ],
}));
const walk: Anim = lazyAnim(() => ({
  loop: true,
  frames: [fr(120, { feet: [-2, 2] }, { cue: "step" }), fr(120, { bob: 1 }), fr(120, { feet: [2, -2] }, { cue: "step" }), fr(120, { bob: 1 })],
}));
const sit: Anim = lazyAnim(() => ({ loop: true, frames: [fr(900, { bob: 4 }), fr(140, { bob: 4, blink: true })] }));
const wave: Anim = lazyAnim(() => ({
  loop: false,
  frames: [fr(120, { wave: 0.4 }), fr(140, { wave: 1 }), fr(140, { wave: 0.8 }), fr(140, { wave: 1 }), fr(160, { wave: 0.4 }), fr(200, {})],
}));

export const sidekickPawnKeeper: Character = {
  id: "sidekick-pawn-keeper",
  name: "The town shop's polar bear",
  w: W,
  h: H,
  foot: [FX, FY],
  palette: PALETTE,
  halo: "#1d2633",
  parts,
  anims: { idle, walk, sit, wave },
};
