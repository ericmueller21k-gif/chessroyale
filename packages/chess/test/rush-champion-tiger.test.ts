import { describe, expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { later, put, ready, standing } from "./rush-champs.ts";

const wears = (u: { on: { effect: string }[] }): string[] => u.on.map((s) => s.effect);
const SIDES: Side[] = [0, 1];
const other = (side: Side): Side => (1 - side) as Side;

describe("Babur", () => {
  it("sends up a balloon that pops with nothing in it, or a pawn or a knight of his side", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) {
      const side = (seed % 2) as Side;
      const b = ready([], [], seed);
      const c = standing(b, side, "tiger");
      c.next = 1;
      later(b, 3);
      const balloon = b.fields.find((f) => f.look === "balloon")!;
      const ev = later(b, balloon.left + 1);
      expect(ev).toContainEqual(expect.objectContaining({ e: "fieldGone", look: "balloon", why: "time" }));
      expect(b.units.length).toBeLessThanOrEqual(1);
      for (const u of b.units) expect([u.side, Math.abs(u.x - balloon.x)]).toEqual([side, 0]);
      seen.add(b.units[0]?.kind ?? "nothing");
    }
    expect([...seen].sort()).toEqual(["knight", "nothing", "pawn"]);
  });
  it("puts a burning hoop round each of the two pieces nearest his edge: they stay in it and burn, and walk on once it's out", () => {
    for (const side of SIDES) {
      const b = ready([], []);
      const c = standing(b, side, "tiger");
      const us = [put(b, other(side), "king", 0, 4600), put(b, other(side), "king", 7, 4400)];
      const far = put(b, other(side), "king", 5, 1000);
      const was = us.map((u) => u.hp);
      c.ult = championDef("tiger").ult.fills;
      later(b, 13);
      expect(b.fields.filter((f) => f.look === "hoop")).toHaveLength(2);
      const held = us.map((u) => u.y);
      later(b, 40);
      expect(us.map((u) => u.y)).toEqual(held);
      us.forEach((u, i) => expect(u.hp).toBeLessThan(was[i]!));
      expect(wears(far)).toEqual([]);
      later(b, 60);
      expect(b.fields).toEqual([]);
      us.forEach((u, i) => expect(u.y).not.toBe(held[i]));
    }
  });
});
