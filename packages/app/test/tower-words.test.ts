import { beforeAll, describe, expect, it } from "vitest";
import { TIER_WORDS, TOWER_ITEM_IDS, TOWER_SHOP, itemNote as coreNote, ticketsWords, towerItem, type ShopItemView } from "@chessroyale/core";
import { loadWords, t } from "../src/i18n/index.ts";
import { TIER_WORD, itemLine, itemName, itemNote, pieceWait } from "../src/tower-words.ts";

beforeAll(() => loadWords(["tower"]));

/** The seal's items in words (tower-words.ts): the English the app shows is what core and the server say. */
describe("the tower items' words", () => {
  it("says every item's name and line as core has them", () => {
    for (const id of TOWER_ITEM_IDS) expect([itemName({ id }), itemLine({ id })], id).toEqual([towerItem(id).name, towerItem(id).line]);
  });

  it("says the tiers, the greyed items' notes and the tickets as core does", () => {
    for (const [tier, word] of Object.entries(TIER_WORDS)) expect(t(TIER_WORD[tier as keyof typeof TIER_WORD])).toBe(word);
    const states: ShopItemView["state"][] = ["soon", "locked", "carrying", "have", "noclimb", "busy", "once", "short", "buy"];
    for (const state of states) expect(itemNote({ state, unlockAfter: 10 }), state).toBe(coreNote({ state, unlockAfter: 10 }));
    for (const n of [0, 1, 2, 23]) expect(t("tower.tickets", { n })).toBe(ticketsWords(n));
  });

  it('names one condition at a time, and "down" is the one word for being behind (the review of #1283)', () => {
    const p = TOWER_SHOP.pieces;
    expect([0, p.bishopAfter - 1, p.bishopAfter, 30].map((m) => pieceWait("reinforcement-bishop", m))).toEqual(["Wait: move 11", "Wait: move 11", "Wait: 2 pawns down", "Wait: 2 pawns down"]);
    expect([0, p.knightAfter - 1, p.knightAfter, 30].map((m) => pieceWait("comeback-knight", m))).toEqual(["Wait: move 13", "Wait: move 13", "Wait: 2 pawns down", "Wait: 2 pawns down"]);
    expect([0, 30].map((m) => pieceWait("extra-pawn", m))).toEqual(["Wait: a pawn lost", "Wait: a pawn lost"]);
    expect(pieceWait("pawn-pair", 30)).toBe("Wait: a pawn lost");
    expect([0, p.rookAfter, 40].map((m) => pieceWait("reserve-rook", m))).toEqual(["Wait: move 16", "Wait: 4 pawns down", "Wait: 4 pawns down"]);
    expect([0, p.queenAfter, 40].map((m) => pieceWait("queens-return", m))).toEqual(["Wait: move 13", "Wait: 6 pawns down", "Wait: 6 pawns down"]);
  });
});
