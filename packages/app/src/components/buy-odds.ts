import { CHROMAS, CRATE_BONUS, ETCH_TIERS, FISCHER, MYTHIC_CRATE, PAYMENTS, RIDER, TRACKERS, championOdds, championPool, bundleCrates, centsForCoins, crateAndKey, etchingChance, keyOdds, offerOdds, presentChance, tierEtchings, tierInfo, type ChampionCopy, type CrateOffer, type ItemTier, type OfferOdds, type ShopOffer } from "@chessroyale/core";
import { inEnglish, num, t, type Key } from "../i18n/index.ts";
import { colorKey, oneOfCrates, percent, usd } from "../i18n/shop-parts.tsx";

/**
 * What a buy pop-up says about something random (Dec 23; docs/areas/shop.md, "A buy's odds"): its odds by rarity, the rarest item's chance,
 * and the full cost where the price isn't all of it. Every number is core's own, the ones the rolls and the Handbook use. BuyOdds.tsx draws it.
 */

/** One gem of the row: a rarity (or a champion's color), its color or two, and its chance out of 1. */
export interface OddsGem {
  name: string;
  /** Its name in English, whose width its place in the row keeps (buy-odds.css). */
  en: string;
  color: string;
  color2?: string;
  chance: number;
}
const named = (key: Key) => ({ name: t(key), en: inEnglish(key) });
/** A small row under the gems: `coins`, a price with the coin before it. */
export interface OddsRow {
  name: string;
  value: string;
  coins?: true;
}

/**
 * A chance here, short enough to sit beside its neighbors: one place from 1% up ("40%", "28.3%"), two under it ("0.13%"), and never "0%"
 * for something that can happen. The Handbook has it exact.
 */
export const chance = (x: number): string => {
  if (x > 0 && x < 0.00005) return t("crates.oddsUnder", { chance: percent(0.01) });
  const places = x < 0.01 ? 100 : 10;
  return percent(Math.round(Number((x * 100 * places).toFixed(6))) / places);
};
const range = (low: string, high: string): string => (low === high ? low : t("crates.oddsRange", { low, high }));

/** What the coins for a price cost to buy ("$1.99"): the cheapest pack or packs that cover it. */
export function inDollars(low: number, high = low): string {
  return range(usd(centsForCoins(low)), usd(centsForCoins(high)));
}

/** The dollars' row, for the full cost in coins: only while coins are sold for money. */
const dollarsRow = (sold: boolean, low: number, high = low): OddsRow[] => (sold ? [{ name: t("crates.oddsDollars"), value: inDollars(low, high) }] : []);

/** What the gems are the odds of, where the buy's own name doesn't say it: the bundle's crates one by one, and the crates a key opens. */
function oddsLabel(offer: ShopOffer): string | undefined {
  if (offer === "bundle") return t("crates.oddsEach");
  return offer === "key" ? t("crates.oddsIn", { crates: oneOfCrates(bundleCrates()) }) : undefined;
}

/** A crate strip's tile as a gem, in the colors of the crate's own page. */
const tierGem = ({ tier, chance }: OfferOdds["tiers"][number]): OddsGem =>
  tier === FISCHER ? { ...named("crates.transcendent"), color: tierInfo("legendary").color, chance } : tier === RIDER ? { ...named("crates.rider"), color: tierInfo("mythic").color, chance } : { ...named(`locker.tier.${tier as ItemTier}`), color: tierInfo(tier as ItemTier).color, chance };

/** `priceOf`: the prices the page shows (account.ts priceNow). `sold`: whether coins are sold for money. */
export function crateFacts(offer: ShopOffer, priceOf: (o: ShopOffer) => number, sold: boolean = PAYMENTS.live, admin = false): { label?: string; gems: OddsGem[]; rows: OddsRow[] } {
  const all = offer === "key" ? keyOdds() : [offerOdds(offer, admin)];
  const rare = all.map((o) => o.rarest.chance);
  const one = all.length === 1 && all[0]!.rarest.items === 1;
  const rows: OddsRow[] = [{ name: t(one ? "crates.oddsRarestOne" : "crates.oddsRarest"), value: all.length === 1 && !one ? t("crates.oddsOfEach", { chance: chance(rare[0]!) }) : range(chance(Math.min(...rare)), chance(Math.max(...rare))) }];
  // (Every opening of a series or boss crate rolls it: core's bonusOddsLine, the crate pages' and the Handbook's words.)
  if (CRATE_BONUS.chance > 0) rows.push({ name: t("crates.oddsBonus"), value: chance(CRATE_BONUS.chance) });
  if (offer === "boss" || offer === "bundle") rows.push(...dollarsRow(sold, priceOf(offer)));
  else {
    const { low, high } = crateAndKey(offer === "key" ? undefined : offer, priceOf);
    if (offer === "key" && presentChance(MYTHIC_CRATE, FISCHER) === 1) rows.push({ name: t("crates.oddsMythic", { crate: MYTHIC_CRATE.name }), value: t("crates.oddsAlways") });
    rows.push({ name: t("crates.oddsWithKey"), value: range(num(low), num(high)), coins: true }, ...dollarsRow(sold, low, high));
  }
  return { label: oddsLabel(offer), gems: all[0]!.tiers.map(tierGem), rows };
}

/** A random champion's: the colors by chance, each champion's, and the rarest champion and color together. Yours now (`owned`). */
export function championFacts(owned: readonly ChampionCopy[], roll: readonly string[], price: number, sold: boolean = PAYMENTS.live): { gems: OddsGem[]; rows: OddsRow[] } {
  const odds = championOdds(owned, roll);
  const pool = championPool(owned, roll);
  const total = pool.reduce((s, p) => s + p.weight, 0);
  const each = odds.champions.map((c) => c.chance).filter((c) => c > 0);
  return {
    // (Always in this order, most common first: a color you have all of says 0% in its place.)
    gems: [...CHROMAS]
      .sort((a, b) => b.weight - a.weight)
      .map(({ id, hex, hex2 }) => ({ ...named(colorKey(id)), color: hex, ...(hex2 ? { color2: hex2 } : {}), chance: odds.chromas.find((c) => c.id === id)!.chance })),
    rows: pool.length
      ? [
          { name: t("crates.oddsChampion"), value: range(chance(Math.min(...each)), chance(Math.max(...each))) },
          { name: t("crates.oddsPair"), value: chance(Math.min(...pool.map((p) => p.weight)) / total) },
          ...dollarsRow(sold, price),
        ]
      : [],
  };
}

/** The Forge's rows, under its own list of tiers. */
export const forgeRows = (price: number = TRACKERS.forgePrice, sold: boolean = PAYMENTS.live): OddsRow[] => {
  const rare = Math.min(...ETCH_TIERS.flatMap((t) => tierEtchings(t).map((e) => etchingChance(e.id))));
  return [{ name: t("crates.oddsEtchings"), value: t("crates.oddsOfEach", { chance: chance(rare) }) }, ...dollarsRow(sold, price)];
};
