import { expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { HOW, later, LENGTH, put, ready, standing, up } from "./rush-champs.ts";

/** Dash: the slap that takes a little wind, and the scramble. */

const { ult } = championDef("dash");
const sides = [0, 1] as const;

it.each(sides)("slaps wind out of the piece nearest him and no other, for side %i", (side) => {
  const b = ready([]);
  const c = standing(b, side, "dash");
  const near = put(b, (1 - side) as Side, "rook", 4, LENGTH - 4500);
  const far = put(b, (1 - side) as Side, "rook", 7, LENGTH - 6000);
  c.next = 1;
  const was = near.wind;
  const ev = later(b, 2);
  expect(ev).toContainEqual(expect.objectContaining({ e: "part", look: "slap", units: [near.id] }));
  // (Both walked as long, so what's left of the difference is the slap.)
  expect(was - near.wind).toBeGreaterThan(near.maxWind * 0.07);
  expect(far.wind).toBeGreaterThan(near.wind);
});

it.each(sides)("the scramble has every piece of yours walk half again as fast, and theirs as before, for side %i", (side) => {
  const walked = (scramble: boolean): [number, number] => {
    const b = ready([]);
    const c = standing(b, side, "dash", 0);
    const mine = put(b, side, "pawn", 7, 1000);
    const theirs = put(b, (1 - side) as Side, "pawn", 5, 1000);
    if (scramble) c.ult = ult.fills;
    later(b, HOW.windup + 4);
    if (scramble) expect(mine.on).toEqual([expect.objectContaining({ effect: "hasted", by: "dash" })]);
    const from = [mine.y, theirs.y] as const;
    later(b, 30);
    return [Math.abs(mine.y - from[0]), Math.abs(theirs.y - from[1])];
  };
  const [plain, fast] = [walked(false), walked(true)];
  expect(fast[0] / plain[0]).toBeCloseTo(1.5, 1);
  expect(fast[1]).toBe(plain[1]);
});
