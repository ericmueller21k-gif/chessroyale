import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { gainsFromMany, manyBars, oneSided, pairRead, type PairGame } from "../src/index.ts";

/** One-sided pairs in ranked 1 v 1 (FAIRPLAY.duel.pairs; reports/one-sided-pairs.md). */
const s = FAIRPLAY.duel.pairs;
const games = (n: number, won: number, gap = 0): PairGame[] => Array.from({ length: n }, (_, i) => ({ me: { rating: 1500 + gap, rd: 60 }, opp: { rating: 1500, rd: 60 }, score: i < won ? 1 : 0 }));

describe("one-sided pairs", () => {
  it("equals who split their games read 0; one who wins them all is past the bar", () => {
    expect(pairRead(games(30, 15))).toMatchObject({ games: 30, score: 15 });
    expect(pairRead(games(30, 15)).z).toBeCloseTo(0);
    expect(oneSided(pairRead(games(30, 15)))).toBe(false);
    expect(oneSided(pairRead(games(30, 30)))).toBe(true);
  });

  it("reads the same from the other side, with the sign turned", () => {
    const g = games(30, 28, 100);
    const back = pairRead(g.map((x) => ({ me: x.opp, opp: x.me, score: 1 - x.score })));
    expect(back.z).toBeCloseTo(-pairRead(g).z);
    expect(oneSided(back)).toBe(oneSided(pairRead(g)));
  });

  it("a much stronger player who wins them all is what the ratings say", () => {
    expect(oneSided(pairRead(games(60, 60, 600)))).toBe(false);
  });

  it("a coach who lets a much weaker pupil win some isn't listed: the pupil doesn't win most of them", () => {
    const pupil = pairRead(games(60, 15, -800));
    expect(pupil.z).toBeGreaterThan(s.bar);
    expect(oneSided(pupil)).toBe(false);
  });

  it("one of several that an account gains from: fewer games, all won, pass the lower bars and not a pair's own; an even split passes neither", () => {
    const few = pairRead(games(s.many.minGames, s.many.minGames));
    expect([oneSided(few), oneSided(few, manyBars())]).toEqual([false, true]);
    expect(oneSided(pairRead(games(14, 7)), manyBars())).toBe(false);
    expect(oneSided(pairRead(games(s.many.minGames - 1, s.many.minGames - 1)), manyBars())).toBe(false);
  });

  it("several of them make a listing, unless they're a small part of everyone the account plays regularly", () => {
    const { accounts, ofRegulars } = s.many;
    expect([gainsFromMany(accounts - 1, accounts), gainsFromMany(accounts, accounts), gainsFromMany(accounts, accounts / ofRegulars), gainsFromMany(accounts, accounts / ofRegulars + 1)]).toEqual([false, true, true, false]);
  });

  it("too few games are never enough", () => {
    expect(oneSided(pairRead(games(s.minGames - 1, s.minGames - 1)))).toBe(false);
    expect(oneSided(pairRead(games(s.minGames, s.minGames)))).toBe(true);
    expect(pairRead([]).z).toBe(0);
  });
});
