import { describe, expect, it } from "vitest";
import { CLERK_CLIMB_LINES, CLERK_COME_AGAIN, climbTier, pickClimbLines } from "../src/characters/tower-clerk-climb.ts";

// (Dec 20, Eric: as a climb ends you're in front of the clerk, who names the floor you reached, then says "come again anytime".)
describe("the clerk's lines as a climb ends", () => {
  const end = (floor: number, newBest = false, top = false) => ({ floor, newBest, top });

  it("picks his pool by the floor reached, a new best before the floors, the top before all", () => {
    expect([1, 3, 4, 10, 11, 25, 26, 98].map((f) => climbTier(end(f)))).toEqual(["low", "low", "mid", "mid", "high", "high", "far", "far"]);
    expect(climbTier(end(2, true))).toBe("best");
    expect(climbTier(end(40, true))).toBe("best");
    expect(climbTier(end(99, true, true))).toBe("top");
  });

  it("names the floor in his first line (but the top's), then says come again", () => {
    for (const f of [1, 7, 22, 60]) {
      const { lines } = pickClimbLines(end(f), null, () => 0.5);
      expect(lines[0].toLowerCase()).toContain(`floor ${f}`);
      expect(lines[0]).not.toContain("{floor}");
      expect(CLERK_COME_AGAIN).toContain(lines[1]);
    }
    const { lines } = pickClimbLines(end(22), null, () => 0);
    expect(lines[0]).toBe("Wow, floor 22! That's a real climb.");
  });

  it("never picks the same line as last time, for either line", () => {
    let last = null as ReturnType<typeof pickClimbLines>["pick"] | null;
    for (let i = 0; i < 40; i++) {
      // (The same draw every time: without the rule he'd say the same two lines each climb.)
      const { pick } = pickClimbLines(end(15), last, () => 0);
      if (last) {
        expect(pick.first).not.toBe(last.first);
        expect(pick.second).not.toBe(last.second);
      }
      last = pick;
    }
  });

  it("has several lines a pool, each short enough for his bubble", () => {
    for (const [tier, pool] of Object.entries(CLERK_CLIMB_LINES)) {
      expect(pool.length, tier).toBeGreaterThanOrEqual(3);
      for (const line of pool) {
        expect(line.length, line).toBeLessThanOrEqual(75);
        expect(line.includes("{floor}"), line).toBe(tier !== "top");
      }
    }
    expect(CLERK_COME_AGAIN.length).toBeGreaterThanOrEqual(3);
  });
});
