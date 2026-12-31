import { BOSS_ROSTER, RUSH } from "@chessroyale/core";
import { CHAMPIONS } from "@chessroyale/chess/rush";
import { describe, expect, it } from "vitest";
import { portraitName, portraitOf } from "../src/characters/portraits.ts";
import { DECK_SIZE, EMPTY, fillUp, filled, putIn, READY, readDeck, takeOut, type Places } from "../src/rush/champs/deck.ts";

/** Rush's champions on screen (docs/areas/rush.md): the ten you pick, what the device keeps, and each one's card. */

describe("your ten champions", () => {
  it("the ready-made deck is ten different champions, and an empty deck filled is that one", () => {
    expect(new Set(READY).size).toBe(DECK_SIZE);
    expect(readDeck(JSON.stringify(READY))).toEqual(READY);
    expect(fillUp(EMPTY)).toEqual(READY);
  });
  it("one taken out leaves a gap, the next one put in takes it, and nobody else moves", () => {
    const gap = takeOut(READY, 3);
    expect(gap[3]).toBeNull();
    expect(putIn(gap, "moo")).toEqual(READY.map((id, i) => (i === 3 ? "moo" : id)));
    expect(putIn(READY, "moo")).toBe(READY);
  });
  it("the same champion may be in it ten times", () => {
    let deck: Places = EMPTY;
    for (let i = 0; i < 12; i++) deck = putIn(deck, "moo");
    expect(deck).toEqual(Array(DECK_SIZE).fill("moo"));
  });
  it("filling the rest keeps yours where they are and adds nobody twice", () => {
    const deck: Places = [null, "grex", null, "grex", "moo", null, null, null, null, null];
    const full = fillUp(deck);
    expect(filled(full)).toBe(DECK_SIZE);
    deck.forEach((id, i) => id && expect(full[i]).toBe(id));
    const added = full.filter((_, i) => deck[i] === null);
    expect(new Set([...added, "grex", "moo"]).size).toBe(added.length + 2);
  });
});

it("the device gives back what it kept, a champion who's gone leaves a gap, and nothing readable is the ready-made deck", () => {
  expect(readDeck(JSON.stringify(["grex", "gone", null, 7]))).toEqual(["grex", ...Array(DECK_SIZE - 1).fill(null)]);
  for (const bad of [null, "", "{", "7", '{"a":1}']) expect(readDeck(bad)).toEqual(READY);
});

it("each champion has a drawing, and a price the bar can pay", () => {
  for (const c of CHAMPIONS) {
    expect(portraitOf(portraitName(BOSS_ROSTER.find((b) => b.id === c.id))), c.id).toBeTruthy();
    expect(c.cost >= 1 && c.cost * 1000 <= RUSH.champs.bar.max, c.id).toBe(true);
  }
});
