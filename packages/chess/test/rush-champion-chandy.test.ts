import { expect, it } from "vitest";
import { championDef, type Side } from "../src/rush/index.ts";
import { later, LENGTH, put, ready, standing, up } from "./rush-champs.ts";

/** Chandy: his shot every second, the shield at your edge, and Rapid Fire. */

const { passive, ult } = championDef("chandy");
const sides = [0, 1] as const;

it.each(sides)("shoots the nearest piece every second, for side %i", (side) => {
  const b = ready([]);
  const c = standing(b, side, "chandy");
  const them = (1 - side) as Side;
  const near = put(b, them, "rook", 5, LENGTH - 4000);
  const far = put(b, them, "rook", 7, LENGTH - 6500);
  c.next = 1;
  const ev = later(b, passive.every * 3);
  expect(ev.filter((e) => e.e === "part" && e.look === "shot").map((e) => e.e === "part" && e.units)).toEqual([[near.id], [near.id], [near.id]]);
  expect(near.hp).toBeLessThan(near.maxHp);
  expect(far.hp).toBe(far.maxHp);
});

it.each(sides)("holds a piece that's about to cross behind a shield it can break, for side %i", (side) => {
  const arrives = (chandy: boolean): number => {
    const b = ready([]);
    const c = standing(b, side, "chandy", 0);
    // (Far from his rifle, so only the shield is in play.)
    const pawn = put(b, (1 - side) as Side, "pawn", 7, LENGTH - 2500);
    if (chandy) c.next = 1;
    for (let i = 0; i < 175; i++) {
      const ev = later(b, 1);
      if (chandy && ev.some((e) => e.e === "part" && e.look === "shield")) expect(up(side, pawn.y)).toBeLessThan(1800);
      if (ev.some((e) => e.e === "crossed")) return i;
    }
    return Infinity;
  };
  expect(arrives(true)).toBeGreaterThan(arrives(false) + 10);
});

it("fires all of Rapid Fire's shots at the one nearest your edge, and at the next once it's gone", () => {
  const b = ready([]);
  const c = standing(b, 0, "chandy");
  const first = put(b, 1, "pawn", 7, LENGTH - 2200);
  const next = put(b, 1, "rook", 0, LENGTH - 5000);
  c.ult = ult.fills;
  const hit = later(b, 60).flatMap((e) => (e.e === "part" && e.look === "rapid" ? e.units : []));
  const part = ult.parts[0]!;
  expect(hit).toHaveLength(part.times!);
  expect(hit[0]).toBe(first.id);
  expect(hit.at(-1)).toBe(next.id);
  expect(b.units.some((u) => u.id === first.id)).toBe(false);
});
