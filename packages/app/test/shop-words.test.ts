import { beforeAll, describe, expect, it } from "vitest";
import {
  CAPSULE_TEXT,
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
  type CrateOffer,
  type ItemSlot,
} from "@chessroyale/core";
import { KEY_LOST_LINE, NEEDS_ACCOUNT_LINE, NO_ANSWER, SIGNED_OUT_LINE } from "../src/account.ts";
import { loadWords, t } from "../src/i18n/index.ts";
import { colorWord, listed, offerWords, percent, slotWord, tierWord, usd, wordsOf } from "../src/i18n/shop-parts.tsx";

/**
 * The shop's words are in the app (i18n/shop, crates, locker, …) so they can be translated, and core keeps its own English for the server and
 * the Handbook. Here the two are held together: what a player reads about a price, an odd or a purchase is core's line, word for word.
 */
beforeAll(() => loadWords(["shop", "crates", "locker", "champions", "coins", "trades", "scoresheets"]));

describe("the shop's English is core's, word for word", () => {
  it("each crate offer's odds, a player's and an admin's", () => {
    for (const offer of Object.keys(SHOP.prices).filter((o) => o !== "key") as CrateOffer[])
      for (const admin of [false, true]) expect(offerWords(offer, admin), offer).toBe(offerLine(offer, admin));
  });

  it("the discount's ribbon and the shop resting", () => {
    expect(t("shop.percentOff", { percent: percent(50) })).toBe(discountLabel(0.5));
    expect(t("shop.resting")).toBe(pausedLine("shop"));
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
    for (const line of [KEY_LOST_LINE, SIGNED_OUT_LINE, NEEDS_ACCOUNT_LINE, NO_ANSWER, CAPSULE_TEXT.lost, CAPSULE_TEXT.noOpening, CHAMPION_LINES.reload, "Something went wrong (502).", "You need 100 coins. You have 40."])
      expect(wordsOf(new Error(line))).toBe(line);
    expect(wordsOf("no error")).toBe("Something went wrong.");
  });

  it("lists, percentages and dollars read as the game writes them", () => {
    expect([listed(["a"]), listed(["a", "b"]), listed(["a", "b", "c"], "or")]).toEqual(["a", "a and b", "a, b or c"]);
    expect([percent(5), percent("47.5"), usd(199), usd(500)]).toEqual(["5%", "47.5%", "$1.99", "$5.00"]);
  });
});
