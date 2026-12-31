import { RUSH } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { botCommands, newBattle, newBotMemory, step, type BotSkill } from "@chessroyale/chess/rush";
import { battle } from "../src/rush/battles.ts";
import { player } from "../src/rush/players.ts";
import { beginner, TAPPERS, WAYS, type Way } from "../src/rush/ways.ts";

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

/** What `way` wins against the computer, in percent, from both ends of the board, and how long each battle took. */
function wins(way: Way, skill: BotSkill, battles: number): { won: number; minutes: number[] } {
  const all = Array.from({ length: battles }, (_, i) => ({ up: i % 2 === 0, r: i % 2 === 0 ? battle(way, skill, i + 1) : battle(skill, way, i + 1) }));
  return { won: (100 * all.filter(({ up, r }) => r.winner === (up ? 0 : 1)).length) / battles, minutes: all.map(({ r }) => r.minutes) };
}

describe("someone who only taps, never looking at the board", () => {
  const most = { easy: 65, normal: 25, hard: 5 } as const;
  it.each(["easy", "normal", "hard"] as const)("seldom beats the computer, in any of six kinds: %s", (skill) => {
    const all = TAPPERS.map((way) => ({ name: way.name, ...wins(way, skill, 100) }));
    for (const { name, won } of all) expect(won, name).toBeLessThanOrEqual(most[skill]);
    // Long enough to see level 3 in about half of them.
    const minutes = all.flatMap((a) => a.minutes).sort((p, q) => p - q);
    if (skill === "normal") expect(minutes[minutes.length >> 1]).toBeGreaterThan(1.5);
  }, 60_000);
  it("wins often on easy and now and then on normal once they aim at an empty file half the time", () => {
    const [easy, normal] = [wins(beginner, "easy", 150).won, wins(beginner, "normal", 150).won];
    expect(easy).toBeGreaterThan(60);
    expect(easy).toBeLessThan(75);
    expect(normal).toBeGreaterThan(25);
    expect(normal).toBeLessThan(45);
  }, 60_000);
});
