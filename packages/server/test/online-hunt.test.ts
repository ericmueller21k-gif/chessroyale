import { appendFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { quickSearches } from "../../chess/test/boss-kit-lib.ts";
import { onlineHunt } from "./online-hunt-lib.ts";

vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));

/** The crash hunt online: `ONLINE_HUNT=0:2000 HUNT_OUT=<file> npx vitest run packages/server/test/online-hunt.test.ts` for more. */
const [from, to] = (process.env.ONLINE_HUNT ?? "0:12").split(":").map(Number) as [number, number];
let undo: () => void;
beforeAll(() => void (undo = quickSearches()));
afterAll(() => undo?.());

describe("the crash hunt, online", () => {
  it(`matches ${from} to ${to}: people dropping, coming back, lagging and leaving; no exception, no match that never ends, no wrong result`, async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const bad: string[] = [];
    for (let n = from; n < to; n++) {
      const run = await onlineHunt(n);
      if (process.env.HUNT_OUT) appendFileSync(process.env.HUNT_OUT, JSON.stringify(run) + "\n");
      bad.push(...run.failures);
    }
    expect(bad.slice(0, 6).join("\n\n")).toBe("");
  }, 7_200_000);

  it("the same number plays the same match: a find can be played again", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const [a, b] = [await onlineHunt(0), await onlineHunt(0)];
    expect(b).toEqual(a);
  }, 60_000);
});
