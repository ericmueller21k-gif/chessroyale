import { TRACKERS, TRADES, WEEKLY_CUP } from "./settings.ts";
import { heldAt } from "./payments.ts";
import { WELCOME_CHEST_ID, WELCOME_CRATE_ID, WELCOME_TEXT, isTutorialCopyCrate, tradeable } from "./welcome.ts";
import { isAdminCopy } from "./admin-copies.ts";
import { itemDef, type ItemInstance } from "./crates.ts";

/**
 * Friend trades' rules, pure (Dec 16; docs/decisions/2026-12-16-friend-trades.md): which copies may move and when, who may trade, an
 * offer's shape, and every line a player reads about it. The server (server/src/trades.ts) reads the stored facts and asks these; the
 * app shows the same answers. Only locker copies trade: coins, crates, keys, tokens and coin-shop items never do.
 */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Crates whose items never trade, whatever the settings: the Welcome Crate's ride and the Welcome Chest's items are everyone's starters (core welcome.ts `tradeable` too). */
export const NEVER_CRATES: readonly string[] = [WELCOME_CRATE_ID, WELCOME_CHEST_ID];
/** Those, and a finished tutorial's free crate, whichever it was (Dec 27). */
const neverCrate = (crate: string): boolean => NEVER_CRATES.includes(crate) || isTutorialCopyCrate(crate);

/**
 * Whether a crate's items never trade: NEVER_CRATES, or a crate in TRADES.lockedCrates (the Claus Crate's, Dec 17). The trade rules ask it
 * (copyTradeableAt), and the app's crate row, page and reveal say "Not tradeable" where it's true (Dec 18, #1500's review S1), so a crate
 * added to the setting gets the words with no new code. With `def`, one item of the crate: an item in TRADES.lockedCratesExcept trades from
 * a locked crate all the same (Dec 19: the Claus Crate's Santa's Board, Eric: "this Santa one would be an example of a tradable one").
 */
export const neverTrades = (crate: string, def?: string): boolean =>
  neverCrate(crate) || (TRADES.lockedCrates.includes(crate) && !(def !== undefined && TRADES.lockedCratesExcept.includes(def)));

/**
 * The line on the row and page of a crate whose items never trade (neverTrades; the app's "Not tradeable" tag): "Not tradeable", or, where
 * some of its items trade all the same (TRADES.lockedCratesExcept), which ones (Dec 19: "Only Santa's Board can be traded"; "the" before
 * any name but one that names its owner), so the line stays true of the whole crate.
 */
export function crateTradeLine(crate: { id: string; items: readonly string[] }): string {
  const the = (name: string) => (/^\S+'s /.test(name) ? name : `the ${name}`);
  const trade = crate.items.filter((def) => !neverTrades(crate.id, def)).map((def) => the(itemDef(def)?.name ?? def));
  if (!trade.length) return WELCOME_TEXT.notTradeable;
  return `Only ${trade.length < 2 ? trade[0] : `${trade.slice(0, -1).join(", ")} and ${trade.at(-1)}`} can be traded`;
}

/**
 * Whether a board on the locker's Boards tab never trades (Dec 19; Eric: "your default 3 that are like non-tradable, and then again any that
 * you buy that are like ranked rewards are non-tradable"): the free three and the board keeper's boards never do (they aren't locker copies,
 * and only locker copies trade); a crate board is a copy, so the trade rules' own answer for it, as the server marks it (LockerCopy's
 * `noTrade`, from neverTradeable). The tab says "Not tradeable" where it's true.
 */
export const boardNeverTrades = (board: { copy?: { noTrade?: boolean } }): boolean => !board.copy || !!board.copy.noTrade;

/**
 * A copy as the trade rules see it: its id, its item, the crate it came from, when it was made, and when a trade brought it (null: never).
 * Scoresheets (Dec 17, core scoresheets.ts): `forgedAt`, when a forge was last used on it (null or missing: never), and `noTrade`, a copy
 * marked never tradeable (items.no_trade: the Forge Crate's).
 */
export interface TradeCopy {
  id: string;
  def: string;
  crate: string;
  createdAt: number;
  gotAt: number | null;
  forgedAt?: number | null;
  noTrade?: boolean;
}

/**
 * Whether a copy never trades, at any time: one marked so (the Forge Crate's), an item or crate core's `tradeable` refuses (a HunChess ride,
 * the Welcome Crate's, the Weekly Cup's chest's), or a crate whose items never trade (neverTrades: the Claus Crate's). The trade rules ask
 * it (copyTradeableAt), and the locker marks each such copy (LockerCopy) so its tile says "Not tradeable" (Dec 18).
 */
export const neverTradeable = (copy: Pick<TradeCopy, "def" | "crate" | "noTrade">): boolean =>
  !!copy.noTrade || !tradeable(copy.def) || !tradeable(copy.crate) || neverTrades(copy.crate, copy.def);

/** A copy in your locker, as the server sends it: `noTrade` when it never trades (neverTradeable), so the locker says so. */
export type LockerCopy = ItemInstance & { noTrade?: true };

/**
 * Why a copy can't be traded now: it never trades (a HunChess `ride`, a `starter` crate's, the Weekly `cup`'s, a `crate` whose items stay, the
 * `forgeCrate`'s, or `given` coins came before it, or before a forge used on it: `givenForged`), or it waits (`bought`: coins were bought before it came; `traded`; `forged`).
 */
export type CopyWhy = "ride" | "starter" | "cup" | "crate" | "forgeCrate" | "given" | "givenForged" | "bought" | "traded" | "forged";

/** When a copy may be traded (`at`: null never, 0 now) and what decides it (`why`: null where nothing does, and for an admin copy). */
export interface CopyHold {
  at: number | null;
  why: CopyWhy | null;
}

/**
 * When a copy may be traded: 0 now (or any time from then), a time it waits for, or null never (an admin copy, anything core's `tradeable`
 * refuses: the Welcome Crate's ride, a HunChess ride, the Weekly Cup chest's item; a crate in TRADES.lockedCrates; a copy marked
 * `noTrade`). A copy a trade brought waits TRADES.receivedDays from then. Any other copy that came into the locker
 * at or after one of its owner's coin purchases (`paid`: each paid purchase's time) waits TRADES.boughtDays from the latest such purchase,
 * so coins bought with a card that's later disputed can't leave the game as items at once. One that came before every purchase is free.
 * A copy a forge was used on (bought with coins, maybe bought ones) waits TRACKERS.forgedTradeDays from then too, whichever wait is longer.
 * `givenAt`: when its owner was given starting coins (the server's testers.ts; null: never). A copy that came to them from then on never
 * trades, nor one they used a forge on from then on.
 */
export function copyHold(copy: TradeCopy, paid: readonly number[], givenAt: number | null = null): CopyHold {
  // (Core's `tradeable`, which every path moving an item between accounts asks (Eric, Nov 6): the Welcome Crate, its HunChess rides, the
  // Weekly Cup's chest.)
  if (isAdminCopy(copy.id)) return { at: null, why: null };
  if (neverTradeable(copy)) return { at: null, why: neverWhy(copy) };
  if (givenAt !== null && Math.max(copy.createdAt, copy.gotAt ?? 0) >= givenAt) return { at: null, why: "given" };
  if (givenAt !== null && (copy.forgedAt ?? 0) >= givenAt) return { at: null, why: "givenForged" };
  const forged = copy.forgedAt != null ? copy.forgedAt + TRACKERS.forgedTradeDays * DAY : 0;
  let last = -Infinity;
  for (const p of paid) if (p <= copy.createdAt && p > last) last = p;
  const own: CopyHold =
    copy.gotAt !== null ? { at: copy.gotAt + TRADES.receivedDays * DAY, why: "traded" } : last === -Infinity ? { at: 0, why: null } : { at: last + TRADES.boughtDays * DAY, why: "bought" };
  return forged > own.at! ? { at: forged, why: "forged" } : own;
}

/** Which rule keeps a copy from ever trading (neverTradeable's), for its line. (Only the Forge Crate's copies are marked `noTrade`.) */
function neverWhy(copy: TradeCopy): CopyWhy {
  if (copy.noTrade) return "forgeCrate";
  if (neverCrate(copy.crate)) return "starter";
  if (copy.crate === WEEKLY_CUP.chestCrate) return "cup";
  return tradeable(copy.def) ? "crate" : "ride";
}

/** When a copy may be traded: copyHold's time alone. */
export const copyTradeableAt = (copy: TradeCopy, paid: readonly number[], givenAt: number | null = null): number | null => copyHold(copy, paid, givenAt).at;

/** Whether a copy may be traded at `now` (copyTradeableAt says when). */
export const copyTradeable = (at: number | null, now: number): boolean => at !== null && at <= now;

/** What the rules need to know about the person trading: the account's email, age and coins, when this device signed in, when a way in was last added. */
export interface TraderFacts {
  email: string | null;
  /** When the account was made (users.created_at). */
  createdAt: number;
  /** Its coins: below zero, it can't trade until they're earned back. */
  coins: number;
  /** This request's session's sign-in time (null: none, a guest's). */
  sessionAt: number | null;
  /** When an email or Google account was last added to the account (users.way_in_at; null: never since it was made). */
  wayInAt: number | null;
  /** The end of the account's hold on buying and trading (users.hold_until, PAYMENTS.hold; null: never held). */
  holdUntil: number | null;
}

/** Why someone can't trade yet, and until when (`until`: null where it doesn't end on its own). */
export interface TraderHold {
  kind: "account" | "email" | "newSignIn" | "wayIn" | "newAccount";
  until: number | null;
  /** With "account": the line says "right now" (an app from before says it isn't available on this account). */
  now?: true;
}

/**
 * The hold on someone trading, or null. First the ones with no end of their own: the account on hold or its coins below zero (one line, no
 * reason and no date, as buying's: `until` null), then no email on the account. Then the waits, all counted at once, so the one that ends
 * last is the answer: an account made TRADES.newAccountDays ago, a device signed in TRADES.sessionHours, no new way in for TRADES.wayInDays.
 */
export function traderHold(f: TraderFacts, now: number): TraderHold | null {
  if (heldAt(f.holdUntil, now) || f.coins < 0) return { kind: "account", until: null };
  if (!f.email) return { kind: "email", until: null };
  const waits = [
    { kind: "newSignIn", until: (f.sessionAt ?? now) + TRADES.sessionHours * HOUR },
    ...(f.wayInAt === null ? [] : [{ kind: "wayIn", until: f.wayInAt + TRADES.wayInDays * DAY } as const]),
    { kind: "newAccount", until: f.createdAt + TRADES.newAccountDays * DAY },
  ] as const;
  const last = waits.reduce((a, b) => (b.until > a.until ? b : a));
  return now < last.until ? last : null;
}

/** A day as players read it ("Dec 19"), in UTC (the app shows its own in the player's time zone where it has the time). */
export function tradeDay(t: number): string {
  return new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** Every line a player reads about trades (docs/rules/writing.md). */
export const TRADE_LINES = {
  off: "Trading isn't open yet.",
  signIn: "Sign in to trade with friends.",
  email: "To trade, your account needs a confirmed email. You can set one up in Settings.",
  newSignIn: (day: string) => `You signed in on this device in the last ${TRADES.sessionHours / 24} days, so you can trade from it on ${day}.`,
  wayIn: (day: string) => `A new way to sign in was added to your account, so trading is paused until ${day}.`,
  newAccount: (day: string) => `Your account is new, so you can start trading on ${day}.`,
  notFriends: "You can only trade with friends.",
  cantTrade: (name: string) => `${name} can't trade right now.`,
  accountCant: "This account can't trade.",
  /** The account's hold (PAYMENTS.hold, Dec 23): no reason and no date, as buying's (BUY_LINES.held). */
  accountHeld: "Trading isn't available on this account.",
  /** Dec 31: a limited account's own line. */
  notNow: "Trading isn't available right now.",
  adminsOnly: "Admin accounts trade only with other admin accounts.",
  self: "That's you.",
  held: (day: string) => `Tradeable ${day}`,
  heldLine: (day: string) => `One of these items can't be traded until ${day}.`,
  never: "This item can't be traded.",
  neverLine: "One of these items can't be traded.",
  notYours: "One of these items isn't in your inventory any more.",
  notTheirs: (name: string) => `One of these items isn't in ${name}'s inventory any more.`,
  tooMany: `A trade holds up to ${TRADES.maxItems} items on each side.`,
  empty: "Add at least one item first.",
  changed: "The trade changed. Check it again.",
  notReady: "You both need to press Ready first.",
  gone: "This trade has ended.",
  tooManyOpen: `You have ${TRADES.openPerAccount} trades open. Finish or cancel one first.`,
  theyTooManyOpen: (name: string) => `${name} has ${TRADES.openPerAccount} trades open already.`,
  moved: "Something in this trade has left its owner's inventory, so it was taken out. Check the trade again.",
  done: "Trade complete.",
  finalTitle: "Trades are final.",
  final: "Once you both confirm, the items move to their new owners and we can't undo it. Anything you agreed to outside HunChess is between the two of you.",
  noCrateBuying: "Crates and crate keys can't be bought with coins in your country.",
  /** The emailed check (TRADES.checkEvery): the count is used, or this trade would go past it. */
  check: (n: number) => `You've received ${n} items this week. We'll email you a code to keep trading.`,
  checkWith: (n: number) => `This trade takes you to ${n} items this week. We'll email you a code to keep trading.`,
  noCheck: "This trade doesn't need a code.",
} as const;

/**
 * The emailed check a trade waits for (view, `check`): `n`, the copies its receiver got in the last TRADES.checkDays days, with this trade's
 * where the count isn't used yet (`full` false). `sent`: a code already emailed still works, and how long ago it was sent (ms); `long`: it's
 * a long one. Both only on a trade's view (TradeView), so the card opens where it was left.
 */
export interface TradeCheck {
  n: number;
  full: boolean;
  sent?: number;
  long?: true;
}

/**
 * The check someone has to pass before a trade brings them `coming` copies, or null. `since`: the copies trades and gifts brought them in
 * the last TRADES.checkDays days and since they last confirmed; `week`: all of those days'. Giving never needs one.
 */
export function checkNeeded(since: number, week: number, coming: number): TradeCheck | null {
  if (!coming || since + coming <= TRADES.checkEvery) return null;
  const full = since >= TRADES.checkEvery;
  return { n: full ? week : week + coming, full };
}

/** The check's line. */
export const checkLine = (c: TradeCheck): string => (c.full ? TRADE_LINES.check(c.n) : TRADE_LINES.checkWith(c.n));

/** A hold's line, its day in UTC (the server's refusals). */
export function holdLine(h: TraderHold): string {
  if (h.kind === "account") return h.now ? TRADE_LINES.notNow : TRADE_LINES.accountHeld;
  if (h.kind === "email") return TRADE_LINES.email;
  const day = tradeDay(h.until ?? 0);
  return TRADE_LINES[h.kind](day);
}

/** An offer as sent: the ids of the copies each side gives. */
export interface TradeOffer {
  give: string[];
  get: string[];
}

const ID = /^[A-Za-z0-9:_-]{1,80}$/;

/**
 * An offer from the app, checked for shape (the copies themselves are the server's to check): two lists of distinct ids, at most
 * TRADES.maxItems each, at least one copy in all (a gift has one side empty). Answers the offer, or the line that refuses it.
 */
export function readOffer(body: unknown): TradeOffer | { line: string } {
  const b = (body ?? {}) as { give?: unknown; get?: unknown };
  const list = (v: unknown): string[] | null => (Array.isArray(v) && v.every((x) => typeof x === "string" && ID.test(x)) ? [...(v as string[])] : null);
  const give = list(b.give ?? []);
  const get = list(b.get ?? []);
  if (!give || !get) return { line: TRADE_LINES.changed };
  if (give.length > TRADES.maxItems || get.length > TRADES.maxItems) return { line: TRADE_LINES.tooMany };
  if (new Set([...give, ...get]).size !== give.length + get.length) return { line: TRADE_LINES.changed };
  return { give, get };
}

/** Whether a country (Cloudflare's code) may buy crates and crate keys with coins (TRADES.noCrateBuying: Belgium). Unknown: yes. */
export const crateBuyingHere = (country: string | null | undefined): boolean => !country || !TRADES.noCrateBuying.includes(country.toUpperCase());

/** A copy in a trade, ready to draw (its look) and to read. */
export interface TradeItem {
  id: string;
  def: string;
  color: string;
  color2?: string | null;
  blemish: number;
  seed: number;
  fischer?: boolean;
}

/** A trade as the API answers it to one of its two people ("me"). Ready and confirm count only for the version they were pressed on. */
export interface TradeView {
  id: string;
  /** The other person. */
  with: { id: string; name: string; icon: string };
  status: "open" | "done" | "canceled" | "expired";
  /** Every change makes a new version; Ready and Confirm name the version they were pressed on. */
  version: number;
  /** What you give and what you get. */
  give: TradeItem[];
  get: TradeItem[];
  ready: { me: boolean; them: boolean };
  /** They can't press Ready until their account has a confirmed email. Nothing else about why they aren't Ready is ever said. */
  needsEmail?: true;
  /** You confirm by email before this trade brings you its items (TRADES.checkEvery). Only ever yours: the other person sees "Not ready". */
  check?: TradeCheck;
  confirmed: { me: boolean; them: boolean };
  /** Both Ready on this version: the final list ("Trades are final") shows to both. */
  final: boolean;
  /** You started it. */
  started: boolean;
  /** When it ends if nobody changes it (TRADES.openHours after the last change); a finished one: when it ended. */
  endsAt: number;
}

/**
 * Whether a trade waits for you (the badge on Friends and on the friend's Trade button): open, with something in it, and either both are
 * Ready and you haven't confirmed, or you aren't Ready while they started it or are Ready themselves. An empty trade waits for nobody: its
 * Ready is greyed, so its badge couldn't be cleared (the review of #1439, M1).
 */
export const tradeWaiting = (t: Pick<TradeView, "status" | "final" | "started" | "ready" | "confirmed" | "give" | "get">): boolean =>
  t.status === "open" && t.give.length + t.get.length > 0 && (t.final ? !t.confirmed.me : !t.ready.me && (!t.started || t.ready.them));

/** A copy of yours that can't be traded now, and when it can (null: never). The app greys it with its day. */
export type TradeHolds = Record<string, number | null>;
/** What decides each of those copies' holds, for the line that says why. */
export type TradeWhys = Record<string, CopyWhy>;

/** An open window's cheap check (GET /api/trades/ID/pulse): read the whole trade again only when what it says moved. */
export interface TradePulse {
  version: number;
  status: TradeView["status"];
  /** When the trade last changed (any write: an offer, Ready, Confirm, Cancel). */
  at: number;
  ready: { me: boolean; them: boolean };
  /** As the trade's own: they need a confirmed email. */
  needsEmail?: true;
  /** As the trade's own: your emailed check. */
  check?: TradeCheck;
  confirmed: { me: boolean; them: boolean };
  /** PAUSE_TRADES is on: the page shows its line (the review of #1439, L4). */
  paused?: boolean;
}
