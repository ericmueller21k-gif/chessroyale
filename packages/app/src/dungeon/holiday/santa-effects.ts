/**
 * Santa's hit on a king's square (his attack on a king: santa-kit.ts, components/KingAttack.tsx), his own effect in his own colors
 * (Eric, Nov 11: an attack shows its own effects, never another boss's):
 *
 * - `giftHit`: a present from his bag bursting open on the king, its green paper torn, its gold ribbon flying, a white glint.
 *
 * It has `hitH<L|R>` (at the king's head) and `hitL<L|R>` (lower), three steps and then empty, about 200 ms (effects/common.ts
 * `hitAnims`). Nothing is drawn until an animation of it is first read, and then it's kept.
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

// (It lands a little to the side it came from, the king's near side: x 13 of the square's 32, mirrored for the right.)
const AT = 13;

/** The present: whole for a blink with a glint on it, then torn open (paper out, ribbon further), then scraps falling. */
function giftBurst(y: number, step: 0 | 1 | 2): Speck[] {
  if (step === 0) return [...sparkle(AT, y, "x", "G"), [AT - 2, y - 1, "V"], [AT + 2, y - 1, "v"], [AT - 2, y + 1, "v"], [AT + 2, y + 1, "y"], [AT, y - 2, "g"], [AT, y + 2, "g"]];
  if (step === 1) return [...ring(AT, y, 4, 8, (i) => (i % 2 ? "v" : "V"), 0.2), ...ring(AT, y, 6, 6, (i) => (i % 2 ? "g" : "G"), 0.7), [AT, y, "x"]];
  return [...ring(AT, y + 2, 7, 8, (i) => (i % 2 ? null : i % 4 ? "y" : "v"), 0.2), [AT + 4, y + 6, "g"], [AT - 5, y + 5, "v"], [AT + 1, y + 7, "G"]];
}

/** The present's green paper (lit, paper, its shade), its ribbon's gold (lit, gold) and a white glint. */
export const GIFT_HIT: Character = {
  id: "santa-gift-hit",
  name: "A present from Santa's bag bursting open on a king",
  w: SQUARE,
  h: SQUARE,
  foot: [16, 31],
  palette: { V: "#7fd79b", v: "#3fae6a", y: "#267a48", G: "#ffe9a0", g: "#f7c945", x: "#ffffff" },
  parts: {},
  anims: { ...hitAnims([["H", 11]], giftBurst), ...hitAnims([["L", 19]], giftBurst) },
};

/** His i-th present on the king's square (at its head, then lower, in turn), from his side. */
export const giftItem = (square: string, i: number, from: "L" | "R", since: number): SquareItem => ({ square, name: "giftHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since });
