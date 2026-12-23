import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { appendFileSync } from "node:fs";
import { StockfishMoves, quickSearches } from "../../chess/test/boss-kit-lib.ts";
import { hunt } from "./crash-hunt-lib.ts";

/**
 * The crash hunt (Dec 23, notes/briefs/crash-hunt.md): whole battles by the real rules code with everything mixed (crash-hunt-lib.ts), each
 * from its number alone. By hand, thousands: `HUNT=0:2000 HUNT_OUT=/tmp/hunt.jsonl npx vitest run packages/app/test/crash-hunt.test.ts`.
 */
const [from = 0, to = 24] = (process.env.HUNT ?? "0:24").split(":").map(Number);
const out = process.env.HUNT_OUT;
let sf: StockfishMoves;
let undo: () => void;
beforeAll(async () => {
  undo = quickSearches();
  sf = new StockfishMoves();
  await sf.init();
}, 30_000);
afterAll(() => {
  sf?.close();
  undo?.();
});

describe("the crash hunt", () => {
  it(`battles ${from} to ${to}: no exception, no illegal position, no turn that never ends, no wrong result`, async () => {
    const bad: string[] = [];
    for (let n = from; n < to; n++) {
      const run = await hunt(n, process.env.HUNT_SF === "0" ? null : sf);
      if (out) appendFileSync(out, JSON.stringify(run) + "\n");
      bad.push(...run.failures);
    }
    expect(bad.slice(0, 6).join("\n\n")).toBe("");
  }, 7_200_000);
});
