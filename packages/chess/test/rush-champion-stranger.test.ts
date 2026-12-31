import { describe, expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { later, put, ready, standing } from "./rush-champs.ts";

const wears = (u: { on: { effect: string }[] }): string[] => u.on.map((s) => s.effect);

describe("The Stranger", () => {
  it("freezes one piece, and it burns once the ice breaks", () => {
    for (const side of [0, 1] as Side[]) {
      const b = ready([], []);
      const c = standing(b, side, "stranger");
      const u = put(b, (1 - side) as Side, "queen", 6, 8000 - 4000);
      c.next = 1;
      later(b, 3);
      expect(wears(u)).toEqual(["frozen"]);
      const { y, hp } = u;
      later(b, 10);
      expect([u.y, u.hp]).toEqual([y, hp]);
      const ev = later(b, 10);
      expect(ev).toContainEqual(expect.objectContaining({ e: "fieldGone", look: "frostfire", why: "time" }));
      expect(wears(u)).toEqual(["burning"]);
      later(b, 20);
      expect(u.hp).toBeLessThan(hp);
    }
  });
  it("sends a storm that goes after their pieces, freezing and burning each one it passes over, for as long as it lasts", () => {
    for (const side of [0, 1] as Side[]) {
      const b = ready([], []);
      const c = standing(b, side, "stranger", 0);
      const them = (1 - side) as Side;
      const us = [put(b, them, "king", 1, 8000 - 6000), put(b, them, "king", 6, 8000 - 6000)];
      c.ult = championDef("stranger").ult.fills;
      const ev = later(b, 11);
      expect(ev).toContainEqual(expect.objectContaining({ e: "ult", champ: "stranger" }));
      const storm = b.fields.find((f) => f.look === "storm")!;
      const [x, y] = [storm.x, storm.y];
      const more = later(b, storm.left + 1);
      expect(Math.abs(storm.x - x) + Math.abs(storm.y - y)).toBeGreaterThan(1000);
      expect(new Set(more.flatMap((e) => (e.e === "fieldHit" && e.look === "storm" ? [e.unit] : [])))).toEqual(new Set(us.map((u) => u.id)));
      expect(more).toContainEqual(expect.objectContaining({ e: "fieldGone", look: "storm", why: "time" }));
    }
  });
});
