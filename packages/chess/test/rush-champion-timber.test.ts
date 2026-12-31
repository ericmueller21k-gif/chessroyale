import { RUSH } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { championDef } from "../src/rush/index.ts";
import { later, LENGTH, put, ready, standing } from "./rush-champs.ts";

/** Timber's bite and his dam. The numbers come from his data. */
const { passive, ult } = championDef("timber");
const [bite, dam] = [passive.parts[0]!, ult.parts[0]!];
if (bite.do !== "touch" || dam.do !== "wall" || dam.hp === undefined) throw new Error("not a bite and a dam any more");

describe.each([0, 1] as const)("Timber on side %i", (side) => {
  const them = (1 - side) as 0 | 1;
  it("bites only a piece that's close to him", () => {
    const b = ready([]);
    const c = standing(b, side, "timber", 3);
    const near = put(b, them, "king", 3, LENGTH - 3300);
    const far = put(b, them, "king", 7, LENGTH - 3300);
    c.next = 1;
    const ev = later(b, 1);
    expect(ev.flatMap((e) => (e.e === "part" && e.look === "bite" ? e.units : []))).toEqual([near.id]);
    expect(near.hp).toBeLessThan(near.maxHp);
    expect(far.hp).toBe(far.maxHp);
  });
  it("dams the 3 files with the most of theirs, and holds them till it's broken", () => {
    const b = ready([]);
    const c = standing(b, side, "timber", 0);
    const theirs = [5, 6, 7].map((file) => put(b, them, "queen", file, LENGTH - 6500));
    c.ult = ult.fills;
    later(b, RUSH.champs.windup + 2);
    expect(b.walls).toEqual([expect.objectContaining({ side, by: "timber", look: "logs", from: 5, to: 7 })]);
    const line = b.walls[0]!;
    let gone;
    for (let i = 0; i < dam.steps + 5 && !gone; i++) {
      for (const u of theirs) u.wind = u.maxWind;
      gone = later(b, 1).find((e) => e.e === "wallGone");
      if (!gone) for (const u of theirs) expect((u.y - line.y) * (side === 0 ? 1 : -1)).toBeGreaterThan(0);
    }
    expect(gone).toMatchObject({ id: line.id, why: "broken" });
  });
});
