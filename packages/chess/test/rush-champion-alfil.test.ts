import { expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { HOW, later, LENGTH, put, ready, standing, up } from "./rush-champs.ts";

/** Alfil: his tusks, and the Mammoth Slam. */

const sides = [0, 1] as const;
const slam = championDef("alfil").ult.parts[0]!;
const stuns = slam.do === "touch" ? Math.max(...slam.each.map((e) => (e.do === "status" ? e.steps : 0))) : 0;

it.each(sides)("his tusks shove back a piece that's at him, and leave one that isn't, for side %i", (side) => {
  const b = ready([]);
  const c = standing(b, side, "alfil");
  c.next = 1;
  const far = put(b, (1 - side) as Side, "rook", 7, LENGTH - 4500);
  later(b, 3);
  expect(far.hp).toBe(far.maxHp);
  const near = put(b, (1 - side) as Side, "rook", 4, LENGTH - up(side, c.y));
  const from = up(side, near.y);
  later(b, 12);
  expect(up(side, near.y)).toBeGreaterThan(from + 700);
  expect(near.hp).toBeLessThan(near.maxHp);
  expect(far.hp).toBe(far.maxHp);
});

it.each(sides)("the slam throws back and stuns every piece of theirs in your half and none past it, for side %i", (side) => {
  const b = ready([]);
  const c = standing(b, side, "alfil");
  const here = [0, 5, 7].map((file) => put(b, (1 - side) as Side, "rook", file, LENGTH - 3000));
  const past = put(b, (1 - side) as Side, "rook", 1, LENGTH - 6500);
  const mine = put(b, side, "rook", 6, 1000);
  c.ult = championDef("alfil").ult.fills;
  later(b, HOW.windup + 1);
  for (const u of here) expect(u.on.map((s) => s.effect)).toEqual(expect.arrayContaining(["shoved", "frozen"]));
  expect(past.on).toEqual([]);
  expect(mine.on).toEqual([]);
  const from = here.map((u) => up(side, u.y));
  later(b, 19);
  here.forEach((u, i) => expect(up(side, u.y)).toBeGreaterThan(from[i]! + 1500));
  later(b, stuns - 15);
  for (const u of here) expect(u.on).toEqual([]);
});
