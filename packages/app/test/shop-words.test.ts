import { exclusiveColorsLine } from "../src/screens/Crates.tsx";
import { restLine } from "../src/rest-words.ts";
import { beforeAll, describe, expect, it } from "vitest";
import {
  BOSS_CRATES,
  CAPSULE_TEXT,
  CHEST_TEXT,
  CLAUS_CRATE,
  COIN_BOOST,
  CRATES,
  ETCHINGS,
  ETCH_TIERS,
  ETCH_TIER_NAMES,
  MYTHIC_CRATE,
  PURITY_BANDS,
  PURITY_EXACT,
  bonusOddsLine,
  bossCrateOf,
  boostCrateBlurb,
  boostLine,
  boostTimes,
  crateBonusLine,
  crateEtchingOddsLine,
  crateTradeLine,
  etchingWhat,
  everyLevel,
  ownColorsLine,
  purityOddsText,
  CARROT_COLORS,
  CHAMPION_LINES,
  CHRISTMAS_BOARD_COLORS,
  CHROMAS,
  EXCLUSIVE_COLORS,
  ITEM_COLORS,
  SHOP,
  SLOT_NAMES,
  TIERS,
  WELCOME_GIFT,
  WELCOME_TEXT,
  discountLabel,
  offerLine,
  pausedLine,
  BUY_LINES,
  FORGE_LINES,
  PAYMENTS,
  QUESTS,
  TRADES,
  TRADE_LINES,
  capLine,
  forgeName,
  holdLine,
  returnsLeftLine,
  type CrateOffer,
  type TraderHold,
  type ItemSlot,
  itemDef,
  tierInfo,
} from "@chessroyale/core";
import { SHOPS } from "../src/town/shops/shops.ts";
import { KEY_LOST_LINE, NEEDS_ACCOUNT_LINE, SIGNED_OUT_LINE } from "../src/account.ts";
import { loadWords, t } from "../src/i18n/index.ts";
import { bonusOddsWords, colorWord, crateBlurb, etchingOdds, everyLevelWords, listed, offerWords, ownColorsWords, percent, purityOdds, slotWord, tierWord, tradeWords, usd, wordsOf } from "../src/i18n/shop-parts.tsx";
import { holdWords } from "../src/components/Trade.tsx";
import { COIN_WORDS } from "../src/payments.ts";
import { popWords } from "../src/scoresheets/DuelEtchings.tsx";
import { returnsLeftWords } from "../src/screens/Coins.tsx";
import { etchingCounts, etchingWord, tierName } from "../src/scoresheets/etchings.tsx";

/**
 * The shop's words are in the app (i18n/shop, crates, locker, …) so they can be translated, and core keeps its own English for the server and
 * the Handbook. Here the two are held together: what a player reads about a price, an odd or a purchase is core's line, word for word.
 */
beforeAll(() => loadWords(["shop", "crates", "locker", "champions", "coins", "trades", "scoresheets", "town"]));

describe("the shop's English is core's, word for word", () => {
  it("each crate offer's odds, a player's and an admin's", () => {
    for (const offer of Object.keys(SHOP.prices).filter((o) => o !== "key") as CrateOffer[])
      for (const admin of [false, true]) expect(offerWords(offer, admin), offer).toBe(offerLine(offer, admin));
  });

  it("the discount's ribbon and the shop resting", () => {
    expect(t("shop.percentOff", { percent: percent(50) })).toBe(discountLabel(0.5));
    expect(t("shop.resting")).toBe(pausedLine("shop"));
  });

  it("a boss crate's own prize is a Mythic ride, as its row says", () => {
    const prizes = Object.values(SHOPS).flatMap((s) => s.prizes.map((id) => itemDef(id)!));
    expect(prizes.length).toBeGreaterThan(0);
    for (const d of prizes) expect(`${tierInfo(d.tier).name} ${d.slot}`).toBe(t("town.mythicRide"));
  });

  it("rarities, slots and every color", () => {
    for (const x of TIERS) expect(tierWord(x.id)).toBe(x.name);
    for (const [id, name] of Object.entries(SLOT_NAMES)) expect(slotWord(id as ItemSlot)).toBe(name);
    for (const c of [...ITEM_COLORS, ...EXCLUSIVE_COLORS, ...CARROT_COLORS, ...CHRISTMAS_BOARD_COLORS, ...CHROMAS]) expect(colorWord(c.id)).toBe(c.name);
  });

  it("the champions' lines and the Welcome Champion Capsule's", () => {
    const L = CHAMPION_LINES;
    expect([t("champions.all"), t("champions.notOnSale"), t("champions.again"), t("champions.reload"), t("champions.noOpening")]).toEqual([L.all, L.soon, L.again, L.reload, L.noOpening]);
    const C = CAPSULE_TEXT;
    expect([t("champions.capsule"), t("champions.capsuleFree"), t("champions.capsuleInside"), t("champions.capsuleNever"), t("champions.locked", { level: WELCOME_GIFT.openLevel })]).toEqual([C.name, C.free, C.inside, C.never, C.locked]);
    expect(t("locker.notTradeable")).toBe(WELCOME_TEXT.notTradeable);
  });

  it("the app's own lines for a buy that failed keep their words; a server's line is shown as it came", () => {
    for (const line of [KEY_LOST_LINE, SIGNED_OUT_LINE, NEEDS_ACCOUNT_LINE, CAPSULE_TEXT.lost, CAPSULE_TEXT.noOpening, CHAMPION_LINES.reload, "You need 100 coins. You have 40."])
      expect(wordsOf(new Error(line))).toBe(line);
    expect(wordsOf("no error")).toBe("Something went wrong.");
  });

  it("the coin boost, the Crate Bonus, and why a crate stays shut", () => {
    for (const n of [0, 1, 95]) expect(n ? t("crates.boostLine", { times: boostTimes(), n }) : t("crates.boostOff")).toBe(boostLine(n));
    for (const n of [0, 1, 2]) expect(n ? t("crates.bonusLine", { n }) : t("crates.bonusNone")).toBe(crateBonusLine(n));
    expect(t("crates.boostBlurb", { times: COIN_BOOST.multiplier, minutes: COIN_BOOST.minutes })).toBe(boostCrateBlurb());
    for (const n of [1, 2, 5, 10]) expect(everyLevelWords(n).toLowerCase()).toBe(everyLevel(n));
    expect([t("tutorials.chest"), t("crates.chestBlurb"), t("crates.chestLocked")]).toEqual([CHEST_TEXT.name, CHEST_TEXT.blurb, CHEST_TEXT.locked]);
    expect([t("crates.thanks"), t("crates.welcomeLocked", { level: WELCOME_GIFT.openLevel })]).toEqual([WELCOME_TEXT.thanks, WELCOME_TEXT.locked]);
  });

  it("a boss crate's line on its rides' colors: one ride's, and Bramble's two (Dec 30)", () => {
    const colors = "Pearl, Rainbow, Gold Leaf, Aurora or Galaxy, each color equally likely. Rainbow, Gold Leaf, Aurora and Galaxy come from nowhere else.";
    expect(exclusiveColorsLine(bossCrateOf("tiger")!)).toBe(`Balloon Pup from this crate always comes in ${colors}`);
    expect(exclusiveColorsLine(bossCrateOf("bramble")!)).toBe(`Honey Wand and Circus Unicycle from this crate always come in ${colors}`);
  });

  it("every crate's line, what trades from it, its own colors and its odds", () => {
    for (const c of [...CRATES, MYTHIC_CRATE, CLAUS_CRATE, ...BOSS_CRATES]) {
      expect(crateBlurb(c), c.id).toBe(c.blurb);
      expect(tradeWords(c), c.id).toBe(crateTradeLine(c));
      expect(ownColorsWords(c), c.id).toBe(ownColorsLine(c));
    }
    for (const b of [...PURITY_BANDS.map((x) => x.weight), PURITY_EXACT]) expect(purityOdds(b)).toBe(purityOddsText(b));
    for (const n of [0, 1, 2, 17]) for (const chance of [0, 0.05]) expect(bonusOddsWords(n, chance)).toBe(bonusOddsLine(chance, n));
    expect(etchingOdds()).toBe(crateEtchingOddsLine());
    // (A crate with a board in it, the Claus Crate's, says a board never has one: core forgeBlock, Dec 24.)
    for (const c of [...CRATES, MYTHIC_CRATE, CLAUS_CRATE, ...BOSS_CRATES]) expect(etchingOdds(c), c.id).toBe(crateEtchingOddsLine() + (c === CLAUS_CRATE ? " Boards never come with one." : ""));
  });

  it("every etching's name and what it counts", () => {
    for (const e of ETCHINGS) expect([etchingWord(e.id), etchingCounts(e.id)]).toEqual([e.name, etchingWhat(e.stat)]);
    for (const x of ETCH_TIERS) expect(tierName(x)).toBe(ETCH_TIER_NAMES[x]);
  });

  it("coins and purchases", () => {
    expect(t("coins.headsUp")).toBe(COIN_WORDS.headsUp);
    for (const cents of [0, 1, 2500, 10000, 1234]) expect(t("coins.monthlyLimit", { age: PAYMENTS.buyers.adultAge, left: usd(cents, true) })).toBe(capLine(cents));
    for (const left of [0, 1, 2]) for (const champions of [false, true]) expect(returnsLeftWords(left, champions)).toBe(returnsLeftLine(left, champions));
    expect([t("coins.band"), t("coins.noPack"), t("coins.retry"), t("coins.paidPending")]).toEqual([BUY_LINES.band, BUY_LINES.noPack, BUY_LINES.retry, BUY_LINES.paidPending]);
  });

  it("trades: the final screen's warning, what holds you, and the lines", () => {
    const L = TRADE_LINES;
    expect([t("trades.finalTitle"), t("trades.final"), t("trades.done"), t("trades.gone"), t("trades.tooMany", { n: TRADES.maxItems }), t("trades.held", { day: "Dec 30" })]).toEqual([L.finalTitle, L.final, L.done, L.gone, L.tooMany, L.held("Dec 30")]);
    expect(restLine("trades")).toBe(pausedLine("trades"));
    // (The emailed check, Dec 25: the card's line and the server's refusal are the same.)
    expect([t("trades.checkFull", { n: 18 }), t("trades.checkWith", { n: 20 })]).toEqual([L.check(18), L.checkWith(20)]);
    for (const kind of ["account", "email", "newSignIn", "wayIn", "newAccount"] as const) expect(holdWords({ kind, until: 1767050000000 } as TraderHold)).toBe(holdLine({ kind, until: 1767050000000 } as TraderHold));
  });

  it("the forge: its lines, its tiers, the quest that gives one, and the pop in a 1 v 1", () => {
    const L = FORGE_LINES;
    expect([t("scoresheets.off"), t("scoresheets.noForgeable"), t("scoresheets.which"), t("scoresheets.noWelcome"), t("scoresheets.noCup")]).toEqual([L.off, L.noForgeable, L.block.tier, L.block.welcome, L.block.cup]);
    for (const x of ETCH_TIERS) expect(t(`scoresheets.forge.${x}`)).toBe(forgeName(x));
    expect(t("scoresheets.questGot", { n: 5 })).toBe(`${QUESTS.forger.name}: you played 5 games.`);
    for (const e of ETCHINGS) {
      const name = e.name.toUpperCase();
      for (const words of e.stat.kind === "grand" ? [`${name} CAPTURES`, `${name} CHECKS`] : [name]) expect(popWords({ etching: e.id, tier: e.tier, words })).toBe(words);
    }
  });

  it("lists, percentages and dollars read as the game writes them", () => {
    expect([listed(["a"]), listed(["a", "b"]), listed(["a", "b", "c"], "or")]).toEqual(["a", "a and b", "a, b or c"]);
    expect([percent(5), percent("47.5"), usd(199), usd(500)]).toEqual(["5%", "47.5%", "$1.99", "$5.00"]);
  });
});
