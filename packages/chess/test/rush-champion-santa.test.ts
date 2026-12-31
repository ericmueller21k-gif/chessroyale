import { RUSH } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { championDef } from "../src/rush/index.ts";
import { later, LENGTH, put, ready, standing } from "./rush-champs.ts";

/** Santa's presents and his sleigh. The numbers come from his data. */
const { passive, ult } = championDef("santa");
const [presents, sleigh] = [passive.parts[0]!, ult.parts[0]!];
if (presents.do !== "oneOf" || sleigh.do !== "send") throw new Error("not presents and a sleigh any more");
const wind = Math.max(...presents.of.flatMap(([, p]) => (p?.do === "touch" ? p.each.flatMap((e) => (e.do === "wind" ? [e.percent] : [])) : [])));

describe.each([0, 1] as const)("Santa on side %i", (side) => {
  it("gives his best piece one present at a time, and each kind of them does what's in it", () => {
    const got = new Set<string>();
    const b = ready([]);
    const c = standing(b, side, "santa", 0);
    const pawn = put(b, side, "pawn", 2, 1000);
    const rook = put(b, side, "rook", 5, 1000);
    for (let i = 0; i < 60 && got.size < 3; i++) {
      Object.assign(rook, { on: [], wind: 1, y: side === 0 ? 1000 : LENGTH - 1000 });
      c.next = 1;
      const gifts = later(b, 1).flatMap((e) => (e.e === "part" ? [e] : []));
      expect(gifts).toHaveLength(1);
      expect(gifts[0]!.units).toEqual([rook.id]);
      got.add(gifts[0]!.look!);
      if (gifts[0]!.look === "present-wind") expect(rook.wind).toBeGreaterThan((rook.maxWind * (wind - 5)) / 100);
      else expect(rook.on.map((s) => s.effect)).toEqual([gifts[0]!.look === "present-shield" ? "shielded" : "hasted"]);
    }
    expect([...got].sort()).toEqual(["present-shield", "present-speed", "present-wind"]);
    expect(pawn.on).toEqual([]);
  });
  it("sets down one piece for each he brings, in the middle of the board, all on their own squares", () => {
    const b = ready([]);
    const c = standing(b, side, "santa", 0);
    c.ult = ult.fills;
    const ev = later(b, RUSH.champs.windup + 1);
    expect(b.units.map((u) => [u.side, u.kind]).sort()).toEqual(sleigh.kinds.map((k) => [side, k]).sort());
    expect(ev.find((e) => e.e === "part")).toMatchObject({ units: b.units.map((u) => u.id) });
    expect(new Set(b.units.map((u) => `${u.x} ${u.y}`)).size).toBe(sleigh.kinds.length);
    for (const u of b.units) expect(Math.abs(u.y - LENGTH / 2)).toBeLessThan(1100);
  });
});
