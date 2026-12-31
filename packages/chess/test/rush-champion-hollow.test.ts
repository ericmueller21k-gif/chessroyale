import { describe, expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { later, put, ready, standing } from "./rush-champs.ts";

const wears = (u: { on: { effect: string }[] }): string[] => u.on.map((s) => s.effect);
const SIDES: Side[] = [0, 1];
const other = (side: Side): Side => (1 - side) as Side;

describe("Hollow", () => {
  it("drains wind from the piece nearest him, and from none that's far away", () => {
    for (const side of SIDES) {
      const b = ready([], []);
      const c = standing(b, side, "hollow", 0);
      const [near, far] = [put(b, other(side), "king", 2, 4500), put(b, other(side), "king", 7, 1500)];
      const part = (u: typeof near): number => u.wind / u.maxWind;
      c.next = 1;
      const was = [part(near), part(far)];
      later(b, 2);
      expect(was[0]! - part(near)).toBeGreaterThan(0.14);
      expect(was[1]! - part(far)).toBeLessThan(0.05);
    }
  });
  it("puts the lights out: each of their pieces loses a third of its wind, and his own none", () => {
    for (const side of SIDES) {
      const b = ready([], []);
      const c = standing(b, side, "hollow");
      const us = [put(b, other(side), "king", 0, 1000), put(b, other(side), "king", 6, 4000)];
      const mine = put(b, side, "king", 7, 3000);
      c.ult = championDef("hollow").ult.fills;
      const all = [...us, mine];
      const was = all.map((u) => u.wind / u.maxWind);
      const ev = later(b, 12);
      expect(ev).toContainEqual(expect.objectContaining({ e: "part", look: "dark" }));
      const lost = all.map((u, i) => was[i]! - u.wind / u.maxWind);
      expect(lost[0]).toBeGreaterThan(0.33);
      expect(lost[1]).toBeGreaterThan(0.33);
      expect(lost[2]).toBeLessThan(0.15);
    }
  });
});
