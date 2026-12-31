import { describe, expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { later, put, ready, standing, up } from "./rush-champs.ts";

describe("Grex", () => {
  it("throws a sparkler that burns the piece nearest his edge, and no other", () => {
    for (const side of [0, 1] as Side[]) {
      const b = ready([], []);
      const c = standing(b, side, "grex");
      const [near, far] = [put(b, (1 - side) as Side, "queen", 1, 8000 - 3500), put(b, (1 - side) as Side, "queen", 6, 8000 - 4500)];
      c.next = 1;
      const ev = later(b, 2);
      expect(ev).toContainEqual(expect.objectContaining({ e: "part", by: "grex", look: "sparkler", units: [near.id] }));
      expect(near.on.map((s) => s.effect)).toContain("burning");
      expect(far.on).toEqual([]);
    }
  });
  it("fires a rocket up each of 5 files, and one bursts on the first piece it meets and those beside it", () => {
    for (const side of [0, 1] as Side[]) {
      const b = ready([], []);
      const c = standing(b, side, "grex", 0);
      const them = (1 - side) as Side;
      const [first, beside, behind] = [put(b, them, "queen", 5, 8000 - 5000), put(b, them, "queen", 6, 8000 - 5000), put(b, them, "queen", 5, 8000 - 7500)];
      const was = [first, beside, behind].map((u) => u.hp);
      c.ult = championDef("grex").ult.fills;
      const ev = later(b, 40);
      expect(ev.filter((e) => e.e === "part" && e.look === "rocket")).toHaveLength(1);
      const hits = ev.filter((e) => e.e === "shotHit");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.e === "shotHit" && e.units.includes(first.id) && e.units.includes(beside.id))).toBe(true);
      expect(first.hp).toBeLessThan(was[0]!);
      expect(beside.hp).toBeLessThan(was[1]!);
      expect(behind.hp).toBe(was[2]);
      expect(b.shots).toEqual([]);
      expect(up(side, c.y)).toBeLessThan(4000);
    }
  });
});
