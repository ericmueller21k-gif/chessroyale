import { describe, expect, it } from "vitest";
import { BUY_LINES, PAYMENTS, buyAnswer, capLine, type BuyFacts } from "@chessroyale/core";
import { COIN_WORDS, earnLine, gamesOfPlay, heldTapDue, orderNumber, packTap, playLine, price, profileLine, statusWord } from "../src/payments.ts";

/** The coin screen's logic (payments PR 7, Dec 2; src/payments.ts, screens/Coins.tsx): it renders the server's answer with no rule of its own. */

const NOW = Date.UTC(2026, 11, 2, 12);
const facts = (f: Partial<BuyFacts>): BuyFacts => ({
  signedIn: true,
  paused: false,
  closed: false,
  holdUntil: null,
  country: "US",
  band: "18+",
  bandAt: NOW - 1000,
  spentCents: 0,
  ...f,
});

describe("each pack's tap follows the server's answer", () => {
  it("loading: nothing; buyable: the checkout; band due: the question first; greyed: its line", () => {
    const id = PAYMENTS.packs[0]!.id;
    expect(packTap(null, id)).toEqual({ kind: "wait" });
    expect(packTap(buyAnswer(facts({}), NOW), id)).toEqual({ kind: "checkout" });
    expect(packTap(buyAnswer(facts({ band: null, bandAt: null }), NOW), id)).toEqual({ kind: "band" });
    for (const [f, line] of [
      [{ signedIn: false }, BUY_LINES.guest],
      [{ paused: true }, BUY_LINES.paused],
      [{ country: "FR" }, BUY_LINES.country],
      [{ band: "under-16" as const }, BUY_LINES.young],
      [{ closed: true }, BUY_LINES.closed],
    ] as const)
      expect(packTap(buyAnswer(facts(f), NOW), id)).toEqual({ kind: "line", line, held: false });
    // Held: the line, and the tap is counted.
    expect(packTap(buyAnswer(facts({ holdUntil: NOW + 1 }), NOW), id)).toEqual({ kind: "line", line: BUY_LINES.held, held: true });
    // A pack the server didn't list.
    expect(packTap(buyAnswer(facts({}), NOW), "coins-7")).toEqual({ kind: "line", line: BUY_LINES.noPack, held: false });
  });

  it("16-17: greyed per pack past the month's money left, the rest buyable", () => {
    const status = buyAnswer(facts({ band: "16-17", spentCents: 4000 }), NOW);
    const taps = PAYMENTS.packs.map((p) => packTap(status, p.id));
    expect(taps).toEqual(PAYMENTS.packs.map((p) => (p.cents <= 1000 ? { kind: "checkout" } : { kind: "line", line: capLine(1000), held: false })));
  });

  it("a held tap is posted at most once a minute", () => {
    const t = 1_000_000_000;
    expect(heldTapDue(t)).toBe(true);
    expect(heldTapDue(t + 59_999)).toBe(false);
    expect(heldTapDue(t + 60_000)).toBe(true);
  });
});

describe("the words and numbers", () => {
  it("each pack's 'or about N games of play' at 35 coins a game; about 140 coins an hour", () => {
    expect(PAYMENTS.packs.map((p) => gamesOfPlay(p.coins))).toEqual([6, 15, 31, 66, 171]);
    expect(playLine(200)).toBe("or about 6 games of play");
    expect(playLine(10)).toBe("or about 1 game of play");
    expect(earnLine()).toContain("about 140 an hour");
  });
  it("prices with cents; the profile's line; order numbers in fours; statuses", () => {
    expect(PAYMENTS.packs.map((p) => price(p.cents))).toEqual(["$1.99", "$4.99", "$9.99", "$19.99", "$49.99"]);
    expect(price(500)).toBe("$5.00");
    expect(profileLine(12345, 520)).toBe("Total coins 12,345 · Refundable 520");
    expect(profileLine(0, null)).toBe("Total coins 0 · Refundable …");
    expect(orderNumber("3f9a0c21b7e4d5a6f0e1c2b3")).toBe("3F9A-0C21-B7E4-D5A6-F0E1-C2B3");
    expect([statusWord("paid"), statusWord("refunded"), statusWord("part_refunded"), statusWord("disputed")]).toEqual(["Paid", "Refunded", "Partly refunded", "Charged back"]);
  });
  it("the screen's words are Eric's of Dec 2, word for word", () => {
    expect(`${COIN_WORDS.headsUpTitle}: ${COIN_WORDS.headsUp.charAt(0).toLowerCase()}${COIN_WORDS.headsUp.slice(1)}`).toBe(
      "Heads up: everything in HunChess can be earned by playing. Buying coins only gets you there faster, and it helps pay for running the game.",
    );
    expect(COIN_WORDS.notes).toBe(
      "Everything in HunChess can be earned by playing. Coins and items are cosmetic and have no cash value. Please don't spend money you can't afford to lose. Every purchase helps pay for running HunChess, and we appreciate it.",
    );
    expect(COIN_WORDS.refunds).toContain("within 14 days");
    expect(COIN_WORDS.problem).toContain("support@hunchess.com with your order number");
  });
});
