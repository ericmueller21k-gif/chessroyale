/**
 * Rush's cards, one row each, made only of the rules' own parts (`CardEffect`). A new card is a new row: nothing else changes.
 *   - The three strengths of a power are named his way: Frost (level 1), Mega Frost (2), Omega Frost (3).
 *   - `text` is one plain sentence, true to the numbers beside it (rush-cards.test.ts reads them back).
 *   - No row has a cost: price.ts works it out.
 *   - `from` is whose drawing the card's face uses. A boss or champion a player hasn't unlocked shows by name and looks alone, never by
 *     what he does (the Stranger, Santa). The Hidden Boss and the Snowman champion aren't here at all.
 */
import { TICK_MS, type CardDef } from "../types.ts";

export type CardRow = Omit<CardDef, "cost">;

/** Seconds as steps. */
const s = (seconds: number): number => (seconds * 1000) / TICK_MS;

const POWERS: readonly CardRow[] = [
  // Ginger
  { id: "frost", family: "frost", name: "Frost", type: "action", rarity: "common", tier: 1, aim: "file", from: "gingerbread", text: "Freezes their pieces on your file for 3 seconds.", effects: [{ do: "status", who: "theirs", where: "file", status: "frozen", steps: s(3) }] },
  { id: "mega-frost", family: "frost", name: "Mega Frost", type: "action", rarity: "uncommon", tier: 2, aim: "file", from: "gingerbread", text: "Freezes their pieces on 3 files for 4 seconds.", effects: [{ do: "status", who: "theirs", where: "wide", status: "frozen", steps: s(4) }] },
  { id: "omega-frost", family: "frost", name: "Omega Frost", type: "action", rarity: "rare", tier: 3, aim: "board", from: "gingerbread", text: "Freezes every piece of theirs for 4 seconds.", effects: [{ do: "status", who: "theirs", where: "board", status: "frozen", steps: s(4) }] },
  // Grex
  { id: "firework", family: "firework", name: "Firework", type: "action", rarity: "common", tier: 1, aim: "file", from: "grex", text: "Burns their pieces on your file for 60 damage.", effects: [{ do: "damage", who: "theirs", where: "file", amount: 60 }] },
  { id: "mega-firework", family: "firework", name: "Mega Firework", type: "action", rarity: "uncommon", tier: 2, aim: "file", from: "grex", text: "Burns their pieces on 3 files for 80 damage.", effects: [{ do: "damage", who: "theirs", where: "wide", amount: 80 }] },
  { id: "omega-firework", family: "firework", name: "Omega Firework", type: "action", rarity: "rare", tier: 3, aim: "board", from: "grex", text: "Burns every piece of theirs for 100 damage.", effects: [{ do: "damage", who: "theirs", where: "board", amount: 100 }] },
  // Wrangler
  { id: "lasso", family: "lasso", name: "Lasso", type: "action", rarity: "common", tier: 1, aim: "file", from: "pig", text: "Drags their pieces on your file back 2 squares.", effects: [{ do: "shove", who: "theirs", where: "file", squares: 2 }] },
  { id: "mega-lasso", family: "lasso", name: "Mega Lasso", type: "action", rarity: "uncommon", tier: 2, aim: "file", from: "pig", text: "Drags their pieces on 3 files back 2 squares.", effects: [{ do: "shove", who: "theirs", where: "wide", squares: 2 }] },
  { id: "omega-lasso", family: "lasso", name: "Omega Lasso", type: "action", rarity: "rare", tier: 3, aim: "board", from: "pig", text: "Drags every piece of theirs back 3 squares.", effects: [{ do: "shove", who: "theirs", where: "board", squares: 3 }] },
  // Chub & Chirp
  { id: "carrot", family: "carrot", name: "Carrot", type: "action", rarity: "common", tier: 1, aim: "file", from: "hopper", text: "Winds up your pieces on your file by 3 notches.", effects: [{ do: "wind", who: "yours", where: "file", notches: 3 }] },
  { id: "mega-carrot", family: "carrot", name: "Mega Carrot", type: "action", rarity: "uncommon", tier: 2, aim: "file", from: "hopper", text: "Winds up your pieces on 3 files by 3 notches.", effects: [{ do: "wind", who: "yours", where: "wide", notches: 3 }] },
  { id: "omega-carrot", family: "carrot", name: "Omega Carrot", type: "action", rarity: "rare", tier: 3, aim: "board", from: "hopper", text: "Winds up every piece of yours by 4 notches.", effects: [{ do: "wind", who: "yours", where: "board", notches: 4 }] },
  // Puddles
  { id: "seeds", family: "seeds", name: "Seeds", type: "action", rarity: "common", tier: 1, aim: "board", from: "gardener", text: "Grows 2 pawns for you on different files.", effects: [{ do: "send", kind: "pawn", count: 2, where: "spread", notches: 5 }] },
  { id: "mega-seeds", family: "seeds", name: "Mega Seeds", type: "action", rarity: "uncommon", tier: 2, aim: "board", from: "gardener", text: "Grows 3 pawns for you on different files.", effects: [{ do: "send", kind: "pawn", count: 3, where: "spread", notches: 5 }] },
  { id: "omega-seeds", family: "seeds", name: "Omega Seeds", type: "action", rarity: "rare", tier: 3, aim: "board", from: "gardener", text: "Grows 5 pawns for you on different files.", effects: [{ do: "send", kind: "pawn", count: 5, where: "spread", notches: 5 }] },
];

const UPGRADES: readonly CardRow[] = [
  { id: "steel-pawns", family: "steel-pawns", name: "Steel Pawns", type: "passive", rarity: "common", tier: 1, aim: "self", text: "Your pawns have 40% more life for the rest of the battle.", effects: [{ do: "upgrade", kinds: ["pawn"], stat: "hp", percent: 40 }] },
  { id: "quick-knights", family: "quick-knights", name: "Quick Knights", type: "passive", rarity: "common", tier: 1, aim: "self", text: "Your knights walk 30% faster for the rest of the battle.", effects: [{ do: "upgrade", kinds: ["knight"], stat: "speed", percent: 30 }] },
];

const HEROES: readonly CardRow[] = [
  { id: "hero-ninja", family: "hero-ninja", name: "Ninja", type: "hero", rarity: "uncommon", tier: 1, aim: "file", from: "ninja", text: "The Ninja lands on your file, and his stars hit their pieces there for 40 damage.", effects: [{ do: "hero", hero: "ninja", notches: 5 }, { do: "damage", who: "theirs", where: "file", amount: 40 }] },
  { id: "hero-sumo", family: "hero-sumo", name: "Sumo Wrestler", type: "hero", rarity: "rare", tier: 2, aim: "file", from: "sumo", text: "The Sumo Wrestler lands on your file and shoves their pieces there back 3 squares.", effects: [{ do: "hero", hero: "sumo", notches: 5 }, { do: "shove", who: "theirs", where: "file", squares: 3 }] },
];

const LEGENDS: readonly CardRow[] = [
  { id: "whirlpool", family: "whirlpool", name: "Whirlpool", type: "action", rarity: "legendary", tier: 3, aim: "board", from: "gardener", once: true, text: "Pulls every piece on the board to the middle for 4 seconds.", effects: [{ do: "pull", steps: s(4) }] },
];

export const CARD_ROWS: readonly CardRow[] = [...POWERS, ...UPGRADES, ...HEROES, ...LEGENDS];
