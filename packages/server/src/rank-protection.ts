/**
 * Rank Protection's points back (Eric, Dec 1: "If a cheater was detected ... we need to give back points lost to players"; Dec 2: "we
 * promise all points lost through ill ways will be rewarded back"; docs/decisions/2026-12-02-rank-protection.md; docs/areas/fairplay.md).
 *
 *   - **When:** a person bans a player (fairplay.ts setCase, `by` "admin:…"; never a flag, the pool or an automatic ban). The list of what
 *     each opponent lost goes in the ban's own write (`listOwed`), so it's never lost; the 15-minute schedule lists it again for every ban
 *     a person decided in the last RANK_PROTECTION.relistHours (`relistRecentBans`: a game or a result written late is listed too), then
 *     pays (`payPointsBack`), as the ban's own request does, until it's done. A ban lifted takes back nothing paid; what wasn't paid yet
 *     goes (`forgetOwed`).
 *   - **Which matches:** every ranked match of theirs, at any age (1 v 1's games keep a slim row after their moves go: ranked.ts
 *     purgeDuelGames; 50 v 50's results with their rank points; not Squads yet: a named follow-up, ranked.md's open items). An account
 *     deleted while its case is open lists its opponents as it goes (account-data.ts), paid if a person bans it later.
 *   - **What comes back:** 1 v 1: exactly the points the game's own row says the opponent lost (`white_points` / `black_points`, never
 *     below Wood 5 0: core rankedGame), and for a placement game they lost, core placementBack from the game's odds (a placement moves
 *     no points: it lowers the placed rank through the hidden rating; RANK_PROTECTION.placementLoss at even, less against a stronger
 *     player, so losing placements to a strong partner can't be farmed). 50 v 50: a result is the average of one pair per opponent, so the banned
 *     player cost each player behind them one pair: ceil(the result's lost points ÷ its opponents), never to the banned player's own
 *     party, nor to an account that shared a device with them then (never measured against them). Each row is one player, one match and one banned player, paid once, so two banned players
 *     in one match each give back their own share, and a second ban decision or a retry pays nothing more. Not to a banned opponent,
 *     nor, in 1 v 1, for a game they played while in the silent pool after their row's record was taken (a 1 v 1 release puts their 1 v 1
 *     rank back to that record, and a ban means they're a cheater too; a game before it is paid: the delta 3 review's R1). 50 v 50 pays
 *     a player pooled then as anyone (the #1139 delta review): no release puts crowd rank points back (a pooled player's crowd results
 *     move their points as anyone's). The crowd's release is one look, which frees few part-time engine users (87 and 91 in 1,000 in
 *     the sim; a look after every match freed 465 and 554), so most stay pooled, unbanned, until a person decides, as do players
 *     pooled from a review. Most of a pool match's victims are such engine users, and `honest` pays them too, as a banned player's
 *     pool-match victims: harmless while pooled players stay off the leaderboards and a later ban holds their results (the #1139
 *     delta 2 review). Their hidden rating, record and placements stay as played. A pooled player
 *     paid for an earlier 1 v 1 game keeps it through a release (the pool's saved rank gains it too). A row waits while its player has
 *     no rank in that mode yet (still in placements).
 *   - **The notice:** the player's next visit, once (`pointsBackNotice`, with the profile; `pointsBackSeen`).
 * PAUSE_POINTS_BACK rests the paying (index.ts, admin.ts).
 */
import { CROWD_SHARED_DEVICE, GLICKO_Q, RANK_PROTECTION, RANKED_1V1 } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import { isPaused } from "./kill-switches.ts";

// (Nothing of accounts.ts at run time, so its profile can read the notice here without a cycle, as ranked-schema.ts.)
const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });
/** A deleted account in its games (accounts.ts DELETED_ID). */
const DELETED_ID = "deleted";
const HOUR = 3_600_000;

/** A mode with rank points, as rank_protection stores it (the same names as ranked_modes and ranked_conduct). */
export type PointsMode = "1v1" | "crowd" | "squads";

/**
 * SQL: the 1 v 1 opponent `opp` was in the silent pool when the game ending at `at` was played, with their record already saved (after
 * MAX(since, snap_at), the bound closePool undoes from), or a release undid it: a 1 v 1 release puts that game back itself. A game
 * between `since` and a later `snap_at` (a row adopted from before Dec 2, or a guest's row carried into an account at sign-in) is one no
 * release gives back, so a ban pays it as any (the delta 3 review's R1). 1 v 1 only: no release puts 50 v 50 rank points back.
 */
const pooledThen = (opp: string, at: string, game: string) =>
  `(EXISTS (SELECT 1 FROM anticheat_pool p WHERE p.user_id = ${opp} AND MAX(p.since, COALESCE(p.snap_at, p.since)) < ${at})
    OR EXISTS (SELECT 1 FROM anticheat_events e WHERE e.user_id = ${opp} AND e.kind = 'undone' AND e.game = ${game}))`;
/** SQL: `who` is an account now and not banned. */
const honest = (who: string) =>
  `EXISTS (SELECT 1 FROM users WHERE id = ${who}) AND NOT EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id = ${who} AND c.status = 'banned')`;

/**
 * SQL: the 50 v 50 result `r` is an account's that shared a device with `who` when it was played (CROWD_SHARED_DEVICE, `days` in ms; mode-ranks.ts
 * sharedDeviceAccounts), so the two weren't measured against each other. Only a result from since that rule (`rp_stayed`, kept from the
 * same day): before it they were.
 */
const sharedThen = (r: string, who: string, days: string) =>
  `(${r}.rp_stayed IS NOT NULL AND EXISTS (SELECT 1 FROM fairplay_devices x JOIN fairplay_devices y ON y.device = x.device
     WHERE x.user_id = ${who} AND y.user_id = ${r}.user_id AND MAX(x.first_seen, y.first_seen) <= ${r}.played_at AND MIN(x.last_seen, y.last_seen) > ${r}.played_at - ${days}))`;

/**
 * The statements that list what a banned player's opponents lost to them (INSERT OR IGNORE: a row already listed stays as it is), for
 * the ban's own write and the schedule's re-listing. 1 v 1: each game where the other side's stored points are below 0, or a placement
 * game they lost (no points, fewer than RANKED_1V1.placements.games before it: `pre`), for core placementBack of its odds; never one the
 * opponent played in the silent pool (`pooledThen`). 50 v 50: each result of the same match (its lobby code, within
 * RANK_PROTECTION.crowdMatchMs of theirs) outside their party, on no device of theirs (`sharedThen`), that finished behind them and moved its player's rank points down: the
 * pair's share, ceil(−rp ÷ opponents), pooled then or not (no release gives crowd points back). A tie in place is left out (half the
 * place part either way: the pair is near even). Not Squads yet: its victims get nothing until this lists Squads (a named follow-up).
 */
export function listOwed(cheater: string, now: number): Stmt[] {
  // (A placement game: core placementBack, 2 × placementLoss × E at most placementLoss, E the loser's expected score from the game's
  // `pre` as core expectedScore has it: 1 ÷ (1 + 10^(−g(their rd) × (mine − theirs) ÷ 400)), g(rd) = 1 ÷ √(1 + 3q²rd² ÷ π²). SQLite's
  // math functions, which D1 has. A row that would give back 0 isn't listed.)
  return [
    stmt(
      `INSERT OR IGNORE INTO rank_protection (user_id, mode, match, cheater, points, listed_at)
       SELECT opp, '1v1', id, ?1, points, ?2 FROM (
         SELECT o.opp, o.id, CASE WHEN o.pts IS NOT NULL THEN -o.pts
           ELSE MIN(?3, CAST(round(2.0 * ?3 * (1.0 / (1 + pow(10.0, (-(1.0 / sqrt(1 + ?5 * o.crd * o.crd)) * (o.mr - o.cr)) / 400.0)))) AS INTEGER)) END AS points
         FROM (
           SELECT id, ended_at, CASE WHEN white_id = ?1 THEN black_id ELSE white_id END AS opp, CASE WHEN white_id = ?1 THEN black_points ELSE white_points END AS pts,
             CASE WHEN white_id = ?1 THEN result = '1-0' ELSE result = '0-1' END AS lost, json_extract(pre, CASE WHEN white_id = ?1 THEN '$.b.g' ELSE '$.w.g' END) AS g,
             json_extract(pre, CASE WHEN white_id = ?1 THEN '$.b.r' ELSE '$.w.r' END) AS mr, json_extract(pre, CASE WHEN white_id = ?1 THEN '$.w.r' ELSE '$.b.r' END) AS cr,
             json_extract(pre, CASE WHEN white_id = ?1 THEN '$.w.rd' ELSE '$.b.rd' END) AS crd
           FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND white_id != black_id AND event IS NULL AND unrated IS NULL
         ) o
         WHERE (o.pts < 0 OR (o.pts IS NULL AND o.lost AND o.g < ?4)) AND o.opp != ?1 AND o.opp != '${DELETED_ID}' AND ${honest("o.opp")} AND NOT ${pooledThen("o.opp", "o.ended_at", "o.id")}
       ) WHERE points > 0`,
      cheater,
      now,
      RANK_PROTECTION.placementLoss,
      RANKED_1V1.placements.games,
      (3 * GLICKO_Q * GLICKO_Q) / (Math.PI * Math.PI),
    ),
    stmt(
      `INSERT OR IGNORE INTO rank_protection (user_id, mode, match, cheater, points, listed_at)
       SELECT r.user_id, 'crowd', r.lobby || ':' || r.played_at, ?1, (r.rp_opponents - r.rp - 1) / r.rp_opponents, ?2
       FROM results c JOIN results r ON r.lobby = c.lobby AND r.rp IS NOT NULL AND r.played_at BETWEEN c.played_at - ?3 AND c.played_at + ?3
       WHERE c.user_id = ?1 AND c.mode = 'crowd' AND c.online = 1 AND c.lobby IS NOT NULL
         AND r.mode = 'crowd' AND r.online = 1 AND r.user_id != ?1 AND r.rp < 0 AND r.rp_opponents > 0 AND r.placement > c.placement
         AND (c.rp_party IS NULL OR r.rp_party IS NOT c.rp_party) AND NOT ${sharedThen("r", "?1", "?4")}
         AND ${honest("r.user_id")}`,
      cheater,
      now,
      RANK_PROTECTION.crowdMatchMs,
      CROWD_SHARED_DEVICE.days * 24 * HOUR,
    ),
  ];
}

/** The statement that forgets what a player's ban listed and hasn't paid yet (the ban lifted, or a kept case decided their way). */
export const forgetOwed = (cheater: string): Stmt => stmt("DELETE FROM rank_protection WHERE cheater = ? AND paid_at IS NULL", cheater);

/**
 * Lists again what every ban a person decided in the last RANK_PROTECTION.relistHours owes (the schedule, before paying): a 1 v 1 game
 * whose record was retried past the ban, or a 50 v 50 result written later, is listed then. INSERT OR IGNORE: nothing listed or paid
 * before changes. At most RANK_PROTECTION.relistMax bans a run, the newest first, in one batch. Answers how many bans were read.
 */
export async function relistRecentBans(sql: Sql, now: number): Promise<number> {
  const since = now - RANK_PROTECTION.relistHours * HOUR;
  const bans = await sql.all<{ user_id: string }>(
    "SELECT user_id FROM fairplay_cases WHERE status = 'banned' AND updated_at > ?1 AND decided_at > ?1 AND decided_by LIKE 'admin:%' ORDER BY decided_at DESC LIMIT ?2",
    since,
    RANK_PROTECTION.relistMax,
  );
  if (bans.length) await sql.batch(bans.flatMap((b) => listOwed(b.user_id, now)));
  return bans.length;
}

/** SQL: the ladder table and row for a mode's rank. */
const ladderOf = (mode: PointsMode): { table: string; where: string } =>
  mode === "1v1" ? { table: "ranked_1v1", where: "user_id = ?" } : { table: "ranked_modes", where: `user_id = ? AND mode = '${mode}'` };

/** SQL: the row `p`'s player has a rank in its mode now (placed), so there's a ladder to give the points to. */
const HAS_LADDER = `(CASE WHEN p.mode = '1v1' THEN EXISTS (SELECT 1 FROM ranked_1v1 l WHERE l.user_id = p.user_id AND l.ladder IS NOT NULL)
  ELSE EXISTS (SELECT 1 FROM ranked_modes m WHERE m.user_id = p.user_id AND m.mode = p.mode AND m.ladder IS NOT NULL) END)`;

/** One row owed: the player, the mode, the match, the banned player, the points. */
interface Owed {
  user_id: string;
  mode: PointsMode;
  match: string;
  cheater: string;
  points: number;
}

/**
 * One give-back's statements, each guarded on its own (so many go in one batch): the row marked paid by this try (its `nonce`; its points
 * 0 if the player has no ladder to give them to), then, only with that, the ladder up by the points (the peak too, if it passes it) and,
 * for 1 v 1, the rank the silent pool saved for them if they're pooled now (a release puts that back: it keeps the points). A row paid
 * before changes nothing.
 */
function payStatements(r: Owed, now: number, nonce: string): Stmt[] {
  const { table, where } = ladderOf(r.mode);
  const key = "user_id = ? AND mode = ? AND match = ? AND cheater = ?";
  const mine = `EXISTS (SELECT 1 FROM rank_protection WHERE ${key} AND nonce = ? AND points > 0)`;
  const k = [r.user_id, r.mode, r.match, r.cheater] as const;
  const out = [
    stmt(
      `UPDATE rank_protection SET paid_at = ?, nonce = ?, points = CASE WHEN EXISTS (SELECT 1 FROM ${table} WHERE ${where} AND ladder IS NOT NULL) THEN points ELSE 0 END
       WHERE ${key} AND paid_at IS NULL`,
      now,
      nonce,
      r.user_id,
      ...k,
    ),
    stmt(`UPDATE ${table} SET ladder = ladder + ?, peak = MAX(COALESCE(peak, ladder), ladder + ?) WHERE ${where} AND ladder IS NOT NULL AND ${mine}`, r.points, r.points, r.user_id, ...k, nonce),
  ];
  if (r.mode === "1v1")
    out.push(
      stmt(
        `UPDATE anticheat_pool SET snap = json_set(snap, '$.ladder', json_extract(snap, '$.ladder') + ?,
           '$.peak', MAX(COALESCE(json_extract(snap, '$.peak'), json_extract(snap, '$.ladder')), json_extract(snap, '$.ladder') + ?))
         WHERE user_id = ? AND snap IS NOT NULL AND json_extract(snap, '$.ladder') IS NOT NULL AND ${mine}`,
        r.points,
        r.points,
        r.user_id,
        ...k,
        nonce,
      ),
    );
  return out;
}

/** Pays `rows` in one batch under one nonce and reads back, in one read, what this try paid. */
async function payTogether(sql: Sql, rows: readonly Owed[], now: number): Promise<{ paid: number; points: number }> {
  const nonce = crypto.randomUUID();
  await sql.batch(rows.flatMap((r) => payStatements(r, now, nonce)));
  const users = [...new Set(rows.map((r) => r.user_id))];
  const got = await sql.first<{ n: number; points: number | null }>(
    `SELECT COUNT(*) AS n, SUM(points) AS points FROM rank_protection WHERE user_id IN (${users.map(() => "?").join(", ")}) AND nonce = ? AND points > 0`,
    ...users,
    nonce,
  );
  return { paid: got?.n ?? 0, points: got?.points ?? 0 };
}

/**
 * Pays what's owed for every ban that stands (the banned player's case still `banned`), oldest first, at most RANK_PROTECTION.payBatch
 * give-backs a run, RANK_PROTECTION.payChunk to a batch (each statement guards itself: a row another run paid meanwhile changes nothing).
 * A batch that fails is tried a row at a time, so one row can't hold the rest; what still fails waits for the next run. Rows whose player
 * has no rank in the mode yet wait (HAS_LADDER). Answers how many were paid and how many points. The caller checks PAUSE_POINTS_BACK.
 */
export async function payPointsBack(sql: Sql, now: number, limit: number = RANK_PROTECTION.payBatch): Promise<{ paid: number; points: number; failed: number }> {
  const due = await sql.all<Owed>(
    `SELECT p.user_id, p.mode, p.match, p.cheater, p.points FROM rank_protection p JOIN fairplay_cases c ON c.user_id = p.cheater AND c.status = 'banned'
     WHERE p.paid_at IS NULL AND ${HAS_LADDER} ORDER BY p.listed_at, p.user_id LIMIT ?`,
    limit,
  );
  const out = { paid: 0, points: 0, failed: 0 };
  const add = (r: { paid: number; points: number }) => ((out.paid += r.paid), (out.points += r.points));
  for (let i = 0; i < due.length; i += RANK_PROTECTION.payChunk) {
    const chunk = due.slice(i, i + RANK_PROTECTION.payChunk);
    try {
      add(await payTogether(sql, chunk, now));
    } catch (e) {
      console.log(`rank protection: a batch of ${chunk.length} failed (${String(e)}); paying them one at a time`);
      for (const r of chunk)
        try {
          add(await payTogether(sql, [r], now));
        } catch (e2) {
          out.failed++;
          console.log(`rank protection: paying ${r.user_id} for ${r.mode} ${r.match} failed (${String(e2)}); the next run tries again`);
        }
    }
  }
  return out;
}

/**
 * Pays what's owed now unless PAUSE_POINTS_BACK rests it (a person's ban on the review page; the 15-minute schedule, which first lists
 * again what the last day's bans owe: `relist`). Never throws: what isn't listed or paid now waits for the next run.
 */
export async function payPointsBackNow(sql: Sql, env: object, now: number, opts: { relist?: boolean } = {}): Promise<void> {
  if (opts.relist) await relistRecentBans(sql, now).catch((e: unknown) => console.log(`rank protection: listing again failed (${String(e)}); the next run tries again`));
  if (isPaused(env, "points-back", now)) return;
  const r = await payPointsBack(sql, now).catch((e: unknown) => (console.log(`rank protection: the run failed (${String(e)}); the next one tries again`), null));
  if (r?.paid) console.log(`rank protection: ${r.points} points given back in ${r.paid} matches`);
}

/** What a player was given back and hasn't been told yet: the points by mode (1 v 1 first), and the newest give-back's time. */
export interface PointsBackNotice {
  modes: { mode: PointsMode; points: number }[];
  /** The newest give-back shown (POST /api/me/points-back marks up to it, so one paid meanwhile still shows next time). */
  upTo: number;
}

const ORDER: Record<PointsMode, number> = { "1v1": 0, crowd: 1, squads: 2 };

/** The player's notice, or null: their give-backs paid and not yet shown, summed by mode. */
export async function pointsBackNotice(sql: Sql, userId: string): Promise<PointsBackNotice | null> {
  const rows = await sql.all<{ mode: PointsMode; points: number; up_to: number }>(
    "SELECT mode, SUM(points) AS points, MAX(paid_at) AS up_to FROM rank_protection WHERE user_id = ? AND paid_at IS NOT NULL AND seen_at IS NULL AND points > 0 GROUP BY mode",
    userId,
  );
  if (!rows.length) return null;
  return { modes: rows.map((r) => ({ mode: r.mode, points: r.points })).sort((a, b) => ORDER[a.mode] - ORDER[b.mode]), upTo: Math.max(...rows.map((r) => r.up_to)) };
}

/** The player read their notice (its OK): every give-back paid by `upTo` is shown. */
export async function pointsBackSeen(sql: Sql, userId: string, upTo: number, now: number): Promise<void> {
  await sql.run("UPDATE rank_protection SET seen_at = ? WHERE user_id = ? AND paid_at IS NOT NULL AND paid_at <= ? AND seen_at IS NULL", now, userId, upTo);
}

/** A case's points back, for its page on /admin/fairplay: what's been given back and to how many players, and what waits. */
export async function pointsBackOf(sql: Sql, cheater: string): Promise<{ points: number; players: number; matches: number; waiting: number }> {
  const r = await sql.first<{ points: number | null; players: number; matches: number; waiting: number | null }>(
    `SELECT SUM(CASE WHEN paid_at IS NOT NULL THEN points ELSE 0 END) AS points, COUNT(DISTINCT CASE WHEN paid_at IS NOT NULL AND points > 0 THEN user_id END) AS players,
       SUM(CASE WHEN paid_at IS NOT NULL AND points > 0 THEN 1 ELSE 0 END) AS matches, SUM(CASE WHEN paid_at IS NULL THEN points ELSE 0 END) AS waiting
     FROM rank_protection WHERE cheater = ?`,
    cheater,
  );
  return { points: r?.points ?? 0, players: r?.players ?? 0, matches: r?.matches ?? 0, waiting: r?.waiting ?? 0 };
}

/** The player's give-backs for their download: when, which mode, how many points (never the match or who it was). */
export const pointsBackDownload = (sql: Sql, userId: string) =>
  sql.all<{ at: number; mode: PointsMode; points: number }>(
    "SELECT paid_at AS at, mode, points FROM rank_protection WHERE user_id = ? AND paid_at IS NOT NULL AND points > 0 ORDER BY paid_at, mode, match",
    userId,
  );

/**
 * Deleting an account (account-data.ts, before the ranked games and results lose its name): its own give-backs go. If fair play keeps
 * its case (banned, in review or pooled), what its opponents lost to it is listed first, paid if a person bans it; otherwise what it
 * owed and wasn't paid goes, and the give-backs paid already stop naming it.
 */
export function pointsBackErase(userId: string, keepCase: boolean, now: number): Stmt[] {
  return [
    ...(keepCase ? listOwed(userId, now) : [forgetOwed(userId), stmt("UPDATE rank_protection SET cheater = NULL WHERE cheater = ?", userId)]),
    stmt("DELETE FROM rank_protection WHERE user_id = ?", userId),
  ];
}
