/** What a thing is called in the Control Room (Dec 31): one place for the confirm screen, the log and a player's story. */
import { championOfAsset, CHROMAS, crateName, itemColorName, itemDef, itemName, purity, shopItem, towerItem, isTowerItem, BOSS_ROSTER } from "@chessroyale/core";
import { championName, shopName } from "./control-catalog.ts";
import { BONUS_PREFIX, GIFT_PREFIX, crateOfAsset, type AssetKind } from "./ledger.ts";

export const num = (n: number) => n.toLocaleString("en-US");
export const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;

/** A copy: "Red Santa Hat", "Red and Emerald Present", "HunChess Moon's Ride" (drawn in its own colors, whatever it's stored with). */
export function copyName(it: { def: string; color: string; color2?: string | null; seed: number }): string {
  const def = itemDef(it.def);
  if (!def || def.hunchess) return itemName(it);
  return `${[it.color, ...(def.colors === 2 && it.color2 ? [it.color2] : [])].map(itemColorName).join(" and ")} ${itemName(it)}`;
}
/** And its purity: "Red Santa Hat (92.5% purity)". */
export const copyWords = (it: { def: string; color: string; color2?: string | null; seed: number; blemish: number }): string => `${copyName(it)} (${purity(it.blemish)}% purity)`;

export const chromaName = (id: string) => CHROMAS.find((c) => c.id === id)?.name ?? id;
const bossName = (id: string) => BOSS_ROSTER.find((b) => b.id === id)?.name ?? id;
const crates = (n: number, stored: string) => {
  const name = crateName(crateOfAsset(stored));
  const mark = stored.startsWith(GIFT_PREFIX) ? " (given, its items can't be traded)" : stored.startsWith(BONUS_PREFIX) ? " (bonus)" : "";
  return `${num(n)} ${n === 1 ? name : name.replace(/Crate\b/, "Crates")}${mark}`;
};

/** An amount of something in the ledger, as a person would say it. Null: an amount only the books need (a purchase's unspent coins). */
export function assetWords(kind: AssetKind, asset: string, n: number): string | null {
  switch (kind) {
    case "coins":
      return plural(n, "coin");
    case "crates":
      return plural(n, "crate");
    case "keys":
      return plural(n, "crate key");
    case "xp":
      return `${num(n)} XP`;
    case "token":
      return `${num(n)} ${bossName(asset)} ${n === 1 ? "token" : "tokens"}`;
    case "shop": {
      const item = shopItem(asset);
      return item ? shopName(item) : asset;
    }
    case "item":
      return "an item";
    case "boss_crate":
    case "series_crate":
      return crates(n, asset);
    case "welcome":
      return n === 1 ? "1 Welcome Crate" : `${num(n)} Welcome Crates`;
    case "boss_pick":
      return plural(n, "boss crate to pick", "boss crates to pick");
    case "boost_crate":
      return plural(n, "Coin Boost Crate");
    case "boost_min":
      return plural(n, "boost minute");
    case "crate_bonus":
      return plural(n, "Crate Bonus level");
    case "event_chest":
      return plural(n, "Weekly Cup chest");
    case "tickets":
      return plural(n, "tower ticket");
    case "tower_item":
      return `${num(n)} ${isTowerItem(asset) ? towerItem(asset).name : asset}`;
    case "forge":
      return plural(n, "Forge");
    case "forge_crate":
      return plural(n, "Forge Crate");
    case "champion": {
      const c = championOfAsset(asset);
      return c ? `${chromaName(c.chroma)} ${championName(c.champion)} champion` : asset;
    }
    case "champion_capsule":
      return plural(n, "Champion Capsule");
    case "purchase":
      return null;
  }
}
