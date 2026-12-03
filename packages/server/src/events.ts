import {
  WEEKLY_CUP,
  WEEKLY_CUP_TEXT,
  checkInOpensAt,
  cupId,
  cupStart,
  entryRefusal,
  mulberry32,
  pairRound,
  paidPlaces,
  prizesFor,
  ratingNow,
  rollCupChest,
  roundsFor,
  signUpOpensAt,
  startOnOrAfter,
  swissStandings,
  type CrateRoll,
  type CupGameRow,
  type CupList,
  type CupPage,
  type CupPast,
  type CupPayout,
  type CupPlayer,
  type CupPrizeNotice,
  type CupStandingRow,
  type CupStatus,
  type CupSummary,
  type CupYou,
  type ItemInstance,
  type Standing,
  type SwissGame,
  type SwissPlayer,
} from "@chessroyale/core";
import type { Sql, Stmt, User } from "./accounts.ts";
import { rankedRecordOf } from "./ranked.ts";
import { rankOf } from "./ranked-schema.ts";
import { looksOf } from "./locker.ts";
import { seatName } from "./text-filter.ts";
import { LINKED_SQL } from "./fairplay.ts";
import { applyOp, cond, leg, ledgerAccount } from "./ledger.ts";

/**
 * The Weekly Cup on the server (Eric, Dec 3; docs/areas/events.md): its rows in D1 (event-schema.ts), who may sign up, check in, come back
 * or withdraw, each round's pairs and each result, the finish and its prizes, the payouts held for fair play's checks, the winner's chest,
 * and what the pop-up and the page read. D1 is the event's record; its Durable Object (event-do.ts) only keeps its time, calling
 * `planRound`, `startRound`, `applyResult` and `finishEvent` here. Every write is guarded in its statement, so a step that runs twice
 * (an alarm and a report at once, a retry after a deploy) changes things once.
 */

const H = 3_600_000;
const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });

export interface EventRow {
  id: string;
  kind: string;
  starts_at: number;
  status: CupStatus;
  rounds: number | null;
  round: number;
  round_at: number | null;
  prizes: string | null;
  note: string | null;
  paid: number | null;
  checked_in: number | null;
  paused: number;
  ended_at: number | null;
  updated_at: number;
}

export interface EntryRow {
  event_id: string;
  user_id: string;
  name: string;
  seed: number;
  registered_at: number;
  checked_in_at: number | null;
  paused: number;
  withdrawn_at: number | null;
  struck: number;
  place: number | null;
}

export interface GameRow {
  event_id: string;
  round: number;
  board: number;
  white_id: string;
  black_id: string | null;
  code: string | null;
  game_id: string | null;
  result: string | null;
  reason: string | null;
  forfeit: number;
  started_at: number;
  ended_at: number | null;
}

export interface PayoutRow {
  event_id: string;
  user_id: string;
  place: number;
  coins: number;
  paid_coins: number;
  chest: number;
  status: "held" | "person" | "paid" | "void";
  why: string | null;
  asked_at: number | null;
  decided_by: string | null;
  decided_at: number | null;
  paid_at: number | null;
  seen_at: number | null;
}

// ---------------- The weeks ----------------

/** This week's and next week's rows, made once each (the cron and every read make sure). An admin's move keeps the id. */
export async function ensureEvents(sql: Sql, now: number): Promise<void> {
  const a = startOnOrAfter(now - 12 * H);
  const b = startOnOrAfter(a + 1);
  await sql.batch([a, b].map((start) => stmt("INSERT OR IGNORE INTO events (id, kind, starts_at, status, updated_at) VALUES (?, 'weekly', ?, 'scheduled', ?)", cupId(start), start, now)));
}

export const eventRow = (sql: Sql, id: string) => sql.first<EventRow>("SELECT * FROM events WHERE id = ?", id);

/** The prize table for an event: an admin's for it, else the settings'. */
export function prizeTable(ev: Pick<EventRow, "prizes">): number[] {
  try {
    const t = ev.prizes ? (JSON.parse(ev.prizes) as unknown) : null;
    if (Array.isArray(t) && t.length && t.every((x) => Number.isInteger(x) && x > 0)) return t as number[];
  } catch {
    // (A bad override: the settings'.)
  }
  return [...WEEKLY_CUP.prizes];
}

/** When sign-up opens for an event: after the slot before its own date, or before its start if an admin moved it earlier. */
export function signUpAtFor(ev: Pick<EventRow, "id" | "starts_at">): number {
  return signUpOpensAt(Math.min(cupStart(ev.id) ?? ev.starts_at, ev.starts_at));
}

function summaryOf(ev: EventRow, entrants: number): CupSummary {
  return {
    id: ev.id,
    name: WEEKLY_CUP.name,
    startsAt: ev.starts_at,
    status: ev.status,
    round: ev.round,
    rounds: ev.rounds,
    entrants,
    signUpAt: signUpAtFor(ev),
    checkInAt: checkInOpensAt(ev.starts_at),
    note: ev.note,
    prizes: prizeTable(ev),
    paid: ev.paid,
  };
}

const entrantsOf = async (sql: Sql, id: string) => (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM event_entries WHERE event_id = ? AND withdrawn_at IS NULL", id))?.n ?? 0;

/** The live or next event and the one after: live first, then upcoming by start, then a cancelled or called-off week (with its line). */
export async function currentEvents(sql: Sql, now: number): Promise<EventRow[]> {
  // (Live and upcoming first: a called-off or cancelled week still shows its line, but never pushes a live or upcoming one out.)
  return sql.all<EventRow>(
    "SELECT * FROM events WHERE starts_at >= ? AND status IN ('scheduled', 'running', 'cancelled', 'called_off') ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'scheduled' THEN 1 ELSE 2 END, starts_at LIMIT ?",
    now - 12 * H,
    WEEKLY_CUP.upcoming,
  );
}

// ---------------- Who may sign up ----------------

/**
 * Another account in this event played from a device this one played from, both within WEEKLY_CUP.deviceDays (fair play's devices), as a
 * condition on ?1 (the event), ?2 (the account) and `since` (the parameter it names): read for the line, and again inside the sign-up's
 * INSERT so two sign-ups sent at once can't both pass.
 */
const CLASH = (since: string) => `EXISTS (SELECT 1 FROM event_entries e
       JOIN fairplay_devices d1 ON d1.user_id = e.user_id AND d1.last_seen > ${since}
       JOIN fairplay_devices d2 ON d2.device = d1.device AND d2.user_id = ?2 AND d2.last_seen > ${since}
       WHERE e.event_id = ?1 AND e.user_id != ?2 AND e.withdrawn_at IS NULL)`;
const deviceSince = (now: number) => now - WEEKLY_CUP.deviceDays * 24 * H;

async function deviceClash(sql: Sql, eventId: string, userId: string, now: number): Promise<boolean> {
  const row = await sql.first(`SELECT 1 WHERE ${CLASH("?3")}`, eventId, userId, deviceSince(now)).catch(() => null);
  return !!row;
}

/** Whether sign-up is open now: scheduled, sign-up open and not started; or running with late join still open. */
function signUpLine(ev: EventRow, now: number): string | null {
  if (ev.status === "scheduled") {
    if (now < signUpAtFor(ev)) return WEEKLY_CUP_TEXT.notOpen;
    return null;
  }
  if (ev.status === "running" && ev.round < WEEKLY_CUP.lateJoinThrough) return null;
  if (ev.status === "cancelled") return ev.note ?? WEEKLY_CUP_TEXT.cancelled;
  if (ev.status === "called_off") return WEEKLY_CUP_TEXT.calledOff;
  return WEEKLY_CUP_TEXT.closed;
}

/** Why this account can't sign up for this event now (the line it reads), or null: it may. `country`: the request's (cf.country). */
export async function refusalFor(sql: Sql, user: User | null, ev: EventRow, country: string | null, now: number): Promise<string | null> {
  const timing = signUpLine(ev, now);
  if (timing) return timing;
  if (!user) return WEEKLY_CUP_TEXT.guest;
  const rated = (await sql.first<{ games: number }>("SELECT games FROM ranked_1v1 WHERE user_id = ?", user.id).catch(() => null))?.games ?? 0;
  const line = entryRefusal({ signedIn: !!(user.email || user.google_sub), country, createdAt: user.created_at, ratedGames: rated, now });
  if (line) return line;
  if (await deviceClash(sql, ev.id, user.id, now)) return WEEKLY_CUP_TEXT.device;
  if ((await entrantsOf(sql, ev.id)) >= WEEKLY_CUP.maxEntrants) return WEEKLY_CUP_TEXT.full;
  return null;
}

export type EntryAnswer = { ok: true } | { ok: false; message: string };

/**
 * A registered player who missed check-in, joining while the event runs: checked in now, as a late joiner (their missed rounds count 0),
 * only while late join is open (in the statement, as the sign-up's own guard is).
 */
async function lateCheckIn(sql: Sql, userId: string, id: string, now: number): Promise<EntryAnswer> {
  await sql.run(
    `UPDATE event_entries SET checked_in_at = ?1 WHERE event_id = ?2 AND user_id = ?3 AND checked_in_at IS NULL AND withdrawn_at IS NULL
       AND EXISTS (SELECT 1 FROM events WHERE id = ?2 AND status = 'running' AND round < ?4)`,
    now,
    id,
    userId,
    WEEKLY_CUP.lateJoinThrough,
  );
  const ok = await sql.first("SELECT 1 FROM event_entries WHERE event_id = ? AND user_id = ? AND checked_in_at IS NOT NULL AND withdrawn_at IS NULL", id, userId);
  return ok ? { ok: true } : { ok: false, message: WEEKLY_CUP_TEXT.closed };
}

/**
 * Signs up (free). In the last WEEKLY_CUP.checkInMinutes, or as a late joiner while the event runs, that also checks in; a player who
 * registered and missed check-in joins the same way (lateCheckIn). The row goes in only while the event takes sign-ups, isn't full and
 * no other entrant shares a device with this account (all in the statement: two at once never pass the cap or the device rule); a second
 * sign-up changes nothing.
 */
export async function register(sql: Sql, user: User | null, id: string, country: string | null, now: number, admin = false): Promise<EntryAnswer> {
  const ev = await eventRow(sql, id);
  if (!ev) return { ok: false, message: "No such event." };
  const mine = user ? await sql.first<EntryRow>("SELECT * FROM event_entries WHERE event_id = ? AND user_id = ? AND withdrawn_at IS NULL", id, user.id) : null;
  if (mine) return ev.status === "running" && mine.checked_in_at === null ? lateCheckIn(sql, user!.id, id, now) : { ok: true };
  const why = await refusalFor(sql, user, ev, country, now);
  if (why || !user) return { ok: false, message: why ?? WEEKLY_CUP_TEXT.guest };
  const { record } = await rankedRecordOf(sql, user.id);
  const seed = Math.round(ratingNow(record, now).rating);
  const checkIn = ev.status === "running" || now >= checkInOpensAt(ev.starts_at) ? now : null;
  await sql.run(
    `INSERT INTO event_entries (event_id, user_id, name, seed, registered_at, checked_in_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE EXISTS (SELECT 1 FROM events WHERE id = ?1 AND (status = 'scheduled' OR (status = 'running' AND round < ?7)))
       AND (SELECT COUNT(*) FROM event_entries WHERE event_id = ?1 AND withdrawn_at IS NULL) < ?8
       AND NOT ${CLASH("?9")}
     ON CONFLICT (event_id, user_id) DO UPDATE SET withdrawn_at = NULL, checked_in_at = COALESCE(excluded.checked_in_at, event_entries.checked_in_at)
       WHERE event_entries.withdrawn_at IS NOT NULL AND (SELECT status FROM events WHERE id = ?1) = 'scheduled'`,
    id,
    user.id,
    seatName(user.name, "Player", admin),
    seed,
    now,
    checkIn,
    WEEKLY_CUP.lateJoinThrough,
    WEEKLY_CUP.maxEntrants,
    deviceSince(now),
  );
  const ok = await sql.first("SELECT 1 FROM event_entries WHERE event_id = ? AND user_id = ? AND withdrawn_at IS NULL", id, user.id);
  if (ok) return { ok: true };
  return { ok: false, message: (await deviceClash(sql, id, user.id, now)) ? WEEKLY_CUP_TEXT.device : WEEKLY_CUP_TEXT.closed };
}

/** Unregisters (before the start only: the row goes). */
export async function unregister(sql: Sql, userId: string, id: string, now: number): Promise<EntryAnswer> {
  await sql.run("DELETE FROM event_entries WHERE event_id = ?1 AND user_id = ?2 AND EXISTS (SELECT 1 FROM events WHERE id = ?1 AND status = 'scheduled' AND starts_at > ?3)", id, userId, now);
  return { ok: true };
}

/** Checks in (the last WEEKLY_CUP.checkInMinutes before the start; while it runs, a late join: lateCheckIn). */
export async function checkIn(sql: Sql, userId: string, id: string, now: number): Promise<EntryAnswer> {
  const ev = await eventRow(sql, id);
  if (ev?.status === "running") return lateCheckIn(sql, userId, id, now);
  if (!ev || ev.status !== "scheduled" || now < checkInOpensAt(ev.starts_at) || now >= ev.starts_at) return { ok: false, message: "Check-in isn't open." };
  await sql.run("UPDATE event_entries SET checked_in_at = ? WHERE event_id = ? AND user_id = ? AND checked_in_at IS NULL AND withdrawn_at IS NULL", now, id, userId);
  return { ok: true };
}

/** I'm back: a paused player (a missed game) is paired again from the next round. */
export async function comeBack(sql: Sql, userId: string, id: string): Promise<EntryAnswer> {
  await sql.run("UPDATE event_entries SET paused = 0 WHERE event_id = ?1 AND user_id = ?2 AND withdrawn_at IS NULL AND EXISTS (SELECT 1 FROM events WHERE id = ?1 AND status = 'running')", id, userId);
  return { ok: true };
}

/** Withdraws while it runs (final: every round left counts 0); before the start, it's Unregister. */
export async function withdraw(sql: Sql, userId: string, id: string, now: number): Promise<EntryAnswer> {
  const ev = await eventRow(sql, id);
  if (ev?.status === "scheduled") return unregister(sql, userId, id, now);
  await sql.run("UPDATE event_entries SET withdrawn_at = ? WHERE event_id = ?2 AND user_id = ?3 AND withdrawn_at IS NULL AND EXISTS (SELECT 1 FROM events WHERE id = ?2 AND status = 'running')", now, id, userId);
  return { ok: true };
}

// ---------------- Rounds ----------------

export const entriesOf = (sql: Sql, id: string) => sql.all<EntryRow>("SELECT * FROM event_entries WHERE event_id = ? ORDER BY registered_at", id);
export const gamesOf = (sql: Sql, id: string) => sql.all<GameRow>("SELECT * FROM event_games WHERE event_id = ? ORDER BY round, board", id);

const BYE_BOARD = 10_000;

/** The games as standings read them (a bye is a row with no Black; a game still being played isn't one yet). */
export function swissGamesOf(games: readonly GameRow[]): SwissGame[] {
  return games
    .filter((g) => g.black_id !== null && g.result !== null)
    .map((g) => ({ round: g.round, white: g.white_id, black: g.black_id!, result: g.result as SwissGame["result"], ...(g.forfeit ? { forfeit: true } : {}) }));
}

/** Each player's byes, by round. */
const byesOf = (games: readonly GameRow[], uid: string) => games.filter((g) => g.black_id === null && g.white_id === uid).map((g) => g.round);

/** A player's points so far (a bye 1, a forfeit win 1). */
export function pointsOf(games: readonly GameRow[], uid: string): number {
  let p = 0;
  for (const g of games) {
    if (g.black_id === null) {
      if (g.white_id === uid) p += 1;
      continue;
    }
    if (g.result === null || (g.white_id !== uid && g.black_id !== uid)) continue;
    if (g.result === "1/2-1/2") p += 0.5;
    else if (g.result === (g.white_id === uid ? "1-0" : "0-1")) p += 1;
  }
  return p;
}

/** Who's paired next round: checked in, not paused, not withdrawn, not struck. */
export const pairable = (e: EntryRow) => e.checked_in_at !== null && !e.paused && e.withdrawn_at === null && !e.struck;

/**
 * The next round's pairs and bye (core's pairRound over the players who are in; `roundsLeft`, this one included, for its look-ahead), or
 * null when nobody can be paired. No pairs: none avoids a rematch, so the event ends (its rounds follow the field).
 */
export function planRound(entries: readonly EntryRow[], games: readonly GameRow[], roundsLeft = 1): { pairs: { white: string; black: string }[]; bye: string | null } | null {
  const players: SwissPlayer[] = entries.filter(pairable).map((e) => {
    const mine = games.filter((g) => g.black_id !== null && (g.white_id === e.user_id || g.black_id === e.user_id));
    return {
      id: e.user_id,
      seed: e.seed,
      points: pointsOf(games, e.user_id),
      met: mine.map((g) => (g.white_id === e.user_id ? g.black_id! : g.white_id)),
      colors: mine.map((g) => (g.white_id === e.user_id ? "w" : "b")),
      hadBye: byesOf(games, e.user_id).length > 0,
    };
  });
  if (players.length < 2) return null;
  return pairRound(players, roundsLeft);
}

/**
 * A round's rows (its games with their codes, and the bye), written only by the step that claims the round (`round` the one before, as
 * read: two steps at once write one round once). Answers whether this step wrote it.
 */
export async function startRound(sql: Sql, id: string, round: number, boards: { board: number; white: string; black: string; code: string }[], bye: string | null, now: number): Promise<boolean> {
  const claim = `EXISTS (SELECT 1 FROM events WHERE id = ? AND round = ? AND round_at = ?)`;
  await sql.batch([
    stmt("UPDATE events SET round = ?, round_at = ?, updated_at = ? WHERE id = ? AND round = ? AND status = 'running'", round, now, now, id, round - 1),
    ...boards.map((b) => stmt(`INSERT OR IGNORE INTO event_games (event_id, round, board, white_id, black_id, code, started_at) SELECT ?, ?, ?, ?, ?, ?, ? WHERE ${claim}`, id, round, b.board, b.white, b.black, b.code, now, id, round, now)),
    ...(bye ? [stmt(`INSERT OR IGNORE INTO event_games (event_id, round, board, white_id, black_id, result, reason, started_at, ended_at) SELECT ?, ?, ?, ?, NULL, '1-0', 'bye', ?, ? WHERE ${claim}`, id, round, BYE_BOARD, bye, now, now, id, round, now)] : []),
  ]);
  return !!(await sql.first("SELECT 1 FROM events WHERE id = ? AND round = ? AND round_at = ?", id, round, now));
}

/** A finished game, as its 1 v 1 object reports it (duel-do.ts). */
export interface GameReport {
  round: number;
  board: number;
  code: string;
  result: "1-0" | "0-1" | "1/2-1/2";
  reason: string;
  /** The game's row in ranked_1v1_games (null: a forfeit, nothing recorded). */
  gameId: string | null;
  endedAt: number;
  /** Each side connected to the game at least once (a forfeit whose winner never came is a double forfeit). */
  seen: { w: boolean; b: boolean };
}

/**
 * A game's result, once (only while its row has none, and only from the game the row names). A first move that never came is a forfeit:
 * the side that didn't move is paused (not paired again until I'm back); if the winner never came either, both lose and both are paused.
 */
export async function applyResult(sql: Sql, eventId: string, r: GameReport): Promise<boolean> {
  const g = await sql.first<GameRow>("SELECT * FROM event_games WHERE event_id = ? AND round = ? AND board = ?", eventId, r.round, r.board);
  if (!g || g.code !== r.code || g.result !== null || !g.black_id) return false;
  const forfeit = r.reason === "no_first_move";
  const loser = r.result === "1-0" ? g.black_id : r.result === "0-1" ? g.white_id : null;
  const winnerColor = r.result === "1-0" ? "w" : "b";
  const double = forfeit && !r.seen[winnerColor];
  const result = double ? "0-0" : r.result;
  const paused = forfeit ? (double ? [g.white_id, g.black_id] : loser ? [loser] : []) : [];
  // (Only with this result written: the row now holds it.)
  const ours = "EXISTS (SELECT 1 FROM event_games WHERE event_id = ? AND round = ? AND board = ? AND code = ? AND result = ? AND ended_at = ?)";
  const oursArgs = [eventId, r.round, r.board, r.code, result, r.endedAt];
  await sql.batch([
    stmt(
      "UPDATE event_games SET result = ?, reason = ?, forfeit = ?, game_id = ?, ended_at = ? WHERE event_id = ? AND round = ? AND board = ? AND code = ? AND result IS NULL",
      result,
      double ? "no_show" : r.reason,
      forfeit ? 1 : 0,
      r.gameId,
      r.endedAt,
      eventId,
      r.round,
      r.board,
      r.code,
    ),
    ...paused.map((uid) => stmt(`UPDATE event_entries SET paused = 1 WHERE event_id = ? AND user_id = ? AND ${ours}`, eventId, uid, ...oursArgs)),
  ]);
  return true;
}

/** Games of a round still being played. */
export const openGames = (games: readonly GameRow[], round: number) => games.filter((g) => g.round === round && g.black_id !== null && g.result === null);

// ---------------- The end ----------------

/** The standings now (struck players left out): core's swissStandings over the event's games. */
export function standingsOf(ev: Pick<EventRow, "round">, entries: readonly EntryRow[], games: readonly GameRow[]): Standing[] {
  const played = new Set(games.flatMap((g) => [g.white_id, g.black_id ?? g.white_id]));
  const people = entries.filter((e) => played.has(e.user_id) || e.struck);
  const struck = new Set(entries.filter((e) => e.struck).map((e) => e.user_id));
  return swissStandings(
    people.map((e) => ({ id: e.user_id, seed: e.seed, byes: byesOf(games, e.user_id) })),
    swissGamesOf(games),
    ev.round,
    struck,
  );
}

/**
 * The event is over: each player's place, the paid places (one per WEEKLY_CUP.paidPer who played, 1st always) and a payout row for each
 * prize, held for fair play's checks (advancePayouts). Once (the status moves from running). An event that ends early (no pairing left
 * without a rematch) keeps the rounds it played as its rounds.
 */
export async function finishEvent(sql: Sql, ev: EventRow, now: number): Promise<void> {
  const [entries, games] = await Promise.all([entriesOf(sql, ev.id), gamesOf(sql, ev.id)]);
  const rows = standingsOf(ev, entries, games);
  const checkedIn = entries.filter((e) => e.checked_in_at !== null).length;
  const table = { ...WEEKLY_CUP, prizes: prizeTable(ev) };
  const paid = paidPlaces(checkedIn, table);
  const prizes = prizesFor(rows, paid, table);
  const moved = "EXISTS (SELECT 1 FROM events WHERE id = ? AND status = 'checking' AND ended_at = ?)";
  await sql.batch([
    stmt("UPDATE events SET status = 'checking', rounds = ?, paid = ?, checked_in = ?, ended_at = ?, updated_at = ? WHERE id = ? AND status = 'running'", ev.round, paid, checkedIn, now, now, ev.id),
    ...rows.map((r) => stmt(`UPDATE event_entries SET place = ? WHERE event_id = ? AND user_id = ? AND ${moved}`, r.place, ev.id, r.id, ev.id, now)),
    ...prizes.map((p) =>
      stmt(
        `INSERT OR IGNORE INTO event_payouts (event_id, user_id, place, coins, chest, status) SELECT ?, ?, ?, ?, ?, 'held' WHERE ${moved}`,
        ev.id,
        p.id,
        p.place,
        p.coins,
        p.chest ? 1 : 0,
        ev.id,
        now,
      ),
    ),
  ]);
}

// ---------------- Payouts (fair play first) ----------------

/**
 * What fair play's check says of a winner's event games (fairplay-duel.ts eventDeepCheck): still being read, read, or read but for some
 * games the deep check gave up on (`unread`: how many; the prize then goes to a person).
 */
export type DeepState = "waiting" | "read" | { unread: number };
export type DeepCheck = (sql: Sql, gameIds: readonly string[], userId: string, asked: boolean) => Promise<DeepState>;

/** Why a person must look before this prize is paid, or null: it may be paid now. */
async function personWhy(sql: Sql, p: PayoutRow, now: number): Promise<string | null> {
  if (p.place === 1) return "1st place: a person looks before the coins and the chest go out.";
  const c = await sql
    .first<{ status: string; linked: number }>(`SELECT c.status, ${LINKED_SQL("c", now)} AS linked FROM fairplay_cases c WHERE c.user_id = ?`, p.user_id)
    .catch(() => null);
  if (c?.linked) return "Linked to an account in fair play's pool.";
  if (c && ["watch", "review", "pool", "banned"].includes(c.status)) return `Fair play: ${c.status}.`;
  // (A report on one of their event games, even one that hasn't raised a case yet: the match is the game's code.)
  const reported = await sql
    .first<{ n: number }>(
      "SELECT COUNT(*) AS n FROM reports WHERE target = ?2 AND match IN (SELECT code FROM event_games WHERE event_id = ?1 AND (white_id = ?2 OR black_id = ?2) AND code IS NOT NULL)",
      p.event_id,
      p.user_id,
    )
    .catch(() => null);
  if (reported?.n) return `Reported in this event (${reported.n}).`;
  return null;
}

/** A winner's played games in an event (their rows in ranked_1v1_games). */
async function gameIdsOf(sql: Sql, eventId: string, userId: string): Promise<string[]> {
  return (
    await sql.all<{ game_id: string }>("SELECT game_id FROM event_games WHERE event_id = ?1 AND (white_id = ?2 OR black_id = ?2) AND game_id IS NOT NULL", eventId, userId)
  ).map((r) => r.game_id);
}

/**
 * Moves every held prize on (the cron, every 15 minutes): its winner's event games read by the deep check (asked at tier 0, `deep`);
 * then paid, unless a person must look (1st always; anyone fair play is watching, holding or has linked; anyone reported in the event;
 * games the deep check couldn't read), or the checks took longer than WEEKLY_CUP.holdHours (then a person too). The players just below
 * the paid places (to WEEKLY_CUP.checkTop) are checked too, in case a disqualification moves them up. An event with nothing left held or
 * waiting for a person is done. A prize that fails goes to a person with the error and the rest go on: one bad row never holds up the
 * others.
 */
export async function advancePayouts(sql: Sql, now: number, deep: DeepCheck): Promise<{ paid: number; person: number }> {
  const out = { paid: 0, person: 0 };
  const events = await sql.all<EventRow>("SELECT * FROM events WHERE status = 'checking'");
  for (const ev of events) {
    const rows = await sql.all<PayoutRow>("SELECT * FROM event_payouts WHERE event_id = ? AND status = 'held' ORDER BY place", ev.id);
    for (const p of rows) {
      try {
        const state = await deep(sql, await gameIdsOf(sql, ev.id, p.user_id), p.user_id, !!p.asked_at);
        if (!p.asked_at) await sql.run("UPDATE event_payouts SET asked_at = ? WHERE event_id = ? AND user_id = ?", now, ev.id, p.user_id);
        const late = now >= (ev.ended_at ?? now) + WEEKLY_CUP.holdHours * H;
        if (state === "waiting" && !late) continue;
        const why =
          state === "waiting"
            ? `The checks didn't finish in ${WEEKLY_CUP.holdHours} hours.`
            : typeof state === "object" && state.unread > 0
              ? `The deep check couldn't read ${state.unread} of their games.`
              : await personWhy(sql, p, now);
        if (why) {
          await sql.run("UPDATE event_payouts SET status = 'person', why = ? WHERE event_id = ? AND user_id = ? AND status = 'held'", why, ev.id, p.user_id);
          out.person++;
        } else if (await payPrize(sql, ev.id, p.user_id, now, "checks")) out.paid++;
      } catch (e) {
        console.error(`weekly cup: ${ev.id} prize for ${p.user_id} failed: ${String(e)}`);
        await sql
          .run("UPDATE event_payouts SET status = 'person', why = ? WHERE event_id = ? AND user_id = ? AND status = 'held'", `The payout failed: ${String(e).slice(0, 200)}`, ev.id, p.user_id)
          .catch(() => undefined);
        out.person++;
      }
    }
    // (The buffer below the paid places: asked once, never waited for.)
    const buffer = await sql.all<{ user_id: string }>(
      "SELECT user_id FROM event_entries WHERE event_id = ? AND place > ? AND place <= ? AND struck = 0",
      ev.id,
      ev.paid ?? WEEKLY_CUP.prizes.length,
      WEEKLY_CUP.checkTop,
    );
    for (const b of buffer) await deep(sql, await gameIdsOf(sql, ev.id, b.user_id), b.user_id, false).catch(() => "waiting");
    const left = await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM event_payouts WHERE event_id = ? AND status IN ('held', 'person')", ev.id);
    if (!left?.n) await sql.run("UPDATE events SET status = 'done', updated_at = ? WHERE id = ? AND status = 'checking'", now, ev.id);
  }
  return out;
}

/**
 * Pays a prize, once: what's owed of its coins (earned coins, never refundable) and, for 1st, the secret chest unless the account has had
 * one (one per account, ever: a second win gets the coins). One ledger op, applied only while the prize is held or waiting for a person and
 * still owes what was read; the prize marked paid with it. The first payment is `event:<event>:<ledger id>`; a player a disqualification
 * moved up is paid the difference to their new prize as `event:<event>:<ledger id>:to<coins>` (what's paid only grows, so each is new), or
 * the chest alone as `…:chest`. Answers whether this call paid it.
 */
export async function payPrize(sql: Sql, eventId: string, userId: string, now: number, by: string): Promise<boolean> {
  const p = await sql.first<PayoutRow>("SELECT * FROM event_payouts WHERE event_id = ? AND user_id = ?", eventId, userId);
  if (!p || (p.status !== "held" && p.status !== "person")) return false;
  const me = await ledgerAccount(sql, userId);
  if (!me) {
    await sql.run("UPDATE event_payouts SET status = 'void', why = 'The account is gone.', decided_at = ? WHERE event_id = ? AND user_id = ? AND status IN ('held', 'person')", now, eventId, userId);
    return false;
  }
  const owed = p.coins - p.paid_coins;
  const chest = p.chest === 1 && !(await sql.first("SELECT 1 FROM event_chests WHERE user_id = ?", userId));
  const still = cond("EXISTS (SELECT 1 FROM event_payouts WHERE event_id = ? AND user_id = ? AND status IN ('held', 'person') AND coins = ? AND paid_coins = ?)", eventId, userId, p.coins, p.paid_coins);
  // (A payment shows its notice again: seen_at cleared. Nothing paid: the notice stays as it was.)
  const paid = (ours: { sql: string; params: unknown[] }, fresh = true) =>
    stmt(
      `UPDATE event_payouts SET status = 'paid', paid_coins = MAX(paid_coins, coins), paid_at = ?, ${fresh ? "seen_at = NULL, " : ""}decided_by = COALESCE(decided_by, ?), decided_at = COALESCE(decided_at, ?)
       WHERE event_id = ? AND user_id = ? AND status IN ('held', 'person') AND coins = ? AND paid_coins = ? AND ${ours.sql}`,
      now,
      by,
      now,
      eventId,
      userId,
      p.coins,
      p.paid_coins,
      ...ours.params,
    );
  // (Nothing more owed: a player a disqualification moved down keeps what they were paid.)
  if (owed <= 0 && !chest) {
    await sql.batch([paid(cond("1"), false)]);
    return !!(await sql.first("SELECT 1 FROM event_payouts WHERE event_id = ? AND user_id = ? AND status = 'paid' AND paid_at = ?", eventId, userId, now));
  }
  const id = !p.paid_coins ? `event:${eventId}:${me.account}` : owed > 0 ? `event:${eventId}:${me.account}:to${p.coins}` : `event:${eventId}:${me.account}:chest`;
  const done = await applyOp(sql, me, {
    id,
    reason: "event",
    now,
    when: chest ? cond(`${still.sql} AND NOT EXISTS (SELECT 1 FROM event_chests WHERE user_id = ?)`, ...still.params, userId) : still,
    legs: [...(owed > 0 ? [leg.coins(userId, owed, eventId)] : []), ...(chest ? [leg.eventChestIn(userId, eventId, now)] : [])],
    also: (ours) => [paid(ours)],
  });
  return done === "applied";
}

/**
 * A person's decision on a prize (/admin/events): pay it, hold it (it waits for them with their note), or disqualify the player (struck:
 * left out of the standings, their games forfeit wins for their opponents; the places and prizes worked out again, paid ones kept; the
 * fair-play ban itself is fair play's own page). Logged.
 */
export async function decidePrize(sql: Sql, eventId: string, userId: string, decision: "pay" | "hold" | "disqualify", by: string, now: number, note = ""): Promise<{ ok: boolean; message?: string }> {
  const ev = await eventRow(sql, eventId);
  if (!ev || (ev.status !== "checking" && ev.status !== "done")) return { ok: false, message: "That event isn't paying out." };
  await logEvent(sql, eventId, by, `prize ${decision}`, `${userId}${note ? `: ${note}` : ""}`, now);
  if (decision === "pay") return { ok: await payPrize(sql, eventId, userId, now, by) };
  if (decision === "hold") {
    await sql.run("UPDATE event_payouts SET status = 'person', why = ? WHERE event_id = ? AND user_id = ? AND status IN ('held', 'person')", note || "Held by a person.", eventId, userId);
    return { ok: true };
  }
  await strike(sql, ev, userId, now);
  return { ok: true };
}

/**
 * Disqualifies a player and works the places and prizes out again: a prize not yet paid follows its player's new place (or goes, void); a
 * player moved up into a bigger prize than they were paid is held again for the difference (and the chest, for a new 1st), through the
 * checks and a person as any prize; a player moved down keeps what they were paid. The struck player's own paid prize stays paid (taking
 * it back is the follow-up in docs/areas/events.md).
 */
async function strike(sql: Sql, ev: EventRow, userId: string, now: number): Promise<void> {
  await sql.run("UPDATE event_entries SET struck = 1 WHERE event_id = ? AND user_id = ?", ev.id, userId);
  const [entries, games, payouts] = await Promise.all([entriesOf(sql, ev.id), gamesOf(sql, ev.id), sql.all<PayoutRow>("SELECT * FROM event_payouts WHERE event_id = ?", ev.id)]);
  const rows = standingsOf(ev, entries, games);
  const table = { ...WEEKLY_CUP, prizes: prizeTable(ev) };
  const prizes = prizesFor(rows, ev.paid ?? paidPlaces(ev.checked_in ?? 0, table), table);
  const keep = new Set(prizes.map((p) => p.id));
  await sql.batch([
    ...rows.map((r) => stmt("UPDATE event_entries SET place = ? WHERE event_id = ? AND user_id = ?", r.place, ev.id, r.id)),
    stmt("UPDATE event_entries SET place = NULL WHERE event_id = ? AND user_id = ?", ev.id, userId),
    ...payouts.filter((p) => p.status !== "paid" && !keep.has(p.user_id)).map((p) => stmt("UPDATE event_payouts SET status = 'void', decided_at = ? WHERE event_id = ? AND user_id = ? AND status != 'paid'", now, ev.id, p.user_id)),
    ...prizes.map((p) =>
      stmt(
        `INSERT INTO event_payouts (event_id, user_id, place, coins, chest, status) VALUES (?1, ?2, ?3, ?4, ?5, 'held')
         ON CONFLICT (event_id, user_id) DO UPDATE SET
           place = excluded.place,
           coins = MAX(excluded.coins, event_payouts.paid_coins),
           chest = CASE WHEN event_payouts.status = 'paid' THEN MAX(excluded.chest, event_payouts.chest) ELSE excluded.chest END,
           status = CASE
             WHEN excluded.coins > event_payouts.paid_coins OR (excluded.chest = 1 AND NOT EXISTS (SELECT 1 FROM event_chests WHERE user_id = ?2))
               THEN CASE WHEN event_payouts.status = 'person' THEN 'person' ELSE 'held' END
             WHEN event_payouts.paid_coins > 0 THEN 'paid'
             ELSE 'held' END`,
        ev.id,
        p.id,
        p.place,
        p.coins,
        p.chest ? 1 : 0,
      ),
    ),
    stmt("UPDATE events SET status = 'checking', updated_at = ? WHERE id = ? AND status = 'done'", now, ev.id),
  ]);
}

export async function logEvent(sql: Sql, eventId: string, by: string, action: string, detail: string | null, now: number): Promise<void> {
  await sql.run("INSERT INTO event_log (at, event_id, by, action, detail) VALUES (?, ?, ?, ?, ?)", now, eventId, by, action, detail);
}

// ---------------- The winner's secret chest ----------------

const randomHex = (bytes: number) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");

export const NO_CHEST = "You have no chest to open.";

/** Your chest: none, waiting to be opened, or opened. */
export async function chestState(sql: Sql, userId: string): Promise<"none" | "ready" | "opened"> {
  const row = await sql.first<{ opened_at: number | null }>("SELECT opened_at FROM event_chests WHERE user_id = ?", userId).catch(() => null);
  return !row ? "none" : row.opened_at === null ? "ready" : "opened";
}

/**
 * Opens your chest (once): one ride you don't own yet (core's rollCupChest; any ride if you own them all), in its usual colors, never
 * tradeable (its crate is WEEKLY_CUP.chestCrate). One ledger op (`event-chest:<ledger id>`), applied only while it's unopened. Again with
 * it opened: the ride it gave (`again`).
 */
export async function openChest(
  sql: Sql,
  userId: string,
  now: number,
  rng: () => number = mulberry32(crypto.getRandomValues(new Uint32Array(1))[0]!),
): Promise<{ ok: true; roll: CrateRoll; item: ItemInstance; again: boolean } | { ok: false; message: string }> {
  const row = await sql.first<{ event_id: string; opened_at: number | null; item_id: string | null }>("SELECT event_id, opened_at, item_id FROM event_chests WHERE user_id = ?", userId);
  if (!row) return { ok: false, message: NO_CHEST };
  if (row.opened_at === null) {
    const me = await ledgerAccount(sql, userId);
    if (!me) return { ok: false, message: NO_CHEST };
    const owned = (await sql.all<{ def: string }>("SELECT DISTINCT def FROM items WHERE user_id = ?", userId)).map((r) => r.def);
    const roll = rollCupChest(rng, owned);
    const item: ItemInstance = { id: randomHex(9), def: roll.def, color: roll.color, ...(roll.color2 ? { color2: roll.color2 } : {}), blemish: roll.blemish, seed: roll.seed };
    const done = await applyOp(sql, me, {
      id: `event-chest:${me.account}`,
      reason: "event chest",
      now,
      when: cond("EXISTS (SELECT 1 FROM event_chests WHERE user_id = ? AND opened_at IS NULL)", userId),
      legs: [leg.eventChestOut(userId, row.event_id, item, now), leg.item(userId, { ...roll, id: item.id }, WEEKLY_CUP.chestCrate, now)],
    });
    if (done === "applied") return { ok: true, roll, item, again: false };
  }
  const opened = await sql.first<{ item_id: string | null }>("SELECT item_id FROM event_chests WHERE user_id = ? AND opened_at IS NOT NULL", userId);
  const it = opened?.item_id ? await sql.first<ItemInstance & { color2: string | null }>("SELECT id, def, color, color2, blemish, seed FROM items WHERE id = ? AND user_id = ?", opened.item_id, userId) : null;
  if (!it) return { ok: false, message: NO_CHEST };
  const item: ItemInstance = { id: it.id, def: it.def, color: it.color, ...(it.color2 ? { color2: it.color2 } : {}), blemish: it.blemish, seed: it.seed };
  return { ok: true, roll: { fischer: true, def: item.def, color: item.color, ...(item.color2 ? { color2: item.color2 } : {}), blemish: item.blemish, seed: item.seed }, item, again: true };
}

// ---------------- What the pop-up and the page read ----------------

/** Players as the lists show them: their names (as they signed up), looks and ranks, in a few reads. */
export async function playersOf(sql: Sql, entries: readonly Pick<EntryRow, "user_id" | "name">[], now: number): Promise<Map<string, CupPlayer>> {
  const ids = entries.map((e) => e.user_id);
  const out = new Map<string, CupPlayer>();
  if (!ids.length) return out;
  const [looks, ranks] = await Promise.all([
    looksOf(sql, ids).catch(() => new Map()),
    sql
      .all<{ user_id: string; games: number; ladder: number | null }>("SELECT user_id, games, ladder FROM ranked_1v1 WHERE user_id IN (SELECT value FROM json_each(?))", JSON.stringify(ids))
      .catch(() => []),
  ]);
  const rankRows = new Map(ranks.map((r) => [r.user_id, r]));
  for (const e of entries) out.set(e.user_id, { uid: e.user_id, name: e.name, look: looks.get(e.user_id) ?? null, rank: await rankOf(sql, rankRows.get(e.user_id) ?? null, now) });
  return out;
}

/** You in an event: your entry, points, place and your game in the round being played (or the bye). */
export function youIn(ev: EventRow, entries: readonly EntryRow[], games: readonly GameRow[], userId: string): CupYou | null {
  const e = entries.find((x) => x.user_id === userId);
  if (!e) return null;
  const g = games.find((x) => x.round === ev.round && x.black_id !== null && (x.white_id === userId || x.black_id === userId));
  const bye = games.some((x) => x.round === ev.round && x.black_id === null && x.white_id === userId);
  const name = (uid: string) => entries.find((x) => x.user_id === uid)?.name ?? "Player";
  return {
    registered: e.withdrawn_at === null,
    checkedIn: e.checked_in_at !== null,
    paused: !!e.paused,
    withdrawn: e.withdrawn_at !== null && ev.status !== "scheduled",
    points: pointsOf(games, userId),
    place: e.place,
    game:
      g && g.code && ev.status === "running"
        ? { code: g.code, round: g.round, board: g.board, color: g.white_id === userId ? "w" : "b", opponent: { uid: g.white_id === userId ? g.black_id! : g.white_id, name: name(g.white_id === userId ? g.black_id! : g.white_id) }, over: g.result !== null }
        : null,
    bye: bye && ev.status === "running",
  };
}

/** The page's public part (everything but you): who's in or the standings, the round's games, the prizes. */
export async function pagePublic(sql: Sql, ev: EventRow, now: number): Promise<Omit<CupPage, "you" | "refusal" | "now"> & { entries: EntryRow[]; rawGames: GameRow[] }> {
  const [entries, games] = await Promise.all([entriesOf(sql, ev.id), gamesOf(sql, ev.id)]);
  const shown = entries.filter((e) => e.withdrawn_at === null || ev.status !== "scheduled");
  const people = await playersOf(sql, shown, now);
  const player = (uid: string): CupPlayer => people.get(uid) ?? { uid, name: "Player", look: null, rank: { placement: { played: 0, of: 5 }, tier: "Placement", division: null, points: 0, ladder: null, color: "#9aa0ac", emblem: null, label: "Placement 0/5" } };
  const started = ev.status === "running" || ev.status === "checking" || ev.status === "done";
  const standings: CupStandingRow[] | null = started ? standingsOf(ev, entries, games).map((s) => ({ ...player(s.id), place: s.place, points: s.points, rounds: s.rounds })) : null;
  const gamesRound = ev.round;
  const roundGames: CupGameRow[] = games
    .filter((g) => g.round === gamesRound)
    .map((g) => ({
      board: g.black_id === null ? 0 : g.board,
      white: { ...player(g.white_id), points: pointsOf(games.filter((x) => x.round < gamesRound), g.white_id) },
      black: g.black_id ? { ...player(g.black_id), points: pointsOf(games.filter((x) => x.round < gamesRound), g.black_id) } : null,
      result: g.result,
      code: g.result === null ? g.code : null,
    }))
    .sort((a, b) => (a.board || BYE_BOARD) - (b.board || BYE_BOARD));
  const payoutRows = ev.status === "checking" || ev.status === "done" ? await sql.all<PayoutRow>("SELECT * FROM event_payouts WHERE event_id = ? ORDER BY place, user_id", ev.id) : [];
  const payouts: CupPayout[] | null = payoutRows.length
    ? payoutRows.map((p) => ({ ...player(p.user_id), place: p.place, coins: p.coins, chest: !!p.chest, status: p.status === "paid" ? "paid" : p.status === "void" ? "void" : "checking" }))
    : null;
  return {
    event: summaryOf(ev, entries.filter((e) => e.withdrawn_at === null).length),
    players: shown.map((e) => ({ ...player(e.user_id), checkedIn: e.checked_in_at !== null })),
    standings,
    games: roundGames,
    gamesRound,
    payouts,
    entries,
    rawGames: games,
  };
}

/** The pop-up's list: the live or next event and the one after, you in each, your won prizes' notices and your chest. */
export async function eventsList(sql: Sql, user: User | null, country: string | null, now: number, paused: boolean): Promise<CupList> {
  await ensureEvents(sql, now);
  const rows = await currentEvents(sql, now);
  const events: CupSummary[] = [];
  const you: Record<string, CupYou> = {};
  for (const ev of rows) {
    events.push(summaryOf(ev, await entrantsOf(sql, ev.id)));
    if (!user) continue;
    const [entries, games] = await Promise.all([
      sql.all<EntryRow>("SELECT * FROM event_entries WHERE event_id = ? AND user_id = ?", ev.id, user.id),
      ev.status === "running" ? sql.all<GameRow>("SELECT * FROM event_games WHERE event_id = ?1 AND (white_id = ?2 OR black_id = ?2)", ev.id, user.id) : Promise.resolve([] as GameRow[]),
    ]);
    // (Your opponent's name: from their entry, read only when you have a game.)
    const y = youIn(ev, entries, games, user.id);
    if (y?.game) {
      const opp = await sql.first<{ name: string }>("SELECT name FROM event_entries WHERE event_id = ? AND user_id = ?", ev.id, y.game.opponent.uid);
      y.game.opponent.name = opp?.name ?? "Player";
    }
    if (y) you[ev.id] = y;
  }
  const first = rows[0];
  const refusal = paused ? WEEKLY_CUP_TEXT.paused : first ? (you[first.id]?.registered ? null : await refusalFor(sql, user, first, country, now)) : WEEKLY_CUP_TEXT.notOpen;
  const prizes: CupPrizeNotice[] = user
    ? (await sql.all<PayoutRow>("SELECT * FROM event_payouts WHERE user_id = ? AND status = 'paid' AND seen_at IS NULL ORDER BY paid_at", user.id).catch(() => [])).map((p) => ({ event: p.event_id, place: p.place, coins: p.coins, chest: !!p.chest }))
    : [];
  return { now, events, you, refusal, prizes, chest: user ? await chestState(sql, user.id) : "none", paused };
}

/** Past winners: the latest finished events and their top paid places. */
export async function pastEvents(sql: Sql, now: number): Promise<CupPast[]> {
  const rows = await sql.all<EventRow>("SELECT * FROM events WHERE status IN ('checking', 'done') ORDER BY starts_at DESC LIMIT ?", WEEKLY_CUP.pastShown);
  const out: CupPast[] = [];
  for (const ev of rows) {
    const pays = await sql.all<PayoutRow & { name: string }>(
      "SELECT p.*, COALESCE(e.name, 'Player') AS name FROM event_payouts p LEFT JOIN event_entries e ON e.event_id = p.event_id AND e.user_id = p.user_id WHERE p.event_id = ? AND p.status != 'void' ORDER BY p.place LIMIT 3",
      ev.id,
    );
    const people = await playersOf(sql, pays.map((p) => ({ user_id: p.user_id, name: p.name })), now);
    out.push({
      id: ev.id,
      startsAt: ev.starts_at,
      status: ev.status,
      top: pays.map((p) => ({ ...people.get(p.user_id)!, place: p.place, coins: p.coins, chest: !!p.chest, status: p.status === "paid" ? "paid" : "checking" })),
    });
  }
  return out;
}

/** Closes your won prizes' notices (once each). */
export async function seenPrizes(sql: Sql, userId: string, now: number): Promise<void> {
  await sql.run("UPDATE event_payouts SET seen_at = ? WHERE user_id = ? AND status = 'paid' AND seen_at IS NULL", now, userId);
}

/** A profile's Weekly Cup line: wins (1st places paid or held) and the best place. */
export async function cupRecord(sql: Sql, userId: string): Promise<{ wins: number; best: number | null }> {
  const row = await sql
    .first<{ wins: number; best: number | null }>(
      "SELECT SUM(CASE WHEN e.place = 1 THEN 1 ELSE 0 END) AS wins, MIN(e.place) AS best FROM event_entries e JOIN events v ON v.id = e.event_id WHERE e.user_id = ? AND e.struck = 0 AND v.status IN ('checking', 'done')",
      userId,
    )
    .catch(() => null);
  return { wins: row?.wins ?? 0, best: row?.best ?? null };
}
