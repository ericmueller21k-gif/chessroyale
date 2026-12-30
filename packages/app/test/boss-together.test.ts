import { describe, expect, it } from "vitest";
import { bossTogether } from "../src/game.ts";

/** Dec 30: a boss battle's end page says nothing of ranking to two or more real people; alone with bots it does, online. */
describe("bossTogether", () => {
  const match = (raid: boolean, ...bots: boolean[]) => ({ settings: { raid }, standings: () => bots.map((isBot, i) => ({ id: `p${i}`, isBot, out: i > 0 })) }) as unknown as Parameters<typeof bossTogether>[0];
  it("is two or more real people against a boss, whoever is out", () => {
    expect(bossTogether(match(true, false, false, false, false))).toBe(true);
    expect(bossTogether(match(true, false, false, true, true))).toBe(true);
    expect(bossTogether(match(true, false, true, true, true))).toBe(false);
    expect(bossTogether(match(false, false, false))).toBe(false);
  });
});
