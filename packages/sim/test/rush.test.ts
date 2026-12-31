import { RUSH } from "@chessroyale/core";
import { describe, expect, it } from "vitest";
import { botCommands, newBattle, newBotMemory, step, type BotSkill } from "@chessroyale/chess/rush";
import { player } from "../src/rush/players.ts";
import { WAYS } from "../src/rush/ways.ts";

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
