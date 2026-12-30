import { afterEach, describe, expect, it, vi } from "vitest";
import { RANDOM_BOARD, SHOP, boardItemId } from "@chessroyale/core";
import { buyItem, createGuest, ensureSchema, equipItem, grantReward, profile, schemaParts, setBoard, shopState, takeOffBoard } from "../src/accounts.ts";
import { clausCrateWon, equipLocker, grantClausCrate } from "../src/locker.ts";
import { returnItem } from "../src/purchases.ts";
import { releaseClausHold } from "../src/santa-match.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The board keeper's boards (the town shop, Dec 12; docs/decisions/2026-12-12-town-shop-boards.md): bought through the shop's one
 * purchase path (accounts.ts buyItem: one D1 batch, earned coins first), at the server's own price, always for coins (SHOP_FREE or
 * not); a rank board once you have ever reached its rank; a winter board once you have beaten Santa (Dec 19); the one on your boards
 * saved on the account.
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
const SNOW = boardItemId("snow");
const PEPPERMINT = boardItemId("peppermint");

/** A player with this many coins. */
async function player(coins: number) {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  const { user } = await createGuest(sql, 1000, "Buyer");
  await grantReward(sql, user.id, coins, 0);
  return { sql, db, id: user.id, user };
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

  it("a winter board (Dec 19): refused until the account has beaten Santa (its Claus Crate granted; a held win once released), whatever its rank; then for a basic board's coins; the profile says so", async () => {
    const { sql, db, id, user } = await player(2000);
    const LOCKED = { ok: false, message: "Complete the Holiday Dungeon to unlock." };
    expect(await buyItem(sql, id, SNOW, 1100)).toEqual(LOCKED);
    expect((await profile(sql, user)).beatSanta).toBe(false);
    // (The top rank unlocks every rank board, never a winter board.)
    db.prepare("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, peak) VALUES (?, 2600, 60, 40, 30, 10, 0, 2600, 2600)").run(id);
    expect(await buyItem(sql, id, SNOW, 1200)).toEqual(LOCKED);
    // (Another account's win unlocks nothing here.)
    const other = await createGuest(sql, 1000, "Other");
    expect(await grantClausCrate(sql, other.user.id, "lobby:OTHER:1", 1250)).toEqual({ granted: true });
    expect(await buyItem(sql, id, SNOW, 1260)).toEqual(LOCKED);
    // (A win held for a person: still locked, until it's released and the crate granted.)
    db.prepare("INSERT INTO claus_crate_holds (user_id, match_id, held_at, why) VALUES (?, 'lobby:HELD:1', 1300, 'a test hold')").run(id);
    expect(await buyItem(sql, id, SNOW, 1310)).toEqual(LOCKED);
    expect(await clausCrateWon(sql, id)).toBe(false);
    expect(await releaseClausHold(sql, id, "admin:a@example.com", "Looked at it: a clean win.", 1400)).toEqual({ ok: true, granted: true });
    expect(await clausCrateWon(sql, id)).toBe(true);
    expect((await profile(sql, user)).beatSanta).toBe(true);
    // (Unlocked: each for a basic board's coins, and like every keeper's board it's in the shop's inventory, never a locker copy.)
    expect((await buyItem(sql, id, SNOW, 1500)).ok).toBe(true);
    expect((await buyItem(sql, id, PEPPERMINT, 1510)).ok).toBe(true);
    const after = await shopState(sql, id);
    expect(after.coins).toBe(2000 - 2 * SHOP.boards.basic);
    expect(after.owned).toEqual(expect.arrayContaining([SNOW, PEPPERMINT]));
    expect(db.prepare("SELECT COUNT(*) AS n FROM items WHERE user_id = ?").get(id)).toEqual({ n: 0 });
    expect((await equipItem(sql, id, SNOW)).ok).toBe(true);
    expect((await shopState(sql, id)).board).toBe(SNOW);
  });

  it("a win straight to the crate unlocks them too; the check never makes a ledger id for an account without one", async () => {
    const { sql, db, id } = await player(500);
    // (A new account, nothing in the ledger yet: asked, it still has no ledger id.)
    const fresh = (await createGuest(sql, 1000, "Fresh")).user.id;
    expect(await clausCrateWon(sql, fresh)).toBe(false);
    expect(db.prepare("SELECT COUNT(*) AS n FROM ledger_accounts WHERE user_id = ?").get(fresh)).toEqual({ n: 0 });
    expect(await clausCrateWon(sql, id)).toBe(false);
    expect(await grantClausCrate(sql, id, "lobby:WIN:1", 1100)).toEqual({ granted: true });
    expect(await clausCrateWon(sql, id)).toBe(true);
    expect((await buyItem(sql, id, PEPPERMINT, 1200)).ok).toBe(true);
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

  it("a crate board (Dec 19): its copy goes on your boards in the same row, one board at a time; gone from the locker, it's off; never anyone else's copy, never a worn slot", async () => {
    const { sql, db, id } = await player(500);
    const copy = (cid: string, user: string, def: string) =>
      sql.run("INSERT INTO items (id, user_id, def, color, blemish, seed, crate, created_at) VALUES (?, ?, ?, 'holly', 20, 7, 'claus-1', 900)", cid, user, def);
    await copy("xmas-1", id, "christmas-board");
    await copy("sleigh-1", id, "santas-sleigh");
    const on = await equipItem(sql, id, "xmas-1");
    expect(on.ok && on.shop.board).toBe("xmas-1");
    expect((await shopState(sql, id)).board).toBe("xmas-1");
    // (One board at a time: a keeper's board takes its place, and the crate board takes the keeper's.)
    await buyItem(sql, id, WALNUT, 1100);
    expect(((await equipItem(sql, id, WALNUT)) as { shop: { board: string } }).shop.board).toBe(WALNUT);
    expect(((await equipItem(sql, id, "xmas-1")) as { shop: { board: string } }).shop.board).toBe("xmas-1");
    // (Not a board: refused, as any item the shop doesn't sell.)
    expect(await equipItem(sql, id, "sleigh-1")).toEqual({ ok: false, message: "That item isn't in the shop." });
    // (Someone else's copy: refused; yours stays on.)
    const other = await createGuest(sql, 1000, "Other");
    await copy("xmas-2", other.user.id, "christmas-board");
    expect(await equipItem(sql, id, "xmas-2")).toEqual({ ok: false, message: "That item isn't in the shop." });
    expect((await shopState(sql, id)).board).toBe("xmas-1");
    // (An admin copy: an admin's only.)
    expect((await equipItem(sql, id, "admin:christmas-board")).ok).toBe(false);
    expect(((await equipItem(sql, id, "admin:christmas-board", true)) as { shop: { board: string } }).shop.board).toBe("admin:christmas-board");
    expect((await shopState(sql, id)).board).toBeNull();
    await equipItem(sql, id, "xmas-1");
    // (Its copy gone from your locker some other way: the row names no copy of yours, so your boards are back to your free colors. A
    // trade or a delete takes the row too since Dec 21: trades.test.ts, "a crate board on your boards".)
    db.prepare("UPDATE items SET user_id = ? WHERE id = 'xmas-1'").run(other.user.id);
    expect((await shopState(sql, id)).board).toBeNull();
    // (Taken off: the row goes.)
    db.prepare("UPDATE items SET user_id = ? WHERE id = 'xmas-1'").run(id);
    expect((await shopState(sql, id)).board).toBe("xmas-1");
    expect((await takeOffBoard(sql, id)).board).toBeNull();
    // (Never in a worn slot: the locker refuses "board", so no look anyone sees carries one.)
    expect(await equipLocker(sql, id, "board", "xmas-1")).toEqual({ ok: false, message: "No such slot." });
  });

  describe("a board for White and a board for Black (Dec 30)", () => {
    const OAK = "board-slate";
    /** An account with Walnut, Oak and a Santa's Board copy. */
    const owner = async () => {
      const p = await player(1000);
      await buyItem(p.sql, p.id, WALNUT, 1100);
      await buyItem(p.sql, p.id, OAK, 1110);
      await p.sql.run("INSERT INTO items (id, user_id, def, color, blemish, seed, crate, created_at) VALUES ('xmas-1', ?, 'christmas-board', 'holly', 20, 7, 'claus-1', 900)", p.id);
      const boards = async () => (await shopState(p.sql, p.id)).boards;
      return { ...p, boards };
    };

    it("the board an account had before is on both, and a pick for one color leaves the other's", async () => {
      const { sql, id, boards } = await owner();
      expect(await boards()).toEqual({ w: null, b: null });
      // (As the server before Dec 30 stored it: one row, "board".)
      await sql.run("INSERT INTO equipped (user_id, slot, item_id) VALUES (?, 'board', ?)", id, WALNUT);
      expect(await boards()).toEqual({ w: WALNUT, b: WALNUT });
      expect(await setBoard(sql, id, "w", OAK)).toMatchObject({ ok: true, shop: { board: OAK, boards: { w: OAK, b: WALNUT } } });
      expect(await setBoard(sql, id, "b", "xmas-1")).toMatchObject({ ok: true, shop: { boards: { w: OAK, b: "xmas-1" } } });
      // (White's free: Black's stays; and the other way.)
      expect(await setBoard(sql, id, "w", null)).toMatchObject({ ok: true, shop: { board: null, boards: { w: null, b: "xmas-1" } } });
      expect(await setBoard(sql, id, "both", OAK)).toMatchObject({ ok: true, shop: { boards: { w: OAK, b: OAK } } });
      expect(await setBoard(sql, id, "b", null)).toMatchObject({ ok: true, shop: { boards: { w: OAK, b: null } } });
      expect(await setBoard(sql, id, "both", null)).toMatchObject({ ok: true, shop: { boards: { w: null, b: null } } });
      // (White alone picked from nothing: Black stays free.)
      expect(await setBoard(sql, id, "w", WALNUT)).toMatchObject({ ok: true, shop: { boards: { w: WALNUT, b: null } } });
    });

    it('"?" for either or both; an app from before sees no board of White\'s, not a word it doesn\'t know', async () => {
      const { sql, id } = await owner();
      expect(await setBoard(sql, id, "w", RANDOM_BOARD)).toMatchObject({ ok: true, shop: { board: null, boards: { w: RANDOM_BOARD, b: null } } });
      expect(await setBoard(sql, id, "b", WALNUT)).toMatchObject({ ok: true, shop: { board: null, boards: { w: RANDOM_BOARD, b: WALNUT } } });
      expect(await setBoard(sql, id, "both", RANDOM_BOARD)).toMatchObject({ ok: true, shop: { boards: { w: RANDOM_BOARD, b: RANDOM_BOARD } } });
      // (A schema run's clean-up of old crate board rows leaves it.)
      for (const cleanup of schemaParts.AFTER_COLUMNS.filter((s) => s.startsWith("DELETE FROM equipped"))) await sql.run(cleanup);
      expect((await shopState(sql, id)).boards).toEqual({ w: RANDOM_BOARD, b: RANDOM_BOARD });
    });

    it("an app from before Dec 30 still open: its Put on and its free pick are for both colors", async () => {
      const { sql, id, boards } = await owner();
      await setBoard(sql, id, "w", OAK);
      await setBoard(sql, id, "b", "xmas-1");
      expect(await equipItem(sql, id, WALNUT)).toMatchObject({ ok: true, shop: { board: WALNUT, boards: { w: WALNUT, b: WALNUT } } });
      await setBoard(sql, id, "b", OAK);
      expect(await takeOffBoard(sql, id)).toMatchObject({ board: null, boards: { w: null, b: null } });
      expect(await boards()).toEqual({ w: null, b: null });
    });

    it("another device's pick landing right after this one: it stands, and this one isn't refused", async () => {
      const { sql, id } = await owner();
      let other: (() => Promise<unknown>) | null = () => setBoard(sql, id, "b", "xmas-1");
      const raced = { ...sql, batch: async (s: Parameters<typeof sql.batch>[0]) => {
        await sql.batch(s);
        const go = other;
        other = null;
        await go?.();
      } };
      expect(await setBoard(raced, id, "both", OAK)).toMatchObject({ ok: true, shop: { boards: { w: OAK, b: "xmas-1" } } });
    });

    it("a board returned for its coins leaves the place it was in, the other stays, and it isn't back on when bought again", async () => {
      const { sql, id, boards } = await owner();
      await setBoard(sql, id, "w", WALNUT);
      await setBoard(sql, id, "b", OAK);
      expect(await returnItem(sql, id, OAK, 1200)).toEqual({ ok: true, coins: SHOP.boards.basic });
      expect(await boards()).toEqual({ w: WALNUT, b: null });
      expect((await buyItem(sql, id, OAK, 1300)).ok).toBe(true);
      expect(await boards()).toEqual({ w: WALNUT, b: null });
      // (On both, from one row: off both.)
      await setBoard(sql, id, "both", OAK);
      expect((await returnItem(sql, id, OAK, 1400)).ok).toBe(true);
      expect((await buyItem(sql, id, OAK, 1500)).ok).toBe(true);
      expect(await boards()).toEqual({ w: null, b: null });
    });

    it("each place takes only what you own, and a refusal changes nothing", async () => {
      const { sql, id, boards } = await owner();
      await setBoard(sql, id, "w", OAK);
      await setBoard(sql, id, "b", WALNUT);
      const other = await createGuest(sql, 1000, "Other");
      await sql.run("INSERT INTO items (id, user_id, def, color, blemish, seed, crate, created_at) VALUES ('xmas-2', ?, 'christmas-board', 'holly', 20, 7, 'claus-1', 900)", other.user.id);
      for (const place of ["w", "b", "both"]) {
        expect(await setBoard(sql, id, place, SNOW)).toEqual({ ok: false, message: "Get it first." });
        for (const item of ["xmas-2", "admin:christmas-board", "king-holy", "", 7, undefined, {}]) expect(await setBoard(sql, id, place, item)).toEqual({ ok: false, message: "That item isn't in the shop." });
      }
      for (const place of ["white", null, undefined, 1]) expect((await setBoard(sql, id, place, OAK)).ok).toBe(false);
      expect(await boards()).toEqual({ w: OAK, b: WALNUT });
      expect(await setBoard(sql, id, "b", "admin:christmas-board", true)).toMatchObject({ ok: true, shop: { boards: { w: OAK, b: "admin:christmas-board" } } });
    });
  });
});
