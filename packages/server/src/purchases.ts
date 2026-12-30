import {
  BUY_LINES,
  PAYMENTS,
  REFUND_LINES,
  bandAfter,
  buyAnswer,
  buyMonthStart,
  checkoutLine,
  cleanComment,
  heldAt,
  inRefundWindow,
  isBuyBand,
  minAgeIn,
  packOf,
  refundOffer,
  refundableCoins,
  shopItem,
  spendPlan,
  taxBack,
  type AgeClosed,
  type BuyFacts,
  type BuyStatus,
  type CoinPack,
  type SpendPlan,
  type Unspent,
  SERVER_LINES,
} from "@chessroyale/core";
import type { Sql, Stmt, User } from "./accounts.ts";
import { CLOSED_FOR_AGE, ageClosed, ageReason, keptDays } from "./closings.ts";
import { SIGNED_IN } from "./friends.ts";
import { identityHashes } from "./identity.ts";
import { RateLimiter } from "./limits.ts";
import { heldTradesOff } from "./trades.ts";
import { BOARD_SLOT, NO_BOARD, applyOp, cond, firstLeg, leg, ledgerAccount, newId, opStatements, giveBackLegs, spendLegs, takeBackLegs, type Cond, type Leg, type LedgerAccount, type Op, type Outcome } from "./ledger.ts";
import { isSignedIn, type WaysIn } from "./signed-in.ts";

/**
 * Purchases: bought coins, stored (Nov 26; the payments design's section 2, docs/decisions/2026-11-17-payments-design.md, PR 5 of its
 * build; docs/decisions/2026-11-26-purchases-storage.md; docs/areas/payments.md). One coin on screen; underneath, each purchase keeps
 * its coins still unspent (`remaining`), a balance the ledger moves (asset kind `purchase`, ledger.ts) beside the wallet's coins, by
 * the purchase's own random ledger reference (`ref`), never by Stripe's ids: those name the buyer, and the row outlives the account.
 *   - **Bought** = the sum of `remaining`; **earned** = coins − bought (coinSplit). Every row but a paid one holds 0.
 *   - **Credit once** (creditPurchase, PR 8's webhook will call it): a paid Checkout Session credits its pack's coins, as recorded at
 *     checkout, to the row's account, once (op `pay:<ref>`): a second call pays nothing. No account to credit (deleted, a guest's): the
 *     payment is recorded all the same, `unclaimed`, for PR 8 to refund.
 *   - **Spend earned first** (applySpend, every coin spend): then the oldest purchase's `remaining`, in the spend's own op, each draw
 *     guarded at its read value and earned at its own: a race changes nothing and is retried once.
 *   - **Refundable** (refundable): the `remaining` of purchases paid in the last PAYMENTS.refundDays days, never more than the coins.
 *   - **Guests can't buy** (buyRefusal): checked at checkout (recordCheckout) and again at the credit, in the statement itself.
 *   - **Coin packs on sale** (Dec 3, the money review's first change; salesOpen): PAYMENTS.live is the switch. Off, every Buy is greyed
 *     with "Coin packs aren't on sale yet", no band is asked or stored and no checkout is recorded, the stand-in's included.
 *   - **Who may buy** (Nov 26, PR 6; core's buyAnswer, the whole rule): signed in, buying not paused (PAUSE_PAYMENTS), 16 or older by
 *     the band answered at the first Buy, 16-17 at most PAYMENTS.buyers.minorCapCents a buying month, in the US or Canada, not held, not
 *     closed; one open checkout at a time. buyStatus is the answer the coin screen renders; recordCheckout refuses by the same rule, and its statement holds it too.
 *   - **A closed account's email can't buy again** (Dec 2, Eric; docs/decisions/2026-12-02-closed-email-cant-buy.md): closing an account
 *     keeps its email and Google id hashed (closed_identities) until PAYMENTS.closed.barYears years after its erase (Reopen drops them), and a new account with either
 *     sees the hold's line (core's BuyFacts `barred`). It plays as any other.
 *   - **Deleting an account** keeps its purchase and refund rows as the shared "deleted" account's (sales records, for tax): ledger.ts
 *     eraseMoves closes their unspent coins with every balance and drops each purchase's `ref`; refundsErase drops the comments and
 *     each refund's op id (a new random one) and time of day (one still on its way: once it's settled, SETTLED_DAY), so no kept row leads
 *     to the ledger. "Download my data" has them all.
 * (Only types come from accounts.ts: it imports this file's schema while it loads.)
 */

const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });

export const PURCHASES_SCHEMA = [
  // One row per Checkout Session (Stripe's id), made as the buyer goes to Stripe's page (PR 8), with the pack's coins and price as they
  // were then. `ref`: the purchase's ledger reference (random, made at checkout; review M1): its ledger asset id, the credit's op
  // (`pay:<ref>`) and its legs' source. Stripe's ids never go in the ledger, as they name the buyer; deleting the account sets `ref` to
  // NULL, so the kept row can't be joined to its ledger rows. `remaining`: its coins still unspent, moved only through the ledger
  // (ledger.ts leg.purchase, kind `purchase`): 0 until it's paid, then the pack's coins, down as they're spent or refunded. `status`:
  // pending | paid | unclaimed (paid with no account to credit: deleted, or a guest's; PR 8 refunds it) | expired | refunded |
  // part_refunded | disputed (text, so a later status needs no rebuild). Money in cents, USD (PAYMENTS.currency): `cents` the pack's
  // price before tax, `tax_cents` Stripe Tax's, `refunded_cents` what refunds have returned of `cents`, **before tax** as `cents` is
  // (PR 9 records the pre-tax part of Stripe's refunded amount, which includes tax; the tax refunded with it stays out: the review's
  // M2, so the 16-17 month's SPENT never frees more than a price). `payment_intent` matches Stripe's later events (a refund made in its
  // Dashboard, a dispute) to the row; `card_country` the card's country, as Stripe reports it. Never a card number or an email.
  `CREATE TABLE IF NOT EXISTS purchases (
    session_id TEXT PRIMARY KEY,
    ref TEXT,
    user_id TEXT NOT NULL,
    pack TEXT NOT NULL,
    coins INTEGER NOT NULL CHECK (coins > 0),
    remaining INTEGER NOT NULL DEFAULT 0 CHECK (remaining >= 0 AND remaining <= coins),
    cents INTEGER NOT NULL CHECK (cents > 0),
    tax_cents INTEGER NOT NULL DEFAULT 0,
    payment_intent TEXT,
    card_country TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    refunded_cents INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    paid_at INTEGER
  )`,
  // (An account's purchases, oldest paid first: the spend's read, the refundable read.)
  `CREATE INDEX IF NOT EXISTS purchases_user ON purchases (user_id, paid_at)`,
  `CREATE INDEX IF NOT EXISTS purchases_intent ON purchases (payment_intent)`,
  // (Each ref once; the kept rows' NULLs don't clash.)
  `CREATE UNIQUE INDEX IF NOT EXISTS purchases_ref ON purchases (ref)`,
  // One row per refund or take-back (PR 9 writes them), keyed by its op (the ledger's). `kind`: coins (the player's Refund button) |
  // claim (a parent's or an unauthorized claim, the admins' Refund everything) | dashboard (made in Stripe's Dashboard) | chargeback.
  // `comment`: the refund message's optional text (PAYMENTS.commentMax characters at most); erased with the account, and `op_id` then
  // replaced by a random one (refundsErase), so the kept row can't be joined to the ledger. `status`: pending | sent | void; a chargeback's:
  // lost, or `won` once an admin undid it (undoChargeback: the bank closed the dispute in our favor), its `coins` then given back.
  `CREATE TABLE IF NOT EXISTS refunds (
    op_id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    cents INTEGER NOT NULL DEFAULT 0,
    coins INTEGER NOT NULL DEFAULT 0,
    stripe_ref TEXT,
    status TEXT NOT NULL,
    comment TEXT,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS refunds_user ON refunds (user_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS refunds_session ON refunds (session_id)`,
  // (A refund made in Stripe's Dashboard once by Stripe's refund id (PR 8, Dec 13; dashboardRefund), however many times its webhook comes.)
  `CREATE UNIQUE INDEX IF NOT EXISTS refunds_dashboard ON refunds (stripe_ref) WHERE kind = 'dashboard'`,
  // The admins' payment actions (PR 10, the Payments tab; payments-admin.ts): who (`by`, "admin:<email>"), what (`action`: refund
  // everything, refund in full, lift hold, reopen), when, the account, and what it did (`detail`: amounts, an order number, the hold's or
  // the closing's day; never a ledger ref, an op id or a time of day). Written only when the action changed something. `op_id`: a row
  // written in a refund's own batch (refundEverything, claimSession's `also`) is found by it to say at the end what the action did, and
  // Refund everything's counted row holds `claimall:<ref>` (its count's key, once); NULL for the rest. Deleting the account keeps each row
  // as the shared "deleted" account's with only its day and no op_id (refundsErase), as the refunds it records are kept; a row whose batch
  // comes after the delete is written that way (adminLogRow). (Its op_id needs no COLUMNS entry: the table never shipped without it.)
  // `reason` (Dec 17, PURCHASES_COLUMNS: a trade's reversal, trade-reversal.ts): why, in the admin's own words, for admins alone. It is
  // never in `detail` and never in "Download my data" (purchasesDownload), and a kept row loses it (refundsErase). NULL for the rest.
  `CREATE TABLE IF NOT EXISTS payments_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at INTEGER NOT NULL,
    by TEXT NOT NULL,
    user_id TEXT NOT NULL,
    action TEXT NOT NULL,
    detail TEXT,
    op_id TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS payments_log_user ON payments_log (user_id, at)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS payments_log_op ON payments_log (op_id)`,
  // A closed account's sign-in identities, hashed as fair play hashes a ban's (identity.ts identityHashes: `kind` "email", its address
  // normalized, or "google"), written by the chargeback that closes the account and again as it's erased (closedIdentityRows; Dec 2), so
  // a new account made with either can't buy (buyStatus: `barred`); Reopen deletes them. No account and no address: only the hash and
  // when it was written (`at`, the latest erase's). Kept PAYMENTS.closed.barYears years (the schedule's eraseClosed deletes older rows; buyStatus ignores them meanwhile).
  `CREATE TABLE IF NOT EXISTS closed_identities (
    kind TEXT NOT NULL,
    hash TEXT NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (kind, hash)
  )`,
  // A deleted account's refunds and chargebacks counted and its hold's end (users.refund_count, chargebacks, hold_until), kept by its
  // sign-in identities hashed as closed_identities' (Dec 3, the money review's issue 4; countRows, restoreCounts): Delete account writes
  // them, and the next sign-in with either identity takes them back onto its account, so deleting and signing in again doesn't start
  // the hold or the two chargebacks over. No account and no address; `at`: the delete's time. Kept PAYMENTS.closed.barYears years, as
  // the sales records that hold those refunds and chargebacks (the schedule's eraseClosed deletes older rows; restoreCounts ignores them).
  // `debt` (Dec 23, PURCHASES_COLUMNS): the coins the account was below zero as it was deleted (0: it wasn't), which the next account
  // starts at. `debt_id`: the debt's own random id, the same on the email's row and the Google id's, so it's taken once, by whichever
  // comes back first; NULL with no debt, or once it's taken.
  `CREATE TABLE IF NOT EXISTS payment_counts (
    kind TEXT NOT NULL,
    hash TEXT NOT NULL,
    refund_count INTEGER NOT NULL,
    chargebacks INTEGER NOT NULL,
    hold_until INTEGER,
    at INTEGER NOT NULL,
    PRIMARY KEY (kind, hash)
  )`,
];

/**
 * The account's columns for buying (the payments design's sections 3, 4, 5 and 9; set by PRs 6 and 9, stored from now). Every row
 * from before gets the defaults: no band answered, no refunds or chargebacks, no hold, not closed.
 */
export const PURCHASES_COLUMNS: { table: string; column: string; type: string }[] = [
  // The buyer's age band, as answered at their first Buy ("under-16", "16-17", "18+"; never a birth date) and when. NULL: never asked.
  { table: "users", column: "buy_band", type: "TEXT" },
  { table: "users", column: "buy_band_at", type: "INTEGER" },
  // Refunds and chargebacks together, all time (the quiet flag: the 3rd starts a hold), and the hold's end. NULL: never held.
  { table: "users", column: "refund_count", type: "INTEGER NOT NULL DEFAULT 0" },
  { table: "users", column: "hold_until", type: "INTEGER" },
  // Chargebacks (the 2nd closes the account), and a closed account's when and why. NULL: open.
  { table: "users", column: "chargebacks", type: "INTEGER NOT NULL DEFAULT 0" },
  { table: "users", column: "closed_at", type: "INTEGER" },
  { table: "users", column: "closed_reason", type: "TEXT" },
  // Taps on a greyed Buy while held (at most one a minute counted), for the admins' Payments tab.
  { table: "users", column: "held_taps", type: "INTEGER NOT NULL DEFAULT 0" },
  // The coin screen's heads-up (PR 7, Eric, Dec 2): 1 once its "Don't show this again" was ticked. NULL: it shows at each Buy coins.
  { table: "users", column: "buy_notice_off", type: "INTEGER" },
  // The chargeback message (PR 9; the design's section 4): the chargebacks it has been shown for. It shows once while `chargebacks` is more.
  { table: "users", column: "chargeback_seen", type: "INTEGER NOT NULL DEFAULT 0" },
  // An admin's own words for why (Dec 17: a trade's reversal), read by admins alone: see payments_log above.
  { table: "payments_log", column: "reason", type: "TEXT" },
  // What a chargeback did to its account beside the coins, so it can be undone (Dec 25; undoChargeback): did it count (1 or 0), and the
  // hold's end just before and just after it. NULL: another kind of refund, or a chargeback from before the column. The two times go with
  // the account (refundsErase), as a hold's end leads to its op's time. `stopped`: 1 on a refund of ours whose money a dispute stopped, so
  // undoing the chargeback owes it again; a `void` one without it is owed nothing (the whole payment went back by hand: voidReturned).
  { table: "refunds", column: "counted", type: "INTEGER" },
  { table: "refunds", column: "hold_before", type: "INTEGER" },
  { table: "refunds", column: "hold_after", type: "INTEGER" },
  { table: "refunds", column: "stopped", type: "INTEGER" },
  // A deleted account's balance below zero (Dec 23): see payment_counts above. Every row from before: none.
  { table: "payment_counts", column: "debt", type: "INTEGER NOT NULL DEFAULT 0" },
  { table: "payment_counts", column: "debt_id", type: "TEXT" },
];

/** Why this account can't buy coins, as a guest: "Sign in to buy coins." (the rest of the rule: core's buyAnswer, from buyFacts). */
export function buyRefusal(user: WaysIn): string | null {
  return isSignedIn(user) ? null : BUY_LINES.guest;
}

// ---------------- Who may buy (Nov 26, payments PR 6; docs/decisions/2026-11-26-who-may-buy.md) ----------------

const DAY_MS = 86_400_000;
/** A checkout still open: pending, and made less than PAYMENTS.buyers.checkoutMinutes ago (Stripe's session expires by then). */
const openSince = (now: number) => now - PAYMENTS.buyers.checkoutMinutes * 60_000;

/**
 * This buying month's spend of account ?1 in cents before tax (?2: the month's start, core's buyMonthStart), by checkout: every
 * checkout made since, pending ones too (so one paid but not yet credited counts), less what refunds returned of its price (both
 * before tax; each checkout never below 0, so no slip in that convention frees more than its own price: the review's M2); never one
 * that ended unpaid (`expired`), was paid with no account to credit (`unclaimed`: refunded at once), or is still open (made after ?3,
 * openSince): a new Buy replaces an open checkout (PR 8 expires it first), so it doesn't stand in that Buy's way, and the checkout's
 * statement refuses while one is open anyway.
 */
const SPENT = `COALESCE((SELECT SUM(MAX(cents - refunded_cents, 0)) FROM purchases WHERE user_id = ?1 AND created_at >= ?2 AND status NOT IN ('expired', 'unclaimed')
  AND NOT (status = 'pending' AND created_at > ?3)), 0)`;

/** The wallet's coins of account ?1, in SQL (none yet: 0). */
const WALLET = "COALESCE((SELECT coins FROM wallets WHERE user_id = ?1), 0)";

/** Rows of closed_identities still kept at `now` are written after this (PAYMENTS.closed.barYears years of 365 days). */
export const barCutoff = (now: number) => now - PAYMENTS.closed.barYears * 365 * DAY_MS;

/**
 * SQL true when one of `hashes` (identityHashes) is a closed account's still kept, its parameters numbered from ?`from`: the cutoff
 * (barCutoff), then each kind and hash. No hashes (a guest): false.
 */
function barSql(hashes: [string, string][], from: number): { sql: string; params: unknown[] } {
  if (!hashes.length) return { sql: "0", params: [] };
  const each = hashes.map((_, i) => `(kind = ?${from + 1 + 2 * i} AND hash = ?${from + 2 + 2 * i})`).join(" OR ");
  return { sql: `EXISTS (SELECT 1 FROM closed_identities WHERE at > ?${from} AND (${each}))`, params: hashes.flat() };
}

/**
 * Keep a closed account's sign-in identities (`signIn`, identityHashes) in closed_identities, written `at` now, while the account is
 * closed for its chargebacks as the batch runs (and `when` holds): by the chargeback that closes it (so a new account with the same email can't buy during
 * its 90 days either) and again by its erase (account-data.ts), which refreshes `at` so the barYears count from the erase. Reopen deletes
 * them (payments-admin.ts).
 */
export const closedIdentityRows = (signIn: [string, string][], userId: string, now: number, when: Cond = cond("1")): Stmt[] =>
  signIn.map(([kind, hash]) =>
    stmt(
      `INSERT INTO closed_identities (kind, hash, at) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ? AND closed_at IS NOT NULL AND NOT ${CLOSED_FOR_AGE}) AND ${when.sql}
       ON CONFLICT (kind, hash) DO UPDATE SET at = excluded.at`,
      kind,
      hash,
      now,
      userId,
      ...when.params,
    ),
  );

/**
 * A deleted account's refund and chargeback counts, its hold and its debt (a balance below zero, Dec 23) kept by its sign-in identities
 * (`signIn`, identityHashes) in payment_counts, written `at` now, in Delete account's batch (account-data.ts, the purchases store's
 * erase) while its users row and its wallet are still there (so that store's erase comes before the ledger's): only when there's
 * something to keep. Two deleted accounts with one identity keep the larger of each (Dec 3, the money review's issue 4).
 */
export const countRows = (signIn: [string, string][], userId: string, now: number): Stmt[] => {
  const debtId = newId(12);
  return signIn.map(([kind, hash]) =>
    stmt(
      `INSERT INTO payment_counts (kind, hash, refund_count, chargebacks, hold_until, at, debt, debt_id)
       SELECT ?, ?, refund_count, chargebacks, hold_until, ?, owed, CASE WHEN owed > 0 THEN ? END
       FROM (SELECT refund_count, chargebacks, hold_until, MAX(0, -COALESCE((SELECT coins FROM wallets WHERE user_id = users.id), 0)) AS owed FROM users WHERE id = ?)
       WHERE refund_count > 0 OR chargebacks > 0 OR hold_until IS NOT NULL OR owed > 0
       ON CONFLICT (kind, hash) DO UPDATE SET refund_count = MAX(refund_count, excluded.refund_count), chargebacks = MAX(chargebacks, excluded.chargebacks),
         hold_until = CASE WHEN excluded.hold_until IS NULL THEN hold_until ELSE MAX(COALESCE(hold_until, 0), excluded.hold_until) END, at = excluded.at,
         debt = MAX(debt, excluded.debt), debt_id = CASE WHEN excluded.debt > debt THEN excluded.debt_id ELSE debt_id END`,
      kind,
      hash,
      now,
      debtId,
      userId,
    ),
  );
};

/**
 * A sign-in (accounts.ts signIn, every way): a deleted account's counts kept by this account's email or Google id (payment_counts, countRows)
 * come back onto it, each the larger of the two, the hold's end the later; its chargeback message counts as seen (it was shown on the
 * account that had it). Then they're taken off: the account holds them now. One read when there's nothing (almost every sign-in).
 *
 * Its debt too (Dec 23): the coins come off this account's wallet, below zero if they must, in one ledger op, `debt:<debt_id>`, once ever
 * whichever identity comes back first and however many sign-ins run at once; the same batch clears it from both identities' rows. A row
 * whose debt isn't taken yet is never deleted here, so a sign-in cut off between the two leaves it for the next one. A hold that comes
 * back ends the account's open trades (heldTradesOff).
 */
export async function restoreCounts(sql: Sql, u: Pick<User, "id" | "email" | "google_sub">, now: number): Promise<void> {
  const hashes = await identityHashes(u);
  if (!hashes.length) return;
  const each = hashes.map(() => "(kind = ? AND hash = ?)").join(" OR ");
  const rows = await sql.all<{ refund_count: number; chargebacks: number; hold_until: number | null; debt: number; debt_id: string | null }>(
    `SELECT refund_count, chargebacks, hold_until, debt, debt_id FROM payment_counts WHERE at > ? AND (${each})`,
    barCutoff(now),
    ...hashes.flat(),
  );
  if (!rows.length) return;
  for (const [id, debt] of new Map(rows.flatMap((r) => (r.debt_id && r.debt > 0 ? [[r.debt_id, r.debt] as const] : [])))) {
    const me = await ledgerAccount(sql, u.id);
    if (!me) return;
    await applyOp(sql, me, {
      id: `debt:${id}`,
      reason: "debt",
      now,
      when: cond("EXISTS (SELECT 1 FROM payment_counts WHERE debt_id = ? AND debt = ?)", id, debt),
      legs: [leg.debt(u.id, debt)],
      also: (ours) => [stmt(`UPDATE payment_counts SET debt = 0, debt_id = NULL WHERE debt_id = ? AND ${ours.sql}`, id, ...ours.params)],
    });
  }
  const refunds = Math.max(...rows.map((r) => r.refund_count));
  const chargebacks = Math.max(...rows.map((r) => r.chargebacks));
  const hold = rows.reduce<number | null>((h, r) => (r.hold_until === null ? h : Math.max(h ?? 0, r.hold_until)), null);
  await sql.batch([
    stmt(
      `UPDATE users SET refund_count = MAX(refund_count, ?), chargebacks = MAX(chargebacks, ?), chargeback_seen = MAX(chargeback_seen, ?),
         hold_until = CASE WHEN ? IS NULL THEN hold_until ELSE MAX(COALESCE(hold_until, 0), ?) END WHERE id = ?`,
      refunds,
      chargebacks,
      chargebacks,
      hold,
      hold,
      u.id,
    ),
    heldTradesOff(u.id, now),
    stmt(`DELETE FROM payment_counts WHERE debt_id IS NULL AND (${each})`, ...hashes.flat()),
  ]);
}

/** Is this sign-in (its email or Google id) a closed account's: closed now, or erased less than PAYMENTS.closed.barYears years ago? */
export async function closedBefore(sql: Sql, u: { email: string | null; google_sub: string | null }, now: number): Promise<boolean> {
  const hashes = await identityHashes(u);
  if (!hashes.length) return false;
  const bar = barSql(hashes, 1);
  return !!(await sql.first<{ hit: number }>(`SELECT ${bar.sql} AS hit`, barCutoff(now), ...bar.params))?.hit;
}

/** The account's buying columns as stored, with this month's spend: one read. Null: no such account. */
interface BuyRow extends WaysIn {
  closed_at: number | null;
  hold_until: number | null;
  buy_band: string | null;
  buy_band_at: number | null;
  spent: number;
  /** The wallet's coins (below zero after a chargeback: no Buy, Dec 3). */
  coins: number;
  /** Its email or Google id was a closed account's (closedBefore). */
  barred: boolean;
}
async function readBuyRow(sql: Sql, userId: string, now: number): Promise<BuyRow | null> {
  const row = await sql.first<Omit<BuyRow, "barred">>(
    `SELECT email, google_sub, pass_at, closed_at, hold_until, buy_band, buy_band_at, ${SPENT} AS spent, ${WALLET} AS coins FROM users WHERE id = ?1`,
    userId,
    buyMonthStart(now),
    openSince(now),
  );
  return row && { ...row, barred: await closedBefore(sql, row, now) };
}

/**
 * Coin packs on sale here (Dec 3, the money review's first change: "sales are closed because we said so"): PAYMENTS.live, the switch Eric
 * turns on with the design's PR 12, or a test server's `SALES_TEST` (the e2e's; never production), where the stand-in checkout sells.
 * TEST_SWITCHES alone doesn't open them, so one variable set by mistake on production can't hand out coins. Every route that answers
 * about buying passes it; each function here that takes it defaults to PAYMENTS.live, so a caller that forgets it keeps sales closed.
 */
export const salesOpen = (env: { SALES_TEST?: string }): boolean => PAYMENTS.live || env.SALES_TEST === "1";

/**
 * The facts core's buyAnswer needs, from the account as stored now (never a session's view of it), the request's country, whether
 * PAUSE_PAYMENTS is on (the caller's `isPaused(env, "payments")`: this file has no env) and whether packs are on sale (`salesOpen`).
 */
const factsOf = (row: BuyRow | null, country: string | null, paused: boolean, onSale: boolean, region: string | null): BuyFacts => ({
  onSale,
  signedIn: !!row && !buyRefusal(row),
  paused,
  closed: row?.closed_at != null,
  barred: !!row?.barred,
  holdUntil: row?.hold_until ?? null,
  region,
  coins: row?.coins ?? 0,
  country,
  minAge: minAgeIn(country, region),
  band: isBuyBand(row?.buy_band) ? row.buy_band : null,
  bandAt: isBuyBand(row?.buy_band) ? (row.buy_band_at ?? null) : null,
  spentCents: row?.spent ?? 0,
});

/**
 * May this account buy now, and if not, the exact greyed line (GET /api/buy; PR 7's coin screen renders it as it is: core's
 * BuyStatus). `country`: the request's (`request.cf.country`); unknown is not sold. `region`: its region there, unknown decides nothing (required here and below, as `paused` is, so the typecheck makes every caller say). `paused`: PAUSE_PAYMENTS is on (every route that
 * answers about buying passes `isPaused(env, "payments")`). `onSale`: the switch (`salesOpen(env)`).
 */
export async function buyStatus(sql: Sql, userId: string, country: string | null, now: number, paused = false, onSale = PAYMENTS.live, region: string | null): Promise<BuyStatus> {
  return buyAnswer(factsOf(await readBuyRow(sql, userId, now), country, paused, onSale, region), now);
}

/**
 * The band question's answer (POST /api/buy/band): only the band, worked out on the device from a birth month and year (core's
 * buyBandOf). Taken only when the question is due (buyStatus's `askBand`: never answered, or an under-18 band asked again): the first
 * as given, asked again at most one band up (core's bandAfter), with the time (`buy_band_at`). Asked once: an answer when it isn't due
 * changes nothing. One statement, guarded on the band as read, so two answers at once (two tabs) store one. Not while paused or while
 * packs aren't on sale (no age is asked while nothing can be bought).
 */
export async function answerBand(
  sql: Sql,
  userId: string,
  answer: unknown,
  country: string | null,
  now: number,
  paused = false,
  onSale = PAYMENTS.live,
  region: string | null,
): Promise<{ ok: true; status: BuyStatus } | { ok: false; message: string }> {
  if (!isBuyBand(answer)) return { ok: false, message: BUY_LINES.answer };
  const row = await readBuyRow(sql, userId, now);
  const facts = factsOf(row, country, paused, onSale, region);
  const status = buyAnswer(facts, now);
  if (!status.askBand || !row) return { ok: false, message: status.line ?? BUY_LINES.answered };
  const stored = await sql.first<{ ok: number }>(
    `UPDATE users SET buy_band = ?1, buy_band_at = ?2 WHERE id = ?3 AND ${SIGNED_IN} AND buy_band IS ?4 AND buy_band_at IS ?5 RETURNING 1 AS ok`,
    bandAfter(facts.band, answer),
    now,
    userId,
    row.buy_band,
    row.buy_band_at,
  );
  if (!stored) return { ok: false, message: BUY_LINES.answered };
  return { ok: true, status: await buyStatus(sql, userId, country, now, paused, onSale, region) };
}

/**
 * The question's other answer (Dec 24; core's TOO_YOUNG): the player is under the age for an account where they are, so nothing is bought and
 * the account closes, taken only when the question is due, as a band is. Every session ends; the answer itself isn't stored (its band is
 * cleared, so a Reopen's next Buy asks again), only the closing's reason (closings.ts), and it's erased PLAYER_AGE.closedDays days later as
 * Delete account erases it. The hold is long enough for a mistaken answer to be put right, and the account is used for nothing in it.
 * docs/decisions/2026-12-24-sign-up.md. (The route tells this Worker its sessions ended: api.ts.)
 */
export async function closeForAge(
  sql: Sql,
  userId: string,
  place: { country: string | null; region: string | null },
  now: number,
  paused = false,
  onSale = PAYMENTS.live,
): Promise<{ ok: true; closed: AgeClosed } | { ok: false; message: string }> {
  const row = await readBuyRow(sql, userId, now);
  const status = buyAnswer(factsOf(row, place.country, paused, onSale, place.region), now);
  if (!status.askBand || !row) return { ok: false, message: status.line ?? BUY_LINES.answered };
  const closed = { closed_at: now, closed_reason: ageReason(status.minAge!) };
  await sql.batch([
    stmt(
      `UPDATE users SET closed_at = ?, closed_reason = ?, buy_band = NULL, buy_band_at = NULL
       WHERE id = ? AND ${SIGNED_IN} AND closed_at IS NULL AND buy_band IS ? AND buy_band_at IS ?`,
      closed.closed_at,
      closed.closed_reason,
      userId,
      row.buy_band,
      row.buy_band_at,
    ),
    stmt("DELETE FROM sessions WHERE user_id = ? AND EXISTS (SELECT 1 FROM users WHERE id = ? AND closed_at IS NOT NULL)", userId, userId),
  ]);
  const after = await sql.first<{ closed_at: number | null; closed_reason: string | null }>("SELECT closed_at, closed_reason FROM users WHERE id = ?", userId);
  const told = after?.closed_at ? ageClosed({ closed_at: after.closed_at, closed_reason: after.closed_reason }, now) : null;
  return told ? { ok: true, closed: told } : { ok: false, message: BUY_LINES.answered };
}

/** Taps counted while held: at most one each PAYMENTS.hold.tapGapMs an account (in this Worker instance's memory, as the API's limits). */
const heldTaps = new RateLimiter(1, PAYMENTS.hold.tapGapMs);

/**
 * A greyed Buy tapped while held (POST /api/buy/tap; the design's section 3: "adds 1 to held_taps ... at most once a minute counted"),
 * for the admins' "Buy taps while held". Counted only while the hold lasts (and the account is signed in and open). Answers whether
 * this tap was counted.
 */
export async function heldTap(sql: Sql, userId: string, now: number): Promise<boolean> {
  const row = await sql.first<{ hold_until: number | null }>("SELECT hold_until FROM users WHERE id = ?", userId);
  if (!row?.hold_until || now >= row.hold_until || !heldTaps.hit(userId, now).ok) return false;
  const counted = await sql.first<{ ok: number }>(
    `UPDATE users SET held_taps = held_taps + 1 WHERE id = ? AND hold_until > ? AND closed_at IS NULL AND ${SIGNED_IN} RETURNING 1 AS ok`,
    userId,
    now,
  );
  return !!counted;
}

/**
 * The quiet flag's count (the design's section 3 and call 4), in a refund's batch and a chargeback's (PR 9: refundCoins, chargeback;
 * `guard`, their op's own, so it counts only when they apply): one more refund or chargeback, all time; the PAYMENTS.hold.after-th starts
 * a hold of PAYMENTS.hold.days days, and each one after it starts the days again (never shortening a later end). In the statement, so
 * two at once count two. Item returns don't count (no money moves).
 */
export const holdCount = (userId: string, now: number, guard: Cond = cond("1")): Stmt =>
  stmt(
    `UPDATE users SET refund_count = refund_count + 1,
       hold_until = CASE WHEN refund_count + 1 >= ? THEN MAX(COALESCE(hold_until, 0), ?) ELSE hold_until END
     WHERE id = ? AND ${guard.sql}`,
    PAYMENTS.hold.after,
    now + PAYMENTS.hold.days * DAY_MS,
    userId,
    ...guard.params,
  );

/** The count, for a batch (holdCount), and the hold's other half (Dec 23): once held, the account's open trades end (trades.ts). */
const countToHold = (userId: string, now: number, guard: Cond): Stmt[] => [holdCount(userId, now, guard), heldTradesOff(userId, now)];

/**
 * The account's open checkouts (normally one at most), oldest first: PR 8 expires each at Stripe, then here (expireCheckout), before
 * it makes a new one, so a new Buy replaces an open one rather than waiting for it.
 */
export async function openCheckouts(sql: Sql, userId: string, now: number): Promise<string[]> {
  const rows = await sql.all<{ session_id: string }>(
    "SELECT session_id FROM purchases WHERE user_id = ? AND status = 'pending' AND created_at > ? ORDER BY created_at, session_id",
    userId,
    openSince(now),
  );
  return rows.map((r) => r.session_id);
}

/**
 * A checkout that ended unpaid (PR 8: once Stripe has expired it, at a new Buy or on its `checkout.session.expired` event): no longer
 * open, and its price no longer counts toward the month. Only while pending (a paid one is never undone); answers whether it was.
 */
export async function expireCheckout(sql: Sql, sessionId: string): Promise<boolean> {
  return !!(await sql.first("UPDATE purchases SET status = 'expired' WHERE session_id = ? AND status = 'pending' RETURNING 1 AS ok", sessionId));
}

/** Stripe's Checkout Session ids ("cs_test_…", "cs_live_…"), and a test's: letters, digits and "_", 8 to 255 long. */
const SESSION_ID = /^[A-Za-z0-9_]{8,255}$/;

type CheckoutAnswer = { ok: true; pack: CoinPack } | { ok: false; message: string };

/**
 * The session's row if it was recorded: ours, this pack's and still pending, the pack as stored; else why not. Null: never recorded.
 * One no longer pending (paid, expired: the review's n4) is refused, so a retried checkout never sends the player to a session that
 * has ended.
 */
async function recorded(sql: Sql, userId: string, pack: CoinPack, sessionId: string): Promise<CheckoutAnswer | null> {
  const row = await sql.first<{ user_id: string; pack: string; coins: number; cents: number; status: string }>(
    "SELECT user_id, pack, coins, cents, status FROM purchases WHERE session_id = ?",
    sessionId,
  );
  if (!row) return null;
  if (row.user_id !== userId) return { ok: false, message: SERVER_LINES.notYourCheckout };
  if (row.pack !== pack.id) return { ok: false, message: SERVER_LINES.otherPack };
  if (row.status !== "pending") return { ok: false, message: BUY_LINES.ended };
  return { ok: true, pack: { id: row.pack, coins: row.coins, cents: row.cents } };
}

/** Why a checkout of `pack` is refused now (who may buy, then another checkout open), or null. */
async function refusal(sql: Sql, userId: string, pack: CoinPack, country: string | null, now: number, paused: boolean, onSale: boolean, region: string | null): Promise<string | null> {
  const line = checkoutLine(await buyStatus(sql, userId, country, now, paused, onSale, region), pack.id);
  if (line) return line;
  return (await openCheckouts(sql, userId, now)).length ? BUY_LINES.open : null;
}

/**
 * A checkout begun (checkout.ts startCheckout calls it once Stripe has made the session, with the request's country and
 * `isPaused(env, "payments")`; the stand-in checkout too): the purchase's row, pending, with its pack's coins and price as they are now and its ledger
 * reference (random). Only by the rule (core's buyAnswer: never while packs aren't on sale, a guest's, while paused, a closed or held account's, outside the US and
 * Canada, under 16, past the 16-17 month's cap, nor before the band question is answered when it's due), and with no other checkout of
 * the account's open. The statement holds the rule's stored parts too (the account as it is then; the month's spend; no checkout open),
 * so two Buys at once can't both pass the cap or open two checkouts. Made once: the same session again changes nothing and answers the
 * pack as stored while it's pending (paid or expired since: refused, the review's n4); another pack for the same session is refused
 * (review n2). A refusal answers its line: startCheckout then expires the Stripe session it made.
 */
export async function recordCheckout(
  sql: Sql,
  // (The session's account: the rule reads it as stored now, never this view of it.)
  user: Pick<User, "id"> & WaysIn,
  packId: unknown,
  sessionId: string,
  now: number,
  country: string | null,
  // (Required since PR 8, so the typecheck makes every caller say: `isPaused(env, "payments")`.)
  paused: boolean,
  onSale = PAYMENTS.live,
  region: string | null,
): Promise<CheckoutAnswer> {
  const pack = packOf(packId);
  if (!pack) return { ok: false, message: BUY_LINES.noPack };
  if (!SESSION_ID.test(sessionId)) throw new Error(`recordCheckout: not a session id: ${sessionId.slice(0, 40)}`);
  const had = await recorded(sql, user.id, pack, sessionId);
  if (had) return had;
  const no = await refusal(sql, user.id, pack, country, now, paused, onSale, region);
  if (no) return { ok: false, message: no };
  // (The account as it is now: signed in, open, not held, a band that may buy and, for 16-17, the month's spend with this price under
  // the cap, its coins not below zero (Dec 3); and no checkout of its open. ?1 the account, ?2 the month's start, ?3 the open checkouts' start (both SPENT's too), ?4-?9
  // the row, ?10 the cap, ?11 on the bar (barSql: not a closed account's email or Google id, as this view has them; the stored ones
  // were read just before, and an email is only ever added). The band's time to ask again, the country, the pause and the sale
  // switch were checked just before: time only moves on, and the request's country and the switches it read are the same.)
  const bar = barSql(await identityHashes(user), 11);
  await sql.run(
    `INSERT INTO purchases (session_id, ref, user_id, pack, coins, cents, created_at)
     SELECT ?4, ?5, ?1, ?6, ?7, ?8, ?9
     WHERE EXISTS (
       SELECT 1 FROM users WHERE id = ?1 AND ${SIGNED_IN} AND closed_at IS NULL AND (hold_until IS NULL OR hold_until <= ?9)
         AND (buy_band = '18+' OR (buy_band = '16-17' AND ${SPENT} + ?8 <= ?10)) AND ${WALLET} >= 0
     )
     AND NOT EXISTS (SELECT 1 FROM purchases WHERE user_id = ?1 AND status = 'pending' AND created_at > ?3)
     AND NOT ${bar.sql}
     ON CONFLICT (session_id) DO NOTHING`,
    user.id,
    buyMonthStart(now),
    openSince(now),
    sessionId,
    newId(),
    pack.id,
    pack.coins,
    pack.cents,
    now,
    PAYMENTS.buyers.minorCapCents,
    ...(bar.params.length ? [barCutoff(now), ...bar.params] : []),
  );
  return (await recorded(sql, user.id, pack, sessionId)) ?? { ok: false, message: (await refusal(sql, user.id, pack, country, now, paused, onSale, region)) ?? BUY_LINES.retry };
}

/**
 * A paid Checkout Session, as PR 8's webhook (or the return trip's check) reads it from Stripe. The coins and the buyer come from our
 * row, never from it: it carries no account (the director's call on review M1, Nov 26: the ledger id never goes to Stripe as
 * `client_reference_id`; our row maps the session to its account).
 */
export interface PaidSession {
  /** Its id: our purchase row's key. */
  id: string;
  /** Its `payment_status` is "paid". */
  paid: boolean;
  /** `amount_subtotal`, before tax: must be the price recorded at checkout. */
  subtotalCents: number;
  /** `total_details.amount_tax`. */
  taxCents: number;
  /** Its currency (Stripe's lowercase code): must be PAYMENTS.currency. */
  currency: string;
  paymentIntent: string | null;
  /** The card's country (two letters), as Stripe reports it. */
  cardCountry: string | null;
}

/**
 * What a credit did: paid now, paid before (a second call pays nothing), or why it paid nothing. `gone`, `guest` and `closed`: no
 * account to credit (deleted, or merged away before Dec 14; a guest's; closed since the checkout, PR 6: a closed account can't buy), and the row says
 * what's to do: `unclaimed`, the payment recorded just now or before (PR 8 refunds it at once); `paid`, the coins were credited before.
 */
export type Credit =
  | { ok: true; credited: "now" | "before"; coins: number; user: string }
  | { ok: false; why: "unknown" | "unpaid" | "mismatch" | "guest" | "gone" | "closed" | "country" | "not-pending" };
type NoCredit = "gone" | "guest" | "closed" | "country";

/** The credit's op id: one per purchase, by its ledger reference (`pay:<ref>`; the design's `pay:<session>` before review M1). */
export const creditOpId = (ref: string) => `pay:${ref}`;

/** The payment on its row (when, the tax, the payment intent, the card's country) and its status, if `guard` holds. */
const paidRow = (s: PaidSession, now: number, status: "paid" | "unclaimed", guard: Cond): Stmt =>
  stmt(
    `UPDATE purchases SET status = ?, paid_at = ?, tax_cents = ?, payment_intent = ?, card_country = ? WHERE session_id = ? AND ${guard.sql}`,
    status,
    now,
    Number.isFinite(s.taxCents) ? Math.max(0, Math.round(s.taxCents)) : 0,
    s.paymentIntent,
    s.cardCountry,
    s.id,
    ...guard.params,
  );

/** Why an account can't be credited: gone (deleted, or merged into another before Dec 14), a guest's, or closed (PR 6). Null: it can. */
async function nobodyToCredit(sql: Sql, userId: string): Promise<NoCredit | null> {
  const user = await sql.first<WaysIn & { closed_at: number | null }>("SELECT email, google_sub, pass_at, closed_at FROM users WHERE id = ?", userId);
  return !user ? "gone" : buyRefusal(user) ? "guest" : user.closed_at !== null ? "closed" : null;
}

/**
 * Paid, with no account to credit (deleted since the checkout, or a guest's; review m1; closed since, PR 6), or paid with a card from
 * outside PAYMENTS.buyers.countries (PR 8; the design's section 9: "a card from elsewhere is refunded at once, never credited"), or paid
 * though its row was marked expired (a checkout we had closed), or paid in an amount or currency that isn't the row's (`mismatch`; PR 8's
 * review, M1): no coins, `remaining` stays 0, but the payment is recorded (the sales record must match Stripe's charge, and its payment
 * intent finds a later dispute or Dashboard refund), as `unclaimed`, in one statement, only while the row is pending or expired. Its
 * caller refunds it at once, the whole payment (checkout.ts applySession: refundUnclaimed, by the row's status).
 */
async function unclaimed(sql: Sql, s: PaidSession, now: number, why: NoCredit | "not-pending" | "mismatch"): Promise<Credit> {
  const record = paidRow(s, now, "unclaimed", cond("status IN ('pending', 'expired')"));
  await sql.run(record.sql, ...record.params);
  return { ok: false, why };
}

/**
 * Credits a paid Checkout Session's coins (PR 8: checkout.ts settle, from the webhook, the return check and the sweep; the stand-in
 * checkout) to its row's account: one ledger op, `pay:<ref>` (reason `purchase`), its coins into the wallet and into the purchase's `remaining`, the row marked
 * paid (when, the tax, the payment intent, the card's country) in the same batch. Once: a second call, or two at once, pay nothing more
 * (`before`). Nothing at all for a session we never recorded or one not paid. No coins for one whose price or currency isn't the row's
 * (`mismatch`), a guest's, an account gone or closed since (`guest`, `gone`, `closed`), or a card from outside the countries we sell in
 * (`country`): the payment is recorded, `unclaimed`, and its caller refunds it at once (so it doesn't sit pending, nor the sweep re-read it). Nothing for a purchase no longer pending (`not-pending`; one
 * marked expired is recorded `unclaimed` too). (A hold started since doesn't stop it: the hold stops new checkouts, not one paid for.)
 */
export async function creditPurchase(sql: Sql, s: PaidSession, now: number): Promise<Credit> {
  const row = await sql.first<{ user_id: string; ref: string | null; coins: number; cents: number; status: string }>("SELECT user_id, ref, coins, cents, status FROM purchases WHERE session_id = ?", s.id);
  if (!row) return { ok: false, why: "unknown" };
  if (row.ref && (await firstLeg(sql, creditOpId(row.ref)))) return { ok: true, credited: "before", coins: row.coins, user: row.user_id };
  if (!s.paid) return { ok: false, why: "unpaid" };
  // (PR 8's review, M1: a price or currency not the row's is never credited, and the payment goes back whole.)
  if (s.currency.toLowerCase() !== PAYMENTS.currency || s.subtotalCents !== row.cents) return unclaimed(sql, s, now, "mismatch");
  // (PR 8: a card from outside the countries we sell in, or one Stripe gave no country for, is never credited: recorded to refund at once.)
  if (!PAYMENTS.buyers.countries.includes(s.cardCountry ?? "")) return unclaimed(sql, s, now, "country");
  // (Paid though we had marked its checkout expired: no coins (a new Buy had replaced it, and the month's cap counted without it).)
  if (row.status === "expired") return unclaimed(sql, s, now, "not-pending");
  // (No ref: a deleted account's kept row, which has no users row either.)
  const no = await nobodyToCredit(sql, row.user_id);
  const me = no || !row.ref ? null : await ledgerAccount(sql, row.user_id);
  if (!me || !row.ref) return unclaimed(sql, s, now, no ?? "gone");
  const ref = row.ref;
  const done = await applyOp(sql, me, {
    id: creditOpId(ref),
    reason: "purchase",
    now,
    when: cond(
      `EXISTS (SELECT 1 FROM purchases WHERE session_id = ? AND ref = ? AND user_id = ? AND status = 'pending' AND remaining = 0)
       AND EXISTS (SELECT 1 FROM users WHERE id = ? AND ${SIGNED_IN} AND closed_at IS NULL)`,
      s.id,
      ref,
      me.user,
      me.user,
    ),
    legs: [leg.coins(me.user, row.coins, ref), leg.purchase(me.user, ref, row.coins, ref)],
    also: (ours) => [paidRow(s, now, "paid", ours)],
  });
  if (done !== "refused") return { ok: true, credited: done === "applied" ? "now" : "before", coins: row.coins, user: me.user };
  // (Refused: the account went or signed out of its identity since, or the purchase isn't pending any more.)
  const after = await nobodyToCredit(sql, me.user);
  return after ? unclaimed(sql, s, now, after) : { ok: false, why: "not-pending" };
}

/** A purchase with coins still unspent, as read with the coins. */
interface Held {
  session_id: string;
  ref: string;
  pack: string;
  coins: number;
  remaining: number;
  cents: number;
  tax_cents: number;
  paid_at: number;
}

/** An account's coins and every purchase with coins still unspent, in one statement (the two as of the same moment). */
async function readCoins(sql: Sql, userId: string): Promise<{ coins: number; held: Held[] }> {
  const rows = await sql.all<{ wallet: number } & { [K in keyof Held]: Held[K] | null }>(
    `SELECT w.coins AS wallet, p.session_id, p.ref, p.pack, p.coins, p.remaining, p.cents, p.tax_cents, p.paid_at
     FROM (SELECT COALESCE((SELECT coins FROM wallets WHERE user_id = ?1), 0) AS coins) w
     LEFT JOIN purchases p ON p.user_id = ?1 AND p.remaining > 0
     ORDER BY p.paid_at, p.ref`,
    userId,
  );
  return {
    coins: rows[0]?.wallet ?? 0,
    held: rows.flatMap(({ wallet: _, ...p }) => (p.session_id !== null && p.ref !== null ? [{ ...p, paid_at: p.paid_at ?? 0 } as Held] : [])),
  };
}
const unspentOf = (h: Held): Unspent => ({ ref: h.ref, remaining: h.remaining, paidAt: h.paid_at });

/** An account's coins and every purchase's coins still unspent, in one read (one statement: the two as of the same moment). */
export async function coinState(sql: Sql, userId: string): Promise<{ coins: number; unspent: Unspent[] }> {
  const { coins, held } = await readCoins(sql, userId);
  return { coins, unspent: held.map(unspentOf) };
}

/** One coin on screen; underneath, what's bought (every purchase's unspent coins) and earned (the rest; below 0 only after a take-back). */
export async function coinSplit(sql: Sql, userId: string): Promise<{ coins: number; bought: number; earned: number }> {
  const { coins, unspent } = await coinState(sql, userId);
  const bought = unspent.reduce((n, u) => n + u.remaining, 0);
  return { coins, bought, earned: coins - bought };
}

const and = (...cs: Cond[]): Cond => cond(cs.map((c) => `(${c.sql})`).join(" AND "), ...cs.flatMap((c) => c.params));
const COINS = "COALESCE((SELECT coins FROM wallets WHERE user_id = ?), 0)";
const BOUGHT = "COALESCE((SELECT SUM(remaining) FROM purchases WHERE user_id = ?), 0)";

/**
 * A spend's guard. Drawing on no purchase: the coins are there and earned covers the price. Drawing on purchases: the coins and earned
 * are both as read (so bought is too: a grant, a spend or a give-back to an older purchase since is seen, review n1, and it's planned
 * again), and each purchase drawn on still holds what was read: the draws go in as one JSON list of [ref, remaining as read], so the guard
 * binds 7 values however many purchases a spend draws on (D1 allows 100 a statement; the audit's item 8, Dec 6).
 */
export function spendGuard(user: string, plan: SpendPlan): Cond {
  if (!plan.price) return cond("1");
  if (!plan.draws.length) return and(cond(`${COINS} >= ?`, user, plan.price), cond(`${COINS} - ${BOUGHT} >= ?`, user, user, plan.price));
  return and(
    cond(`${COINS} = ?`, user, plan.coins),
    cond(`${COINS} - ${BOUGHT} = ?`, user, user, plan.earned),
    cond(
      "NOT EXISTS (SELECT 1 FROM json_each(?) d WHERE NOT EXISTS (SELECT 1 FROM purchases WHERE ref = json_extract(d.value, '$[0]') AND user_id = ? AND remaining = json_extract(d.value, '$[1]')))",
      JSON.stringify(plan.draws.map((d) => [d.ref, d.was])),
      user,
    ),
  );
}

/** A spend for an op: its guard (`when`, to add to the op's own) and its legs (after the op's own first leg). */
export interface Spend {
  when: Cond;
  legs: Leg[];
}

/**
 * Every coin spend (Nov 26): `price` coins, earned first, then the oldest purchase's unspent coins (core's spendPlan), as part of the
 * op `build` makes (its id the same each try: a replay is still one). Read, planned and applied; refused by a race (a grant, a spend
 * or a refund since the read: the coins read again differ), it's planned again from that read, once. Refused with the coins as they
 * were, it was the op's own guard (the item is yours already): not tried again. Answers the op's outcome, or "short": not enough coins
 * as last read.
 */
export async function applySpend(sql: Sql, me: LedgerAccount, price: number, build: (spend: Spend) => Op): Promise<Outcome | "short"> {
  let done: Outcome = "refused";
  let read = "";
  for (let attempt = 0; attempt < 2 && done === "refused"; attempt++) {
    const state = await coinState(sql, me.user);
    const plan = spendPlan(state.coins, state.unspent, price);
    if (!plan) return "short";
    if (JSON.stringify(state) === read) return "refused";
    read = JSON.stringify(state);
    done = await applyOp(sql, me, build({ when: spendGuard(me.user, plan), legs: spendLegs(me.user, plan) }));
  }
  return done;
}

/** A purchase that can be refunded now (PR 9's Purchases page lists them): its coins still unspent, and what it cost. */
export interface RefundablePurchase {
  session: string;
  pack: string;
  coins: number;
  remaining: number;
  cents: number;
  taxCents: number;
  paidAt: number;
}

/**
 * Refundable now (Eric, Nov 17: "Refunds should be hassle free"; the design: unspent bought coins within 14 days): the total, the
 * `remaining` of purchases paid in the last PAYMENTS.refundDays days but never more than the coins (core's refundableCoins), and those
 * purchases (each one's own unspent coins: how a total under them is shared out is PR 9's), both from one read (review n4). For the
 * profile's "Refundable N" (PR 7) and the Refund buttons (PR 9).
 */
export async function refundable(sql: Sql, userId: string, now: number): Promise<{ coins: number; purchases: RefundablePurchase[] }> {
  const { coins, held } = await readCoins(sql, userId);
  return {
    coins: refundableCoins(coins, held.map(unspentOf), now),
    purchases: held
      .filter((h) => inRefundWindow(h.paid_at, now))
      .map((h) => ({ session: h.session_id, pack: h.pack, coins: h.coins, remaining: h.remaining, cents: h.cents, taxCents: h.tax_cents, paidAt: h.paid_at })),
  };
}

/** The account's part of "Download my data": every purchase (pending ones too) and every refund, comments included. */
export const purchasesDownload = async (sql: Sql, userId: string) => ({
  purchases: await sql.all(
    `SELECT session_id, ref, pack, coins, remaining, cents, tax_cents, payment_intent, card_country, status, refunded_cents, created_at, paid_at
     FROM purchases WHERE user_id = ? ORDER BY created_at, session_id`,
    userId,
  ),
  refunds: await sql.all("SELECT session_id, kind, cents, coins, stripe_ref, status, comment, counted, hold_before, hold_after, stopped, created_at FROM refunds WHERE user_id = ? ORDER BY created_at, op_id", userId),
  // (What an admin did to the account's payments, PR 10: what and when, never which admin, as chat moderation's download leaves out who.
  // Never `reason` either (Dec 17): an admin's own words for why, which may say what someone else told support. The privacy policy says
  // the reasons behind moderators' decisions come from a person, by email.)
  adminActions: await sql.all("SELECT at, action, detail FROM payments_log WHERE user_id = ? ORDER BY at, id", userId),
});

/**
 * Deleting an account (account-data.ts): its refunds stay as `keptAs`'s (the shared "deleted" account), for tax, without the comment
 * (the player's own words), and each under a new random op id (`deleted:<hex>`): the old one is its ledger op's, which would lead back
 * to the account's ledger rows (review M1); only its day kept, as its exact time is its op's (delta D1). One whose money is still on its
 * way (`pending`) keeps its time until it's settled (SETTLED_DAY), as the retry's hours and Stripe's check for a refund made by hand since
 * count from it (Dec 23). Stripe's refund id (`stripe_ref`) and the session stay, to match its later events. Its
 * purchases are kept by the ledger's part (ledger.ts eraseMoves: their unspent coins closed first, their `ref` dropped). The admins' log of
 * its payments (payments_log) is kept the same way, without the account and with only the day.
 */
export const refundsErase = (userId: string, keptAs: string): Stmt[] => [
  stmt(
    `UPDATE refunds SET op_id = 'deleted:' || lower(hex(randomblob(12))), user_id = ?, comment = NULL, hold_before = NULL, hold_after = NULL,
       created_at = CASE WHEN status = 'pending' THEN created_at ELSE created_at - created_at % 86400000 END WHERE user_id = ?`,
    keptAs,
    userId,
  ),
  // (The admins' actions on its payments (PR 10) stay as `keptAs`'s too, with only their day: a refund's exact time is its ledger op's.
  // Their op_id goes: Refund everything's holds a ledger ref. Their details carry no time of day: payments-admin.ts writes only days.
  // The admin's own words for why go too (Dec 17, `reason`): free text that may be about the person deleting.)
  stmt("UPDATE payments_log SET user_id = ?, at = at - at % 86400000, op_id = NULL, reason = NULL WHERE user_id = ?", keptAs, userId),
];

/** The shared deleted account (accounts.ts DELETED_ID; written here so this file needs nothing of accounts.ts at run time). */
const DELETED = "deleted";
/**
 * In the SET of every statement that settles a pending refund (sent, settled by hand, or void): a deleted account's then keeps only its
 * day, as refundsErase leaves the rest (Dec 23). A live account's keeps its time.
 */
const SETTLED_DAY = `created_at = CASE WHEN user_id = '${DELETED}' THEN created_at - created_at % 86400000 ELSE created_at END`;

/**
 * A deleted account's sales records erased once they're PAYMENTS.salesKeepYears old (Dec 3, the money review: the privacy policy says
 * how long; the Worker's schedule, index.ts): the shared deleted account's purchases (never a live account's; each with no `ref` and
 * nothing unspent, as deleting leaves them), refunds and the admins' log rows, each by its own day, at most
 * PAYMENTS.salesErasePerRun of each a run. A Stripe dispute can't come years later, so nothing still needs them.
 */
export async function eraseOldSales(sql: Sql, now: number): Promise<void> {
  const cutoff = now - PAYMENTS.salesKeepYears * 365 * DAY_MS;
  const n = PAYMENTS.salesErasePerRun;
  await sql.batch([
    stmt("DELETE FROM refunds WHERE rowid IN (SELECT rowid FROM refunds WHERE user_id = ? AND created_at <= ? LIMIT ?)", DELETED, cutoff, n),
    stmt(
      "DELETE FROM purchases WHERE rowid IN (SELECT rowid FROM purchases WHERE user_id = ? AND ref IS NULL AND remaining = 0 AND COALESCE(paid_at, created_at) <= ? LIMIT ?)",
      DELETED,
      cutoff,
      n,
    ),
    stmt("DELETE FROM payments_log WHERE rowid IN (SELECT rowid FROM payments_log WHERE user_id = ? AND at <= ? LIMIT ?)", DELETED, cutoff, n),
  ]);
}

/**
 * An admin's row in payments_log (PR 10: payments-admin.ts's actions, and refundEverything's), for the batch of the change it records and
 * written only when `guard` holds (the change applies): who (`by`), when, the account, what, and what it did (`detail`: days, never a time
 * of day, since a kept row's time is cut to its day when the account goes; PR 10's review, finding 2). `opId`: a SQL value, to find the
 * row again and say what happened in the end. The batch itself checks that the account is still there: one deleted since the action read
 * it (a delete between the read and this batch) gets its row as refundsErase leaves a kept one, the shared deleted account's with only the
 * day and no op_id (PR 10's delta review, finding 1). A row that is the deleted account's already (a kept sale's Refund in full) is written
 * as it is. `reason` (Dec 17): the admin's own words for why, kept apart from `detail` because only admins read it ("Download my data"
 * gives `detail`, never this); a row written for an account deleted meanwhile has none, as refundsErase leaves a kept one.
 */
export function adminLogRow(by: string, userId: string, action: string, detail: string, now: number, guard: Cond, opId: Cond = cond("NULL"), reason: string | null = null): Stmt {
  const live = userId === DELETED ? cond("1") : cond("EXISTS (SELECT 1 FROM users WHERE id = ?)", userId);
  return stmt(
    `INSERT INTO payments_log (at, by, user_id, action, detail, op_id, reason)
     SELECT CASE WHEN live THEN ? ELSE ? END, ?, CASE WHEN live THEN ? ELSE ? END, ?, ?, CASE WHEN live THEN ${opId.sql} END, CASE WHEN live AND ? <> ? THEN ? END
     FROM (SELECT ${live.sql} AS live) WHERE ${guard.sql}`,
    now,
    now - (now % DAY_MS),
    by,
    userId,
    DELETED,
    action,
    detail,
    ...opId.params,
    userId,
    DELETED,
    reason,
    ...live.params,
    ...guard.params,
  );
}

/** Does the coin screen open with its heads-up (PR 7; Eric, Dec 2)? Yes until its "Don't show this again" is ticked. */
export async function buyHeadsUp(sql: Sql, userId: string): Promise<boolean> {
  return (await sql.first<{ off: number | null }>("SELECT buy_notice_off AS off FROM users WHERE id = ?", userId))?.off !== 1;
}

/** The heads-up's "Don't show this again", ticked (POST /api/buy/heads-up): never shown to this account again. */
export async function buyHeadsUpOff(sql: Sql, userId: string): Promise<void> {
  await sql.run("UPDATE users SET buy_notice_off = 1 WHERE id = ?", userId);
}

/**
 * A purchase's order number (review M1, Dec 2): the first 12 bytes of its checkout session's SHA-256, in capitals and fours
 * ("3F9A-0C21-B7E4-D5A6-F0E1-C2B3"), so it reads aloud and copies cleanly. It's what the player sees and emails support. It's never the
 * ledger `ref`, which is never shown, emailed or sent to Stripe: deleting an account drops a kept sale's `ref` so that nothing naming the
 * buyer leads to its ledger rows, and an order number in our inbox would undo that. The session stays on the kept row, and Stripe
 * already knows it, so this number links nothing new. docs/decisions/2026-12-02-coin-screen.md, call 4.
 */
export async function orderNumber(sessionId: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sessionId))).slice(0, 12);
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return (hex.match(/.{4}/g) ?? []).join("-");
}

/** An order number as a player may type it (any case, spaces or dashes), as `orderNumber` writes it; null if it can't be one. */
export function cleanOrder(typed: string): string | null {
  const hex = typed.replace(/[\s-]/g, "").toUpperCase();
  return /^[0-9A-F]{24}$/.test(hex) ? (hex.match(/.{4}/g) ?? []).join("-") : null;
}

/** A paid purchase as support finds it by its order number (findOrder): no `ref`, which support never needs to see. */
export interface OrderFound {
  sessionId: string;
  userId: string;
  pack: string;
  coins: number;
  cents: number;
  status: string;
  paidAt: number;
  paymentIntent: string | null;
}

/**
 * Support finds a purchase by the order number a player emails (the admins' tab, PR 10, calls it): every paid purchase's session
 * hashed until one matches, a deleted account's kept sale too (its `userId` is then the shared "deleted" account). A scan, which is
 * fine at support's pace; null if none matches.
 */
export async function findOrder(sql: Sql, typed: string): Promise<OrderFound | null> {
  const order = cleanOrder(typed);
  if (!order) return null;
  const rows = await sql.all<{ session_id: string; user_id: string; pack: string; coins: number; cents: number; status: string; paid_at: number; payment_intent: string | null }>(
    "SELECT session_id, user_id, pack, coins, cents, status, paid_at, payment_intent FROM purchases WHERE paid_at IS NOT NULL",
  );
  for (const r of rows)
    if ((await orderNumber(r.session_id)) === order)
      return { sessionId: r.session_id, userId: r.user_id, pack: r.pack, coins: r.coins, cents: r.cents, status: r.status, paidAt: r.paid_at, paymentIntent: r.payment_intent };
  return null;
}

/**
 * One purchase as the Purchases page shows it: its order number (orderNumber, from its session), the pack, what it cost, its status, when
 * paid, and its Refund (PR 9; core's refundOffer): what a refund gives back now (`refund`), or why it can't (`refundLine`: its greyed
 * Refund's line).
 */
export interface PurchaseLine {
  order: string;
  pack: string;
  coins: number;
  cents: number;
  /** paid, refunded, part_refunded or disputed (unclaimed is never an account's own; pending and expired weren't paid). */
  status: string;
  paidAt: number;
  refund: { coins: number; cents: number } | null;
  refundLine: string | null;
}

/** The Purchases page's read (GET /api/buy/purchases). */
export interface PurchasesAnswer {
  coins: number;
  refundable: number;
  purchases: PurchaseLine[];
  /** Item returns (PR 9): how many are left and the items that can be returned. */
  returns: { left: number; items: ReturnableItem[] };
}

/**
 * The Purchases page and the profile's line (GET /api/buy/purchases): the coins, how many are refundable now (`refundable`'s total;
 * 0 while the account is held, as every Refund is then greyed), and every paid purchase of this account's only, newest first, each with its Refund (core's refundOffer, from the coins as read with
 * the purchases); and the item returns. A checkout never paid (pending, expired) isn't a purchase and isn't listed. Each one's order
 * number comes from its session, never its `ref` (review M1).
 */
export async function purchaseList(sql: Sql, userId: string, now: number): Promise<PurchasesAnswer> {
  const [{ coins, held }, rows, returns] = await Promise.all([readCoins(sql, userId), ownPurchases(sql, userId), itemReturns(sql, userId)]);
  const purchases = await Promise.all(
    rows.map(async (r) => {
      const offer = refundOffer(factsOfOwn(r), coins, now);
      return {
        order: await orderNumber(r.session_id),
        pack: r.pack,
        coins: r.coins,
        cents: r.cents,
        status: r.status,
        paidAt: r.paid_at,
        refund: offer.line === null ? { coins: offer.coins, cents: offer.cents } : null,
        refundLine: offer.line,
      };
    }),
  );
  // While held, every Refund is greyed (refundOffer), so nothing is refundable: the profile's line, Purchases' line and Delete account's
  // offer never point to a greyed button (delta review 1). The hold as the rows read it (none: no purchases, so nothing to refund).
  const onHold = heldAt(rows[0]?.hold_until ?? null, now);
  return { coins, refundable: onHold ? 0 : refundableCoins(coins, held.map(unspentOf), now), purchases, returns };
}

/**
 * The stand-in checkout (POST /api/buy/fake; only where TEST_SWITCHES is on and no Stripe key is set: local, the e2e; PR 8 kept it so the
 * e2e's buying tests stay meaningful without Stripe, checkout.ts being Stripe's): a checkout made
 * and paid at once, through the real rule and the real credit (recordCheckout, then creditPurchase with a paid session of the pack's
 * price, no tax). A refusal answers its line, as PR 8's checkout will: while packs aren't on sale (`onSale`, the switch: a test server
 * opens them with SALES_TEST), "Coin packs aren't on sale yet". `first`: this is the account's first paid purchase (the coin screen's
 * one-time pop-up).
 */
export async function fakeCheckout(
  sql: Sql,
  user: Pick<User, "id"> & WaysIn,
  packId: unknown,
  now: number,
  country: string | null,
  paused: boolean,
  onSale: boolean,
  region: string | null,
): Promise<{ ok: true; coins: number; first: boolean } | { ok: false; message: string }> {
  const session = `fake_${newId()}`;
  const made = await recordCheckout(sql, user, packId, session, now, country, paused, onSale, region);
  if (!made.ok) return made;
  const paid = await creditPurchase(sql, { id: session, paid: true, subtotalCents: made.pack.cents, taxCents: 0, currency: PAYMENTS.currency, paymentIntent: null, cardCountry: country }, now);
  if (!paid.ok) return { ok: false, message: BUY_LINES.retry };
  return { ok: true, coins: paid.coins, first: await firstPurchase(sql, user.id) };
}

/** The account has exactly one purchase credited (the coin screen's one-time pop-up after the first). */
export async function firstPurchase(sql: Sql, userId: string): Promise<boolean> {
  const n = await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM purchases WHERE user_id = ? AND paid_at IS NOT NULL AND status != 'unclaimed' AND ref IS NOT NULL", userId);
  return (n?.n ?? 0) === 1;
}

/** Every pending checkout of the account's (open or past its minutes), oldest first: a Buy closes or settles each at Stripe first (checkout.ts). */
export async function pendingCheckouts(sql: Sql, userId: string): Promise<string[]> {
  const rows = await sql.all<{ session_id: string }>("SELECT session_id FROM purchases WHERE user_id = ? AND status = 'pending' ORDER BY created_at, session_id", userId);
  return rows.map((r) => r.session_id);
}

/**
 * Pending checkouts past their minutes and a margin (`graceMs`), oldest first, at most `limit` (the 15-minute sweep for lost events, the
 * review's m2): Stripe has expired or completed each by then, so the sweep asks it which (checkout.ts sweepCheckouts). Only Stripe's
 * sessions (`cs_…`): the stand-in's are paid at once.
 */
export async function stalePending(sql: Sql, now: number, graceMs: number, limit: number): Promise<string[]> {
  const rows = await sql.all<{ session_id: string }>(
    "SELECT session_id FROM purchases WHERE status = 'pending' AND created_at <= ? AND session_id LIKE 'cs\\_%' ESCAPE '\\' ORDER BY created_at, session_id LIMIT ?",
    openSince(now) - graceMs,
    limit,
  );
  return rows.map((r) => r.session_id);
}

// ---------------- Refunds, item returns and chargebacks (Dec 2, payments PR 9; docs/decisions/2026-12-02-refunds.md) ----------------

/**
 * The money side of a refund (the design's "coins first, money second"): what goes back to the buyer, in cents with the tax given back
 * in proportion, for the purchase's session (Stripe finds the charge by it, or by its payment intent). `key`: the request's
 * idempotency key, the session and the refund's kind ("coins", "claim"), so a retry never refunds twice. Never a ledger id or a
 * `ref` (docs/areas/payments.md: nothing sent to Stripe names the ledger). Answers Stripe's refund id, or a failure (the refund stays
 * `pending` for a retry).
 *
 * Stripe's (PR 8, stripe.ts stripeRefunds) lists the payment intent's refunds first and answers one already made with this `key` (the
 * review's finding 3: Stripe's idempotency keys last 24 hours), so a retry at any age never refunds twice; and one support made by hand
 * in Stripe's Dashboard for this refund (made at or after `since`, held by none of `known`) is its answer too, so a retry never sends
 * money support sent already (PR 8's review, S1). A pending refund is voided when its purchase is disputed (chargeback).
 */
export interface RefundMoney {
  session: string;
  paymentIntent: string | null;
  cents: number;
  key: string;
  /** The whole payment, whatever its amount (a payment never credited: `unclaimed`): Stripe's refund is asked for with no amount. */
  whole?: boolean;
  /** A retry's: when this refund was pressed (its row's `created_at`), so a refund made by hand in Stripe's Dashboard since may be its money. */
  since?: number;
  /** A retry's: the Stripe refund ids this purchase's refunds rows hold already (never taken as this one's money). */
  known?: readonly string[];
  /** What the buyer paid, tax included: no more than what's left of it is asked for. */
  paid: number;
}
/** Sent, with Stripe's refund id; or not. `back`: it can't be, as the whole payment has gone back already. */
export type SendRefund = (r: RefundMoney) => Promise<{ ok: true; ref: string | null } | { ok: false; back?: true }>;

/**
 * The refunds' money where no Stripe key is set (and every caller's default, so one that forgets the real sender leaves a refund
 * pending for the schedule's retry, never sends it wrong): the stand-in checkout's purchases (`fake_` sessions) took no money, so none
 * goes back and it's sent at once; any other stays pending. The server's routes and schedule pass stripe.ts `refundSender(env)`.
 */
export const standInRefund: SendRefund = async (r) => (r.session.startsWith("fake_") ? { ok: true, ref: null } : { ok: false });

/** A purchase of the account's own, as the refunds read it. */
interface Own {
  session_id: string;
  ref: string | null;
  pack: string;
  status: string;
  coins: number;
  remaining: number;
  cents: number;
  tax_cents: number;
  paid_at: number;
  payment_intent: string | null;
}
const OWN_COLS = "session_id, ref, pack, status, coins, remaining, cents, tax_cents, paid_at, payment_intent";
/**
 * The account's paid purchases (never a pending, expired or unclaimed checkout), newest first, each with the wallet's coins (`wallet`)
 * and the account's hold's end (`hold_until`) as of the same read.
 */
const ownPurchases = (sql: Sql, userId: string) =>
  sql.all<Own & { wallet: number; hold_until: number | null }>(
    `SELECT ${OWN_COLS}, COALESCE((SELECT coins FROM wallets WHERE user_id = ?1), 0) AS wallet, (SELECT hold_until FROM users WHERE id = ?1) AS hold_until FROM purchases
     WHERE user_id = ?1 AND paid_at IS NOT NULL AND status NOT IN ('pending', 'expired', 'unclaimed') ORDER BY paid_at DESC, session_id`,
    userId,
  );
/**
 * The account's own purchase with this order number (as the player sees it) and the wallet's coins, both from one read; or null: none of
 * the account's (another's, or none).
 */
async function ownPurchase(sql: Sql, userId: string, order: unknown): Promise<(Own & { wallet: number; hold_until: number | null }) | null> {
  const want = typeof order === "string" ? cleanOrder(order) : null;
  if (!want) return null;
  for (const p of await ownPurchases(sql, userId)) if ((await orderNumber(p.session_id)) === want) return p;
  return null;
}

const factsOfOwn = (p: Own & { hold_until?: number | null }) => ({ status: p.status, coins: p.coins, remaining: p.remaining, cents: p.cents, paidAt: p.paid_at, holdUntil: p.hold_until ?? null });

/**
 * A refund's op: one per purchase and kind, by its ledger reference (never a Stripe id): `refund:<ref>`, `chargeback:<ref>`. A purchase the
 * bank takes back again after its chargeback was undone (`undone`: how many were) has one more: `chargeback:<ref>:2`.
 */
export const refundOpId = (ref: string) => `refund:${ref}`;
export const chargebackOpId = (ref: string, undone = 0) => `chargeback:${ref}${undone ? `:${undone + 1}` : ""}`;

/**
 * The money of a refund row just written, sent (`send`); or of a pending one, retried (`retried`: when it was pressed, so a refund support
 * made by hand since is taken as its money: RefundMoney `since`, `known`). Sent: marked so, with Stripe's refund id, unless another of our
 * rows holds that id already (a refund made by hand settles one of ours, once). Answers whether the row is sent now. Failed: it stays
 * pending; or, when support has sent the whole payment back by hand, it's void (as voidReturned's) and nothing is owed: answers yes. An
 * `unclaimed` payment's goes back whole (`whole`: every cent Stripe took, whatever the amount). The row is found by its purchase and kind,
 * one each as Stripe's key is, never by its op id: deleting the account replaces that, and may land while the money is sent (Dec 23).
 */
async function sendMoney(sql: Sql, p: Own, kind: string, cents: number, send: SendRefund, retried?: { since: number }): Promise<boolean> {
  const money = cents + taxBack(p.tax_cents, cents, p.cents);
  const rows = retried && (await sql.all<{ kind: string; status: string; stripe_ref: string | null }>("SELECT kind, status, stripe_ref FROM refunds WHERE session_id = ?", p.session_id));
  // (Settled since it was picked: nothing more to send.)
  const row = rows && rows.find((r) => r.kind === kind);
  if (row && row.status !== "pending") return row.status === "sent";
  const known = rows ? rows.flatMap((r) => r.stripe_ref ?? []) : undefined;
  const r: RefundMoney = { session: p.session_id, paymentIntent: p.payment_intent, cents: money, key: `${p.session_id}:${kind}`, paid: p.cents + p.tax_cents };
  if (kind === "unclaimed") r.whole = true;
  if (retried) Object.assign(r, { since: retried.since, known });
  const sent = money > 0 ? await send(r).catch(() => ({ ok: false as const, back: undefined })) : { ok: true as const, ref: null };
  if (!sent.ok) {
    if (sent.back) await sql.run(`UPDATE refunds SET status = 'void', ${SETTLED_DAY} WHERE session_id = ? AND kind = ? AND status = 'pending'`, p.session_id, kind);
    return !!sent.back;
  }
  // (A retry's answer may be a refund made by hand that the webhook settled another row of this purchase with meanwhile: never both.)
  const once = retried ? " AND NOT EXISTS (SELECT 1 FROM refunds WHERE session_id = ? AND stripe_ref = ?)" : "";
  await sql.run(
    `UPDATE refunds SET status = 'sent', stripe_ref = ?, ${SETTLED_DAY} WHERE session_id = ? AND kind = ? AND status = 'pending'${once}`,
    sent.ref,
    p.session_id,
    kind,
    ...(retried ? [p.session_id, sent.ref] : []),
  );
  return !!(await sql.first("SELECT 1 AS ok FROM refunds WHERE session_id = ? AND kind = ? AND status = 'sent'", p.session_id, kind));
}

/**
 * Refunds whose money failed to send, sent again (Dec 3, the money review's issue 5; the Worker's 15-minute schedule, index.ts): each
 * `pending` refunds row of the player's or support's (never a chargeback's), made less than PAYMENTS.refundRetryHours ago, its purchase
 * not disputed (a chargeback voids it), the oldest first, at most PAYMENTS.refundRetryPerRun a run. The same `send` and key as the first
 * try (`<session>:<kind>`), so inside Stripe's 24 hours it can't refund twice; and Stripe's sender lists the payment's refunds first, so
 * one made with that key, or one support made by hand in the Dashboard since it was pressed, is its money and nothing more is sent (PR 8's
 * review, S1). Answers how many went. Later ones wait for support (the stuck alert, index.ts): a refund support makes by hand in the
 * Dashboard settles them (dashboardRefund).
 */
export async function retryRefunds(sql: Sql, now: number, send: SendRefund = standInRefund, failed?: (e: unknown) => void): Promise<number> {
  const rows = await sql.all<Own & { op_id: string; kind: string; refund_cents: number; pressed: number }>(
    `SELECT r.op_id, r.kind, r.cents AS refund_cents, r.created_at AS pressed, ${OWN_COLS.split(", ").map((c) => `p.${c}`).join(", ")}
     FROM refunds r JOIN purchases p ON p.session_id = r.session_id
     WHERE r.status = 'pending' AND r.kind != 'chargeback' AND r.created_at > ? AND p.status != 'disputed'
     ORDER BY r.created_at, r.op_id LIMIT ?`,
    now - PAYMENTS.refundRetryHours * 3_600_000,
    PAYMENTS.refundRetryPerRun,
  );
  let sent = 0;
  for (const r of rows) {
    // (One that throws stays pending for the next run, and the rest are still sent.)
    try {
      if (await sendMoney(sql, r, r.kind, r.refund_cents, send, { since: r.pressed })) sent++;
    } catch (e) {
      failed?.(e);
    }
  }
  return sent;
}

/** Refunds still pending past PAYMENTS.refundRetryHours, which the schedule no longer sends (ops is alerted: index.ts). */
export async function stuckRefunds(sql: Sql, now: number): Promise<number> {
  const n = await sql.first<{ n: number }>(
    "SELECT COUNT(*) AS n FROM refunds r JOIN purchases p ON p.session_id = r.session_id WHERE r.status = 'pending' AND r.kind != 'chargeback' AND r.created_at <= ? AND p.status != 'disputed'",
    now - PAYMENTS.refundRetryHours * 3_600_000,
  );
  return n?.n ?? 0;
}

/**
 * A payment we never credited, refunded in full at once (PR 8; the design's section 9 and the review's m1): a purchase `unclaimed` (paid
 * with no account to credit, a card from outside the countries we sell in, a checkout we had closed, or an amount or currency not ours).
 * Found by the row's status, never by a credit's answer alone. One batch: the refunds row (kind `unclaimed`, pending; no coins: none were
 * credited; it counts toward no hold) and the purchase `refunded`, guarded on it still being unclaimed, so two at once refund once; then
 * the money, the whole payment (sendMoney, key `<session>:unclaimed`: Stripe is asked for no amount, so the price and its tax go back
 * whatever they were), retried by the schedule if it fails. Answers whether it refunded now.
 */
export async function refundUnclaimed(sql: Sql, sessionId: string, now: number, send: SendRefund = standInRefund): Promise<{ ok: true; sent: boolean } | { ok: false }> {
  // (Its account is the row's own in the statement below: a delete since this read has made it the shared deleted one's.)
  const p = await sql.first<Own>(`SELECT ${OWN_COLS} FROM purchases WHERE session_id = ?`, sessionId);
  if (!p || p.status !== "unclaimed") return { ok: false };
  const opId = `unclaimed:${newId()}`;
  await sql.batch([
    stmt(
      `INSERT INTO refunds (op_id, session_id, user_id, kind, cents, coins, status, created_at)
       SELECT ?, session_id, user_id, 'unclaimed', cents, 0, 'pending', ? FROM purchases WHERE session_id = ? AND status = 'unclaimed'`,
      opId,
      now,
      p.session_id,
    ),
    stmt("UPDATE purchases SET status = 'refunded', refunded_cents = cents WHERE session_id = ? AND status = 'unclaimed' AND EXISTS (SELECT 1 FROM refunds WHERE op_id = ?)", p.session_id, opId),
  ]);
  if (!(await sql.first("SELECT 1 AS ok FROM refunds WHERE op_id = ?", opId))) return { ok: false };
  return { ok: true, sent: await sendMoney(sql, p, "unclaimed", p.cents, send) };
}

/**
 * What a refund made in Stripe's Dashboard did: recorded now (coins taken back); one of our own refunds' money sent by hand (`settled`:
 * that refund's kind, and `money` what it was to send, tax included); recorded before; or no purchase of ours.
 */
export type DashboardRefund =
  | { ok: true; coins: number; cents: number }
  | { ok: true; settled: string }
  | { ok: true; before: true }
  | { ok: false; why: "unknown" | "retry" };

/** Our own refunds of a payment as Stripe has them now (the webhook lists them): each one's key (metadata `key`), id, and whether it holds (not failed or canceled). */
/** A payment's refunds as Stripe has them: `key` ours (null: made by hand), `live` not failed. */
export type OursAtStripe = readonly { key: string | null; id: string; live: boolean; amount: number }[];

/**
 * How many cents of a payment's refunds, tax included, are still to send: what its rows say less what the Stripe refunds they hold sent
 * (below 0: more went). Not 0 once support sends another amount by hand than ours was to (Dec 24); the refund that makes it up is then no
 * new one. A cent for each refund booked from the Dashboard is its tax's rounding: 0. So is a row whose refund isn't in `atStripe` (read
 * before it was made): its own event says. A payment never credited owes no amount of ours: it goes back whole (`unclaimed`).
 */
async function shortOf(sql: Sql, paymentIntent: string, atStripe: OursAtStripe): Promise<number> {
  const rows = await sql.all<{ kind: string; cents: number; id: string; price: number; tax: number }>(
    `SELECT r.kind, r.cents, r.stripe_ref AS id, p.cents AS price, p.tax_cents AS tax FROM refunds r JOIN purchases p ON p.session_id = r.session_id
     WHERE p.payment_intent = ? AND r.kind NOT IN ('chargeback', 'unclaimed') AND r.status = 'sent' AND r.stripe_ref IS NOT NULL`,
    paymentIntent,
  );
  let short = 0;
  for (const r of rows) {
    const x = atStripe.find((x) => x.id === r.id);
    if (!x) return 0;
    if (x.live) short += r.cents + taxBack(r.tax, r.cents, r.price) - x.amount;
  }
  return Math.abs(short) <= rows.filter((r) => r.kind === "dashboard").length ? 0 : short;
}
/**
 * What's missing of a payment's refunds, in cents (below 0: more went): what the purchase says went back (`refunded_cents` and its tax; or
 * all Stripe took, `charged`, for a payment never credited) less what holds at Stripe, never our rows' word: one that failed there, or a
 * hand refund taken for another of ours, leaves the buyer short with every row settled (Dec 24). Nor is what's `coming` missing: one of
 * ours pending that the schedule still sends (not once a refund of its key is there: Stripe answers the key with that one, failed too), or
 * sent since Stripe's list was read (its refund isn't in it). `slack`: each refund rounds its tax down, so together they may be a cent
 * less for each but the first. `disputed`: its chargeback stands, and the money of the refunds the dispute stopped goes with its undo (so
 * it's `coming` too). Null: no purchase.
 */
async function missing(sql: Sql, paymentIntent: string, atStripe: OursAtStripe, charged: number, now: number) {
  const p = await sql.first<{ session_id: string; status: string; cents: number; tax_cents: number; refunded_cents: number }>(
    "SELECT session_id, status, cents, tax_cents, refunded_cents FROM purchases WHERE payment_intent = ?",
    paymentIntent,
  );
  if (!p) return null;
  const disputed = p.status === "disputed";
  const rows = await sql.all<{ kind: string; status: string; cents: number; stripe_ref: string | null; created_at: number; stopped: number | null }>("SELECT kind, status, cents, stripe_ref, created_at, stopped FROM refunds WHERE session_id = ? AND kind != 'chargeback'", p.session_id);
  const never = rows.some((r) => r.kind === "unclaimed");
  const coming = rows.filter((r) =>
    r.status === "pending"
      ? r.created_at > now - PAYMENTS.refundRetryHours * 3_600_000 && !atStripe.some((x) => x.key === `${p.session_id}:${r.kind}`)
      : r.stopped
        ? disputed && !atStripe.some((x) => x.live && x.key === `${p.session_id}:${r.kind}`)
        : r.status === "sent" && !!r.stripe_ref && !atStripe.some((x) => x.id === r.stripe_ref),
  );
  const back = atStripe.filter((x) => x.live);
  const sum = back.reduce((n, x) => n + x.amount, 0);
  const says = never ? charged : p.refunded_cents + taxBack(p.tax_cents, p.refunded_cents, p.cents);
  // (Ours of a payment never credited sends all that's left.)
  const short = never && coming.length ? 0 : says - sum - coming.reduce((n, r) => n + r.cents + taxBack(p.tax_cents, r.cents, p.cents), 0);
  return { p, rows, never, disputed, coming: coming.length > 0, short, slack: never ? 0 : Math.max(0, rows.length - 1), over: never ? 0 : sum - says, back: back.length };
}

/**
 * Support's line when a refund made by hand (`id`: the last one) leaves another amount back at Stripe than the purchase says went, or null.
 * **Too little:** what's left goes by hand, and takes no more coins. **Too much:** coins of the purchase are still the buyer's; Refund in
 * full takes them, and sends only what's left. While its chargeback stands, each waits for what comes first: the bank's word, the undo.
 */
export async function handLine(sql: Sql, paymentIntent: string, id: string, atStripe: OursAtStripe, charged: number, now: number): Promise<string | null> {
  const m = await missing(sql, paymentIntent, atStripe, charged, now);
  if (!m) return null;
  const line = `stripe: refund ${id} made by hand sent`;
  if (m.short > m.slack) return `${line} too little. ${m.disputed ? "If the bank closes the dispute in our favor, still" : "Still"} to send by hand, taking no more coins: ${m.short} cents in all`;
  if ((m.disputed ? m.p.refunded_cents >= m.p.cents : m.p.status === "refunded") || m.over <= m.back) return null;
  const order = await orderNumber(m.p.session_id);
  if (m.disputed) return `${line} too much, by ${m.over} cents. Undo chargeback gives back the coins of the rest of order ${order}: once it's undone, Refund in full takes them`;
  return `${line} too much, by ${m.over} cents. The coins of the rest of order ${order} weren't taken: Refund in full takes them`;
}

/**
 * Support's line when a refund failed at Stripe (`cents`, its amount): how much of it to send by hand, or that nothing is to be sent,
 * because nothing is missing, or one of ours still goes by itself (sent by hand too, the buyer would have it twice; Dec 24). Support's own
 * that no row of ours holds, as it failed before we counted it or was sent again since: only support knows which. While the payment is
 * disputed nothing can go, and the line says what will once we win: one the dispute stopped goes by itself with the undo.
 */
export async function failedLine(sql: Sql, paymentIntent: string, id: string, cents: number, atStripe: OursAtStripe, charged: number, now: number): Promise<string> {
  const m = await missing(sql, paymentIntent, atStripe, charged, now);
  const uncounted = !!m && !m.coming && !m.never && atStripe.some((x) => x.id === id && !x.key) && !m.rows.some((r) => r.stripe_ref === id) && m.short <= m.slack;
  if (m?.disputed) {
    const line = `stripe: refund ${id} failed, and the bank disputes its payment and has the money. Send nothing by hand`;
    if (m.short <= m.slack && !uncounted) return `${line}: ${m.coming ? "if the bank closes it in our favor, Undo chargeback sends it again" : "the buyer has back all we owe"}`;
    return `${line} before looking at the dispute in Stripe. If the bank closes it in our favor, send its ${uncounted ? cents : Math.min(cents, m.short)} cents by hand then${uncounted ? ", unless that's been done since" : ""}`;
  }
  if (uncounted)
    return `stripe: refund ${id} failed, so its money didn't go back, and our records don't count it. Send its ${cents} cents by hand in Stripe's Dashboard, unless that's been done since`;
  if (m && m.short <= m.slack) return `stripe: refund ${id} failed. Send nothing by hand: ${m.coming ? "a refund of ours still goes by itself" : "the buyer has back all we owe"}`;
  return `stripe: refund ${id} failed, so its money didn't go back (any coins it took stay taken): send its ${m ? Math.min(cents, m.short) : cents} cents by hand in Stripe's Dashboard`;
}

/**
 * A refund made in Stripe's Dashboard (PR 8, the `charge.refunded` webhook; the design's section 3: "Refunds made in Stripe's Dashboard
 * follow the same coins-back rule, keyed by Stripe's refund id (our own are a no-op), and count too"). Its caller passes only refunds we
 * didn't send (ours carry metadata `key`). Once by Stripe's refund id (`refunds.stripe_ref`, UNIQUE). Support's coins-back rule (a
 * claim's): `refunded_cents` gains the pre-tax part of Stripe's amount (which includes tax), never past the price; the purchase is
 * `refunded` once that reaches its price, else `part_refunded`; the coins come back in proportion to that money, all of them not taken
 * back yet when it's refunded in full (spent ones too: the balance may go below zero, as a claim's), its unspent coins to 0 (a refund
 * leaves none: no small remainders), and it counts toward the hold (holdCount). The refunds row (kind `dashboard`, `sent`, Stripe's id),
 * the ledger's legs and the count go in one batch, guarded on the purchase as read and on that refund id not recorded yet; a change
 * meanwhile is read again once. A purchase never credited (`unclaimed`, a deleted account's kept sale) or disputed: only the record (and
 * `refunded` when in full), no coins and no count; nor does one that gives back none of the price (only tax).
 *
 * **Our own refund's money, sent by hand** (PR 8's review, S1: support answering the stuck or failed refund alert): first, our oldest
 * refund of the purchase pressed at or before this one (`created`, Stripe's seconds) whose money hasn't gone — still `pending`, or
 * `stopped` by a dispute whose chargeback stands (Dec 25), with no refund of its key holding at Stripe, or `sent` but its refund failed there (`ours`: our refunds of the payment as Stripe has them) — is
 * settled with it instead: `sent`, with this refund's id. Nothing else is booked (its coins, count and `refunded_cents` were, when it
 * was pressed), and the stuck alert stops. So is one made in the Dashboard that failed at Stripe, by the one that sends it again. The
 * retry's list-first takes the same refund as ours too (stripe.ts stripeRefunds), and whichever comes first settles it, once: no refunds
 * row holds a Stripe id twice. Never an `unclaimed` one: ours sends whatever is left of that payment (Dec 24). Another amount than ours
 * was to send: support is told what's left (handLine), and the refund that sends it makes ours up: recorded with no coins and no count,
 * but for what it sends past it (shortOf; Dec 24).
 */
export async function dashboardRefund(
  sql: Sql,
  paymentIntent: string,
  refund: { id: string; amount: number; created: number },
  now: number,
  ours: OursAtStripe = [],
): Promise<DashboardRefund> {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (await sql.first("SELECT 1 AS ok FROM refunds WHERE stripe_ref = ?", refund.id)) return { ok: true, before: true };
    const p = await sql.first<Own & { user_id: string; refunded_cents: number }>(`SELECT ${OWN_COLS}, user_id, refunded_cents FROM purchases WHERE payment_intent = ?`, paymentIntent);
    if (!p || p.status === "pending" || p.status === "expired") return { ok: false, why: "unknown" };
    const mine = await sql.all<{ op_id: string; kind: string; status: string; stripe_ref: string | null; cents: number }>(
      "SELECT op_id, kind, status, stripe_ref, cents FROM refunds WHERE session_id = ? AND kind NOT IN ('chargeback', 'unclaimed') AND (status IN ('pending', 'sent') OR stopped = 1) AND created_at < ? ORDER BY created_at, op_id",
      p.session_id,
      (refund.created + 1) * 1000,
    );
    const unsent = mine.find((r) =>
      r.status !== "sent" ? !ours.some((x) => x.key === `${p.session_id}:${r.kind}` && x.live) : !!r.stripe_ref && ours.some((x) => x.id === r.stripe_ref && !x.live),
    );
    if (unsent) {
      const settled = await sql.first(
        `UPDATE refunds SET status = 'sent', stopped = NULL, stripe_ref = ?, ${SETTLED_DAY} WHERE op_id = ? AND status = ? AND stripe_ref IS ? AND NOT EXISTS (SELECT 1 FROM refunds WHERE stripe_ref = ?) RETURNING 1 AS ok`,
        refund.id,
        unsent.op_id,
        unsent.status,
        unsent.stripe_ref,
        refund.id,
      );
      if (settled) return { ok: true, settled: unsent.kind };
      // (Settled meanwhile, by another delivery or the retry: read again.)
      continue;
    }
    // (First what one of ours is short, sent by hand in parts: booked when ours was pressed, so it takes no coins and doesn't count.)
    const short = Math.max(0, await shortOf(sql, paymentIntent, ours));
    const over = Math.max(0, Math.round(refund.amount) - short);
    const amount = short && over <= 2 ? 0 : over;
    // (The price not refunded yet, and its tax: a refund of at least both is the rest in full; else the pre-tax part of its amount.)
    const owed = Math.max(0, p.cents - p.refunded_cents);
    const rest = amount >= owed + taxBack(p.tax_cents, owed, p.cents);
    const cents = rest ? owed : Math.min(owed, Math.round((amount * p.cents) / (p.cents + Math.max(0, p.tax_cents))));
    const full = p.refunded_cents + cents >= p.cents;
    const credited = !!p.ref && (p.status === "paid" || p.status === "part_refunded" || p.status === "refunded") && !(await sql.first(NEVER_CREDITED, p.session_id));
    const me = credited ? await ledgerAccount(sql, p.user_id) : null;
    const takenBefore = (await sql.first<{ n: number }>("SELECT COALESCE(SUM(coins), 0) AS n FROM refunds WHERE session_id = ? AND kind != 'chargeback'", p.session_id))?.n ?? 0;
    const left = Math.max(0, p.coins - takenBefore);
    const take = me ? (full ? left : Math.min(left, Math.floor((p.coins * cents) / p.cents))) : 0;
    // (Its status after: in full or in part, unless it was never credited and isn't refunded in full, or it's disputed.)
    const status = p.status === "disputed" ? "disputed" : full ? "refunded" : me ? "part_refunded" : p.status;
    const opId = `dashboard:${me && p.ref ? `${p.ref}:` : ""}${newId(9)}`;
    const asRead = cond(
      "NOT EXISTS (SELECT 1 FROM refunds WHERE stripe_ref = ?) AND EXISTS (SELECT 1 FROM purchases WHERE session_id = ? AND ref IS ? AND status = ? AND remaining = ? AND refunded_cents = ?)",
      refund.id,
      p.session_id,
      p.ref,
      p.status,
      p.remaining,
      p.refunded_cents,
    );
    const rows = (guard: Cond, mark: Cond): Stmt[] => [
      stmt(
        `INSERT INTO refunds (op_id, session_id, user_id, kind, cents, coins, stripe_ref, status, created_at)
         SELECT ?, ?, ?, 'dashboard', ?, ?, ?, 'sent', ? WHERE ${guard.sql} ON CONFLICT DO NOTHING`,
        opId,
        p.session_id,
        p.user_id,
        cents,
        take,
        refund.id,
        now,
        ...guard.params,
      ),
      stmt(`UPDATE purchases SET status = ?, refunded_cents = refunded_cents + ? WHERE session_id = ? AND ${mark.sql}`, status, cents, p.session_id, ...mark.params),
    ];
    const legs = me && p.ref ? takeBackLegs(me.user, p.ref, take, p.remaining, p.ref) : [];
    if (me && legs.length) {
      const done = await applyOp(sql, me, {
        id: opId,
        reason: "refund",
        now,
        when: asRead,
        legs,
        also: (ours) => [...rows(ours, ours), ...(cents > 0 ? countToHold(me.user, now, ours) : [])],
      });
      if (done === "applied") return { ok: true, coins: take, cents };
    } else {
      const mine = cond("EXISTS (SELECT 1 FROM refunds WHERE op_id = ?)", opId);
      await sql.batch([...rows(asRead, mine), ...(me && cents > 0 ? countToHold(me.user, now, mine) : [])]);
      if (await sql.first("SELECT 1 AS ok FROM refunds WHERE op_id = ?", opId)) return { ok: true, coins: 0, cents };
    }
    // (Not written: recorded meanwhile by another delivery of the event, or the purchase changed since the read: read again once.)
  }
  return { ok: false, why: "retry" };
}

/**
 * Refunds of ours that can't be sent any more, because the whole payment has gone back already by hand (`returned`: what Stripe has given
 * back of it, tax included; for a payment never credited, whose amount may not be our price, all of `charged`, what Stripe took): `void`, as when
 * the bank gives the money back (chargeback). It happens when a refund made by hand reaches us after ours was pressed (Dec 24: ours stayed
 * pending, Stripe refused it on every retry, and the stuck alert came every 15 minutes with nothing left for support to send). One that
 * holds at Stripe under its own key went, and is left for the retry to mark sent. One a dispute stopped isn't owed any more either.
 */
export async function voidReturned(sql: Sql, paymentIntent: string, returned: number, charged: number, ours: OursAtStripe): Promise<void> {
  await sql.run(
    `UPDATE refunds SET status = 'void', stopped = NULL, ${SETTLED_DAY} WHERE kind != 'chargeback' AND (status = 'pending' OR stopped = 1)
     AND session_id = (SELECT session_id FROM purchases WHERE payment_intent = ? AND CASE WHEN kind = 'unclaimed' THEN ? ELSE cents + tax_cents <= ? END) AND session_id || ':' || kind NOT IN (SELECT value FROM json_each(?))`,
    paymentIntent,
    charged > 0 && returned >= charged ? 1 : 0,
    returned,
    JSON.stringify(ours.flatMap((x) => (x.live && x.key ? [x.key] : []))),
  );
}

/**
 * The player's Refund (POST /api/buy/refund {order}; Eric, Nov 17: "Refunds should be hassle free"; the design's section 3): one of
 * the account's own purchases, by its order number, paid less than PAYMENTS.refundDays days ago and still `paid` (never refunded or
 * charged back before), while the account isn't held (Eric, Dec 2: "abuse quietly greys refunds (the hold)"; support's email path,
 * claimRefund, still refunds), gives back its unspent coins (no more than the wallet holds: core's refundOffer) and the money in proportion.
 * **Coins first, money second:** one op, `refund:<ref>`: the coins off the wallet and all the purchase's unspent coins off it
 * (takeBackLegs), the purchase marked refunded (in full when its whole pack goes back, else part_refunded) with `refunded_cents` (before
 * tax), the refunds row (kind `coins`, pending) and the quiet flag's count (holdCount), all in one batch, guarded on what was read; then
 * the money (`send`: Stripe from PR 8, the stand-in until then). Opened items stay. A change between the read and the write (coins
 * earned or spent, a give-back) refuses it; it's read and tried again once. A second refund of it is refused with its line. `again`: the
 * app's press after an answer that never came (Dec 23): the refund already made is answered as stored, and no money is sent here.
 */
export async function refundCoins(
  sql: Sql,
  userId: string,
  order: unknown,
  now: number,
  send: SendRefund = standInRefund,
  again = false,
): Promise<{ ok: true; coins: number; cents: number; sent: boolean } | { ok: false; message: string }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const p = await ownPurchase(sql, userId, order);
    const me = p?.ref ? await ledgerAccount(sql, userId) : null;
    if (!p?.ref || !me) return { ok: false, message: REFUND_LINES.notFound };
    const made = again ? await sql.first<{ coins: number; cents: number; status: string }>("SELECT coins, cents, status FROM refunds WHERE op_id = ? AND user_id = ? AND status IN ('pending', 'sent')", refundOpId(p.ref), userId) : null;
    if (made) return { ok: true, coins: made.coins, cents: made.cents, sent: made.status === "sent" };
    const coins = p.wallet;
    const offer = refundOffer(factsOfOwn(p), coins, now);
    if (offer.line !== null) return { ok: false, message: offer.line };
    const ref = p.ref;
    const opId = refundOpId(ref);
    // (All of its unspent coins go back when the wallet holds them, so more coins since change nothing; else exactly what was read.)
    const all = offer.coins === p.remaining;
    const done = await applyOp(sql, me, {
      id: opId,
      reason: "refund",
      now,
      when: and(
        cond("EXISTS (SELECT 1 FROM purchases WHERE ref = ? AND user_id = ? AND status = 'paid' AND remaining = ? AND paid_at > ?)", ref, userId, p.remaining, now - PAYMENTS.refundDays * DAY_MS),
        cond(`${COINS} ${all ? ">=" : "="} ?`, userId, all ? offer.coins : coins),
        // (Not held: a hold started meanwhile (another refund's, a chargeback's) greys this one too.)
        cond("NOT EXISTS (SELECT 1 FROM users WHERE id = ? AND hold_until > ?)", userId, now),
      ),
      legs: takeBackLegs(userId, ref, offer.coins, p.remaining, ref),
      also: (ours) => [
        stmt(
          `UPDATE purchases SET status = ?, refunded_cents = refunded_cents + ? WHERE ref = ? AND ${ours.sql}`,
          offer.coins === p.coins ? "refunded" : "part_refunded",
          offer.cents,
          ref,
          ...ours.params,
        ),
        stmt(
          `INSERT INTO refunds (op_id, session_id, user_id, kind, cents, coins, status, created_at) SELECT ?, ?, ?, 'coins', ?, ?, 'pending', ? WHERE ${ours.sql}`,
          opId,
          p.session_id,
          userId,
          offer.cents,
          offer.coins,
          now,
          ...ours.params,
        ),
        ...countToHold(userId, now, ours),
      ],
    });
    if (done === "applied") return { ok: true, coins: offer.coins, cents: offer.cents, sent: await sendMoney(sql, p, "coins", offer.cents, send) };
    if (done === "replay") return { ok: false, message: REFUND_LINES.refunded };
  }
  return { ok: false, message: REFUND_LINES.retry };
}

/**
 * The refund message's optional comment (Eric, Nov 18: "If there's something we could be doing better, please submit a comment ...
 * optional"; POST /api/buy/refund/comment {order, comment}): stored on the account's own refund of that purchase, once (a second is
 * ignored), PAYMENTS.commentMax characters at most. For the admins' Payments tab (PR 10); erased with the account.
 */
export async function refundComment(sql: Sql, userId: string, order: unknown, text: unknown): Promise<{ ok: true } | { ok: false; message: string }> {
  if (typeof text === "string" && text.trim().length > PAYMENTS.commentMax) return { ok: false, message: REFUND_LINES.commentLong };
  const comment = cleanComment(text);
  if (!comment) return { ok: false, message: REFUND_LINES.commentEmpty };
  const p = await ownPurchase(sql, userId, order);
  if (!p) return { ok: false, message: REFUND_LINES.notFound };
  const had = await sql.first<{ comment: string | null }>("SELECT comment FROM refunds WHERE session_id = ? AND user_id = ? AND kind = 'coins'", p.session_id, userId);
  if (!had) return { ok: false, message: REFUND_LINES.noRefund };
  await sql.run("UPDATE refunds SET comment = ? WHERE session_id = ? AND user_id = ? AND kind = 'coins' AND comment IS NULL", comment, p.session_id, userId);
  return { ok: true };
}

/**
 * The coin shop's buy op (accounts.ts buyItem): `shop:<ledger id>:<item>`, and after the item's n-th return `…:r<n>`, so a returned item
 * can be bought again (its first buy's op is spent). Its return's op: `return:<buy op>` (once per buy).
 */
export const shopOpId = (account: string, item: string, returned: number) => `shop:${account}:${item}${returned ? `:r${returned}` : ""}`;
export const returnOpId = (buyOp: string) => `return:${buyOp}`;
/** How often this account has returned this item (each return's first leg is the item's, reason `return`). */
export async function itemReturned(sql: Sql, account: string, item: string): Promise<number> {
  return (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ledger WHERE account = ? AND reason = 'return' AND leg = 0 AND asset_kind = 'shop' AND asset_id = ?", account, item))?.n ?? 0;
}
/** The account's item returns used, all time (the statement's guard counts the same). */
const RETURNS_USED = "(SELECT COUNT(*) FROM ledger WHERE account = ? AND reason = 'return' AND leg = 0)";

/** An item the account bought with coins and still has: it can be returned for `coins` while returns are left. */
export interface ReturnableItem {
  item: string;
  coins: number;
  boughtAt: number;
}

/**
 * Item returns (Eric, Dec 2: "we'll just give everyone 2"): how many the account has left (PAYMENTS.itemReturns in all, for life) and
 * every coin shop item it bought with coins (a buy op with coins in it: never one got free while SHOP_FREE was on, an admin's copy or a
 * starter) and still has, newest first. Crate items aren't bought with coins (opened items stay).
 */
export async function itemReturns(sql: Sql, userId: string): Promise<{ left: number; items: ReturnableItem[] }> {
  // (A read: an account with no ledger id yet has bought nothing and returned nothing, and none is made for it here.)
  const me = await sql.first<{ account: string }>("SELECT account FROM ledger_accounts WHERE user_id = ?", userId);
  if (!me) return { left: PAYMENTS.itemReturns, items: [] };
  const [used, rows] = await Promise.all([
    sql.first<{ n: number }>(`SELECT ${RETURNS_USED} AS n`, me.account),
    sql.all<{ item: string; coins: number; at: number }>(
      `SELECT b.asset_id AS item, -SUM(c.delta) AS coins, b.created_at AS at FROM ledger b
       JOIN ledger c ON c.op_id = b.op_id AND c.asset_kind = 'coins' AND c.delta < 0
       WHERE b.account = ? AND b.reason = 'shop' AND b.leg = 0 AND b.asset_kind = 'shop' AND b.delta = 1
         AND NOT EXISTS (SELECT 1 FROM ledger r WHERE r.op_id = 'return:' || b.op_id AND r.leg = 0)
         AND EXISTS (SELECT 1 FROM inventory WHERE user_id = ? AND item_id = b.asset_id)
       GROUP BY b.op_id ORDER BY b.created_at DESC, b.asset_id`,
      me.account,
      userId,
    ),
  ]);
  return { left: Math.max(0, PAYMENTS.itemReturns - (used?.n ?? 0)), items: rows.map((r) => ({ item: r.item, coins: r.coins, boughtAt: r.at })) };
}

/**
 * An item return (POST /api/buy/return {item}; Eric, Dec 2, Riot-style: "return an item bought with coins, get the coins back"): a coin
 * shop item the account bought with coins and still has goes, and its price comes back where it came from: each purchase the buy drew
 * on gets its share back while it's still `paid` (so those coins are bought, and refundable in their window, again), and the rest is
 * earned. One op, `return:<buy op>`, guarded in its statement: the item still yours, fewer than PAYMENTS.itemReturns returns used (so two
 * at once can't pass the count), and the purchases given back still paid. Taken off if worn. No time limit, no money: it doesn't count
 * toward the hold. Answers the coins back. `again`: pressed again after no answer, so a return already made is answered as it was, as a
 * refund's (refundCoins).
 */
export async function returnItem(sql: Sql, userId: string, itemId: unknown, now: number, again = false): Promise<{ ok: true; coins: number } | { ok: false; message: string }> {
  const item = typeof itemId === "string" && shopItem(itemId) ? itemId : null;
  const me = item ? await ledgerAccount(sql, userId) : null;
  if (!item || !me) return { ok: false, message: REFUND_LINES.notOwned };
  for (let attempt = 0; attempt < 2; attempt++) {
    const owned = await sql.first("SELECT 1 AS ok FROM inventory WHERE user_id = ? AND item_id = ?", userId, item);
    const returned = await itemReturned(sql, me.account, item);
    if (!owned) {
      const made = again && returned ? await sql.first<{ coins: number }>("SELECT delta AS coins FROM ledger WHERE op_id = ? AND asset_kind = 'coins'", returnOpId(shopOpId(me.account, item, returned - 1))) : null;
      return made ? { ok: true, coins: made.coins } : { ok: false, message: REFUND_LINES.notOwned };
    }
    const buyOp = shopOpId(me.account, item, returned);
    const legs = await sql.all<{ asset_kind: string; asset_id: string; delta: number }>("SELECT asset_kind, asset_id, delta FROM ledger WHERE op_id = ? ORDER BY leg", buyOp);
    const price = -legs.filter((l) => l.asset_kind === "coins" && l.delta < 0).reduce((n, l) => n + l.delta, 0);
    if (!price) return { ok: false, message: REFUND_LINES.notBought };
    const used = (await sql.first<{ n: number }>(`SELECT ${RETURNS_USED} AS n`, me.account))?.n ?? 0;
    if (used >= PAYMENTS.itemReturns) return { ok: false, message: REFUND_LINES.returnsUsed };
    const draws = legs.filter((l) => l.asset_kind === "purchase" && l.delta < 0).map((l) => ({ ref: l.asset_id, take: -l.delta }));
    const paid = draws.length
      ? new Set((await sql.all<{ ref: string }>("SELECT ref FROM purchases WHERE user_id = ? AND status = 'paid' AND ref IN (SELECT value FROM json_each(?))", userId, JSON.stringify(draws.map((d) => d.ref)))).map((r) => r.ref))
      : new Set<string>();
    const back = draws.filter((d) => paid.has(d.ref));
    const done = await applyOp(sql, me, {
      id: returnOpId(buyOp),
      reason: "return",
      now,
      when: and(
        cond("EXISTS (SELECT 1 FROM inventory WHERE user_id = ? AND item_id = ?)", userId, item),
        cond(`${RETURNS_USED} < ?`, me.account, PAYMENTS.itemReturns),
        cond(
          "(SELECT COUNT(*) FROM purchases WHERE user_id = ? AND status = 'paid' AND ref IN (SELECT value FROM json_each(?))) = ?",
          userId,
          JSON.stringify(back.map((d) => d.ref)),
          back.length,
        ),
      ),
      legs: [leg.shopItemOut(userId, item), leg.coins(userId, price, item), ...back.map((d) => leg.purchase(userId, d.ref, d.take, item))],
      also: (ours) => [
        // (A board in Black's place: set free, its row kept, as a traded one's is: ledger.ts moveItems.)
        stmt(`UPDATE equipped SET item_id = '${NO_BOARD}' WHERE user_id = ? AND slot = '${BOARD_SLOT.b}' AND item_id = ? AND ${ours.sql}`, userId, item, ...ours.params),
        stmt(`DELETE FROM equipped WHERE user_id = ? AND item_id = ? AND ${ours.sql}`, userId, item, ...ours.params),
      ],
    });
    if (done === "applied") return { ok: true, coins: price };
    // (A replay: this buy was returned by another tap just now. Refused: the count, the item or a purchase changed since the read.)
    if (done === "replay") return { ok: true, coins: price };
  }
  const left = await itemReturns(sql, userId);
  return { ok: false, message: left.left <= 0 ? REFUND_LINES.returnsUsed : REFUND_LINES.retry };
}

/** A purchase's status set by a chargeback (`disputed`) or its undo, if `guard` holds (its unspent coins move by the ledger's legs, never here). */
const statusTo = (session: string, status: string, guard: Cond): Stmt => stmt(`UPDATE purchases SET status = ? WHERE session_id = ? AND ${guard.sql}`, status, session, ...guard.params);
const disputed = (session: string, guard: Cond): Stmt => statusTo(session, "disputed", guard);

/**
 * SQL true when purchase ? (its session) was paid but never credited and went back whole (refundUnclaimed's row, kind `unclaimed`). Its
 * status then is `refunded`, as a credited purchase's refunded in full is, so a dispute or a refund by hand that comes later asks this
 * before it takes any coins: there are none of it to take (Dec 24).
 */
const NEVER_CREDITED = "SELECT 1 AS ok FROM refunds WHERE session_id = ? AND kind = 'unclaimed'";

/** What a chargeback did: the coins taken back now (`taken`), closing the account if it was its PAYMENTS…2nd; before; or nothing found. */
export type Chargeback = { ok: true; taken: number; closed: boolean } | { ok: true; before: true } | { ok: false; why: "unknown" | "retry" };

/**
 * A chargeback (the design's section 4; Eric, Nov 18: "don't fight chargebacks"; the webhook calls it once a dispute is real, never on a
 * bank's inquiry (checkout.ts heardDispute), with the payment intent, tests with the session): never countered. Its purchase's coins come back off the wallet, all of them that
 * weren't refunded already (the balance may go below zero: earned coins pay it back before any can be spent), its unspent coins to 0,
 * the purchase `disputed`, the account's `chargebacks` + 1 and the quiet flag's count (holdCount). The 2nd closes the account
 * (`closed_at`, `closed_reason` "chargebacks"; every session ended; sign-in refused: closedSignIn), Eric: "the second chargeback closes
 * the account". Once per purchase, in one batch (its refunds row, kind `chargeback`, is this attempt's guard, so a retry or a second
 * event changes nothing), until an admin undoes it (undoChargeback): the bank taking the payment back again is then a new one, by its own
 * op (chargebackOpId). With no account (deleted, so the kept row has no `ref`; or a payment never credited, `unclaimed`): only the
 * row's record. `dispute`: Stripe's dispute id (kept as the refunds row's `stripe_ref`). Others then see the account as a deleted one
 * (Dec 2: its profile, lists, ladders and games read only an open account's); its caller (PR 8's webhook), on `closed`, has the live hub
 * forget it too (its chat lines and presence: liveHub forgetAccount), as Delete account's route does. A dispute on a purchase refunded in
 * full isn't a chargeback: it's recorded and the purchase marked disputed, with no coins taken, no count, no hold, no message and never
 * closing. One on a purchase whose refund's money hasn't gone yet, a refund pressed before the dispute opened (a refunds row still
 * `pending` made before `opened`: Dec 3, the money review's issue 5; the
 * terms: "if you charged back because we ... didn't refund what we owed you, it doesn't count against you"), takes back the coins the
 * purchase still holds, spent ones too, as a chargeback does (the bank repaid the whole price), but doesn't count: no count, no hold, no
 * message and never closing. A refund pressed after the dispute opened failed because of it (Stripe refuses a refund on a disputed
 * charge), so the dispute is a chargeback as any other (the review of #1192, S3). Either way a refund still pending is `void`: the bank
 * gave the money back, and nothing may send it again.
 *
 * `opened`: when the dispute opened, in **milliseconds** (as `now` and every `created_at`). Required, so no caller can leave it out and
 * turn every pending refund into one pressed "before" (the delta review of #1192, S2). Stripe's times are in seconds: the webhook
 * passes them × 1000.
 */
export async function chargeback(sql: Sql, by: { session: string } | { paymentIntent: string }, now: number, dispute: string | null, opened: number): Promise<Chargeback> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const p = await sql.first<{ session_id: string; ref: string | null; user_id: string; status: string; coins: number; remaining: number; cents: number; refunded_cents: number }>(
      `SELECT session_id, ref, user_id, status, coins, remaining, cents, refunded_cents FROM purchases WHERE ${"session" in by ? "session_id" : "payment_intent"} = ?`,
      "session" in by ? by.session : by.paymentIntent,
    );
    if (!p || p.status === "pending" || p.status === "expired") return { ok: false, why: "unknown" };
    const were = await sql.all<{ status: string }>("SELECT status FROM refunds WHERE session_id = ? AND kind = 'chargeback'", p.session_id);
    if (p.status === "disputed" || were.some((r) => r.status !== "won")) return { ok: true, before: true };
    const undone = were.length;
    // (Our refund's money not sent yet (Dec 3, the money review's issue 5): its refunds row still pending, the seam having failed and no
    // retry having sent it (retryRefunds), and pressed before the dispute opened (the review of #1192, S3: one pressed after it failed
    // because of it).)
    const pendingBefore = "SELECT 1 FROM refunds WHERE session_id = ? AND kind != 'chargeback' AND status = 'pending' AND created_at < ?";
    const unsent = !!p.ref && p.status === "part_refunded" && !!(await sql.first(pendingBefore, p.session_id, opened));
    // (A Refund in full pressed at or after the dispute opened failed because of it too: a chargeback as any other, taking 0 coins (the
    // delta review of #1192, Nit 1).)
    const pressedAfter = !!p.ref && !!(await sql.first("SELECT 1 FROM refunds WHERE session_id = ? AND kind != 'chargeback' AND status = 'pending' AND created_at >= ?", p.session_id, opened));
    if (p.status === "refunded" && p.ref && !pressedAfter) {
      // (Refunded in full already, by the player or support: the bank takes the price back a second time and we accept the loss (Eric:
      // never fight one). It's recorded and the purchase marked disputed, but it isn't a chargeback: no coins to take, no count, no
      // hold, no message and never closing (the director's call, Dec 2; the review's finding 1).)
      const opId = chargebackOpId(p.ref, undone);
      // (Still its account's: one deleted since the read has dropped the ref, and the record kept must not name it.)
      const as = "status = 'refunded' AND ref = ?";
      await sql.batch([
        stmt(
          `INSERT INTO refunds (op_id, session_id, user_id, kind, cents, coins, stripe_ref, status, created_at)
           SELECT ?, ?, ?, 'chargeback', ?, 0, ?, 'lost', ? WHERE EXISTS (SELECT 1 FROM purchases WHERE session_id = ? AND ${as})
           ON CONFLICT (op_id) DO NOTHING`,
          opId,
          p.session_id,
          p.user_id,
          p.cents,
          dispute,
          now,
          p.session_id,
          p.ref,
        ),
        disputed(p.session_id, cond(`${as} AND EXISTS (SELECT 1 FROM refunds WHERE op_id = ?)`, p.ref, opId)),
        // (Its refund's money still pending (a failed send): void, as below.)
        stmt(`UPDATE refunds SET status = 'void', stopped = 1, ${SETTLED_DAY} WHERE session_id = ? AND kind != 'chargeback' AND status = 'pending' AND EXISTS (SELECT 1 FROM refunds WHERE op_id = ?)`, p.session_id, opId),
      ]);
      if (await sql.first("SELECT 1 AS ok FROM refunds WHERE op_id = ?", opId)) return { ok: true, taken: 0, closed: false };
      continue;
    }
    // (The money the bank took back: the price less the refunds that went; one still pending is voided below (the delta review's Nit 3).)
    const went = (await sql.first<{ n: number }>("SELECT COALESCE(SUM(cents), 0) AS n FROM refunds WHERE session_id = ? AND kind != 'chargeback' AND status NOT IN ('pending', 'void')", p.session_id))?.n ?? 0;
    const money = Math.max(0, p.cents - went);
    const credited = p.status !== "unclaimed" && !!p.ref && !(await sql.first(NEVER_CREDITED, p.session_id));
    const me = credited ? await ledgerAccount(sql, p.user_id) : null;
    if (!me || !p.ref) {
      // (No account to take from: only the record, once. The refunds row goes in while the purchase isn't disputed yet, then it is. Its
      // account is the purchase's own in the statement: a delete since the read has made it the shared deleted one's.)
      await sql.batch([
        stmt(
          `INSERT INTO refunds (op_id, session_id, user_id, kind, cents, coins, stripe_ref, status, created_at)
           SELECT 'deleted:' || lower(hex(randomblob(12))), session_id, user_id, 'chargeback', ?, 0, ?, 'lost', ? FROM purchases WHERE session_id = ? AND status != 'disputed'`,
          money,
          dispute,
          now,
          p.session_id,
        ),
        disputed(p.session_id, cond("1")),
        // (A refund still pending is void, as below: the bank has given the money back.)
        stmt(`UPDATE refunds SET status = 'void', stopped = 1, ${SETTLED_DAY} WHERE session_id = ? AND kind != 'chargeback' AND status = 'pending'`, p.session_id),
      ]);
      return { ok: true, taken: 0, closed: false };
    }
    const ref = p.ref;
    const refundedCoins = (await sql.first<{ n: number }>("SELECT COALESCE(SUM(coins), 0) AS n FROM refunds WHERE session_id = ? AND kind != 'chargeback'", p.session_id))?.n ?? 0;
    const take = Math.max(0, p.coins - refundedCoins);
    const opId = chargebackOpId(ref, undone);
    const nonce = newId(9);
    const mine = cond("EXISTS (SELECT 1 FROM refunds WHERE op_id = ? AND status = ?)", opId, `new:${nonce}`);
    const legs = takeBackLegs(me.user, ref, take, p.remaining, ref);
    // (Its sign-in identities, for the bar when this closes it: closedIdentityRows.)
    const signIn = await identityHashes((await sql.first<{ email: string | null; google_sub: string | null }>("SELECT email, google_sub FROM users WHERE id = ?", me.user)) ?? { email: null, google_sub: null });
    // (Our refund unsent (the terms' carve-out): the coins come back as for any chargeback, but it doesn't count. Its guard: that refund
    // still pending, so one a retry sent meanwhile makes the next read a counted one.)
    const counts = !unsent;
    await sql.batch([
      // (This attempt's row, only while the purchase is as read: its guard, and every statement after it checks it's this attempt's.)
      stmt(
        `INSERT INTO refunds (op_id, session_id, user_id, kind, cents, coins, stripe_ref, status, created_at, counted, hold_before)
         SELECT ?, ?, ?, 'chargeback', ?, ?, ?, ?, ?, ?, (SELECT hold_until FROM users WHERE id = ?) WHERE EXISTS (SELECT 1 FROM purchases WHERE session_id = ? AND ref = ? AND status = ? AND remaining = ?)
         ${counts ? "" : `AND EXISTS (${pendingBefore})`} ON CONFLICT (op_id) DO NOTHING`,
        opId,
        p.session_id,
        me.user,
        money,
        take,
        dispute,
        `new:${nonce}`,
        now,
        counts ? 1 : 0,
        me.user,
        p.session_id,
        ref,
        p.status,
        p.remaining,
        ...(counts ? [] : [p.session_id, opened]),
      ),
      ...(legs.length ? opStatements(me, { id: opId, reason: "chargeback", now, when: mine, legs }, nonce) : []),
      disputed(p.session_id, mine),
      // (A refund still pending is void: the bank has given the money back, and Stripe refuses a refund on a disputed charge.)
      stmt(`UPDATE refunds SET status = 'void', stopped = 1, ${SETTLED_DAY} WHERE session_id = ? AND kind != 'chargeback' AND status = 'pending' AND ${mine.sql}`, p.session_id, ...mine.params),
      ...(counts
        ? [
            stmt(`UPDATE users SET chargebacks = chargebacks + 1 WHERE id = ? AND ${mine.sql}`, me.user, ...mine.params),
            ...countToHold(me.user, now, mine),
            stmt(`UPDATE users SET closed_at = ?, closed_reason = 'chargebacks' WHERE id = ? AND chargebacks >= 2 AND closed_at IS NULL AND ${mine.sql}`, now, me.user, ...mine.params),
            stmt(`DELETE FROM sessions WHERE user_id = ? AND EXISTS (SELECT 1 FROM users WHERE id = ? AND closed_at IS NOT NULL) AND ${mine.sql}`, me.user, me.user, ...mine.params),
            // (Closed now or before: its email and Google id can't buy from now on, not only after the erase (the review of #1159, should 1).)
            ...closedIdentityRows(signIn, me.user, now, mine),
          ]
        : []),
      stmt("UPDATE refunds SET status = 'lost', hold_after = (SELECT hold_until FROM users WHERE id = ?) WHERE op_id = ? AND status = ?", me.user, opId, `new:${nonce}`),
    ]);
    if (await sql.first("SELECT 1 AS ok FROM refunds WHERE op_id = ?", opId)) {
      const closed = await sql.first<{ closed_at: number | null }>("SELECT closed_at FROM users WHERE id = ?", me.user);
      return { ok: true, taken: take, closed: closed?.closed_at === now };
    }
    // (Not written: the purchase changed since the read (a refund, a spend's draw, an unsent refund sent meanwhile): read again once.)
  }
  return { ok: false, why: "retry" };
}

/** What undoing a purchase's chargeback does, as read now (undoPlan): the page's preview, the confirm and the log say it from this. */
export interface UndoPlan {
  session: string;
  paymentIntent: string | null;
  /** The purchase's money sent back as the plan read it: the undo's guard. */
  refundedCents: number;
  /** The chargeback's refunds row and its account (null: deleted since, so only the records change). */
  opId: string;
  user: string | null;
  /** The coins it took, those given back, and how many of them go back to the purchase as unspent. Fewer than it took: `sinceCents`. */
  took: number;
  coins: number;
  unspent: number;
  /** Money sent back by hand while it was disputed (before tax), and the coins each of those refunds keeps. */
  sinceCents: number;
  kept: { opId: string; coins: number }[];
  /** The purchase's status afterwards. */
  status: "paid" | "part_refunded" | "refunded" | "unclaimed";
  /** The refunds the dispute stopped, whose money goes out now. */
  owed: { kind: string; cents: number; pressed: number }[];
  /** Whether it counted; the account as read, and as it is afterwards. */
  counted: boolean;
  was: AccountState | null;
  then: AccountState | null;
  /** The account would open again, but its days have passed (closings.ts): it stays closed. */
  tooLate: boolean;
}
/** What a chargeback changes on an account besides its coins. */
interface AccountState {
  coins: number;
  refund_count: number;
  chargebacks: number;
  hold_until: number | null;
  closed_at: number | null;
}

/**
 * Undoing a purchase's chargeback, planned from what it recorded (Dec 25): null when none stands (never disputed, or undone already).
 *   - **Coins:** what its refunds row says it took, and to the purchase the unspent ones its own ledger op took off it. Money sent back by
 *     hand while the purchase was disputed (a Dashboard refund, which then took no coins) keeps its share, by a Dashboard refund's own rule.
 *   - **The count:** one chargeback and one refund-or-chargeback fewer, if it counted.
 *   - **The hold:** over, if too few are left for one; else back to where it was before, if this one set the hold that runs. In whatever
 *     order two chargebacks are undone, the hold ends the same.
 *   - **The closing:** open again, if this one closed the account or fewer than two are left; as Reopen, only within its days.
 *   - **The purchase:** its status before. A refund the dispute stopped (`stopped`) is owed again, or the buyer would have neither its coins nor its
 *     money; not one support has sent by hand since (dashboardRefund, voidReturned).
 */
export async function undoPlan(sql: Sql, sessionId: string, now: number): Promise<UndoPlan | null> {
  const p = await sql.first<Own & { user_id: string; refunded_cents: number }>(`SELECT ${OWN_COLS}, user_id, refunded_cents FROM purchases WHERE session_id = ?`, sessionId);
  const r = await sql.first<{ op_id: string; coins: number; created_at: number; counted: number | null; hold_before: number | null; hold_after: number | null }>(
    "SELECT op_id, coins, created_at, counted, hold_before, hold_after FROM refunds WHERE session_id = ? AND kind = 'chargeback' AND status = 'lost'",
    sessionId,
  );
  if (!p || p.status !== "disputed" || !r) return null;
  const others = await sql.all<{ op_id: string; kind: string; status: string; cents: number; coins: number; created_at: number; stopped: number | null }>(
    "SELECT op_id, kind, status, cents, coins, created_at, stopped FROM refunds WHERE session_id = ? AND kind != 'chargeback' ORDER BY created_at, op_id",
    sessionId,
  );
  const was = p.ref
    ? await sql.first<AccountState & { closed_reason: string | null }>(
        "SELECT COALESCE((SELECT coins FROM wallets WHERE user_id = users.id), 0) AS coins, refund_count, chargebacks, hold_until, closed_at, closed_reason FROM users WHERE id = ?",
        p.user_id,
      )
    : null;
  const full = p.refunded_cents >= p.cents;
  const since = was ? others.filter((o) => o.kind === "dashboard" && o.cents > 0 && o.coins === 0 && o.created_at >= r.created_at) : [];
  let coins = was ? r.coins : 0;
  const kept = since.map((o, i) => {
    const n = full && i === since.length - 1 ? coins : Math.min(coins, Math.floor((p.coins * o.cents) / p.cents));
    coins -= n;
    return { opId: o.op_id, coins: n };
  });
  // (A refund leaves a purchase none unspent, so one made since leaves none here either.)
  const unspent =
    was && !since.length ? ((await sql.first<{ n: number }>("SELECT COALESCE(-SUM(delta), 0) AS n FROM ledger WHERE op_id = ? AND asset_kind = 'purchase'", r.op_id))?.n ?? 0) : 0;
  const never = others.some((o) => o.kind === "unclaimed");
  const credited = never || !p.ref || !!(await sql.first("SELECT 1 AS ok FROM ledger WHERE op_id = ?", creditOpId(p.ref)));
  // (A chargeback from before `counted` was kept: one that took coins counted.)
  const counted = !!was && (r.counted ?? (r.coins > 0 ? 1 : 0)) === 1;
  const then: (AccountState & { closed_reason: string | null }) | null = was && { ...was, coins: was.coins + coins };
  let tooLate = false;
  if (was && then && counted) {
    then.refund_count = Math.max(0, was.refund_count - 1);
    then.chargebacks = Math.max(0, was.chargebacks - 1);
    if (heldAt(was.hold_until, now)) {
      if (then.refund_count < PAYMENTS.hold.after) then.hold_until = now;
      else if (was.hold_until === r.hold_after) then.hold_until = Math.min(was.hold_until!, Math.max(now, r.hold_before ?? 0));
    }
    if (was.closed_at !== null && was.closed_reason === "chargebacks") {
      const later = await sql.first(
        "SELECT 1 AS ok FROM refunds WHERE user_id = ? AND kind = 'chargeback' AND status = 'lost' AND COALESCE(counted, coins > 0) AND created_at > ?",
        p.user_id,
        r.created_at,
      );
      if (then.chargebacks < 2 || (was.closed_at === r.created_at && !later)) {
        tooLate = now >= was.closed_at + keptDays(was.closed_reason) * DAY_MS;
        if (!tooLate) then.closed_at = null;
      }
    }
  }
  return {
    session: p.session_id,
    paymentIntent: p.payment_intent,
    refundedCents: p.refunded_cents,
    opId: r.op_id,
    user: was ? p.user_id : null,
    took: r.coins,
    coins,
    unspent,
    sinceCents: since.reduce((n, o) => n + o.cents, 0),
    kept,
    status: !credited ? "unclaimed" : full ? "refunded" : others.length ? "part_refunded" : "paid",
    owed: others.filter((o) => o.stopped).map((o) => ({ kind: o.kind, cents: o.cents, pressed: o.created_at })),
    counted,
    was,
    then,
    tooLate,
  };
}

/** The undo's ledger op, once per chargeback. */
export const undoOpId = (chargebackOp: string) => `undo:${chargebackOp}`;

/**
 * Undo a purchase's chargeback (Dec 25, docs/decisions/2026-12-25-dispute-won.md; the Payments tab's button, which first asks Stripe whether
 * the bank closed the dispute in our favor: payments-admin.ts undoOrder). All of undoPlan in one batch, whose guard is the chargeback's own
 * row going from `lost` to `won` while the purchase and the account are as read, so it happens once whoever presses; a change meanwhile (a
 * refund by hand, another chargeback, a delete) is planned again once. The admin's row (`by`, `detail`, `reason`) goes in the same batch.
 * Then the money of the refunds the dispute stopped, by the same `send` and key as their first try (one that fails stays pending: the stuck
 * alert). Answers what it did, and how many of those refunds went; null: nothing to undo (undone already); "changed": refused twice.
 */
export async function undoChargeback(
  sql: Sql,
  sessionId: string,
  by: string,
  detail: (plan: UndoPlan) => string,
  reason: string,
  now: number,
  send: SendRefund = standInRefund,
): Promise<{ plan: UndoPlan; sent: number } | "changed" | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const plan = await undoPlan(sql, sessionId, now);
    if (!plan) return null;
    const { was, then, user } = plan;
    const p = (await sql.first<Own>(`SELECT ${OWN_COLS} FROM purchases WHERE session_id = ?`, sessionId))!;
    const me = user ? await ledgerAccount(sql, user) : null;
    if (user && !me) continue;
    const nonce = newId(9);
    const mine = cond("EXISTS (SELECT 1 FROM refunds WHERE op_id = ? AND status = ?)", plan.opId, `new:${nonce}`);
    const legs = me && p.ref ? giveBackLegs(me.user, p.ref, plan.coins, plan.unspent, p.ref) : [];
    const signIn = was?.closed_at != null && then?.closed_at === null ? await identityHashes((await sql.first<{ email: string | null; google_sub: string | null }>("SELECT email, google_sub FROM users WHERE id = ?", user))!) : [];
    const asRead = and(
      cond("EXISTS (SELECT 1 FROM purchases WHERE session_id = ? AND status = 'disputed' AND ref IS ? AND refunded_cents = ?)", p.session_id, p.ref, plan.refundedCents),
      // (Nor one of the stopped refunds sent by hand since, which leaves `refunded_cents` as it was.)
      cond("(SELECT COUNT(*) FROM refunds WHERE session_id = ? AND stopped = 1) = ?", p.session_id, plan.owed.length),
      was ? cond("EXISTS (SELECT 1 FROM users WHERE id = ? AND refund_count = ? AND chargebacks = ? AND hold_until IS ? AND closed_at IS ?)", user, was.refund_count, was.chargebacks, was.hold_until, was.closed_at) : cond("1"),
    );
    await sql.batch([
      stmt(`UPDATE refunds SET status = ? WHERE op_id = ? AND status = 'lost' AND ${asRead.sql}`, `new:${nonce}`, plan.opId, ...asRead.params),
      ...(me && legs.length ? opStatements(me, { id: undoOpId(plan.opId), reason: "chargeback-undone", now, when: mine, legs }, nonce) : []),
      statusTo(p.session_id, plan.status, mine),
      ...plan.kept.map((k) => stmt(`UPDATE refunds SET coins = ? WHERE op_id = ? AND ${mine.sql}`, k.coins, k.opId, ...mine.params)),
      stmt(`UPDATE refunds SET status = 'pending', stopped = NULL WHERE session_id = ? AND stopped = 1 AND ${mine.sql}`, p.session_id, ...mine.params),
      ...(then && plan.counted
        ? [
            // (Its one-time message not shown yet never is, and the next chargeback's still will be.)
            stmt(
              `UPDATE users SET refund_count = ?, chargebacks = ?, chargeback_seen = MIN(chargeback_seen, ?), hold_until = ?, closed_reason = CASE WHEN ? IS NULL THEN NULL ELSE closed_reason END, closed_at = ? WHERE id = ? AND ${mine.sql}`,
              then.refund_count,
              then.chargebacks,
              then.chargebacks,
              then.hold_until,
              then.closed_at,
              then.closed_at,
              user,
              ...mine.params,
            ),
            // (Another chargeback that came just after this one found the hold this one left: undone later, it goes back past both.)
            stmt(
              `UPDATE refunds SET hold_before = c.hold_before FROM (SELECT hold_before, hold_after FROM refunds WHERE op_id = ?) c
               WHERE refunds.user_id = ? AND refunds.kind = 'chargeback' AND refunds.op_id != ? AND refunds.hold_before = c.hold_after AND ${mine.sql}`,
              plan.opId,
              user,
              plan.opId,
              ...mine.params,
            ),
            // (Open again: its email and Google id may buy again, as Reopen has it.)
            ...signIn.map(([kind, hash]) => stmt(`DELETE FROM closed_identities WHERE kind = ? AND hash = ? AND ${mine.sql}`, kind, hash, ...mine.params)),
          ]
        : []),
      adminLogRow(by, user ?? DELETED, "undo chargeback", detail(plan), now, mine, cond("?", `undo:${nonce}`), reason),
      stmt("UPDATE refunds SET status = 'won' WHERE op_id = ? AND status = ?", plan.opId, `new:${nonce}`),
    ]);
    // (Ours by its log row: an account deleted meanwhile fails the guard above, and the next pass writes the row as the deleted one's.)
    const ours = await sql.first("SELECT 1 AS ok FROM payments_log WHERE op_id = ?", `undo:${nonce}`);
    if (!ours) continue;
    let sent = 0;
    for (const o of plan.owed) if (await sendMoney(sql, p, o.kind, o.cents, send, { since: o.pressed })) sent++;
    return { plan, sent };
  }
  return (await undoPlan(sql, sessionId, now)) ? "changed" : null;
}

/** A chargeback's one-time message (the design's section 4): due while the account has more chargebacks than it has seen the message for. */
export async function chargebackNoticeSeen(sql: Sql, userId: string): Promise<void> {
  await sql.run("UPDATE users SET chargeback_seen = chargebacks WHERE id = ?", userId);
}

/**
 * A sign-in to a closed account (the design's section 4: "sign-in is refused (the ban's path)"; api.ts, by email and by Google): is the
 * account this email or Google account (or, for a password, this id) signs in to closed, and why? Null: it isn't. (For Google, the address
 * it brings too: the same person.)
 */
export async function closedSignIn(sql: Sql, kind: "google" | "email" | "id", value: string, email: string | null = null): Promise<{ id: string; google_sub: string | null; pass_at: number | null; closed_at: number; closed_reason: string | null } | null> {
  const col = kind === "google" ? "google_sub" : kind;
  return sql.first(`SELECT id, google_sub, pass_at, closed_at, closed_reason FROM users WHERE closed_at IS NOT NULL AND (${col} = ?1 OR (?2 IS NOT NULL AND email = ?2)) LIMIT 1`, value, kind === "google" ? email : null);
}

/** A support refund's op (the email path): `claim:<ref>`, once per purchase. */
export const claimOpId = (ref: string) => `claim:${ref}`;

/**
 * The email path (Eric, Dec 2: "email support@hunchess.com with the order number ... a refund requested that way can be processed
 * without a manual review"; the design's "parent or unauthorized claims"): support types the order number a player emailed (POST
 * /api/admin/payments/refund, admins only; the Payments tab's Refund in full, PR 10) and the purchase is refunded in full, at any age:
 * all its money not refunded yet, and all its coins not taken back yet (spent ones too: the balance may go below zero, as a
 * chargeback's), its unspent coins to 0, `refunded`, the refunds row (kind `claim`) and one count toward the hold (the design's call 4),
 * in one op `claim:<ref>`; then the money through the same seam as the player's Refund. Opened items stay. A deleted account's kept sale:
 * the money and the record only. Refused: no such order, refunded in full or charged back already.
 */
export async function claimRefund(sql: Sql, typedOrder: string, now: number, send: SendRefund = standInRefund): Promise<Claim> {
  const found = await findOrder(sql, typedOrder);
  if (!found) return { ok: false, message: "No purchase has that order number." };
  return claimSession(sql, found.sessionId, now, send, true);
}

/**
 * One purchase refunded in full by support, found by its checkout session (the Payments tab's Refund in full, after findOrder): as
 * claimRefund. `also`: rows for the claim's own batch (the admin's log row: payments-admin.ts refundOrder).
 */
export const claimPurchase = (sql: Sql, sessionId: string, now: number, send: SendRefund = standInRefund, also?: ClaimAlso): Promise<Claim> =>
  claimSession(sql, sessionId, now, send, true, also);

/** What a support refund did: the coins taken back and the money (before tax), and whether the money went; or why not. */
export type Claim = { ok: true; coins: number; cents: number; sent: boolean } | { ok: false; message: string };

/**
 * Rows that go in a support claim's own batch, before its money is sent (so a request cut off in its money step has them): written only
 * if the claim applies (`ours`, this attempt's), with what it takes back (`coins`) and its money before tax (`cents`).
 */
export type ClaimAlso = (ours: Cond, c: { coins: number; cents: number }) => Stmt[];

/**
 * One purchase refunded in full by support (claimRefund's, and each of Refund everything's), by its checkout session: as claimRefund
 * says. `count`: whether this one counts toward the hold (holdCount, in the claim's own batch); `also`: more rows for that batch. A change
 * between the read and the write (a spend's draw, the player's own refund) refuses it; it's read and tried again once.
 */
async function claimSession(sql: Sql, sessionId: string, now: number, send: SendRefund, count: boolean, also?: ClaimAlso): Promise<Claim> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const p = await sql.first<Own & { user_id: string; refunded_cents: number }>(`SELECT ${OWN_COLS}, user_id, refunded_cents FROM purchases WHERE session_id = ?`, sessionId);
    if (!p) return { ok: false, message: "No purchase has that order number." };
    if (p.status === "refunded") return { ok: false, message: REFUND_LINES.refunded };
    if (p.status === "disputed") return { ok: false, message: REFUND_LINES.disputed };
    if (p.status !== "paid" && p.status !== "part_refunded") return { ok: false, message: `That purchase is ${p.status}: nothing was credited, so refund it in Stripe.` };
    const cents = Math.max(0, p.cents - p.refunded_cents);
    const refundedCoins = (await sql.first<{ n: number }>("SELECT COALESCE(SUM(coins), 0) AS n FROM refunds WHERE session_id = ? AND kind != 'chargeback'", p.session_id))?.n ?? 0;
    const take = Math.max(0, p.coins - refundedCoins);
    const me = p.ref ? await ledgerAccount(sql, p.user_id) : null;
    const asRead = cond("EXISTS (SELECT 1 FROM purchases WHERE session_id = ? AND status = ? AND remaining = ? AND refunded_cents = ?)", p.session_id, p.status, p.remaining, p.refunded_cents);
    const marked = (guard: Cond) => stmt(`UPDATE purchases SET status = 'refunded', refunded_cents = cents WHERE session_id = ? AND ${guard.sql}`, p.session_id, ...guard.params);
    if (!me || !p.ref) {
      // (A deleted account's kept sale: no ledger, no account; the money back and the record, once.)
      const opId = `deleted:${newId()}`;
      await sql.batch([
        stmt(
          `INSERT INTO refunds (op_id, session_id, user_id, kind, cents, coins, status, created_at) SELECT ?, session_id, user_id, 'claim', ?, 0, 'pending', ? FROM purchases WHERE session_id = ? AND ${asRead.sql}`,
          opId,
          cents,
          now,
          p.session_id,
          ...asRead.params,
        ),
        marked(cond("EXISTS (SELECT 1 FROM refunds WHERE op_id = ?)", opId)),
        ...(also?.(cond("EXISTS (SELECT 1 FROM refunds WHERE op_id = ?)", opId), { coins: 0, cents }) ?? []),
      ]);
      if (!(await sql.first("SELECT 1 AS ok FROM refunds WHERE op_id = ?", opId))) continue;
      return { ok: true, coins: 0, cents, sent: await sendMoney(sql, p, "claim", cents, send) };
    }
    const ref = p.ref;
    const opId = claimOpId(ref);
    const legs = takeBackLegs(me.user, ref, take, p.remaining, ref);
    const done = legs.length
      ? await applyOp(sql, me, {
          id: opId,
          reason: "claim",
          now,
          when: asRead,
          legs,
          also: (ours) => [
            marked(ours),
            stmt(
              `INSERT INTO refunds (op_id, session_id, user_id, kind, cents, coins, status, created_at) SELECT ?, ?, ?, 'claim', ?, ?, 'pending', ? WHERE ${ours.sql}`,
              opId,
              p.session_id,
              me.user,
              cents,
              take,
              now,
              ...ours.params,
            ),
            ...(count ? countToHold(me.user, now, ours) : []),
            ...(also?.(ours, { coins: take, cents }) ?? []),
          ],
        })
      : "refused";
    if (done === "applied") return { ok: true, coins: take, cents, sent: await sendMoney(sql, p, "claim", cents, send) };
    if (done === "replay") return { ok: false, message: REFUND_LINES.refunded };
    // (No coins left to take, and part refunded already: there's nothing for the ledger; the earlier refund took them. Or refused: read again.)
    if (!legs.length) return { ok: false, message: REFUND_LINES.refunded };
  }
  return { ok: false, message: REFUND_LINES.retry };
}

/**
 * The purchases Refund everything would refund now (the account's paid or part-refunded purchases that were credited to it: a `ref`),
 * newest first (ties by session): the Payments tab greys the button while there are none. The first one's `ref` is a press's count key
 * (refundEverything), so it's read with the rest.
 */
export async function claimable(sql: Sql, userId: string): Promise<{ session_id: string; ref: string; cents: number; refunded_cents: number }[]> {
  return sql.all(
    "SELECT session_id, ref, cents, refunded_cents FROM purchases WHERE user_id = ? AND ref IS NOT NULL AND status IN ('paid', 'part_refunded') ORDER BY paid_at DESC, session_id",
    userId,
  );
}

/**
 * What Refund everything did: the purchases it refunded, their coins taken back and money (before tax), how many sent; and any it
 * couldn't. `counted`: whether it counted toward the hold (not when an earlier Refund everything of the same purchases did); `gone`: the
 * account was deleted before its first refund's batch (or just after), so its log row is the deleted account's and nothing counts;
 * `logId`: its log row's op_id (written in its first refund's batch), or null when it refunded nothing or the account is gone.
 */
export interface ClaimAll {
  purchases: number;
  coins: number;
  cents: number;
  sent: number;
  missed: { session: string; message: string }[];
  counted: boolean;
  gone: boolean;
  logId: string | null;
}

/** Refund everything's count key (the design's call 4): `claimall:<ref>`, the ref of the newest purchase a press read to refund. */
export const claimAllKey = (ref: string) => `claimall:${ref}`;

/**
 * Refund everything (the design's section 3, "parent or unauthorized claims", and call 4; the admins' Payments tab, PR 10): every
 * purchase of the account still `paid` or `part_refunded` refunded in full by support's own path (claimSession: op `claim:<ref>` each, at
 * any age, spent coins too, below zero if they must), and it **counts as one refund** toward the hold, whatever the timing.
 *   - A press's key purchase is the newest one it read to refund (claimable's first, read with the rest: PR 10's delta review, nit 3).
 *     The first of its refunds that goes through writes the admin's log row (`by`) in its own batch, before any money is sent (PR 10's
 *     review, finding 3), and that batch decides the count: the press counts only if its key purchase was paid after the key purchase of
 *     every counted Refund everything of the account. A counted row holds its key, `claimall:<ref>` (op_id is unique); a press that
 *     doesn't count holds `claimall:<ref>:<nonce>` and says so.
 *   - So it counts once for two presses at once, for a press that starts while another sends money (the review's finding 1), and for a
 *     retry after a cut-off, even when a newer purchase was paid and refunded in between (the delta review's finding 2). A purchase paid
 *     after the last counted press's key purchase makes a new key, so a Refund everything that refunds it counts: it's a new claim.
 *   - The row says it started; payments-admin.ts refundAll then writes what it did. An account deleted before that batch gets its row as
 *     the deleted account's, and nothing counts (adminLogRow; the delta review's finding 1).
 * A purchase refunded by someone else meanwhile is left as it is; one that can't go through is listed. Opened items stay.
 */
export async function refundEverything(sql: Sql, userId: string, by: string, now: number, send: SendRefund = standInRefund): Promise<({ ok: true } & ClaimAll) | { ok: false; message: string }> {
  const rows = await claimable(sql, userId);
  const newest = rows[0];
  if (!newest) return { ok: false, message: PAY_ADMIN_LINES.nothing };
  const key = claimAllKey(newest.ref);
  const mine = `${key}:${newId(6)}`;
  const started = PAY_ADMIN_LINES.started(rows.length, rows.reduce((s, r) => s + r.cents - r.refunded_cents, 0));
  // (A counted Refund everything whose key purchase is this press's or newer covers it: newer is paid later, or at the same time with its
  // session first, as claimable sorts. Checked in the batch.)
  const covered = cond(
    `EXISTS (SELECT 1 FROM payments_log l JOIN purchases k ON l.op_id = 'claimall:' || k.ref JOIN purchases n ON n.session_id = ?
     WHERE l.user_id = ? AND k.user_id = ? AND (k.paid_at > n.paid_at OR (k.paid_at = n.paid_at AND k.session_id <= n.session_id)))`,
    newest.session_id,
    userId,
    userId,
  );
  // (This press's log row, in its first refund's batch: its own op_id when covered, else the key; the count only when it took the key.)
  const logged: ClaimAlso = (ours) => [
    adminLogRow(by, userId, "refund everything", started, now, ours, cond(`CASE WHEN ${covered.sql} THEN ? ELSE ? END`, ...covered.params, mine, key)),
    ...countToHold(userId, now, cond(`${ours.sql} AND EXISTS (SELECT 1 FROM payments_log WHERE op_id = ?) AND NOT EXISTS (SELECT 1 FROM payments_log WHERE op_id = ?)`, ...ours.params, key, mine)),
  ];
  const done: ClaimAll = { purchases: 0, coins: 0, cents: 0, sent: 0, missed: [], counted: false, gone: false, logId: null };
  let logging = true;
  for (const r of rows) {
    const c = await claimSession(sql, r.session_id, now, send, false, logging ? logged : undefined);
    if (c.ok) {
      if (logging) {
        // (Which row it wrote: the key's (it counted), its own, or neither (the account was deleted: the deleted account's, without one).)
        logging = false;
        const row = await sql.first<{ op_id: string }>("SELECT op_id FROM payments_log WHERE op_id IN (?, ?)", key, mine);
        done.logId = row?.op_id ?? null;
        done.counted = row?.op_id === key;
        done.gone = !row;
      }
      done.purchases++;
      done.coins += c.coins;
      done.cents += c.cents;
      if (c.sent) done.sent++;
    } else if (c.message !== REFUND_LINES.refunded) {
      done.missed.push({ session: r.session_id, message: c.message });
    }
  }
  if (!done.purchases && !done.missed.length) return { ok: false, message: PAY_ADMIN_LINES.nothing };
  return { ok: true, ...done };
}

/** The Payments tab's lines (admins read them; payments-admin.ts shows the rest). */
export const PAY_ADMIN_LINES = {
  nothing: "Nothing to refund: every purchase is refunded or charged back already.",
  /** Refund everything's log row until it finishes (so it stays when the request was cut off). */
  started: (n: number, cents: number) =>
    `Started on ${n} ${n === 1 ? "purchase" : "purchases"} ($${(cents / 100).toFixed(2)} before tax) and not finished: their refunds show which went.`,
} as const;
