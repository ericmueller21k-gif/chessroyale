import { expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { HOW, later, LENGTH, put, ready, standing, up } from "./rush-champs.ts";

/** Boingo: the pie that sticks one piece, and the Funhouse. */

const sides = [0, 1] as const;

it.each(sides)("a pie sticks the piece nearest your edge where it is, then it walks on, for side %i", (side) => {
  const b = ready([]);
  const c = standing(b, side, "clown");
  const them = (1 - side) as Side;
  const near = put(b, them, "pawn", 7, LENGTH - 3500);
  const other = put(b, them, "pawn", 6, LENGTH - 4500);
  c.next = 1;
  later(b, 2);
  expect(near.on).toEqual([expect.objectContaining({ effect: "stuck", by: "clown" })]);
  expect(other.on).toEqual([]);
  const at = near.y;
  later(b, 15);
  expect(near.y).toBe(at);
  later(b, 15);
  expect(up(side, near.y)).toBeLessThan(up(side, at));
});

it.each(sides)("the Funhouse turns every piece on the 3 busiest files, past the middle too, and no other, for side %i", (side) => {
  const b = ready([]);
  const c = standing(b, side, "clown", 7);
  const them = (1 - side) as Side;
  const turned = [1, 2, 3].map((file) => put(b, them, "pawn", file, LENGTH - 3000 - file * 200));
  const left = put(b, them, "pawn", 6, LENGTH - 3000);
  const past = put(b, them, "pawn", 2, LENGTH - 5500);
  const own = put(b, side, "pawn", 2, 1000);
  const way = left.dir;
  c.ult = championDef("clown").ult.fills;
  later(b, HOW.windup + 2);
  expect(turned.map((u) => u.dir)).toEqual([-way, -way, -way]);
  expect(left.dir).toBe(way);
  expect(past.dir).toBe(-way);
  expect(own.dir).toBe(-way);
});
