import { describe, expect, it } from "vitest";
import {
  BATTLE_TOWER,
  PIECE_ITEMS,
  TIER_WORDS,
  TOWER_ITEM_IDS,
  TOWER_SHOP,
  floorTickets,
  isPieceItem,
  isTowerItem,
  itemNote,
  itemState,
  moreToUnlock,
  pieceItemWait,
  refreshHasNew,
  sellPrice,
  shopPool,
  shopShelf,
  shopStock,
  shopWeight,
  ticketsWords,
  towerItem,
  type TowerItemDef,
  type TowerItemId,
} from "../src/index.ts";

/**
 * The Battle Tower's Tickets and the seal's shop (Eric, Dec 5; v2, Dec 7; core tower-shop.ts; docs/ideas/tower-shop-v2.md): a floor won
 * pays more on higher floors, the counter's three are drawn by weight from what's built and unlocked, the same for a seed, roll and draw,
 * the free refresh shows new ones, and each item's state.
 */
describe("tickets a floor pays (Eric, Dec 6: about 5 a win, a little more deeper)", () => {
  it("TOWER_SHOP.tickets: 5 on floors 1 to 20, 6 on 21 to 40, ... 9 on 81 to 99; never down a floor; 0 off the tower", () => {
    expect([1, 20, 21, 40, 41, 60, 61, 80, 81, 99].map(floorTickets)).toEqual([30, 30, 30, 30, 30, 30, 30, 30, 30, 30]);
    for (let f = 2; f <= BATTLE_TOWER.floors; f++) expect(floorTickets(f)).toBeGreaterThanOrEqual(floorTickets(f - 1));
    for (let f = 1; f <= BATTLE_TOWER.floors; f++) expect(floorTickets(f)).toBeGreaterThanOrEqual(1);
    expect([0, -1, BATTLE_TOWER.floors + 1, 1.5, NaN].map(floorTickets)).toEqual([0, 0, 0, 0, 0]);
  });
  it("TOWER_SHOP.startTickets, a climb's start tickets: a whole number, 0 or more (0 turns them off; the review of #1335, finding 1)", () => {
    expect(Number.isInteger(TOWER_SHOP.startTickets)).toBe(true);
    expect(TOWER_SHOP.startTickets).toBeGreaterThanOrEqual(0);
  });
});

/** Every item as if built: the counter's draw over the whole catalog (phase B ships the rest). */
const allReady = (id: TowerItemId): TowerItemDef => ({ ...towerItem(id), ready: true });
/** Phase A's four built items only (the Extra Pawn, the Bishop, the Knight and the Dice Block), whatever this build has ready. */
const phaseA = (id: TowerItemId): TowerItemDef => ({ ...towerItem(id), ready: ["extra-pawn", "reinforcement-bishop", "comeback-knight", "dice-block"].includes(id) });
const deep = { best: 99, floor: 1 };

describe("the catalog (docs/ideas/tower-shop-v2.md, \"The items\")", () => {
  it("20 items, each with a price, a tier and weight, an unlock floor and a use; lines of 70 characters or fewer, never \"behind\"", () => {
    expect(TOWER_ITEM_IDS).toHaveLength(20);
    for (const id of TOWER_ITEM_IDS) {
      const d = towerItem(id);
      expect(d.price, id).toBeGreaterThan(0);
      expect(d.weight, id).toBeGreaterThan(0);
      expect(Object.keys(TIER_WORDS), id).toContain(d.tier);
      expect(["start", "lands", "king", "bought"], id).toContain(d.use);
      expect(d.line.length, id).toBeLessThanOrEqual(70);
      expect(d.line, id).not.toMatch(/behind/);
    }
    // (Eric's named rows: Cleanse the staple (the heaviest weight, cheap); the queen very rare and pricey; the Crystal Ball held one at a time.)
    expect(Math.max(...TOWER_ITEM_IDS.map((id) => towerItem(id).weight))).toBe(towerItem("cleanse").weight);
    expect(towerItem("queens-return")).toMatchObject({ tier: "very-rare", weight: 1, price: 60 });
    expect(towerItem("crystal-ball").holdMax).toBe(1);
    // (The Dice Block too, Eric, Dec 9: "Only allow 1 dice block in your inventory at a time".)
    expect(towerItem("dice-block").holdMax).toBe(1);
  });
  it("the seal pays back half the price, rounded down", () => {
    expect([4, 6, 8, 15, 45, 60].map((price) => sellPrice({ price }))).toEqual([2, 3, 4, 7, 22, 30]);
  });
});

describe("the seal's counter: three items drawn by weight from what's unlocked (Dec 6: rotating, it scales)", () => {
  it("TOWER_SHOP.show distinct items of the pool, cheapest first; the same for a seed, roll, draw and facts, every time", () => {
    for (let roll = 0; roll < 50; roll++)
      for (const draw of [0, 1] as const) {
        const s = shopStock("user-abc", roll, draw, deep, TOWER_ITEM_IDS, allReady);
        expect(s).toHaveLength(TOWER_SHOP.show);
        expect(new Set(s).size).toBe(s.length);
        expect(s.every(isTowerItem)).toBe(true);
        expect([...s].sort((a, b) => TOWER_ITEM_IDS.indexOf(a) - TOWER_ITEM_IDS.indexOf(b))).toEqual(s);
        expect(shopStock("user-abc", roll, draw, deep, TOWER_ITEM_IDS, allReady)).toEqual(s);
      }
  });
  it("only what's built and unlocked takes a slot: none locked or Coming soon ever shows", () => {
    for (const best of [0, 3, 5, 10, 15])
      for (let roll = 0; roll < 40; roll++)
        for (const draw of [0, 1] as const) {
          for (const id of shopStock("u", roll, draw, { best, floor: 1 }, TOWER_ITEM_IDS, allReady)) expect(towerItem(id).unlockAfter, `${id} at best ${best}`).toBeLessThanOrEqual(best);
          for (const id of shopStock("u", roll, draw, { best, floor: 1 })) expect(towerItem(id).ready, id).toBe(true);
        }
    // (A new player in this build: three of the built ones unlocked from the start.)
    for (const id of shopStock("u", 0, 0, { best: 0, floor: 1 })) expect(towerItem(id).unlockAfter).toBe(0);
    expect(shopStock("u", 0, 0, { best: 0, floor: 1 })).toHaveLength(3);
    expect(refreshHasNew({ best: 0 })).toBe(true);
    expect(shopPool({ best: 0 }, TOWER_ITEM_IDS, allReady).sort()).toEqual(TOWER_ITEM_IDS.filter((id) => towerItem(id).unlockAfter === 0).sort());
  });
  it("the free refresh shows three new items while the pool has them, and fills from the first three only when it doesn't", () => {
    for (let roll = 0; roll < 50; roll++) {
      const first = shopStock("user-abc", roll, 0, deep, TOWER_ITEM_IDS, allReady);
      const again = shopStock("user-abc", roll, 1, deep, TOWER_ITEM_IDS, allReady);
      expect(again.filter((id) => first.includes(id))).toEqual([]);
    }
    // (Four built and unlocked (phase A's four, whatever this build has): the refresh shows the one left out, and two of the first three.)
    const four = shopPool({ best: 10 }, TOWER_ITEM_IDS, phaseA);
    expect(four).toHaveLength(4);
    for (let roll = 0; roll < 20; roll++) {
      const first = shopStock("u", roll, 0, { best: 10, floor: 1 }, TOWER_ITEM_IDS, phaseA);
      const again = shopStock("u", roll, 1, { best: 10, floor: 1 }, TOWER_ITEM_IDS, phaseA);
      expect(again).toHaveLength(3);
      expect(again.filter((id) => !first.includes(id))).toHaveLength(1);
    }
  });
  it("the refresh has something new only while the pool holds more than the three shown (the review of #1316, m2: else \"No new items\")", () => {
    // (Phase A's four: the Extra Pawn alone from the start, three by best floor 5, all four from 10.)
    expect([0, 4, 5, 9, 10, 99].map((best) => refreshHasNew({ best }, TOWER_ITEM_IDS, phaseA))).toEqual([false, false, false, false, true, true]);
    for (const best of [0, 5, 9]) for (let roll = 0; roll < 10; roll++) expect(shopStock("u", roll, 1, { best, floor: 1 }, TOWER_ITEM_IDS, phaseA)).toEqual(shopStock("u", roll, 0, { best, floor: 1 }, TOWER_ITEM_IDS, phaseA));
    expect(refreshHasNew({ best: 0 }, TOWER_ITEM_IDS, allReady)).toBe(true);
    expect(refreshHasNew({ best: 99 }, ["cleanse", "extra-pawn", "hush"], allReady)).toBe(false);
  });
  it("the next roll deals again; another account's counter differs", () => {
    const stocks = new Set<string>();
    for (let roll = 0; roll < 60; roll++) stocks.add(shopStock("user-abc", roll, 0, deep, TOWER_ITEM_IDS, allReady).join());
    expect(stocks.size).toBeGreaterThan(40);
    const other = Array.from({ length: 20 }, (_, r) => shopStock("user-xyz", r, 0, deep, TOWER_ITEM_IDS, allReady).join());
    const mine = Array.from({ length: 20 }, (_, r) => shopStock("user-abc", r, 0, deep, TOWER_ITEM_IDS, allReady).join());
    expect(other).not.toEqual(mine);
  });
  it("drawn from the ids in a fixed order, so tuning a price (which reorders the card) never re-deals a counter (the review of #1276, nit 1)", () => {
    const ids = [...TOWER_ITEM_IDS];
    for (let roll = 0; roll < 20; roll++)
      for (const draw of [0, 1] as const) expect(shopStock("user-abc", roll, draw, deep, [...ids].reverse(), allReady)).toEqual(shopStock("user-abc", roll, draw, deep, ids, allReady));
  });
  it("a pool smaller than the counter shows the whole pool", () => {
    expect(shopStock("u", 0, 0, deep, ["cleanse", "extra-pawn"], allReady)).toEqual(["cleanse", "extra-pawn"]);
    expect(shopStock("u", 0, 1, deep, ["cleanse", "extra-pawn"], allReady)).toEqual(["cleanse", "extra-pawn"]);
  });
  it("shows each item about as often as its weight says, and the rarer tiers more often deeper (weight × (1 + floor ÷ k))", () => {
    const seen = (floor: number) => {
      const n: Partial<Record<TowerItemId, number>> = {};
      for (let roll = 0; roll < 4000; roll++) for (const id of shopStock(`s${roll % 7}`, roll, 0, { best: 99, floor }, TOWER_ITEM_IDS, allReady)) n[id] = (n[id] ?? 0) + 1;
      return n;
    };
    const top = seen(1);
    // (Cleanse, the staple (16), shows far more than the Queen's Return (1), and a weight-10 common in between.)
    expect(top.cleanse!).toBeGreaterThan(top["extra-time"]!);
    expect(top["extra-time"]!).toBeGreaterThan(5 * (top["queens-return"] ?? 0));
    expect(top["queens-return"] ?? 0).toBeGreaterThan(0);
    const low = seen(60);
    // (About 1.8 times as often at floor 60 as at floor 1: with the refresh, about 1 visit in 10 there, as the design measured.)
    expect(low["queens-return"]!).toBeGreaterThan(1.5 * (top["queens-return"] ?? 0));
    expect(shopWeight(towerItem("extra-time"), 60)).toBe(towerItem("extra-time").weight);
    expect(shopWeight(towerItem("queens-return"), 66)).toBeCloseTo(3);
    expect(shopWeight(towerItem("crystal-ball"), 50)).toBeCloseTo(6);
    expect(shopWeight(towerItem("freeze"), 50)).toBeCloseTo(12);
  });
  it("the Dice Block is on about a third of counters at every floor once it's unlocked, never before (Eric, Dec 8: \"Maybe like ... a third of the shops show a dice block\")", () => {
    expect(towerItem("dice-block").chance).toBeCloseTo(1 / 3);
    // (A visit's counters: its first three and the free refresh's. The refresh never brings it when the visit's roll left it off.)
    const share = (best: number, floor: number, rolls = 3000) => {
      let on = 0;
      for (let roll = 0; roll < rolls; roll++) {
        const seen = [0, 1].flatMap((draw) => shopStock(`s${roll % 11}`, roll, draw as 0 | 1, { best, floor }));
        if (seen.includes("dice-block")) on++;
        if (!shopStock(`s${roll % 11}`, roll, 0, { best, floor }).includes("dice-block")) expect(seen, `roll ${roll}`).not.toContain("dice-block");
      }
      return on / rolls;
    };
    // (Floors 5 to 9 and from 10 drew it by weight: about 1 counter in 9. Now a third, deep or shallow, whatever else is unlocked.)
    for (const [best, floor] of [[5, 6], [9, 10], [10, 11], [30, 31], [60, 61], [98, 99]] as const) {
      const s = share(best, floor);
      expect(s, `best ${best}, floor ${floor}`).toBeGreaterThan(0.3);
      expect(s, `best ${best}, floor ${floor}`).toBeLessThan(0.37);
    }
    expect(share(4, 5, 500)).toBe(0);
    // (A counter without it is still three items, and the free refresh still shows three new ones.)
    for (let roll = 0; roll < 200; roll++) {
      const first = shopStock("user-abc", roll, 0, { best: 30, floor: 31 });
      expect(first, `roll ${roll}`).toHaveLength(3);
      expect(shopStock("user-abc", roll, 1, { best: 30, floor: 31 }).filter((id) => first.includes(id)), `roll ${roll}`).toEqual([]);
    }
  });
  it("a buy's spot is dealt one new item in place (Eric, Dec 8: \"it refreshes the item that you just bought and puts a new one in its place\"): nothing else moves, the same every time, never one shown this visit while the pool holds others, the Dice Block only if its roll put it on", () => {
    const f = { best: 30, floor: 31 };
    for (let roll = 0; roll < 300; roll++) {
      const seed = `s${roll % 7}`;
      for (const draw of [0, 1] as const) {
        const base = shopStock(seed, roll, draw, f);
        expect(shopShelf(seed, roll, draw, f, [])).toEqual(base);
        // (Six buys: one spot three times, then each spot. Each deal lands in its spot alone, new to this visit (its first three, the
        // refresh's and the deals before it): the pool at best 30 holds 17, so it never runs out.)
        const spot = roll % 3;
        const bought = [spot, spot, spot, 0, 1, 2];
        const shown = new Set([...shopStock(seed, roll, 0, f), ...base]);
        let before = base;
        for (let k = 0; k < bought.length; k++) {
          const now = shopShelf(seed, roll, draw, f, bought.slice(0, k + 1));
          const at = bought[k]!;
          expect(now.filter((_, j) => j !== at), `roll ${roll}, buy ${k}`).toEqual(before.filter((_, j) => j !== at));
          expect(shown.has(now[at]!), `roll ${roll}, buy ${k}`).toBe(false);
          expect(new Set(now).size).toBe(3);
          shown.add(now[at]!);
          before = now;
        }
        expect(shopShelf(seed, roll, draw, f, bought)).toEqual(before);
        // (Its own roll left the Dice Block off this visit: no buy deals it while anything else is new.)
        if (!shopStock(seed, roll, 0, f).includes("dice-block")) expect([...shown], `roll ${roll}`).not.toContain("dice-block");
      }
    }
  });
  it("a buy at a small pool's counter deals one shown before that isn't on the shelf; a pool no bigger than the shelf keeps the spot's item", () => {
    const only = (ids: readonly TowerItemId[]) => (id: TowerItemId): TowerItemDef => ({ ...towerItem(id), ready: ids.includes(id) });
    const f = { best: 0, floor: 1 };
    const four = only(["extra-time", "hush", "extra-pawn", "slow-start"]);
    const base = shopStock("s", 0, 0, f, TOWER_ITEM_IDS, four);
    const rest = shopPool(f, TOWER_ITEM_IDS, four).filter((id) => !base.includes(id));
    expect(rest).toHaveLength(1);
    expect(shopShelf("s", 0, 0, f, [0], TOWER_ITEM_IDS, four)).toEqual([rest[0], base[1], base[2]]);
    expect(shopShelf("s", 0, 0, f, [0, 0], TOWER_ITEM_IDS, four)).toEqual(base);
    const three = only(["extra-time", "hush", "extra-pawn"]);
    expect(shopShelf("s", 0, 0, f, [1, 2, 7, -1, 0.5], TOWER_ITEM_IDS, three)).toEqual(shopStock("s", 0, 0, f, TOWER_ITEM_IDS, three));
  });
  it("the card's foot says more items unlock until your best floor has unlocked them all", () => {
    const last = Math.max(...TOWER_ITEM_IDS.map((id) => towerItem(id).unlockAfter));
    expect([0, last - 1, last].map(moreToUnlock)).toEqual([true, true, false]);
  });
});

describe("each item's state on the card (nothing hidden: greyed with why)", () => {
  const ready: TowerItemDef = { name: "X", line: "", price: 20, tier: "common", weight: 1, use: "lands", unlockAfter: 5, ready: true };
  it("the first that applies: Coming soon, Unlocks after floor N, hands full, you have one, not enough tickets, buy", () => {
    expect(itemState({ ...ready, ready: false }, { tickets: 999, best: 99, held: 0 })).toBe("soon");
    expect(itemState(ready, { tickets: 999, best: 4, held: 0 })).toBe("locked");
    expect(TOWER_SHOP.carry).toBe(3);
    expect(itemState(ready, { tickets: 999, best: 5, held: 2 })).toBe("buy");
    expect(itemState(ready, { tickets: 999, best: 5, held: TOWER_SHOP.carry })).toBe("carrying");
    const ball = { ...ready, holdMax: 1 };
    expect(itemState(ball, { tickets: 999, best: 5, held: 1, heldOf: { "crystal-ball": 1 } }, "crystal-ball")).toBe("have");
    expect(itemState(ball, { tickets: 999, best: 5, held: 1, heldOf: { "extra-pawn": 1 } }, "crystal-ball")).toBe("buy");
    expect(itemState(ready, { tickets: 999, best: 5, held: 2, heldOf: { "extra-pawn": 2 } }, "extra-pawn")).toBe("buy");
    expect(itemState(ready, { tickets: 19, best: 5, held: 0 })).toBe("short");
    expect(itemState(ready, { tickets: 20, best: 5, held: 0 })).toBe("buy");
  });
  it("its words: Coming soon, Unlocks after floor N, Your hands are full, You have one; none for one you can buy", () => {
    expect(itemNote({ state: "soon", unlockAfter: 0 })).toBe("Coming soon");
    expect(itemNote({ state: "locked", unlockAfter: 10 })).toBe("Unlocks after floor 10");
    expect(itemNote({ state: "carrying", unlockAfter: 0 })).toBe("Your hands are full");
    expect(itemNote({ state: "have", unlockAfter: 0 })).toBe("You have one");
    expect(itemNote({ state: "buy", unlockAfter: 0 })).toBeNull();
  });
  it("in this build the piece items (step 2; v2's three, Dec 7), the Dice Block (Dec 6), phase B's and the Crystal Ball (phase C) are for sale and the rest Coming soon, whatever you hold", () => {
    const pieces = ["extra-pawn", "pawn-pair", "reinforcement-bishop", "comeback-knight", "reserve-rook", "queens-return"];
    const ready = [...pieces, "dice-block", "extra-time", "hush", "slow-start", "extra-strike", "roadblock", "freeze", "lullaby", "sleepy-bosses", "crystal-ball"];
    // (Extra Life needs your open solo climb (v2): with one, for sale too.)
    for (const id of TOWER_ITEM_IDS) expect(itemState(towerItem(id), { tickets: 10_000, best: 99, held: 0, climb: { busy: false, extra: 0 } }), id).toBe(ready.includes(id) || id === "extra-life" ? "buy" : "soon");
    // (Extra Life: no climb open, a floor of it under way, one bought already: greyed with why; it takes no slot.)
    const life = towerItem("extra-life");
    expect(["noclimb", "busy", "once", "buy"].map((x) => x)).toEqual([
      itemState(life, { tickets: 99, best: 99, held: 0 }),
      itemState(life, { tickets: 99, best: 99, held: 0, climb: { busy: true, extra: 0 } }),
      itemState(life, { tickets: 99, best: 99, held: 0, climb: { busy: false, extra: 1 } }),
      itemState(life, { tickets: 99, best: 99, held: TOWER_SHOP.carry, climb: { busy: false, extra: 0 } }),
    ]);
    expect(["noclimb", "busy", "once"].map((state) => itemNote({ state: state as never, unlockAfter: 0 }))).toEqual(["Start a climb first", "Finish your floor first", "One a climb"]);
    expect(Object.keys(PIECE_ITEMS).sort()).toEqual([...pieces].sort());
    for (const id of pieces) expect(isPieceItem(id) && pieceItemWait(id, 0)).toMatch(/^Wait: /);
  });
  it("the waiting words name one condition at a time, and \"down\" is the one word for being behind (the review of #1283)", () => {
    const p = TOWER_SHOP.pieces;
    expect(p.bishopBehind).toBe(2);
    expect([0, p.bishopAfter - 1, p.bishopAfter, 30].map((m) => pieceItemWait("reinforcement-bishop", m))).toEqual(["Wait: move 11", "Wait: move 11", "Wait: 2 pawns down", "Wait: 2 pawns down"]);
    expect([0, p.knightAfter - 1, p.knightAfter, 30].map((m) => pieceItemWait("comeback-knight", m))).toEqual(["Wait: move 13", "Wait: move 13", "Wait: 2 pawns down", "Wait: 2 pawns down"]);
    expect([0, 30].map((m) => pieceItemWait("extra-pawn", m))).toEqual(["Wait: a pawn lost", "Wait: a pawn lost"]);
    expect(pieceItemWait("pawn-pair", 30)).toBe("Wait: a pawn lost");
    expect([0, p.rookAfter, 40].map((m) => pieceItemWait("reserve-rook", m))).toEqual(["Wait: move 16", "Wait: 4 pawns down", "Wait: 4 pawns down"]);
    expect([0, p.queenAfter, 40].map((m) => pieceItemWait("queens-return", m))).toEqual(["Wait: move 13", "Wait: 6 pawns down", "Wait: 6 pawns down"]);
    // (Queen's Return: one held at a time (the design's "1 a climb", kept by holding: decision 2026-12-07-tower-shop-v2-items).)
    expect(towerItem("queens-return").holdMax).toBe(1);
    // (The cards say the same: "2 pawns down", never "behind".)
    expect(TOWER_SHOP.items["reinforcement-bishop"].line).toBe("A bishop joins your back rank when you're 2 pawns down after move 10.");
    expect(TOWER_SHOP.items["comeback-knight"].line).toBe("A knight joins your side when you're 2 pawns down after move 12.");
    for (const id of TOWER_ITEM_IDS) expect(TOWER_SHOP.items[id].line, id).not.toMatch(/behind/);
  });
  it("ticketsWords", () => {
    expect([0, 1, 2, 23].map(ticketsWords)).toEqual(["0 tickets", "1 ticket", "2 tickets", "23 tickets"]);
  });
});
