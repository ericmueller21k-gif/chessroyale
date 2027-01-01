import {
  CLAUS_CRATE,
  CRATE_SLOT,
  ITEM_SLOTS,
  TUTORIAL,
  forgeBlock,
  adminCopies,
  adminCopyDef,
  crateDef,
  isAdminCopy,
  itemDef,
  mulberry32,
  neverTradeable,
  rollBonus,
  rollCrate,
  rollCrateEtching,
  type ChampionWorn,
  type CrateDef,
  type CrateRoll,
  type EtchTier,
  type ForgeBlock,
  type ItemInstance,
  type ItemLook,
  type LockerCopy,
  type ItemSlot,
  type WornSlot,
  type Rng,
  SERVER_LINES,
} from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { WORN_CHAMPION, championWorn } from "./champions-schema.ts";
import { CLAUS_OP, orElse, profileOps, stockRows, wearRows } from "./reads.ts";
import { bossCrateStock, tokenHoldings } from "./boss-tokens.ts";
import { coinsGivenAt } from "./testers.ts";
import { welcomeState, type WelcomeState } from "./welcome.ts";
import { chestState } from "./welcome-chest.ts";
import { tutorialCratesOpened, type TutorialCrateOpened } from "./tutorial-crate.ts";
import { ACCOUNT_THERE, applyOp, bonusAsset, cond, deleteItems, firstLeg, giftAsset, keyFor, leg, ledgerAccount, opKeys, type Cond, type Leg } from "./ledger.ts";
import { etchingInsert, etchingsOf, forgeCrateOf, forgesOf, trackersOpen, type EtchingView, type ForgeCrateView, type ForgeView } from "./scoresheets-store.ts";
import { seriesFromWallet, seriesHoldings } from "./rewards.ts";

/**
 * The locker: crate items a player owns (each with its own color, blemish and seed) and what's equipped in each
 * slot. Crates are opened here, on the server, so nobody can make themselves a Pearl crown.
 */
export const LOCKER_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    def TEXT NOT NULL,
    color TEXT NOT NULL,
    blemish REAL NOT NULL,
    seed INTEGER NOT NULL,
    crate TEXT NOT NULL,
    fischer INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS items_user ON items (user_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS equipped_items (
    user_id TEXT NOT NULL,
    slot TEXT NOT NULL,
    item_id TEXT NOT NULL,
    PRIMARY KEY (user_id, slot)
  )`,
];

/** Columns added after the tables first shipped (accounts.ts COLUMNS: each added once, if the table lacks it). */
export const LOCKER_COLUMNS = [{ table: "items", column: "color2", type: "TEXT" }];

/**
 * Who's an admin (admin.ts, isAdmin, with the Worker's ADMIN_EMAILS). An admin's locker has one of every item: admin
 * copies (core/admin-copies.ts), never stored, which only wearing takes. Everywhere else the default is nobody.
 */
export type AdminCheck = (user: { email: string | null }) => boolean;
export const NO_ADMINS: AdminCheck = () => false;

export interface LockerState {
  /** Your copies; each that never trades has `noTrade` (core LockerCopy). */
  items: LockerCopy[];
  /** The copy worn in each slot (worn slots only: a crate board on your boards is the shop's `board`, accounts.ts). */
  equipped: Partial<Record<WornSlot, string>>;
  /** What you wear, ready to show (and to send to a lobby). */
  look: ItemLook;
  /** Series crates you hold, all series together (Nov 9: each takes a key to open; `seriesCrates` has them by crate). */
  crates: number;
  /** Series crates you hold, by crate id ("winter-1": only those you have some of; Nov 9, XP phase 2): rewards.ts. */
  seriesCrates: Record<string, number>;
  /** Crate keys you have (a series crate takes one to open, and a boss crate bought with a key; stored since Nov 2, 2026). */
  keys: number;
  /** Boss crates to pick (Nov 9: every XP.bossCrateEvery-th level's (20th since Nov 20)): rewards.ts pickBossCrate. */
  bossPicks: number;
  /** Coin Boost Crates you hold, unopened (Nov 26: a daily quest's drop; opened free: coin-boost.ts openBoostCrate). */
  boostCrates: number;
  /** The coin boost's minutes of play left (an opened crate's COIN_BOOST.minutes; boosted games use them). */
  boostMinutes: number;
  /** The Crate Bonus's paying level-ups left (a daily's drop: LEVEL_CRATE_BONUS; each gives its crates twice: rewards.ts payLevels). */
  crateBonus: number;
  /** Boss tokens you have, by boss (only those you have some of): boss-tokens.ts. */
  tokens: Record<string, number>;
  /** Boss crates you bought and haven't opened, by crate id ("boss-tiger": only those you have some of; Nov 2): boss-tokens.ts. */
  bossCrates: Record<string, number>;
  /**
   * How many of the crates above (`seriesCrates`, `bossCrates`) are bonus ones, by crate id (Nov 24: an opening's bonus; only those you
   * have some of). Each opens as any crate, after the ordinary ones of its kind, and never rolls a bonus itself.
   */
  bonusCrates: Record<string, number>;
  /** The HunChess Welcome Crate (Nov 6): earned or not, opened or not, its one-time notice, the finished games so far (welcome.ts). */
  welcome: WelcomeState;
  /** The Welcome Chest (Dec 23; welcome-chest.ts), only while it's earned and unopened, where the tutorials are open to the account. */
  chest?: "ready" | "opened";
  /** The tutorials' free crates opened so far (Dec 27; tutorial-crate.ts), where the tutorials are open to the account. */
  tutorialCrates?: TutorialCrateOpened[];
  /**
   * Scoresheets (Dec 17; scoresheets-store.ts), only where they're open to the account (TRACKERS.enabled, or an admin while it's off):
   * the etchings on its copies, by copy (only copies with one), and its unused forges. `blocks` (Dec 17, the Forge's item picker): why
   * each of its stored copies can't take a forge (core forgeBlock), only those that can't; an admin copy is never listed (it's "admin").
   * `crate` (part 4): the Item Forger quest's Forge Crate, once it's yours (waiting to be opened, or opened; its pop-up still due).
   */
  scoresheets?: { etchings: Record<string, EtchingView[]>; forges: ForgeView[]; blocks: Record<string, ForgeBlock>; crate?: ForgeCrateView };
}

/** A player's locker. `admin`: theirs is an admin's, so it has an admin copy of every item they don't own. */
export async function lockerState(sql: Sql, userId: string, admin = false, before?: Promise<unknown>, ahead = false): Promise<LockerState> {
  // Two waves of reads, each at once (Nov 10: every D1 read is a round trip, about 40 ms from a Worker, and home waits on this):
  // the items, what's worn and the old crates' move (with `before`, a write the holdings must see: the profile's Welcome Crate);
  // then the holdings. (`ahead`, the profile's: the holdings are asked for with the first wave, and used if nothing is written in between:
  // reads.ts readTogether, Dec 21.)
  if (ahead) stockRows(sql, userId, "series").catch(() => undefined);
  const [stored, wear] = await Promise.all([
    // (Its crate and the top spin, Dec 17: only for the Forge's picker's `blocks` below and, with no_trade, its `noTrade` mark (Dec 18);
    // not answered with the items.)
    sql.all<LockerCopy & { crate?: string; fischer?: number; no_trade?: number | null; given?: number | null }>(
      `SELECT id, def, color, color2, blemish, seed, crate, fischer, no_trade, MAX(created_at, COALESCE(got_at, 0), COALESCE(forged_at, 0)) >= ${coinsGivenAt("?1")} AS given
       FROM items WHERE user_id = ?1 ORDER BY created_at DESC`,
      userId,
    ),
    // (Worn slots only: equipLocker stores no other. A crate board goes on your boards in the shop's `equipped` row, accounts.ts.)
    wearRows(sql, userId),
    // (Crates held before Nov 9 had no series: they're Winter Crates from now on, moved once as the locker is read: rewards.ts.)
    orElse(seriesFromWallet(sql, userId, Date.now()), undefined, "crates to series"),
    before,
  ]);
  const rows = wear.filter((r) => r.kind === "worn") as { slot: WornSlot; item_id: string }[];
  const open = trackersOpen(admin);
  const blocks: Record<string, ForgeBlock> = {};
  for (const it of stored) {
    const b = open ? forgeBlock(it.def, { id: it.id, crate: it.crate ?? "", fischer: it.fischer === 1 }) : null;
    if (b) blocks[it.id] = b;
    // (A copy that never trades says so on its tile: core neverTradeable, the trade rules' own answer (Dec 18), or `given`: it came, or a forge was used
    // on it, after the account's starting coins (testers.ts coinsGivenAt, core copyHold).)
    if (it.given === 1 || neverTradeable({ def: it.def, crate: it.crate ?? "", noTrade: it.no_trade === 1 })) it.noTrade = true;
    delete it.crate;
    delete it.fischer;
    delete it.no_trade;
    delete it.given;
  }
  const items = admin ? [...stored, ...adminCopies(stored)] : stored;
  const equipped: LockerState["equipped"] = {};
  const look: ItemLook = {};
  // An admin's worn admin copy of an item they've since really got (so it has no copy): the purest real one of that item
  // shows in the slot. Read only: what's stored still names the copy.
  const realFor = (id: string) => (admin ? stored.filter((i) => i.def === adminCopyDef(id)?.id).sort((a, b) => a.blemish - b.blemish)[0] : undefined);
  for (const r of rows) {
    const it = items.find((i) => i.id === r.item_id) ?? realFor(r.item_id);
    if (!it || itemDef(it.def)?.slot !== r.slot) continue;
    equipped[r.slot] = it.id;
    look[r.slot] = { def: it.def, color: it.color, blemish: it.blemish, seed: it.seed, ...(it.color2 ? { color2: it.color2 } : {}) };
  }
  for (const it of items) if (!it.color2) delete it.color2;
  const [{ seriesCrates, seriesBonus, bossPicks, boostCrates, boostMinutes, crateBonus }, { tokens, keys }, boss, welcome, etchings, forges, forgeCrate, chest, tutorialCrates] = await Promise.all([
    seriesHoldings(sql, userId),
    tokenHoldings(sql, userId),
    bossCrateStock(sql, userId),
    welcomeState(sql, userId),
    open ? etchingsOf(sql, userId) : null,
    open ? forgesOf(sql, userId) : null,
    open ? forgeCrateOf(sql, userId) : null,
    TUTORIAL.live || admin ? orElse(chestState(sql, userId), null) : null,
    TUTORIAL.crates && (TUTORIAL.live || admin) ? orElse(tutorialCratesOpened(sql, userId), null) : null,
  ]);
  const crates = Object.values(seriesCrates).reduce((s, n) => s + n, 0);
  const bonusCrates = { ...seriesBonus, ...boss.bonus };
  return {
    items,
    equipped,
    look,
    crates,
    seriesCrates,
    keys,
    bossPicks,
    boostCrates,
    boostMinutes,
    crateBonus,
    tokens,
    bossCrates: boss.all,
    bonusCrates,
    welcome,
    ...(chest ? { chest } : {}),
    ...(tutorialCrates ? { tutorialCrates } : {}),
    ...(etchings && forges ? { scoresheets: { etchings, forges, blocks, ...(forgeCrate ? { crate: forgeCrate } : {}) } } : {}),
  };
}

/**
 * What several players wear (their looks only, as `lockerState(…).look`), in one read: equipped items joined to the
 * items. A player with nothing on (or no such player) is missing from the map. `admins`: those of them who are admins,
 * read as `lockerState` reads theirs (admin copies they wear included).
 */
export async function looksOf(sql: Sql, userIds: readonly string[], admins: ReadonlySet<string> = new Set()): Promise<Map<string, ItemLook>> {
  const out = new Map<string, ItemLook>();
  if (!userIds.length) return out;
  // (The ids as one bound value, a JSON list: D1 takes at most 100 bound values a query, and the season ladder asks for 200 players'
  // looks at once (ladder.ts). Each id still finds its rows by the key, never a scan.)
  const rows = await sql.all<{ user_id: string; slot: WornSlot } & Omit<ItemInstance, "id">>(
    `SELECT e.user_id, e.slot, i.def, i.color, i.color2, i.blemish, i.seed FROM equipped_items e JOIN items i ON i.id = e.item_id AND i.user_id = e.user_id
     WHERE e.user_id IN (SELECT value FROM json_each(?))`,
    JSON.stringify(userIds),
  );
  for (const r of rows) {
    if (itemDef(r.def)?.slot !== r.slot) continue;
    const look = out.get(r.user_id) ?? {};
    look[r.slot] = { def: r.def, color: r.color, blemish: r.blemish, seed: r.seed, ...(r.color2 ? { color2: r.color2 } : {}) };
    out.set(r.user_id, look);
  }
  for (const id of userIds.filter((id) => admins.has(id))) {
    const look = (await lockerState(sql, id, true)).look;
    if (Object.keys(look).length) out.set(id, look);
    else out.delete(id);
  }
  return out;
}

/**
 * What one player wears as they join a lobby, a Squads lobby or a party (audit job D, Dec 6): read from their locker, never the
 * device's word, since a modified app could otherwise show everyone an item it doesn't own. One read (`looksOf`; an admin's is their
 * locker with admin copies, as everywhere). No account, or a read that fails: undefined, so a new seat wears nothing and a seat
 * already held keeps the look it had.
 */
export async function wornLook(sql: Sql | null, userId: string | undefined, admin = false): Promise<ItemLook | undefined> {
  if (!sql || !userId) return undefined;
  return looksOf(sql, [userId], admin ? new Set([userId]) : undefined)
    .then((m) => m.get(userId) ?? {})
    .catch((e: unknown) => {
      console.log(`wornLook: ${userId}'s look couldn't be read (${String(e)})`);
      return undefined;
    });
}

/**
 * What one player wears into a 1 v 1 (ranked.ts): their look as `looksOf` reads it and their champion (Dec 28), in the same one statement, so
 * PLAY asks the database no more than before he was shown. A read that fails: neither.
 */
export async function wornInDuel(sql: Sql, userId: string): Promise<{ look: ItemLook; champion: ChampionWorn | null }> {
  // (The champion's row under the item's columns: his id, his coloring and his chroma where the item's def and two colors are.)
  const rows = await sql
    .all<{ slot: WornSlot | "champion" } & Omit<ItemInstance, "id">>(
      `SELECT e.slot, i.def, i.color, i.color2, i.blemish, i.seed FROM equipped_items e JOIN items i ON i.id = e.item_id AND i.user_id = e.user_id WHERE e.user_id = ?1
       UNION ALL SELECT 'champion', o.champion, o.colors, o.chroma, 0, 0 ${WORN_CHAMPION} AND o.user_id = ?1`,
      userId,
    )
    .catch((e: unknown) => {
      console.log(`wornInDuel: ${userId}'s look couldn't be read (${String(e)})`);
      return [];
    });
  const look: ItemLook = {};
  let champion: ChampionWorn | null = null;
  for (const r of rows) {
    if (r.slot === "champion") champion = championWorn({ champion: r.def, colors: r.color, chroma: r.color2 ?? null });
    else if (itemDef(r.def)?.slot === r.slot) look[r.slot] = { def: r.def, color: r.color, blemish: r.blemish, seed: r.seed, ...(r.color2 ? { color2: r.color2 } : {}) };
  }
  return { look, champion };
}

/**
 * An opening's bonus crate (Nov 24; core bonus-crate.ts): `"roll"`, the server's roll (CRATE_BONUS.chance); `"off"`, none; `force`, one
 * for sure (`true`, its crate rolled; a crate's id, that one). The API rolls in production; where TEST_SWITCHES is "1" (local, e2e,
 * staging) only when the test asks (`force`), so a test's counts stay what it set. A direct call (a test's) has none unless it asks.
 */
export type BonusMode = "roll" | "off" | { force: true | string };
/** What an opening's options are besides the crate: its bonus (BonusMode) and its randomness (a test's own; the server's by default). */
export interface OpenOptions {
  bonus?: BonusMode;
  rng?: Rng;
  /**
   * Scoresheets (Dec 17): whether the opening may roll the item its own etching (TRACKERS.crateChance for a forgeable item: core
   * rollCrateEtching). The API: where scoresheets are open to the account (TRACKERS.enabled, or an admin while it's off) and it isn't a
   * resident's; where TEST_SWITCHES is "1", only when the test asks. A direct call (a test's) rolls none unless it asks.
   */
  etch?: boolean;
}

/** An opening's etching (the item's own, its crate slot), rolled after its item and bonus from the same stream; null: none. */
export function etchingOf(rng: Rng, opts: OpenOptions, roll: CrateRoll, item: string, crate: string): { tier: EtchTier; etching: string } | null {
  return opts.etch ? rollCrateEtching(rng, roll.def, { id: item, crate, fischer: roll.fischer }) : null;
}
/** An item an opening gives and its etching, if it rolled one. */
export type Etched = { item: string; etch: { tier: EtchTier; etching: string } | null };
/** An opening's etching rows, for its op (`also`): with their items, only if the op applies. */
export const openEtching = (items: readonly Etched[], now: number) => ({
  also: (ours: Cond) => items.flatMap(({ item, etch: e }) => (e ? [etchingInsert({ id: newItemId(), item, etching: e.etching, slot: CRATE_SLOT, tier: e.tier, now }, ours)] : [])),
});
/**
 * An opening's bonus crate, opened on the spot (Dec 23; core bonus-crate.ts), from the opening's own stream (`rng`: after the
 * opening's item, its bonus roll and its etching): its item, then that item's etching. `legs`: the item in, for the opening's own
 * op; no crate and no key is ever given. `noTrade`: the opening's crate was one we gave, so its bonus's item never trades either. None: no legs.
 */
export function bonusOpening(rng: Rng, userId: string, crate: CrateDef | null, opts: OpenOptions, now: number, noTrade = false): { legs: Leg[]; etched: Etched[] } {
  if (!crate) return { legs: [], etched: [] };
  const roll = rollCrate(rng, crate);
  const id = newItemId();
  return { legs: [leg.item(userId, { ...roll, id, noTrade }, crate.id, now)], etched: [{ item: id, etch: etchingOf(rng, opts, roll, id, crate.id) }] };
}
/** The bonus crate an opening gives, from its own roll (`rng`, already used for the item); null: none. */
export function bonusOf(rng: Rng, mode: BonusMode = "off", admin = false): CrateDef | null {
  if (mode === "off") return null;
  return rollBonus(rng, { admin, ...(mode === "roll" ? {} : { force: mode.force }) });
}
/** The server's own randomness for an opening: a crypto seed's stream (the item's roll, then its bonus's). */
export const openingRng = (): Rng => mulberry32(crypto.getRandomValues(new Uint32Array(1))[0]!);
const newItemId = () => [...crypto.getRandomValues(new Uint8Array(9))].map((b) => b.toString(16).padStart(2, "0")).join("");

/**
 * Opens a series crate you hold (Nov 9, XP phase 2: for everyone, admins too, it takes one of that crate and one crate key; Eric: "get
 * rid of all that. Make it actually ready to go"; a `keyless` crate, the Claus Crate since Dec 17, takes no key). `force` (?fischer,
 * ?shiny): the API passes it only where TEST_SWITCHES is "1".
 * `admin`: as lockerState's (and the bonus's pool). One ledger op: the crate and the key out, the item in, and when the roll gives a
 * bonus crate, that crate's item in too (Dec 23: it opens on the spot), applied only if the crate and the key are there (checked in the same transaction), keyed by
 * the app's request id for the open (`open:<ledger id>:<request>`): a retry of it opens nothing more, rolls nothing more and answers the
 * first open's items, and two opens at once with one key open one. (An older app's open, with none: a fresh key.)
 * Holding ordinary and bonus crates of a kind, an ordinary one opens first (it rolls a bonus: you keep your chance), then one we gave
 * (its items never trade: ledger.ts giftAsset), the bonus ones last (they never roll one). Another open that took the one picked first: the other kind, if you hold it.
 */
export async function openCrate(
  sql: Sql,
  userId: string,
  crateId: unknown,
  force: { fischer?: boolean; shiny?: boolean },
  now: number,
  admin = false,
  request: string | null = null,
  opts: OpenOptions = {},
): Promise<({ ok: true; locker: LockerState } & Opening) | { ok: false; message: string }> {
  const crate = typeof crateId === "string" ? crateDef(crateId) : undefined;
  if (!crate) return { ok: false, message: SERVER_LINES.noCrate };
  const me = await ledgerAccount(sql, userId);
  if (!me) return { ok: false, message: SERVER_LINES.noCrate };
  const keyed = request ? keyFor(opKeys.request("open", request), me) : null;
  // Every attempt answers the item as stored (this one's, or on a replay the first's), never its own roll, so every answer to one
  // request is the same whichever attempt applied it.
  const answer = async (op: string) => {
    const opened = await openedItem(sql, userId, op);
    return opened ? { ok: true as const, ...opened, locker: await lockerState(sql, userId, admin) } : null;
  };
  const kinds = [crate.id, giftAsset(crate.id), bonusAsset(crate.id)];
  let tried: string | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const held = await sql.all<{ crate: string }>("SELECT crate FROM series_crates WHERE user_id = ? AND crate IN (?, ?, ?) AND n >= 1", userId, ...kinds);
    const take = kinds.find((k) => held.some((h) => h.crate === k)) ?? null;
    // (None, or the same one refused again: no key, or none left.)
    if (!take || take === tried) break;
    tried = take;
    const rng = opts.rng ?? openingRng();
    const roll = rollCrate(rng, crate, force);
    const bonus = take === bonusAsset(crate.id) ? null : bonusOf(rng, opts.bonus, admin);
    // (One we gave: nothing from it ever trades. Dec 31.)
    const noTrade = take === giftAsset(crate.id);
    const id = newItemId();
    const etch = etchingOf(rng, opts, roll, id, crate.id);
    const second = bonusOpening(rng, userId, bonus, opts, now, noTrade);
    const op = keyed ?? `open:${id}`;
    const holds = cond("EXISTS (SELECT 1 FROM series_crates WHERE user_id = ? AND crate = ? AND n >= 1)", userId, take);
    const done = await applyOp(sql, me, {
      id: op,
      reason: "crate open",
      now,
      when: crate.keyless ? holds : cond(`${holds.sql} AND EXISTS (SELECT 1 FROM wallets WHERE user_id = ? AND crate_keys >= 1)`, ...holds.params, userId),
      legs: [
        leg.item(userId, { ...roll, id, noTrade }, crate.id, now),
        leg.seriesCrates(userId, take, -1, id),
        ...(crate.keyless ? [] : [leg.keys(userId, -1, id)]),
        ...second.legs,
      ],
      ...openEtching([{ item: id, etch }, ...second.etched], now),
    });
    if (done !== "refused") return (await answer(op)) ?? { ok: false, message: needToOpen(crate.name, crate.keyless) };
  }
  // (A retry of an open made already, of your last crate: its item.)
  return (keyed ? await answer(keyed) : null) ?? { ok: false, message: needToOpen(crate.name, crate.keyless) };
}

/** Why a series crate couldn't be opened: "You need a Winter Crate and a crate key to open it." ("You have no Claus Crate to open.": no key needed.) */
export const needToOpen = (name: string, keyless = false) =>
  keyless ? `You have no ${name.split(" · ")[0]} to open.` : `You need a ${name.split(" · ")[0]} and a crate key to open it.`;

/**
 * Santa's prize (Eric, Dec 17: "a prize for Santa is it's a crate, limit 1 per account ... It just shows up if you beat him, and then it'll show
 * in your inventory"; docs/decisions/2026-12-17-claus-crate.md): puts one Claus Crate (core CLAUS_CRATE) in the account's inventory, unopened,
 * at most once per account, ever. Its one ledger op is keyed by the account alone (opKeys.clausCrate), so the ledger's primary key lets it in
 * once: a retry, a second win or two calls at once grant nothing more. `matchId`: the won match, kept as the grant's source. It must be
 * unique per match (a server match id, never a reused lobby code), because a retried grant answers "granted" only when its stored source
 * matches `matchId`. Answers whether this win granted it: true for the call that did, and for a retry of the same match (Dec 18, #1500's
 * review S3: its batch committed but its answer was lost, so the player who won it isn't told "already won"); false for any other match (the
 * account had it already) or no such account.
 *
 * Only the server calls it: no route gives it. The Holiday Dungeon's Santa match, refereed by the server with its fair-play check, calls
 * it on a win (santa-match.ts settleSantaWin, Dec 18; a flagged win holds it for a person, who may release it). Admins' test grants give the
 * crate too, as any series crate, and never count as this one.
 */
export async function grantClausCrate(sql: Sql, userId: string, matchId: string, now = Date.now()): Promise<{ granted: boolean }> {
  const me = await ledgerAccount(sql, userId);
  if (!me) return { granted: false };
  const op = keyFor(opKeys.clausCrate, me);
  const done = await applyOp(sql, me, { id: op, reason: "claus crate", now, legs: [leg.seriesCrates(userId, CLAUS_CRATE.id, 1, matchId)] });
  if (done !== "replay") return { granted: done === "applied" };
  // (A replay: granted already, by this match (a retry whose first answer was lost) or by an earlier one.)
  return { granted: (await firstLeg(sql, op))?.source_id === matchId };
}

/**
 * Whether the account has won its Claus Crate (grantClausCrate's one op is in the ledger), opened since or not: whether it has beaten
 * Santa (a held win once a person released it; an admin's test win never, as it never grants the crate). Since Dec 19 it also unlocks the
 * board keeper's winter boards (core WINTER_BOARDS; accounts.ts buyItem, and the profile's `beatSanta`, read on every app load), so it's one
 * read: the op's key from the account's ledger id, joined in the same statement, never making a ledger id for an account without one.
 */
export async function clausCrateWon(sql: Sql, userId: string): Promise<boolean> {
  return (await profileOps(sql, userId)).some((id) => id.startsWith(CLAUS_OP));
}

/** An opening's etching as stored (Dec 17, scoresheets: the item's own, its crate slot): which, and its tier. */
export interface OpenedEtching {
  etching: string;
  tier: EtchTier;
}

/** What one crate gave: its roll, its item and the item's etching. */
export type OpenedCrate = { roll: CrateRoll; item: ItemInstance; etching?: OpenedEtching; noTrade?: true };
/** What an open gave: its item and (Dec 23) its bonus crate, opened on the spot: which crate, and its item. */
export type Opening = OpenedCrate & { opened?: OpenedCrate & { crate: string } };

/**
 * What an open (op `opId`) put in your locker, as stored: its item, then its bonus crate's (Dec 23), each with its etching (Dec 17: the
 * item's crate slot) and, from a crate we gave, `noTrade` (Jan 1). Every attempt at the open answers this. Null: none, or its item gone since. (A bonus item gone since: left out.)
 */
export async function openedItem(sql: Sql, userId: string, opId: string): Promise<Opening | null> {
  type Row = Partial<ItemInstance> & { crate: string; fischer: number; no_trade: number | null; etching: string | null; tier: EtchTier | null };
  const rows = await sql.all<Row>(
    `SELECT i.id, i.def, i.color, i.color2, i.blemish, i.seed, i.crate, i.fischer, i.no_trade, e.etching, e.tier FROM ledger l LEFT JOIN items i ON i.id = l.asset_id AND i.user_id = ?
     LEFT JOIN etchings e ON e.item_id = i.id AND e.slot = ${CRATE_SLOT}
     WHERE l.op_id = ? AND l.asset_kind = 'item' AND l.delta > 0 ORDER BY l.leg LIMIT 2`,
    userId,
    opId,
  );
  const read = (r: Row | undefined): OpenedCrate | null => {
    if (!r?.id) return null;
    const look = { def: r.def!, color: r.color!, ...(r.color2 ? { color2: r.color2 } : {}), blemish: r.blemish!, seed: r.seed! };
    return { roll: { fischer: r.fischer === 1, ...look }, item: { id: r.id, ...look }, ...(r.etching && r.tier ? { etching: { etching: r.etching, tier: r.tier } } : {}), ...(r.no_trade === 1 ? { noTrade: true as const } : {}) };
  };
  const [first, second] = [read(rows[0]), read(rows[1])];
  return first && { ...first, ...(second ? { opened: { crate: rows[1]!.crate, ...second } } : {}) };
}

/**
 * Equips an item you own in its slot (one of ITEM_SLOTS: a ride's too, since Oct 31), or (item null) empties the slot.
 * `admin`: as lockerState's, so an admin copy (one in their locker, read as it is now) can be worn; what's stored is only which
 * item is worn in the slot, as for any item.
 */
export async function equipLocker(sql: Sql, userId: string, slot: unknown, itemId: unknown, admin = false): Promise<{ ok: true; locker: LockerState } | { ok: false; message: string }> {
  if (!ITEM_SLOTS.includes(slot as WornSlot)) return { ok: false, message: "No such slot." };
  if (itemId === null) {
    await sql.run("DELETE FROM equipped_items WHERE user_id = ? AND slot = ?", userId, slot);
    return { ok: true, locker: await lockerState(sql, userId, admin) };
  }
  // An admin copy: an admin's only, and only one in their locker now (none of an item they really own). Any other id: a
  // stored item of theirs.
  const it = isAdminCopy(itemId)
    ? admin && (await lockerState(sql, userId, true)).items.find((i) => i.id === itemId)
    : typeof itemId === "string" && (await sql.first<{ def: string }>("SELECT def FROM items WHERE id = ? AND user_id = ?", itemId, userId));
  if (!it) return { ok: false, message: SERVER_LINES.notYours };
  if (itemDef(it.def)?.slot !== slot) return { ok: false, message: SERVER_LINES.wrongSlot };
  if (!(await wearCopy(sql, userId, slot as string, itemId as string))) return { ok: false, message: SERVER_LINES.notYours };
  return { ok: true, locker: await lockerState(sql, userId, admin) };
}

/**
 * Puts a copy on: its worn slot's row in `equipped_items` (a crate board's: accounts.ts setBoard). A stored copy goes on
 * only if it is still yours, checked in the statement that writes the row: checked in an earlier read, a trade or a delete landing between
 * the two left a row naming a copy that isn't yours, back on if the copy came home (the review of #1597, S1, Dec 21). An admin copy is never
 * stored, so its row asks only that the account is there: the caller checks first that it's an admin's. False: nothing written, the copy isn't yours (anymore).
 */
export async function wearCopy(sql: Sql, userId: string, slot: string, itemId: string): Promise<boolean> {
  const upsert = "ON CONFLICT (user_id, slot) DO UPDATE SET item_id = excluded.item_id RETURNING item_id";
  const row = isAdminCopy(itemId)
    ? sql.first(`INSERT INTO equipped_items (user_id, slot, item_id) SELECT ?, ?, ? WHERE ${ACCOUNT_THERE} ${upsert}`, userId, slot, itemId, userId)
    : sql.first(`INSERT INTO equipped_items (user_id, slot, item_id) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM items WHERE id = ? AND user_id = ?) ${upsert}`, userId, slot, itemId, itemId, userId);
  return !!(await row);
}

/**
 * Deletes crate items you own, for good (the locker's hold-to-delete, after a confirmation). Taken off first if worn.
 * Ids that aren't yours are ignored, and so are admin copies (never stored, so nothing to delete: one stays worn).
 * `admin`: as lockerState's, for the locker it answers with. Each deletion is a ledger op (`delete:<item id>`), all in one batch
 * (ledger.ts, deleteItems), so a second tap deletes nothing more.
 */
export async function deleteLockerItems(
  sql: Sql,
  userId: string,
  itemIds: unknown,
  admin = false,
  now = Date.now(),
): Promise<{ ok: true; locker: LockerState } | { ok: false; message: string }> {
  if (!Array.isArray(itemIds) || itemIds.length === 0 || itemIds.length > 500 || !itemIds.every((id) => typeof id === "string")) {
    return { ok: false, message: "No such items." };
  }
  const ids = (itemIds as string[]).filter((id) => !isAdminCopy(id));
  const me = ids.length ? await ledgerAccount(sql, userId) : null;
  if (me) await deleteItems(sql, me, ids, now);
  return { ok: true, locker: await lockerState(sql, userId, admin) };
}

