import { RUSH } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { championDef } from "../src/rush/index.ts";
import { later, LENGTH, put, ready, standing } from "./rush-champs.ts";

/** Sawyer's hand saw and the saw across the board. The numbers come from his data. */
const { ult } = championDef("sawyer");
const board = ult.parts[0]!;
if (board.do !== "field") throw new Error("not a saw across the board any more");

describe.each([0, 1] as const)("Sawyer on side %i", (side) => {
  const them = (1 - side) as 0 | 1;
  it("saws only a piece that's close to him", () => {
    const b = ready([]);
    const c = standing(b, side, "sawyer", 3);
    const near = put(b, them, "king", 3, LENGTH - 3300);
    const far = put(b, them, "king", 7, LENGTH - 3300);
    c.next = 1;
    later(b, 1);
    expect(near.hp).toBeLessThan(near.maxHp);
    expect(far.hp).toBe(far.maxHp);
  });
  it("runs a saw over all 8 files that hurts theirs again and again while they're in it, and none of his", () => {
    const b = ready([]);
    const c = standing(b, side, "sawyer", 0);
    c.ult = ult.fills;
    // (It needs somebody to be worth it.)
    const far = put(b, them, "king", 1, LENGTH - 7000);
    later(b, RUSH.champs.windup + 2);
    const saw = b.fields[0]!;
    expect(saw).toMatchObject({ side, by: "sawyer", look: "saw", w: 4000 });
    const mine = put(b, side, "rook", 2, 1000);
    const theirs = [4, 7].map((file) => put(b, them, "king", file, 1000));
    for (const u of [mine, ...theirs]) (u.hp = u.maxHp = 9999), (u.y = saw.y);
    const ev = Array.from({ length: 12 }, () => {
      for (const u of [mine, ...theirs]) u.y = saw.y;
      return later(b, 1);
    }).flat();
    for (const u of theirs) expect(ev.filter((e) => e.e === "fieldHit" && e.unit === u.id).length).toBeGreaterThan(1);
    expect(mine.hp).toBe(9999);
    expect(far.hp).toBe(far.maxHp);
    expect(later(b, board.steps).filter((e) => e.e === "fieldGone" && e.id === saw.id)).toEqual([expect.objectContaining({ why: "time" })]);
  });
});
