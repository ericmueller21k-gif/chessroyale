import { describe, expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { later, put, ready, standing } from "./rush-champs.ts";

const wears = (u: { on: { effect: string }[] }): string[] => u.on.map((s) => s.effect);
const SIDES: Side[] = [0, 1];
const other = (side: Side): Side => (1 - side) as Side;

describe("Smudgy", () => {
  it("slows the piece nearest his edge with a splat", () => {
    for (const side of SIDES) {
      const b = ready([], []);
      const c = standing(b, side, "smudgy");
      const [near, far] = [put(b, other(side), "queen", 1, 4500), put(b, other(side), "queen", 6, 4000)];
      c.next = 1;
      later(b, 2);
      const was = [near.y, far.y];
      later(b, 10);
      expect(wears(near)).toEqual(["slowed"]);
      expect(Math.abs(near.y - was[0]!)).toBeLessThan(Math.abs(far.y - was[1]!));
    }
  });
  it("repaints the piece nearest his edge: it's his, rid of what was on it, and walks the other way", () => {
    for (const side of SIDES) {
      const b = ready([], []);
      const c = standing(b, side, "smudgy");
      const [near, far] = [put(b, other(side), "queen", 1, 5000), put(b, other(side), "queen", 6, 4000)];
      near.on.push({ effect: "slowed", left: 100, power: 40 });
      c.ult = championDef("smudgy").ult.fills;
      expect(later(b, 12)).toContainEqual({ e: "repainted", unit: near.id, side });
      const u = b.units.find((v) => v.id === near.id)!;
      expect([u.side, u.on, far.side]).toEqual([side, [], other(side)]);
      const { y } = u;
      later(b, 10);
      expect((u.y - y) * (side === 0 ? 1 : -1)).toBeGreaterThan(0);
    }
  });
});
