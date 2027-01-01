import { describe, expect, it } from "vitest";
import { createTown, onShop, stoolAt, walkable } from "../src/town/world.ts";

/** A friend's Visit (Jan 1): you come into the town beside them, turned to them. */
describe("the town opened beside a friend", () => {
  it("puts you on free ground next to them, never on a stool or the shop's ground, wherever they stand", () => {
    for (let c = 0; c < 54; c++)
      for (let r = 0; r < 54; r++) {
        if (!walkable(c, r)) continue;
        const { you } = createTown(0, undefined, null, 0, { c, r, facing: 1, view: 0, beside: true });
        const at = you.walker.here();
        const apart = (a: number, b: number) => Math.min((a - b + 54) % 54, (b - a + 54) % 54);
        expect(walkable(at.c, at.r)).toBe(true);
        expect(Math.max(apart(at.c, c), apart(at.r, r))).toBeLessThanOrEqual(1);
        if (at.c !== c || at.r !== r) expect(stoolAt(at.c, at.r) || onShop(at.c, at.r)).toBeFalsy();
      }
  });

  it("turns you to them", () => {
    const { you } = createTown(0, undefined, null, 0, { c: 22, r: 36, facing: 1, view: 0, beside: true });
    expect(you.walker.here()).toEqual({ c: 21, r: 36 });
    expect(you.walker.facing).toBe(1);
  });
});
