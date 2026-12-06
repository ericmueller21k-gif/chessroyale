import { TOWER_SHOP, BATTLE_TOWER } from "./settings.ts";
import { mulberry32, shuffle } from "./rng.ts";

/**
 * The Battle Tower's Tickets and the seal's shop (Eric, Dec 5; docs/decisions/2026-12-05-tower-tickets.md): the rules, pure, so the
 * server's pay and buy and the app's card agree. The numbers are TOWER_SHOP's (settings.ts). The server keeps the counts (server
 * tower-shop.ts): your tickets, the items you carry, and how many floors you've cleared since the shop began (its `roll`).
 */

/** An item of the seal's shop: TOWER_SHOP.items' ids. */
export type TowerItemId = keyof typeof TOWER_SHOP.items;
export interface TowerItemDef {
  readonly name: string;
  readonly line: string;
  readonly price: number;
  readonly unlockAfter: number;
  readonly ready: boolean;
  readonly perClimb?: number;
}
/** Every item, cheapest first (ties by id): the order the card lists them in. */
export const TOWER_ITEM_IDS: readonly TowerItemId[] = (Object.keys(TOWER_SHOP.items) as TowerItemId[]).sort(
  (a, b) => TOWER_SHOP.items[a].price - TOWER_SHOP.items[b].price || a.localeCompare(b),
);
/** Ids in a fixed order (by id) for the counter's shuffle, so tuning a price never re-deals anyone's counter (the review of #1276, nit 1). */
const byId = (ids: readonly TowerItemId[]): TowerItemId[] => [...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
export const isTowerItem = (v: unknown): v is TowerItemId => typeof v === "string" && Object.hasOwn(TOWER_SHOP.items, v);
export const towerItem = (id: TowerItemId): TowerItemDef => TOWER_SHOP.items[id];

/**
 * The tickets a floor WON pays (Eric, Dec 5: "more on higher floors"): TOWER_SHOP.tickets.base, plus `step` for every `every` floors
 * after the first `every` (floor 1 to 10: 3; 11 to 20: 4; ...). At least 1 for any floor; a floor outside 1 to BATTLE_TOWER.floors pays 0.
 */
export function floorTickets(floor: number): number {
  if (!Number.isInteger(floor) || floor < 1 || floor > BATTLE_TOWER.floors) return 0;
  const t = TOWER_SHOP.tickets;
  return Math.max(1, t.base + Math.floor((floor - 1) / t.every) * t.step);
}

/** A key's 32-bit FNV-1a hash (the shop's seed: the account's ledger id and its roll). */
function hash(key: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

/**
 * The items on the seal's counter (Eric, Dec 5: "maybe a rotating shop"; "some visits have nothing good"): TOWER_SHOP.show of the pool,
 * drawn by `seed` (the server's: the account's ledger id, random and private, so nobody can work out anyone's counter ahead) and `roll`
 * (the floors cleared since the shop began, server tower-shop.ts), so the same three until your next floor cleared, whatever you reload.
 * Shuffled from the ids in a fixed order (byId), listed cheapest first. The same seed and roll always give the same items.
 */
export function shopStock(seed: string, roll: number, ids: readonly TowerItemId[] = TOWER_ITEM_IDS): TowerItemId[] {
  const picked = new Set(shuffle(mulberry32(hash(`tower-shop:${seed}:${roll}`)), byId(ids)).slice(0, Math.min(TOWER_SHOP.show, ids.length)));
  return TOWER_ITEM_IDS.filter((id) => picked.has(id));
}

/**
 * Where an item on the counter stands for you, the first that applies: `soon` (its effect isn't built: "Coming soon"), `locked` (your
 * best floor is under its `unlockAfter`: "Unlocks after floor N"), `carrying` (you carry as many items as you may already: TOWER_SHOP.carry),
 * `short` (not enough tickets), else `buy`. Only `buy` can be bought; the server checks the same (server tower-shop.ts buyTowerItem).
 */
export type TowerItemState = "soon" | "locked" | "carrying" | "short" | "buy";
export interface ShopFacts {
  tickets: number;
  /** Your best floor, solo or squad (towerBests: the higher). */
  best: number;
  /** How many items you carry now. */
  held: number;
}
export function itemState(def: TowerItemDef, f: ShopFacts): TowerItemState {
  if (!def.ready) return "soon";
  if (f.best < def.unlockAfter) return "locked";
  if (f.held >= TOWER_SHOP.carry) return "carrying";
  if (f.tickets < def.price) return "short";
  return "buy";
}

/** An item on the card: its id, name, line, price and state (itemState), and for `locked` the floor it unlocks after. */
export interface ShopItemView {
  id: TowerItemId;
  name: string;
  line: string;
  price: number;
  state: TowerItemState;
  unlockAfter: number;
}
export const shopItems = (stock: readonly TowerItemId[], f: ShopFacts, defs: (id: TowerItemId) => TowerItemDef = towerItem): ShopItemView[] =>
  stock.map((id) => {
    const d = defs(id);
    return { id, name: d.name, line: d.line, price: d.price, state: itemState(d, f), unlockAfter: d.unlockAfter };
  });

/** What a greyed item's button says (nothing hidden: Eric's rule), or null for one you can buy. */
export function itemNote(i: Pick<ShopItemView, "state" | "unlockAfter">): string | null {
  switch (i.state) {
    case "soon":
      return "Coming soon";
    case "locked":
      return `Unlocks after floor ${i.unlockAfter}`;
    case "carrying":
      return "You're carrying an item";
    case "short":
      return "Not enough tickets";
    default:
      return null;
  }
}

/** "1 ticket", "23 tickets". */
export const ticketsWords = (n: number): string => `${n} ${n === 1 ? "ticket" : "tickets"}`;

// ---------------- The piece items (step 2, Dec 5: chess tower-items.ts lands them) ----------------

/** The piece items and the piece each puts on the board (Eric: "our engine picks where a piece lands"). */
export const PIECE_ITEMS = { "extra-pawn": "p", "reinforcement-bishop": "b", "comeback-knight": "n" } as const satisfies Partial<Record<TowerItemId, "p" | "b" | "n">>;
export type PieceItemId = keyof typeof PIECE_ITEMS;
export const isPieceItem = (v: unknown): v is PieceItemId => typeof v === "string" && Object.hasOwn(PIECE_ITEMS, v);

/**
 * What the match's top bar says of a piece item that hasn't landed yet (greyed, nothing hidden: Eric's rule): what it waits for now, one
 * condition at a time (the review of #1283). The Bishop and the Knight wait for the move they can land on first ("Wait: move 11": their
 * rule holds once `crowdMoves`, your moves made, reaches bishopAfter, so they land as your next move begins; the delta review of #1283),
 * then for you to be down in material ("Wait: 2 pawns down"); the Extra Pawn for a pawn lost. Its numbers are TOWER_SHOP.pieces'.
 */
export function pieceItemWait(id: PieceItemId, crowdMoves: number): string {
  const s = TOWER_SHOP.pieces;
  const down = (n: number) => (n === 1 ? "Wait: a pawn down" : `Wait: ${n} pawns down`);
  switch (id) {
    case "extra-pawn":
      return "Wait: a pawn lost";
    case "reinforcement-bishop":
      return crowdMoves < s.bishopAfter ? `Wait: move ${s.bishopAfter + 1}` : down(s.bishopBehind);
    case "comeback-knight":
      return crowdMoves < s.knightAfter ? `Wait: move ${s.knightAfter + 1}` : down(s.knightBehind);
  }
}

