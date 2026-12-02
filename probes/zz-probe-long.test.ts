import { afterEach, describe, expect, it, vi } from "vitest";
import { createGuest, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { caseOf, raiseCase, setCase } from "../src/fairplay.ts";
import { longPooled, openCases } from "../src/admin.ts";
import { deleteAccount } from "../src/account-data.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/engine.ts", async (real) => ({ ...(await real<object>()), serverScoreAt: async () => null }));
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 1, 12);
afterEach(() => vi.useRealTimers());
async function made(sql: Sql, name: string, at: number): Promise<User> {
  const g = await createGuest(sql, at, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, at);
}

describe("probes, the 14-day list", () => {
  it("P8: a pooled guest signed in to an account, with a later note: never on the long list (POOLED_SINCE falls back to updated_at)", async () => {
    const now = T0 + 30 * DAY;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const kim = await made(sql, "Kim", T0 - 30 * DAY);
    const g = await createGuest(sql, T0, "Guest");
    await setCase(sql, g.user.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
    await signInWithIdentity(sql, g.user, "email", "kim@example.com", {}, T0 + DAY);
    expect((await caseOf(sql, kim.id))?.status).toBe("pool");
    await raiseCase(sql, kim.id, "watch", "reports", "a cheating report", now - 2 * DAY);
    const pool = await sql.first<{ since: number }>("SELECT since FROM anticheat_pool WHERE user_id = ?", kim.id);
    console.log("pool row since (days ago):", pool ? (now - pool.since) / DAY : null);
    expect(await longPooled(sql, now)).toEqual([]);
  });

  it("P9: an account deleted while pooled sits at the top of the open list for good", async () => {
    const now = T0 + 400 * DAY;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const gone = await made(sql, "Gone", T0 - 30 * DAY);
    await setCase(sql, gone.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
    await deleteAccount(sql, gone, T0 + DAY);
    const open = await openCases(sql, now, "open");
    expect(open[0]).toMatchObject({ userId: gone.id, pooledDays: 400 });
  });
});
