import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// (The engine server is a Container, which needs the Workers runtime: the deep re-check's search is the fixture's.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/fairplay-engine.ts", () => ({ containerSearch: () => engineSearch }));

import worker from "../src/index.ts";
import { forgetSecrets } from "../src/api.ts";
import { forgetAlerts } from "../src/alerts.ts";
import { NOW, bossBattles, countingD1, deepMatches, engineSearch, lateGames, outside, shortJobs, world } from "./scheduled-fixture.ts";

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubGlobal("fetch", outside);
  forgetSecrets();
  forgetAlerts();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ENV = { ENGINE: {}, STRIPE_SECRET_KEY: "sk_test_51Fake", ALERT_WEBHOOK: "https://discord.com/api/webhooks/123456789/abc-DEF_1", ASSETS: { fetch: async () => new Response("{}") } };
/** One scheduled run to the end of all its work. */
async function run(DB: D1Database, at = NOW, env: Record<string, unknown> = {}) {
  vi.setSystemTime(at);
  const pending: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => void pending.push(p), passThroughOnException() {} } as unknown as ExecutionContext;
  await worker.scheduled({ scheduledTime: at } as ScheduledController, { DB, ...ENV, ...env } as never, ctx);
  while (pending.length) {
    let done = false;
    void pending.shift()!.finally(() => (done = true));
    while (!done) await vi.advanceTimersByTimeAsync(100);
  }
}

describe("the 15-minute scheduled run's D1 queries", () => {
  it("measured at its worst, job by job", async () => {
    const w = await world();
    await shortJobs(w);
    await bossBattles(w, 60);
    await deepMatches(w, 10, 5);
    await lateGames(w, 60);
    const { db, n } = countingD1(w.d1);
    await run(db);
    console.info(JSON.stringify(n));
    expect(n.queries).toBeGreaterThan(0);
  });
});
