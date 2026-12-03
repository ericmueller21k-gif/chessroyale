import { SOLO_PAY, XP, bossCrateDef, isPickableBossCrate, levelOf, levelReward, type LevelsWaiting, type QuestPaid, type XpRewards } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { applyOp, cond, foldBonus, keyFor, leg, ledgerAccount, opKeys, opStatements, type LedgerAccount, type Op } from "./ledger.ts";

/**
 * XP phase 2's rewards (Eric, Nov 9: "go with phase two"; the approved design's sections 2 and 4; XP in settings.ts;
 * docs/decisions/2026-11-09-xp-phase2-*.md). Decided by the server only, at a counted game's XP grant (xp.ts grantXp), and granted
 * through the ledger, each once:
 *
 *   - **The daily reward** (op `daily:<XP day's start>:<ledger id>`, reason "daily"): your first counted game of the XP day with
 *     XP.dailyMinMoves of your own moves: XP.dailyBonus XP and XP.dailyCrates crates of XP.rewardCrate. One op a day: a second game,
 *     a retry or two rooms at once pay it once. Its legs' source is the game that paid it, so that game's result answers it; and a
 *     game pays at most one (its guard), even granted again on another XP day (the delta review's N1, Nov 25). A new account's first
 *     daily reward also pays XP.firstDailyKeys crate keys (Dec 3; op `dailykey:<ledger id>`, reason "daily-key": firstDailyKeyOp).
 *   - **Level rewards** (op `lvl:<level>:<ledger id>`, reason "level"): every XP.levelRewardEvery-th level reached, XP.levelCrates
 *     crates and XP.levelKeys keys, every XP.bossCrateEvery-th also a boss crate to pick (the wallet's `boss_picks`). Paid at a counted
 *     game for every paying level up to your level now that isn't paid yet (at most XP.levelsPerGame a game, and since Dec 3 at most
 *     SOLO_PAY.waitingPerGame beyond those the game reached itself: payLevels), so a level reached in a game on one device's word
 *     (SOLO_PAY), before phase 2, through a guest's merge or a test switch, or while rewards were paused, is paid by the next counted games; never
 *     twice (one op per level), never a level a guest merged into the account was paid already (Nov 10), and never one the levels of
 *     1,000 XP paid already (Nov 20: `level:<old level>:<ledger id>` ops, mapped onto today's levels by paidLevels).
 *   - **The Crate Bonus** (Nov 26; LEVEL_CRATE_BONUS, a daily quest's drop: coin-boost.ts): while it has level-ups left, a paying level's
 *     crates come twice (op `lvlbonus:<level>:<ledger id>`, reason "crate-bonus", beside the level's own; keys stay as they are).
 *   - **The boss crate pick** (op `pick:<ledger id>:<request>`): one pick spent, the chosen live boss's crate into your boss crates
 *     (unopened, opened as any boss crate: no tokens, no key).
 *   - **Old crates** (the wallet's `crates`, Squads' placements' before Nov 9): turned into crates of XP.rewardCrate as the locker is
 *     read (`seriesFromWallet`), so every crate you hold has a series.
 */

const newId = (bytes = 9) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** The daily reward's op key: one a day per account. */
export const dailyOpId = (day: number, account: string) => `daily:${day}:${account}`;
/**
 * A level's reward op key: one per level per account. `lvl:` since levels became 500 XP (Nov 20): the ledger's `level:<n>` ops are
 * levels of 1,000 XP (OLD_LEVELS), a different numbering, read by paidLevels.
 */
export const levelOpId = (level: number, account: string) => `lvl:${level}:${account}`;

/**
 * The numbering of the `level:<n>` ops (Nov 9 to Nov 20): 1,000 XP a level, each level from 2 a crate (two until Nov 18) and a key,
 * every 10th also a boss crate pick. Fixed: they're history.
 */
const OLD_LEVELS = { prefix: "level", bossCrateEvery: 10 } as const;

/**
 * The daily reward's op (its legs' source: the game paying it). Its guard: no daily reward of this account names this game already, so
 * a game pays at most one, whatever day it's granted on: a grant tried again after the XP day rolled over (a ranked room's retry, a
 * Squads reward written again) finds the first day's and pays nothing (the delta review's N1, Nov 25). The ledger_reason index serves it.
 */
export function dailyOp(me: LedgerAccount, day: number, game: string, now: number): Op {
  return {
    id: dailyOpId(day, me.account),
    reason: "daily",
    now,
    when: cond("NOT EXISTS (SELECT 1 FROM ledger WHERE account = ? AND reason = 'daily' AND source_id = ?)", me.account, game),
    legs: [
      ...(XP.dailyBonus ? [leg.xp(me.user, XP.dailyBonus, game)] : []),
      ...(XP.dailyCrates ? [leg.seriesCrates(me.user, XP.rewardCrate, XP.dailyCrates, game)] : []),
    ],
  };
}

/** The first daily reward's keys' op key (Dec 3): once per account, ever. */
export const firstDailyKeyOpId = (account: string) => `dailykey:${account}`;

/**
 * A new account's first daily reward's crate keys (Dec 3, the economy review: "The first reward should open"; XP.firstDailyKeys), as an
 * op of its own, in the same batch right after the daily op (xp.ts grantXp). It applies only if this game's daily crate went in and it's
 * the only daily crate the account has ever had, so an account whose daily rewards began before Dec 3 gets none, and once per account
 * (its key names only the account). Its reason is "daily-key" (a count of daily rewards by their ops stays true) and its legs' source the
 * game, so the game's reward card shows the key with the daily crate (gameRewards' `dailyKeys`). Null: no keys set, or no daily crates to
 * go with them.
 */
export function firstDailyKeyOp(me: LedgerAccount, game: string, now: number): Op | null {
  if (!XP.firstDailyKeys || !XP.dailyCrates) return null;
  const crates = "FROM ledger WHERE account = ? AND reason = 'daily' AND asset_kind = 'series_crate'";
  return {
    id: firstDailyKeyOpId(me.account),
    reason: "daily-key",
    now,
    when: cond(`EXISTS (SELECT 1 ${crates} AND source_id = ?) AND (SELECT COUNT(*) ${crates}) = 1`, me.account, game, me.account),
    legs: [leg.keys(me.user, XP.firstDailyKeys, game)],
  };
}

/**
 * One level's reward op (its legs' source: the game paying it): what it owes (`r`: owedLevels'; the settings' whole reward by
 * default). Null: nothing to give at that level.
 */
export function levelOp(me: LedgerAccount, level: number, game: string, now: number, r: { crates: number; keys: number; bossPicks: number } = levelReward(level)): Op | null {
  const legs = [
    ...(r.crates ? [leg.seriesCrates(me.user, XP.rewardCrate, r.crates, game)] : []),
    ...(r.keys ? [leg.keys(me.user, r.keys, game)] : []),
    ...(r.bossPicks ? [leg.bossPicks(me.user, r.bossPicks, game)] : []),
  ];
  return legs.length ? { id: levelOpId(level, me.account), reason: "level", now, legs } : null;
}

/**
 * The level rewards an account has had, in SQL (`?1`: its ledger id): its own level ops, and those of every guest that signed in to it
 * (its merge's legs name the guest's ledger id: `merge:<ledger id>:…`, ledger.ts mergeMoves). The guest's XP joins the account, so
 * the levels that XP reached were paid already: the outside review of Nov 10 (a merge had them paid again). One row an op: whether it
 * paid a boss crate pick.
 */
const PAID_LEVELS_FROM = `FROM ledger WHERE reason = 'level' AND account IN (
  SELECT ?1 UNION SELECT substr(op_id, 7, instr(substr(op_id, 7), ':') - 1) FROM ledger WHERE account = ?1 AND reason = 'merge')
  GROUP BY op_id`;
const PAID_LEVELS = `SELECT op_id, MAX(asset_kind = 'boss_pick') AS pick ${PAID_LEVELS_FROM}`;
/** The same, with whether the game `?2` paid each (its legs' source): what a replay of that game's grant paid already. */
const PAID_LEVELS_BY = `SELECT op_id, MAX(asset_kind = 'boss_pick') AS pick, MAX(source_id = ?2) AS mine ${PAID_LEVELS_FROM}`;

/** What's paid of today's levels: `done`, levels whose op is in (all of it paid); `rewards`, `picks`: their crates and key, their pick. */
export interface PaidLevels {
  done: Set<number>;
  rewards: Set<number>;
  picks: Set<number>;
}

/**
 * Today's levels paid, from the level ops in the ledger (Nov 20; docs/decisions/2026-11-20-levels-500.md). A `lvl:<n>` op is level n,
 * all of it. An old `level:<k>` op (levels of 1,000 XP) paid the (k-1)th crate and key, and on every 10th old level the (k/10)th boss
 * crate pick: they count as today's (k-1)th crate and key (level (k-1) × XP.levelRewardEvery: old 2, 3, 4 are today's 2, 4, 6) and
 * today's (k/10)th pick (old 10 is today's 20). The nth reward is the nth reward: an account is never paid more crates, keys or picks
 * than one that earned the same XP in today's levels from the start, and never misses one.
 */
export function paidLevels(rows: readonly { op_id: string; pick: number | boolean | null }[]): PaidLevels {
  const paid: PaidLevels = { done: new Set(), rewards: new Set(), picks: new Set() };
  for (const r of rows) {
    const [prefix, n] = r.op_id.split(":");
    const level = Number(n);
    if (!Number.isInteger(level) || level < 2) continue;
    if (prefix === OLD_LEVELS.prefix) {
      paid.rewards.add((level - 1) * XP.levelRewardEvery);
      if (r.pick) paid.picks.add((level / OLD_LEVELS.bossCrateEvery) * XP.bossCrateEvery);
    } else paid.done.add(level);
  }
  return paid;
}

/** What a level still owes, given what's paid (paidLevels): its crates and keys, its pick, or nothing. */
export function levelOwed(level: number, paid: PaidLevels): { crates: number; keys: number; bossPicks: number } {
  const r = levelReward(level);
  if (paid.done.has(level)) return { crates: 0, keys: 0, bossPicks: 0 };
  const rewards = !paid.rewards.has(level);
  return { crates: rewards ? r.crates : 0, keys: rewards ? r.keys : 0, bossPicks: paid.picks.has(level) ? 0 : r.bossPicks };
}

/** A level owed, with what it owes. */
export interface LevelOwed {
  level: number;
  crates: number;
  keys: number;
  bossPicks: number;
}

/**
 * The levels owed, from what's paid (paidLevels): every level from above `from` to `to` that pays something not paid yet, with what it
 * owes, lowest first, at most `limit`.
 */
export function owedOf(paid: PaidLevels, to: number, limit = Infinity, from = 1): LevelOwed[] {
  const owed: LevelOwed[] = [];
  for (let l = Math.max(2, from + 1); l <= to && owed.length < limit; l++) {
    const o = levelOwed(l, paid);
    if (o.crates || o.keys || o.bossPicks) owed.push({ level: l, ...o });
  }
  return owed;
}

/**
 * The levels owed: every level from 2 to `level` that pays something not paid yet (by this account, or a guest merged into it, in
 * today's levels or the old ones: PAID_LEVELS, paidLevels), with what it owes, lowest first, at most XP.levelsPerGame. One read.
 */
export async function owedLevels(sql: Sql, me: LedgerAccount, level: number): Promise<LevelOwed[]> {
  if (level < 2) return [];
  return owedOf(paidLevels(await sql.all<{ op_id: string; pick: number }>(PAID_LEVELS, me.account)), level, XP.levelsPerGame);
}

/**
 * The levels from above `from` up to `to` that owe something (SOLO_PAY.levelsWait, Dec 3: the levels a game reached whose pay rests on
 * one device's word, left owed), with what they owe together, and (`games`, when more than one) how many games that earn coins paying
 * every level owed up to `to` can take: each pays at least SOLO_PAY.waitingPerGame of them, lowest first (payLevels), and these are the
 * highest (the review of #1204, N1). One read; none when `to` isn't above `from`. Undefined: none owe anything.
 */
export async function waitingLevels(sql: Sql, me: LedgerAccount, from: number, to: number): Promise<LevelsWaiting | undefined> {
  if (to <= from || to < 2) return undefined;
  const paid = paidLevels(await sql.all<{ op_id: string; pick: number }>(PAID_LEVELS, me.account));
  const mine = owedOf(paid, to, Infinity, from);
  if (!mine.length) return undefined;
  const w: LevelsWaiting = { levels: mine.map((o) => o.level), crates: 0, keys: 0, bossPicks: 0 };
  for (const o of mine) {
    w.crates += o.crates;
    w.keys += o.keys;
    w.bossPicks += o.bossPicks;
  }
  const games = Math.ceil(owedOf(paid, to).length / Math.max(1, SOLO_PAY.waitingPerGame));
  return games > 1 ? { ...w, games } : w;
}

/** The Crate Bonus's op for a level (Nov 26): one a level per account. */
export const levelBonusOpId = (level: number, account: string) => `lvlbonus:${level}:${account}`;

/**
 * The Crate Bonus on a paying level (Nov 26; LEVEL_CRATE_BONUS; coin-boost.ts): its crates again (`crates`, the level's own; keys stay
 * as they are) and one of the bonus's level-ups off. Its guard: a level-up left, and the level's own op there (it goes in the same batch,
 * just before). Its legs name the game, so its result answers it ("+2 Winter Crates (Crate bonus)").
 */
export function levelBonusOp(me: LedgerAccount, level: number, crates: number, game: string, now: number): Op {
  return {
    id: levelBonusOpId(level, me.account),
    reason: "crate-bonus",
    now,
    when: cond("EXISTS (SELECT 1 FROM wallets WHERE user_id = ? AND crate_bonus >= 1) AND EXISTS (SELECT 1 FROM ledger WHERE op_id = ? AND leg = 0)", me.user, levelOpId(level, me.account)),
    legs: [leg.seriesCrates(me.user, XP.rewardCrate, crates, game), leg.crateBonus(me.user, -1, game)],
  };
}

/**
 * Pays the levels owed at your XP now (one batch, each level once: a race or a retry pays nothing more): those the game reached itself
 * (above `xpBefore`'s level) and SOLO_PAY.waitingPerGame of those owed from before it, lowest first; at most XP.levelsPerGame, less
 * those this game paid already (a replay of its grant pays nothing more). So levels a game on one device's word left waiting (SOLO_PAY)
 * are paid a few a game, at least that many by every game that earns coins (the review of #1204, S2). With the Crate Bonus (Nov 26), as
 * many of the levels paid that pay crates as it has level-ups left, lowest first, get theirs twice (levelBonusOp, right after each
 * level's op): its count is read only when a level here pays crates, so a game reaching none costs no read. A level-up the bonus's guard
 * refuses (another game used it meanwhile) pays its own crates as usual.
 */
export async function payLevels(sql: Sql, me: LedgerAccount, xpBefore: number, xpNow: number, game: string, now: number): Promise<void> {
  const to = levelOf(xpNow);
  if (to < 2) return;
  const rows = await sql.all<{ op_id: string; pick: number; mine: number | null }>(PAID_LEVELS_BY, me.account, game);
  const paid = paidLevels(rows);
  const from = Math.min(levelOf(Math.max(0, xpBefore)), to);
  const own = owedOf(paid, to, Infinity, from);
  const limit = Math.min(XP.levelsPerGame, own.length + SOLO_PAY.waitingPerGame) - rows.filter((r) => r.mine).length;
  if (limit <= 0) return;
  const reached = own.slice(0, limit);
  const owed = [...owedOf(paid, from, limit - reached.length), ...reached];
  let bonus = owed.some((o) => o.crates > 0) ? ((await sql.first<{ n: number | null }>("SELECT crate_bonus AS n FROM wallets WHERE user_id = ?", me.user))?.n ?? 0) : 0;
  const ops: Op[] = [];
  for (const o of owed) {
    const op = levelOp(me, o.level, game, now, o);
    if (!op) continue;
    ops.push(op);
    if (o.crates > 0 && bonus > 0) {
      ops.push(levelBonusOp(me, o.level, o.crates, game, now));
      bonus--;
    }
  }
  if (ops.length) await sql.batch(ops.flatMap((op) => opStatements(me, op, newId())));
}

/**
 * What a game paid beside its XP (the result screen's rewards): the daily reward and the levels whose legs name this game as their
 * source, and the quests it completed (`quests`: quests.ts questsPaidBy, read by the caller). A replay of the game's grant answers
 * the same. Undefined: nothing.
 */
export async function gameRewards(sql: Sql, me: LedgerAccount, game: string, quests: readonly QuestPaid[] = []): Promise<XpRewards | undefined> {
  const rows = await sql.all<{ op_id: string; reason: string; asset_kind: string; n: number }>(
    "SELECT op_id, reason, asset_kind, SUM(delta) AS n FROM ledger WHERE account = ? AND source_id = ? AND reason IN ('daily', 'daily-key', 'level', 'crate-bonus') GROUP BY op_id, reason, asset_kind",
    me.account,
    game,
  );
  if (!rows.length && !quests.length) return undefined;
  const r: XpRewards = { crate: XP.rewardCrate, daily: 0, crates: 0, keys: 0, bossPicks: 0, levels: [], ...(quests.length ? { quests: [...quests] } : {}) };
  const levels = new Set<number>();
  for (const row of rows) {
    if (row.reason === "daily") {
      if (row.asset_kind === "series_crate") r.daily += row.n;
      continue;
    }
    // (A new account's first daily's key, Dec 3: firstDailyKeyOp.)
    if (row.reason === "daily-key") {
      if (row.asset_kind === "keys") r.dailyKeys = (r.dailyKeys ?? 0) + row.n;
      continue;
    }
    const level = Number(row.op_id.split(":")[1]);
    if (Number.isInteger(level)) levels.add(level);
    // (The Crate Bonus's crates, Nov 26: among the level's, and counted apart for the card's "(Crate bonus)"; its level-up off isn't shown.)
    if (row.reason === "crate-bonus") {
      if (row.asset_kind === "series_crate") {
        r.crates += row.n;
        r.doubled = (r.doubled ?? 0) + row.n;
      }
      continue;
    }
    if (row.asset_kind === "series_crate") r.crates += row.n;
    else if (row.asset_kind === "keys") r.keys += row.n;
    else if (row.asset_kind === "boss_pick") r.bossPicks += row.n;
  }
  r.levels = [...levels].sort((a, b) => a - b);
  return r.daily || r.crates || r.keys || r.bossPicks || r.quests ? r : undefined;
}

/**
 * Your series crates, by crate id (only those you hold some of), your boss crates to pick, and (Nov 26, coin-boost.ts) your Coin Boost
 * Crates, the boost's minutes left and the Crate Bonus's level-ups left: the wallet's, in the same read.
 */
export async function seriesHoldings(
  sql: Sql,
  userId: string,
): Promise<{ seriesCrates: Record<string, number>; seriesBonus: Record<string, number>; bossPicks: number; boostCrates: number; boostMinutes: number; crateBonus: number }> {
  const [rows, wallet] = await Promise.all([
    sql.all<{ crate: string; n: number }>("SELECT crate, n FROM series_crates WHERE user_id = ? AND n > 0 ORDER BY crate", userId),
    sql.first<{ boss_picks: number | null; boost_crates: number | null; boost_minutes: number | null; crate_bonus: number | null }>(
      "SELECT boss_picks, boost_crates, boost_minutes, crate_bonus FROM wallets WHERE user_id = ?",
      userId,
    ),
  ]);
  // (Bonus crates, Nov 24: counted with their crate's, and how many of them are bonus ones: ledger.ts foldBonus.)
  const { all, bonus } = foldBonus(Object.fromEntries(rows.map((r) => [r.crate, r.n])));
  return {
    seriesCrates: all,
    seriesBonus: bonus,
    bossPicks: wallet?.boss_picks ?? 0,
    boostCrates: wallet?.boost_crates ?? 0,
    boostMinutes: wallet?.boost_minutes ?? 0,
    crateBonus: wallet?.crate_bonus ?? 0,
  };
}

/**
 * Old crates (the wallet's `crates`: Squads' placements before Nov 9, and a guest's merged in) into crates of XP.rewardCrate, as the
 * locker is read: one op of a leg out of the wallet's count and a leg into the series, guarded by the count still being there (two
 * reads at once: one of them moves them). Nothing to do for almost everyone: one read.
 */
export async function seriesFromWallet(sql: Sql, userId: string, now: number): Promise<void> {
  const n = (await sql.first<{ crates: number | null }>("SELECT crates FROM wallets WHERE user_id = ?", userId))?.crates ?? 0;
  if (!(n > 0)) return;
  const me = await ledgerAccount(sql, userId);
  if (!me) return;
  await applyOp(sql, me, {
    id: `crates-to-series:${me.account}:${newId()}`,
    reason: "crates to series",
    now,
    when: cond("EXISTS (SELECT 1 FROM wallets WHERE user_id = ? AND crates >= ?)", userId, n),
    legs: [leg.crates(userId, -n), leg.seriesCrates(userId, XP.rewardCrate, n)],
  });
}

/**
 * Picks a level's boss crate (POST /api/locker/pick {crate, request}): one of your picks spent, that live boss's crate into your boss
 * crates, unopened. One op, keyed by the app's id for the pick (`pick:<ledger id>:<request>`: a retry picks once); refused without a
 * pick. Answers the crate it put in (a retry: the first pick's).
 */
export async function pickBossCrate(
  sql: Sql,
  userId: string,
  crateId: unknown,
  request: string | null,
  now: number,
): Promise<{ ok: true; crate: string } | { ok: false; message: string }> {
  if (!isPickableBossCrate(crateId)) return { ok: false, message: "No such crate." };
  const crate = bossCrateDef(crateId as string)!;
  const me = await ledgerAccount(sql, userId);
  if (!me) return { ok: false, message: NO_PICK };
  const op = request ? keyFor(opKeys.request("pick", request), me) : `pick:${me.account}:${newId()}`;
  const row = newId();
  const done = await applyOp(sql, me, {
    id: op,
    reason: "boss crate pick",
    now,
    when: cond("EXISTS (SELECT 1 FROM wallets WHERE user_id = ? AND boss_picks >= 1)", userId),
    legs: [leg.bossPicks(userId, -1, row), leg.bossCrateIn(userId, row, crate.id, now)],
  });
  if (done === "refused") return { ok: false, message: NO_PICK };
  // (A retry: the crate the first attempt picked, its second leg's.)
  const picked = done === "replay" ? ((await sql.first<{ asset_id: string }>("SELECT asset_id FROM ledger WHERE op_id = ? AND leg = 1", op))?.asset_id ?? crate.id) : crate.id;
  return { ok: true, crate: picked };
}

/** The refusal of a pick with none to make. */
export const NO_PICK = "You have no boss crate to choose.";

