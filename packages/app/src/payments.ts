import { BUY_LINES, PAYMENTS, buyBandOf, cratesFor, type AgeClosed, type BuyPack, type BuyStatus } from "@chessroyale/core";
import { api, having, newRequestId, priceNow, refreshProfile } from "./account.ts";
import { locale, num, t } from "./i18n/index.ts";
import { usd } from "./i18n/shop-parts.tsx";
import { fromServer } from "./i18n/server-line.ts";

/**
 * Buying coins, the app's side (payments PR 7, Dec 2; docs/areas/payments.md; the coin screen is screens/Coins.tsx). The screen renders
 * the server's answer (`GET /api/buy`, core's BuyStatus) as it is, with no rule of its own: every greyed line is the server's, and every
 * pack's coins and price are the server's too (packRows; review M2), so a cached app never shows a price the server won't charge. The
 * checkout is Stripe's where the server has a key (`startStripeCheckout`): its form in a window over the game (Dec 30, stripe-form.ts), or
 * its own page and back to `/shop?paid=<session>` (`checkoutReturn`); either way the coins are the server's word (`watchPaid`). Else it's
 * the test servers' stand-in (`checkout`, TEST_SWITCHES), as the server's answer says (`checkout`).
 */

/**
 * GET /api/buy: core's BuyStatus, and whether the heads-up comes first. Since PR 8: how this server takes payment (`checkout`: Stripe's
 * page, the test servers' stand-in, or none; missing from an older server: the stand-in) and whether its sales are test sales
 * (`testMode`: Stripe's test key, no real money). `stripeKey`: Stripe's publishable key, which opens its form here (none: its own page).
 */
export type BuyAnswer = BuyStatus & { headsUp: boolean; checkout?: "stripe" | "stand-in" | "none"; testMode?: boolean; stripeKey?: string };

/**
 * The coin screen's answer once the birthday question is answered: the server's new status (POST /api/buy/band, core's BuyStatus alone),
 * with what only GET /api/buy says kept from before. Without `checkout`, a first purchase opened the test servers' stand-in (Dec 26).
 */
export const afterBand = (old: BuyAnswer | null, s: BuyStatus): BuyAnswer => ({ ...s, headsUp: old?.headsUp ?? false, checkout: old?.checkout, testMode: old?.testMode, stripeKey: old?.stripeKey });

/** The heads-up's words, in English for the Handbook, which isn't translated yet. The coin screen's own lines are in i18n/coins (Eric's words of Dec 2). */
export const COIN_WORDS = {
  headsUp: "Everything in HunChess can be earned by playing. Buying coins only gets you there faster, and it helps pay for running the game.",
} as const;

/** The refund's confirmation: what comes back and what comes off. */
export const refundAskLine = (cents: number, coins: number): string =>
  t("coins.refundAskLine", { price: usd(cents), n: coins, coins: num(coins) });
/** The refund done, at the top of the refund message. */
export const refundDoneLine = (cents: number): string => t("coins.refundDone", { price: usd(cents) });
/** A purchase's Refund button: with what it gives back, or bare while it can't be refunded (greyed, with its line under it). */
export const refundButton = (refund: { coins: number; cents: number } | null): string =>
  refund ? t("coins.refundOf", { price: usd(refund.cents), n: refund.coins, coins: num(refund.coins) }) : t("coins.refund");
/** The line under a purchase that can be refunded: the last day it can. */
export const refundUntilLine = (paidAt: number): string =>
  t("coins.refundUntil", { time: new Date(paidAt + PAYMENTS.refundDays * 86_400_000).toLocaleString(locale(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) });
/** An item return's confirmation. */
export const returnAskLine = (coins: number, left: number): string =>
  left <= 1 ? t("coins.returnLast", { n: coins, coins: num(coins) }) : t("coins.returnAskLine", { n: coins, coins: num(coins), left: left - 1 });

/** "or about N games of play" under a pack (Eric, Nov 17: "every pack shows 'or about N games of play'"). */
export const gamesOfPlay = (coins: number): number => Math.max(1, Math.round(coins / PAYMENTS.screen.coinsPerGame));
export const playLine = (coins: number): string => t("coins.play", { n: gamesOfPlay(coins) });

/** How many crates a pack opens at the prices the Shop shows, each bought with its key (Dec 23): "opens 2 crates with keys". */
export const cratesLine = (coins: number): string => {
  const n = cratesFor(coins, priceNow);
  return t("coins.opens", { n, shown: num(n) });
};

/** Play to earn's one line (Eric, Dec 2, of the coin pop-up: "keep it clean"): about 140 coins an hour. */
export const earnLine = (): string => t("coins.earn", { coins: num(PAYMENTS.screen.coinsPerGame * PAYMENTS.screen.gamesPerHour) });

/** A price in English (the Handbook's), always with cents ("$1.99", "$5.00"); a screen's is i18n/shop-parts.tsx `usd`. */
export const price = (cents: number): string => `$${(cents / 100).toFixed(2)}`;

/** A count in English ("1,100", the Handbook's); a screen's is i18n/index.ts `num`. */
export const count = (n: number): string => n.toLocaleString("en-US");

/**
 * The profile's line (Eric, Nov 17: "total coins, refundable coins"), both from the one read of GET /api/buy/purchases (review m3: never
 * the profile's coins beside it, which can be older). `null` while it loads, or when it didn't load: "…" for both.
 */
export const profileLine = (read: { coins: number; refundable: number } | null): string =>
  t("coins.profileLine", read ? { coins: num(read.coins), refundable: num(read.refundable) } : { coins: "…", refundable: "…" });

/** A purchase's status as the Purchases page says it. */
export const statusWord = (status: string): string =>
  t(status === "refunded" || status === "part_refunded" || status === "disputed" ? `coins.status.${status}` : "coins.status.paid");

/**
 * What a tap on a pack's Buy does, from the server's answer: show its greyed line (and, while held, count the tap), ask the band
 * question first, or go to the checkout. `null` status: still loading, so nothing.
 */
export type PackTap = { kind: "line"; line: string; held: boolean } | { kind: "band" } | { kind: "checkout"; pack: BuyPack } | { kind: "wait" };
export function packTap(status: BuyStatus | null, packId: string): PackTap {
  if (!status) return { kind: "wait" };
  const pack = status.packs.find((p) => p.id === packId);
  if (!pack) return { kind: "line", line: t("coins.noPack"), held: false };
  if (pack.line) return { kind: "line", line: fromServer(pack.line), held: status.held };
  // (The checkout gets the server's pack, its coins and price: review M2.)
  return status.askBand ? { kind: "band" } : { kind: "checkout", pack };
}

/**
 * The packs the coin screen draws (review M2). Once the server has answered, in this app's order, so nothing moves as it arrives: each
 * pack the server sells with its coins and price, greyed when it has a line; a pack the answer left out greyed in its place (a tap says
 * "That coin pack isn't sold."), so the box keeps its size. Then any pack only the server sells (a newer deploy), in its order (the
 * delta review's n1). While loading: this app's packs, all greyed, as placeholders that hold the place.
 */
export function packRows(status: BuyStatus | null): { pack: { id: string; coins: number; cents: number }; greyed: boolean }[] {
  if (!status) return PAYMENTS.packs.map((pack) => ({ pack, greyed: true }));
  const known = PAYMENTS.packs.map((p) => {
    const sold = status.packs.find((x) => x.id === p.id);
    return sold ? { pack: sold, greyed: !!sold.line } : { pack: p, greyed: true };
  });
  const added = status.packs.filter((x) => !PAYMENTS.packs.some((p) => p.id === x.id)).map((pack) => ({ pack, greyed: !!pack.line }));
  return [...known, ...added];
}

/**
 * The coin pop-up's "Best value" (Eric, Dec 2: "we can even put like a best value type of thing"): the pack with the most coins per
 * dollar among those on sale (the server's packs once it answers, this app's while it loads), never a hard-coded id; a tie goes to the
 * bigger pack. Null with no packs.
 */
export function bestValue(packs: readonly { id: string; coins: number; cents: number }[]): string | null {
  let best: { id: string; coins: number; cents: number } | null = null;
  for (const p of packs) {
    if (p.cents <= 0) continue;
    const d = best ? p.coins * best.cents - best.coins * p.cents : 1;
    if (d > 0 || (d === 0 && best && p.coins > best.coins)) best = p;
  }
  return best?.id ?? null;
}

/**
 * A pack's "+N%" chip: how many more coins per dollar it gives than the pack giving the fewest, rounded; null under 2% (the smallest
 * pack, or one barely better), so no chip says "+0%" or "+1%".
 */
export function morePercent(pack: { coins: number; cents: number }, packs: readonly { coins: number; cents: number }[]): number | null {
  const rates = packs.filter((p) => p.cents > 0).map((p) => p.coins / p.cents);
  if (!rates.length || pack.cents <= 0) return null;
  const n = Math.round((pack.coins / pack.cents / Math.min(...rates) - 1) * 100);
  return n >= 2 ? n : null;
}

/**
 * The coin reveal's two piles (Eric, Dec 13: "your normal pile, and then it adds next to it your little bit of bonus"): a credited pack
 * split into what it would give at the rate of the pack giving the fewest coins per dollar (`base`), and the rest (`bonus`), so the bonus
 * is the same "+N%" its card's chip shows (`percent`, morePercent). The pack is found among `packs` (those on sale) by its coins; one
 * with no chip (the 200), or coins no pack on sale gives, is one pile (`bonus` 0, `percent` null).
 */
export function revealSplit(coins: number, packs: readonly { coins: number; cents: number }[]): { base: number; bonus: number; percent: number | null } {
  const pack = packs.find((p) => p.coins === coins);
  const percent = pack ? morePercent(pack, packs) : null;
  if (!pack || percent === null) return { base: coins, bonus: 0, percent: null };
  const rate = Math.min(...packs.filter((p) => p.cents > 0).map((p) => p.coins / p.cents));
  const base = Math.min(coins, Math.round(pack.cents * rate));
  return { base, bonus: coins - base, percent };
}

/**
 * The checkouts whose coin reveal has played on this device (Eric, Dec 13: it plays once a purchase): a reload of `/shop?paid=<session>`
 * says the coins are in without playing it again. The last 20 kept; storage that fails just plays it again.
 */
const REVEALED = "hc-coin-reveals";
export function revealShown(session: string): boolean {
  try {
    return (JSON.parse(localStorage.getItem(REVEALED) ?? "[]") as unknown[]).includes(session);
  } catch {
    return false;
  }
}
export function markRevealShown(session: string): void {
  try {
    const had = (JSON.parse(localStorage.getItem(REVEALED) ?? "[]") as unknown[]).filter((s) => typeof s === "string" && s !== session);
    localStorage.setItem(REVEALED, JSON.stringify([...had, session].slice(-20)));
  } catch {
    // (No storage: it plays again on a reload.)
  }
}

/** How many coins a pack's picture stacks (its size at a glance): 1 to 6, growing with the coins. */
export const pileSize = (coins: number): number => (coins >= 5000 ? 6 : coins >= 2000 ? 4 : coins >= 1000 ? 3 : coins >= 500 ? 2 : 1);

/** A held tap is posted at most once a minute from here too (the server counts one a minute anyway). */
let lastHeldTap = -Infinity;
export function heldTapDue(now: number): boolean {
  if (now - lastHeldTap < PAYMENTS.hold.tapGapMs) return false;
  lastHeldTap = now;
  return true;
}

// ---- The server ----

export const loadBuy = async () => having(await api<BuyAnswer>("/api/buy"), "packs");

/** The heads-up's box ticked: never again on this account. */
export const headsUpOff = () => api<{ ok: true }>("/api/buy/heads-up", { method: "POST", keepalive: true });

/** The band question's answer: worked out here from the birth month and year, which never leave the device; only the band is
 * posted. Under the age for an account (`minAge`, BuyStatus's) the server closes it, and says for how long it's kept. */
export const answerBuyBand = (month: number, year: number, minAge: number, today = new Date()) =>
  api<BuyStatus | { closed: AgeClosed }>("/api/buy/band", { method: "POST", body: JSON.stringify({ band: buyBandOf(month, year, today, minAge) }) });

export const heldTap = () => api<{ counted: boolean }>("/api/buy/tap", { method: "POST" }).catch(() => undefined);

export interface PurchaseLine {
  order: string;
  pack: string;
  coins: number;
  cents: number;
  status: string;
  paidAt: number;
  /** What a refund gives back now (PR 9; the server's rule, core's refundOffer), or null with why (`refundLine`). Missing from an older server. */
  refund?: { coins: number; cents: number } | null;
  refundLine?: string | null;
}
/** GET /api/buy/purchases: the coins, the refundable total, each purchase, and the item returns (PR 9; missing from an older server). */
export interface PurchasesRead {
  coins: number;
  refundable: number;
  purchases: PurchaseLine[];
  returns?: { left: number; items: { item: string; coins: number; boughtAt: number }[] };
}
export const loadPurchases = async () => having(await api<PurchasesRead>("/api/buy/purchases"), "purchases");

const post = <T>(path: string, body: unknown) => api<T>(path, { method: "POST", body: JSON.stringify(body) });
/** The orders whose Refund got no answer, so it may have gone through: the next press says so (`again`). */
const refundLost = new Set<string>();
/**
 * A purchase's unspent coins refunded, by its order number (POST /api/buy/refund): the server takes the coins and sends the money (its
 * refund seam: Stripe from PR 8). Answers what came back, or throws the server's line. Pressed again after an answer that never came, it
 * answers the refund already made (Dec 23).
 */
export async function refundPurchase(order: string): Promise<{ coins: number; cents: number }> {
  try {
    const r = await post<{ coins: number; cents: number }>("/api/buy/refund", { order, ...(refundLost.has(order) ? { again: true } : {}) });
    refundLost.delete(order);
    await refreshProfile().catch(() => undefined);
    return r;
  } catch (e) {
    if (noAnswer(e)) refundLost.add(order);
    throw e;
  }
}
/** Did a request get no answer from our server: none at all, or its own error (it may have done it)? */
const noAnswer = (e: unknown): boolean => {
  const status = (e as { status?: number }).status;
  return status === undefined || status >= 500;
};
/** The refund message's optional comment, kept with that refund. */
export const sendRefundComment = (order: string, comment: string) => post<{ ok: true }>("/api/buy/refund/comment", { order, comment });
/** The items whose Return got no answer, as refundLost. */
const returnLost = new Set<string>();
/** An item bought with coins returned for its coins (2 for life). Pressed again after no answer, it says so, as a refund. */
export async function returnShopItem(item: string): Promise<{ coins: number }> {
  try {
    const r = await post<{ coins: number }>("/api/buy/return", { item, ...(returnLost.has(item) ? { again: true } : {}) });
    returnLost.delete(item);
    await refreshProfile().catch(() => undefined);
    return r;
  } catch (e) {
    if (noAnswer(e)) returnLost.add(item);
    throw e;
  }
}
/** The chargeback message seen: it shows once. */
export const chargebackSeen = () => api<{ ok: true }>("/api/buy/notice", { method: "POST", body: "{}", keepalive: true }).catch(() => undefined);

/**
 * The test servers' stand-in checkout (POST /api/buy/fake, a checkout made and paid at once through the real rule and credit, only where
 * the server's test switches are on and it has no Stripe key). Answers the coins and whether this was the first purchase (the one-time
 * pop-up), or throws the server's line.
 */
export async function checkout(pack: string): Promise<{ coins: number; first: boolean }> {
  const r = await api<{ coins: number; first: boolean }>("/api/buy/fake", { method: "POST", body: JSON.stringify({ pack }) });
  await refreshProfile().catch(() => undefined);
  return r;
}

/** A Buy's request id, one per checkout card, until the server says that Buy is done (`ended`). */
export const checkoutRequest = () => newRequestId();

/** The Stripe session this page last opened: closing its window, or the browser's back from Stripe's page, can leave it paid (Dec 23). */
let last: string | undefined;
/** What opens the checkout: Stripe's page (`url`), or its form here (`secret`). */
export type StripeStart = { url: string; session?: string } | { secret: string; session: string };
/**
 * Stripe's checkout for a pack (POST /api/buy/checkout, PR 8): the pack and the price on screen (the server refuses one that changed,
 * with `reload`), and this Buy's request id. `embedded` asks for the form's secret, else it's the page's address; the caller opens it. Throws
 * the server's line (`reload` on it when the packs should be read again). It names the checkout last opened (`after`): paid, the server says so instead of opening
 * another (`ended` on the error, the coins read again), and the next press is a new Buy.
 */
export async function startStripeCheckout(pack: { id: string; cents: number }, request: string, embedded: boolean): Promise<StripeStart> {
  const r = await api<StripeStart>("/api/buy/checkout", { method: "POST", body: JSON.stringify({ pack: pack.id, cents: pack.cents, request, after: last, ...(embedded ? { embedded } : {}) }) }).catch(async (e: unknown) => {
    if ((e as { ended?: boolean }).ended) {
      last = undefined;
      await refreshProfile().catch(() => undefined);
    }
    throw e;
  });
  if (!("secret" in r) && !/^https:\/\/checkout\.stripe\.com\//.test(String(r.url))) throw new Error(t("coins.retry"));
  last = r.session;
  return r;
}

/** What the way back from Stripe answers: the coins added, still confirming, or why not (the server's line, in the language shown). */
export type PaidAnswer = { status: "paid"; coins: number; first: boolean } | { status: "pending"; message: string } | { status: "ended"; message: string };

/** Back from Stripe's page: the server credits the account's own checkout from Stripe's word (never from this address's). */
export async function confirmPaid(session: string): Promise<PaidAnswer> {
  const r = await api<PaidAnswer>("/api/buy/paid", { method: "POST", body: JSON.stringify({ session }) });
  // (Settled and told, so the next Buy on this page doesn't ask about it again: the server would say so instead of opening it. Dec 30.)
  if (r.status !== "pending" && session === last) last = undefined;
  if (r.status !== "paid") return { ...r, message: fromServer(r.message) };
  await refreshProfile().catch(() => undefined);
  return r;
}

/** Ends the watch before, when another starts: asked one last time. */
let endWatch: () => void = () => undefined;
/**
 * After Stripe's form or page: asks how the payment went until it's settled (Dec 23), as PAYMENTS.paidAsk says: soon, then more slowly, and at
 * once when the page is looked at again or the connection comes back. `hear` gets each answer, a failure as "pending" with its line. The
 * coins show in the count as they land (confirmPaid reads the account again), after `stop` too: that only stops the telling. `late`: paid,
 * but heard after another watch took this one's place.
 */
export function watchPaid(session: string, hear: (r: PaidAnswer, late?: boolean) => void): { stop: () => void } {
  endWatch();
  const W = PAYMENTS.paidAsk;
  let [telling, over, asking, n] = [true, false, false, 0];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const seen = () => document.visibilityState === "visible" && ask();
  const end = () => {
    over = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", seen);
    removeEventListener("online", ask);
  };
  function ask(): void {
    if (over || asking) return;
    asking = true;
    clearTimeout(timer);
    void confirmPaid(session)
      .catch((e: unknown): PaidAnswer => {
        // (Asked too often, 429: the payment is still on its way, and it's asked again.)
        if ((e as { status?: number }).status === 429) return { status: "pending", message: t("coins.paidPending") };
        return noAnswer(e) ? { status: "pending", message: t("coins.paidNoAnswer") } : { status: "ended", message: (e as Error).message };
      })
      .then((r) => {
        asking = false;
        if (over) return void (telling && r.status === "paid" && hear(r, true));
        if (r.status !== "pending") end();
        else if (++n < W.soon + W.later) timer = setTimeout(ask, n < W.soon ? W.soonMs : W.laterMs);
        if (telling) hear(r);
      });
  }
  document.addEventListener("visibilitychange", seen);
  addEventListener("online", ask);
  endWatch = () => (ask(), end());
  ask();
  return { stop: () => void (telling = false) };
}

let returned: string | null | undefined;
/**
 * Back from Stripe's page (PR 8): `/shop?paid=<session>` after paying, `/shop?paid=canceled` after leaving it. Read once (the shop's
 * first open on /shop), then tidied out of the address bar. Null: not back from Stripe.
 */
export function checkoutReturn(): string | null {
  if (returned !== undefined) return returned;
  if (typeof location === "undefined" || location.pathname !== "/shop") return null;
  const q = new URLSearchParams(location.search);
  returned = q.get("paid");
  if (returned !== null) {
    q.delete("paid");
    history.replaceState(history.state, "", `${location.pathname}${q.size ? `?${q}` : ""}`);
  }
  return returned;
}
