import { afterEach, describe, expect, it, vi } from "vitest";
import { SHOP, boardItemId } from "@chessroyale/core";
import { buyItem, createGuest, ensureSchema, equipItem, grantReward, shopState, takeOffBoard } from "../src/accounts.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The board keeper's boards (the town shop, Dec 12; docs/decisions/2026-12-12-town-shop-boards.md): bought through the shop's one
 * purchase path (accounts.ts buyItem: one D1 batch, earned coins first), at the server's own price, always for coins (SHOP_FREE or
 * not); a rank board once you have ever reached its rank; the one on your boards saved on the account.
 */
const shop = vi.hoisted(() => ({ free: true }));
vi.mock("@chessroyale/core", async (orig) => {
  const real = await orig<typeof import("@chessroyale/core")>();
  return {
    ...real,
    get SHOP_FREE() {
      return shop.free;
    },
  };
});

const WALNUT = boardItemId("walnut");
const GOLD = boardItemId("gold-board");
const PARAGON = boardItemId("paragon-board");
const ILLUSTRIOUS = boardItemId("illustrious-board");

/** A player with this many coins. */
async function player(coins: number) {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  const { user } = await createGuest(sql, 1000, "Buyer");
  await grantReward(sql, user.id, coins, 0);
  return { sql, db, id: user.id };
}

describe("the board keeper's boards", () => {
  afterEach(() => {
    shop.free = true;
  });

  it("a basic board costs its coins even while the rest of the shop is free, and buying it twice (even at once) charges once", async () => {
    expect(shop.free).toBe(true);
    const { sql, db, id } = await player(500);
    const results = await Promise.all([buyItem(sql, id, WALNUT, 1100), buyItem(sql, id, WALNUT, 1100)]);
    expect(results.every((r) => r.ok && r.shop.owned.includes(WALNUT))).toBe(true);
    expect((await shopState(sql, id)).coins).toBe(500 - SHOP.boards.basic);
    expect((await buyItem(sql, id, WALNUT, 1200)).ok).toBe(true);
    expect((await shopState(sql, id)).coins).toBe(500 - SHOP.boards.basic);
    expect(db.prepare("SELECT COUNT(*) AS n FROM inventory WHERE user_id = ? AND item_id = ?").get(id, WALNUT)).toEqual({ n: 1 });
    // (One op in the ledger: the shop's own.)
    expect(db.prepare("SELECT COUNT(DISTINCT op_id) AS n FROM ledger WHERE reason = 'shop'").get()).toEqual({ n: 1 });
  });

  it("short of coins: refused with the line, nothing taken, nothing given", async () => {
    const { sql, id } = await player(40);
    expect(await buyItem(sql, id, WALNUT, 1100)).toEqual({ ok: false, short: true, message: `You need ${SHOP.boards.basic} coins. You have 40.` });
    const after = await shopState(sql, id);
    expect(after.coins).toBe(40);
    expect(after.owned).not.toContain(WALNUT);
  });

  it("a rank board: refused until you have ever reached its rank (your best ever, not your rank now), then for its coins", async () => {
    const { sql, db, id } = await player(2000);
    expect(await buyItem(sql, id, GOLD, 1100)).toEqual({ ok: false, message: "Reach Gold to buy." });
    // (Placed: best ever Paragon (ladder 1250), now back in Gold (900).)
    db.prepare("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, peak) VALUES (?, 1500, 80, 30, 15, 15, 0, 900, 1250)").run(id);
    expect((await buyItem(sql, id, GOLD, 1200)).ok).toBe(true);
    expect((await buyItem(sql, id, PARAGON, 1300)).ok).toBe(true);
    expect(await buyItem(sql, id, ILLUSTRIOUS, 1400)).toEqual({ ok: false, message: "Reach Illustrious to buy." });
    const after = await shopState(sql, id);
    expect(after.coins).toBe(2000 - 2 * SHOP.boards.rank);
    expect(after.owned).toEqual(expect.arrayContaining([GOLD, PARAGON]));
    expect(after.owned).not.toContain(ILLUSTRIOUS);
  });

  it("in placements: no rank yet, so no rank board", async () => {
    const { sql, db, id } = await player(2000);
    db.prepare("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, peak) VALUES (?, 1500, 80, 2, 2, 0, 0, 1300, 1300)").run(id);
    expect(await buyItem(sql, id, GOLD, 1100)).toEqual({ ok: false, message: "Reach Gold to buy." });
  });

  it("put on, saved on the account; taken off, back to the free colors; a board you don't own can't be put on", async () => {
    const { sql, id } = await player(500);
    expect((await shopState(sql, id)).board).toBeNull();
    expect(await equipItem(sql, id, WALNUT)).toEqual({ ok: false, message: "Get it first." });
    await buyItem(sql, id, WALNUT, 1100);
    const on = await equipItem(sql, id, WALNUT);
    expect(on.ok && on.shop.board).toBe(WALNUT);
    // (The God King's effect in its own slot is untouched.)
    expect(on.ok && on.shop.equipped.king).toBe("king-holy");
    expect((await shopState(sql, id)).board).toBe(WALNUT);
    expect((await takeOffBoard(sql, id)).board).toBeNull();
    expect((await shopState(sql, id)).owned).toContain(WALNUT);
  });
});
