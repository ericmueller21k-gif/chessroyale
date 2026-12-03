import { describe, expect, it } from "vitest";
import { cupId, startOnOrAfter } from "@chessroyale/core";
import { createGuest, ensureSchema, getUser, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { advancePayouts, applyResult, decidePrize, ensureEvents, entriesOf, eventRow, finishEvent, gamesOf, planRound, register, startRound, type DeepCheck } from "../src/events.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { memoryDb } from "./memory-db.ts";

// Delta-review probes for #1187 (not part of the PR): payouts after one or two disqualifications, in production's order.
const DAY = 86_400_000;
const START = startOnOrAfter(Date.UTC(2026, 11, 3));
const ID = cupId(START);
const read: DeepCheck = async () => "read";
async function player(sql: Sql, name: string, rating: number): Promise<User> {
  const made = START - 30 * DAY;
  const g = await createGuest(sql, made, name);
  const u = await signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, made);
  await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, ?, 60, 12, 0, 0, 0, 500)", u.id, rating);
  return (await getUser(sql, u.id))!;
}
async function played(n = 32) {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  await ensureEvents(sql, START - 2 * 3_600_000);
  const ps: User[] = [];
  for (let i = 0; i < n; i++) {
    const u = await player(sql, `P${i + 1}`, 2400 - i * 20);
    expect((await register(sql, u, ID, "US", START - 5 * 60_000)).ok).toBe(true);
    ps.push(u);
  }
  await sql.run("UPDATE events SET status = 'running', rounds = 5, checked_in = ? WHERE id = ?", n, ID);
  const seedOf = (id: string) => ps.findIndex((p) => p.id === id);
  for (let r = 0; r < 5; r++) {
    const now = START + r * 600_000;
    const ev = (await eventRow(sql, ID))!;
    const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
    const round = ev.round + 1;
    const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C${round}${i}` }));
    await startRound(sql, ID, round, boards, plan.bye, now);
    for (const b of boards) await applyResult(sql, ID, { round, board: b.board, code: b.code, result: seedOf(b.white) < seedOf(b.black) ? "1-0" : "0-1", reason: "checkmate", gameId: null, endedAt: now + 1000, seen: { w: true, b: true } });
  }
  await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_600_000);
  return { sql, ps, seedOf };
}
const wallet = async (sql: Sql, id: string) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", id))?.coins ?? 0;
const table = async (sql: Sql, seedOf: (id: string) => number) =>
  (await sql.all<any>("SELECT * FROM event_payouts WHERE event_id = ? ORDER BY place, user_id", ID)).map((x) => `P${seedOf(x.user_id) + 1}:${x.place}:${x.coins}/${x.paid_coins}:${x.chest}:${x.status}`).join(" ");

describe("delta probes", () => {
  it("Q1: everyone paid (1st by a person), then 1st disqualified, then the new 1st disqualified too", async () => {
    const { sql, ps, seedOf } = await played();
    let t = START + 3_700_000;
    expect(await advancePayouts(sql, t, read)).toEqual({ paid: 7, person: 1 });
    expect((await decidePrize(sql, ID, ps[0]!.id, "pay", "admin", (t += 1000))).ok).toBe(true);
    await advancePayouts(sql, (t += 1000), read);
    console.log("all paid     ", await table(sql, seedOf));
    await decidePrize(sql, ID, ps[0]!.id, "disqualify", "admin", (t += 1000));
    await advancePayouts(sql, (t += 1000), read);
    console.log("after DQ P1  ", await table(sql, seedOf));
    // the two concurrent Pays of the new 1st
    const both = await Promise.all([decidePrize(sql, ID, ps[1]!.id, "pay", "a", (t += 1000)), decidePrize(sql, ID, ps[1]!.id, "pay", "b", t)]);
    console.log("two Pays at once:", both.map((b) => b.ok));
    await decidePrize(sql, ID, ps[1]!.id, "disqualify", "admin", (t += 1000));
    await advancePayouts(sql, (t += 1000), read);
    console.log("after DQ P2  ", await table(sql, seedOf));
    await decidePrize(sql, ID, ps[2]!.id, "pay", "admin", (t += 1000));
    await advancePayouts(sql, (t += 1000), read);
    console.log("end          ", await table(sql, seedOf));
    console.log("status", (await eventRow(sql, ID))!.status);
    const ops = await sql.all<{ op_id: string; delta: number; asset_kind: string }>("SELECT op_id, delta, asset_kind FROM ledger WHERE reason = 'event' ORDER BY op_id");
    console.log("ops", ops.map((o) => `${o.op_id.replace(ID, "E").replace(/:[0-9a-z-]{8,}/, ":acct")} ${o.asset_kind} ${o.delta}`).join(" | "));
    console.log("chests", (await sql.all<{ user_id: string }>("SELECT user_id FROM event_chests")).map((c) => "P" + (seedOf(c.user_id) + 1)));
    for (let i = 0; i < 12; i++) {
      const p = await sql.first<any>("SELECT * FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, ps[i]!.id);
      const w = await wallet(sql, ps[i]!.id);
      if (p && p.status !== "void") expect(w).toBe(p.paid_coins);
      expect(await ledgerMismatches(sql, ps[i]!.id)).toEqual([]);
    }
    console.log("wallets", (await Promise.all(ps.slice(0, 12).map((p) => wallet(sql, p.id)))).join(","));
  });
  it("Q2: the moved-up 2nd already owns a chest from an earlier week: coins only, and the row settles", async () => {
    const { sql, ps, seedOf } = await played();
    let t = START + 3_700_000;
    await advancePayouts(sql, t, read);
    await sql.run("INSERT INTO event_chests (user_id, event_id, granted_at) VALUES (?, 'wc-old', 1)", ps[1]!.id).catch((e) => console.log("chest insert", String(e)));
    await decidePrize(sql, ID, ps[0]!.id, "disqualify", "admin", (t += 1000));
    await advancePayouts(sql, (t += 1000), read);
    console.log("Q2 after DQ ", await table(sql, seedOf));
    console.log("Q2 pay", (await decidePrize(sql, ID, ps[1]!.id, "pay", "admin", (t += 1000))).ok, await wallet(sql, ps[1]!.id));
    await advancePayouts(sql, (t += 1000), read);
    console.log("Q2 end      ", await table(sql, seedOf), (await eventRow(sql, ID))!.status);
  });
  it("Q3: a held 3rd (reported: person) moves to 2nd, then a person holds and pays", async () => {
    const { sql, ps, seedOf } = await played();
    let t = START + 3_700_000;
    await sql.run("UPDATE event_payouts SET status = 'person', why = 'x' WHERE event_id = ? AND place = 3", ID);
    await advancePayouts(sql, t, read);
    await decidePrize(sql, ID, ps[1]!.id, "disqualify", "admin", (t += 1000));
    await advancePayouts(sql, (t += 1000), read);
    console.log("Q3 after DQ P2", await table(sql, seedOf));
  });
  it("Q4: a paid player held for a difference who a later strike moves out of the paid places", async () => {
    const { sql, ps, seedOf } = await played();
    let t = START + 3_700_000;
    await advancePayouts(sql, t, read);
    // (Stage it: P12 was paid 1,250 and is held for a difference, as after an earlier strike; then P1 is struck.)
    await sql.run("INSERT INTO event_payouts (event_id, user_id, place, coins, paid_coins, chest, status) VALUES (?, ?, 7, 2500, 1250, 0, 'held')", ID, ps[11]!.id);
    await decidePrize(sql, ID, ps[0]!.id, "disqualify", "admin", (t += 1000));
    const r = await sql.first<any>("SELECT place, coins, paid_coins, status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, ps[11]!.id);
    const e = (await entriesOf(sql, ID)).find((x) => x.user_id === ps[11]!.id)!;
    console.log("Q4 P12 row", JSON.stringify(r), "standing place", e.place);
  });
});
