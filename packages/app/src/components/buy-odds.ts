import { CHROMAS, ETCH_TIERS, FISCHER, PAYMENTS, RIDER, TRACKERS, championOdds, championPool, coinsInCents, crateAndKey, etchingChance, keyOdds, offerOdds, tierEtchings, tierInfo, type ChampionCopy, type CrateOffer, type ItemTier, type OfferOdds, type ShopOffer } from "@chessroyale/core";

/**
 * What a buy pop-up says about something random (Dec 23; docs/areas/shop.md, "A buy's odds"): its odds by rarity, the rarest item's chance,
 * and the full cost where the price isn't all of it. Every number is core's own, the ones the rolls and the Handbook use. BuyOdds.tsx draws it.
 */

/** One gem of the row: a rarity (or a champion's color), its color or two, and its chance out of 1. */
export interface OddsGem {
  name: string;
  color: string;
  color2?: string;
  chance: number;
}
/** A small row under the gems: `coins`, a price with the coin before it. */
export interface OddsRow {
  name: string;
  value: string;
  coins?: true;
  /** The same in dollars, beside it. */
  dollars?: string;
}

/** A chance here, short enough to sit beside its neighbors: one place from 1% up ("40%", "28.3%"), two under it ("0.13%"). The Handbook has it exact. */
export const chance = (x: number): string => {
  const places = x < 0.01 ? 100 : 10;
  return `${Math.round(Number((x * 100 * places).toFixed(6))) / places}%`;
};
const range = (low: string, high: string): string => (low === high ? low : `${low} to ${high}`);
const num = (n: number): string => n.toLocaleString("en-US");

/** What a price in coins comes to in dollars, by the coin packs ("$1.34 to $1.74"). */
export function inDollars(low: number, high = low): string {
  const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  return range(usd(coinsInCents(low).low), usd(coinsInCents(high).high));
}

/** The dollars' own row, for a price that is the full cost: only while coins are sold for money. */
const dollarsRow = (price: number, sold: boolean): OddsRow[] => (sold ? [{ name: "In dollars", value: inDollars(price) }] : []);

/** A crate strip's tile as a gem, in the colors of the crate's own page. */
const tierGem = ({ tier, chance }: OfferOdds["tiers"][number]): OddsGem =>
  tier === FISCHER ? { name: "Transcendent", color: tierInfo("legendary").color, chance } : tier === RIDER ? { name: "Rider", color: tierInfo("mythic").color, chance } : { name: tierInfo(tier as ItemTier).name, color: tierInfo(tier as ItemTier).color, chance };

/** `priceOf`: the prices the page shows (account.ts priceNow). `sold`: whether coins are sold for money. */
export function crateFacts(offer: ShopOffer, priceOf: (o: ShopOffer) => number, sold: boolean = PAYMENTS.live, admin = false): { gems: OddsGem[]; rows: OddsRow[] } {
  const all = offer === "key" ? keyOdds() : [offerOdds(offer, admin)];
  const rare = all.map((o) => o.rarest.chance);
  const one = all.length === 1 && all[0]!.rarest.items === 1;
  const each = all.length === 1 && !one ? " each" : "";
  const rows: OddsRow[] = [{ name: one ? "Rarest item" : "Rarest items", value: `${range(chance(Math.min(...rare)), chance(Math.max(...rare)))}${each}` }];
  if (offer === "boss" || offer === "bundle") rows.push(...dollarsRow(priceOf(offer), sold));
  else {
    const { low, high } = crateAndKey(offer === "key" ? undefined : offer, priceOf);
    rows.push({ name: "Crate and its key", value: range(num(low), num(high)), coins: true, ...(sold ? { dollars: inDollars(low, high) } : {}) });
  }
  return { gems: all[0]!.tiers.map(tierGem), rows };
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
      .map(({ id, name, hex, hex2 }) => ({ name, color: hex, ...(hex2 ? { color2: hex2 } : {}), chance: odds.chromas.find((c) => c.id === id)!.chance })),
    rows: pool.length
      ? [
          { name: "Each champion", value: range(chance(Math.min(...each)), chance(Math.max(...each))) },
          { name: "Rarest champion and color", value: chance(Math.min(...pool.map((p) => p.weight)) / total) },
          ...dollarsRow(price, sold),
        ]
      : [],
  };
}

/** The Forge's rows, under its own list of tiers. */
export const forgeRows = (sold: boolean = PAYMENTS.live): OddsRow[] => {
  const rare = Math.min(...ETCH_TIERS.flatMap((t) => tierEtchings(t).map((e) => etchingChance(e.id))));
  return [{ name: "Rarest etchings", value: `${chance(rare)} each` }, ...dollarsRow(TRACKERS.forgePrice, sold)];
};
