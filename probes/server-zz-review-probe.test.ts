import { describe, expect, it } from "vitest";
import { cupId, startOnOrAfter } from "@chessroyale/core";
import { createGuest, ensureSchema, getUser, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { advancePayouts, applyResult, checkIn, decidePrize, ensureEvents, entriesOf, eventRow, finishEvent, gamesOf, planRound, register, startRound, type DeepCheck } from "../src/events.ts";
import { memoryDb } from "./memory-db.ts";

// Review probes for #1187 (not part of the PR).
const DAY = 86_400_000;
const START = startOnOrAfter(Date.UTC(2026, 11, 3));
const ID = cupId(START);
async function setup() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  await ensureEvents(sql, START - 2 * 3_600_000);
  return sql;
}
async function player(sql: Sql, name: string, rating: number): Promise<User> {
  const made = START - 30 * DAY;
  const g = await createGuest(sql, made, name);
  const u = await signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, made);
  await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, ?, 60, 12, 0, 0, 0, 500)", u.id, rating);
  return (await getUser(sql, u.id))!;
}
async function playRound(sql: Sql, now: number, win: (w: string, b: string) => "1-0" | "0-1") {
  const ev = (await eventRow(sql, ID))!;
  const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
  const round = ev.round + 1;
  const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C${round}${i}` }));
  await startRound(sql, ID, round, boards, plan.bye, now);
  for (const b of boards) await applyResult(sql, ID, { round, board: b.board, code: b.code, result: win(b.white, b.black), reason: "checkmate", gameId: null, endedAt: now + 1000, seen: { w: true, b: true } });
}
const coins = async (sql: Sql, u: User) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", u.id))?.coins ?? 0;

describe("review probes", () => {
  it("P1: 1st disqualified after 2nd..8th were paid by the checks: who gets 1st's coins and the chest?", async () => {
    const sql = await setup();
    const ps: User[] = [];
    for (let i = 0; i < 32; i++) {
      const u = await player(sql, `P${i + 1}`, 2400 - i * 20);
      expect((await register(sql, u, ID, "US", START - 5 * 60_000)).ok).toBe(true);
      ps.push(u);
    }
    await sql.run("UPDATE events SET status = 'running', rounds = 5 WHERE id = ?", ID);
    const seedOf = (id: string) => ps.findIndex((p) => p.id === id);
    for (let r = 0; r < 5; r++) await playRound(sql, START + r * 600_000, (w, b) => (seedOf(w) < seedOf(b) ? "1-0" : "0-1"));
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_600_000);
    const read: DeepCheck = async () => "read";
    const r = await advancePayouts(sql, START + 3_700_000, read);
    console.log("advance:", r);
    const before = await sql.all("SELECT user_id, place, coins, chest, status FROM event_payouts WHERE event_id = ? ORDER BY place", ID);
    console.log("before DQ", before.map((x: any) => `${seedOf(x.user_id) + 1}:${x.place}:${x.coins}:${x.chest}:${x.status}`).join(" "));
    // The person reviewing 1st finds the cheat: Disqualify.
    await decidePrize(sql, ID, ps[0]!.id, "disqualify", "admin:x", START + 3_800_000);
    await advancePayouts(sql, START + 3_900_000, read);
    const after = await sql.all("SELECT user_id, place, coins, chest, status FROM event_payouts WHERE event_id = ? ORDER BY place", ID);
    console.log("after DQ ", after.map((x: any) => `${seedOf(x.user_id) + 1}:${x.place}:${x.coins}:${x.chest}:${x.status}`).join(" "));
    const entries = await entriesOf(sql, ID);
    const newFirst = entries.find((e) => e.place === 1)!;
    console.log("new 1st in standings: P" + (seedOf(newFirst.user_id) + 1), "coins", await coins(sql, ps[seedOf(newFirst.user_id)]!));
    const chests = await sql.all("SELECT user_id FROM event_chests");
    console.log("chests granted:", chests.length);
    const firstPrize = after.find((x: any) => x.place === 1 && x.status !== "void");
    console.log("a live 1st-place payout row:", firstPrize ?? "NONE");
    expect(firstPrize).toBeUndefined(); // documents the bug: nobody is owed 1st place's 24,000 or the chest
  });

  it("P2: registered but missed check-in: can they still join round 2 (the page says 'You can still join until round 3 begins')?", async () => {
    const sql = await setup();
    const ps: User[] = [];
    for (let i = 0; i < 9; i++) ps.push(await player(sql, `Q${i + 1}`, 2000 - i * 10));
    // 8 sign up during check-in (checked in at once); Q9 signs up the day before and never checks in.
    for (const u of ps.slice(0, 8)) expect((await register(sql, u, ID, "US", START - 5 * 60_000)).ok).toBe(true);
    expect((await register(sql, ps[8]!, ID, "US", START - DAY)).ok).toBe(true);
    await sql.run("UPDATE events SET status = 'running', rounds = 7, round = 1, round_at = ? WHERE id = ?", START, ID);
    const reg = await register(sql, ps[8]!, ID, "US", START + 600_000);
    const ci = await checkIn(sql, ps[8]!.id, ID, START + 600_000);
    const e = (await entriesOf(sql, ID)).find((x) => x.user_id === ps[8]!.id)!;
    console.log("register:", reg, "checkIn:", ci, "checked_in_at:", e.checked_in_at);
    // A fresh account signing up now is checked in at once:
    const late = await player(sql, "Late", 1500);
    await register(sql, late, ID, "US", START + 600_000);
    console.log("fresh late joiner checked in:", (await entriesOf(sql, ID)).find((x) => x.user_id === late.id)!.checked_in_at !== null);
    expect(e.checked_in_at).toBeNull();
  });

  it("P3: an admin's one-place prize table (a special week) with 16 checked in: does the payout run?", async () => {
    const sql = await setup();
    const ps: User[] = [];
    for (let i = 0; i < 16; i++) {
      const u = await player(sql, `R${i + 1}`, 2400 - i * 20);
      await register(sql, u, ID, "US", START - 5 * 60_000);
      ps.push(u);
    }
    await sql.run("UPDATE events SET prizes = '[50000]' WHERE id = ?", ID);
    await sql.run("UPDATE events SET status = 'running', rounds = 4 WHERE id = ?", ID);
    const seedOf = (id: string) => ps.findIndex((p) => p.id === id);
    for (let r = 0; r < 4; r++) await playRound(sql, START + r * 600_000, (w, b) => (seedOf(w) < seedOf(b) ? "1-0" : "0-1"));
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_600_000);
    console.log("payout rows:", JSON.stringify(await sql.all("SELECT place, coins, status FROM event_payouts WHERE event_id = ? ORDER BY place", ID)));
    let err = "";
    try {
      await advancePayouts(sql, START + 3_700_000, async () => "read");
    } catch (e) {
      err = String(e);
    }
    console.log("advancePayouts:", err || "ok");
    expect(err).toContain("non-zero");
  });
});
