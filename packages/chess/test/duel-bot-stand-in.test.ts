import { afterEach, describe, expect, it } from "vitest";
import { BOSS_STAND_IN, BOT_STAND_IN, mulberry32 } from "@chessroyale/core";
import type { MoveScore } from "../src/index.ts";
import { botStandIn } from "../src/duel/index.ts";

/** The bots' moves without Maia (duel/bot-stand-in.ts; docs/decisions/2026-12-24-town-bots-no-maia.md). */
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const scored = (scores: number[]) => ["e2e4", "d2d4", "g1f3", "a2a3", "h2h4", "f2f3"].map((move, i) => ({ move, expected: scores[i]! })) as MoveScore[];
const level = scored([0.6, 0.58, 0.5, 0.4, 0.3, 0.1]);
const won = scored([1, 1, 1, 1, 1, 1]);
const draws = (top: MoveScore[], rating: number) => Array.from({ length: 300 }, (_, seed) => botStandIn(START, top, rating, mulberry32(seed)));

describe("the bots' stand-in", () => {
  const boss = { ...BOSS_STAND_IN };
  afterEach(() => void Object.assign(BOSS_STAND_IN, boss));

  it("a change to any of the bosses' numbers (BOSS_STAND_IN) leaves the bots' moves alone", () => {
    const all = () => [700, 1100, 1500, 2500].flatMap((r) => [draws(level, r), draws(won, r)]);
    const before = all();
    Object.assign(BOSS_STAND_IN, { upTo: 0, looks: 1, draw: [[0, 500], [1, 500]], won: { above: 0, from: 0, first: 1 }, maxLoss: 1, captures: 50 });
    expect(all()).toEqual(before);
  });

  it("a weaker bot gives away more; in a won position a bot over `won.above` keeps to the engine's first few", () => {
    const loss = (rating: number) => draws(level, rating).reduce((s, m) => s + 0.6 - level.find((t) => t.move === m)!.expected, 0);
    expect(loss(600)).toBeGreaterThan(loss(1500));
    expect(loss(1500)).toBeGreaterThan(loss(2500));
    const { above, first } = BOT_STAND_IN.won;
    expect(new Set(draws(won, above + 100))).toEqual(new Set(won.slice(0, first).map((m) => m.move)));
    expect(new Set(draws(won, above)).size).toBe(won.length);
  });
});
