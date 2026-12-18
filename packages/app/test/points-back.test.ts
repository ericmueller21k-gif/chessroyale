import { describe, expect, it } from "vitest";
import { pointsBackLine } from "../src/account.ts";

/** Rank Protection's notice (Eric, Dec 1: "a recent player was flagged for unfair play, and you've been rewarded back some points"). */
describe("Rank Protection's notice line", () => {
  it("the points summed; by mode only when there's more than one; never who or which match", () => {
    expect(pointsBackLine({ modes: [{ mode: "1v1", points: 34 }], upTo: 1 })).toBe("A recent opponent was found playing unfairly. You've been given back 34 rank points.");
    expect(pointsBackLine({ modes: [{ mode: "crowd", points: 1 }], upTo: 1 })).toBe("A recent opponent was found playing unfairly. You've been given back 1 rank point.");
    expect(
      pointsBackLine({
        modes: [
          { mode: "1v1", points: 14 },
          { mode: "crowd", points: 9 },
        ],
        upTo: 1,
      }),
    ).toBe("A recent opponent was found playing unfairly. You've been given back 14 rank points in 1 v 1 and 9 in 50 v 50.");
    expect(
      pointsBackLine({
        modes: [
          { mode: "1v1", points: 14 },
          { mode: "crowd", points: 9 },
          { mode: "squads", points: 5 },
        ],
        upTo: 1,
      }),
    ).toBe("A recent opponent was found playing unfairly. You've been given back 14 rank points in 1 v 1, 9 in 50 v 50 and 5 in Squads.");
  });
});
