import { describe, expect, it } from "vitest";
import { WEEKLY_CUP, WEEKLY_CUP_TEXT, cupId, startOnOrAfter } from "@chessroyale/core";
import { createGuest, ensureSchema, getUser, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import {
  advancePayouts,
  applyResult,
  checkIn,
  comeBack,
  decidePrize,
  ensureEvents,
  entriesOf,
  eventRow,
  eventsList,
  finishEvent,
  gamesOf,
  openChest,
  pagePublic,
  planRound,
  register,
  startRound,
  unregister,
  withdraw,
  type DeepCheck,
} from "../src/events.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The Weekly Cup on the server (events.ts; docs/areas/events.md): sign-up's rules, a small event played through (pairing, results,
 * forfeits, the finish), the prizes held for fair play's checks and paid, a disqualification, the secret chest once per account, and the
 * ledger agreeing with every balance afterwards.
 */

const DAY = 86_400_000;
/** A start well after the accounts were made (they're 30 days old by then). */
const START = startOnOrAfter(Date.UTC(2026, 11, 3));
const ID = cupId(START);
const BEFORE = START - 2 * 60 * 60_000;

async function setup() {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  await ensureEvents(sql, BEFORE);
  return { sql, db };
}

/** A signed-in account `days` old with `games` rated 1 v 1 games. */
async function player(sql: Sql, name: string, { days = 30, games = 12, rating = 1500 }: { days?: number; games?: number; rating?: number } = {}): Promise<User> {
  const made = START - days * DAY;
  const g = await createGuest(sql, made, name);
  const u = await signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, made);
  if (games) await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, ?, 60, ?, 0, 0, 0, 500)", u.id, rating, games);
  return (await getUser(sql, u.id))!;
}

/** Plays a round: pairs it, writes it with made-up codes, then each game's result by `winner` (the higher seed by default). */
async function playRound(sql: Sql, now: number, result: (w: string, b: string) => "1-0" | "0-1" | "1/2-1/2" = () => "1-0") {
  const ev = (await eventRow(sql, ID))!;
  const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
  const round = ev.round + 1;
  const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C${round}${i}` }));
  expect(await startRound(sql, ID, round, boards, plan.bye, now)).toBe(true);
  for (const b of boards) await applyResult(sql, ID, { round, board: b.board, code: b.code, result: result(b.white, b.black), reason: "checkmate", gameId: null, endedAt: now + 1000, seen: { w: true, b: true } });
  return { round, boards, bye: plan.bye };
}

async function startEvent(sql: Sql, rounds = 3) {
  await sql.run("UPDATE events SET status = 'running', rounds = ?, checked_in = (SELECT COUNT(*) FROM event_entries WHERE event_id = ? AND checked_in_at IS NOT NULL) WHERE id = ?", rounds, ID, ID);
}

describe("signing up for the Weekly Cup", () => {
  it("an established account in the US signs up, unregisters, signs up again; check-in only in its window", async () => {
    const { sql } = await setup();
    const a = await player(sql, "Ann");
    expect(await register(sql, a, ID, "US", BEFORE)).toEqual({ ok: true });
    expect((await entriesOf(sql, ID)).map((e) => [e.name, e.checked_in_at])).toEqual([["Ann", null]]);
    expect((await checkIn(sql, a.id, ID, BEFORE)).ok).toBe(false);
    expect((await checkIn(sql, a.id, ID, START - 10 * 60_000)).ok).toBe(true);
    expect((await entriesOf(sql, ID))[0]!.checked_in_at).toBe(START - 10 * 60_000);
    await unregister(sql, a.id, ID, BEFORE);
    expect(await entriesOf(sql, ID)).toEqual([]);
    expect((await register(sql, a, ID, "CA", START - 5 * 60_000)).ok).toBe(true);
    // (Signing up in the last 15 minutes checks you in too.)
    expect((await entriesOf(sql, ID))[0]!.checked_in_at).toBe(START - 5 * 60_000);
  });
  it("refused, each with its line: a guest, another country, a new account, too few rated games, a pooled player (never named)", async () => {
    const { sql } = await setup();
    const guest = (await createGuest(sql, START - 40 * DAY, "Guest")).user;
    expect(await register(sql, guest, ID, "US", BEFORE)).toEqual({ ok: false, message: WEEKLY_CUP_TEXT.guest });
    const b = await player(sql, "Bo");
    expect(await register(sql, b, ID, "GB", BEFORE)).toEqual({ ok: false, message: WEEKLY_CUP_TEXT.region });
    expect(await register(sql, b, ID, null, BEFORE)).toEqual({ ok: false, message: WEEKLY_CUP_TEXT.region });
    const young = await player(sql, "New", { days: 2 });
    expect(await register(sql, young, ID, "US", BEFORE)).toEqual({ ok: false, message: WEEKLY_CUP_TEXT.young(WEEKLY_CUP.minAccountDays) });
    const few = await player(sql, "Few", { games: 4 });
    expect(await register(sql, few, ID, "US", BEFORE)).toEqual({ ok: false, message: WEEKLY_CUP_TEXT.games(4, WEEKLY_CUP.minRatedGames) });
    const pooled = await player(sql, "Pool");
    await sql.run("INSERT INTO fairplay_cases (user_id, status, opened_at, updated_at) VALUES (?, 'pool', ?, ?)", pooled.id, BEFORE, BEFORE);
    expect(await register(sql, pooled, ID, "US", BEFORE)).toEqual({ ok: false, message: WEEKLY_CUP_TEXT.ineligible });
  });
  it("one entry per person: an account that played from a device another entrant played from within 30 days can't sign up", async () => {
    const { sql } = await setup();
    const a = await player(sql, "Ann");
    const twin = await player(sql, "Twin");
    for (const u of [a, twin]) await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('dev1', ?, ?, ?)", u.id, BEFORE - DAY, BEFORE - DAY);
    expect((await register(sql, a, ID, "US", BEFORE)).ok).toBe(true);
    expect(await register(sql, twin, ID, "US", BEFORE)).toEqual({ ok: false, message: WEEKLY_CUP_TEXT.device });
  });
  it("sign-up isn't open before last week's event ends; the list says why", async () => {
    const { sql } = await setup();
    const a = await player(sql, "Ann");
    const later = startOnOrAfter(START + 1);
    const r = await register(sql, a, cupId(later), "US", BEFORE);
    expect(r).toEqual({ ok: false, message: WEEKLY_CUP_TEXT.notOpen });
    const list = await eventsList(sql, a, "US", BEFORE, false);
    expect(list.events.map((e) => e.id)).toEqual([ID, cupId(later)]);
    expect(list.refusal).toBeNull();
  });

  it("the list: a live or upcoming event comes before a called-off or cancelled one, which never pushes it out", async () => {
    const { sql } = await setup();
    const a = await player(sql, "Ann");
    for (const [id, at] of [["wc-1999-01-01", BEFORE - 60_000], ["wc-1999-01-02", BEFORE - 30_000]] as const)
      await sql.run("INSERT INTO events (id, kind, starts_at, status, updated_at) VALUES (?, 'weekly', ?, 'cancelled', ?)", id, at, BEFORE);
    const list = await eventsList(sql, a, "US", BEFORE, false);
    expect(list.events.map((e) => e.id)).toEqual([ID, cupId(startOnOrAfter(START + 1))]);
    await sql.run("UPDATE events SET status = 'running' WHERE id = 'wc-1999-01-02'");
    expect((await eventsList(sql, a, "US", BEFORE, false)).events.map((e) => e.id)).toEqual(["wc-1999-01-02", ID]);
  });
});

describe("a small Weekly Cup played through", () => {
  async function field(sql: Sql, n: number) {
    const ps: User[] = [];
    for (let i = 0; i < n; i++) {
      const u = await player(sql, `P${i + 1}`, { rating: 2000 - i * 50 });
      expect((await register(sql, u, ID, "US", START - 5 * 60_000)).ok).toBe(true);
      ps.push(u);
    }
    return ps;
  }
  const readDeep: DeepCheck = async () => "read";

  it("round 1 is top half against bottom half; a forfeit pauses the side that didn't move; a winner who never came makes it a double forfeit", async () => {
    const { sql } = await setup();
    const ps = await field(sql, 8);
    await startEvent(sql);
    const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
    expect(plan.pairs.map((p) => [p.white, p.black])).toEqual([
      [ps[0]!.id, ps[4]!.id],
      [ps[5]!.id, ps[1]!.id],
      [ps[2]!.id, ps[6]!.id],
      [ps[7]!.id, ps[3]!.id],
    ]);
    const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C1${i}` }));
    expect(await startRound(sql, ID, 1, boards, null, START)).toBe(true);
    // (A second step claiming the same round writes nothing.)
    expect(await startRound(sql, ID, 1, boards, null, START + 5)).toBe(false);
    // Board 1: Black never moved, White was there: White wins by forfeit, Black paused.
    await applyResult(sql, ID, { round: 1, board: 1, code: "C10", result: "1-0", reason: "no_first_move", gameId: null, endedAt: START + 60_000, seen: { w: true, b: false } });
    // Board 2: White never moved, and Black never came either: both lose, both paused.
    await applyResult(sql, ID, { round: 1, board: 2, code: "C11", result: "0-1", reason: "no_first_move", gameId: null, endedAt: START + 60_000, seen: { w: false, b: false } });
    // (A report from another game for the same board changes nothing.)
    expect(await applyResult(sql, ID, { round: 1, board: 3, code: "WRONG", result: "1-0", reason: "checkmate", gameId: null, endedAt: START, seen: { w: true, b: true } })).toBe(false);
    const games = await gamesOf(sql, ID);
    expect(games.find((g) => g.board === 1)).toMatchObject({ result: "1-0", forfeit: 1 });
    expect(games.find((g) => g.board === 2)).toMatchObject({ result: "0-0", forfeit: 1, reason: "no_show" });
    const paused = (await entriesOf(sql, ID)).filter((e) => e.paused).map((e) => e.user_id);
    expect(new Set(paused)).toEqual(new Set([ps[4]!.id, ps[5]!.id, ps[1]!.id]));
    // I'm back: paired again from the next round.
    await comeBack(sql, ps[4]!.id, ID);
    expect((await entriesOf(sql, ID)).find((e) => e.user_id === ps[4]!.id)!.paused).toBe(0);
  });

  it("three rounds, the finish, prizes held, fair play's checks, 1st to a person, the rest paid; the chest once per account", async () => {
    const { sql } = await setup();
    const ps = await field(sql, 8);
    await startEvent(sql, 3);
    // (The higher seed (lower P number) wins every game.)
    const seedOf = (id: string) => ps.findIndex((p) => p.id === id);
    for (let r = 0; r < 3; r++) await playRound(sql, START + r * 600_000, (w, b) => (seedOf(w) < seedOf(b) ? "1-0" : "0-1"));
    // A withdrawal after the last round changes nothing for the standings already played.
    await withdraw(sql, ps[7]!.id, ID, START + 3_000_000);
    const ev = (await eventRow(sql, ID))!;
    await finishEvent(sql, ev, START + 3_600_000);
    const done = (await eventRow(sql, ID))!;
    expect(done.status).toBe("checking");
    // 8 checked in: 2 paid places.
    expect(done.paid).toBe(2);
    const page = await pagePublic(sql, done, START + 3_600_000);
    expect(page.standings![0]!.uid).toBe(ps[0]!.id);
    expect(page.payouts!.map((p) => [p.uid, p.place, p.coins, p.chest, p.status])).toEqual([
      [ps[0]!.id, 1, 24_000, true, "checking"],
      [ps[1]!.id, 2, 12_000, false, "checking"],
    ]);
    // Fair play's checks: still being read, nothing moves; read, 2nd is paid, 1st goes to a person.
    expect(await advancePayouts(sql, START + 3_700_000, async () => "waiting")).toEqual({ paid: 0, person: 0 });
    expect(await advancePayouts(sql, START + 3_800_000, readDeep)).toEqual({ paid: 1, person: 1 });
    const coins = async (u: User) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", u.id))?.coins ?? 0;
    expect(await coins(ps[1]!)).toBe(12_000);
    expect(await coins(ps[0]!)).toBe(0);
    // A person pays 1st: the coins and the chest. Paying again changes nothing.
    expect((await decidePrize(sql, ID, ps[0]!.id, "pay", "admin:e@x", START + 4_000_000)).ok).toBe(true);
    expect((await decidePrize(sql, ID, ps[0]!.id, "pay", "admin:e@x", START + 4_000_001)).ok).toBe(false);
    expect(await coins(ps[0]!)).toBe(24_000);
    expect((await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM event_chests WHERE user_id = ?", ps[0]!.id))?.n).toBe(1);
    await advancePayouts(sql, START + 4_100_000, readDeep);
    expect((await eventRow(sql, ID))!.status).toBe("done");
    // The chest: a ride, once; again answers the same ride.
    const open = await openChest(sql, ps[0]!.id, START + 4_200_000, () => 0.3);
    expect(open.ok && !open.again).toBe(true);
    const again = await openChest(sql, ps[0]!.id, START + 4_300_000);
    expect(again.ok && again.again && open.ok && again.item.id === open.item.id).toBe(true);
    expect((await sql.first<{ crate: string }>("SELECT crate FROM items WHERE user_id = ?", ps[0]!.id))?.crate).toBe(WEEKLY_CUP.chestCrate);
    // Every balance and its ledger agree.
    for (const p of ps.slice(0, 2)) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
  });

  it("a disqualified winner: struck from the standings, their games forfeit wins, the prizes worked out again (a paid prize stays paid)", async () => {
    const { sql } = await setup();
    const ps = await field(sql, 8);
    await startEvent(sql, 3);
    const seedOf = (id: string) => ps.findIndex((p) => p.id === id);
    for (let r = 0; r < 3; r++) await playRound(sql, START + r * 600_000, (w, b) => (seedOf(w) < seedOf(b) ? "1-0" : "0-1"));
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_600_000);
    await decidePrize(sql, ID, ps[0]!.id, "disqualify", "admin:e@x", START + 3_700_000);
    const rows = await sql.all<{ user_id: string; place: number; status: string }>("SELECT user_id, place, status FROM event_payouts WHERE event_id = ? ORDER BY place, user_id", ID);
    expect(rows.find((r) => r.user_id === ps[0]!.id)?.status).toBe("void");
    const live = rows.filter((r) => r.status !== "void");
    expect(live[0]).toMatchObject({ place: 1 });
    expect(live.map((r) => r.user_id)).not.toContain(ps[0]!.id);
    const entries = await entriesOf(sql, ID);
    expect(entries.find((e) => e.user_id === ps[0]!.id)).toMatchObject({ struck: 1, place: null });
  });

  it("a second win pays the coins only: the chest is one per account, ever", async () => {
    const { sql } = await setup();
    const ps = await field(sql, 8);
    await sql.run("INSERT INTO event_chests (user_id, event_id, granted_at) VALUES (?, 'wc-2026-11-28', 1)", ps[0]!.id);
    await startEvent(sql, 3);
    const seedOf = (id: string) => ps.findIndex((p) => p.id === id);
    for (let r = 0; r < 3; r++) await playRound(sql, START + r * 600_000, (w, b) => (seedOf(w) < seedOf(b) ? "1-0" : "0-1"));
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_600_000);
    await decidePrize(sql, ID, ps[0]!.id, "pay", "admin:e@x", START + 3_700_000);
    expect((await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM event_chests WHERE user_id = ?", ps[0]!.id))?.n).toBe(1);
    expect((await sql.first<{ event_id: string }>("SELECT event_id FROM event_chests WHERE user_id = ?", ps[0]!.id))?.event_id).toBe("wc-2026-11-28");
    expect((await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", ps[0]!.id))?.coins).toBe(24_000);
  });
});
