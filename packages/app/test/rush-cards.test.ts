import { describe, expect, it } from "vitest";
import { buildDeck, cardDef, CARDS, DECK_SIZE, deckFor, mostOf, openPacks, PACKS } from "../src/rush/cards-source.ts";
import { copiesOf, mayAdd, readKept } from "../src/rush/kept.ts";

/** Rush's packs, deck and what the device keeps (docs/areas/rush.md). */

const legal = (deck: readonly string[]) => deck.every((id) => copiesOf(deck, id) <= mostOf(cardDef(id)!));

describe("the packs", () => {
  it("are 3 commons, an uncommon and a rare or a legendary, the best last, the same for the same seed", () => {
    const packs = openPacks(3, 200);
    for (const p of packs) {
      expect(p.slice(0, 4).map((id) => cardDef(id)!.rarity)).toEqual(["common", "common", "common", "uncommon"]);
      expect(["rare", "legendary"]).toContain(cardDef(p[4]!)!.rarity);
    }
    expect(new Set(packs.map((p) => cardDef(p[4]!)!.rarity)).size).toBe(2);
    expect(openPacks(3, 200)).toEqual(packs);
  });
});

describe("the deck", () => {
  it("built from ten packs holds only cards you have, never too many of one, and keeps the ones you chose", () => {
    for (let seed = 0; seed < 50; seed++) {
      const cards = openPacks(seed, PACKS).flat();
      const chosen = [cards[4]!, cards[0]!];
      const deck = buildDeck(cards, seed, chosen);
      expect(deck.length, `seed ${seed}`).toBe(DECK_SIZE);
      expect(legal(deck)).toBe(true);
      for (const id of deck) expect(copiesOf(deck, id)).toBeLessThanOrEqual(copiesOf(cards, id));
      expect(deck.slice(0, 2)).toEqual(chosen);
    }
  });
  it("ready made is whole and has cards for level 1", () => {
    const deck = deckFor(1);
    expect(deck.length).toBe(DECK_SIZE);
    expect(legal(deck)).toBe(true);
    expect(deck.filter((id) => cardDef(id)!.tier === 1).length).toBeGreaterThanOrEqual(8);
  });
  it("takes a card while there's room, another copy and fewer than its most", () => {
    const common = CARDS.find((c) => c.rarity === "common")!.id;
    const legendary = CARDS.find((c) => c.rarity === "legendary")!.id;
    const cards = [common, common, common, common, legendary, legendary];
    expect(mayAdd(cards, [common, common], common)).toBe(true);
    expect(mayAdd(cards, [common, common, common], common)).toBe(false);
    expect(mayAdd(cards, [legendary], legendary)).toBe(false);
    expect(mayAdd([], [], common)).toBe(false);
    expect(mayAdd(cards, Array(DECK_SIZE).fill("x"), common)).toBe(false);
  });
});

describe("what the device keeps", () => {
  it("comes back as it was; a card that's gone, one you don't have and anything unreadable are dropped", () => {
    const cards = openPacks(5, PACKS).flat();
    const kept = { cards, deck: buildDeck(cards, 5), skill: "hard" as const };
    expect(readKept(JSON.stringify(kept))).toEqual(kept);
    const id = CARDS[0]!.id;
    expect(readKept(JSON.stringify({ cards: [id, "gone"], deck: [id, id, "gone"], skill: "?" }))).toEqual({ cards: [id], deck: [id], skill: "normal" });
    for (const bad of [null, "", "{", "7", '{"cards":3}']) expect(readKept(bad)).toEqual({ cards: [], deck: [], skill: "normal" });
  });
});
