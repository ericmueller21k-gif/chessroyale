import { describe, expect, it, vi } from "vitest";
import { createGuest, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { caseOf, setCase } from "../src/fairplay.ts";
import { memoryDb } from "./memory-db.ts";
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 1, 12);

describe("probe", () => {
  it("P10: a pooled guest signing UP (a new email): is the new account's identity kept?", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const g = await createGuest(sql, T0, "Guest");
    await setCase(sql, g.user.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
    const acct = await signInWithIdentity(sql, g.user, "email", "newbie@example.com", {}, T0 + DAY);
    console.log("same id:", acct.id === g.user.id, "status:", (await caseOf(sql, acct.id))?.status);
    const rows = await sql.all("SELECT kind FROM fairplay_identities WHERE user_id = ?", acct.id);
    console.log("identity rows:", JSON.stringify(rows));
    expect(rows).toEqual([]);
  });
});
