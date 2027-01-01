import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { d1Sql, ensureSchema, createGuest } from "../src/accounts.ts";
import * as E from "../src/events.ts";
import { setCase } from "../src/fairplay.ts";
import { advancePayouts } from "../src/events.ts";
const { getPlatformProxy } = createRequire(import.meta.url)("wrangler");

// Review probe on the real local D1 (never merged): the upgrade with events in every state, then a part sign-off and a pay-anyway.
// Run with PROBE_CONFIG=<a wrangler.json with one D1 binding, DB>.
describe.skipIf(!process.env.PROBE_CONFIG)("real local D1", () => {
  it("upgrade and pay", async () => {
    const mf = await getPlatformProxy({ configPath: process.env.PROBE_CONFIG, persist: false });
    try {
      const d1 = mf.env.DB;
      const sql = d1Sql(d1);
      await ensureSchema(sql, {});
      await sql.run("ALTER TABLE event_payouts DROP COLUMN unread");
      await sql.run("UPDATE meta SET value = 'old' WHERE key = 'schema'");
      const us: string[] = [];
      for (let i = 0; i < 9; i++) us.push((await createGuest(sql, 1, `U${i}`)).user.id);
      for (const [id, st] of [["wc-2026-12-05", "done"], ["wc-2026-12-12", "checking"], ["wc-2026-12-19", "checking"], ["wc-2026-12-26", "running"], ["wc-2027-01-02", "scheduled"], ["wc-2026-11-28", "cancelled"]])
        await sql.run("INSERT INTO events (id, kind, starts_at, status, updated_at, signed_off_at) VALUES (?, 'weekly', 1, ?, 1, ?)", id, st, st === "done" ? 2 : null);
      const P: [string, number, string, string | null, number | null][] = [
        ["wc-2026-12-05", 0, "paid", null, 5], ["wc-2026-12-05", 1, "void", "Disqualified.", null], ["wc-2026-12-05", 8, "paid", "The deep check couldn't read 1 of their games.", 5],
        ["wc-2026-12-12", 2, "checked", null, null], ["wc-2026-12-12", 3, "checked", "The deep check couldn't read 2 of their games.", null], ["wc-2026-12-12", 4, "checked", "The checks didn't finish in 72 hours.", null],
        ["wc-2026-12-12", 5, "checked", "The payout failed: Error: x", null], ["wc-2026-12-12", 6, "checked", "The checks failed: Error: y", null], ["wc-2026-12-19", 7, "held", null, null],
      ];
      for (const [e, u, s, w, at] of P) await sql.run("INSERT INTO event_payouts (event_id, user_id, place, coins, chest, status, why, paid_at) VALUES (?, ?, ?, 1000, ?, ?, ?, ?)", e, us[u], u + 1, u === 2 ? 1 : 0, s, w, at);
      await ensureSchema(sql, {});
      console.log("D1 migrated", (await sql.all<any>("SELECT user_id, event_id, status, why, unread FROM event_payouts ORDER BY place")).map((r) => `${us.indexOf(r.user_id)} ${r.status} unread=${r.unread} ${r.why}`));
      // Run again: the one-time fill doesn't come back.
      await sql.run("UPDATE event_payouts SET unread = 0 WHERE user_id = ?", us[3]);
      await sql.run("UPDATE meta SET value = 'old2' WHERE key = 'schema'");
      await ensureSchema(sql, {});
      expect((await sql.first<any>("SELECT unread FROM event_payouts WHERE user_id = ?", us[3])).unread).toBe(0);
      const ev = "wc-2026-12-12";
      await setCase(sql, us[2]!, "pool", "detection", "x", 10, null, "1v1");
      console.log("D1 awaiting", (await E.awaitingSignOff(sql)).map((w) => [w.id, w.left, w.coins, w.waiting]));
      console.log("D1 signoff", await E.signOff(sql, ev, "a", 20));
      const f = (await E.signOffFacts(sql, (await E.eventRow(sql, ev))!, 21)).prizes;
      for (const x of f.filter((y) => y.p.waits)) {
        const c = E.waitingCardOf(x.p);
        console.log("D1 pay", x.p.waits, await Promise.all([E.payWaiting(sql, ev, x.p.user_id, "a", 22, c), E.payWaiting(sql, ev, x.p.user_id, "b", 22, c)]));
      }
      console.log("D1 end", (await E.eventRow(sql, ev))!.status, await sql.all("SELECT user_id, coins FROM wallets WHERE coins > 0"), await sql.all("SELECT by, action FROM event_log WHERE event_id = ?", ev), await sql.all("SELECT event_id FROM event_chests"));
      await advancePayouts(sql, 30, async () => "read");
    } finally {
      await mf.dispose();
    }
  }, 120_000);
});
