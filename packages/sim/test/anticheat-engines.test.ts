import { describe, expect, it } from "vitest";
import { COMFORTABLE, HABITS, PHONE, SOURCES, WORSE, type Seen } from "../scripts/anticheat-engines/kinds.ts";

const seen = (bestExp: number): Seen => ({ bestExp, judge: "a2a3", full: "b2b3", at: Object.fromEntries(SOURCES.slice(2).map((s, i) => [s.name, s.name === PHONE ? ["c2c3", "d2d3", "e2e3", "f2f3", "g2g3"] : [`h${i + 1}h8`]])) });
const habit = (name: string) => HABITS.find((h) => h.name === name)!;

describe("engine users of many kinds", () => {
  it("gives every engine the same two habits, each with its own best move", () => {
    for (const s of SOURCES.filter((x) => !x.name.endsWith("deep"))) {
      expect(habit(`${s.name}: every move`).pick(seen(0.5), () => 0)).toBe(s.best(seen(0.5)));
      const some = habit(`${s.name}: 40%`);
      expect([some.when(seen(0.5), () => 0.39), some.when(seen(0.5), () => 0.41)]).toEqual([true, false]);
    }
  });
  it("never takes the first choice as one of the 2nd to 5th, and takes each of those", () => {
    const h = habit("phone: 2nd to 5th choice, every move");
    expect([0, 0.25, 0.5, 0.99].map((r) => h.pick(seen(0.5), () => r))).toEqual(["d2d3", "e2e3", "f2f3", "g2g3"]);
    expect(h.pick({ ...seen(0.5), at: { [PHONE]: ["c2c3"] } }, () => 0.5)).toBeNull();
  });
  it("follows only when worse, or until comfortably ahead", () => {
    const at = (name: string) => [WORSE - 0.01, WORSE, COMFORTABLE - 0.01, COMFORTABLE].map((e) => habit(name).when(seen(e), () => 0));
    expect(at("phone: only when worse")).toEqual([true, false, false, false]);
    expect(at("phone: until comfortably ahead")).toEqual([true, true, true, false]);
  });
});
