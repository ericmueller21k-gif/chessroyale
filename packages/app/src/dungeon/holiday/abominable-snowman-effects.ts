/**
 * The Abominable Snowman's hit on a king's square (his attack on a king: abominable-snowman-attack.ts, components/KingAttack.tsx),
 * his own small effect, as each minion has one (dungeon/holiday/effects.ts; Eric, Nov 11: an attack shows its own effects, never
 * another boss's):
 *
 * - `thumpHit`: powder snow knocked up by his fist, with a spark or two in his lights' colors. The little snowman's is a snowball
 *   bursting: this one is flatter and wider, and only his has the lights.
 *
 * It has `hitH<L|R>` (at the king's head) and `hitL<L|R>` (lower), three steps and then empty, about 200 ms (effects/common.ts
 * `hitAnims`). Nothing is drawn until an animation of it is first read, and then it's kept. This file loads none of his art, so
 * the board's effects (characters/effects.ts) stay as light as they were.
 */
import { hitAnims, SQUARE } from "../../characters/effects/common.ts";
import type { SquareItem } from "../../characters/power-art.ts";
import type { Character, Speck } from "../../characters/sprite.ts";

// (It lands a little to the side he came from, the king's near side: x 13 of the square's 32, mirrored for the right.)
const AT = 13;
const BULBS = ["1", "2", "3", "4"] as const;

/** Points round (x, y): `n` of them, `rx` out and `ry` up and down. */
const ring = (x: number, y: number, rx: number, ry: number, n: number, key: (i: number) => string | null, turn = 0): Speck[] => {
  const out: Speck[] = [];
  for (let i = 0; i < n; i++) {
    const k = key(i);
    if (!k) continue;
    const t = (i / n) * Math.PI * 2 + turn;
    out.push([Math.round(x + Math.cos(t) * rx), Math.round(y + Math.sin(t) * ry), k]);
  }
  return out;
};

function thump(y: number, step: 0 | 1 | 2): Speck[] {
  // The blow: a flat white burst with a blue rim under it (so it shows on a light square), a bulb's spark at its middle.
  if (step === 0)
    return [
      ...ring(AT, y, 3, 2, 10, (i) => (i < 5 ? "b" : "s")),
      [AT - 2, y, "W"], [AT - 1, y, "W"], [AT + 1, y, "W"], [AT + 2, y, "W"], [AT, y - 1, "W"], [AT - 1, y - 1, "w"], [AT + 1, y - 1, "w"], [AT, y + 1, "w"],
      [AT, y, "2"],
    ];
  // Powder thrown out to the sides, wider than it is tall: a white middle, a blue edge, four sparks in his lights' colors past it.
  if (step === 1)
    return [
      ...ring(AT, y, 7, 4, 16, (i) => (i % 2 ? "b" : "s")),
      ...ring(AT, y, 5, 3, 12, (i) => (i % 3 === 2 ? "s" : "W"), 0.2),
      ...ring(AT, y, 2, 1, 6, () => "w"),
      ...ring(AT, y - 1, 10, 6, 4, (i) => BULBS[i]!, 0.6),
      [AT, y, "W"],
    ];
  // It settles: a wide, thin ring drifting down, two sparks going out.
  return [...ring(AT, y + 2, 9, 4, 14, (i) => (i % 2 ? "b" : i % 4 ? "s" : "W"), 0.3), ...ring(AT, y + 1, 5, 2, 6, (i) => (i % 2 ? "s" : null)), [AT - 7, y - 4, "1"], [AT + 8, y - 3, "4"], [AT + 3, y + 7, "b"], [AT - 4, y + 6, "s"]];
}

/** A thump of his fist on a king: his fur's snow (lit, white, its blue shade, a deeper blue so it shows on a light square) and his four bulbs. */
export const THUMP_HIT: Character = {
  id: "minion-thump-hit",
  name: "A thump of the Abominable Snowman's fist on a king",
  w: SQUARE,
  h: SQUARE,
  foot: [16, 31],
  // (His own colors, written out so the board's effects never load his art: dungeon-snowman.test.ts keeps them his palette's.)
  palette: { W: "#ffffff", w: "#eef4fb", s: "#cfdcee", b: "#7f9cc8", "1": "#ff5a4f", "2": "#ffd23f", "3": "#4fd06a", "4": "#4fa8ff" },
  parts: {},
  anims: { ...hitAnims([["H", 11]], thump), ...hitAnims([["L", 19]], thump) },
};

/** His i-th thump on the king's square (at its head, then lower, in turn), from his side. */
export const thumpItem = (square: string, i: number, from: "L" | "R", since: number): SquareItem => ({ square, name: "thumpHit", anim: `hit${i % 2 ? "L" : "H"}${from}`, since });
