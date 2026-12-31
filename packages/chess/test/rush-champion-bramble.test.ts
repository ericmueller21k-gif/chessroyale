import { expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { HOW, later, LENGTH, put, ready, standing, up } from "./rush-champs.ts";

/** Bramble: the bubble that carries a piece back, and the honeycomb. */

const sides = [0, 1] as const;

it.each(sides)("a bubble carries the piece nearest your edge back 2 squares, out of everyone's reach, for side %i", (side) => {
  const b = ready([]);
  const c = standing(b, side, "bramble");
  const near = put(b, (1 - side) as Side, "pawn", 7, LENGTH - 2500);
  const other = put(b, (1 - side) as Side, "pawn", 6, LENGTH - 4500);
  c.next = 1;
  later(b, 2);
  expect(near.on.map((s) => s.effect)).toContain("lifted");
  expect(other.on).toEqual([]);
  const from = up(side, near.y);
  later(b, 16);
  expect(up(side, near.y)).toBeGreaterThan(from + 1400);
  later(b, 10);
  expect(near.on).toEqual([]);
  expect(up(side, near.y)).toBeLessThanOrEqual(from + 2000);
});

it.each(sides)("the honeycomb is 6 cells on ranks 3 and 4, and a cell is used up by the first piece of theirs in it, for side %i", (side) => {
  const b = ready([]);
  const c = standing(b, side, "bramble", 0);
  put(b, (1 - side) as Side, "pawn", 7, LENGTH - 7500);
  c.ult = championDef("bramble").ult.fills;
  later(b, HOW.windup + 2);
  expect(b.fields).toHaveLength(6);
  for (const f of b.fields) expect([2500, 3500]).toContain(up(side, f.y));
  const cell = b.fields[0]!;
  const at = up(side, cell.y);
  const file = Math.floor(cell.x / 1000);
  const own = put(b, side, "pawn", file, at);
  later(b, 1);
  expect(own.on).toEqual([]);
  b.units = b.units.filter((u) => u !== own);
  const caught = put(b, (1 - side) as Side, "pawn", file, LENGTH - at);
  later(b, 1);
  expect(caught.on).toEqual([expect.objectContaining({ effect: "stuck", by: "bramble" })]);
  later(b, 1);
  expect(b.fields.some((f) => f.id === cell.id)).toBe(false);
  const held = caught.y;
  later(b, 60);
  expect(caught.y).toBe(held);
});
