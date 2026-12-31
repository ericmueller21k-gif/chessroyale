import { RUSH } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { championDef } from "../src/rush/index.ts";
import { later, LENGTH, put, ready, standing } from "./rush-champs.ts";

/** Big Boy's block and wall. The numbers come from his data. */
const { passive, ult } = championDef("bigboy");
const block = passive.parts[0]!;
const wall = ult.parts[0]!;
if (block.do !== "wall" || wall.do !== "wall" || block.place.at !== "piece" || wall.place.at !== "rank") throw new Error("not walls any more");

describe.each([0, 1] as const)("Big Boy on side %i", (side) => {
  const them = (1 - side) as 0 | 1;
  it("puts a block in front of the walking piece nearest his edge, and only on its file", () => {
    const b = ready([]);
    const c = standing(b, side, "bigboy", 0);
    const near = put(b, them, "pawn", 6, LENGTH - 4500);
    put(b, them, "pawn", 3, LENGTH - 6000);
    c.next = 1;
    later(b, 1);
    expect(b.walls).toEqual([expect.objectContaining({ side, by: "bigboy", look: "candy", from: 6, to: 6 })]);
    const from = near.y;
    later(b, 40);
    expect(Math.abs(near.y - from)).toBeLessThan(1000);
  });
  it("walls off all 8 files: none of theirs gets past while it stands, and it ends once", () => {
    const b = ready([]);
    const c = standing(b, side, "bigboy", 0);
    const theirs = [0, 1, 2, 3, 4, 5, 6, 7].map((file) => put(b, them, "pawn", file, LENGTH - 6500));
    for (const u of theirs) u.wind = u.maxWind;
    c.ult = ult.fills;
    later(b, RUSH.champs.windup + 2);
    const line = b.walls.find((w) => w.from === 0 && w.to === 7)!;
    expect(line).toMatchObject({ side, look: "candy" });
    const ev = [];
    for (let i = 0; i < wall.steps + 5; i++) {
      ev.push(...later(b, 1));
      if (b.walls.includes(line)) for (const u of theirs) expect((u.y - line.y) * (side === 0 ? 1 : -1)).toBeGreaterThan(0);
    }
    expect(ev.filter((e) => e.e === "wallGone" && e.id === line.id)).toHaveLength(1);
  });
  it("lets his own through", () => {
    const through = ready([]);
    const him = standing(through, side, "bigboy", 0);
    put(through, them, "king", 7, LENGTH - 7000);
    him.ult = ult.fills;
    later(through, RUSH.champs.windup + 2);
    const mine = put(through, side, "pawn", 4, 3300);
    later(through, 60);
    expect(side === 0 ? mine.y : LENGTH - mine.y).toBeGreaterThan(4500);
  });
});
