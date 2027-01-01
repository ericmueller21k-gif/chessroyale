import { FAIRPLAY, SANTA_MATCH, santaMatchSettings, type Settings } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { roomOnly, caseOf, logCase, PLACE_REASON, raiseCase, type FairRecord } from "./fairplay.ts";
import { ACCOUNT_THERE } from "./ledger.ts";
import { clausCrateWon, grantClausCrate } from "./locker.ts";
import { unlockBoss } from "./tower.ts";
import { openLobbyCode } from "./codes.ts";
import type { LobbyRecord, PartyLobby, SantaRun } from "./lobby.ts";
import { missedLoss, runProves, santaRunNow, type AskedRun } from "./santa-run.ts";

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
 *   page (releaseClausHold grants the crate for the held match; voidClausHold closes it without one). With the crate, Santa in Boss
 *   Battle (Dec 21: `PrizeKind.unlocks`, a `boss_unlocks` row).
 * - the run behind the win (Dec 21; santa-run.ts): his crate needs a run through the maze that got to him. A clean win with none saved yet
 *   waits (`claus_crate_holds`, status "waiting"), with no case raised, and grantWaiting gives it as a save proves one.
 *
 * Two tables (santa-schema.ts). `claus_crate_holds`: one row per account, its held win. A win held while one is already waiting adds
 * nothing. `santa_matches`: the matches an account started, for the two limits at the POST (SANTA_MATCH.atOnce, perDay).
 *
 * The limits, the start and the hold are each written once for every refereed dungeon match (Dec 21: the Abominable Snowman's too,
 * snowman-quest.ts): a match's own numbers, table and words (`RefereedMatch`) and a prize's own table, grant and words (`PrizeKind`).
 * Santa's are `SANTA` and `CLAUS`, and his functions below are those with his.
 */

/**
 * A hold as stored. `status`: "held" (waiting for a person), "waiting" (Santa's alone: a clean win waiting for a run that got to him, `run_at`
 * the saved run's stamp as its match was asked for), "granted" (released: the crate given), "void" (closed without it).
 */
export interface ClausHold {
  user_id: string;
  match_id: string;
  held_at: number;
  why: string;
  status: "held" | "waiting" | "granted" | "void";
  decided_at: number | null;
  decided_by: string | null;
  /** Santa's alone. */
  run_at?: number | null;
}

/** The fair-play case log's `by` for a hold (an automatic source: fairplay.ts AUTOMATIC). */
export const SANTA_SOURCE = "santa";

/** Every prize hold's source (Santa's, the Abominable Snowman's): a watch only these opened says nothing against a later clean win. */
export const PRIZE_SOURCES: readonly string[] = [SANTA_SOURCE, "snowman"];

/**
 * A refereed dungeon win's prize, held for a person when fair play found something: its holds' table (one row per account, as
 * `claus_crate_holds`), its case log's source, its name and its match's in the log's lines, and its grant (once per account ever, the
 * match its source) and whether the account has it.
 */
export interface PrizeKind {
  table: "claus_crate_holds" | "snowman_prize_holds";
  source: string;
  /** Its name in a sentence ("Claus Crate", "golden present"). */
  prize: string;
  /** Its match's in the log's lines ("Santa's match"). */
  match: string;
  grant: (sql: Sql, userId: string, matchId: string, now: number) => Promise<{ granted: boolean }>;
  won: (sql: Sql, userId: string) => Promise<boolean>;
  /**
   * The boss the prize's win unlocks in Boss Battle (Santa's: himself, Dec 21; Eric, Dec 19: "later a playable unlock"), with the prize:
   * written by the same settle once the account has the prize (granted, or had already; a held win once a person releases it), one
   * `boss_unlocks` row (tower.ts unlockBoss), written again harmlessly by a retried save. None: the prize unlocks no boss.
   */
  unlocks?: string;
}

/** Santa's: the Claus Crate (locker.ts), and Santa himself in Boss Battle. */
export const CLAUS: PrizeKind = { table: "claus_crate_holds", source: SANTA_SOURCE, prize: "Claus Crate", match: "Santa's match", grant: grantClausCrate, won: clausCrateWon, unlocks: SANTA_MATCH.boss };

/** The account has the prize: the boss it unlocks, unlocked (PrizeKind.unlocks; nothing for a prize that unlocks none). */
const unlockWith = async (k: PrizeKind, sql: Sql, userId: string, at: number): Promise<void> => {
  if (k.unlocks) await unlockBoss(sql, userId, k.unlocks, at);
};

/** "Golden present held": a name at a sentence's start. */
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A refereed match's id, the grant's source: unique per match (the lobby's code and when it began), as the boss results guard's. */
export const santaMatchId = (rec: Pick<LobbyRecord, "code" | "startedAt" | "createdAt">): string => `lobby:${rec.code}:${rec.startedAt ?? rec.createdAt}`;

/**
 * What the fair-play check of the win's moves came to: its record; "none" when the player had no judged move of their own in it (every
 * turn skipped or called for them: nothing to weigh, so held); "failed" when the check couldn't run (held, never granted on trust).
 */
export type SantaFair = FairRecord | "none" | "failed";

/** Why a win with too few of the player's own judged moves is held (holdReason; the review of #1542, S3). */
export const TOO_FEW_JUDGED = "too few judged moves to clear";

/**
 * Why a win is held when more of the player's turns were left out for his powers than were judged (holdReason; the delta review of
 * #1542, Dec 19). A turn is a "bossPower" skip whenever a piece of theirs aims at his nice pawn (the hat rule), so a player can choose
 * which turns go unjudged, use an engine on those, and play the floor's eight honestly. Counting those turns among the moves the rule
 * allows is fair play's own job, queued; until then a win like that waits for a person.
 */
export const TOO_MANY_UNCOUNTED = "too many turns uncounted to clear";

/** Why a clean win waits (Santa's: settleWin's `noRun`). */
export const NO_RUN = "no saved run through the maze got to him yet";

/** The account's hold of a prize, or null. */
export async function holdOf(k: PrizeKind, sql: Sql, userId: string): Promise<ClausHold | null> {
  return sql.first<ClausHold>(`SELECT * FROM ${k.table} WHERE user_id = ?`, userId);
}

/** The account's Claus Crate hold, or null. */
export const clausHoldOf = (sql: Sql, userId: string): Promise<ClausHold | null> => holdOf(CLAUS, sql, userId);

/** Why this win's crate is held, or null to grant it now. */
async function holdReason(sql: Sql, userId: string, fair: SantaFair, powerSkips: number, now: number): Promise<string | null> {
  if (fair === "failed") return "the fair-play check of this match didn't run";
  // (Fair play weighs a match only once FAIRPLAY.score.minCounted of the player's own moves count. A win with fewer has nothing behind
  // it to clear it, and the player can thin them out: every turn of his that their piece aims at the nice pawn is a skipped turn.)
  const counted = fair === "none" ? 0 : fair.summary.counted;
  if (counted < FAIRPLAY.score.minCounted) return `${TOO_FEW_JUDGED} (${counted} counted, ${FAIRPLAY.score.minCounted} needed)`;
  if (powerSkips > counted) return `${TOO_MANY_UNCOUNTED} (${powerSkips} left out for his powers, ${counted} counted)`;
  if (fair !== "none") {
    if (fair.verdict.level !== "none" && fair.verdict.path !== "room") return `fair play's level after this match is ${fair.verdict.level}`;
    if (fair.acted !== "none" && !(fair.acted === "watch" && fair.verdict.path === "room")) return `fair play acted on this match (${fair.acted})`;
    if (fair.summary.score >= FAIRPLAY.levels.watch) return `this match's fair-play score is ${fair.summary.score} (the watch bar is ${FAIRPLAY.levels.watch})`;
  }
  // (Read after the check, which may have opened or raised it.)
  return caseReason(sql, userId, now);
}

/** Why the account's fair-play case holds a prize now, or null. */
async function caseReason(sql: Sql, userId: string, now: number): Promise<string | null> {
  const c = await caseOf(sql, userId);
  if (c && (c.status === "review" || c.status === "pool" || c.status === "banned")) return `the account's fair-play case is open (${c.status})`;
  // (A watch that only an earlier held crate opened says nothing against this win: it's how a person finds that hold. A later clean win
  // earns the crate past it. Any other watch holds this win too. The review of #1542, N3.)
  if (c?.status === "watch" && !(await prizesOwnWatch(sql, userId)) && !(await roomOnly(sql, userId, now))) return `the account's fair-play case is open (${c.status})`;
  return null;
}

/**
 * Whether the account's watch case is the prize holds' alone: the newest line of its log that set a status is a held prize's (Santa's
 * crate, "santa"; the Abominable Snowman's golden present, "snowman": PRIZE_SOURCES), and nothing since came from another automatic
 * source (detection, reports, the reviewer: each a note on a case already on watch; not a cheating report's place in the deep check's
 * queue, which holds nothing: PLACE_REASON). A person's notes since (a hold released or closed)
 * don't change whose watch it is.
 */
async function prizesOwnWatch(sql: Sql, userId: string): Promise<boolean> {
  const set = await sql.first<{ id: number; by: string }>("SELECT id, by FROM fairplay_log WHERE user_id = ? AND action != 'note' ORDER BY id DESC LIMIT 1", userId);
  if (!set || !PRIZE_SOURCES.includes(set.by)) return false;
  const marks = PRIZE_SOURCES.map(() => "?").join(", ");
  return !(await sql.first(`SELECT 1 AS n FROM fairplay_log WHERE user_id = ? AND id > ? AND by NOT IN (${marks}) AND by NOT LIKE 'admin:%' AND NOT ${PLACE_REASON("reason")} LIMIT 1`, userId, set.id, ...PRIZE_SOURCES));
}

/**
 * A won, vouched, refereed Santa match (the lobby's result writer calls it, once the result is stored): grants the Claus Crate, or holds
 * it for a person. Safe to run again for the same match (a retried save): the grant is one ledger op per account, the hold one row.
 * "granted": this win gave it (or a retry of the win that did). "held": waiting for a person. "had": the account won it before.
 * "gone": the account was deleted meanwhile (account-data.ts): nothing is written about it.
 * `noRun` (Santa's): no run got to him for this win. A clean one is "waiting" for it (`runAt`: ClausHold.run_at); a flagged one is held as
 * ever, its reason saying so.
 */
export async function settleWin(
  k: PrizeKind,
  sql: Sql,
  w: { userId: string; matchId: string; at: number; fair: SantaFair; powerSkips?: number; noRun?: { runAt: number | null } },
): Promise<"granted" | "held" | "waiting" | "had" | "gone"> {
  if (!(await sql.first("SELECT 1 AS n FROM users WHERE id = ?", w.userId))) return "gone";
  const flag = await holdReason(sql, w.userId, w.fair, w.powerSkips ?? 0, w.at);
  const why = flag && w.noRun ? `${flag}; ${NO_RUN}` : flag;
  if (!why && w.noRun && !(await k.won(sql, w.userId))) {
    // (One already waiting stays as it is: this save tried again, or another win. A flagged win's hold gives way, as to any later clean win.)
    const waits = await sql.first<{ user_id: string }>(
      `INSERT INTO ${k.table} (user_id, match_id, held_at, why, status, run_at) SELECT ?, ?, ?, ?, 'waiting', ? WHERE ${ACCOUNT_THERE}
       ON CONFLICT (user_id) DO UPDATE SET match_id = excluded.match_id, held_at = excluded.held_at, why = excluded.why, status = 'waiting', run_at = excluded.run_at, decided_at = NULL, decided_by = NULL WHERE status != 'waiting'
       RETURNING user_id`,
      w.userId,
      w.matchId,
      w.at,
      NO_RUN,
      w.noRun.runAt,
      w.userId,
    );
    if (!waits && !(await holdOf(k, sql, w.userId))) return "gone";
    if (waits && (await openCase(sql, w.userId))) await logCase(sql, w.userId, "note", k.source, `${cap(k.prize)} won cleanly (${k.match} ${w.matchId}), waiting: ${NO_RUN}`, w.at);
    return "waiting";
  }
  if (!why) {
    const { granted } = await k.grant(sql, w.userId, w.matchId, w.at);
    // (A clean win while an earlier one still waits: the prize is given now, once, so the old hold has nothing left to decide. The case's
    // log says so, for the person who finds the watch it opened.)
    if (granted) {
      await sql.run(`UPDATE ${k.table} SET status = 'granted', decided_at = ?, decided_by = ? WHERE user_id = ? AND status = 'waiting'`, w.at, "a later clean win", w.userId);
      const closed = await sql.first<{ match_id: string }>(`UPDATE ${k.table} SET status = 'granted', decided_at = ?, decided_by = ? WHERE user_id = ? AND status = 'held' RETURNING match_id`, w.at, "a later clean win", w.userId);
      if (closed) await logCase(sql, w.userId, "note", k.source, `${cap(k.prize)} granted by a later clean win (${k.match} ${w.matchId}); the hold on ${closed.match_id} is closed`, w.at);
    }
    // (The prize is the account's now, this win's or an earlier one's: the boss it unlocks too. A failure throws, and the save's retry
    // writes it then.)
    await unlockWith(k, sql, w.userId, w.at);
    return granted ? "granted" : "had";
  }
  if (await k.won(sql, w.userId)) {
    await unlockWith(k, sql, w.userId, w.at);
    return "had";
  }
  const added = await sql.first<{ user_id: string }>(
    `INSERT INTO ${k.table} (user_id, match_id, held_at, why) SELECT ?, ?, ?, ? WHERE ${ACCOUNT_THERE} ON CONFLICT (user_id) DO NOTHING RETURNING user_id`,
    w.userId,
    w.matchId,
    w.at,
    why,
    w.userId,
  );
  const hold = added ? null : await holdOf(k, sql, w.userId);
  if (!added && !hold) return "gone";
  // (A hold closed without the prize, or one waiting for its run, and now another flagged win: held, for this match.)
  const again = hold?.status === "void" || hold?.status === "waiting";
  if (again) await sql.run(`UPDATE ${k.table} SET match_id = ?, held_at = ?, why = ?, status = 'held', decided_at = NULL, decided_by = NULL WHERE user_id = ? AND status IN ('void', 'waiting')`, w.matchId, w.at, why, w.userId);
  // A person finds it on the account's fair-play page: a watch case (never lowering one), its log saying why. Once per held match (a
  // retried save whose first try stopped before this line still raises it: no open case yet).
  if (added || again || (hold?.match_id === w.matchId && !(await openCase(sql, w.userId)))) await raiseCase(sql, w.userId, "watch", k.source, `${cap(k.prize)} held (${k.match} ${w.matchId}): ${why}`, w.at);
  return "held";
}

/**
 * Santa's win: the Claus Crate, its hold, or its wait for a run that got to him (settleWin with CLAUS). `run`: what the saved run said as
 * the match was asked for (the lobby's `santaRun`); none: a match made before the run was asked about (Dec 21), settled as it was then.
 */
export async function settleSantaWin(sql: Sql, w: { userId: string; matchId: string; at: number; fair: SantaFair; powerSkips?: number; run?: SantaRun }) {
  const { run, ...win } = w;
  const noRun = run && !(await runProves(sql, w.userId, run)) ? { noRun: { runAt: run.at } } : {};
  const done = await settleWin(CLAUS, sql, { ...win, ...noRun });
  // (Asked once more now that it waits: a save that landed since the look above found nothing waiting.)
  return done === "waiting" && (await grantWaiting(sql, w.userId, w.at)) ? "granted" : done;
}

/**
 * A win against Santa waiting for a run that got to him: the crate, when the saved run proves one now. Asked as such a save lands (api.ts)
 * and as the maze asks where the crate is (santaPrizeResponse). A fair-play case opened since the win holds it for a person instead.
 */
export async function grantWaiting(sql: Sql, userId: string, now: number): Promise<boolean> {
  const hold = await clausHoldOf(sql, userId);
  if (hold?.status !== "waiting" || !(await runProves(sql, userId, { lives: null, at: hold.run_at ?? null }))) return false;
  const why = await caseReason(sql, userId, now);
  if (why) {
    const held = await sql.first<{ user_id: string }>("UPDATE claus_crate_holds SET status = 'held', why = ? WHERE user_id = ? AND status = 'waiting' RETURNING user_id", why, userId);
    if (held) await logCase(sql, userId, "note", SANTA_SOURCE, `${cap(CLAUS.prize)} held (${CLAUS.match} ${hold.match_id}): ${why}`, now);
    return false;
  }
  await CLAUS.grant(sql, userId, hold.match_id, now);
  await unlockWith(CLAUS, sql, userId, now);
  await sql.run("UPDATE claus_crate_holds SET status = 'granted', decided_at = ?, decided_by = ? WHERE user_id = ? AND status = 'waiting'", now, "the maze's saved run", userId);
  return true;
}

async function openCase(sql: Sql, userId: string): Promise<boolean> {
  const c = await caseOf(sql, userId);
  return !!c && c.status !== "cleared" && c.status !== "closed";
}

/** A person releases a hold (or gives a win still waiting for its run): the prize is granted for the held match (once per account, as ever), and the case's log says who and why. */
export async function releaseHold(k: PrizeKind, sql: Sql, userId: string, by: string, reason: unknown, now: number): Promise<{ ok: true; granted: boolean } | { ok: false; message: string }> {
  const why = typeof reason === "string" ? reason.trim() : "";
  if (why.length < 5) return { ok: false, message: "Give a reason for the record." };
  const hold = await holdOf(k, sql, userId);
  if (hold?.status !== "held" && hold?.status !== "waiting") return { ok: false, message: `No ${k.prize} is held for this account.` };
  const { granted } = await k.grant(sql, userId, hold.match_id, now);
  await unlockWith(k, sql, userId, now);
  await sql.run(`UPDATE ${k.table} SET status = 'granted', decided_at = ?, decided_by = ? WHERE user_id = ? AND status IN ('held', 'waiting')`, now, by, userId);
  await logCase(sql, userId, "note", by, `${cap(k.prize)} released (${granted ? "granted" : "the account had it already"}): ${why}`, now);
  return { ok: true, granted };
}

/** A person closes a hold without the prize (the win doesn't stand). A later clean win can still earn it. */
export async function voidHold(k: PrizeKind, sql: Sql, userId: string, by: string, reason: unknown, now: number): Promise<{ ok: true } | { ok: false; message: string }> {
  const why = typeof reason === "string" ? reason.trim() : "";
  if (why.length < 5) return { ok: false, message: "Give a reason for the record." };
  const hold = await holdOf(k, sql, userId);
  if (hold?.status !== "held" && hold?.status !== "waiting") return { ok: false, message: `No ${k.prize} is held for this account.` };
  await sql.run(`UPDATE ${k.table} SET status = 'void', decided_at = ?, decided_by = ? WHERE user_id = ? AND status IN ('held', 'waiting')`, now, by, userId);
  await logCase(sql, userId, "note", by, `${cap(k.prize)} not granted (held match ${hold.match_id}): ${why}`, now);
  return { ok: true };
}

export const releaseClausHold = (sql: Sql, userId: string, by: string, reason: unknown, now: number) => releaseHold(CLAUS, sql, userId, by, reason, now);
export const voidClausHold = (sql: Sql, userId: string, by: string, reason: unknown, now: number) => voidHold(CLAUS, sql, userId, by, reason, now);

/**
 * Where the account's prize is: "granted" (won, whether opened or not), "held" (a win waits for review), "waiting" (Santa's: a win waits for
 * a run that got to him), else "open" (still to win).
 */
export type SantaPrize = "granted" | "held" | "waiting" | "open";

export async function prizeOf(k: PrizeKind, sql: Sql, userId: string): Promise<SantaPrize> {
  if (await k.won(sql, userId)) return "granted";
  const status = (await holdOf(k, sql, userId))?.status;
  return status === "held" || status === "waiting" ? status : "open";
}
export const santaPrize = (sql: Sql, userId: string): Promise<SantaPrize> => prizeOf(CLAUS, sql, userId);

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export const SIGN_IN_FOR_SANTA = "Sign in to face Santa.";
export const SANTA_NOT_STARTED = "Santa's match couldn't start. Try again.";

/** What makes a lobby under a code (the Worker's: the lobby object's create), answering false when the code is taken. */
export type SantaLobbyMaker = (code: string, overrides: NonNullable<LobbyRecord["overrides"]>, party: PartyLobby) => Promise<boolean>;

const randomPass = (): string => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");

/**
 * A dungeon boss's refereed match at its POST (Santa's, the Abominable Snowman's): its boss, its lobby's wait for you, its two limits'
 * numbers and table (one row per match an account started: `santa_matches`, `snowman_matches`), its settings (the server's alone) and
 * the POST's refusals.
 */
export interface RefereedMatch {
  boss: string;
  joinWaitSec: number;
  atOnce: number;
  perDay: number;
  table: "santa_matches" | "snowman_matches";
  settings: () => Partial<Settings>;
  signIn: string;
  on: string;
  dayFull: string;
  notStarted: string;
}

/** The one-seat refereed lobby's record for this account: only they can take the seat (their pass, their account). */
export function refereedParty(m: Pick<RefereedMatch, "boss" | "joinWaitSec">, userId: string, pass: string, now: number): PartyLobby {
  return { admits: { [pass]: { seat: 0, member: m.boss, userId } }, size: 1, bots: 0, leaderSeat: 0, startBy: now + m.joinWaitSec * 1000, seats: {}, partyCode: "", startId: 1, referee: true };
}
export const santaParty = (userId: string, pass: string, now: number): PartyLobby => refereedParty(SANTA_MATCH, userId, pass, now);

export const SANTA_MATCH_ON = "Your match against Santa is still going.";
export const SANTA_DAY_FULL = `You can face Santa ${SANTA_MATCH.perDay} times a day. Come back tomorrow.`;

/** Santa's (SANTA_MATCH). */
export const SANTA: RefereedMatch = { ...SANTA_MATCH, table: "santa_matches", settings: santaMatchSettings, signIn: SIGN_IN_FOR_SANTA, on: SANTA_MATCH_ON, dayFull: SANTA_DAY_FULL, notStarted: SANTA_NOT_STARTED };

const DAY_MS = 86_400_000;

/**
 * What the POST's two limits need (the review of #1542, S1): the database, and whether a lobby is still a refereed match of this
 * account's that isn't over (the Worker's: the lobby object's refereeing).
 */
export interface SantaLimits {
  sql: Sql;
  live: (lobby: string, userId: string) => Promise<boolean>;
}

/**
 * A place for a new match under the account's two limits, as a row of `santa_matches` (its rowid), or which limit refused it. One
 * statement counts and writes, so POSTs side by side can't both pass. A row counts as on until the server sees its lobby over (asked
 * here, of the rows in the way: a finished or closed lobby, or one that never got its code within the join wait, frees its place).
 */
async function claimMatch(m: RefereedMatch, l: SantaLimits, userId: string, now: number): Promise<number | "on" | "day"> {
  const t = m.table;
  const claim = () =>
    l.sql.first<{ id: number }>(
      `INSERT INTO ${t} (user_id, lobby, at) SELECT ?, '', ?
       WHERE (SELECT COUNT(*) FROM ${t} WHERE user_id = ? AND at > ?) < ?
         AND (SELECT COUNT(*) FROM ${t} WHERE user_id = ? AND over_at IS NULL) < ? AND ${ACCOUNT_THERE}
       RETURNING rowid AS id`,
      userId,
      now,
      userId,
      now - DAY_MS,
      m.perDay,
      userId,
      m.atOnce,
      userId,
    );
  await l.sql.run(`DELETE FROM ${t} WHERE user_id = ? AND at <= ? AND over_at IS NOT NULL`, userId, now - DAY_MS);
  const first = await claim();
  if (first) return first.id;
  const open = await l.sql.all<{ id: number; lobby: string; at: number }>(`SELECT rowid AS id, lobby, at FROM ${t} WHERE user_id = ? AND over_at IS NULL`, userId);
  let freed = 0;
  for (const row of open) {
    const on = row.lobby ? await l.live(row.lobby, userId) : now - row.at < m.joinWaitSec * 1000;
    if (on) continue;
    await l.sql.run(`UPDATE ${t} SET over_at = ? WHERE rowid = ? AND over_at IS NULL`, now, row.id);
    freed++;
  }
  const again = freed ? await claim() : null;
  if (again) return again.id;
  // (Which limit it was, counted now: a POST beside this one may have freed the same stale row and taken the place it left, so what
  // this one read or freed above says nothing. The delta review of #1542, Dec 19: the loser answered "day" in place of "on".)
  const on = (await l.sql.first<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t} WHERE user_id = ? AND over_at IS NULL`, userId))?.n ?? 0;
  return on >= m.atOnce ? "on" : "day";
}

/**
 * The schedule's prune (index.ts scheduled()): a match's row goes a day after it began once it's over, the day its limit counts it,
 * so an account's download holds only the last day's. One never seen over (its account never asked for another) goes after two days:
 * no match lasts that long, and a row that old counts for no limit but "one at a time".
 */
export async function pruneMatches(sql: Sql, now: number, table: RefereedMatch["table"]): Promise<void> {
  await sql.run(`DELETE FROM ${table} WHERE (at <= ? AND over_at IS NOT NULL) OR at <= ?`, now - DAY_MS, now - 2 * DAY_MS);
}
export const pruneSantaMatches = (sql: Sql, now: number): Promise<void> => pruneMatches(sql, now, SANTA.table);

/**
 * POST /api/dungeon/santa: a new refereed match against Santa for this account, answered as {lobby, pass, seat} (the app joins the
 * lobby with them, as a party's start). An account is needed (401 without one: the prize is the account's); the Worker has already
 * checked pauses, the guest gate and fair play's ban. Refused while the account has a match on (409, SANTA_MATCH.atOnce) and past its
 * matches for the day (429, SANTA_MATCH.perDay); `limits` null only where there's no database (then no account either). `more`: what else
 * the lobby's record keeps (Santa's: the run behind the match).
 */
export async function startRefereedMatch(m: RefereedMatch, userId: string | undefined, make: SantaLobbyMaker, limits: SantaLimits | null, now = Date.now(), more: Partial<PartyLobby> = {}): Promise<Response> {
  if (!userId) return json({ message: m.signIn }, 401);
  const place = limits ? await claimMatch(m, limits, userId, now) : null;
  if (place === "on") return json({ message: m.on, limit: "on" }, 409);
  if (place === "day") return json({ message: m.dayFull, limit: "day" }, 429);
  const pass = randomPass();
  const lobby = await openLobbyCode((code) => make(code, JSON.parse(JSON.stringify(m.settings())) as NonNullable<LobbyRecord["overrides"]>, { ...refereedParty(m, userId, pass, now), ...more })).catch(() => null);
  if (limits && place !== null) {
    // (No lobby: the place is given back, so a failed start costs none of the day's matches.)
    if (lobby) await limits.sql.run(`UPDATE ${m.table} SET lobby = ? WHERE rowid = ?`, lobby, place);
    else await limits.sql.run(`DELETE FROM ${m.table} WHERE rowid = ?`, place);
  }
  return lobby ? json({ lobby, pass, seat: 0 }) : json({ message: m.notStarted }, 500);
}
/**
 * Santa's, with what the account's saved run says of getting to him (santa-run.ts). No run never refuses it: the win's crate waits for one.
 * `asked`: the device's run. One that missed a loss to him is answered {left}, the lives it has left (-1: it starts over), and no place is
 * claimed and no lobby made: the maze shows the loss, and his match is asked for again as you walk up to him.
 */
export async function startSantaMatch(userId: string | undefined, make: SantaLobbyMaker, limits: SantaLimits | null, now = Date.now(), asked: AskedRun | null = null): Promise<Response> {
  const left = userId && limits && asked ? await missedLoss(limits.sql, userId, asked) : null;
  if (left !== null) return json({ left });
  const santaRun: SantaRun = userId && limits ? await santaRunNow(limits.sql, userId) : { lives: null, at: null };
  return startRefereedMatch(SANTA, userId, make, limits, now, { santaRun });
}

/** GET /api/dungeon/santa: {prize} for this account (santaPrize; a win waiting for its run is looked at again first); "open" with no account. */
export async function santaPrizeResponse(sql: Sql | null, userId: string | undefined, now = Date.now()): Promise<Response> {
  if (sql && userId) await grantWaiting(sql, userId, now);
  return json({ prize: sql && userId ? await santaPrize(sql, userId) : "open" });
}
