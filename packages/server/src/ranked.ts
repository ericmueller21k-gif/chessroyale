/**
 * Ranked 1 v 1's records in D1 (docs/areas/ranked.md): each player's rank (ranked_1v1: the hidden rating and the
 * ladder) and each ranked game (ranked_1v1_games: its moves and times, kept RANKED_1V1.gamesKeepDays for fair play's
 * engine check of a reported player). Ranks are worked out here, on the server, from the game object's own record of
 * the game, never from anything an app sends. The tables and the profile's read are in
 * ranked-schema.ts (accounts.ts includes them; this file needs accounts.ts).
 */
import { FAIRPLAY, LEAVES, RANKED_1V1, TEST_LADDER, botChampion, colorHistoryGames, duelControl, dodgeCost, dodgeLevelAt, isNewAccount, ladderAfterFee, newRankedRecord, pairUnranked, rankedGame, ratingNow, type PairToday, type RankChange, type RankedRecord, type SeatColor, type ChampionWorn, type ItemLook, type WornEtching } from "@chessroyale/core";
import { gamePgn, pgnFileName, type Color, type DuelConduct, type DuelOutcome, type DuelPlayerView, type DuelResult, type DuelReason } from "@chessroyale/chess/duel";
import { DELETED_ID, flagsOf, randomToken, stmt, type Sql, type Stmt, type User } from "./accounts.ts";
import { GAME_COLS, keptOfGame, type GameRow } from "./fairplay-duel.ts";
import { championsWornBy } from "./champions-schema.ts";
import { lockerState, wornInDuel } from "./locker.ts";
import { RANKED_ROW, marksOf, rankOf } from "./ranked-schema.ts";
export { marksOf, rankedLeaves } from "./ranked-schema.ts";
import { seatName } from "./text-filter.ts";
import { cond } from "./ledger.ts";
import { countStatements, trackersOpen, wornCrateEtchings, wornEtchingsOf } from "./scoresheets-store.ts";
import { duelCounts } from "./scoresheets-count.ts";

/** A 1 v 1's key for its etchings' counts (scoresheets-store.ts etching_games.game). */
export const duelGameKey = (id: string) => `1v1:${id}`;
import type { TestLadderMark } from "./test-ladder.ts";

export interface RankedRow {
  rating: number;
  rd: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  ladder: number | null;
  last_at: number | null;
  peak: number | null;
  streak: number | null;
}

const DAY = 86_400_000;

const fromRow = (r: RankedRow): RankedRecord => ({ rating: r.rating, rd: r.rd, games: r.games, wins: r.wins, losses: r.losses, draws: r.draws, ladder: r.ladder, lastAt: r.last_at });

/**
 * A player's ranked record, or a new one if they have none: every new account starts at the same seed (RANKED_1V1.rating.start, deviation
 * startRd), never their account's rating from other modes (Dec 3, the ranked audit's issue 1: a rowless account read at its 50 v 50
 * estimate, up to 2400, was a seed anyone could farm placements against; docs/decisions/2026-12-03-ranked-no-hold.md). (Its row's
 * `coin_day` and `coin_games`, ranked's own daily coin cap until Nov 25, are no longer read or moved: a ranked game pays PLAY_COINS
 * with its XP, server/xp.ts.)
 */
export async function rankedRecordOf(sql: Sql, userId: string, { shown = false }: { shown?: boolean } = {}): Promise<{ record: RankedRecord; stored: boolean; peak: number | null; streak: number }> {
  // (`shown`: as other players may know it (the Weekly Cup's seed): none while the account's test ladder is on, test-ladder.ts.)
  const row = await sql.first<RankedRow>(
    shown
      ? "SELECT r.rating, r.rd, r.games, r.wins, r.losses, r.draws, r.ladder, r.last_at, r.peak, r.streak FROM ranked_1v1 r JOIN users u ON u.id = r.user_id WHERE r.user_id = ? AND u.test_ladder IS NULL"
      : RANKED_ROW,
    userId,
  );
  if (row) return { record: fromRow(row), stored: true, peak: row.peak ?? row.ladder, streak: row.streak ?? 0 };
  return { record: newRankedRecord(null), stored: false, peak: null, streak: 0 };
}

/** The highest ladder reached after a game: the stored peak (or, from before peaks were kept, the ladder), or the new ladder if higher. */
export const peakAfter = (peak: number | null, ladder: number | null): number | null => (ladder === null ? peak : peak === null ? ladder : Math.max(peak, ladder));

/** The run of wins after a game: one more after a win; a loss or a draw ends it. */
export const streakAfter = (streak: number, score: number): number => (score >= 1 ? streak + 1 : 0);

/**
 * A player joining the queue, as the server reads them (never the app's word): their account's name (filtered, as a
 * lobby seat's), what they wear (the locker; `admin`: an admin's, admin copies included), their rank, their hidden
 * rating (and its deviation now) and rated games (Rank Protection: a new account meets new accounts first) for pairing, and their colors in their last ranked games (`colors`, newest first: who
 * gets White, core's firstGetsWhite; read with the ticket, so pairing reads nothing).
 */
export async function duelEntrant(
  sql: Sql,
  user: Pick<User, "id" | "name"> & { resident?: number | null },
  now = Date.now(),
  admin = false,
): Promise<{ player: DuelPlayerView; rating: number; rd: number; games: number; colors: SeatColor[] }> {
  // (Asked in the same moment, so `readTogether` makes them one trip. The colors: a read that fails is no history, a coin flip, as before Nov 25.
  // The 1 v 1 flag, Dec 6: the account's country unless "Show my flag" is off; off or none, or a read that fails: no field.)
  const [{ record }, colors, shown, { look, etchings, champion }] = await Promise.all([
    rankedRecordOf(sql, user.id),
    recentColors(sql, user.id).catch((): SeatColor[] => []),
    flagsOf(sql, [user.id])
      .then((f) => f.get(user.id) ?? null)
      .catch(() => null),
    wornBy(sql, user.id, admin, user.resident === 1),
  ]);
  const { rating, rd } = ratingNow(record, now);
  const player: DuelPlayerView = {
    uid: user.id,
    name: seatName(user.name, "Player"),
    look,
    rank: await rankOf(sql, record),
    ...(shown ? { flag: shown } : {}),
    ...(etchings.length ? { etchings } : {}),
    ...(champion ? { champion } : {}),
  };
  return { player, rating, rd: Math.round(rd), games: record.games, colors };
}

/**
 * What a player wears into a 1 v 1, and (scoresheets, part 3, Dec 17) the crate etching on each worn copy where scoresheets are open to the
 * account: the worn copies alone (two reads; one while they're closed), not the whole locker, which cost PLAY 13 (Dec 23). An admin's is the
 * locker's own, for their admin copies. A read that fails: nothing worn. And the champion they wear (Dec 28; null: the God King), read with
 * the look; a practice player's is its own (core's botChampion), as its look is.
 */
async function wornBy(sql: Sql, userId: string, admin: boolean, resident: boolean): Promise<{ look: ItemLook; etchings: WornEtching[]; champion: ChampionWorn | null }> {
  if (admin) {
    const [worn, champions] = await Promise.all([
      lockerState(sql, userId, true)
        .then((l) => ({ look: l.look, etchings: wornCrateEtchings(l.equipped, l.scoresheets?.etchings) }))
        .catch(() => ({ look: {}, etchings: [] })),
      championsWornBy(sql, [userId]).catch(() => null),
    ]);
    return { ...worn, champion: champions?.get(userId) ?? null };
  }
  const [{ look, champion }, etchings] = await Promise.all([wornInDuel(sql, userId), trackersOpen(false) ? wornEtchingsOf(sql, [userId]).then((m) => m.get(userId) ?? [], () => []) : []]);
  return { look, etchings, champion: resident ? botChampion(userId) : champion };
}

/** A player's color in each of their last ranked games (colorHistoryGames), newest first: "w" where they had White. */
export async function recentColors(sql: Sql, userId: string): Promise<SeatColor[]> {
  const rows = await sql.all<{ white_id: string }>(
    "SELECT white_id FROM ranked_1v1_games WHERE white_id = ?1 OR black_id = ?1 ORDER BY ended_at DESC, id DESC LIMIT ?2",
    userId,
    colorHistoryGames(),
  );
  return rows.map((r) => (r.white_id === userId ? "w" : "b"));
}

/** A finished game, as the game's object hands it over to be recorded. */
export interface FinishedDuel {
  /** Unique (its code and when it was made). */
  id: string;
  players: Record<Color, string>;
  control: string;
  result: DuelResult;
  reason: DuelReason;
  moves: readonly string[];
  times: readonly number[];
  /** Times each mover's page was switched away from during their move, by ply (fair play's case page only). */
  away?: readonly number[];
  startedAt: number;
  endedAt: number;
  /** A test's clock (seconds a side): unranked where test switches are off (duel-do.ts). */
  testSeconds?: number | null;
  /** Who left early (ranked's leave rules: duel rules' conductOf), as the game's room decided it. Missing: nobody. */
  conduct?: DuelConduct;
  /** A Weekly Cup game: its event, round and board, and whether each side came (duel-room.ts). */
  event?: { id: string; round: number; rounds: number | null; board: number };
  seen?: Record<Color, boolean>;
  /** A test-ladder game (test-ladder.ts): the tester's side and the bot's rating. Recorded by recordTestLadder, never recordDuel. */
  testLadder?: TestLadderMark;
}

/**
 * A Weekly Cup game kept (Dec 3; docs/areas/events.md): its row in ranked_1v1_games with its event, so every fair-play check of 1 v 1
 * games reads it (and the prize hold waits for them), with no rank points and nothing of either player's rank moved. `pre` as a ranked
 * game's (fair play reads each side against their rating then). Once (the id is the key).
 */
export async function recordEventGame(sql: Sql, g: FinishedDuel & { event: NonNullable<FinishedDuel["event"]> }): Promise<void> {
  const [w, b] = await Promise.all([rankedRecordOf(sql, g.players.w), rankedRecordOf(sql, g.players.b)]);
  const who = "CASE WHEN EXISTS (SELECT 1 FROM users WHERE id = ?) THEN ? ELSE '" + DELETED_ID + "' END";
  const nonce = randomToken(9);
  // (Scoresheets, Dec 17: each side's counts in the same batch, only with this call's row (its nonce): a second call writes neither.)
  const counts = duelCounts(g);
  const mine = cond("EXISTS (SELECT 1 FROM ranked_1v1_games WHERE id = ? AND nonce = ?)", g.id, nonce);
  await sql.batch([
    stmt(
      `INSERT OR IGNORE INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, away, started_at, ended_at, nonce, white_points, black_points, pre, event)
       SELECT ?, ${who}, ${who}, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?`,
      g.id,
      g.players.w,
      g.players.w,
      g.players.b,
      g.players.b,
      g.control,
      g.result,
      g.reason,
      g.moves.join(" "),
      g.times.map((t) => Math.round(t)).join(","),
      g.away?.some((n) => n > 0) ? g.away.join(",") : null,
      g.startedAt,
      g.endedAt,
      nonce,
      JSON.stringify({ w: preOf(w.record), b: preOf(b.record) }),
      g.event.id,
    ),
    ...(["w", "b"] as const).flatMap((c) => countStatements(g.players[c], duelGameKey(g.id), g.endedAt, counts[c], mine)),
  ]);
}

/** A side's hidden rating, deviation and games before a game, as fair play's 1 v 1 checks keep them (`pre`). */
const preOf = (r: RankedRecord) => ({ r: Math.round(r.rating), rd: Math.round(r.rd), g: r.games });

/**
 * The same two accounts' day so far (RANKED_1V1.pair; Dec 3, the ranked audit's issue 3): their rated games against each other in the
 * window before this game ended (never this game itself), and the rank points each side gained from the other in them. A Weekly Cup game
 * or an unranked one doesn't count.
 */
export async function pairToday(sql: Sql, g: Pick<FinishedDuel, "id" | "players" | "endedAt">): Promise<Record<Color, PairToday>> {
  const gained = (uid: string) => `COALESCE(SUM(MAX(0, COALESCE(CASE WHEN white_id = ${uid} THEN white_points ELSE black_points END, 0))), 0)`;
  const row = await sql.first<{ games: number; w: number; b: number }>(
    `SELECT COUNT(*) AS games, ${gained("?1")} AS w, ${gained("?2")} AS b FROM ranked_1v1_games
     WHERE ((white_id = ?1 AND black_id = ?2) OR (white_id = ?2 AND black_id = ?1)) AND ended_at > ?3 AND ended_at <= ?4 AND id != ?5
       AND event IS NULL AND unrated IS NULL`,
    g.players.w,
    g.players.b,
    g.endedAt - RANKED_1V1.pair.windowHours * 3_600_000,
    g.endedAt,
    g.id,
  );
  return { w: { games: row?.games ?? 0, gained: row?.w ?? 0 }, b: { games: row?.games ?? 0, gained: row?.b ?? 0 } };
}

/**
 * The rank points this player netted from new accounts in the window before this game ended (#1195's review, S5; core newCapped,
 * RANKED_1V1.newAccounts.pointsPerDay): their rated games' points, losses taken off (its delta review, M2: counting only gains, an honest
 * player who kept meeting new accounts lost rank while winning most games), against an opponent with fewer than `newAccounts.games` games
 * then (the game's `pre`), never this game itself, a Weekly Cup game or an unranked one. Two halves, so each uses its color's index.
 */
export async function newToday(sql: Sql, uid: string, g: Pick<FinishedDuel, "id" | "endedAt">): Promise<number> {
  const half = (me: "white" | "black", opp: "w" | "b") =>
    `SELECT COALESCE(${me}_points, 0) AS p FROM ranked_1v1_games WHERE ${me}_id = ?1 AND ended_at > ?2 AND ended_at <= ?3 AND id != ?4
       AND event IS NULL AND unrated IS NULL AND json_extract(pre, '$.${opp}.g') < ?5`;
  const row = await sql.first<{ net: number }>(
    `SELECT COALESCE(SUM(p), 0) AS net FROM (${half("white", "b")} UNION ALL ${half("black", "w")})`,
    uid,
    g.endedAt - RANKED_1V1.pair.windowHours * 3_600_000,
    g.endedAt,
    g.id,
    RANKED_1V1.newAccounts.games,
  );
  return row?.net ?? 0;
}

const scoreFor = (result: DuelResult, c: Color): number => (result === "1/2-1/2" ? 0.5 : (result === "1-0") === (c === "w") ? 1 : 0);

/**
 * Records a finished game and moves both players' ranks, in one batch (one transaction), once:
 *   - an aborted game records nothing;
 *   - each player's new record from both records as they stand now (core's rankedGame). A player fair play has in review plays like
 *     anyone (Dec 3, the ranked audit's issue 1: the hold that froze their side paid their opponents without limit): their games move
 *     both ranks, the ladder leaves them out (LEFT_OUT) while the case is open, a person's ban gives their victims their points back
 *     (rank-protection.ts), and a cleared player keeps the games they played;
 *   - no coins here since Nov 25: a ranked game pays PLAY_COINS with its XP (duel-do.ts withXp, server/xp.ts), keyed by the game;
 *   - the same two accounts (RANKED_1V1.pair, pairToday): past `gamesPerDay` rated games against each other in the window the game is
 *     unranked (its row kept with `unrated`, nothing of either rank moved, `unranked` on each outcome; a leave is marked, with no fee),
 *     and neither gains more than `pointsPerDay` from the other (core pairCapped); an established player nets at most
 *     `newAccounts.pointsPerDay` from all new accounts together in that window, losses to them counted (newToday, core newCapped; #1195's
 *     review, S5, and its delta review, M2);
 *   - the game's row goes in only if neither player's record changed since it was read (another game of theirs ending
 *     at the same moment, or a dodge's fee off their ladder): then everything else in the batch applies only if that row is this recording's (its
 *     nonce), so a game recorded twice changes nothing the second time. A row that didn't go in is read again and
 *     retried.
 *   - ranked's leave rules (L1, `g.conduct`; off with `penalties: false`, the kill switch PAUSE_LEAVE_PENALTIES): a leaver's
 *     loss counts as ever, then LEAVES.leaveRp more rank points, and a mark (ranked_conduct) in the same batch, only with this
 *     recording's game row. An aborted game that someone dodged records the dodge (recordDodges); any other records nothing.
 * Returns what it did for each player (null: an aborted game nobody dodged; its `coins` 0: the caller's XP grant fills them in). A
 * game recorded before (a try whose answer was lost) answers each player's rank as it stands, with no points named.
 */
export async function recordDuel(sql: Sql, g: FinishedDuel, now = g.endedAt, { penalties = true }: { penalties?: boolean } = {}): Promise<Record<Color, DuelOutcome> | null> {
  if (g.result === "aborted") return penalties && g.conduct && Object.values(g.conduct).includes("dodge") ? recordDodges(sql, g) : null;
  const pair = await pairToday(sql, g);
  // (A resident's game is rated for everyone, Dec 3: a game unranked only against residents would tell a resident from a person, and
  // its profile would list fair play's silent pool by name. The Handbook and the terms say the queue includes computer practice players we run.)
  const unranked = pairUnranked(pair.w);
  // (Scoresheets, Dec 17: each side's counts from the game's moves, read once, whatever the tries.)
  const counts = duelCounts(g);
  for (let attempt = 0; attempt < 4; attempt++) {
    const before = { w: await rankedRecordOf(sql, g.players.w), b: await rankedRecordOf(sql, g.players.b) };
    const nonce = randomToken(9);
    const outcome = {} as Record<Color, DuelOutcome>;
    const writes: Stmt[] = [];
    // (Each player's record after the game, for their rank's place among the top ladders once it's in.)
    const after: Partial<Record<Color, RankedRecord>> = {};
    // The top tiers go by place among the top ladders, which core's rankedGame can't know: before the game as it stands
    // now (counted before this game's write), after it once it's in.
    const shown = { w: await rankOf(sql, before.w.record), b: await rankOf(sql, before.b.record) };
    const mine = `EXISTS (SELECT 1 FROM ranked_1v1_games WHERE id = ? AND nonce = ?)`;
    for (const c of ["w", "b"] as const) {
      const me = before[c].record;
      const opp = before[c === "w" ? "b" : "w"].record;
      const score = scoreFor(g.result, c);
      // (An established player's win or draw over a new account: what they netted from new accounts in the window, for the daily cap. S5;
      // a loss is never capped, so it needs no count.)
      const day = !unranked && score > 0 && !isNewAccount(me.games) && isNewAccount(opp.games) ? { ...pair[c], fromNew: await newToday(sql, g.players[c], g) } : pair[c];
      // Ranked's leave rules (L1): a leave is the loss, then LEAVES.leaveRp more rank points (none in placements, the game that
      // completes them included: it only goes on the record).
      const leaving = penalties && g.conduct?.[c] === "leave";
      let fee = 0;
      let change: RankChange | null = null;
      if (!unranked) {
        const r = rankedGame(me, opp, score, now, RANKED_1V1, day);
        change = r.change;
        let n = r.next;
        if (leaving && n.ladder !== null && !change.placed) {
          const ladder = ladderAfterFee(n.ladder, LEAVES.leaveRp)!;
          fee = n.ladder - ladder;
          n = { ...n, ladder };
          if (change.points !== null) change = { ...change, points: change.points - fee };
        }
        after[c] = n;
        writes.push(
          stmt(
            `INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_game, last_at, peak, streak)
             SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?) AND ${mine}
             ON CONFLICT (user_id) DO UPDATE SET rating = excluded.rating, rd = excluded.rd, games = excluded.games, wins = excluded.wins,
               losses = excluded.losses, draws = excluded.draws, ladder = excluded.ladder, last_game = excluded.last_game, last_at = excluded.last_at,
               peak = excluded.peak, streak = excluded.streak`,
            g.players[c],
            n.rating,
            n.rd,
            n.games,
            n.wins,
            n.losses,
            n.draws,
            n.ladder,
            g.id,
            n.lastAt,
            peakAfter(before[c].peak, n.ladder),
            streakAfter(before[c].streak, score),
            g.players[c],
            g.id,
            nonce,
          ),
        );
      }
      if (leaving) {
        // (The mark, kept LEAVES.keepDays: the player's games after this one, so the last-20 window counts it. Only with this game's row.)
        writes.push(
          stmt(
            `INSERT OR IGNORE INTO ranked_conduct (user_id, match_id, at, mode, kind, games, rp, nonce)
             SELECT ?, ?, ?, '1v1', 'leave', ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?) AND ${mine}`,
            g.players[c],
            g.id,
            g.endedAt,
            after[c]?.games ?? me.games,
            fee,
            nonce,
            g.players[c],
            g.id,
            nonce,
          ),
        );
      }
      outcome[c] = { change, coins: 0, ...(unranked ? { unranked: true } : {}), ...(leaving ? { conduct: { kind: "leave" as const, rp: fee } } : {}) };
    }
    // Scoresheets (Dec 17): what each side's own moves added to their worn etchings, only with this recording's game row (its nonce).
    for (const c of ["w", "b"] as const) writes.push(...countStatements(g.players[c], duelGameKey(g.id), g.endedAt, counts[c], cond(mine, g.id, nonce)));
    // (A player whose account was deleted during the game is the shared id "deleted" in it, as in their other games.)
    const who = "CASE WHEN EXISTS (SELECT 1 FROM users WHERE id = ?) THEN ? ELSE '" + DELETED_ID + "' END";
    const gamesNow = "COALESCE((SELECT games FROM ranked_1v1 WHERE user_id = ?), 0)";
    // (And each ladder as read: a dodge's fee from another game landing meanwhile changes no games, only the ladder, which this
    // batch's write would otherwise overwrite.)
    const ladderNow = "(SELECT ladder FROM ranked_1v1 WHERE user_id = ?)";
    await sql.batch([
      stmt(
        `INSERT OR IGNORE INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, away, started_at, ended_at, nonce, white_points, black_points, pre, unrated)
         SELECT ?, ${who}, ${who}, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${gamesNow} = ? AND ${gamesNow} = ? AND ${ladderNow} IS ? AND ${ladderNow} IS ?`,
        g.id,
        g.players.w,
        g.players.w,
        g.players.b,
        g.players.b,
        g.control,
        g.result,
        g.reason,
        g.moves.join(" "),
        g.times.map((t) => Math.round(t)).join(","),
        g.away?.some((n) => n > 0) ? g.away.join(",") : null,
        g.startedAt,
        g.endedAt,
        nonce,
        // (Each side's rank points: null in placements.)
        outcome.w.change?.points ?? null,
        outcome.b.change?.points ?? null,
        // (Fair play's 1 v 1 checks: each side's hidden rating, deviation and games before it; fairplay-duel.ts.)
        JSON.stringify({ w: preOf(before.w.record), b: preOf(before.b.record) }),
        unranked ? 1 : null,
        g.players.w,
        before.w.record.games,
        g.players.b,
        before.b.record.games,
        g.players.w,
        before.w.record.ladder,
        g.players.b,
        before.b.record.ladder,
      ),
      ...writes,
    ]);
    const row = await sql.first<{ nonce: string; unrated: number | null; white_points: number | null; black_points: number | null }>("SELECT nonce, unrated, white_points, black_points FROM ranked_1v1_games WHERE id = ?", g.id);
    if (row?.nonce === nonce) {
      for (const c of ["w", "b"] as const) {
        const ch = outcome[c].change;
        const n = after[c];
        if (ch && n) outcome[c] = { ...outcome[c], change: { ...ch, before: shown[c], after: await rankOf(sql, n) } };
      }
      return outcome;
    }
    // Recorded before (a try whose answer was lost, an eviction, a deploy): nothing more to do. Whether the game was ranked is as its row
    // says (the review's nit 1: worked out again, the pair's count could differ from the first recording's); an unranked one names no
    // change. A ranked one: each player hears what the game did, from its own row (its points) while it's still their last game: the rank
    // before it is their record then, less this game (the outside review of Dec 3: the replay named no points, so both result screens
    // showed no change for a game that moved the rank; ranked.md, "loses nothing"). A game of theirs since: their rank as it stands, no
    // points named.
    if (row) {
      const was = row.unrated === 1;
      const now2 = { w: await rankedRecordOf(sql, g.players.w), b: await rankedRecordOf(sql, g.players.b) };
      const asItStands = async (c: Color): Promise<DuelOutcome> => {
        const r = now2[c].record;
        const v = await rankOf(sql, r);
        const mark = await markOf(sql, g.players[c], g.id);
        const conduct = mark ? { conduct: mark } : {};
        if (was) return { change: null, coins: 0, unranked: true, ...conduct };
        const last = await sql.first<{ last_game: string | null }>("SELECT last_game FROM ranked_1v1 WHERE user_id = ?", g.players[c]);
        if (last?.last_game !== g.id || r.games < 1) return { change: { before: v, after: v, points: null, placed: false }, coins: 0, ...conduct };
        const points = c === "w" ? row.white_points : row.black_points;
        // (The game that finished the placements names no points: before it, no ladder.)
        const placed = points === null && r.ladder !== null && r.games === RANKED_1V1.placements.games;
        const ladder = r.ladder === null || placed ? null : r.ladder - (points ?? 0);
        return { change: { before: await rankOf(sql, { games: r.games - 1, ladder }), after: v, points, placed }, coins: 0, ...conduct };
      };
      return { w: await asItStands("w"), b: await asItStands("b") };
    }
  }
  throw new Error(`ranked 1 v 1: game ${g.id} couldn't be recorded (its players' records kept changing)`);
}

// ---------------- Leaving early (ranked's leave rules, L1; docs/areas/ranked.md "Leaving") ----------------

/** A player's mark for one game (its kind and the rank points it cost), or null. */
export async function markOf(sql: Sql, userId: string, matchId: string): Promise<{ kind: "dodge" | "leave"; rp: number } | null> {
  const row = await sql.first<{ kind: string; rp: number }>("SELECT kind, rp FROM ranked_conduct WHERE user_id = ? AND match_id = ?", userId, matchId);
  return row ? { kind: row.kind === "leave" ? "leave" : "dodge", rp: row.rp } : null;
}

/**
 * A dodge (the game called off before both first moves, by the one who left: duel rules' conductOf), recorded once per player
 * and game: the mark (ranked_conduct, keyed by player and game) and its fee off their ladder (LEAVES.dodgeRp by the dodge level
 * it brings; none in placements), in one batch: the fee only with this recording's own mark
 * (its nonce), so a retry, or a second recording of the same game, takes nothing more. No hidden-rating change: a game that
 * never happened says nothing about skill. The lockout it brings is read from the marks (leaveStanding), never stored.
 */
export async function recordDodges(sql: Sql, g: FinishedDuel): Promise<Record<Color, DuelOutcome>> {
  const out: Record<Color, DuelOutcome> = { w: { change: null, coins: 0 }, b: { change: null, coins: 0 } };
  for (const c of ["w", "b"] as const) {
    if (g.conduct?.[c] !== "dodge") continue;
    const uid = g.players[c];
    const had = await markOf(sql, uid, g.id);
    if (!had) {
      const dodges = (await marksOf(sql, uid)).filter((m) => m.kind === "dodge").map((m) => m.at).reverse();
      const level = dodgeLevelAt(dodges, g.endedAt) + 1;
      const { record, stored } = await rankedRecordOf(sql, uid);
      const fee = stored ? dodgeCost(level).rp : 0;
      const ladder = stored ? record.ladder : null;
      const rp = ladder === null ? 0 : ladder - ladderAfterFee(ladder, fee)!;
      const nonce = randomToken(9);
      await sql.batch([
        stmt(
          `INSERT OR IGNORE INTO ranked_conduct (user_id, match_id, at, mode, kind, games, rp, nonce)
           SELECT ?, ?, ?, '1v1', 'dodge', ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?)`,
          uid,
          g.id,
          g.endedAt,
          record.games,
          rp,
          nonce,
          uid,
        ),
        stmt(
          `UPDATE ranked_1v1 SET ladder = MAX(0, ladder - ?) WHERE user_id = ? AND ladder IS NOT NULL AND ? > 0
             AND EXISTS (SELECT 1 FROM ranked_conduct WHERE user_id = ? AND match_id = ? AND nonce = ?)`,
          rp,
          uid,
          rp,
          uid,
          g.id,
          nonce,
        ),
      ]);
    }
    const mark = had ?? (await markOf(sql, uid, g.id));
    if (mark) out[c] = { ...out[c], conduct: mark };
  }
  return out;
}

/** Marks past LEAVES.keepDays are deleted (the 15-minute cron). */
export async function purgeConduct(sql: Sql, now: number): Promise<void> {
  await sql.run("DELETE FROM ranked_conduct WHERE at < ?", now - LEAVES.keepDays * DAY);
}

/**
 * Slims games older than RANKED_1V1.gamesKeepDays, except while a player in one has a fair-play case open (watch, review or the
 * engine pool) or an appeal of a ban waiting: fair play's own rule for evidence (fairplay.ts, purgeEvidence). A banned player's games
 * are slimmed like anyone's once no appeal is open. On the Worker's 15-minute schedule.
 *
 * Slimmed, a game keeps its row with who played, when, how it ended, the rank points it moved for each side and their hidden ratings
 * before it (`pre`), so Rank Protection gives back every point at any age (the review of #1143, 1; rank-protection.ts) and the profile
 * and the color history still see it. Its moves, think times and page switches go, and so do fair play's checks (`checked`, `judged`):
 * fair play reads it as gone (settled, waiting for nothing; the case page lists only games with moves). `moves = ''` marks it, and
 * ranked_1v1_games_full reads only the games not yet slimmed. A side whose account was deleted ("deleted") keeps nothing of its own:
 * its rank points and its part of `pre` go as the game is slimmed (rankedErase clears them at once in a game already slim), as a
 * deleted account's results lose their rating and rank points. The other side's stays theirs (the delta review of #1143, 1).
 *
 * The slow total reads games for `FAIRPLAY.duel.slow.days`, longer than their moves are kept, so a checked game leaves it a small summary
 * per side in `kept` (keptOfGame: only what it adds up), which goes after those days, and with a deleted account as `pre` does. Checked
 * games go `gamesClear.atOnce` at a time, up to `gamesClear.rounds` times a run; any left go on the next run.
 */
export async function purgeDuelGames(sql: Sql, now: number): Promise<void> {
  const before = now - RANKED_1V1.gamesKeepDays * DAY;
  const slowFrom = now - FAIRPLAY.duel.slow.days * DAY;
  const { atOnce, rounds } = RANKED_1V1.gamesClear;
  for (let i = 0; i < rounds; i++) {
    const rows = await sql.all<GameRow & { white_decided: number | null; black_decided: number | null }>(
      `SELECT ${GAME_COLS},
         (SELECT decided_at FROM fairplay_cases WHERE user_id = white_id) AS white_decided, (SELECT decided_at FROM fairplay_cases WHERE user_id = black_id) AS black_decided
       FROM ranked_1v1_games WHERE ${CLEARABLE} AND checked IS NOT NULL AND ended_at > ?2 ORDER BY ended_at LIMIT ?3`,
      before,
      slowFrom,
      atOnce,
    );
    if (!rows.length) break;
    const kept: Record<string, string | null> = {};
    for (const r of rows) {
      try {
        kept[r.id] = keptOfGame(r, { w: r.white_decided, b: r.black_decided });
      } catch (e) {
        // (A row that can't be read is still cleared on time, with nothing kept.)
        console.error(`ranked game ${r.id}: no summary kept (${String(e)})`);
        kept[r.id] = null;
      }
    }
    await sql.run(
      `UPDATE ranked_1v1_games SET ${CLEARED}, kept = ${withoutDeleted("(SELECT value FROM json_each(?3) WHERE key = ranked_1v1_games.id)")}
       WHERE ${CLEARABLE} AND id IN (SELECT key FROM json_each(?3))`,
      before,
      now,
      JSON.stringify(kept),
    );
    if (rows.length < atOnce) break;
  }
  // (Games never checked, or already past the slow total's days: nothing to keep.)
  await sql.run(`UPDATE ranked_1v1_games SET ${CLEARED} WHERE ${CLEARABLE} AND (checked IS NULL OR ended_at <= ?3)`, before, now, slowFrom);
  await sql.run("UPDATE ranked_1v1_games SET kept = NULL WHERE kept IS NOT NULL AND ended_at <= ?", slowFrom);
}

/** SQL: a game's JSON by side (`{ w, b }`) without the sides whose accounts were deleted. */
const withoutDeleted = (json: string) =>
  `CASE WHEN white_id = '${DELETED_ID}' AND black_id = '${DELETED_ID}' THEN json_remove(${json}, '$.w', '$.b') WHEN white_id = '${DELETED_ID}' THEN json_remove(${json}, '$.w')
     WHEN black_id = '${DELETED_ID}' THEN json_remove(${json}, '$.b') ELSE ${json} END`;

/** SQL: a game whose moves are due to go: ended before ?1, with no case or appeal of its players open (purgeDuelGames). */
const CLEARABLE = `moves != '' AND ended_at < ?1
  AND NOT EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id IN (ranked_1v1_games.white_id, ranked_1v1_games.black_id) AND c.status IN ('watch', 'review', 'pool'))
  AND NOT EXISTS (SELECT 1 FROM fairplay_appeals a WHERE a.user_id IN (ranked_1v1_games.white_id, ranked_1v1_games.black_id) AND a.status = 'open')`;

/** SQL: what clearing a game sets, at ?2 (purgeDuelGames). */
const CLEARED = `moves = '', times = '', away = NULL, checked = NULL, judged = NULL, fair_at = COALESCE(fair_at, ?2), server_wait = 0, human_wait = 0,
  white_points = CASE WHEN white_id = '${DELETED_ID}' THEN NULL ELSE white_points END, black_points = CASE WHEN black_id = '${DELETED_ID}' THEN NULL ELSE black_points END,
  pre = ${withoutDeleted("pre")}`;

/** A player's kept games, newest first (fair play's case page, the download). */
export interface DuelGameRow {
  id: string;
  white_id: string;
  black_id: string;
  control: string;
  result: string;
  reason: string;
  moves: string;
  times: string;
  started_at: number;
  ended_at: number;
  checked: string | null;
}

export function duelGamesOf(sql: Sql, userId: string, limit = 50): Promise<DuelGameRow[]> {
  return sql.all<DuelGameRow>(
    `SELECT id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, checked FROM ranked_1v1_games
     WHERE white_id = ?1 OR black_id = ?1 ORDER BY ended_at DESC LIMIT ?2`,
    userId,
    limit,
  );
}

/**
 * One of your 1 v 1 games as PGN (Eric, Dec 13: "download the move list ... however normal chess sites read chess"), for the match
 * history's Download PGN: only a game you played (white or black), and only while its moves are kept (RANKED_1V1.gamesKeepDays, then
 * purgeDuelGames slims it). Null for anything else, the same answer either way, so nobody learns of a game that isn't theirs.
 */
export async function duelPgnOf(sql: Sql, userId: string, gameId: string): Promise<{ text: string; name: string } | null> {
  const g = await sql.first<{ white_id: string; black_id: string; control: string; result: string; reason: string; moves: string; ended_at: number; event: string | null; white_name: string | null; black_name: string | null }>(
    `SELECT g.white_id, g.black_id, g.control, g.result, g.reason, g.moves, g.ended_at, g.event, w.name AS white_name, b.name AS black_name FROM ranked_1v1_games g
     LEFT JOIN users w ON w.id = g.white_id AND w.closed_at IS NULL LEFT JOIN users b ON b.id = g.black_id AND b.closed_at IS NULL
     WHERE g.id = ?1 AND (g.white_id = ?2 OR g.black_id = ?2)`,
    gameId,
    userId,
  );
  if (!g || !g.moves) return null;
  const name = (id: string, n: string | null) => (id === TEST_LADDER.botId ? TEST_LADDER.recentName : (n ?? "Deleted account"));
  const c = duelControl(g.control);
  const game = {
    white: name(g.white_id, g.white_name),
    black: name(g.black_id, g.black_name),
    result: g.result as DuelResult,
    reason: g.reason as DuelReason,
    moves: g.moves.split(" ").filter(Boolean),
    at: g.ended_at,
    control: { baseSeconds: c.baseSeconds, incrementSeconds: c.incrementSeconds },
    ...(g.event ? { event: "HunChess Weekly Cup" } : {}),
  };
  return { text: gamePgn(game), name: pgnFileName(game) };
}

/** The account's part of "Download my data": its rank, its marks for leaving early, and its kept games (the opponent by name; not fair play's check). */
export async function rankedDownload(sql: Sql, userId: string): Promise<unknown> {
  return {
    rank: await sql.first("SELECT rating, rd, games, wins, losses, draws, ladder, last_at, coin_day, coin_games, peak, streak FROM ranked_1v1 WHERE user_id = ?", userId),
    // (Leaving ranked games early: each dodge and leave kept LEAVES.keepDays, the rank points it cost.)
    leaves: await sql.all("SELECT match_id AS game, at, mode, kind, rp FROM ranked_conduct WHERE user_id = ? ORDER BY at", userId),
    games: await sql.all(
      `SELECT CASE WHEN g.white_id = ?1 THEN 'white' ELSE 'black' END AS color, u.name AS opponent, g.control, g.result, g.reason, g.moves, g.times,
         g.started_at, g.ended_at, CASE WHEN g.white_id = ?1 THEN g.white_points ELSE g.black_points END AS points
       FROM ranked_1v1_games g LEFT JOIN users u ON u.id = CASE WHEN g.white_id = ?1 THEN g.black_id ELSE g.white_id END AND u.closed_at IS NULL
       WHERE g.white_id = ?1 OR g.black_id = ?1 ORDER BY g.ended_at`,
      userId,
    ),
  };
}

/**
 * Deleting the account: its rank and its marks go; in its games it becomes the shared id "deleted" (the opponent's games stay theirs).
 * In a game already slim its rank points and its parts of `pre` and `kept` go now; in one still whole they go as it's slimmed (purgeDuelGames), so
 * fair play's checks of the opponent keep the game they were played against until then. Rank Protection lists what a kept case's
 * opponents lost before this (account-data.ts: rankProtection's erase comes first).
 */
export function rankedErase(userId: string): Stmt[] {
  return [
    stmt("DELETE FROM ranked_1v1 WHERE user_id = ?", userId),
    stmt("DELETE FROM ranked_conduct WHERE user_id = ?", userId),
    stmt("UPDATE ranked_1v1_games SET white_points = NULL, pre = json_remove(pre, '$.w'), kept = json_remove(kept, '$.w') WHERE white_id = ? AND moves = ''", userId),
    stmt("UPDATE ranked_1v1_games SET black_points = NULL, pre = json_remove(pre, '$.b'), kept = json_remove(kept, '$.b') WHERE black_id = ? AND moves = ''", userId),
    stmt("UPDATE ranked_1v1_games SET white_id = ? WHERE white_id = ?", DELETED_ID, userId),
    stmt("UPDATE ranked_1v1_games SET black_id = ? WHERE black_id = ?", DELETED_ID, userId),
  ];
}
