import { describe, expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { later, put, ready, standing } from "./rush-champs.ts";

const wears = (u: { on: { effect: string }[] }): string[] => u.on.map((s) => s.effect);
const SIDES: Side[] = [0, 1];
const other = (side: Side): Side => (1 - side) as Side;

describe("Ginger", () => {
  it("freezes the piece nearest his edge with a snowball, for a second", () => {
    for (const side of SIDES) {
      const b = ready([], []);
      const c = standing(b, side, "gingerbread");
      const [near, far] = [put(b, other(side), "queen", 1, 4500), put(b, other(side), "queen", 6, 3500)];
      c.next = 1;
      later(b, 2);
      expect([wears(near), wears(far)]).toEqual([["frozen"], []]);
      later(b, 20);
      expect(wears(near)).toEqual([]);
    }
  });
  it("freezes all that are in his half with the blizzard, and waits while nobody is", () => {
    for (const side of SIDES) {
      const b = ready([], []);
      const c = standing(b, side, "gingerbread");
      const out = put(b, other(side), "king", 6, 1000);
      c.ult = championDef("gingerbread").ult.fills;
      expect(later(b, 10).some((e) => e.e === "ult")).toBe(false);
      const inside = [put(b, other(side), "king", 0, 4600), put(b, other(side), "king", 7, 5000)];
      later(b, 14);
      expect(inside.map(wears)).toEqual([["frozen"], ["frozen"]]);
      expect(wears(out)).toEqual([]);
    }
  });
});
