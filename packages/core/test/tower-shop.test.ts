import { describe, expect, it } from "vitest";
import { BATTLE_TOWER, PIECE_ITEMS, TOWER_ITEM_IDS, TOWER_SHOP, isPieceItem, pieceItemWait, floorTickets, isTowerItem, itemNote, itemState, shopItems, shopStock, ticketsWords, towerItem, type TowerItemDef } from "../src/index.ts";

/**
 * The Battle Tower's Tickets and the seal's shop (Eric, Dec 5; core tower-shop.ts; docs/decisions/2026-12-05-tower-tickets.md): a floor
 * won pays more on higher floors, the counter's three are the same for a seed and roll and change with the roll, and each item's state.
 */
describe("tickets a floor pays (Eric, Dec 5: earned per floor won, more on higher floors)", () => {
  it("TOWER_SHOP.tickets: 3 on floors 1 to 10, 4 on 11 to 20, ... 12 on 91 to 99; never down a floor; 0 off the tower", () => {
    expect([1, 10, 11, 20, 21, 50, 91, 99].map(floorTickets)).toEqual([3, 3, 4, 4, 5, 7, 12, 12]);
    for (let f = 2; f <= BATTLE_TOWER.floors; f++) expect(floorTickets(f)).toBeGreaterThanOrEqual(floorTickets(f - 1));
    for (let f = 1; f <= BATTLE_TOWER.floors; f++) expect(floorTickets(f)).toBeGreaterThanOrEqual(1);
    expect([0, -1, BATTLE_TOWER.floors + 1, 1.5, NaN].map(floorTickets)).toEqual([0, 0, 0, 0, 0]);
  });
});

describe("the seal's counter: three items, seeded (re-rolled only by a floor cleared)", () => {
  it("TOWER_SHOP.show distinct items of the pool, cheapest first; the same for a seed and roll, every time", () => {
    for (let roll = 0; roll < 50; roll++) {
      const s = shopStock("user-abc", roll);
      expect(s).toHaveLength(TOWER_SHOP.show);
      expect(new Set(s).size).toBe(s.length);
      expect(s.every(isTowerItem)).toBe(true);
      expect([...s].sort((a, b) => TOWER_ITEM_IDS.indexOf(a) - TOWER_ITEM_IDS.indexOf(b))).toEqual(s);
      expect(shopStock("user-abc", roll)).toEqual(s);
    }
  });
  it("the next roll deals again: over many rolls every item shows, and the counter changes; another account's differs", () => {
    const seen = new Set<string>();
    const stocks = new Set<string>();
    for (let roll = 0; roll < 60; roll++) {
      const s = shopStock("user-abc", roll);
      s.forEach((id) => seen.add(id));
      stocks.add(s.join());
    }
    expect([...seen].sort()).toEqual([...TOWER_ITEM_IDS].sort());
    // (Six items, three shown: twenty counters; sixty rolls see most of them.)
    expect(stocks.size).toBeGreaterThan(10);
    const other = Array.from({ length: 20 }, (_, r) => shopStock("user-xyz", r).join());
    const mine = Array.from({ length: 20 }, (_, r) => shopStock("user-abc", r).join());
    expect(other).not.toEqual(mine);
  });
  it("drawn from the ids in a fixed order, so tuning a price (which reorders the card) never re-deals a counter (the review of #1276, nit 1)", () => {
    const ids = [...TOWER_ITEM_IDS];
    for (let roll = 0; roll < 20; roll++) expect(shopStock("user-abc", roll, [...ids].reverse())).toEqual(shopStock("user-abc", roll, ids));
  });
  it("a pool smaller than the counter shows the whole pool", () => {
    expect(shopStock("u", 0, ["cleanse", "extra-pawn"])).toEqual(["extra-pawn", "cleanse"]);
  });
});

describe("each item's state on the card (nothing hidden: greyed with why)", () => {
  const ready: TowerItemDef = { name: "X", line: "", price: 20, unlockAfter: 5, ready: true };
  it("the first that applies: Coming soon, Unlocks after floor N, carrying, not enough tickets, buy", () => {
    expect(itemState({ ...ready, ready: false }, { tickets: 999, best: 99, held: 0 })).toBe("soon");
    expect(itemState(ready, { tickets: 999, best: 4, held: 0 })).toBe("locked");
    expect(itemState(ready, { tickets: 999, best: 5, held: TOWER_SHOP.carry })).toBe("carrying");
    expect(itemState(ready, { tickets: 19, best: 5, held: 0 })).toBe("short");
    expect(itemState(ready, { tickets: 20, best: 5, held: 0 })).toBe("buy");
  });
  it("its words: Coming soon, Unlocks after floor N; none for one you can buy", () => {
    expect(itemNote({ state: "soon", unlockAfter: 0 })).toBe("Coming soon");
    expect(itemNote({ state: "locked", unlockAfter: 10 })).toBe("Unlocks after floor 10");
    expect(itemNote({ state: "buy", unlockAfter: 0 })).toBeNull();
  });
  it("in this build the three piece items (step 2) and the Dice Block (Dec 6) are for sale and the rest Coming soon, whatever you hold", () => {
    const pieces = ["extra-pawn", "reinforcement-bishop", "comeback-knight"];
    const ready = [...pieces, "dice-block"];
    for (const id of TOWER_ITEM_IDS) expect(itemState(towerItem(id), { tickets: 10_000, best: 99, held: 0 }), id).toBe(ready.includes(id) ? "buy" : "soon");
    expect(Object.keys(PIECE_ITEMS).sort()).toEqual([...pieces].sort());
    for (const id of pieces) expect(isPieceItem(id) && pieceItemWait(id, 0)).toMatch(/^Wait: /);
  });
  it("the waiting words name one condition at a time, and \"down\" is the one word for being behind (the review of #1283)", () => {
    const p = TOWER_SHOP.pieces;
    expect(p.bishopBehind).toBe(2);
    expect([0, p.bishopAfter - 1, p.bishopAfter, 30].map((m) => pieceItemWait("reinforcement-bishop", m))).toEqual(["Wait: move 11", "Wait: move 11", "Wait: 2 pawns down", "Wait: 2 pawns down"]);
    expect([0, p.knightAfter - 1, p.knightAfter, 30].map((m) => pieceItemWait("comeback-knight", m))).toEqual(["Wait: move 13", "Wait: move 13", "Wait: 2 pawns down", "Wait: 2 pawns down"]);
    expect([0, 30].map((m) => pieceItemWait("extra-pawn", m))).toEqual(["Wait: a pawn lost", "Wait: a pawn lost"]);
    // (The cards say the same: "2 or more pawns down", never "behind".)
    expect(TOWER_SHOP.items["reinforcement-bishop"].line).toBe("A bishop joins your back rank if you're 2 or more pawns down after your 10th move.");
    expect(TOWER_SHOP.items["comeback-knight"].line).toBe("A knight joins your half of the board if you're 2 or more pawns down after your 12th move.");
    for (const id of TOWER_ITEM_IDS) expect(TOWER_SHOP.items[id].line, id).not.toMatch(/behind/);
  });
  it("ticketsWords", () => {
    expect([0, 1, 2, 23].map(ticketsWords)).toEqual(["0 tickets", "1 ticket", "2 tickets", "23 tickets"]);
  });
});
