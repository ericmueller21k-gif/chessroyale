import { PAYMENTS, SHOP, XP } from "./settings.ts";
import { ageInMonths, youngerThan } from "./player-age.ts";
import { pausedLine } from "./pauses.ts";

/**
 * Bought coins (the payments design, docs/decisions/2026-11-17-payments-design.md section 2; its storage, PR 5:
 * docs/decisions/2026-11-26-purchases-storage.md; PAYMENTS in settings.ts; the server's side in server/purchases.ts): the rules, pure.
 * One coin on screen; underneath, each purchase keeps its coins still unspent (`remaining`), moved only through the ledger.
 *   - **Bought** = the sum of every purchase's `remaining`; **earned** = coins − bought. Earned is below zero only after a purchase's
 *     coins were taken back (a chargeback, later): earned coins then pay that back before any are spent.
 *   - **Spending takes earned coins first,** then the oldest purchase's `remaining`, then the next (spendPlan).
 *   - **Refundable** = the `remaining` of purchases paid in the last PAYMENTS.refundDays days, never more than the coins (refundableCoins).
 */

/** A coin pack (PAYMENTS.packs). */
export type CoinPack = (typeof PAYMENTS.packs)[number];
/** The pack with this id, if it's sold. */
export const packOf = (id: unknown): CoinPack | undefined => PAYMENTS.packs.find((p) => p.id === id);

/**
 * A purchase's coins still unspent: its ledger reference (`purchases.ref`: its own random id, never the Checkout Session's, so a kept
 * sales record can't lead back to the ledger), how many, and when it was paid (the oldest are spent first).
 */
export interface Unspent {
  ref: string;
  remaining: number;
  paidAt: number;
}

/** Bought coins: what every purchase still holds unspent. */
export const boughtOf = (unspent: readonly Unspent[]): number => unspent.reduce((n, u) => n + Math.max(0, u.remaining), 0);

/** How a spend of `price` coins is paid: earned coins first, then each purchase drawn on, oldest first. */
export interface SpendPlan {
  price: number;
  /** The coins as read. A spend that draws on purchases is guarded on them too, so a give-back to an older purchase since is seen. */
  coins: number;
  /** Earned coins as read (coins − bought). The spend is guarded on it, so a change since (a grant, another spend) is seen. */
  earned: number;
  /** Of the price, what earned coins pay. */
  fromEarned: number;
  /** Then each purchase drawn on, oldest first: what it pays (`take`) and its `remaining` as read (`was`: the spend's guard). */
  draws: { ref: string; take: number; was: number }[];
}

/** Oldest paid first; a tie by its id, so every read draws in the same order. */
const oldestFirst = (a: Unspent, b: Unspent) => a.paidAt - b.paidAt || (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0);

/**
 * A spend of `price` (whole coins, 0 or more) from `coins` with these purchases unspent: earned coins first (none while earned is
 * below zero), then the oldest purchase's remaining, then the next. Null: not enough coins. Any number of purchases may be drawn on: the
 * spend's guard binds them as one value (the server's spendGuard; the audit's item 8, Dec 6).
 */
export function spendPlan(coins: number, unspent: readonly Unspent[], price: number): SpendPlan | null {
  if (!Number.isInteger(price) || price < 0) throw new Error(`spendPlan: a price of whole coins, 0 or more (${price})`);
  if (coins < price) return null;
  const earned = coins - boughtOf(unspent);
  const fromEarned = Math.min(price, Math.max(0, earned));
  let rest = price - fromEarned;
  const draws: SpendPlan["draws"] = [];
  for (const u of [...unspent].sort(oldestFirst)) {
    if (!rest) break;
    if (u.remaining <= 0) continue;
    const take = Math.min(rest, u.remaining);
    draws.push({ ref: u.ref, take, was: u.remaining });
    rest -= take;
  }
  // (Unreachable: coins ≥ price, and what earned doesn't pay, bought holds, as coins = earned + bought.)
  if (rest) throw new Error(`spendPlan: ${rest} coins unplaced (coins ${coins}, bought ${boughtOf(unspent)}, price ${price})`);
  return { price, coins, earned, fromEarned, draws };
}

const DAY_MS = 86_400_000;
/** Paid within the refund window at `now`: less than PAYMENTS.refundDays days (of 24 hours) ago. */
export const inRefundWindow = (paidAt: number, now: number): boolean => now - paidAt < PAYMENTS.refundDays * DAY_MS;

/** Refundable coins: the unspent coins of purchases paid in the refund window, never more than `coins` (and never below 0). */
export function refundableCoins(coins: number, unspent: readonly Unspent[], now: number): number {
  const recent = boughtOf(unspent.filter((u) => inRefundWindow(u.paidAt, now)));
  return Math.max(0, Math.min(coins, recent));
}

// ---------------- Who may buy (Nov 26, payments PR 6; the design's sections 3, 4 and 9; docs/decisions/2026-11-26-who-may-buy.md) ----------------
// Signed in; buying not paused (PAUSE_PAYMENTS); 16 or older by the age band answered at the first Buy; 16-17 at most
// PAYMENTS.buyers.minorCapCents a month; in the US or Canada; not held; not closed. buyAnswer is the whole rule, pure: the server reads the facts (purchases.ts buyStatus) and refuses a
// checkout by it (recordCheckout, in its statement too); the coin screen (PR 7) shows each Buy greyed with its line.

/**
 * The age bands asked at the first Buy, youngest first: only the band leaves the device and is stored (`users.buy_band`), never a birth
 * date. Their names are the bands at PAYMENTS.buyers' ages (minAge 16, adultAge 18).
 */
export const BUY_BANDS = ["under-16", "16-17", "18+"] as const;
export type BuyBand = (typeof BUY_BANDS)[number];
/** The question's other answer: under the age for an account (player-age.ts). Never a band and never stored as one. */
export const TOO_YOUNG = "too-young";
export const isBuyBand = (v: unknown): v is BuyBand => (BUY_BANDS as readonly unknown[]).includes(v);

/**
 * The band of a birth month (1-12) and year on `today` (the device works it out). Only the month and year are asked, so the birth
 * month itself counts as not yet complete (the review's M1): 16 starts on the 1st of the month after the 16th-birthday month, 18
 * likewise. A truthful answer then never lets a 15-year-old buy (nor a 17-year-old skip the cap); someone born on the 1st waits one
 * month more. (The age for an account rounds the other way, a few weeks early at most: youngerThan.)
 * Under `min`, the age for an account where they are (BuyStatus's `minAge`): TOO_YOUNG, which closes it.
 */
export function buyBandOf(month: number, year: number, today: Date, min: number): BuyBand | typeof TOO_YOUNG {
  if (youngerThan(min, month, year, today)) return TOO_YOUNG;
  const months = ageInMonths(month, year, today) - 1;
  return months < PAYMENTS.buyers.minAge * 12 ? "under-16" : months < PAYMENTS.buyers.adultAge * 12 ? "16-17" : "18+";
}

/** `at` plus whole calendar months (UTC; a day the month hasn't, as the 31st, runs into the next month, as Date does). */
const addMonths = (at: number, months: number) => {
  const d = new Date(at);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds());
};

/** When an answered band is asked again: an under-18 one, PAYMENTS.buyers.askAgainMonths after it was answered; 18+ never (null). */
export const bandAskAgainAt = (band: BuyBand, at: number): number | null => (band === "18+" ? null : addMonths(at, PAYMENTS.buyers.askAgainMonths));

/** The band question comes first at a Buy: never answered, or an under-18 band whose time to ask again has come. */
export function bandDue(band: BuyBand | null, at: number | null, now: number): boolean {
  if (!band || at === null) return true;
  const again = bandAskAgainAt(band, at);
  return again !== null && now >= again;
}

/**
 * The band kept after an answer: the first one as given; asked again, at most one band above the one stored (so under-16 reaches 18+
 * in two askings, a year apart at least). A lower answer is kept as given: the safer reading of a young player's own word.
 */
export function bandAfter(stored: BuyBand | null, answer: BuyBand): BuyBand {
  if (!stored) return answer;
  return BUY_BANDS[Math.min(BUY_BANDS.indexOf(answer), BUY_BANDS.indexOf(stored) + 1)]!;
}

/**
 * The start of the buying month holding `t` (the 16-17 cap's month): the 1st at XP.dayStartUtcHour UTC, when the XP day turns too
 * (midnight Pacific standard time, 3 am Eastern; in summer 1 am Pacific and 4 am Eastern, and in Hawaii 10 pm the evening before all
 * year: any one turn is off for some zone). UTC, never the device's clock: it can't be moved by changing the phone's time zone, and
 * nothing about where the player lives is stored.
 */
export function buyMonthStart(t: number): number {
  const shift = XP.dayStartUtcHour * 3_600_000;
  const d = new Date(t - shift);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) + shift;
}

/** Money as the coin screen shows it: whole dollars bare ("$50"), else with cents ("$45.01"). */
export const dollars = (cents: number): string => (cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`);

/**
 * Every line a player sees about buying in normal play, in one place (the design's section 9 for the first four, section 1 for the
 * pause's, section 3 for a hold's, section 4 for closed; two of recordCheckout's refusals, another account's checkout or another
 * pack's, come only from a server bug and are written there). A Buy that can't be bought shows greyed with its line, and a tap shows it (Eric, Nov 18: "just gray
 * it out ... you can still click it").
 */
export const BUY_LINES = {
  /**
   * While coin packs aren't on sale (PAYMENTS.live off, the server's switch; the money review's first change, Dec 3): every Buy greyed
   * with it, no band asked and no checkout.
   */
  notOnSale: "Coin packs aren't on sale yet. You can earn coins by playing.",
  guest: "Sign in to buy coins.",
  /** While PAUSE_PAYMENTS is on (kill-switches.ts; the design's section 1): webhooks, credits and refunds keep working. */
  paused: pausedLine("payments"),
  young: `Buying coins is for players ${PAYMENTS.buyers.minAge} and older.`,
  country: "Coin packs aren't sold in your country yet. You can still earn coins by playing.",
  /** In a province where packs aren't sold (PAYMENTS.buyers.notIn). */
  province: "Coin packs aren't sold in your province yet. You can still earn coins by playing.",
  /**
   * The wallet below zero (Dec 3, the money review's issue 3: a chargeback took back coins already spent): a pack bought now would
   * first pay that back, so Buy is greyed until coins earned by playing have. It says why the count is below zero, on whichever account of
   * the player's that is (a debt follows them past a deleted account, Dec 23).
   */
  belowZero: "You spent coins that were refunded or charged back, so your balance is below zero. Earn it back to buy again.",
  /** A hold's: no reason, no date (the design's section 3). */
  held: "Purchasing isn't available on this account.",
  /** The design's line for a closed account's sign-in (section 4); until PR 9 refuses that sign-in, its Buy says it too. */
  closed: "This account is closed. Questions: support@hunchess.com",
  /** Not a greyed line: a Buy with the band question due asks it first (`askBand`). A checkout without the answer is refused with it. */
  band: "Before you buy coins: when were you born?",
  /** The question asked back before it counts (everyone's, whatever they picked): "You picked March 2016. Is that right?" */
  picked: (month: string, year: string) => `You picked ${month} ${year}. Is that right?`,
  /** Not a greyed line: a new Buy closes the open checkout first (PR 8). Two Buys at once: the second is refused with it. */
  open: "Another checkout is open. Finish it, or try again in a moment.",
  /** The band question's answers refused (POST /api/buy/band): not a band (400); one when it isn't due (409). */
  answer: "Answer the question.",
  answered: "You've answered this already.",
  /** A checkout of a pack that isn't one of PAYMENTS.packs. */
  noPack: "That coin pack isn't sold.",
  /** A checkout recorded before that's no longer pending (paid or expired): PR 8 makes a new one, never sends the player to it. */
  ended: "That checkout has ended. Try again.",
  /** A Buy that finds the last checkout paid (Dec 23: the browser's back from Stripe's page after paying): no other page opens; Pay again does. */
  wentThrough: "Your last payment went through and your coins were added. To buy another pack, press Pay again.",
  /** A checkout its statement refused with nothing else to say why (the account changed between the reads). */
  retry: "That didn't go through. Try again.",
  // ---- Stripe's checkout and the way back (PR 8, Dec 13; the server's checkout.ts) ----
  /** A Buy whose price on screen isn't the server's any more (PR 7's delta review D2): nothing is made, and the screen reads the packs again. */
  priceChanged: "The price of that pack just changed. Check the new price and tap it again.",
  /** No way to take payment on this server (no Stripe key, and not a test server). */
  noCheckout: "Payments aren't set up here yet.",
  /** Stripe didn't answer the checkout. */
  stripeDown: "The payment page didn't answer. Try again in a moment.",
  /** Back from Stripe with a checkout that isn't this account's, or none. */
  paidUnknown: "We couldn't find that payment. If you were charged, email support@hunchess.com.",
  /** Back from Stripe before the payment is confirmed. */
  paidPending: "Your payment is still being confirmed. Your coins will show up in a moment.",
  /** Back from Stripe with a checkout that ended unpaid. */
  paidEnded: "That checkout ended before it was paid, so no money was taken.",
  /** Back from Stripe with a payment we couldn't credit (a card from outside the US and Canada, say), refunded at once. */
  paidRefunded: "We couldn't add these coins, so your payment is being refunded. It can take 5 to 10 days to reach your account.",
} as const;
/** The 16-17 cap's line, on each pack that no longer fits this month (the design's section 9). */
export const capLine = (leftCents: number): string => `Monthly limit for players under ${PAYMENTS.buyers.adultAge}: ${dollars(Math.max(0, leftCents))} left.`;

/** What the rule needs to know about an account, read on the server (purchases.ts buyFacts) as of one moment. */
export interface BuyFacts {
  /**
   * Coin packs are on sale here: the server's switch (purchases.ts `salesOpen`: PAYMENTS.live, or a test server's stand-in sales where
   * TEST_SWITCHES is on). Off, nothing else is asked: every Buy says BUY_LINES.notOnSale.
   */
  onSale: boolean;
  /** Signed in (a guest never buys). */
  signedIn: boolean;
  /** PAUSE_PAYMENTS is on (the server's kill-switches.ts, `isPaused(env, "payments")`). */
  paused: boolean;
  /** `users.closed_at` is set (two chargebacks, PR 9). */
  closed: boolean;
  /**
   * The account's email or Google id is a closed account's, closed or erased since (the server's `closed_identities`, Dec 2): it can't buy, and
   * sees the hold's line (no reason, no date).
   */
  barred: boolean;
  /** `users.hold_until`: held while now is before it. */
  holdUntil: number | null;
  /** The request's region in its country (`request.cf.regionCode`, "SK"), or null: not known, so the country alone decides. */
  region: string | null;
  /** The wallet's coins: below zero after a chargeback took back coins already spent (Dec 3: no Buy until they're paid back). */
  coins: number;
  /** The request's country (`request.cf.country`, two capital letters), or null: unknown, so not sold. */
  country: string | null;
  /** The youngest age that may have an account where the request is from (player-age.ts minAgeIn). */
  minAge: number;
  /** The band answered (`users.buy_band`; null: never, or not a band) and when (`buy_band_at`). */
  band: BuyBand | null;
  bandAt: number | null;
  /**
   * This buying month's checkouts, in cents before tax: pending ones too, paid ones less what refunds returned of the price (before tax
   * too; a checkout never below 0); never expired or unclaimed ones, nor the one still open (a new Buy replaces it: PR 8 expires it first).
   */
  spentCents: number;
}

/** A pack as the coin screen offers it, with its Buy's greyed line (null: it can be bought now). */
export interface BuyPack {
  id: string;
  coins: number;
  cents: number;
  line: string | null;
}

/**
 * May this account buy, and if not, why (GET /api/buy; PR 7's coin screen renders it): the one answer.
 *   - `line`: the greyed line for every Buy (signed out, paused, closed, held, the country, under 16), or null.
 *   - `askBand`: a Buy asks the band question first (never answered, or an under-18 band due again); every pack is tappable then.
 *   - `held`: the line is a hold's, so a greyed Buy's tap is posted (POST /api/buy/tap; the admins' "Buy taps while held": the server
 *     counts it only while `users.hold_until` is ahead, so a barred account's taps aren't counted).
 *   - `leftCents`: the 16-17 band's money left this month (null: no cap applies now).
 *   - `packs`: each pack with its own line: the account's, or the cap's when its price is more than what's left, or null.
 */
export interface BuyStatus {
  line: string | null;
  askBand: boolean;
  held: boolean;
  leftCents: number | null;
  packs: BuyPack[];
  /** Only while `askBand`: the youngest age that may have an account where they are (player-age.ts minAgeIn). An answer under it closes it. */
  minAge?: number;
}

/** Held at `now`: a hold that hasn't ended (it ends at `hold_until` itself). */
export const heldAt = (holdUntil: number | null, now: number): boolean => holdUntil !== null && now < holdUntil;

/**
 * The rule, pure. Its order: not on sale, a guest, buying paused, who the account is (closed, held), where the request is from, the
 * balance below zero, then the band (asked only when nothing before refuses: no age is asked of someone who couldn't buy anyway), then
 * the 16-17 cap per pack.
 */
export function buyAnswer(f: BuyFacts, now: number): BuyStatus {
  const account = !f.onSale
    ? BUY_LINES.notOnSale
    : !f.signedIn
      ? BUY_LINES.guest
      : f.paused
        ? BUY_LINES.paused
        : f.closed
          ? BUY_LINES.closed
          : f.barred || heldAt(f.holdUntil, now)
            ? BUY_LINES.held
            : !f.country || !PAYMENTS.buyers.countries.includes(f.country)
              ? BUY_LINES.country
              : PAYMENTS.buyers.notIn.includes(`${f.country}-${f.region}`)
                ? BUY_LINES.province
                : f.coins < 0
                  ? BUY_LINES.belowZero
                  : null;
  const askBand = !account && bandDue(f.band, f.bandAt, now);
  const line = account ?? (!askBand && f.band === "under-16" ? BUY_LINES.young : null);
  const leftCents = !line && !askBand && f.band === "16-17" ? Math.max(0, PAYMENTS.buyers.minorCapCents - f.spentCents) : null;
  return {
    line,
    askBand,
    ...(askBand ? { minAge: f.minAge } : {}),
    held: line === BUY_LINES.held,
    leftCents,
    packs: PAYMENTS.packs.map((p) => ({ id: p.id, coins: p.coins, cents: p.cents, line: line ?? (leftCents !== null && p.cents > leftCents ? capLine(leftCents) : null) })),
  };
}

/** Why a checkout of this pack is refused now (the line its Buy shows, or the band question's), or null: the rule lets it through. */
export function checkoutLine(status: BuyStatus, packId: string): string | null {
  const pack = status.packs.find((p) => p.id === packId);
  if (!pack) return BUY_LINES.noPack;
  return pack.line ?? (status.askBand ? BUY_LINES.band : null);
}

// ---------------- Refunds (Dec 2, payments PR 9; the design's sections 3 and 4; docs/decisions/2026-12-02-refunds.md) ----------------
// A purchase's unspent coins can be refunded for PAYMENTS.refundDays days, no questions asked: the coins come off and the money goes
// back, in proportion to the coins (refundOffer). Opened items stay. Once refunded (in full or in part) or charged back, a purchase holds
// no unspent coins and can't be refunded again. Every line a player sees about it is here.

/** A purchase as the refund rule reads it (the server's row). */
export interface RefundFacts {
  /** paid | refunded | part_refunded | disputed (an account's own purchases are never another status). */
  status: string;
  /** The pack's coins and price before tax, as bought. */
  coins: number;
  cents: number;
  /** Its coins still unspent. */
  remaining: number;
  paidAt: number;
  /** The account's hold's end (users.hold_until; null: never held). While it's ahead, Refund is greyed (Eric, Dec 2: "abuse quietly greys refunds (the hold)"). */
  holdUntil?: number | null;
}

/** What a refund of one purchase would give back now: its coins and the money (before tax), or why it can't. */
export type RefundOffer = { coins: number; cents: number; line: null } | { coins: 0; cents: 0; line: string };

/** Every line a player sees about refunds and item returns (the server's refusals and each greyed Refund's and Return's line). */
export const REFUND_LINES = {
  old: `Coins can be refunded for ${PAYMENTS.refundDays} days after you buy them. For anything else, email support@hunchess.com.`,
  spent: "You've spent the coins from this purchase.",
  /**
   * Its coins unspent, but the wallet holds none of them (Dec 3, the money review's issue 3: a chargeback or support's refund of another
   * purchase took back coins already spent): never "spent", which isn't true. Support's email path still refunds it.
   */
  lowBalance: "Your coin balance is too low to refund these coins. Email support@hunchess.com.",
  /** Its unspent coins are worth less than a cent (one coin of a pack). */
  tooLittle: "Too little is left of this purchase to refund.",
  refunded: "This purchase has been refunded.",
  disputed: "This purchase was charged back.",
  /** While the account is held (Eric, Dec 2: "abuse quietly greys refunds (the hold)"): no reason and no date, as BUY_LINES.held; support's email path still refunds. */
  held: "Refunds aren't available on this account. Email support@hunchess.com with the order number.",
  /** An order number that isn't one of this account's purchases (another account's, or none). */
  notFound: "We couldn't find that purchase on your account.",
  /** The refund message's comment: too long (the box stops at PAYMENTS.commentMax anyway), or empty. */
  commentLong: `Please keep it under ${PAYMENTS.commentMax} characters.`,
  commentEmpty: "Write something first, or close this.",
  /** A comment for a purchase with no refund of the player's own. */
  noRefund: "That purchase hasn't been refunded.",
  returnsUsed: `You've used your ${PAYMENTS.itemReturns} item returns.`,
  notBought: "Only items you bought with coins can be returned.",
  notOwned: "You don't have that item.",
  /** Signed out (a guest): no purchases, no returns. */
  guest: "Sign in to see your purchases.",
  retry: "That didn't go through. Try again.",
} as const;

/** How many item returns are left, as the Purchases page says it, and what can't be returned (random champions once they're on sale). */
export const returnsLeftLine = (left: number, champions: boolean = SHOP.champions.roll.length > 0): string =>
  left <= 0
    ? REFUND_LINES.returnsUsed
    : `You can return ${left} more ${left === 1 ? "item" : "items"} that you bought with coins, and get those coins back. ${champions ? "Crates, crate keys and random champions" : "Crates and crate keys"} can't be returned.`;

/**
 * A refund of this purchase now, with `coins` in the wallet: its unspent coins (never more than the wallet holds: after a chargeback
 * took coins back, earned is below zero and the wallet can hold less than a purchase's unspent coins), and the money in proportion to the
 * coins (its price before tax × coins ÷ the pack's coins, rounded down; the server adds the tax paid in the same proportion). Or why
 * not, in this order: refunded or charged back already, the account held, past the window, nothing left unspent.
 */
export function refundOffer(p: RefundFacts, coins: number, now: number): RefundOffer {
  const no = (line: string): RefundOffer => ({ coins: 0, cents: 0, line });
  if (p.status === "refunded" || p.status === "part_refunded") return no(REFUND_LINES.refunded);
  if (p.status === "disputed") return no(REFUND_LINES.disputed);
  if (p.status !== "paid") return no(REFUND_LINES.notFound);
  if (p.holdUntil != null && now < p.holdUntil) return no(REFUND_LINES.held);
  if (!inRefundWindow(p.paidAt, now)) return no(REFUND_LINES.old);
  const n = Math.min(p.remaining, Math.max(0, coins));
  if (n <= 0) return no(p.remaining > 0 ? REFUND_LINES.lowBalance : REFUND_LINES.spent);
  const cents = Math.floor((p.cents * n) / p.coins);
  return cents > 0 ? { coins: n, cents, line: null } : no(REFUND_LINES.tooLittle);
}

/** The tax given back with `cents` of a price of `price` that paid `tax` (in proportion, rounded down: never more than was paid). */
export const taxBack = (tax: number, cents: number, price: number): number => (price > 0 ? Math.floor((Math.max(0, tax) * cents) / price) : 0);

/** The refund message's comment, cleaned: trimmed, or null when empty or longer than PAYMENTS.commentMax. */
export function cleanComment(text: unknown): string | null {
  if (typeof text !== "string") return null;
  const t = text.trim();
  return t && t.length <= PAYMENTS.commentMax ? t : null;
}
