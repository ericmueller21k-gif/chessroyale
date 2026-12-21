/**
 * The holiday dungeon's minions' hits on a king's square (their attack on a king: dungeon/holiday/kits.ts, components/KingAttack.tsx),
 * one small effect each, in each minion's own colors (Eric, Nov 11: an attack shows its own effects, never another boss's):
 *
 * - `snowHit`: the little snowman's snowball bursting, a white puff and flakes drifting down.
 * - `crumbHit`: the gingerbread man's tag, a burst of cookie crumbs and icing.
 * - `hoofHit`: the little reindeer's butt or stamp, a gold spark like his bell's.
 * - `bigSnowHit`: the Abominable Snowman's big snowball bursting (Dec 21), the little snowman's puff drawn wider, with clumps of it.
 *
 * Each has `hitH<L|R>` (at the king's head) and `hitL<L|R>` (lower), three steps and then empty, about 200 ms (effects/common.ts
 * `hitAnims`). Nothing is drawn until an animation of one is first read, and then it's kept.
 */
import { hitAnims, sparkle, SQUARE } from "../../characters/effects/common.ts";
import type { SquareItem } from "../../characters/power-art.ts";
import type { Character, Speck } from "../../characters/sprite.ts";

/** Points round (x, y): `n` of them, `r` out, flattened a little as the board's effects are. */
const ring = (x: number, y: number, r: number, n: number, key: (i: number) => string | null, turn = 0): Speck[] => {
  const out: Speck[] = [];
  for (let i = 0; i < n; i++) {
    const k = key(i);
    if (!k) continue;
    const a = (i / n) * Math.PI * 2 + turn;
    out.push([Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.75), k]);
  }
  return out;
};

// (Each lands a little to the side it came from, the king's near side: x 13 of the square's 32, mirrored for the right.)
const AT = 13;

function snowPuff(y: number, step: 0 | 1 | 2): Speck[] {
  if (step === 0) return [...ring(AT, y, 2, 8, (i) => (i % 2 ? "w" : "W")), [AT, y, "W"], [AT + 1, y, "W"], [AT, y + 1, "w"], [AT - 3, y - 1, "b"]];
  if (step === 1) return [...ring(AT, y, 4, 10, (i) => (i % 3 === 2 ? "b" : "W")), ...ring(AT, y, 2, 6, () => "w", 0.5), [AT + 6, y - 4, "W"], [AT - 5, y - 5, "s"]];
  return [...ring(AT, y + 1, 6, 10, (i) => (i % 2 ? null : i % 4 ? "s" : "W"), 0.3), [AT + 2, y + 5, "b"], [AT - 3, y + 6, "s"], [AT + 7, y + 3, "W"]];
}

function bigSnowPuff(y: number, step: 0 | 1 | 2): Speck[] {
  if (step === 0) return [...ring(AT, y, 3, 10, (i) => (i % 2 ? "w" : "W")), ...ring(AT, y, 1, 6, () => "W"), [AT, y, "W"], [AT - 4, y - 2, "b"]];
  if (step === 1) return [...ring(AT, y, 6, 14, (i) => (i % 3 === 2 ? "b" : "W")), ...ring(AT, y, 3, 8, (i) => (i % 2 ? "s" : "w"), 0.4), [AT + 8, y - 5, "W"], [AT - 7, y - 6, "s"], [AT + 1, y - 7, "W"]];
  return [...ring(AT, y + 2, 8, 14, (i) => (i % 2 ? null : i % 4 ? "s" : "W"), 0.3), ...ring(AT, y + 4, 4, 6, (i) => (i % 2 ? "b" : null), 0.8), [AT + 3, y + 7, "b"], [AT - 4, y + 8, "s"]];
}

function crumbBurst(y: number, step: 0 | 1 | 2): Speck[] {
  if (step === 0) return [...sparkle(AT, y, "i", "I"), [AT + 2, y - 1, "g"], [AT - 2, y + 1, "d"]];
  if (step === 1) return [...ring(AT, y, 4, 8, (i) => (i % 2 ? "d" : "g"), 0.2), ...ring(AT, y, 6, 6, (i) => (i % 2 ? "i" : "D"), 0.7), [AT, y, "i"]];
  return [...ring(AT, y + 2, 7, 8, (i) => (i % 2 ? null : i % 4 ? "D" : "g"), 0.2), [AT + 4, y + 6, "d"], [AT - 5, y + 5, "g"], [AT + 1, y + 7, "i"]];
}

function hoofSpark(y: number, step: 0 | 1 | 2): Speck[] {
  if (step === 0) return [...sparkle(AT, y, "x", "y", true)];
  if (step === 1) return [...sparkle(AT, y, "y", "o"), ...ring(AT, y, 5, 8, (i) => (i % 2 ? "o" : "y"), 0.4), [AT + 3, y - 3, "x"]];
  return [...ring(AT, y, 7, 8, (i) => (i % 2 ? "O" : null), 0.4), ...ring(AT, y, 4, 4, () => "o", 0.1)];
}

const hit = (id: string, name: string, palette: Record<string, string>, specks: (y: number, step: 0 | 1 | 2) => Speck[]): Character => ({
  id,
  name,
  w: SQUARE,
  h: SQUARE,
  foot: [16, 31],
  palette,
  parts: {},
  anims: { ...hitAnims([["H", 11]], specks), ...hitAnims([["L", 19]], specks) },
});

/** Snow: lit, white, its blue shade; a deeper winter blue so a flake shows on a light square. */
export const SNOW_HIT: Character = hit("minion-snow-hit", "A snowball of the little snowman's bursting on a king", { W: "#ffffff", w: "#eef4fb", s: "#cfdcee", b: "#7f9cc8" }, snowPuff);
/** His snow (his fur's whites and blue shade), and his outline's winter blue for a flake on a light square. */
export const BIG_SNOW_HIT: Character = hit("abominable-snow-hit", "A big snowball of the Abominable Snowman's bursting on a king", { W: "#ffffff", w: "#eef4fb", s: "#cfdcee", b: "#27324a" }, bigSnowPuff);
/** The cookie's bake (lit, baked, its shades) and his icing. */
export const CRUMB_HIT: Character = hit("minion-crumb-hit", "A tag of the gingerbread man's on a king", { g: "#d08a4a", d: "#b5702f", D: "#7a4219", i: "#fff6e6", I: "#e6d2b8" }, crumbBurst);
/** His bell's gold: white-hot, bright, gold, its shade. */
export const HOOF_HIT: Character = hit("minion-hoof-hit", "A butt or a stamp of the little reindeer's on a king", { x: "#ffffff", y: "#ffe9a0", o: "#f2c75a", O: "#b98a2e" }, hoofSpark);

const item = (name: "snowHit" | "crumbHit" | "hoofHit" | "bigSnowHit") => (square: string, i: number, from: "L" | "R", since: number): SquareItem => ({ square, name, anim: `hit${i % 2 ? "L" : "H"}${from}`, since });
/** The little snowman's i-th snowball on the king's square (at its head, then lower, in turn), from his side. */
export const snowItem = item("snowHit");
/** The gingerbread man's i-th tag on the king's square (high, then low, in turn), from his side. */
export const crumbItem = item("crumbHit");
/** The little reindeer's i-th hit on the king's square (his butt, then his stamp, in turn), from his side. */
export const hoofItem = item("hoofHit");
/** The Abominable Snowman's i-th big snowball on the king's square (at its head, then lower, in turn), from his side. */
export const bigSnowItem = item("bigSnowHit");
