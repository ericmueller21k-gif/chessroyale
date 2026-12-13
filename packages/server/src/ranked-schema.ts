/**
 * Ranked 1 v 1's tables (made with the rest of the schema in accounts.ts), a guest's merge and the profile's read:
 * nothing from the server's own files at run time, so accounts.ts can include it without a cycle (ranked.ts has the
 * rest).
 */
import { LEAVES, RANKED_1V1, TEST_LADDER, leaveStanding, mayBeTop, rankView, type LeaveMark, type LeaveMode, type RankView, type RankedLeaves, type RankedRecentGame, type RankedSummary } from "@chessroyale/core";
import { NO_ADMINS, looksOf, type AdminCheck } from "./locker.ts";

/** A deleted account in its games (accounts.ts DELETED_ID; written here so this file needs nothing of accounts.ts at run time). */
const DELETED = "deleted";
import type { Sql, Stmt } from "./accounts.ts";

const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });

export const RANKED_SCHEMA = [
  // One row per player who has played a ranked 1 v 1 game: the hidden rating (Glicko-1: rating, rd), the record, and
  // the ladder (null until the placements are done). `last_game`: the game that last changed it. `coin_day`,
  // `coin_games`: ranked's old daily coin cap (the UTC day of their last paying game, how many paid that day), kept as they were and
  // no longer read or moved since Nov 25 (a ranked game pays PLAY_COINS with its XP: docs/decisions/2026-11-25-play-coins.md). `peak`: the
  // highest ladder reached (kept from Oct 28, 2026; it started at the ladder then), `streak`: the current run of wins.
  `CREATE TABLE IF NOT EXISTS ranked_1v1 (
    user_id TEXT PRIMARY KEY,
    rating REAL NOT NULL,
    rd REAL NOT NULL,
    games INTEGER NOT NULL,
    wins INTEGER NOT NULL,
    losses INTEGER NOT NULL,
    draws INTEGER NOT NULL,
    ladder INTEGER,
    last_game TEXT,
    last_at INTEGER,
    coin_day INTEGER,
    coin_games INTEGER NOT NULL DEFAULT 0,
    peak INTEGER,
    streak INTEGER NOT NULL DEFAULT 0
  )`,
  // Each ranked game (never an aborted one): its moves (UCI) and each move's thinking time (ms), kept
  // RANKED_1V1.gamesKeepDays (longer only while a player in it has a fair-play case open, or an appeal of a ban); then the row is slimmed
  // and kept with the account (ranked.ts purgeDuelGames: who, when, the result, the points; Rank Protection's any age). `checked`: fair play's
  // checks of each side's moves, by side (fairplay-duel.ts; its other columns: RANKED_COLUMNS). `nonce`: the recording that wrote it (a game is recorded once).
  // `white_points`, `black_points`: the rank points it moved for each side (null in placements, for a side fair play held,
  // and for games recorded before Oct 28, 2026).
  `CREATE TABLE IF NOT EXISTS ranked_1v1_games (
    id TEXT PRIMARY KEY,
    white_id TEXT NOT NULL,
    black_id TEXT NOT NULL,
    control TEXT NOT NULL,
    result TEXT NOT NULL,
    reason TEXT NOT NULL,
    moves TEXT NOT NULL,
    times TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    ended_at INTEGER NOT NULL,
    checked TEXT,
    nonce TEXT NOT NULL,
    white_points INTEGER,
    black_points INTEGER
  )`,
  // Leaving ranked games early (L1, Nov 9: ranked.ts recordDodges and recordDuel; core's LEAVES): one row per mark, a dodge
  // (before both first moves) or a leave (after), keyed by player and game so a game marks a player once. `games`: the player's
  // ranked games by then (a leave's includes its own), for the last-20 window; `rp`: the rank points it cost; `nonce`: the
  // recording that wrote it. Kept LEAVES.keepDays (the cron's purgeConduct).
  `CREATE TABLE IF NOT EXISTS ranked_conduct (
    user_id TEXT NOT NULL,
    match_id TEXT NOT NULL,
    at INTEGER NOT NULL,
    mode TEXT NOT NULL,
    kind TEXT NOT NULL,
    games INTEGER NOT NULL,
    rp INTEGER NOT NULL DEFAULT 0,
    nonce TEXT NOT NULL,
    PRIMARY KEY (user_id, match_id)
  )`,
  `CREATE INDEX IF NOT EXISTS ranked_conduct_user ON ranked_conduct (user_id, at)`,
  `CREATE INDEX IF NOT EXISTS ranked_conduct_at ON ranked_conduct (at)`,
  // (The top tiers' place, topPlace below: the ladders above one counted from this index, never the table. Oct 28, 2026.)
  `CREATE INDEX IF NOT EXISTS ranked_1v1_ladder ON ranked_1v1 (ladder)`,
  // (The season ladder's list, ladder.ts: its rows read in order from the top, LADDER.size of them, and its count, from this index
  // alone. Only players past placements. Nov 25, 2026. A change to RANKED_1V1.placements.games needs a new name here: IF NOT EXISTS
  // keeps the old index, whose WHERE the new queries would no longer match.)
  `CREATE INDEX IF NOT EXISTS ranked_1v1_board ON ranked_1v1 (ladder DESC, user_id DESC) WHERE games >= ${RANKED_1V1.placements.games}`,
  `CREATE INDEX IF NOT EXISTS ranked_1v1_games_white ON ranked_1v1_games (white_id, ended_at)`,
  `CREATE INDEX IF NOT EXISTS ranked_1v1_games_black ON ranked_1v1_games (black_id, ended_at)`,
  `CREATE INDEX IF NOT EXISTS ranked_1v1_games_ended ON ranked_1v1_games (ended_at)`,
  // (The 30-day slimming reads only the games it hasn't slimmed yet: ranked.ts purgeDuelGames; Dec 2, the review of #1143, 1.)
  `CREATE INDEX IF NOT EXISTS ranked_1v1_games_full ON ranked_1v1_games (ended_at) WHERE moves != ''`,
];

/** Columns added after the table first shipped on a test server (accounts.ts adds them to a table made before). */
export const RANKED_COLUMNS: { table: string; column: string; type: string; then?: string[] }[] = [
  // Ranked's old daily coin cap (Oct 16, 2026), no longer read or moved since Nov 25 (play coins: PLAY_COINS); kept, no destructive
  // migration.
  { table: "ranked_1v1", column: "coin_day", type: "INTEGER" },
  { table: "ranked_1v1", column: "coin_games", type: "INTEGER NOT NULL DEFAULT 0" },
  // The public profile's numbers (Oct 28, 2026), kept from then on: the peak starts at each player's ladder then; the
  // streak at 0; older games have no points.
  { table: "ranked_1v1", column: "peak", type: "INTEGER", then: ["UPDATE ranked_1v1 SET peak = ladder WHERE peak IS NULL"] },
  { table: "ranked_1v1", column: "streak", type: "INTEGER NOT NULL DEFAULT 0" },
  { table: "ranked_1v1_games", column: "white_points", type: "INTEGER" },
  { table: "ranked_1v1_games", column: "black_points", type: "INTEGER" },
  // Fair play's 1 v 1 checks (Dec 1, 2026; fairplay-duel.ts): each side's hidden rating, deviation and games before the game (`pre`,
  // JSON; null for games from before); the devices' numbers until the game's check settles (`judged`, then null); when it settled
  // (`fair_at`); whether a side waits for the deep check (our residents' host since Dec 1, simplified; the engine server before) and at
  // which tier (`server_wait`: 0 not waiting, else the most urgent side's tier + 1, read in that order: the review of #1120, S3). Each
  // index reads only the few rows waiting.
  { table: "ranked_1v1_games", column: "pre", type: "TEXT" },
  { table: "ranked_1v1_games", column: "judged", type: "TEXT" },
  { table: "ranked_1v1_games", column: "fair_at", type: "INTEGER" },
  {
    table: "ranked_1v1_games",
    column: "server_wait",
    type: "INTEGER NOT NULL DEFAULT 0",
    then: [
      "CREATE INDEX IF NOT EXISTS ranked_1v1_games_settle ON ranked_1v1_games (ended_at) WHERE fair_at IS NULL AND pre IS NOT NULL",
      "CREATE INDEX IF NOT EXISTS ranked_1v1_games_wait ON ranked_1v1_games (server_wait, ended_at DESC) WHERE server_wait > 0",
    ],
  },
  // The human-move check (v2): a side waits for our residents' program to price its moves (`human_wait`: 0 not waiting; 1 a side's own
  // prices, 3 only what the program failed on: read in that order, the oldest first in each; the v2 review's S3, S4. 2, the look-back's,
  // is no longer used: Dec 1, simplified).
  {
    table: "ranked_1v1_games",
    column: "human_wait",
    type: "INTEGER NOT NULL DEFAULT 0",
    then: ["CREATE INDEX IF NOT EXISTS ranked_1v1_games_pricing ON ranked_1v1_games (human_wait, ended_at) WHERE human_wait > 0"],
  },
  // Page switches (Dec 1, fair play's case page only, never scored): each mover's own count of times their page was switched away from
  // during their move, by ply, comma-separated (null when there were none, and for games from before).
  { table: "ranked_1v1_games", column: "away", type: "TEXT" },
  // The same two accounts past RANKED_1V1.pair's daily games (Dec 3; ranked.ts recordDuel): 1, an unranked game kept for fair play, which
  // moved nothing of either rank (null otherwise). Rank Protection, the pool's undo, the profile's recent games and the pair's own count
  // leave it out.
  { table: "ranked_1v1_games", column: "unrated", type: "INTEGER" },
  // A test-ladder game (Dec 12; test-ladder.ts): 1, an admin's game against the server's bot (TEST_LADDER.botId in its other seat), which
  // moved only the admin's rank. Written with no `pre` and settled (`fair_at`), so no fair-play check reads it. NULL otherwise.
  { table: "ranked_1v1_games", column: "test_ladder", type: "INTEGER" },
];

/**
 * SQL: the accounts no ranking shows (a list of ids): banned players, players under fair-play review (fairplay.ts's eligibleForRanked:
 * "not while they're in review or banned"; the director's call, Nov 25), fair play's engine pool (NOT_POOLED), test accounts
 * (test-accounts.ts), closed accounts (payments PR 9; seen as deleted ones, Dec 2: docs/decisions/2026-12-02-closed-accounts.md) and an
 * admin's account while its test ladder is on (Dec 12, test-ladder.ts: a climb against the server's bot).
 * Read from their own few rows (fairplay_cases' status, users_test, users_closed, users_test_ladder), never a scan. The season ladder (ladder.ts) and
 * the top tiers' place (topPlace) both leave out exactly these, so a place on the ladder and the tier it gives always agree. A left-out
 * player still sees their own place, and the ladder, as ever (ladder.ts ladderFor). Residents (programs on accounts, residents.ts) are on
 * the ladder and count toward the top tiers' places like anyone (Dec 3, #1195's delta review M1: a resident missing from a board that
 * covers its rank told fair play's silent pool to a pooled player). The Handbook and the terms say the queue includes computer practice
 * players we run, which appear on the ladder. The cost: a program can hold a person's place (docs/decisions/2026-12-03-residents-on-ladder.md).
 */
// (Never a NULL in it: a TEXT primary key may hold one in SQLite, and one NULL would make every `NOT IN` unknown, the ladder empty.)
export const LEFT_OUT = `(SELECT user_id FROM fairplay_cases WHERE status IN ('banned', 'review', 'pool') AND user_id IS NOT NULL UNION ALL SELECT id FROM users WHERE test = 1 AND id IS NOT NULL UNION ALL SELECT id FROM users WHERE closed_at IS NOT NULL AND id IS NOT NULL UNION ALL SELECT id FROM users WHERE test_ladder = 1 AND id IS NOT NULL)`;

/** SQL: how many shown ladders there are (no bound values): every ladder (placements done), less the few left out (LEFT_OUT's). */
export const SHOWN_ALL_SQL = `SELECT (SELECT COUNT(*) FROM ranked_1v1 WHERE ladder IS NOT NULL)
  - (SELECT COUNT(*) FROM ranked_1v1 WHERE ladder IS NOT NULL AND user_id IN ${LEFT_OUT}) AS n`;
/** SQL: how many shown ladders are higher than ?1. */
export const SHOWN_ABOVE_SQL = `SELECT (SELECT COUNT(*) FROM ranked_1v1 WHERE ladder > ?1) - (SELECT COUNT(*) FROM ranked_1v1 WHERE ladder > ?1 AND user_id IN ${LEFT_OUT}) AS n`;

/**
 * How many shown ladders are higher than `ladder` (null: all of them, the season ladder's count). One count on the ladder's index
 * (ranked_1v1_ladder: its entries, never the table), less the few left-out ladders among them (LEFT_OUT).
 */
export async function shownAbove(sql: Sql, ladder: number | null): Promise<number> {
  return (ladder === null ? await sql.first<{ n: number }>(SHOWN_ALL_SQL) : await sql.first<{ n: number }>(SHOWN_ABOVE_SQL, ladder))?.n ?? 0;
}

/** A ladder's place among the shown ladders: 1 + how many are higher (equal ladders share a place). The season ladder's and the top tiers'. */
export const placeOf = async (sql: Sql, ladder: number): Promise<number> => (await shownAbove(sql, ladder)) + 1;

/** How long a ladder's place among the top ladders is kept (in this Worker instance) before it's counted again. */
export const TOP_PLACE_MS = 60_000;
/** At most this many ladders' places kept at once (the oldest go first). */
const TOP_PLACES_KEPT = 2_000;
const topPlaces = new Map<number, { place: number; at: number }>();

/**
 * Where a ladder stands among the top ladders (Pearlescent, Transcendent: RANKED_1V1.topTiers): 1 + how many ladders
 * are higher. Equal ladders share a place (the same ladder is always the same tier). Asked only at
 * RANKED_1V1.topFloor or above (null below: no top tier there), as one count on the ladder's index (ranked_1v1_ladder:
 * the entries above it, never the table), and kept a minute per ladder in this Worker instance (`TOP_PLACE_MS`), so a
 * busy profile or queue costs one count a minute per ladder (placeOf). Fair play's engine pool is left out of the count (its ladders
 * above, taken away: the pool's few cases, never a scan of the table): a pooled player never takes an honest player's place, and theirs
 * is counted the same way, so it looks as ever. Test accounts (test-accounts.ts) and, since the season ladder (Nov 25, 2026), banned
 * players and players under review are left out the same way (LEFT_OUT): the ladder's places and these tiers come from the same count.
 */
export async function topPlace(sql: Sql, ladder: number | null | undefined, now = Date.now()): Promise<number | null> {
  if (!mayBeTop(ladder)) return null;
  const kept = topPlaces.get(ladder);
  if (kept && now - kept.at < TOP_PLACE_MS) return kept.place;
  const place = await placeOf(sql, ladder);
  topPlaces.delete(ladder);
  if (topPlaces.size >= TOP_PLACES_KEPT) topPlaces.delete(topPlaces.keys().next().value!);
  topPlaces.set(ladder, { place, at: now });
  return place;
}

/** Forgets every kept place (tests). */
export const forgetTopPlaces = () => topPlaces.clear();

/** A record's rank as it shows, its place among the top ladders counted where it may be in a top tier. */
export async function rankOf(sql: Sql, row: { games: number; ladder: number | null } | null | undefined, now = Date.now()): Promise<RankView> {
  return rankView(row ? { ...row, place: await topPlace(sql, row.ladder, now) } : row);
}

export type { RankedSummary };

/**
 * The tier of a player's best rank ever in ranked 1 v 1 ("Sublime"), as their profile's peak shows it (its stored peak ladder, placed among
 * the top ladders as they stand now), or null: never ranked (still in placements, or no games). The board keeper's rank boards ask it
 * (Dec 12: core's boards.ts `canBuyBoard`).
 */
export async function peakTier(sql: Sql, userId: string): Promise<string | null> {
  const row = await sql.first<{ games: number; ladder: number | null; peak: number | null }>("SELECT games, ladder, peak FROM ranked_1v1 WHERE user_id = ?", userId);
  const peak = row && row.games >= RANKED_1V1.placements.games ? (row.peak ?? row.ladder) : null;
  if (peak === null) return null;
  const view = await rankOf(sql, { games: row!.games, ladder: peak });
  return view.placement ? null : view.tier;
}

/** How many recent games a profile shows (RankedSummary.recent). */
export const RECENT_GAMES = 5;

/**
 * What a profile shows of a player's 1 v 1 (core's RankedSummary): the rank, the record, the peak (its place among the
 * top ladders as they stand now), the current streak, and the last RECENT_GAMES kept games, newest first (each from
 * this player's side, the opponent by id, name and look; the hidden rating never). Two reads and one for the
 * opponents' looks, plus a place count only at the top tiers' floor. `admins`: who's an admin (admin.ts), so an admin
 * opponent's look has the admin copies they wear (their email is read only for that, never answered).
 */
export async function rankedSummary(sql: Sql, userId: string, admins: AdminCheck = NO_ADMINS): Promise<RankedSummary> {
  // (Each step's reads at once: every D1 read is a round trip, and /api/me waits on this.)
  const [row, games] = await Promise.all([
    sql.first<{ games: number; wins: number; losses: number; draws: number; ladder: number | null; peak: number | null; streak: number | null }>(
      "SELECT games, wins, losses, draws, ladder, peak, streak FROM ranked_1v1 WHERE user_id = ?",
      userId,
    ),
    sql.all<{ id: string; kept: number; ended_at: number; white_id: string; black_id: string; result: string; white_points: number | null; black_points: number | null; name: string | null; email: string | null }>(
      `SELECT g.id, g.moves != '' AS kept, g.ended_at, g.white_id, g.black_id, g.result, g.white_points, g.black_points, u.name, u.email FROM ranked_1v1_games g
       LEFT JOIN users u ON u.id = CASE WHEN g.white_id = ?1 THEN g.black_id ELSE g.white_id END AND u.closed_at IS NULL
       WHERE (g.white_id = ?1 OR g.black_id = ?1) AND g.event IS NULL AND g.unrated IS NULL ORDER BY g.ended_at DESC, g.id DESC LIMIT ?2`,
      userId,
      RECENT_GAMES,
    ),
  ]);
  // (An opponent since deleted, or closed (seen as a deleted one, Dec 2: the read finds no name for it), is the shared deleted account. The
  // test ladder's bot (Dec 12, test-ladder.ts) has no account: its own id, named TEST_LADDER.recentName, with no look.)
  const bot = (g: (typeof games)[number]) => g.white_id === TEST_LADDER.botId || g.black_id === TEST_LADDER.botId;
  const opponentOf = (g: (typeof games)[number]) => (bot(g) ? TEST_LADDER.botId : g.name === null ? DELETED : g.white_id === userId ? g.black_id : g.white_id);
  const adminIds = new Set(games.filter((g) => admins(g)).map(opponentOf));
  const peak = row && row.games >= RANKED_1V1.placements.games ? (row.peak ?? row.ladder) : null;
  const [looks, rank, peakRank] = await Promise.all([
    looksOf(sql, [...new Set(games.map(opponentOf).filter((id) => id !== DELETED && id !== TEST_LADDER.botId))], adminIds),
    rankOf(sql, row),
    peak === null ? null : rankOf(sql, { games: row!.games, ladder: peak }),
  ]);
  const recent: RankedRecentGame[] = games.map((g) => {
    const white = g.white_id === userId;
    const id = opponentOf(g);
    const result: RankedRecentGame["result"] = g.result === "1/2-1/2" ? "draw" : (g.result === "1-0") === white ? "win" : "loss";
    const name = bot(g) ? TEST_LADDER.recentName : (g.name ?? "Deleted account");
    return { at: g.ended_at, opponent: { id, name, look: looks.get(id) ?? (g.name === null ? null : {}) }, result, points: white ? g.white_points : g.black_points, game: g.id, pgn: !!g.kept };
  });
  return {
    rank,
    games: row?.games ?? 0,
    wins: row?.wins ?? 0,
    losses: row?.losses ?? 0,
    draws: row?.draws ?? 0,
    peak: peakRank,
    streak: row?.streak ?? 0,
    recent,
  };
}

/**
 * A guest signing in to an account (accounts.ts, signInWithIdentity's one batch): the guest's rank becomes the
 * account's only if the account has none (online play needs signing in wherever sign-in is set up, so only a server
 * without sign-in has guests with ranks), and its games and its marks for leaving early become the account's (the marks' places
 * in the last-20 window rebased onto the account's games). Nothing stays under the guest's id.
 */
export function rankedMoves(from: string, to: string): Stmt[] {
  return [
    stmt(
      `INSERT OR IGNORE INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_game, last_at, coin_day, coin_games, peak, streak)
       SELECT ?, rating, rd, games, wins, losses, draws, ladder, last_game, last_at, coin_day, coin_games, peak, streak FROM ranked_1v1 WHERE user_id = ?`,
      to,
      from,
    ),
    // (Marks for leaving early go with the player, as their games do: each one's place in the last-20 window rebased from the
    // guest's ranked games onto the account's, so it's as many games back as it was, never newer than now. Before the guest's
    // rank row goes: both counts are read here.)
    // (1 v 1's marks only: a mode's are moved by mode-ranks-schema.ts modeMoves, before this, against that mode's matches.)
    stmt(
      `UPDATE OR IGNORE ranked_conduct SET user_id = ?1,
         games = MAX(0, MIN(games - COALESCE((SELECT games FROM ranked_1v1 WHERE user_id = ?2), 0) + COALESCE((SELECT games FROM ranked_1v1 WHERE user_id = ?1), 0),
           COALESCE((SELECT games FROM ranked_1v1 WHERE user_id = ?1), 0)))
       WHERE user_id = ?2 AND mode = '1v1'`,
      to,
      from,
    ),
    stmt("DELETE FROM ranked_conduct WHERE user_id = ?", from),
    stmt("DELETE FROM ranked_1v1 WHERE user_id = ?", from),
    stmt("UPDATE ranked_1v1_games SET white_id = ? WHERE white_id = ?", to, from),
    stmt("UPDATE ranked_1v1_games SET black_id = ? WHERE black_id = ?", to, from),
  ];
}

// ---------------- Leaving early (ranked's leave rules, L1; the writes are ranked.ts's) ----------------

/**
 * A player's latest marks in one mode, newest first: enough for the last-20 window and the dodge level (both need at most a few dozen).
 * Each mode's marks are its own (core LeaveMode): 1 v 1's count its games and lock 1 v 1; 50 v 50's (mode "crowd", since Nov 30) and
 * Squads' count their own counted matches and lock that mode alone (Dec 5, docs/decisions/2026-12-05-mode-ranks-live.md).
 */
export async function marksOf(sql: Sql, userId: string, mode: LeaveMode = "1v1"): Promise<(LeaveMark & { rp: number })[]> {
  const rows = await sql.all<{ kind: string; at: number; games: number; rp: number }>(
    "SELECT kind, at, games, rp FROM ranked_conduct WHERE user_id = ? AND mode = ? ORDER BY at DESC, rowid DESC LIMIT 60",
    userId,
    mode,
  );
  return rows.map((r) => ({ kind: r.kind === "leave" ? "leave" : "dodge", at: r.at, games: r.games, rp: r.rp }));
}

/** What the leave rules read of a person's row in their mode. */
type LeavesRow = { games: number; last_at: number | null; ladder: number | null };

/**
 * A player's standing with ranked's leave rules in one mode at `now` (that mode's marks and their ranked games, or counted matches, in
 * it: ranked_1v1's row for 1 v 1, ranked_modes' for 50 v 50 and Squads). `read`: that row, read already (/api/me shares one read of a
 * mode's row with its summary).
 */
export async function rankedLeaves(sql: Sql, userId: string, now: number, mode: LeaveMode = "1v1", read?: Promise<LeavesRow | null>): Promise<RankedLeaves> {
  const [marks, row] = await Promise.all([
    marksOf(sql, userId, mode),
    read ??
      (mode === "1v1"
        ? sql.first<LeavesRow>("SELECT games, last_at, ladder FROM ranked_1v1 WHERE user_id = ?", userId)
        : sql.first<LeavesRow>("SELECT games, last_at, ladder FROM ranked_modes WHERE user_id = ? AND mode = ?", userId, mode)),
  ]);
  const games = row?.games ?? 0;
  const last = marks.find((m) => m.kind === "dodge");
  const fresh = !!last && now - last.at < LEAVES.noteMinutes * 60_000 && (row?.last_at ?? 0) <= last.at;
  const standing = leaveStanding(marks, games, now);
  // (Before placements are done there are no rank points to take: what a dodge now would cost says so.)
  const nextDodge = (row?.ladder ?? null) === null ? { ...standing.nextDodge, rp: 0 } : standing.nextDodge;
  return { ...standing, nextDodge, dodged: fresh ? { at: last!.at, rp: last!.rp } : null };
}

