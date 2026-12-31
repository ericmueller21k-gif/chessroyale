import { expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { HOW, later, LENGTH, put, ready, standing, up } from "./rush-champs.ts";

/** Puddles: the seed that grabs whoever steps on it, and the watering that turns his seeds into pawns. */

const sides = [0, 1] as const;
const seeds = championDef("gardener").passive.parts[0]!;
if (seeds.do !== "field" || seeds.each?.[0]?.do !== "status") throw new Error("not a seed that holds any more");
const holds = seeds.each[0].steps;

it.each(sides)("a seed grabs the first piece of theirs to step on it and lets it go again, for side %i", (side) => {
  const b = ready([]);
  const c = standing(b, side, "gardener", 0);
  put(b, (1 - side) as Side, "pawn", 7, LENGTH - 7500);
  c.next = 1;
  later(b, 2);
  expect(b.fields).toHaveLength(1);
  const seed = b.fields[0]!;
  const pawn = put(b, (1 - side) as Side, "pawn", Math.floor(seed.x / 1000), LENGTH - up(side, seed.y));
  later(b, 2);
  expect(pawn.on).toEqual([expect.objectContaining({ effect: "stuck", by: "gardener" })]);
  expect(b.fields).toHaveLength(0);
  const at = pawn.y;
  later(b, holds - 10);
  expect(pawn.y).toBe(at);
  later(b, 25);
  expect(up(side, pawn.y)).toBeLessThan(up(side, at));
});

it.each(sides)("the watering grows 3 pawns of yours, the first where his seed was, for side %i", (side) => {
  const b = ready([]);
  const c = standing(b, side, "gardener");
  put(b, (1 - side) as Side, "pawn", 7, LENGTH - 7500);
  c.next = 1;
  later(b, 2);
  c.next = 99999;
  const seed = { ...b.fields[0]! };
  const before = new Set(b.units.map((u) => u.id));
  c.ult = championDef("gardener").ult.fills;
  let grown = b.units.slice(0, 0);
  for (let i = 0; i < HOW.windup + 2 && !grown.length; i++) later(b, 1), (grown = b.units.filter((u) => !before.has(u.id)));
  expect(grown.map((u) => [u.kind, u.side])).toEqual([["pawn", side], ["pawn", side], ["pawn", side]]);
  expect(grown.some((u) => Math.abs(u.x - seed.x) < 200 && Math.abs(u.y - seed.y) < 200)).toBe(true);
  expect(b.fields).toHaveLength(0);
});
