import { describe, expect, it, vi } from "vitest";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false, countRecluseNoResult: async () => undefined }));
import { createGuest, ensureSchema, getUser, profile, setPuzzlesHidden } from "../src/accounts.ts";
import { handleAccountApi } from "../src/api.ts";
import { memoryDb } from "./memory-db.ts";

/** "Hide puzzles" is a switch on the account (Eric, Dec 26; docs/decisions/2026-12-26-hide-puzzles-whole.md). */
describe("the search screens' puzzles", () => {
  it("never chosen says nothing (the device's own choice stands); hidden, then shown, each account its own", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const [a, b] = [(await createGuest(sql, 1)).user.id, (await createGuest(sql, 2)).user.id];
    const read = async (id: string) => (await profile(sql, (await getUser(sql, id))!)).puzzlesHidden;
    expect(await read(a)).toBeUndefined();
    await setPuzzlesHidden(sql, a, true);
    expect([await read(a), await read(b)]).toEqual([true, undefined]);
    await setPuzzlesHidden(sql, a, false);
    expect(await read(a)).toBe(false);
  });

  it("POST /api/me/puzzles saves it, and GET /api/me carries it on every device; anything but yes or no is refused and saves nothing", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const { token } = await createGuest(sql, Date.now());
    const origin = "https://hunchess.com";
    const call = async (path: string, body?: unknown) => {
      const req = new Request(origin + path, { method: body ? "POST" : "GET", headers: { origin, cookie: `hc_session=${token}`, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
      const res = (await handleAccountApi(req, { DB: d1 } as never, (async () => new Response("{}")) as unknown as typeof fetch))!;
      return { status: res.status, body: (await res.json()) as { puzzlesHidden?: boolean } };
    };
    expect((await call("/api/me/puzzles", { hidden: "yes" })).status).toBe(400);
    expect((await call("/api/me")).body.puzzlesHidden).toBeUndefined();
    expect(await call("/api/me/puzzles", { hidden: true })).toEqual({ status: 200, body: { puzzlesHidden: true } });
    expect((await call("/api/me")).body.puzzlesHidden).toBe(true);
  });
});
