import { RUSH } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { championDef, PIECES, step } from "../src/rush/index.ts";
import { later, LENGTH, put, ready, standing } from "./rush-champs.ts";

/** Birdie's toot and his train. The numbers come from his data. */
const { ult } = championDef("birdie");

describe.each([0, 1] as const)("Birdie on side %i", (side) => {
  const them = (1 - side) as 0 | 1;
  const way = side === 0 ? 1 : -1;
  it("toots the piece nearest his edge back, and leaves the others alone", () => {
    const b = ready([]);
    const c = standing(b, side, "birdie", 0);
    const near = put(b, them, "rook", 6, LENGTH - 4000);
    const far = put(b, them, "rook", 3, LENGTH - 6500);
    const [from, other] = [near.y, far.y];
    c.next = 1;
    later(b, 12);
    expect((near.y - from) * way).toBeGreaterThan(500);
    expect((far.y - other) * way).toBeLessThan(0);
  });
  it("runs his train up the busiest file: everything of theirs on it is hit once, nothing beside it", () => {
    const b = ready([]);
    const c = standing(b, side, "birdie", 0);
    const on = [4200, 5600].map((y) => put(b, them, "king", 5, LENGTH - y));
    const beside = put(b, them, "king", 6, LENGTH - 5000);
    put(b, side, "rook", 5, 3000);
    for (const u of b.units) u.hp = u.maxHp = 9999;
    c.ult = ult.fills;
    const ev = later(b, RUSH.champs.windup + 45);
    const hit = ev.flatMap((e) => (e.e === "shotHit" ? e.units : []));
    expect(hit.sort()).toEqual(on.map((u) => u.id).sort());
    expect(beside.hp).toBe(9999);
    expect(b.shots).toEqual([]);
  });
  it("smashes every kind of piece his train hits, a rook at full life too", () => {
    for (const piece of PIECES) {
      const b = ready([]);
      const c = standing(b, side, "birdie", 0);
      const u = put(b, them, piece, 5, 3000);
      c.ult = ult.fills;
      for (let i = 0; i < RUSH.champs.windup + 45 && !b.shots.some((s) => s.met.includes(u.id)); i++) (step(b, []), (u.wind = u.maxWind));
      later(b, 1);
      expect(b.units, piece).not.toContain(u);
    }
  });
});
