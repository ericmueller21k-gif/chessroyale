import { BUY_LINES, PAYMENTS, buyBandOf, type BuyPack, type BuyStatus } from "@chessroyale/core";
import { api, refreshProfile } from "./account.ts";

/**
 * Buying coins, the app's side (payments PR 7, Dec 2; docs/areas/payments.md; the coin screen is screens/Coins.tsx). The screen renders
 * the server's answer (`GET /api/buy`, core's BuyStatus) as it is, with no rule of its own: every greyed line is the server's, and every
 * pack's coins and price are the server's too (packRows; review M2), so a cached app never shows a price the server won't charge. The
 * checkout is a stand-in until PR 8 (`checkout` below is the one function PR 8 replaces with Stripe's).
 */

/** GET /api/buy: core's BuyStatus, and whether the heads-up comes first. */
export type BuyAnswer = BuyStatus & { headsUp: boolean };

/** Every line the coin screen shows of its own (the greyed lines are the server's: core's BUY_LINES). Eric's words of Dec 2. */
export const COIN_WORDS = {
  headsUpTitle: "Heads up",
  headsUp: "Everything in HunChess can be earned by playing. Buying coins only gets you there faster, and it helps pay for running the game.",
  dontShow: "Don't show this again",
  notes:
    "Everything in HunChess can be earned by playing. Coins and items are cosmetic and have no cash value. Please don't spend money you can't afford to lose. Every purchase helps pay for running HunChess, and we appreciate it.",
  refundsTitle: "Refunds",
  // (Review m2: 14 days from buying, not from the profile; the 2 item returns are for the account's whole life, Eric, Dec 2: "2 refunds
  // per account".)
  refunds:
    "You can refund coins you haven't spent from your profile within 14 days of buying them, no questions asked. You can also return up to 2 items in all that you bought with coins, and get those coins back.",
  problemTitle: "Something wrong with a payment?",
  problem:
    "Email support@hunchess.com with your order number and we'll make it right. Please ask us before filing a chargeback with your bank: each one costs us a fee, and we'll refund you faster anyway.",
  firstPurchase: "Your coins are in. Your refundable balance is always in your profile.",
  // TODO(payments PR 8): the stand-in checkout's words go with it (Coins.tsx FakeCheckout, the server's fakeCheckout and /api/buy/fake).
  fakeTitle: "Test checkout",
  fake: "Payments aren't connected yet, so this stands in for the payment page. No money is charged.",
  fakeOff: "Test payments are off on this site.",
  noPurchases: "You haven't bought any coins.",
  tapPrice: "Tap a price to buy.",
  // ---- Refunds and item returns (PR 9, Dec 2). The greyed lines are the server's (core's REFUND_LINES). ----
  refundAsk: "Refund this purchase?",
  // (Eric, Nov 18: "sorry, you weren't happy. Please keep your items as a thanks for trying HunChess. If there's something we could be
  // doing better, please submit a comment"; the design's section 3, word for word.)
  refundMessage:
    "Sorry you weren't happy. Please keep your items as a thanks for trying HunChess. If there's something we could be doing better, tell us below (optional).",
  refundThanks: "Thanks! We read every one.",
  refundWhen: "Refunds can take 5 to 10 days to reach your account.",
  returnsTitle: "Item returns",
  noReturns: "Items you buy with coins show here.",
  // (The design's section 4, Eric's words of Nov 18: "we don't fight them, but they do cost us money ... any further chargebacks will
  // result in a termination of your account".)
  chargeback:
    "We saw a chargeback on your purchase. We don't fight chargebacks, but they do cost us money. If something's wrong, a refund in Settings → Purchases is quicker. Any further chargebacks will result in the termination of your account.",
} as const;

/** The refund's confirmation: what comes back and what comes off. */
export const refundAskLine = (cents: number, coins: number): string =>
  `You'll get ${price(cents)} back the way you paid, and ${count(coins)} ${coins === 1 ? "coin comes" : "coins come"} off your balance.`;
/** The refund done, at the top of the refund message. */
export const refundDoneLine = (cents: number): string => `${price(cents)} is on its way back to you.`;
/** A purchase's Refund button: with what it gives back, or bare while it can't be refunded (greyed, with its line under it). */
export const refundButton = (refund: { coins: number; cents: number } | null): string =>
  refund ? `Refund ${price(refund.cents)} (${count(refund.coins)} ${refund.coins === 1 ? "coin" : "coins"})` : "Refund";
/** The line under a purchase that can be refunded: the last day it can. */
export const refundUntilLine = (paidAt: number): string =>
  `You can refund the coins you haven't spent until ${new Date(paidAt + PAYMENTS.refundDays * 86_400_000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.`;
/** An item return's confirmation. */
export const returnAskLine = (coins: number, left: number): string =>
  `You'll get ${count(coins)} coins back, and you'll have ${left - 1 === 0 ? "no item returns" : left - 1 === 1 ? "1 item return" : `${left - 1} item returns`} left.`;

/** "or about N games of play" under a pack (Eric, Nov 17: "every pack shows 'or about N games of play'"). */
export const gamesOfPlay = (coins: number): number => Math.max(1, Math.round(coins / PAYMENTS.screen.coinsPerGame));
export const playLine = (coins: number): string => {
  const n = gamesOfPlay(coins);
  return `or about ${n} ${n === 1 ? "game" : "games"} of play`;
};

/** Play to earn's line: about 140 coins an hour. */
export const earnLine = (): string =>
  `Every game you play earns coins, about ${PAYMENTS.screen.coinsPerGame * PAYMENTS.screen.gamesPerHour} an hour, and wins and top finishes earn more.`;

/** A pack's price as its Buy shows it: always with cents ("$1.99", "$5.00"). */
export const price = (cents: number): string => `$${(cents / 100).toFixed(2)}`;

/** A count as players read it ("1,100"). */
export const count = (n: number): string => n.toLocaleString("en-US");

/**
 * The profile's line (Eric, Nov 17: "total coins, refundable coins"), both from the one read of GET /api/buy/purchases (review m3: never
 * the profile's coins beside it, which can be older). `null` while it loads, or when it didn't load: "…" for both.
 */
export const profileLine = (read: { coins: number; refundable: number } | null): string =>
  read ? `Total coins ${count(read.coins)} · Refundable ${count(read.refundable)}` : "Total coins … · Refundable …";

/** A purchase's status as the Purchases page says it. */
export const statusWord = (status: string): string =>
  ({ paid: "Paid", refunded: "Refunded", part_refunded: "Partly refunded", disputed: "Charged back" })[status] ?? "Paid";

/**
 * What a tap on a pack's Buy does, from the server's answer: show its greyed line (and, while held, count the tap), ask the band
 * question first, or go to the checkout. `null` status: still loading, so nothing.
 */
export type PackTap = { kind: "line"; line: string; held: boolean } | { kind: "band" } | { kind: "checkout"; pack: BuyPack } | { kind: "wait" };
export function packTap(status: BuyStatus | null, packId: string): PackTap {
  if (!status) return { kind: "wait" };
  const pack = status.packs.find((p) => p.id === packId);
  if (!pack) return { kind: "line", line: BUY_LINES.noPack, held: false };
  if (pack.line) return { kind: "line", line: pack.line, held: status.held };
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

/** A held tap is posted at most once a minute from here too (the server counts one a minute anyway). */
let lastHeldTap = -Infinity;
export function heldTapDue(now: number): boolean {
  if (now - lastHeldTap < PAYMENTS.hold.tapGapMs) return false;
  lastHeldTap = now;
  return true;
}

// ---- The server ----

export const loadBuy = () => api<BuyAnswer>("/api/buy");

/** The heads-up's box ticked: never again on this account. */
export const headsUpOff = () => api<{ ok: true }>("/api/buy/heads-up", { method: "POST" });

/** The band question's answer: worked out here from the birth month and year, which never leave the device; only the band is posted. */
export const answerBuyBand = (month: number, year: number, today = new Date()) =>
  api<BuyStatus>("/api/buy/band", { method: "POST", body: JSON.stringify({ band: buyBandOf(month, year, today) }) });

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
export const loadPurchases = () => api<PurchasesRead>("/api/buy/purchases");

const post = <T>(path: string, body: unknown) => api<T>(path, { method: "POST", body: JSON.stringify(body) });
/**
 * A purchase's unspent coins refunded, by its order number (POST /api/buy/refund): the server takes the coins and sends the money (its
 * refund seam: Stripe from PR 8). Answers what came back, or throws the server's line.
 */
export async function refundPurchase(order: string): Promise<{ coins: number; cents: number }> {
  const r = await post<{ coins: number; cents: number }>("/api/buy/refund", { order });
  await refreshProfile().catch(() => undefined);
  return r;
}
/** The refund message's optional comment, kept with that refund. */
export const sendRefundComment = (order: string, comment: string) => post<{ ok: true }>("/api/buy/refund/comment", { order, comment });
/** An item bought with coins returned for its coins (2 for life). */
export async function returnShopItem(item: string): Promise<{ coins: number }> {
  const r = await post<{ coins: number }>("/api/buy/return", { item });
  await refreshProfile().catch(() => undefined);
  return r;
}
/** The chargeback message seen: it shows once. */
export const chargebackSeen = () => post<{ ok: true }>("/api/buy/notice", {}).catch(() => undefined);

/**
 * The checkout, the one function PR 8 replaces: today the stand-in (POST /api/buy/fake, a checkout made and paid at once through the
 * real rule and credit, only where the server's test switches are on); PR 8 sends the player to Stripe's page and credits on the way
 * back. Answers the coins and whether this was the first purchase (the one-time pop-up), or throws the server's line.
 */
export async function checkout(pack: string): Promise<{ coins: number; first: boolean }> {
  const r = await api<{ coins: number; first: boolean }>("/api/buy/fake", { method: "POST", body: JSON.stringify({ pack }) });
  await refreshProfile().catch(() => undefined);
  return r;
}
