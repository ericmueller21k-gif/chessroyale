import { BOSS_TIERS, CUT_REWARD, SOLO_ABANDON, SOLO_PAY, XP, XP_DAILY, XP_ROOM_LIMIT, XP_SOLO_LIMIT, bossDef, gameCoins, gameXp, isXpNone, levelOf, questPartLabel, readPlayCoins, readRewards, xpDayStart, xpGrant, xpParts, type CoinResult, type GameXp, type PlayCoins, type QuestGame, type SoloPay, type XpFacts, type XpGrant, type XpNone, type XpPart } from "@chessroyale/core";
import type { SoloMode } from "@chessroyale/chess";
import type { Sql, Stmt } from "./accounts.ts";
import { ABANDONED_BOSS_BATTLE, bossLevelOf } from "./fairplay-bosses.ts";
import { cond, ledgerAccount, leg, opStatements, type Cond, type LedgerAccount, type Op } from "./ledger.ts";
import { coinDayOf, coinOps, coinsFor, settleCoins, type CoinPlan } from "./play-coins.ts";
import { settleBoost } from "./coin-boost.ts";
import { questStatements, questsPaidBy } from "./quests.ts";
import { dailyOp, firstDailyKeyOp, gameRewards, owedLevels, payLevels, payStreak, streakWaiting, waitingLevels } from "./rewards.ts";
import { signedInSql } from "./signed-in.ts";
import { ON_HOLD } from "./fairplay-schema.ts";
import { StillHeld, holdStatement } from "./held-games.ts";

/**
 * XP (Eric, Nov 9; core's xp.ts has the rules, XP in settings.ts; docs/decisions/2026-11-09-xp-*.md): the one place that decides a
 * finished game's XP and grants it. Every fact is the server's own: the match room's moves and clock, or (solo) the server's clock
 * between the game's start and its result; whether the account is a guest or banned is read here. The grant goes through the ledger
 * as asset kind `xp` (the wallet's `xp` column): one op per game per player, keyed by the game, so a retry, a second tab, a restart
 * of the room or a second device grants once.
 *
 *   - `xp:<game>:<ledger id>`: the minutes' XP (reason "xp").
 *   - `xpwin:<game>:<ledger id>`: the win's (reason "xp-win"), with its cap as the op's guard, checked in the same transaction:
 *     a friends' lobby pays it once an XP day per opponent (`vs`: none of them beaten yet today), solo `XP.soloWinsPerDay` times
 *     an XP day (the leg's source says which: `vs:<their ledger ids>` or `solo`).
 *   - A solo game's time leg has source `solo`: capped at XP.soloMinutesPerDay minutes an XP day, its guard in the same statement.
 *   - Play coins (Nov 25; play-coins.ts, PLAY_COINS): `coins:<game>:<ledger id>` and `coinsbonus:<game>:<ledger id>`, worked out by
 *     core's gameCoins from the same facts (XP's minutes, its win as paid) and the XP day's coins so far, in the same batch.
 *   - The coin boost (Nov 26; coin-boost.ts, COIN_BOOST): `boost:<game>:<ledger id>`, once the coins are settled, from what they paid.
 * They all go in one batch, with phase 2's daily reward (rewards.ts: `daily:<XP day>:<ledger id>`, once a day, for a game of
 * XP.dailyMinMoves of your own moves); then the level rewards owed at the XP it reached (rewards.ts payLevels: `lvl:<n>:<ledger id>`,
 * once per level; every 2nd level pays since Nov 20; those it reached and SOLO_PAY.waitingPerGame owed from before), except for a game whose
 * pay rests on one device's word (`soloPay`, SOLO_PAY, Dec 3: coins only from the day's SOLO_PAY.coinsPerDay since Dec 5, and its levels and its day's streak prize stay owed for the next
 * games that earn coins). Then the day streak's prizes (rewards.ts payStreak, Dec 3): the day's whose daily reward it paid, and those owed.
 * Nothing at all while rewards are paused (PAUSE_REWARDS: `paused`). What the screen shows is answered (`XpGrant`) and kept on the game's result row (results.xp_before,
 * xp_parts, xp_none: `xpColumns`), so an online result screen can ask for it (GET /api/xp?game=CODE).
 * (Only types come from accounts.ts: it imports this file's helpers while it loads.)
 */

/**
 * A solo game the server is timing (Nov 9): one open per account (a new start replaces it), taken off as its result comes in, so
 * it's timed once. `test_minutes`: the test switch ?xpgame=MINUTES (test servers only; SOLO_TESTED for an admin's elsewhere): it
 * counts as a game that long, with enough moves. A new table: nothing older reads or writes it.
 */
export const XP_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS solo_games (
    user_id TEXT PRIMARY KEY,
    id TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    test_minutes INTEGER
  )`,
];

/**
 * A solo game left after SOLO_ABANDON.minMoves of your own moves counts as a loss (Eric, Nov 22; settings.ts SOLO_ABANDON;
 * docs/decisions/2026-11-22-solo-abandon.md). `real_at`: when the device said its minMoves-th own move came (`markSoloGame`; NULL:
 * not yet, so nothing is ever recorded for it); with it, what its loss row needs that the server can't know (the device's word,
 * checked as /api/results checks a result's): the mode, the players, your team, the boss and its tier, and how strong he plays (Boss
 * alone's Maia, else his rating: `boss_level`, Nov 30, for fair play's boss results guard, fairplay-bosses.ts).
 */
export const XP_COLUMNS = [
  { table: "solo_games", column: "real_at", type: "INTEGER" },
  { table: "solo_games", column: "mode", type: "TEXT" },
  { table: "solo_games", column: "players", type: "INTEGER" },
  { table: "solo_games", column: "team", type: "TEXT" },
  { table: "solo_games", column: "boss_id", type: "TEXT" },
  { table: "solo_games", column: "boss_elo", type: "INTEGER" },
  { table: "solo_games", column: "boss_level", type: "INTEGER" },
];

/**
 * `test_minutes` for a solo game an admin started with ?xpgame where TEST_SWITCHES is off (production): a test game, no XP (review
 * m1, Nov 9). Any other value is the switch's minutes (TEST_SWITCHES on), or NULL for none.
 */
export const SOLO_TESTED = -1;

/** A solo game's id: 18 hex characters. */
const SOLO_GAME = /^[0-9a-f]{18}$/;

/** A solo game's mode as the device names it at its start (null: none, or not one: its result then pays nothing, SOLO_CHECK). */
export const soloModeOf = (x: unknown): SoloMode | null => (x === "classic" || x === "crowd" || x === "boss" ? x : null);

/**
 * A solo game begins (any solo game: Solo, a Solo raid, Boss alone, a Battle Tower floor): the server notes when, by its own clock, and
 * the mode the device says it is (`mode`, Dec 3: its result must say the same to pay, SOLO_CHECK; a mark keeps it). Answers its id. It
 * replaces the one open before it, and that one, if real (past SOLO_ABANDON.minMoves) and still without its result, is recorded as a
 * loss in the same transaction (abandonStatements), unless it's `unsent`: the device's finished game whose result it still has to send
 * (then that result, when it comes, is recorded, with no XP).
 */
export async function startSoloGame(sql: Sql, userId: string, now: number, testMinutes: number | null = null, unsent: string | null = null, mode: SoloMode | null = null): Promise<string> {
  const id = newId(9);
  await sql.batch([
    ...abandonStatements(userId, unsent ? { except: unsent } : {}),
    st("DELETE FROM solo_games WHERE user_id = ?", userId),
    st(`INSERT INTO solo_games (user_id, id, started_at, test_minutes, mode) SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?)`, userId, id, now, testMinutes, mode, userId),
  ]);
  return id;
}

/** The device's word at its SOLO_ABANDON.minMoves-th own move: what the game's loss row would need, checked as /api/results checks a result's. */
export interface SoloReal {
  mode: "classic" | "crowd" | "boss";
  players: number;
  team: "w" | "b" | null;
  bossId: string | null;
  bossElo: number | null;
  /** How strong the boss plays (Boss alone's Maia, else his rating): the guard weighs a left game's loss against it. */
  bossLevel: number | null;
}

/** A mark's body as a SoloReal (null: no number of players). */
export function soloRealOf(b: unknown): SoloReal | null {
  const o = (b ?? {}) as { mode?: unknown; players?: unknown; team?: unknown; bossId?: unknown; bossElo?: unknown; bossLevel?: unknown };
  if (typeof o.players !== "number" || !Number.isFinite(o.players)) return null;
  const mode = o.mode === "crowd" || o.mode === "boss" ? o.mode : "classic";
  return {
    mode,
    players: Math.max(1, Math.min(1000, Math.round(o.players))),
    team: o.team === "w" || o.team === "b" ? o.team : null,
    bossId: typeof o.bossId === "string" && bossDef(o.bossId) ? o.bossId : null,
    bossElo: mode === "boss" && typeof o.bossElo === "number" && BOSS_TIERS.includes(o.bossElo) ? o.bossElo : null,
    bossLevel: mode === "boss" ? bossLevelOf(o.bossLevel) : null,
  };
}

/**
 * The game is real (POST /api/xp/solo/real, sent once by the app at your SOLO_ABANDON.minMoves-th own move): left now, it would be
 * recorded as a loss. Only the account's open game, once, and never an admin's test game where test switches are off (SOLO_TESTED);
 * the app never sends it for a Battle Tower floor or a game with a test switch on. The mode its start named stays (Dec 3); a start that
 * named none takes the mark's. False: no such game open (finished, replaced).
 */
export async function markSoloGame(sql: Sql, userId: string, game: unknown, real: SoloReal, now: number): Promise<boolean> {
  if (!soloGameKey(game)) return false;
  const row = await sql.first<{ id: string }>(
    `UPDATE solo_games SET real_at = ?, mode = COALESCE(mode, ?), players = ?, team = ?, boss_id = ?, boss_elo = ?, boss_level = ?
     WHERE user_id = ? AND id = ? AND real_at IS NULL AND (test_minutes IS NULL OR test_minutes <> ${SOLO_TESTED}) RETURNING id`,
    now,
    real.mode,
    real.players,
    real.team,
    real.bossId,
    real.bossElo,
    real.bossLevel,
    userId,
    game,
  );
  return !!row;
}

/**
 * Which real game to record as left: the account's open one (`game`: only if it's this one; `staleBefore`: only if it began before
 * then, SOLO_ABANDON.staleHours ago; `except`: never this one, a finished game whose result the device still has to send: the
 * device's word, as a game's mark is).
 */
export interface AbandonWhich {
  game?: string;
  staleBefore?: number;
  except?: string;
  /**
   * A game this device can resume (step 2, Nov 22: the app's load names the game it keeps): never recorded here unless it began before
   * `staleBefore` (SOLO_ABANDON.staleHours ago), when it counts as left whatever the device says.
   */
  resumable?: { game: string; staleBefore: number };
}

/**
 * The statements that record the account's real solo game as a loss (SOLO_ABANDON): last place, `abandoned` = 1, played when it
 * became real, no XP, nothing ranked; then (with `drop`) take it off. In one transaction with whatever comes after, the row is read
 * and taken off at once, so a result coming in meanwhile (endSoloGame) either took it first, and this records nothing, or finds it
 * gone. Never twice: the loss keeps the game's id (`results.solo_game`), and neither it nor a late result (recordResult's
 * `soloGame`) is written beside a row of the same game. A deleted account gets nothing (`users`). A boss battle's loss goes to fair
 * play's boss results guard too, first, under the same conditions (fairplay-bosses.ts ABANDONED_BOSS_BATTLE: the review of #1088, S4).
 */
export function abandonStatements(userId: string, which: AbandonWhich, drop = false): Stmt[] {
  const { cond, params } = abandonWhere(userId, which);
  return [
    st(
      ABANDONED_BOSS_BATTLE(
        `${cond("s.")} AND EXISTS (SELECT 1 FROM users u WHERE u.id = s.user_id) AND NOT EXISTS (SELECT 1 FROM results r WHERE r.user_id = s.user_id AND r.solo_game = s.id)`,
      ),
      ...params,
    ),
    st(
      `INSERT INTO results (user_id, mode, online, placement, players, team, team_won, played_at, boss_elo, boss_id, ranked, held, abandoned, solo_game)
       SELECT s.user_id, s.mode, 0, s.players, s.players, s.team, CASE WHEN s.team IS NOT NULL OR s.mode = 'boss' THEN 0 END, s.real_at, s.boss_elo,
         s.boss_id, 0, 0, 1, s.id
       FROM solo_games s WHERE ${cond("s.")}
         AND EXISTS (SELECT 1 FROM users u WHERE u.id = s.user_id)
         AND NOT EXISTS (SELECT 1 FROM results r WHERE r.user_id = s.user_id AND r.solo_game = s.id)`,
      ...params,
    ),
    ...(drop ? [st(`DELETE FROM solo_games WHERE ${cond("")}`, ...params)] : []),
  ];
}

/** The real solo game `which` names, in SQL (`t`: the table's alias and a dot, or nothing), and its parameters. */
function abandonWhere(userId: string, which: AbandonWhich) {
  const keep = which.resumable;
  const cond = (t: string) =>
    `${t}user_id = ? AND ${t}real_at IS NOT NULL${which.game ? ` AND ${t}id = ?` : ""}${which.staleBefore !== undefined ? ` AND ${t}started_at <= ?` : ""}${which.except ? ` AND ${t}id <> ?` : ""}${keep ? ` AND (${t}id <> ? OR ${t}started_at <= ?)` : ""}`;
  const params = [
    userId,
    ...(which.game ? [which.game] : []),
    ...(which.staleBefore !== undefined ? [which.staleBefore] : []),
    ...(which.except ? [which.except] : []),
    ...(keep ? [keep.game, keep.staleBefore] : []),
  ];
  return { cond, params };
}

/**
 * Records the account's real solo game as left and takes it off (SOLO_ABANDON; the app's load and every profile read: GET /api/me):
 * `which` says which (none: whichever is open). A game under SOLO_ABANDON.minMoves, or one that got its result, is never touched.
 * A read first: almost every profile read finds none, and writes nothing. Step 2's Forfeit is this with `{ game }`. True: one was
 * there (recorded now, or by whatever took it first).
 */
export async function abandonSoloGame(sql: Sql, userId: string, which: AbandonWhich = {}): Promise<boolean> {
  const { cond, params } = abandonWhere(userId, which);
  if (!(await sql.first<{ n: number }>(`SELECT 1 AS n FROM solo_games WHERE ${cond("")}`, ...params))) return false;
  await sql.batch(abandonStatements(userId, which, true));
  return true;
}

/**
 * Whether `game` is still the account's open solo game (step 2: the device's kept game can be resumed). Recorded as left, finished or
 * replaced by another start (another device's, say): false, and the device drops it.
 */
export async function soloGameOpen(sql: Sql, userId: string, game: unknown): Promise<boolean> {
  const id = soloGameKey(game);
  return !!id && !!(await sql.first<{ n: number }>("SELECT 1 AS n FROM solo_games WHERE user_id = ? AND id = ?", userId, id));
}

/**
 * Forfeit (step 2, Nov 22; POST /api/xp/solo/forfeit): the device's kept game, given up from its card. Past SOLO_ABANDON.minMoves
 * (`real`: the device's mark, sent with it in case its own mark never landed: markSoloGame, a no-op once marked) it's recorded as a
 * loss now, as a game left (abandonSoloGame); under it nothing is recorded, and its row is left for the next start to replace.
 * True: a loss was recorded now or already.
 */
export async function forfeitSoloGame(sql: Sql, userId: string, game: unknown, real: SoloReal | null, now: number): Promise<boolean> {
  const id = soloGameKey(game);
  if (!id) return false;
  if (real) await markSoloGame(sql, userId, id, real, now);
  if (await abandonSoloGame(sql, userId, { game: id })) return true;
  return !!(await sql.first<{ n: number }>("SELECT 1 AS n FROM results WHERE user_id = ? AND solo_game = ? AND abandoned = 1", userId, id));
}

/** The time before which a real game counts as left whatever the app says (SOLO_ABANDON.staleHours since it began). */
export const soloStaleBefore = (now: number): number => now - SOLO_ABANDON.staleHours * 3_600_000;

/** A solo game's id as a device sent it (null: not one). Its result is written once per id (recordResult's `soloGame`). */
export const soloGameKey = (game: unknown): string | null => (typeof game === "string" && SOLO_GAME.test(game) ? game : null);

const st = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });

/**
 * A solo game's end, as its result comes in: its time by the server's clock (and the test switch's minutes), and the mode its start
 * named (Dec 3), once. Null: unknown, or finished already. (Taken off before its XP is granted: if the grant then throws, that game's
 * time is lost and a retry can't get it back, as its result is answered "no XP". Rare (a failed write), and the safe way round: never
 * paid twice.)
 */
export async function endSoloGame(sql: Sql, userId: string, game: unknown, now: number): Promise<{ id: string; ms: number; testMinutes: number | null; mode: SoloMode | null } | null> {
  const id = soloGameKey(game);
  if (!id) return null;
  const row = await sql.first<{ started_at: number; test_minutes: number | null; mode: string | null }>(
    "DELETE FROM solo_games WHERE user_id = ? AND id = ? RETURNING started_at, test_minutes, mode",
    userId,
    id,
  );
  return row ? { id, ms: Math.max(0, now - row.started_at), testMinutes: row.test_minutes, mode: soloModeOf(row.mode) } : null;
}

/** How the win bonus is capped for this game. */
export type WinCap =
  /** None: a matchmade game (strangers). */
  | null
  /**
   * A private room (a friends' lobby): once an XP day per opponent (their account ids): no win today against any of them yet; and
   * XP.roomMinutesPerDay minutes an XP day (Dec 23).
   */
  | { vs: readonly string[]; /** Their ledger ids, when they're known already (a held game's: `vs` is then empty). */ ledger?: readonly string[] }
  /** A solo game (its result is the device's word): XP.soloWinsPerDay wins and XP.soloMinutesPerDay minutes an XP day. */
  | "solo";

export interface XpGame {
  /** The game, for the ledger's keys: unique per game ("lobby:CODE:start", "squads:…", "duel:…", "solo:<id>"). */
  key: string;
  facts: Omit<XpFacts, "guest" | "banned">;
  cap?: WinCap;
  /** Sign-in is set up here: a guest earns nothing (as boss tokens; since Dec 14 a guest has no row there). */
  signedInOnly: boolean;
  now: number;
  /** The kill switch PAUSE_REWARDS is on (Nov 9): no XP and no rewards for this game; the box says so. */
  paused?: boolean;
  /** Quests (Nov 9, phase 3; quests.ts): the game's mode for them ("solo" for a solo game). Absent: it moves no quest. */
  quest?: QuestGame["mode"];
  /**
   * Play coins' bonus facts beside XP's win (Nov 25; PLAY_COINS.bonus): a ranked draw, a 50 v 50 team's top places, a Squads
   * placement. The server's own, as the rest. Absent: none (a win still pays its bonus).
   */
  coin?: Omit<CoinResult, "won">;
  /**
   * The game's coins rest on one device's word though XP's cap isn't solo's (Nov 25, the review's m2: a Squads squad whose bots only
   * its own party's devices moved, SquadsRecord.unvouched): its play coins by the solo rule (the minutes XP paid, no minimum of 1, no
   * bonus), as every other game on one device's word (docs/decisions/2026-11-25-play-coins.md, call 5). XP keeps its own rules.
   */
  soloCoins?: boolean;
  /**
   * The game's pay rests on one device's word (SOLO_PAY, Eric's option 2, Dec 3): a result the device reported (`device`: POST
   * /api/results), or a room with nobody to check the boss (`party`: a Boss Battle party; `alone`: a boss raid with one person in it;
   * lobby-do.ts soloPayRoom). XP, the daily reward and quests as ever; play coins only from the day's small SOLO_PAY.coinsPerDay (Dec 5;
   * play-coins.ts PLAY_SOLO: the solo rule, no bonus), never boosted, so no coin boost minutes spent; and, with SOLO_PAY.levelsWait, the levels it reaches aren't paid here: they stay owed, paid by the next games that
   * earn coins (payLevels: SOLO_PAY.waitingPerGame a game beyond their own), and its rewards say which wait (`wait`) for the card.
   */
  soloPay?: SoloPay;
  /** With `soloPay`: our server played its boss (a refereed match), so its coins say so (PlayCoins.refereed: no (i)). */
  refereed?: boolean;
  /** A held game paid now (held-pay.ts), at its own time (`now`). `boost`: a coin boost was running as it was played. */
  back?: { boost: boolean };
}

/** What a held game's row keeps (held-games.ts): what grantXp needs to pay it later. `why`: its account's hold, or a review (its coins only). */
export type HeldGame = Omit<XpGame, "key" | "now" | "paused" | "back"> & { why: "hold" | "review"; boost: boolean };

/** A game's held row. Its opponents by their ledger ids, as the ledger names them: a deleted account's then names nobody. */
async function heldRow(sql: Sql, userId: string, game: XpGame, why: HeldGame["why"], boost: boolean): Promise<Stmt> {
  const { key, now, paused: _paused, back: _back, ...rest } = game;
  const cap = game.cap && game.cap !== "solo" ? { vs: [], ledger: game.cap.ledger ?? (await ledgerIds(sql, game.cap.vs)) } : game.cap;
  return holdStatement(userId, "game", key, now, { ...rest, ...(cap === undefined ? {} : { cap }), why, boost } satisfies HeldGame);
}

const newId = (bytes = 9) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** An account's XP (0 for none, or no such account). */
export async function xpOf(sql: Sql, userId: string): Promise<number> {
  return (await sql.first<{ xp: number | null }>("SELECT xp FROM wallets WHERE user_id = ?", userId))?.xp ?? 0;
}

/** A solo time leg's source (the daily cap counts these), and the win's. */
const SOLO = "solo";
/** A private room's time leg's source: its own daily cap counts these (XP.roomMinutesPerDay). */
const ROOM = "room";
/** An XP day's length, ms. */
const DAY_MS = 86_400_000;

/**
 * Who this is, for the rules: a guest (no sign-in identity), banned, held by fair play (in review or banned: no coins; since Dec 3 a
 * player in review is rated like anyone, so this is the only thing review still holds back), their XP now, their ledger id (null: none yet), for the daily caps, the time XP already paid this XP
 * day from `source` (SOLO or ROOM), this game's own time XP if it's in already (null: not yet), and (Nov 26) the coin boost's minutes left and whether this game's boost op is in already (`game`: its key): one read. Null: no
 * such account (deleted).
 */
async function standing(sql: Sql, userId: string, day: number, game: string, source: string) {
  return sql.first<{ signed: number; banned: number; held: number; hold: number; xp: number; account: string | null; timed: number; paid: number | null; boost: number; boosted: number }>(
    `SELECT ${signedInSql("u.")} AS signed,
       EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id = u.id AND c.status = 'banned') AS banned,
       EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id = u.id AND c.status IN ('review', 'banned')) AS held,
       ${ON_HOLD("u.id")} AS hold,
       COALESCE((SELECT w.xp FROM wallets w WHERE w.user_id = u.id), 0) AS xp,
       a.account AS account,
       COALESCE((SELECT SUM(l.delta) FROM ledger l WHERE l.account = a.account AND l.asset_kind = 'xp' AND l.reason = 'xp' AND l.source_id = ? AND l.created_at >= ? AND l.created_at < ?), 0) AS timed,
       (SELECT l.delta FROM ledger l WHERE l.op_id = 'xp:' || ? || ':' || a.account AND l.leg = 0) AS paid,
       COALESCE((SELECT w.boost_minutes FROM wallets w WHERE w.user_id = u.id), 0) AS boost,
       EXISTS (SELECT 1 FROM ledger l WHERE l.op_id = 'boost:' || ? || ':' || a.account AND l.leg = 0) AS boosted
     FROM users u LEFT JOIN ledger_accounts a ON a.user_id = u.id WHERE u.id = ?`,
    source,
    day,
    day + DAY_MS,
    game,
    game,
    userId,
  );
}

/**
 * Several accounts' ledger ids at once (the friends' cap; review m5): one query per 90 (D1's bound-parameter limit is 100). An
 * account with none yet gets one (ledgerAccount: once ever per account), so every opponent is named; a deleted one names nobody.
 */
async function ledgerIds(sql: Sql, userIds: readonly string[]): Promise<string[]> {
  const ids = [...new Set(userIds)];
  const found = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 90) {
    const chunk = ids.slice(i, i + 90);
    for (const r of await sql.all<{ user_id: string; account: string }>(`SELECT user_id, account FROM ledger_accounts WHERE user_id IN (${chunk.map(() => "?").join(", ")})`, ...chunk)) found.set(r.user_id, r.account);
  }
  for (const u of ids) {
    if (found.has(u)) continue;
    const a = await ledgerAccount(sql, u);
    if (a) found.set(u, a.account);
  }
  return [...new Set(found.values())].sort();
}

/** The win op's cap: its leg's source and its guard (the day's count, in the same statement as the leg goes in). */
async function winCap(sql: Sql, account: string, game: XpGame, day: number): Promise<{ source: string; when?: Cond }> {
  // (The day's own wins: one written late, after the day turned, isn't held to the next day's.)
  const end = day + DAY_MS;
  if (game.cap === "solo") {
    return {
      source: SOLO,
      when: cond(
        `(SELECT COUNT(*) FROM ledger WHERE account = ? AND asset_kind = 'xp' AND reason = 'xp-win' AND source_id = '${SOLO}' AND created_at >= ? AND created_at < ?) < ?`,
        account,
        day,
        end,
        XP.soloWinsPerDay,
      ),
    };
  }
  if (game.cap && (game.cap.ledger ?? game.cap.vs).length) {
    // (Named by their ledger ids, never their account ids: a deleted account's then names nobody.) Once an XP day per opponent: any win today against a set that
    // shares one of them blocks this one (review m4, Nov 9: per set, n alts gave 2^n − 1 wins). The source lists the set
    // ("vs:<id>,<id>"); the guard looks for each id in it, between commas (ledger ids are hex: no LIKE wildcards).
    const ids = game.cap.ledger ?? (await ledgerIds(sql, game.cap.vs));
    if (ids.length) {
      return {
        source: `vs:${ids.join(",")}`,
        when: cond(
          // (The ids as one JSON parameter, so the statement's parameters don't grow with the opponents: D1 allows 100; delta review D2.)
          `NOT EXISTS (SELECT 1 FROM ledger, json_each(?) j WHERE account = ? AND asset_kind = 'xp' AND reason = 'xp-win' AND source_id LIKE 'vs:%' AND created_at >= ? AND created_at < ? AND (',' || substr(source_id, 4) || ',') LIKE '%,' || j.value || ',%')`,
          JSON.stringify(ids),
          account,
          day,
          end,
        ),
      };
    }
  }
  return { source: game.key };
}

/**
 * A finished game's XP for one player: decided by the rules (core's gameXp) from the server's facts, and granted through the ledger
 * once. Answers what the result screen shows. Null: no such account (deleted mid-match). A failed write throws, and so does a failure
 * settling its coins after the batch (the review's M1): a caller tries the whole grant again, and it pays once (every op is keyed).
 *
 * A solo game's time XP is capped at XP.soloMinutesPerDay minutes an XP day (review M2, Nov 9): its leg's source is "solo", what's
 * left today is read first and paid (the parts say "Daily solo limit" if that trimmed it), and the guard checks the day's sum again
 * in the same statement, so two results at once can't pass the cap (the later one is refused: +0). A private room's is capped the same
 * way at XP.roomMinutesPerDay, its source "room" and its words "Daily limit" (Dec 23).
 */
export async function grantXp(sql: Sql, userId: string, game: XpGame): Promise<XpGrant | null> {
  const day = xpDayStart(game.now);
  const solo = game.cap === "solo";
  // (The day's cap on time XP this game falls under, if any: its legs' source, which the day's sum reads, and its XP.)
  const dayCap = solo ? { source: SOLO, xp: XP.soloMinutesPerDay * XP.perMinute, words: XP_SOLO_LIMIT } : game.cap ? { source: ROOM, xp: XP.roomMinutesPerDay * XP.perMinute, words: XP_ROOM_LIMIT } : null;
  const who = await standing(sql, userId, day, game.key, dayCap?.source ?? SOLO);
  if (!who) return null;
  const g = gameXp({ ...game.facts, guest: game.signedInOnly && !who.signed, banned: !!who.banned });
  if (game.paused) return xpGrant(who.xp, [], g.none ?? "paused");
  // (No XP minutes: no coins either, for the same reason; the day's coins so far as they stand.)
  if (g.none) return { ...xpGrant(who.xp, [], g.none), coins: gameCoins({ xp: g }, who.account ? await coinDayOf(sql, who.account, day) : { play: 0, bonus: 0 }) };
  const me = who.account ? { user: userId, account: who.account } : await ledgerAccount(sql, userId);
  if (!me) return null;
  // (Held (held-games.ts): nothing is granted now. One being paid back whose account is held again waits, unpaid.)
  if (game.back && (who.hold || who.held)) throw new StillHeld();
  // (A game paid before the hold, written again, answers what it was paid, below: its own ops are in, and nothing else is moved or paid.)
  if (who.hold && who.paid === null) return holdGame(sql, me, who, game, g, day);
  // (The daily reward: a game of XP.dailyMinMoves of your own moves; solo, also XP.dailySoloMinMinutes of the server's own time.)
  const daily = game.facts.moves >= XP.dailyMinMoves && (!solo || game.facts.ms >= XP.dailySoloMinMinutes * 60_000) ? dailyOp(me, day, game.key, game.now) : null;
  // (A new account's first daily reward has its key too, Dec 3: right after the daily op in the batch, guarded on it going in.)
  const firstKey = daily ? firstDailyKeyOp(me, game.key, game.now) : null;
  // (A game granted before (its result row failed, say) keeps what it was paid: the day's sum has it in already.)
  const timeXp = dayCap ? (who.paid ?? Math.max(0, Math.min(g.time, dayCap.xp - (who.timed ?? 0)))) : g.time;
  const time: Op = {
    id: `xp:${game.key}:${me.account}`,
    reason: "xp",
    now: game.now,
    ...(dayCap
      ? { when: cond("COALESCE((SELECT SUM(delta) FROM ledger WHERE account = ? AND asset_kind = 'xp' AND reason = 'xp' AND source_id = ? AND created_at >= ? AND created_at < ?), 0) + ? <= ?", me.account, dayCap.source, day, day + DAY_MS, timeXp, dayCap.xp) }
      : {}),
    legs: timeXp ? [leg.xp(userId, timeXp, dayCap?.source ?? game.key)] : [],
  };
  const capped = g.win ? await winCap(sql, me.account, game, day) : null;
  const win: Op = {
    id: `xpwin:${game.key}:${me.account}`,
    reason: "xp-win",
    now: game.now,
    ...(capped?.when ? { when: capped.when } : {}),
    legs: g.win ? [leg.xp(userId, g.win, capped!.source)] : [],
  };
  // (Play coins, Nov 25: worked out as if this batch's time and win ops go in; their guards check that they did, and the day's
  // coins in the same statement. One refused is worked out again after the batch: play-coins.ts settleCoins.)
  const plan: CoinPlan = {
    key: game.key,
    now: game.now,
    day,
    xp: g,
    solo: solo || !!game.soloCoins,
    held: !!who.held,
    result: game.coin ?? {},
    timeOp: time.id,
    winOp: win.id,
    ...(game.soloPay ? { soloPay: game.soloPay } : {}),
  };
  const coinDay = await coinDayOf(sql, me.account, day);
  const coins0 = coinsFor(plan, coinDay, timeXp, g.win > 0);
  const coinsTried = coins0.none ? [] : coinOps(me, plan, coins0, coinDay, { won: g.win > 0 });
  const nonces = new Map<Op, string>();
  for (const op of [time, win, ...(daily ? [daily] : []), ...(firstKey ? [firstKey] : []), ...coinsTried]) if (op.legs.length) nonces.set(op, newId());
  // (Quests, phase 3: this game's progress and any quest it completes, in the same batch, after the win op: a win quest moves only if
  // the win's XP went in. A failure to read them costs the quests, never the game's XP.)
  const quests = game.quest && !who.hold
    ? await questStatements(sql, me, { key: game.key, now: game.now, quest: { mode: game.quest, won: game.facts.won, ms: game.facts.ms }, winOp: win.id, ...(solo ? { timeOp: time.id } : {}), ...(game.back ? { back: true } : {}) }, (op) =>
        opStatements(me, op, newId()),
      ).catch((e: unknown) => {
        console.error("quests", e);
        return [];
      })
    : [];
  // (In review: its coins are kept for later, paid if the review is cleared; the rest of the game is paid now.)
  const held = coins0.none === "held" ? [await heldRow(sql, userId, game, "review", who.boost > 0)] : [];
  if (nonces.size || quests.length || held.length) await sql.batch([...[...nonces].flatMap(([op, nonce]) => opStatements(me, op, nonce)), ...quests, ...held]);
  // (What went in, and the wallet after, in one read. A replay: its first attempt's leg, so the same parts. The daily reward is this
  // game's if its XP leg names this game: another game today paid it otherwise. Read by the game, not today's op: a replay on the
  // next XP day answers the one the game paid (its op's guard: one a game; the delta review's N1).)
  const after = await sql.first<{ time: number | null; win: string | null; daily: number | null; xp: number }>(
    `SELECT (SELECT delta FROM ledger WHERE op_id = ? AND leg = 0) AS time, (SELECT nonce FROM ledger WHERE op_id = ? AND leg = 0) AS win,
       (SELECT delta FROM ledger WHERE account = ? AND reason = 'daily' AND asset_kind = 'xp' AND source_id = ?) AS daily,
       COALESCE((SELECT xp FROM wallets WHERE user_id = ?), 0) AS xp`,
    time.id,
    win.id,
    me.account,
    game.key,
    userId,
  );
  const timePaid = after?.time ?? 0;
  const winPaid = nonces.has(win) && after?.win != null;
  const dailyPaid = daily ? (after?.daily ?? 0) : 0;
  // (The quests this game completed, as the ledger has them: a replay answers the same.)
  const done = game.quest ? await questsPaidBy(sql, me, game.key).catch(() => []) : [];
  const questXp = done.reduce((s, q) => s + q.xp, 0);
  const parts = [
    ...(dayCap ? xpParts(g, winPaid, timePaid, dayCap.words) : xpParts({ ...g, time: timePaid ? g.time : 0 }, winPaid)),
    ...(dailyPaid ? [{ label: XP_DAILY, xp: dailyPaid }] : []),
    ...(questXp ? [{ label: questPartLabel(done.length), xp: questXp }] : []),
  ];
  const gained = parts.reduce((s, p) => s + p.xp, 0);
  // (The coins as the ledger has them: a refused op worked out again. A D1 failure here throws, as the batch's would (the review's M1):
  // an op refused by a race must be tried again, and the callers try the whole grant again, which pays once: every op is keyed, and
  // the XP and coins already in answer as they are.)
  const paid = coins0.none ? coins0 : await settleCoins(sql, me, plan, coinsTried);
  const settled: PlayCoins = paid.soloPay && game.refereed ? { ...paid, refereed: true } : paid;
  // (The coin boost, Nov 26: on the coins as paid, by the game's counted minutes (solo: those XP paid). Only read when there's a boost
  // running or this game's boost is in already (a replay: it answers it), both from the first read: no read for an unboosted game.)
  // (A game on one device's word (SOLO_PAY, Dec 5) is never boosted: its small allowance is all it pays, and it spends no boost minutes.)
  const coins: PlayCoins =
    settled.none || settled.soloPay || !((who.boost > 0 && (game.back?.boost ?? true)) || who.boosted) ? settled : await settleBoost(sql, me, { key: game.key, now: game.now, minutes: solo ? Math.floor(timePaid / XP.perMinute) : g.minutes }, settled);
  // (The cap took all of it: say so as the reason, not a box of +0s; its coins too, unless they paid or have a reason already (SOLO_PAY's
  // kind while its allowance is off).)
  if (solo && g.time && !gained) return { ...xpGrant(after?.xp ?? who.xp, [], "limit"), coins: coins.play || coins.bonus || coins.none ? coins : { ...coins, none: "limit" as const } };
  // (The levels owed at the XP it reached: paid once each, their legs naming this game, so its result answers them; then this
  // game's rewards as the ledger has them, so a replay answers the same.)
  // (A failure here leaves the levels owed (paid at the next game, never twice) and must not cost the box this game's XP, already in:
  // review of #574, m4.)
  // (A game whose pay rests on one device's word (SOLO_PAY.levelsWait, Dec 3) pays none: they stay owed, and the levels it reached that
  // owe something are told (`wait`), read as they stand, so a replay after a later game paid them tells none. Any other pays those it
  // reached and SOLO_PAY.waitingPerGame of those owed from before it: the review of #1204, S2.)
  const levelsWait = !!game.soloPay && SOLO_PAY.levelsWait;
  const xpBefore = Math.max(0, (after?.xp ?? 0) - gained);
  let wait: Awaited<ReturnType<typeof waitingLevels>>;
  try {
    if (levelsWait) wait = await waitingLevels(sql, me, levelOf(xpBefore), levelOf(after?.xp ?? 0));
    else if (!who.hold) await payLevels(sql, me, xpBefore, after?.xp ?? 0, game.key, game.now);
  } catch (e) {
    console.error(levelsWait ? "waitingLevels" : "payLevels", e);
  }
  // (The day streak's prizes follow the levels (Dec 3): a game on one device's word tells its day's prize as waiting; any other pays its
  // own day's and SOLO_PAY.waitingPerGame of those owed. Their own try: a failure leaves them owed, never costs the game's XP or daily.)
  let streakWait: Awaited<ReturnType<typeof streakWaiting>>;
  try {
    if (levelsWait) streakWait = await streakWaiting(sql, me, game.key);
    else if (!who.hold) await payStreak(sql, me, game.key, game.now, !!game.back);
  } catch (e) {
    console.error(levelsWait ? "streakWaiting" : "payStreak", e);
  }
  // (Its own try: a failed level payout must not hide the daily reward's crate, already paid above. Delta review n2.)
  let rewards: Awaited<ReturnType<typeof gameRewards>> | undefined;
  try {
    rewards = await gameRewards(sql, me, game.key, done);
  } catch (e) {
    console.error("gameRewards", e);
  }
  if (wait) rewards = { ...(rewards ?? { crate: XP.rewardCrate, daily: 0, crates: 0, keys: 0, bossPicks: 0, levels: [] }), wait };
  if (streakWait) rewards = { ...(rewards ?? { crate: XP.rewardCrate, daily: 0, crates: 0, keys: 0, bossPicks: 0, levels: [] }), streak: streakWait };
  return { ...xpGrant(Math.max(0, (after?.xp ?? 0) - gained), parts, undefined, rewards), coins };
}

/**
 * A game of an account whose earnings are on hold: its facts kept (held-games.ts), nothing granted, and the answer says so in its numbers:
 * no XP, no coins, and the day's quests, levels and streak read as after any game.
 */
async function holdGame(sql: Sql, me: LedgerAccount, who: { boost: number }, game: XpGame, xp: GameXp, day: number): Promise<XpGrant> {
  const timeOp = `xp:${game.key}:${me.account}`;
  const winOp = `xpwin:${game.key}:${me.account}`;
  await coinDayOf(sql, me.account, day);
  if (game.quest) await questStatements(sql, me, { key: game.key, now: game.now, quest: { mode: game.quest, won: game.facts.won, ms: game.facts.ms }, winOp }, () => []).catch(() => []);
  await sql.batch([await heldRow(sql, me.user, game, "hold", who.boost > 0)]);
  const now = await xpOf(sql, me.user);
  if (game.quest) await questsPaidBy(sql, me, game.key).catch(() => []);
  const coins = await settleCoins(sql, me, { key: game.key, now: game.now, day, xp, solo: false, held: false, result: {}, timeOp, winOp }, []);
  await owedLevels(sql, me, levelOf(now)).catch(() => []);
  await streakWaiting(sql, me, game.key).catch(() => undefined);
  await gameRewards(sql, me, game.key).catch(() => undefined);
  return { ...xpGrant(now, []), coins };
}

/** A grant as the result row keeps it (results: xp_before, xp_parts, xp_none, xp_rewards, coins). */
export function xpColumns(x: XpGrant | null | undefined): [number | null, string | null, string | null, string | null, string | null] {
  if (!x) return [null, null, null, null, null];
  return [x.before, x.none ? null : JSON.stringify(x.parts), x.none ?? null, x.rewards ? JSON.stringify(x.rewards) : null, x.coins ? JSON.stringify(x.coins) : null];
}

/** A result row's grant again (for GET /api/xp): null if it has none (a result from before XP, or one the server never decided). */
export function xpFromRow(r: { xp_before: number | null; xp_parts: string | null; xp_none: string | null; xp_rewards?: string | null; coins?: string | null }): XpGrant | null {
  if (r.xp_before === null) return null;
  // (Its coins (Nov 25): absent on a row from before them.)
  const coins = readPlayCoins(r.coins);
  const withCoins = (x: XpGrant): XpGrant => (coins ? { ...x, coins } : x);
  if (isXpNone(r.xp_none)) return withCoins(xpGrant(r.xp_before, [], r.xp_none as XpNone));
  let parts: XpPart[] = [];
  try {
    const p = JSON.parse(r.xp_parts ?? "[]") as unknown;
    if (Array.isArray(p)) parts = p.filter((x): x is XpPart => !!x && typeof x.label === "string" && typeof x.xp === "number");
  } catch {
    // (Unreadable: no parts.)
  }
  return withCoins(xpGrant(r.xp_before, parts, undefined, readRewards(r.xp_rewards)));
}

/** How long a result screen may ask for its game's XP. */
export const ASK_WITHIN_MS = 2 * 3_600_000;
/** How far back an ask for an online game's XP looks: that, or for a 50 v 50 left after a cut (`ago`, how long ago you left it), since you left, `CUT_REWARD.keepDays` at most. */
export const askWithin = (ago: string | null): number => Math.min(CUT_REWARD.keepDays * 86_400_000, Math.max(ASK_WITHIN_MS, Number(ago) || 0));

/** Your XP from an online game (its lobby's code), as its result row keeps it: the result screen asks. Null: not written yet. */
export async function gameXpOf(sql: Sql, userId: string, code: unknown, now: number, within = ASK_WITHIN_MS): Promise<XpGrant | null> {
  if (typeof code !== "string" || !/^[A-Z2-9]{5}$/.test(code)) return null;
  const row = await sql.first<{ xp_before: number | null; xp_parts: string | null; xp_none: string | null; xp_rewards: string | null; coins: string | null }>(
    "SELECT xp_before, xp_parts, xp_none, xp_rewards, coins FROM results WHERE user_id = ? AND lobby = ? AND online = 1 AND played_at > ? ORDER BY played_at DESC, id DESC LIMIT 1",
    userId,
    code,
    now - within,
  );
  return row ? xpFromRow(row) : null;
}

/**
 * The test switch `?xp=<n>` (test servers only: the route answers only where TEST_SWITCHES is "1", review of #574 M1): sets an account's XP to `n` through
 * the ledger (reason "test"), so a test can start a game just short of a level. Answers the XP now.
 */
export async function setTestXp(sql: Sql, userId: string, n: unknown, now: number): Promise<number | null> {
  if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > XP.testMax) return null;
  const me = await ledgerAccount(sql, userId);
  if (!me) return null;
  const delta = n - (await xpOf(sql, userId));
  if (delta) {
    const nonce = newId();
    await sql.batch(
      opStatements(me, { id: `xp-test:${me.account}:${newId()}`, reason: "test", now, when: cond("COALESCE((SELECT xp FROM wallets WHERE user_id = ?), 0) + ? >= 0", userId, delta), legs: [leg.xp(userId, delta)] }, nonce),
    );
  }
  return xpOf(sql, userId);
}
