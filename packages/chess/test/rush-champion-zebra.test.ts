import { RUSH } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { championDef } from "../src/rush/index.ts";
import { later, LENGTH, put, ready, standing } from "./rush-champs.ts";

/** Don Dough's lump and his gold (`zebra`). The numbers come from his data. */
const { passive, ult } = championDef("zebra");
const [dough, gold] = [passive.parts[0]!, ult.parts[0]!];
if (dough.do !== "field" || gold.do !== "touch" || gold.each[0]!.do !== "status") throw new Error("not dough and gold any more");
const { steps } = gold.each[0]!;

describe.each([0, 1] as const)("Don Dough on side %i", (side) => {
  const them = (1 - side) as 0 | 1;
  it("sets down a lump that rises into a pawn of his side where it lay", () => {
    const b = ready([]);
    const c = standing(b, side, "zebra", 3);
    // (He makes none while nobody's coming.)
    const comes = put(b, them, "pawn", 7, 0);
    c.next = 1;
    later(b, 1);
    c.next = 9999;
    const lump = b.fields[0]!;
    expect(lump).toMatchObject({ side, by: "zebra", look: "dough" });
    const ev = later(b, dough.steps + 1);
    expect(ev.filter((e) => e.e === "fieldGone")).toEqual([expect.objectContaining({ id: lump.id, why: "time" })]);
    expect(b.units).toEqual([comes, expect.objectContaining({ kind: "pawn", side, x: lump.x })]);
  });
  it("loses it to the first of theirs that steps on it", () => {
    const b = ready([]);
    const c = standing(b, side, "zebra", 3);
    const king = put(b, them, "king", 7, 0);
    c.next = 1;
    later(b, 1);
    c.next = 9999;
    const lump = b.fields[0]!;
    [king.x, king.y] = [lump.x, lump.y];
    expect(later(b, 1)).toContainEqual(expect.objectContaining({ e: "fieldGone", id: lump.id, why: "used" }));
    later(b, dough.steps);
    expect(b.units).toEqual([king]);
  });
  it("plates his side's best piece: nothing hurts it until the gold wears off", () => {
    const b = ready([]);
    const c = standing(b, side, "zebra", 0);
    const pawn = put(b, side, "pawn", 2, 1500);
    const queen = put(b, side, "queen", 5, 4000);
    c.ult = ult.fills;
    later(b, RUSH.champs.windup + 1);
    expect(queen.on).toEqual([expect.objectContaining({ effect: "shielded", by: "zebra" })]);
    expect(pawn.on).toEqual([]);
    c.ult = -99999;
    const theirs = put(b, them, "king", 5, 1000);
    theirs.y = queen.y + (side === 0 ? 700 : -700);
    const hp = queen.hp;
    later(b, 30);
    expect(theirs.hp).toBeLessThan(theirs.maxHp);
    expect(queen.hp).toBe(hp);
    later(b, steps);
    expect(queen.on).toEqual([]);
  });
});
