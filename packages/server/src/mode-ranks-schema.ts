/**
 * The mode ranks' table (made with the rest of the schema in accounts.ts), each mode's top tiers' place, the profile's read, the
 * download, deleting and a guest's merge: nothing from the server's own files at run time but ranked-schema.ts, so accounts.ts can
 * include it without a cycle (mode-ranks.ts has the write and the join's read). docs/ideas/mode-ranks.md, section 3;
 * docs/areas/ranked.md, "Mode ranks".
 */
import { mayBeTop, modeRankSettings, rankView, type ModeRecord, type ModeSummary, type RankMode, type RankView } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import { LEFT_OUT } from "./ranked-schema.ts";

const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });

export const MODE_RANKS_SCHEMA = [
  // One row per player and mode ("crowd": 50 v 50; "squads" from PR 4) once a match of that mode counted for them (Nov 30, 2026;
  // mode-ranks.ts): the hidden rating (Glicko-1 at the mode's spread: rating, rd), counted matches, 1st places, the ladder (null until
  // the placements are done), the highest ladder reached, when the last counted match ended (never moved back), and which match that
  // was (`last_match`: its lobby code and its result's time: the write's guard, and the results screen's "it counted"). No season
  // column yet (1 v 1 has none either). No backfill: everyone starts at "Placement 0/3".
  `CREATE TABLE IF NOT EXISTS ranked_modes (
    user_id TEXT NOT NULL,
    mode TEXT NOT NULL,
    rating REAL NOT NULL,
    rd REAL NOT NULL,
    games INTEGER NOT NULL,
    wins INTEGER NOT NULL,
    ladder INTEGER,
    peak INTEGER,
    last_at INTEGER,
    last_match TEXT,
    PRIMARY KEY (user_id, mode)
  )`,
  // (Each mode's ladder page and its top tiers' count: read in order from this index, never the table. Only placed players: a ladder
  // exists only once the placements are done, so a change to MODE_RANKS' placements needs no new index.)
  `CREATE INDEX IF NOT EXISTS ranked_modes_board ON ranked_modes (mode, ladder DESC, user_id DESC) WHERE ladder IS NOT NULL`,
];

/** Columns the mode ranks add to tables made before (accounts.ts adds them once). */
export const MODE_RANKS_COLUMNS: { table: string; column: string; type: string }[] = [
  // The rank points a 50 v 50 match moved for its player (Nov 30, 2026; mode-ranks.ts, written in the result's own batch), for the
  // profile's recent rows and the results screen: NULL when none moved (in placements, held by fair play, nobody to compare with, not a
  // ranked match) and on every row from before.
  { table: "results", column: "rp", type: "INTEGER" },
  // A result written before its rank (Dec 2, 2026; the review of #1116's S1): 1 while its mode rank waits to be written (Squads: its XP,
  // coins and row go in at once, its rank once its place can be compared with every other squad's: mode-ranks.ts recordModeRank, which
  // writes `rp` and `ranked` and sets this back to NULL in the rank's own batch). NULL on every other row and every row from before.
  { table: "results", column: "rank_wait", type: "INTEGER" },
  // Rank Protection's share of a 50 v 50 match (Dec 2, the review of #1143, 2; rank-protection.ts): how many opponents the result was
  // measured against (core ModeChange.opponents; null with no rp), and the player's matchmade party in that lobby (null: none), whose
  // members aren't measured against each other.
  { table: "results", column: "rp_opponents", type: "INTEGER" },
  { table: "results", column: "rp_party", type: "TEXT" },
];

/** A stored row of ranked_modes. */
export interface ModeRow {
  rating: number;
  rd: number;
  games: number;
  wins: number;
  ladder: number | null;
  peak: number | null;
  last_at: number | null;
  last_match: string | null;
}

export const modeRecordFromRow = (r: ModeRow): ModeRecord => ({ rating: r.rating, rd: r.rd, games: r.games, wins: r.wins, ladder: r.ladder, peak: r.peak, lastAt: r.last_at });

/**
 * SQL: how many shown ladders of mode ?1 are higher than ?2 (one count on ranked_modes_board, less the few left out: LEFT_OUT, as the
 * 1 v 1 ladder's), and how many there are in all. As ranked-schema.ts's SHOWN_ABOVE_SQL and SHOWN_ALL_SQL.
 */
export const MODE_SHOWN_ABOVE_SQL = `SELECT (SELECT COUNT(*) FROM ranked_modes WHERE mode = ?1 AND ladder > ?2)
  - (SELECT COUNT(*) FROM ranked_modes WHERE mode = ?1 AND ladder > ?2 AND user_id IN ${LEFT_OUT}) AS n`;
export const MODE_SHOWN_ALL_SQL = `SELECT (SELECT COUNT(*) FROM ranked_modes WHERE mode = ?1 AND ladder IS NOT NULL)
  - (SELECT COUNT(*) FROM ranked_modes WHERE mode = ?1 AND ladder IS NOT NULL AND user_id IN ${LEFT_OUT}) AS n`;

/** How many shown ladders of a mode are higher than `ladder` (null: all of them, the ladder's count). */
export async function modeShownAbove(sql: Sql, mode: RankMode, ladder: number | null): Promise<number> {
  return (ladder === null ? await sql.first<{ n: number }>(MODE_SHOWN_ALL_SQL, mode) : await sql.first<{ n: number }>(MODE_SHOWN_ABOVE_SQL, mode, ladder))?.n ?? 0;
}

/** A ladder's place among a mode's shown ladders: 1 + how many are higher (equal ladders share a place). */
export const modePlaceOf = async (sql: Sql, mode: RankMode, ladder: number): Promise<number> => (await modeShownAbove(sql, mode, ladder)) + 1;

/** How long a mode ladder's place among its top ladders is kept in this Worker instance (as ranked-schema.ts TOP_PLACE_MS). */
const TOP_PLACE_MS = 60_000;
const TOP_PLACES_KEPT = 2_000;
const topPlaces = new Map<string, { place: number; at: number }>();

/**
 * Where a ladder stands among its mode's top ladders (the top tiers: top 500 / top 100 of that mode, from RANKED_1V1.topFloor), counted
 * only at the floor or above and kept a minute (as ranked-schema.ts topPlace, per mode).
 */
export async function modeTopPlace(sql: Sql, mode: RankMode, ladder: number | null | undefined, now = Date.now()): Promise<number | null> {
  if (!mayBeTop(ladder, modeRankSettings(mode))) return null;
  const key = `${mode}:${ladder}`;
  const kept = topPlaces.get(key);
  if (kept && now - kept.at < TOP_PLACE_MS) return kept.place;
  const place = await modePlaceOf(sql, mode, ladder);
  topPlaces.delete(key);
  if (topPlaces.size >= TOP_PLACES_KEPT) topPlaces.delete(topPlaces.keys().next().value!);
  topPlaces.set(key, { place, at: now });
  return place;
}

/** Forgets every kept place (tests). */
export const forgetModeTopPlaces = () => topPlaces.clear();

/** A mode record's rank as it shows ("Gold II – 45", "Placement 2/3"), its place among the mode's top ladders counted where it may be in a top tier. */
export async function modeRankOf(sql: Sql, mode: RankMode, row: { games: number; ladder: number | null } | null | undefined, now = Date.now()): Promise<RankView> {
  return rankView(row ? { ...row, place: await modeTopPlace(sql, mode, row.ladder, now) } : row, modeRankSettings(mode));
}

/** What a mode's summary and its leave rules read of a person's row (one read for both on /api/me: the review of #1258, N2). */
export interface ModeRowRead {
  games: number;
  wins: number;
  ladder: number | null;
  peak: number | null;
  last_at: number | null;
}

/** A person's row in a mode, as `ModeRowRead` (null: none yet). */
export const readModeRow = (sql: Sql, userId: string, mode: RankMode): Promise<ModeRowRead | null> =>
  sql.first<ModeRowRead>("SELECT games, wins, ladder, peak, last_at FROM ranked_modes WHERE user_id = ? AND mode = ?", userId, mode);

/** What a profile shows of a player's rank in one mode (core's ModeSummary): the rank, counted matches, 1st places and the peak. */
export async function modeSummary(sql: Sql, userId: string, mode: RankMode, now = Date.now(), read?: Promise<ModeRowRead | null>): Promise<ModeSummary> {
  const row = await (read ?? readModeRow(sql, userId, mode));
  const peak = row && row.ladder !== null ? (row.peak ?? row.ladder) : null;
  const [rank, peakRank] = await Promise.all([modeRankOf(sql, mode, row, now), peak === null ? null : modeRankOf(sql, mode, { games: row!.games, ladder: peak }, now)]);
  return { rank, games: row?.games ?? 0, wins: row?.wins ?? 0, peak: peakRank };
}

/** The account's mode ranks for "Download my data" (their marks for leaving early are in the ranked store's `leaves`, with their mode). */
export async function modeRanksDownload(sql: Sql, userId: string): Promise<unknown> {
  return { ranks: await sql.all("SELECT mode, rating, rd, games, wins, ladder, peak, last_at, last_match FROM ranked_modes WHERE user_id = ? ORDER BY mode", userId) };
}

/** Deleting the account: its mode ranks go (its marks go with ranked.ts rankedErase; its results' rp with the results' own rule). */
export const modeRanksErase = (userId: string): Stmt[] => [stmt("DELETE FROM ranked_modes WHERE user_id = ?", userId)];

/**
 * A guest signing in to an account (accounts.ts, signInWithIdentity's one batch; before ranked-schema.ts rankedMoves, whose last step
 * deletes the guest's marks left over): each of the guest's mode ranks becomes the account's where the account has none in that mode,
 * and its marks for leaving a mode's match early become the account's, each one's place in the last-20 window rebased from the guest's
 * matches of that mode onto the account's (as rankedMoves does for 1 v 1's). Nothing stays under the guest's id.
 */
export function modeMoves(from: string, to: string): Stmt[] {
  const games = (who: string) => `COALESCE((SELECT m.games FROM ranked_modes m WHERE m.user_id = ${who} AND m.mode = ranked_conduct.mode), 0)`;
  return [
    stmt(
      `INSERT OR IGNORE INTO ranked_modes (user_id, mode, rating, rd, games, wins, ladder, peak, last_at, last_match)
       SELECT ?, mode, rating, rd, games, wins, ladder, peak, last_at, last_match FROM ranked_modes WHERE user_id = ?`,
      to,
      from,
    ),
    stmt(
      `UPDATE OR IGNORE ranked_conduct SET user_id = ?1, games = MAX(0, MIN(games - ${games("?2")} + ${games("?1")}, ${games("?1")}))
       WHERE user_id = ?2 AND mode <> '1v1'`,
      to,
      from,
    ),
    stmt("DELETE FROM ranked_modes WHERE user_id = ?", from),
  ];
}
