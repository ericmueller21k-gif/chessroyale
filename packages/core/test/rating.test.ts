import { describe, expect, it } from "vitest";
import { PRIOR_RATING, RATING_CURVE, estimateRating, lossForRating, openRating, positionDecided, ratingForLoss } from "../src/index.ts";

describe("engine rating", () => {
  it("matches the calibration points and falls as loss rises", () => {
    for (const c of RATING_CURVE) expect(Math.abs(ratingForLoss(c.meanLoss) - c.elo)).toBeLessThanOrEqual(1);
    const losses = [0.2, 0.5, 1, 2, 4, 8, 16, 32];
    const ratings = losses.map((l) => ratingForLoss(l));
    for (let i = 1; i < ratings.length; i++) expect(ratings[i]!).toBeLessThanOrEqual(ratings[i - 1]!);
  });

  it("inverts: the loss for a rating maps back to that rating", () => {
    for (const r of [900, 1500, 2000, 2600]) expect(Math.abs(ratingForLoss(lossForRating(r)) - r)).toBeLessThanOrEqual(2);
  });

  it("needs a few moves, starts near the prior, and firms up with more moves", () => {
    expect(estimateRating([0, 0])).toBeNull();
    const perfect3 = estimateRating([0, 0, 0])!;
    const perfect30 = estimateRating(Array(30).fill(0))!;
    expect(perfect3).toBeGreaterThan(PRIOR_RATING);
    expect(perfect30).toBeGreaterThan(perfect3);
    const blunders = estimateRating(Array(30).fill(25))!;
    expect(blunders).toBeLessThan(PRIOR_RATING);
  });
});

describe("Est. rating on a boss battle's result page (Dec 24)", () => {
  // A real won game: Stockfish set to 1500 against a much weaker opponent, who lost by move 6. Each move's position (the best move's
  // expected score) and loss; its other 32 moves were all played at 100%, losing nothing.
  const start = [[0.517, 0.8], [0.505, 0.4], [0.51, 0.45], [0.508, 0.15], [0.511, 0]] as const;
  const game = [...start, ...Array.from({ length: 32 }, () => [1, 0] as const)].map(([best, loss]) => ({ loss, decided: positionDecided(best) }));

  it("a won game's easy moves don't count: 3364 from every move, 2006 from the open ones", () => {
    const all = estimateRating(game.map((m) => m.loss));
    expect(all).toBe(3364);
    expect(openRating(game, all)).toBe(2006);
  });

  it("open from 10% to 90%, both ends in; none with fewer than 3 open moves; a miss counts for nothing", () => {
    expect([0, 0.09, 0.1, 0.5, 0.9, 0.91, 1].map(positionDecided)).toEqual([true, true, false, false, false, true, true]);
    expect(openRating(game.slice(3), 3000)).toBeNull();
    expect(openRating([...game, { loss: null }], 3364)).toBe(2006);
    expect(openRating([], null)).toBeNull();
  });

  it("a judged move that doesn't say (an older version's): the estimate from every move, as before", () => {
    expect(openRating([...game, { loss: 1 }], 3300)).toBe(3300);
    expect(openRating([{ loss: 1 }], null)).toBeNull();
  });
});
