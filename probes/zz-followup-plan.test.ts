// The purge's plans and cost at scale (review of the #1169 follow-up). Copy into packages/server/test/ and run
// `npx vitest run packages/server/test/zz-followup-plan`: it prints both DELETEs' plans, the rows before and after, and the time.
import { describe, expect, it, vi } from "vitest";
import { ensureSchema } from "../src/accounts.ts";
import { purgeEvidence } from "../src/fairplay.ts";
import { memoryDb } from "./memory-db.ts";
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 1, 12);
describe("plan", () => {
  it("the purge's two deletes at scale", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const now = T0 + 200 * DAY;
    const stmts: string[] = ["BEGIN"];
    const add = (s: string) => stmts.push(s);
    // 60,000 closed/cleared cases, 2,000 pooled (500 deleted), 1,000 reviews (200 deleted), 1,000 banned (300 deleted).
    let n = 0;
    const kase = (st: string, live: boolean, deletedAt: number | null) => {
      const id = `u${n++}`;
      if (live) add(`INSERT INTO users (id, name, created_at, last_seen) VALUES ('${id}', 'P', ${T0}, ${T0})`);
      add(`INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES ('${id}', '${st}', 'r', ${T0}, ${T0 + (n % 1000)})`);
      for (let k = 0; k < 6; k++) add(`INSERT INTO fairplay_log (user_id, at, action, by, reason) VALUES ('${id}', ${T0 + k}, 'note', 'detection', 'x')`);
      if (deletedAt) add(`INSERT INTO fairplay_log (user_id, at, action, by, reason) VALUES ('${id}', ${deletedAt}, 'account deleted', 'player', 'x')`);
      if (st !== "closed" && st !== "cleared") for (let k = 0; k < 3; k++) add(`INSERT INTO fairplay_identities (kind, hash, user_id, at) VALUES ('email', 'h${n}-${k}', '${id}', ${T0})`);
      for (let k = 0; k < 4; k++) add(`INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('d${(n * 7 + k) % 50000}', '${id}', ${T0}, ${T0})`);
    };
    for (let i = 0; i < 60000; i++) kase(i % 2 ? "closed" : "cleared", true, null);
    for (let i = 0; i < 2000; i++) kase("pool", i >= 500, i < 500 ? (i < 250 ? T0 + 10 * DAY : T0 + 150 * DAY) : null);
    for (let i = 0; i < 1000; i++) kase("review", i >= 200, i < 200 ? T0 + 10 * DAY : null);
    for (let i = 0; i < 1000; i++) kase("banned", i >= 300, i < 300 ? T0 + 10 * DAY : null);
    add("COMMIT");
    for (const s of stmts) await sql.run(s);
    await sql.run("ANALYZE");
    const gone = `SELECT c.user_id FROM fairplay_cases c INDEXED BY fairplay_cases_status WHERE c.status IN ('review', 'pool') AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = c.user_id)
    AND EXISTS (SELECT 1 FROM fairplay_log d WHERE d.user_id = c.user_id AND d.action = 'account deleted' AND d.at <= ?)`;
    for (const t of ["fairplay_identities", "fairplay_devices"]) {
      const plan = await sql.all<{ detail: string }>(`EXPLAIN QUERY PLAN DELETE FROM ${t} WHERE user_id IN (${gone})`, now - 90 * DAY);
      console.log(t, "\n  " + plan.map((p) => p.detail).join("\n  "));
    }
    const before = [(await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM fairplay_identities"))!.n, (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM fairplay_devices"))!.n];
    const t0 = performance.now();
    await purgeEvidence(sql, now, true);
    const ms = performance.now() - t0;
    const after = [(await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM fairplay_identities"))!.n, (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM fairplay_devices"))!.n];
    console.log("rows", before, "->", after, "purge ms", ms.toFixed(1));
    // 250 deleted pooled past 90 days + 200 deleted reviews: 450 accounts' 3 identities and 4 devices.
    expect([before[0]! - after[0]!, before[1]! - after[1]!]).toEqual([450 * 3, 450 * 4]);
  }, 300_000);
});
