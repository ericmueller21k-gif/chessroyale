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
  SERVER_LINES,
} from "@chessroyale/core";
import { orElse } from "./reads.ts";
import type { Sql, Stmt, User } from "./accounts.ts";
import { rankedRecordOf } from "./ranked.ts";
import { rankOf } from "./ranked-schema.ts";
import { looksOf } from "./locker.ts";
import { seatName } from "./text-filter.ts";
import { LINKED_SQL } from "./fairplay.ts";
import { applyOp, cond, leg, ledgerAccount } from "./ledger.ts";
import { isSignedIn } from "./signed-in.ts";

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
  /** When the round being played starts (its clocks): event-schema.ts. */
  round_starts_at: number | null;
  prizes: string | null;
  note: string | null;
  paid: number | null;
  checked_in: number | null;
  paused: number;
  ended_at: number | null;
  updated_at: number;
  /** When a person first signed it off (event-schema.ts): from then on its prizes are final. */
  signed_off_at: number | null;
  /** Bumped by every write the places and prizes are worked out from (rework's guard): event-schema.ts. */
  version: string | null;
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
  /** As `chest`, in what's paid: a player who moves up after being paid is owed `coins` and `chest` less these (rework, payPrize). */
  paid_chest: number;
  /** held: fair play's checks running; checked: waiting for a person's sign-off of the whole event; paid; void (struck, or no longer won). */
  status: "held" | "checked" | "paid" | "void";
  why: string | null;
  /** 1: the deep check hasn't read every one of their event games (`why` says which way), so the prize waits (WAITS_SQL). */
  unread: number;
  asked_at: number | null;
  decided_by: string | null;
  decided_at: number | null;
  paid_at: number | null;
  seen_at: number | null;
}

// ---------------- The weeks ----------------

/** This week's and next week's rows, made once each (the cron's: reads never write, the Weekly Cup audit's issue 7). An admin's move keeps the id. */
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

/**
 * Why an admin's new prize table for an event is refused (null: it may be set). `table` null: back to the settings'. Only before the start;
 * once sign-up has opened, a table can only go up (as many places or more, none paying less), so players never sign up for prizes that
 * then drop (the Weekly Cup audit's promises).
 */
export function prizeChangeRefusal(ev: Pick<EventRow, "id" | "starts_at" | "status" | "prizes">, table: number[] | null, now: number): string | null {
  if (ev.status !== "scheduled") return "The prizes can't change once the event has started.";
  if (table && !(table.length >= 1 && table.length <= 16 && table.every((x) => Number.isInteger(x) && x > 0))) return "Enter 1 to 16 whole numbers of coins, 1st place first.";
  const next = table ?? [...WEEKLY_CUP.prizes];
  const was = prizeTable(ev);
  if (now >= signUpAtFor(ev) && (next.length < was.length || was.some((c, i) => next[i]! < c))) return "Sign-up is open, so the prize table can only go up.";
  return null;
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
    roundStartsAt: ev.round > 0 ? (ev.round_starts_at ?? null) : null,
    entrants,
    signUpAt: signUpAtFor(ev),
    checkInAt: checkInOpensAt(ev.starts_at),
    note: ev.note,
    prizes: prizeTable(ev),
    paid: ev.paid,
  };
}

const entrantsOf = async (sql: Sql, id: string) => (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM event_entries WHERE event_id = ? AND withdrawn_at IS NULL", id))?.n ?? 0;

/**
 * The live or next event and the one after, each with its entrant count, in one read: live first, then upcoming by start, then a
 * cancelled or called-off week (with its line).
 */
export async function currentEvents(sql: Sql, now: number): Promise<(EventRow & { entrants: number })[]> {
  // (Live and upcoming first: a called-off or cancelled week still shows its line, but never pushes a live or upcoming one out.)
  return sql.all<EventRow & { entrants: number }>(
    `SELECT e.*, (SELECT COUNT(*) FROM event_entries x WHERE x.event_id = e.id AND x.withdrawn_at IS NULL) AS entrants FROM events e
     WHERE e.starts_at >= ? AND e.status IN ('scheduled', 'running', 'cancelled', 'called_off')
     ORDER BY CASE e.status WHEN 'running' THEN 0 WHEN 'scheduled' THEN 1 ELSE 2 END, e.starts_at LIMIT ?`,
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
export async function refusalFor(sql: Sql, user: User | null, ev: EventRow, country: string | null, now: number, entrants?: number): Promise<string | null> {
  const timing = signUpLine(ev, now);
  if (timing) return timing;
  if (!user) return WEEKLY_CUP_TEXT.guest;
  const rated = (await sql.first<{ games: number }>("SELECT games FROM ranked_1v1 WHERE user_id = ?", user.id).catch(() => null))?.games ?? 0;
  const line = entryRefusal({ signedIn: isSignedIn(user), country, createdAt: user.created_at, ratedGames: rated, now });
  if (line) return line;
  if (await deviceClash(sql, ev.id, user.id, now)) return WEEKLY_CUP_TEXT.device;
  if ((entrants ?? (await entrantsOf(sql, ev.id))) >= WEEKLY_CUP.maxEntrants) return WEEKLY_CUP_TEXT.full;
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
  if (!ev) return { ok: false, message: SERVER_LINES.noEvent };
  const mine = user ? await sql.first<EntryRow>("SELECT * FROM event_entries WHERE event_id = ? AND user_id = ? AND withdrawn_at IS NULL", id, user.id) : null;
  if (mine) return ev.status === "running" && mine.checked_in_at === null ? lateCheckIn(sql, user!.id, id, now) : { ok: true };
  const why = await refusalFor(sql, user, ev, country, now);
  if (why || !user) return { ok: false, message: why ?? WEEKLY_CUP_TEXT.guest };
  // (Seeded from the 1 v 1 rating as others may know it: an admin's test ladder, on, seeds as a new player. test-ladder.ts, the review's 3.)
  const { record } = await rankedRecordOf(sql, user.id, { shown: true });
  const seed = Math.round(ratingNow(record, now).rating);
  const checkIn = ev.status === "running" || now >= checkInOpensAt(ev.starts_at) ? now : null;
  await sql.run(
    `INSERT INTO event_entries (event_id, user_id, name, seed, registered_at, checked_in_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE EXISTS (SELECT 1 FROM events WHERE id = ?1 AND (status = 'scheduled' OR (status = 'running' AND round < ?7)))
       AND (SELECT COUNT(*) FROM event_entries WHERE event_id = ?1 AND withdrawn_at IS NULL) < ?8
       AND NOT ${CLASH("?9")} AND EXISTS (SELECT 1 FROM users WHERE id = ?2)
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
  if (!ev || ev.status !== "scheduled" || now < checkInOpensAt(ev.starts_at) || now >= ev.starts_at) return { ok: false, message: SERVER_LINES.checkInClosed };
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

/**
 * Whether a ranked 1 v 1 search would clash with a Weekly Cup game (the Weekly Cup audit's issue 2): the account is checked in (not
 * paused, withdrawn or disqualified) to an event that's running, with its game this round still on or more rounds to pair, or to one
 * about to start (its check-in minutes, to as long after the start: a ranked game begun then would still be on when round 1's clocks
 * start; the review's S2). A player who has finished their last round's game, is paused, or withdrew may play ranked.
 */
export async function inCupPlay(sql: Sql, userId: string, now: number): Promise<boolean> {
  const window = WEEKLY_CUP.checkInMinutes * 60_000;
  const row = await sql.first(
    `SELECT 1 FROM event_entries e JOIN events v ON v.id = e.event_id
     WHERE e.user_id = ?1 AND e.checked_in_at IS NOT NULL AND e.paused = 0 AND e.withdrawn_at IS NULL AND e.struck = 0
       AND ((v.status = 'scheduled' AND ?3 >= v.starts_at - ?4 AND ?3 < v.starts_at + ?4)
         OR (v.status = 'running' AND (v.round < COALESCE(v.rounds, ?2) OR EXISTS (SELECT 1 FROM event_games g WHERE g.event_id = v.id AND g.round = v.round AND g.result IS NULL AND g.black_id IS NOT NULL AND (g.white_id = ?1 OR g.black_id = ?1)))))
     LIMIT 1`,
    userId,
    WEEKLY_CUP.rounds,
    now,
    window,
  );
  return !!row;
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
 * The boards' order for a round's pairs: by the pair's higher points, and at random among pairs on the same points (`rng`: the server's
 * randomness), so the board numbers never show the hidden ratings (round 1 is all on 0 points: wholly at random). The audit's promises.
 */
export function boardOrder<T extends { white: string; black: string }>(pairs: readonly T[], points: (uid: string) => number, rng: () => number): T[] {
  const keyed = pairs.map((p) => ({ p, pts: Math.max(points(p.white), points(p.black)), r: rng() }));
  return keyed.sort((a, b) => b.pts - a.pts || a.r - b.r).map((k) => k.p);
}

/**
 * A round's rows (its games with their codes, and the bye), written only by the step that claims the round (`round` the one before, as
 * read, and `round_at` this step's own `now`: two steps at once write one round once). Its games start at `startsAt` (their clocks: core's
 * roundStartAt, kept as the event's `round_starts_at` and each game's `started_at`). Answers whether this step wrote it.
 */
export async function startRound(sql: Sql, id: string, round: number, boards: { board: number; white: string; black: string; code: string }[], bye: string | null, now: number, startsAt = now): Promise<boolean> {
  const claim = `EXISTS (SELECT 1 FROM events WHERE id = ? AND round = ? AND round_at = ?)`;
  await sql.batch([
    stmt("UPDATE events SET round = ?, round_at = ?, round_starts_at = ?, updated_at = ? WHERE id = ? AND round = ? AND status = 'running'", round, now, startsAt, now, id, round - 1),
    ...boards.map((b) => stmt(`INSERT OR IGNORE INTO event_games (event_id, round, board, white_id, black_id, code, started_at) SELECT ?, ?, ?, ?, ?, ?, ? WHERE ${claim}`, id, round, b.board, b.white, b.black, b.code, startsAt, id, round, now)),
    ...(bye ? [stmt(`INSERT OR IGNORE INTO event_games (event_id, round, board, white_id, black_id, result, reason, started_at, ended_at) SELECT ?, ?, ?, ?, NULL, '1-0', 'bye', ?, ? WHERE ${claim}`, id, round, BYE_BOARD, bye, startsAt, startsAt, id, round, now)] : []),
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

/** A board whose game object never answered (event-do.ts askGame): both lose, as decided without a game, and nobody is paused. */
export const NO_ANSWER = "no_answer";

/**
 * A game's result, once (only while its row has none, and only from the game the row names). A first move that never came is a forfeit:
 * the side that didn't move is paused (not paired again until I'm back); if the winner never came either, both lose and both are paused.
 * A board with no answer from its game (NO_ANSWER) is lost by both, and neither is paused: neither missed a move (the review's N6).
 */
export async function applyResult(sql: Sql, eventId: string, r: GameReport): Promise<boolean> {
  const g = await sql.first<GameRow>("SELECT * FROM event_games WHERE event_id = ? AND round = ? AND board = ?", eventId, r.round, r.board);
  if (!g || g.code !== r.code || g.result !== null || !g.black_id) return false;
  const stuck = r.reason === NO_ANSWER;
  const forfeit = stuck || r.reason === "no_first_move";
  const loser = r.result === "1-0" ? g.black_id : r.result === "0-1" ? g.white_id : null;
  const winnerColor = r.result === "1-0" ? "w" : "b";
  const double = stuck || (forfeit && !r.seen[winnerColor]);
  const result = double ? "0-0" : r.result;
  const paused = stuck ? [] : forfeit ? (double ? [g.white_id, g.black_id] : loser ? [loser] : []) : [];
  // (Only with this result written: the row now holds it.)
  const ours = "EXISTS (SELECT 1 FROM event_games WHERE event_id = ? AND round = ? AND board = ? AND code = ? AND result = ? AND ended_at = ?)";
  const oursArgs = [eventId, r.round, r.board, r.code, result, r.endedAt];
  await sql.batch([
    stmt(
      "UPDATE event_games SET result = ?, reason = ?, forfeit = ?, game_id = ?, ended_at = ? WHERE event_id = ? AND round = ? AND board = ? AND code = ? AND result IS NULL",
      result,
      double && !stuck ? "no_show" : r.reason,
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

/** A player's games in the event that were played over the board: not a bye, not a forfeit, not set by an admin, with a result. */
export function playedGames(games: readonly GameRow[], uid: string): GameRow[] {
  return games.filter((g) => g.black_id !== null && !g.forfeit && g.result !== null && g.result !== "0-0" && (g.white_id === uid || g.black_id === uid));
}

/**
 * The places and prizes from the games as they stand: the standings (struck players left out), and each prize of the `paid` places (the
 * event's own table), only for a player who finished at least one played game and has more than 0 points (the prize floor, the Weekly
 * Cup audit's issue 1). A place whose player doesn't meet the floor isn't paid, and nobody moves up into it.
 */
function prizesNow(ev: Pick<EventRow, "round" | "prizes">, entries: readonly EntryRow[], games: readonly GameRow[], paid: number) {
  const rows = standingsOf(ev, entries, games);
  const points = new Map(rows.map((r) => [r.id, r.points]));
  const prizes = prizesFor(rows, paid, { ...WEEKLY_CUP, prizes: prizeTable(ev) }).filter((p) => (points.get(p.id) ?? 0) > 0 && playedGames(games, p.id).length > 0);
  return { rows, prizes };
}

/**
 * The event is over: each player's place, the paid places (one per WEEKLY_CUP.paidPer checked in, 1st always) and a prize row for each
 * prize that meets the floor, held for fair play's checks and then a person's sign-off (advancePayouts, signOff). Once (the status moves
 * from running). An event that ends early (no pairing left without a rematch) keeps the rounds it played as its rounds.
 * Written only while the event's version is `ev`'s (read before the entries and games): a disqualification or its undo landing meanwhile
 * bumps it, so nothing is written and the clock finishes it on its next step (the delta review's F1). Answers whether it's over now.
 */
export async function finishEvent(sql: Sql, ev: EventRow, now: number): Promise<boolean> {
  const [entries, games] = await Promise.all([entriesOf(sql, ev.id), gamesOf(sql, ev.id)]);
  const checkedIn = entries.filter((e) => e.checked_in_at !== null).length;
  const paid = paidPlaces(checkedIn, { ...WEEKLY_CUP, prizes: prizeTable(ev) });
  const { rows, prizes } = prizesNow(ev, entries, games, paid);
  const moved = "EXISTS (SELECT 1 FROM events WHERE id = ? AND status = 'checking' AND ended_at = ?)";
  await sql.batch([
    stmt(
      // (Its prize table kept with it: a later change of the settings' never makes a paid prize look short.)
      "UPDATE events SET status = 'checking', rounds = ?, paid = ?, prizes = ?, checked_in = ?, ended_at = ?, version = ?, updated_at = ? WHERE id = ? AND status = 'running' AND version IS ?",
      ev.round,
      paid,
      JSON.stringify(prizeTable(ev)),
      checkedIn,
      now,
      crypto.randomUUID(),
      now,
      ev.id,
      ev.version,
    ),
    ...rows.map((r) => stmt(`UPDATE event_entries SET place = ? WHERE event_id = ? AND user_id = ? AND ${moved}`, r.place, ev.id, r.id, ev.id, now)),
    ...prizes.map((p) =>
      stmt(
        `INSERT OR IGNORE INTO event_payouts (event_id, user_id, place, coins, chest, status) SELECT ?, ?, ?, ?, ?, 'held' WHERE ${moved} AND ${NOT_STRUCK}`,
        ev.id,
        p.id,
        p.place,
        p.coins,
        p.chest ? 1 : 0,
        ev.id,
        now,
        ev.id,
        p.id,
      ),
    ),
  ]);
  return (await eventRow(sql, ev.id))?.status !== "running";
}

// ---------------- Payouts: fair play's checks, then a person signs off ----------------

/**
 * What fair play's check says of a winner's event games (fairplay-duel.ts eventDeepCheck): still being read, read, or read but for some
 * games the deep check gave up on (`unread`: how many; the sign-off page says so).
 */
export type DeepState = "waiting" | "read" | { unread: number };
const unreadNote = (state: Exclude<DeepState, "waiting">): string | null => (state !== "read" && state.unread > 0 ? `The deep check couldn't read ${state.unread} of their games.` : null);
export type DeepCheck = (sql: Sql, gameIds: readonly string[], userId: string) => Promise<DeepState>;

/** A winner's played games in an event (their rows in ranked_1v1_games). */
export async function gameIdsOf(sql: Sql, eventId: string, userId: string): Promise<string[]> {
  return (
    await sql.all<{ game_id: string }>("SELECT game_id FROM event_games WHERE event_id = ?1 AND (white_id = ?2 OR black_id = ?2) AND game_id IS NOT NULL", eventId, userId)
  ).map((r) => r.game_id);
}

/**
 * Moves every held prize's checks on (the cron, every 15 minutes), and pays nothing (the Weekly Cup audit's first change: look, then pay).
 * Each prize's winner's event games go to the deep check (tier 0); once it has read them, or WEEKLY_CUP.holdHours after the prize was first
 * asked for (a player cleared or moved up late gets the whole hold: the review's N2), the prize is `checked`. When the deep check couldn't
 * read some games or didn't finish, it's `unread` with a note: that prize waits at the sign-off (WAITS_SQL), and is asked about again at
 * each run until the games are read. The players just below the paid places (to
 * WEEKLY_CUP.checkTop) are asked too, so a disqualification that moves them up finds them read. A prize whose check fails stays held and is
 * tried again; past the hold time from its first try it's checked with the error as its note. Nothing is paid until a person signs the
 * whole event off.
 */
export async function advancePayouts(sql: Sql, now: number, deep: DeepCheck): Promise<{ checked: number }> {
  const out = { checked: 0 };
  const events = await sql.all<EventRow>("SELECT * FROM events WHERE status = 'checking'");
  for (const ev of events) {
    const hold = WEEKLY_CUP.holdHours * H;
    // (One read for both: the scheduled run's database queries are shared with fair play's other checks.)
    const rows = await sql.all<PayoutRow>("SELECT * FROM event_payouts WHERE event_id = ? AND (status = 'held' OR (status = 'checked' AND unread = 1)) ORDER BY place", ev.id);
    for (const p of rows.filter((r) => r.status === "held")) {
      let note: string | null;
      // (The first ask is written before the check, so a check that throws still counts the whole hold from it: the delta review's F2.)
      const asked = p.asked_at ?? now;
      try {
        if (!p.asked_at) await sql.run("UPDATE event_payouts SET asked_at = COALESCE(asked_at, ?) WHERE event_id = ? AND user_id = ?", now, ev.id, p.user_id);
        const state = await deep(sql, await gameIdsOf(sql, ev.id, p.user_id), p.user_id);
        if (state === "waiting" && now < asked + hold) continue;
        note = state === "waiting" ? `The checks didn't finish in ${WEEKLY_CUP.holdHours} hours.` : unreadNote(state);
      } catch (e) {
        console.error(`weekly cup: ${ev.id} checks for ${p.user_id} failed: ${String(e)}`);
        // (A check that only fails is checked with its error once the hold from its first try is over: it can't hold the event forever.)
        if (now < asked + hold) continue;
        note = `The checks failed: ${String(e).slice(0, 200)}`;
      }
      await sql.run("UPDATE event_payouts SET status = 'checked', why = ?, unread = ? WHERE event_id = ? AND user_id = ? AND status = 'held'", note, note === null ? 0 : 1, ev.id, p.user_id).catch(() => undefined);
      out.checked++;
    }
    // (Checked with games unread: read since, the prize no longer waits. A check that throws leaves it as it was, for the next run.)
    for (const p of rows.filter((r) => r.status === "checked")) {
      const state = await gameIdsOf(sql, ev.id, p.user_id)
        .then((games) => deep(sql, games, p.user_id))
        .catch(() => "waiting" as const);
      if (state === "waiting") continue;
      const note = unreadNote(state);
      await sql.run("UPDATE event_payouts SET why = ?, unread = ? WHERE event_id = ? AND user_id = ? AND status = 'checked' AND unread = 1", note, note === null ? 0 : 1, ev.id, p.user_id).catch(() => undefined);
    }
    // (The buffer below the paid places: asked once, never waited for.)
    const buffer = await sql.all<{ user_id: string }>(
      "SELECT user_id FROM event_entries WHERE event_id = ? AND place > ? AND place <= ? AND struck = 0",
      ev.id,
      ev.paid ?? WEEKLY_CUP.prizes.length,
      WEEKLY_CUP.checkTop,
    );
    for (const b of buffer)
      await gameIdsOf(sql, ev.id, b.user_id)
        .then((games) => deep(sql, games, b.user_id))
        .catch(() => "waiting");
  }
  return out;
}

const fairWaits = (p: string) => `COALESCE(
  (SELECT CASE WHEN c.status = 'pool' AND EXISTS (SELECT 1 FROM anticheat_pool a WHERE a.user_id = c.user_id AND a.locked_at IS NOT NULL) THEN 'locked' ELSE c.status END
   FROM fairplay_cases c WHERE c.user_id = ${p}.user_id AND c.status IN ('review', 'pool', 'banned')),
  CASE WHEN ${p}.unread = 1 THEN 'unread' END)`;
/**
 * Why a checked prize waits at the sign-off, read as SQL on its row `p`, so the card and the payment's own statement read the same thing
 * (null: nothing holds it). `review`, `pool`, `locked` or `banned`: its winner's fair play case is open; `unread`: the deep check hasn't
 * read all their event games; `others`: a difference for a player who moved up after being paid, while any other prize of the event is
 * held or waits, as the places may still change. A case that closes frees the prize with no write here.
 */
const WAITS_SQL = `COALESCE(${fairWaits("p")}, CASE WHEN p.paid_at IS NOT NULL AND EXISTS (SELECT 1 FROM event_payouts o WHERE o.event_id = p.event_id AND o.user_id != p.user_id
  AND (o.status = 'held' OR (o.status = 'checked' AND ${fairWaits("o")} IS NOT NULL))) THEN 'others' END)`;
export type PrizeWait = "review" | "pool" | "locked" | "banned" | "unread" | "others";
/** A prize with why it waits (null: ready to sign off). Read only by the admin's pages: no player is told. */
export type WaitingRow = PayoutRow & { waits: PrizeWait | null };

/** The reason on the card, for a person signing off. */
export function waitText(p: Pick<WaitingRow, "waits" | "why" | "unread">): string {
  const unread = p.unread ? (p.why ?? "The deep check hasn't read all of their games.") : "";
  if (p.waits === null || p.waits === "unread") return p.waits ? unread : "";
  const open = { review: "Their fair play case is in review.", pool: "They're in fair play's pool.", locked: "They're locked in fair play's pool.", banned: "They're banned.", others: "It's paid once every other prize is settled." }[p.waits];
  return unread ? `${open} ${unread}` : open;
}

/** Events waiting for a person's sign-off: over, every prize checked (an event with no prizes too), not signed off yet; with the prizes left to pay, their coins, and how many of them wait for fair play. */
export async function awaitingSignOff(sql: Sql): Promise<(EventRow & { left: number; coins: number; waiting: number })[]> {
  const of = (what: string) => `(SELECT ${what} FROM event_payouts p WHERE p.event_id = events.id AND p.status = 'checked')`;
  return sql.all(
    `SELECT events.*, ${of("COUNT(*)")} AS left, ${of("COALESCE(SUM(p.coins - p.paid_coins), 0)")} AS coins, ${of(`COUNT(${WAITS_SQL})`)} AS waiting
     FROM events WHERE status = 'checking' AND NOT EXISTS (SELECT 1 FROM event_payouts p WHERE p.event_id = events.id AND p.status = 'held') ORDER BY starts_at`,
  );
}

/** The line a sign-off answers when the prizes waiting differ from the card the person signed off (the review's S1). */
export const PRIZES_CHANGED = "The prizes changed since you opened the page. Look again.";

/** A prize to pay as the card carries it: its player, coins and chest, and for a difference what's paid already. */
const lineOf = (r: Pick<PayoutRow, "user_id" | "coins" | "paid_coins" | "chest">) => `${r.user_id}:${r.coins}:${r.chest}${r.paid_coins ? `:${r.paid_coins}` : ""}`;

/**
 * The prizes a sign-off pays, as one line: each checked prize's player, coins and chest, without those that wait for fair play. The card on
 * /admin/events carries the line of the prizes it shows in a hidden field, and signOff pays only if the prizes ready still make the same
 * line (look, then pay: the review's S1).
 */
export function cardOf(rows: readonly (Pick<PayoutRow, "user_id" | "coins" | "paid_coins" | "chest" | "status"> & { waits?: PrizeWait | null })[]): string {
  return rows
    .filter((r) => r.status === "checked" && !r.waits)
    .map(lineOf)
    .sort()
    .join(",");
}

/** A waiting prize as the card shows it, for "Pay this prize anyway" (payWaiting): its player, coins, chest and why it waits. */
export const waitingCardOf = (r: Pick<WaitingRow, "user_id" | "coins" | "paid_coins" | "chest" | "waits" | "unread">): string => `${lineOf(r)}:${r.waits}:${r.unread}`;

/** The coins of a prize still to pay: all of them, or the difference for a player who moved up after being paid. */
export const dueOf = (p: Pick<PayoutRow, "coins" | "paid_coins">): number => p.coins - p.paid_coins;

/** The player isn't disqualified: part of every statement that pays or gives a prize, so a strike landing at any moment wins (the review's M1). */
const NOT_STRUCK = "NOT EXISTS (SELECT 1 FROM event_entries WHERE event_id = ? AND user_id = ? AND struck = 1)";

export const prizeCount = (n: number): string => `${n} prize${n === 1 ? "" : "s"}`;

const prizesLeft = (sql: Sql, eventId: string) =>
  sql.all<WaitingRow>(`SELECT p.*, ${WAITS_SQL} AS waits FROM event_payouts p WHERE p.event_id = ? AND p.status IN ('held', 'checked') ORDER BY p.place`, eventId);

/**
 * A struck player with a prize that isn't void, or with a place: the places weren't worked out again after the strike. They are here, and
 * the person looks again. (A backstop: the strike bumps the version every write of them is guarded on, the delta review's F1.)
 */
async function struckHolds(sql: Sql, eventId: string, by: string, now: number): Promise<boolean> {
  const found = await sql.first(
    "SELECT 1 AS x FROM event_entries e WHERE e.event_id = ? AND e.struck = 1 AND (e.place IS NOT NULL OR EXISTS (SELECT 1 FROM event_payouts p WHERE p.event_id = e.event_id AND p.user_id = e.user_id AND p.status != 'void'))",
    eventId,
  );
  if (found) await rework(sql, eventId, by, now);
  return !!found;
}

/** The event is done once no prize is left to pay (a disqualification that gave someone a new prize meanwhile keeps it waiting). */
async function finishPaid(sql: Sql, eventId: string, now: number): Promise<boolean> {
  const done = await sql.first(
    "UPDATE events SET status = 'done', signed_off_at = COALESCE(signed_off_at, ?), version = ?, updated_at = ? WHERE id = ? AND status = 'checking' AND NOT EXISTS (SELECT 1 FROM event_payouts WHERE event_id = ? AND status IN ('held', 'checked')) RETURNING id",
    now,
    crypto.randomUUID(),
    now,
    eventId,
    eventId,
  );
  return !!done || (await eventRow(sql, eventId))?.status === "done";
}

/**
 * A person signs the event off (/admin/events): every checked prize that nothing holds is paid at once, and once no prize is left the event
 * is done. A prize waits while its winner's fair play case is in review, pooled or locked, or while the deep check hasn't read all their
 * event games (WAITS_SQL): the others are paid without it, the event stays `checking`, and the prize is ready for another sign-off when the
 * case closes, or paid by payWaiting. Refused while any prize's checks are still running, while a disqualified player still has a prize that
 * isn't void (its places are worked out again here, and the person looks again), and when the prizes ready aren't the ones on the card the
 * person signed off (`seen`, cardOf: the route always sends it). Each payment is its own guarded ledger op, so a sign-off sent twice, or one
 * that met a disqualification or a new case halfway, pays each prize once, never to a disqualified player and never one that waits by then.
 * A difference for a player who moved up after being paid comes last, once no other prize is left.
 * A prize whose payment throws keeps its error as its note, and the others are still paid.
 */
export async function signOff(sql: Sql, eventId: string, by: string, now: number, seen?: string): Promise<{ ok: boolean; message?: string; paid: number }> {
  const ev = await eventRow(sql, eventId);
  if (!ev || ev.status !== "checking") return { ok: false, message: "That event isn't waiting for sign-off.", paid: 0 };
  const all = await prizesLeft(sql, eventId);
  if (all.some((r) => r.status === "held")) return { ok: false, message: "Fair play's checks are still running.", paid: 0 };
  if (await struckHolds(sql, eventId, by, now)) return { ok: false, message: PRIZES_CHANGED, paid: 0 };
  if (seen !== undefined && seen !== cardOf(all)) return { ok: false, message: PRIZES_CHANGED, paid: 0 };
  const rows = all.filter((r) => !r.waits);
  if (all.length && !rows.length) return { ok: false, message: "Every prize left waits for fair play.", paid: 0 };
  await logEvent(sql, eventId, by, "sign off", `${prizeCount(rows.length)}, ${rows.reduce((a, r) => a + dueOf(r), 0)} coins${rows.length < all.length ? `; ${all.length - rows.length} waiting for fair play` : ""}`, now);
  let paid = 0;
  // (First payments first: a difference is paid only once none is left.)
  for (const p of [...rows.filter((r) => r.paid_at === null), ...rows.filter((r) => r.paid_at !== null)]) {
    try {
      if (await payPrize(sql, eventId, p, now, by, ev.version)) paid++;
    } catch (e) {
      await payFailed(sql, eventId, p, e);
    }
  }
  const left = await prizesLeft(sql, eventId);
  const unpaid = left.filter((r) => !r.waits).length;
  if (unpaid) return { ok: false, message: `${unpaid} of the prizes weren't paid. Look at their notes and sign off again.`, paid };
  if (left.length) return { ok: true, message: `Paid ${prizeCount(paid)}. ${left.length} still wait${left.length === 1 ? "s" : ""} for fair play, so the event stays here.`, paid };
  if (!(await finishPaid(sql, eventId, now))) return { ok: false, message: PRIZES_CHANGED, paid };
  return { ok: true, paid };
}

const PAY_FAILED = "The payout failed:";
async function payFailed(sql: Sql, eventId: string, p: Pick<PayoutRow, "user_id" | "why" | "unread">, e: unknown): Promise<void> {
  console.error(`weekly cup: ${eventId} prize for ${p.user_id} failed: ${String(e)}`);
  // (The reason a prize waits for its games stays beside the error.)
  const unread = p.unread ? (p.why ?? "").split(PAY_FAILED)[0]!.trim() : "";
  await sql
    .run("UPDATE event_payouts SET why = ? WHERE event_id = ? AND user_id = ? AND status = 'checked'", `${unread ? `${unread} ` : ""}${PAY_FAILED} ${String(e).slice(0, 200)}`, eventId, p.user_id)
    .catch(() => undefined);
}

/**
 * A person pays one prize that waits for fair play, without waiting (/admin/events, "Pay this prize anyway"): only the prize and the reason
 * the card showed (`seen`, waitingCardOf), so a case that moved on since the page was read is looked at again. The log line (who, whose
 * prize, why it waited, their note) is written with the payment. The last prize left ends the event as the sign-off does. Never a
 * difference for a player who moved up: only the sign-off pays it, once nothing holds it.
 */
export async function payWaiting(sql: Sql, eventId: string, userId: string, by: string, now: number, seen: string, note = ""): Promise<{ ok: boolean; message?: string }> {
  const ev = await eventRow(sql, eventId);
  if (!ev || ev.status !== "checking") return { ok: false, message: "That event isn't waiting for sign-off." };
  const all = await prizesLeft(sql, eventId);
  if (all.some((r) => r.status === "held")) return { ok: false, message: "Fair play's checks are still running." };
  if (await struckHolds(sql, eventId, by, now)) return { ok: false, message: PRIZES_CHANGED };
  const p = all.find((r) => r.user_id === userId);
  if (!p || seen !== waitingCardOf(p)) return { ok: false, message: PRIZES_CHANGED };
  if (!p.waits) return { ok: false, message: "That prize no longer waits. Sign off pays it." };
  if (p.paid_at !== null) return { ok: false, message: "A difference can't be paid while it waits." };
  try {
    if (!(await payPrize(sql, eventId, p, now, by, ev.version, `${userId}: ${waitText(p)}${note ? ` Note: ${note}` : ""}`))) return { ok: false, message: PRIZES_CHANGED };
  } catch (e) {
    await payFailed(sql, eventId, p, e);
    return { ok: false, message: "The prize wasn't paid. Look at its note." };
  }
  await finishPaid(sql, eventId, now);
  return { ok: true };
}

/**
 * Pays one checked prize, once, as its event is signed off: its coins (earned coins, never refundable) and, for 1st, the secret chest unless
 * the account has had one (one per account, ever: a second win gets the coins). A player who moved up after being paid gets the difference
 * (`coins` less `paid_coins`, and the chest if it's new). One ledger op (`event:<event>:<ledger id>`, a
 * difference's with `:up:<coins>:<chest>` after it), applied only while the prize is checked with the coins and chest, paid and to pay, that the person
 * signed off (`p`, as signOff read it), waiting for nothing or for the same reason they saw (payWaiting, whose `log` line is written with
 * it), its event not yet done, and its player not disqualified; a difference only while the event's `version` is the one the person's
 * press read and no first payment is left. The prize is marked paid with it. Answers whether this call paid it. An account that's gone: the
 * prize goes void.
 * (It leaves the event's version alone: a payment that lands while rework works the places out changes nothing rework decides. Rework
 * changes an unpaid prize only while it's held or checked and unpaid, and reads the paid ones in its own statements. The delta review's F3.)
 */
async function payPrize(sql: Sql, eventId: string, p: WaitingRow, now: number, by: string, version: string | null, log?: string): Promise<boolean> {
  const me = await ledgerAccount(sql, p.user_id);
  if (!me) {
    // (What was paid before the player moved up stays as paid; only the difference goes.)
    await sql.run(
      `UPDATE event_payouts SET status = CASE WHEN paid_at IS NULL THEN 'void' ELSE 'paid' END, coins = CASE WHEN paid_at IS NULL THEN coins ELSE paid_coins END,
         chest = CASE WHEN paid_at IS NULL THEN chest ELSE paid_chest END, why = 'The account is gone.', decided_at = ? WHERE event_id = ? AND user_id = ? AND status = 'checked'`,
      now,
      eventId,
      p.user_id,
    );
    return false;
  }
  const chest = p.chest > p.paid_chest && !(await sql.first("SELECT 1 FROM event_chests WHERE user_id = ?", p.user_id));
  const due = dueOf(p);
  const up = p.paid_at !== null;
  if (due < 0) return false;
  // (A player who moved up only for the chest, and won one elsewhere since: nothing is owed.)
  if (!due && !chest) {
    await sql.run("UPDATE event_payouts SET status = 'paid', chest = paid_chest, why = NULL WHERE event_id = ? AND user_id = ? AND status = 'checked' AND paid_at IS NOT NULL AND coins = paid_coins", eventId, p.user_id);
    return false;
  }
  const still = cond(
    `EXISTS (SELECT 1 FROM event_payouts p WHERE p.event_id = ? AND p.user_id = ? AND p.status = 'checked' AND p.coins = ? AND p.paid_coins = ? AND p.chest = ? AND p.paid_chest = ? AND p.unread = ? AND ${WAITS_SQL} IS ?) AND EXISTS (SELECT 1 FROM events WHERE id = ? AND status = 'checking') AND ${NOT_STRUCK}${
      up ? " AND EXISTS (SELECT 1 FROM events WHERE id = ? AND version IS ?) AND NOT EXISTS (SELECT 1 FROM event_payouts WHERE event_id = ? AND user_id != ? AND paid_at IS NULL AND status IN ('held', 'checked'))" : ""
    }`,
    eventId,
    p.user_id,
    p.coins,
    p.paid_coins,
    p.chest,
    p.paid_chest,
    p.unread,
    p.waits,
    eventId,
    eventId,
    p.user_id,
    ...(up ? [eventId, version, eventId, p.user_id] : []),
  );
  const done = await applyOp(sql, me, {
    // (A difference's key names what it brings them to. `paid_coins` and `paid_chest` only grow, so none is ever used twice.)
    id: `event:${eventId}:${me.account}${up ? `:up:${p.coins}:${p.chest}` : ""}`,
    reason: "event",
    now,
    when: chest ? cond(`${still.sql} AND NOT EXISTS (SELECT 1 FROM event_chests WHERE user_id = ?)`, ...still.params, p.user_id) : still,
    legs: [...(due ? [leg.coins(p.user_id, due, eventId)] : []), ...(chest ? [leg.eventChestIn(p.user_id, eventId, now)] : [])],
    also: (ours) => [
      stmt(
        `UPDATE event_payouts SET status = 'paid', paid_coins = coins, paid_chest = chest, paid_at = ?, seen_at = NULL, decided_by = ?, decided_at = ? WHERE event_id = ? AND user_id = ? AND status = 'checked' AND ${ours.sql}`,
        now,
        by,
        now,
        eventId,
        p.user_id,
        ...ours.params,
      ),
      ...(log ? [stmt(`INSERT INTO event_log (at, event_id, by, action, detail) SELECT ?, ?, ?, 'paid while waiting', ? WHERE ${ours.sql}`, now, eventId, by, log, ...ours.params)] : []),
    ],
  });
  return done === "applied";
}

// ---------------- A person's actions on an event ----------------

/**
 * Disqualifies a player (/admin/events, or fair play's ban: disqualifyBanned): struck, so they're never paired again, left out of the
 * standings and every list of winners, and their games count as forfeit wins for their opponents. The places and prizes are worked out
 * again. Whoever moves up after being paid is owed the difference, at a sign-off of its own; no other paid prize changes.
 * The struck player's paid prize shows nowhere (it goes void, the coins staying with them until the take-back follow-up). Logged.
 */
export async function disqualify(sql: Sql, eventId: string, userId: string, by: string, now: number, note = ""): Promise<{ ok: boolean; message?: string }> {
  const ev = await eventRow(sql, eventId);
  if (!ev || !["running", "checking", "done"].includes(ev.status)) return { ok: false, message: "That event isn't running or over." };
  if (!(await setStruck(sql, eventId, userId, 1, by, "disqualify", `${userId}${note ? `: ${note}` : ""}`, now)))
    return { ok: false, message: "That player isn't in the event, or is already disqualified." };
  await rework(sql, eventId, by, now);
  return { ok: true };
}

/**
 * Strikes a player (`struck` 1) or clears them (0), in one batch with the event's version bumped (every write the places are worked out
 * from bumps it: finishEvent and rework write only on the version they read, the delta review's F1) and the action's log line, both only
 * with the change. Answers whether the player was in the event and not already so, as read first: of two at once, both answer yes, and
 * the change is written and logged once.
 */
async function setStruck(sql: Sql, eventId: string, userId: string, struck: 0 | 1, by: string, action: string, detail: string, now: number): Promise<boolean> {
  const was = await sql.first<{ struck: number }>("SELECT struck FROM event_entries WHERE event_id = ? AND user_id = ?", eventId, userId);
  if (!was || was.struck === struck) return false;
  const token = crypto.randomUUID();
  const ours = "EXISTS (SELECT 1 FROM events WHERE id = ? AND version = ?)";
  await sql.batch([
    stmt("UPDATE events SET version = ?, updated_at = ? WHERE id = ? AND EXISTS (SELECT 1 FROM event_entries WHERE event_id = ? AND user_id = ? AND struck = ?)", token, now, eventId, eventId, userId, 1 - struck),
    stmt(`UPDATE event_entries SET struck = ? WHERE event_id = ? AND user_id = ? AND struck = ? AND ${ours}`, struck, eventId, userId, 1 - struck, eventId, token),
    stmt(`INSERT INTO event_log (at, event_id, by, action, detail) SELECT ?, ?, ?, ?, ? WHERE ${ours}`, now, eventId, by, action, detail, eventId, token),
  ]);
  return true;
}

/**
 * Undoes a disqualification: the player is back in the standings (and paired again, while it runs), the places worked out again. Logged.
 * A player disqualified before the sign-off and cleared after it is owed the prize their place earns: it goes through the checks and a
 * sign-off of its own (the event back to waiting for one). Players who move down keep what they were paid; a difference not paid yet goes.
 */
export async function undoDisqualify(sql: Sql, eventId: string, userId: string, by: string, now: number): Promise<{ ok: boolean; message?: string }> {
  const ev = await eventRow(sql, eventId);
  if (!ev || !["running", "checking", "done"].includes(ev.status)) return { ok: false, message: "That event isn't running or over." };
  if (!(await setStruck(sql, eventId, userId, 0, by, "undo disqualify", userId, now))) return { ok: false, message: "That player isn't disqualified." };
  await rework(sql, eventId, by, now);
  return { ok: true };
}

/**
 * Fair play's ban (fairplay.ts setCase) disqualifies the player from every open event they're in: one running, or over and not yet signed
 * off. A signed-off event is left to a person, who can still disqualify them there. One event that throws doesn't stop the others
 * (the delta review's F3); the error is thrown after them all, for the ban's log line.
 */
export async function disqualifyBanned(sql: Sql, userId: string, by: string, now: number): Promise<void> {
  const open = await sql.all<{ event_id: string }>(
    "SELECT e.event_id FROM event_entries e JOIN events v ON v.id = e.event_id WHERE e.user_id = ? AND e.struck = 0 AND v.status IN ('running', 'checking')",
    userId,
  );
  const failed: string[] = [];
  for (const o of open) await disqualify(sql, o.event_id, userId, `fairplay:${by}`, now, "banned by fair play").catch((e: unknown) => failed.push(`${o.event_id}: ${String(e)}`));
  if (failed.length) throw new Error(`weekly cup: the ban's disqualification failed in ${failed.join("; ")}`);
}

/** How many times rework reads and writes again when another write changed what it read (each miss means another write landed). */
const REWORK_TRIES = 5;

/**
 * The places and prizes after a disqualification or its undo (or a sign-off that found a struck player's prize). While it runs, nothing:
 * the standings and pairing read `struck` as they go. Over, signed off or not: every place again, and each prize follows its player's new
 * place (a new prize held for fair play's checks; one no longer won goes void; a prize won again goes back to its checks). A paid prize is
 * never taken back: if its player moves up to a better one it waits for a sign-off of the difference, with the new coins and chest beside
 * what was paid (`paid_coins`, `paid_chest`), and otherwise it stays as paid. (A difference isn't checked again: the same games were read,
 * or a person paid without them, before the first payment.) A struck player's prize goes void, and back to paid if the
 * disqualification is undone. A signed-off event with anything to pay waits for another
 * sign-off, and is done again once nothing is left.
 * Its writes are one batch, applied only while the event's version is the one read before everything else (every write they're worked out
 * from bumps it: a strike or its undo, this batch, the sign-off, a reopening), and read again and written again when it isn't (the review's
 * M1). The batch writes its own line in the event's log (`rework`, its token), so it knows it applied even when another write lands right
 * after it (the delta review's F3). A prize is never given to a struck player, whatever the read said. `by`: who it's for (the log line).
 */
async function rework(sql: Sql, eventId: string, by: string, now: number): Promise<void> {
  for (let tries = 0; tries < REWORK_TRIES; tries++) {
    const ev = await eventRow(sql, eventId);
    if (!ev || (ev.status !== "checking" && ev.status !== "done")) return;
    const [entries, games, payouts] = await Promise.all([entriesOf(sql, ev.id), gamesOf(sql, ev.id), sql.all<PayoutRow>("SELECT * FROM event_payouts WHERE event_id = ?", ev.id)]);
    const { rows, prizes } = prizesNow(ev, entries, games, ev.paid ?? paidPlaces(ev.checked_in ?? 0, { ...WEEKLY_CUP, prizes: prizeTable(ev) }));
    const struck = new Set(entries.filter((e) => e.struck).map((e) => e.user_id));
    // (Every write only while the version is the one read; the last bumps it to this attempt's own.)
    const same = "EXISTS (SELECT 1 FROM events WHERE id = ? AND version IS ?)";
    const at = [ev.id, ev.version];
    const token = crypto.randomUUID();
    const places = [
      ...rows.map((r) => stmt(`UPDATE event_entries SET place = ? WHERE event_id = ? AND user_id = ? AND ${same}`, r.place, ev.id, r.id, ...at)),
      ...[...struck].map((uid) => stmt(`UPDATE event_entries SET place = NULL WHERE event_id = ? AND user_id = ? AND ${same}`, ev.id, uid, ...at)),
    ];
    // (A paid prize whose player is struck goes void, and one whose player is in no paid place now stays as paid. Read in the statements,
    // after the places above: a payment landing after this read is still included.)
    const isStruck = "user_id IN (SELECT user_id FROM event_entries WHERE event_id = ? AND struck = 1)";
    const keep = new Set(prizes.map((p) => p.id));
    // (A paid prize that now wins more, `excluded`: more coins, or the chest for an account with none.)
    const more = `(excluded.coins > event_payouts.paid_coins OR (excluded.chest > event_payouts.paid_chest AND NOT EXISTS (SELECT 1 FROM event_chests c WHERE c.user_id = event_payouts.user_id)))`;
    const asPaid = `(event_payouts.paid_at IS NOT NULL AND NOT ${more})`;
    await sql.batch([
      ...places,
      stmt(
        `UPDATE event_payouts SET status = 'void', coins = paid_coins, chest = paid_chest, why = 'Disqualified after it was paid.', decided_at = ?
         WHERE event_id = ? AND paid_at IS NOT NULL AND status != 'void' AND ${isStruck} AND ${same}`,
        now,
        ev.id,
        ev.id,
        ...at,
      ),
      stmt(
        `UPDATE event_payouts SET status = 'paid', coins = paid_coins, chest = paid_chest, why = NULL, unread = 0,
           place = COALESCE((SELECT e.place FROM event_entries e WHERE e.event_id = event_payouts.event_id AND e.user_id = event_payouts.user_id), place)
         WHERE event_id = ? AND paid_at IS NOT NULL AND user_id NOT IN (SELECT value FROM json_each(?)) AND NOT ${isStruck} AND ${same}`,
        ev.id,
        JSON.stringify([...keep]),
        ev.id,
        ...at,
      ),
      ...payouts
        .filter((p) => p.paid_at === null && !keep.has(p.user_id) && p.status !== "void")
        .map((p) =>
          stmt(
            `UPDATE event_payouts SET status = 'void', why = ?, decided_at = ? WHERE event_id = ? AND user_id = ? AND status IN ('held', 'checked') AND paid_at IS NULL AND ${same}`,
            struck.has(p.user_id) ? "Disqualified." : "No longer in a paid place.",
            now,
            ev.id,
            p.user_id,
            ...at,
          ),
        ),
      // (Never to a struck player: the INSERT's own condition, and the same on the update of a row already there. A paid prize that wins
      // more now waits for a sign-off of the difference; one that wins no more is paid, as it was.)
      ...prizes.map((p) =>
        stmt(
          `INSERT INTO event_payouts (event_id, user_id, place, coins, chest, status) SELECT ?, ?, ?, ?, ?, 'held' WHERE ${NOT_STRUCK} AND ${same}
           ON CONFLICT (event_id, user_id) DO UPDATE SET place = excluded.place,
             coins = CASE WHEN ${asPaid} THEN event_payouts.paid_coins ELSE MAX(excluded.coins, event_payouts.paid_coins) END,
             chest = CASE WHEN ${asPaid} THEN event_payouts.paid_chest ELSE MAX(excluded.chest, event_payouts.paid_chest) END,
             status = CASE WHEN ${asPaid} THEN 'paid' WHEN event_payouts.paid_at IS NOT NULL THEN 'checked' WHEN event_payouts.status = 'void' THEN 'held' ELSE event_payouts.status END,
             why = CASE WHEN ${asPaid} OR event_payouts.status IN ('void', 'paid') THEN NULL ELSE event_payouts.why END,
             unread = CASE WHEN ${asPaid} OR event_payouts.status IN ('void', 'paid') THEN 0 ELSE event_payouts.unread END
           WHERE NOT EXISTS (SELECT 1 FROM event_entries s WHERE s.event_id = event_payouts.event_id AND s.user_id = event_payouts.user_id AND s.struck = 1)`,
          ev.id,
          p.id,
          p.place,
          p.coins,
          p.chest ? 1 : 0,
          ev.id,
          p.id,
          ...at,
        ),
      ),
      stmt(`INSERT INTO event_log (at, event_id, by, action, detail) SELECT ?, ?, ?, 'rework', ? WHERE ${same}`, now, ev.id, by, token, ...at),
      // (A signed-off event with a prize or a difference to pay waits for another sign-off; with none left, it's done again.)
      stmt(
        `UPDATE events SET status = CASE WHEN EXISTS (SELECT 1 FROM event_payouts p WHERE p.event_id = events.id AND p.status IN ('held', 'checked')) THEN 'checking' ELSE 'done' END
         WHERE id = ? AND version IS ? AND signed_off_at IS NOT NULL`,
        ...at,
      ),
      stmt("UPDATE events SET version = ?, updated_at = ? WHERE id = ? AND version IS ?", token, now, ev.id, ev.version),
    ]);
    if (await sql.first("SELECT 1 AS x FROM event_log WHERE event_id = ? AND action = 'rework' AND detail = ?", eventId, token)) return;
  }
  throw new Error(`weekly cup: ${eventId}: the places kept changing while they were worked out again`);
}

/** The results a person may set on a board (/admin/events): a win either way, a draw, or both lose (a double forfeit). */
export const ADMIN_RESULTS = ["1-0", "0-1", "1/2-1/2", "0-0"] as const;

/**
 * A person sets a board's result while the event runs (a board whose game object is stuck, the Weekly Cup audit's issue 6): written only
 * while the board has none, as decided without a game (it isn't a played game for the prize floor or the tiebreaks). Nobody is paused.
 * Logged. The caller wakes the event's clock.
 */
export async function setBoardResult(sql: Sql, eventId: string, round: number, board: number, result: string, by: string, now: number): Promise<{ ok: boolean; message?: string }> {
  if (!(ADMIN_RESULTS as readonly string[]).includes(result)) return { ok: false, message: "Pick a result." };
  const done = await sql.first(
    `UPDATE event_games SET result = ?, reason = 'admin', forfeit = 1, ended_at = ? WHERE event_id = ? AND round = ? AND board = ? AND black_id IS NOT NULL AND result IS NULL
       AND EXISTS (SELECT 1 FROM events WHERE id = ? AND status = 'running' AND round = ?) RETURNING board`,
    result,
    now,
    eventId,
    round,
    board,
    eventId,
    round,
  );
  if (!done) return { ok: false, message: "That board isn't being played in this round." };
  await logEvent(sql, eventId, by, "set result", `round ${round} board ${board}: ${result}`, now);
  return { ok: true };
}

/**
 * A person removes a player while the event runs: withdrawn (every round left counts 0, as their own Withdraw), and their game in the round
 * being played, if it's still on, lost by forfeit (their opponent wins it), so the round isn't held up. Logged. The caller wakes the clock.
 */
export async function removePlayer(sql: Sql, eventId: string, userId: string, by: string, now: number, note = ""): Promise<{ ok: boolean; message?: string }> {
  const ev = await eventRow(sql, eventId);
  if (!ev || ev.status !== "running") return { ok: false, message: "That event isn't running." };
  const gone = await sql.first("UPDATE event_entries SET withdrawn_at = ? WHERE event_id = ? AND user_id = ? AND withdrawn_at IS NULL RETURNING user_id", now, eventId, userId);
  if (!gone) return { ok: false, message: "That player isn't in the event." };
  await sql.run(
    `UPDATE event_games SET result = CASE WHEN white_id = ?1 THEN '0-1' ELSE '1-0' END, reason = 'removed', forfeit = 1, ended_at = ?2
     WHERE event_id = ?3 AND round = ?4 AND black_id IS NOT NULL AND result IS NULL AND (white_id = ?1 OR black_id = ?1)`,
    userId,
    now,
    eventId,
    ev.round,
  );
  await logEvent(sql, eventId, by, "remove", `${userId}${note ? `: ${note}` : ""}`, now);
  return { ok: true };
}

/** What the person signing an event off sees (/admin/events): the field, the games, and each prize's player. */
export interface SignOffFacts {
  /** Registered (not withdrawn before the start), checked in, played at least one game over the board, withdrew while it ran, struck. */
  field: { registered: number; checkedIn: number; played: number; withdrew: number; struck: number; paid: number };
  /** Boards, played over the board, forfeits (both missing among them), lost by both with no answer from the game, set by a person, byes; played games' lengths in plies. */
  games: { boards: number; played: number; forfeits: number; doubleForfeits: number; noAnswer: number; admin: number; byes: number; plies: { shortest: number; median: number; under20: number } | null };
  prizes: {
    p: WaitingRow;
    name: string;
    /** The account's age (days), rated 1 v 1 games, fair play's case (null: none) and a live link to a pooled account. */
    ageDays: number | null;
    rated: number;
    fairPlay: string | null;
    linked: boolean;
    /** Reports on them from this event's games. */
    reported: number;
    /** Their games: round, opponent, result for them (W, D, L, + a forfeit win or bye, - a forfeit loss), plies (null: not recorded). */
    games: { round: number; opponent: string; result: string; plies: number | null; reason: string | null }[];
    /** Other paid places, and how many other entrants, that played from one of their devices (fair play's devices, any age kept). */
    sharedPaid: string[];
    sharedField: number;
  }[];
  struck: { userId: string; name: string }[];
  /** Disqualified after being paid: what they were paid, and who gets more now because of it (coins and chest over what they'd get otherwise). */
  paidTwice: { struck: { name: string; place: number; coins: number; chest: boolean }[]; up: { userId: string; name: string; coins: number; chest: boolean }[] };
  /** The event's prizes in coins, and what's paid so far, to disqualified players too: a strike after a payment can take the event past its prizes. */
  coins: { prizes: number; paid: number };
  /** Every prize's checks are done: the sign-off may go ahead (for the prizes nothing holds: each `p.waits`). */
  ready: boolean;
}

/**
 * The facts for a person's sign-off (the Weekly Cup audit's first change): the field's size, games played against forfeits and their
 * lengths, and each prize's player (age, rated games, fair play, reports, their games, devices shared with other entrants). Read on
 * the admin page only. Network addresses aren't kept (the privacy page promises it), so fair play's devices are the shared-account signal.
 */
export async function signOffFacts(sql: Sql, ev: EventRow, now: number): Promise<SignOffFacts> {
  const paidPlacesNow = ev.paid ?? paidPlaces(ev.checked_in ?? 0, { ...WEEKLY_CUP, prizes: prizeTable(ev) });
  const [entries, games, struckPaid, payouts] = await Promise.all([
    entriesOf(sql, ev.id),
    gamesOf(sql, ev.id),
    sql.all<PayoutRow>("SELECT * FROM event_payouts WHERE event_id = ? AND status = 'void' AND paid_at IS NOT NULL ORDER BY place, user_id", ev.id),
    sql.all<WaitingRow>(`SELECT p.*, CASE WHEN p.status = 'checked' THEN ${WAITS_SQL} END AS waits FROM event_payouts p WHERE p.event_id = ? AND p.status != 'void' ORDER BY p.place, p.user_id`, ev.id),
  ]);
  const ids = JSON.stringify(payouts.map((p) => p.user_id));
  const safe = <T>(p: Promise<T>, none: T) => p.catch(() => none);
  const [plies, accounts, cases, reports, shared] = await Promise.all([
    safe(
      sql.all<{ id: string; plies: number }>(
        "SELECT id, CASE WHEN moves = '' THEN 0 ELSE length(moves) - length(replace(moves, ' ', '')) + 1 END AS plies FROM ranked_1v1_games WHERE id IN (SELECT game_id FROM event_games WHERE event_id = ? AND game_id IS NOT NULL)",
        ev.id,
      ),
      [],
    ),
    safe(sql.all<{ id: string; created_at: number; games: number | null }>("SELECT u.id, u.created_at, r.games FROM users u LEFT JOIN ranked_1v1 r ON r.user_id = u.id WHERE u.id IN (SELECT value FROM json_each(?))", ids), []),
    safe(sql.all<{ user_id: string; status: string; linked: number }>(`SELECT c.user_id, c.status, ${LINKED_SQL("c", now)} AS linked FROM fairplay_cases c WHERE c.user_id IN (SELECT value FROM json_each(?))`, ids), []),
    safe(
      sql.all<{ target: string; n: number }>("SELECT target, COUNT(*) AS n FROM reports WHERE match IN (SELECT code FROM event_games WHERE event_id = ? AND code IS NOT NULL) GROUP BY target", ev.id),
      [],
    ),
    safe(
      sql.all<{ a: string; b: string }>(
        `SELECT DISTINCT d1.user_id AS a, d2.user_id AS b FROM fairplay_devices d1 JOIN fairplay_devices d2 ON d2.device = d1.device AND d2.user_id != d1.user_id
         WHERE d1.user_id IN (SELECT value FROM json_each(?)) AND d2.user_id IN (SELECT user_id FROM event_entries WHERE event_id = ?)`,
        ids,
        ev.id,
      ),
      [],
    ),
  ]);
  const name = (uid: string) => entries.find((e) => e.user_id === uid)?.name ?? "Player";
  const pliesOf = new Map(plies.map((r) => [r.id, r.plies]));
  const boards = games.filter((g) => g.black_id !== null);
  const played = boards.filter((g) => !g.forfeit && g.result !== null && g.result !== "0-0");
  const lengths = played.map((g) => (g.game_id ? pliesOf.get(g.game_id) : undefined)).filter((n): n is number => n !== undefined).sort((a, b) => a - b);
  const paidIds = new Set(payouts.map((p) => p.user_id));
  // (The prizes as they'd be with the disqualified players who were paid still in.)
  const before = struckPaid.length
    ? prizesNow(ev, entries.map((e) => (struckPaid.some((p) => p.user_id === e.user_id) ? { ...e, struck: 0 } : e)), games, paidPlacesNow).prizes
    : [];
  return {
    // (A shared place's coins round up, so the prizes as won can be a few coins over the table.)
    coins: {
      prizes: Math.max(
        prizeTable(ev).slice(0, paidPlacesNow).reduce((a, n) => a + n, 0),
        prizesNow(ev, entries, games, paidPlacesNow).prizes.reduce((a, p) => a + p.coins, 0),
      ),
      paid: [...struckPaid, ...payouts].reduce((a, p) => a + p.paid_coins, 0),
    },
    paidTwice: {
      struck: struckPaid.map((p) => ({ name: name(p.user_id), place: p.place, coins: p.paid_coins, chest: !!p.paid_chest })),
      up: (struckPaid.length ? payouts.filter((p) => p.status !== "paid") : [])
        .map((p) => {
          const was = before.find((b) => b.id === p.user_id);
          return { userId: p.user_id, name: name(p.user_id), coins: p.coins - Math.max(was?.coins ?? 0, p.paid_coins), chest: !!p.chest && !p.paid_chest && !was?.chest };
        })
        .filter((u) => u.coins > 0 || u.chest),
    },
    field: {
      registered: entries.filter((e) => e.withdrawn_at === null || e.checked_in_at !== null).length,
      checkedIn: entries.filter((e) => e.checked_in_at !== null).length,
      played: entries.filter((e) => playedGames(games, e.user_id).length > 0).length,
      withdrew: entries.filter((e) => e.withdrawn_at !== null && e.checked_in_at !== null).length,
      struck: entries.filter((e) => e.struck).length,
      paid: ev.paid ?? 0,
    },
    games: {
      boards: boards.length,
      played: played.length,
      forfeits: boards.filter((g) => g.forfeit && g.reason !== "admin" && g.reason !== NO_ANSWER).length,
      doubleForfeits: boards.filter((g) => g.result === "0-0" && g.reason !== "admin" && g.reason !== NO_ANSWER).length,
      noAnswer: boards.filter((g) => g.reason === NO_ANSWER).length,
      admin: boards.filter((g) => g.reason === "admin").length,
      byes: games.length - boards.length,
      plies: lengths.length ? { shortest: lengths[0]!, median: lengths[Math.floor(lengths.length / 2)]!, under20: lengths.filter((n) => n < 20).length } : null,
    },
    prizes: payouts.map((p) => {
      const acct = accounts.find((a) => a.id === p.user_id);
      const c = cases.find((x) => x.user_id === p.user_id);
      const mine = games.filter((g) => g.white_id === p.user_id || g.black_id === p.user_id).sort((a, b) => a.round - b.round);
      const others = shared.filter((s) => s.a === p.user_id).map((s) => s.b);
      return {
        p,
        name: name(p.user_id),
        ageDays: acct ? Math.floor((now - acct.created_at) / (24 * H)) : null,
        rated: acct?.games ?? 0,
        fairPlay: c?.status ?? null,
        linked: !!c?.linked,
        reported: reports.find((r) => r.target === p.user_id)?.n ?? 0,
        games: mine.map((g) => {
          const white = g.white_id === p.user_id;
          const opp = g.black_id === null ? "bye" : name(white ? g.black_id : g.white_id);
          const score = g.black_id === null ? 1 : g.result === "1/2-1/2" ? 0.5 : g.result === (white ? "1-0" : "0-1") ? 1 : 0;
          const result = g.black_id === null || (g.forfeit && score === 1) ? "+" : g.forfeit ? "-" : score === 1 ? "W" : score === 0.5 ? "D" : "L";
          return { round: g.round, opponent: opp, result, plies: g.game_id ? (pliesOf.get(g.game_id) ?? null) : null, reason: g.reason };
        }),
        sharedPaid: others.filter((o) => paidIds.has(o)).map(name),
        sharedField: others.filter((o) => !paidIds.has(o)).length,
      };
    }),
    struck: entries.filter((e) => e.struck).map((e) => ({ userId: e.user_id, name: e.name })),
    ready: !payouts.some((p) => p.status === "held"),
  };
}

/** The event log's line for a clock whose step failed twice in a row (event-do.ts); the alerts post it (alerts.ts). */
export const STEP_FAILED = "step failed twice";
/** The event log's line for a board whose game hasn't answered by WEEKLY_CUP.gameCheckMs (event-do.ts askGame); the alerts post it. */
export const BOARD_STUCK = "board not answering";

export async function logEvent(sql: Sql, eventId: string, by: string, action: string, detail: string | null, now: number): Promise<void> {
  await sql.run("INSERT INTO event_log (at, event_id, by, action, detail) VALUES (?, ?, ?, ?, ?)", now, eventId, by, action, detail);
}

// ---------------- The winner's secret chest ----------------

const randomHex = (bytes: number) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");

export const NO_CHEST = SERVER_LINES.noChest;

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
      // (An admin's 1 v 1 rank while their test ladder is on reads as none: a climb against the server's bot. test-ladder.ts, the review's 3.)
      .all<{ user_id: string; games: number; ladder: number | null }>(
        "SELECT r.user_id, r.games, r.ladder FROM ranked_1v1 r JOIN users u ON u.id = r.user_id WHERE r.user_id IN (SELECT value FROM json_each(?)) AND u.test_ladder IS NULL",
        JSON.stringify(ids),
      )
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

/**
 * Where an event's payouts are, as every player reads it: one word for all of them, Checking until the last is paid. Anything that changes
 * between the first payment and the last would tell a winner whose prize waits that it does (the review of Dec 31, 1).
 */
export function payoutShown(rows: readonly Pick<PayoutRow, "status">[]): Pick<CupPayout, "status"> {
  return { status: rows.every((r) => r.status === "paid") ? "paid" : "checking" };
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
  // (A void prize, a disqualified player's or a place no longer paid, isn't shown: a struck player is never listed as a winner or Paid.)
  const payoutRows = ev.status === "checking" || ev.status === "done" ? await sql.all<PayoutRow>("SELECT * FROM event_payouts WHERE event_id = ? AND status != 'void' ORDER BY place, user_id", ev.id) : [];
  const shownAs = payoutShown(payoutRows);
  const payouts: CupPayout[] | null = payoutRows.length ? payoutRows.map((p) => ({ ...player(p.user_id), place: p.place, coins: p.coins, chest: !!p.chest, ...shownAs })) : null;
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

/**
 * The pop-up's list: the live or next event and the one after, you in each, your won prizes' notices and your chest. It writes nothing
 * (this week's and next week's rows are the cron's to make) and reads little, since every entrant asks every few seconds while an event
 * runs (the Weekly Cup audit's issue 7): the events with their counts (`rows`, which the caller may keep a few seconds), your entries, your
 * games with each opponent's name (only in a running event you're in), and your prize notices with your chest; why you can't sign up only
 * when you aren't in the first event.
 */
export async function eventsList(sql: Sql, user: User | null, country: string | null, now: number, paused: boolean, rows?: (EventRow & { entrants: number })[]): Promise<CupList> {
  rows ??= await currentEvents(sql, now);
  const ids = JSON.stringify(rows.map((r) => r.id));
  const mine = user && rows.length ? await sql.all<EntryRow>("SELECT * FROM event_entries WHERE user_id = ? AND event_id IN (SELECT value FROM json_each(?))", user.id, ids) : [];
  const live = rows.filter((r) => r.status === "running" && mine.some((e) => e.event_id === r.id)).map((r) => r.id);
  const games = user && live.length
    ? await sql.all<GameRow & { opp: string | null }>(
        `SELECT g.*, o.name AS opp FROM event_games g LEFT JOIN event_entries o ON o.event_id = g.event_id AND o.user_id = CASE WHEN g.white_id = ?1 THEN g.black_id ELSE g.white_id END
         WHERE g.event_id IN (SELECT value FROM json_each(?2)) AND (g.white_id = ?1 OR g.black_id = ?1)`,
        user.id,
        JSON.stringify(live),
      )
    : [];
  const events: CupSummary[] = [];
  const you: Record<string, CupYou> = {};
  for (const ev of rows) {
    events.push(summaryOf(ev, ev.entrants));
    if (!user) continue;
    const theirs = games.filter((g) => g.event_id === ev.id);
    const y = youIn(ev, mine.filter((e) => e.event_id === ev.id), theirs, user.id);
    if (y?.game) y.game.opponent.name = theirs.find((g) => g.round === y.game!.round && g.board === y.game!.board)?.opp ?? "Player";
    if (y) you[ev.id] = y;
  }
  const first = rows[0];
  const refusal = paused ? WEEKLY_CUP_TEXT.paused : first ? (you[first.id]?.registered ? null : await refusalFor(sql, user, first, country, now, first.entrants)) : WEEKLY_CUP_TEXT.notOpen;
  // (Your prize notices and your chest in one read.)
  const yours = user
    ? await orElse(
        sql.all<{ k: "p" | "c"; event_id: string; place: number | null; coins: number | null; chest: number | null; opened_at: number | null }>(
          `SELECT 'p' AS k, event_id, place, coins, chest, NULL AS opened_at FROM event_payouts WHERE user_id = ?1 AND status = 'paid' AND seen_at IS NULL
           UNION ALL SELECT 'c' AS k, event_id, NULL, NULL, NULL, opened_at FROM event_chests WHERE user_id = ?1`,
          user.id,
        ),
        [],
      )
    : [];
  const prizes: CupPrizeNotice[] = yours.filter((r) => r.k === "p").map((p) => ({ event: p.event_id, place: p.place!, coins: p.coins!, chest: !!p.chest }));
  const chest = yours.find((r) => r.k === "c");
  return { now, events, you, refusal, prizes, chest: !chest ? "none" : chest.opened_at === null ? "ready" : "opened", paused };
}

/** Past winners: the latest finished events and their top paid places (a disqualified player never: their prize is void). */
export async function pastEvents(sql: Sql, now: number): Promise<CupPast[]> {
  const rows = await sql.all<EventRow>("SELECT * FROM events WHERE status IN ('checking', 'done') ORDER BY starts_at DESC LIMIT ?", WEEKLY_CUP.pastShown);
  const out: CupPast[] = [];
  for (const ev of rows) {
    const pays = await sql.all<PayoutRow & { name: string }>(
      "SELECT p.*, COALESCE(e.name, 'Player') AS name FROM event_payouts p LEFT JOIN event_entries e ON e.event_id = p.event_id AND e.user_id = p.user_id WHERE p.event_id = ? AND p.status != 'void' AND COALESCE(e.struck, 0) = 0 ORDER BY p.place",
      ev.id,
    );
    const shownAs = payoutShown(pays);
    const top = pays.slice(0, 3);
    const people = await playersOf(sql, top.map((p) => ({ user_id: p.user_id, name: p.name })), now);
    out.push({
      id: ev.id,
      startsAt: ev.starts_at,
      status: ev.status,
      top: top.map((p) => ({ ...people.get(p.user_id)!, place: p.place, coins: p.coins, chest: !!p.chest, ...shownAs })),
    });
  }
  return out;
}

/** Closes your won prizes' notices (once each). */
export async function seenPrizes(sql: Sql, userId: string, now: number): Promise<void> {
  await sql.run("UPDATE event_payouts SET seen_at = ? WHERE user_id = ? AND status = 'paid' AND seen_at IS NULL", now, userId);
}

/** A profile's Weekly Cup line: wins (1st places with a prize that isn't void: a 1st below the prize floor isn't a win, the review's N7) and the best place. */
export async function cupRecord(sql: Sql, userId: string): Promise<{ wins: number; best: number | null }> {
  const row = await sql
    .first<{ wins: number; best: number | null }>(
      `SELECT SUM(CASE WHEN e.place = 1 AND EXISTS (SELECT 1 FROM event_payouts p WHERE p.event_id = e.event_id AND p.user_id = e.user_id AND p.status != 'void') THEN 1 ELSE 0 END) AS wins,
         MIN(e.place) AS best FROM event_entries e JOIN events v ON v.id = e.event_id WHERE e.user_id = ? AND e.struck = 0 AND v.status IN ('checking', 'done')`,
      userId,
    )
    .catch(() => null);
  return { wins: row?.wins ?? 0, best: row?.best ?? null };
}
