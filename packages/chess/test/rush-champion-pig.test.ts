import { expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { HOW, later, LENGTH, put, ready, standing, up } from "./rush-champs.ts";

/** Wrangler: his lasso, and the Showdown. */

const { ult } = championDef("pig");
const sides = [0, 1] as const;

it.each(sides)("the lasso drags the piece nearest your edge back 2 squares, for side %i", (side) => {
  const b = ready([]);
  const c = standing(b, side, "pig");
  const near = put(b, (1 - side) as Side, "pawn", 7, LENGTH - 2500);
  const other = put(b, (1 - side) as Side, "pawn", 6, LENGTH - 4500);
  c.next = 1;
  const from = up(side, near.y);
  later(b, 22);
  expect(up(side, near.y)).toBeGreaterThan(from + 1700);
  expect(up(side, other.y)).toBeLessThan(4500);
});

it("the Showdown is with the strongest piece in your half, and he wins 9 times out of 10", () => {
  let won = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const side = (seed % 2) as Side;
    const b = ready([], [], seed);
    const c = standing(b, side, "pig", 0);
    const rook = put(b, (1 - side) as Side, "rook", 4, LENGTH - 3000);
    const pawn = put(b, (1 - side) as Side, "pawn", 6, LENGTH - 2000);
    const queen = put(b, (1 - side) as Side, "queen", 7, LENGTH - 6500);
    c.ult = ult.fills;
    const ev = later(b, HOW.windup + 1).filter((e) => e.e === "part" && e.look === "showdown");
    expect(ev).toHaveLength(1);
    const left = b.units.map((u) => u.id);
    expect(left).toContain(pawn.id);
    expect(left).toContain(queen.id);
    if (!left.includes(rook.id)) won++;
  }
  expect(won / 300).toBeGreaterThan(0.84);
  expect(won / 300).toBeLessThan(0.96);
});
