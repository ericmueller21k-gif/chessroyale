import { afterEach, describe, expect, it, vi } from "vitest";
import { ROOM_LINE } from "@chessroyale/anticheat";
import { FAIRPLAY, NEEDS, WEEKLY_CUP, WEEKLY_CUP_TEXT, cupId, mulberry32, prizesFor, startOnOrAfter } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, getUser, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { forgetKept, handleEventsApi } from "../src/events-api.ts";
import type { Env } from "../src/index.ts";
import {
  advancePayouts,
  applyResult,
  awaitingSignOff,
  boardOrder,
  cardOf,
  checkIn,
  comeBack,
  cupRecord,
  disqualify,
  disqualifyBanned,
  ensureEvents,
  entriesOf,
  eventRow,
  eventsList,
  finishEvent,
  gamesOf,
  inCupPlay,
  openChest,
  pagePublic,
  pastEvents,
  payWaiting,
  planRound,
  playedGames,
  prizeChangeRefusal,
  register,
  removePlayer,
  setBoardResult,
  signOff,
  signOffFacts,
  signUpAtFor,
  standingsOf,
  startRound,
  undoDisqualify,
  waitingCardOf,
  unregister,
  withdraw,
  PRIZES_CHANGED,
  type DeepCheck,
} from "../src/events.ts";
import { eventDeepCheck } from "../src/fairplay-duel.ts";
import { caseOf, raiseCase, roomOnly, setCase } from "../src/fairplay.ts";
import { lockPool, notePooled } from "../src/fairplay-pool.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { needsYou } from "../src/needs.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The Weekly Cup on the server (events.ts; docs/areas/events.md): sign-up's rules, a small event played through (pairing, results,
 * forfeits, the finish), the prizes held for fair play's checks and paid only at a person's sign-off (the audit's look, then pay), the
 * prize floor, disqualifications and their undo (a fair-play ban too), a person's board result and removal, the secret chest once per
 * account, the list's reads, and the ledger agreeing with every balance afterwards. The review's three probes are tests here.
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

/** The hidden fields of an admin page's form for `action` (as a browser would post them). */
function hiddenOf(html: string, action: string): Record<string, string> {
  const form = html.match(new RegExp(`<form[^>]*action="/admin/events/${ID}/${action}"[^>]*>([\\s\\S]*?)</form>`))![1]!;
  return Object.fromEntries([...form.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]*)"/g)].map((m) => [m[1]!, m[2]!.replace(/&quot;/g, '"').replace(/&amp;/g, "&")]));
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
  it("refused, each with its line: a guest, another country, a new account, too few rated games; held by fair play, never (review M5)", async () => {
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
    // (A pooled or reviewed player signs up and plays like anyone: a line only they got would tell them they're held. Their prize goes
    // to a person.)
    for (const status of ["pool", "review", "watch"]) {
      const held = await player(sql, `Held${status}`);
      await sql.run("INSERT INTO fairplay_cases (user_id, status, opened_at, updated_at) VALUES (?, ?, ?, ?)", held.id, status, BEFORE, BEFORE);
      expect((await eventsList(sql, held, "US", BEFORE, false)).refusal).toBeNull();
      expect(await register(sql, held, ID, "US", BEFORE)).toEqual({ ok: true });
    }
  });
  it("one entry per person: an account that played from a device another entrant played from within 30 days can't sign up", async () => {
    const { sql } = await setup();
    const a = await player(sql, "Ann");
    const twin = await player(sql, "Twin");
    for (const u of [a, twin]) await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('dev1', ?, ?, ?)", u.id, BEFORE - DAY, BEFORE - DAY);
    expect((await register(sql, a, ID, "US", BEFORE)).ok).toBe(true);
    expect(await register(sql, twin, ID, "US", BEFORE)).toEqual({ ok: false, message: WEEKLY_CUP_TEXT.device });
  });
  it("two accounts on one device signing up at once: only one gets in (review S3)", async () => {
    const { sql } = await setup();
    const a = await player(sql, "Ann");
    const twin = await player(sql, "Twin");
    for (const u of [a, twin]) await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('dev1', ?, ?, ?)", u.id, BEFORE - DAY, BEFORE - DAY);
    const both = await Promise.all([register(sql, a, ID, "US", BEFORE), register(sql, twin, ID, "US", BEFORE)]);
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect(both.find((r) => !r.ok)).toEqual({ ok: false, message: WEEKLY_CUP_TEXT.device });
    expect(await entriesOf(sql, ID)).toHaveLength(1);
  });
  it("registered but missed check-in: joins while late join is open, as a late joiner; after round 3 begins, closed (review M3)", async () => {
    const { sql } = await setup();
    const q = await player(sql, "Quinn");
    const r = await player(sql, "Rae");
    const s = await player(sql, "Sam");
    for (const u of [q, r, s]) expect((await register(sql, u, ID, "US", START - DAY)).ok).toBe(true);
    await sql.run("UPDATE events SET status = 'running', rounds = 7, round = 1, round_at = ? WHERE id = ?", START, ID);
    // (Join now: a sign-up again, which checks in; or Check in itself.)
    expect(await register(sql, q, ID, "US", START + 600_000)).toEqual({ ok: true });
    expect(await checkIn(sql, r.id, ID, START + 600_000)).toEqual({ ok: true });
    const entries = await entriesOf(sql, ID);
    expect([q, r, s].map((u) => entries.find((e) => e.user_id === u.id)!.checked_in_at)).toEqual([START + 600_000, START + 600_000, null]);
    expect(planRound(entries, [])!.pairs).toHaveLength(1);
    // Round 3 under way: late join has closed.
    await sql.run("UPDATE events SET round = 3 WHERE id = ?", ID);
    expect(await register(sql, s, ID, "US", START + 3_000_000)).toEqual({ ok: false, message: WEEKLY_CUP_TEXT.closed });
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
  afterEach(() => {
    vi.useRealTimers();
  });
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

  const coinsOf = async (sql: Sql, id: string) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", id))?.coins ?? 0;
  const higherSeedWins = (ps: User[]) => (w: string, b: string) => (ps.findIndex((p) => p.id === w) < ps.findIndex((p) => p.id === b) ? "1-0" : "0-1") as "1-0" | "0-1";
  /** A field of `n` played through `rounds` rounds (the higher seed always winning) and finished at START + 1 h. */
  async function played(n: number, rounds: number) {
    const { sql } = await setup();
    const ps = await field(sql, n);
    await startEvent(sql, rounds);
    for (let r = 0; r < rounds; r++) await playRound(sql, START + r * 600_000, higherSeedWins(ps));
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_600_000);
    return { sql, ps };
  }

  it("look, then pay: the checks pay nothing; a person's sign-off pays every place at once, once; the chest once per account (the audit's first change)", async () => {
    const { sql, ps } = await played(8, 3);
    // A withdrawal after the last round changes nothing for the standings already played.
    await withdraw(sql, ps[7]!.id, ID, START + 3_000_000);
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
    // Fair play's checks: still being read, nothing moves, and the sign-off is refused.
    expect(await advancePayouts(sql, START + 3_700_000, async () => "waiting")).toEqual({ checked: 0 });
    expect(await signOff(sql, ID, "admin:e@x", START + 3_750_000)).toEqual({ ok: false, message: "Fair play's checks are still running.", paid: 0 });
    expect(await awaitingSignOff(sql)).toEqual([]);
    // Read: every prize checked, and still nothing paid (the cron pays nobody).
    expect(await advancePayouts(sql, START + 3_800_000, readDeep)).toEqual({ checked: 2 });
    expect([await coinsOf(sql, ps[0]!.id), await coinsOf(sql, ps[1]!.id)]).toEqual([0, 0]);
    expect((await awaitingSignOff(sql)).map((e) => e.id)).toEqual([ID]);
    // A person signs it off: both places paid at once, the coins and the chest; the event is done. Signing off again pays nothing.
    expect(await signOff(sql, ID, "admin:e@x", START + 4_000_000)).toEqual({ ok: true, paid: 2 });
    expect(await signOff(sql, ID, "admin:e@x", START + 4_000_001)).toEqual({ ok: false, message: "That event isn't waiting for sign-off.", paid: 0 });
    expect([await coinsOf(sql, ps[0]!.id), await coinsOf(sql, ps[1]!.id)]).toEqual([24_000, 12_000]);
    expect((await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM event_chests WHERE user_id = ?", ps[0]!.id))?.n).toBe(1);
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

  it("two sign-offs at once pay each prize once", async () => {
    const { sql, ps } = await played(16, 4);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    const both = await Promise.all([signOff(sql, ID, "admin:a@x", START + 3_800_000), signOff(sql, ID, "admin:b@x", START + 3_800_001)]);
    const rows = await sql.all<{ user_id: string; coins: number; status: string }>("SELECT user_id, coins, status FROM event_payouts WHERE event_id = ?", ID);
    expect(both.reduce((a, r) => a + r.paid, 0)).toBe(rows.length);
    for (const r of rows) {
      expect(r.status).toBe("paid");
      expect(await coinsOf(sql, r.user_id)).toBe(r.coins);
    }
    for (const p of ps) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
  });

  it("the review's probe 1: accounts that never connected to a game are not paid, and nothing is paid with nobody asked", async () => {
    // Eight accounts check in (the minimum). One turns up; seven never open the app again. Round 1: the one who came wins by forfeit,
    // the other three boards are double forfeits. Round 2 can't be paired, so the event ends.
    const { sql } = await setup();
    const ps = await field(sql, 8);
    await startEvent(sql, 3);
    const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
    const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C1${i}` }));
    await startRound(sql, ID, 1, boards, null, START);
    for (const b of boards) {
      const came = { w: b.white === ps[0]!.id, b: b.black === ps[0]!.id };
      await applyResult(sql, ID, { round: 1, board: b.board, code: b.code, result: came.b ? "0-1" : "1-0", reason: "no_first_move", gameId: null, endedAt: START + 60_000, seen: came });
    }
    expect(planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))).toBeNull();
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 120_000);
    // (The one who came has a point, but from a forfeit: no game played over the board, so no prize either. The floor.)
    expect(await sql.all("SELECT user_id FROM event_payouts WHERE event_id = ?", ID)).toEqual([]);
    await advancePayouts(sql, START + 15 * 60_000, readDeep);
    const paid = await sql.all("SELECT user_id FROM event_payouts WHERE event_id = ? AND status = 'paid'", ID);
    const wallets = await sql.all<{ coins: number }>("SELECT coins FROM wallets WHERE coins > 0");
    expect({ paid: paid.length, coinsOut: wallets.reduce((a, w) => a + w.coins, 0) }).toEqual({ paid: 0, coinsOut: 0 });
    // (It still waits for a person, who signs off an event with no prizes: done, nothing paid.)
    expect((await awaitingSignOff(sql)).map((e) => e.id)).toEqual([ID]);
    expect(await signOff(sql, ID, "admin:e@x", START + DAY)).toEqual({ ok: true, paid: 0 });
    expect(await sql.all<{ coins: number }>("SELECT coins FROM wallets WHERE coins > 0")).toEqual([]);
  });

  it("the prize floor: a paid place whose player has 0 points, or only forfeits and byes, isn't paid, and nobody moves up into it", async () => {
    const { sql } = await setup();
    const ps = await field(sql, 8);
    await startEvent(sql, 1);
    // One round: P1 beats P5 over the board, P6's opponent P2 never comes (a forfeit win for P6), the other two boards are played.
    const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
    const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C1${i}` }));
    await startRound(sql, ID, 1, boards, null, START);
    for (const b of boards) {
      const forfeit = b.white === ps[1]!.id || b.black === ps[1]!.id;
      const p2White = b.white === ps[1]!.id;
      await applyResult(sql, ID, {
        round: 1,
        board: b.board,
        code: b.code,
        result: forfeit ? (p2White ? "0-1" : "1-0") : higherSeedWins(ps)(b.white, b.black),
        reason: forfeit ? "no_first_move" : "checkmate",
        gameId: null,
        endedAt: START + 60_000,
        seen: forfeit ? { w: !p2White, b: p2White } : { w: true, b: true },
      });
    }
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 120_000);
    // (Four players on 1 point: the 2 paid places go to the top two of them by the tiebreaks. A forfeit winner among them gets nothing.)
    const prizes = await sql.all<{ user_id: string; place: number }>("SELECT user_id, place FROM event_payouts WHERE event_id = ? ORDER BY place", ID);
    expect(prizes.map((p) => p.user_id)).not.toContain(ps[5]!.id);
    for (const p of prizes) expect(playedGames(await gamesOf(sql, ID), p.user_id).length).toBeGreaterThan(0);
  });

  it("disqualified before the sign-off: struck, the places and prizes worked out again with nothing paid yet; undone, back as it was", async () => {
    const { sql, ps } = await played(8, 3);
    await advancePayouts(sql, START + 3_650_000, readDeep);
    expect((await disqualify(sql, ID, ps[0]!.id, "admin:e@x", START + 3_700_000, "engine")).ok).toBe(true);
    const rows = await sql.all<{ user_id: string; place: number; coins: number; chest: number; status: string }>("SELECT * FROM event_payouts WHERE event_id = ? ORDER BY place, user_id", ID);
    expect(rows.find((r) => r.user_id === ps[0]!.id)?.status).toBe("void");
    const live = rows.filter((r) => r.status !== "void");
    expect(live.map((r) => r.place)).toContain(1);
    expect(live.map((r) => r.user_id)).not.toContain(ps[0]!.id);
    expect(live.find((r) => r.place === 1)).toMatchObject({ coins: expect.any(Number), chest: 1 });
    expect((await entriesOf(sql, ID)).find((e) => e.user_id === ps[0]!.id)).toMatchObject({ struck: 1, place: null });
    // (A player moved into a paid place waits for their checks before the sign-off.)
    expect(live.filter((r) => r.status === "held").length).toBeGreaterThan(0);
    expect((await signOff(sql, ID, "admin:e@x", START + 3_710_000)).ok).toBe(false);
    // Undone: the places and prizes as they were, nothing paid.
    const before = await sql.all("SELECT user_id, place, coins, chest FROM event_payouts WHERE event_id = ? AND status != 'void' ORDER BY place", ID);
    expect((await undoDisqualify(sql, ID, ps[0]!.id, "admin:e@x", START + 3_720_000)).ok).toBe(true);
    const after = await sql.all<{ user_id: string; place: number; coins: number; chest: number }>("SELECT user_id, place, coins, chest FROM event_payouts WHERE event_id = ? AND status != 'void' ORDER BY place", ID);
    expect(after.map((r) => [r.user_id, r.place, r.coins, r.chest])).toEqual([
      [ps[0]!.id, 1, 24_000, 1],
      [ps[1]!.id, 2, 12_000, 0],
    ]);
    expect(after).not.toEqual(before);
    expect((await entriesOf(sql, ID)).find((e) => e.user_id === ps[0]!.id)).toMatchObject({ struck: 0, place: 1 });
    expect(await sql.all<{ coins: number }>("SELECT coins FROM wallets WHERE coins > 0")).toEqual([]);
    // (Each followed by rework's own line: its proof that its writes went in, the delta review's F3.)
    expect((await sql.all<{ action: string }>("SELECT action FROM event_log WHERE event_id = ? ORDER BY at, rowid", ID)).map((r) => r.action)).toEqual(["disqualify", "rework", "undo disqualify", "rework"]);
  });

  it("the review's probe 2: a winner disqualified after being paid is never shown as a winner or Paid; whoever moves up is owed the difference; undone, shown again", async () => {
    const { sql, ps } = await played(8, 3);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    expect((await signOff(sql, ID, "admin:e@x", START + 4_000_000)).ok).toBe(true);
    // A week later the cheat is found and the winner is disqualified from /admin/events' paid list.
    expect((await disqualify(sql, ID, ps[0]!.id, "admin:e@x", START + 7 * DAY)).ok).toBe(true);
    const past = await pastEvents(sql, START + 7 * DAY + 1);
    const page = await pagePublic(sql, (await eventRow(sql, ID))!, START + 7 * DAY + 1);
    expect(past[0]!.top.map((t) => t.uid)).not.toContain(ps[0]!.id);
    expect(page.payouts!.map((p) => p.uid)).not.toContain(ps[0]!.id);
    expect(page.standings!.map((s) => s.uid)).not.toContain(ps[0]!.id);
    // (The places move up: 2nd now shares 1st with a player who wasn't paid, 18,000 each, and is owed 6,000 more, waiting for a sign-off.
    // Nobody is paid yet, and the struck player keeps theirs until the take-back follow-up.)
    expect(page.payouts!.map((p) => [p.uid === ps[1]!.id, p.place, p.coins])).toEqual(expect.arrayContaining([[true, 1, 18_000], [false, 1, 18_000]]));
    expect((await awaitingSignOff(sql)).map((e) => [e.id, e.coins])).toEqual([]);
    await advancePayouts(sql, START + 7 * DAY + 2, readDeep);
    expect((await awaitingSignOff(sql)).map((e) => [e.id, e.left, e.coins])).toEqual([[ID, 2, 24_000]]);
    expect([await coinsOf(sql, ps[0]!.id), await coinsOf(sql, ps[1]!.id)]).toEqual([24_000, 12_000]);
    expect(await sql.first("SELECT status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, ps[0]!.id)).toEqual({ status: "void" });
    // Undone: back as it was.
    expect((await undoDisqualify(sql, ID, ps[0]!.id, "admin:e@x", START + 8 * DAY)).ok).toBe(true);
    const back = await pagePublic(sql, (await eventRow(sql, ID))!, START + 8 * DAY);
    expect(back.payouts!.map((p) => [p.uid, p.place, p.status])).toEqual([
      [ps[0]!.id, 1, "paid"],
      [ps[1]!.id, 2, "paid"],
    ]);
    expect((await pastEvents(sql, START + 8 * DAY))[0]!.top[0]!.uid).toBe(ps[0]!.id);
    for (const p of ps.slice(0, 2)) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
  });

  it("disqualified before the sign-off, cleared after it: their prize goes through the checks and a sign-off of its own; the others stay as paid", async () => {
    const { sql, ps } = await played(8, 3);
    await disqualify(sql, ID, ps[0]!.id, "admin:e@x", START + 3_650_000);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    expect((await signOff(sql, ID, "admin:e@x", START + 3_800_000)).ok).toBe(true);
    const paidBefore = await sql.all<{ user_id: string; coins: number }>("SELECT user_id, coins FROM event_payouts WHERE event_id = ? AND status = 'paid' ORDER BY user_id", ID);
    expect(paidBefore.map((r) => r.user_id)).not.toContain(ps[0]!.id);
    // Cleared a week later: 1st again, owed 1st's prize and the chest, waiting for its checks and a sign-off.
    expect((await undoDisqualify(sql, ID, ps[0]!.id, "admin:e@x", START + 7 * DAY)).ok).toBe(true);
    expect((await eventRow(sql, ID))!.status).toBe("checking");
    expect(await sql.first("SELECT place, coins, chest, status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, ps[0]!.id)).toEqual({ place: 1, coins: 24_000, chest: 1, status: "held" });
    expect((await signOff(sql, ID, "admin:e@x", START + 7 * DAY + 1)).ok).toBe(false);
    await advancePayouts(sql, START + 7 * DAY + 2, readDeep);
    expect(await signOff(sql, ID, "admin:e@x", START + 7 * DAY + 3)).toEqual({ ok: true, paid: 1 });
    expect(await coinsOf(sql, ps[0]!.id)).toBe(24_000);
    // (The others keep what they were paid.)
    for (const r of paidBefore) expect(await coinsOf(sql, r.user_id)).toBe(r.coins);
    for (const p of ps) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
  });

  it("the review's probe 3: a player fair play bans after the event is disqualified from it, before the sign-off", async () => {
    const { sql } = await played(16, 3);
    const third = (await entriesOf(sql, ID)).find((e) => e.place === 3)!;
    await setCase(sql, third.user_id, "banned", "engine", "review probe", START + 3_700_000);
    await advancePayouts(sql, START + 3_800_000, readDeep);
    const after = (await entriesOf(sql, ID)).find((e) => e.user_id === third.user_id)!;
    expect(after.struck).toBe(1);
    expect(await sql.first("SELECT status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, third.user_id)).toEqual({ status: "void" });
    expect((await sql.all<{ by: string }>("SELECT by FROM event_log WHERE event_id = ? AND action = 'disqualify'", ID)).map((r) => r.by)).toEqual(["fairplay:engine"]);
  });

  it("a fair-play ban while the event runs: disqualified, never paired again", async () => {
    const { sql } = await setup();
    const ps = await field(sql, 8);
    await startEvent(sql, 3);
    await playRound(sql, START, higherSeedWins(ps));
    await setCase(sql, ps[2]!.id, "banned", "admin:e@x", "engine", START + 700_000);
    expect((await entriesOf(sql, ID)).find((e) => e.user_id === ps[2]!.id)!.struck).toBe(1);
    const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
    expect(plan.pairs.flatMap((p) => [p.white, p.black])).not.toContain(ps[2]!.id);
  });

  it("an admin's one-place prize table with 16 checked in: one prize, never a prize of 0; a longer table pays more places (review M2)", async () => {
    const { sql } = await setup();
    const ps = await field(sql, 16);
    await sql.run("UPDATE events SET prizes = '[50000]' WHERE id = ?", ID);
    await startEvent(sql, 4);
    for (let r = 0; r < 4; r++) await playRound(sql, START + r * 600_000, higherSeedWins(ps));
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_600_000);
    expect((await eventRow(sql, ID))!.paid).toBe(1);
    expect(await sql.all("SELECT place, coins FROM event_payouts WHERE event_id = ?", ID)).toEqual([{ place: 1, coins: 50_000 }]);
    expect(await advancePayouts(sql, START + 3_700_000, readDeep)).toEqual({ checked: 1 });
    expect(await signOff(sql, ID, "admin:e@x", START + 3_800_000)).toEqual({ ok: true, paid: 1 });
    expect(await coinsOf(sql, ps[0]!.id)).toBe(50_000);
    // (Ten places for 16 checked in: one per 4, so 4 of them.)
    const { sql: sql2 } = await setup();
    const qs = await field(sql2, 16);
    await sql2.run("UPDATE events SET prizes = '[10,9,8,7,6,5,4,3,2,1]' WHERE id = ?", ID);
    await startEvent(sql2, 4);
    for (let r = 0; r < 4; r++) await playRound(sql2, START + r * 600_000, higherSeedWins(qs));
    await finishEvent(sql2, (await eventRow(sql2, ID))!, START + 3_600_000);
    expect((await sql2.all<{ coins: number }>("SELECT coins FROM event_payouts WHERE event_id = ? ORDER BY place", ID)).map((r) => r.coins)).toEqual([10, 9, 8, 7]);
  });

  it("a prize table can only go up once sign-up has opened; never once the event has started (the audit's promises)", async () => {
    const { sql } = await setup();
    const ev = (await eventRow(sql, ID))!;
    const before = signUpAtFor(ev) - 1;
    expect(prizeChangeRefusal(ev, [100], before)).toBeNull();
    expect(prizeChangeRefusal(ev, [0, 5], before)).toBe("Enter 1 to 16 whole numbers of coins, 1st place first.");
    expect(prizeChangeRefusal(ev, [100], BEFORE)).toBe("Sign-up is open, so the prize table can only go up.");
    expect(prizeChangeRefusal(ev, [...WEEKLY_CUP.prizes.slice(0, -1)], BEFORE)).toBe("Sign-up is open, so the prize table can only go up.");
    expect(prizeChangeRefusal(ev, [...WEEKLY_CUP.prizes, 500], BEFORE)).toBeNull();
    expect(prizeChangeRefusal(ev, WEEKLY_CUP.prizes.map((c) => c + 1), BEFORE)).toBeNull();
    // (Back to the settings' table from a higher one is a drop too.)
    expect(prizeChangeRefusal({ ...ev, prizes: JSON.stringify(WEEKLY_CUP.prizes.map((c) => c * 2)) }, null, BEFORE)).toBe("Sign-up is open, so the prize table can only go up.");
    expect(prizeChangeRefusal({ ...ev, status: "running" }, [...WEEKLY_CUP.prizes, 500], START)).toBe("The prizes can't change once the event has started.");
  });

  it("the checks: one that fails stays held and is tried again, past the hold time it's checked with its error; notes for unread games and reports", async () => {
    const { sql, ps } = await played(16, 4);
    const [second, third] = [ps[1]!.id, ps[2]!.id];
    const fourth = (await sql.all<{ user_id: string }>("SELECT user_id FROM event_payouts WHERE event_id = ? ORDER BY place, user_id", ID)).map((r) => r.user_id).find((u) => ![ps[0]!.id, second, third].includes(u))!;
    // (A report on one of 3rd's event games, by its code: no case raised.)
    const code = (await gamesOf(sql, ID)).find((g) => g.black_id && (g.white_id === third || g.black_id === third))!.code;
    await sql.run("INSERT INTO reports (reporter, target, reason, at, match) VALUES (?, ?, 'Cheating', ?, ?)", ps[9]!.id, third, START + 1000, code);
    const deep: DeepCheck = async (_s, _g, uid) => {
      if (uid === fourth) throw new Error("D1 hiccup");
      return uid === second ? { unread: 2 } : "read";
    };
    expect(await advancePayouts(sql, START + 3_700_000, deep)).toEqual({ checked: 3 });
    expect(await sql.first("SELECT status, why FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, fourth)).toEqual({ status: "held", why: null });
    // (The hold counts from its first try, START + 3_700_000: the delta review's F2.)
    expect(await advancePayouts(sql, START + 3_700_000 + WEEKLY_CUP.holdHours * 3_600_000 - 1, deep)).toEqual({ checked: 0 });
    expect(await advancePayouts(sql, START + 3_700_000 + WEEKLY_CUP.holdHours * 3_600_000, deep)).toEqual({ checked: 1 });
    const why = async (uid: string) => sql.first("SELECT status, why FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, uid);
    expect(await why(second)).toEqual({ status: "checked", why: "The deep check couldn't read 2 of their games." });
    expect(await why(fourth)).toEqual({ status: "checked", why: "The checks failed: Error: D1 hiccup" });
    // The sign-off page's facts: the report on 3rd, the field, the games.
    const facts = await signOffFacts(sql, (await eventRow(sql, ID))!, START + DAY);
    expect(facts.ready).toBe(true);
    expect(facts.prizes.find((x) => x.p.user_id === third)).toMatchObject({ reported: 1, fairPlay: null, rated: 12, ageDays: 31 });
    expect(facts.field).toMatchObject({ registered: 16, checkedIn: 16, played: 16, struck: 0, paid: 4 });
    expect(facts.games).toMatchObject({ boards: 32, played: 32, forfeits: 0, byes: 0 });
    expect(facts.prizes[0]!.games.map((g) => g.result)).toEqual(["W", "W", "W", "W"]);
  });

  it("the sign-off page's facts: devices shared among the paid places and with the field", async () => {
    const { sql, ps } = await played(8, 3);
    for (const [dev, u] of [["d1", ps[0]!], ["d1", ps[1]!], ["d2", ps[1]!], ["d2", ps[6]!]] as const)
      await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES (?, ?, ?, ?)", dev, u.id, START - 40 * DAY, START - 40 * DAY);
    const facts = await signOffFacts(sql, (await eventRow(sql, ID))!, START + DAY);
    expect(facts.prizes.map((x) => [x.name, x.sharedPaid, x.sharedField])).toEqual([
      ["P1", ["P2"], 0],
      ["P2", ["P1"], 1],
    ]);
    expect(facts.ready).toBe(false);
  });

  it("a second win pays the coins only: the chest is one per account, ever", async () => {
    const { sql } = await setup();
    const ps = await field(sql, 8);
    await sql.run("INSERT INTO event_chests (user_id, event_id, granted_at) VALUES (?, 'wc-2026-11-28', 1)", ps[0]!.id);
    await startEvent(sql, 3);
    for (let r = 0; r < 3; r++) await playRound(sql, START + r * 600_000, higherSeedWins(ps));
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_600_000);
    await advancePayouts(sql, START + 3_650_000, readDeep);
    await signOff(sql, ID, "admin:e@x", START + 3_700_000);
    expect((await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM event_chests WHERE user_id = ?", ps[0]!.id))?.n).toBe(1);
    expect((await sql.first<{ event_id: string }>("SELECT event_id FROM event_chests WHERE user_id = ?", ps[0]!.id))?.event_id).toBe("wc-2026-11-28");
    expect(await coinsOf(sql, ps[0]!.id)).toBe(24_000);
  });

  it("a ranked search is refused while you play in the Cup: your game on, or rounds still to pair; not paused, withdrawn or after your last game (the audit's issue 2)", async () => {
    const { sql } = await setup();
    const ps = await field(sql, 8);
    await startEvent(sql, 2);
    const a = ps[0]!.id;
    expect(await inCupPlay(sql, "nobody", START)).toBe(false);
    // (Started, round 1 not paired yet: rounds still to pair.)
    expect(await inCupPlay(sql, a, START)).toBe(true);
    const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
    const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C1${i}` }));
    await startRound(sql, ID, 1, boards, null, START);
    expect(await inCupPlay(sql, a, START)).toBe(true);
    for (const b of boards) await applyResult(sql, ID, { round: 1, board: b.board, code: b.code, result: "1-0", reason: "resign", gameId: null, endedAt: START + 1000, seen: { w: true, b: true } });
    // (Between rounds: another is still to be paired.)
    expect(await inCupPlay(sql, a, START)).toBe(true);
    await playRound(sql, START + 600_000);
    // (The last round's game over: free to play ranked.)
    expect(await inCupPlay(sql, a, START)).toBe(false);
    await sql.run("UPDATE events SET round = 1 WHERE id = ?", ID);
    await sql.run("UPDATE event_entries SET paused = 1 WHERE event_id = ? AND user_id = ?", ID, a);
    expect(await inCupPlay(sql, a, START)).toBe(false);
    await sql.run("UPDATE event_entries SET paused = 0, withdrawn_at = ? WHERE event_id = ? AND user_id = ?", START, ID, a);
    expect(await inCupPlay(sql, a, START)).toBe(false);
  });

  it("boards go by points, at random among the same points: round 1's never in hidden-rating order (the audit's promises)", async () => {
    const { sql } = await setup();
    const ps = await field(sql, 16);
    await startEvent(sql, 3);
    const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
    // (core's pairs come in ranked order: board 1 the two highest seeds' half.)
    expect(plan.pairs[0]!.white === ps[0]!.id || plan.pairs[0]!.black === ps[0]!.id).toBe(true);
    const rng = mulberry32(7);
    const orders = Array.from({ length: 20 }, () => boardOrder(plan.pairs, () => 0, rng).map((p) => plan.pairs.indexOf(p)));
    for (const o of orders) expect([...o].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(orders.filter((o) => o.join() === "0,1,2,3,4,5,6,7").length).toBeLessThan(2);
    expect(new Set(orders.map((o) => o[0])).size).toBeGreaterThan(3);
    // (Later rounds: the pairs on more points first, at random within them.)
    const pts = new Map(plan.pairs.flatMap((p, i) => [[p.white, i < 3 ? 2 : 1], [p.black, 0]] as [string, number][]));
    const later = boardOrder(plan.pairs, (u) => pts.get(u) ?? 0, rng);
    expect(later.slice(0, 3).map((p) => plan.pairs.indexOf(p)).sort()).toEqual([0, 1, 2]);
  });

  it("a stuck board: a person sets its result (decided without a game); a person removes a player, their game now lost by forfeit (the audit's issue 6)", async () => {
    const { sql } = await setup();
    const ps = await field(sql, 8);
    await startEvent(sql, 3);
    const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
    const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C1${i}` }));
    await startRound(sql, ID, 1, boards, null, START);
    expect(await setBoardResult(sql, ID, 1, 1, "2-0", "admin:e@x", START + 1)).toEqual({ ok: false, message: "Pick a result." });
    expect(await setBoardResult(sql, ID, 1, 1, "1/2-1/2", "admin:e@x", START + 2)).toEqual({ ok: true });
    expect(await setBoardResult(sql, ID, 1, 1, "1-0", "admin:e@x", START + 3)).toEqual({ ok: false, message: "That board isn't being played in this round." });
    const b2 = boards[1]!;
    expect((await removePlayer(sql, ID, b2.white, "admin:e@x", START + 4, "abusive")).ok).toBe(true);
    const games = await gamesOf(sql, ID);
    expect(games.find((g) => g.board === 1)).toMatchObject({ result: "1/2-1/2", reason: "admin", forfeit: 1 });
    expect(games.find((g) => g.board === 2)).toMatchObject({ result: "0-1", reason: "removed", forfeit: 1 });
    expect((await entriesOf(sql, ID)).find((e) => e.user_id === b2.white)!.withdrawn_at).toBe(START + 4);
    // (The game object reporting afterwards changes nothing.)
    expect(await applyResult(sql, ID, { round: 1, board: 2, code: b2.code, result: "1-0", reason: "checkmate", gameId: null, endedAt: START + 9, seen: { w: true, b: true } })).toBe(false);
    expect((await sql.all<{ action: string }>("SELECT action FROM event_log WHERE event_id = ? ORDER BY at", ID)).map((r) => r.action)).toEqual(["set result", "remove"]);
    void ps;
  });

  it("the admin page: the sign-off card with its facts and Sign off and pay all (greyed while checks run), Disqualify and Undo; a refused action says why", async () => {
    vi.setSystemTime(START + 4 * 3_600_000);
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    await ensureEvents(sql, BEFORE);
    const ps = await field(sql, 8);
    await startEvent(sql, 3);
    for (let r = 0; r < 3; r++) await playRound(sql, START + r * 600_000, higherSeedWins(ps));
    await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_600_000);
    const eric = await signInWithIdentity(sql, (await createGuest(sql, START, "Eric")).user, "email", "eric@example.com", {}, START);
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com" } as unknown as Env;
    const cookie = `hc_session=${await createSession(sql, eric.id, START)}`;
    const call = (path: string, init: RequestInit = {}) => {
      const url = new URL(`https://hunchess.test${path}`);
      return handleEventsApi(new Request(url, { ...init, headers: { cookie, ...(init.headers ?? {}) } }), env, url, () => undefined);
    };
    const form = (fields: Record<string, string>) => ({ method: "POST", body: new URLSearchParams(fields), headers: { "content-type": "application/x-www-form-urlencoded" } });
    const section = (html: string, from: string, to: string) => html.slice(html.indexOf(from), to ? html.indexOf(to) : undefined);
    let html = await (await call("/admin/events"))!.text();
    let card = section(html, "<h2>Waiting for sign-off</h2>", "<h2>This week and next</h2>");
    expect(card).toContain("Field: 8 registered, 8 checked in, 8 played at least one game over the board, 0 withdrew, 0 disqualified; 2 paid places.");
    expect(card).toContain("Games: 12 boards, 12 played over the board, 0 forfeits (0 with neither player there), 0 set by a person; 0 byes.");
    expect(card).toContain(`<a href="/admin/fairplay/case/${ps[0]!.id}">P1</a></td><td>24,000</td><td>yes</td><td class="wrap">checks running</td>`);
    expect(card).toContain('<button class="clear" disabled>Sign off and pay all</button>');
    // (Signing off now is refused, and the page says why.)
    const refused = (await call(`/admin/events/${ID}/signoff`, form({})))!;
    expect(refused.status).toBe(303);
    expect(new URL(refused.headers.get("location")!).searchParams.get("said")).toBe("Fair play's checks are still running.");
    await advancePayouts(sql, START + 3_700_000, readDeep);
    html = await (await call("/admin/events"))!.text();
    card = section(html, "<h2>Waiting for sign-off</h2>", "<h2>This week and next</h2>");
    expect(card).toContain('<button class="clear">Sign off and pay all</button>');
    expect(card).toContain(`action="/admin/events/${ID}/disqualify"`);
    // Disqualify 1st from the card, undo it, then sign off.
    expect((await call(`/admin/events/${ID}/disqualify`, form({ user: ps[0]!.id, note: "engine" })))!.status).toBe(303);
    html = await (await call("/admin/events"))!.text();
    expect(section(html, "<h2>Waiting for sign-off</h2>", "<h2>This week and next</h2>")).toContain(`action="/admin/events/${ID}/undo"`);
    expect((await call(`/admin/events/${ID}/undo`, form({ user: ps[0]!.id })))!.status).toBe(303);
    // (Their prize back goes through the checks once more, the cron's next run, before it can be signed off.)
    await advancePayouts(sql, START + 3_800_000, readDeep);
    // (Sign off sends the card's prizes: a post without them pays nothing and says why. The review's S1.)
    const bare = (await call(`/admin/events/${ID}/signoff`, form({})))!;
    expect(new URL(bare.headers.get("location")!).searchParams.get("said")).toBe(PRIZES_CHANGED);
    expect(await coinsOf(sql, ps[0]!.id)).toBe(0);
    html = await (await call("/admin/events"))!.text();
    card = section(html, "<h2>Waiting for sign-off</h2>", "<h2>This week and next</h2>");
    expect(card).toContain(`data-confirm="Sign off ${ID} and pay 2 prizes (36,000 coins) now?"`);
    expect((await call(`/admin/events/${ID}/signoff`, form(hiddenOf(card, "signoff"))))!.headers.get("location")).toBe("https://hunchess.test/admin/events");
    // Signed off: the paid list with Disqualify.
    html = await (await call("/admin/events"))!.text();
    const paid = section(html, "<h2>Signed off</h2>", "");
    expect(paid).toContain(`<a href="/admin/fairplay/case/${ps[0]!.id}">P1</a></td><td>24,000</td>`);
    expect(paid).toContain(`<a href="/admin/fairplay/case/${ps[1]!.id}">P2</a></td><td>12,000</td>`);
    expect(paid).toContain(`action="/admin/events/${ID}/disqualify"`);
    // (End early on an event that's over changes nothing, and isn't logged.)
    expect((await call(`/admin/events/${ID}/end`, form({ note: "x" })))!.status).toBe(303);
    expect((await eventRow(sql, ID))!.status).toBe("done");
    expect((await sql.all<{ action: string }>("SELECT action FROM event_log WHERE event_id = ? ORDER BY at, rowid", ID)).map((r) => r.action)).toEqual(["disqualify", "rework", "undo disqualify", "rework", "sign off"]);
    expect(await coinsOf(sql, ps[0]!.id)).toBe(24_000);
  });
});

describe("the list's reads (the audit's issue 7)", () => {
  /** An Sql that counts each call and its statements (a batch counts once, with its statements). */
  function counting(sql: Sql) {
    const seen: string[] = [];
    const wrap: Sql = {
      ...sql,
      first: (q, ...p) => (seen.push(q), sql.first(q, ...p)),
      all: (q, ...p) => (seen.push(q), sql.all(q, ...p)),
      run: (q, ...p) => (seen.push(q), sql.run(q, ...p)),
      batch: (s) => (seen.push(...s.map((x) => x.sql)), sql.batch(s)),
    } as Sql;
    return { wrap, seen };
  }

  it("GET /api/events writes nothing and reads at most 4 times for an entrant mid-event, 1 for a guest", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    // (No rows made by the read: a database without this week's has none until the cron makes them.)
    const empty = counting(sql);
    expect((await eventsList(empty.wrap, null, "US", BEFORE, false)).events).toEqual([]);
    expect(empty.seen.filter((q) => /^\s*(INSERT|UPDATE|DELETE)/i.test(q))).toEqual([]);
    await ensureEvents(sql, BEFORE);
    const ps: User[] = [];
    for (let i = 0; i < 8; i++) {
      const u = await player(sql, `P${i + 1}`, { rating: 2000 - i * 50 });
      expect((await register(sql, u, ID, "US", START - 5 * 60_000)).ok).toBe(true);
      ps.push(u);
    }
    await startEvent(sql, 3);
    const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
    const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C1${i}` }));
    await startRound(sql, ID, 1, boards, null, START);
    const me = counting(sql);
    const list = await eventsList(me.wrap, ps[0]!, "US", START + 1000, false);
    expect(list.you[ID]!.game).toMatchObject({ code: "C10", round: 1, board: 1, opponent: { name: "P5" } });
    expect(me.seen.filter((q) => /\b(INSERT|UPDATE|DELETE)\b/i.test(q))).toEqual([]);
    expect(me.seen.length).toBeLessThanOrEqual(4);
    const guest = counting(sql);
    await eventsList(guest.wrap, null, "US", START + 1000, false);
    expect(guest.seen.length).toBe(1);
  });
});

describe("the countdown at 0:00 (Dec 24)", () => {
  afterEach(() => {
    vi.useRealTimers();
    forgetKept();
  });
  it("the list says the event is running within seconds of its start, whenever its kept copy was read", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    await ensureEvents(sql, BEFORE);
    forgetKept();
    const env = { DB: d1 } as unknown as Env;
    const url = new URL("https://hunchess.test/api/events");
    const status = async (at: number) => {
      vi.setSystemTime(at);
      const r = (await handleEventsApi(new Request(url), env, url, () => undefined))!;
      return ((await r.json()) as { events: { id: string; status: string }[] }).events.find((e) => e.id === ID)?.status;
    };
    // (Somebody's ask just before the start, then the event starts.)
    expect(await status(START - 1_000)).toBe("scheduled");
    await startEvent(sql, 3);
    expect(await status(START + 2_500)).toBe("running");
  });
});

describe("the review of #1202: never pay a struck player, pay what the person saw (review/events-audit-fixes, its probes)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  const readDeep: DeepCheck = async () => "read";
  const coinsOf = async (sql: Sql, id: string) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", id))?.coins ?? 0;
  const paidIds = async (sql: Sql) => (await sql.all<{ user_id: string }>("SELECT user_id FROM event_payouts WHERE event_id = ? AND paid_at IS NOT NULL", ID)).map((r) => r.user_id);

  /** A field of `n` played through `rounds` rounds (the higher seed always wins, every game over the board), not finished yet. */
  async function playedUnfinished(n: number, rounds: number) {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    await ensureEvents(sql, BEFORE);
    const ps: User[] = [];
    for (let i = 0; i < n; i++) {
      const u = await player(sql, `P${i + 1}`, { rating: 2000 - i * 50 });
      expect((await register(sql, u, ID, "US", START - 5 * 60_000)).ok).toBe(true);
      ps.push(u);
    }
    await sql.run("UPDATE events SET status = 'running', rounds = ?, checked_in = ? WHERE id = ?", rounds, n, ID);
    const rank = (id: string) => ps.findIndex((p) => p.id === id);
    for (let r = 1; r <= rounds; r++) {
      const plan = planRound(await entriesOf(sql, ID), await gamesOf(sql, ID))!;
      const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C${r}-${i}` }));
      const at = START + (r - 1) * 600_000;
      expect(await startRound(sql, ID, r, boards, plan.bye, at)).toBe(true);
      for (const b of boards)
        await applyResult(sql, ID, { round: r, board: b.board, code: b.code, result: rank(b.white) < rank(b.black) ? "1-0" : "0-1", reason: "checkmate", gameId: null, endedAt: at + 1000, seen: { w: true, b: true } });
    }
    return { sql, d1, ps };
  }

  /** The same, finished at START + 1 h. */
  async function played(n: number, rounds: number) {
    const out = await playedUnfinished(n, rounds);
    expect(await finishEvent(out.sql, (await eventRow(out.sql, ID))!, START + 3_600_000)).toBe(true);
    return out;
  }

  it("S1: the sign-off pays only the prizes on the card the person signed off (a ban and the cron between the page and the tap)", async () => {
    vi.setSystemTime(START + 4 * 3_600_000);
    const { sql, d1 } = await played(16, 4);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    // The person opens /admin/events: the card lists these prizes, and its Sign off form is what they'll tap.
    const eric = await signInWithIdentity(sql, (await createGuest(sql, START, "Eric")).user, "email", "eric@example.com", {}, START);
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com" } as unknown as Env;
    const cookie = `hc_session=${await createSession(sql, eric.id, START)}`;
    const call = (path: string, init: RequestInit = {}) => {
      const url = new URL(`https://hunchess.test${path}`);
      return handleEventsApi(new Request(url, { ...init, headers: { cookie, ...(init.headers ?? {}) } }), env, url, () => undefined);
    };
    const post = (fields: Record<string, string>) => call(`/admin/events/${ID}/signoff`, { method: "POST", body: new URLSearchParams(fields), headers: { "content-type": "application/x-www-form-urlencoded" } });
    const html = await (await call("/admin/events"))!.text();
    const seen = (await signOffFacts(sql, (await eventRow(sql, ID))!, START + 3_750_000)).prizes.map((x) => x.p.user_id);
    expect(seen).toHaveLength(4);
    const fields = hiddenOf(html, "signoff");
    expect(fields.prizes).toBe(cardOf(await sql.all("SELECT * FROM event_payouts WHERE event_id = ?", ID)));
    // Meanwhile fair play bans 2nd (an evasion ban is automatic), and the next cron checks whoever moved into the paid places.
    await setCase(sql, seen[1]!, "banned", "evasion", "probe", START + 3_800_000);
    await advancePayouts(sql, START + 3_900_000, readDeep);
    const waiting = (await sql.all<{ user_id: string }>("SELECT user_id FROM event_payouts WHERE event_id = ? AND status = 'checked'", ID)).map((r) => r.user_id);
    // (Precondition: a player who wasn't on the card is now waiting to be paid.)
    expect(waiting.filter((id) => !seen.includes(id)).length).toBeGreaterThan(0);
    // The person taps Sign off on the card they read: refused, with the line, and nobody is paid.
    const refused = (await post(fields))!;
    expect(new URL(refused.headers.get("location")!).searchParams.get("said")).toBe(PRIZES_CHANGED);
    expect(await paidIds(sql)).toEqual([]);
    // They look again and sign off the card as it is now: exactly its prizes are paid.
    const again = hiddenOf(await (await call("/admin/events"))!.text(), "signoff");
    expect(new URL((await post(again))!.headers.get("location")!).searchParams.get("said")).toBeNull();
    expect((await paidIds(sql)).sort()).toEqual([...waiting].sort());
    expect((await eventRow(sql, ID))!.status).toBe("done");
  });

  it("M1a: a disqualification that lands during a sign-off never pays the struck player", async () => {
    const { sql, ps } = await played(8, 3);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    // Admin A disqualifies 1st (or fair play bans them) while admin B's Sign off runs: B's sign-off runs between the strike and the
    // places being worked out again.
    let interleaved = false;
    let during: Awaited<ReturnType<typeof signOff>> | null = null;
    const a: Sql = {
      ...sql,
      batch: async (statements) => {
        await sql.batch(statements);
        if (!interleaved && statements.some((s) => /^UPDATE event_entries SET struck = \?/.test(s.sql.trim()))) {
          interleaved = true;
          during = await signOff(sql, ID, "admin:b@x", START + 3_800_000);
        }
      },
    } as Sql;
    expect((await disqualify(a, ID, ps[0]!.id, "admin:a@x", START + 3_800_000, "engine")).ok).toBe(true);
    expect(interleaved).toBe(true);
    // (B's sign-off found the struck player's prize, worked the places out again and asked them to look again.)
    expect(during).toEqual({ ok: false, message: PRIZES_CHANGED, paid: 0 });
    expect((await entriesOf(sql, ID)).find((e) => e.user_id === ps[0]!.id)!.struck).toBe(1);
    // The struck player got nothing: no coins, no chest.
    expect(await coinsOf(sql, ps[0]!.id)).toBe(0);
    expect(await sql.first("SELECT 1 AS x FROM event_chests WHERE user_id = ?", ps[0]!.id)).toBeNull();
    // (2nd moved up to 1st's prize, held for its checks again only if it's new; the event still waits.)
    expect(await sql.first<{ status: string }>("SELECT status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, ps[0]!.id)).toEqual({ status: "void" });
    expect((await eventRow(sql, ID))!.status).toBe("checking");
  });

  it("M1a, the payment itself: a prize whose player is struck after the sign-off read it isn't paid", async () => {
    const { sql, ps } = await played(8, 3);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    // (The strike lands after the sign-off's checks and before 1st's payment: the payment's own statement refuses.)
    let struck = false;
    const b: Sql = {
      ...sql,
      first: async (q, ...p) => {
        if (!struck && /FROM ledger_accounts/.test(q)) {
          struck = true;
          await sql.run("UPDATE event_entries SET struck = 1 WHERE event_id = ? AND user_id = ?", ID, ps[0]!.id);
        }
        return sql.first(q, ...p);
      },
    } as Sql;
    const out = await signOff(b, ID, "admin:b@x", START + 3_800_000);
    expect(struck).toBe(true);
    expect(out.ok).toBe(false);
    expect(await coinsOf(sql, ps[0]!.id)).toBe(0);
    expect(await sql.first("SELECT 1 AS x FROM event_chests WHERE user_id = ?", ps[0]!.id)).toBeNull();
    // (The next sign-off finds the struck player's prize, works the places out again and asks for another look.)
    expect((await signOff(sql, ID, "admin:b@x", START + 3_900_000)).message).toBe(PRIZES_CHANGED);
    expect(await sql.first<{ status: string }>("SELECT status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, ps[0]!.id)).toEqual({ status: "void" });
  });

  it("M1b: two disqualifications at once never leave a struck player with a prize to pay", async () => {
    const { sql, ps } = await played(8, 3);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    // Admin A disqualifies 1st while fair play bans 2nd: B's whole disqualification lands between A's reading the event and A's writing
    // the places and prizes worked out from that read.
    let interleaved = false;
    const a: Sql = {
      ...sql,
      batch: async (statements) => {
        if (!interleaved && statements.some((s) => /INSERT INTO event_payouts/.test(s.sql))) {
          interleaved = true;
          await disqualify(sql, ID, ps[1]!.id, "fairplay:detection", START + 3_800_000, "banned by fair play");
        }
        return sql.batch(statements);
      },
    } as Sql;
    expect((await disqualify(a, ID, ps[0]!.id, "admin:a@x", START + 3_800_000, "engine")).ok).toBe(true);
    expect(interleaved).toBe(true);
    const struck = (await entriesOf(sql, ID)).filter((e) => e.struck).map((e) => e.user_id);
    expect(struck.sort()).toEqual([ps[0]!.id, ps[1]!.id].sort());
    // No struck player holds a prize that a sign-off would pay, and none is paid.
    expect(await sql.all("SELECT user_id, status FROM event_payouts WHERE event_id = ? AND status != 'void' AND user_id IN (?, ?)", ID, ps[0]!.id, ps[1]!.id)).toEqual([]);
    await advancePayouts(sql, START + 3_900_000, readDeep);
    await signOff(sql, ID, "admin:e@x", START + 4_000_000);
    expect([await coinsOf(sql, ps[0]!.id), await coinsOf(sql, ps[1]!.id)]).toEqual([0, 0]);
    // (The places as if both were struck: the real 1st is the 3rd seed, paid 1st's full prize.)
    expect(await coinsOf(sql, ps[2]!.id)).toBe(24_000);
  });

  it("S2: a checked-in entrant can't start a ranked search in the check-in minutes, when a ranked game would run into round 1", async () => {
    const { sql } = await setup();
    const u = await player(sql, "Ann");
    expect((await register(sql, u, ID, "US", BEFORE)).ok).toBe(true);
    // (Registered but not checked in: free.)
    expect(await inCupPlay(sql, u.id, START - 5 * 60_000)).toBe(false);
    expect((await checkIn(sql, u.id, ID, START - 5 * 60_000)).ok).toBe(true);
    expect((await eventRow(sql, ID))!.status).toBe("scheduled");
    // (Five minutes before the start: a ranked Blitz game begun now is still on when round 1's clocks start, and its 30 s first move
    // then loses the Cup game and pauses them.)
    expect(await inCupPlay(sql, u.id, START - 5 * 60_000)).toBe(true);
    expect(await inCupPlay(sql, u.id, START + 60_000)).toBe(true);
    // (Never stranded: an event moved later after check-in, or a clock that never started it, doesn't hold them.)
    expect(await inCupPlay(sql, u.id, START + WEEKLY_CUP.checkInMinutes * 60_000)).toBe(false);
    await sql.run("UPDATE events SET starts_at = ? WHERE id = ?", START + DAY, ID);
    expect(await inCupPlay(sql, u.id, START - 5 * 60_000)).toBe(false);
  });

  it("N1: bans while a cleared player's own sign-off is pending (the event back in checking): whoever moves up is paid what their place pays, no struck player is", async () => {
    const { sql } = await played(16, 4);
    const seen = (await signOffFacts(sql, (await eventRow(sql, ID))!, START + 3_650_000)).prizes.map((x) => x.p.user_id);
    // 2nd is disqualified before the sign-off; the event is signed off; 2nd is cleared after it (owed their prize: the event checks again).
    const x = seen[1]!;
    await disqualify(sql, ID, x, "admin:e@x", START + 3_660_000);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    expect((await signOff(sql, ID, "admin:e@x", START + 3_800_000)).ok).toBe(true);
    expect((await eventRow(sql, ID))!.signed_off_at).toBe(START + 3_800_000);
    const firstPaid = await paidIds(sql);
    expect((await undoDisqualify(sql, ID, x, "admin:e@x", START + 2 * DAY)).ok).toBe(true);
    expect((await eventRow(sql, ID))!.status).toBe("checking");
    // While it waits for that sign-off, two paid players are banned (the rules: whoever moves up gets the difference).
    const paidOthers = firstPaid.filter((id) => id !== x);
    for (const id of paidOthers.slice(0, 2)) await setCase(sql, id, "banned", "evasion", "probe", START + 2 * DAY + 1000);
    await advancePayouts(sql, START + 2 * DAY + 2000, readDeep);
    await signOff(sql, ID, "admin:e@x", START + 2 * DAY + 3000);
    const banned = new Set(paidOthers.slice(0, 2));
    expect(await paidIds(sql)).toContain(x);
    for (const p of await sql.all<{ user_id: string; coins: number; place: number }>("SELECT user_id, coins, place FROM event_payouts WHERE event_id = ? AND status = 'paid'", ID)) {
      expect(banned.has(p.user_id)).toBe(false);
      expect(await coinsOf(sql, p.user_id)).toBe(p.coins);
    }
    expect((await eventRow(sql, ID))!).toMatchObject({ status: "done", signed_off_at: START + 3_800_000 });
  });

  it("N1: a cleared player struck again before their own sign-off: their prize goes void, and the sign-off pays nobody", async () => {
    const { sql } = await played(16, 4);
    const x = (await signOffFacts(sql, (await eventRow(sql, ID))!, START + 3_650_000)).prizes[1]!.p.user_id;
    await disqualify(sql, ID, x, "admin:e@x", START + 3_660_000);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    expect((await signOff(sql, ID, "admin:e@x", START + 3_800_000)).ok).toBe(true);
    const firstPaid = await paidIds(sql);
    await undoDisqualify(sql, ID, x, "admin:e@x", START + 2 * DAY);
    expect(await sql.first("SELECT status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, x)).toEqual({ status: "held" });
    await disqualify(sql, ID, x, "admin:e@x", START + 2 * DAY + 1000);
    expect(await sql.first("SELECT status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, x)).toEqual({ status: "void" });
    // (Nothing is left to pay: signed off already, the event is done again by itself.)
    expect((await eventRow(sql, ID))!.status).toBe("done");
    expect(await paidIds(sql)).toEqual(firstPaid);
    expect(await coinsOf(sql, x)).toBe(0);
  });

  it("N2: a player cleared long after the end gets the whole hold for their checks, counted from the first ask", async () => {
    const { sql } = await played(16, 4);
    const x = (await signOffFacts(sql, (await eventRow(sql, ID))!, START + 3_650_000)).prizes[1]!.p.user_id;
    await disqualify(sql, ID, x, "admin:e@x", START + 3_660_000);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    expect((await signOff(sql, ID, "admin:e@x", START + 3_800_000)).ok).toBe(true);
    // Cleared 5 days after the end: their checks start now, and a check still running holds the prize.
    const late = START + 5 * DAY;
    await undoDisqualify(sql, ID, x, "admin:e@x", late);
    const waiting: DeepCheck = async () => "waiting";
    await advancePayouts(sql, late + 60_000, waiting);
    expect(await sql.first("SELECT status, asked_at FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, x)).toEqual({ status: "held", asked_at: late + 60_000 });
    await advancePayouts(sql, late + 60_000 + WEEKLY_CUP.holdHours * 3_600_000 - 1, waiting);
    expect(await sql.first("SELECT status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, x)).toEqual({ status: "held" });
    // (The whole hold after the first ask: checked, with the note.)
    await advancePayouts(sql, late + 60_000 + WEEKLY_CUP.holdHours * 3_600_000, waiting);
    expect(await sql.first("SELECT status, why FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, x)).toEqual({
      status: "checked",
      why: `The checks didn't finish in ${WEEKLY_CUP.holdHours} hours.`,
    });
  });

  it("N7: a 1st place with no prize (below the floor) isn't a Cup win on the profile; a paid 1st is", async () => {
    const { sql, ps } = await played(8, 3);
    expect(await cupRecord(sql, ps[0]!.id)).toEqual({ wins: 1, best: 1 });
    // (The same 1st with their prize void, as for a 1st whose only win was a forfeit: their best place stays, the win doesn't count.)
    await sql.run("UPDATE event_payouts SET status = 'void' WHERE event_id = ? AND user_id = ?", ID, ps[0]!.id);
    expect(await cupRecord(sql, ps[0]!.id)).toEqual({ wins: 0, best: 1 });
  });

  it("Reference: a struck paid winner's notice and payout show nowhere", async () => {
    const { sql, ps } = await played(8, 3);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    await signOff(sql, ID, "admin:e@x", START + 3_800_000);
    await disqualify(sql, ID, ps[0]!.id, "admin:e@x", START + 4_000_000);
    const page = await pagePublic(sql, (await eventRow(sql, ID))!, START + 4_000_001);
    expect(page.payouts!.map((p) => p.uid)).not.toContain(ps[0]!.id);
  });

  // ---- The delta review of #1202 (review/events-audit-fixes-delta, its probes): three promises it found sound, and F1 to F4. ----

  const ledgerOps = async (sql: Sql, id: string) =>
    (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ledger l JOIN ledger_accounts k ON k.account = l.account WHERE k.user_id = ? AND l.op_id LIKE 'event:%' AND l.leg = 0", id))?.n ?? 0;
  const cardNow = async (sql: Sql) => cardOf(await sql.all("SELECT * FROM event_payouts WHERE event_id = ?", ID));
  /** The admin page's HTML as an admin reads it at START + 8 days. */
  async function adminPage(sql: Sql, d1: unknown) {
    const eric = await signInWithIdentity(sql, (await createGuest(sql, START, "Eric")).user, "email", "eric@example.com", {}, START);
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com" } as unknown as Env;
    const cookie = `hc_session=${await createSession(sql, eric.id, START + 8 * DAY - 1000)}`;
    const url = new URL("https://hunchess.test/admin/events");
    return (await handleEventsApi(new Request(url, { headers: { cookie } }), env, url, () => undefined))!.text();
  }
  /** 1st disqualified before the sign-off, the event signed off, 1st cleared a week later and checked: the event reopened for their prize. */
  async function reopened() {
    vi.setSystemTime(START + 8 * DAY);
    const out = await played(16, 4);
    const x = out.ps[0]!.id;
    await disqualify(out.sql, ID, x, "admin:e@x", START + 3_650_000);
    await advancePayouts(out.sql, START + 3_700_000, readDeep);
    expect((await signOff(out.sql, ID, "admin:e@x", START + 3_800_000, await cardNow(out.sql))).ok).toBe(true);
    await undoDisqualify(out.sql, ID, x, "admin:e@x", START + 7 * DAY);
    await advancePayouts(out.sql, START + 7 * DAY + 1, readDeep);
    return { ...out, x };
  }

  it("the delta review, sound: a sign-off that dies halfway, then a fresh look and sign-off: each prize paid once, exactly the card's coins", async () => {
    const { sql, ps } = await played(16, 4);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    const card = await cardNow(sql);
    const shown = await sql.all<{ user_id: string; coins: number }>("SELECT user_id, coins FROM event_payouts WHERE event_id = ? AND status = 'checked'", ID);
    expect(shown.length).toBe(4);
    // The 3rd payment's batch commits, then the Worker dies (its promise never settles): the loop never reaches the 4th prize.
    let payments = 0;
    const dying: Sql = {
      ...sql,
      batch: async (s) => {
        const isPay = s.some((x) => /INSERT INTO ledger/.test(x.sql));
        await sql.batch(s);
        if (isPay && ++payments === 3) await new Promise(() => undefined);
      },
    } as Sql;
    void signOff(dying, ID, "admin:a@x", START + 3_800_000, card);
    await new Promise((r) => setTimeout(r, 50));
    expect(payments).toBe(3);
    expect((await eventRow(sql, ID))!.status).toBe("checking");
    // The stale card is refused (it lists the paid ones); the fresh card lists only what's left and pays it.
    expect((await signOff(sql, ID, "admin:b@x", START + 3_900_000, card)).ok).toBe(false);
    expect(await signOff(sql, ID, "admin:b@x", START + 3_900_001, await cardNow(sql))).toEqual({ ok: true, paid: 1 });
    for (const r of shown) {
      expect(await coinsOf(sql, r.user_id)).toBe(r.coins);
      expect(await ledgerOps(sql, r.user_id)).toBe(1);
    }
    for (const p of ps) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
  });

  it("the delta review, sound: a cleared player struck again and cleared again, across two sign-offs: paid once; nobody struck is ever paid", async () => {
    const { sql, ps } = await played(16, 4);
    const x = ps[1]!.id;
    await disqualify(sql, ID, x, "admin:e@x", START + 3_650_000);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    expect((await signOff(sql, ID, "admin:e@x", START + 3_800_000, await cardNow(sql))).ok).toBe(true);
    await undoDisqualify(sql, ID, x, "admin:e@x", START + DAY);
    await disqualify(sql, ID, x, "admin:e@x", START + DAY + 1);
    await undoDisqualify(sql, ID, x, "admin:e@x", START + DAY + 2);
    await advancePayouts(sql, START + DAY + 3, readDeep);
    const card2 = await cardNow(sql);
    expect(card2).toContain(`${x}:`);
    const owed = card2.split(",").length;
    // Two sign-offs of that card at once.
    const both = await Promise.all([signOff(sql, ID, "admin:a@x", START + DAY + 4, card2), signOff(sql, ID, "admin:b@x", START + DAY + 5, card2)]);
    expect(both.reduce((a, r) => a + r.paid, 0)).toBe(owed);
    expect(await ledgerOps(sql, x)).toBe(1);
    // Struck and cleared again after it's paid: still one op.
    await disqualify(sql, ID, x, "admin:e@x", START + DAY + 6);
    await undoDisqualify(sql, ID, x, "admin:e@x", START + DAY + 7);
    expect((await eventRow(sql, ID))!.status).toBe("done");
    expect(await ledgerOps(sql, x)).toBe(1);
    for (const p of ps) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
  });

  it("the delta review, sound: in a reopened event, the card's hidden field and confirm leave the paid prizes out", async () => {
    const { sql, d1, x } = await reopened();
    const html = await adminPage(sql, d1);
    const form = html.match(new RegExp(`<form[^>]*action="/admin/events/${ID}/signoff"[^>]*>`))![0];
    expect(form).toContain("pay 1 prize (24,000 coins)");
    expect(html.match(/name="prizes" value="([^"]*)"/)![1]).toBe(`${x}:24000:1`);
  });

  /** The clock's finish of a field of 8 after 3 rounds, with fair play's ban of 1st landing after it read the entries and games. */
  async function finishRacingABan() {
    const out = await playedUnfinished(8, 3);
    const x = out.ps[0]!.id;
    let struck = false;
    const clock: Sql = {
      ...out.sql,
      batch: async (s) => {
        if (!struck && s.some((q) => /INSERT OR IGNORE INTO event_payouts/.test(q.sql))) {
          struck = true;
          expect((await disqualify(out.sql, ID, x, "fairplay:detection", START + 3_599_000, "banned by fair play")).ok).toBe(true);
        }
        return out.sql.batch(s);
      },
    } as Sql;
    const finished = await finishEvent(clock, (await eventRow(out.sql, ID))!, START + 3_600_000);
    expect(struck).toBe(true);
    return { ...out, x, finished };
  }

  it("F1: a disqualification that lands while the event finishes: nothing is written, so the struck player has no prize, place or line", async () => {
    const { sql, x, finished } = await finishRacingABan();
    expect(finished).toBe(false);
    const ev = (await eventRow(sql, ID))!;
    expect(ev.status).toBe("running");
    const page = await pagePublic(sql, ev, START + 3_600_001);
    const card = await signOffFacts(sql, ev, START + 3_600_001);
    expect({
      prizeRow: (await sql.first<{ status: string }>("SELECT status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, x))?.status ?? "none",
      onPage: page.payouts?.some((p) => p.uid === x) ?? false,
      onCard: card.prizes.some((p) => p.p.user_id === x),
      place: (await entriesOf(sql, ID)).find((e) => e.user_id === x)!.place,
    }).toEqual({ prizeRow: "none", onPage: false, onCard: false, place: null });
  });

  it("F1: the next finish pays as if the disqualification had come first; the struck player gets nothing", async () => {
    const { sql, ps, x } = await finishRacingABan();
    expect(await finishEvent(sql, (await eventRow(sql, ID))!, START + 3_660_000)).toBe(true);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    expect((await cardNow(sql)).includes(`${x}:`)).toBe(false);
    expect((await signOff(sql, ID, "admin:e@x", START + 3_800_000, await cardNow(sql))).ok).toBe(true);
    expect(await coinsOf(sql, x)).toBe(0);
    for (const p of ps) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
    // (The same as a ban before the finish.)
    const ref = await playedUnfinished(8, 3);
    await disqualify(ref.sql, ID, ref.ps[0]!.id, "fairplay:detection", START + 3_599_000, "banned by fair play");
    await finishEvent(ref.sql, (await eventRow(ref.sql, ID))!, START + 3_660_000);
    const paidOf = async (s: Sql, players: User[]) =>
      (await s.all<{ user_id: string; place: number; coins: number }>("SELECT user_id, place, coins FROM event_payouts WHERE event_id = ?", ID))
        .map((r) => [players.findIndex((p) => p.id === r.user_id), r.place, r.coins])
        .sort((a, b) => a[0]! - b[0]!);
    expect(await paidOf(sql, ps)).toEqual(await paidOf(ref.sql, ref.ps));
  });

  it("F1's backstop: a struck player still with a place (a rework that never finished) is caught by the first sign-off tap", async () => {
    const { sql, ps } = await played(16, 4);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    // (5th: no prize, so only the place shows the places weren't worked out again.)
    const fifth = (await entriesOf(sql, ID)).find((e) => e.place === 5)!.user_id;
    await sql.run("UPDATE event_entries SET struck = 1 WHERE event_id = ? AND user_id = ?", ID, fifth);
    expect(await signOff(sql, ID, "admin:e@x", START + 3_800_000, await cardNow(sql))).toEqual({ ok: false, message: PRIZES_CHANGED, paid: 0 });
    expect((await entriesOf(sql, ID)).find((e) => e.user_id === fifth)!.place).toBeNull();
    expect((await signOff(sql, ID, "admin:e@x", START + 3_900_000, await cardNow(sql))).ok).toBe(true);
    for (const p of ps) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
  });

  it("F2: a player cleared long after the end whose first check throws once (a D1 hiccup) still gets the whole hold", async () => {
    const { sql, ps } = await played(16, 4);
    const x = ps[1]!.id;
    await disqualify(sql, ID, x, "admin:e@x", START + 3_660_000);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    expect((await signOff(sql, ID, "admin:e@x", START + 3_800_000, await cardNow(sql))).ok).toBe(true);
    const late = START + 5 * DAY;
    await undoDisqualify(sql, ID, x, "admin:e@x", late);
    const hiccup: DeepCheck = async () => {
      throw new Error("D1 hiccup");
    };
    await advancePayouts(sql, late + 60_000, hiccup);
    // (The hold counts from the first try: held, tried again; a check that only fails is checked with its error once the hold is over.)
    expect(await sql.first("SELECT status, why, asked_at FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, x)).toEqual({ status: "held", why: null, asked_at: late + 60_000 });
    await advancePayouts(sql, late + 60_000 + WEEKLY_CUP.holdHours * 3_600_000 - 1, hiccup);
    expect(await sql.first("SELECT status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, x)).toEqual({ status: "held" });
    await advancePayouts(sql, late + 60_000 + WEEKLY_CUP.holdHours * 3_600_000, hiccup);
    expect(await sql.first("SELECT status, why FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, x)).toEqual({ status: "checked", why: "The checks failed: Error: D1 hiccup" });
  });

  it("F3: rework whose batch applied is done even when another write lands right after it; a ban goes on to the next event", async () => {
    const { sql, ps } = await played(16, 4);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    // Each time rework's batch commits, another write bumps the version before rework reads it back.
    let reworks = 0;
    const busy: Sql = {
      ...sql,
      batch: async (s) => {
        await sql.batch(s);
        if (s.some((x) => /UPDATE events SET version = \?, updated_at = \? WHERE id = \? AND version IS \?/.test(x.sql))) {
          reworks++;
          await sql.run("UPDATE events SET version = ? WHERE id = ?", `other-${reworks}`, ID);
        }
      },
    } as Sql;
    expect((await disqualify(busy, ID, ps[1]!.id, "fairplay:detection", START + 3_800_000, "banned by fair play")).ok).toBe(true);
    expect(reworks).toBe(1);
    expect(await sql.first("SELECT status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, ps[1]!.id)).toEqual({ status: "void" });
    expect((await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM event_log WHERE event_id = ? AND action = 'rework'", ID))!.n).toBe(1);
    // (A payment leaves the version alone, so it never makes a rework read again: the versions after each payment, until the sign-off's own.)
    await advancePayouts(sql, START + 3_900_000, readDeep);
    const before = (await eventRow(sql, ID))!.version;
    const versions: (string | null)[] = [];
    const paying: Sql = {
      ...sql,
      batch: async (s) => {
        await sql.batch(s);
        if (s.some((q) => /INSERT INTO ledger/.test(q.sql))) versions.push((await eventRow(sql, ID))!.version);
      },
    } as Sql;
    expect((await signOff(paying, ID, "admin:e@x", START + 4_000_000, await cardNow(sql))).ok).toBe(true);
    expect(versions.length).toBe(4);
    expect(versions.every((v) => v === before)).toBe(true);
  });

  it("F3: a payment landing between rework's read and its writes: what was paid stays, and only the difference is left to pay", async () => {
    const { sql, ps } = await played(16, 4);
    await advancePayouts(sql, START + 3_700_000, readDeep);
    const second = (await entriesOf(sql, ID)).find((e) => e.place === 2)!.user_id;
    // (1st is disqualified; after rework has read, 2nd's prize is paid, as a sign-off running at the same time would: no version bump.)
    let paid = false;
    const racing: Sql = {
      ...sql,
      batch: async (s) => {
        if (!paid && s.some((q) => /'rework'/.test(q.sql))) {
          paid = true;
          await sql.run("UPDATE event_payouts SET status = 'paid', paid_coins = coins, paid_at = ? WHERE event_id = ? AND user_id = ?", START + 3_800_000, ID, second);
        }
        return sql.batch(s);
      },
    } as Sql;
    expect((await disqualify(racing, ID, ps[0]!.id, "admin:e@x", START + 3_800_000)).ok).toBe(true);
    expect(paid).toBe(true);
    const now = (await entriesOf(sql, ID)).find((e) => e.user_id === second)!.place;
    expect(now).not.toBe(2);
    expect(await sql.first("SELECT place, coins, paid_coins, status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, second)).toEqual({ place: now, coins: 24_000, paid_coins: 12_000, status: "checked" });
    expect((await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM event_log WHERE event_id = ? AND action = 'rework'", ID))!.n).toBe(1);
  });

  it("F3: a ban in two open events whose first disqualification throws still strikes them from the second", async () => {
    const { sql, ps } = await played(8, 3);
    const x = ps[2]!.id;
    // (A second open event, running, with the same player in it.)
    const NEXT = cupId(START + 7 * DAY);
    await sql.run("INSERT OR IGNORE INTO events (id, kind, starts_at, status, updated_at) VALUES (?, 'weekly', ?, 'scheduled', ?)", NEXT, START + 7 * DAY, START);
    await sql.run("UPDATE events SET status = 'running', round = 1 WHERE id = ?", NEXT);
    await sql.run("INSERT INTO event_entries (event_id, user_id, name, seed, registered_at, checked_in_at) VALUES (?, ?, 'P3', 1900, ?, ?)", NEXT, x, START, START);
    // The first event's rework always misses (the places keep changing): it throws.
    const stuck: Sql = {
      ...sql,
      batch: async (s) => {
        await sql.batch(s);
        if (s.some((q) => /'rework'/.test(q.sql))) await sql.run("DELETE FROM event_log WHERE action = 'rework'");
      },
    } as Sql;
    await expect(disqualifyBanned(stuck, x, "engine", START + 3_800_000)).rejects.toThrow(/the places kept changing/);
    expect((await sql.all<{ event_id: string; struck: number }>("SELECT event_id, struck FROM event_entries WHERE user_id = ? ORDER BY event_id", x)).map((r) => [r.event_id, r.struck])).toEqual([
      [ID, 1],
      [NEXT, 1],
    ]);
  });

  it("F4: a reopened event's sign-off card shows its paid prizes as paid, with the date, and counts only the prizes to pay", async () => {
    const { sql, d1, x } = await reopened();
    const html = await adminPage(sql, d1);
    const paid = await sql.all<{ user_id: string }>("SELECT user_id FROM event_payouts WHERE event_id = ? AND status = 'paid'", ID);
    expect(paid.length).toBe(4);
    const cell = (uid: string) => html.split("<tr><td>").find((r) => r.includes(uid))!.match(/<td class="wrap">([^<]*)<\/td>/)![1];
    for (const p of paid) expect(cell(p.user_id)).toMatch(/^paid [A-Z][a-z]{2} \d+, 2026, .+ New York$/);
    expect(cell(x)).toBe("checked");
    expect(html).toContain('<span class="pill">1 prize to pay, 24,000 coins</span>');
  });

  // ---- A prize waits while its winner's fair play case is open, or a Cup game is unread by the deep check (Dec 31). ----

  const T = START + 3_700_000;
  const prizesOf = async (sql: Sql) => (await signOffFacts(sql, (await eventRow(sql, ID))!, T)).prizes;
  const statusOf = async (sql: Sql, uid: string) => (await sql.first<{ status: string }>("SELECT status FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, uid))?.status;
  /** 16 players, 4 paid places, every check done; 1st's case put at `status`. */
  async function caseOpen(status: "review" | "pool" | "locked" | "watch") {
    const out = await played(16, 4);
    await advancePayouts(out.sql, T, readDeep);
    const x = out.ps[0]!.id;
    await setCase(out.sql, x, status === "locked" ? "pool" : status, "detection", "probe", T, null, status === "pool" || status === "locked" ? "1v1" : null);
    if (status === "locked") expect(await lockPool(out.sql, x, T)).toBe(true);
    return { ...out, x };
  }

  it("a prize waits while its winner's case is in review, pooled or locked; the others are paid; the case closing clean frees it; a watch holds nothing", async () => {
    for (const status of ["review", "pool", "locked"] as const) {
      const { sql, ps, x } = await caseOpen(status);
      expect((await prizesOf(sql)).map((r) => r.p.waits)).toEqual([status, null, null, null]);
      const seen = cardOf((await prizesOf(sql)).map((r) => r.p));
      expect(seen).not.toContain(x);
      expect(await awaitingSignOff(sql)).toMatchObject([{ id: ID, left: 4, waiting: 1 }]);
      expect(await signOff(sql, ID, "admin:e@x", T + 1, seen)).toEqual({ ok: true, paid: 3, message: "Paid 3 prizes. 1 still waits for fair play, so the event stays here." });
      expect([await coinsOf(sql, x), await ledgerOps(sql, x), await statusOf(sql, x)]).toEqual([0, 0, "checked"]);
      expect(await eventRow(sql, ID)).toMatchObject({ status: "checking", signed_off_at: null });
      // (Again with nothing ready: refused, and nothing is paid twice.)
      expect(await signOff(sql, ID, "admin:e@x", T + 2)).toEqual({ ok: false, message: "Every prize left waits for fair play.", paid: 0 });
      await setCase(sql, x, "cleared", "admin:e@x", "looked clean", T + 3);
      expect(await signOff(sql, ID, "admin:e@x", T + 4, cardOf((await prizesOf(sql)).map((r) => r.p)))).toEqual({ ok: true, paid: 1 });
      expect([await coinsOf(sql, x), await ledgerOps(sql, x)]).toEqual([24_000, 1]);
      expect((await eventRow(sql, ID))!.status).toBe("done");
      for (const p of ps) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
    }
    const { sql } = await caseOpen("watch");
    expect(await signOff(sql, ID, "admin:e@x", T + 1)).toEqual({ ok: true, paid: 4 });
  });

  it("a case opened after the page was read, or during the sign-off, holds its prize: the payment's own statement reads the case", async () => {
    const a = await played(16, 4);
    await advancePayouts(a.sql, T, readDeep);
    const card = await cardNow(a.sql);
    await setCase(a.sql, a.ps[0]!.id, "review", "detection", "probe", T);
    expect(await signOff(a.sql, ID, "admin:e@x", T + 1, card)).toEqual({ ok: false, message: PRIZES_CHANGED, paid: 0 });
    // During it: the case lands after the prizes were read and before the first payment.
    const b = await played(16, 4);
    await advancePayouts(b.sql, T, readDeep);
    let opened = false;
    const racing: Sql = {
      ...b.sql,
      batch: async (q) => {
        if (!opened && q.some((x) => /UPDATE event_payouts SET status = 'paid'/.test(x.sql))) {
          opened = true;
          await setCase(b.sql, b.ps[0]!.id, "pool", "detection", "probe", T, null, "1v1");
        }
        return b.sql.batch(q);
      },
    } as Sql;
    expect(await signOff(racing, ID, "admin:e@x", T + 1, await cardNow(b.sql))).toMatchObject({ ok: true, paid: 3 });
    expect(opened).toBe(true);
    expect(await coinsOf(b.sql, b.ps[0]!.id)).toBe(0);
    expect(await statusOf(b.sql, b.ps[0]!.id)).toBe("checked");
  });

  it("a game the deep check hasn't read holds its winner's prize; the cron asks again, and read, it's ready", async () => {
    const { sql, ps } = await played(16, 4);
    const x = ps[1]!.id;
    const second: DeepCheck = async (_sql, _games, uid) => (uid === x ? { unread: 2 } : "read");
    await advancePayouts(sql, T, second);
    const held = (await prizesOf(sql)).find((r) => r.p.user_id === x)!.p;
    expect(held).toMatchObject({ waits: "unread", why: "The deep check couldn't read 2 of their games." });
    expect(await signOff(sql, ID, "admin:e@x", T + 1)).toMatchObject({ ok: true, paid: 3 });
    // (Still being read, or a check that throws: as it was.)
    await advancePayouts(sql, T + 2, async () => "waiting");
    await advancePayouts(sql, T + 3, async () => Promise.reject(new Error("D1 hiccup")));
    expect((await prizesOf(sql)).find((r) => r.p.user_id === x)!.p).toMatchObject({ waits: "unread", why: held.why });
    await advancePayouts(sql, T + 4, readDeep);
    expect((await prizesOf(sql)).find((r) => r.p.user_id === x)!.p).toMatchObject({ waits: null, why: null });
    expect(await signOff(sql, ID, "admin:e@x", T + 5)).toEqual({ ok: true, paid: 1 });
  });

  it("a game whose record isn't written yet is waited for, never counted as read", async () => {
    const { sql, x } = await caseOpen("watch");
    expect(await eventDeepCheck(sql, [`${ID}-nowhere-1`, `${ID}-nowhere-2`], x)).toBe("waiting");
    expect(await eventDeepCheck(sql, [], x)).toBe("read");
  });

  it("a payment that fails keeps why the prize waits beside the error, and the next press pays once", async () => {
    const { sql, x } = await caseOpen("watch");
    await sql.run("UPDATE event_payouts SET unread = 1, why = '2 games unread.' WHERE event_id = ? AND user_id = ?", ID, x);
    const row = async () => (await prizesOf(sql)).find((r) => r.p.user_id === x)!.p;
    const broken: Sql = { ...sql, batch: async () => Promise.reject(new Error("D1 is away")) };
    for (let i = 0; i < 2; i++) {
      await payWaiting(broken, ID, x, "admin:e@x", T + 1 + i, waitingCardOf(await row())).catch(() => undefined);
      expect((await row()).why).toMatch(/^2 games unread\. The payout failed: [^:]*Error: D1 is away$/);
    }
    expect(await coinsOf(sql, x)).toBe(0);
    expect(await payWaiting(sql, ID, x, "admin:e@x", T + 4, waitingCardOf(await row()))).toEqual({ ok: true });
    expect([await coinsOf(sql, x), await ledgerOps(sql, x)]).toEqual([24_000, 1]);
  });

  it("a database from before the hold: unsigned prizes go back to their checks, one with a note waits, a paid one keeps its chest on record", async () => {
    const { sql, ps } = await caseOpen("watch");
    const [a, b, c] = ps.map((p) => p.id) as [string, string, string];
    await sql.run("UPDATE event_payouts SET why = '1 game unread.' WHERE event_id = ? AND user_id = ?", ID, b);
    await sql.run("UPDATE event_payouts SET status = 'paid', paid_at = ?, paid_coins = coins WHERE event_id = ? AND user_id = ?", T, ID, a);
    for (const col of ["unread", "paid_chest"]) await sql.run(`ALTER TABLE event_payouts DROP COLUMN ${col}`);
    await sql.run("UPDATE meta SET value = 'before' WHERE key = 'schema'");
    await ensureSchema(sql, {});
    const of = (id: string) => sql.first("SELECT status, unread, paid_chest, chest FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, id);
    expect(await of(a)).toEqual({ status: "paid", unread: 0, paid_chest: 1, chest: 1 });
    expect(await of(b)).toMatchObject({ status: "checked", unread: 1 });
    expect(await of(c)).toMatchObject({ status: "held", unread: 0 });
  });

  it("Needs you: while every prize left waits, the event reads as prizes waiting for fair play with no due date; once one is ready, as a sign-off that can be late", async () => {
    const { sql, x } = await caseOpen("review");
    const LATE = T + (NEEDS.dueDays.cup + 30) * 86_400_000;
    const cup = async () => (await needsYou(sql, LATE)).items.filter((i) => i.kind === "the Weekly Cup").map((i) => [i.title, i.due !== null && i.due < LATE]);
    expect(await cup()).toEqual([["Weekly Cup: sign off the prizes", true]]);
    await signOff(sql, ID, "admin:e@x", T + 1);
    expect(await cup()).toEqual([["Weekly Cup: prizes waiting for fair play", false]]);
    await setCase(sql, x, "cleared", "admin:e@x", "clean", T + 2);
    expect(await cup()).toEqual([["Weekly Cup: sign off the prizes", true]]);
    await signOff(sql, ID, "admin:e@x", T + 3);
    expect(await cup()).toEqual([]);
  });

  it("a watch by the room record alone holds no prize", async () => {
    const { sql, ps } = await played(16, 4);
    await advancePayouts(sql, T, readDeep);
    await raiseCase(sql, ps[0]!.id, "watch", "detection", `${ROOM_LINE}: 108 moves of 12 matches read 9 on an engine's best move, 9 with its 2nd and 3rd`, T);
    expect(await roomOnly(sql, ps[0]!.id, T)).toBe(true);
    expect((await prizesOf(sql)).map((r) => r.p.waits)).toEqual([null, null, null, null]);
    expect(await signOff(sql, ID, "admin:e@x", T + 1)).toEqual({ ok: true, paid: 4 });
  });

  it("the silent pool holds a prize whichever mode pooled them, and after 20 read games with no answer; the automatic release frees it, and a pooling again holds it again", async () => {
    for (const mode of ["1v1", "crowd"] as const) {
      const { sql, ps } = await played(16, 4);
      await advancePayouts(sql, T, readDeep);
      const x = ps[0]!.id;
      const waits = async () => (await prizesOf(sql))[0]!.p.waits;
      await setCase(sql, x, "pool", "detection", "probe", T, null, mode);
      expect(await waits()).toBe("pool");
      // (Neither locked nor released: a person is asked, and the prize waits for them.)
      await notePooled(sql, x, T, FAIRPLAY.anticheat.release.personAfterGames, T + 1);
      expect(await waits()).toBe("pool");
      // (The release as the pool's own read makes it: fairplay-duel.ts poolAct.)
      expect(await setCase(sql, x, "watch", "anticheat", "their pool games read as a person's", T + 2, null, null, await caseOf(sql, x))).toBe("set");
      expect(await waits()).toBe(null);
      await setCase(sql, x, "pool", "detection", "probe again", T + 3, null, mode);
      expect(await waits()).toBe("pool");
      expect(await signOff(sql, ID, "admin:e@x", T + 4)).toMatchObject({ ok: true, paid: 3 });
      expect(await coinsOf(sql, x)).toBe(0);
    }
  });

  it("Pay this prize anyway: pays only the prize and the reason the card showed, once, and the log says who; a struck player never", async () => {
    const { sql, x } = await caseOpen("review");
    const seen = waitingCardOf((await prizesOf(sql))[0]!.p);
    // (The case moved on since the page was read: looked at again.)
    await setCase(sql, x, "pool", "detection", "probe", T + 1, null, "1v1");
    expect(await payWaiting(sql, ID, x, "admin:e@x", T + 2, seen)).toEqual({ ok: false, message: PRIZES_CHANGED });
    expect(await coinsOf(sql, x)).toBe(0);
    const now = waitingCardOf((await prizesOf(sql))[0]!.p);
    const both = await Promise.all([payWaiting(sql, ID, x, "admin:e@x", T + 3, now, "spoke to them"), payWaiting(sql, ID, x, "admin:f@x", T + 3, now)]);
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect([await coinsOf(sql, x), await ledgerOps(sql, x)]).toEqual([24_000, 1]);
    expect(await sql.all("SELECT by, detail FROM event_log WHERE event_id = ? AND action = 'paid while waiting'", ID)).toHaveLength(1);
    expect((await sql.first<{ detail: string }>("SELECT detail FROM event_log WHERE event_id = ? AND action = 'paid while waiting'", ID))!.detail).toContain(`${x}: They're in fair play's pool.`);
    // The rest by the sign-off; then the event is done.
    expect(await signOff(sql, ID, "admin:e@x", T + 4)).toEqual({ ok: true, paid: 3 });
    // The last prize left, paid anyway: the event is done too. A prize that no longer waits is the sign-off's.
    const last = await caseOpen("locked");
    await signOff(last.sql, ID, "admin:e@x", T + 1);
    const card = waitingCardOf((await prizesOf(last.sql)).find((r) => r.p.user_id === last.x)!.p);
    expect(await payWaiting(last.sql, ID, last.ps[1]!.id, "admin:e@x", T + 2, card)).toEqual({ ok: false, message: PRIZES_CHANGED });
    expect(await payWaiting(last.sql, ID, last.x, "admin:e@x", T + 2, card)).toEqual({ ok: true });
    expect((await eventRow(last.sql, ID))!.status).toBe("done");
    // Disqualified: nothing to pay, whatever the card said.
    const struck = await caseOpen("review");
    const old = waitingCardOf((await prizesOf(struck.sql))[0]!.p);
    await disqualify(struck.sql, ID, struck.x, "admin:e@x", T + 1);
    await advancePayouts(struck.sql, T + 2, readDeep);
    expect(await payWaiting(struck.sql, ID, struck.x, "admin:e@x", T + 3, old)).toEqual({ ok: false, message: PRIZES_CHANGED });
    expect(await coinsOf(struck.sql, struck.x)).toBe(0);
  });

  /** What each player the event paid got, by the ledger, beside what their place now pays (0 below the paid places). */
  async function settled(sql: Sql, ps: User[]) {
    const ev = (await eventRow(sql, ID))!;
    const entries = await entriesOf(sql, ID);
    const pays = new Map(prizesFor(standingsOf(ev, entries, await gamesOf(sql, ID)), ev.paid!).map((p) => [p.id, p.coins]));
    return Promise.all(ps.map(async (p) => ({ id: p.id, got: await coinsOf(sql, p.id), pays: pays.get(p.id) ?? 0, struck: !!entries.find((e) => e.user_id === p.id)!.struck })));
  }

  it("a waiting winner disqualified after the others were paid: whoever moves up gets the difference and 1st's chest, once, at a sign-off of its own; nobody else's coins change", async () => {
    const { sql, d1, ps, x } = await caseOpen("pool");
    await signOff(sql, ID, "admin:e@x", T + 1);
    const before = new Map((await settled(sql, ps)).map((r) => [r.id, r.got]));
    await disqualify(sql, ID, x, "admin:e@x", T + 2);
    expect(await statusOf(sql, x)).toBe("void");
    // Nothing is paid by the strike, nor by the checks.
    await advancePayouts(sql, T + 3, readDeep);
    for (const r of await settled(sql, ps)) expect(r.got).toBe(before.get(r.id));
    const up = (await prizesOf(sql)).find((r) => r.p.place === 1)!;
    expect(up.p).toMatchObject({ status: "checked", coins: 24_000, paid_coins: 12_000, chest: 1, paid_chest: 0 });
    vi.setSystemTime(T + 3);
    const html = await adminPage(sql, d1);
    expect(html).toContain("moved up: 12,000 paid ");
    expect(html).toContain("12,000 to pay");
    // Two sign-offs of one card at once, and another after: the difference once.
    const seen = cardOf((await prizesOf(sql)).map((r) => r.p));
    await Promise.all([signOff(sql, ID, "admin:a@x", T + 4, seen), signOff(sql, ID, "admin:b@x", T + 5, seen)]);
    await signOff(sql, ID, "admin:e@x", T + 6);
    expect((await eventRow(sql, ID))!.status).toBe("done");
    expect(await coinsOf(sql, up.p.user_id)).toBe(24_000);
    expect(await sql.first("SELECT event_id FROM event_chests WHERE user_id = ?", up.p.user_id)).toEqual({ event_id: ID });
    expect((await sql.all<{ op_id: string }>("SELECT DISTINCT op_id FROM ledger WHERE op_id LIKE 'event:%' AND account = (SELECT account FROM ledger_accounts WHERE user_id = ?)", up.p.user_id)).length).toBe(2);
    for (const r of await settled(sql, ps)) expect(r.got).toBe(r.struck ? 0 : Math.max(r.pays, before.get(r.id)!));
    // Undone: 1st is back and paid, and nobody gives anything back.
    const after = new Map((await settled(sql, ps)).map((r) => [r.id, r.got]));
    await setCase(sql, x, "cleared", "detection", "probe", T + 7);
    await undoDisqualify(sql, ID, x, "admin:e@x", T + 7);
    await advancePayouts(sql, T + 8, readDeep);
    await signOff(sql, ID, "admin:e@x", T + 9);
    expect(await coinsOf(sql, x)).toBe(24_000);
    for (const r of await settled(sql, ps)) expect(r.got).toBeGreaterThanOrEqual(after.get(r.id)!);
    for (const p of ps) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
  });

  it("a moved-up winner whose own case opens: the difference waits like any prize, and what they were paid stays", async () => {
    const { sql, x } = await caseOpen("pool");
    await signOff(sql, ID, "admin:e@x", T + 1);
    await disqualify(sql, ID, x, "admin:e@x", T + 2);
    await advancePayouts(sql, T + 3, readDeep);
    const up = (await prizesOf(sql)).find((r) => r.p.place === 1)!.p.user_id;
    await setCase(sql, up, "review", "detection", "probe", T + 3);
    await signOff(sql, ID, "admin:e@x", T + 4);
    expect([await coinsOf(sql, up), await statusOf(sql, up), (await eventRow(sql, ID))!.status]).toEqual([12_000, "checked", "checking"]);
    await disqualify(sql, ID, up, "admin:e@x", T + 5);
    expect(await sql.first("SELECT status, coins, chest FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, up)).toEqual({ status: "void", coins: 12_000, chest: 0 });
  });

  it("a difference is paid last: never while another prize waits, a first payment failed, a case opens or the places change", async () => {
    // 1st waits and is struck after the rest were paid; 5th's case is open: the differences wait for theirs.
    const setup = async () => {
      const out = await caseOpen("pool");
      await signOff(out.sql, ID, "admin:e@x", T + 1);
      await disqualify(out.sql, ID, out.x, "admin:e@x", T + 2);
      await advancePayouts(out.sql, T + 2, readDeep);
      const up = (await prizesOf(out.sql)).filter((r) => r.p.paid_at !== null && r.p.status === "checked").map((r) => r.p.user_id);
      expect(up.length).toBeGreaterThan(1);
      return { ...out, up };
    };
    const ups = async (sql: Sql) => (await sql.first<{ n: number }>("SELECT COUNT(DISTINCT op_id) AS n FROM ledger WHERE op_id LIKE 'event:%:up:%'"))!.n;
    const a = await setup();
    const last = a.up.at(-1)!;
    await setCase(a.sql, last, "review", "detection", "probe", T + 3);
    const rows = (await prizesOf(a.sql)).filter((r) => a.up.includes(r.p.user_id));
    expect(rows.map((r) => r.p.waits)).toEqual(a.up.map((id) => (id === last ? "review" : "others")));
    // (The player who moves up into the last paid place has a first payment: it's paid meanwhile.)
    expect((await signOff(a.sql, ID, "admin:e@x", T + 4)).paid).toBe(1);
    expect(await signOff(a.sql, ID, "admin:e@x", T + 4)).toMatchObject({ ok: false, paid: 0 });
    for (const r of rows) expect((await payWaiting(a.sql, ID, r.p.user_id, "admin:e@x", T + 4, waitingCardOf(r.p))).ok).toBe(false);
    expect(await ups(a.sql)).toBe(0);
    await setCase(a.sql, last, "cleared", "admin:e@x", "clean", T + 5);
    expect(await signOff(a.sql, ID, "admin:e@x", T + 6)).toEqual({ ok: true, paid: a.up.length });
    expect(await ups(a.sql)).toBe(a.up.length);
    // Between the sign-off's read and the payment: another's case opening, or the places changing, stops every difference after it.
    for (const change of ["case", "version"] as const) {
      const b = await setup();
      const mid: Sql = {
        ...b.sql,
        batch: async (q) => {
          if (q.some((x) => x.params.some((v) => String(v).includes(":up:"))) && !(await ups(b.sql)))
            await (change === "case" ? setCase(b.sql, b.up.at(-1)!, "review", "detection", "probe", T + 3) : b.sql.run("UPDATE events SET version = 'moved' WHERE id = ?", ID));
          return b.sql.batch(q);
        },
      } as Sql;
      expect((await signOff(mid, ID, "admin:e@x", T + 4)).paid, change).toBe(1);
      expect(await ups(b.sql), change).toBe(0);
    }

    // A first payment that fails keeps the differences back; the next sign-off pays both.
    const c = await setup();
    const entrant = (await prizesOf(c.sql)).find((r) => r.p.paid_at === null)!.p.user_id;
    const broken: Sql = { ...c.sql, batch: async (q) => (q.some((x) => x.params.includes(entrant)) ? Promise.reject(new Error("D1 is away")) : c.sql.batch(q)) } as Sql;
    expect((await signOff(broken, ID, "admin:e@x", T + 4)).paid).toBe(0);
    expect(await ups(c.sql)).toBe(0);
    expect(await signOff(c.sql, ID, "admin:e@x", T + 5)).toEqual({ ok: true, paid: c.up.length + 1 });
  });

  it("the card says when a disqualified player was already paid: both names and the extra coins, before the person presses", async () => {
    // 1st is paid while 2nd waits; then 1st is disqualified, so 2nd's prize is 1st's.
    const { sql, d1, ps } = await played(16, 4);
    await advancePayouts(sql, T, readDeep);
    const [one, two] = (await prizesOf(sql)).map((r) => r.p.user_id) as [string, string];
    const name = (id: string) => ps.find((p) => p.id === id)!.name;
    await setCase(sql, two, "pool", "detection", "probe", T, null, "1v1");
    await signOff(sql, ID, "admin:e@x", T + 1);
    vi.setSystemTime(T + 2);
    expect(await adminPage(sql, d1)).not.toContain("Extra coins:");
    await disqualify(sql, ID, one, "admin:e@x", T + 2);
    await advancePayouts(sql, T + 3, readDeep);
    const html = (await adminPage(sql, d1)).replaceAll("&#39;", "'");
    const said = `${name(one)} was already paid 24,000 coins and the secret chest before being disqualified. Because of that, ${name(two)}'s prize grows by 12,000 coins and the secret chest`;
    expect(html).toContain(`<b>Extra coins:</b> ${said}`);
    // In the confirm of the press that pays them too.
    expect(html.match(new RegExp(`data-confirm="[^"]*${said}[^"]*extra coins in all`))).not.toBeNull();
    const facts = await signOffFacts(sql, (await eventRow(sql, ID))!, T + 3);
    const due = facts.prizes.filter((r) => r.p.status !== "paid").reduce((n, r) => n + r.p.coins - r.p.paid_coins, 0);
    expect(facts.paidTwice.up.reduce((n, u) => n + u.coins, 0)).toBe(due - 12_000);
    // A disqualified player who was never paid costs nothing extra, so nothing is said.
    const quiet = await caseOpen("pool");
    await signOff(quiet.sql, ID, "admin:e@x", T + 1);
    await disqualify(quiet.sql, ID, quiet.x, "admin:e@x", T + 2);
    expect((await signOffFacts(quiet.sql, (await eventRow(quiet.sql, ID))!, T + 3)).paidTwice).toEqual({ struck: [], up: [] });
  });

  it("a strike of a player who was never paid can still take the event past its prizes: the card and the confirm give both totals", async () => {
    // (The struck player's games count as wins for their opponents, so paid players can swap places. Every player below the prizes tried.)
    let over = 0;
    const base = await played(16, 4);
    const places = (await entriesOf(base.sql, ID)).filter((e) => e.place! > 4).map((e) => e.place!);
    for (const place of new Set(places)) {
      const { sql, d1 } = await played(16, 4);
      await advancePayouts(sql, T, readDeep);
      await signOff(sql, ID, "admin:e@x", T + 1);
      const spent = async () => (await sql.first<{ n: number }>("SELECT SUM(paid_coins) AS n FROM event_payouts WHERE event_id = ?", ID))!.n;
      expect(await spent()).toBe(46_000);
      await disqualify(sql, ID, (await entriesOf(sql, ID)).find((e) => e.place === place)!.user_id, "admin:e@x", T + 2);
      await advancePayouts(sql, T + 3, readDeep);
      vi.setSystemTime(T + 3);
      const html = await adminPage(sql, d1);
      const said = html.match(/This brings the event to ([\d,]+) coins\. Its prizes are 46,000\./g) ?? [];
      await signOff(sql, ID, "admin:e@x", T + 4);
      const now = await spent();
      if (now > 46_000) {
        over++;
        expect(said, `place ${place}`).toEqual(Array(2).fill(`This brings the event to ${now.toLocaleString("en-US")} coins. Its prizes are 46,000.`));
      } else expect(said, `place ${place}`).toEqual([]);
    }
    expect(over).toBeGreaterThan(0);
  });

  it("moved up twice after being paid (4th, 3rd, then shared 2nd): each difference once, two presses at once or a stale card too", async () => {
    const { sql, ps } = await played(16, 4);
    const [p1, p2, p3, p4] = ps.map((p) => p.id) as [string, string, string, string];
    const at = async () => (await sql.first<{ place: number }>("SELECT place FROM event_payouts WHERE event_id = ? AND user_id = ?", ID, p4))!.place;
    const steps: [string, number, number][] = [
      [p1, 4, 4_000],
      [p2, 3, 6_000],
      [p3, 2, 9_000],
    ];
    let t = T;
    let stale = "";
    for (const [struck, place, coins] of steps) {
      await disqualify(sql, ID, struck, "admin:e@x", ++t);
      await advancePayouts(sql, ++t, readDeep);
      const seen = cardOf((await prizesOf(sql)).map((r) => r.p));
      if (stale) expect(await signOff(sql, ID, "admin:e@x", ++t, stale)).toEqual({ ok: false, message: PRIZES_CHANGED, paid: 0 });
      await Promise.all([signOff(sql, ID, "admin:a@x", ++t, seen), signOff(sql, ID, "admin:b@x", t, seen)]);
      await signOff(sql, ID, "admin:e@x", ++t);
      expect([await at(), await coinsOf(sql, p4), (await eventRow(sql, ID))!.status]).toEqual([place, coins, "done"]);
      stale = seen;
    }
    expect((await sql.all<{ delta: number }>("SELECT l.delta FROM ledger l JOIN ledger_accounts a ON a.account = l.account WHERE a.user_id = ? AND l.op_id LIKE 'event:%' ORDER BY l.created_at", p4)).map((r) => r.delta)).toEqual([4_000, 2_000, 3_000]);
    for (const p of ps) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
  });

  it("random strikes, undos, checks and sign-offs, two at once: in the end every player has at least what their place pays, each payment once, and nobody lost a coin", async () => {
    for (let seed = 1; seed <= 12; seed++) {
      let n = seed * 7919;
      const rnd = (k: number) => (n = (n * 48271) % 2147483647) % k;
      const { sql, ps } = await played(16, 4);
      let t = T;
      let had = new Map(ps.map((p) => [p.id, 0]));
      const look = async () => {
        const now = await settled(sql, ps);
        for (const r of now) expect(r.got, `seed ${seed}`).toBeGreaterThanOrEqual(had.get(r.id)!);
        had = new Map(now.map((r) => [r.id, r.got]));
        return now;
      };
      for (let i = 0; i < 14; i++) {
        t += 1000;
        const who = ps[rnd(7)]!.id;
        const act = rnd(5);
        if (act === 0) await disqualify(sql, ID, who, "admin:e@x", t);
        else if (act === 1) await undoDisqualify(sql, ID, who, "admin:e@x", t);
        else if (act === 2) await Promise.all([signOff(sql, ID, "admin:a@x", t), signOff(sql, ID, "admin:b@x", t)]);
        else if (act === 3) await Promise.all([signOff(sql, ID, "admin:a@x", t), disqualify(sql, ID, who, "admin:e@x", t)]);
        else await advancePayouts(sql, t, readDeep);
        await look();
      }
      await advancePayouts(sql, t + 1, readDeep);
      await signOff(sql, ID, "admin:e@x", t + 2);
      expect((await eventRow(sql, ID))!.status, `seed ${seed}`).toBe("done");
      for (const r of await look()) if (!r.struck) expect(r.got, `seed ${seed}`).toBeGreaterThanOrEqual(r.pays);
      // (What the event says it paid is what the ledger holds.)
      for (const p of await sql.all<{ user_id: string; paid_coins: number }>("SELECT user_id, paid_coins FROM event_payouts WHERE event_id = ?", ID)) expect(await coinsOf(sql, p.user_id), `seed ${seed}`).toBe(p.paid_coins);
      for (const p of ps) expect(await ledgerMismatches(sql, p.id)).toEqual([]);
    }
  });

  it("no player can tell whose prize waits: the event's page and Past winners read Checking for every prize until the last is paid", async () => {
    const { sql, x } = await caseOpen("pool");
    const shown = async () => {
      const page = (await pagePublic(sql, (await eventRow(sql, ID))!, T + 1)).payouts!;
      return [...page, ...(await pastEvents(sql, T + 1))[0]!.top].map((p) => p.status);
    };
    expect(new Set(await shown())).toEqual(new Set(["checking"]));
    await signOff(sql, ID, "admin:e@x", T + 1);
    expect(new Set(await shown())).toEqual(new Set(["checking"]));
    const said = JSON.stringify([(await pagePublic(sql, (await eventRow(sql, ID))!, T + 1)).payouts, await pastEvents(sql, T + 1), await eventsList(sql, (await getUser(sql, x))!, "US", T + 1, false)]);
    expect(said).not.toMatch(/waits|unread|pool|review|fair/);
    await setCase(sql, x, "cleared", "admin:e@x", "clean", T + 2);
    await signOff(sql, ID, "admin:e@x", T + 3);
    expect(new Set(await shown())).toEqual(new Set(["paid"]));
  });

  it("the admin's card: why a prize waits, Pay this prize anyway beside it, and Sign off for the ready ones", async () => {
    vi.setSystemTime(START + 8 * DAY);
    const { sql, d1, x } = await caseOpen("review");
    let html = await adminPage(sql, d1);
    expect(html).toContain("<b>Waits.</b> Their fair play case is in review.");
    expect(html).toContain('<button class="clear">Sign off and pay the ready prizes</button> <span class="muted">3 ready, 1 waiting for fair play.</span>');
    expect(html).toContain("<button>Pay this prize anyway</button>");
    expect(hiddenOf(html, "pay")).toEqual({ user: x, prize: waitingCardOf((await prizesOf(sql))[0]!.p) });
    expect(hiddenOf(html, "signoff").prizes).not.toContain(x);
    await signOff(sql, ID, "admin:e@x", T + 1);
    html = await adminPage(sql, d1);
    expect(html).toContain('<button class="clear" disabled>Sign off and pay the ready prizes</button>');
  });
});
