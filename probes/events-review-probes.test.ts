import { describe, expect, it } from "vitest";
import { cupId, startOnOrAfter } from "@chessroyale/core";
import { createGuest, ensureSchema, getUser, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { advancePayouts, applyResult, decidePrize, ensureEvents, entriesOf, eventRow, finishEvent, gamesOf, pagePublic, pastEvents, planRound, register, startRound, type DeepCheck } from "../src/events.ts";
import { setCase } from "../src/fairplay.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Probes for the review of the Weekly Cup (review.md on branch review/fable-events). Each test states what a player or the rules are
 * promised and FAILS on main as of 0a076cac. Copy this file to packages/server/test/ and run:
 *   npx vitest run packages/server/test/events-review-probes.test.ts
 * Nothing here changes the code under review.
 */

const DAY = 86_400_000;
const START = startOnOrAfter(Date.UTC(2026, 11, 3));
const ID = cupId(START);
const readDeep: DeepCheck = async () => "read";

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

async function field(sql: Sql, n: number) {
  const ps: User[] = [];
  for (let i = 0; i < n; i++) {
    const u = await player(sql, `P${i + 1}`, 2000 - i * 50);
    expect((await register(sql, u, ID, "US", START - 5 * 60_000)).ok).toBe(true);
    ps.push(u);
  }
  await sql.run("UPDATE events SET status = 'running', rounds = 3, checked_in = ? WHERE id = ?", n, ID);
  return ps;
}

async function playRound(sql: Sql, now: number, ps: User[]) {
  const ev = (await eventRow(sql, ID))!;
  const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
  const round = ev.round + 1;
  const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C${round}${i}` }));
  await startRound(sql, ID, round, boards, plan.bye, now);
  const seedOf = (id: string) => ps.findIndex((p) => p.id === id);
  for (const b of boards)
    await applyResult(sql, ID, { round, board: b.board, code: b.code, result: seedOf(b.white) < seedOf(b.black) ? "1-0" : "0-1", reason: "checkmate", gameId: null, endedAt: now + 1000, seen: { w: true, b: true } });
}

describe("the Weekly Cup: review probes (each fails on main)", () => {
  it("accounts that never connected to a game are not paid a prize", async () => {
    // Eight accounts check in (the minimum). One turns up; seven never open the app again. Round 1: the one who came wins by forfeit,
    // the other three boards are double forfeits. Round 2 can't be paired, so the event ends: 2 paid places for 8 checked in.
    const sql = await setup();
    const ps = await field(sql, 8);
    const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
    const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C1${i}` }));
    await startRound(sql, ID, 1, boards, null, START);
    for (const b of boards) {
      const came = { w: b.white === ps[0]!.id, b: b.black === ps[0]!.id };
      await applyResult(sql, ID, { round: 1, board: b.board, code: b.code, result: came.b ? "0-1" : "1-0", reason: "no_first_move", gameId: null, endedAt: START + 60_000, seen: came });
    }
    // (The clock's next step: nobody but P1 can be paired, so it finishes the event. event-do.ts pairNext.)
    expect(planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))).toBeNull();
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 120_000);
    // The cron: fair play's deep check has no games to read for anyone (every game was a forfeit), so it answers "read" at once.
    await advancePayouts(sql, START + 15 * 60_000, readDeep);
    const paid = await sql.all<{ user_id: string; coins: number; why: string | null }>("SELECT user_id, coins, why FROM event_payouts WHERE event_id = ? AND status = 'paid'", ID);
    const wallets = await sql.all<{ user_id: string; coins: number }>("SELECT user_id, coins FROM wallets WHERE coins > 0");
    // On main: seven accounts with 0 points that never connected share 2nd place and are each paid 1,715 coins, with no person asked.
    expect({ paid: paid.length, coinsOut: wallets.reduce((a, w) => a + w.coins, 0) }).toEqual({ paid: 0, coinsOut: 0 });
  });

  it("a winner disqualified after being paid is no longer shown as a winner", async () => {
    const sql = await setup();
    const ps = await field(sql, 8);
    for (let r = 0; r < 3; r++) await playRound(sql, START + r * 600_000, ps);
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_600_000);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    // A person pays 1st; a week later the cheat is found and the winner is disqualified from /admin/events' paid list.
    expect((await decidePrize(sql, ID, ps[0]!.id, "pay", "admin:e@x", START + 4_000_000)).ok).toBe(true);
    await decidePrize(sql, ID, ps[0]!.id, "disqualify", "admin:e@x", START + 7 * DAY);
    const past = await pastEvents(sql, START + 7 * DAY + 1);
    const page = await pagePublic(sql, (await eventRow(sql, ID))!, START + 7 * DAY + 1);
    // On main: Past winners still lists the disqualified player 1st, and the event's page shows their prize as "Paid" at 1st, beside the
    // new 1st.
    expect(past[0]!.top.map((t) => t.uid)).not.toContain(ps[0]!.id);
    expect(page.payouts!.filter((p) => p.place === 1 && p.status !== "void").map((p) => p.uid)).toEqual([ps[1]!.id]);
  });

  it("a player fair play bans after the event is disqualified from it (the Handbook: 'A player found cheating is disqualified and the places move up')", async () => {
    const sql = await setup();
    const ps = await field(sql, 16);
    for (let r = 0; r < 3; r++) await playRound(sql, START + r * 600_000, ps);
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_600_000);
    // Fair play's own page bans the player who finished 3rd (outside the 4 paid places' person look unless someone remembers the Cup).
    const third = (await entriesOf(sql, ID)).find((e) => e.place === 3)!;
    await setCase(sql, third.user_id, "banned", "engine", "review probe", START + 3_700_000);
    await advancePayouts(sql, START + 3_800_000, readDeep);
    const after = (await entriesOf(sql, ID)).find((e) => e.user_id === third.user_id)!;
    // On main: the ban doesn't touch the event. The banned player keeps 3rd in the standings, their wins still count against the players
    // they beat, and nobody below moves up until an admin also presses Disqualify on /admin/events.
    expect(after.struck).toBe(1);
  });
});
