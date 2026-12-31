/** Rush's packs and decks: what a pack holds, what a deck may hold, and a deck made for you. Everything comes from its seed. */
import { mulberry32, shuffle } from "@chessroyale/core";
import type { CardDef, CardId, Level, Rarity } from "../types.ts";

export const DECK = {
  size: 20,
  /** Copies of one card, and of one legendary. */
  copies: 3,
  legendaryCopies: 1,
  /** What a deck made for you aims at: cards by level (the first minute needs plenty of level 1), and no more of these kinds. */
  byLevel: { 1: 10, 2: 6, 3: 4 } as Readonly<Record<Level, number>>,
  most: { action: 20, passive: 4, hero: 5 },
} as const;

export const PACK = { count: 10, common: 3, uncommon: 1, rare: 1, /** One rare in this many is a legendary. */ legendaryIn: 8 } as const;

export const copiesAllowed = (card: Pick<CardDef, "rarity">): number => (card.rarity === "legendary" ? DECK.legendaryCopies : DECK.copies);

const count = (ids: readonly CardId[]): Map<CardId, number> => {
  const n = new Map<CardId, number>();
  for (const id of ids) n.set(id, (n.get(id) ?? 0) + 1);
  return n;
};

export function packTools(cards: readonly CardDef[]) {
  const byId = new Map(cards.map((c) => [c.id, c]));

  /** `packs` packs of five: 3 commons, an uncommon, and a rare that's sometimes a legendary. No card twice in a pack, and no more copies
   *  than a deck can hold while there's another to give. The rarest is last. */
  function openPacks(seed: number, packs: number = PACK.count): CardId[][] {
    const random = mulberry32(seed);
    const had = new Map<CardId, number>();
    const pick = (rarity: Rarity, pack: CardId[]): void => {
      const fresh = cards.filter((c) => c.rarity === rarity && !pack.includes(c.id));
      const useful = fresh.filter((c) => (had.get(c.id) ?? 0) < copiesAllowed(c));
      const from = useful.length > 0 ? useful : fresh;
      const card = from[Math.floor(random() * from.length)];
      if (!card) return;
      had.set(card.id, (had.get(card.id) ?? 0) + 1);
      pack.push(card.id);
    };
    return Array.from({ length: packs }, () => {
      const pack: CardId[] = [];
      for (let i = 0; i < PACK.common; i++) pick("common", pack);
      for (let i = 0; i < PACK.uncommon; i++) pick("uncommon", pack);
      for (let i = 0; i < PACK.rare; i++) pick(random() * PACK.legendaryIn < 1 ? "legendary" : "rare", pack);
      return pack;
    });
  }

  /** What's wrong with a deck, or null for a good one. `owned`: only cards you have. */
  function deckProblem(deck: readonly CardId[], owned?: readonly CardId[]): "size" | "copies" | "unknown" | "notOwned" | null {
    const have = owned && count(owned);
    for (const [id, n] of count(deck)) {
      const card = byId.get(id);
      if (!card) return "unknown";
      if (n > copiesAllowed(card)) return "copies";
      if (have && n > (have.get(id) ?? 0)) return "notOwned";
    }
    return deck.length === DECK.size ? null : "size";
  }

  /** A deck of 20 made from the cards you have (all of them when left out): enough of level 1 to start with, a few heroes and upgrades. */
  function buildDeck(seed: number, owned?: readonly CardId[]): CardId[] {
    const random = mulberry32(seed);
    const pool: CardDef[] = [];
    const have = owned ? count(owned) : new Map(cards.map((c) => [c.id, DECK.copies]));
    // One of each card first, then the second copies, then the third.
    for (let copy = 1; copy <= DECK.copies; copy++) pool.push(...shuffle(random, cards.filter((c) => copiesAllowed(c) >= copy && (have.get(c.id) ?? 0) >= copy)));
    const deck: CardDef[] = [];
    const left = new Set(pool.keys());
    const take = (ok: (c: CardDef) => boolean): void => {
      for (const i of [...left]) {
        if (deck.length >= DECK.size) return;
        if (ok(pool[i]!)) {
          deck.push(pool[i]!);
          left.delete(i);
        }
      }
    };
    const inDeck = (same: (c: CardDef) => boolean): number => deck.filter(same).length;
    const kindFits = (c: CardDef): boolean => inDeck((d) => d.type === c.type) < DECK.most[c.type];
    take((c) => kindFits(c) && inDeck((d) => d.tier === c.tier) < DECK.byLevel[c.tier]);
    // Too few of one level or kind in a small collection: fill up with the rest, the lowest levels first.
    for (const tier of [1, 2, 3] as const) take((c) => c.tier === tier && kindFits(c));
    take(() => true);
    return deck.sort((a, b) => a.tier - b.tier || a.cost - b.cost || (a.id < b.id ? -1 : 1)).map((c) => c.id);
  }

  return { openPacks, deckProblem, buildDeck, deckFor: (seed: number): CardId[] => buildDeck(seed) };
}
