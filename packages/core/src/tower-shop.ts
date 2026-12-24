import { TOWER_SHOP, BATTLE_TOWER, BOSS_POWERS } from "./settings.ts";
import { stackRun } from "./stack.ts";
import { mulberry32, shuffle } from "./rng.ts";

/**
 * The Battle Tower's Tickets and the seal's shop (Eric, Dec 5; v2, Dec 7: docs/ideas/tower-shop-v2.md): the rules, pure, so the server's
 * pay, buy and sell and the app's card agree. The numbers are TOWER_SHOP's (settings.ts). The server keeps the counts (server
 * tower-shop.ts): your tickets, the items you hold, the counter's roll (one more each time a floor of yours ends), whether this visit's
 * free refresh is used and the spots bought at this counter (shopShelf). Tickets and items last for one climb (Dec 8).
 */

/** An item of the seal's shop: TOWER_SHOP.items' ids. */
export type TowerItemId = keyof typeof TOWER_SHOP.items;
/** How an item works (TOWER_SHOP's comment): as the floor begins, by itself once its rule holds, from the God King's menu, or as bought. */
export type TowerItemUse = "start" | "lands" | "king" | "bought";
/** An item's tier: the slot's color, and how its weight grows deeper in the tower (TOWER_SHOP.scale). */
export type TowerTier = "common" | "uncommon" | "rare" | "very-rare";
export interface TowerItemDef {
  readonly name: string;
  readonly line: string;
  readonly price: number;
  readonly tier: TowerTier;
  readonly weight: number;
  readonly unlockAfter: number;
  readonly use: TowerItemUse;
  readonly ready: boolean;
  /** At most this many of it held at once (the Crystal Ball's 1). */
  readonly holdMax?: number;
  readonly perClimb?: number;
  /**
   * The share of visits it's on the counter (0 to 1), by its own roll a counter, whatever the floor: never drawn by weight (the Dice
   * Block's third, Eric, Dec 8); left off, the free refresh doesn't bring it either. Its weight only counts when it fills a slot the others
   * can't (a pool of three or fewer). Unset: drawn by weight, as most items are.
   */
  readonly chance?: number;
}
/** Every item, cheapest first (ties by id): the order the card lists them in. */
export const TOWER_ITEM_IDS: readonly TowerItemId[] = (Object.keys(TOWER_SHOP.items) as TowerItemId[]).sort(
  (a, b) => TOWER_SHOP.items[a].price - TOWER_SHOP.items[b].price || a.localeCompare(b),
);
/** Ids in a fixed order (by id) for the counter's draw, so tuning a price never re-deals anyone's counter (the review of #1276, nit 1). */
const byId = (ids: readonly TowerItemId[]): TowerItemId[] => [...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
/** The card's order: cheapest first (TOWER_ITEM_IDS). */
const byPrice = (ids: Iterable<TowerItemId>): TowerItemId[] => {
  const on = new Set(ids);
  return TOWER_ITEM_IDS.filter((id) => on.has(id));
};
export const isTowerItem = (v: unknown): v is TowerItemId => typeof v === "string" && Object.hasOwn(TOWER_SHOP.items, v);
export const towerItem = (id: TowerItemId): TowerItemDef => TOWER_SHOP.items[id] as TowerItemDef;
/** The tickets the seal pays for an item you hold (Dec 6, the director's call: "half what you paid, rounded down"): TOWER_SHOP.sellBack of its price. */
export const sellPrice = (def: Pick<TowerItemDef, "price">): number => Math.floor(def.price * TOWER_SHOP.sellBack);

/**
 * The tickets a floor WON pays (Eric, Dec 7: 30 a floor, up to 40 with best moves): TOWER_SHOP.tickets.base, plus `step` for every
 * `every` floors after the first `every` (step 0 now: 30 on every floor). At least 1 for any floor; a floor outside 1 to
 * BATTLE_TOWER.floors pays 0.
 */
export function floorTickets(floor: number): number {
  if (!Number.isInteger(floor) || floor < 1 || floor > BATTLE_TOWER.floors) return 0;
  const t = TOWER_SHOP.tickets;
  return Math.max(1, t.base + Math.floor((floor - 1) / t.every) * t.step);
}

/**
 * The best-move tickets a floor WON pays on top of floorTickets (v2, Dec 7, phase C): 1 for each best move found on it (chess tower-best.ts),
 * at most TOWER_SHOP.bestMove.perFloor. Anything that isn't a whole number of 1 or more pays 0.
 */
export function bestMoveTickets(found: unknown): number {
  return typeof found === "number" && Number.isInteger(found) && found > 0 ? Math.min(TOWER_SHOP.bestMove.perFloor, found) : 0;
}

/**
 * Boingo's tower on a floor (Eric, Dec 14): the tickets its runs pay, by each run's height (TOWER_SHOP.stackTickets: 1,000 for the top,
 * then 250, 100, 50, 25, and 25 for 3 rows or fewer), at most BOSS_POWERS.boingoStack.runsMax runs. A height that isn't a whole number
 * from 0 to the top pays nothing (it never came from stackRun).
 */
export function stackTickets(heights: unknown): number {
  if (!Array.isArray(heights)) return 0;
  const pay = TOWER_SHOP.stackTickets;
  return heights
    .slice(0, BOSS_POWERS.boingoStack.runsMax)
    .reduce((n: number, h: unknown) => n + (typeof h === "number" && Number.isInteger(h) && h >= 0 && h < pay.length ? pay[h]! : 0), 0);
}

/**
 * A solo floor's runs of Boingo's tower as its device sent them (each a run's taps, its word as its result is): each one's height (stackRun;
 * one the rules can't have: 0), for the runs that fit `elapsedMs`, the server's clock since the floor began (the review of #1413, H1): in
 * order, each needs a gap before it (`gaps[0]` the first, `gaps[1]` each later one: BOSS_POWERS.boingoStack.minGapMs, the shortest the
 * rules allow) and its own time (the intro, its rows as stackRun times them, the hold and the pieces' return). The first that doesn't fit
 * and every one after it are left out.
 */
export function stackHeightsOf(runs: unknown, elapsedMs: number, gaps: readonly [number, number] = BOSS_POWERS.boingoStack.minGapMs): number[] {
  if (!Array.isArray(runs)) return [];
  const s = BOSS_POWERS.boingoStack;
  const out: number[] = [];
  let need = 0;
  for (const taps of runs.slice(0, s.runsMax)) {
    const run = stackRun(taps);
    need += (out.length ? gaps[1] : gaps[0]) + s.introMs + run.ms + s.holdMs + s.outroMs;
    if (!(need <= elapsedMs)) break;
    out.push(run.height);
  }
  return out;
}

/** A key's 32-bit FNV-1a hash (the shop's seed: the account's ledger id, its roll and the draw). */
function hash(key: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

/**
 * How often an item shows at this floor (Eric, Dec 6: "and it scales"): its weight, times (1 + floor ÷ TOWER_SHOP.scale's number for its
 * tier) for the tiers listed there (commons unchanged). `floor`: the floor you play next.
 */
export function shopWeight(def: Pick<TowerItemDef, "weight" | "tier">, floor: number): number {
  const k = TOWER_SHOP.scale[def.tier];
  return def.weight * (k ? 1 + Math.max(0, floor) / k : 1);
}

/** What the counter is drawn for: your best floor (what's unlocked) and the floor you play next (the rarer tiers' weights). */
export interface StockFacts {
  best: number;
  floor: number;
}

/** The items that can show on your counter: built (`ready`) and unlocked by your best floor. A locked or unbuilt item never takes a slot. */
export const shopPool = (f: Pick<StockFacts, "best">, ids: readonly TowerItemId[] = TOWER_ITEM_IDS, defs: (id: TowerItemId) => TowerItemDef = towerItem): TowerItemId[] =>
  ids.filter((id) => defs(id).ready && defs(id).unlockAfter <= f.best);

/** `n` of `from`, drawn one at a time by weight (shopWeight) without putting any back, by `rand`. */
function drawByWeight(rand: () => number, from: readonly TowerItemId[], n: number, floor: number, defs: (id: TowerItemId) => TowerItemDef): TowerItemId[] {
  const left = byId(from);
  const out: TowerItemId[] = [];
  while (out.length < n && left.length) {
    const w = left.map((id) => shopWeight(defs(id), floor));
    let r = rand() * w.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < left.length - 1 && r >= w[i]!) r -= w[i++]!;
    out.push(left.splice(i, 1)[0]!);
  }
  return out;
}

/**
 * The items on the seal's counter (Eric, Dec 5: "a rotating shop"; Dec 6: about 20 items "with different strengths, costs and odds"):
 * TOWER_SHOP.show of the pool (shopPool), an item with a `chance` of its own on it by that chance (the refresh too), the rest drawn by weight (shopWeight) from `seed` (the server's: the account's ledger id, random and
 * private, so nobody can work out anyone's counter ahead), `roll` (the counter's, one more each time a floor of yours ends: server
 * tower-shop.ts) and `draw` (0: the visit's first three; 1: after its free refresh), so the same items until the next floor ends, whatever
 * you reload. The refresh draws first from the items the first three left out, so it shows three new ones while the pool has them, and
 * fills from the first three only when it doesn't. Drawn from the ids in a fixed order (byId), listed cheapest first. The same seed,
 * roll, draw and facts always give the same items.
 */
export function shopStock(
  seed: string,
  roll: number,
  draw: 0 | 1,
  f: StockFacts,
  ids: readonly TowerItemId[] = TOWER_ITEM_IDS,
  defs: (id: TowerItemId) => TowerItemDef = towerItem,
): TowerItemId[] {
  const pool = shopPool(f, ids, defs);
  const n = Math.min(TOWER_SHOP.show, pool.length);
  // (An item with a chance of its own (the Dice Block's third, Dec 8) is on this counter or not by its own roll (byChance), and the rest of
  // the first three are drawn by weight from the others. One left off still fills a slot the others can't, so a small pool is shown whole.)
  const { lucky, off } = byChance(seed, roll, pool, defs);
  const rand0 = mulberry32(hash(`tower-shop:${seed}:${roll}:0`));
  const first = [...lucky.slice(0, n), ...drawByWeight(rand0, pool.filter((id) => defs(id).chance === undefined), n - Math.min(n, lucky.length), f.floor, defs)];
  first.push(...drawByWeight(rand0, off, n - first.length, f.floor, defs));
  if (draw === 0) return byPrice(first);
  // (The refresh: new items first, never one its own roll left off this visit (so a visit shows the Dice Block a third of the time, refresh
  // or not), then those left off, then the first three, only as needed to fill it.)
  const rand = mulberry32(hash(`tower-shop:${seed}:${roll}:1`));
  const fresh = drawByWeight(rand, pool.filter((id) => !first.includes(id) && !off.includes(id)), n, f.floor, defs);
  fresh.push(...drawByWeight(rand, off.filter((id) => !first.includes(id)), n - fresh.length, f.floor, defs));
  return byPrice([...fresh, ...drawByWeight(rand, first, n - fresh.length, f.floor, defs)]);
}

/** The pool's items with a chance of their own (TowerItemDef.chance) that this roll's counter shows (`lucky`) or leaves off (`off`), in the ids' fixed order. */
function byChance(seed: string, roll: number, pool: readonly TowerItemId[], defs: (id: TowerItemId) => TowerItemDef): { lucky: TowerItemId[]; off: TowerItemId[] } {
  const odds = mulberry32(hash(`tower-shop:${seed}:${roll}:chance`));
  const lucky: TowerItemId[] = [];
  const off: TowerItemId[] = [];
  for (const id of byId(pool)) {
    const c = defs(id).chance;
    if (c !== undefined) (odds() < c ? lucky : off).push(id);
  }
  return { lucky, off };
}

/**
 * The counter after this visit's buys (Eric, Dec 8: "when you buy an item, it refreshes the item that you just bought and puts a new one in
 * its place"): shopStock's items for this roll and draw, then each buy's spot (`bought`: the spots, in the order bought) dealt one new item
 * in place, so nothing moves. The new one is drawn by weight (shopWeight) from the pool (shopPool: built and unlocked), as shopStock draws:
 * an item not shown at this counter yet (the visit's first three, the refresh's, an earlier buy's new one) that its own chance roll didn't
 * leave off; else one left off; else one shown before that isn't on the shelf now. None (a pool no bigger than the shelf): the spot keeps
 * what it had. The same seed, roll, draw, facts and spots always give the same items.
 */
export function shopShelf(
  seed: string,
  roll: number,
  draw: 0 | 1,
  f: StockFacts,
  bought: readonly number[],
  ids: readonly TowerItemId[] = TOWER_ITEM_IDS,
  defs: (id: TowerItemId) => TowerItemDef = towerItem,
): TowerItemId[] {
  const shelf = shopStock(seed, roll, draw, f, ids, defs);
  if (!bought.length) return shelf;
  const pool = shopPool(f, ids, defs);
  const { off } = byChance(seed, roll, pool, defs);
  const shown = new Set([...(draw === 1 ? shopStock(seed, roll, 0, f, ids, defs) : []), ...shelf]);
  bought.forEach((spot, k) => {
    if (!Number.isInteger(spot) || spot < 0 || spot >= shelf.length) return;
    const rand = mulberry32(hash(`tower-shop:${seed}:${roll}:${draw}:buy:${k}`));
    const one = (from: TowerItemId[]) => drawByWeight(rand, from, 1, f.floor, defs)[0];
    const next =
      one(pool.filter((id) => !shown.has(id) && !off.includes(id))) ?? one(off.filter((id) => !shown.has(id))) ?? one(pool.filter((id) => !shelf.includes(id)));
    if (!next) return;
    shelf[spot] = next;
    shown.add(next);
  });
  return shelf;
}

/**
 * Whether the free refresh can show an item the first three didn't (the review of #1316, m2): only while the pool (shopPool) holds more
 * than TOWER_SHOP.show items. Otherwise its button greys "No new items" and the server won't use it.
 */
export const refreshHasNew = (f: Pick<StockFacts, "best">, ids: readonly TowerItemId[] = TOWER_ITEM_IDS, defs: (id: TowerItemId) => TowerItemDef = towerItem): boolean =>
  shopPool(f, ids, defs).length > TOWER_SHOP.show;

/** Whether some item still unlocks deeper than your best floor: the card's foot says "More items unlock as you climb." until none do. */
export const moreToUnlock = (best: number): boolean => TOWER_ITEM_IDS.some((id) => towerItem(id).unlockAfter > best);

/**
 * Where an item on the counter stands for you, the first that applies: `soon` (its effect isn't built: "Coming soon"), `locked` (your
 * best floor is under its `unlockAfter`: "Unlocks after floor N"), `carrying` (you hold TOWER_SHOP.carry items already: "Your hands are
 * full"), `have` (you hold its `holdMax` already: "You have one"), `short` (not enough tickets), else `buy`. Only `buy` can be bought;
 * the server checks the same (server tower-shop.ts buyTowerItem). (The counter never shows a `soon` or `locked` item: shopPool. The
 * states stay for the server's check of a buy.)
 */
export type TowerItemState = "soon" | "locked" | "carrying" | "have" | "noclimb" | "busy" | "once" | "short" | "buy";
export interface ShopFacts {
  tickets: number;
  /** Your best floor, solo or squad (towerBests: the higher). */
  best: number;
  /** How many items you hold now. */
  held: number;
  /** How many of each you hold now. */
  heldOf?: Partial<Record<TowerItemId, number>>;
  /**
   * Your open solo climb, for an item used as it's bought (Extra Life, v2): whether a floor of it is under way, and the lives bought for it.
   * Unset: none open.
   */
  climb?: { busy: boolean; extra: number };
}
/**
 * (v2, Dec 7: an item used as it's bought (`use: "bought"`, Extra Life) takes no slot: it goes to your open solo climb, so it needs one
 * ("Start a climb first"), with no floor under way ("Finish your floor first"), and at most its `perClimb` a climb ("One a climb").)
 */
export function itemState(def: TowerItemDef, f: ShopFacts, id?: TowerItemId): TowerItemState {
  if (!def.ready) return "soon";
  if (f.best < def.unlockAfter) return "locked";
  if (def.use === "bought") {
    if (!f.climb) return "noclimb";
    if (f.climb.busy) return "busy";
    if (f.climb.extra >= (def.perClimb ?? 1)) return "once";
    return f.tickets < def.price ? "short" : "buy";
  }
  if (f.held >= TOWER_SHOP.carry) return "carrying";
  if (def.holdMax !== undefined && id && (f.heldOf?.[id] ?? 0) >= def.holdMax) return "have";
  if (f.tickets < def.price) return "short";
  return "buy";
}

/** An item on the card: its id, name, line, price, tier and state (itemState), and for `locked` the floor it unlocks after. */
export interface ShopItemView {
  id: TowerItemId;
  name: string;
  line: string;
  price: number;
  tier: TowerTier;
  state: TowerItemState;
  unlockAfter: number;
}
export const shopItems = (stock: readonly TowerItemId[], f: ShopFacts, defs: (id: TowerItemId) => TowerItemDef = towerItem): ShopItemView[] =>
  stock.map((id) => {
    const d = defs(id);
    return { id, name: d.name, line: d.line, price: d.price, tier: d.tier, state: itemState(d, f, id), unlockAfter: d.unlockAfter };
  });

/** A tier's word, as the card shows it beside an item you can buy. */
export const TIER_WORDS: Readonly<Record<TowerTier, string>> = { common: "Common", uncommon: "Uncommon", rare: "Rare", "very-rare": "Very rare" };

/** What a greyed item's button says (nothing hidden: Eric's rule), or null for one you can buy. */
export function itemNote(i: Pick<ShopItemView, "state" | "unlockAfter">): string | null {
  switch (i.state) {
    case "soon":
      return "Coming soon";
    case "locked":
      return `Unlocks after floor ${i.unlockAfter}`;
    case "carrying":
      return "Your hands are full";
    case "have":
      return "You have one";
    case "noclimb":
      return "Start a climb first";
    case "busy":
      return "Finish your floor first";
    case "once":
      return "One a climb";
    case "short":
      return "Not enough tickets";
    default:
      return null;
  }
}

/** "1 ticket", "23 tickets". */
export const ticketsWords = (n: number): string => `${n} ${n === 1 ? "ticket" : "tickets"}`;

// ---------------- The items used from the God King's menu, and those that act as the floor begins (v2, Dec 7: chess tower-uses.ts) ----------------

/**
 * The God King's menu's items (`use: "king"`) built so far but the Dice Block, which rolls its own way (chess tower-dice.ts). Cleanse waits
 * for each boss's kit to say what it clears. The Crystal Ball (phase C) is one, used its own way: the turn isn't dealt again, and only its
 * user's move that turn is helped (chess tower-uses.ts).
 */
export const KING_ITEMS = ["extra-time", "hush", "extra-strike", "roadblock", "freeze", "lullaby", "crystal-ball"] as const satisfies readonly TowerItemId[];
/** The Crystal Ball (v2, Dec 7, phase C): the engine's 3 best moves now, for whoever used it (TOWER_SHOP.helpedMax). */
export const CRYSTAL_BALL = "crystal-ball" as const satisfies TowerItemId;
export type KingItemId = (typeof KING_ITEMS)[number];
export const isKingItem = (v: unknown): v is KingItemId => typeof v === "string" && (KING_ITEMS as readonly string[]).includes(v);
/** The items that act as the floor begins (`use: "start"`). */
export const START_ITEMS = ["spyglass", "slow-start", "sleepy-bosses"] as const satisfies readonly TowerItemId[];
export type StartItemId = (typeof START_ITEMS)[number];
export const isStartItem = (v: unknown): v is StartItemId => typeof v === "string" && (START_ITEMS as readonly string[]).includes(v);

// ---------------- The piece items (step 2, Dec 5: chess tower-items.ts lands them) ----------------

/** The piece items and the piece each puts on the board (Eric: "our engine picks where a piece lands"). */
export const PIECE_ITEMS = {
  "extra-pawn": "p",
  "pawn-pair": "p",
  "reinforcement-bishop": "b",
  "comeback-knight": "n",
  "reserve-rook": "r",
  "queens-return": "q",
} as const satisfies Partial<Record<TowerItemId, "p" | "b" | "n" | "r" | "q">>;
export type PieceItemId = keyof typeof PIECE_ITEMS;
export const isPieceItem = (v: unknown): v is PieceItemId => typeof v === "string" && Object.hasOwn(PIECE_ITEMS, v);

/**
 * What the match's top bar says of a piece item that hasn't landed yet (greyed, nothing hidden: Eric's rule): what it waits for now, one
 * condition at a time (the review of #1283). The Bishop and the Knight wait for the move they can land on first ("Wait: move 11": their
 * rule holds once `crowdMoves`, your moves made, reaches bishopAfter, so they land as your next move begins; the delta review of #1283),
 * then for you to be down in material ("Wait: 2 pawns down"); the Extra Pawn for a pawn lost. Its numbers are TOWER_SHOP.pieces'.
 */
export function pieceItemWait(id: PieceItemId, crowdMoves: number): PieceWait {
  const s = TOWER_SHOP.pieces;
  const wait = (after: number, behind: number): PieceWait => (crowdMoves < after ? { for: "move", n: after + 1 } : { for: "down", n: behind });
  switch (id) {
    case "extra-pawn":
    case "pawn-pair":
      return { for: "lost", n: 1 };
    case "reinforcement-bishop":
      return wait(s.bishopAfter, s.bishopBehind);
    case "comeback-knight":
      return wait(s.knightAfter, s.knightBehind);
    case "reserve-rook":
      return wait(s.rookAfter, s.rookBehind);
    case "queens-return":
      return wait(s.queenAfter, s.queenBehind);
  }
}
/** What a piece item waits for: a pawn lost, the move it can land on, or being `n` pawns down (the app's words: tower-words.ts). */
export interface PieceWait {
  readonly for: "lost" | "move" | "down";
  readonly n: number;
}

