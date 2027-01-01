/**
 * The full file (Eric, Jan 1, 2027: "If someone gets reported twice, maybe they go through a deeper [check]"; docs/areas/fairplay.md, "The
 * full file"): every stored game of one player, in every mode, read by every Reader (packages/anticheat full-file.ts), and kept for the case
 * page. Asked for when two different people report them for cheating (each within the limits of FAIRPLAY.reports), when their case reaches
 * review or the pool, when their 1 v 1 games reach watch (2.7 of 1,000 real clean players do over 30 games: reports/anticheat-real.md), or by
 * an admin's button. Never for a crowd watch: one match opens it, and about a fifth of honest people have one. The files are built by the 15-minute schedule, a few a run.
 *
 * Logged only: it writes its own table and nothing else, and no level, case, queue or result reads it
 * (packages/server/test/fairplay-file.test.ts holds it to that). So it asks for no deep reads of its own, which would feed the live levels:
 * it adds those a report's place, a watch or the page's own button already asked for, and is built again as they come in.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { fullFile, type CrowdGame, type FairMove, type FairSummary, type FullFile, type PlayerGames } from "@chessroyale/anticheat";
import type { Sql } from "./accounts.ts";
import { REPORT_COUNTS } from "./fairplay.ts";
import { duelInputs } from "./fairplay-duel.ts";
import { signedInSql } from "./signed-in.ts";

const DAY = 86_400_000;
const F = FAIRPLAY.file;
/** A file is kept while its player's case is at one of these. */
const OPEN = "('watch', 'review', 'pool')";

/** A player's file as stored. */
export interface StoredFile {
  why: string;
  askedAt: number;
  /** The last try to build it. Null: waiting for the schedule. */
  triedAt: number | null;
  /** When `file` was built: later than that, a try failed. */
  builtAt: number | null;
  file: FullFile | null;
}

const parse = <T>(s: string | null): T | null => {
  try {
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
};

/** A player's file, or null for none. */
export async function fileOf(sql: Sql, userId: string): Promise<StoredFile | null> {
  const r = await sql.first<{ why: string; asked_at: number; built_at: number | null; file: string | null }>("SELECT why, asked_at, built_at, file FROM fairplay_files WHERE user_id = ?", userId);
  const file = r && parse<FullFile & { builtAt: number }>(r.file);
  return r && { why: r.why, askedAt: r.asked_at, triedAt: r.built_at, builtAt: file?.builtAt ?? null, file };
}

const ASKED = "ON CONFLICT (user_id) DO UPDATE SET why = excluded.why, asked_at = excluded.asked_at";

/** SQL over the reports row `k`: its reporter shares a device with another signed-in reporter of the same player, whose id comes first: one person, counted once. */
const SAME_PERSON = `EXISTS (SELECT 1 FROM fairplay_devices da JOIN fairplay_devices db ON db.device = da.device AND db.user_id < da.user_id
      JOIN reports r2 ON r2.reporter = db.user_id AND r2.target = k.target AND r2.reason = 'Cheating' AND r2.at > ?2
      JOIN users u ON u.id = db.user_id AND ${signedInSql("u.")} WHERE da.user_id = k.reporter)`;

/**
 * Asks for the files that are due: a player sent to review or the pool since their last file was asked for; one whose 1 v 1 games are at
 * watch (again after `againDays` there); and one reported for cheating by FAIRPLAY.file.reporters different people since then, at most once
 * in `reports.placeDays`. Never a resident.
 */
async function askFiles(sql: Sql, now: number): Promise<void> {
  await sql.run(
    `INSERT INTO fairplay_files (user_id, why, asked_at)
     SELECT c.user_id, 'their case is at ' || c.status, ?1 FROM fairplay_cases c JOIN users u ON u.id = c.user_id AND u.resident IS NOT 1 LEFT JOIN fairplay_files f ON f.user_id = c.user_id
     WHERE c.status IN ('review', 'pool') AND (f.user_id IS NULL OR EXISTS (SELECT 1 FROM fairplay_log l WHERE l.user_id = c.user_id AND l.at > f.asked_at AND l.action IN ('review', 'pool')))
     ORDER BY c.updated_at DESC LIMIT 20 ${ASKED}`,
    now,
  );
  await sql.run(
    `INSERT INTO fairplay_files (user_id, why, asked_at)
     SELECT d.user_id, 'their 1 v 1 games are at ' || d.level, ?1 FROM fairplay_duel d JOIN users u ON u.id = d.user_id AND u.resident IS NOT 1
       LEFT JOIN fairplay_cases c ON c.user_id = d.user_id LEFT JOIN fairplay_files f ON f.user_id = d.user_id
     WHERE COALESCE(c.status, '') <> 'banned' AND d.at > COALESCE(c.decided_at, 0) AND (f.user_id IS NULL OR f.asked_at <= ?2)
     ORDER BY d.at DESC LIMIT 20 ${ASKED}`,
    now,
    now - F.againDays * DAY,
  );
  // (The cheap count first: each report's limits are read only for a player enough people reported.)
  await sql.run(
    `INSERT INTO fairplay_files (user_id, why, asked_at)
     SELECT k.target, 'reported for cheating by ' || COUNT(DISTINCT k.reporter) || ' people', ?1 FROM reports k JOIN users u ON u.id = k.target AND u.resident IS NOT 1 LEFT JOIN fairplay_files f ON f.user_id = k.target
     WHERE k.target IN (SELECT target FROM reports WHERE reason = 'Cheating' AND at > ?2 GROUP BY target HAVING COUNT(DISTINCT reporter) >= ?3)
       AND k.at > ?2 AND k.at > COALESCE(f.asked_at, 0) AND COALESCE(f.asked_at, 0) <= ?4
       AND NOT EXISTS (SELECT 1 FROM fairplay_cases b WHERE b.user_id = k.target AND b.status = 'banned')
       AND NOT ${SAME_PERSON} AND ${REPORT_COUNTS}
     GROUP BY k.target HAVING COUNT(DISTINCT k.reporter) >= ?3 LIMIT 20 ${ASKED}`,
    now,
    now - F.reportDays * DAY,
    F.reporters,
    now - FAIRPLAY.reports.placeDays * DAY,
  );
}

/** Everything stored of a player's games, as the Readers take it: the newest FAIRPLAY.file.games of each kind. */
export async function gamesOf(sql: Sql, userId: string, now: number): Promise<PlayerGames> {
  const unpriced = { n: 0 };
  const duel = await duelInputs(sql, userId, now, 0, unpriced, F.games, Infinity);
  const open = (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ranked_1v1_games WHERE (white_id = ?1 OR black_id = ?1) AND fair_at IS NULL AND pre IS NOT NULL", userId))?.n ?? 0;
  const rows = await sql.all<{ played_at: number; mode: string; summary: string; moves: string | null; waits: number }>(
    "SELECT played_at, mode, summary, moves, (COALESCE(deep_queued, 0) = 1 AND moves IS NOT NULL) AS waits FROM fairplay_matches WHERE user_id = ? ORDER BY played_at DESC, id DESC LIMIT ?",
    userId,
    F.games,
  );
  const crowd: CrowdGame[] = [];
  for (const r of rows) {
    const summary = parse<FairSummary>(r.summary);
    // (A summary from before the evidence was kept has nothing to add up.)
    if (typeof summary?.evidence !== "number") continue;
    crowd.push({ at: r.played_at, mode: r.mode, summary, moves: parse<FairMove[]>(r.moves), deepWait: !!r.waits });
  }
  return { duel, crowd, duelWaiting: open + unpriced.n };
}

/** Builds the file an account was asked for (fairplay_files has its row; an account gone meanwhile has none, and nothing is written). */
async function buildFile(sql: Sql, userId: string, now: number): Promise<FullFile> {
  const file = fullFile(await gamesOf(sql, userId, now));
  await sql.run("UPDATE fairplay_files SET built_at = ?, waiting = ?, file = ? WHERE user_id = ?", now, file.waiting, JSON.stringify({ ...file, builtAt: now }), userId);
  return file;
}

/** The case page's button: the file asked for and built now. Null for an account that isn't there, and for a resident. */
export async function fileNow(sql: Sql, userId: string, now: number): Promise<FullFile | null> {
  const asked = await sql.first(`INSERT INTO fairplay_files (user_id, why, asked_at) SELECT id, 'an admin asked', ?2 FROM users WHERE id = ?1 AND resident IS NOT 1 ${ASKED} RETURNING user_id`, userId, now);
  return asked ? buildFile(sql, userId, now) : null;
}

/**
 * One scheduled run: the files due are asked for, FAIRPLAY.file.perRun of them built (a new one first, then those something was still coming
 * for), and old ones with no open case deleted. One that fails is passed on to `failed`, its turn over until `againHours` from now.
 */
export async function filesRun(sql: Sql, now: number, failed: (e: Error) => void = console.error): Promise<{ built: number }> {
  await sql.run(`DELETE FROM fairplay_files WHERE asked_at < ? AND user_id NOT IN (SELECT user_id FROM fairplay_cases WHERE status IN ${OPEN})`, now - F.keepDays * DAY);
  await askFiles(sql, now);
  const due = await sql.all<{ user_id: string }>(
    `SELECT user_id FROM fairplay_files WHERE built_at IS NULL OR built_at < asked_at OR (waiting > 0 AND built_at < ? AND asked_at > ?)
     ORDER BY (built_at IS NULL OR built_at < asked_at) DESC, COALESCE(built_at, 0), asked_at LIMIT ?`,
    now - F.againHours * 3_600_000,
    now - F.againDays * DAY,
    F.perRun,
  );
  let built = 0;
  for (const { user_id } of due) {
    try {
      await buildFile(sql, user_id, now);
      built++;
    } catch (e) {
      failed(new Error(`fair play full file: ${user_id}'s failed: ${String(e)}`));
      // (So one that always fails never holds up the others. The file it had keeps its own `builtAt`.)
      await sql.run("UPDATE fairplay_files SET built_at = ?, waiting = 1 WHERE user_id = ?", now, user_id);
    }
  }
  return { built };
}
