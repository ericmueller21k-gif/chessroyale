/**
 * Accounts, sessions, profiles and match results, stored in Cloudflare D1
 * (SQLite). Everyone gets a guest account the first time they open the site;
 * signing in with Google or an emailed code attaches that identity to it, so
 * a profile follows you across devices. Written against a tiny SQL interface
 * so it can be tested with an in-memory SQLite.
 */

import { funnelStmt } from "./funnel.ts";
import { countD1 } from "./ops.ts";
import {
  BOSS_TIERS,
  type EtchCounts,
  HIDDEN_ROOM,
  recluseFormsBeaten,
  bossDef,
  FRONT_DOOR,
  SHOP_CATEGORIES,
  SHOP_FREE,
  SHOP_ITEMS,
  adminShopCopies,
  adminCopyDef,
  crateBoardOf,
  isAdminCopy,
  ADMIN_COPY_PREFIX,
  boardItemId,
  chatPack,
  chatPicks,
  chatPicksAfterGetting,
  cleanChatPickList,
  cleanPawnColor,
  ownedChatPacks,
  pawnColorOf,
  type PawnColor,
  shopItem,
  starterItem,
  wornFromLocker,
  topPercent,
  type ChatPickKind,
  type ItemLook,
  type ItemSlot,
  type EquipSlot,
  type ShopState,
  type StoredChatPicks,
  levelOf,
  XP,
  SIGN_IN,
  LONG_ALPHABET,
  cleanCode,
  keyPrice,
  shortOfCoins,
  SHOP,
  cardCrate,
  isCrateOffer,
  offerOnSale,
  offerPrice,
  rollBundle,
  rollShopBoss,
  type CrateOffer,
  type Rng,
  boardOfItem,
  RANDOM_BOARD,
  type BoardPicks,
  type BoardSide,
  boardPrice,
  canBuyBoard,
  reachLine,
  type XpGrant,
  cleanCountry,
  shownFlag,
  PAGE_TOO_OLD,
  priceMoved,
  SERVER_LINES,
} from "@chessroyale/core";
import { LOCKER_COLUMNS, LOCKER_SCHEMA, NO_ADMINS, clausCrateWon, lockerState, openingRng, type AdminCheck, type LockerState } from "./locker.ts";
import { BOSS_TOKENS_SCHEMA } from "./boss-tokens.ts";
import { CLAW_SCHEMA } from "./claw.ts";
import { WELCOME_SCHEMA, finishedGames, grantWelcomeCrate } from "./welcome.ts";
import { TUTORIAL_SCHEMA, finishedParts, partsWaiting, towerBegun } from "./tutorial.ts";
import { ACCOUNT_THERE, BOARD_SLOT, NO_BOARD, LEDGER_SCHEMA, LEDGER_TRIGGERS, applyOp, cond, firstLeg, keyFor, leg, ledgerAccount, newId, opKeys, type Cond, type Leg, type OpKey, type Outcome } from "./ledger.ts";
import { LIVE_SCHEMA } from "./live.ts";
import { accountRow, orElse, rankedRow, readTogether, resultSums, wearRows, type ModeSums } from "./reads.ts";
import { FAIRPLAY_SCHEMA, IDENTITIES_REKEY, NOT_POOLED, keepIdentities } from "./fairplay-schema.ts";
import { FAIRPLAY_BOSSES_SCHEMA, NOT_BOSS_FLAGGED } from "./fairplay-bosses.ts";
import { JUDGE_REPLAYS_COLUMNS, JUDGE_REPLAYS_SCHEMA } from "./judge-replays-schema.ts";
import { RECLUSE_STATS_SCHEMA } from "./recluse-stats.ts";
import { SANTA_COLUMNS, SANTA_SCHEMA, SANTA_UNLOCK_BACKFILL } from "./santa-schema.ts";
import { SNOWMAN_SCHEMA } from "./snowman-schema.ts";
import { CHAMPIONS_SCHEMA, championsOf } from "./champions-schema.ts";
import { TESTERS_SCHEMA } from "./testers.ts";
import { CONTROL_SCHEMA } from "./control-schema.ts";
import { CAPSULE_SCHEMA, grantCapsule } from "./champion-capsule.ts";
import { FRIENDS_COLUMNS, FRIENDS_SCHEMA, SIGNED_IN } from "./friends.ts";
import type { ModeSummary, RankMode, RankedLeaves, StreakView, TutorialPartId } from "@chessroyale/core";
import { RANKED_COLUMNS, RANKED_SCHEMA, peakTier, rankedLeaves, rankedSummary, type RankedSummary } from "./ranked-schema.ts";
import { EVENT_COLUMNS, EVENT_SCHEMA } from "./event-schema.ts";
import { MODE_RANKS_COLUMNS, MODE_RANKS_SCHEMA, modeSummary, readModeRow } from "./mode-ranks-schema.ts";
import { CHAT_MOD_SCHEMA } from "./chat-mod-schema.ts";
import { CONTACT_SCHEMA } from "./contact-schema.ts";
import { XP_COLUMNS, XP_SCHEMA, xpColumns, xpOf } from "./xp.ts";
import { userStreak } from "./rewards.ts";
import { ENGINE_CALLS_SCHEMA } from "./engine-calls.ts";
import { QUESTS_COLUMNS, QUESTS_SCHEMA } from "./quests.ts";
import { TOWER_COLUMNS, TOWER_SCHEMA, towerBests } from "./tower.ts";
import { TOWER_SHOP_SCHEMA } from "./tower-shop.ts";
import { DUNGEON_COLUMNS, DUNGEON_SCHEMA } from "./dungeon.ts";
import { TRADES_COLUMNS, TRADES_SCHEMA } from "./trades.ts";
import { SCORESHEETS_COLUMNS, SCORESHEETS_SCHEMA, countStatements, type EtchingView } from "./scoresheets-store.ts";
import { PURCHASES_COLUMNS, PURCHASES_SCHEMA, applySpend, coinState, itemReturned, restoreCounts, shopOpId } from "./purchases.ts";
import { identityHashes, normalizeEmail, sha256 } from "./identity.ts";
// (Moved to identity.ts on Dec 2, so purchases.ts can hash a sign-in identity too; still exported from here.)
export { identityHashes, normalizeEmail, sha256 };
import { NAMES_SCHEMA, PASSWORDS_SCHEMA, SIGN_UP_COLUMNS, TYPED_EMAILS_SCHEMA } from "./sign-up-schema.ts";
import { isSignedIn, signedInSql } from "./signed-in.ts";
import { cut16, nameRefusal } from "./text-filter.ts";
import { botPresence, isFriendBot } from "./friend-bot-schedule.ts";
import { chatStanding, type ChatNotice } from "./chat-mod.ts";
import { pointsBackNotice, type PointsBackNotice } from "./rank-protection.ts";
import type { ChatBlock } from "@chessroyale/chess";

export interface Sql {
  run(sql: string, ...params: unknown[]): Promise<void>;
  first<T>(sql: string, ...params: unknown[]): Promise<T | null>;
  all<T>(sql: string, ...params: unknown[]): Promise<T[]>;
  /** Runs statements as one transaction: all of them or none (D1's batch). */
  batch(statements: readonly Stmt[]): Promise<void>;
  /** Several SELECTs' rows in one round trip, each statement's in its place (reads.ts readTogether). Missing: they're asked one by one. */
  read?(statements: readonly Stmt[]): Promise<unknown[][]>;
}

/** A statement for `Sql.batch`. */
export interface Stmt {
  sql: string;
  params: unknown[];
}
export const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });

/**
 * Whether a batch was refused by its guard: a statement that writes a NULL into meta.value, which it can't hold, unless what the batch rests
 * on is still so. Nothing of the batch was written.
 */
export const guardRefused = (e: unknown): boolean => /NOT NULL constraint failed: meta\.value/.test(String(e));

/** The SQL interface over a D1 binding. */
export function d1Sql(db: D1Database): Sql {
  return {
    async run(sql, ...params) {
      countD1(sql);
      await db.prepare(sql).bind(...params).run();
    },
    async first(sql, ...params) {
      countD1(sql);
      return (await db.prepare(sql).bind(...params).first()) as never;
    },
    async all(sql, ...params) {
      countD1(sql);
      return (await db.prepare(sql).bind(...params).all()).results as never;
    },
    async batch(statements) {
      for (const s of statements) countD1(s.sql);
      if (statements.length) await db.batch(statements.map((s) => db.prepare(s.sql).bind(...s.params)));
    },
    async read(statements) {
      for (const s of statements) countD1(s.sql);
      return (await db.batch(statements.map((s) => db.prepare(s.sql).bind(...s.params)))).map((r) => r.results);
    },
  };
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT '♟',
    email TEXT UNIQUE,
    google_sub TEXT UNIQUE,
    created_at INTEGER NOT NULL,
    last_seen INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id)`,
  // (Expired sessions, purged by the Worker's schedule: purgeSessions, Dec 3.)
  `CREATE INDEX IF NOT EXISTS sessions_expires ON sessions (expires_at)`,
  `CREATE TABLE IF NOT EXISTS email_codes (
    email TEXT PRIMARY KEY,
    code_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    sent_at INTEGER NOT NULL,
    hour_start INTEGER NOT NULL,
    sends_this_hour INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    mode TEXT NOT NULL,
    online INTEGER NOT NULL,
    placement INTEGER NOT NULL,
    players INTEGER NOT NULL,
    team TEXT,
    team_won INTEGER,
    avg_score REAL,
    rating INTEGER,
    played_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS results_user ON results (user_id, played_at)`,
  // (The games played today, every 5 minutes: live.ts gamesPlayed, by time alone. Without it, a scan of every result: the outside audit
  // of Dec 4, finding 6.)
  `CREATE INDEX IF NOT EXISTS results_played ON results (played_at)`,
  // The shop: what each player owns and has equipped, and their coins.
  `CREATE TABLE IF NOT EXISTS inventory (
    user_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    acquired_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, item_id)
  )`,
  `CREATE TABLE IF NOT EXISTS equipped (
    user_id TEXT NOT NULL,
    slot TEXT NOT NULL,
    item_id TEXT NOT NULL,
    PRIMARY KEY (user_id, slot)
  )`,
  `CREATE TABLE IF NOT EXISTS wallets (
    user_id TEXT PRIMARY KEY,
    coins INTEGER NOT NULL DEFAULT 0
  )`,
  // Quick chat: the lines and emoji each player picked to see in their games (JSON lists of line ids; NULL: never
  // chosen, so the defaults in settings.ts).
  `CREATE TABLE IF NOT EXISTS chat_picks (
    user_id TEXT PRIMARY KEY,
    lines TEXT,
    emoji TEXT
  )`,
  // Crate items and what's equipped (locker.ts).
  ...LOCKER_SCHEMA,
  // Boss tokens, the drops that gave them and an open solo boss battle (boss-tokens.ts).
  ...BOSS_TOKENS_SCHEMA,
  // The Welcome Crate (Nov 6): one row per account that earned it (welcome.ts).
  ...WELCOME_SCHEMA,
  // The tutorials each account has started and finished (Dec 23): one row a part (tutorial.ts).
  ...TUTORIAL_SCHEMA,
  // The ledger (Nov 6): every change to a balance or an inventory, append-only (ledger.ts).
  ...LEDGER_SCHEMA,
  // Boingo's claw machine (Nov 6): one row a play (claw.ts).
  ...CLAW_SCHEMA,
  // The live line: running lobbies, queue waits (live.ts).
  ...LIVE_SCHEMA,
  // Reports about players (the profile's Report button), for a person to read.
  `CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reporter TEXT NOT NULL,
    target TEXT NOT NULL,
    reason TEXT NOT NULL,
    at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS reports_reporter ON reports (reporter, at)`,
  // (Chat reports waiting for a moderator, by reason and time: the alerts' count every 15 minutes and "Needs you", chat-reports.ts.)
  `CREATE INDEX IF NOT EXISTS reports_reason ON reports (reason, at)`,
  // Fair play: cases and their log (fairplay.ts).
  ...FAIRPLAY_SCHEMA,
  // Errors (the app's and the server's), one row per kind of error per hour, and the feedback sheet's reports: bugs,
  // feedback and ideas (problems.ts).
  // Nothing personal beyond a signed-in account's id: no IP addresses, emails or chat (docs/areas/ops.md).
  `CREATE TABLE IF NOT EXISTS ops_errors (
    fingerprint TEXT NOT NULL,
    hour INTEGER NOT NULL,
    source TEXT NOT NULL,
    kind TEXT NOT NULL,
    message TEXT NOT NULL,
    version TEXT NOT NULL,
    count INTEGER NOT NULL,
    first_seen INTEGER NOT NULL,
    last_seen INTEGER NOT NULL,
    sample TEXT NOT NULL,
    PRIMARY KEY (fingerprint, hour)
  )`,
  `CREATE INDEX IF NOT EXISTS ops_errors_hour ON ops_errors (hour)`,
  `CREATE TABLE IF NOT EXISTS ops_reports (
    id TEXT PRIMARY KEY,
    at INTEGER NOT NULL,
    kind TEXT NOT NULL,
    account TEXT,
    version TEXT NOT NULL,
    note TEXT NOT NULL,
    diag TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS ops_reports_at ON ops_reports (at)`,
  // Friends, requests, blocks, invites and their caps (friends.ts).
  ...FRIENDS_SCHEMA,
  // Chat moderation: the moderators' decisions about a player's chat (chat-mod.ts).
  ...CHAT_MOD_SCHEMA,
  // Messages sent from the form at /contact, and our answers (contact.ts).
  ...CONTACT_SCHEMA,
  // Ranked 1 v 1: each player's rank, and each ranked game kept for a while (ranked.ts).
  ...RANKED_SCHEMA,
  // The mode ranks (Nov 30: 50 v 50; Squads later): each player's rank in each mode (mode-ranks.ts).
  ...MODE_RANKS_SCHEMA,
  // XP (Nov 9): the solo game the server is timing for each account (xp.ts).
  ...XP_SCHEMA,
  // Quests (Nov 9, phase 3): each account's quests, each game that moved one, and the day last dealt (quests.ts).
  ...QUESTS_SCHEMA,
  // The engine server's per-account cap (Nov 10): each account's calls to its open routes today (engine-calls.ts).
  ...ENGINE_CALLS_SCHEMA,
  // (Dec 2's guest 50 v 50 claims, table guest_crowd, went with the game they counted on Dec 14: guests play only the bosses, on the
  // device. Dropped, rows and all: docs/decisions/2026-12-14-guests-bosses-only.md.)
  `DROP TABLE IF EXISTS guest_crowd`,
  // Purchases (Nov 26, payments PR 5): bought coins and their refunds (purchases.ts).
  ...PURCHASES_SCHEMA,
  // The Battle Tower (Nov 19): each account's climbs and best floors (tower.ts).
  ...TOWER_SCHEMA,
  // The Battle Tower's shop (Dec 5): the items you carry and the seal's counter's roll (tower-shop.ts). Tickets are the wallet's, below.
  ...TOWER_SHOP_SCHEMA,
  // The Holiday Dungeon (Dec 18): each account's run through a token maze, saved at checkpoints so it follows the account (dungeon.ts).
  ...DUNGEON_SCHEMA,
  // The boss results guard (Nov 30): each boss battle's result and the flags it raised (fairplay-bosses.ts).
  ...FAIRPLAY_BOSSES_SCHEMA,
  // The judges' checks replayed on the residents' host once the day's are spent (Dec 4): the queue (judge-replays.ts).
  ...JUDGE_REPLAYS_SCHEMA,
  // The Weekly Cup (Dec 3): each week's event, who's in, its games, its payouts and the winners' chests (event-schema.ts).
  ...EVENT_SCHEMA,
  // The Hidden Boss's measuring stick (Dec 14; Eric, Dec 13): one row a fight against him online, and its people (recluse-stats.ts).
  ...RECLUSE_STATS_SCHEMA,
  // Friend trades (Dec 16): each trade and the copies in it (trades.ts).
  ...TRADES_SCHEMA,
  // Scoresheets (Dec 17): the etchings on copies, each counted game's counts, and the forges (scoresheets-store.ts).
  ...SCORESHEETS_SCHEMA,
  ...NAMES_SCHEMA,
  ...PASSWORDS_SCHEMA,
  ...TYPED_EMAILS_SCHEMA,
  // Santa's prize held for a person's look (Dec 18): a refereed win whose fair-play check found something (santa-match.ts).
  ...SANTA_SCHEMA,
  // The Abominable Snowman's golden present held for a person's look, and his matches' limits (Dec 21; snowman-quest.ts).
  ...SNOWMAN_SCHEMA,
  // Champions in their colors, and the one worn (Dec 21; champions.ts).
  ...CHAMPIONS_SCHEMA,
  // The Welcome Champion Capsule: one row per account that got one (Dec 21; champion-capsule.ts).
  ...CAPSULE_SCHEMA,
  // Beta testers an admin added by email, and whose starting coins were given (Dec 23; testers.ts).
  ...TESTERS_SCHEMA,
  ...CONTROL_SCHEMA,
];

/**
 * Columns added after a table first shipped: [table, column, type]. Each is added once (the table's columns are
 * read first); `then` runs right after a column is added, to fill it in from what's already stored.
 */
const COLUMNS: { table: string; column: string; type: string; then?: string[] }[] = [
  // The locker's (locker.ts): a present's second color.
  ...LOCKER_COLUMNS,
  // The profile's stats (Oct 6, 2026): recorded from then on; older results leave them empty.
  { table: "results", column: "brilliant", type: "INTEGER" },
  { table: "results", column: "best_move", type: "TEXT" },
  { table: "results", column: "cuts", type: "INTEGER" },
  { table: "results", column: "cuts_survived", type: "INTEGER" },
  { table: "results", column: "strikes", type: "INTEGER" },
  { table: "results", column: "strikes_survived", type: "INTEGER" },
  { table: "results", column: "survived", type: "INTEGER" },
  { table: "results", column: "last_stand", type: "INTEGER" },
  { table: "results", column: "boss_elo", type: "INTEGER" },
  // Which boss a boss battle met (Oct 8, 2026: bosses became identities; BOSS_ROSTER ids), with team_won its outcome:
  // each boss's win rate, for nudging its strength offset later.
  { table: "results", column: "boss_id", type: "TEXT" },
  // An online match's lobby code (Oct 7, 2026), so a closed lobby's link can offer "See your result". Never shown on a profile.
  { table: "results", column: "lobby", type: "TEXT" },
  // Whether a result counts for ranking (Oct 7, 2026): 1 ranked, 0 not (under 30% real players, solo, practice), NULL from
  // before the rule (counted as before). Ranking is the rating, its chart, "Top N%" and the rank.
  { table: "results", column: "ranked", type: "INTEGER" },
  // Fair play (Oct 8, 2026): a result held off ranking while its player is in review (1), released when cleared (0 or NULL).
  { table: "results", column: "held", type: "INTEGER" },
  // Whether the player had the eval bar on (Oct 10, 2026: Settings can switch it off): 1 on, 0 off, NULL unknown (older
  // results, older apps). To see later who turns it off and how they do.
  { table: "results", column: "eval_bar", type: "INTEGER" },
  // A result recorded because its player abandoned the match (Nov 6: gone too long, idle or removed mid-match; since Nov 22, a solo game
  // left after SOLO_ABANDON.minMoves, written by xp.ts abandonStatements): 1; NULL otherwise (and for every result from before). The
  // Welcome Crate's count of finished games leaves these out (welcome.ts).
  { table: "results", column: "abandoned", type: "INTEGER" },
  // A report made during a match: that match's lobby code (one report per reporter, player and match).
  { table: "reports", column: "match", type: "TEXT" },
  // A report of a line in the town square's chat (Oct 28, 2026): the line's text and when it was said, from the server's
  // room (never from the reporter), so a moderator sees what was said. Deleted CHAT_MOD.keepDecisionsDays after the report
  // (chat-mod.ts pruneChatMod); the report stays.
  { table: "reports", column: "line", type: "TEXT" },
  { table: "reports", column: "line_at", type: "INTEGER" },
  // A chat report (Dec 3, FAIRPLAY.reports.typedReason; chat-report.ts): the reported player's typed lines the server held, JSON
  // HeldReport {lines: [{text, at, where, n?}] ([]: none held), unread?, readAt?}, from the rooms' memory (never from the reporter).
  // Deleted (NULL) CHAT_MOD.keepDecisionsDays after the report (chat-mod.ts pruneChatMod); NULL for any other reason.
  { table: "reports", column: "lines", type: "TEXT" },
  // Fair play's deep re-check (fairplay-deep.ts): 1 while a match waits for it, and 1 once its counted moves have all
  // been searched again.
  { table: "fairplay_matches", column: "deep_queued", type: "INTEGER" },
  { table: "fairplay_matches", column: "deep_done", type: "INTEGER" },
  // Crates earned (Squads' placement rewards, Oct 10, 2026), counted for when crates stop being free. Since Nov 9 (XP phase 2) crates
  // are held by series (ledger.ts, series_crates): a count here is turned into crates of the newest series as the locker is read
  // (rewards.ts, seriesFromWallet), and nothing adds to it any more (a guest's merge did until Dec 14, when it was deleted).
  { table: "wallets", column: "crates", type: "INTEGER NOT NULL DEFAULT 0" },
  // Crate keys (Nov 2, 2026: a boss crate takes one; an admin's test grant gives them): boss-tokens.ts.
  { table: "wallets", column: "crate_keys", type: "INTEGER NOT NULL DEFAULT 0" },
  // XP (Nov 9, 2026; xp.ts): each account's XP, its level worked out from it (core's levelOf). Moved only through the ledger (asset
  // kind "xp"). Every row from before starts at 0.
  { table: "wallets", column: "xp", type: "INTEGER NOT NULL DEFAULT 0" },
  // Boss crates to pick (Nov 9, 2026, XP phase 2: every XP.bossCrateEvery-th level's (20th since Nov 20); rewards.ts): moved only through the ledger (asset kind
  // "boss_pick"). Every row from before has none.
  { table: "wallets", column: "boss_picks", type: "INTEGER NOT NULL DEFAULT 0" },
  // The coin boost (Nov 26, 2026; coin-boost.ts): Coin Boost Crates held (a daily quest's drop, opened free), the boost's minutes left
  // and the Crate Bonus's paying level-ups left (rewards.ts). Moved only through the ledger (asset kinds "boost_crate", "boost_min",
  // "crate_bonus"). Every row from before has none.
  { table: "wallets", column: "boost_crates", type: "INTEGER NOT NULL DEFAULT 0" },
  { table: "wallets", column: "boost_minutes", type: "INTEGER NOT NULL DEFAULT 0" },
  { table: "wallets", column: "crate_bonus", type: "INTEGER NOT NULL DEFAULT 0" },
  // The Battle Tower's Tickets (Dec 5, 2026; tower-shop.ts): earned per floor won, spent at the seal's shop. Moved only through the ledger
  // (asset kind "tickets"). Every row from before has none.
  { table: "wallets", column: "tickets", type: "INTEGER NOT NULL DEFAULT 0" },
  // A game's XP (Nov 9, 2026; xp.ts): the player's time in it and their own moves (online: as the match room counted them; solo: the
  // server's clock between the game's start and its result, and the device's count of moves), and what the result screen showed: their XP before, the parts (JSON [{label, xp}]) or why none
  // ("short", "resigned", "left", "guest", "test", "banned"). NULL on every result from before (and a solo result from an app before XP).
  { table: "results", column: "play_ms", type: "INTEGER" },
  { table: "results", column: "moves", type: "INTEGER" },
  { table: "results", column: "xp_before", type: "INTEGER" },
  { table: "results", column: "xp_parts", type: "TEXT" },
  { table: "results", column: "xp_none", type: "TEXT" },
  // What the game paid beside its XP (Nov 9, 2026, XP phase 2): JSON {crate, daily, crates, keys, bossPicks, levels} (core's
  // XpRewards), for the result screen's rewards box. NULL: nothing (and every result from before).
  { table: "results", column: "xp_rewards", type: "TEXT" },
  // A game's coins (Nov 25, 2026; PLAY_COINS, play-coins.ts): JSON {play, bonus, parts, step, today, none?} (core's PlayCoins), paid
  // with its XP, for the result screen. NULL on every result from before, and when rewards were paused.
  { table: "results", column: "coins", type: "TEXT" },
  // A solo result's game (Nov 22, 2026; xp.ts): its id from POST /api/xp/solo/start, so a game is recorded once: as its result, or as
  // a loss when it was left after SOLO_ABANDON.minMoves (then `abandoned` = 1). NULL online, for a solo game never timed, and before.
  { table: "results", column: "solo_game", type: "TEXT" },
  // The Hidden Boss's forms a fight against him beat (Nov 26, 2026; Eric, Nov 13: his match history grays the forms you beat): 0 to 3
  // in RECLUSE_FORMS' order (3: won), only on his fights' rows (mode boss, boss_id his). NULL on every other row and every one from before.
  { table: "results", column: "forms_beaten", type: "INTEGER" },
  // The solo game the server times (xp.ts): whether it's real yet (SOLO_ABANDON.minMoves), and what its loss row would need.
  ...XP_COLUMNS,
  // Each account's latest rating, for the percentile (filled in from the results already stored).
  { table: "users", column: "rating", type: "INTEGER", then: [`UPDATE users SET rating = ${LATEST_RATING("users.id")}`] },
  // Friends (Oct 15, 2026): who may invite you, hiding when you're online (friends.ts).
  ...FRIENDS_COLUMNS,
  // The default pawn color (Nov 7, 2026): "white" or "black"; NULL: white (core's pawn-color.ts). Saved by PATCH /api/me.
  { table: "users", column: "pawn_color", type: "TEXT" },
  // (The age question sign-up asked from Oct 16 to Dec 24, 2026: when the holder said they were old enough. Nothing writes or reads it now.)
  { table: "users", column: "age_ok_at", type: "INTEGER" },
  // Ranked 1 v 1's columns added after its table first shipped (to a test server).
  ...RANKED_COLUMNS,
  // The Weekly Cup's (Dec 3): an event game's event in ranked_1v1_games.
  ...EVENT_COLUMNS,
  // The mode ranks' (Nov 30, 2026): the rank points each 50 v 50 result moved.
  ...MODE_RANKS_COLUMNS,
  // The chat's opt-in (Nov 7, 2026: typed chat, off by default): 1 once the player turned chat on (after its one-time notice); NULL off.
  // Only a signed-in account's; a guest's is on its device. docs/decisions/2026-11-07-typed-chat-column.md.
  { table: "users", column: "chat_on", type: "INTEGER" },
  // Quests (Nov 10, 2026: one reroll per daily): the day a reroll dealt a quest (quests.ts).
  ...QUESTS_COLUMNS,
  // Test accounts (Nov 10, 2026; test-accounts.ts): 1 for an account an admin's script made (a dummy email at test.hunchess), left out
  // of public rankings; NULL for everyone else.
  { table: "users", column: "test", type: "INTEGER" },
  // Residents (Nov 25, 2026; residents.ts): 1 for an account the residents program plays (a dummy email at resident.hunchess). Unlike
  // `test`, it counts on rankings and in name search; fair play records it but never opens a case for it (fairplay.ts). NULL for everyone else.
  { table: "users", column: "resident", type: "INTEGER" },
  // Ranked 1 v 1's test ladder (Dec 12, 2026; test-ladder.ts): 1 while an admin has it on for their own account (they meet the server's
  // bot, and only their rank moves); NULL for everyone else, and again once it's switched off (their 1 v 1 rank back to the start). While
  // it's 1 the account is left out of the public ladder (LEFT_OUT) and its public profile shows no 1 v 1 rank.
  { table: "users", column: "test_ladder", type: "INTEGER" },
  // The email choices made at sign-up (Dec 2, 2026; docs/decisions/2026-12-02-email-choices.md): 1 yes, 0 no, NULL never made (reads as
  // no: an email goes only on a recorded yes; the #1130 review's 2 and 3). Sign-in codes and security notices go regardless.
  { table: "users", column: "email_updates", type: "INTEGER" },
  { table: "users", column: "email_offers", type: "INTEGER" },
  // A moderator's reset of the name and icon holds (Dec 3, 2026; chat-mod.ts): when it was made, and the player can't change either
  // until a moderator lets them (NULL: free to). docs/decisions/2026-12-03-chat-names-list.md.
  { table: "users", column: "name_held", type: "INTEGER" },
  // The 1 v 1 flag (Dec 6, 2026; core's country-flag.ts, docs/decisions/2026-12-06-country-flags.md): the account's country (two capital
  // letters, COUNTRY_CODES), first the one it connected from (Cloudflare's, saved the first time GET or POST /api/me sees it: never looked up
  // again), then the player's own pick in Settings; and 1 once they turned "Show my flag" off (NULL: on). NULL country: no flag.
  { table: "users", column: "country", type: "TEXT" },
  { table: "users", column: "flag_off", type: "INTEGER" },
  // The search screens' puzzles (Eric, Dec 26; docs/decisions/2026-12-26-hide-puzzles-whole.md): 1 hidden, 0 shown again, NULL never chosen.
  { table: "users", column: "puzzles_off", type: "INTEGER" },
  // What detection would have done about a resident's match (residents.ts WouldHave: "watch", "review", "pool", "ban"), done for
  // nobody (fairplay.ts recordFairPlay). NULL for anyone else's match, and for a resident's that would have done nothing.
  { table: "fairplay_matches", column: "would", type: "TEXT" },
  // How many times in a row its next position got no answer while others did (Dec 22; FAIRPLAY.deep.failTries): NULL or 0, none.
  { table: "fairplay_matches", column: "deep_fails", type: "INTEGER" },
  // Buying coins (Nov 26, payments PR 5; purchases.ts): the age band, refunds and chargebacks, the hold, closing. Defaults for every
  // account from before: never asked, none, not held, open.
  ...PURCHASES_COLUMNS,
  // The Battle Tower's solo and squad climbs (Dec 4; tower.ts): each climb's squad mark and kept best, the squad heads-up's box.
  ...TOWER_COLUMNS,
  // Sign-in codes (Dec 3, 2026, the accounts audit; docs/decisions/2026-12-03-signin-codes.md): the live code's seed (the code itself only
  // with the Worker's key, so the same code can be emailed again), and the address's wrong codes today (when the day began, how many).
  // NULL on a row from before: no live code (a new one is sent), no wrong codes.
  { table: "email_codes", column: "code_seed", type: "TEXT" },
  { table: "email_codes", column: "wrong_at", type: "INTEGER" },
  { table: "email_codes", column: "wrong_n", type: "INTEGER" },
  // (The live code is a long one, Dec 3, the review of #1193: emailed past the address's wrong codes for the day. NULL or 0: 6 digits.)
  { table: "email_codes", column: "code_long", type: "INTEGER" },
  // The boss results guard's solo tower floor won or lost with a piece item's help (Dec 6, the review of #1283: fairplay-bosses.ts): its
  // id. NULL: none landed, or a row from before.
  { table: "fairplay_bosses", column: "item", type: "TEXT" },
  // Every tower item a floor used (comma-separated ids; `item` stays its first, the guard's mark) and the moves a Crystal Ball helped on it
  // (Dec 7, tower shop v2 phase C: fairplay-bosses.ts). NULL: none, or a row from before.
  { table: "fairplay_bosses", column: "items", type: "TEXT" },
  { table: "fairplay_bosses", column: "helps", type: "INTEGER" },
  ...JUDGE_REPLAYS_COLUMNS,
  // Friend trades' (trades.ts, Dec 16): when a trade brought a copy (items.got_at), when a way in was last added (users.way_in_at).
  ...TRADES_COLUMNS,
  // Scoresheets' (Dec 17): a copy never tradeable (items.no_trade) and when a forge was last used on it (items.forged_at).
  ...SCORESHEETS_COLUMNS,
  ...SIGN_UP_COLUMNS,
  // Santa's prize and the run that got to him (Dec 21; santa-run.ts): the lives a saved run has left for him, and the saved run's stamp as a
  // win that waits for one was asked for. NULL on a row from before: none lost to him, none waiting.
  ...DUNGEON_COLUMNS,
  ...SANTA_COLUMNS,
];
/**
 * The crate boards on the boards of accounts that no longer hold their copy (Dec 21): a trade or a locker delete before then left the
 * shop's `equipped` row (slot "board") naming it, and traded back it came on again. Every board row but a board keeper's (`board-…`) and
 * an admin copy's names a copy of yours or goes, so a rerun finds none. One pass over `equipped` (a row per account per slot worn), each
 * board row a search of `items` by its key; with the statements after the columns, so only when the schema changes.
 */
const STALE_BOARD_ROWS = `DELETE FROM equipped WHERE slot = 'board' AND item_id NOT LIKE '${boardItemId("")}%' AND item_id NOT LIKE '${ADMIN_COPY_PREFIX}%' AND item_id <> '${RANDOM_BOARD}'
  AND NOT EXISTS (SELECT 1 FROM items i WHERE i.id = equipped.item_id AND i.user_id = equipped.user_id)`;
const AFTER_COLUMNS = [
  // (Fair play's kept identities by their owner, for setCase's forgetting and purgeEvidence's end date: without it each read the table. Here,
  // after the columns, since a table from before Oct 16 is rebuilt first and its indexes would go with it: fairplay-schema.ts IDENTITIES_REKEY.)
  `CREATE INDEX IF NOT EXISTS fairplay_identities_user ON fairplay_identities (user_id)`,
  `CREATE INDEX IF NOT EXISTS users_rating ON users (rating)`,
  // (The friends page's player search, Nov 11, 2026: a name's prefix in any case is a range on this, never a scan: friends.ts, searchPlayers.)
  `CREATE INDEX IF NOT EXISTS users_name ON users (name COLLATE NOCASE)`,
  // (The same search where signing in is set up: only signed-in accounts, so the many guests named "Player" are never read.
  // Its WHERE is friends.ts's SIGNED_IN, word for word: SQLite uses a partial index only for a query that says the same.)
  // (A new name when the rule changes, as Dec 24's password did: an index keeps the WHERE it was made with.)
  `DROP INDEX IF EXISTS users_name_signed`,
  `CREATE INDEX IF NOT EXISTS users_name_account ON users (name COLLATE NOCASE) WHERE ${SIGNED_IN}`,
  // (The few test accounts, so 1 v 1's top places leave them out without scanning the table: ranked-schema.ts, topPlace.)
  `CREATE INDEX IF NOT EXISTS users_test ON users (id) WHERE test = 1`,
  // (Closed accounts (payments PR 9; a few), so the rankings leave them out (ranked-schema.ts LEFT_OUT) and the schedule finds those past
  // their 90 days (account-data.ts eraseClosed) without scanning the table.)
  `CREATE INDEX IF NOT EXISTS users_closed ON users (closed_at, id) WHERE closed_at IS NOT NULL`,
  // (The residents (a few hundred at most), so their report and the purge never scan the table: residents.ts.)
  `CREATE INDEX IF NOT EXISTS users_resident ON users (id) WHERE resident = 1`,
  // (The admins with the test ladder on (a few at most), so LEFT_OUT's clause for them is a search, never a scan: ranked-schema.ts,
  // test-ladder.ts. Its WHERE is LEFT_OUT's, word for word: SQLite uses a partial index only for a query that says the same.)
  `CREATE INDEX IF NOT EXISTS users_test_ladder ON users (id) WHERE test_ladder = 1`,
  // (Guests by when they were last seen, for the idle guests' purge: account-data.ts purgeIdleGuests, Dec 3. Its WHERE is IDLE_GUEST's.)
  `DROP INDEX IF EXISTS users_guest_seen`,
  `CREATE INDEX IF NOT EXISTS users_idle_guest ON users (last_seen) WHERE NOT ${signedInSql()}`,
  // (The deep re-check's queue: only the matches waiting, so the scheduled run never scans the whole table.)
  `CREATE INDEX IF NOT EXISTS fairplay_matches_deep ON fairplay_matches (deep_queued) WHERE deep_queued = 1`,
  // (The 1 v 1 games waiting for the deep check. The residents' lists name it (fairplay-duel.ts, INDEXED BY), which fails without it, so
  // it's made here, on every schema run, and not only with its column: a database whose column came first gets it too. Dec 22.)
  `CREATE INDEX IF NOT EXISTS ranked_1v1_games_wait ON ranked_1v1_games (server_wait, ended_at DESC) WHERE server_wait > 0`,
  // (The few settled games whose drawn plies our program hasn't scored yet: fairplay-duel.ts, spotNumbers.)
  `CREATE INDEX IF NOT EXISTS ranked_1v1_games_spot ON ranked_1v1_games (ended_at) WHERE fair_at IS NOT NULL AND judged IS NOT NULL`,
  // (Rank Protection's 50 v 50 listing, Dec 2: a banned player's match's other results by its lobby code, only the rows that moved rank
  // points, so the index stays small: rank-protection.ts. After the columns: `rp` is one.)
  `CREATE INDEX IF NOT EXISTS results_lobby_rp ON results (lobby, played_at) WHERE rp IS NOT NULL`,
  // Solo results stopped counting for ranking (Oct 16, 2026: their rating is the browser's word, and the ones from
  // before Oct 7 were stored with ranked NULL, which counted). The accounts that have one get their rating again from
  // their online results; only those, so it's cheap each time the schema changes
  // (docs/decisions/2026-10-16-server-side-rating.md).
  `UPDATE users SET rating = ${LATEST_RATING("users.id")} WHERE id IN (SELECT user_id FROM results WHERE online = 0 AND ranked IS NULL AND rating IS NOT NULL)`,
  // Santa in Boss Battle for the accounts that won his Claus Crate before the crate's settle unlocked him too (Dec 21): santa-schema.ts.
  SANTA_UNLOCK_BACKFILL,
  // A crate board left on the boards of an account that traded or deleted its copy (Dec 21: both take it off since): STALE_BOARD_ROWS.
  STALE_BOARD_ROWS,
];

/**
 * The latest rating among a user's results that count for ranking (online, ranked or from before the rule, and not
 * held by a fair-play review), in SQL. Never a solo result's: its rating is the browser's word.
 */
function LATEST_RATING(userId: string) {
  return `(SELECT r.rating FROM results r WHERE r.user_id = ${userId} AND r.online = 1 AND r.rating IS NOT NULL AND (r.ranked IS NULL OR r.ranked = 1) AND (r.held IS NULL OR r.held = 0) ORDER BY r.played_at DESC, r.id DESC LIMIT 1)`;
}
/** A result row counts for ranking (online; ranked, or from before the rule; not held by a fair-play review). */
const countsForRanking = (r: { online: number; ranked: number | null; held?: number | null }) => r.online === 1 && r.ranked !== 0 && !r.held;

/** An account's 10 latest results, each with the account's latest rating that counts (LATEST_RATING). */
const latestResults = (sql: Sql, userId: string) =>
  sql.all<{ mode: string; online: number; placement: number; players: number; team_won: number | null; played_at: number; rating: number | null }>(
    `SELECT mode, online, placement, players, team_won, played_at, ${LATEST_RATING("?1")} AS rating FROM results WHERE user_id = ?1 ORDER BY played_at DESC, id DESC LIMIT 10`,
    userId,
  );

/** The write that sets an account's ranking rating from its results again (after results are held or released by fair play). */
export const ratingAgain = (userId: string): Stmt => stmt(`UPDATE users SET rating = ${LATEST_RATING("users.id")} WHERE id = ?`, userId);

const ready = new WeakSet<object>();
/** The schema run on its way for each database, and when it started (ensureSchema). */
const running = new WeakMap<object, { run: Promise<void>; at: number }>();
/**
 * How long a request waits for a schema run another request started before running its own: a run whose request was
 * cut short (its player gone) may never finish, and a normal one takes a few round trips.
 */
const SCHEMA_WAIT_MS = 5_000;
/** Every schema statement, as one fingerprint: a database that has it recorded needs none of them run again. */
const SCHEMA_VERSION = (() => {
  const text = JSON.stringify([SCHEMA, LEDGER_TRIGGERS, COLUMNS, AFTER_COLUMNS]);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return `${text.length}-${(h >>> 0).toString(36)}`;
})();
/** The schema's parts, for the tests (schema-fast.test.ts runs them one statement at a time, as before, to compare). */
export const schemaParts = { SCHEMA, LEDGER_TRIGGERS, COLUMNS, AFTER_COLUMNS, version: SCHEMA_VERSION };

/**
 * Makes sure the database has every table, column, index and trigger, once per Worker instance: a later request costs
 * nothing, and the requests that come while it runs wait for that one run (its failure is theirs too, and the next
 * request tries again). A database already at this schema answers one read (`meta.schema`): in a surge every new
 * instance makes it, so it mustn't be a burst of statements into the one database (DECISIONS.md, "Capacity"). Otherwise
 * a few round trips (schemaRun; docs/decisions/2026-11-10-schema-fast.md).
 */
export async function ensureSchema(sql: Sql, key: object = sql): Promise<void> {
  let waited: Promise<void> | undefined;
  for (let flight = running.get(key); !ready.has(key) && flight && flight.run !== waited; flight = running.get(key)) {
    waited = flight.run;
    if (await settlesWithin(flight.run, flight.at + SCHEMA_WAIT_MS - Date.now())) return;
  }
  if (ready.has(key)) return;
  const run: Promise<void> = schemaRun(sql)
    .then(() => void ready.add(key))
    .finally(() => {
      if (running.get(key)?.run === run) running.delete(key);
    });
  running.set(key, { run, at: Date.now() });
  await run;
}

/** True once `run` is done, false if `ms` pass first; its failure is thrown. */
async function settlesWithin(run: Promise<void>, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([run.then(() => true), new Promise<boolean>((done) => (timer = setTimeout(() => done(false), Math.max(0, ms))))]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * D1 refused a statement: its error names SQLite's code ("D1_ERROR: not authorized: SQLITE_AUTH"). The schema run's fallbacks
 * (statements one at a time) are only for that. Any other failure (D1 overloaded or reset, a lost connection) fails the request:
 * the fallbacks would only add work to a database already refusing it (staging, Dec 17: reports/load/), and a ledger trigger
 * passed over would never be made again (review of #1505).
 */
export const refusedStatement = (e: unknown): boolean => /SQLITE_/.test(String(e));

/** D1 itself failed (overloaded, reset, its connection lost), whatever the statement: no fault of the row being worked on. */
export const databaseDown = (e: unknown): boolean => /D1_ERROR|D1 DB|Network connection lost/.test(String(e)) && !refusedStatement(e);

/** The tables whose columns the schema run reads: fairplay_identities (for its key) and every table COLUMNS adds to. */
const COLUMN_TABLES = [...new Set(["fairplay_identities", ...COLUMNS.map((c) => c.table)])];

/**
 * Every schema statement, in order, in a few round trips (a fresh database or an upgrade by a column: 4; before Nov 10,
 * one per statement, 134 and 97): the version read; the tables, indexes and triggers (all IF NOT EXISTS) as one batch; the
 * columns of every table that gains some, in one read; then the missing columns, the statements after them and this
 * schema's version last, as one batch. A batch is one transaction (all or none); one with a statement D1 refused
 * (refusedStatement) falls back to the statements one at a time, as before.
 */
async function schemaRun(sql: Sql): Promise<void> {
  // Only a database with no `meta` table yet is a fresh one. Any other failure (D1 overloaded) fails the request: read as "no schema"
  // it sent every new instance's whole schema batch into a database already refusing work (staging, Dec 17: reports/load/).
  const at = await sql.first<{ value: string }>("SELECT value FROM meta WHERE key = 'schema'").catch((e: unknown) => {
    if (/no such table/i.test(String(e))) return null;
    throw e;
  });
  if (at?.value === SCHEMA_VERSION) return;
  await sql.batch([...SCHEMA, ...LEDGER_TRIGGERS].map((s) => stmt(s))).catch(async (e: unknown) => {
    if (!refusedStatement(e)) throw e;
    // (The ledger's append-only triggers are a second lock beside ledger.ts's own: a database that refused them would still load.)
    await sql.batch(SCHEMA.map((s) => stmt(s)));
    for (const s of LEDGER_TRIGGERS)
      await sql.run(s).catch((e: unknown) => {
        if (!refusedStatement(e)) throw e;
        console.error(`ledger trigger not made: ${String(e)}`);
      });
  });
  let columns = await columnsOf(sql);
  // fairplay_identities' key gained the owner (Oct 16, 2026): a table from before is rebuilt once (fairplay-schema.ts).
  const ownerKey = columns.get("fairplay_identities")?.get("user_id");
  if (ownerKey === 0) {
    await sql.batch(IDENTITIES_REKEY);
    columns = await columnsOf(sql);
  }
  const missing = COLUMNS.filter((c) => !columns.get(c.table)?.has(c.column));
  const last = [
    ...AFTER_COLUMNS.map((s) => stmt(s)),
    stmt("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)"),
    stmt("INSERT INTO meta (key, value) VALUES ('schema', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value", SCHEMA_VERSION),
  ];
  const adds = missing.flatMap((c) => [stmt(`ALTER TABLE ${c.table} ADD COLUMN ${c.column} ${c.type}`), ...(c.then ?? []).map((t) => stmt(t))]);
  await sql.batch([...adds, ...last]).catch(async (refused: unknown) => {
    if (!missing.length) throw refused;
    // (Another instance may have added a column first: each column with its follow-ups as its own batch, all or nothing, so a
    // column is never left without its fill (review, Nov 10); "duplicate column" is fine. Any other refusal: the whole batch
    // rolled back, so throw and the next request retries it.)
    if (!/duplicate column/i.test(String(refused))) throw refused;
    for (const c of missing)
      await sql.batch([stmt(`ALTER TABLE ${c.table} ADD COLUMN ${c.column} ${c.type}`), ...(c.then ?? []).map((t) => stmt(t))]).catch((e: unknown) => {
        if (!/duplicate column/i.test(String(e))) throw e;
      });
    await sql.batch(last);
  });
}

/**
 * Each of COLUMN_TABLES' columns and its place in the table's primary key (0: not in it), in one read: one row, a JSON list
 * of [name, pk] for each table (D1 takes pragma_table_info only with the table named, and at most 5 terms in a UNION). A
 * database that refuses it gets each table's `PRAGMA table_info`, one at a time, as before.
 */
async function columnsOf(sql: Sql): Promise<Map<string, Map<string, number>>> {
  const read = `SELECT ${COLUMN_TABLES.map((t, i) => `(SELECT json_group_array(json_array(name, pk)) FROM pragma_table_info('${t}')) AS t${i}`).join(", ")}`;
  const lists = await sql.first<Record<string, string | null>>(read).then(
    (row) => COLUMN_TABLES.map((_, i) => JSON.parse(row?.[`t${i}`] ?? "[]") as [string, number][]),
    async (e: unknown) => {
      if (!refusedStatement(e)) throw e;
      console.error(`schema: columns read a table at a time (${String(e)})`);
      const each: [string, number][][] = [];
      for (const t of COLUMN_TABLES) each.push((await sql.all<{ name: string; pk: number }>(`PRAGMA table_info(${t})`)).map((c) => [c.name, c.pk]));
      return each;
    },
  );
  return new Map(COLUMN_TABLES.map((t, i) => [t, new Map(lists[i])]));
}

// ---------------- Helpers ----------------

const SESSION_DAYS = 365;
const DAY = 86_400_000;

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export const randomToken = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));

/** The emoji icons from before the icon builder (still accepted for older accounts). */
export const ICONS = ["♟", "♞", "♝", "♜", "♛", "♚", "🦁", "🦊", "🐺", "🦅", "🐉", "🔥", "⚡", "👑", "🎯", "🧠"] as const;

/**
 * A player's drawn icon: a 48 × 48 PNG as a data URL, at most 16 KB. The PNG's
 * signature and its header's size are checked, so nothing else gets stored.
 */
export const PIXEL_ICON_SIZE = 48;
const MAX_ICON_CHARS = 16_000;
export function isPixelIcon(icon: unknown): icon is string {
  const prefix = "data:image/png;base64,";
  if (typeof icon !== "string" || !icon.startsWith(prefix) || icon.length > MAX_ICON_CHARS) return false;
  const b64 = icon.slice(prefix.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return false;
  let head: string;
  try {
    head = atob(b64.slice(0, 32));
  } catch {
    return false;
  }
  const byte = (i: number) => head.charCodeAt(i);
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => byte(i) === b);
  const ihdr = head.slice(12, 16) === "IHDR";
  const u32 = (i: number) => ((byte(i) << 24) | (byte(i + 1) << 16) | (byte(i + 2) << 8) | byte(i + 3)) >>> 0;
  return signature && ihdr && u32(16) === PIXEL_ICON_SIZE && u32(20) === PIXEL_ICON_SIZE;
}

/**
 * A display name as it's kept (control characters out, any other space as a plain one, trimmed, at most 16 characters, never half of an
 * emoji), or why it can't be one (text-filter.ts nameRefusal: the list, a character that doesn't show or turns the line around, staff's
 * words for anyone but `staff`).
 */
export function checkName(name: unknown, staff = false): { name: string } | { message: string } {
  const typed = typeof name === "string" ? name : "";
  // (Cut at 16 by cut16: an emoji sequence cut after a joiner keeps its first emoji.)
  const spaced = typed
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, "")
    .replace(/\p{Zs}/gu, " ")
    .trim();
  const n = cut16(spaced);
  const why = nameRefusal(n, staff);
  return why ? { message: why } : { name: n };
}

/** A display name as it's kept, or null when it can't be one (checkName). `staff`: an admin, who may use staff's words. */
export function cleanName(name: unknown, staff = false): string | null {
  const c = checkName(name, staff);
  return "name" in c ? c.name : null;
}

/**
 * A normalized email address, or null if it doesn't look like one. A plain address only (Dec 17, the outside review of #1449): none of
 * the characters mail puts around an address (`( ) < > [ ] \ , ; : "`: a name, a comment, a list, a literal), which a mail service
 * may read as something else, so "x<y@mailinator.com>" would be kept as one address and sent to another (throwaway-emails.ts).
 */
export function cleanEmail(email: unknown): string | null {
  if (typeof email !== "string") return null;
  const e = email.trim().toLowerCase();
  return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && !/[()<>[\]\\,;:"]/.test(e) ? e : null;
}


/**
 * A deleted account's results keep this as their account (account-data.ts): no account has it (ids are 16 random
 * characters), so no profile shows them, while the game's own numbers stay right.
 */
export const DELETED_ID = "deleted";
/** What an admin's page shows for an account that was deleted (its fair-play file can outlive it). */
export const DELETED_NAME = "Deleted player";

/**
 * Writes for an account that may have been deleted since (a lobby's results, a reward) go through this in the same
 * statement, so a deleted account gets nothing new and no extra read is made.
 */
const IF_ACCOUNT = "WHERE EXISTS (SELECT 1 FROM users WHERE id = ?)";

export interface User {
  id: string;
  name: string;
  icon: string;
  email: string | null;
  google_sub: string | null;
  /** When its password was set (users.pass_at): with an email or Google, what makes an account a signed-in one (signed-in.ts). */
  pass_at: number | null;
  created_at: number;
  /** The default pawn color (users.pawn_color; NULL: white). */
  pawn_color?: string | null;
  /** 1 for a resident (users.resident; residents.ts), read with the session and by getUser; NULL or absent for anyone else. */
  resident?: number | null;
  /** When a moderator reset the name and icon and held them (users.name_held; chat-mod.ts), read with the session and by getUser. */
  name_held?: number | null;
  /** 1: it has yet to pick its username; and when it used its one name change (names.ts). */
  pick_name?: number | null;
  name_changed_at?: number | null;
}

// ---------------- Users and sessions ----------------

/** A new guest account and a session for it. */
export async function createGuest(sql: Sql, now: number, name = "Player"): Promise<{ user: User; token: string }> {
  const id = randomToken(12);
  // (A guest is never staff: "HunChess" and staff's words in its name are refused, Eric Nov 27 and Dec 3: isReservedName.)
  // (The account and its session in one trip, both or neither.)
  const token = randomToken();
  const called = cleanName(name) ?? "Player";
  await sql.batch([stmt("INSERT INTO users (id, name, created_at, last_seen) VALUES (?, ?, ?, ?)", id, called, now, now), sessionInsert(await sha256(token), id, now)]);
  // (The row as it was just written, never read back: a read that failed here left the guest behind, and the next ask made another.)
  return { user: { id, name: called, icon: "♟", email: null, google_sub: null, pass_at: null, created_at: now, pawn_color: null, resident: null, name_held: null, pick_name: null, name_changed_at: null }, token };
}

const sessionInsert = (hash: string, userId: string, now: number) =>
  stmt(`INSERT INTO sessions (token_hash, user_id, created_at, expires_at) SELECT ?, ?, ?, ? WHERE ${ACCOUNT_THERE}`, hash, userId, now, now + SESSION_DAYS * DAY, userId);
export async function createSession(sql: Sql, userId: string, now: number): Promise<string> {
  const token = randomToken();
  await sql.batch([sessionInsert(await sha256(token), userId, now)]);
  return token;
}
/** The same for a sign-in by password: null when the password it was checked against (`passAt`) has been changed or ended since. */
export async function passwordSession(sql: Sql, userId: string, passAt: number | null, now: number): Promise<string | null> {
  const token = randomToken();
  const made = await sql.first(
    "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) SELECT ?, id, ?, ? FROM users WHERE id = ? AND pass_at IS ? RETURNING user_id",
    await sha256(token),
    now,
    now + SESSION_DAYS * DAY,
    userId,
    passAt,
  );
  return made ? token : null;
}

export async function endSession(sql: Sql, token: string): Promise<void> {
  await sql.run("DELETE FROM sessions WHERE token_hash = ?", await sha256(token));
  sessionEnded();
}
/** Sessions ended by this instance: a gate's read begun before one isn't used after it (userOfRequest). Whatever ends one calls sessionEnded. */
let sessionsEnded = 0;
export const sessionEnded = () => void sessionsEnded++;
export const sessionsEndedSoFar = () => sessionsEnded;

/**
 * Expired sessions go (Dec 3, the accounts audit's issue 4: a sign-in is kept for a year, then nothing of it stays): the Worker's 15-minute
 * schedule, at most SIGN_IN.sessionPurgePerRun a run, oldest first.
 */
export async function purgeSessions(sql: Sql, now: number): Promise<void> {
  await sql.run("DELETE FROM sessions WHERE rowid IN (SELECT rowid FROM sessions WHERE expires_at < ? ORDER BY expires_at LIMIT ?)", now, SIGN_IN.sessionPurgePerRun);
}

/** "Sign out everywhere" (Dec 3): every session of the account ends, on every device. */
export async function endAllSessions(sql: Sql, userId: string): Promise<void> {
  await sql.run("DELETE FROM sessions WHERE user_id = ?", userId);
  sessionEnded();
}

export const getUser = (sql: Sql, id: string) =>
  sql.first<User>("SELECT id, name, icon, email, google_sub, pass_at, created_at, pawn_color, resident, name_held, pick_name, name_changed_at FROM users WHERE id = ?", id);

/** An account's columns as a session's read brings them (`users` as `u`): userFromToken's read, and the ban gate's (ban-gate.ts). */
export const SESSION_ACCOUNT = "u.id, u.name, u.icon, u.email, u.google_sub, u.pass_at, u.created_at, u.pawn_color, u.resident, u.name_held, u.pick_name, u.name_changed_at";
/** A live or expired session's open account and when the session ends; null: no such session, or a closed account's. */
export type SessionAccount = (User & { expires_at: number }) | null;
/**
 * What the ban gate read at the start of a request, for that request alone (Dec 22; docs/decisions/2026-12-22-session-read-once.md): kept
 * by the Request itself, never by its token, so no other request can meet it. Handed on once, and never after a session ended here: whoever
 * asks after a sign-in or a sign-out in the same request reads it new.
 */
const gateReads = new WeakMap<Request, { token: string; account: SessionAccount; ended: number }>();
/** (`ended`: sessionsEndedSoFar before the read was asked, so a session that ends while it's on its way back counts too.) */
export const keepGateRead = (request: Request, token: string, account: SessionAccount, ended: number) => void gateReads.set(request, { token, account, ended });

/** The account behind a request's session `token`: the ban gate's read where it made one just now, else its own (userFromToken). */
export async function userOfRequest(sql: Sql, request: Request, token: string | null | undefined, now: number, touch?: (userId: string) => unknown): Promise<User | null> {
  const read = gateReads.get(request);
  gateReads.delete(request);
  return userFromToken(sql, token, now, touch, read && read.token === token && read.ended === sessionsEnded ? read.account : undefined);
}

/**
 * The user a session token belongs to (null if unknown or expired). `read`: what this request already read of it (userOfRequest).
 * `touch` marks the account as seen: by default a D1 write (at most every 15 s); the Worker passes the live hub's
 * presence instead (presence.ts), which writes D1 at most once a minute.
 */
export async function userFromToken(sql: Sql, token: string | null | undefined, now: number, touch?: (userId: string) => unknown, read?: SessionAccount): Promise<User | null> {
  if (!token) return null;
  // (The session and its account in one read, Nov 10: each D1 read is a round trip, and every signed-in request starts here.)
  const s =
    read !== undefined
      ? read
      : await sql.first<User & { expires_at: number }>(
          // (A closed account's session counts for nothing (payments PR 9, the review's finding 6): one made by a sign-in that passed
          // closedSignIn just before the closing batch, an admin's test account's or a resident's, so no path past the closing holds.)
          `SELECT ${SESSION_ACCOUNT}, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND u.closed_at IS NULL`,
          await sha256(token),
        );
  if (!s || s.expires_at < now) return null;
  if (touch) touch(s.id);
  else await touchUser(sql, s.id, now);
  const { expires_at: _, ...user } = s;
  return user;
}

/** Marks an account as seen now (what "online" counts). Written at most every 15 s per account. */
export async function touchUser(sql: Sql, userId: string, now: number): Promise<void> {
  await sql.run("UPDATE users SET last_seen = ? WHERE id = ? AND last_seen < ?", now, userId, now - 15_000);
}

/** The heartbeat: marks the session's account as seen, without loading it. */
export async function touchSession(sql: Sql, token: string | null | undefined, now: number): Promise<void> {
  if (!token) return;
  const s = await sql.first<{ user_id: string; expires_at: number }>("SELECT user_id, expires_at FROM sessions WHERE token_hash = ?", await sha256(token));
  if (s && s.expires_at >= now) await touchUser(sql, s.user_id, now);
}

/**
 * Changes a profile's default pawn color and icon, and a guest's name (a signed-in account's: names.ts takeName). `staff`: an admin, who may use staff's words in a name. A name or icon a
 * moderator reset and holds (users.name_held) doesn't change: the route tells the player (api.ts).
 */
export async function updateProfile(sql: Sql, userId: string, patch: { name?: unknown; icon?: unknown; pawn?: unknown }, staff = false): Promise<User> {
  const name = patch.name === undefined ? null : cleanName(patch.name, staff);
  if (name) await sql.run("UPDATE users SET name = ? WHERE id = ? AND name_held IS NULL", name, userId);
  // The default pawn color: only "white" or "black" (the route refuses anything else before this).
  const pawn = cleanPawnColor(patch.pawn);
  if (pawn) await sql.run("UPDATE users SET pawn_color = ? WHERE id = ?", pawn, userId);
  // A drawn icon (the icon builder), or one of the old emoji icons.
  if (isPixelIcon(patch.icon) || (typeof patch.icon === "string" && (ICONS as readonly string[]).includes(patch.icon))) {
    await sql.run("UPDATE users SET icon = ? WHERE id = ? AND name_held IS NULL", patch.icon, userId);
  }
  return (await getUser(sql, userId))!;
}

/** Each account's 1 v 1 flag as others see it (users.country, unless "Show my flag" is off): only the accounts that show one. */
export async function flagsOf(sql: Sql, ids: readonly string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const rows = await sql.all<{ id: string; country: string | null; flag_off: number | null }>(
    "SELECT id, country, flag_off FROM users WHERE id IN (SELECT value FROM json_each(?))",
    JSON.stringify(ids),
  );
  return new Map(rows.flatMap((r) => {
    const f = shownFlag(r.country, r.flag_off);
    return f ? [[r.id, f] as const] : [];
  }));
}

/** The 1 v 1 flag's settings (Settings, POST /api/me/flag): "Show my flag" (users.flag_off, 1 off, NULL on) and the country picked. */
export async function setFlag(sql: Sql, userId: string, patch: { show?: boolean; country?: string }): Promise<void> {
  if (patch.show !== undefined) await sql.run("UPDATE users SET flag_off = ? WHERE id = ?", patch.show ? null : 1, userId);
  if (patch.country !== undefined) await sql.run("UPDATE users SET country = ? WHERE id = ?", patch.country, userId);
}

/** The search screens' puzzles, hidden or shown (POST /api/me/puzzles): users.puzzles_off, 1 hidden, 0 shown, NULL never chosen. */
export async function setPuzzlesHidden(sql: Sql, userId: string, hidden: boolean): Promise<void> {
  await sql.run("UPDATE users SET puzzles_off = ? WHERE id = ?", hidden ? 1 : 0, userId);
}

/** The chat's opt-in (Eric, Nov 7: off by default, "stored per account"): users.chat_on, 1 on, NULL off. */
export async function setChatOn(sql: Sql, userId: string, on: boolean): Promise<void> {
  await sql.run("UPDATE users SET chat_on = ? WHERE id = ?", on ? 1 : null, userId);
}

/** The two email choices (Dec 2; docs/decisions/2026-12-02-email-choices.md). */
export interface EmailChoices {
  /** Email about your account, fair play (points returned after a cheater is caught) and game updates. */
  updates: boolean;
  /** Email about events, sponsors and offers. */
  offers: boolean;
}

/** Stores the email choices changed in Settings (both off until then). */
export async function setEmailChoices(sql: Sql, userId: string, c: Partial<EmailChoices>): Promise<void> {
  const sets = [...(c.updates !== undefined ? ["email_updates = ?"] : []), ...(c.offers !== undefined ? ["email_offers = ?"] : [])];
  if (!sets.length) return;
  const vals = [...(c.updates !== undefined ? [c.updates ? 1 : 0] : []), ...(c.offers !== undefined ? [c.offers ? 1 : 0] : [])];
  await sql.run(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`, ...vals, userId);
}

/**
 * Signs in with a Google account or an email address. If that identity already
 * has an account, you switch to it (a guest's row is left alone: nothing of it
 * moves); otherwise it's attached to the account you're on, or a new one if that
 * account already has a different identity of the same kind.
 */
export async function signInWithIdentity(
  sql: Sql,
  current: User | null,
  kind: "google" | "email",
  value: string,
  extra: SignInExtra = {},
  now: number,
): Promise<User> {
  return withCounts(sql, await signInTo(sql, current, kind, value, extra, now), now);
}

/**
 * The account a sign-in landed on, with any counts a deleted account kept by its email or Google id taken back (purchases.ts
 * restoreCounts, Dec 3: refunds and chargebacks counted and a hold follow the person, not the account).
 */
async function withCounts(sql: Sql, u: User, now: number): Promise<User> {
  await restoreCounts(sql, u, now);
  return u;
}

/**
 * A statement for the start of a sign-in's batch that writes nothing while `cond` (SQL on the users row `?`) holds and fails the batch
 * once it doesn't (meta.value is NOT NULL), so nothing in it lands: another tab's sign-in changed the row since it was read (the outside
 * audit of Dec 4, finding 4). signInTo then runs once more on the row as it is now.
 */
export const stillSo = (cond: string, ...params: unknown[]) => stmt(`INSERT INTO meta (key, value) SELECT 'sign-in-guard', NULL WHERE NOT EXISTS (SELECT 1 FROM users WHERE ${cond})`, ...params);

async function signInTo(
  sql: Sql,
  current: User | null,
  kind: "google" | "email",
  value: string,
  extra: SignInExtra,
  now: number,
  again = false,
): Promise<User> {
  try {
    return await signInOnce(sql, current, kind, value, extra, now);
  } catch (e) {
    // (A batch's guard failed, or a write lost a race to another tab's sign-in: once more, with the signed-in row read fresh, as if this
    // sign-in had come after the other. A second failure is a real one. The first is logged, so a real failure the retry got past, or
    // that fails again, still shows: the review of #1244, R6.)
    if (again) throw e;
    console.log(`sign-in: tried once more after: ${String(e)}`);
    const fresh = current ? await getUser(sql, current.id) : null;
    // (Its password was changed or ended meanwhile, which ends this browser's session too: nothing is added to it.)
    if (current && (fresh?.pass_at ?? null) !== (current.pass_at ?? null)) throw e;
    return signInTo(sql, fresh, kind, value, extra, now, true);
  }
}

const SIGN_IN_READ = "SELECT id, name, icon, email, google_sub, pass_at, created_at, name_held, pick_name FROM users";

/**
 * What a Google sign-in brings besides its id (api.ts reads it from Google's ID token): `email`, its address when Google marks it
 * verified, and `link`, true when Google is also the authority for that address (googleVouches), so the sign-in may link to the account
 * that has it (googleLink). An email sign-in brings nothing of these. `afterGuest` (either kind, Dec 14): the browser has the guest mark
 * (api.ts GUEST_COOKIE), so a new account it makes also counts `signupAfterGuest` (funnel.ts). An unverified mark from the browser: it
 * only feeds that count, never a reward, a limit or anything a player sees.
 */
export type SignInExtra = { email?: string | null; link?: boolean; afterGuest?: boolean };

/**
 * Whether Google is the authority for a verified address (the review of #1244, R2; Google's sign-in guidance): a Gmail address, or one in
 * the Workspace domain the ID token's `hd` names. For any other address (a Google account made with a Yahoo, school or work address), the
 * verified mark says only that the address was confirmed when the Google account was made: its holder may have changed since (a
 * university's `jo@uni.edu` given to a new person). An email code proves the mailbox today, so only these addresses link.
 */
export function googleVouches(email: string | null | undefined, hd: unknown): boolean {
  const e = cleanEmail(email);
  if (!e) return false;
  return /@(gmail|googlemail)\.com$/.test(e) || (typeof hd === "string" && hd.length > 0 && e.endsWith(`@${hd.toLowerCase()}`));
}

/**
 * The account a Google sign-in links to (the outside audit of Dec 4, finding 4): a Google account new to us whose verified `email` is an
 * account's with no Google account yet, when Google vouches for the address (`extra.link`), signing in signed out, as a guest, or from an
 * account that has a Google account of its own (as if signed out first: the review of #1244, R5). Its holder signed up with an email code
 * and later chose Google on another device; before, that made a second account. An address Google vouches for proves the same mailbox an
 * email code does, so it opens nothing a code wouldn't. Null: no such account, the Google account is ours already, no `link`, or you're
 * signed in to an account without one (adding a way in attaches it to the account you're on, as before). An account with a Google account
 * keeps it, and the new one is its own. signInTo links it; fair play's signInBan checks it first, as the account being signed in to, and
 * its evasionAccount never links (`link: false`).
 */
export async function googleLink(sql: Sql, current: User | null, sub: string, extra: SignInExtra): Promise<User | null> {
  const verified = extra.link ? cleanEmail(extra.email) : null;
  if (!verified || (current && !current.google_sub && isSignedIn(current))) return null;
  if (await sql.first("SELECT 1 AS x FROM users WHERE google_sub = ?", sub)) return null;
  return sql.first<User>(`${SIGN_IN_READ} WHERE email = ? AND google_sub IS NULL`, verified);
}

async function signInOnce(
  sql: Sql,
  current: User | null,
  kind: "google" | "email",
  value: string,
  extra: SignInExtra,
  now: number,
): Promise<User> {
  const col = kind === "google" ? "google_sub" : "email";
  const byIdentity = await sql.first<User>(`${SIGN_IN_READ} WHERE ${col} = ?`, value);
  const link = !byIdentity && kind === "google" ? await googleLink(sql, current, value, extra) : null;
  const found = byIdentity ?? link;
  if (found) {
    // (A guest signing in to an account, where sign-in isn't set up (api.ts passes only a signed-in account): as if signed out. The guest's
    // row is left alone and nothing of it moves (Eric, Dec 14: docs/decisions/2026-12-14-guest-merge-deleted.md).)
    const owner = { ...found };
    if (link) {
      // (Only while it still has no Google account: the guard fails the batch if another sign-in gave it one meanwhile.)
      // (`way_in_at`: a new way in pauses trading for TRADES.wayInDays: trades.ts.)
      await sql.batch([stmt("UPDATE users SET google_sub = ?, way_in_at = ? WHERE id = ? AND google_sub IS NULL", value, now, owner.id), stillSo("id = ? AND google_sub = ?", owner.id, value)]);
      owner.google_sub = value;
    }
    if (kind === "google" && !owner.email && (await adoptGoogleEmail(sql, owner.id, extra, now))) return keptIdentities(sql, (await getUser(sql, owner.id))!, now);
    // (A Google sign-in to an account: its Google id kept as fair play keeps a banned or pooled account's others, as one attached below
    // is; nothing is written for any other account. Every time, not only as it's linked: a retry after a link that landed (a later write
    // failing) finds the account by its Google id, with no link left to see: the review of #1244, R4.)
    if (kind === "google") return keptIdentities(sql, owner, now);
    return owner;
  }
  if (current && !current[col]) {
    // (A signed-in account adding its first email or Google id: it keeps its other devices' sessions. A guest never gets here from the API,
    // which passes only a signed-in account (api.ts `joining`): a guest's new email or Google id makes a new account below.)
    // (Only while it has none of this kind: two tabs adding two different ones never leave the second in place of the first.)
    await sql.batch([
      // (`way_in_at`: a new way in pauses trading for TRADES.wayInDays: trades.ts.)
      stmt(`UPDATE users SET ${col} = ?, way_in_at = ? WHERE id = ? AND ${col} IS NULL`, value, now, current.id),
      stillSo(`id = ? AND ${col} = ? AND pass_at IS ?`, current.id, value, current.pass_at ?? null),
      ...(kind === "email" ? typedGone(value, current.id) : []),
    ]);
    if (kind === "google" && !current.email) await adoptGoogleEmail(sql, current.id, extra, now);
    return keptIdentities(sql, (await getUser(sql, current.id))!, now);
  }
  const id = randomToken(12);
  // A new account is "Player" until its owner picks a username (`pick_name`, Dec 24: the app asks before it goes in): never their Google name or the start of their email,
  // which everyone would see (docs/decisions/2026-10-15-delete-my-account-and-download-my-data.md).
  // (Counted with the account, in its batch: a sign-up that loses a race to another tab's counts nothing, and its retry finds the account.)
  await sql.batch([
    stmt(`INSERT INTO users (id, name, ${col}, created_at, last_seen, pick_name) VALUES (?, 'Player', ?, ?, ?, 1)`, id, value, now, now),
    ...(kind === "email" ? typedGone(value, id) : []),
    funnelStmt("signup", now),
    ...(extra.afterGuest ? [funnelStmt("signupAfterGuest", now)] : []),
  ]);
  // (A new account gets no way-in time: its email came with it, as an email sign-up's does. The delta review of #1438, low 1.)
  if (kind === "google") await adoptGoogleEmail(sql, id, extra, null);
  return (await getUser(sql, id))!;
}

/** An address an account now has confirmed comes off every account that only typed it, and what that account had typed goes (typed-emails.ts). */
export const typedGone = (email: string, userId: string): Stmt[] => [stmt("DELETE FROM typed_emails WHERE email = ?", email), stmt("DELETE FROM typed_emails WHERE user_id = ?", userId)];

/**
 * A banned or pooled account's email or Google id kept as fair play keeps its others (fairplay-schema.ts keepIdentities), as it comes to the
 * account: one added, a Google id it signs in with, an email Google brings. setCase keeps only the ones the account has as its case opens,
 * and doesn't run again for it (the #1169 review's S3). Answers the account.
 */
export async function keptIdentities(sql: Sql, u: User, now: number): Promise<User> {
  await sql.batch(keepIdentities(u.id, now, await identityHashes(u)));
  return u;
}

/**
 * A Google account brings its (verified) email to an account that has none, when no other account uses it: on every
 * Google sign-in, so accounts made before this, or made fresh by Google, get it too (admins and fair play match on it).
 * An address Google doesn't vouch for that another account gave at sign-up isn't taken from it: its holder can still get back in by a code.
 */
async function adoptGoogleEmail(sql: Sql, userId: string, { email, link }: SignInExtra, now: number | null): Promise<boolean> {
  const e = cleanEmail(email);
  if (!e || (await sql.first("SELECT id FROM users WHERE email = ?", e))) return false;
  if (!link && (await sql.first("SELECT 1 AS x FROM typed_emails WHERE email = ? AND user_id <> ? LIMIT 1", e, userId))) return false;
  // (`way_in_at`: an email added is a new way in, as below: trading waits TRADES.wayInDays. The review of #1438, N2.)
  await sql.batch([stmt("UPDATE users SET email = ?, way_in_at = COALESCE(?, way_in_at) WHERE id = ? AND email IS NULL", e, now, userId), ...typedGone(e, userId)]);
  return true;
}

// ---------------- Email codes ----------------

// (The numbers: SIGN_IN in settings.ts. The rules: docs/decisions/2026-12-03-signin-codes.md, the accounts audit's issues 2 and 3.)
const HOUR = 3_600_000;
const CODE_DAY = 86_400_000;

export type CodeStart =
  /** Emailed: a new code, or (`again`) the live one sent again. `long`: a long code (past the address's wrong codes for the day). */
  | { ok: true; code: string; again: boolean; long: boolean }
  /** Not emailed (the hour's sends are used), but the newest code emailed to the address still works: the app asks for it. */
  | { ok: true; code: null; again: true; long: boolean }
  | { ok: false; message: string };

/** The lines a refused code says (api.ts answers them). */
export const CODE_LINES = {
  justSent: "A code was just sent. Wait a few seconds and try again.",
  hour: "Too many codes for this address. Try again in an hour.",
  keep: "We've already emailed this address a code. Enter the code from the newest email; it still works.",
  wrongDay: "Too many wrong codes were tried for this address today, so this code stopped working. Send a new one and we'll email you a longer code.",
} as const;

const keys = new Map<string, Promise<CryptoKey>>();
/** HMAC-SHA256 of `text` under the Worker's key (codeKey in api.ts: never stored, never in D1), as hex. */
export async function hmac(key: string, text: string): Promise<Uint8Array> {
  let k = keys.get(key);
  if (!k) {
    k = crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    if (keys.size > 8) keys.clear();
    keys.set(key, k);
  }
  return new Uint8Array(await crypto.subtle.sign("HMAC", await k, new TextEncoder().encode(text)));
}
export const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
/**
 * A code as the row keeps it (Dec 3: keyed, so a copy of the database alone can't turn a hash back into its code; a plain sha256 of
 * a 6-digit code reverses in a million tries). What was typed is cleaned first as core's cleanCode cleans a long code (a 6-digit one's
 * digits stay as they are): a pasted code with its dash or spaces is the same code.
 */
export const codeHash = async (key: string, email: string, code: string) => hex(await hmac(key, `code:${email}:${cleanCode(String(code).slice(0, 64), true)}`));
/**
 * The code a row's seed stands for (only with the key): the same code can be emailed again without the row holding it. `long`:
 * SIGN_IN.longLength characters of LONG_ALPHABET, 5 bits of the key's hash each (1 in about 10^15 for a guess); else 6 digits.
 */
async function codeOf(key: string, email: string, seed: string, long: boolean): Promise<string> {
  const b = await hmac(key, `seed:${email}:${seed}`);
  if (long) return Array.from({ length: SIGN_IN.longLength }, (_, i) => LONG_ALPHABET[b[i]! & 31]!).join("");
  return String((((b[0]! << 24) | (b[1]! << 16) | (b[2]! << 8) | b[3]!) >>> 0) % 1_000_000).padStart(6, "0");
}

/**
 * Sign-in code records go once nothing in them is needed: an hour after their last code was sent (by then it has expired and its
 * hour's count is spent), and not while the address's wrong codes today still count (a day from the first: until then its codes are
 * long). The Worker's 15-minute schedule runs this (index.ts).
 */
export async function purgeEmailCodes(sql: Sql, now: number): Promise<void> {
  await sql.run("DELETE FROM email_codes WHERE sent_at < ? AND (wrong_at IS NULL OR wrong_at < ?)", now - HOUR, now - CODE_DAY);
}

/** Whether the address is past its wrong codes for the day (SQL over an email_codes row; `now` and `n` are the statement's parameters). */
const pastWrongs = (now: string, n: string, day: string) => `(COALESCE(wrong_n, 0) >= ${n} AND wrong_at IS NOT NULL AND ${now} - wrong_at < ${day})`;

/**
 * A sign-in code for an address, to email (`key`: the Worker's, codeKey in api.ts). One statement checks the limits and records the
 * send, so starts at once can't all pass them and send more emails (docs/decisions/2026-10-16-integrity-followups.md):
 *   - one send per SIGN_IN.resendSeconds and SIGN_IN.sendsPerHour an hour (a new hour starts the count again);
 *   - while the address has a live code, the send is that same code again, never a new one: a stranger asking for the owner's address
 *     can't void the code the owner is about to type (and their request only emails the owner the owner's code);
 *   - the hour's last send keeps its code working until the hour is up, so a stranger using up the hour never leaves the owner without
 *     a code that works (nothing a stranger does ends it early: verifyEmailCode). Asked again then, the answer is `code: null`: no
 *     email, and the app asks for the code already sent;
 *   - past SIGN_IN.wrongPerDay wrong codes today, a new code is long (`long`). The 6-digit code the last of them ended is replaced at the
 *     next request whatever the hour's count (once a day at most: the next is long, and no wrong code ends that), so the owner is never
 *     left without a code (docs/decisions/2026-12-03-long-codes.md).
 */
export async function startEmailCode(sql: Sql, email: string, now: number, key: string): Promise<CodeStart> {
  const seed = randomToken(12);
  const [short, long] = await Promise.all([codeOf(key, email, seed, false), codeOf(key, email, seed, true)]);
  const S = SIGN_IN;
  // (?4 now, ?5 the resend gap, ?6 the hour's sends, ?7 an hour, ?8 a code's life, ?9 the long code's hash, ?10 wrong codes a day, ?11 a
  // day. A 6-digit code is never live past the day's wrong codes: their last ends it.)
  const live = "(code_seed IS NOT NULL AND expires_at >= ?4)";
  const past = pastWrongs("?4", "?10", "?11");
  const reset = "(?4 - hour_start > ?7)";
  const count = `(CASE WHEN ${reset} THEN 1 ELSE sends_this_hour + 1 END)`;
  const windowEnd = `((CASE WHEN ${reset} THEN ?4 ELSE hour_start END) + ?7)`;
  const sent = await sql.first<{ seed: string; long: number }>(
    `INSERT INTO email_codes (email, code_hash, code_seed, code_long, expires_at, attempts, sent_at, hour_start, sends_this_hour) VALUES (?1, ?2, ?3, 0, ?4 + ?8, 0, ?4, ?4, 1)
     ON CONFLICT (email) DO UPDATE SET
       code_hash = CASE WHEN ${live} THEN code_hash WHEN ${past} THEN ?9 ELSE excluded.code_hash END,
       code_seed = CASE WHEN ${live} THEN code_seed ELSE excluded.code_seed END,
       code_long = CASE WHEN ${live} THEN code_long WHEN ${past} THEN 1 ELSE 0 END,
       attempts = CASE WHEN ${live} THEN attempts ELSE 0 END,
       expires_at = MAX(CASE WHEN ${live} THEN MAX(expires_at, ?4 + ?8) ELSE ?4 + ?8 END, CASE WHEN ${count} >= ?6 THEN ${windowEnd} ELSE 0 END),
       sent_at = ?4,
       hour_start = CASE WHEN ${reset} THEN ?4 ELSE hour_start END,
       sends_this_hour = ${count}
     WHERE ?4 - sent_at >= ?5 AND (${reset} OR sends_this_hour < ?6 OR (${past} AND COALESCE(code_long, 0) = 0))
     RETURNING code_seed AS seed, code_long AS long`,
    email,
    await codeHash(key, email, short),
    seed,
    now,
    S.resendSeconds * 1000,
    S.sendsPerHour,
    HOUR,
    S.codeMinutes * 60_000,
    await codeHash(key, email, long),
    S.wrongPerDay,
    CODE_DAY,
  );
  if (sent) {
    const isLong = sent.long === 1;
    if (sent.seed === seed) return { ok: true, code: isLong ? long : short, again: false, long: isLong };
    return { ok: true, code: await codeOf(key, email, sent.seed, isLong), again: true, long: isLong };
  }
  // Refused (the read only picks the answer): the resend gap, or the hour's sends (with a code that still works, or none).
  const row = await sql.first<{ sent_at: number; expires_at: number; code_seed: string | null; code_long: number | null }>(
    "SELECT sent_at, expires_at, code_seed, code_long FROM email_codes WHERE email = ?",
    email,
  );
  if (row && now - row.sent_at < S.resendSeconds * 1000) return { ok: false, message: CODE_LINES.justSent };
  if (row && row.code_seed !== null && row.expires_at >= now) return { ok: true, code: null, again: true, long: row.code_long === 1 };
  return { ok: false, message: CODE_LINES.hour };
}

/**
 * Checks a code (`key`: the Worker's, as startEmailCode); it works once, for SIGN_IN.codeMinutes (or until the hour is up: startEmailCode).
 * A wrong code never
 * ends the code early, so a stranger's guesses can't take the owner's code away (the review of #1193, Dec 3), with one exception: a wrong
 * 6-digit code counts toward the address's SIGN_IN.wrongPerDay, and the last of them ends it (more guesses at 6 digits would be too
 * many). The codes emailed after it that day are long, and a wrong code against one is not even recorded.
 */
export async function verifyEmailCode(sql: Sql, email: string, code: string, now: number, key: string): Promise<boolean> {
  // One statement, so checks at once can't share a code or a count (docs/decisions/2026-10-16-sign-in-races.md): it counts the check
  // while the code is live, and uses the code up if it's right. Only the check whose statement used it up gets in.
  // (?3 now, ?4 wrong codes a day, ?5 a day; `day`: the address's day is over, so its count starts again.)
  const day = "(wrong_at IS NULL OR ?3 - wrong_at >= ?5)";
  const wrongs = `(CASE WHEN ${day} THEN 1 ELSE COALESCE(wrong_n, 0) + 1 END)`;
  const row = await sql.first<{ ok: number }>(
    `UPDATE email_codes SET attempts = attempts + 1,
       expires_at = CASE WHEN code_hash = ?1 THEN 0 WHEN ${wrongs} >= ?4 THEN 0 ELSE expires_at END,
       wrong_at = CASE WHEN code_hash = ?1 THEN wrong_at WHEN ${day} THEN ?3 ELSE wrong_at END,
       wrong_n = CASE WHEN code_hash = ?1 THEN wrong_n ELSE ${wrongs} END
     WHERE email = ?2 AND code_seed IS NOT NULL AND expires_at >= ?3 AND (COALESCE(code_long, 0) = 0 OR code_hash = ?1)
     RETURNING code_hash = ?1 AS ok`,
    await codeHash(key, email, code),
    email,
    now,
    SIGN_IN.wrongPerDay,
    CODE_DAY,
  );
  return row?.ok === 1;
}

/**
 * What a refused check says about the address's code: `ended`, its 6-digit code was ended by its wrong codes today (the next code is
 * long; not once a long code is out, as a wrong code then is only wrong), and `long`, its live code is a long one (the app's field takes
 * it, and the refusal is counted for ops: api.ts). The delta review of #1193, S1 and N2.
 */
export async function codeState(sql: Sql, email: string, now: number): Promise<{ ended: boolean; long: boolean }> {
  const row = await sql.first<{ ended: number; long: number }>(
    `SELECT ${pastWrongs("?2", "?3", "?4")} AND COALESCE(code_long, 0) = 0 AS ended, (code_long = 1 AND code_seed IS NOT NULL AND expires_at >= ?2) AS long FROM email_codes WHERE email = ?1`,
    email,
    now,
    SIGN_IN.wrongPerDay,
    CODE_DAY,
  );
  return { ended: row?.ended === 1, long: row?.long === 1 };
}

/** A code spent without signing in (a sign-in refused for a ban, api.ts): it can't be checked again. */
export async function spendEmailCode(sql: Sql, email: string): Promise<void> {
  await sql.run("UPDATE email_codes SET expires_at = 0 WHERE email = ?", email);
}

// ---------------- Results and profiles ----------------

export interface MatchResult {
  mode: "classic" | "crowd" | "boss" | "squads";
  online: boolean;
  placement: number;
  players: number;
  team?: "w" | "b" | null;
  teamWon?: boolean | null;
  avgScore?: number | null;
  rating?: number | null;
  /** The profile's stats (recorded from Oct 6, 2026; see MatchFeats in core). */
  brilliant?: number | null;
  bestMove?: string | null;
  cuts?: number | null;
  cutsSurvived?: number | null;
  strikes?: number | null;
  strikesSurvived?: number | null;
  survived?: boolean | null;
  lastStand?: boolean | null;
  bossElo?: number | null;
  bossId?: string | null;
  /** An online match: its lobby's code (the server sets it; a solo result has none). */
  lobby?: string | null;
  /** It counts for ranking (the lobby decides: isRankedMatch). Solo results never do. */
  ranked?: boolean | null;
  /** Held off ranking: its player is in a fair-play review (or banned). Counted again if they're cleared. */
  held?: boolean;
  /** The player had the eval bar on (Settings), as far as their app said. */
  evalBar?: boolean | null;
  /**
   * Recorded because the player abandoned the match (gone too long, idle or removed: the match room says; never the app's word). A solo
   * game left (SOLO_ABANDON) is written by the server's own statement (xp.ts abandonStatements), never through this.
   */
  abandoned?: boolean;
  /** XP (Nov 9; xp.ts): the player's time in the game and own moves, as the server counted them, and the game's XP as granted. */
  playMs?: number | null;
  moves?: number | null;
  xp?: XpGrant | null;
  /**
   * The Hidden Boss's fight: how many of his forms it beat (RECLUSE_FORMS' order; core's recluseFormsBeaten). Kept only on his fights'
   * rows, held to what the row can be (a win beat all three; anything else at most two), so a device's word can't say more.
   */
  formsBeaten?: number | null;
}

/** A count from a result (0-500), or null. */
const count = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.min(500, Math.round(n))) : null);
const flag = (b: unknown) => (b === true ? 1 : b === false ? 0 : null);
/** A move in SAN (e.g. Nxe5, O-O-O, e8=Q+), or null. */
export const cleanSan = (m: unknown) => (typeof m === "string" && /^(?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?)[+#]?$/.test(m) ? m : null);
/** The largest average move score a result keeps (either sign): far past any real one, so only a made-up value is held to it. */
const AVG_SCORE_MAX = 1_000_000;

/**
 * `once.since`: written only if this account has no result from this online lobby (`r.lobby`) since then (a lobby writing it again).
 * `once.soloGame` (a solo result: its game's id, the device's word): written only if this account has no result of that game yet,
 * its own or the loss recorded when it was left (xp.ts abandonStatements, SOLO_ABANDON), and kept on the row for the next.
 */
/**
 * A mode rank's part of an online result's batch (mode-ranks.ts recordCrowdResult; never from an app): `pre` runs first (the rank's
 * guarded write, a leave's mark), `guard` is one more condition on the result row (it goes in only with the rank's write), and `rp` the
 * rank points the match moved (null: none). `waits`: the rank isn't written with it but after it (results.rank_wait 1: Squads, a place
 * that can't be compared yet; mode-ranks.ts recordModeRank).
 */
export interface ResultRankPart {
  pre: Stmt[];
  guard?: Stmt;
  rp: number | null;
  waits?: boolean;
  /** How many opponents the rank was measured against, a placement match's too (null: it didn't move), and the player's party in the lobby (null: none). */
  opponents?: number | null;
  party?: string | null;
  /** A 50 v 50's opponents who stayed (core crowdStayed; null: as `opponents`). */
  stayed?: number | null;
  /** The accounts a shared device kept out of a 50 v 50 result's opponents (core crowdApart; null or empty: none). */
  apart?: readonly string[] | null;
}

/**
 * Scoresheets' part of an online result (Dec 17; scoresheets-store.ts countStatements; never from an app): the game's key and what it added
 * to each kind of etching. Written in the result's own batch, after its row and only once that row is in (as this write's: its lobby and
 * time), on the copies the player wears and owns then.
 */
export interface ResultEtch {
  game: string;
  counts: Record<string, EtchCounts>;
}

export async function recordResult(sql: Sql, userId: string, r: MatchResult, now: number, once?: { since: number } | { soloGame: string }, rank?: ResultRankPart, etch?: ResultEtch): Promise<void> {
  const rating = typeof r.rating === "number" && Number.isFinite(r.rating) ? Math.round(r.rating) : null;
  const cuts = count(r.cuts);
  const strikes = count(r.strikes);
  const mode = r.mode === "crowd" || r.mode === "boss" || r.mode === "squads" ? r.mode : "classic";
  // Only an online match the lobby judged ranked counts (a solo result, posted by the browser, never does).
  const ranked = r.online && r.ranked === true;
  const lobby = r.online && typeof r.lobby === "string" && /^[A-Z2-9]{5}$/.test(r.lobby) ? r.lobby : null;
  // (One batch: the row and the rating it moves go in together. The rating is the latest counting result's, read again, so a
  // result written late, or twice, never puts an older rating back: Nov 10, finding 9.)
  const rated = rating !== null && ranked && !r.held;
  const since = once && "since" in once ? once.since : null;
  const soloGame = !r.online && once && "soloGame" in once ? once.soloGame : null;
  const bossId = typeof r.bossId === "string" && bossDef(r.bossId) ? r.bossId : null;
  const teamWon = r.teamWon === undefined || r.teamWon === null ? null : r.teamWon ? 1 : 0;
  // (His fights only. Won: all of them, whatever was sent; else the number sent, held to 0-2; none sent: none known.)
  const formsBeaten =
    mode === "boss" && bossId === HIDDEN_ROOM.boss && (teamWon === 1 || (typeof r.formsBeaten === "number" && Number.isFinite(r.formsBeaten)))
      ? recluseFormsBeaten(teamWon === 1, r.formsBeaten ?? 0)
      : null;
  // (A mode rank's points only with an online lobby's result, whose rank part the server wrote: never a solo result's. A rank part that
  // can't ride with its result (no lobby code, or one that fails the code's test, or no `since`) is refused, never dropped: dropped, its
  // rank write and the row's guard would go, and each try would insert another result row. #1111's review, N1.)
  const part = r.online && lobby !== null && since !== null ? rank : undefined;
  if (rank && !part) throw new Error(`recordResult: a rank part needs an online result keyed by its lobby (${String(r.lobby)})`);
  await sql.batch([
    ...(part?.pre ?? []),
    stmt(
      `INSERT INTO results (user_id, mode, online, placement, players, team, team_won, avg_score, rating, played_at,
         brilliant, best_move, cuts, cuts_survived, strikes, strikes_survived, survived, last_stand, boss_elo, lobby, ranked, held, boss_id, eval_bar, abandoned,
         play_ms, moves, xp_before, xp_parts, xp_none, xp_rewards, coins, solo_game, forms_beaten, rp, rank_wait, rp_opponents, rp_party, rp_stayed, rp_apart)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? ${IF_ACCOUNT}
       ${since !== null ? "AND NOT EXISTS (SELECT 1 FROM results WHERE user_id = ? AND lobby = ? AND online = 1 AND played_at >= ?)" : ""}
       ${soloGame !== null ? "AND NOT EXISTS (SELECT 1 FROM results WHERE user_id = ? AND solo_game = ?)" : ""}
       ${part?.guard ? `AND ${part.guard.sql}` : ""}`,
      userId,
      mode,
      r.online ? 1 : 0,
      Math.max(1, Math.round(r.placement)),
      Math.max(1, Math.round(r.players)),
      // (A side's letter and a finite number only: POST /api/results spreads the device's body into this, and these two were bound raw,
      // so a row could hold up to a body's 256 KB of text: the outside audit of Dec 4, pass 2a, finding 3.)
      r.team === "w" || r.team === "b" ? r.team : null,
      teamWon,
      typeof r.avgScore === "number" && Number.isFinite(r.avgScore) ? Math.max(-AVG_SCORE_MAX, Math.min(AVG_SCORE_MAX, r.avgScore)) : null,
      rating,
      now,
      count(r.brilliant),
      cleanSan(r.bestMove),
      cuts,
      cuts === null ? null : Math.min(cuts, count(r.cutsSurvived) ?? 0),
      strikes,
      strikes === null ? null : Math.min(strikes, count(r.strikesSurvived) ?? 0),
      flag(r.survived),
      flag(r.lastStand),
      mode === "boss" && typeof r.bossElo === "number" && BOSS_TIERS.includes(r.bossElo) ? r.bossElo : null,
      lobby,
      ranked ? 1 : 0,
      r.held ? 1 : 0,
      bossId,
      flag(r.evalBar),
      // (Only an online match's room says a player abandoned it.)
      r.online && r.abandoned === true ? 1 : null,
      // (XP's facts are the server's: the caller's, never the app's.)
      typeof r.playMs === "number" && Number.isFinite(r.playMs) ? Math.max(0, Math.round(r.playMs)) : null,
      typeof r.moves === "number" && Number.isFinite(r.moves) ? Math.max(0, Math.min(10_000, Math.round(r.moves))) : null,
      ...xpColumns(r.xp),
      soloGame,
      formsBeaten,
      part?.rp ?? null,
      part?.waits ? 1 : null,
      part?.opponents ?? null,
      part?.party ?? null,
      part?.stayed ?? null,
      part?.apart?.length ? JSON.stringify(part.apart) : null,
      // (An account deleted mid-match gets nothing new.)
      userId,
      ...(since !== null ? [userId, lobby, since] : []),
      ...(soloGame !== null ? [userId, soloGame] : []),
      ...(part?.guard?.params ?? []),
    ),
    // Only a ranked match moves your ranking (and not while fair play holds your results).
    ...(rated ? [stmt(`UPDATE users SET rating = ${LATEST_RATING("users.id")} WHERE id = ?`, userId)] : []),
    // Scoresheets (Dec 17): an online result's counts, only once its row is in (this write's lobby and time).
    ...(etch && lobby !== null && since !== null
      ? countStatements(userId, etch.game, now, etch.counts, cond("EXISTS (SELECT 1 FROM results WHERE user_id = ? AND lobby = ? AND online = 1 AND played_at = ?)", userId, lobby, now))
      : []),
  ]);
}

/** Your result in an online match, by its lobby's code (the latest, if a code was used again): for "See your result". */
export interface LobbyResult {
  mode: string;
  placement: number;
  players: number;
  /** When it was recorded: the same as the profile's recent match. */
  playedAt: number;
}

export async function lobbyResult(sql: Sql, userId: string, code: string): Promise<LobbyResult | null> {
  const row = await sql.first<{ mode: string; placement: number; players: number; played_at: number }>(
    "SELECT mode, placement, players, played_at FROM results WHERE user_id = ? AND lobby = ? AND online = 1 ORDER BY played_at DESC, id DESC LIMIT 1",
    userId,
    code,
  );
  return row ? { mode: row.mode, placement: row.placement, players: row.players, playedAt: row.played_at } : null;
}

export interface ModeStats {
  matches: number;
  wins: number;
  finals: number;
  avgPlacement: number | null;
  best: number | null;
  teamWins: number;
}

export interface Profile {
  user: Pick<User, "id" | "name" | "icon"> & { signedIn: boolean; email: string | null; google: boolean; pawn: PawnColor; nameHeld?: true; password?: true; pickName?: true; nameUsed?: true };
  shop: ShopState;
  locker: LockerState;
  stats: { all: ModeStats; classic: ModeStats; crowd: ModeStats; boss: ModeStats };
  rating: number | null;
  /** Ranked 1 v 1: the rank ("Gold II – 45", "Placement 2/5") and the record. */
  ranked1v1: RankedSummary;
  recent: { mode: string; online: boolean; placement: number; players: number; teamWon: boolean | null; playedAt: number }[];
  /** Your chat ban in force and a moderator's notice you haven't seen (chat-mod.ts); missing when neither. */
  chatMod?: { block?: ChatBlock; notice?: ChatNotice };
  /** Rank Protection (rank-protection.ts): rank points given back since you last looked, by mode (the notice shows once). */
  pointsBack?: PointsBackNotice;
  /** Chat is on for this account (its opt-in, users.chat_on; off by default, and always for a guest: theirs is on the device). */
  chatOn: boolean;
  /** A signed-in account's email choices (users.email_updates, email_offers; Dec 2): account, fair play and game updates; offers. */
  emails?: EmailChoices;
  /**
   * The 1 v 1 flag (Dec 6; users.country, flag_off): the account's country (null: none known yet) and whether "Show my flag" is on. A
   * guest's too: its account is this device's.
   */
  flag: { country: string | null; show: boolean };
  /** The search screens' puzzles hidden (users.puzzles_off, Dec 26). Left out: never chosen, so the device's own choice from before stands. */
  puzzlesHidden?: boolean;
  /** A chargeback's one-time message is due (payments PR 9; purchases.ts chargeback): shown once, then POST /api/buy/notice. */
  chargebackNotice?: true;
  /** A guest where sign-in is set up (Dec 2, GET /api/me): whether this device or guest has played today's 50 v 50. */
  guest?: { crowdPlayed: boolean };
  /** Your XP (Nov 9): your level and its ring come from it (core's levelOf, levelProgress). */
  xp: number;
  /**
   * Ranked's leave rules (L1, Nov 9; ranked.ts rankedLeaves): a lockout, the delayed queue, what a dodge would cost now, and home's
   * note after a dodge. Null while PAUSE_LEAVE_PENALTIES is on (nothing applies).
   */
  leaves: RankedLeaves | null;
  /**
   * The 50 v 50 and Squads ranks (R2, Dec 5; mode-ranks-schema.ts modeSummary): each mode's rank, counted matches, 1st places and peak,
   * as the public profile's `crowdRank` and `squadsRank`; null while that mode's rank isn't recorded (mode-ranks.ts modeRanksOn).
   */
  crowdRank: ModeSummary | null;
  squadsRank: ModeSummary | null;
  /**
   * Each mode's leave rules (Dec 5: its own marks lock it alone; rankedLeaves with the mode), for home's line and note with that mode
   * picked. A mode's null while its rank isn't recorded or PAUSE_LEAVE_PENALTIES rests the rules. No delayed queue in these modes.
   */
  modeLeaves: { crowd: RankedLeaves | null; squads: RankedLeaves | null };
  /** The server's time as it answered, sent with a lockout only: the app counts it down on its own clock, right or wrong. */
  now?: number;
  /** The tutorials finished, of the five, in their order (Dec 23; tutorial.ts). */
  tutorials: TutorialPartId[];
  /** A new account's: the tutorials it's still to be taken into by itself (tutorial.ts partsWaiting). Missing: none. */
  tutorialsWaiting?: TutorialPartId[];
  /** The tower's tutorial was started, played or skipped (tutorial.ts towerBegun). Missing: never. */
  towerTutorialBegun?: true;
  /** The day streak (Dec 3; rewards.ts userStreak, core's streak.ts): today's and the longest. Missing if it couldn't be read. */
  streak?: StreakView;
  /**
   * The account has beaten Santa in the Holiday Dungeon (Dec 19: its Claus Crate granted, locker.ts clausCrateWon): the board keeper's
   * winter boards are for sale to it (core WINTER_BOARDS). False if it couldn't be read: buyItem asks again.
   */
  beatSanta: boolean;
}

/**
 * Your profile. `admins`: who's an admin (admin.ts): an admin's shop and locker have one of every item, never stored. `opts.after`: a
 * write the results wait for (GET /api/me: a solo game left, recorded as a loss first: xp.ts abandonSoloGame), beside the other reads.
 */
export async function profile(
  sql: Sql,
  user: User,
  admins: AdminCheck = NO_ADMINS,
  opts: { leaves?: boolean; after?: (sql: Sql) => Promise<unknown>; modes?: Partial<Record<RankMode, boolean>>; country?: string | null; /** Accounts made from then on are new to the tutorials (TUTORIAL.newFrom; every one, on a test server). */ newFrom?: number | null } = {},
): Promise<Profile> {
  const admin = admins(user);
  // (Dec 21: this answer's reads go together, each table read once: reads.ts. A part that can't be read has its fallback, but an overload
  // of the database fails the whole answer, which the app then asks for again: never an account that looks empty. The one exception is the
  // flag's country, saved below: the next load saves it.)
  sql = readTogether(sql);
  const settled = opts.after ? opts.after(sql) : Promise.resolve();
  // (Asked for with the first reads; asked again after `after` only if it wrote something.)
  if (opts.after) for (const early of [resultSums, latestResults]) early(sql, user.id).catch(() => undefined);
  // The Welcome Crate's backfill (Nov 6): an account that has finished enough games gets it here, on its next sign-in or app load,
  // once ever (welcome.ts). Never in the way of the profile. The locker's holdings are read after it; nothing else waits on it.
  const finished = () => settled.then(() => finishedGames(sql, user.id));
  const welcome = orElse(grantWelcomeCrate(sql, user.id, Date.now(), async () => (isSignedIn(user) ? finished() : null)), [], `welcome crate for ${user.id}`);
  // (The Welcome Champion Capsule beside it, Dec 21: champion-capsule.ts. Never a guest's or a resident's, so nothing is read for one.)
  const getsCapsule = isSignedIn(user) && user.resident !== 1;
  const capsule = getsCapsule && orElse(grantCapsule(sql, user.id, Date.now()), false, `champion capsule for ${user.id}`);
  // Every part's reads at once (Nov 10): each D1 read is a round trip (about 40 ms from a Worker), and the app's home waits on this.
  // One after another they were 28 round trips, over a second; at once, about four (test/me-round-trips.test.ts).
  // (The results: each mode's numbers added up, the latest rating that counts and the 10 latest games, never every row of the account: the
  // outside audit of Dec 4, finding 6, as GET /api/me runs this on every app load.)
  // (A mode's rank and leaves only while it's recorded: `opts.modes`, the caller's modeRanksOn.)
  const now = Date.now();
  const modeOn = (m: RankMode) => !!opts.modes?.[m];
  // (One read of each mode's row for its summary and its leave rules: the review of #1258, N2.)
  const modeRow = { crowd: modeOn("crowd") ? readModeRow(sql, user.id, "crowd") : null, squads: modeOn("squads") ? readModeRow(sql, user.id, "squads") : null };
  const modeLeave = (m: RankMode) => (opts.leaves === false || !modeRow[m] ? null : orElse(rankedLeaves(sql, user.id, now, m, modeRow[m]!), null));
  const modeRank = (m: RankMode) => (modeRow[m] ? orElse(modeSummary(sql, user.id, m, now, modeRow[m]!), null) : null);
  const me = accountRow(sql, user.id);
  const [[byMode, rows], chatMod, account, shop, locker, ranked1v1, leaves, pointsBack, streak, crowdRank, squadsRank, crowdLeaves, squadsLeaves, beatSanta] = await Promise.all([
    settled.then(() => Promise.all([resultSums(sql, user.id), latestResults(sql, user.id)])),
    orElse(chatStanding(sql, user.id, Date.now()), null),
    me,
    shopState(sql, user.id, admin),
    lockerState(sql, user.id, admin, Promise.all([welcome, capsule]), true),
    rankedSummary(sql, user.id, admins),
    opts.leaves === false ? null : orElse(rankedLeaves(sql, user.id, Date.now(), "1v1", me.then(rankedRow)), null),
    orElse(pointsBackNotice(sql, user.id), null),
    orElse(userStreak(sql, user.id, Date.now()), null),
    modeRank("crowd"),
    modeRank("squads"),
    modeLeave("crowd"),
    modeLeave("squads"),
    orElse(clausCrateWon(sql, user.id), false),
  ]);
  const chatOnRow = account.known ? account : null;
  const waiting = isSignedIn(user) ? partsWaiting(user.created_at, account.tutorials_started, opts.newFrom ?? null) : [];
  const stats = (ms: readonly ModeSums[]): ModeStats => {
    const sum = (k: "matches" | "wins" | "finals" | "total" | "team_wins") => ms.reduce((s, m) => s + (m[k] ?? 0), 0);
    const matches = sum("matches");
    const bests = ms.flatMap((m) => (m.best === null ? [] : [m.best]));
    return {
      matches,
      wins: sum("wins"),
      finals: sum("finals"),
      avgPlacement: matches ? Math.round((sum("total") / matches) * 10) / 10 : null,
      best: bests.length ? Math.min(...bests) : null,
      teamWins: sum("team_wins"),
    };
  };
  const chatOn = chatOnRow?.chat_on === 1;
  // (The flag's first country (GET or POST /api/me's `opts.country`, Cloudflare's for the request): saved once, while the account has none,
  // so travel or a VPN never changes it later. A write that fails is tried again at the next load. The answer is the country stored, so a
  // load that lost the race to another (another tab, or a pick in Settings) shows the one saved first: the review of #1290, m1.)
  let country = cleanCountry(chatOnRow?.country);
  const guess = cleanCountry(opts.country);
  if (!country && guess && chatOnRow) {
    const saved = await sql
      .first<{ country: string | null }>("UPDATE users SET country = COALESCE(country, ?) WHERE id = ? RETURNING country", guess, user.id)
      .catch((e: unknown) => void console.log(`flag's country for ${user.id}: ${String(e)}`));
    if (saved) country = cleanCountry(saved.country);
  }
  return {
    user: {
      id: user.id,
      name: user.name,
      icon: user.icon,
      signedIn: isSignedIn(user),
      email: user.email,
      google: !!user.google_sub,
      pawn: pawnColorOf(user.pawn_color),
      // (A moderator's reset holds the name and icon: the edit sheet shows why it's greyed.)
      ...(user.name_held ? { nameHeld: true } : {}),
      // (Whether it has a password, has yet to pick its username, or has used its one name change: Dec 24.)
      ...(user.pass_at ? { password: true } : {}),
      ...(!user.email && account.typed_email ? { typedEmail: account.typed_email } : {}),
      ...(user.pick_name === 1 && !user.name_held ? { pickName: true } : {}),
      ...(user.pick_name !== 1 && user.name_changed_at ? { nameUsed: true } : {}),
    },
    shop,
    locker,
    stats: { all: stats(byMode), classic: stats(byMode.filter((m) => m.mode === "classic")), crowd: stats(byMode.filter((m) => m.mode === "crowd")), boss: stats(byMode.filter((m) => m.mode === "boss")) },
    rating: rows[0]?.rating ?? null,
    ranked1v1,
    xp: account.xp ?? 0,
    leaves,
    crowdRank,
    squadsRank,
    modeLeaves: { crowd: crowdLeaves, squads: squadsLeaves },
    ...([leaves, crowdLeaves, squadsLeaves].some((l) => l?.lockedUntil) ? { now } : {}),
    beatSanta,
    tutorials: finishedParts(account.tutorials),
    ...(waiting.length ? { tutorialsWaiting: waiting } : {}),
    ...(towerBegun(account.tutorials_started) ? { towerTutorialBegun: true as const } : {}),
    recent: rows.map((r) => ({
      mode: r.mode,
      online: !!r.online,
      placement: r.placement,
      players: r.players,
      teamWon: r.team_won === null ? null : r.team_won === 1,
      playedAt: r.played_at,
    })),
    ...(chatMod ? { chatMod } : {}),
    ...(pointsBack ? { pointsBack } : {}),
    ...(streak ? { streak } : {}),
    chatOn,
    flag: { country, show: chatOnRow?.flag_off !== 1 },
    ...(chatOnRow?.puzzles_off == null ? {} : { puzzlesHidden: chatOnRow.puzzles_off === 1 }),
    // (The email choices made at sign-up, Dec 2: a signed-in account's. Never made: both off, as only a recorded yes counts.)
    ...(isSignedIn(user) ? { emails: { updates: chatOnRow?.email_updates === 1, offers: chatOnRow?.email_offers === 1 } } : {}),
    ...(chatOnRow && (chatOnRow.chargebacks ?? 0) > (chatOnRow.chargeback_seen ?? 0) ? { chargebackNotice: true as const } : {}),
  };
}

// ---------------- Public profiles ----------------

/** Crowd stats on a profile. A stat is null when none of the results it counts has it recorded. */
export interface CrowdStats {
  games: number;
  wins: number;
  avgPlace: number | null;
  best: number | null;
  /** Cuts survived out of cuts faced, as a percentage. */
  cutsSurvivedPct: number | null;
  brilliant: number | null;
}

export interface RaidStats {
  raids: number;
  /** Different bosses (tiers) beaten online (a solo win is the browser's word). */
  bossesBeaten: number;
  /** The boss's strikes you lived through (it struck someone else). */
  strikesSurvived: number | null;
  /** Raids in which the God King made his Last Stand. */
  lastStands: number | null;
  /** Raids you were still standing at the end of, as a percentage. */
  survivedPct: number | null;
  brilliant: number | null;
}

/**
 * What anyone can see of a player: their name, their icon and what they wear and have played; no email, no sign-in
 * method, nothing about the account itself. The icon became public on Oct 28, 2026 (Eric: it's the picture behind the
 * pawn on the public profile; icons are reportable and a moderator can reset one, so it was never a secret to
 * moderate). The same structure for your own profile and everyone else's.
 */
export interface PublicProfile {
  id: string;
  name: string;
  /** Their drawn icon (a 48 × 48 PNG data URL), or an older account's emoji; "♟" is the default (none of their own). */
  icon: string;
  /** What they wear: crate items. */
  look: ItemLook;
  /**
   * The etchings on what they wear, by slot (Dec 17, scoresheets: only slots with any; only where scoresheets are open to the account,
   * TRACKERS.enabled or theirs an admin's while it's off). Its profile's worn rows show each one's Scoresheet.
   */
  etchings?: Partial<Record<ItemSlot, EtchingView[]>>;
  /** Their default pawn color (white unless they chose black). */
  pawn: PawnColor;
  joinedAt: number;
  lastSeen: number | null;
  online: boolean;
  /** They hide when they're online (Settings → Friends): `online` false and `lastSeen` null, whatever the truth. */
  hidden?: boolean;
  /** Their level (Nov 9: from their XP; core's levelOf). Public, as the public profile shows it. */
  level: number;
  rating: number | null;
  /** "Top 18%" among rated players (null until enough players have a rating). */
  topPercent: number | null;
  /** Banned for fair play (the profile says "Banned"; nothing else about a fair-play case is ever shown). */
  banned: boolean;
  /** Ranked 1 v 1: the rank (the rank shown everywhere since Oct 28), the record, the peak, the streak and the recent games (null when banned, as the rating). */
  ranked1v1: RankedSummary | null;
  /**
   * The 50 v 50 rank (PR 3, Nov 30; mode-ranks-schema.ts modeSummary): the rank, counted matches, 1st places and the peak. Null when
   * banned, and while 50 v 50's rank isn't recorded (mode-ranks.ts modeRanksOn: on for players since Dec 5; off while PAUSE_MODE_RANKS).
   */
  crowdRank: ModeSummary | null;
  /** The Squads rank (PR 4, Nov 30): as `crowdRank`, while Squads' rank is recorded. */
  squadsRank: ModeSummary | null;
  crowd: CrowdStats;
  boss: RaidStats;
  /** The rating after each of the last 30 rated matches, oldest first. */
  ratingHistory: number[];
  /** Boss tiers (their strengths) beaten in online raids (a solo win is the browser's word). */
  bossesBeaten: number[];
  /**
   * The best Battle Tower floors won, of solo climbs and of squad climbs (Dec 4: tower.ts towerBests; docs/decisions/2026-12-04-tower-squad-climbs.md),
   * each null for none. Null: banned, or flagged by the boss results guard (left out as the tower's leaderboards leave them out: NOT_BOSS_FLAGGED).
   */
  towerBests: { solo: number | null; squad: number | null } | null;
  /** Their longest day streak (Dec 3; rewards.ts userStreak): 0 for none. Null if it couldn't be read, or banned. */
  bestStreak: number | null;
  recent: {
    mode: string;
    online: boolean;
    placement: number;
    players: number;
    /** Crowd: the side played (50 v 50), or null (everyone moves, a choice until Oct 15, 2026). */
    team: "w" | "b" | null;
    won: boolean | null;
    /** A boss battle: still standing at the end. */
    survived: boolean | null;
    bestMove: string | null;
    bossElo: number | null;
    /** A boss raid: which boss (a BOSS_ROSTER id; null from before bosses had identities). */
    bossId?: string | null;
    /** The Hidden Boss's fight: how many of his three forms it beat (3: won); null for every other row and his from before Nov 26, 2026. */
    formsBeaten?: number | null;
    playedAt: number;
    /** It counted for ranking (false: under 30% real players, solo or practice; null: from before the rule). */
    ranked: boolean | null;
    /** A 50 v 50's or Squads' rank points (null: none moved, or that mode's rank isn't shown: its `crowdRank` / `squadsRank` null). */
    rp: number | null;
  }[];
}

interface ResultRow {
  mode: string;
  online: number;
  team: string | null;
  placement: number;
  players: number;
  team_won: number | null;
  rating: number | null;
  played_at: number;
  brilliant: number | null;
  best_move: string | null;
  cuts: number | null;
  cuts_survived: number | null;
  strikes: number | null;
  strikes_survived: number | null;
  survived: number | null;
  last_stand: number | null;
  boss_elo: number | null;
  boss_id?: string | null;
  forms_beaten?: number | null;
  ranked: number | null;
  held: number | null;
  rp?: number | null;
  rp_opponents?: number | null;
}

/** The sum of a column over the rows that have it (null if none do). */
const sumOf = (rows: ResultRow[], pick: (r: ResultRow) => number | null) => {
  const xs = rows.map(pick).filter((x): x is number => x !== null);
  return xs.length ? xs.reduce((a, b) => a + b, 0) : null;
};
const pct = (part: number | null, whole: number | null) => (part === null || !whole ? null : Math.round((100 * part) / whole));

export function crowdStats(rows: ResultRow[]): CrowdStats {
  const cuts = sumOf(rows, (r) => r.cuts);
  return {
    games: rows.length,
    wins: rows.filter((r) => r.placement === 1).length,
    avgPlace: rows.length ? Math.round((rows.reduce((a, r) => a + r.placement, 0) / rows.length) * 10) / 10 : null,
    best: rows.length ? Math.min(...rows.map((r) => r.placement)) : null,
    cutsSurvivedPct: pct(sumOf(rows.filter((r) => r.cuts !== null), (r) => r.cuts_survived), cuts),
    brilliant: sumOf(rows, (r) => r.brilliant),
  };
}

export function raidStats(rows: ResultRow[]): RaidStats {
  const standing = rows.filter((r) => r.survived !== null);
  return {
    raids: rows.length,
    bossesBeaten: new Set(rows.filter((r) => r.online === 1 && r.team_won === 1 && r.boss_elo !== null).map((r) => r.boss_elo)).size,
    strikesSurvived: sumOf(rows, (r) => r.strikes_survived),
    lastStands: sumOf(rows, (r) => r.last_stand),
    survivedPct: standing.length ? pct(standing.filter((r) => r.survived === 1).length, standing.length) : null,
    brilliant: sumOf(rows, (r) => r.brilliant),
  };
}

/**
 * Anyone's profile by account id (null if there's no such account). `admins`: who's an admin (admin.ts), so an admin's
 * look has the admin copies they wear (the email is read only for that, never answered). `modeRanks`: which mode ranks are recorded
 * here now (mode-ranks.ts modeRanksOn, by mode; true: every one): their entries and their rank points shown.
 */
/** The etchings on what a locker wears, by slot (only slots with any), or nothing: none, or scoresheets aren't open to it. */
function wornEtchings(l: LockerState): { etchings?: Partial<Record<ItemSlot, EtchingView[]>> } {
  const out: Partial<Record<ItemSlot, EtchingView[]>> = {};
  for (const [slot, id] of Object.entries(l.equipped) as [ItemSlot, string][]) {
    const on = l.scoresheets?.etchings[id];
    if (on?.length) out[slot] = on;
  }
  return Object.keys(out).length ? { etchings: out } : {};
}

interface Rated {
  at: number;
  total: number;
  ratings: { rating: number; n: number }[];
}
/**
 * How many players have each rating, for "Top N%": the count reads every rated account, so from FRONT_DOOR.percentileKeepFrom players it's
 * kept percentileKeepMs in this Worker (as ladder.ts keeps its tops), not read for each profile opened. Fewer: read each time.
 */
let ratedKept: Rated | null = null;
async function ratedPlayers(sql: Sql, now: number): Promise<Rated> {
  if (ratedKept && now >= ratedKept.at && now - ratedKept.at < FRONT_DOOR.percentileKeepMs) return ratedKept;
  const ratings = await sql.all<{ rating: number; n: number }>(
    `SELECT rating, COUNT(*) AS n FROM users WHERE rating IS NOT NULL AND test IS NOT 1 AND closed_at IS NULL AND ${NOT_POOLED("id")} GROUP BY rating`,
  );
  const read = { at: now, total: ratings.reduce((n, r) => n + r.n, 0), ratings };
  ratedKept = read.total >= FRONT_DOOR.percentileKeepFrom ? read : null;
  return read;
}

/** When an account was made, as others are told: its month (the middle of it, so it reads the same in every time zone). */
const joinedMonth = (at: number): number => Date.UTC(new Date(at).getUTCFullYear(), new Date(at).getUTCMonth(), 15, 12);

export async function publicProfile(sql: Sql, userId: string, now: number, admins: AdminCheck = NO_ADMINS, { modeRanks = false }: { modeRanks?: boolean | Partial<Record<RankMode, boolean>> } = {}): Promise<PublicProfile | null> {
  const shown = (mode: string) => (mode === "crowd" || mode === "squads") && (modeRanks === true || (typeof modeRanks === "object" && !!modeRanks[mode]));
  const u = await sql.first<{ id: string; name: string; icon: string; email: string | null; created_at: number; last_seen: number | null; rating: number | null; hide_online: number | null; pawn_color: string | null; test: number | null; test_ladder: number | null }>(
    // (A closed account is seen as a deleted one, Dec 2: no profile, as for an id that's gone.)
    "SELECT id, name, icon, email, created_at, last_seen, rating, hide_online, pawn_color, test, test_ladder FROM users WHERE id = ? AND closed_at IS NULL",
    userId,
  );
  if (!u) return null;
  const rows = await sql.all<ResultRow>(
    `SELECT mode, online, placement, players, team, team_won, rating, played_at, brilliant, best_move, cuts, cuts_survived, strikes,
       strikes_survived, survived, last_stand, boss_elo, boss_id, forms_beaten, ranked, held, rp, rp_opponents
     FROM results WHERE user_id = ? ORDER BY played_at DESC, id DESC`,
    userId,
  );
  const rating = u.rating ?? rows.find((r) => r.rating !== null && countsForRanking(r))?.rating ?? null;
  let top: number | null = null;
  if (rating !== null) {
    // (The engine pool is left out of everyone's "Top N%": a pooled player's own is worked out among the rest and them, so it looks
    // as ever: fairplay.ts, NOT_POOLED. Test accounts likewise: test-accounts.ts. Closed accounts too, seen as deleted ones (Dec 2):
    // a closed account has no profile, so its own isn't shown.)
    const pooled = (await sql.first<{ status: string }>("SELECT status FROM fairplay_cases WHERE user_id = ?", userId))?.status === "pool";
    const self = pooled || u.test === 1 ? 1 : 0;
    const all = await ratedPlayers(sql, now);
    const total = all.total + self;
    if (total >= FRONT_DOOR.percentileMinPlayers) {
      const above = all.ratings.reduce((n, r) => (r.rating > rating ? n + r.n : n), 0);
      top = topPercent(above + 1, total);
    }
  }
  const raids = rows.filter((r) => r.mode === "boss");
  const banned = (await sql.first<{ status: string }>("SELECT status FROM fairplay_cases WHERE user_id = ?", userId))?.status === "banned";
  const bot = u.test === 1 && isFriendBot(u.id) ? botPresence(u.id, now) : null;
  const locker = await lockerState(sql, u.id, admins(u));
  return {
    id: u.id,
    name: u.name,
    icon: u.icon,
    look: locker.look,
    ...wornEtchings(locker),
    pawn: pawnColorOf(u.pawn_color),
    joinedAt: joinedMonth(u.created_at),
    // (A friend bot's from its schedule, as its friends list shows it: friend-bot-schedule.ts.)
    lastSeen: u.hide_online ? null : bot ? bot.lastSeen : u.last_seen,
    online: bot ? bot.online : !u.hide_online && u.last_seen !== null && now - u.last_seen < FRONT_DOOR.onlineWindowMs,
    ...(u.hide_online ? { hidden: true } : {}),
    rating: banned ? null : rating,
    topPercent: banned ? null : top,
    banned,
    // (An admin's test ladder, on: their climb against the server's bot is never shown to players. test-ladder.ts.)
    ranked1v1: banned || u.test_ladder === 1 ? null : await rankedSummary(sql, u.id, admins),
    crowdRank: banned || !shown("crowd") ? null : await modeSummary(sql, u.id, "crowd", now),
    squadsRank: banned || !shown("squads") ? null : await modeSummary(sql, u.id, "squads", now),
    level: levelOf(await xpOf(sql, u.id)),
    crowd: crowdStats(rows.filter((r) => r.mode === "crowd")),
    boss: raidStats(raids),
    ratingHistory: rows
      .filter((r) => r.rating !== null && countsForRanking(r))
      .slice(0, 30)
      .map((r) => r.rating!)
      .reverse(),
    bossesBeaten: [...new Set(raids.filter((r) => r.online === 1 && r.team_won === 1 && r.boss_elo !== null).map((r) => r.boss_elo!))].sort((a, b) => a - b),
    towerBests:
      banned || !(await sql.first(`SELECT 1 AS x WHERE ${NOT_BOSS_FLAGGED("?")}`, u.id)) ? null : await towerBests(sql, u.id).then((b) => ({ solo: b.solo || null, squad: b.party || null })),
    bestStreak: banned ? null : await userStreak(sql, u.id, Date.now()).then((s) => s.best, () => null),
    recent: rows.slice(0, 10).map((r) => ({
      mode: r.mode,
      online: !!r.online,
      placement: r.placement,
      players: r.players,
      team: r.team === "w" || r.team === "b" ? r.team : null,
      won: r.team_won === null ? null : r.team_won === 1,
      survived: r.survived === null ? null : r.survived === 1,
      bestMove: r.best_move,
      bossElo: r.boss_elo,
      bossId: r.boss_id ?? null,
      // (His fights' only: null on an older row of his, as on everyone else's.)
      formsBeaten: r.forms_beaten ?? null,
      playedAt: r.played_at,
      // (A 50 v 50 that moved their rank was ranked, however few people it had: the row's own flag is the older rating's, 30 of 100. Dec 30.)
      ranked: shown(r.mode) && (r.rp_opponents ?? 0) > 0 ? true : r.ranked === null ? null : r.ranked === 1,
      rp: !banned && shown(r.mode) ? (r.rp ?? null) : null,
    })),
  };
}

// ---------------- The shop ----------------

/**
 * Coins, items owned (starters included) and what's equipped in each slot. `admin`: an admin's, which also owns every
 * God King effect (admin copies, core/admin-copies.ts: never stored; listed in `admin`). Chat packs aren't worn, so an
 * admin's are what they really own.
 */
export async function shopState(sql: Sql, userId: string, admin = false): Promise<ShopState> {
  // (Three reads at once, two of which /api/me shares with its other parts: reads.ts.)
  const [wear, me, champions] = await Promise.all([wearRows(sql, userId), accountRow(sql, userId), championsOf(sql, userId)]);
  const rows = wear.filter((r) => r.kind === "on");
  const all = ownedOf(wear);
  const copies = admin ? adminShopCopies(all) : [];
  const owned = [...all, ...copies];
  const equipped = Object.fromEntries(SHOP_CATEGORIES.filter((c) => !c.ownOnly).map((c) => [c.slot, starterItem(c.slot).id])) as Record<EquipSlot, string>;
  // (The board on your boards: its `equipped` row, slot "board": a board keeper's while you own it (Dec 12), or a crate board's copy while
  // it's in your locker (Dec 19; an admin's admin copy too); none: the free colors.)
  // (White's place, and Black's: no row of its own is the same as White's, so an account from before Dec 30 has its board on both.)
  const places: Partial<BoardPicks> = {};
  for (const r of rows) {
    const item = shopItem(r.item_id);
    if (r.slot === BOARD_SLOT.w || r.slot === BOARD_SLOT.b) {
      const yours = r.item_id === RANDOM_BOARD || (item ? item.slot === "board" && owned.includes(item.id) : !!crateBoardOf(r.def ?? (admin ? adminCopyDef(r.item_id)?.id : null)));
      places[r.slot === BOARD_SLOT.w ? "w" : "b"] = yours ? r.item_id : null;
    } else if (item && item.slot !== "chat" && item.slot !== "board" && item.slot === r.slot && owned.includes(item.id)) equipped[item.slot] = item.id;
  }
  const boards: BoardPicks = { w: places.w ?? null, b: places.b === undefined ? (places.w ?? null) : places.b };
  const board = boards.w === RANDOM_BOARD ? null : boards.w;
  return { coins: me.coins ?? 0, owned, equipped, chat: chatPicks(storedChatPicks(me), all), board, boards, champions, ...(copies.length ? { admin: copies } : {}) };
}

/** The shop items an account has, from its rows: the starters, then what it got (never an admin's copies). */
const ownedOf = (wear: Awaited<ReturnType<typeof wearRows>>): string[] => {
  const stored = wear.filter((r) => r.kind === "own").map((r) => r.item_id).filter((id) => shopItem(id));
  return [...new Set([...SHOP_ITEMS.filter((i) => i.starter).map((i) => i.id), ...stored])];
};
/** `shopState(…).owned` alone, in one read: a player's chat packs as they join a match (Dec 23). */
export const ownedItems = async (sql: Sql, userId: string): Promise<string[]> => ownedOf(await wearRows(sql, userId));

/** Quick chat picks as stored (each kind a list, or null for the defaults). */
function storedChatPicks(row: { lines: string | null; emoji: string | null }): StoredChatPicks {
  const list = (v: string | null | undefined): string[] | null => {
    if (v === null || v === undefined) return null;
    try {
      const x = JSON.parse(v) as unknown;
      return Array.isArray(x) ? x.filter((id): id is string => typeof id === "string") : null;
    } catch {
      return null;
    }
  };
  return { lines: list(row.lines), emoji: list(row.emoji) };
}

/** The writes that store a kind's picks (null: the defaults), in one batch; with `when`, only while it holds (a pack's buy, below). */
const chatPickStatements = (userId: string, kind: ChatPickKind, ids: readonly string[] | null, when: Cond = cond("1")): Stmt[] => [
  stmt(`INSERT OR IGNORE INTO chat_picks (user_id) SELECT ? WHERE ${ACCOUNT_THERE} AND (${when.sql})`, userId, userId, ...when.params),
  stmt(`UPDATE chat_picks SET ${kind === "lines" ? "lines" : "emoji"} = ? WHERE user_id = ? AND (${when.sql})`, ids === null ? null : JSON.stringify(ids), userId, ...when.params),
];
const storeChatPicks = (sql: Sql, userId: string, kind: ChatPickKind, ids: readonly string[] | null) => sql.batch(chatPickStatements(userId, kind, ids));

/**
 * Quick chat: the lines and/or emoji a player picked in their profile, in their order. Each is cleaned (known lines
 * of that kind, from packs they own, no repeats, at most the cap); null puts that kind back to the defaults, and so does a list with
 * nothing left once cleaned.
 */
export async function setChatPicks(sql: Sql, userId: string, body: { lines?: unknown; emoji?: unknown }, admin = false): Promise<ShopState> {
  const packs = ownedChatPacks((await shopState(sql, userId)).owned);
  for (const kind of ["lines", "emoji"] as const) {
    const v = body[kind];
    if (v === null) await storeChatPicks(sql, userId, kind, null);
    else if (Array.isArray(v)) {
      // (Picks that were all lines since gone, as an app loaded before Dec 3 sends its Unicode emoji: back to the defaults, never an
      // empty row nobody chose. The review of #1228, N4. An empty list sent stays empty: they cleared it.)
      const clean = cleanChatPickList(v, kind, packs);
      await storeChatPicks(sql, userId, kind, clean.length || !v.length ? clean : null);
    }
  }
  return shopState(sql, userId, admin);
}

/** A coin spend that didn't go through (a change meanwhile, twice; no request id): nothing was charged. */
export const SPEND_RETRY = "That didn't go through. Try again.";

/** A refused coin buy: `short` of coins, or `price`, the server's own, which isn't the one the page showed. */
export type BuyRefused = { ok: false; short?: true; price?: number; message: string };
/**
 * Refuses a buy whose page showed another price (`shown`, as its request says) than the one charged now (Dec 22). Asked after a retry is
 * answered and before anything is spent. The server only ever charges its own price; at 0 nothing is charged, so nothing is refused. The
 * routes say NO_PRICE for a request without one (Dec 23: a page from before every buy sent its price), refused with "Reload it". No `shown`
 * at all: the server's own call, which showed nobody a price.
 */
export const otherPrice = (shown: unknown, price: number): BuyRefused | null =>
  shown === undefined || shown === price || price === 0 ? null : { ok: false, price, message: shown === NO_PRICE ? PAGE_TOO_OLD : priceMoved(price) };
/** What a coin buy's route passes on as `shown`: the price its request says, or NO_PRICE when it says none. */
export const NO_PRICE = Symbol("no price");
export const shownPrice = (body: { price?: unknown } | null | undefined): unknown => (body?.price === undefined ? NO_PRICE : body.price);

/**
 * Gets an item (free while SHOP_FREE is on, otherwise paid in coins). What you really own decides (an admin copy is
 * never one: it neither stops nor pays for a real one); `admin` only shapes the shop it answers with, as shopState's. `shown`: the price the
 * page showed (otherPrice).
 */
/** A retired chat pack's refusal (core/chat.ts `retired`). */
export const RETIRED_PACK_OFF_SALE = SERVER_LINES.packOffSale;

export async function buyItem(sql: Sql, userId: string, itemId: unknown, now: number, admin = false, shown?: unknown): Promise<{ ok: true; shop: ShopState } | BuyRefused> {
  const item = typeof itemId === "string" ? shopItem(itemId) : undefined;
  if (!item) return { ok: false, message: SERVER_LINES.notInShop };
  const state = await shopState(sql, userId);
  if (state.owned.includes(item.id)) return { ok: true, shop: admin ? await shopState(sql, userId, true) : state };
  // (A chat pack retired from chat, the Unicode emoji, Dec 3: off sale until it's redrawn. Owners keep it.)
  if (item.slot === "chat" && chatPack(item.look.pack ?? "")?.retired) return { ok: false, message: RETIRED_PACK_OFF_SALE };
  // (The board keeper's boards, Dec 12: a rank board once you have ever reached its rank, and since Dec 19 a winter board once you have
  // beaten Santa, the Claus Crate granted (an admin's test win never grants it); a board always costs its coins, SHOP_FREE or not, as a
  // crate key does. Its price is the server's own: core's boardPrice, never the app's.)
  const board = item.slot === "board" ? boardOfItem(item.id) : undefined;
  if (board) {
    const [peak, santa] = await Promise.all([board.rank ? peakTier(sql, userId) : null, board.unlock === "santa" ? clausCrateWon(sql, userId) : false]);
    if (!canBuyBoard(board, { peak, santa })) return { ok: false, message: `${reachLine(board)}.` };
  }
  const price = board ? boardPrice(board) : SHOP_FREE ? 0 : item.price;
  const moved = otherPrice(shown, price);
  if (moved) return moved;
  if (price > state.coins) return board ? { ok: false, short: true, message: shortOfCoins(price, state.coins) } : { ok: false, message: SERVER_LINES.notEnoughCoins };
  // One op in the ledger (`shop:<ledger id>:<item>`; ledger.ts), as one transaction (D1's batch: all of it or none), as another buy
  // may have run since the read above (docs/decisions/2026-10-16-atomic-shop-purchase.md): it applies only while the item isn't yours
  // and the coins are there, checked in that same transaction; then the item goes in and the coins come off. Two taps on one item pay
  // once (the second is the same op); two items at once can't go below zero. The coins: earned first, then bought (Nov 26,
  // purchases.ts applySpend: planned from a fresh read, guarded on it, planned again once if something changed meanwhile).
  // A chat pack's lines go into any empty slots of the player's quick chat, in the buy's own transaction (the rest they pick in their profile).
  const pack = item.slot === "chat" ? item.look.pack : undefined;
  const lines = pack ? chatPicksAfterGetting(state.chat, pack) : null;
  const kind: ChatPickKind = pack && chatPack(pack)?.kind === "emoji" ? "emoji" : "lines";
  const me = await ledgerAccount(sql, userId);
  // (Its op: `shop:<ledger id>:<item>`, then `…:r<n>` once it has been returned n times (an item return, PR 9), so it can be bought again.)
  const returned = me ? await itemReturned(sql, me.account, item.id) : 0;
  const done = me
    ? await applySpend(sql, me, price, (spend) => ({
        id: shopOpId(me.account, item.id, returned),
        reason: "shop",
        now,
        when: cond(`NOT EXISTS (SELECT 1 FROM inventory WHERE user_id = ? AND item_id = ?) AND (${spend.when.sql})`, userId, item.id, ...spend.when.params),
        legs: [leg.shopItem(userId, item.id, now), ...spend.legs],
        ...(lines?.added.length ? { also: (ours: Cond) => chatPickStatements(userId, kind, lines.picks[kind], ours) } : {}),
      }))
    : "refused";
  // Owned: bought now, or by another buy since (this one refused, changing nothing): a no-op success, as above. Not owned: short of
  // coins, or refused twice by changes meanwhile.
  if (done !== "applied" && !(await sql.first("SELECT 1 FROM inventory WHERE user_id = ? AND item_id = ?", userId, item.id)))
    return done === "refused" ? { ok: false, message: SPEND_RETRY } : board ? { ok: false, short: true, message: shortOfCoins(price, (await coinState(sql, userId)).coins) } : { ok: false, message: SERVER_LINES.notEnoughCoins };
  return { ok: true, shop: await shopState(sql, userId, admin) };
}

/**
 * Buys one crate key for coins (Dec 3, the economy review's first change; docs/decisions/2026-12-03-keys-for-coins.md): the Shop's
 * Crate Key card. Its price is core's keyPrice (SHOP.prices.key; SHOP_FREE never makes it free). One ledger op, one transaction (D1's
 * batch: all of it or none), as buyItem's: the key goes into the wallet and the coins come off, earned first (applySpend: planned from a
 * fresh read, guarded on it, planned again once if something changed meanwhile), so it's paid exactly when the key is given and the
 * coins never go below zero. Its key is the app's request id for the tap (`key:<ledger id>:<request>`): a retry buys nothing more and
 * answers the first buy, even once the coins for another are gone; two taps are two requests, two buys, each paid in full or refused.
 * No request id (not our app): refused, nothing charged. `short`: refused for want of coins ("You need 100 coins. You have 40.").
 * `shown`: the price the page showed (otherPrice).
 */
export async function buyKey(
  sql: Sql,
  userId: string,
  request: string | null,
  now: number,
  admin = false,
  shown?: unknown,
): Promise<{ ok: true; shop: ShopState; locker: LockerState } | BuyRefused> {
  const me = request ? await ledgerAccount(sql, userId) : null;
  if (!request || !me) return { ok: false, message: SPEND_RETRY };
  const op = keyFor(opKeys.request("key", request), me);
  const bought = async () => ({ ok: true as const, shop: await shopState(sql, userId, admin), locker: await lockerState(sql, userId, admin) });
  // (A retry of a buy made already: answered as it is, never planned again, so a retry after the last coins went is no refusal.)
  if (await firstLeg(sql, op)) return bought();
  const price = keyPrice();
  const moved = otherPrice(shown, price);
  if (moved) return moved;
  const done = await applySpend(sql, me, price, (spend) => ({ id: op, reason: "key", now, when: spend.when, legs: [leg.keys(userId, 1), ...spend.legs] }));
  // (Not applied by this attempt: another attempt of the same request may have, meanwhile.)
  if (done === "applied" || done === "replay" || (await firstLeg(sql, op))) return bought();
  if (done === "short") return { ok: false, short: true, message: shortOfCoins(price, (await coinState(sql, userId)).coins) };
  return { ok: false, message: SPEND_RETRY };
}

/** What a crate buy gave (Dec 13): its crates by id, in the order stored ("winter-1", "mythic", "boss-tiger"), and its crate keys. */
export interface CratesBought {
  crates: string[];
  keys: number;
}

/** What the crate buy `op` gave, read from its legs as stored (null: no such buy). A retry answers this, never a roll of its own. */
async function cratesBought(sql: Sql, op: string): Promise<CratesBought | null> {
  const legs = await sql.all<{ asset_kind: string; asset_id: string; delta: number }>(
    "SELECT asset_kind, asset_id, delta FROM ledger WHERE op_id = ? AND delta > 0 AND asset_kind IN ('series_crate', 'boss_crate', 'keys') ORDER BY leg",
    op,
  );
  if (!legs.length) return null;
  return {
    crates: legs.flatMap((l) => (l.asset_kind === "keys" ? [] : Array<string>(l.delta).fill(l.asset_id))),
    keys: legs.reduce((n, l) => n + (l.asset_kind === "keys" ? l.delta : 0), 0),
  };
}

/** A crate offer's refusal when the Shop doesn't sell it (not one, or a card with no crate yet: the HunChess Crate). */
export const NOT_ON_SALE = SERVER_LINES.notOnSale;

/**
 * Buys a crate card's crate or the Crate + Key Bundle for coins (Dec 13, Eric: "Can we open up buying now?";
 * docs/decisions/2026-12-13-crates-for-coins.md), built as buyKey is: core's offerPrice (SHOP_FREE never makes it free), one ledger op,
 * one transaction (D1's batch: all of it or none), the coins earned first (applySpend). The Winter and Beta cards give their series crate
 * (core's cardCrate); the Boss Crate card a random boss's crate (core's rollShopBoss), a `boss_crates` row; the bundle SHOP.bundle.keys
 * crate keys and SHOP.bundle.crates crates (core's rollBundle: each a Mythic Crate SHOP.bundleMythicChance of the time). Every crate goes
 * into your inventory unopened. Anything random is rolled once, by the server (`rng`: a test's), before the spend, and stored as the op's
 * legs, so every attempt of this call writes the same roll and a retry reads what was stored: it never rolls again. The op's key is the
 * app's request id for the tap (`crate:<ledger id>:<request>`, the bundle's `bundle:…`): a retry buys nothing more and answers the first
 * buy, even once the coins for another are gone; two taps are two requests, two buys, each paid in full or refused. No request id (not
 * our app): refused, nothing charged. `short`: refused for want of coins ("You need 200 coins. You have 40."). `shown`: as buyKey's.
 */
export async function buyShopCrates(
  sql: Sql,
  userId: string,
  offer: unknown,
  request: string | null,
  now: number,
  admin = false,
  rng?: Rng,
  shown?: unknown,
): Promise<{ ok: true; shop: ShopState; locker: LockerState; bought: CratesBought } | BuyRefused> {
  if (!isCrateOffer(offer) || !offerOnSale(offer)) return { ok: false, message: NOT_ON_SALE };
  const me = request ? await ledgerAccount(sql, userId) : null;
  if (!request || !me) return { ok: false, message: SPEND_RETRY };
  const op = keyFor(opKeys.request(offer === "bundle" ? "bundle" : "crate", request), me);
  const answer = async (bought: CratesBought) => ({ ok: true as const, shop: await shopState(sql, userId, admin), locker: await lockerState(sql, userId, admin), bought });
  // (A retry of a buy made already: answered as stored, never rolled or planned again, so a retry after the last coins went is no refusal.)
  const first = await cratesBought(sql, op);
  if (first) return answer(first);
  const price = offerPrice(offer);
  const moved = otherPrice(shown, price);
  if (moved) return moved;
  const legs = crateLegs(offer, rng ?? openingRng());
  const done = await applySpend(sql, me, price, (spend) => ({ id: op, reason: offer === "bundle" ? "bundle" : "crate", now, when: spend.when, legs: [...legs, ...spend.legs] }));
  // (Not applied by this attempt: another attempt of the same request may have, meanwhile. Either way the answer is what's stored.)
  const stored = done === "short" ? null : await cratesBought(sql, op);
  if (stored) return answer(stored);
  if (done === "short") return { ok: false, short: true, message: shortOfCoins(price, (await coinState(sql, userId)).coins) };
  return { ok: false, message: SPEND_RETRY };

  /** The legs: the bundle's keys, then each crate (a series crate's count, or a boss crate's row), all rolled once, here. */
  function crateLegs(o: CrateOffer, r: Rng): Leg[] {
    const crates = o === "bundle" ? rollBundle(r) : o === "boss" ? [rollShopBoss(r, admin)] : [cardCrate(o)!];
    const counts = new Map<string, number>();
    for (const id of crates) counts.set(id, (counts.get(id) ?? 0) + 1);
    return [
      ...(o === "bundle" ? [leg.keys(userId, SHOP.bundle.keys)] : []),
      ...[...counts].flatMap(([id, n]) => (o === "boss" ? Array.from({ length: n }, () => leg.bossCrateIn(userId, newId(9), id, now)) : [leg.seriesCrates(userId, id, n)])),
    ];
  }
}

/** Which place a board goes in: White's, Black's, or both (what an app from before Dec 30 means). */
export type BoardPlace = BoardSide | "both";
const isPlace = (v: unknown): v is BoardPlace => v === "w" || v === "b" || v === "both";

/**
 * Puts a board in a place (Dec 30): a board keeper's you own (Dec 12), a crate board's copy in your locker (Dec 19), RANDOM_BOARD ("?"), or
 * null, the free colors your device picked. You keep what was there. White's place is the `equipped` row "board" (none: free); Black's is
 * BOARD_SLOT.b, where no row means the same as White's, so a pick for White alone writes down what Black has first. That it's yours is
 * checked in the statement that writes the row (Dec 21), so a trade landing meanwhile leaves none.
 */
export async function setBoard(sql: Sql, userId: string, place: unknown, itemId: unknown, admin = false): Promise<{ ok: true; shop: ShopState } | { ok: false; message: string }> {
  if (!isPlace(place)) return { ok: false, message: SERVER_LINES.notInShop };
  let yours: Cond = cond(ACCOUNT_THERE, userId);
  if (itemId !== null && itemId !== RANDOM_BOARD) {
    if (typeof itemId !== "string") return { ok: false, message: SERVER_LINES.notInShop };
    if (shopItem(itemId)?.slot === "board") yours = cond("EXISTS (SELECT 1 FROM inventory WHERE user_id = ? AND item_id = ?)", userId, itemId);
    else if (isAdminCopy(itemId)) {
      if (!admin || !crateBoardOf(adminCopyDef(itemId)?.id)) return { ok: false, message: SERVER_LINES.notInShop };
    } else {
      const copy = await sql.first<{ def: string }>("SELECT def FROM items WHERE id = ? AND user_id = ?", itemId, userId);
      if (!crateBoardOf(copy?.def)) return { ok: false, message: SERVER_LINES.notInShop };
      yours = cond("EXISTS (SELECT 1 FROM items WHERE id = ? AND user_id = ?)", itemId, userId);
    }
  }
  const put = (slot: string, value: string) =>
    stmt(`INSERT INTO equipped (user_id, slot, item_id) SELECT ?, ?, ? WHERE ${yours.sql} ON CONFLICT (user_id, slot) DO UPDATE SET item_id = excluded.item_id`, userId, slot, value, ...yours.params);
  const off = (slot: string) => stmt("DELETE FROM equipped WHERE user_id = ? AND slot = ?", userId, slot);
  const value = itemId as string | null;
  await sql.batch(
    place === "b"
      ? [put(BOARD_SLOT.b, value ?? NO_BOARD)]
      : [
          ...(place === "w"
            ? [
                stmt(
                  `INSERT OR IGNORE INTO equipped (user_id, slot, item_id) SELECT ?, ?, COALESCE((SELECT item_id FROM equipped WHERE user_id = ? AND slot = ?), ?) WHERE ${ACCOUNT_THERE}`,
                  userId, BOARD_SLOT.b, userId, BOARD_SLOT.w, NO_BOARD, userId,
                ),
              ]
            : []),
          value === null ? off(BOARD_SLOT.w) : put(BOARD_SLOT.w, value),
          // (Both: Black's own row goes, so it's White's again; only once White's holds the pick.)
          ...(place === "w" ? [] : value === null ? [off(BOARD_SLOT.b)] : [stmt("DELETE FROM equipped WHERE user_id = ? AND slot = ? AND EXISTS (SELECT 1 FROM equipped e WHERE e.user_id = ? AND e.slot = ? AND e.item_id = ?)", userId, BOARD_SLOT.b, userId, BOARD_SLOT.w, value)]),
        ],
  );
  const shop = await shopState(sql, userId, admin);
  const is = (side: BoardSide) => place === (side === "w" ? "b" : "w") || shop.boards![side] === value;
  // (Another device's pick right after this one: it stands, and this one wasn't refused while the board is still yours.)
  const done = (is("w") && is("b")) || !!(await sql.first(`SELECT 1 AS yours WHERE ${yours.sql}`, ...yours.params));
  return done ? { ok: true, shop } : { ok: false, message: shopItem(value ?? "") ? SERVER_LINES.getFirst : SERVER_LINES.notInShop };
}

/** The board off both places (an app from before Dec 30): back to the free colors your device picked. You keep the board. */
export async function takeOffBoard(sql: Sql, userId: string, admin = false): Promise<ShopState> {
  await setBoard(sql, userId, "both", null, admin);
  return shopState(sql, userId, admin);
}

/**
 * Equips an item you own in its slot. `admin`: as shopState's, so an admin may wear any God King effect. A board (a board keeper's, or a
 * crate board's copy) goes on for both colors: an app from before Dec 30 asks here, a newer one asks setBoard.
 */
export async function equipItem(sql: Sql, userId: string, itemId: unknown, admin = false): Promise<{ ok: true; shop: ShopState } | { ok: false; message: string }> {
  const item = typeof itemId === "string" ? shopItem(itemId) : undefined;
  if (!item || item.slot === "board") return setBoard(sql, userId, "both", itemId ?? "", admin);
  const state = await shopState(sql, userId, admin);
  if (!state.owned.includes(item.id)) return { ok: false, message: SERVER_LINES.getFirst };
  // Chat packs aren't equipped: every one you own is yours to use.
  if (item.slot === "chat") return { ok: true, shop: state };
  // (Checked again in the statement that writes the row (Dec 21): an item returned since the read left a row naming it, back on once it was
  // bought again. A starter, and an effect an admin wears, are theirs with no `inventory` row.)
  const always = item.starter || (admin && wornFromLocker(item));
  const worn = await sql.first(
    `INSERT INTO equipped (user_id, slot, item_id) SELECT ?, ?, ? WHERE ${always ? ACCOUNT_THERE : "EXISTS (SELECT 1 FROM inventory WHERE user_id = ? AND item_id = ?)"}
     ON CONFLICT (user_id, slot) DO UPDATE SET item_id = excluded.item_id RETURNING item_id`,
    ...[userId, item.slot, item.id, ...(always ? [userId] : [userId, item.id])],
  );
  if (!worn) return { ok: false, message: SERVER_LINES.getFirst };
  return { ok: true, shop: await shopState(sql, userId, admin) };
}

/**
 * A placement reward (Squads): coins into the wallet, and crates of the newest series (XP.rewardCrate, since Nov 9: each opens with a
 * crate key). One ledger
 * op, keyed by `op` (Squads': opKeys.squadsReward, so its lobby can write it again after a failure or a restart and it pays once;
 * none: a fresh key). `cap`: a guard on the account's ledger id (Squads' daily cap): "refused" past it. Answers what became of it; null:
 * nothing to give, or no such account (deleted mid-match). A failed write throws.
 */
export async function grantReward(sql: Sql, userId: string, coins: number, crates: number, op?: OpKey, now = Date.now(), cap?: (account: string) => Cond): Promise<Outcome | null> {
  const c = Math.max(0, Math.round(coins));
  const k = Math.max(0, Math.round(crates));
  if (!c && !k) return null;
  const me = await ledgerAccount(sql, userId);
  if (!me) return null;
  return applyOp(sql, me, {
    id: op === undefined ? `reward:${crypto.randomUUID()}` : keyFor(op, me),
    reason: "reward",
    now,
    // (A daily cap, checked in the same statement as the reward goes in: refused past it.)
    ...(cap ? { when: cap(me.account) } : {}),
    legs: [...(c ? [leg.coins(userId, c)] : []), ...(k ? [leg.seriesCrates(userId, XP.rewardCrate, k)] : [])],
  });
}
