import { describe, expect, it } from "vitest";
import { buildDeck, CARDS, DECK, deckProblem, openPacks } from "@chessroyale/chess/rush";
import { BOSS_ROSTER } from "@chessroyale/core";
import { CHAMPION_VOICES } from "../src/characters/champion-voices.ts";
import { portraitName, portraitOf } from "../src/characters/portraits.ts";
import { fillDeck, mayAdd } from "../src/rush/cards.ts";
import { readKept } from "../src/rush/kept.ts";

/** Rush's deck, what the device keeps and the cards' pictures (docs/areas/rush.md). The packs and decks themselves: packages/chess/test/rush-cards.test.ts. */

describe("the deck", () => {
  it("left short, it's filled from your own cards to a good deck of 20, the ones you chose kept", () => {
    for (let seed = 0; seed < 50; seed++) {
      const cards = openPacks(seed).flat();
      const chosen = buildDeck(seed, cards).slice(0, seed % 20);
      const deck = fillDeck(seed + 1, cards, chosen);
      expect(deckProblem(deck, cards), `seed ${seed}`).toBeNull();
      expect(deck.slice(0, chosen.length)).toEqual(chosen);
    }
  });
  it("takes a card while there's room, another copy and fewer than its most", () => {
    const common = CARDS.find((c) => c.rarity === "common")!.id;
    const legendary = CARDS.find((c) => c.rarity === "legendary")!.id;
    const cards = [common, common, common, common, legendary, legendary];
    expect(mayAdd(cards, [common, common], common)).toBe(true);
    expect(mayAdd(cards, [common, common, common], common)).toBe(false);
    expect(mayAdd(cards, [legendary], legendary)).toBe(false);
    expect(mayAdd([], [], common)).toBe(false);
    expect(mayAdd(cards, Array(DECK.size).fill("x"), common)).toBe(false);
  });
});

describe("what the device keeps", () => {
  it("comes back as it was; a card that's gone, one you don't have and anything unreadable are dropped", () => {
    const cards = openPacks(5).flat();
    const kept = { cards, deck: buildDeck(5, cards), skill: "hard" as const };
    expect(readKept(JSON.stringify(kept))).toEqual(kept);
    const id = CARDS[0]!.id;
    expect(readKept(JSON.stringify({ cards: [id, "gone"], deck: [id, id, "gone"], skill: "?" }))).toEqual({ cards: [id], deck: [id], skill: "normal" });
    for (const bad of [null, "", "{", "7", '{"cards":3}']) expect(readKept(bad)).toEqual({ cards: [], deck: [], skill: "normal" });
  });
});

it("every card has a picture: a boss with a portrait, a champion, or an upgrade's piece", () => {
  for (const c of CARDS) {
    const boss = BOSS_ROSTER.find((b) => b.id === c.from);
    if (boss) expect(portraitOf(portraitName(boss)), c.id).toBeTruthy();
    else if (c.from) expect(Object.keys(CHAMPION_VOICES), c.id).toContain(c.from);
    else expect(c.effects.some((e) => e.do === "upgrade"), c.id).toBe(true);
  }
});
