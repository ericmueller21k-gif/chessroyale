import { appendFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// (The engine server's container needs the Workers runtime; nothing here reaches it.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/engine.ts", async (real) => ({ ...(await real<object>()), serverScoreAt: async () => null }));

/** One run on a worker just started: what it keeps in memory (ban checks, prices, when it last cleaned up) never comes from the run before. */
async function hunt(seed: number, faults: boolean) {
  vi.resetModules();
  const { default: worker } = await import("../src/index.ts");
  const { accountHunt } = await import("./account-hunt-lib.ts");
  return accountHunt(seed, worker as never, { faults });
}

/** The account hunt: `ACCOUNT_HUNT=0:300 HUNT_OUT=<file> npx vitest run packages/server/test/account-hunt.test.ts` for more (a few hundred at a time: each run's worker stays in memory). */
const [from, to] = (process.env.ACCOUNT_HUNT ?? "0:6").split(":").map(Number) as [number, number];

describe("the account hunt: random play against the account server, with a separate tally of what each account holds", () => {
  for (const faults of [false, true])
    it(`runs ${from} to ${to}${faults ? ", with database calls that fail or lose their answer" : ""}`, async () => {
      for (const m of ["log", "error", "warn"] as const) vi.spyOn(console, m).mockImplementation(() => undefined);
      const bad: string[] = [];
      for (let n = from; n < to; n++) {
        const run = await hunt(n, faults);
        if (process.env.HUNT_OUT) appendFileSync(process.env.HUNT_OUT, JSON.stringify(run) + "\n");
        bad.push(...run.failures);
      }
      expect(bad.slice(0, 5).join("\n\n")).toBe("");
    }, 7_200_000);

  it("the same number plays the same run: a find can be played again", async () => {
    for (const m of ["log", "error", "warn"] as const) vi.spyOn(console, m).mockImplementation(() => undefined);
    const [a, b] = [await hunt(1, true), await hunt(1, true)];
    expect(b).toEqual(a);
  }, 60_000);
});
