import { describe, expect, it, vi } from "vitest";
import { ensureSchema } from "../src/accounts.ts";
import { LINKED_SQL } from "../src/fairplay.ts";
import { memoryDb } from "./memory-db.ts";
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));

describe("plans", () => {
  it("prints", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const q = `SELECT o.user_id FROM fairplay_devices d JOIN fairplay_devices o ON o.device = d.device AND o.user_id != d.user_id
           JOIN fairplay_cases pc ON pc.user_id = o.user_id AND pc.status = 'pool' LEFT JOIN anticheat_pool ap ON ap.user_id = o.user_id
         WHERE d.user_id = ?1 AND ?2 > COALESCE(ap.since, pc.updated_at) LIMIT 1`;
    console.log("DEVICE", JSON.stringify(await sql.all(`EXPLAIN QUERY PLAN ${q}`, "u", 1), null, 0));
    // With many pooled cases and ANALYZE, as D1 might plan it
    for (let i = 0; i < 2000; i++) {
      await sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'pool', 'x', 1, 1)", `p${i}`);
      await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES (?, ?, 1, 1)", `d${i}`, `p${i}`);
    }
    for (let i = 0; i < 20000; i++) await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES (?, ?, 1, 1)", `x${i}`, `u${i}`);
    await sql.run("ANALYZE");
    console.log("DEVICE-ANALYZED", JSON.stringify(await sql.all(`EXPLAIN QUERY PLAN ${q}`, "u", 1), null, 0));
    const deep = `SELECT m.id FROM fairplay_matches m LEFT JOIN fairplay_cases c ON c.user_id = m.user_id WHERE m.deep_queued = 1 AND (c.status IS NOT NULL AND ${LINKED_SQL("c")})`;
    console.log("LINKED", JSON.stringify(await sql.all(`EXPLAIN QUERY PLAN ${deep}`), null, 0));
    expect(1).toBe(1);
  });
});
