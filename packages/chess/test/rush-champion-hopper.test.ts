import { expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { HOW, later, LENGTH, put, ready, standing, up } from "./rush-champs.ts";

/** Chub & Chirp: the leapfrog, and the carrots. */

const sides = [0, 1] as const;

it.each(sides)("they hop onto the piece nearest them and knock it back a square, for side %i", (side) => {
  const b = ready([]);
  const c = standing(b, side, "hopper");
  const near = put(b, (1 - side) as Side, "pawn", 4, LENGTH - 4500);
  const far = put(b, (1 - side) as Side, "pawn", 6, LENGTH - 4500);
  c.next = 1;
  const from = up(side, near.y);
  const at = { x: c.x, y: c.y };
  later(b, 11);
  expect(up(side, near.y)).toBeGreaterThan(from + 700);
  expect(up(side, far.y)).toBeLessThan(from);
  // The leap is only seen: by the rules they come no nearer, and only walk their own steps into a comer's way.
  expect(c.y).toBe(at.y);
  expect(Math.abs(c.x - at.x)).toBeLessThanOrEqual(11 * HOW.speed);
});

it.each(sides)("a carrot winds up the first piece of yours that walks over it and is gone, for side %i", (side) => {
  const b = ready([]);
  const c = standing(b, side, "hopper");
  put(b, side, "pawn", 7, 500);
  c.ult = championDef("hopper").ult.fills;
  later(b, HOW.windup + 2);
  expect(b.fields).toHaveLength(3);
  const carrot = b.fields[0]!;
  const file = Math.floor(carrot.x / 1000);
  const theirs = put(b, (1 - side) as Side, "pawn", file, LENGTH - up(side, carrot.y));
  theirs.wind = Math.round(theirs.maxWind * 0.3);
  later(b, 1);
  expect(theirs.wind).toBeLessThan(theirs.maxWind * 0.31);
  b.units = b.units.filter((u) => u !== theirs);
  const mine = put(b, side, "pawn", file, up(side, carrot.y));
  mine.wind = Math.round(mine.maxWind * 0.3);
  later(b, 2);
  expect(mine.wind).toBeGreaterThan(mine.maxWind * 0.95);
  expect(b.fields.some((f) => f.id === carrot.id)).toBe(false);
});
