import { CONTROL_GIFTS, OPS, championAsset, crateDef, xpDayStart, type ChampionCopy, type CrateRoll, type SpendPlan, type TutorialPartId } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";

/** The shop's `equipped` slots for the board you play on as White and as Black (Dec 30; accounts.ts setBoard); White's was the one board's before. */
export const BOARD_SLOT = { w: "board", b: "board_b" } as const;
/** Black's place set free: a row, as none there means White's board (setBoard). */
export const NO_BOARD = "none";

/**
 * The ledger (docs/decisions/2026-11-06-ledger.md; the audit of Nov 6, §1): every change to a balance or an inventory, one row per
 * leg, append-only. This is the only module that writes a balance table (wallets, boss_tokens, inventory, items, boss_crates,
 * welcome_crates): each change goes in with its ledger rows in one batch (one transaction), so the two never disagree. The balance
 * tables stay the fast read and keep their checks (and, Nov 9, series_crates and wallets.boss_picks); the ledger is the history beside them (`ledger.test.ts` reconciles the two and
 * guards that nothing else writes them; the paths not moved here yet are listed there, for part II).
 *
 * An op is one event (a buy, a drop, an open), keyed by `op_id`: the same op applied twice applies once. Its first leg goes in only
 * if the op's guard holds (`when`: it can pay, it's earned) and the op isn't there yet; every other leg and every balance write go in
 * only if that first leg is this attempt's (its nonce). So a replay or a race changes nothing the second time, and a refused op
 * writes nothing. The ledger names no player: each account has a random ledger id (`ledger_accounts`), dropped when the account is
 * deleted (or, before Dec 14, merged into another), so its rows stay but name nobody (as deleted results do). (Only types come from accounts.ts: it imports this
 * file's schema while it loads.)
 *
 * Bought coins (Nov 26, payments PR 5; purchases.ts, docs/areas/payments.md): each purchase's coins still unspent (`purchases.remaining`)
 * are a balance too (asset kind `purchase`, by the purchase's own random ledger reference `purchases.ref`, never its Checkout Session's
 * id: deleting the account drops the ref, so the kept sales record can't lead back here), beside the wallet's coins: a purchase credits both, and a
 * spend takes the wallet's coins and, for what earned coins don't pay, each purchase's share (spendLegs). Coins are never spent with
 * leg.coins: every spend goes through spendLegs, so none can skip earned-first.
 */
export const LEDGER_SCHEMA = [
  // Each account's ledger id (random). Only the account's own row links the ledger to it.
  `CREATE TABLE IF NOT EXISTS ledger_accounts (
    user_id TEXT PRIMARY KEY,
    account TEXT NOT NULL UNIQUE
  )`,
  // One row per leg: `asset_kind` coins | crates | keys | xp | token | shop | item | boss_crate | welcome | series_crate | boss_pick |
  // purchase, `asset_id` which one (a boss, a shop item, an item's id, a boss crate's kind, a Welcome Crate's milestone, a series crate's
  // id ("winter-1"), a purchase's ledger reference (purchases.ref); '' for coins, crates, keys, XP and boss picks), `source_id` where it
  // came from (a game, a battle, a crate). Never updated or deleted (the triggers below). (Nov 26, the coin boost: boost_crate,
  // boost_min and crate_bonus, the wallet's boost_crates, boost_minutes and crate_bonus, asset_id ''.)
  `CREATE TABLE IF NOT EXISTS ledger (
    op_id TEXT NOT NULL,
    leg INTEGER NOT NULL,
    account TEXT NOT NULL,
    asset_kind TEXT NOT NULL,
    asset_id TEXT NOT NULL,
    delta INTEGER NOT NULL CHECK (delta <> 0),
    reason TEXT NOT NULL,
    source_id TEXT,
    created_at INTEGER NOT NULL,
    nonce TEXT NOT NULL,
    PRIMARY KEY (op_id, leg)
  )`,
  `CREATE INDEX IF NOT EXISTS ledger_account ON ledger (account, asset_kind, asset_id)`,
  // An account's legs of one reason since a time (Nov 25, the review's n7): the daily caps each grant reads (play coins' day,
  // play-coins.ts; XP's solo minutes and wins, xp.ts; Squads' crates a UTC day), by this, never the account's whole history.
  `CREATE INDEX IF NOT EXISTS ledger_reason ON ledger (account, reason, created_at)`,
  // Series crates you hold, unopened, by crate (Nov 9, XP phase 2: the daily reward's and each level's; Squads' placements' since): a
  // count per crate, as boss tokens are. Each takes a crate key to open (locker.ts openCrate). A new table: older data has none.
  `CREATE TABLE IF NOT EXISTS series_crates (
    user_id TEXT NOT NULL,
    crate TEXT NOT NULL,
    n INTEGER NOT NULL CHECK (n >= 0),
    PRIMARY KEY (user_id, crate)
  )`,
  // A copy that left the game for good (Dec 31: the player deleted it, or the Control Room took it), as it was, so support can say what it
  // was and give it back (control-acts.ts): the ledger keeps only its id and crate. `etchings`: JSON, its etchings with their counts. `back_as`:
  // the copy it was given back as (once). Goes with the account, and CONTROL_GIFTS.goneDays after it left.
  `CREATE TABLE IF NOT EXISTS items_gone (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    gone_at INTEGER NOT NULL,
    def TEXT NOT NULL,
    color TEXT NOT NULL,
    color2 TEXT,
    blemish REAL NOT NULL,
    seed INTEGER NOT NULL,
    crate TEXT NOT NULL,
    fischer INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    got_at INTEGER,
    forged_at INTEGER,
    no_trade INTEGER,
    etchings TEXT NOT NULL,
    back_as TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS items_gone_user ON items_gone (user_id, gone_at)`,
  `CREATE INDEX IF NOT EXISTS items_gone_at ON items_gone (gone_at)`,
];
/** The Worker's schedule forgets the copies that left too long ago to be given back (index.ts). */
export const purgeItemsGone = (sql: Sql, now: number): Promise<void> => sql.run("DELETE FROM items_gone WHERE gone_at < ?", now - CONTROL_GIFTS.goneDays * 86_400_000);

/** Append-only in the database too: an UPDATE or a DELETE on the ledger is refused (a second lock beside the code's). */
export const LEDGER_TRIGGERS = [
  `CREATE TRIGGER IF NOT EXISTS ledger_no_update BEFORE UPDATE ON ledger BEGIN SELECT RAISE(ABORT, 'the ledger is append-only'); END`,
  `CREATE TRIGGER IF NOT EXISTS ledger_no_delete BEFORE DELETE ON ledger BEGIN SELECT RAISE(ABORT, 'the ledger is append-only'); END`,
];

export type AssetKind =
  | "coins"
  | "crates"
  | "keys"
  | "xp"
  | "token"
  | "shop"
  | "item"
  | "boss_crate"
  | "welcome"
  | "series_crate"
  | "boss_pick"
  | "purchase"
  // (The coin boost, Nov 26: coin-boost.ts. Coin Boost Crates held, boost minutes left, the Crate Bonus's level-ups left.)
  | "boost_crate"
  | "boost_min"
  | "crate_bonus"
  // (The Weekly Cup's secret chest, Dec 3: events.ts. One per account, ever, while it's unopened; asset_id its event.)
  | "event_chest"
  // (The Battle Tower's Tickets, Dec 5: the wallet's `tickets`, earned per floor won and spent at the seal's shop; and the tower items you
  // carry, by item (`tower_items`), bought with them: tower-shop.ts.)
  | "tickets"
  | "tower_item"
  // (Scoresheets, Dec 17: scoresheets-store.ts. A Forge you hold, unused, by its row's id: a buy's, or later a quest's. Its use takes it.)
  | "forge"
  // (The Forge Crate, Dec 17: the Item Forger quest's, one per account, ever, while it's unopened; asset_id ''. scoresheets.ts; its table in scoresheets-store.ts.)
  | "forge_crate"
  // (A champion in one of his colors, Dec 21: champions.ts, its table in champions-schema.ts. asset_id "ninja:opal". Kept for good.)
  | "champion"
  // (The Welcome Champion Capsule, Dec 21: one per account, ever, while it's unopened; asset_id ''. champion-capsule.ts.)
  | "champion_capsule";

/** A condition in SQL with its parameters. */
export interface Cond {
  sql: string;
  params: unknown[];
}
export const cond = (sql: string, ...params: unknown[]): Cond => ({ sql, params });
const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });
/**
 * An insert's guard, one value (the account's id): the account is still there. An account may be deleted while another request or a match
 * room of its is under way; a row written after that would keep its id for good (Dec 24: the account hunt, test/account-hunt.test.ts).
 */
export const ACCOUNT_THERE = "EXISTS (SELECT 1 FROM users WHERE id = ?)";
/** A random id, in hex (`bytes` random bytes): a ledger id, an attempt's nonce, a purchase's ledger reference (purchases.ts). */
export const newId = (bytes = 12) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
const COLS = "op_id, leg, account, asset_kind, asset_id, delta, reason, source_id, created_at, nonce";

/** An account and its ledger id. */
export interface LedgerAccount {
  user: string;
  account: string;
}

/** An account's ledger id, made the first time it's needed. Null: no such account (deleted; or, before Dec 14, merged into another). */
export async function ledgerAccount(sql: Sql, userId: string): Promise<LedgerAccount | null> {
  const read = async () => (await sql.first<{ account: string }>("SELECT account FROM ledger_accounts WHERE user_id = ?", userId))?.account;
  const account =
    (await read()) ??
    (
      await sql.first<{ account: string }>(
        "INSERT INTO ledger_accounts (user_id, account) SELECT ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?) ON CONFLICT (user_id) DO NOTHING RETURNING account",
        userId,
        newId(),
        userId,
      )
    )?.account ??
    (await read());
  return account ? { user: userId, account } : null;
}

/** The app's id for one action (a boss crate's buy, an open, an admin's grant, a claw play): 8 to 64 letters, digits, "-" or "_". */
const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;
/** An action's request id (account.ts makes one per tap, and a retry sends it again), or null: none, or not one (an older app). */
export const requestId = (x: unknown): string | null => (typeof x === "string" && REQUEST_ID.test(x) ? x : null);

/** An op's key, or how to make it from the account's ledger id (a key that names an account names it by that, never by its user id). */
export type OpKey = string | ((ledgerId: string) => string);
export const keyFor = (k: OpKey, a: LedgerAccount): string => (typeof k === "string" ? k : k(a.account));
/** The keys that name an account (the audit of Nov 6, §1). */
export const opKeys = {
  /** An online boss battle's token drop: its lobby's code and when its match began (a code is used again once its lobby closes). */
  onlineDrop: (code: string, startedAt: number): OpKey => (a) => `drop:${code}:${startedAt}:${a}`,
  /** A Squads placement reward: its lobby's code and when that lobby was made. */
  squadsReward: (code: string, createdAt: number): OpKey => (a) => `squads:${code}:${createdAt}:${a}`,
  /** An action the app sent with its request id: `boss-crate`, `open`, `grant`, `claw`, `pick`, `boost-open` (Nov 26). */
  request: (kind: string, request: string): OpKey => (a) => `${kind}:${a}:${request}`,
  /**
   * The Claus Crate, Santa's prize (Dec 17; locker.ts grantClausCrate): one per account, ever, so its key is the account's alone (no match,
   * no request): the ledger's primary key lets it in once, whatever retries or wins come after.
   */
  clausCrate: ((a) => `claus-crate:${a}`) as OpKey,
  /**
   * The Abominable Snowman's wall of ice broken (Dec 21; snowman-quest.ts breakSnowmanWall): 5 boss tokens picked at random spent (a leg a
   * boss), once per account ever. The op itself is the wall's state: broken once it's in.
   */
  snowmanWall: ((a) => `snowman-wall:${a}`) as OpKey,
  /** The golden present behind him (snowman-quest.ts grantGoldenPresent): a boss crate of each live boss, and him as a champion, once per account ever. */
  goldenPresent: ((a) => `golden-present:${a}`) as OpKey,
  /** The Abominable Snowman as a champion, an admin's test grant to their own account (Dec 27; snowman-quest.ts giveSnowmanTest): once each. */
  snowmanTest: ((a) => `snowman-test:${a}`) as OpKey,
  /** The Welcome Champion Capsule given, and opened (Dec 21; champion-capsule.ts): each once per account ever. */
  capsule: ((a) => `capsule:${a}`) as OpKey,
  capsuleOpen: ((a) => `capsule-open:${a}`) as OpKey,
  /** The Welcome Chest opened (Dec 23; welcome-chest.ts), once per account ever. The op itself is the chest's state: opened once it's in. */
  welcomeChest: ((a) => `welcome-chest:${a}`) as OpKey,
  /** The free crate of a finished tutorial part, opened (Dec 27; tutorial-crate.ts): once per account and part ever. The op itself is its state. */
  tutorialCrate: (part: TutorialPartId): OpKey => (a) => `tutorial-crate:${a}:${part}`,
};

/** One leg of an op: its ledger row, and the balance write that goes with it (written only if the op applies: `ours`). */
export interface Leg {
  kind: AssetKind;
  asset: string;
  delta: number;
  source: string | null;
  writes(ours: Cond): Stmt[];
}

/** A wallet's column, or boss_tokens' count, moved by `delta` (an UPDATE for a spend: the op's guard has checked it's there). */
function countLeg(kind: AssetKind, asset: string, delta: number, source: string | null, add: (o: Cond) => Stmt, spend: (o: Cond) => Stmt): Leg {
  return { kind, asset, delta, source, writes: (o) => [delta > 0 ? add(o) : spend(o)] };
}
/** The wallet's column of each count it holds. */
const WALLET_COLUMN = {
  coins: "coins",
  crates: "crates",
  keys: "crate_keys",
  xp: "xp",
  boss_pick: "boss_picks",
  boost_crate: "boost_crates",
  boost_min: "boost_minutes",
  crate_bonus: "crate_bonus",
  tickets: "tickets",
} as const;
function walletLeg(kind: keyof typeof WALLET_COLUMN, user: string, delta: number, source: string | null): Leg {
  const col = WALLET_COLUMN[kind];
  return countLeg(
    kind,
    "",
    delta,
    source,
    (o) => stmt(`INSERT INTO wallets (user_id, ${col}) SELECT ?, ? WHERE ${o.sql} ON CONFLICT (user_id) DO UPDATE SET ${col} = ${col} + excluded.${col}`, user, delta, ...o.params),
    (o) => stmt(`UPDATE wallets SET ${col} = ${col} + ? WHERE user_id = ? AND ${o.sql}`, delta, user, ...o.params),
  );
}

/** A new item's row (an `items` row: its roll, the crate it came from). */
export type NewItem = Pick<CrateRoll, "def" | "color" | "color2" | "blemish" | "seed" | "fischer"> & {
  id: string;
  /** Never tradeable (items.no_trade, Dec 17: the Forge Crate's copy; core trades.ts copyTradeableAt). */
  noTrade?: boolean;
  /** When it came to its owner and when a forge was last used on it, for a copy given back (items.got_at, forged_at; Dec 31). */
  gotAt?: number;
  forgedAt?: number | null;
};

/** The legs there are. Each says what changes and writes that change. */
export const leg = {
  /** Coins earned or credited (more than 0). A spend never comes through here: spendLegs, earned coins first (Nov 26). */
  coins: (user: string, delta: number, source: string | null = null) => {
    if (delta < 0) throw new Error("ledger: coins are spent through spendLegs (earned first: purchases.ts applySpend), never leg.coins");
    return walletLeg("coins", user, delta, source);
  },
  /** Coins a deleted account of the same person owed (Dec 23; purchases.ts restoreCounts): off the wallet, made if there's none, below zero. */
  debt: (user: string, coins: number): Leg => {
    if (coins <= 0) throw new Error("ledger: a debt is more than 0 coins");
    return {
      kind: "coins",
      asset: "",
      delta: -coins,
      source: null,
      writes: (o) => [stmt(`INSERT INTO wallets (user_id, coins) SELECT ?, ? WHERE ${o.sql} ON CONFLICT (user_id) DO UPDATE SET coins = coins + excluded.coins`, user, -coins, ...o.params)],
    };
  },
  crates: (user: string, delta: number, source: string | null = null) => walletLeg("crates", user, delta, source),
  keys: (user: string, delta: number, source: string | null = null) => walletLeg("keys", user, delta, source),
  /** XP (Nov 9; xp.ts): a game's, or a test's. The wallet's `xp` column. */
  xp: (user: string, delta: number, source: string | null = null) => walletLeg("xp", user, delta, source),
  /** Boss crates to pick (Nov 9: every XP.bossCrateEvery-th level's (20th since Nov 20); the wallet's `boss_picks`): one is spent as it's picked (rewards.ts). */
  bossPicks: (user: string, delta: number, source: string | null = null) => walletLeg("boss_pick", user, delta, source),
  /**
   * The coin boost (Nov 26; coin-boost.ts): Coin Boost Crates held, unopened (a daily quest's drop; opened free), the boost's minutes
   * left (an opened crate's, used by boosted games) and the Crate Bonus's paying level-ups left (a daily's drop; used by rewards.ts).
   */
  boostCrates: (user: string, delta: number, source: string | null = null) => walletLeg("boost_crate", user, delta, source),
  boostMinutes: (user: string, delta: number, source: string | null = null) => walletLeg("boost_min", user, delta, source),
  crateBonus: (user: string, delta: number, source: string | null = null) => walletLeg("crate_bonus", user, delta, source),
  /**
   * The Battle Tower's Tickets (Dec 5; tower-shop.ts): earned by a floor won (more than 0), spent at the seal's shop (less than 0: its op's
   * guard checks the wallet holds them). The wallet's `tickets`.
   */
  tickets: (user: string, delta: number, source: string | null = null) => walletLeg("tickets", user, delta, source),
  /** A tower item you carry (Dec 5; `tower_items`, a count per item): bought with tickets, used up by a floor it's carried into (step 2 on). */
  towerItems: (user: string, item: string, delta: number, source: string | null = null) =>
    countLeg(
      "tower_item",
      item,
      delta,
      source,
      (o) => stmt(`INSERT INTO tower_items (user_id, item, n) SELECT ?, ?, ? WHERE ${o.sql} ON CONFLICT (user_id, item) DO UPDATE SET n = n + excluded.n`, user, item, delta, ...o.params),
      (o) => stmt(`UPDATE tower_items SET n = n + ? WHERE user_id = ? AND item = ? AND ${o.sql}`, delta, user, item, ...o.params),
    ),
  /** Series crates you hold, unopened (Nov 9; `series_crates`): earned by the daily reward and levels, spent by an open. */
  seriesCrates: (user: string, crate: string, delta: number, source: string | null = null) =>
    countLeg(
      "series_crate",
      crate,
      delta,
      source,
      (o) => stmt(`INSERT INTO series_crates (user_id, crate, n) SELECT ?, ?, ? WHERE ${o.sql} ON CONFLICT (user_id, crate) DO UPDATE SET n = n + excluded.n`, user, crate, delta, ...o.params),
      (o) => stmt(`UPDATE series_crates SET n = n + ? WHERE user_id = ? AND crate = ? AND ${o.sql}`, delta, user, crate, ...o.params),
    ),
  tokens: (user: string, boss: string, delta: number, source: string | null = null) =>
    countLeg(
      "token",
      boss,
      delta,
      source,
      (o) => stmt(`INSERT INTO boss_tokens (user_id, boss, n) SELECT ?, ?, ? WHERE ${o.sql} ON CONFLICT (user_id, boss) DO UPDATE SET n = n + excluded.n`, user, boss, delta, ...o.params),
      (o) => stmt(`UPDATE boss_tokens SET n = n + ? WHERE user_id = ? AND boss = ? AND ${o.sql}`, delta, user, boss, ...o.params),
    ),
  /** A shop item got (the coin shop). */
  shopItem: (user: string, item: string, now: number): Leg => ({
    kind: "shop",
    asset: item,
    delta: 1,
    source: null,
    writes: (o) => [stmt(`INSERT INTO inventory (user_id, item_id, acquired_at) SELECT ?, ?, ? WHERE ${o.sql}`, user, item, now, ...o.params)],
  }),
  /** A shop item given back (Dec 2, payments PR 9: an item return, purchases.ts returnItem): off the inventory. */
  shopItemOut: (user: string, item: string): Leg => ({
    kind: "shop",
    asset: item,
    delta: -1,
    source: null,
    writes: (o) => [stmt(`DELETE FROM inventory WHERE user_id = ? AND item_id = ? AND ${o.sql}`, user, item, ...o.params)],
  }),
  /** A crate item into the locker, from `crate`. */
  item: (user: string, it: NewItem, crate: string, now: number): Leg => ({
    kind: "item",
    asset: it.id,
    delta: 1,
    source: crate,
    writes: (o) => [
      stmt(
        `INSERT INTO items (id, user_id, def, color, color2, blemish, seed, crate, fischer, created_at, no_trade, got_at, forged_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${o.sql}`,
        it.id,
        user,
        it.def,
        it.color,
        it.color2 ?? null,
        it.blemish,
        it.seed,
        crate,
        it.fischer ? 1 : 0,
        now,
        it.noTrade ? 1 : null,
        it.gotAt ?? null,
        it.forgedAt ?? null,
        ...o.params,
      ),
    ],
  }),
  /** A copy taken off its owner for good (Dec 31, the Control Room; control-acts.ts): as the locker's delete, its look kept in `items_gone`. */
  itemOut: (user: string, id: string, crate: string, now: number): Leg => ({
    kind: "item",
    asset: id,
    delta: -1,
    source: crate,
    writes: (o) => copiesGone(user, [id], now, () => o),
  }),
  /** A boss crate bought (row `id`), or opened (taken off). */
  bossCrateIn: (user: string, id: string, crate: string, now: number): Leg => ({
    kind: "boss_crate",
    asset: crate,
    delta: 1,
    source: id,
    writes: (o) => [stmt(`INSERT INTO boss_crates (id, user_id, crate, bought_at) SELECT ?, ?, ?, ? WHERE ${o.sql}`, id, user, crate, now, ...o.params)],
  }),
  bossCrateOut: (user: string, id: string, crate: string): Leg => ({
    kind: "boss_crate",
    asset: crate,
    delta: -1,
    source: id,
    writes: (o) => [stmt(`DELETE FROM boss_crates WHERE id = ? AND user_id = ? AND ${o.sql}`, id, user, ...o.params)],
  }),
  /** A Welcome Crate earned (`games`: the finished games, counted in the same statement), or opened (to `item`, the ride). */
  welcomeIn: (user: string, milestone: number, now: number, games: Cond): Leg => ({
    kind: "welcome",
    asset: String(milestone),
    delta: 1,
    source: null,
    writes: (o) => [
      stmt(`INSERT INTO welcome_crates (user_id, milestone, granted_at, games) SELECT ?, ?, ?, ${games.sql} WHERE ${o.sql}`, user, milestone, now, ...games.params, ...o.params),
    ],
  }),
  /**
   * A purchase's coins still unspent (Nov 26, payments PR 5; purchases.ts): its row's `remaining`, by its ledger reference (`ref`, made
   * at checkout; never the Checkout Session's id). Paid in by creditPurchase with the wallet's coins, taken down by a spend (spendLegs)
   * and to 0 by a refund or a chargeback (takeBackLegs); an item return gives a spend's share back while the purchase is still paid. Its row is already there (made at checkout): the op's guard checks it is, and is the account's.
   */
  purchase: (user: string, ref: string, delta: number, source: string | null = null): Leg => ({
    kind: "purchase",
    asset: ref,
    delta,
    source,
    writes: (o) => [stmt(`UPDATE purchases SET remaining = remaining + ? WHERE ref = ? AND user_id = ? AND ${o.sql}`, delta, ref, user, ...o.params)],
  }),
  /** The Weekly Cup's secret chest won (one per account, ever: the table's key), or opened (to `item`, its ride). */
  eventChestIn: (user: string, event: string, now: number): Leg => ({
    kind: "event_chest",
    asset: event,
    delta: 1,
    source: null,
    writes: (o) => [stmt(`INSERT INTO event_chests (user_id, event_id, granted_at) SELECT ?, ?, ? WHERE ${o.sql}`, user, event, now, ...o.params)],
  }),
  eventChestOut: (user: string, event: string, item: { id: string; def: string }, now: number): Leg => ({
    kind: "event_chest",
    asset: event,
    delta: -1,
    source: item.id,
    writes: (o) => [stmt(`UPDATE event_chests SET opened_at = ?, item_id = ?, def = ? WHERE user_id = ? AND event_id = ? AND opened_at IS NULL AND ${o.sql}`, now, item.id, item.def, user, event, ...o.params)],
  }),
  welcomeOut: (user: string, milestone: number, item: { id: string; def: string }, now: number): Leg => ({
    kind: "welcome",
    asset: String(milestone),
    delta: -1,
    source: item.id,
    writes: (o) => [
      stmt(
        `UPDATE welcome_crates SET opened_at = ?, item_id = ?, def = ? WHERE user_id = ? AND milestone = ? AND opened_at IS NULL AND ${o.sql}`,
        now,
        item.id,
        item.def,
        user,
        milestone,
        ...o.params,
      ),
    ],
  }),
  /**
   * A Forge into your inventory (Dec 17, scoresheets-store.ts: a `forges` row, `id` its own, its tier rolled before the op and stored here,
   * so every attempt of the buy writes the same and a retry reads it). `source`: "buy" (the walrus, for coins) or "quest".
   */
  forgeIn: (user: string, id: string, tier: string, source: "buy" | "quest" | "grant", now: number): Leg => ({
    kind: "forge",
    asset: id,
    delta: 1,
    source,
    writes: (o) => [stmt(`INSERT INTO forges (id, user_id, tier, source, got_at) SELECT ?, ?, ?, ?, ? WHERE ${o.sql}`, id, user, tier, source, now, ...o.params)],
  }),
  /**
   * The Forge Crate (Dec 17; scoresheets.ts, its table in scoresheets-store.ts): got from the Item Forger quest (one per account, ever: the table's key), or opened (to `item`,
   * its one copy, never tradeable).
   */
  forgeCrateIn: (user: string, now: number): Leg => ({
    kind: "forge_crate",
    asset: "",
    delta: 1,
    source: null,
    writes: (o) => [stmt(`INSERT INTO forge_crates (user_id, granted_at) SELECT ?, ? WHERE ${o.sql}`, user, now, ...o.params)],
  }),
  forgeCrateOut: (user: string, item: { id: string; def: string }, now: number): Leg => ({
    kind: "forge_crate",
    asset: "",
    delta: -1,
    source: item.id,
    writes: (o) => [stmt(`UPDATE forge_crates SET opened_at = ?, item_id = ?, def = ? WHERE user_id = ? AND opened_at IS NULL AND ${o.sql}`, now, item.id, item.def, user, ...o.params)],
  }),
  /** The Welcome Champion Capsule (Dec 21; champion-capsule.ts) given, or opened (to the champion `c`). */
  capsuleIn: (user: string, now: number): Leg => ({
    kind: "champion_capsule",
    asset: "",
    delta: 1,
    source: null,
    writes: (o) => [stmt(`INSERT INTO champion_capsules (user_id, granted_at) SELECT ?, ? WHERE ${o.sql}`, user, now, ...o.params)],
  }),
  capsuleOut: (user: string, c: ChampionCopy, now: number): Leg => ({
    kind: "champion_capsule",
    asset: "",
    delta: -1,
    source: championAsset(c),
    writes: (o) => [stmt(`UPDATE champion_capsules SET opened_at = ?, champion = ?, chroma = ? WHERE user_id = ? AND opened_at IS NULL AND ${o.sql}`, now, c.champion, c.chroma, user, ...o.params)],
  }),
  /** A champion in one of his colors, got from the Shop (Dec 21; champions.ts), or free and never tradeable (`noTrade`). Kept for good, but for one the Control Room takes back (championOut). */
  champion: (user: string, c: ChampionCopy, now: number): Leg => ({
    kind: "champion",
    asset: championAsset(c),
    delta: 1,
    source: null,
    writes: (o) => [stmt(`INSERT INTO champions (user_id, champion, chroma, got_at, no_trade) SELECT ?, ?, ?, ?, ? WHERE ${o.sql}`, user, c.champion, c.chroma, now, c.noTrade ? 1 : 0, ...o.params)],
  }),
  /** A champion taken back (Dec 31, the Control Room; control-acts.ts), and off if he was worn in what's no longer owned. */
  championOut: (user: string, c: ChampionCopy): Leg => ({
    kind: "champion",
    asset: championAsset(c),
    delta: -1,
    source: null,
    writes: (o) => [
      stmt(`DELETE FROM champions WHERE user_id = ? AND champion = ? AND chroma = ? AND ${o.sql}`, user, c.champion, c.chroma, ...o.params),
      stmt(
        `DELETE FROM champion_on WHERE user_id = ? AND NOT EXISTS (SELECT 1 FROM champions c WHERE c.user_id = champion_on.user_id AND c.champion = champion_on.champion AND (champion_on.chroma IS NULL OR c.chroma = champion_on.chroma)) AND ${o.sql}`,
        user,
        ...o.params,
      ),
    ],
  }),
  /**
   * A Forge used on a copy of yours (Dec 17): the forge marked used (kept: where it went and the etching it made), and the copy's
   * `forged_at` set, from which a trade waits TRACKERS.forgedTradeDays (core trades.ts). The etching itself goes in with the op's `also`.
   */
  forgeOut: (user: string, id: string, item: string, etching: string, now: number): Leg => ({
    kind: "forge",
    asset: id,
    delta: -1,
    source: item,
    writes: (o) => [
      stmt(`UPDATE forges SET used_at = ?, item_id = ?, etching_id = ? WHERE id = ? AND user_id = ? AND used_at IS NULL AND ${o.sql}`, now, item, etching, id, user, ...o.params),
      stmt(`UPDATE items SET forged_at = ? WHERE id = ? AND user_id = ? AND ${o.sql}`, now, item, user, ...o.params),
    ],
  }),
};

/**
 * A spend of coins (Nov 26, payments PR 5): the price off the wallet, and each purchase the plan draws on off its `remaining` (earned
 * coins first: core's spendPlan, read and guarded by purchases.ts applySpend, which every spend goes through). None for a price of 0.
 */
export function spendLegs(user: string, plan: Pick<SpendPlan, "price" | "draws">, source: string | null = null): Leg[] {
  if (!plan.price) return [];
  return [walletLeg("coins", user, -plan.price, source), ...plan.draws.map((d) => leg.purchase(user, d.ref, -d.take, source))];
}

/**
 * A purchase's coins taken back (Dec 2, payments PR 9; purchases.ts refundCoins and chargeback): `coins` off the wallet (that purchase's
 * own, so never earned first; a chargeback's may take the wallet below zero) and all its unspent coins (`remaining`) off the purchase, so
 * a refunded or charged-back purchase holds none. None for an amount of 0. The only way coins leave the wallet but a spend.
 */
export function takeBackLegs(user: string, ref: string, coins: number, remaining: number, source: string | null = null): Leg[] {
  if (coins < 0 || remaining < 0) throw new Error("ledger: a take-back takes amounts of 0 or more");
  return [...(coins > 0 ? [walletLeg("coins", user, -coins, source)] : []), ...(remaining > 0 ? [leg.purchase(user, ref, -remaining, source)] : [])];
}

/**
 * A chargeback's coins given back when it's undone (Dec 25; purchases.ts undoChargeback): `coins` onto the wallet, and `unspent` of them
 * back to the purchase, as they were before takeBackLegs. None for an amount of 0.
 */
export function giveBackLegs(user: string, ref: string, coins: number, unspent: number, source: string | null = null): Leg[] {
  if (unspent < 0 || unspent > coins) throw new Error("ledger: a give-back's unspent coins are part of its coins");
  return coins > 0 ? [walletLeg("coins", user, coins, source), ...(unspent > 0 ? [leg.purchase(user, ref, unspent, source)] : [])] : [];
}

/**
 * Bonus crates held (given Nov 24 to Dec 23; since then a bonus crate opens on the spot and none is given to hold: core bonus-crate.ts): held where their crate is (a series crate's count in `series_crates`, a boss crate's row in
 * `boss_crates`) under their crate's id with this prefix ("bonus:winter-1", "bonus:boss-tiger"). So each is a count of its own and the
 * ledger's asset, and it closes with an erased account and shows in the account's download as every crate
 * does, with no new column and no migration. Its opening takes it as any crate, and never rolls a bonus (locker.ts openCrate,
 * boss-tokens.ts openBossCrate).
 */
export const BONUS_PREFIX = "bonus:";
/** A bonus crate's stored id: "bonus:winter-1". */
export const bonusAsset = (crate: string) => `${BONUS_PREFIX}${crate}`;
/**
 * A crate we gave that stays with its player (Dec 31, the Control Room; control-acts.ts): held as a bonus crate is, under this prefix, and what
 * comes out of it is never tradeable (its items' no_trade). It rolls a bonus as any crate does, locked too, and opens after the ordinary
 * ones of its kind.
 */
export const GIFT_PREFIX = "gift:";
export const giftAsset = (crate: string) => `${GIFT_PREFIX}${crate}`;
/** A crate's own id, from the id it's stored under. */
export const crateOfAsset = (stored: string) => stored.replace(/^(bonus|gift):/, "");
/** Holdings by stored id, as every crate held by its own id (`all`, bonus and given ones included) and how many of those are bonus ones (`bonus`). */
export function foldBonus(held: Record<string, number>): { all: Record<string, number>; bonus: Record<string, number> } {
  const all: Record<string, number> = {};
  const bonus: Record<string, number> = {};
  for (const [stored, n] of Object.entries(held)) {
    const crate = crateOfAsset(stored);
    all[crate] = (all[crate] ?? 0) + n;
    if (stored.startsWith(BONUS_PREFIX)) bonus[crate] = (bonus[crate] ?? 0) + n;
  }
  return { all, bonus };
}

/** One event: its key, why, its guard, its legs (one account's), and any rows that go with it that aren't balances. */
export interface Op {
  /** The idempotency key: an op with this key applies once, however often it's tried. */
  id: string;
  reason: string;
  now: number;
  /** What must hold for it to apply (it can pay, it's earned), checked as its first leg goes in, in the same transaction. */
  when?: Cond;
  legs: readonly Leg[];
  /** Rows that go with it that aren't balances (a drop's record), written only if it applies. */
  also?: (ours: Cond) => Stmt[];
}

/** What became of an op: this attempt applied it, an earlier one had (a replay: nothing changed now), or its guard refused it. */
export type Outcome = "applied" | "replay" | "refused";

/** An op's statements, for a batch (with `nonce`, this attempt's): used as they are by a caller with a batch of its own (ranked). */
export function opStatements(a: LedgerAccount, op: Op, nonce: string): Stmt[] {
  if (!op.legs.length || op.legs.some((l) => !Number.isInteger(l.delta) || l.delta === 0)) throw new Error(`ledger: op ${op.id} needs legs of whole, non-zero amounts`);
  const ours = cond("EXISTS (SELECT 1 FROM ledger WHERE op_id = ? AND leg = 0 AND nonce = ?)", op.id, nonce);
  const row = (l: Leg, i: number) => [op.id, i, a.account, l.kind, l.asset, l.delta, op.reason, l.source, op.now, nonce];
  const [first, ...rest] = op.legs;
  return [
    stmt(
      `INSERT INTO ledger (${COLS}) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
       WHERE EXISTS (SELECT 1 FROM ledger_accounts WHERE user_id = ? AND account = ?) AND (${op.when?.sql ?? "1"})
       ON CONFLICT (op_id, leg) DO NOTHING`,
      ...row(first!, 0),
      a.user,
      a.account,
      ...(op.when?.params ?? []),
    ),
    ...rest.map((l, i) => stmt(`INSERT INTO ledger (${COLS}) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${ours.sql}`, ...row(l, i + 1), ...ours.params)),
    ...op.legs.flatMap((l) => l.writes(ours)),
    ...(op.also?.(ours) ?? []),
  ];
}

/**
 * A wallet's count taken to 0 in one op (Dec 8: a Battle Tower climb's end takes its tickets; tower.ts endTickets), for a caller's own
 * batch, as opStatements. Its one leg is minus the count as it stands when the leg goes in, read in that same statement, and the wallet
 * moves by the leg as stored, so a buy, sale or pay just before it can't leave the count short or below 0, and one just after finds 0.
 * Nothing is written when the count is 0 already or `when` doesn't hold. Once by `op.id`. Never coins: a coin spend goes through spendLegs.
 */
export function zeroStatements(a: LedgerAccount, kind: Exclude<keyof typeof WALLET_COLUMN, "coins">, op: Pick<Op, "id" | "reason" | "now" | "when"> & { source?: string | null }, nonce: string): Stmt[] {
  const col = WALLET_COLUMN[kind];
  const ours = cond("EXISTS (SELECT 1 FROM ledger WHERE op_id = ? AND leg = 0 AND nonce = ?)", op.id, nonce);
  return [
    stmt(
      `INSERT INTO ledger (${COLS}) SELECT ?, 0, ?, ?, '', -w.${col}, ?, ?, ?, ? FROM wallets w
       WHERE w.user_id = ? AND w.${col} > 0 AND EXISTS (SELECT 1 FROM ledger_accounts WHERE user_id = ? AND account = ?) AND (${op.when?.sql ?? "1"})
       ON CONFLICT (op_id, leg) DO NOTHING`,
      op.id,
      a.account,
      kind,
      op.reason,
      op.source ?? null,
      op.now,
      nonce,
      a.user,
      a.user,
      a.account,
      ...(op.when?.params ?? []),
    ),
    stmt(`UPDATE wallets SET ${col} = ${col} + (SELECT delta FROM ledger WHERE op_id = ? AND leg = 0) WHERE user_id = ? AND ${ours.sql}`, op.id, a.user, ...ours.params),
  ];
}

/**
 * Every tower item an account holds taken to 0 (Dec 8, round 6: a Battle Tower climb's end takes its items too; tower.ts endHoldings), for
 * a caller's own batch, as zeroStatements: one op per item held, `<op.id>:<item>` (as eraseMoves closes each asset), its one leg minus the
 * count as it stands when the leg goes in, read in that same statement, and the count moved by the leg as stored, so a buy, sale or use just
 * before it is taken with the rest and one just after finds none. Nothing is written for an item at 0 or when `when` doesn't hold. Once by key.
 */
export function zeroItemStatements(a: LedgerAccount, op: Pick<Op, "id" | "reason" | "now" | "when"> & { source?: string | null }, nonce: string): Stmt[] {
  const key = (item: string) => `? || ':' || ${item}`;
  return [
    stmt(
      `INSERT INTO ledger (${COLS}) SELECT ${key("t.item")}, 0, ?, 'tower_item', t.item, -t.n, ?, ?, ?, ? FROM tower_items t
       WHERE t.user_id = ? AND t.n > 0 AND EXISTS (SELECT 1 FROM ledger_accounts WHERE user_id = ? AND account = ?) AND (${op.when?.sql ?? "1"})
       ON CONFLICT (op_id, leg) DO NOTHING`,
      op.id,
      a.account,
      op.reason,
      op.source ?? null,
      op.now,
      nonce,
      a.user,
      a.user,
      a.account,
      ...(op.when?.params ?? []),
    ),
    stmt(
      `UPDATE tower_items SET n = n + (SELECT delta FROM ledger WHERE op_id = ${key("tower_items.item")} AND leg = 0)
       WHERE user_id = ? AND EXISTS (SELECT 1 FROM ledger WHERE op_id = ${key("tower_items.item")} AND leg = 0 AND nonce = ?)`,
      op.id,
      a.user,
      op.id,
      nonce,
    ),
  ];
}

/** Whether attempt `nonce` applied op `opId`. */
export async function opOutcome(sql: Sql, opId: string, nonce: string): Promise<Outcome> {
  const row = await sql.first<{ nonce: string }>("SELECT nonce FROM ledger WHERE op_id = ? AND leg = 0", opId);
  return !row ? "refused" : row.nonce === nonce ? "applied" : "replay";
}

/** Applies an op in one batch (one transaction). */
export async function applyOp(sql: Sql, a: LedgerAccount, op: Op): Promise<Outcome> {
  const nonce = newId(9);
  await sql.batch(opStatements(a, op, nonce));
  return opOutcome(sql, op.id, nonce);
}

/**
 * An op's first leg as stored (a replay answers what the first attempt did, e.g. which boss's token dropped, or which match won the Claus
 * Crate: its `source_id`).
 */
export const firstLeg = (sql: Sql, opId: string) =>
  sql.first<{ asset_kind: string; asset_id: string; delta: number; source_id: string | null }>("SELECT asset_kind, asset_id, delta, source_id FROM ledger WHERE op_id = ? AND leg = 0", opId);

/**
 * An owner's copies gone for good (the locker's delete, a take: leg.itemOut), after their ledger legs in the same batch: how each was kept
 * in `items_gone`, each taken off if worn, its etchings, then the copies. `ours(col)`: the copy named by that column is this attempt's.
 */
function copiesGone(user: string, ids: readonly string[], now: number, ours: (col: string) => Cond): Stmt[] {
  const list = JSON.stringify(ids);
  const change = (sql: string, col: string, ...params: unknown[]) => stmt(`${sql} AND ${ours(col).sql}`, ...params, ...ours(col).params);
  return [
    change(
      `INSERT OR IGNORE INTO items_gone (id, user_id, gone_at, def, color, color2, blemish, seed, crate, fischer, created_at, got_at, forged_at, no_trade, etchings)
       SELECT id, user_id, ?, def, color, color2, blemish, seed, crate, fischer, created_at, got_at, forged_at, no_trade,
         (SELECT json_group_array(json_object('id', e.id, 'etching', e.etching, 'slot', e.slot, 'tier', e.tier, 'made', e.made_at,
           'count', e.count + COALESCE((SELECT SUM(g.count) FROM etching_games g WHERE g.etching_id = e.id), 0),
           'moves', e.moves + COALESCE((SELECT SUM(g.moves) FROM etching_games g WHERE g.etching_id = e.id), 0),
           'checks', e.checks + COALESCE((SELECT SUM(g.checks) FROM etching_games g WHERE g.etching_id = e.id), 0))) FROM etchings e WHERE e.item_id = items.id)
       FROM items WHERE user_id = ? AND id IN (SELECT value FROM json_each(?))`,
      "items.id",
      now,
      user,
      list,
    ),
    change("DELETE FROM equipped_items WHERE user_id = ? AND item_id IN (SELECT value FROM json_each(?))", "equipped_items.item_id", user, list),
    // (A crate board on your boards goes off with its copy: the shop's `equipped` row, slot "board", names it (Dec 19). Dec 21.)
    // (Black's place is set free, its row kept: with none it would be White's board. Dec 30.)
    change(`UPDATE equipped SET item_id = '${NO_BOARD}' WHERE user_id = ? AND slot = '${BOARD_SLOT.b}' AND item_id IN (SELECT value FROM json_each(?))`, "equipped.item_id", user, list),
    change(`DELETE FROM equipped WHERE user_id = ? AND slot = '${BOARD_SLOT.w}' AND item_id IN (SELECT value FROM json_each(?))`, "equipped.item_id", user, list),
    // (Its etchings go with it, counts and all: Dec 17, scoresheets. Their games' rows first, while the etchings still name the copy.)
    // (Each by the copies' ids first, so each is a search by its index, never a scan of every etching: the review of #1441, M2.)
    stmt(`DELETE FROM etching_games WHERE etching_id IN (SELECT e.id FROM etchings e WHERE e.item_id IN (SELECT value FROM json_each(?)) AND ${ours("e.item_id").sql})`, list, ...ours("e.item_id").params),
    change("DELETE FROM etchings WHERE item_id IN (SELECT value FROM json_each(?))", "etchings.item_id", list),
    change("DELETE FROM items WHERE user_id = ? AND id IN (SELECT value FROM json_each(?))", "items.id", user, list),
  ];
}

/**
 * Deletes items you own, for good (the locker's hold-to-delete): op `delete:<item id>` each, in one batch, whatever the count (the ids
 * go in as one JSON list). An id that isn't yours, or is gone already, writes nothing. Taken off first if worn.
 */
export async function deleteItems(sql: Sql, a: LedgerAccount, ids: readonly string[], now: number): Promise<void> {
  const nonce = newId(9);
  const ours = (col: string) => `EXISTS (SELECT 1 FROM ledger WHERE op_id = 'delete:' || ${col} AND leg = 0 AND nonce = ?)`;
  await sql.batch([
    stmt(
      `INSERT INTO ledger (${COLS})
       SELECT 'delete:' || id, 0, ?, 'item', id, -1, 'delete', crate, ?, ? FROM items
       WHERE user_id = ? AND id IN (SELECT value FROM json_each(?)) AND EXISTS (SELECT 1 FROM ledger_accounts WHERE user_id = ? AND account = ?)
       ON CONFLICT (op_id, leg) DO NOTHING`,
      a.account,
      now,
      nonce,
      a.user,
      JSON.stringify(ids),
      a.user,
      a.account,
    ),
    ...copiesGone(a.user, ids, now, (col) => cond(ours(col), nonce)),
  ]);
}

/**
 * Copies moving between two accounts in one op (friend trades, Dec 16; trades.ts moveStatements), for a caller's own batch, as opStatements:
 * for each copy a leg out of its giver's ledger account and a leg into its receiver's, so each account's sums stay its balances (the daily
 * check covers trades with no change). The first leg goes in only if `op.when` holds, every copy is still its giver's, both ledger ids
 * are still theirs, and the op isn't there yet (`op.id`: a retry or a race moves the copies once). Every other write goes in only if that
 * first leg is this attempt's: the rest of the legs, the copies taken off if worn (a crate board off its giver's boards too: Dec 21), each
 * copy's owner set to its receiver with `got_at` (when a trade brought it), and `op.also`'s rows.
 */
export function moveCopiesStatements(
  op: Pick<Op, "id" | "reason" | "now" | "also"> & { when: Cond; source: string },
  accounts: readonly LedgerAccount[],
  moves: readonly { item: string; from: string; to: string }[],
  nonce: string,
): Stmt[] {
  if (!moves.length) throw new Error(`ledger: op ${op.id} moves no copies`);
  const account = (u: string) => {
    const a = accounts.find((x) => x.user === u);
    if (!a) throw new Error(`ledger: op ${op.id} has no ledger id for ${u}`);
    return a.account;
  };
  const ours = cond("EXISTS (SELECT 1 FROM ledger WHERE op_id = ? AND leg = 0 AND nonce = ?)", op.id, nonce);
  const owned = JSON.stringify(moves.map((m) => ({ i: m.item, f: m.from })));
  const legs = moves.flatMap((m) => [
    { account: account(m.from), item: m.item, delta: -1 },
    { account: account(m.to), item: m.item, delta: 1 },
  ]);
  const row = (l: (typeof legs)[number], i: number) => [op.id, i, l.account, "item", l.item, l.delta, op.reason, op.source, op.now, nonce];
  const [first, ...rest] = legs;
  const theirs = accounts.map(() => "EXISTS (SELECT 1 FROM ledger_accounts WHERE user_id = ? AND account = ?)").join(" AND ");
  return [
    stmt(
      `INSERT INTO ledger (${COLS}) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
       WHERE (SELECT COUNT(*) FROM items i JOIN json_each(?) j ON i.id = json_extract(j.value, '$.i') AND i.user_id = json_extract(j.value, '$.f')) = ?
         AND ${theirs} AND (${op.when.sql})
       ON CONFLICT (op_id, leg) DO NOTHING`,
      ...row(first!, 0),
      owned,
      moves.length,
      ...accounts.flatMap((a) => [a.user, a.account]),
      ...op.when.params,
    ),
    ...rest.map((l, i) => stmt(`INSERT INTO ledger (${COLS}) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${ours.sql}`, ...row(l, i + 1), ...ours.params)),
    // (By the givers' keys, as the boards below: a search, never a scan of everyone's worn items.)
    stmt(
      `DELETE FROM equipped_items WHERE user_id IN (SELECT value FROM json_each(?)) AND item_id IN (SELECT value FROM json_each(?)) AND ${ours.sql}`,
      JSON.stringify([...new Set(moves.map((m) => m.from))]),
      JSON.stringify(moves.map((m) => m.item)),
      ...ours.params,
    ),
    // (A crate board on its giver's boards: the shop's `equipped` row, slot "board", names the copy (Dec 19). Left, it came on again were the
    // copy traded back (Dec 21). By the givers' keys, so a search, never a scan.)
    // (Black's place is set free, its row kept: with none it would be White's board. Dec 30.)
    ...[`UPDATE equipped SET item_id = '${NO_BOARD}' WHERE slot = '${BOARD_SLOT.b}'`, `DELETE FROM equipped WHERE slot = '${BOARD_SLOT.w}'`].map((change) =>
      stmt(
        `${change} AND user_id IN (SELECT value FROM json_each(?)) AND item_id IN (SELECT value FROM json_each(?)) AND ${ours.sql}`,
        JSON.stringify([...new Set(moves.map((m) => m.from))]),
        JSON.stringify(moves.map((m) => m.item)),
        ...ours.params,
      ),
    ),
    ...moves.map((m) => stmt(`UPDATE items SET user_id = ?, got_at = ? WHERE id = ? AND user_id = ? AND ${ours.sql}`, m.to, op.now, m.item, m.from, ...ours.params)),
    ...(op.also?.(ours) ?? []),
  ];
}

/**
 * Every balance there is, each table's as rows (user_id, asset, n) of one kind: what the ledger's sums must equal. (A boss crate counts
 * by its kind; a Welcome Crate while it's unopened.) One SELECT each: D1 refuses a compound SELECT of more than a few terms, so a
 * statement reads one of these at a time.
 */
const HOLDINGS: readonly { kind: AssetKind; rows: string }[] = [
  { kind: "coins", rows: "SELECT user_id, '' AS asset, coins AS n FROM wallets" },
  { kind: "crates", rows: "SELECT user_id, '' AS asset, crates AS n FROM wallets" },
  { kind: "keys", rows: "SELECT user_id, '' AS asset, crate_keys AS n FROM wallets" },
  { kind: "xp", rows: "SELECT user_id, '' AS asset, xp AS n FROM wallets" },
  { kind: "token", rows: "SELECT user_id, boss AS asset, n FROM boss_tokens" },
  { kind: "shop", rows: "SELECT user_id, item_id AS asset, 1 AS n FROM inventory" },
  { kind: "item", rows: "SELECT user_id, id AS asset, 1 AS n FROM items" },
  { kind: "boss_crate", rows: "SELECT user_id, crate AS asset, COUNT(*) AS n FROM boss_crates GROUP BY user_id, crate" },
  { kind: "welcome", rows: "SELECT user_id, CAST(milestone AS TEXT) AS asset, 1 AS n FROM welcome_crates WHERE opened_at IS NULL" },
  { kind: "series_crate", rows: "SELECT user_id, crate AS asset, n FROM series_crates" },
  { kind: "boss_pick", rows: "SELECT user_id, '' AS asset, boss_picks AS n FROM wallets" },
  // (Each purchase's coins still unspent, Nov 26: a row for every purchase made, 0 until it's paid, by its ledger reference. A kept
  // sales record of a deleted account has none: it's no balance of anyone's.)
  { kind: "purchase", rows: "SELECT user_id, ref AS asset, remaining AS n FROM purchases WHERE ref IS NOT NULL" },
  // (The coin boost, Nov 26.)
  { kind: "boost_crate", rows: "SELECT user_id, '' AS asset, boost_crates AS n FROM wallets" },
  { kind: "boost_min", rows: "SELECT user_id, '' AS asset, boost_minutes AS n FROM wallets" },
  { kind: "crate_bonus", rows: "SELECT user_id, '' AS asset, crate_bonus AS n FROM wallets" },
  // (The Weekly Cup's secret chest while unopened, Dec 3.)
  { kind: "event_chest", rows: "SELECT user_id, event_id AS asset, 1 AS n FROM event_chests WHERE opened_at IS NULL" },
  // (The Battle Tower's Tickets and the items you carry, Dec 5: tower-shop.ts.)
  { kind: "tickets", rows: "SELECT user_id, '' AS asset, tickets AS n FROM wallets" },
  { kind: "tower_item", rows: "SELECT user_id, item AS asset, n FROM tower_items" },
  // (A Forge held, unused, Dec 17: scoresheets-store.ts.)
  { kind: "forge", rows: "SELECT user_id, id AS asset, 1 AS n FROM forges WHERE used_at IS NULL" },
  // (The Forge Crate while unopened, Dec 17: scoresheets.ts, its table in scoresheets-store.ts.)
  { kind: "forge_crate", rows: "SELECT user_id, '' AS asset, 1 AS n FROM forge_crates WHERE opened_at IS NULL" },
  // (Champions in their colors, Dec 21: champions.ts.)
  { kind: "champion", rows: "SELECT user_id, champion || ':' || chroma AS asset, 1 AS n FROM champions" },
  // (The Welcome Champion Capsule while unopened, Dec 21: champion-capsule.ts.)
  { kind: "champion_capsule", rows: "SELECT user_id, '' AS asset, 1 AS n FROM champion_capsules WHERE opened_at IS NULL" },
];
/** One account's balances (`?1`, its id), as rows (kind, asset, n), a table at a time. */
const BALANCES = HOLDINGS.map((h) => `SELECT '${h.kind}' AS kind, asset, n FROM (${h.rows}) WHERE user_id = ?1`);
/** What an account's ledger (`account`, its ledger id) holds of one asset. */
const ledgerSum = (account: string, kind: AssetKind, asset: string) =>
  `COALESCE((SELECT SUM(l.delta) FROM ledger l WHERE l.account = ${account} AND l.asset_kind = '${kind}' AND l.asset_id = ${asset}), 0)`;
/**
 * Each table's differences, every account's at once, as rows (user_id, account, asset, diff: the balance minus the ledger's sum):
 * the assets it holds a balance row of, and those its ledger holds that it has no balance row of. (An account with no ledger id yet:
 * `account` null, and its ledger holds nothing.)
 */
const differences = (h: (typeof HOLDINGS)[number]) => [
  `SELECT b.user_id, k.account, b.asset, b.n - ${ledgerSum("k.account", h.kind, "b.asset")} AS diff
   FROM (${h.rows}) b LEFT JOIN ledger_accounts k ON k.user_id = b.user_id WHERE b.user_id IN (SELECT id FROM users)`,
  `SELECT k.user_id, l.account, l.asset_id AS asset, -SUM(l.delta) AS diff FROM ledger l JOIN ledger_accounts k ON k.account = l.account
   WHERE l.asset_kind = '${h.kind}' AND NOT EXISTS (SELECT 1 FROM (${h.rows}) b WHERE b.user_id = k.user_id AND b.asset = l.asset_id)
   GROUP BY l.account, l.asset_id`,
];

/** Gives an account its ledger id in a batch, if it has none (only an account that exists). */
const ensureAccount = (userId: string) =>
  stmt("INSERT INTO ledger_accounts (user_id, account) SELECT ?1, ?2 WHERE EXISTS (SELECT 1 FROM users WHERE id = ?1) ON CONFLICT (user_id) DO NOTHING", userId, newId());

/**
 * Deleting an account (account-data.ts, its one batch): every balance it holds is closed in the ledger (op `erase:<ledger id>:<asset>`)
 * and its rows go; then its ledger id goes, so its ledger rows stay naming nobody. Its purchases stay (Nov 26: sales records, kept for
 * tax): their unspent coins closed with the rest, each row kept as `keptAs`'s (accounts.ts DELETED_ID, the shared "deleted" account),
 * its ledger reference dropped after the erase's legs (review M1): the row keeps Stripe's ids, which name the buyer, so nothing on it
 * may lead to the ledger rows, and from them to the rest of the account's history.
 */
export function eraseMoves(userId: string, now: number, keptAs: string): Stmt[] {
  const nonce = newId(9);
  return [
    ensureAccount(userId),
    ...BALANCES.map((balance) =>
      stmt(
        `INSERT INTO ledger (${COLS})
         SELECT 'erase:' || k.account || ':' || b.kind || ':' || b.asset, 0, k.account, b.kind, b.asset, -b.n, 'erase', NULL, ?2, ?3
         FROM (${balance}) b, (SELECT account FROM ledger_accounts WHERE user_id = ?1) k WHERE b.n <> 0`,
        userId,
        now,
        nonce,
      ),
    ),
    // (Only the day of a kept sale: its exact time is its credit legs' `created_at`, which would lead back to the account's ledger rows
    // (delta review D1). Its checkout's too: support finds a kept row by its order number, and its credit legs follow its exact
    // `created_at` within minutes (PR 7's delta review D1). As deleting does to results.)
    stmt(
      "UPDATE purchases SET remaining = 0, ref = NULL, paid_at = paid_at - paid_at % 86400000, created_at = created_at - created_at % 86400000, user_id = ? WHERE user_id = ?",
      keptAs,
      userId,
    ),
    ...["wallets", "inventory", "items", "boss_tokens", "boss_crates", "series_crates", "tower_items", "welcome_crates", "event_chests", "forges", "forge_crates", "champions", "champion_capsules", "items_gone", "ledger_accounts"].map((t) => stmt(`DELETE FROM ${t} WHERE user_id = ?`, userId)),
  ];
}

/** A beta tester's starting coins (testers.ts, Dec 23). The mark is internal, so the download calls them what they also are, an admin's grant. */
export const TESTER_REASON = "beta tester";
/** The account's part of "Download my data": every change the ledger holds for it. */
export const ledgerDownload = async (sql: Sql, userId: string) => ({
  changes: await sql.all(
    `SELECT l.asset_kind, l.asset_id, l.delta, CASE l.reason WHEN '${TESTER_REASON}' THEN 'admin grant' ELSE l.reason END AS reason, l.source_id, l.created_at FROM ledger l JOIN ledger_accounts a ON a.account = l.account
     WHERE a.user_id = ? ORDER BY l.created_at, l.op_id, l.leg`,
    userId,
  ),
  /** Items that left the locker for good, as they were (`items_gone`). */
  itemsGone: await sql.all("SELECT id, def, color, color2, blemish, crate, created_at, gone_at FROM items_gone WHERE user_id = ? ORDER BY gone_at, id", userId),
});

/**
 * Where an account's balances and its ledger disagree: each asset whose balance isn't the sum of its ledger's legs, with the
 * difference (balance minus ledger). Empty: they agree. (Balances from before the ledger, and the paths not moved here yet, differ
 * until part II's backfill.)
 */
export async function ledgerMismatches(sql: Sql, userId: string): Promise<{ kind: string; asset: string; diff: number }[]> {
  const sums = new Map<string, { kind: string; asset: string; diff: number }>();
  const add = (r: { kind: string; asset: string; n: number }) => {
    const k = `${r.kind}\u0000${r.asset}`;
    sums.set(k, { kind: r.kind, asset: r.asset, diff: (sums.get(k)?.diff ?? 0) + r.n });
  };
  const legs =
    `SELECT l.asset_kind AS kind, l.asset_id AS asset, -SUM(l.delta) AS n FROM ledger l JOIN ledger_accounts a ON a.account = l.account
     WHERE a.user_id = ? GROUP BY l.asset_kind, l.asset_id`;
  // (All in one trip where the database can: the daily check asks this of up to OPS.ledgerCheck.accounts accounts in one run. Not through
  // reads.ts, which imports this file: a circle leaves whichever loads second with nothing from the other.)
  const asked = [...BALANCES, legs].map((q) => ({ sql: q, params: [userId] }));
  const answers = sql.read ? await sql.read(asked) : await Promise.all(asked.map((a) => sql.all(a.sql, ...a.params)));
  for (const rows of answers) for (const r of rows as { kind: string; asset: string; n: number }[]) add(r);
  return [...sums.values()].filter((s) => s.diff !== 0).sort((a, b) => a.kind.localeCompare(b.kind) || a.asset.localeCompare(b.asset));
}

/**
 * The backfill (part II; the audit of Nov 6, §1): what each account held before its changes went into the ledger. Per account and
 * asset, one leg of the balance minus the ledger's sum (reason `backfill`), keyed `backfill:v1:<ledger id>:<kind>:<asset>`, so a rerun
 * adds nothing, and the two agree from then on. One batch (one transaction), each difference worked out in the statement that writes
 * its leg, so an op landing meanwhile is counted once, before or after. Every account holding anything gets its ledger id first.
 * Answers how many legs it wrote. (The admins' POST /api/admin/ledger/backfill: ops-admin.ts.)
 */
export async function backfillLedger(sql: Sql, now: number): Promise<number> {
  const nonce = newId(9);
  const count = async () => (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ledger WHERE op_id >= 'backfill:' AND op_id < 'backfill;'"))?.n ?? 0;
  const before = await count();
  await sql.batch([
    ...HOLDINGS.map((h) =>
      stmt(
        `INSERT INTO ledger_accounts (user_id, account) SELECT user_id, lower(hex(randomblob(12))) FROM (SELECT DISTINCT user_id FROM (${h.rows}))
         WHERE user_id IN (SELECT id FROM users) ON CONFLICT (user_id) DO NOTHING`,
      ),
    ),
    ...HOLDINGS.flatMap((h) =>
      differences(h).map((diffs) =>
        stmt(
          `INSERT INTO ledger (${COLS})
           SELECT 'backfill:v1:' || d.account || ':${h.kind}:' || d.asset, 0, d.account, '${h.kind}', d.asset, d.diff, 'backfill', NULL, ?1, ?2
           FROM (${diffs}) d WHERE d.account IS NOT NULL AND d.diff <> 0
           ON CONFLICT (op_id, leg) DO NOTHING`,
          now,
          nonce,
        ),
      ),
    ),
  ]);
  return (await count()) - before;
}

/** A day's coins, from the ledger (coinsDay): coins made, and coins taken away, by reason, and their totals. */
export interface CoinsDay {
  /** The XP day (core's xpDayStart) it covers, as its UTC date ("2026-12-02"), from its start to the next day's. */
  day: string;
  minted: Record<string, number>;
  spent: Record<string, number>;
  mintedTotal: number;
  spentTotal: number;
}

/**
 * The XP day before the one holding `now`: every coin leg in the ledger in it, summed by reason, what came in (`minted`: play, rewards,
 * quests, a purchase, an item's return...) apart from what went out (`spent`: the coin shop, a refund's or chargeback's take-back, an
 * erase...). For the daily log line (Dec 3, the money review's section 3: a farm like its issue 1 shows there within a day; the Worker's
 * schedule logs it with the daily ledger check). A guest's merge (until Dec 14) shows on both sides. One read; it scans the day's legs by time, which the
 * ledger has no index for, as the daily check reads the whole ledger too.
 */
export async function coinsDay(sql: Sql, now: number): Promise<CoinsDay> {
  const to = xpDayStart(now);
  const from = to - 86_400_000;
  const rows = await sql.all<{ reason: string; minted: number | null; spent: number | null }>(
    `SELECT reason, SUM(CASE WHEN delta > 0 THEN delta END) AS minted, SUM(CASE WHEN delta < 0 THEN -delta END) AS spent
     FROM ledger WHERE asset_kind = 'coins' AND created_at >= ? AND created_at < ? GROUP BY reason ORDER BY reason`,
    from,
    to,
  );
  const minted: Record<string, number> = {};
  const spent: Record<string, number> = {};
  for (const r of rows) {
    if (r.minted) minted[r.reason] = r.minted;
    if (r.spent) spent[r.reason] = r.spent;
  }
  const total = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  return { day: new Date(from).toISOString().slice(0, 10), minted, spent, mintedTotal: total(minted), spentTotal: total(spent) };
}

/** The schedule's run at `t` (every 15 minutes) is the daily check's: the first in OPS.ledgerCheck.hourUtc. */
export function ledgerCheckDue(t: number): boolean {
  const d = new Date(t);
  return d.getUTCHours() === OPS.ledgerCheck.hourUtc && d.getUTCMinutes() < 15;
}

export interface Disagreement {
  user: string;
  /** Its ledger id (null: none yet, so its ledger holds nothing). */
  account: string | null;
  mismatches: { kind: string; asset: string; diff: number }[];
}
/**
 * The daily check (index.ts, the schedule): accounts whose balances and ledger disagree, found for every account at once (two
 * statements a table), then up to `limit` of them read in full (ledgerMismatches). Empty: they all agree.
 */
export async function ledgerCheck(sql: Sql, limit: number): Promise<Disagreement[]> {
  const users = new Map<string, string | null>();
  for (const h of HOLDINGS) {
    for (const diffs of differences(h)) {
      if (users.size >= limit) break;
      const rows = await sql.all<{ user_id: string; account: string | null }>(`SELECT DISTINCT user_id, account FROM (${diffs}) WHERE diff <> 0 LIMIT ?`, limit - users.size);
      for (const r of rows) users.set(r.user_id, r.account);
    }
  }
  const out: Disagreement[] = [];
  for (const [user, account] of users) out.push({ user, account, mismatches: await ledgerMismatches(sql, user) });
  return out.filter((r) => r.mismatches.length);
}

/**
 * Boingo's claw machine (claw.ts, playClaw: `applyOp(sql, me, clawOp(me, {...}))`, its claw_plays row as `log`).
 *
 * One play: a token of `boss` in (only when one is there), and on a win its crate in, unopened (`crateRow`: the new boss_crates row),
 * keyed by the app's id for the play (`claw:<ledger id>:<request>`: a retry or a double tap plays once); `log`, the play's own row,
 * goes in only if the play applies.
 */
export function clawOp(
  a: LedgerAccount,
  p: { request: string; boss: string; crate: string; won: boolean; crateRow: string; now: number; log?: (ours: Cond) => Stmt[] },
): Op {
  return {
    id: keyFor(opKeys.request("claw", p.request), a),
    reason: "claw",
    now: p.now,
    when: cond("EXISTS (SELECT 1 FROM boss_tokens WHERE user_id = ? AND boss = ? AND n >= 1)", a.user, p.boss),
    legs: [leg.tokens(a.user, p.boss, -1, p.request), ...(p.won ? [leg.bossCrateIn(a.user, p.crateRow, p.crate, p.now)] : [])],
    ...(p.log ? { also: p.log } : {}),
  };
}
