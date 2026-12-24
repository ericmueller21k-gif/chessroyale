import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { appendFileSync } from "node:fs";
import { quickSearches } from "../../chess/test/boss-kit-lib.ts";
import { loadOpenings } from "../src/solo.ts";
import { matchGlobals, matchHunt } from "./match-hunt-lib.ts";

/**
 * The crash hunt through the app's own matches (match-hunt-lib.ts), each from its number alone. By hand, thousands:
 * `MATCH_HUNT=0:2000 HUNT_OUT=/tmp/match.jsonl npx vitest run packages/app/test/match-hunt.test.ts`.
 */
const [from = 0, to = 12] = (process.env.MATCH_HUNT ?? "0:12").split(":").map(Number);
const out = process.env.HUNT_OUT;
let undo: (() => void)[] = [];
beforeAll(async () => {
  await loadOpenings();
  undo = [quickSearches(), matchGlobals()];
});
afterAll(() => undo.reverse().forEach((f) => f()));

describe("the crash hunt, through the app's matches", () => {
  it(`matches ${from} to ${to}: no exception, no match that never ends, no board the screen can't draw, no wrong result`, async () => {
    const bad: string[] = [];
    for (let n = from; n < to; n++) {
      const run = await matchHunt(n);
      if (out) appendFileSync(out, JSON.stringify(run) + "\n");
      bad.push(...run.failures);
    }
    expect(bad.slice(0, 6).join("\n\n")).toBe("");
  }, 7_200_000);
});
