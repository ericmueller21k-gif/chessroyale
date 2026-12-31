import { RUSH } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { botCommands, newBattle, newBotMemory, step, type BotSkill } from "@chessroyale/chess/rush";
import { battle } from "../src/rush/battles.ts";
import { player } from "../src/rush/players.ts";
import { beginner, tappers, WAYS, type Way } from "../src/rush/ways.ts";

/** Rush's battles as a player meets them: pieces only, one of the small players (ways.ts) against the computer. */
function against(skill: BotSkill, battles: number): { middle: number; won: number } {
  const good = WAYS.find((w) => w.name === "good")!;
  const all = Array.from({ length: battles }, (_, i) => {
    const b = newBattle(i + 1, [[], []]);
    const [you, memory] = [player({ ...good, cards: "none" }, i + 1), newBotMemory(i + 501)];
    while (!b.over && b.tick < 2 * RUSH.endStep) step(b, [...you(b, 0), ...botCommands(b, 1, skill, memory)]);
    expect([b.sides[0].hand, b.sides[1].hand]).toEqual([[], []]);
    return b;
  });
  return { middle: all.map((b) => b.tick / (12 * RUSH.pace)).sort((p, q) => p - q)[battles >> 1]!, won: all.filter((b) => b.over?.winner === 0).length };
}

describe("a good player", () => {
  it("has 5 to 10 minutes with the hard computer, in the middle", () => {
    const { middle } = against("hard", 40);
    expect(middle).toBeGreaterThan(5);
    expect(middle).toBeLessThanOrEqual(10.1);
  });
});

/** What `way` wins against the computer, in percent, and what it led by at 1:00 on the clock. Both have champions, as in the game. */
function wins(way: Way, skill: BotSkill, battles: number): { won: number; lead1: number[] } {
  const all = Array.from({ length: battles }, (_, i) => battle(way, skill, i + 1));
  return { won: (100 * all.filter((r) => r.winner === 0).length) / battles, lead1: all.map((r) => r.lead1).sort((p, q) => p - q) };
}

describe("someone who only taps, never looking at the board", () => {
  // Each speed's six kinds together. (Two taps 6 seconds apart are few enough that the computer eases off: that's a beginner, below.)
  const most = { easy: 50, normal: 30, hard: 20 } as const;
  it.each(["easy", "normal", "hard"] as const)("wins seldom enough at every speed, whatever they send and where: %s", (skill) => {
    for (const every of [1.2, 2, 3]) {
      const each = tappers(every).map((way) => wins(way, skill, 12).won);
      expect(each.reduce((n, x) => n + x, 0) / each.length, `every ${every} s`).toBeLessThanOrEqual(most[skill]);
    }
  }, 120_000);
});

describe("a beginner, who taps every 4.5 seconds and aims at an empty file half the time", () => {
  it.each([["easy", 50], ["normal", 25]] as const)("isn't buried in the first minute, and wins often enough: %s", (skill, least) => {
    const { won, lead1 } = wins(beginner(4.5), skill, 100);
    expect(won).toBeGreaterThanOrEqual(least);
    // Half of them are 5 points down or less at 1:00, and nine in ten 12 or less.
    expect(lead1[50]).toBeGreaterThanOrEqual(-5);
    expect(lead1[10]).toBeGreaterThanOrEqual(-12);
  }, 120_000);
});
