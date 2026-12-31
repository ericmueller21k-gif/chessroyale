import { CRATE_SLOT, ITEM_SLOTS, TRACKERS, isEtchTier, itemDef, type EtchCounts, type EtchTier, type ItemSlot, type WornEtching } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import type { Cond } from "./ledger.ts";
import { ON_HOLD } from "./fairplay-schema.ts";

/**
 * Scoresheets' stored data (Dec 17; docs/areas/scoresheets.md; the rules: core scoresheets.ts). Only types come from accounts.ts: it
 * imports this file's schema while it loads.
 *
 *   - `etchings`: one row an etching on a copy (items.id): which etching (core ETCHINGS' id), its slot (0 the crate's, the item's own and
 *     never replaced; 1 and 2 forged, a forged Transcendent in 1), its tier, and its counts folded from games older than TRACKERS.voidDays.
 *     It stays with the copy wherever the copy goes (a trade moves the copy's owner, never its id), and goes when the copy is deleted.
 *   - `etching_games`: each counted game's counts for each etching it added to, by game and by the player who played it, for
 *     TRACKERS.voidDays: a count shown is the etching's folded counts plus these. Any ban takes back the banned player's rows (on
 *     whatever copy they're on now, `voidEtchings`); older rows are folded into their etching and deleted (`foldEtchings`, the schedule).
 *   - `forges`: each Forge got (bought from the walrus, later a quest's): its tier, rolled and stored with the buy; unused, it's a balance
 *     (the ledger's `forge` kind, written only by ledger.ts's legs); used, kept with the copy and the etching it made. Never tradeable.
 *   - `items.no_trade` (a copy never tradeable: the Forge Crate's, part 4) and `items.forged_at` (when a forge was last used on it).
 *   - `forge_crates` (part 4): the Item Forger quest's Forge Crate, one per account, ever (the key): got (`granted_at`), its "Quest complete!"
 *     pop-up closed (`seen_at`), opened (`opened_at`, to `item_id`, a copy of `def`). Unopened, it's a balance (the ledger's `forge_crate`).
 */
export const SCORESHEETS_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS etchings (
    id TEXT PRIMARY KEY,
    item_id TEXT NOT NULL,
    etching TEXT NOT NULL,
    slot INTEGER NOT NULL CHECK (slot IN (0, 1, 2)),
    tier TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    moves INTEGER NOT NULL DEFAULT 0,
    checks INTEGER NOT NULL DEFAULT 0,
    made_at INTEGER NOT NULL,
    UNIQUE (item_id, slot)
  )`,
  `CREATE TABLE IF NOT EXISTS etching_games (
    etching_id TEXT NOT NULL,
    game TEXT NOT NULL,
    user_id TEXT NOT NULL,
    at INTEGER NOT NULL,
    count INTEGER NOT NULL,
    moves INTEGER NOT NULL,
    checks INTEGER NOT NULL,
    PRIMARY KEY (etching_id, game)
  )`,
  `CREATE INDEX IF NOT EXISTS etching_games_user ON etching_games (user_id, at)`,
  `CREATE INDEX IF NOT EXISTS etching_games_at ON etching_games (at, etching_id)`,
  `CREATE TABLE IF NOT EXISTS forges (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    tier TEXT NOT NULL,
    source TEXT NOT NULL,
    got_at INTEGER NOT NULL,
    used_at INTEGER,
    item_id TEXT,
    etching_id TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS forges_user ON forges (user_id, used_at)`,
  // The Item Forger quest's Forge Crate (Dec 17, part 4): one per account, ever. A new table: nothing older reads or writes it.
  `CREATE TABLE IF NOT EXISTS forge_crates (
    user_id TEXT PRIMARY KEY,
    granted_at INTEGER NOT NULL,
    seen_at INTEGER,
    opened_at INTEGER,
    item_id TEXT,
    def TEXT
  )`,
];

/** Columns added to the locker's items: never tradeable (1, or NULL), and when a forge was last used on the copy (NULL: never). */
export const SCORESHEETS_COLUMNS = [
  { table: "items", column: "no_trade", type: "INTEGER" },
  { table: "items", column: "forged_at", type: "INTEGER" },
];

const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });
const DAY = 86_400_000;

/** Whether scoresheets are open to an account: TRACKERS.enabled, or an admin while it's off (Eric tries it on the live site first). */
export const trackersOpen = (admin: boolean): boolean => TRACKERS.enabled || admin;

/** One etching on a copy, as the app shows it: its counts are the folded ones plus every game still listed. */
export interface EtchingView {
  id: string;
  etching: string;
  tier: EtchTier;
  slot: number;
  count: number;
  moves: number;
  checks: number;
  madeAt: number;
}

/** The counts shown: the folded ones and every listed game's. */
const COUNTED = `e.count + COALESCE((SELECT SUM(g.count) FROM etching_games g WHERE g.etching_id = e.id), 0) AS count,
  e.moves + COALESCE((SELECT SUM(g.moves) FROM etching_games g WHERE g.etching_id = e.id), 0) AS moves,
  e.checks + COALESCE((SELECT SUM(g.checks) FROM etching_games g WHERE g.etching_id = e.id), 0) AS checks`;
type EtchRow = { id: string; item_id: string; etching: string; tier: string; slot: number; count: number; moves: number; checks: number; made_at: number };
const view = (r: EtchRow): EtchingView => ({
  id: r.id,
  etching: r.etching,
  tier: isEtchTier(r.tier) ? r.tier : "silver",
  slot: r.slot,
  count: r.count,
  moves: r.moves,
  checks: r.checks,
  madeAt: r.made_at,
});
const byItem = (rows: EtchRow[]): Record<string, EtchingView[]> => {
  const out: Record<string, EtchingView[]> = {};
  for (const r of rows) (out[r.item_id] ??= []).push(view(r));
  for (const list of Object.values(out)) list.sort((a, b) => a.slot - b.slot);
  return out;
};

/** Every etching on an account's copies, by copy (only copies that have one), slots in order. One read. */
export async function etchingsOf(sql: Sql, userId: string): Promise<Record<string, EtchingView[]>> {
  return byItem(
    await sql.all<EtchRow>(`SELECT e.id, e.item_id, e.etching, e.tier, e.slot, e.made_at, ${COUNTED} FROM etchings e JOIN items i ON i.id = e.item_id WHERE i.user_id = ?`, userId),
  );
}

/** The etchings on some copies, whoever holds them (a trade's view, a worn look's), by copy. One read. */
export async function etchingsOn(sql: Sql, itemIds: readonly string[]): Promise<Record<string, EtchingView[]>> {
  if (!itemIds.length) return {};
  return byItem(
    await sql.all<EtchRow>(`SELECT e.id, e.item_id, e.etching, e.tier, e.slot, e.made_at, ${COUNTED} FROM etchings e WHERE e.item_id IN (SELECT value FROM json_each(?))`, JSON.stringify(itemIds)),
  );
}

/** What a 1 v 1 sends of a player's worn etchings (its DuelPlayerView's two optional fields): the crates' own, and the forged ones. */
export type WornInGame = { etchings?: WornEtching[]; forged?: WornEtching[] };

/**
 * The etchings on the copies a player wears (part 3, Dec 17: a 1 v 1's pop and tap view; the forged ones since Dec 30), in the locker's slot
 * order, from what the locker read (`equipped`: slot → copy; `etchings`: by copy, only where scoresheets are open to the account). A field
 * with none is left out.
 */
export function wornInGame(equipped: Partial<Record<ItemSlot, string>>, etchings: Record<string, readonly EtchingView[]> | undefined): WornInGame {
  const on = ITEM_SLOTS.flatMap((slot) => (etchings?.[equipped[slot] ?? ""] ?? []).map((e) => ({ own: e.slot === CRATE_SLOT, worn: { slot, etching: e.etching, tier: e.tier, count: e.count, moves: e.moves, checks: e.checks } })));
  const of = (own: boolean): WornEtching[] => on.filter((e) => e.own === own).map((e) => e.worn);
  const [crate, forged] = [of(true), of(false)];
  return { ...(crate.length ? { etchings: crate } : {}), ...(forged.length ? { forged } : {}) };
}

/**
 * The worn etchings of several players at once (the queue's and the Weekly Cup's pairing, part 3), by player: only players with any. One
 * read. The caller asks only where scoresheets are open (TRACKERS.enabled).
 */
export async function wornEtchingsOf(sql: Sql, userIds: readonly string[]): Promise<Map<string, WornInGame>> {
  const out = new Map<string, WornInGame>();
  if (!userIds.length) return out;
  const rows = await sql.all<EtchRow & { user_id: string; worn: string; def: string }>(
    `SELECT w.user_id, w.slot AS worn, i.def, e.id, e.item_id, e.etching, e.tier, e.slot, e.made_at, ${COUNTED}
     FROM equipped_items w JOIN items i ON i.id = w.item_id AND i.user_id = w.user_id JOIN etchings e ON e.item_id = i.id
     WHERE w.user_id IN (SELECT value FROM json_each(?))`,
    JSON.stringify(userIds),
  );
  const by = new Map<string, { equipped: Partial<Record<ItemSlot, string>>; rows: EtchRow[] }>();
  for (const r of rows) {
    // (A copy worn in a slot that isn't its own is never shown worn: the locker's rule, looksOf.)
    if (itemDef(r.def)?.slot !== r.worn) continue;
    const p = by.get(r.user_id) ?? { equipped: {}, rows: [] };
    p.equipped[r.worn as ItemSlot] = r.item_id;
    p.rows.push(r);
    by.set(r.user_id, p);
  }
  for (const [uid, p] of by) out.set(uid, wornInGame(p.equipped, byItem(p.rows)));
  return out;
}

/** A Forge in your inventory, unused. */
export interface ForgeView {
  id: string;
  tier: EtchTier;
  gotAt: number;
}

/** An account's unused forges, oldest first. */
export async function forgesOf(sql: Sql, userId: string): Promise<ForgeView[]> {
  const rows = await sql.all<{ id: string; tier: string; got_at: number }>("SELECT id, tier, got_at FROM forges WHERE user_id = ? AND used_at IS NULL ORDER BY got_at, id", userId);
  return rows.filter((r) => isEtchTier(r.tier)).map((r) => ({ id: r.id, tier: r.tier as EtchTier, gotAt: r.got_at }));
}

/**
 * An etching's row, for a caller's own op (`ours`: the op's own guard, so it goes in only with it). The crate's (slot 0) with an opening's
 * item; a forged one with a forge's use.
 */
export function etchingInsert(e: { id: string; item: string; etching: string; slot: number; tier: EtchTier; now: number }, ours: Cond): Stmt {
  return stmt(
    `INSERT INTO etchings (id, item_id, etching, slot, tier, count, moves, checks, made_at) SELECT ?, ?, ?, ?, ?, 0, 0, 0, ? WHERE ${ours.sql}`,
    e.id,
    e.item,
    e.etching,
    e.slot,
    e.tier,
    e.now,
    ...ours.params,
  );
}

/** Etchings replaced by a forge, for its op: gone, counts and all (their listed games first). */
export function etchingsRemoved(ids: readonly string[], item: string, ours: Cond): Stmt[] {
  if (!ids.length) return [];
  const list = JSON.stringify(ids);
  return [
    stmt(`DELETE FROM etching_games WHERE etching_id IN (SELECT id FROM etchings WHERE item_id = ? AND id IN (SELECT value FROM json_each(?))) AND ${ours.sql}`, item, list, ...ours.params),
    stmt(`DELETE FROM etchings WHERE item_id = ? AND slot <> 0 AND id IN (SELECT value FROM json_each(?)) AND ${ours.sql}`, item, list, ...ours.params),
  ];
}

/**
 * A game's counts for one player, for the batch that writes the game's result (`guard`: the result's own write, so the counts go in only
 * with it): a row per etching on a copy they wear now and own that the game added to (`counts`: core gameEtchings', by etching id). Keyed
 * by the etching and the game (`game`: the match's own key), so a result written twice counts once. One statement, whatever is worn.
 * Nothing for a banned player. While a player's earnings are on hold (Dec 31, in place of the director's Dec 17 call that a lock counts as
 * anyone), the counts are kept with the etchings they were for (the second statement) and added when the hold ends: held-pay.ts.
 */
export function countStatements(userId: string, game: string, at: number, counts: Record<string, EtchCounts>, guard?: Cond): Stmt[] {
  const add = Object.fromEntries(Object.entries(counts).map(([k, c]) => [k, [c.count, c.moves, c.checks]]));
  if (!Object.keys(add).length) return [];
  const worn = "FROM equipped_items w JOIN items i ON i.id = w.item_id AND i.user_id = w.user_id JOIN etchings e ON e.item_id = i.id JOIN json_each(?) j ON j.key = e.etching";
  return [
    stmt(
      `INSERT INTO etching_games (etching_id, game, user_id, at, count, moves, checks)
       SELECT e.id, ?, ?, ?, json_extract(j.value, '$[0]'), json_extract(j.value, '$[1]'), json_extract(j.value, '$[2]')
       ${worn}
       WHERE w.user_id = ? AND (${guard?.sql ?? "1"}) AND NOT ${ON_HOLD("w.user_id")}
         AND NOT EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id = w.user_id AND c.status = 'banned')
       ON CONFLICT (etching_id, game) DO NOTHING`,
      game,
      userId,
      at,
      JSON.stringify(add),
      userId,
      ...(guard?.params ?? []),
    ),
    stmt(
      `INSERT INTO held_games (user_id, kind, key, at, facts) SELECT w.user_id, 'etch', ?, ?, json_group_object(e.id, json(j.value))
       ${worn}
       WHERE w.user_id = ? AND (${guard?.sql ?? "1"}) AND ${ON_HOLD("w.user_id")} GROUP BY w.user_id
       ON CONFLICT (user_id, kind, key) DO NOTHING`,
      game,
      at,
      JSON.stringify(add),
      userId,
      ...(guard?.params ?? []),
    ),
  ];
}

/** What one game added to an etching (`plus`), and what's been added since (`later`: a game that ended after it), so its total then is known. */
export interface EtchAdded {
  plus: EtchCounts;
  later: EtchCounts;
}
/**
 * What a player's online game (its code) added to each etching, by etching id (Dec 30, the end page): the last with that code since `since`,
 * from the player's own listed rows (someone else's code answers nothing, as an unknown one). A lobby's key starts with its code, a 1 v 1's
 * with "1v1:" and its code.
 */
export async function etchingsAdded(sql: Sql, userId: string, code: string, since: number): Promise<Record<string, EtchAdded>> {
  if (!/^[A-Z2-9]{5}$/.test(code)) return {};
  type R = { etching_id: string; game: string; later_count: number; later_moves: number; later_checks: number } & EtchCounts;
  const rows = await sql.all<R>(
    `SELECT g.etching_id, g.game, g.count, g.moves, g.checks,
       COALESCE(SUM(l.count), 0) AS later_count, COALESCE(SUM(l.moves), 0) AS later_moves, COALESCE(SUM(l.checks), 0) AS later_checks
     FROM etching_games g LEFT JOIN etching_games l ON l.etching_id = g.etching_id AND l.at > g.at
     WHERE g.user_id = ? AND g.at > ? AND (substr(g.game, 1, 6) = ? OR substr(g.game, 1, 10) = ?)
     GROUP BY g.etching_id, g.game ORDER BY g.at DESC`,
    userId,
    since,
    `${code}:`,
    `1v1:${code}-`,
  );
  return Object.fromEntries(
    rows
      .filter((r) => r.game === rows[0]!.game)
      .map((r) => [r.etching_id, { plus: { count: r.count, moves: r.moves, checks: r.checks }, later: { count: r.later_count, moves: r.later_moves, checks: r.later_checks } }]),
  );
}

/** A held game's counts (countStatements' second statement: `counts` by etching), added to those etchings that are still there. */
export const heldCounts = (userId: string, game: string, at: number, counts: string): Stmt =>
  stmt(
    `INSERT INTO etching_games (etching_id, game, user_id, at, count, moves, checks)
     SELECT e.id, ?, ?, ?, json_extract(j.value, '$[0]'), json_extract(j.value, '$[1]'), json_extract(j.value, '$[2]') FROM json_each(?) j JOIN etchings e ON e.id = j.key
     WHERE NOT ${ON_HOLD("?")} ON CONFLICT (etching_id, game) DO NOTHING`,
    game,
    userId,
    at,
    counts,
    userId,
  );

/**
 * Any ban (a person's, evasion's: the director's call, the review of #1441, L3) takes back what the banned player's games added (the
 * proposal: "A game fair play later voids takes its counts back off"): every listed game of theirs (TRACKERS.voidDays), on whichever copy
 * it's on now. Statements for the ban's own batch; a second ban decision takes nothing more.
 */
export const voidEtchings = (userId: string): Stmt[] => [stmt("DELETE FROM etching_games WHERE user_id = ?", userId)];

/**
 * The schedule's fold (every 15 minutes): games listed longer than TRACKERS.voidDays go into their etchings' counts and leave the list,
 * up to `limit` etchings a run. One batch, so a count shown never changes as it's folded.
 */
export async function foldEtchings(sql: Sql, now: number, limit = 500): Promise<void> {
  const cut = now - TRACKERS.voidDays * DAY;
  const some = "SELECT DISTINCT etching_id FROM etching_games WHERE at < ?1 ORDER BY etching_id LIMIT ?2";
  const old = (col: string) => `COALESCE((SELECT SUM(g.${col}) FROM etching_games g WHERE g.etching_id = etchings.id AND g.at < ?1), 0)`;
  await sql.batch([
    stmt(`UPDATE etchings SET count = count + ${old("count")}, moves = moves + ${old("moves")}, checks = checks + ${old("checks")} WHERE id IN (${some})`, cut, limit),
    stmt(`DELETE FROM etching_games WHERE at < ?1 AND etching_id IN (${some})`, cut, limit),
  ]);
}

/** The Forge Crate as the app hears of it (the locker's `scoresheets.crate`): waiting to be opened, or opened; its pop-up still due. */
export interface ForgeCrateView {
  status: "ready" | "opened";
  /** The Item Forger's "Quest complete!" pop-up is due (not closed yet). */
  notice: boolean;
  /** The copy it gave (an `items` id), once opened. */
  item?: string;
}

/** An account's Forge Crate, or null: it has none (the Item Forger isn't done). */
export async function forgeCrateOf(sql: Sql, userId: string): Promise<ForgeCrateView | null> {
  const r = await sql.first<{ seen_at: number | null; opened_at: number | null; item_id: string | null }>("SELECT seen_at, opened_at, item_id FROM forge_crates WHERE user_id = ?", userId);
  return r ? { status: r.opened_at === null ? "ready" : "opened", notice: r.seen_at === null, ...(r.item_id ? { item: r.item_id } : {}) } : null;
}

/**
 * An account's part of "Download my data" (Dec 17): the etchings on its copies (counts as shown), its forges (got and used), and the
 * counts its own games added, by game, while they're listed; its Forge Crate (part 4).
 */
export async function scoresheetsDownload(sql: Sql, userId: string): Promise<unknown> {
  const etchings = await etchingsOf(sql, userId);
  return {
    etchings: Object.entries(etchings).flatMap(([item, list]) => list.map((e) => ({ item, etching: e.etching, tier: e.tier, slot: e.slot, count: e.count, moves: e.moves, checks: e.checks, made_at: e.madeAt }))),
    forges: await sql.all("SELECT tier, source, got_at, used_at, item_id FROM forges WHERE user_id = ? ORDER BY got_at", userId),
    games: await sql.all("SELECT g.at, e.etching, g.count, g.moves, g.checks FROM etching_games g LEFT JOIN etchings e ON e.id = g.etching_id WHERE g.user_id = ? ORDER BY g.at", userId),
    forgeCrate: await sql.first("SELECT granted_at, seen_at, opened_at, item_id, def FROM forge_crates WHERE user_id = ?", userId),
  };
}

/**
 * Deleting an account (account-data.ts, before the ledger's erase deletes its items and forges): the etchings on its copies go with
 * them, and the counts its games added to copies others hold now stay on those copies, naming nobody (`keptAs`: the shared deleted id).
 */
export function scoresheetsErase(userId: string, keptAs: string): Stmt[] {
  return [
    stmt("DELETE FROM etching_games WHERE etching_id IN (SELECT e.id FROM etchings e JOIN items i ON i.id = e.item_id WHERE i.user_id = ?)", userId),
    stmt("DELETE FROM etchings WHERE item_id IN (SELECT id FROM items WHERE user_id = ?)", userId),
    stmt("UPDATE etching_games SET user_id = ? WHERE user_id = ?", keptAs, userId),
  ];
}
