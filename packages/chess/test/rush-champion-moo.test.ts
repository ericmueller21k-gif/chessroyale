import { describe, expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { later, put, ready, standing } from "./rush-champs.ts";

const wears = (u: { on: { effect: string }[] }): string[] => u.on.map((s) => s.effect);
const SIDES: Side[] = [0, 1];
const other = (side: Side): Side => (1 - side) as Side;

describe("Moo & Moon", () => {
  it("stuns one piece with a moonbeam", () => {
    for (const side of SIDES) {
      const b = ready([], []);
      const c = standing(b, side, "moo");
      const u = put(b, other(side), "queen", 6, 4500);
      const { hp } = u;
      c.next = 1;
      later(b, 2);
      expect([wears(u), u.hp]).toEqual([["frozen"], hp]);
    }
  });
  it("sends down five beams one after another, on more than one piece, and each one hurts", () => {
    for (const side of SIDES) {
      const b = ready([], []);
      const c = standing(b, side, "moo");
      const us = [0, 1, 5, 6, 7].map((file) => put(b, other(side), "king", file, 4300));
      const was = us.map((u) => u.hp);
      c.ult = championDef("moo").ult.fills;
      const beams = later(b, 50).flatMap((e) => (e.e === "part" && e.look === "fullmoon" ? [e.units] : []));
      expect(beams.map((units) => units.length)).toEqual([1, 1, 1, 1, 1]);
      const hit = us.filter((u) => beams.flat().includes(u.id));
      expect(hit.length).toBeGreaterThan(2);
      us.forEach((u, i) => (hit.includes(u) ? expect(u.hp).toBeLessThan(was[i]!) : expect(u.hp).toBe(was[i])));
    }
  });
});
