import { describe, expect, it } from "vitest";
import { HUNCHESS_RIDES, WEEKLY_CUP, WELCOME_CRATE_ID, neverTradeable, tradeWaiting, type TradeItem, type TradeView } from "../src/index.ts";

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
