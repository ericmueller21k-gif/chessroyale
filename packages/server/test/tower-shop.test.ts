import { describe, expect, it, vi } from "vitest";
import { BATTLE_TOWER, TOWER_ITEM_IDS, TOWER_SHOP, finishFloor, floorTickets, newRun, sellPrice, shopStock, towerItem, towerPool, type TowerItemDef, type TowerItemId } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { ledgerAccount, ledgerMismatches } from "../src/ledger.ts";
import { commitPartyFloor, finishTowerFloor, newTowerRun, partyFloorWrite, preparePartyFloor, startTowerFloor, stopTower, type Fight } from "../src/tower.ts";
import { buyTowerItem, payTickets, refreshTowerShop, sellTowerItem, shopRoll, ticketsOf, towerShopState } from "../src/tower-shop.ts";
import { writeTowerEnds } from "../src/lobby-do.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));

/**
 * The Battle Tower's Tickets and the seal's shop (Eric, Dec 5; server tower-shop.ts; docs/decisions/2026-12-05-tower-tickets.md): a floor
 * won pays its tickets once however often its result is sent or written, a loss pays none, the counter re-rolls only with a floor cleared,
 * the buy path (built now, every item "Coming soon" until steps 2 to 4 switch them on), and the wallet's ledger, merge, download and erase.
 */
const T0 = 1_800_000_000_000;
const SEC = 1000;
const POOL = towerPool();
const MIN_WIN = BATTLE_TOWER.soloWinMinSeconds * SEC;

async function world() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  return sql;
}
const guest = async (sql: Sql, now = T0) => (await createGuest(sql, now, "Player")).user;
const signedIn = async (sql: Sql, email: string, now = T0) => signInWithIdentity(sql, await guest(sql, now), "email", email, {}, now);
const roll = async (sql: Sql, userId: string) => (await sql.first<{ roll: number }>("SELECT roll FROM tower_shop WHERE user_id = ?", userId))?.roll ?? 0;
const body = <T = Record<string, unknown>>(a: { body: Record<string, unknown> }) => a.body as T;
/** A floor of the account's ended elsewhere (another device, a party's room): the counter's roll moves on, as a floor's end moves it. */
const moveRoll = async (sql: Sql, userId: string, now = T0) => {
  const m = shopRoll(userId, now);
  await sql.run(m.sql, ...m.params);
};
/** Every item ready (phase B's switch), the prices and unlocks as set. */
const ready = (id: TowerItemId): TowerItemDef => ({ ...towerItem(id), ready: true });
const stockOf = (seed: string, roll: number, draw: 0 | 1, best: number, floor = 1) => shopStock(seed, roll, draw, { best, floor }, TOWER_ITEM_IDS, ready);

/** A run begun and its floor 1 started: the floor's id. */
async function floorUnderWay(sql: Sql, userId: string, now = T0): Promise<string> {
  expect((await newTowerRun(sql, userId, now, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
  return body<{ fight: { id: string } }>(await startTowerFloor(sql, userId, now + 1, { pool: POOL })).fight.id;
}
/** The next floor of the open run started: its id and number. */
async function nextFloor(sql: Sql, userId: string, now: number) {
  const s = body<{ fight: { id: string }; floor: number }>(await startTowerFloor(sql, userId, now, { pool: POOL }));
  return { id: s.fight.id, floor: s.floor };
}
const finish = (sql: Sql, userId: string, fight: string, outcome: "won" | "lost" | "drawn", now: number, signedInOnly?: boolean) =>
  finishTowerFloor(sql, userId, now, { fight, outcome }, { pool: POOL, minWinMs: MIN_WIN, ...(signedInOnly ? { signedInOnly } : {}) });

describe("a floor won pays its tickets, once (Eric, Dec 5: earned per floor won, more on higher floors, 0 on a loss)", () => {
  it("floor 1 won: floorTickets(1) in, the answer says what it paid and what you have; the counter re-rolls once", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const fight = await floorUnderWay(sql, ann.id);
    const a = await finish(sql, ann.id, fight, "won", T0 + 1 + MIN_WIN);
    expect(a.status).toBe(200);
    expect(a.body.tickets).toEqual({ earned: floorTickets(1), total: floorTickets(1) });
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(1));
    expect(await roll(sql, ann.id)).toBe(1);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("the same result sent again (a retry whose answer was lost, two tabs) pays nothing more and answers what the first paid", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const fight = await floorUnderWay(sql, ann.id);
    await finish(sql, ann.id, fight, "won", T0 + 1 + MIN_WIN);
    for (let i = 0; i < 3; i++) {
      const again = await finish(sql, ann.id, fight, "won", T0 + 2 + MIN_WIN + i);
      expect(again.status).toBe(200);
      expect(again.body.tickets).toEqual({ earned: floorTickets(1), total: floorTickets(1) });
    }
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(1));
    expect(await roll(sql, ann.id)).toBe(1);
    // (And payTickets itself, called again for the floor: nothing more.)
    expect(await payTickets(sql, ann.id, { fight, floor: 1, now: T0 + 9 * MIN_WIN })).toEqual({ earned: floorTickets(1), total: floorTickets(1) });
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(1));
  });

  it("the result and its tickets are one batch: a failed pay takes nothing, the win sent again takes and pays it, and a later floor never loses it (the review of #1276, M1)", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const f1 = await floorUnderWay(sql, ann.id);
    // (Floor 1's finish: the batch with its tickets fails (a D1 error, the Worker dropped mid-request).)
    const batch = sql.batch.bind(sql);
    let fail = true;
    sql.batch = async (s) => {
      if (fail && s.some((x) => JSON.stringify(x.params).includes("tower-tickets:"))) {
        fail = false;
        throw new Error("D1 hiccup");
      }
      return batch(s);
    };
    let t = T0 + 1 + MIN_WIN;
    await expect(finish(sql, ann.id, f1, "won", t)).rejects.toThrow("D1 hiccup");
    expect([await ticketsOf(sql, ann.id), await roll(sql, ann.id)]).toEqual([0, 0]);
    // (Nothing was taken: a start (a second device) answers floor 1 still under way, never floor 2.)
    expect(await nextFloor(sql, ann.id, ++t)).toEqual({ id: f1, floor: 1 });
    // (Its win sent again takes the result and pays it, once.)
    const again = await finish(sql, ann.id, f1, "won", ++t);
    expect(again.status).toBe(200);
    expect(again.body.tickets).toEqual({ earned: floorTickets(1), total: floorTickets(1) });
    // (The reviewer's case: floor 2 started and won, then floor 1's win sent again. Floor 2's result is the row's last now, so it's refused,
    // but the wallet holds both floors' tickets.)
    const f2 = await nextFloor(sql, ann.id, ++t);
    expect(f2.floor).toBe(2);
    expect((await finish(sql, ann.id, f2.id, "won", (t += MIN_WIN))).body.tickets).toEqual({ earned: floorTickets(2), total: floorTickets(1) + floorTickets(2) });
    expect((await finish(sql, ann.id, f1, "won", ++t)).status).toBe(409);
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(1) + floorTickets(2));
    expect(await roll(sql, ann.id)).toBe(2);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a loss, a draw or a win refused (too soon) pays none; the loss and the draw end their floors, so the counter moves on (v2); higher floors pay more", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    let t = T0;
    const f1 = await floorUnderWay(sql, ann.id, t);
    // (Too soon: refused, the floor still under way, nothing paid.)
    expect((await finish(sql, ann.id, f1, "won", t + 2)).status).toBe(409);
    expect(await ticketsOf(sql, ann.id)).toBe(0);
    expect((await finish(sql, ann.id, f1, "lost", (t += MIN_WIN))).body.tickets).toBeUndefined();
    const f2 = await nextFloor(sql, ann.id, ++t);
    expect((await finish(sql, ann.id, f2.id, "drawn", (t += MIN_WIN))).body.tickets).toBeUndefined();
    expect(await ticketsOf(sql, ann.id)).toBe(0);
    expect(await roll(sql, ann.id)).toBe(2);
    // (The admin's jump's way to a high floor: the run's deal there, then floor 31 won pays floorTickets(31).)
    let run = newRun(4242, POOL);
    for (let f = 1; f < 31; f++) run = finishFloor(run, "won", POOL);
    await sql.run("UPDATE tower_runs SET floor = 31, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: run.floors, deck: run.deck, decks: run.decks }), ann.id);
    const f31 = await nextFloor(sql, ann.id, ++t);
    expect(f31.floor).toBe(31);
    expect((await finish(sql, ann.id, f31.id, "won", (t += MIN_WIN))).body.tickets).toEqual({ earned: floorTickets(31), total: floorTickets(31) });
    expect(floorTickets(31)).toBeGreaterThan(floorTickets(1));
  });

  it("where signing in is set up, a guest earns none (as XP and boss tokens); a signed-in account does", async () => {
    const sql = await world();
    const g = await guest(sql);
    const fight = await floorUnderWay(sql, g.id);
    const a = await finish(sql, g.id, fight, "won", T0 + 1 + MIN_WIN, true);
    expect(a.status).toBe(200);
    expect(a.body.tickets).toBeUndefined();
    expect(await ticketsOf(sql, g.id)).toBe(0);
    const ann = await signedIn(sql, "ann@example.com");
    const f = await floorUnderWay(sql, ann.id);
    expect((await finish(sql, ann.id, f, "won", T0 + 1 + MIN_WIN, true)).body.tickets).toEqual({ earned: floorTickets(1), total: floorTickets(1) });
  });

  it("a party floor won: each member's own tickets, paid before their copy is written; the room's retry pays nothing more; a loss none", async () => {
    const sql = await world();
    const now = Date.now();
    const [ann, bo] = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now)];
    const read = await preparePartyFloor(sql, [ann.id, bo.id], now, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    const fight: Fight = { id: "f00000000000000077", startedAt: now, lobby: "FLOOR" };
    expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
    const rec = { code: "FLOOR", towerQueue: [ann.id, bo.id].map((uid) => ({ fight: fight.id, end: { uid, outcome: "won" as const } })) } as unknown as LobbyRecord;
    expect(await writeTowerEnds({ sql, paused: false, off: [] }, rec, now + 1000, async () => undefined)).toEqual({ written: 2, failure: null });
    expect([await ticketsOf(sql, ann.id), await ticketsOf(sql, bo.id)]).toEqual([floorTickets(1), floorTickets(1)]);
    expect([await roll(sql, ann.id), await roll(sql, bo.id)]).toEqual([1, 1]);
    // (The room writing Ann's end again (its retry): her copy has moved on, nothing more paid.)
    await partyFloorWrite(sql, now + 2000, fight.id, { uid: ann.id, outcome: "won" }, { pool: POOL, tickets: (uid, f, floor) => payTickets(sql, uid, { fight: f, floor, now: now + 2000 }) });
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(1));
    // (Floor 2 lost by the party: no tickets.)
    const read2 = await preparePartyFloor(sql, [ann.id, bo.id], now + 3000, { pool: POOL });
    if (!read2.ok) throw new Error("refused");
    const fight2: Fight = { id: "f00000000000000078", startedAt: now + 3000, lobby: "FLOOR2" };
    expect(await commitPartyFloor(sql, read2.prep, fight2, now + 3000, new Set())).toBe(true);
    const rec2 = { code: "FLOOR2", towerQueue: [ann.id, bo.id].map((uid) => ({ fight: fight2.id, end: { uid, outcome: "lost" as const } })) } as unknown as LobbyRecord;
    await writeTowerEnds({ sql, paused: false, off: [] }, rec2, now + 4000, async () => undefined);
    expect([await ticketsOf(sql, ann.id), await ticketsOf(sql, bo.id)]).toEqual([floorTickets(1), floorTickets(1)]);
    // (A loss ends the floor too: each member's counter moves on (v2), once, the room's retry never twice.)
    expect([await roll(sql, ann.id), await roll(sql, bo.id)]).toEqual([2, 2]);
    await partyFloorWrite(sql, now + 5000, fight2.id, { uid: bo.id, outcome: "lost" }, { pool: POOL });
    expect(await roll(sql, bo.id)).toBe(2);
    for (const u of [ann, bo]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });
});

describe("the seal's counter (Eric, Dec 5 and 6: three items drawn by weight, a new counter after every floor, seeded on the server)", () => {
  it("the same three every read, reloads included; any floor's end (a win, a loss, a counted leave) deals the next roll's; a free leave doesn't", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const first = await towerShopState(sql, ann.id, 99, ready);
    const seed = (await ledgerAccount(sql, ann.id))!.account;
    expect([first.roll, first.draw, first.refresh]).toEqual([0, 0, "free"]);
    expect(first.items.map((i) => i.id)).toEqual(stockOf(seed, 0, 0, 99));
    expect((await towerShopState(sql, ann.id, 99, ready)).items).toEqual(first.items);
    expect(first.items).toHaveLength(TOWER_SHOP.show);
    let t = T0;
    const f1 = await floorUnderWay(sql, ann.id, t);
    // (A floor under way: the deepest open climb's floor weighs the rarer tiers (1 here), and nothing can be sold meanwhile.)
    expect((await towerShopState(sql, ann.id, 99, ready)).busy).toBe(true);
    await finish(sql, ann.id, f1, "lost", (t += MIN_WIN));
    expect((await towerShopState(sql, ann.id, 99, ready)).roll).toBe(1);
    const f2 = await nextFloor(sql, ann.id, ++t);
    await finish(sql, ann.id, f2.id, "won", (t += MIN_WIN));
    const after = await towerShopState(sql, ann.id, 99, ready);
    expect([after.roll, after.busy]).toEqual([2, false]);
    expect(after.items.map((i) => i.id)).toEqual(stockOf(seed, 2, 0, 99, 3));
    expect(after.tickets).toBe(floorTickets(2));
    // (Floor 3: left free (before your 2nd move): as if it never began, the counter as it was; then left after 5 moves, counted: it moves.)
    const f3 = await nextFloor(sql, ann.id, ++t);
    expect(body<{ stopped: string }>(await stopTower(sql, ann.id, ++t, { fight: f3.id, moves: 0 }, { pool: POOL })).stopped).toBe("free");
    expect(await roll(sql, ann.id)).toBe(2);
    const f3b = await nextFloor(sql, ann.id, ++t);
    expect(body<{ stopped: string }>(await stopTower(sql, ann.id, ++t, { fight: f3b.id, moves: 5 }, { pool: POOL })).stopped).toBe("lost");
    expect(await roll(sql, ann.id)).toBe(3);
  });

  it("drawn from the account's ledger id (random, private), never its public id, which anyone could draw it from (the review of #1276, m2)", async () => {
    const sql = await world();
    const g = await guest(sql);
    // (A ledger id whose counter differs from the one the public id would draw, made before the first read.)
    const seed = ["ledger-seed-a", "ledger-seed-b", "ledger-seed-c", "ledger-seed-d"].find((k) => stockOf(k, 0, 0, 99).join() !== stockOf(g.id, 0, 0, 99).join())!;
    await sql.run("INSERT INTO ledger_accounts (user_id, account) VALUES (?, ?)", g.id, seed);
    expect((await towerShopState(sql, g.id, 99, ready)).items.map((i) => i.id)).toEqual(stockOf(seed, 0, 0, 99));
    // (None made yet: the first read makes it, and every read after draws the same.)
    const h = await guest(sql);
    const s = await towerShopState(sql, h.id, 99, ready);
    expect(s.items.map((i) => i.id)).toEqual(stockOf((await ledgerAccount(sql, h.id))!.account, 0, 0, 99));
    expect((await towerShopState(sql, h.id, 99, ready)).items).toEqual(s.items);
  });

  it("in this build only what's built shows: the three piece items (step 2) and the Dice Block (Dec 6); an item not built can't be bought", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    for (let f = 0; f < 4; f++) await payTickets(sql, ann.id, { fight: `${f}`.repeat(18), floor: 99, now: T0 });
    const built: string[] = ["extra-pawn", "reinforcement-bishop", "comeback-knight", "dice-block"];
    for (let r = 0; r < 6; r++) {
      const s = await towerShopState(sql, ann.id, 99);
      expect(s.items).toHaveLength(3);
      for (const i of s.items) expect(built, i.id).toContain(i.id);
      await moveRoll(sql, ann.id);
    }
    // (A new player: only the Extra Pawn is built and unlocked from the start.)
    const bo = await signedIn(sql, "bo@example.com");
    expect((await towerShopState(sql, bo.id, 0)).items.map((i) => i.id)).toEqual(["extra-pawn"]);
    const s = await towerShopState(sql, ann.id, 99);
    const a = await buyTowerItem(sql, ann.id, T0, { item: "cleanse", roll: s.roll, draw: 0, request: "req-000001" }, { best: 99 });
    expect(a).toMatchObject({ status: 409, body: { message: "The shop has new items. Take another look." } });
    expect(await ticketsOf(sql, ann.id)).toBe(4 * floorTickets(99));
  });
});

describe("the free refresh (Eric, Dec 6: \"1 refresh is free every time you go to the shop\")", () => {
  it("once a visit, on the server: three new items; a reload, a retry or a second device sees it used; the next floor's end brings a new one", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const seed = (await ledgerAccount(sql, ann.id))!.account;
    const s0 = await towerShopState(sql, ann.id, 99, ready);
    const r = await refreshTowerShop(sql, ann.id, T0, { roll: 0 }, { best: 99, items: ready });
    expect(r.status).toBe(200);
    const s1 = (r.body as { shop: Awaited<ReturnType<typeof towerShopState>> }).shop;
    expect([s1.roll, s1.draw, s1.refresh]).toEqual([0, 1, "used"]);
    expect(s1.items.map((i) => i.id)).toEqual(stockOf(seed, 0, 1, 99));
    expect(s1.items.filter((i) => s0.items.some((j) => j.id === i.id))).toEqual([]);
    // (Sent again (a double tap, a second device): the card as it is, nothing more.)
    expect(await refreshTowerShop(sql, ann.id, T0 + 1, { roll: 0 }, { best: 99, items: ready })).toMatchObject({ status: 200, body: { shop: { draw: 1, refresh: "used" } } });
    expect((await towerShopState(sql, ann.id, 99, ready)).items).toEqual(s1.items);
    // (A floor ends: a new counter and a new free refresh.)
    await moveRoll(sql, ann.id);
    expect(await towerShopState(sql, ann.id, 99, ready)).toMatchObject({ roll: 1, draw: 0, refresh: "free" });
    // (A refresh for the visit before: the shop has new items.)
    expect(await refreshTowerShop(sql, ann.id, T0 + 2, { roll: 0 }, { best: 99, items: ready })).toMatchObject({ status: 409, body: { message: "The shop has new items. Take another look." } });
    expect((await refreshTowerShop(sql, ann.id, T0 + 3, { roll: 1 }, { best: 99, items: ready })).status).toBe(200);
    // (Bad requests, and the shop resting.)
    expect((await refreshTowerShop(sql, ann.id, T0, { roll: "1" }, { best: 99 })).status).toBe(400);
    const bo = await signedIn(sql, "bo@example.com");
    expect((await refreshTowerShop(sql, bo.id, T0, { roll: 0 }, { best: 99, paused: true })).status).toBe(503);
    expect((await towerShopState(sql, bo.id, 99)).refresh).toBe("free");
  });

  it("a buy names its draw: a card read before the refresh is refused with \"new items\", nothing spent; one from after it buys", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    for (let f = 0; f < 4; f++) await payTickets(sql, ann.id, { fight: `${f}`.repeat(18), floor: 99, now: T0 });
    const before = await ticketsOf(sql, ann.id);
    const s0 = await towerShopState(sql, ann.id, 99, ready);
    await refreshTowerShop(sql, ann.id, T0, { roll: 0 }, { best: 99, items: ready });
    const s1 = await towerShopState(sql, ann.id, 99, ready);
    const old = await buyTowerItem(sql, ann.id, T0, { item: s0.items[0]!.id, roll: 0, draw: 0, request: "tap-000001" }, { best: 99, items: ready });
    expect(old).toMatchObject({ status: 409, body: { message: "The shop has new items. Take another look." } });
    expect(await ticketsOf(sql, ann.id)).toBe(before);
    const cheap = s1.items.find((i) => i.state === "buy")!;
    expect((await buyTowerItem(sql, ann.id, T0, { item: cheap.id, roll: 0, draw: 1, request: "tap-000002" }, { best: 99, items: ready })).status).toBe(200);
    expect(await ticketsOf(sql, ann.id)).toBe(before - cheap.price);
    expect((await buyTowerItem(sql, ann.id, T0, { item: cheap.id, roll: 0, draw: 2, request: "tap-000003" }, { best: 99, items: ready })).status).toBe(400);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});

describe("the buy path (built now, so step 2 only switches items on): tickets out, the item carried, once per tap", () => {
  /** An account with `n` tickets (paid as floors won would) and its counter. */
  async function holder(sql: Sql, email: string, floors: number) {
    const u = await signedIn(sql, email);
    for (let f = 1; f <= floors; f++) await payTickets(sql, u.id, { fight: `${email.length}${String(f).padStart(17, "0")}`, floor: 50, now: T0 + f });
    return u;
  }
  const buy = (sql: Sql, userId: string, item: string, roll: number, request: string, best = 99, paused = false) =>
    buyTowerItem(sql, userId, T0 + 100, { item, roll, draw: 0, request }, { best, items: ready, ...(paused ? { paused } : {}) });

  it("a buy: the price off your tickets, the item into what you carry, the ledger agreeing; the same tap again buys nothing more", async () => {
    const sql = await world();
    const ann = await holder(sql, "ann@example.com", 10);
    const before = await ticketsOf(sql, ann.id);
    const s = await towerShopState(sql, ann.id, 99, ready);
    const item = s.items[0]!;
    expect(item.state).toBe("buy");
    const a = await buy(sql, ann.id, item.id, s.roll, "tap-000001");
    expect(a.status).toBe(200);
    expect(a.body).toMatchObject({ bought: item.id, message: `You're carrying ${item.name} into your next floor.` });
    expect(await ticketsOf(sql, ann.id)).toBe(before - item.price);
    expect((a.body.shop as { held: Record<string, number> }).held).toEqual({ [item.id]: 1 });
    // (The same request again: answered as bought, nothing more taken.)
    const again = await buy(sql, ann.id, item.id, s.roll, "tap-000001");
    expect(again).toMatchObject({ status: 200, body: { bought: item.id } });
    expect(await ticketsOf(sql, ann.id)).toBe(before - item.price);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("refused, with the card as it is and why: hands full, not enough tickets, locked by floor, off the counter, a counter changed since, a bad request, the shop resting", async () => {
    const sql = await world();
    const ann = await holder(sql, "ann@example.com", 10);
    const s = await towerShopState(sql, ann.id, 99, ready);
    const [i0, i1] = s.items;
    // (Three held: TOWER_SHOP.carry. The same item twice is fine, but for one with a limit of its own.)
    for (const [k, id] of [i0!.id, i0!.id, i1!.id].entries()) expect((await buy(sql, ann.id, id, s.roll, `tap-00000${k + 1}`)).status, id).toBe(200);
    expect(await buy(sql, ann.id, s.items[2]!.id, s.roll, "tap-000010")).toMatchObject({ status: 409, body: { message: "Your hands are full" } });
    // (Not enough tickets: a poorer account.)
    const bo = await holder(sql, "bo@example.com", 0);
    const sb = await towerShopState(sql, bo.id, 99, ready);
    expect(await buy(sql, bo.id, sb.items[0]!.id, sb.roll, "tap-000003")).toMatchObject({ status: 409, body: { message: "Not enough tickets" } });
    // (Locked: an item whose unlock floor (here every one's 5) is above your best (4) never takes a slot (v2), so it isn't on the counter.)
    const cy = await holder(sql, "cy@example.com", 10);
    const sc = await towerShopState(sql, cy.id, 0, ready);
    const after5 = (id: TowerItemId): TowerItemDef => ({ ...ready(id), unlockAfter: 5 });
    expect((await towerShopState(sql, cy.id, 4, after5)).items).toEqual([]);
    expect(await buyTowerItem(sql, cy.id, T0, { item: sc.items[0]!.id, roll: sc.roll, request: "tap-000004" }, { best: 4, items: after5 })).toMatchObject({ status: 409, body: { message: "The shop has new items. Take another look." } });
    // (An item not on the counter now, and a counter changed since the card was read: "The shop has new items.")
    const off = (Object.keys(TOWER_SHOP.items) as TowerItemId[]).find((id) => !sc.items.some((i) => i.id === id))!;
    expect(await buy(sql, cy.id, off, sc.roll, "tap-000005")).toMatchObject({ status: 409, body: { message: "The shop has new items. Take another look." } });
    expect(await buy(sql, cy.id, sc.items[0]!.id, sc.roll + 1, "tap-000006")).toMatchObject({ status: 409, body: { message: "The shop has new items. Take another look." } });
    // (Bad requests, and the shop resting (PAUSE_SHOP).)
    expect((await buy(sql, cy.id, "dragon", sc.roll, "tap-000007")).status).toBe(400);
    expect((await buyTowerItem(sql, cy.id, T0, { item: sc.items[0]!.id, roll: sc.roll }, { best: 99, items: ready })).status).toBe(400);
    expect((await buy(sql, cy.id, sc.items[0]!.id, sc.roll, "tap-000008", 99, true)).status).toBe(503);
    // (While it rests, a buy that already went through, sent again, is answered as bought: the review of #1276, m4.)
    expect(await buy(sql, ann.id, i0!.id, s.roll, "tap-000001", 99, true)).toMatchObject({ status: 200, body: { bought: i0!.id } });
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("an item's own limit: a second Crystal Ball is refused \"You have one\", in the buy's own statement too", async () => {
    const sql = await world();
    const ann = await holder(sql, "ann@example.com", 20);
    const only = (id: TowerItemId): TowerItemDef => ({ ...ready(id), weight: id === "crystal-ball" ? 1_000_000 : 1 });
    const s = await towerShopState(sql, ann.id, 99, only);
    expect(s.items.map((i) => i.id)).toContain("crystal-ball");
    const go = (request: string) => buyTowerItem(sql, ann.id, T0, { item: "crystal-ball", roll: s.roll, draw: 0, request }, { best: 99, items: only });
    expect((await go("tap-000001")).status).toBe(200);
    expect(await go("tap-000002")).toMatchObject({ status: 409, body: { message: "You have one" } });
    expect((await towerShopState(sql, ann.id, 99, only)).held).toEqual({ "crystal-ball": 1 });
  });

  it("a buy the guard refuses in a race says why from the card as it is then: the item's own note, new items only when the counter moved (the review of #1276, m3)", async () => {
    const sql = await world();
    // (Something lands between the buy's own read of the card and its statement: `meanwhile`, run once just before the buy's batch.)
    const batch = sql.batch.bind(sql);
    let meanwhile: (() => Promise<unknown>) | null = null;
    sql.batch = async (list) => {
      const m = meanwhile;
      if (m && list.some((x) => JSON.stringify(x.params).includes("tower-buy:"))) {
        meanwhile = null;
        await m();
      }
      return batch(list);
    };
    const ann = await holder(sql, "ann@example.com", 10);
    const s = await towerShopState(sql, ann.id, 99, ready);
    const before = await ticketsOf(sql, ann.id);
    // (Two held; another tab's buy goes in first: this one is refused because your hands are full now.)
    for (const r of ["tap-000018", "tap-000019"]) expect((await buy(sql, ann.id, s.items[2]!.id, s.roll, r)).status).toBe(200);
    meanwhile = () => buy(sql, ann.id, s.items[1]!.id, s.roll, "tap-000020");
    expect(await buy(sql, ann.id, s.items[0]!.id, s.roll, "tap-000021")).toMatchObject({ status: 409, body: { message: "Your hands are full" } });
    expect(await ticketsOf(sql, ann.id)).toBe(before - s.items[1]!.price - 2 * s.items[2]!.price);
    // (A floor ended on another device meanwhile: the counter moved, so "new items".)
    const bo = await holder(sql, "bo@example.com", 10);
    const sb = await towerShopState(sql, bo.id, 99, ready);
    meanwhile = () => moveRoll(sql, bo.id, T0 + 60);
    expect(await buy(sql, bo.id, sb.items[0]!.id, sb.roll, "tap-000022")).toMatchObject({ status: 409, body: { message: "The shop has new items. Take another look." } });
    for (const u of [ann, bo]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("the ledger's guard holds even past the card's read: a floor ended or the refresh used between the read and the buy refuses it, nothing spent", async () => {
    const sql = await world();
    const ann = await holder(sql, "ann@example.com", 10);
    const s = await towerShopState(sql, ann.id, 99, ready);
    const before = await ticketsOf(sql, ann.id);
    // (The counter moves (a floor ended on another device, or the refresh used there) after this tap's card was read: the buy's own
    // statement sees it, though the card read in the buy itself agreed: `stale`, the buy's pre-read answered from before.)
    const real = sql.first.bind(sql);
    for (const change of [() => refreshTowerShop(sql, ann.id, T0, { roll: s.roll }, { best: 99, items: ready }), () => moveRoll(sql, ann.id, T0 + 50)]) {
      const r = (await towerShopState(sql, ann.id, 99, ready)).roll;
      const d = (await towerShopState(sql, ann.id, 99, ready)).draw;
      const item = (await towerShopState(sql, ann.id, 99, ready)).items[0]!.id;
      let once = true;
      sql.first = (async (q: string, ...p: unknown[]) => {
        if (once && q.includes("INSERT INTO ledger")) {
          once = false;
          await change();
        }
        return real(q, ...p);
      }) as typeof sql.first;
      const batch = sql.batch.bind(sql);
      sql.batch = async (list) => {
        if (once && list.some((x) => JSON.stringify(x.params).includes("tower-buy:"))) {
          once = false;
          await change();
        }
        return batch(list);
      };
      const a = await buyTowerItem(sql, ann.id, T0 + 100, { item, roll: r, draw: d, request: `tap-0000${r}${d}` }, { best: 99, items: ready });
      expect(a.status).toBe(409);
      sql.first = real;
      sql.batch = batch;
    }
    expect(await ticketsOf(sql, ann.id)).toBe(before);
  });
});

describe("selling back (Dec 6, the director's call: the seal buys any item you hold for half, rounded down)", () => {
  const sell = (sql: Sql, userId: string, item: string, request: string, paused = false) => sellTowerItem(sql, userId, T0 + 200, { item, request }, { best: 99, items: ready, ...(paused ? { paused } : {}) });
  it("half the price back and a slot free; the same tap again sells once; none held, a floor under way or the shop resting refuse it", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    for (let f = 0; f < 6; f++) await payTickets(sql, ann.id, { fight: `${f}`.repeat(18), floor: 99, now: T0 });
    const s = await towerShopState(sql, ann.id, 99, ready);
    const item = s.items.find((i) => i.state === "buy")!;
    expect((await buyTowerItem(sql, ann.id, T0, { item: item.id, roll: s.roll, draw: 0, request: "tap-000001" }, { best: 99, items: ready })).status).toBe(200);
    const before = await ticketsOf(sql, ann.id);
    const a = await sell(sql, ann.id, item.id, "sell-000001");
    expect(a).toMatchObject({ status: 200, body: { sold: item.id, message: `The seal paid you ${sellPrice(item)} tickets for ${item.name}.` } });
    expect(await ticketsOf(sql, ann.id)).toBe(before + sellPrice(item));
    expect((a.body.shop as { held: object }).held).toEqual({});
    expect(await sell(sql, ann.id, item.id, "sell-000001")).toMatchObject({ status: 200, body: { sold: item.id } });
    expect(await ticketsOf(sql, ann.id)).toBe(before + sellPrice(item));
    // (None held now.)
    expect(await sell(sql, ann.id, item.id, "sell-000002")).toMatchObject({ status: 409, body: { message: "You don't have that item now." } });
    // (Bought again, then a floor under way: what you hold is in it.)
    expect((await buyTowerItem(sql, ann.id, T0, { item: item.id, roll: s.roll, draw: 0, request: "tap-000002" }, { best: 99, items: ready })).status).toBe(200);
    await floorUnderWay(sql, ann.id, T0 + 300);
    expect(await sell(sql, ann.id, item.id, "sell-000003")).toMatchObject({ status: 409, body: { message: "Finish the floor you're playing before you sell an item." } });
    expect((await sell(sql, ann.id, item.id, "sell-000004", true)).status).toBe(503);
    expect((await sell(sql, ann.id, "dragon", "sell-000005")).status).toBe(400);
    expect((await towerShopState(sql, ann.id, 99, ready)).held).toEqual({ [item.id]: 1 });
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});

describe("the wallet's life: a guest's sign-in, the download, deleting the account", () => {
  it("a guest's tickets and carried items join the account; the account keeps its own counter; the download says them; deleting closes them", async () => {
    const sql = await world();
    // (Where signing in isn't set up (local, tests), a guest climbs and earns: their tickets move with them.)
    const g = await guest(sql);
    await payTickets(sql, g.id, { fight: "c".repeat(18), floor: 20, now: T0 });
    const ann = await signedIn(sql, "ann@example.com");
    await payTickets(sql, ann.id, { fight: "d".repeat(18), floor: 1, now: T0 });
    await payTickets(sql, ann.id, { fight: "e".repeat(18), floor: 1, now: T0 });
    await moveRoll(sql, ann.id);
    await moveRoll(sql, ann.id);
    await refreshTowerShop(sql, g.id, T0, { roll: 0 }, { best: 0 });
    const annRoll = await roll(sql, ann.id);
    const merged = await signInWithIdentity(sql, g, "email", "ann@example.com", {}, T0 + 10);
    expect(merged.id).toBe(ann.id);
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(20) + 2 * floorTickets(1));
    expect(await roll(sql, ann.id)).toBe(annRoll);
    expect(await sql.first("SELECT 1 AS x FROM tower_shop WHERE user_id = ?", g.id)).toBeNull();
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
    const d = JSON.stringify(await accountDownload(sql, merged, T0 + 15));
    expect(d).toContain('"shopRoll":2');
    expect(d).toContain('"shopRefreshed":false');
    expect(d).toContain(`"tickets":${floorTickets(20) + 2 * floorTickets(1)}`);
    await deleteAccount(sql, merged, T0 + 20);
    expect(await sql.first("SELECT 1 AS x FROM tower_shop WHERE user_id = ?", ann.id)).toBeNull();
    expect(await sql.first("SELECT 1 AS x FROM wallets WHERE user_id = ?", ann.id)).toBeNull();
    // (Closed in the ledger, naming nobody: its legs sum to zero.)
    expect((await sql.first<{ n: number }>("SELECT COALESCE(SUM(delta), 0) AS n FROM ledger WHERE asset_kind = 'tickets'"))!.n).toBe(0);
  });
});
