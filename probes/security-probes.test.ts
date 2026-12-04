/**
 * The security review's unit probes (review/fable-security, Dec 4). Each passes today and shows the gap its finding names; a fix turns its
 * probe red, and the probe then becomes the fix's test with its expectation flipped.
 *
 * To run: copy to packages/server/test/ and `npx vitest run packages/server/test/security-probes.test.ts`.
 */
import { describe, expect, it, vi } from "vitest";
import { CAPACITY } from "@chessroyale/core";
import { ensureSchema } from "../src/accounts.ts";
import { RateLimiter, rateLimited } from "../src/limits.ts";
import { handleResidents } from "../src/residents.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const { crossOrigin } = await import("../src/index.ts");

describe("Must 3: the 1 v 1 deep check's route isn't in the residents' list of paths", () => {
  it("answers the program's /judge and /human, and nothing at /deep (null: the Worker's 404)", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    const key = "k".repeat(40);
    const ask = (path: string) => handleResidents(new Request(`https://hunchess.test/api/admin/residents${path}`, { headers: { "x-e2e-sql": key } }), { DB: d1, E2E_SQL: key } as never);
    expect((await ask("/judge"))?.status).toBe(200);
    expect((await ask("/human"))?.status).toBe(200);
    // The route's code is there (residents.ts: `url.pathname.endsWith("/deep")`), behind a list of paths that leaves it out.
    expect(await ask("/deep")).toBeNull();
  });
});

describe("Should 1: a WebSocket upgrade passes the one Origin check", () => {
  const at = (path: string, init: RequestInit) => {
    const request = new Request(`https://hunchess.com${path}`, init);
    return crossOrigin(request, new URL(request.url));
  };
  it("refuses a POST from another site, and passes that site's upgrade (a GET)", () => {
    expect(at("/api/lobby", { method: "POST", headers: { origin: "https://evil.example" } })).toBe(true);
    expect(at("/api/lobby/ABCDE/ws", { headers: { origin: "https://evil.example", upgrade: "websocket" } })).toBe(false);
    expect(at("/api/1v1/game/ABCDE/ws", { headers: { origin: "https://evil.example", upgrade: "websocket" } })).toBe(false);
  });
});

describe("Must 4 and Should 3: the limits an attacker meets", () => {
  it("one address may ask 10,000 times a minute of each Worker instance", () => {
    expect(CAPACITY.rateLimits.perIp).toEqual({ limit: 10_000, windowMs: 60_000 });
    let passed = 0;
    for (let i = 0; i < 10_000; i++) if (rateLimited({ ip: "203.0.113.9", session: null, play: false }, 1_000 + i) === null) passed++;
    expect(passed).toBe(10_000);
  });
  it("the per-account limits count the cookie's text: a new made-up cookie each time is never the same account", () => {
    const made = (i: number) => String(i).padStart(43, "a"); // shaped like a session token (limits.ts isSessionToken); never checked against D1
    let refused = 0;
    // PLAY's limit is 40 a minute per account: 400 asks from one address, each with its own cookie, all pass it.
    for (let i = 0; i < 400; i++) if (rateLimited({ ip: "203.0.113.10", session: made(i), play: true }, 5_000) !== null) refused++;
    expect(refused).toBe(0);
    // (The limiter itself is sound: the same key is refused past its limit.)
    const l = new RateLimiter(40, 60_000);
    expect(Array.from({ length: 41 }, () => l.hit("one", 0).ok).filter((ok) => !ok)).toHaveLength(1);
  });
});

describe("Should 4: room codes", () => {
  it("the routes take any five of A-Z and 2-9, three letters more than a code can hold", () => {
    const route = /^\/api\/lobby\/([A-Z2-9]{5})$/i; // index.ts
    const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // codes.ts
    expect(alphabet).toHaveLength(31);
    expect(31 ** 5).toBe(28_629_151);
    for (const never of ["OOOOO", "LLLLL", "IIIII"]) {
      expect(route.test(`/api/lobby/${never}`)).toBe(true);
      expect([...never].every((c) => alphabet.includes(c))).toBe(false);
    }
  });
});
