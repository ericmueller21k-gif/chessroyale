import { beforeAll, describe, expect, it } from "vitest";
import { BUY_LINES, PAYMENTS, buyAnswer, capLine, type BuyFacts } from "@chessroyale/core";
import { loadWords, t } from "../src/i18n/index.ts";
import { afterBand, bestValue, earnLine, gamesOfPlay, morePercent, pileSize, heldTapDue, packRows, packTap, playLine, price, profileLine, refundAskLine, revealSplit, refundButton, refundDoneLine, returnAskLine, statusWord } from "../src/payments.ts";

beforeAll(() => loadWords(["coins"]));

/** The coin screen's logic (payments PR 7, Dec 2; src/payments.ts, screens/Coins.tsx): it renders the server's answer with no rule of its own. */

const NOW = Date.UTC(2026, 11, 2, 12);
const facts = (f: Partial<BuyFacts>): BuyFacts => ({
  onSale: true,
  signedIn: true,
  paused: false,
  closed: false,
  barred: false,
  holdUntil: null,
  minAge: 13,
  coins: 0,
  country: "US",
  region: null,
  band: "18+",
  bandAt: NOW - 1000,
  spentCents: 0,
  ...f,
});

describe("each pack's tap follows the server's answer", () => {
  it("loading: nothing; buyable: the checkout; band due: the question first; greyed: its line", () => {
    const id = PAYMENTS.packs[0]!.id;
    expect(packTap(null, id)).toEqual({ kind: "wait" });
    expect(packTap(buyAnswer(facts({}), NOW), id)).toEqual({ kind: "checkout", pack: { ...PAYMENTS.packs[0]!, line: null } });
    expect(packTap(buyAnswer(facts({ band: null, bandAt: null }), NOW), id)).toEqual({ kind: "band" });
    for (const [f, line] of [
      [{ onSale: false }, BUY_LINES.notOnSale],
      [{ signedIn: false }, BUY_LINES.guest],
      [{ paused: true }, BUY_LINES.paused],
      [{ country: "FR" }, BUY_LINES.country],
      [{ country: "CA", region: "SK" }, BUY_LINES.province],
      [{ band: "under-16" as const }, BUY_LINES.young],
      [{ closed: true }, BUY_LINES.closed],
      [{ coins: -1 }, BUY_LINES.belowZero],
    ] as const)
      expect(packTap(buyAnswer(facts(f), NOW), id)).toEqual({ kind: "line", line, held: false });
    // Held: the line, and the tap is counted.
    expect(packTap(buyAnswer(facts({ holdUntil: NOW + 1 }), NOW), id)).toEqual({ kind: "line", line: BUY_LINES.held, held: true });
    // A pack the server didn't list.
    expect(packTap(buyAnswer(facts({}), NOW), "coins-7")).toEqual({ kind: "line", line: BUY_LINES.noPack, held: false });
    // Not on sale (Dec 3): every pack drawn, greyed (eric.md: nothing hidden), each tap showing the line.
    const closed = buyAnswer(facts({ onSale: false }), NOW);
    expect(packRows(closed).map((r) => [r.pack.id, r.greyed])).toEqual(PAYMENTS.packs.map((p) => [p.id, true]));
    expect(PAYMENTS.packs.map((p) => packTap(closed, p.id))).toEqual(PAYMENTS.packs.map(() => ({ kind: "line", line: BUY_LINES.notOnSale, held: false })));
  });

  it("the birthday question answered: the server's new status, and how this server takes payment kept, so a first purchase goes to Stripe", () => {
    const before = { ...buyAnswer(facts({ band: null, bandAt: null }), NOW), headsUp: false, checkout: "stripe" as const, testMode: false, stripeKey: "pk_test_x" };
    const after = buyAnswer(facts({}), NOW);
    expect(afterBand(before, after)).toEqual({ ...after, headsUp: false, checkout: "stripe", testMode: false, stripeKey: "pk_test_x" });
  });

  it("16-17: greyed per pack past the month's money left, the rest buyable", () => {
    const status = buyAnswer(facts({ band: "16-17", spentCents: 4000 }), NOW);
    const taps = PAYMENTS.packs.map((p) => packTap(status, p.id));
    expect(taps).toEqual(PAYMENTS.packs.map((p) => (p.cents <= 1000 ? { kind: "checkout", pack: { ...p, line: null } } : { kind: "line", line: capLine(1000), held: false })));
  });

  it("the packs drawn are the server's once it answers (its coins and prices, a pack it left out greyed); the app's only as placeholders while loading (review M2)", () => {
    // Loading: the app's packs, all greyed.
    expect(packRows(null)).toEqual(PAYMENTS.packs.map((pack) => ({ pack, greyed: true })));
    // A deploy changed the first pack (250 coins for $2.49) and dropped the last; this app is older.
    const [first, ...rest] = buyAnswer(facts({}), NOW).packs;
    const status = { ...buyAnswer(facts({}), NOW), packs: [{ ...first!, coins: 250, cents: 249 }, ...rest.slice(0, -1)] };
    const rows = packRows(status);
    expect(rows.map((r) => [r.pack.id, r.pack.coins, r.pack.cents, r.greyed])).toEqual([
      [first!.id, 250, 249, false],
      ...rest.slice(0, -1).map((p) => [p.id, p.coins, p.cents, false]),
      [PAYMENTS.packs.at(-1)!.id, PAYMENTS.packs.at(-1)!.coins, PAYMENTS.packs.at(-1)!.cents, true],
    ]);
    // The checkout gets the server's pack, and the dropped one's tap says it isn't sold.
    expect(packTap(status, first!.id)).toEqual({ kind: "checkout", pack: { ...first!, coins: 250, cents: 249 } });
    expect(packTap(status, PAYMENTS.packs.at(-1)!.id)).toEqual({ kind: "line", line: BUY_LINES.noPack, held: false });
    // A greyed line from the server greys its pack.
    const capped = buyAnswer(facts({ band: "16-17", spentCents: 4000 }), NOW);
    expect(packRows(capped).map((r) => r.greyed)).toEqual(PAYMENTS.packs.map((p) => p.cents > 1000));
  });

  it("the rows keep this app's order: a pack the server left out greyed in its place, then any pack only the server sells (delta review n1)", () => {
    // A newer deploy dropped the second pack, added one, and lists its packs in another order.
    const all = buyAnswer(facts({}), NOW).packs;
    const added = { id: "coins-9000", coins: 9000, cents: 7999, line: null };
    const status = { ...buyAnswer(facts({}), NOW), packs: [added, ...all.filter((p) => p.id !== all[1]!.id).reverse()] };
    expect(packRows(status).map((r) => [r.pack.id, r.greyed])).toEqual([
      ...PAYMENTS.packs.map((p, i) => [p.id, i === 1]),
      [added.id, false],
    ]);
    // The dropped pack's tap says it isn't sold; the added one's goes to the checkout.
    expect(packTap(status, all[1]!.id)).toEqual({ kind: "line", line: BUY_LINES.noPack, held: false });
    expect(packTap(status, added.id)).toEqual({ kind: "checkout", pack: added });
  });

  it("a held tap is posted at most once a minute", () => {
    const t = 1_000_000_000;
    expect(heldTapDue(t)).toBe(true);
    expect(heldTapDue(t + 59_999)).toBe(false);
    expect(heldTapDue(t + 60_000)).toBe(true);
  });
});

describe("the coin pop-up's Best value and chips (Eric, Dec 2: \"a best value type of thing\")", () => {
  it("Best value is the pack with the most coins per dollar, computed (today 6,550 for $49.99); a tie goes to the bigger pack; none with no packs", () => {
    expect(bestValue(PAYMENTS.packs)).toBe("coins-6000");
    // (The server's packs decide once it answers: without the 6,550 pack, the 2,300; a cheaper deal on a small pack wins.)
    expect(bestValue(PAYMENTS.packs.filter((p) => p.id !== "coins-6000"))).toBe("coins-2300");
    expect(bestValue([{ id: "a", coins: 200, cents: 199 }, { id: "b", coins: 300, cents: 100 }, { id: "c", coins: 6000, cents: 4999 }])).toBe("b");
    expect(bestValue([{ id: "small", coins: 100, cents: 100 }, { id: "big", coins: 500, cents: 500 }])).toBe("big");
    expect(bestValue([{ id: "big", coins: 500, cents: 500 }, { id: "small", coins: 100, cents: 100 }])).toBe("big");
    expect(bestValue([])).toBeNull();
  });
  it("each pack's +N% against the pack giving the fewest coins per dollar, none under 2%; the pile grows with the pack", () => {
    expect(PAYMENTS.packs.map((p) => morePercent(p, PAYMENTS.packs))).toEqual([null, 4, 10, 14, 30]);
    expect(morePercent({ coins: 101, cents: 100 }, [{ coins: 100, cents: 100 }])).toBeNull();
    expect(PAYMENTS.packs.map((p) => pileSize(p.coins))).toEqual([1, 2, 3, 4, 6]);
  });
});

describe("the coin reveal's two piles (Eric, Dec 13: \"your normal pile ... next to it your little bit of bonus\")", () => {
  it("a pack's coins split at the 200 pack's rate, the bonus matching its card's chip; the 200 pack, or coins no pack gives, one pile", () => {
    const split = (coins: number) => revealSplit(coins, PAYMENTS.packs);
    // (The best-value pack: 6,550 for $49.99, "+30%" on its card; 5,024 is what $49.99 buys at 200 coins for $1.99.)
    expect(split(6550)).toEqual({ base: 5024, bonus: 1526, percent: 30 });
    expect(PAYMENTS.packs.map((p) => split(p.coins).percent)).toEqual(PAYMENTS.packs.map((p) => morePercent(p, PAYMENTS.packs)));
    for (const p of PAYMENTS.packs) expect(split(p.coins).base + split(p.coins).bonus).toBe(p.coins);
    expect(split(200)).toEqual({ base: 200, bonus: 0, percent: null });
    expect(split(6000)).toEqual({ base: 6000, bonus: 0, percent: null });
    expect(revealSplit(520, [])).toEqual({ base: 520, bonus: 0, percent: null });
  });
});

describe("the words and numbers", () => {
  it("each pack's 'or about N games of play' at 35 coins a game; about 140 coins an hour", () => {
    expect(PAYMENTS.packs.map((p) => gamesOfPlay(p.coins))).toEqual([6, 15, 31, 66, 187]);
    expect(playLine(200)).toBe("or about 6 games of play");
    expect(playLine(10)).toBe("or about 1 game of play");
    expect(earnLine()).toBe("Play to earn about 140 coins an hour.");
  });
  it("prices with cents; the profile's line from one read ('…' while loading or failed: review m3); statuses", () => {
    expect(PAYMENTS.packs.map((p) => price(p.cents))).toEqual(["$1.99", "$4.99", "$9.99", "$19.99", "$49.99"]);
    expect(price(500)).toBe("$5.00");
    expect(profileLine({ coins: 12345, refundable: 520 })).toBe("Total coins 12,345 · Refundable 520");
    expect(profileLine(null)).toBe("Total coins … · Refundable …");
    expect([statusWord("paid"), statusWord("refunded"), statusWord("part_refunded"), statusWord("disputed")]).toEqual(["Paid", "Refunded", "Partly refunded", "Charged back"]);
  });
  it("the screen's words are Eric's of Dec 2, word for word", () => {
    expect(`${t("coins.headsUpTitle")}: ${t("coins.headsUp").charAt(0).toLowerCase()}${t("coins.headsUp").slice(1)}`).toBe(
      "Heads up: everything in HunChess can be earned by playing. Buying coins only gets you there faster, and it helps pay for running the game.",
    );
    // (Review m2: 14 days of buying; 2 item returns in all, for the account's life: Eric, Dec 2.)
    expect(t("coins.refunds")).toBe(
      "You can refund coins you haven't spent from your profile within 14 days of buying them, no questions asked. You can also return up to 2 items in all that you bought with coins, and get those coins back.",
    );
  });
});

describe("refunds and item returns (payments PR 9): the words", () => {
  it("Eric's refund message and chargeback message, word for word; the Refund button, the confirmations and the returns' line", () => {
    expect(t("coins.refundMessage")).toBe(
      "Sorry you weren't happy. Please keep your items as a thanks for trying HunChess. If there's something we could be doing better, tell us below (optional).",
    );
    expect(t("coins.refundThanks")).toBe("Thanks! We read every one.");
    expect(t("coins.chargeback")).toBe(
      "We saw a chargeback on your purchase. We don't fight chargebacks, but they do cost us money. If something's wrong, a refund in Settings → Purchases is quicker. Any further chargebacks will result in the termination of your account.",
    );
    expect(refundButton({ coins: 520, cents: 499 })).toBe("Refund $4.99 (520 coins)");
    expect(refundButton({ coins: 1, cents: 1 })).toBe("Refund $0.01 (1 coin)");
    expect(refundButton(null)).toBe("Refund");
    expect(refundAskLine(307, 320)).toBe("You'll get $3.07 back the way you paid, and 320 coins come off your balance.");
    expect(refundDoneLine(1099)).toBe("$10.99 is on its way back to you.");
    expect(returnAskLine(300, 2)).toBe("You'll get 300 coins back, and you'll have 1 item return left.");
    expect(returnAskLine(300, 1)).toBe("You'll get 300 coins back, and you'll have no item returns left.");
  });
});
