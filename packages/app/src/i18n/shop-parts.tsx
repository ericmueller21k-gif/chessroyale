import { CAPSULE_TEXT, CHAMPION_LINES, CHROMAS, CRATE_BONUS, ETCH_TIERS, SHOP, TRACKERS, bundleCrates, crateName, itemColor, itemDef, neverTrades, ownColors, shopBossCrates, tierChance, type CrateOffer, type ItemSlot, type ItemTier } from "@chessroyale/core";
import { KEY_LOST_LINE, NEEDS_ACCOUNT_LINE, SIGNED_OUT_LINE } from "../account.ts";
import { listed } from "./list.ts";
import { inEnglish, lang, locale, num, t, type Key } from "./index.ts";

/**
 * What the texts of the shop, the locker and the other item screens share (docs/areas/languages.md): numbers, lists, and the names of
 * rarities and slots in the language shown. In English each reads exactly as core's own line does (test/shop-words.test.ts). The names of
 * items, crates, boards, champions and bosses stay core's, in English.
 */

/** A US dollar price: "$1.99", "$5.00" in English, else as the language shown writes it. `bare`: whole dollars without cents ("$25"). */
export function usd(cents: number, bare = false): string {
  const digits = bare && cents % 100 === 0 ? 0 : 2;
  if (lang() === "en") return `$${(cents / 100).toFixed(digits)}`;
  return (cents / 100).toLocaleString(locale(), { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/**
 * A percentage from its number as English shows it ("47.5", 5), with as many decimals in the language shown: "47.5%", "47,5%". No space
 * before the sign, which French, German and Russian write in a text: it made every odds chip bigger than its English (docs/rules/eric.md).
 */
export function percent(x: string | number): string {
  if (lang() === "en") return `${x}%`;
  const digits = String(x).split(".")[1]?.length ?? 0;
  return `${num(Number(x), { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}

export { listed };

/** A rarity's name: "Legendary". */
export const tierWord = (tier: ItemTier): string => t(`locker.tier.${tier}`);
/** A slot's name: "Head". */
export const slotWord = (slot: ItemSlot): string => t(`locker.slot.${slot}`);

/** An item's color, or a champion's: "Midnight". */
export const colorWord = (color: string): string => t(colorKey(color));
export const colorKey = (color: string): Key => `locker.color.${CHAMPION_COLORS.has(color) ? color : itemColor(color).id}` as Key;
/** The champions' own colors, which no item comes in. */
const CHAMPION_COLORS: ReadonlySet<string> = new Set(CHROMAS.map((c) => c.id));

/** A crate with its article: "a Winter Crate", or a boss's crate as it's named ("Babur's Boss Crate"). */
export const aCrate = (id: string): string => (id.startsWith("boss-") ? crateName(id) : t("shop.aCrate", { crate: crateName(id) }));

/** One of some crates, "Crate" said once (core's crateList): "a Winter, Beta or Spring Crate". */
export const oneOfCrates = (ids: readonly string[]): string => t("shop.aCrate", { crate: t("shop.crateList", { names: listed(ids.map((id) => crateName(id).replace(/ Crate$/, "")), "or") }) });

/** What a crate offer gives and its odds: core's offerLine in the language shown. */
export function offerWords(offer: CrateOffer, admin = false): string {
  if (offer === "boss") return t("shop.oddsBoss", { n: shopBossCrates(admin).length });
  if (offer !== "bundle") return t("shop.oddsCrate");
  const rest = bundleCrates();
  const others = rest.length > 1 ? t("shop.eachAsLikely", { crates: oneOfCrates(rest) }) : rest.length ? oneOfCrates(rest) : "";
  return t("shop.oddsBundle", { keys: SHOP.bundle.keys, crates: SHOP.bundle.crates, chance: percent(Math.round(SHOP.bundleMythicChance * 1000) / 10), others });
}

/** The app's own lines for a buy or an opening that failed, by their English (account.ts throws them): each has its words here. */
const OURS: Readonly<Record<string, Key>> = {
  [KEY_LOST_LINE]: "shop.lost",
  [CAPSULE_TEXT.lost]: "champions.capsuleLost",
  [CAPSULE_TEXT.noOpening]: "champions.capsuleNoOpening",
  [CHAMPION_LINES.reload]: "champions.reload",
  [SIGNED_OUT_LINE]: "shop.signedOut",
  [NEEDS_ACCOUNT_LINE]: "shop.needsAccount",
};
/** What a failure says: the app's own line in the language shown, a line the server sent as it is, or `otherwise` with none. */
export function wordsOf(e: unknown, otherwise: Key = "common.wrong"): string {
  if (!(e instanceof Error)) return t(otherwise);
  return Object.hasOwn(OURS, e.message) ? t(OURS[e.message]!) : e.message;
}

/** "every other level", as core's everyLevel; starting a sentence in English. */
export const everyLevelWords = (n: number): string => (n <= 1 ? t("crates.everyLevel") : n === 2 ? t("crates.everyOther") : t("crates.everyNth", { n }));
/** The odds of a purity band (core's purityOddsText): "0.4%", or "1 in 10,000" where a percentage would be too small to read. `english`: in English (a Fit's measure). */
export function purityOdds(weight: number, total = 100, english = false): string {
  const p = (weight / total) * 100;
  const one = Math.round(100 / p);
  if (p < 0.1) return english ? inEnglish("crates.oneIn", { n: one.toLocaleString("en-US") }) : t("crates.oneIn", { n: num(one) });
  return english ? `${Number(p.toFixed(3))}%` : percent(Number(p.toFixed(3)));
}
/** What a crate is or holds, under its name: core's `blurb` in the language shown (a boss's crate: its ride and the Beta Crate's gear). */
export const crateBlurb = (c: { id: string; rides?: readonly string[] }): string => (c.rides ? t("crates.blurb.boss", { ride: c.rides.map((id) => itemDef(id)!.name).join(", ") }) : t(`crates.blurb.${c.id}` as Key));
/** "Not tradeable", or the crate's items that trade all the same (core's crateTradeLine). */
export function tradeWords(crate: { id: string; items: readonly string[] }): string {
  const the = (name: string) => (lang() !== "en" || /^\S+'s /.test(name) ? name : `the ${name}`);
  const trade = crate.items.filter((def) => !neverTrades(crate.id, def)).map((def) => the(itemDef(def)?.name ?? def));
  return trade.length ? t("crates.onlyTrades", { items: listed(trade) }) : t("locker.notTradeable");
}
/** An item's own colors and their odds, where it has some (core's ownColorsLine). */
export function ownColorsWords(crate: { items: readonly string[] }): string | null {
  const lines = crate.items.flatMap((id) => {
    const own = ownColors(id);
    if (!own || own.length < 2) return [];
    const total = own.reduce((s, c) => s + c.weight, 0);
    return [t("crates.ownColors", { item: itemDef(id)?.name ?? id, colors: listed(own.map((c) => `${colorWord(c.id)} ${percent(Math.round((c.weight / total) * 1000) / 10)}`), "or") })];
  });
  return lines.length ? lines.join(" ") : null;
}
/** The bonus crate's odds (core's bonusOddsLine). */
export function bonusOddsWords(crates: number, chance: number = CRATE_BONUS.chance): string {
  const one = (x: number) => percent(Math.round(x * 1000) / 10);
  if (crates <= 0 || chance <= 0) return t("crates.bonusOddsNone");
  if (crates === 1) return t("crates.bonusOddsOne", { chance: one(chance) });
  return t("crates.bonusOdds", { chance: one(chance), n: crates });
}
/** "Babur's" in English ("Puddles'" after an s); elsewhere the name as it is, for the sentence to say whose. */
export const whose = (name: string): string => (lang() !== "en" ? name : name.endsWith("s") ? `${name}'` : `${name}'s`);
/** An etching's odds from a crate (core's crateEtchingOddsLine); a crate with a board in it says a board never has one (core forgeBlock). */
export function etchingOdds(crate?: { items: readonly string[] }): string {
  const one = (x: number) => percent(Number((x * 100).toFixed(2)));
  const boards = crate?.items.some((i) => itemDef(i)?.slot === "board") ? ` ${t("crates.etchingNoBoards")}` : "";
  return t("crates.etchingOdds", { chance: one(TRACKERS.crateChance), tiers: ETCH_TIERS.map((x) => `${t(`scoresheets.tier.${x}`)} ${one(tierChance(x))}`).join(", ") }) + boards;
}
