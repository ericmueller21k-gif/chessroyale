import { mulberry32 } from "@chessroyale/core";
import type { CardDef, CardId, Rarity } from "@chessroyale/chess/rush";

/**
 * The one place Rush's screens get the cards from. These few are made up, so the packs and the deck can be built and looked at: when
 * claude/rush-cards lands, this file passes on its cards, `openPacks`, `deckFor` and deck rules, and nothing else here changes.
 */
export const DECK_SIZE = 20;
export const PACKS = 10;
export const PACK_SIZE = 5;
/** The most of one card a deck may hold. */
export const mostOf = (c: CardDef): number => (c.rarity === "legendary" ? 1 : 3);

const SECOND = 20;
export const CARDS: readonly CardDef[] = [
  { id: "frost-1", family: "frost", name: "Frost", type: "action", rarity: "common", tier: 1, cost: 2000, text: "Freezes their pieces on your file for 2 seconds.", aim: "file", effects: [{ do: "status", who: "theirs", where: "file", status: "frozen", steps: 2 * SECOND }], from: "chandy" },
  { id: "frost-2", family: "frost", name: "Mega Frost", type: "action", rarity: "uncommon", tier: 2, cost: 3000, text: "Freezes their pieces on your file and beside it for 3 seconds.", aim: "file", effects: [{ do: "status", who: "theirs", where: "wide", status: "frozen", steps: 3 * SECOND }], from: "chandy" },
  { id: "frost-3", family: "frost", name: "Omega Frost", type: "action", rarity: "rare", tier: 3, cost: 5000, text: "Freezes every piece of theirs for 3 seconds.", aim: "board", effects: [{ do: "status", who: "theirs", where: "board", status: "frozen", steps: 3 * SECOND }], from: "chandy" },
  { id: "gust-1", family: "gust", name: "Gust", type: "action", rarity: "common", tier: 1, cost: 2000, text: "Blows their pieces on your file back 1 square.", aim: "file", effects: [{ do: "shove", who: "theirs", where: "file", squares: 1 }], from: "birdie" },
  { id: "pie-1", family: "pie", name: "Pie", type: "action", rarity: "common", tier: 1, cost: 2000, text: "Slows their pieces on your file for 4 seconds.", aim: "file", effects: [{ do: "status", who: "theirs", where: "file", status: "slowed", steps: 4 * SECOND }], from: "clown" },
  { id: "rewind-1", family: "rewind", name: "Fresh Wind", type: "action", rarity: "common", tier: 1, cost: 1000, text: "Winds up your pieces on your file by 2 notches.", aim: "file", effects: [{ do: "wind", who: "yours", where: "file", notches: 2 }], from: "gingerbread" },
  { id: "pawns-1", family: "pawns", name: "Extra Pawns", type: "action", rarity: "common", tier: 1, cost: 3000, text: "Sends 3 pawns spread across the board.", aim: "board", effects: [{ do: "send", kind: "pawn", count: 3, where: "spread", notches: 4 }], from: "sawyer" },
  { id: "steel-1", family: "steel", name: "Steel Pawns", type: "passive", rarity: "common", tier: 1, cost: 2000, text: "Your pawns take 50% more damage before they fall.", aim: "self", effects: [{ do: "upgrade", kinds: ["pawn"], stat: "hp", percent: 50 }], from: "grex" },
  { id: "bolt-1", family: "bolt", name: "Lightning", type: "action", rarity: "uncommon", tier: 1, cost: 3000, text: "Zaps every piece of theirs that matches one on your file.", aim: "file", effects: [{ do: "zapSame", where: "file", amount: 40 }], from: "storm-wizard" },
  { id: "wall-1", family: "wall", name: "Log Wall", type: "action", rarity: "uncommon", tier: 1, cost: 3000, text: "Puts a wall across your side of the board for 6 seconds.", aim: "board", effects: [{ do: "wall", ranks: 1, steps: 6 * SECOND, hp: 100 }], from: "timber" },
  { id: "knights-2", family: "knights", name: "Swift Knights", type: "passive", rarity: "uncommon", tier: 2, cost: 3000, text: "Your knights move 25% faster.", aim: "self", effects: [{ do: "upgrade", kinds: ["knight"], stat: "speed", percent: 25 }], from: "pig" },
  { id: "hollow-2", family: "hollow", name: "Hollow", type: "hero", rarity: "rare", tier: 2, cost: 6000, text: "Hollow drops onto your file and walks up the board.", aim: "file", effects: [{ do: "hero", hero: "hollow", notches: 6 }], from: "hollow" },
  { id: "bramble-3", family: "bramble", name: "Bramble", type: "hero", rarity: "rare", tier: 3, cost: 7000, text: "Bramble drops onto your file and shoves what he meets.", aim: "file", effects: [{ do: "hero", hero: "bramble", notches: 6 }], from: "bramble" },
  { id: "rooks-3", family: "rooks", name: "Tireless Rooks", type: "passive", rarity: "rare", tier: 3, cost: 4000, text: "Your rooks walk 50% further on their wind.", aim: "self", effects: [{ do: "upgrade", kinds: ["rook"], stat: "wind", percent: 50 }], from: "bigboy" },
  { id: "well-3", family: "well", name: "Gravity Well", type: "action", rarity: "legendary", tier: 3, cost: 8000, text: "Pulls every piece to the middle of the board for 3 seconds.", aim: "board", once: true, effects: [{ do: "pull", steps: 3 * SECOND }], from: "stranger" },
];

const BY_ID = new Map(CARDS.map((c) => [c.id, c]));
export const cardDef = (id: CardId): CardDef | undefined => BY_ID.get(id);

/** `count` packs of 3 commons, an uncommon and a rare (a legendary, one time in eight), its best card last. */
export function openPacks(seed: number, count: number): CardId[][] {
  const rng = mulberry32(seed);
  const one = (r: Rarity) => {
    const of = CARDS.filter((c) => c.rarity === r);
    return of[Math.floor(rng() * of.length)]!.id;
  };
  return Array.from({ length: count }, () => [one("common"), one("common"), one("common"), one("uncommon"), one(rng() < 1 / 8 ? "legendary" : "rare")]);
}

/** A ready-made deck, for PLAY with no packs opened. */
export function deckFor(seed: number): CardId[] {
  return buildDeck(CARDS.flatMap((c) => Array<CardId>(mostOf(c)).fill(c.id)), seed);
}

/**
 * A deck from the cards you have, around the ones already `chosen`: about half of it for level 1, so there's something to play from the
 * start, the rest for levels 2 and 3, the rarer first. Short of cards, it holds what there is.
 */
export function buildDeck(have: readonly CardId[], seed: number, chosen: readonly CardId[] = []): CardId[] {
  const rng = mulberry32(seed);
  const deck: CardId[] = [];
  const left = [...have];
  const take = (id: CardId): boolean => {
    const c = cardDef(id);
    const at = left.indexOf(id);
    if (!c || at < 0 || deck.length >= DECK_SIZE || deck.filter((d) => d === id).length >= mostOf(c)) return false;
    left.splice(at, 1);
    deck.push(id);
    return true;
  };
  chosen.forEach(take);
  const worth: Record<Rarity, number> = { common: 0, uncommon: 1, rare: 2, legendary: 3 };
  const pool = left.map((id) => ({ id, c: cardDef(id)!, by: rng() })).filter((p) => p.c).sort((a, b) => worth[b.c.rarity] - worth[a.c.rarity] || a.by - b.by);
  const want: Record<number, number> = { 1: 10, 2: 6, 3: 4 };
  const at = (tier: number) => deck.filter((d) => cardDef(d)!.tier === tier).length;
  for (const p of pool) if (at(p.c.tier) < want[p.c.tier]!) take(p.id);
  for (const p of pool) take(p.id);
  return deck;
}
