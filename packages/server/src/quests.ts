import {
  QUESTS,
  XP,
  dailiesToDeal,
  pickQuests,
  playableBosses,
  questCounts,
  questDef,
  questSeed,
  questWeekStart,
  rollForgeTier,
  xpDayStart,
  questDrop,
  mulberry32,
  type QuestDef,
  type QuestDrop,
  type QuestGame,
  type QuestIcon,
  type QuestPaid,
  type QuestView,
  type QuestsAnswer,
  SERVER_LINES,
} from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import { ACCOUNT_THERE, cond, leg, ledgerAccount, newId as ledgerId, type Cond, type LedgerAccount, type Op } from "./ledger.ts";
import { questDropLegs } from "./coin-boost.ts";
import { readTogether } from "./reads.ts";

/**
 * Quests (Eric, Nov 9; XP phase 3; QUESTS in settings.ts, core's quests.ts; docs/decisions/2026-11-09-quests-*.md). Decided by the
 * server only:
 *
 *   - **Dealt lazily** (no scheduled job): the first read of the XP day (home's GET /api/quests, or a game's XP grant) deals the day's
 *     dailies, and the first of the week the weekly, each drawn from a seed of the account and the day, so a second read at once
 *     draws the same. One claim per day (`quest_days`: its upsert names this attempt's nonce; the deal's rows go in only if it's this
 *     attempt's), so two reads at once deal once. A new day drops the dailies finished before it; unfinished ones carry over, and the
 *     deal tops them up to QUESTS.maxDailies at most. A new week replaces the weekly.
 *   - **Progress** (`quest_progress`, one row per quest per game): written in the same batch as the game's XP (xp.ts grantXp), only
 *     for a counted game (no XP, no progress), only while the quest is unfinished, and for a win quest only if the game's win XP is in
 *     the ledger (its op's first leg: a friends' lobby pays a win once a day per opponent), and for a solo game only if its time XP
 *     is (past the day's solo minutes: no XP, no progress; review of #575, m2). Only the attempt that first counted the game moves
 *     quests (`quest_games`: its claim names the attempt), so a replay (Squads' reward queue, the duel room's retry) after a reroll or
 *     a new day's deal moves nothing, the new quests included (review of #575, m1).
 *   - **Completion** (op `quest:<kind>:<quest id>:<ledger id>`, reason "quest", in that same batch): its guard counts the progress in
 *     the same transaction, so the game that brings it to its target pays it, once; two games at once, two tabs or a replay can't pay
 *     it twice. Its legs (XP, crates of XP.rewardCrate, keys) name the game as their source, so that game's result answers it. A daily's
 *     also carry its drop (Nov 26; coin-boost.ts questDropLegs: a Coin Boost Crate or a Crate Bonus, rolled from the op's key, 4% each).
 *   - **The Item Forger** (Dec 17, scoresheets part 4; QUESTS.forger): a quest of its own (`period` 'once'), dealt to an account that has
 *     never had it, on its quests' read (`forger`: where scoresheets are open to it), keyed by an id made from the account's (`onceId`), so
 *     it's dealt once, ever, however many reads race. It's never dropped by a new day, never rerolled, and shown until the day it was done
 *     ends. Its completion op pays its XP, a Forge (its tier rolled now and stored with it: leg.forgeIn, source "quest") and the Forge
 *     Crate (leg.forgeCrateIn; one per account, ever), all in that one op, so a retried game lands them once.
 *   - **The reroll** (POST /api/quests/reroll; Eric, Nov 10: one per daily, not one per day): each unfinished daily has its own free
 *     reroll a day, swapped for a quest of the pool you don't hold, its progress gone. The replacement keeps the slot and is marked
 *     with the day (`quests.rerolled_day`), so it can't be rerolled again that day; tomorrow it can. The swap goes in only while the
 *     old quest is still there, so two taps or two tabs reroll a quest once. (`quest_days.reroll_day`, the shared reroll's day before
 *     Nov 10, is no longer written.)
 */
export const QUESTS_SCHEMA = [
  // An account's quests: dailies and the weekly, dealt (`assigned_at`: the XP day or week it was dealt), finished (`done_at`).
  // `kind` is the pool's id (QUESTS), `target` kept as dealt. A new table: nothing older reads or writes it.
  `CREATE TABLE IF NOT EXISTS quests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    period TEXT NOT NULL,
    kind TEXT NOT NULL,
    target INTEGER NOT NULL,
    assigned_at INTEGER NOT NULL,
    slot INTEGER NOT NULL,
    done_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS quests_user ON quests (user_id)`,
  // Each game that moved a quest: one row per quest per game (`game`: the XP grant's key), so a replay adds nothing.
  `CREATE TABLE IF NOT EXISTS quest_progress (
    quest_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    game TEXT NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (quest_id, game)
  )`,
  `CREATE INDEX IF NOT EXISTS quest_progress_user ON quest_progress (user_id)`,
  // Each counted game's claim on quests (review of #575, m1): the attempt (a nonce) that first counted it; only that attempt's progress
  // goes in. Rows older than the day before are cleared at the day's deal (retries come within minutes).
  `CREATE TABLE IF NOT EXISTS quest_games (
    user_id TEXT NOT NULL,
    game TEXT NOT NULL,
    attempt TEXT NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (user_id, game)
  )`,
  // Per account: the XP day and week last dealt, and the nonce of the attempt that last claimed one. (`reroll_day`: the day of the
  // shared reroll, before Nov 10; no longer written.)
  `CREATE TABLE IF NOT EXISTS quest_days (
    user_id TEXT PRIMARY KEY,
    day INTEGER NOT NULL,
    week INTEGER NOT NULL,
    reroll_day INTEGER,
    nonce TEXT NOT NULL
  )`,
];

/**
 * Columns added to the quest tables after they shipped (accounts.ts COLUMNS; Nov 10, 2026). `quests.rerolled_day`: the XP day a reroll
 * dealt this quest (it can't be rerolled again that day); NULL: dealt by a day's deal, or before Nov 10.
 */
export const QUESTS_COLUMNS = [{ table: "quests", column: "rerolled_day", type: "INTEGER" }];

const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });
const newId = (bytes = 9) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
/** The server's own randomness for a quest's Forge tier (Dec 17): a crypto seed's stream. */
const forgeRng = () => mulberry32(crypto.getRandomValues(new Uint32Array(1))[0]!);
/** A quest's id: 18 hex characters. */
const QUEST_ID = /^[0-9a-f]{18}$/;

interface QuestRow {
  id: string;
  period: "daily" | "weekly" | "once";
  kind: string;
  target: number;
  assigned_at: number;
  slot: number;
  done_at: number | null;
  rerolled_day: number | null;
  n: number;
  /** The day and week last dealt, as this list was read. */
  day: number | null;
  week: number | null;
}

/** An account's quests with their progress, the dailies (oldest first) then the weekly. */
const rowsOf = (sql: Sql, userId: string) =>
  sql.all<QuestRow>(
    `SELECT q.id, q.period, q.kind, q.target, q.assigned_at, q.slot, q.done_at, q.rerolled_day, (SELECT COUNT(*) FROM quest_progress p WHERE p.quest_id = q.id) AS n, d.day, d.week
     FROM quests q LEFT JOIN quest_days d ON d.user_id = q.user_id WHERE q.user_id = ? ORDER BY q.period = 'weekly', q.period <> 'once', q.assigned_at, q.slot`,
    userId,
  );

/**
 * The Item Forger's id for an account (Dec 17): the first 18 hex characters of a SHA-256 of its kind and the account's id, so every read
 * that deals it names the same row and only one goes in (`ON CONFLICT (id) DO NOTHING`), and it's never dealt again while its row stays.
 */
async function onceId(kind: string, userId: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${kind}:${userId}`)));
  return [...hash.slice(0, 9)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The Item Forger dealt to an account that has never had it (one statement; an account that doesn't exist gets nothing). */
async function dealForger(userId: string, now: number): Promise<Stmt> {
  const def = QUESTS.forger;
  return stmt(
    `INSERT INTO quests (id, user_id, period, kind, target, assigned_at, slot, done_at) SELECT ?, ?, 'once', ?, ?, ?, 0, NULL
     WHERE EXISTS (SELECT 1 FROM users WHERE id = ?) AND NOT EXISTS (SELECT 1 FROM quests WHERE user_id = ? AND kind = ?) ON CONFLICT (id) DO NOTHING`,
    await onceId(def.id, userId),
    userId,
    def.id,
    def.target,
    xpDayStart(now),
    userId,
    userId,
    def.id,
  );
}

/** A quest the list shows: every daily and the weekly; the Item Forger until the XP day it was done on ends (then never again). */
const shown = (q: QuestRow, day: number) => q.period !== "once" || q.done_at === null || q.done_at >= day;

/** One dealt quest's row, if this attempt's claim holds (`ours`). `rerolledDay`: a reroll's replacement, the day it was dealt. */
const insertQuest = (userId: string, period: "daily" | "weekly", def: QuestDef, at: number, slot: number, ours: Cond, id = newId(), rerolledDay: number | null = null): Stmt =>
  stmt(
    `INSERT INTO quests (id, user_id, period, kind, target, assigned_at, slot, done_at, rerolled_day) SELECT ?, ?, ?, ?, ?, ?, ?, NULL, ? WHERE ${ours.sql}`,
    id,
    userId,
    period,
    def.id,
    def.target,
    at,
    slot,
    rerolledDay,
    ...ours.params,
  );

/**
 * The test switch's hold (`quest_days.day` and `week`, written only by setTestQuests with `hold`, which only the test servers' route
 * passes): the list a test set stays as it set it, whatever the day, and nothing is dealt over it. Dec 17: an e2e game began a second
 * before the XP day turned (08:00 UTC) and ended after it; the new day dealt a third daily over the test's two, one time in six "Win a
 * Boss Battle", and the won boss game paid its 300 XP (e2e/xp.spec.ts: +170 expected, +470 shown; CI run 50003687151). A real day, far
 * off, so anything that reads it as a time still can.
 */
const HELD = xpDayStart(Date.UTC(9000, 0, 1, 12));
/**
 * Whether the account's quests are dealt for this XP day and week, or a later one's (or held by the test switch). Later: a game that ended
 * before the day turned can be paid after it, stamped with its own time, once home has dealt the new day. Until Dec 24 that dealt the old
 * day again, and the next read the new one: a quest finished since the turn left the list and another was dealt.
 */
const dealt = (at: { day: number; week: number } | null, day: number, week: number): boolean => !!at && (at.day === HELD || (at.day >= day && at.week >= week));

/**
 * Deals the day's dailies and the week's weekly if not yet (the first read of the XP day or week). Nothing to do for the day's
 * other reads: one read. An account that doesn't exist (deleted) gets nothing. `read`: its day and quests, read just now by the caller.
 * Answers the quests as read after a deal (null: nothing to deal, nothing read).
 */
export async function ensureQuests(sql: Sql, userId: string, now: number, read?: { at: { day: number; week: number } | null; held: QuestRow[] }): Promise<QuestRow[] | null> {
  const day = xpDayStart(now);
  const week = questWeekStart(now);
  let at = read ? read.at : await sql.first<{ day: number; week: number }>("SELECT day, week FROM quest_days WHERE user_id = ?", userId);
  if (dealt(at, day, week)) return null;
  let held = read?.held ?? (await rowsOf(sql, userId));
  // (Two deals at the same moment: the one whose claim finds another day than it read puts nothing in, and reads again, Dec 24. Nothing
  // new to read: the account is gone.)
  for (let tries = 0; tries < 4 && !dealt(at, day, week); tries++) {
    await sql.batch(dealOf(userId, day, week, at, held));
    held = await rowsOf(sql, userId);
    const [q] = held;
    const since = q && q.day !== null && q.week !== null ? { day: q.day, week: q.week } : null;
    if (since?.day === at?.day && since?.week === at?.week) break;
    at = since;
  }
  return held;
}

/** One deal's statements, from the day and week last dealt (`at`) and the quests held, as just read: they go in only if `at` still stands. */
function dealOf(userId: string, day: number, week: number, at: { day: number; week: number } | null, held: readonly QuestRow[]): Stmt[] {
  const nonce = newId();
  const ours = cond("EXISTS (SELECT 1 FROM quest_days WHERE user_id = ? AND nonce = ?)", userId, nonce);
  const out: Stmt[] = [
    // (The claim: this attempt's nonce goes in only while the day and week are the ones it read (none: no row yet); the rest checks it. So
    // never over the test switch's hold either: one set between the read and this batch (a test reads its quests while the app sets
    // them) keeps its row, and nothing of this deal goes in.)
    stmt(
      `INSERT INTO quest_days (user_id, day, week, reroll_day, nonce) SELECT ?, ?, ?, NULL, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?)
       ON CONFLICT (user_id) DO UPDATE SET day = excluded.day, week = excluded.week, nonce = excluded.nonce
       WHERE quest_days.day = ? AND quest_days.week = ?`,
      userId,
      day,
      week,
      nonce,
      userId,
      at?.day ?? null,
      at?.week ?? null,
    ),
  ];
  const drop = (ids: string[]) =>
    ids.length
      ? [
          stmt(`DELETE FROM quest_progress WHERE quest_id IN (SELECT value FROM json_each(?)) AND ${ours.sql}`, JSON.stringify(ids), ...ours.params),
          stmt(`DELETE FROM quests WHERE id IN (SELECT value FROM json_each(?)) AND user_id = ? AND ${ours.sql}`, JSON.stringify(ids), userId, ...ours.params),
        ]
      : [];
  if (!at || at.day !== day) {
    // (Yesterday's finished dailies go, and any of a kind the pool no longer has; the unfinished ones wait, up to QUESTS.maxDailies.)
    const dailies = held.filter((q) => q.period === "daily");
    const waiting = dailies.filter((q) => q.done_at === null && questDef(q.kind) && q.assigned_at < day);
    const gone = dailies.filter((q) => !waiting.includes(q) && q.assigned_at < day);
    out.push(...drop(gone.map((q) => q.id)));
    const kept = dailies.filter((q) => !gone.includes(q));
    const deal = pickQuests(QUESTS.daily, kept.map((q) => q.kind), dailiesToDeal(kept.filter((q) => q.done_at === null).length), `${userId}:${day}`);
    deal.forEach((def, i) => out.push(insertQuest(userId, "daily", def, day, i, ours)));
    out.push(stmt("DELETE FROM quest_games WHERE user_id = ? AND at < ?", userId, day - 86_400_000));
  }
  if (!at || at.week !== week) {
    out.push(...drop(held.filter((q) => q.period === "weekly" && q.assigned_at < week).map((q) => q.id)));
    if (!held.some((q) => q.period === "weekly" && q.assigned_at >= week)) {
      const [def] = pickQuests(QUESTS.weekly, [], 1, `${userId}:${week}:weekly`);
      if (def) out.push(insertQuest(userId, "weekly", def, week, 0, ours));
    }
  }
  return out;
}

/** A quest's picture: a boss quest's is a live boss's portrait, the same one for the quest (from its id). */
function iconOf(def: QuestDef, id: string): QuestIcon {
  if (def.icon.kind !== "boss") return def.icon;
  const live = playableBosses();
  const b = live[questSeed(id) % Math.max(1, live.length)];
  return b ? { kind: "boss", boss: b.name } : { kind: "board", piece: "queen" };
}

/** Whether a quest's free reroll is there today: an unfinished daily that no reroll dealt today. */
const canReroll = (q: QuestRow, day: number) => q.period === "daily" && q.done_at === null && q.n < q.target && q.rerolled_day !== day;

const view = (q: QuestRow, def: QuestDef, day: number): QuestView => ({
  id: q.id,
  period: q.period,
  name: def.name,
  goal: def.goal,
  progress: q.done_at !== null ? q.target : Math.min(q.n, q.target),
  target: q.target,
  icon: iconOf(def, q.id),
  reward: {
    xp: def.xp,
    ...(def.crates ? { crates: def.crates } : {}),
    ...(def.keys ? { keys: def.keys } : {}),
    ...(def.forges ? { forges: def.forges } : {}),
    ...(def.forgeCrates ? { forgeCrates: def.forgeCrates } : {}),
  },
  canReroll: canReroll(q, day),
});

/**
 * GET /api/quests: your quests (dealt first if it's a new day or week; each daily says if its reroll is there today), the resets. `forger`:
 * scoresheets are open to you (TRACKERS.enabled, or an admin while it's off): the Item Forger is dealt if you've never had it (Dec 17).
 */
export async function questsAnswer(sql: Sql, userId: string, now: number, paused = false, forger = false): Promise<QuestsAnswer> {
  const day = xpDayStart(now);
  // (The day's check and the quests in one trip, Nov 10 and Dec 24: the quests are the ones that day's deal left, never older. Read again
  // only after a new day's deal.)
  const reads = readTogether(sql);
  const [at, held] = await Promise.all([reads.first<{ day: number; week: number }>("SELECT day, week FROM quest_days WHERE user_id = ?", userId), rowsOf(reads, userId)]);
  let rows = held;
  const newDay = !dealt(at, day, questWeekStart(now));
  // (The Item Forger, once per account, ever: its row stays when it's done, so this runs only until it's dealt.)
  const deal = forger && !held.some((q) => q.kind === QUESTS.forger.id);
  if (deal) await sql.batch([await dealForger(userId, now)]);
  if (newDay) rows = (await ensureQuests(sql, userId, now, { at, held })) ?? held;
  else if (deal) rows = await rowsOf(sql, userId);
  return {
    quests: rows.flatMap((q) => {
      const def = questDef(q.kind);
      // (The Item Forger's row only while it's open to you, the review of #1444: scoresheets switched off hide it; its count may go on.)
      return def && shown(q, day) && (q.period !== "once" || forger) ? [view(q, def, day)] : [];
    }),
    day,
    dailyResetAt: day + 86_400_000,
    weeklyResetAt: questWeekStart(now) + 7 * 86_400_000,
    now,
    ...(paused ? { paused: true } : {}),
  };
}

/** The refusal of a reroll that can't be made. */
export const NO_REROLL = SERVER_LINES.noSwap;

/**
 * POST /api/quests/reroll {quest}: a daily's free reroll today (QUESTS.rerollsPerDaily), on an unfinished daily that no reroll dealt
 * today: a quest of the pool you don't hold takes its slot (its progress gone), marked with the day. The other daily keeps its own.
 * One batch (one transaction): the replacement goes in only while the old quest is still there and still rerollable, then the old
 * one goes; so two taps or two tabs reroll it once (the second finds it gone), and the claim is the replacement's row.
 */
export async function rerollQuest(sql: Sql, userId: string, questId: unknown, now: number): Promise<{ ok: true } | { ok: false; message: string }> {
  if (typeof questId !== "string" || !QUEST_ID.test(questId)) return { ok: false, message: NO_REROLL };
  const rows = (await ensureQuests(sql, userId, now)) ?? (await rowsOf(sql, userId));
  const day = xpDayStart(now);
  const q = rows.find((r) => r.id === questId);
  if (!q || !canReroll(q, day)) return { ok: false, message: NO_REROLL };
  const [def] = pickQuests(QUESTS.daily, rows.map((r) => r.kind), 1, `${userId}:${day}:reroll:${q.id}`);
  if (!def) return { ok: false, message: NO_REROLL };
  const id = newId();
  // (And only while you don't hold its kind: two dailies rerolled at once read the same quests and could both deal the same kind,
  // and one game would then pay both. The second batch sees the first's row and goes in empty: a refusal. Review of #603.)
  const old = cond(
    "EXISTS (SELECT 1 FROM quests WHERE id = ? AND user_id = ? AND period = 'daily' AND done_at IS NULL AND (rerolled_day IS NULL OR rerolled_day <> ?)) AND NOT EXISTS (SELECT 1 FROM quests WHERE user_id = ? AND kind = ?)",
    questId,
    userId,
    day,
    userId,
    def.id,
  );
  const ours = cond("EXISTS (SELECT 1 FROM quests WHERE id = ? AND user_id = ?)", id, userId);
  await sql.batch([
    insertQuest(userId, "daily", def, q.assigned_at, q.slot, old, id, day),
    stmt(`DELETE FROM quest_progress WHERE quest_id = ? AND ${ours.sql}`, questId, ...ours.params),
    stmt(`DELETE FROM quests WHERE id = ? AND user_id = ? AND ${ours.sql}`, questId, userId, ...ours.params),
  ]);
  const won = await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM quests WHERE id = ? AND user_id = ?", id, userId);
  return won?.n ? { ok: true } : { ok: false, message: NO_REROLL };
}

/** A quest's completion op's key: once per quest, its kind in it (so a result can name it without the quest's row). */
export const questOpId = (kind: string, questId: string, account: string) => `quest:${kind}:${questId}:${account}`;

/**
 * A quest's pay: its XP, crates and keys, and a daily's drop (Nov 26: rolled from the op's key, so every attempt at the game builds the
 * same op; the weekly rolls none).
 */
const questLegs = (me: LedgerAccount, def: QuestDef, daily: boolean, id: string, source: string) => [
  leg.xp(me.user, def.xp, source),
  ...(def.crates ? [leg.seriesCrates(me.user, XP.rewardCrate, def.crates, source)] : []),
  ...(def.keys ? [leg.keys(me.user, def.keys, source)] : []),
  ...(daily ? questDropLegs(me.user, id, source) : []),
];

/**
 * A counted game's quest statements, for its XP grant's batch (xp.ts grantXp; after its ops: a win quest waits for the win op's first
 * leg `winOp`, a solo game's progress for its time op's `timeOp` or its win op's): this attempt's claim on the game (`quest_games`; a replay's claim
 * doesn't go in, so its progress doesn't either), progress for each unfinished quest it moves, then each one's completion op (applied
 * only if its guard counts the target). Deals the day's quests first if it's the day's first read.
 */
export async function questStatements(
  sql: Sql,
  me: LedgerAccount,
  game: { key: string; now: number; quest: QuestGame; winOp: string; timeOp?: string; back?: boolean },
  opStatements: (op: Op) => Stmt[],
): Promise<Stmt[]> {
  // (A held game paid back (`back`) moves only the quests that were on the list when it was played.)
  const rows = ((await ensureQuests(sql, me.user, game.now)) ?? (await rowsOf(sql, me.user))).filter((q) => q.done_at === null && (!game.back || q.assigned_at <= game.now));
  const attempt = newId();
  const out: Stmt[] = [
    stmt(`INSERT INTO quest_games (user_id, game, attempt, at) SELECT ?, ?, ?, ? WHERE ${ACCOUNT_THERE} ON CONFLICT (user_id, game) DO NOTHING`, me.user, game.key, attempt, game.now, me.user),
  ];
  const ops: Op[] = [];
  for (const q of rows) {
    const def = questDef(q.kind);
    if (!def || !questCounts(def.counts, game.quest)) continue;
    const winOnly = def.counts === "win" || def.counts === "bossWin";
    out.push(
      stmt(
        `INSERT INTO quest_progress (quest_id, user_id, game, at) SELECT ?, ?, ?, ?
         WHERE EXISTS (SELECT 1 FROM quests WHERE id = ? AND user_id = ? AND done_at IS NULL)
         AND EXISTS (SELECT 1 FROM quest_games WHERE user_id = ? AND game = ? AND attempt = ?)${winOnly ? " AND EXISTS (SELECT 1 FROM ledger WHERE op_id = ? AND leg = 0)" : ""}${game.timeOp ? " AND (EXISTS (SELECT 1 FROM ledger WHERE op_id = ? AND leg = 0) OR EXISTS (SELECT 1 FROM ledger WHERE op_id = ? AND leg = 0))" : ""}
         ON CONFLICT (quest_id, game) DO NOTHING`,
        q.id,
        me.user,
        game.key,
        game.now,
        q.id,
        me.user,
        me.user,
        game.key,
        attempt,
        ...(winOnly ? [game.winOp] : []),
        // (A solo game counts while it earned XP: its time or its win, Nov 9 delta review m-a: a won game past the minutes cap counts.)
        ...(game.timeOp ? [game.timeOp, game.winOp] : []),
      ),
    );
    const id = questOpId(def.id, q.id, me.account);
    // (The Item Forger's Forge Crate, Dec 17: one per account, ever (the table's key), so its op goes in only while there's none.)
    const crate = def.forgeCrates ? cond(" AND NOT EXISTS (SELECT 1 FROM forge_crates WHERE user_id = ?)", me.user) : cond("");
    ops.push({
      id,
      reason: "quest",
      now: game.now,
      when: cond(
        `EXISTS (SELECT 1 FROM quests WHERE id = ? AND done_at IS NULL) AND (SELECT COUNT(*) FROM quest_progress WHERE quest_id = ?) >= ?${crate.sql}`,
        q.id,
        q.id,
        q.target,
        ...crate.params,
      ),
      legs: [
        ...questLegs(me, def, q.period === "daily", id, game.key),
        // (The Item Forger's, Dec 17: a Forge, its tier rolled now by the server and stored with the op (an attempt that doesn't apply
        // writes nothing: the answer is what's stored), and the Forge Crate. Each forge its own row; never tradeable.)
        ...Array.from({ length: def.forges ?? 0 }, () => leg.forgeIn(me.user, ledgerId(9), rollForgeTier(forgeRng()), "quest", game.now)),
        ...(def.forgeCrates ? [leg.forgeCrateIn(me.user, game.now)] : []),
      ],
      also: (o) => [stmt(`UPDATE quests SET done_at = ? WHERE id = ? AND ${o.sql}`, game.now, q.id, ...o.params)],
    });
  }
  return [...out, ...ops.flatMap(opStatements)];
}

/** A held game as the quests count it: when it ended, and what they read of it. */
export interface HeldQuestGame {
  key: string;
  at: number;
  quest: QuestGame;
}

/**
 * The quests of the days an account's games were held (held-pay.ts, once each game's XP is in): each such day's dailies and each week's
 * weekly dealt again from their seeds, and those its games finish, as ops. A quest that counts any game counts every game of its day or
 * week, those paid as they were played too; the others count the held ones. One of a kind already paid that day or week pays nothing
 * more, in the same statement, and one still on the list for that day or week is done with it. Not dealt again: a reroll, or what an
 * unfinished quest carried over changed about a later day's deal (docs/decisions/2026-12-31-held-games.md).
 */
export async function heldQuestOps(sql: Sql, me: LedgerAccount, games: readonly HeldQuestGame[]): Promise<Op[]> {
  if (!games.length) return [];
  const windows = (of: (t: number) => number, length: number, daily: boolean, deal: (from: number) => QuestDef[]) =>
    [...new Set(games.map((g) => of(g.at)))].sort((a, b) => a - b).flatMap((from) => deal(from).map((def) => ({ from, to: from + length, daily, def })));
  const all = [
    ...windows(xpDayStart, 86_400_000, true, (d) => pickQuests(QUESTS.daily, [], QUESTS.dailyPerDay, `${me.user}:${d}`)),
    ...windows(questWeekStart, 7 * 86_400_000, false, (w) => pickQuests(QUESTS.weekly, [], 1, `${me.user}:${w}:weekly`)),
  ];
  // (The games XP counted in those days and weeks: a solo one by its counted minutes, as questCounts asks.)
  const paid = await sql.all<{ op_id: string; reason: string; at: number }>(
    `SELECT op_id, reason, created_at AS at FROM ledger WHERE account = ? AND reason IN ('xp', 'xp-win') AND leg = 0 AND created_at >= ? AND created_at < ?
     AND (reason = 'xp-win' OR source_id <> 'solo' OR delta >= ?)`,
    me.account,
    Math.min(...all.map((q) => q.from)),
    Math.max(...all.map((q) => q.to)),
    QUESTS.soloMinMinutes * XP.perMinute,
  );
  const has = new Set(paid.map((p) => p.op_id));
  return all.flatMap(({ from, to, daily, def }) => {
    const mine = games.filter((g) => g.at >= from && g.at < to);
    const winOnly = def.counts === "win" || def.counts === "bossWin";
    const n =
      def.counts === "any"
        ? paid.filter((p) => p.reason === "xp" && p.at >= from && p.at < to).length
        : mine.filter((g) => questCounts(def.counts, g.quest) && (has.has(`xpwin:${g.key}:${me.account}`) || (!winOnly && has.has(`xp:${g.key}:${me.account}`)))).length;
    if (n < def.target) return [];
    const now = Math.max(...mine.map((g) => g.at));
    const id = questOpId(def.id, `held-${from}`, me.account);
    return [
      {
        id,
        reason: "quest",
        now,
        when: cond("NOT EXISTS (SELECT 1 FROM ledger WHERE account = ? AND reason = 'quest' AND op_id LIKE ? AND created_at >= ? AND created_at < ?)", me.account, `quest:${def.id}:%`, from, to),
        legs: questLegs(me, def, daily, id, `held:${from}`),
        also: (o: Cond) => [stmt(`UPDATE quests SET done_at = ? WHERE user_id = ? AND kind = ? AND done_at IS NULL AND assigned_at >= ? AND assigned_at < ? AND ${o.sql}`, now, me.user, def.id, from, to, ...o.params)],
      } satisfies Op,
    ];
  });
}

/**
 * The quests a game completed, as the ledger has them (their XP legs name the game; every leg of those ops is read, the Item Forger's
 * Forge and Forge Crate too, Dec 17): a replay answers the same.
 */
export async function questsPaidBy(sql: Sql, me: LedgerAccount, game: string): Promise<QuestPaid[]> {
  const rows = await sql.all<{ op_id: string; asset_kind: string; n: number }>(
    `SELECT op_id, asset_kind, SUM(delta) AS n FROM ledger WHERE account = ?1 AND reason = 'quest'
     AND op_id IN (SELECT op_id FROM ledger WHERE account = ?1 AND source_id = ?2 AND reason = 'quest') GROUP BY op_id, asset_kind ORDER BY op_id`,
    me.account,
    game,
  );
  const paid = new Map<string, QuestPaid>();
  for (const r of rows) {
    const kind = r.op_id.split(":")[1] ?? "";
    const p = paid.get(r.op_id) ?? { quest: kind, name: questDef(kind)?.name ?? "Quest", xp: 0, crates: 0, keys: 0 };
    if (r.asset_kind === "xp") p.xp += r.n;
    else if (r.asset_kind === "series_crate") p.crates += r.n;
    else if (r.asset_kind === "keys") p.keys += r.n;
    // (A daily's drop, Nov 26.)
    else if (r.asset_kind === "boost_crate") p.boost = (p.boost ?? 0) + r.n;
    else if (r.asset_kind === "crate_bonus") p.crateBonus = (p.crateBonus ?? 0) + r.n;
    // (The Item Forger's, Dec 17.)
    else if (r.asset_kind === "forge") p.forges = (p.forges ?? 0) + r.n;
    else if (r.asset_kind === "forge_crate") p.forgeCrates = (p.forgeCrates ?? 0) + r.n;
    paid.set(r.op_id, p);
  }
  return [...paid.values()];
}

/** The test switch's drops (`?quests=warm-up:2:boost`): what a dealt quest's completion rolls. None unless asked. */
const TEST_DROPS: Record<string, QuestDrop> = { none: null, boost: "boost", bonus: "bonus" };
/** The most quest ids the test switch draws for one asked drop (4% a draw takes about 25; none in this many: the odds are off). */
const TEST_DRAWS = 10_000;

/**
 * The test switch `?quests=<kind>[:<progress>[:<drop>]],…` (POST /api/quests/test; test servers only): your quests replaced by these
 * (dailies as listed, then a weekly; `item-forger` the Item Forger, Dec 17: not listed, it's held as done), with that much progress,
 * every reroll unused. `drop` (none | boost | bonus; none unless asked,
 * Nov 26, the review of #966's B1): what finishing it rolls (core's questDrop, from its completion op's key, which holds the account's
 * ledger id): the quest's id is drawn until its key gives that, so a test's drop is never chance. Only a daily rolls; a weekly's id is
 * drawn the same (a key that would give it as a daily's). Answers false for an unknown kind or drop, a drop the odds never give, or
 * `item-forger` on an account that already has the Forge Crate. `hold` (the route's, Dec 17: HELD above): the list stays as set whatever
 * the day, so a test's game that ends after the XP day turns isn't dealt another quest. Without it the next day deals as for anyone.
 */
export async function setTestQuests(sql: Sql, userId: string, list: unknown, now: number, hold = false): Promise<boolean> {
  if (!Array.isArray(list) || list.length > 6) return false;
  const want = list.map((x) => {
    const o = (x ?? {}) as { kind?: unknown; progress?: unknown; drop?: unknown };
    const def = typeof o.kind === "string" ? questDef(o.kind) : null;
    const progress = typeof o.progress === "number" && Number.isInteger(o.progress) && o.progress >= 0 ? o.progress : 0;
    const drop = o.drop === undefined ? "none" : typeof o.drop === "string" && Object.hasOwn(TEST_DROPS, o.drop) ? o.drop : null;
    return def && drop ? { def, progress: Math.min(progress, def.target - 1), drop: TEST_DROPS[drop] ?? null } : null;
  });
  if (want.some((w) => !w)) return false;
  const me = await ledgerAccount(sql, userId);
  if (!me) return false;
  // (The Item Forger listed on an account that already has its Forge Crate: refused, the review of #1444, so no row is held at 5 of 5 with
  // its pay never coming: the crate is one per account, ever.)
  if (want.some((w) => w!.def === QUESTS.forger) && (await sql.first("SELECT 1 AS x FROM forge_crates WHERE user_id = ?", userId))) return false;
  const ids: string[] = [];
  for (const w of want) {
    let id = newId();
    for (let n = 1; questDrop(questOpId(w!.def.id, id, me.account)) !== w!.drop; n++) {
      if (n >= TEST_DRAWS) return false;
      id = newId();
    }
    ids.push(id);
  }
  const day = xpDayStart(now);
  const week = questWeekStart(now);
  const nonce = newId();
  const ours = cond("EXISTS (SELECT 1 FROM quest_days WHERE user_id = ? AND nonce = ?)", userId, nonce);
  const out: Stmt[] = [
    ...questDeletes(userId),
    stmt("INSERT INTO quest_days (user_id, day, week, reroll_day, nonce) SELECT ?, ?, ?, NULL, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?)", userId, hold ? HELD : day, hold ? HELD : week, nonce, userId),
  ];
  want.forEach((w, i) => {
    const weekly = QUESTS.weekly.includes(w!.def);
    const once = w!.def === QUESTS.forger;
    const id = ids[i]!;
    out.push(
      stmt(
        `INSERT INTO quests (id, user_id, period, kind, target, assigned_at, slot, done_at) SELECT ?, ?, ?, ?, ?, ?, ?, NULL WHERE ${ours.sql}`,
        id,
        userId,
        once ? "once" : weekly ? "weekly" : "daily",
        w!.def.id,
        w!.def.target,
        weekly ? week : day,
        i,
        ...ours.params,
      ),
    );
    for (let n = 0; n < w!.progress; n++) out.push(stmt(`INSERT INTO quest_progress (quest_id, user_id, game, at) SELECT ?, ?, ?, ? WHERE ${ours.sql}`, id, userId, `test:${n}`, now, ...ours.params));
  });
  // (The Item Forger not listed, Dec 17: held as done long ago, so it's neither shown nor dealt and a test's list is all you see.)
  if (!want.some((w) => w!.def === QUESTS.forger)) {
    out.push(stmt(`INSERT INTO quests (id, user_id, period, kind, target, assigned_at, slot, done_at) SELECT ?, ?, 'once', ?, ?, 0, 0, 0 WHERE ${ours.sql}`, newId(), userId, QUESTS.forger.id, QUESTS.forger.target, ...ours.params));
  }
  await sql.batch(out);
  return true;
}

/** An account's quest rows, gone (deleting the account). */
export const questDeletes = (userId: string): Stmt[] => ["quest_progress", "quests", "quest_days", "quest_games"].map((t) => stmt(`DELETE FROM ${t} WHERE user_id = ?`, userId));

/**
 * The account's part of "Download my data": its quests (each one's kind, when dealt and finished, the day a reroll dealt it, its
 * progress) and the days last dealt (and the shared reroll's day from before Nov 10).
 */
export const questsDownload = async (sql: Sql, userId: string) => ({
  quests: await sql.all(
    `SELECT q.period, q.kind, q.target, q.assigned_at, q.done_at, q.rerolled_day, (SELECT COUNT(*) FROM quest_progress p WHERE p.quest_id = q.id) AS progress
     FROM quests q WHERE q.user_id = ? ORDER BY q.assigned_at, q.slot`,
    userId,
  ),
  days: await sql.first("SELECT day, week, reroll_day FROM quest_days WHERE user_id = ?", userId),
  games: await sql.all("SELECT game, at FROM quest_games WHERE user_id = ? ORDER BY at", userId),
});
