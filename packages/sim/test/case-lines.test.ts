import { describe, expect, it } from "vitest";
import { casePlayer, type CaseLine } from "../scripts/case-reader/lines.ts";

const line = (n: number, extra: Partial<CaseLine> = {}): CaseLine => ({
  p: 17, n, day: n, tc: "180+2", speed: "blitz", side: "w", rating: 1500, opp: 1510, score: 1, rd: 60, level: 1620, above: false, lv: [1220, 1620, 2020],
  moves: ["e2e4", "e7e5", "g1f3"], think: [1000, 2000, 3000], clock: [180, 180, 179],
  plies: [
    { ply: 0, decided: true },
    {
      ply: 2,
      m: { ply: 2, move: "g1f3", best: "d2d4", loss: 1.5, rank: 2, bestExp: 0.55, gap: 1.5, near: 1, legal: 29, classes: { near: ["d2d4"], good: ["g1f3"] } },
      scores: [["g1f3", 0.535], ["d2d4", 0.55], ["a2a3", 0.45]],
      maia: [[["g1f3", 0.5], ["d2d4", 0.1]], [["g1f3", 0.6], ["d2d4", 0.2]], [["g1f3", 0.65], ["d2d4", 0.3]]],
      more: [["h2h4", 0.5]],
      other: ["d2d4", "g1f3", "h2h4"],
    },
  ],
  ...extra,
});

describe("the case reader's lines", () => {
  it("turns a player's sides into the readers' input, oldest first, with no move named", () => {
    const p = casePlayer([line(1), line(0)]);
    expect(p.games.map((g) => g.day)).toEqual([0, 1]);
    expect(p.games[0]!.own).toBe(1);
    expect(p.games[0]!.moves).toHaveLength(1);
    const m = p.games[0]!.moves[0]!;
    expect(m).toMatchObject({ ply: 2, loss: [0, 1.5, 5, 10], at: 1, exp: 0.55, legal: 29, think: 3000, clock: 179_000, alt: [0, 1, 2] });
    expect(m.maia!.map((row) => row.slice(0, 2))).toEqual([[1000, 5000], [2000, 6000], [3000, 6500]]);
    // (A move past Maia's likeliest: its part of what they leave.)
    expect(m.maia![1]![2]).toBe(Math.round((10_000 * 0.2) / 27));
    expect(JSON.stringify(p)).not.toMatch(/[a-h][1-8][a-h][1-8]/);
  });

  it("refuses a line whose level or Maia's lists don't fit its levels", () => {
    expect(() => casePlayer([line(0, { level: 1500 })])).toThrow(/level 1500/);
    expect(() => casePlayer([line(0, { lv: [1620] })])).toThrow(/3 lists/);
  });
});
