import { RUSH } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { championDef } from "../src/rush/index.ts";
import { later, LENGTH, put, ready, standing } from "./rush-champs.ts";

/** Folio's ink and his fold. The numbers come from his data. */
const { passive, ult } = championDef("folio");
const [ink, fold] = [passive.parts[0]!, ult.parts[0]!];
if (ink.do !== "touch" || ink.each[0]!.do !== "status" || fold.do !== "wall") throw new Error("not a mark and a fold any more");
const { steps } = ink.each[0]!;

describe.each([0, 1] as const)("Folio on side %i", (side) => {
  const them = (1 - side) as 0 | 1;
  it("marks one piece of theirs for as long as he says, and it takes double damage", () => {
    const lost = (marked: boolean): number => {
      const b = ready([]);
      const c = standing(b, side, "folio", 0);
      const king = put(b, them, "king", 5, LENGTH - 5000);
      king.hp = king.maxHp = 9999;
      if (marked) c.next = 1;
      later(b, 1);
      expect(king.on.some((s) => s.effect === "marked")).toBe(marked);
      const mine = put(b, side, "rook", 5, 4000);
      mine.y = king.y - (side === 0 ? 700 : -700);
      later(b, 30);
      return 9999 - king.hp;
    };
    const plain = lost(false);
    expect(plain).toBeGreaterThan(0);
    expect(lost(true)).toBeCloseTo(plain * 2, 0);
  });
  it("lets the mark run out", () => {
    const b = ready([]);
    const c = standing(b, side, "folio", 0);
    const rook = put(b, them, "rook", 5, LENGTH - 5500);
    c.next = 1;
    later(b, 1);
    c.next = 9999;
    expect(rook.on).toEqual([expect.objectContaining({ effect: "marked", by: "folio" })]);
    later(b, steps + 1);
    expect(rook.on).toEqual([]);
  });
  it("folds the whole board: nothing of theirs gets past till its time is up", () => {
    const b = ready([]);
    const c = standing(b, side, "folio", 0);
    const theirs = [0, 3, 7].map((file) => put(b, them, "queen", file, LENGTH - 6000));
    c.ult = ult.fills;
    later(b, RUSH.champs.windup + 2);
    const line = b.walls[0]!;
    expect(line).toMatchObject({ side, look: "crease", from: 0, to: 7 });
    let gone;
    for (let i = 0; i < fold.steps + 5 && !gone; i++) {
      for (const u of theirs) u.wind = u.maxWind;
      gone = later(b, 1).find((e) => e.e === "wallGone");
      if (!gone) for (const u of theirs) expect((u.y - line.y) * (side === 0 ? 1 : -1)).toBeGreaterThan(0);
    }
    expect(gone).toMatchObject({ why: "time" });
  });
});
