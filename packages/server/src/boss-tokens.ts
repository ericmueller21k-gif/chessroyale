import {
  BOSS_CRATE_PRICE,
  BOSS_TOKENS,
  LEVEL_CRATE_BONUS,
  SOLO_PAY,
  TOKEN_WINDOW_MS,
  battleCounts,
  bossCrateDef,
  crateDef,
  dropBosses,
  dropLimit,
  isTokenBoss,
  mulberry32,
  rollCrate,
  tokenBossName,
  type CrateRoll,
  type ItemInstance,
  SERVER_LINES,
} from "@chessroyale/core";
import { checkSoloLog } from "@chessroyale/chess";
import type { Sql, Stmt } from "./accounts.ts";
import { accountRow, stockRows } from "./reads.ts";
import { bonusOf, bonusOpening, etchingOf, lockerState, openEtching, openedItem, openingRng, type LockerState, type OpenOptions, type Opening } from "./locker.ts";
import { ACCOUNT_THERE, applyOp, bonusAsset, cond, firstLeg, foldBonus, keyFor, leg, ledgerAccount, opKeys, requestId, type LedgerAccount, type OpKey } from "./ledger.ts";
import { StillHeld, hold, holdAccount } from "./held-games.ts";
import { ACCOUNT_SIGNED_IN, signedInSql } from "./signed-in.ts";

/**
 * Boss tokens, crate keys and buying a boss's crate (Eric, Nov 2; BOSS_TOKENS and BOSS_CRATE_PRICE in core's settings;
 * docs/decisions/2026-11-02-boss-tokens.md; docs/areas/shop.md, "Boss tokens"). Everything that counts is decided here, on the
 * server, with its own clock and randomness: whether a battle counted, whether it dropped a token, which boss's, and a purchase.
 *
 *   - An online boss battle is counted by its match room (lobby-do.ts, `saveResults`): the room counts each player's picks and
 *     knows when the match began, so "10 of your moves or 5 minutes" is its own count.
 *   - A solo boss battle (Boss alone, a Solo raid) runs on the device. The app asks to start one as the battle begins
 *     (`startSoloBattle`: the server notes the time) and finishes it on the result screen (`finishSoloBattle`) with the game itself
 *     (Dec 3, the money review's issue 1: chess's checkSoloLog, SOLO_CHECK): it counts when the server's replay takes the game and
 *     5 minutes or more passed between the two by the server's clock (its moves are the device's word, so they don't count: the
 *     review of #1192, S1). One open at a time per account (a new start replaces the last), and each counts once. Since Dec 3 it drops
 *     no token (SOLO_PAY.tokensPerDay 0, Eric's option 2): a record the replay takes can be sent again, so nothing a device reports pays.
 *   - Only signed-in accounts earn tokens where sign-in is set up (`signedInOnly`). (Until Dec 14 a guest's things moved to the account
 *     it signed in to, so many guests could fill one account past the window's cap; since then a guest has no row there at all.)
 *
 * Tables (each an account's: account-data.ts, "bossTokens"): `boss_tokens` (how many of each boss's tokens an account holds),
 * `boss_token_drops` (every token a battle dropped: the rolling window counts these, and the result screen finds its battle's),
 * `solo_battles` (the solo battle an account has open), `boss_crates` (the boss crates an account bought and hasn't opened yet: one
 * row each, Nov 2). Crate keys are a wallet's `crate_keys` (accounts.ts, COLUMNS).
 * (Only types come from accounts.ts: it imports this file's schema while it loads.)
 */
export const BOSS_TOKENS_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS boss_tokens (
    user_id TEXT NOT NULL,
    boss TEXT NOT NULL,
    n INTEGER NOT NULL CHECK (n >= 0),
    PRIMARY KEY (user_id, boss)
  )`,
  `CREATE TABLE IF NOT EXISTS boss_token_drops (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    boss TEXT NOT NULL,
    at INTEGER NOT NULL,
    battle TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS boss_token_drops_user ON boss_token_drops (user_id, at)`,
  `CREATE TABLE IF NOT EXISTS solo_battles (
    user_id TEXT PRIMARY KEY,
    id TEXT NOT NULL,
    started_at INTEGER NOT NULL
  )`,
  // A boss crate bought and not opened yet (Eric, Nov 2: the buy puts it in your inventory; you open it there). One row a crate, so a
  // buy's payment and an opening's item each hang off the row they make or take, as the coin shop's item does (buyBossCrate,
  // openBossCrate). `crate`: its BOSS_CRATES id ("boss-tiger"). A new table: nothing older reads or writes it.
  `CREATE TABLE IF NOT EXISTS boss_crates (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    crate TEXT NOT NULL,
    bought_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS boss_crates_user ON boss_crates (user_id, crate)`,
];

const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });
const randomHex = (bytes: number) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
/** The server's own randomness, 0 to 1. */
export const serverRandom = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

/** What a drop needs to know besides the account and the time. */
export interface DropOptions {
  /** The battle: an online match's lobby code, or a solo battle's id (the result screen finds its battle's drop by it). */
  battle: string;
  /** Bosses resting (kill switches): no tokens of theirs. */
  off?: readonly string[];
  /** Sign-in is set up here: only a signed-in account earns a token (a guest gets none). */
  signedInOnly?: boolean;
  /** The randomness (tests); the server's own otherwise. */
  rng?: () => number;
  /**
   * The drop's ledger key, so it drops once however often it's counted: a solo battle's is `drop:solo:<battle>` (endSoloBattle), an
   * online one's `drop:<code>:<match start>:<ledger id>` (opKeys.onlineDrop: its match room may count it again after a restart).
   * None: a fresh one per call.
   */
  op?: OpKey;
  /** A held battle counted now (held-pay.ts): its window ends at its own time. */
  back?: boolean;
}

/**
 * A boss battle that counted: maybe a token (BOSS_TOKENS). The first in the rolling window always drops one; after that one in
 * four, up to the cap. Which boss's: one of the live bosses, each as likely. One ledger op (ledger.ts), one transaction: it applies
 * only while the window has room for it (counted in the same statement, so two battles counted at once can't both take the last
 * place), and then the token and the drop's record go in. Answers the boss whose token dropped (a replay of the same op: the first
 * one's), or null. (An account deleted since gets nothing. One whose earnings are on hold: null, and the battle is kept, held-games.ts.)
 */
export async function countBossBattle(sql: Sql, userId: string, now: number, opts: DropOptions): Promise<string | null> {
  const bosses = dropBosses(opts.off);
  if (!bosses.length) return null;
  const rng = opts.rng ?? serverRandom;
  const lucky = rng() < BOSS_TOKENS.chance;
  const boss = bosses[Math.min(bosses.length - 1, Math.floor(rng() * bosses.length))]!.id;
  const me = await holdAccount(sql, userId);
  if (!me) return null;
  const id = randomHex(12);
  const battle = opts.battle.slice(0, 64);
  const op = opts.op === undefined ? `drop:${id}` : keyFor(opts.op, me);
  if (me.held) {
    if (opts.back) throw new StillHeld();
    await hold(sql, userId, "drop", op, now, { battle, ...(opts.off?.length ? { off: opts.off } : {}), ...(opts.signedInOnly ? { signedInOnly: true } : {}) });
    return null;
  }
  const done = await applyOp(sql, me, {
    id: op,
    reason: "drop",
    now,
    when: cond(
      `EXISTS (SELECT 1 FROM users WHERE id = ? AND (? = 0 OR ${signedInSql()}))
       AND (SELECT COUNT(*) FROM boss_token_drops WHERE user_id = ? AND at > ? AND at <= ?) < ?`,
      userId,
      opts.signedInOnly ? 1 : 0,
      userId,
      now - TOKEN_WINDOW_MS,
      opts.back ? now : Number.MAX_SAFE_INTEGER,
      dropLimit(lucky),
    ),
    legs: [leg.tokens(userId, boss, 1, battle)],
    also: (ours) => [stmt(`INSERT INTO boss_token_drops (id, user_id, boss, at, battle) SELECT ?, ?, ?, ?, ? WHERE ${ours.sql}`, id, userId, boss, now, battle, ...ours.params)],
  });
  if (done === "applied") return boss;
  return done === "replay" ? ((await firstLeg(sql, op))?.asset_id ?? null) : null;
}

/** A solo battle's id: 18 hex characters. */
const SOLO_ID = /^[0-9a-f]{18}$/;

/**
 * A solo boss battle begins (Boss alone, a Solo raid): the server notes when, by its own clock, and answers the battle's id (the
 * app sends it back from the result screen). One open at a time: this replaces any other (never counted). Null: this account
 * can't earn tokens (a guest where sign-in is set up), so nothing is noted.
 */
export async function startSoloBattle(sql: Sql, userId: string, now: number, signedInOnly: boolean): Promise<string | null> {
  if (signedInOnly && !(await sql.first(`SELECT 1 AS x WHERE ${ACCOUNT_SIGNED_IN}`, userId))) return null;
  const id = randomHex(9);
  await sql.run(
    `INSERT INTO solo_battles (user_id, id, started_at) SELECT ?, ?, ? WHERE ${ACCOUNT_THERE} ON CONFLICT (user_id) DO UPDATE SET id = excluded.id, started_at = excluded.started_at`,
    userId,
    id,
    now,
    userId,
  );
  return id;
}

/** A solo battle's end, as its result screen hears it. */
export interface SoloFinish {
  /** It counted: BOSS_TOKENS.minutes or more between its start and now, by the server's clock. */
  counted: boolean;
  /** The boss whose token it dropped, or null. */
  token: string | null;
}

/**
 * A solo boss battle ends (its result screen, victory or defeat): it's taken off the open battle in one statement (so it's
 * finished once, whoever asks twice), and it counts when `log`, the game the device sends (SoloLog), is one the server's replay
 * takes (checkSoloLog, as a boss battle) and BOSS_TOKENS.minutes passed since it began by the server's clock. Its moves aren't
 * counted: they're the device's word. An unknown or replaced battle counts nothing.
 */
export async function finishSoloBattle(sql: Sql, userId: string, battle: unknown, now: number, opts: Omit<DropOptions, "battle"> = {}, log: unknown = null): Promise<SoloFinish> {
  const { ended: _ended, ...done } = await endSoloBattle(sql, userId, battle, now, opts, log);
  return done;
}
/** The same, and whether it was this account's open battle, finished now (once: a second finish of it is false): the town's challenge line goes on it. */
export async function endSoloBattle(sql: Sql, userId: string, battle: unknown, now: number, opts: Omit<DropOptions, "battle"> = {}, log: unknown = null): Promise<SoloFinish & { ended: boolean }> {
  if (typeof battle !== "string" || !SOLO_ID.test(battle)) return { ended: false, counted: false, token: null };
  const row = await sql.first<{ started_at: number }>("DELETE FROM solo_battles WHERE user_id = ? AND id = ? RETURNING started_at", userId, battle);
  if (!row) return { ended: false, counted: false, token: null };
  const ms = now - row.started_at;
  // (Its moves aren't counted (the review of #1192, S1): the replay can't prove a game was played, so a made-up record of 10 moves
  // would drop a token in 10 seconds. Solo counts by the server's clock alone, as before Dec 3.)
  const counted = checkSoloLog(log, { mode: "boss", won: false, ms }).ok && battleCounts({ moves: 0, ms });
  // (It drops no token (SOLO_PAY.tokensPerDay 0, Eric's option 2, Dec 3): any record that passes the replay can be sent again, so a
  // device's battle earns nothing a script could farm. It still counts, for the town chat's line.)
  return { ended: true, counted, token: null };
}

// (Only SOLO_PAY.tokensPerDay 0 is built: endSoloBattle drops none. An allowance needs the day's device tokens guarded first, beside the
// window's; until then a positive number fails the typecheck here.)
SOLO_PAY.tokensPerDay satisfies 0;

/** How long the result screen may ask for its battle's token. */
const ASK_WITHIN_MS = 2 * 3_600_000;

/** The token an online battle (its lobby code) dropped for this account, if any: the result screen asks. */
export async function battleToken(sql: Sql, userId: string, battle: unknown, now: number): Promise<string | null> {
  if (typeof battle !== "string" || !/^[A-Z2-9]{5}$/.test(battle)) return null;
  const row = await sql.first<{ boss: string }>(
    "SELECT boss FROM boss_token_drops WHERE user_id = ? AND battle = ? AND at > ? ORDER BY at DESC LIMIT 1",
    userId,
    battle,
    now - ASK_WITHIN_MS,
  );
  return row?.boss ?? null;
}

/** An account's boss tokens (only bosses it has some of) and crate keys, for its locker. */
export async function tokenHoldings(sql: Sql, userId: string): Promise<{ tokens: Record<string, number>; keys: number }> {
  const [tokens, wallet] = await Promise.all([stockRows(sql, userId, "token"), accountRow(sql, userId)]);
  return { tokens, keys: wallet.crate_keys ?? 0 };
}

/** A boss crate's two prices: all tokens, or a token and a crate key. */
export type CrateWay = "tokens" | "key";
/** What a way costs. */
export const wayCost = (way: CrateWay) => (way === "tokens" ? { tokens: BOSS_CRATE_PRICE.tokens, keys: 0 } : BOSS_CRATE_PRICE.withKey);

/** Why a buy couldn't be paid: "You need 3 Babur tokens." / "You need 1 Babur token and 1 crate key." */
export function notEnough(boss: string, way: CrateWay): string {
  const c = wayCost(way);
  const n = (k: number, one: string) => `${k} ${one}${k === 1 ? "" : "s"}`;
  const tokens = n(c.tokens, `${tokenBossName(boss)} token`);
  return `You need ${c.keys ? `${tokens} and ${n(c.keys, "crate key")}` : tokens}.`;
}

/**
 * The boss crates an account holds, unopened, by crate id ("boss-tiger": only those it has some of; bonus ones counted with their crate's,
 * Nov 24), and how many of those are bonus ones (`bonus`: ledger.ts foldBonus).
 */
export async function bossCrateStock(sql: Sql, userId: string): Promise<{ all: Record<string, number>; bonus: Record<string, number> }> {
  return foldBonus(await stockRows(sql, userId, "boss"));
}
/** The boss crates an account holds, unopened, by crate id (bonus ones too). */
export const bossCrateHoldings = async (sql: Sql, userId: string): Promise<Record<string, number>> => (await bossCrateStock(sql, userId)).all;

/**
 * Buys a boss's crate (BOSS_CRATES) one of its two ways, into your inventory (Eric, Nov 2: "Buying a boss crate from shopkeepers adds
 * the crate to your inventory"; until then a buy opened it at once): a `boss_crates` row, unopened, which the Crates tab opens
 * (openBossCrate). One ledger op, one transaction (D1's batch: all of it or none; as the coin shop's buyItem): it applies only if the
 * tokens (and the key) are there, checked in that transaction, and then the crate goes in and they come off, so the price is paid
 * exactly when the crate is given, and the ledger keeps what it cost after the crate is opened. Its key is the app's request id for the
 * buy (`boss-crate:<ledger id>:<request>`): a retry of it buys nothing more and answers the first buy (an older app's buy, with none,
 * is keyed by its new crate). Two buys (two devices) are two, each paid for in full or refused; a count can't go below zero (the
 * table's CHECK, and the guard).
 */
export async function buyBossCrate(
  sql: Sql,
  userId: string,
  crateId: unknown,
  way: unknown,
  now: number,
  admin = false,
  request: string | null = null,
): Promise<{ ok: true; crate: string; locker: LockerState } | { ok: false; message: string }> {
  const crate = typeof crateId === "string" ? bossCrateDef(crateId) : undefined;
  if (!crate) return { ok: false, message: SERVER_LINES.noCrate };
  if (way !== "tokens" && way !== "key") return { ok: false, message: "No such price." };
  const cost = wayCost(way);
  const me = await ledgerAccount(sql, userId);
  const id = randomHex(9);
  const op = me && (request ? keyFor(opKeys.request("boss-crate", request), me) : `boss-crate:${id}`);
  const done = me
    ? await applyOp(sql, me, {
        id: op!,
        reason: `boss crate (${way})`,
        now,
        when: cond(
          "EXISTS (SELECT 1 FROM boss_tokens WHERE user_id = ? AND boss = ? AND n >= ?) AND (? = 0 OR EXISTS (SELECT 1 FROM wallets WHERE user_id = ? AND crate_keys >= ?))",
          userId,
          crate.boss,
          cost.tokens,
          cost.keys,
          userId,
          cost.keys,
        ),
        legs: [
          leg.bossCrateIn(userId, id, crate.id, now),
          ...(cost.tokens ? [leg.tokens(userId, crate.boss, -cost.tokens, id)] : []),
          ...(cost.keys ? [leg.keys(userId, -cost.keys, id)] : []),
        ],
      })
    : "refused";
  // (A retry of a buy made already: the crate it bought.)
  const bought = done === "replay" ? ((await firstLeg(sql, op!))?.asset_id ?? crate.id) : crate.id;
  if (done === "refused") return { ok: false, message: notEnough(crate.boss, way) };
  return { ok: true, crate: bought, locker: await lockerState(sql, userId, admin) };
}

/** Why a boss crate couldn't be opened: "You have no Babur's Boss Crate to open." */
export const noneToOpen = (name: string) => `You have no ${name} to open.`;

/**
 * Opens one of your boss crates (the Crates tab, Nov 2), as a crate opens: the roll is the server's (its own randomness, never a test
 * switch: a boss crate is paid for), from that crate's pool, and the item goes into the locker. One ledger op per crate, one
 * transaction: the oldest crate you hold comes off and the item goes in, both recorded (the crate's row goes, its history stays in the
 * ledger), and when the roll gives a bonus crate, that crate's item (Dec 23: it opens on the spot; `opts.bonus`: locker.ts BonusMode; `opts.rng`, a test's).
 * So a crate opens once, never twice (two devices at once: one item, one crate gone, the other refused), and nobody opens one they
 * haven't got. The open's key is the app's request id for it (`open:<ledger id>:<request>`): a retry of it opens nothing more, rolls
 * nothing more and answers the first open's items. (An older app's open, with none, is keyed by the crate it takes:
 * `open:<its row>`.) Holding ordinary and bonus ones of a crate, the ordinary ones open first (each rolls a bonus: you keep your
 * chance), the bonus ones after (they never roll one).
 */
export async function openBossCrate(
  sql: Sql,
  userId: string,
  crateId: unknown,
  now: number,
  admin = false,
  request: string | null = null,
  opts: OpenOptions = {},
): Promise<({ ok: true; locker: LockerState } & Opening) | { ok: false; message: string }> {
  const crate = typeof crateId === "string" ? bossCrateDef(crateId) : undefined;
  if (!crate) return { ok: false, message: SERVER_LINES.noCrate };
  let me: LedgerAccount | null = request ? await ledgerAccount(sql, userId) : null;
  const keyed = me && request ? keyFor(opKeys.request("open", request), me) : null;
  // An open's items as stored. Every attempt answers this, never its own roll, so every answer to one request is the same.
  const opened = async (op: string | null) => {
    const first = op ? await openedItem(sql, userId, op) : null;
    return first ? { ok: true as const, ...first, locker: await lockerState(sql, userId, admin) } : null;
  };
  // A retry of an open made already (perhaps of your last crate): its item.
  const first = await opened(keyed);
  if (first) return first;
  // The oldest ordinary one you hold, else the oldest bonus one. Another open that took it first or since: the next one, if you hold another.
  const bonusId = bonusAsset(crate.id);
  for (let attempt = 0; attempt < 4; attempt++) {
    const held = await sql.first<{ id: string; crate: string }>(
      "SELECT id, crate FROM boss_crates WHERE user_id = ? AND crate IN (?, ?) ORDER BY crate = ?, bought_at, id LIMIT 1",
      userId,
      crate.id,
      bonusId,
      bonusId,
    );
    me ??= held ? await ledgerAccount(sql, userId) : null;
    if (!held || !me) break;
    const rng = opts.rng ?? openingRng();
    const roll = rollCrate(rng, crate);
    const bonus = held.crate === crate.id ? bonusOf(rng, opts.bonus, admin) : null;
    const item = randomHex(9);
    const etch = etchingOf(rng, opts, roll, item, crate.id);
    const second = bonusOpening(rng, userId, bonus, opts, now);
    const op = keyed ?? `open:${held.id}`;
    const done = await applyOp(sql, me, {
      id: op,
      reason: "boss crate open",
      now,
      when: cond("EXISTS (SELECT 1 FROM boss_crates WHERE id = ? AND user_id = ?)", held.id, userId),
      legs: [
        leg.bossCrateOut(userId, held.id, held.crate),
        leg.item(userId, { ...roll, id: item }, crate.id, now),
        ...second.legs,
      ],
      ...openEtching([{ item, etch }, ...second.etched], now),
    });
    // This open's item, or (the same open sent twice at once) the other one's.
    if (done === "applied" || (done === "replay" && keyed)) return (await opened(op)) ?? { ok: false, message: noneToOpen(crate.name) };
  }
  return { ok: false, message: noneToOpen(crate.name) };
}

/** A whole number from 0 to `max` (BOSS_TOKENS.grantMax for tokens, keysGrantMax for keys), or 0. */
const grantCount = (n: unknown, max: number = BOSS_TOKENS.grantMax) => (typeof n === "number" && Number.isInteger(n) ? Math.max(0, Math.min(max, n)) : 0);

/**
 * An admin's test grant (the Crates tab's admin box; the API checks it's an admin): crate keys (up to BOSS_TOKENS.keysGrantMax, 100,
 * at once: Eric, Nov 9), any boss's tokens, and crates (Nov 25: up to BOSS_TOKENS.cratesGrantMax of one crate, a series crate from
 * `CRATES` or a boss crate from `BOSS_CRATES`), and coins (Dec 22: up to BOSS_TOKENS.coinsGrantMax), to their own account. Never a drop: the window doesn't count it. Keyed by the app's
 * request id (`grant:<ledger id>:<request>`): a retry gives nothing more. (An older app's, with none: a fresh key.)
 */
export async function grantTestItems(
  sql: Sql,
  userId: string,
  body: { keys?: unknown; boss?: unknown; tokens?: unknown; crate?: unknown; crates?: unknown; boost?: unknown; crateBonus?: unknown; coins?: unknown; request?: unknown },
  now = Date.now(),
): Promise<{ ok: true } | { ok: false; message: string }> {
  const keys = grantCount(body.keys, BOSS_TOKENS.keysGrantMax);
  // (The coin boost, Nov 26: Coin Boost Crates, and Crate Bonuses (each LEVEL_CRATE_BONUS.levels level-ups), as a daily quest drops them.)
  const boost = grantCount(body.boost, BOSS_TOKENS.cratesGrantMax);
  const crateBonus = grantCount(body.crateBonus, BOSS_TOKENS.cratesGrantMax) * LEVEL_CRATE_BONUS.levels;
  const tokens = isTokenBoss(body.boss) ? grantCount(body.tokens) : 0;
  const series = typeof body.crate === "string" ? crateDef(body.crate) : undefined;
  const boss = typeof body.crate === "string" ? bossCrateDef(body.crate) : undefined;
  const crates = series || boss ? grantCount(body.crates, BOSS_TOKENS.cratesGrantMax) : 0;
  const coins = grantCount(body.coins, BOSS_TOKENS.coinsGrantMax);
  if (!keys && !tokens && !crates && !boost && !crateBonus && !coins) return { ok: false, message: "Nothing to give." };
  const me = await ledgerAccount(sql, userId);
  if (!me) return { ok: false, message: "Nothing to give." };
  const request = requestId(body.request);
  const id = request ? keyFor(opKeys.request("grant", request), me) : `grant:${randomHex(9)}`;
  await applyOp(sql, me, {
    id,
    reason: "admin grant",
    now,
    legs: [
      ...(keys ? [leg.keys(userId, keys)] : []),
      ...(tokens ? [leg.tokens(userId, body.boss as string, tokens)] : []),
      ...(series && crates ? [leg.seriesCrates(userId, series.id, crates, id)] : []),
      // (A boss crate is a row each: its own id, as a bought one's.)
      ...(boss && crates ? Array.from({ length: crates }, () => leg.bossCrateIn(userId, randomHex(9), boss.id, now)) : []),
      ...(boost ? [leg.boostCrates(userId, boost, id)] : []),
      ...(crateBonus ? [leg.crateBonus(userId, crateBonus, id)] : []),
      ...(coins ? [leg.coins(userId, coins)] : []),
    ],
  });
  return { ok: true };
}

/**
 * Drops are kept this long (the window needs a day; the rest is for a person looking into a question), then go. (Each drop's token
 * stays in the ledger, with its battle: ledger.ts.)
 */
export const DROPS_KEEP_DAYS = 30;
/** The Worker's schedule clears old drops (index.ts). */
export async function purgeTokenDrops(sql: Sql, now: number): Promise<void> {
  await sql.run("DELETE FROM boss_token_drops WHERE at < ?", now - DROPS_KEEP_DAYS * 86_400_000);
}
