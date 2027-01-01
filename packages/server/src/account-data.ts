/**
 * Everything the game keeps about one account, in one place: the player's download ("Download my data", GET
 * /api/me/data) and deleting the account ("Delete account", POST /api/me/delete). See
 * docs/decisions/2026-10-15-delete-my-account-and-download-my-data.md and docs/areas/accounts.md.
 *
 * Every store that keeps something about a player has its entry in ACCOUNT_STORES: what goes in the download, and
 * what deleting the account does to it. Every other table is listed in NO_ACCOUNT_DATA, with why. **A PR that adds a
 * table puts it in one or the other** (and, if it keeps anything about a player, its line in the privacy policy,
 * screens/Legal.tsx): `account-data.test.ts` fails on a table in neither, whether it's in the schema or made anywhere
 * else in the server's code.
 *
 * Deleting removes everything personal. What stays, and why:
 *   - results, without the player: their rows are written again under the account id DELETED_ID with new ids (the old
 *     ones sat next to the same match's other rows), without their lobby code, rating, best move and eval-bar flag, and
 *     with only the day they were played, so the game's own numbers (how often each boss wins, typical placements)
 *     stay right while no row names anyone (its place among its match's rows still shows a gap: the decision file);
 *   - the ledger (ledger.ts): its rows stay, under the account's random ledger id, which goes, so they name nobody;
 *   - purchases and refunds (purchases.ts, Nov 26): sales records, kept for tax as DELETED_ID's (their unspent coins closed in the
 *     ledger with every balance), without a refund's comment;
 *   - a closed account's hashed email and Google id (closed_identities, Dec 2; written at its closing), with no account, so a new account made with either
 *     can't buy again: PAYMENTS.closed.barYears years;
 *   - a paid beta tester's hashed email (testers, Dec 23), with no account, so its starting coins are given once ever;
 *   - fair play's file on an account that's banned, in review or in the engine pool: the case, its log, the hashed email and Google
 *     id (fairplay_identities) and the device markers, under the deleted account's random id, so deleting never gets
 *     around fair play (a new account with the same identity is banned again, or goes back to review or the pool). In review or
 *     pooled, the identities and device markers only for FAIRPLAY.deletedKeepDays days (fairplay.ts purgeEvidence). Everything
 *     else of fair play goes (judged moves, match summaries, appeals, reports).
 * It all happens in one batch (one transaction), so it's never half done. After it, a lobby's results, a reward and
 * fair play's recording find no account and write nothing; a few other actions in flight at that very moment (a
 * report, a friend action, a shop or locker write) can still leave a row that points at nothing (the decision file's
 * known gaps).
 */
import { GUEST, PAYMENTS } from "@chessroyale/core";
import { DELETED_ID, getUser, guardRefused, identityHashes, sessionEnded, stmt, type Sql, type Stmt, type User } from "./accounts.ts";
import { caseOf } from "./fairplay.ts";
import { socialDeletes } from "./friends.ts";
import { rankedDownload, rankedErase } from "./ranked.ts";
import { scoresheetsDownload, scoresheetsErase } from "./scoresheets-store.ts";
import { modeRanksDownload, modeRanksErase } from "./mode-ranks-schema.ts";
import { cond, eraseMoves, ledgerDownload, type Cond } from "./ledger.ts";
import { PAST_KEEP, keptDays } from "./closings.ts";
import { barCutoff, closedBefore, closedIdentityRows, countRows, purchasesDownload, refundsErase } from "./purchases.ts";
import { questDeletes, questsDownload } from "./quests.ts";
import { towerDeletes, towerDownload } from "./tower.ts";
import { towerShopDeletes, towerShopDownload } from "./tower-shop.ts";
import { dungeonDeletes, dungeonDownload } from "./dungeon.ts";
import { pointsBackDownload, pointsBackErase } from "./rank-protection.ts";
import { fightsDownload, fightsErase } from "./recluse-stats.ts";
import { forgetTester } from "./testers.ts";
import { tradeErase, tradesDownload } from "./trades.ts";
import { checksDownload, checksErase } from "./trade-check.ts";
import { counted } from "./query-count.ts";
import { signedInSql } from "./signed-in.ts";

/** What a store's erase needs to know, worked out before the batch. */
export interface EraseContext {
  now: number;
  /** The account is banned, in review or in the engine pool: fair play's file on it stays (with these hashed identities). */
  keepFairPlay: boolean;
  identities: [kind: string, hash: string][];
  /** The account's sign-in identities, hashed (identityHashes), whatever its case: kept in closed_identities when it's closed. */
  signIn: [kind: string, hash: string][];
  /** Who erased it, for fair play's log: "player" (Delete account), "admin:<email>" or "schedule" (an EraseBy's). */
  by: string;
  /** Why, for fair play's log. */
  why: string;
}

/** One store's part of an account: its share of the download, and what deleting the account does to it. */
export interface AccountStore {
  /** Its key in the download. */
  name: string;
  /** The tables it covers (the test checks every table is someone's, or in NO_ACCOUNT_DATA). */
  tables: readonly string[];
  /** The player's rows, for the download. */
  export(sql: Sql, user: User): Promise<unknown>;
  /** The statements that delete the player's rows, or keep what must stay (saying why above); run in one batch. */
  erase(user: User, ctx: EraseContext): Stmt[];
}

const all = (sql: Sql, q: string, ...p: unknown[]) => sql.all<Record<string, unknown>>(q, ...p);
const DAY = 86_400_000;

/** A result's columns in the download (not `held`, which would say fair play is looking at the account; nor `rp_apart`, a device record of fair play's naming other accounts). */
const RESULT_COLUMNS =
  "mode, online, placement, players, team, team_won, avg_score, rating, played_at, brilliant, best_move, cuts, cuts_survived, strikes, strikes_survived, survived, last_stand, boss_elo, boss_id, lobby, ranked, eval_bar, abandoned, play_ms, moves, xp_before, xp_parts, xp_none, xp_rewards, coins, solo_game, forms_beaten, rp, rank_wait, rp_opponents, rp_party, rp_stayed";
/** A kept result's columns (every column but its id and account: a test pins the table's columns, so a new one is seen). */
const KEPT_RESULT = "mode, online, placement, players, team, team_won, avg_score, rating, played_at, brilliant, best_move, cuts, cuts_survived, strikes, strikes_survived, survived, last_stand, boss_elo, boss_id, lobby, ranked, held, eval_bar, abandoned, play_ms, moves, xp_before, xp_parts, xp_none, xp_rewards, coins, solo_game, forms_beaten, rp, rank_wait, rp_opponents, rp_party, rp_stayed, rp_apart";

export const ACCOUNT_STORES: AccountStore[] = [
  {
    // The username and the password (Dec 24; names.ts, passwords.ts): the names that are the account's (as they're compared), and when its
    // password was set. Never the password's hash, which would only help someone guess it. Deleting: both go, and the names are free again.
    name: "username",
    tables: ["name_keys", "passwords"],
    export: async (sql, u) => ({
      names: (await sql.all<{ key: string; at: number }>("SELECT key, at FROM name_keys WHERE user_id = ? ORDER BY at", u.id)) as unknown,
      passwordSet: (await sql.first<{ set_at: number }>("SELECT set_at FROM passwords WHERE user_id = ?", u.id)) ?? null,
    }),
    erase: (u) => [stmt("DELETE FROM name_keys WHERE user_id = ?", u.id), stmt("DELETE FROM passwords WHERE user_id = ?", u.id)],
  },
  {
    // An email typed at sign-up and not confirmed (Dec 24; typed-emails.ts). Deleting: it goes, with the day's count of wrong usernames for it.
    name: "unconfirmedEmail",
    tables: ["typed_emails", "claim_tries"],
    export: (sql, u) =>
      sql.first(
        "SELECT t.email, t.at, c.n AS wrong_usernames, c.since AS wrong_usernames_since FROM typed_emails t LEFT JOIN claim_tries c ON c.email = t.email WHERE t.user_id = ?",
        u.id,
      ),
    erase: (u) => [
      stmt("DELETE FROM claim_tries WHERE email = ? OR email = (SELECT email FROM typed_emails WHERE user_id = ?)", u.email, u.id),
      stmt("DELETE FROM typed_emails WHERE user_id = ?", u.id),
    ],
  },
  {
    name: "signInCode",
    tables: ["email_codes"],
    // The latest code sent to the account's email (never the code itself, only that one was sent).
    export: async (sql, u) => (u.email ? await sql.first("SELECT email, sent_at, expires_at, attempts FROM email_codes WHERE email = ?", u.email) : null),
    erase: (u) => (u.email ? [stmt("DELETE FROM email_codes WHERE email = ?", u.email)] : []),
  },
  {
    // Rank Protection's points back (rank-protection.ts): each time rank points were given back to the player (when, the mode, how
    // many; never the match or whose ban it was). Deleting: they go. Before the results and ranked games below lose the account's name:
    // an account fair play keeps the case of (banned, in review or pooled) lists what its opponents lost to it, paid if a person bans it.
    name: "rankProtection",
    tables: ["rank_protection"],
    export: (sql, u) => pointsBackDownload(sql, u.id),
    erase: (u, { now, keepFairPlay }) => pointsBackErase(u.id, keepFairPlay, now),
  },
  {
    name: "results",
    tables: ["results"],
    export: (sql, u) => all(sql, `SELECT ${RESULT_COLUMNS} FROM results WHERE user_id = ? ORDER BY played_at, id`, u.id),
    // Kept as nobody's, written again with new ids (an old id sits between its match's other rows, which keep the
    // lobby and the time), in no order: only the day, and nothing that could find the match (the lobby, the exact time, a solo
    // game's id) or the player (the rating, a 50 v 50's or Squads' rank points, a 50 v 50's opponents' counts and party), and no rank
    // still to come (`rank_wait`). Another player's 50 v 50 result that names this account as one on a shared device (`rp_apart`) no
    // longer does (Rank Protection's store, above, has listed what it owes first).
    erase: (u) => [
      stmt(
        `UPDATE results SET rp_apart = (SELECT NULLIF(json_group_array(value), '[]') FROM json_each(results.rp_apart) WHERE value <> ?1)
         WHERE rp IS NOT NULL AND rp_apart IS NOT NULL AND lobby IN (SELECT lobby FROM results WHERE user_id = ?1 AND mode = 'crowd' AND lobby IS NOT NULL)
           AND EXISTS (SELECT 1 FROM json_each(results.rp_apart) WHERE value = ?1)`,
        u.id,
      ),
      stmt(
        `INSERT INTO results (user_id, ${KEPT_RESULT})
         SELECT ?, mode, online, placement, players, team, team_won, avg_score, NULL, played_at - played_at % ${DAY}, brilliant, NULL,
           cuts, cuts_survived, strikes, strikes_survived, survived, last_stand, boss_elo, boss_id, NULL, ranked, held, NULL, abandoned,
           play_ms, moves, NULL, xp_parts, xp_none, xp_rewards, coins, NULL, forms_beaten, NULL, NULL, NULL, NULL, NULL, NULL
         FROM results WHERE user_id = ? ORDER BY random()`,
        DELETED_ID,
        u.id,
      ),
      stmt("DELETE FROM results WHERE user_id = ?", u.id),
    ],
  },
  {
    name: "shop",
    tables: ["wallets", "inventory", "equipped", "chat_picks"],
    export: async (sql, u) => ({
      wallet: await sql.first("SELECT coins, crates, crate_keys, xp, boss_picks, boost_crates, boost_minutes, crate_bonus, tickets FROM wallets WHERE user_id = ?", u.id),
      items: await all(sql, "SELECT item_id, acquired_at FROM inventory WHERE user_id = ?", u.id),
      equipped: await all(sql, "SELECT slot, item_id FROM equipped WHERE user_id = ?", u.id),
      chatPicks: await sql.first("SELECT lines, emoji FROM chat_picks WHERE user_id = ?", u.id),
    }),
    // (The wallet and the shop items go with the ledger's store, below, which records each balance closed.)
    erase: (u) => ["equipped", "chat_picks"].map((t) => stmt(`DELETE FROM ${t} WHERE user_id = ?`, u.id)),
  },
  {
    name: "locker",
    tables: ["items", "equipped_items"],
    export: async (sql, u) => ({
      items: await all(sql, "SELECT id, def, color, color2, blemish, seed, crate, fischer, created_at, got_at, no_trade, forged_at FROM items WHERE user_id = ? ORDER BY created_at", u.id),
      equipped: await all(sql, "SELECT slot, item_id FROM equipped_items WHERE user_id = ?", u.id),
    }),
    // (The items go with the ledger's store, below.)
    erase: (u) => [stmt("DELETE FROM equipped_items WHERE user_id = ?", u.id)],
  },
  {
    // Champions (champions.ts, Dec 21): each champion and color bought, with when, and the one worn (its color, and `colors`: primary or secondary).
    name: "champions",
    tables: ["champions", "champion_on"],
    export: async (sql, u) => ({
      champions: await all(sql, "SELECT champion, chroma, got_at, no_trade FROM champions WHERE user_id = ? ORDER BY got_at, champion, chroma", u.id),
      wearing: await sql.first("SELECT champion, chroma, colors FROM champion_on WHERE user_id = ?", u.id),
    }),
    // (The champions go with the ledger's store, below.)
    erase: (u) => [stmt("DELETE FROM champion_on WHERE user_id = ?", u.id)],
  },
  {
    // Scoresheets (scoresheets-store.ts, Dec 17): the etchings on the player's copies (which, the slot, the counts), the forges they got
    // (the tier, when, and when and on which copy they used it) and what their own games added, by game, while it's kept
    // (TRACKERS.voidDays). Deleting: the etchings go with the copies (before the ledger's erase deletes them), and what their games added
    // to copies others hold now stays there, naming nobody. The forges go with the ledger's store, below. The Item Forger quest's Forge
    // Crate (part 4: when got, its pop-up closed, opened and to which copy) goes with the ledger's store too.
    name: "scoresheets",
    tables: ["etchings", "etching_games", "forges", "forge_crates"],
    export: (sql, u) => scoresheetsDownload(sql, u.id),
    erase: (u) => scoresheetsErase(u.id, DELETED_ID),
  },
  {
    // Friend trades (trades.ts, Dec 16): each trade the player was in, still kept (TRADES.keepDays after it ended), with whom, how it
    // ended and what each side gave. Deleting: its open trades are cancelled, and its records stay for the other person's history and a
    // stolen account's case, naming nobody (DELETED_ID).
    name: "trades",
    tables: ["trades", "trade_items"],
    export: (sql, u) => tradesDownload(sql, u.id),
    erase: (u, { now }) => tradeErase(u.id, now, DELETED_ID),
  },
  {
    // The emailed checks passed before trades could bring more items (trade-check.ts, Dec 25): when, and how many items came that week.
    // Deleting: they go, with their newest code's record.
    name: "tradeChecks",
    tables: ["trade_checks"],
    export: checksDownload,
    erase: (u) => checksErase(u),
  },
  {
    // Boss tokens (boss-tokens.ts): how many of each boss's tokens the player has, the tokens their battles dropped (when, and
    // the battle: an online match's lobby code or a solo battle's id), a solo boss battle they have open (when it began), and the
    // boss crates they bought and haven't opened (which, and when: Nov 2; a bonus one's crate starts "bonus:", Nov 24: ledger.ts BONUS_PREFIX).
    name: "bossTokens",
    tables: ["boss_tokens", "boss_token_drops", "solo_battles", "boss_crates"],
    export: async (sql, u) => ({
      tokens: await all(sql, "SELECT boss, n FROM boss_tokens WHERE user_id = ? ORDER BY boss", u.id),
      drops: await all(sql, "SELECT boss, at, battle FROM boss_token_drops WHERE user_id = ? ORDER BY at", u.id),
      soloBattle: await sql.first("SELECT started_at FROM solo_battles WHERE user_id = ?", u.id),
      bossCrates: await all(sql, "SELECT crate, bought_at FROM boss_crates WHERE user_id = ? ORDER BY bought_at", u.id),
    }),
    // (The tokens and boss crates go with the ledger's store, below.)
    erase: (u) => ["boss_token_drops", "solo_battles"].map((t) => stmt(`DELETE FROM ${t} WHERE user_id = ?`, u.id)),
  },
  {
    // XP (xp.ts, Nov 9): the solo game the server is timing (when it began, and a test's minutes; since Nov 22, when it became real
    // past SOLO_ABANDON.minMoves and what its loss would record: the mode, players, team, boss and tier). The XP itself is the wallet's
    // (above, with its ledger rows below), and each game's is on its result (its time, moves, XP and rewards). Phase 2 (Nov 9): the
    // series crates you hold (the daily reward's and levels'; a bonus one's crate starts "bonus:", Nov 24; the boss crates to pick are the
    // wallet's `boss_picks`, above).
    name: "xp",
    tables: ["solo_games", "series_crates"],
    export: async (sql, u) => ({
      soloGame: await sql.first("SELECT started_at, test_minutes, real_at, mode, players, team, boss_id, boss_elo, boss_level FROM solo_games WHERE user_id = ?", u.id),
      seriesCrates: await all(sql, "SELECT crate, n FROM series_crates WHERE user_id = ? ORDER BY crate", u.id),
    }),
    // (The series crates go with the ledger's store, below.)
    erase: (u) => [stmt("DELETE FROM solo_games WHERE user_id = ?", u.id)],
  },
  {
    // The Battle Tower (tower.ts, Nov 19): your climbs (each one's kind, the floor it's on or ended on, how it ended, the bosses of
    // every floor dealt, when it began and last changed, when a floor under way began, the last floor result your device sent), your best floor of each kind and
    // the bosses you unlocked (by beating them there, Nov 27, or Santa by his Holiday Dungeon match, Dec 21), with when, and each boss's farewell you've seen in the floor
    // room, with when (`farewellSeen`, Nov 29). Never a
    // run's seed or the bosses still to deal: they're the game's dealing, not about you (and would show the floors to come). The shop
    // (Dec 5, tower-shop.ts): your tickets (the wallet's too, above), the items you carry, how many floors its counter has re-rolled for and
    // the spots bought at its counter now (`shopBought`, Dec 8).
    // Each climb lists the lives bought for it (`extra`, Extra Life) and the Queen's Returns that landed on it (`queens`; Dec 7).
    name: "tower",
    tables: ["tower_runs", "tower_best", "boss_unlocks", "tower_items", "tower_shop"],
    export: async (sql, u) => ({ ...(await towerDownload(sql, u.id)), shop: await towerShopDownload(sql, u.id) }),
    // (The tickets and carried items go with the ledger's store, below.)
    erase: (u) => [...towerDeletes(u.id), ...towerShopDeletes(u.id)],
  },
  {
    // The Holiday Dungeon (dungeon.ts, Dec 18): your run through each dungeon's maze as last saved (where you stand, the minions beaten,
    // your tokens and extra life, the presents opened, the tiles seen and walked, the piece lit and your last move's way, the pieces picked
    // up, the wall of ice down) and when. Never a fight under way. Deleting: they go.
    name: "dungeon",
    tables: ["dungeon_runs"],
    export: (sql, u) => dungeonDownload(sql, u.id),
    erase: (u) => dungeonDeletes(u.id),
  },
  {
    // The engine server's per-account cap (engine-calls.ts, Nov 10): how many times today the account called its open routes.
    name: "engineCalls",
    tables: ["engine_calls"],
    export: async (sql, u) => ({ today: await all(sql, "SELECT day, n FROM engine_calls WHERE user_id = ? ORDER BY day", u.id) }),
    erase: (u) => [stmt("DELETE FROM engine_calls WHERE user_id = ?", u.id)],
  },
  {
    // Quests (quests.ts, Nov 9, phase 3): your dailies and weekly (which, when dealt and finished, the target), each game that moved
    // one (its key and when), and the day and week last dealt and the day a reroll dealt each one. What they paid is in the ledger, below.
    name: "quests",
    tables: ["quests", "quest_progress", "quest_days", "quest_games"],
    export: (sql, u) => questsDownload(sql, u.id),
    erase: (u) => questDeletes(u.id),
  },
  {
    // The Welcome Champion Capsule (champion-capsule.ts, Dec 21): when they got it, when they opened it and what it gave, and when they had
    // watched it open. (It goes with the ledger's store, below.)
    name: "championCapsule",
    tables: ["champion_capsules"],
    export: async (sql, u) => (await sql.first<Record<string, unknown>>("SELECT granted_at, opened_at, champion, chroma, shown_at FROM champion_capsules WHERE user_id = ?", u.id)) ?? {},
    erase: () => [],
  },
  {
    // The Welcome Crates (welcome.ts, Nov 6; Nov 27: the first on the first visit, the second at 25 finished games): for each, when the player earned it and the finished
    // games counted then, when they closed its notice, and when they opened it and the ride it gave (that ride is in their items).
    name: "welcomeCrate",
    tables: ["welcome_crates"],
    export: async (sql, u) => ({
      welcomeCrates: await all(sql, "SELECT milestone, granted_at, games, seen_at, opened_at, item_id, def FROM welcome_crates WHERE user_id = ? ORDER BY milestone", u.id),
    }),
    // (They go with the ledger's store, below.)
    erase: () => [],
  },
  {
    // The tutorials (tutorial.ts, Dec 23): each part the player started, when, and when they first played it to its end.
    name: "tutorials",
    tables: ["tutorials"],
    export: async (sql, u) => ({ parts: await all(sql, "SELECT part, started_at, finished_at FROM tutorials WHERE user_id = ? ORDER BY started_at", u.id) }),
    erase: (u) => [stmt("DELETE FROM tutorials WHERE user_id = ?", u.id)],
  },
  {
    // Santa's prize (santa-match.ts, Dec 18): a win against Santa whose Claus Crate waits for a person's look, or waited: the match, when,
    // and how it was decided (not the reason, which is fair play's: as its file, below). The crate itself, once granted, is in their items.
    // And the matches against him they started in the last day (the two limits' rows, santa-schema.ts): when each began.
    name: "santaPrize",
    tables: ["claus_crate_holds", "santa_matches"],
    export: async (sql, u) => ({
      clausCrateHold: await sql.first("SELECT match_id, held_at, status, decided_at FROM claus_crate_holds WHERE user_id = ?", u.id),
      santaMatches: await all(sql, "SELECT lobby, at AS started_at, over_at FROM santa_matches WHERE user_id = ? ORDER BY at", u.id),
    }),
    erase: (u) => [stmt("DELETE FROM claus_crate_holds WHERE user_id = ?", u.id), stmt("DELETE FROM santa_matches WHERE user_id = ?", u.id)],
  },
  {
    // The Abominable Snowman's side quest (snowman-quest.ts, Dec 21), as Santa's: a win whose golden present waits for a person's look, or
    // waited, and the matches against him started in the last day (snowman-schema.ts). His wall broken, and the present once granted,
    // are in the ledger and their items (the champion it gives is in `champions`; `snowman_champion_shown`: when its opening was watched).
    name: "snowmanQuest",
    tables: ["snowman_prize_holds", "snowman_matches", "snowman_champion_shown"],
    export: async (sql, u) => ({
      goldenPresentHold: await sql.first("SELECT match_id, held_at, status, decided_at FROM snowman_prize_holds WHERE user_id = ?", u.id),
      snowmanMatches: await all(sql, "SELECT lobby, at AS started_at, over_at FROM snowman_matches WHERE user_id = ? ORDER BY at", u.id),
      snowmanChampionShown: await sql.first("SELECT shown_at FROM snowman_champion_shown WHERE user_id = ?", u.id),
    }),
    erase: (u) => [stmt("DELETE FROM snowman_prize_holds WHERE user_id = ?", u.id), stmt("DELETE FROM snowman_matches WHERE user_id = ?", u.id), stmt("DELETE FROM snowman_champion_shown WHERE user_id = ?", u.id)],
  },
  {
    // The Weekly Cup (events.ts, Dec 3): each event the player signed up for (the name they played under, when they signed up and checked
    // in, paused, withdrew, disqualified, their place), each game they played in one (the round, board, their color, the opponent's name,
    // the result), each prize (place, coins, the chest, paid or not) and their secret chest (when won and opened, the ride it gave: in their
    // items). Deleting: past standings keep a "Deleted player" in their place (a new random id, the same in each of their events' rows), so
    // other players' results and tiebreaks stand; the chest goes with the ledger's store, below; the admins' log names them no more.
    name: "weeklyCup",
    tables: ["event_entries", "event_games", "event_payouts", "event_chests"],
    export: async (sql, u) => ({
      entries: await all(sql, "SELECT event_id, name, registered_at, checked_in_at, paused, withdrawn_at, struck, place FROM event_entries WHERE user_id = ? ORDER BY registered_at", u.id),
      games: await all(
        sql,
        `SELECT g.event_id, g.round, g.board, CASE WHEN g.white_id = ?1 THEN 'white' ELSE 'black' END AS color, o.name AS opponent, g.result, g.reason, g.ended_at
         FROM event_games g LEFT JOIN event_entries o ON o.event_id = g.event_id AND o.user_id = CASE WHEN g.white_id = ?1 THEN g.black_id ELSE g.white_id END
         WHERE g.white_id = ?1 OR g.black_id = ?1 ORDER BY g.event_id, g.round`,
        u.id,
      ),
      prizes: await all(sql, "SELECT event_id, place, coins, paid_coins, chest, status, paid_at FROM event_payouts WHERE user_id = ? ORDER BY event_id", u.id),
      chest: await sql.first("SELECT event_id, granted_at, opened_at, item_id, def FROM event_chests WHERE user_id = ?", u.id),
    }),
    erase: (u, { now }) => {
      const ghost = `deleted-${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
      return [
        // (Deleted mid-event: withdrawn, so the next round never pairs anyone against a player who's gone.)
        stmt("UPDATE event_entries SET withdrawn_at = ? WHERE user_id = ? AND withdrawn_at IS NULL AND event_id IN (SELECT id FROM events WHERE status = 'running')", now, u.id),
        stmt("UPDATE event_entries SET user_id = ?, name = 'Deleted player' WHERE user_id = ?", ghost, u.id),
        stmt("UPDATE event_games SET white_id = ? WHERE white_id = ?", ghost, u.id),
        stmt("UPDATE event_games SET black_id = ? WHERE black_id = ?", ghost, u.id),
        stmt("UPDATE event_payouts SET user_id = ? WHERE user_id = ?", ghost, u.id),
        stmt("UPDATE event_log SET detail = replace(detail, ?, ?) WHERE instr(detail, ?) > 0", u.id, ghost, u.id),
      ];
    },
  },
  {
    // Beta testers (testers.ts, Dec 23): the address an admin added, their note and the account it marks. Internal, so the download only says
    // that such records are left out (DOWNLOAD_ABOUT, the same words for everyone). Deleting: all of it goes but the address's hash once its
    // starting coins were given, so they're given once ever.
    name: "testing",
    tables: ["testers"],
    export: async () => ({}),
    erase: (u) => forgetTester(cond("user_id = ? OR email = ?", u.id, u.email)),
  },
  {
    // The Control Room (control-passkeys.ts, Dec 31): an admin's devices for signing in to it (each one's public key and name), the
    // questions waiting for one, and the sign-ins and device changes. The download lists the devices and what happened (only an admin's account has any). Deleting: they go.
    name: "controlRoom",
    tables: ["control_keys", "control_asks", "control_door"],
    export: async (sql, u) => ({ devices: await all(sql, "SELECT name, added_at, used_at, removed_at FROM control_keys WHERE user_id = ? ORDER BY added_at", u.id), door: await all(sql, "SELECT at, what FROM control_door WHERE user_id = ? ORDER BY id", u.id) }),
    erase: (u) => [stmt("DELETE FROM control_keys WHERE user_id = ?", u.id), stmt("DELETE FROM control_asks WHERE user_id = ?", u.id), stmt("DELETE FROM control_door WHERE user_id = ?", u.id)],
  },
  {
    // Purchases (purchases.ts, Nov 26, payments PR 5): each coin pack the player began to buy or bought (the pack, its coins and how
    // many are unspent, the price and tax, Stripe's payment reference, the card's country, paid, refunded or disputed, when), and each
    // refund (its kind, money and coins, Stripe's reference, its state, the comment they wrote, when). The account's own columns for
    // buying (the age band, refunds and chargebacks counted, a hold's end, closed) are in `account`. And what an admin did to its payments
    // (PR 10's log: what and when, never who, and never the admin's own words for why, the log's `reason` (Dec 17, a trade's reversal): a
    // person answers a request for those, as the privacy policy says of the reasons behind moderators' decisions). Deleting: both are
    // sales records, kept for tax as DELETED_ID's, naming nobody: the purchases by the ledger's part (below), the refunds here, without
    // the comment; the admins' log with them, with only the day and without its `reason`. A closed account
    // (the 2nd chargeback) also leaves its email and Google id hashed in closed_identities, with no account (Dec 2), so a new account made
    // with either can't buy; the download says whether this account's are there (`closedAccountBefore`), never another account's.
    name: "purchases",
    // (Dec 3, the money review's issue 4: its refunds and chargebacks counted and its hold, kept by its hashed email and Google id in
    // payment_counts, so the next account made with either takes them back: deleting doesn't start them over. purchases.ts countRows. A
    // balance below zero too (Dec 23), read from the wallet: so this store's erase comes before the ledger's, which takes the wallet.)
    tables: ["purchases", "refunds", "payments_log", "closed_identities", "payment_counts"],
    export: async (sql, u) => ({ ...(await purchasesDownload(sql, u.id)), closedAccountBefore: await closedBefore(sql, u, Date.now()) }),
    erase: (u, { now, signIn }) => [
      ...refundsErase(u.id, DELETED_ID),
      ...countRows(signIn, u.id, now),
      // (Only while it's closed as the batch runs: a Reopen meanwhile refuses an erase by its guard anyway. Its closing chargeback wrote
      // them already; this refreshes `at` to the erase's time, which the barYears count from.)
      ...closedIdentityRows(signIn, u.id, now),
    ],
  },
  {
    // The ledger (ledger.ts, Nov 6): every change to the player's coins, crates, crate keys, tokens, shop items, crate items, boss
    // crates and Welcome Crates (what, how many, why, from which game, battle or crate, and when). Deleting: every balance above is
    // closed in it and goes (wallets, inventory, items, boss_tokens, boss_crates, welcome_crates), then the account's ledger id; the
    // ledger's rows stay, naming nobody (it's append-only).
    name: "ledger",
    tables: ["ledger", "ledger_accounts"],
    export: (sql, u) => ledgerDownload(sql, u.id),
    // (Purchases, Nov 26: kept as DELETED_ID's, their unspent coins closed with the rest: eraseMoves.)
    erase: (u, { now }) => eraseMoves(u.id, now, DELETED_ID),
  },
  {
    // Boingo's claw machine (claw.ts, Nov 6): every play the player made (which boss's token, won or not, the crate it won, when).
    name: "claw",
    tables: ["claw_plays"],
    export: async (sql, u) => ({ plays: await all(sql, "SELECT boss, won, crate, at FROM claw_plays WHERE user_id = ? ORDER BY at", u.id) }),
    erase: (u) => [stmt("DELETE FROM claw_plays WHERE user_id = ?", u.id)],
  },
  {
    // The Hidden Boss's fights (recluse-stats.ts, Dec 14): each online fight against him the player was in at its start (when, where,
    // their rating then, how far the fight got and how it ended). Deleting: their rows go; each fight's own row stays, its numbers
    // naming nobody (recluse_fights, in NO_ACCOUNT_DATA), so his numbers stay right.
    name: "hiddenBoss",
    tables: ["recluse_fighters"],
    export: async (sql, u) => ({ fights: await fightsDownload(sql, u.id) }),
    erase: (u) => fightsErase(u.id),
  },
  {
    // Reports about players (fair play's sheet). The download has the ones the player made; deleting removes those
    // and the ones about them. A report of a town chat line keeps the line's text and time (`line`, `line_at`), and a chat
    // report the reported player's typed lines (`lines`): they're the reported player's words, so the reporter's download
    // leaves them out, and they go with either account.
    name: "reports",
    tables: ["reports"],
    export: async (sql, u) => ({ made: await all(sql, "SELECT target, reason, match, at FROM reports WHERE reporter = ? ORDER BY at", u.id) }),
    erase: (u) => [stmt("DELETE FROM reports WHERE reporter = ? OR target = ?", u.id, u.id)],
  },
  {
    // Friends, requests, blocks, invites and the caps' counts (friends.ts; docs/areas/accounts.md, "Data stored by
    // friends"). The settings are on the account (users.allow_invites, hide_online). Who has blocked the player isn't
    // in the download, as the app never shows it either. A closed account's name isn't given, as for an opponent in ranked's
    // games (ranked.ts rankedDownload): it's seen as a deleted one (Dec 2). Its rows stay, as they're still kept.
    name: "friends",
    tables: ["friends", "friend_requests", "blocks", "invites", "friend_limits"],
    export: async (sql, u) => {
      const named = (q: string) => all(sql, q, u.id);
      return {
        friends: await named("SELECT f.friend_id AS id, u.name, f.since FROM friends f LEFT JOIN users u ON u.id = f.friend_id AND u.closed_at IS NULL WHERE f.user_id = ? ORDER BY f.since"),
        requestsSent: await named("SELECT r.to_id AS id, u.name, r.at FROM friend_requests r LEFT JOIN users u ON u.id = r.to_id AND u.closed_at IS NULL WHERE r.from_id = ? ORDER BY r.at"),
        requestsReceived: await named("SELECT r.from_id AS id, u.name, r.at FROM friend_requests r LEFT JOIN users u ON u.id = r.from_id AND u.closed_at IS NULL WHERE r.to_id = ? ORDER BY r.at"),
        blocked: await named("SELECT b.blocked_id AS id, u.name, b.at FROM blocks b LEFT JOIN users u ON u.id = b.blocked_id AND u.closed_at IS NULL WHERE b.user_id = ? ORDER BY b.at"),
        invitesSent: await named("SELECT i.to_id AS id, u.name, i.kind, i.code, i.at, i.expires_at FROM invites i LEFT JOIN users u ON u.id = i.to_id AND u.closed_at IS NULL WHERE i.from_id = ?"),
        invitesReceived: await named("SELECT i.from_id AS id, u.name, i.kind, i.code, i.at, i.expires_at FROM invites i LEFT JOIN users u ON u.id = i.from_id AND u.closed_at IS NULL WHERE i.to_id = ?"),
        limits: await named("SELECT kind, window_start, n FROM friend_limits WHERE user_id = ?"),
      };
    },
    // Both sides: their friendships, requests, blocks and invites go from everyone's lists.
    erase: (u) => socialDeletes(u.id),
  },
  {
    // Ranked 1 v 1 (ranked.ts): the player's rank (the hidden rating too: it's theirs), their marks for leaving early, and their kept games, each with
    // the opponent's name. Deleting: the rank goes, and in the games kept for a while the player becomes the shared id
    // "deleted" (the opponent's games stay theirs). Fair play's check of a game (`checked`), the summary
    // kept of it (`kept`) and its page switches (`away`) aren't in the download, as the rest of detection's records.
    name: "ranked1v1",
    tables: ["ranked_1v1", "ranked_1v1_games", "ranked_conduct"],
    export: (sql, u) => rankedDownload(sql, u.id),
    erase: (u) => rankedErase(u.id),
  },
  {
    // The mode ranks (Nov 30: 50 v 50; mode-ranks.ts): each mode's hidden rating, record, ladder and peak, and its last counted match.
    // Deleting: they go. (Their marks for leaving a match early are the ranked store's `leaves`, each with its mode; each result's
    // rank points are on its row, and go with it.)
    name: "modeRanks",
    tables: ["ranked_modes"],
    export: (sql, u) => modeRanksDownload(sql, u.id),
    erase: (u) => modeRanksErase(u.id),
  },
  {
    // Error records and the feedback sheet's reports (problems.ts). A bug report carries the account (if signed in);
    // feedback and ideas carry none, so they can't be found and expire with the rest (OPS.store.keepDays). An error
    // record keeps the account inside its latest sample (JSON), so deleting takes the id out and leaves the count.
    name: "problemReports",
    tables: ["ops_reports", "ops_errors"],
    export: async (sql, u) => ({
      reports: await all(sql, "SELECT id, at, kind, version, note, diag FROM ops_reports WHERE account = ? ORDER BY at", u.id),
      errors: await all(
        sql,
        "SELECT hour, kind, message, version, last_seen, sample FROM ops_errors WHERE json_valid(sample) AND json_extract(sample, '$.account') = ? ORDER BY hour",
        u.id,
      ),
    }),
    erase: (u) => [
      stmt("DELETE FROM ops_reports WHERE account = ?", u.id),
      stmt("UPDATE ops_errors SET sample = json_set(sample, '$.account', NULL) WHERE json_valid(sample) AND json_extract(sample, '$.account') = ?", u.id),
    ],
  },
  {
    // Messages sent to us from the form at /contact, and our answers (contact.ts), those sent signed out with the account's email too
    // (never another account's that typed this address).
    // Not in the download: who answered, and what we did about it. Deleting: they go.
    name: "contactMessages",
    tables: ["contact_messages"],
    export: async (sql, u) => all(sql, "SELECT at, topic, message, email, CASE WHEN status = 'answered' THEN answer END AS answer, CASE WHEN status = 'answered' THEN done_at END AS answered_at FROM contact_messages WHERE user_id = ? OR (user_id IS NULL AND email = ?) ORDER BY at", u.id, u.email),
    erase: (u) => [stmt("DELETE FROM contact_messages WHERE user_id = ? OR (user_id IS NULL AND email = ?)", u.id, u.email)],
  },
  {
    // Chat moderation (chat-mod.ts; docs/areas/chat.md, "What's stored"). The download has the decisions about the
    // player's chat as they see them: a warning or a chat ban, its end, the note to them. The moderators' reasons and
    // names are left out (a person answers a request for them). Deleting removes every decision: a chat ban is the
    // account's alone (unlike fair play's ban, it never follows an email to a new account), so nothing outlives it.
    name: "chatModeration",
    tables: ["chat_mod_log"],
    export: async (sql, u) => ({
      decisions: await all(sql, "SELECT at, action, until, note, ended_at FROM chat_mod_log WHERE user_id = ? ORDER BY at, id", u.id),
    }),
    erase: (u) => [stmt("DELETE FROM chat_mod_log WHERE user_id = ?", u.id)],
  },
  {
    // The download has what the player already sees of fair play (banned or not, their appeals and the replies). The
    // detection's own records (judged moves, scores, case notes, reports about them, device markers, the boss results guard's
    // battles and flag, the 1 v 1 level and its rating trail, the full file, the silent pool's row and Rank Protection's events) are left out, as they'd
    // show how cheating is found: a person answers a request for them (the privacy policy says so). The boss results guard's go with the
    // account whatever its case (fairplay-bosses.ts: never a ban or the pool's). The pool's row and the events (HunChess AntiCheat,
    // fairplay-pool.ts) outlive the account with its case (banned, in review or pooled: a person can still decide it, and a ban's points
    // back still reach the players it beat); otherwise they go, and another player's event names nobody in its place.
    name: "fairPlay",
    tables: ["fairplay_cases", "fairplay_log", "fairplay_matches", "fairplay_identities", "fairplay_devices", "fairplay_appeals", "fairplay_bosses", "fairplay_boss_flags", "fairplay_duel", "fairplay_duel_trail", "fairplay_duel_noticed", "fairplay_files", "fairplay_looked", "anticheat_pool", "anticheat_events", "judge_replays"],
    export: async (sql, u) => ({
      banned: (await caseOf(sql, u.id))?.status === "banned",
      appeals: await all(sql, "SELECT at, text, status, decided_at, reply FROM fairplay_appeals WHERE user_id = ? ORDER BY at", u.id),
    }),
    erase: (u, ctx) => {
      const { now, keepFairPlay, identities } = ctx;
      const gone = [
        ...["fairplay_matches", "fairplay_appeals", "fairplay_bosses", "fairplay_boss_flags", "fairplay_duel", "fairplay_duel_trail", "fairplay_duel_noticed", "fairplay_files"].map((t) => stmt(`DELETE FROM ${t} WHERE user_id = ?`, u.id)),
        stmt("DELETE FROM fairplay_looked WHERE a = ?1 OR b = ?1", u.id),
        // (Another player's battle that this account's device hosted keeps the battle, not who it was.)
        stmt("UPDATE fairplay_bosses SET host = NULL WHERE host = ?", u.id),
        // (A judges' check waiting for its replay (judge-replays.ts, at most a day) loses this account, and still checks the other judge's.)
        stmt(
          "UPDATE judge_replays SET accounts = (SELECT json_group_array(value) FROM json_each(judge_replays.accounts) WHERE value <> ?) WHERE EXISTS (SELECT 1 FROM json_each(judge_replays.accounts) WHERE value = ?)",
          u.id,
          u.id,
        ),
      ];
      if (!keepFairPlay)
        return [
          ...gone,
          ...["fairplay_cases", "fairplay_log", "fairplay_identities", "fairplay_devices", "anticheat_pool", "anticheat_events"].map((t) => stmt(`DELETE FROM ${t} WHERE user_id = ?`, u.id)),
          stmt("UPDATE anticheat_events SET opp = NULL WHERE opp = ?", u.id),
        ];
      // Banned, in review or pooled: the file outlives the account, with its identities as they are now (each in its own row;
      // a ban's are already there), so a new account made with one is caught (banCheck). In review or pooled, its identities and device
      // markers go FAIRPLAY.deletedKeepDays after this, or when a person decides it (fairplay.ts purgeEvidence, setCase); a ban's stay.
      return [
        ...gone,
        ...identities.map(([kind, hash]) => stmt("INSERT OR IGNORE INTO fairplay_identities (kind, hash, user_id, at) VALUES (?, ?, ?, ?)", kind, hash, u.id, now)),
        stmt("INSERT INTO fairplay_log (user_id, at, action, by, reason) VALUES (?, ?, 'account deleted', ?, ?)", u.id, now, ctx.by, `${ctx.why}; its case, log, hashed identities and device markers are kept`),
      ];
    },
  },
];

/** Tables with nothing about any player, and why (the test checks every table is here or in ACCOUNT_STORES). */
export const NO_ACCOUNT_DATA: Record<string, string> = {
  live_lobbies: "running lobbies for the live line: codes, modes and counts",
  queue_waits: "how long the queue took: mode, time, players, wait",
  fairplay_budget: "the deep re-check's searches per day",
  engine_usage: "the engine server's searches per day (engine.ts)",
  meta: "the schema's version",
  control_codes: "the Control Room's used set-up codes, hashed (control-passkeys.ts)",
  email_claims: "an address someone just proved is theirs, for the 10 minutes they're asked which account gave it, before any sign-in (typed-emails.ts)",
  password_tries: "wrong passwords this hour, by a keyed hash that names nobody (passwords.ts); gone within the hour and a quarter",
  events: "each week's Weekly Cup: its start, status and settings (events.ts)",
  event_log: "admins' actions on the Weekly Cup (an account's id in a prize decision is replaced when the account is deleted: weeklyCup's erase)",
  recluse_fights:
    "each online fight against the Hidden Boss: when, where, its team's size and average rating, his settings and how far it got, naming nobody (its people are in recluse_fighters: the hiddenBoss store)",
};

/** The account itself (users) and its sessions: first in the download, last to go. */
const ACCOUNT_TABLES = ["users", "sessions"] as const;
/** Every table this file covers (for the test). */
export const COVERED_TABLES = [...ACCOUNT_TABLES, ...ACCOUNT_STORES.flatMap((s) => s.tables)];

/** Times in the download as dates, not milliseconds. */
const readable = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(readable);
  if (!v || typeof v !== "object") return v;
  return Object.fromEntries(
    Object.entries(v).map(([k, x]) => [k, typeof x === "number" && /(^|_)(at|seen|until|start|since|hour)$/.test(k) && x > 1e11 ? new Date(x).toISOString() : readable(x)]),
  );
};

export const DOWNLOAD_ABOUT =
  "Everything HunChess keeps about your account, as of exportedAt. Times are UTC. Fair play's detection records (judged moves, match scores, case notes, reports about you, device markers), chat moderators' reasons and names, and our team's own notes on testing the game aren't included: email support@hunchess.com for them, and a person will answer.";

/** "Download my data": everything kept about the account, readable. `extra`: what Durable Objects hold (the live hub's). */
export async function accountDownload(sql: Sql, user: User, now: number, extra: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {
    exportedAt: new Date(now).toISOString(),
    about: DOWNLOAD_ABOUT,
    // (Without the old age question's column, empty for everyone since Dec 24.)
    account: await sql.first<Record<string, unknown>>("SELECT * FROM users WHERE id = ?", user.id).then((u) => u && (({ age_ok_at: _, ...kept }) => kept)(u)),
    sessions: await all(sql, "SELECT created_at, expires_at FROM sessions WHERE user_id = ? ORDER BY created_at", user.id),
  };
  for (const s of ACCOUNT_STORES) out[s.name] = await s.export(sql, user);
  return readable({ ...out, ...extra }) as Record<string, unknown>;
}

/**
 * An erase that isn't the player's own Delete account (Dec 2, docs/decisions/2026-12-02-closed-accounts.md): an admin's Erase of a
 * closed or banned account (payments-admin.ts eraseAccount), or the schedule's of an account closed its days ago (closings.ts;
 * eraseClosed). The same delete path, with its own first statement: the payments_log row (`action`, `detail`: days only, never a time
 * of day), written only while the account still meets `guard` (SQL on its users row) and its fair-play case is as read; otherwise the
 * row's `by` is NULL, which the table refuses, so the whole batch is refused and nothing changes (a Reopen, a ban lifted or the account
 * erased meanwhile). The row then becomes the shared deleted account's with only its day, as every payments_log row of the account does
 * (purchases.ts refundsErase, later in the same batch).
 */
export interface EraseBy {
  /** "admin:<email>" or "schedule": in the payments_log row and fair play's log. */
  by: string;
  /** Why, in fair play's log when its file is kept ("an admin erased the account", say). */
  why: string;
  guard: Cond;
  action: string;
  detail: string;
}

/** The erase's first statement (EraseBy): its log row, or the batch refused. */
function eraseGuard(userId: string, status: string | null, e: EraseBy, now: number): Stmt {
  return stmt(
    `INSERT INTO payments_log (at, by, user_id, action, detail)
     SELECT ?, CASE WHEN EXISTS (SELECT 1 FROM users WHERE id = ? AND (${e.guard.sql})) AND (SELECT status FROM fairplay_cases WHERE user_id = ?) IS ? THEN ? END, ?, ?, ?`,
    now,
    userId,
    ...e.guard.params,
    userId,
    status,
    e.by,
    userId,
    e.action,
    e.detail,
  );
}

/**
 * Deletes an account: every store's statements, then the account and its sessions (signed out on every device), in
 * one batch, so it's all or nothing. What stays and why: this file's header. `erasedBy`: an admin's or the schedule's erase (EraseBy),
 * refused (it throws, nothing changed) when the account no longer meets its guard.
 */
export async function deleteAccount(sql: Sql, user: User, now: number, opts: { purgeFairPlay?: boolean; erasedBy?: EraseBy; guard?: Stmt; why?: string } = {}): Promise<{ keptFairPlay: boolean }> {
  const status = (await caseOf(sql, user.id))?.status ?? null;
  // (`purgeFairPlay`: a test account, deleted by an admin's call (test-accounts.ts): its case was never evidence about a person.)
  const kept = (s: string | null) => !opts.purgeFairPlay && (s === "banned" || s === "review" || s === "pool");
  const keepFairPlay = kept(status);
  const e = opts.erasedBy;
  const signIn = await identityHashes(user);
  const ctx: EraseContext = {
    now,
    keepFairPlay,
    identities: keepFairPlay ? signIn : [],
    signIn,
    by: e?.by ?? (opts.guard ? "schedule" : "player"),
    why: e?.why ?? opts.why ?? "the player deleted their account",
  };
  // (A ban stands whatever arrives at the same moment, Dec 24: refused, as by `guard` below, and read again unless the file is to be kept, or
  // not, as read. An EraseBy's own guard asks it.)
  const same = stmt(
    "INSERT INTO meta (key, value) SELECT 'erase-guard', NULL WHERE EXISTS (SELECT 1 FROM fairplay_cases WHERE user_id = ? AND status IN ('banned', 'review', 'pool')) <> ?",
    user.id,
    keepFairPlay ? 1 : 0,
  );
  const writes = [
    ...(e ? [eraseGuard(user.id, status, e, now)] : opts.purgeFairPlay ? [] : [same]),
    // (`guard`: a statement that fails, refusing the whole batch, unless the account still qualifies: the idle guests' purge, below.)
    ...(opts.guard ? [opts.guard] : []),
    ...ACCOUNT_STORES.flatMap((s) => s.erase(user, ctx)),
    stmt("DELETE FROM users WHERE id = ?", user.id),
    stmt("DELETE FROM sessions WHERE user_id = ?", user.id),
  ];
  try {
    await sql.batch(writes);
  } catch (err) {
    // (Refused by `same`: read again. By the caller's own guard, with the file as read: the caller's to handle.)
    if (e || !guardRefused(err) || (opts.guard && kept((await caseOf(sql, user.id))?.status ?? null) === keepFairPlay)) throw err;
    return deleteAccount(sql, user, now, opts);
  }
  sessionEnded();
  return { keptFairPlay: keepFairPlay };
}

/**
 * SQL on a users row: a guest (no way in: signed-in.ts) and not a test account, a resident or the shared `deleted` id. Its
 * first term is users_idle_guest's WHERE (accounts.ts), so the purge reads that index.
 */
const IDLE_GUEST = `NOT ${signedInSql()} AND COALESCE(test, 0) = 0 AND COALESCE(resident, 0) = 0 AND id <> '${DELETED_ID}'`;

/**
 * Idle guests erased (Dec 3, the accounts audit's issue 4: every cookieless first visit makes a guest account, and none was ever erased): a
 * guest unused GUEST.idleDays days goes as "Delete account" erases an account (every store's part, its sessions and device links; its results
 * stay without it, and a fair-play file only if banned or in review), at most GUEST.purgePerRun a run of the Worker's 15-minute schedule,
 * the longest unused first, each in its own batch. Each batch starts with a guard that writes nothing and fails unless the guest is still
 * an idle guest (it came back, or signed in, between the read and the batch): then nothing of it changes, and the run goes on. The next
 * guest is started only while it has spent less than `queries` of D1's (its share of the scheduled run's, index.ts).
 */
export async function purgeIdleGuests(db: Sql, now: number, failed?: (e: unknown) => void, queries = Infinity): Promise<{ erased: number; kept: number }> {
  const { sql, used } = counted(db);
  const before = now - GUEST.idleDays * DAY;
  const due = await sql.all<User>(
    `SELECT id, name, icon, email, google_sub, pass_at, created_at, pawn_color, resident FROM users WHERE ${IDLE_GUEST} AND last_seen < ? ORDER BY last_seen LIMIT ?`,
    before,
    GUEST.purgePerRun,
  );
  let erased = 0;
  let kept = 0;
  for (const user of due) {
    if (used() >= queries) break;
    // (The guard: meta.value is NOT NULL, so this inserts nothing while the guest is still idle, and fails the batch once it isn't.)
    const guard = stmt(`INSERT INTO meta (key, value) SELECT 'idle-guest-guard', NULL WHERE NOT EXISTS (SELECT 1 FROM users WHERE id = ? AND ${IDLE_GUEST} AND last_seen < ?)`, user.id, before);
    try {
      await deleteAccount(sql, user, now, { guard, why: `a guest unused for ${GUEST.idleDays} days` });
      erased++;
    } catch (e) {
      const still = await sql.first<{ id: string }>(`SELECT id FROM users WHERE id = ? AND ${IDLE_GUEST} AND last_seen < ?`, user.id, before).catch(() => null);
      if (still) {
        failed?.(e);
        // (Tried again a day later, behind the guests due by then, so a few that keep failing never hold up the rest: the review of #1193, N6.)
        await sql.run("UPDATE users SET last_seen = ? WHERE id = ?", before + DAY, user.id).catch(() => undefined);
      }
      kept++;
    }
  }
  return { erased, kept };
}

/**
 * A failed scheduled erase's mark (the review of #1154, S2): one payments_log row per account, its `op_id` this and the account's id,
 * its `at` the last failure. The schedule tries accounts without one first, then the ones whose last failure is oldest, so a few that
 * keep failing never hold up the rest. Visible on the account's page and in the morning digest (alerts.ts). The erase that finally
 * succeeds keeps it with the account's other payments_log rows (purchases.ts refundsErase: the deleted account's, its day only, no
 * op_id), so a mark left means the account is still waiting.
 */
export const ERASE_FAILED_OP = "erasefail:";

/** A failed scheduled erase's mark (ERASE_FAILED_OP), written or moved to `now`, while the account is still there and due. */
const markFailed = (sql: Sql, id: string, now: number, days: number) =>
  sql.run(
    `INSERT INTO payments_log (at, by, user_id, action, detail, op_id)
     SELECT ?, 'schedule', ?, 'erase failed', ?, ? || ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ? AND ${PAST_KEEP})
     ON CONFLICT (op_id) DO UPDATE SET at = excluded.at`,
    now,
    id,
    `${days} days after its closing, the scheduled erase failed: nothing was erased, and it's tried again after the others due (the error is on /admin/ops)`,
    ERASE_FAILED_OP,
    id,
    id,
    now,
  );

/**
 * Closed accounts whose days have passed (closings.ts: 90 after a 2nd chargeback, the payments design's call 5: "data kept 90 days for a
 * Reopen, then erased"; 7 for a player under the age, Dec 24), erased as "Delete account" erases them: the Worker's 15-minute schedule (index.ts), at most PAYMENTS.closed.erasePerRun a
 * run, each in its own batch (one transaction), so a run stays well inside D1's limits. The oldest closing first, but an account whose
 * erase failed before goes after every other one due (ERASE_FAILED_OP), so one that keeps failing never holds up the rest, in a run or
 * across runs; and a resident (residents.ts) after every person's due, so practice accounts wait
 * for as long as a run's worth of people's erases (erasePerRun, 5) keep failing. Each is an EraseBy "schedule": refused when the account was reopened or erased meanwhile (two runs at once erase it
 * once). A banned one keeps fair play's file while the ban stands, as Delete account keeps it. `forget`: the live hub forgets the
 * account (its chat lines and presence), as Delete account's route has it do. Answers how many this run erased, and how many failed: each
 * failure is passed to `failed` (logged and counted on /admin/ops) and leaves its mark; the account is tried again on a later run.
 */
export async function eraseClosed(sql: Sql, now: number, forget?: (id: string) => Promise<unknown>, failed?: (e: unknown) => void): Promise<{ erased: number; failed: number }> {
  const due = await sql.all<{ id: string; closed_reason: string | null }>(
    `SELECT u.id, u.closed_reason FROM users u LEFT JOIN payments_log f ON f.op_id = ? || u.id
     WHERE ${PAST_KEEP} ORDER BY u.resident IS 1, COALESCE(f.at, 0), u.closed_at, u.id LIMIT ?`,
    ERASE_FAILED_OP,
    now,
    PAYMENTS.closed.erasePerRun,
  );
  let erased = 0;
  let fails = 0;
  const forgetIt = (id: string) => forget?.(id)?.catch((e: unknown) => console.error(`closed account erased, but the live hub kept its chat lines and presence (${String(e)})`));
  for (const { id, closed_reason } of due) {
    const user = await getUser(sql, id);
    if (!user) continue;
    const days = keptDays(closed_reason);
    const erasedBy: EraseBy = {
      by: "schedule",
      why: `erased ${days} days after it was closed`,
      guard: cond(PAST_KEEP, now),
      action: "erase",
      detail: `${days} days after its closing: erased as Delete account erases it`,
    };
    // (Refused by its guard, or its answer lost: reopened meanwhile (skipped); erased meanwhile (gone: by this batch whose answer was
    // lost, another run or an admin, so the live hub forgets it anyway, and the run whose answer came back counts it); or its fair-play
    // case changed since the read (tried once more, from a fresh read). Failing again while still due: counted, marked and passed over.)
    let outcome: "erased" | "gone" | "reopened" | "failed" | null = null;
    for (let attempt = 0; !outcome; attempt++) {
      try {
        await deleteAccount(sql, user, now, { erasedBy });
        outcome = "erased";
      } catch (e) {
        const row = await sql.first<{ due: number }>(`SELECT (${PAST_KEEP}) AS due FROM users WHERE id = ?`, now, id);
        if (!row) outcome = "gone";
        else if (!row.due) outcome = "reopened";
        else if (attempt) {
          outcome = "failed";
          fails++;
          failed?.(e);
          await markFailed(sql, id, now, days).catch((m: unknown) => console.error(`a closed account's erase failed, and so did its mark (${String(m)})`));
        }
      }
    }
    if (outcome === "erased") erased++;
    if (outcome === "erased" || outcome === "gone") await forgetIt(id);
  }
  // (A closed account's hashed identities, kept PAYMENTS.closed.barYears years after its erase, and a deleted account's counts kept the
  // same years (payment_counts, Dec 3): older ones go. After the erases, and a failure is counted as theirs are, so the run's count shows
  // it; the next run tries again.)
  try {
    await sql.batch([stmt("DELETE FROM closed_identities WHERE at <= ?", barCutoff(now)), stmt("DELETE FROM payment_counts WHERE at <= ?", barCutoff(now))]);
  } catch (e) {
    fails++;
    failed?.(e);
  }
  return { erased, failed: fails };
}
