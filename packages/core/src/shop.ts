/**
 * The shop: cosmetic items players can get and equip. Shared by the app (to show
 * and use them) and the server (to sell and equip them). Nothing here changes
 * how a match is played or scored.
 *
 * Each category fills one slot: you own any number of its items and equip one.
 * Every category has a free default that everyone owns.
 */

import { BOARD_SKINS, boardItemId, boardPrice } from "./boards.ts";
import { CHAT_PACKS, chatPackItem, type ChatPicks } from "./chat.ts";
import { QUICK_CHAT, SHOP } from "./settings.ts";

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
export const SHOP_FREE = true;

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
  /** The board keeper's board on your boards (its item id, "board-walnut"), or null: the free colors this device picked (Settings). */
  board: string | null;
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
export const keyPrice = (): number => shopPrice(SHOP.prices.key);

/** The line when a buy is short of coins: "You need 100 coins. You have 40." */
export const shortOfCoins = (price: number, have: number): string =>
  `You need ${price.toLocaleString("en-US")} coins. You have ${have.toLocaleString("en-US")}.`;

/** The discount's ribbon ("50% OFF"), or null with no discount (no ribbons then). */
export const discountLabel = (discount: number = SHOP.discount): string | null =>
  discount > 0 ? `${Math.round(Math.min(1, discount) * 100)}% OFF` : null;
