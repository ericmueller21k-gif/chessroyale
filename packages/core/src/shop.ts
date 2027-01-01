/**
 * The shop: cosmetic items players can get and equip. Shared by the app (to show
 * and use them) and the server (to sell and equip them). Nothing here changes
 * how a match is played or scored.
 *
 * Each category fills one slot: you own any number of its items and equip one.
 * Every category has a free default that everyone owns.
 */

import { BOARD_SKINS, boardItemId, boardPrice, type BoardPicks } from "./boards.ts";
import { CHAT_PACKS, chatPackItem, type ChatPicks } from "./chat.ts";
import { adminFirst } from "./boss.ts";
import { BOSS_CRATES, CRATES, MYTHIC_CRATE, bossCrateDef, crateDef, itemChance, liveStrip, presentChance, type BossCrateDef, type CrateDef } from "./crates.ts";
import { championPrice, type ChampionsState } from "./champions.ts";
import type { Rng } from "./rng.ts";
import { PAYMENTS, QUICK_CHAT, SHOP, TRACKERS } from "./settings.ts";

/** "board": the board keeper's boards in the town shop (Dec 12, boards.ts), sold only there; one on your board or none (`ShopState.board`). */
export type ShopSlot = "king" | "chat" | "board";
/** The slots you equip one item in, each with a starter (chat packs aren't equipped: you use every one you own; boards: `ShopState.board`). */
export type EquipSlot = Exclude<ShopSlot, "chat" | "board">;

export interface ShopCategory {
  slot: ShopSlot;
  name: string;
  blurb: string;
  /** Nothing to equip: everything you own in it is yours to use (quick chat packs). */
  ownOnly?: boolean;
}

export const SHOP_CATEGORIES: readonly ShopCategory[] = [
  { slot: "king", name: "God King effects", blurb: "The color of his lightning, beam and halo when he answers your call." },
  {
    slot: "chat",
    name: "Chat packs",
    blurb: `More lines and emoji for quick chat in online matches. Choose the ${QUICK_CHAT.maxLines} lines and ${QUICK_CHAT.maxEmoji} emoji you see in your games in your profile, under Quick chat and emoji.`,
    ownOnly: true,
  },
];

export interface ShopItem {
  id: string;
  slot: ShopSlot;
  name: string;
  description: string;
  /** In coins. While SHOP_FREE is on, everything is free anyway. */
  price: number;
  /** Everyone owns it from the start (one per slot, equipped until you choose another). */
  starter?: boolean;
  /** How it looks, for the app: colors for King effects, a chat pack's id. */
  look: Record<string, string>;
}

export const SHOP_ITEMS: readonly ShopItem[] = [
  // God King effects: his bolts, beam and glow.
  { id: "king-holy", slot: "king", name: "Holy Light", description: "Gold and white, as the heavens intended.", price: 0, starter: true, look: { bolt: "#fff6c2", glow: "#ffd54a", beam: "#fff3c4" } },
  { id: "king-storm", slot: "king", name: "Stormcaller", description: "Crackling blue lightning.", price: SHOP.godKing["king-storm"] ?? 0, look: { bolt: "#e0f2fe", glow: "#38bdf8", beam: "#bae6fd" } },
  { id: "king-hellfire", slot: "king", name: "Hellfire", description: "He descends wreathed in flame.", price: SHOP.godKing["king-hellfire"] ?? 0, look: { bolt: "#ffedd5", glow: "#f97316", beam: "#fdba74" } },
  { id: "king-void", slot: "king", name: "Voidborn", description: "Purple light from beyond the board.", price: SHOP.godKing["king-void"] ?? 0, look: { bolt: "#f3e8ff", glow: "#a855f7", beam: "#d8b4fe" } },
  { id: "king-emerald", slot: "king", name: "Emerald Oath", description: "Green fire of an ancient order.", price: SHOP.godKing["king-emerald"] ?? 0, look: { bolt: "#dcfce7", glow: "#22c55e", beam: "#bbf7d0" } },
  // (The pawn hats moved into the Beta crate, Oct 11, 2026: drawn and worn like any crate item. Ids like "hat-party"
  // still stored from testing are ignored.)
  // Quick chat packs (core/chat.ts holds their lines; prices are in settings.ts). The free ones everyone has.
  ...CHAT_PACKS.map((p) => ({
    id: chatPackItem(p.id),
    slot: "chat" as const,
    name: p.name,
    description: p.blurb,
    price: p.free ? 0 : (QUICK_CHAT.packPrices[p.id] ?? 0),
    ...(p.free ? { starter: true } : {}),
    look: { pack: p.id },
  })),
  // The board keeper's boards (Dec 12, boards.ts): their colors only. Not in a Shop tab category: sold in the town shop's room.
  ...BOARD_SKINS.map((b) => ({
    id: boardItemId(b.id),
    slot: "board" as const,
    name: b.name,
    description: b.rank ? `${b.rank}'s colors.` : `${b.name} colors.`,
    price: boardPrice(b),
    look: { light: b.light, dark: b.dark },
  })),
];

/** While testing: every catalog item above (God King effects, chat packs) costs nothing. Never a crate key (keyPrice). */
export const SHOP_FREE = false;

/**
 * God King effects: bought in the shop, worn from the locker, with the crate items (Eric, Oct 8, 2026: one place to
 * wear things). The pawn hats that used to be here are crate items now (Beta Crate, Oct 11, 2026).
 */
export const LOCKER_SLOTS: readonly EquipSlot[] = ["king"];
export const wornFromLocker = (item: ShopItem) => (LOCKER_SLOTS as readonly ShopSlot[]).includes(item.slot);

export function shopItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((i) => i.id === id);
}

/** The item everyone starts with in a slot. */
export function starterItem(slot: ShopSlot): ShopItem {
  return SHOP_ITEMS.find((i) => i.slot === slot && i.starter)!;
}

/** What a player has: coins, items owned (starters included) and what's equipped in each slot. */
export interface ShopState {
  coins: number;
  owned: string[];
  equipped: Record<EquipSlot, string>;
  /** Quick chat: the lines and emoji they picked to see in their games (the defaults until they choose). */
  chat: ChatPicks;
  /**
   * The board on your boards: a board keeper's (its item id, "board-walnut"), or a crate board (Dec 19: the id of its copy in your locker),
   * or null: the free colors this device picked (the locker's Boards tab). White's since Dec 30, for an app from before `boards`.
   */
  board: string | null;
  /** The board you play on as White and as Black (Dec 30; boards.ts BoardPicks). Missing from a server before it: `board` for both. */
  boards?: BoardPicks;
  /** Your champions in their colors, and the one you wear (Dec 21; champions.ts). Missing from a server before it. */
  champions?: ChampionsState;
  /** An admin's: the items in `owned` that are admin copies (admin-copies.ts; never stored). */
  admin?: string[];
}

/** The look of what's equipped in a slot (the starter if nothing valid is). */
export function equippedLook(state: Pick<ShopState, "equipped"> | null | undefined, slot: EquipSlot): Record<string, string> {
  const item = shopItem(state?.equipped?.[slot] ?? "");
  return (item && item.slot === slot ? item : starterItem(slot)).look;
}

/**
 * A shop price after the discount (`SHOP.discount`, 0.5 = 50% off): whole coins, rounded to the nearest (half up), never below 0.
 * The Shop tab shows the full price struck through beside it whenever the discount is on.
 */
export const shopPrice = (full: number, discount: number = SHOP.discount): number =>
  Math.max(0, Math.round(full * (1 - Math.min(1, Math.max(0, discount)))));

/**
 * A crate key's price in coins (Dec 3, the economy review's first change; docs/decisions/2026-12-03-keys-for-coins.md): the Shop's
 * Crate Key card shows it, the server charges it (accounts.ts buyKey) and the Handbook says it. `SHOP_FREE` doesn't apply: a key always
 * costs its coins.
 */
export const keyPrice = (): number => offerPrice("key");

/** What the Shop page sells, by its price's id (SHOP.prices): the Crate Key, the crate cards and the Crate + Key Bundle. */
export type ShopOffer = keyof typeof SHOP.prices;
/** The offers that sell crates (Dec 13): the crate cards and the bundle. (The key is keyPrice's and buyKey's.) */
export type CrateOffer = Exclude<ShopOffer, "key">;
/** Whether `x` names a crate offer (a request's `offer`). */
export const isCrateOffer = (x: unknown): x is CrateOffer => typeof x === "string" && x !== "key" && Object.hasOwn(SHOP.prices, x);

/**
 * An offer's price in coins (Dec 13; docs/decisions/2026-12-13-crates-for-coins.md): the one price function the Shop's cards show, the
 * server charges and the Handbook says (the key's is keyPrice). `SHOP_FREE` doesn't apply: an offer always costs its coins.
 */
export const offerPrice = (offer: ShopOffer): number => shopPrice(SHOP.prices[offer]);

/** The series crate a crate card sells (SHOP.cardCrates: a CRATES id), or undefined: none yet (the HunChess card). */
export const cardCrate = (offer: ShopOffer): string | undefined => {
  const id = (SHOP.cardCrates as Readonly<Partial<Record<string, string>>>)[offer];
  return id && crateDef(id) ? id : undefined;
};

/** The crates the bundle draws besides the Mythic Crate: the series crates the cards sell, in the cards' order, each equally likely. */
export const bundleCrates = (): string[] => [...new Set(Object.keys(SHOP.prices).map((o) => cardCrate(o as ShopOffer)).filter((id): id is string => !!id))];

/**
 * The Boss Crate card's crates (Dec 13): every boss's crate, each equally likely, but the crate of a boss still in the game for admins first
 * (BOSS_ADMIN_FIRST) only for an admin, as the bonus crate's pool (bonus-crate.ts bonusPool).
 */
export const shopBossCrates = (admin = false): BossCrateDef[] => BOSS_CRATES.filter((c) => admin || !adminFirst({ id: c.boss }));

/** Whether the Shop sells an offer for coins today: the key, the Boss Crate, a card with a crate to sell, and the bundle. */
export const offerOnSale = (offer: ShopOffer): boolean =>
  offer === "key" || (offer === "boss" ? shopBossCrates().length > 0 : offer === "bundle" ? bundleCrates().length > 0 : !!cardCrate(offer));

const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))]!;

/** Rolls the Boss Crate card's crate: one of shopBossCrates, each equally likely (one draw of `rng`, the server's). Its id ("boss-tiger"). */
export const rollShopBoss = (rng: Rng, admin = false): string => pick(rng, shopBossCrates(admin)).id;

/**
 * Rolls the bundle's crates (Dec 13), with the server's randomness: SHOP.bundle.crates of them, each a Mythic Crate with
 * SHOP.bundleMythicChance, otherwise one of bundleCrates, each equally likely. Their ids, in the order rolled.
 */
export function rollBundle(rng: Rng): string[] {
  const rest = bundleCrates();
  return Array.from({ length: SHOP.bundle.crates }, () => (rng() < SHOP.bundleMythicChance || !rest.length ? MYTHIC_CRATE.id : pick(rng, rest)));
}

/** A crate's name as the Shop says it, without its series: "Winter Crate", "Mythic Crate", "Babur's Boss Crate". */
export const crateName = (id: string): string => (crateDef(id) ?? bossCrateDef(id))?.name.split(" · ")[0] ?? id;

/** A chance as a percentage, to one decimal place at most ("5%", "47.5%"). */
const pct = (x: number): string => `${Math.round(x * 1000) / 10}%`;

/** Crates by name in one phrase, "Crate" said once: "Winter, Beta or Spring Crate". */
export function crateList(ids: readonly string[]): string {
  const names = ids.map((id) => crateName(id).replace(/ Crate$/, ""));
  return `${names.length > 1 ? `${names.slice(0, -1).join(", ")} or ` : ""}${names.at(-1)} Crate`;
}

/**
 * What a crate offer gives and its odds, in plain words (Dec 13): its buy pop-up shows it under the question, and the Handbook says
 * the same. The Boss Crate's count is the player's own pool (`admin`: an admin's has the crates of bosses in for admins first too).
 */
export function offerLine(offer: CrateOffer, admin = false): string {
  if (offer === "boss") return `It's one of ${shopBossCrates(admin).length} bosses' crates, each equally likely, and opens without a key.`;
  if (offer !== "bundle") return "It opens with a crate key.";
  const rest = bundleCrates();
  const others = rest.length ? `a ${crateList(rest)}${rest.length > 1 ? ", each equally likely" : ""}` : "";
  return `You get ${SHOP.bundle.keys} crate keys and ${SHOP.bundle.crates} crates. Each crate has a ${pct(SHOP.bundleMythicChance)} chance of being a Mythic Crate. Otherwise it's ${others}.`;
}

/**
 * What a crate offer can turn out to be, each crate with its share (they add up to 1): a card's own crate, the Boss Crate's bosses (a
 * player's own pool, as offerLine), and one of the bundle's crates.
 */
export function offerCrates(offer: CrateOffer, admin = false): { crate: CrateDef; share: number }[] {
  const evenly = (list: readonly CrateDef[], of = 1) => list.map((crate) => ({ crate, share: of / list.length }));
  const cards = bundleCrates().map((id) => crateDef(id)!);
  if (offer === "boss") return evenly(shopBossCrates(admin));
  if (offer === "bundle") return [{ crate: MYTHIC_CRATE, share: SHOP.bundleMythicChance }, ...evenly(cards, 1 - SHOP.bundleMythicChance)];
  return evenly(cards.filter((c) => c.id === cardCrate(offer)));
}

/** A buy's odds, out of 1: every tier's chance (a strip's tile: "common" … "fischer", "rider"), and the rarest item's, with how many are that rare. */
export interface OfferOdds {
  tiers: { tier: string; chance: number }[];
  rarest: { chance: number; items: number };
}

/** The odds of each crate you open from an offer (Dec 23): its buy pop-up shows them, and the Handbook has the same crates' tables. */
export function offerOdds(offer: CrateOffer, admin = false): OfferOdds {
  const crates = offerCrates(offer, admin);
  const over = (f: (c: CrateDef) => number) => crates.reduce((sum, { crate, share }) => sum + share * f(crate), 0);
  // (Commonest box first, as the strips have them, whichever crate comes first in the list.)
  const order = [...new Set([...CRATES, ...BOSS_CRATES].flatMap((c) => c.strip.map((x) => x.tier as string)))];
  const items = [...new Set(crates.flatMap(({ crate }) => [...crate.items, ...(crate.riders ?? [])]))].map((id) => over((c) => itemChance(c, id))).filter((x) => x > 0);
  const least = Math.min(...items);
  return {
    tiers: order.map((tier) => ({ tier, chance: over((c) => presentChance(c, tier)) })).filter((t) => t.chance > 0),
    rarest: { chance: least, items: items.filter((x) => x - least < 1e-9).length },
  };
}

/** The odds of each crate a crate key can open, as they're sold: the Crate Key's pop-up shows them (the player picks the crate). */
export const keyOdds = (): OfferOdds[] => (Object.keys(SHOP.prices) as ShopOffer[]).filter((o): o is CrateOffer => !!cardCrate(o)).map((o) => offerOdds(o));

/** What opening a crate costs in all, its key included: the least and the most of the series crates on sale (one card's with `offer`). */
export function crateAndKey(offer?: CrateOffer, priceOf: (o: ShopOffer) => number = offerPrice): { low: number; high: number } {
  const all = (offer ? [offer] : (Object.keys(SHOP.prices) as ShopOffer[]).filter((o) => cardCrate(o))).map((o) => priceOf(o) + priceOf("key"));
  return { low: Math.min(...all), high: Math.max(...all) };
}

/** How many crates a number of coins opens, each bought with its key, at the lowest price on sale (the coin packs say it, Dec 23). */
export const cratesFor = (coins: number, priceOf: (o: ShopOffer) => number = offerPrice): number => Math.floor(coins / crateAndKey(undefined, priceOf).low);

/** Something sold for coins: a Shop offer, a random champion, a Forge, or an item of SHOP_ITEMS. */
export type PriceId = ShopOffer | "champion" | "forge" | `item:${string}`;
/**
 * Every price in coins now (Dec 24). A buy refused for its price carries them all, so a page left open over a sale's start or end shows
 * every price right at once: a crate with its key adds two of them up. (An item is free while SHOP_FREE is on; a board never is.)
 */
export const shopPrices = (): Record<PriceId, number> => ({
  ...(Object.fromEntries((Object.keys(SHOP.prices) as ShopOffer[]).map((o) => [o, offerPrice(o)])) as Record<ShopOffer, number>),
  champion: championPrice(),
  forge: TRACKERS.forgePrice,
  ...Object.fromEntries(SHOP_ITEMS.map((i) => [`item:${i.id}`, i.slot !== "board" && SHOP_FREE ? 0 : i.price])),
});

/** What it costs, in cents, to buy at least this many coins: coins come only in packs, so the cheapest pack or packs that cover them. */
export function centsForCoins(coins: number, packs: readonly { coins: number; cents: number }[] = PAYMENTS.packs): number {
  const least = [0];
  for (let n = 1; n <= coins; n++) least[n] = Math.min(...packs.map((p) => p.cents + least[Math.max(0, n - p.coins)]!));
  return least[Math.max(0, coins)]!;
}

/** The line when a buy is short of coins: "You need 100 coins. You have 40." */
export const shortOfCoins = (price: number, have: number): string =>
  `You need ${price.toLocaleString("en-US")} coins. You have ${have.toLocaleString("en-US")}.`;

/**
 * The refusal of a buy whose page showed another price than the server's (Dec 22): a page left open over a price change is never charged a
 * price it didn't show. It names the price now, and the app shows that one from then on, and the others that came with it (shopPrices;
 * account.ts priceNow).
 */
export const priceMoved = (price: number): string => `The price is ${price.toLocaleString("en-US")} coins now. You weren't charged.`;

/** The refusal of a buy that says no price at all (Dec 23): from a page opened before every buy sent the one it shows. */
export const PAGE_TOO_OLD = "This page is out of date, so you weren't charged. Reload it, then buy again.";

/** The discount's ribbon ("50% OFF"), or null with no discount (no ribbons then). */
export const discountLabel = (discount: number = SHOP.discount): string | null =>
  discount > 0 ? `${Math.round(Math.min(1, discount) * 100)}% OFF` : null;
