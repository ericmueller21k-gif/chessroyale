import { FAIRPLAY, SANTA_MATCH, santaMatchSettings } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { caseOf, logCase, raiseCase, type FairRecord } from "./fairplay.ts";
import { clausCrateWon, grantClausCrate } from "./locker.ts";
import { openLobbyCode } from "./codes.ts";
import type { LobbyRecord, PartyLobby } from "./lobby.ts";

/**
 * Santa's match on the server and its prize (Eric, Dec 18: "Yes to Santa: Claus Crate as the prize, server-refereed match"; the
 * director's comment on #1497: "make sure that those matches should probably get run on our server ... just so we can verify no
 * cheating ... we can worry about the costs later"; docs/areas/santa-match.md; docs/decisions/2026-12-18-santa-server-match.md).
 *
 * The match is a lobby of one seat whose record says `party.referee` (lobby.ts, "A refereed match"): the server plays Santa's moves and
 * scores each of the player's turns from the engine server's own searches, so nothing in it rests on the device's word. This file
 * holds the rest:
 * - the route that starts one (POST /api/dungeon/santa: startSantaMatch) and the one that says where the account's prize is (GET);
 * - what a win does (settleSantaWin, called by the lobby's result writer): the Claus Crate (locker.ts grantClausCrate, once per account
 *   ever) when the fair-play check of the player's own moves found nothing, and a hold when it found something, when the account has
 *   an open fair-play case, or when the check couldn't run. A hold grants nothing: a person decides it on the account's fair-play
 *   page (releaseClausHold grants the crate for the held match; voidClausHold closes it without one).
 *
 * One table, `claus_crate_holds` (santa-schema.ts): one row per account, its held win. A win held while one is already waiting adds
 * nothing.
 */

/** A hold as stored. `status`: "held" (waiting for a person), "granted" (released: the crate given), "void" (closed without it). */
export interface ClausHold {
  user_id: string;
  match_id: string;
  held_at: number;
  why: string;
  status: "held" | "granted" | "void";
  decided_at: number | null;
  decided_by: string | null;
}

/** The fair-play case log's `by` for a hold (an automatic source: fairplay.ts AUTOMATIC). */
export const SANTA_SOURCE = "santa";

/** A refereed match's id, the grant's source: unique per match (the lobby's code and when it began), as the boss results guard's. */
export const santaMatchId = (rec: Pick<LobbyRecord, "code" | "startedAt" | "createdAt">): string => `lobby:${rec.code}:${rec.startedAt ?? rec.createdAt}`;

/**
 * What the fair-play check of the win's moves came to: its record; "none" when the player had no judged move of their own in it (the God
 * King called every turn: nothing to weigh); "failed" when the check couldn't run (held, never granted on trust).
 */
export type SantaFair = FairRecord | "none" | "failed";

/** The account's hold, or null. */
export async function clausHoldOf(sql: Sql, userId: string): Promise<ClausHold | null> {
  return sql.first<ClausHold>("SELECT user_id, match_id, held_at, why, status, decided_at, decided_by FROM claus_crate_holds WHERE user_id = ?", userId);
}

/** Why this win's crate is held, or null to grant it now. */
async function holdReason(sql: Sql, userId: string, fair: SantaFair): Promise<string | null> {
  if (fair === "failed") return "the fair-play check of this match didn't run";
  if (fair !== "none") {
    if (fair.verdict.level !== "none") return `fair play's level after this match is ${fair.verdict.level}`;
    if (fair.acted !== "none") return `fair play acted on this match (${fair.acted})`;
    if (fair.summary.score >= FAIRPLAY.levels.watch) return `this match's fair-play score is ${fair.summary.score} (the watch bar is ${FAIRPLAY.levels.watch})`;
  }
  // (Read after the check, which may have opened or raised it.)
  const c = await caseOf(sql, userId);
  if (c && (c.status === "watch" || c.status === "review" || c.status === "pool" || c.status === "banned")) return `the account's fair-play case is open (${c.status})`;
  return null;
}

/**
 * A won, vouched, refereed Santa match (the lobby's result writer calls it, once the result is stored): grants the Claus Crate, or holds
 * it for a person. Safe to run again for the same match (a retried save): the grant is one ledger op per account, the hold one row.
 * "granted": this win gave it (or a retry of the win that did). "held": waiting for a person. "had": the account won it before.
 * "gone": the account was deleted meanwhile (account-data.ts): nothing is written about it.
 */
export async function settleSantaWin(sql: Sql, w: { userId: string; matchId: string; at: number; fair: SantaFair }): Promise<"granted" | "held" | "had" | "gone"> {
  if (!(await sql.first("SELECT 1 AS n FROM users WHERE id = ?", w.userId))) return "gone";
  const why = await holdReason(sql, w.userId, w.fair);
  if (!why) {
    const { granted } = await grantClausCrate(sql, w.userId, w.matchId, w.at);
    // (A clean win while an earlier one still waits: the crate is given now, once, so the old hold has nothing left to decide.)
    if (granted) await sql.run("UPDATE claus_crate_holds SET status = 'granted', decided_at = ?, decided_by = ? WHERE user_id = ? AND status = 'held'", w.at, "a later clean win", w.userId);
    return granted ? "granted" : "had";
  }
  if (await clausCrateWon(sql, w.userId)) return "had";
  const added = await sql.first<{ user_id: string }>(
    "INSERT INTO claus_crate_holds (user_id, match_id, held_at, why) VALUES (?, ?, ?, ?) ON CONFLICT (user_id) DO NOTHING RETURNING user_id",
    w.userId,
    w.matchId,
    w.at,
    why,
  );
  const hold = added ? null : await clausHoldOf(sql, w.userId);
  // (A hold closed without the crate, and now another flagged win: it waits again, for this match.)
  const again = hold?.status === "void";
  if (again) await sql.run("UPDATE claus_crate_holds SET match_id = ?, held_at = ?, why = ?, status = 'held', decided_at = NULL, decided_by = NULL WHERE user_id = ? AND status = 'void'", w.matchId, w.at, why, w.userId);
  // A person finds it on the account's fair-play page: a watch case (never lowering one), its log saying why. Once per held match (a
  // retried save whose first try stopped before this line still raises it: no open case yet).
  if (added || again || (hold?.match_id === w.matchId && !(await openCase(sql, w.userId)))) await raiseCase(sql, w.userId, "watch", SANTA_SOURCE, `Claus Crate held (Santa's match ${w.matchId}): ${why}`, w.at);
  return "held";
}

async function openCase(sql: Sql, userId: string): Promise<boolean> {
  const c = await caseOf(sql, userId);
  return !!c && c.status !== "cleared" && c.status !== "closed";
}

/** A person releases a hold: the crate is granted for the held match (once per account, as ever), and the case's log says who and why. */
export async function releaseClausHold(sql: Sql, userId: string, by: string, reason: unknown, now: number): Promise<{ ok: true; granted: boolean } | { ok: false; message: string }> {
  const why = typeof reason === "string" ? reason.trim() : "";
  if (why.length < 5) return { ok: false, message: "Give a reason for the record." };
  const hold = await clausHoldOf(sql, userId);
  if (hold?.status !== "held") return { ok: false, message: "No Claus Crate is held for this account." };
  const { granted } = await grantClausCrate(sql, userId, hold.match_id, now);
  await sql.run("UPDATE claus_crate_holds SET status = 'granted', decided_at = ?, decided_by = ? WHERE user_id = ? AND status = 'held'", now, by, userId);
  await logCase(sql, userId, "note", by, `Claus Crate released (${granted ? "granted" : "the account had it already"}): ${why}`, now);
  return { ok: true, granted };
}

/** A person closes a hold without the crate (the win doesn't stand). A later clean win can still earn it. */
export async function voidClausHold(sql: Sql, userId: string, by: string, reason: unknown, now: number): Promise<{ ok: true } | { ok: false; message: string }> {
  const why = typeof reason === "string" ? reason.trim() : "";
  if (why.length < 5) return { ok: false, message: "Give a reason for the record." };
  const hold = await clausHoldOf(sql, userId);
  if (hold?.status !== "held") return { ok: false, message: "No Claus Crate is held for this account." };
  await sql.run("UPDATE claus_crate_holds SET status = 'void', decided_at = ?, decided_by = ? WHERE user_id = ? AND status = 'held'", now, by, userId);
  await logCase(sql, userId, "note", by, `Claus Crate not granted (held match ${hold.match_id}): ${why}`, now);
  return { ok: true };
}

/** Where the account's prize is: "granted" (won, whether opened or not), "held" (a win waits for review), else "open" (still to win). */
export type SantaPrize = "granted" | "held" | "open";

export async function santaPrize(sql: Sql, userId: string): Promise<SantaPrize> {
  if (await clausCrateWon(sql, userId)) return "granted";
  return (await clausHoldOf(sql, userId))?.status === "held" ? "held" : "open";
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export const SIGN_IN_FOR_SANTA = "Sign in to face Santa.";
export const SANTA_NOT_STARTED = "Santa's match couldn't start. Try again.";

/** What makes a lobby under a code (the Worker's: the lobby object's create), answering false when the code is taken. */
export type SantaLobbyMaker = (code: string, overrides: NonNullable<LobbyRecord["overrides"]>, party: PartyLobby) => Promise<boolean>;

const randomPass = (): string => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** The one-seat refereed lobby's record for this account: only they can take the seat (their pass, their account). */
export function santaParty(userId: string, pass: string, now: number): PartyLobby {
  return { admits: { [pass]: { seat: 0, member: SANTA_MATCH.boss, userId } }, size: 1, bots: 0, leaderSeat: 0, startBy: now + SANTA_MATCH.joinWaitSec * 1000, seats: {}, partyCode: "", startId: 1, referee: true };
}

/**
 * POST /api/dungeon/santa: a new refereed match against Santa for this account, answered as {lobby, pass, seat} (the app joins the
 * lobby with them, as a party's start). An account is needed (401 without one: the prize is the account's); the Worker has already
 * checked pauses, the guest gate and fair play's ban.
 */
export async function startSantaMatch(userId: string | undefined, make: SantaLobbyMaker, now = Date.now()): Promise<Response> {
  if (!userId) return json({ message: SIGN_IN_FOR_SANTA }, 401);
  const pass = randomPass();
  const lobby = await openLobbyCode((code) => make(code, JSON.parse(JSON.stringify(santaMatchSettings())) as NonNullable<LobbyRecord["overrides"]>, santaParty(userId, pass, now)));
  return lobby ? json({ lobby, pass, seat: 0 }) : json({ message: SANTA_NOT_STARTED }, 500);
}

/** GET /api/dungeon/santa: {prize} for this account (santaPrize); "open" with no account. */
export async function santaPrizeResponse(sql: Sql | null, userId: string | undefined): Promise<Response> {
  return json({ prize: sql && userId ? await santaPrize(sql, userId) : "open" });
}
