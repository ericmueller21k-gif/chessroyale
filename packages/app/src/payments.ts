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
} as const;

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
}
export const loadPurchases = () => api<{ coins: number; refundable: number; purchases: PurchaseLine[] }>("/api/buy/purchases");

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
