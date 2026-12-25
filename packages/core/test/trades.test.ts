import { describe, expect, it } from "vitest";
import {
  FORGE_CRATE_ID,
  HUNCHESS_RIDES,
  TRACKERS,
  TRADES,
  WEEKLY_CUP,
  WELCOME_CRATE_ID,
  checkLine,
  checkNeeded,
  copyHold,
  holdLine,
  neverTradeable,
  tradeWaiting,
  traderHold,
  type TradeCopy,
  type TradeItem,
  type TradeView,
  type TraderFacts,
} from "../src/index.ts";

const item = (id: string): TradeItem => ({ id, def: "santa-hat", color: "sage", blemish: 0, seed: 1 });
/** An open trade the other person started, nothing pressed. */
const trade = (over: Partial<TradeView> = {}): Pick<TradeView, "status" | "final" | "started" | "ready" | "confirmed" | "give" | "get"> => ({
  status: "open",
  final: false,
  started: false,
  ready: { me: false, them: false },
  confirmed: { me: false, them: false },
  give: [],
  get: [item("a")],
  ...over,
});

describe("tradeWaiting (the trades badge)", () => {
  it("counts an open trade the other person started with something in it", () => {
    expect(tradeWaiting(trade())).toBe(true);
  });
  it("doesn't count an empty trade: its Ready is greyed, so its badge couldn't be cleared (the review of #1439, M1)", () => {
    expect(tradeWaiting(trade({ get: [] }))).toBe(false);
    expect(tradeWaiting(trade({ get: [], started: true, ready: { me: false, them: true } }))).toBe(false);
  });
  it("counts one you started once they're Ready, and not before", () => {
    expect(tradeWaiting(trade({ started: true, give: [item("b")], get: [] }))).toBe(false);
    expect(tradeWaiting(trade({ started: true, give: [item("b")], get: [], ready: { me: false, them: true } }))).toBe(true);
  });
  it("clears once you're Ready, and on the final list once you confirm", () => {
    expect(tradeWaiting(trade({ ready: { me: true, them: false } }))).toBe(false);
    const final = { final: true, ready: { me: true, them: true } };
    expect(tradeWaiting(trade(final))).toBe(true);
    expect(tradeWaiting(trade({ ...final, confirmed: { me: true, them: false } }))).toBe(false);
  });
  it("doesn't count a trade that ended", () => {
    expect(tradeWaiting(trade({ status: "done" }))).toBe(false);
    expect(tradeWaiting(trade({ status: "canceled" }))).toBe(false);
  });
});

/** A HunChess ride. */
const RIDE = HUNCHESS_RIDES[0]!.id;

describe("neverTradeable (the locker's \"Not tradeable\", Dec 18)", () => {
  it("is true for a copy marked so, a locked crate's, the Welcome Crate's and a HunChess ride; false for an ordinary crate's", () => {
    expect(neverTradeable({ def: "santa-hat", crate: "winter-1" })).toBe(false);
    expect(neverTradeable({ def: "santa-hat", crate: "winter-1", noTrade: true })).toBe(true);
    expect(neverTradeable({ def: "santas-sleigh", crate: "claus-1" })).toBe(true);
    expect(neverTradeable({ def: "santa-hat", crate: WELCOME_CRATE_ID })).toBe(true);
    expect(neverTradeable({ def: RIDE, crate: "winter-1" })).toBe(true);
  });
  it("is true for the Weekly Cup chest's item", () => {
    expect(neverTradeable({ def: "santa-hat", crate: WEEKLY_CUP.chestCrate })).toBe(true);
  });
});

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const T0 = 1_800_000_000_000;

describe("traderHold: who may trade yet", () => {
  const settled: TraderFacts = { email: "a@example.com", createdAt: T0 - 30 * DAY, coins: 0, sessionAt: T0 - 30 * DAY, wayInAt: null, holdUntil: null };
  const hold = (over: Partial<TraderFacts>, now = T0) => traderHold({ ...settled, ...over }, now);
  it("a new account waits TRADES.newAccountDays from when it was made, to the day", () => {
    const until = T0 + TRADES.newAccountDays * DAY;
    const made = { createdAt: T0, sessionAt: T0 };
    expect(hold(made, until - 1)).toEqual({ kind: "newAccount", until });
    expect(hold(made, until)).toBeNull();
    expect(holdLine({ kind: "newAccount", until: Date.UTC(2027, 0, 5) })).toBe("Your account is new, so you can start trading on Jan 5.");
  });
  it("waits run at once: the one that ends last is the answer, never their sum", () => {
    // An email added on day 2 of a new account: the way-in wait ends last. A sign-in on day 6: that device's.
    expect(hold({ createdAt: T0 - 2 * DAY, wayInAt: T0 })).toEqual({ kind: "wayIn", until: T0 + TRADES.wayInDays * DAY });
    expect(hold({ createdAt: T0 - 6 * DAY, sessionAt: T0 })).toEqual({ kind: "newSignIn", until: T0 + TRADES.sessionHours * HOUR });
    expect(hold({ createdAt: T0 - DAY, sessionAt: T0 - DAY, wayInAt: T0 - 9 * DAY })).toEqual({ kind: "newAccount", until: T0 + (TRADES.newAccountDays - 1) * DAY });
  });
  it("coins below zero: the hold's own line, with no date; at zero, none", () => {
    expect(hold({ coins: -1 })).toEqual({ kind: "account", until: null });
    expect(hold({ coins: 0 })).toBeNull();
  });
});

describe("copyHold: when a copy trades, and which rule decides", () => {
  const c = (over: Partial<TradeCopy> = {}): TradeCopy => ({ id: "c", def: "santa-hat", crate: "winter-1", createdAt: T0, gotAt: null, ...over });
  it("each wait names its rule; the longer one counts", () => {
    expect(copyHold(c(), [])).toEqual({ at: 0, why: null });
    expect(copyHold(c(), [T0 - DAY])).toEqual({ at: T0 + (TRADES.boughtDays - 1) * DAY, why: "bought" });
    expect(copyHold(c({ gotAt: T0 }), [T0 - DAY])).toEqual({ at: T0 + TRADES.receivedDays * DAY, why: "traded" });
    expect(copyHold(c({ gotAt: T0, forgedAt: T0 }), [])).toEqual({ at: T0 + TRACKERS.forgedTradeDays * DAY, why: "forged" });
  });
  it("each never names its rule", () => {
    const why = (over: Partial<TradeCopy>) => copyHold(c(over), []);
    expect(why({ def: RIDE })).toEqual({ at: null, why: "ride" });
    expect(why({ crate: WELCOME_CRATE_ID })).toEqual({ at: null, why: "starter" });
    expect(why({ crate: WEEKLY_CUP.chestCrate })).toEqual({ at: null, why: "cup" });
    expect(why({ def: "santas-sleigh", crate: "claus-1" })).toEqual({ at: null, why: "crate" });
    expect(why({ crate: FORGE_CRATE_ID, noTrade: true })).toEqual({ at: null, why: "forgeCrate" });
  });
  it("what came to an account from its starting coins on never trades, opened or got in a trade; what it had before does", () => {
    expect(copyHold(c({ createdAt: T0 - 1 }), [], T0)).toEqual({ at: 0, why: null });
    expect(copyHold(c(), [], T0)).toEqual({ at: null, why: "given" });
    expect(copyHold(c({ createdAt: T0 - 9 * DAY, gotAt: T0 + 1 }), [], T0)).toEqual({ at: null, why: "given" });
    // A forge used from then on, on a copy from before.
    expect(copyHold(c({ createdAt: T0 - 9 * DAY, forgedAt: T0 }), [], T0)).toEqual({ at: null, why: "givenForged" });
    expect(copyHold(c({ createdAt: T0 - 9 * DAY, forgedAt: T0 - 1 }), [], T0)).toMatchObject({ why: "forged" });
  });
});

describe("checkNeeded: the emailed check after TRADES.checkEvery copies in a week (Dec 25)", () => {
  const E = TRADES.checkEvery;
  it("only a trade that brings copies past the count needs one; its line says the week's count, with this trade's until the count is used", () => {
    expect(checkNeeded(E, E, 0)).toBeNull();
    expect(checkNeeded(E - 2, E - 2, 2)).toBeNull();
    expect(checkNeeded(E - 1, E - 1, 2)).toEqual({ n: E + 1, full: false });
    expect(checkNeeded(E, E, 1)).toEqual({ n: E, full: true });
    // After a check passed that week: the count since, and the whole week's in the line.
    expect(checkNeeded(1, E + 1, 1)).toBeNull();
    expect(checkNeeded(E, 2 * E, 1)).toEqual({ n: 2 * E, full: true });
    expect([checkLine({ n: 18, full: true }), checkLine({ n: 20, full: false })]).toEqual([
      "You've received 18 items this week. We'll email you a code to keep trading.",
      "This trade takes you to 20 items this week. We'll email you a code to keep trading.",
    ]);
  });
});
