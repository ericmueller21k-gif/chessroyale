import { describe, expect, it, vi } from "vitest";
import { BATTLE_TOWER, DEFAULT_SETTINGS, TOWER_SHOP, mulberry32, towerItem, towerPool, type Settings, type TowerItemDef, type TowerItemId } from "@chessroyale/core";
import { ITEM_STEP, placedSquare, type MatchRunner } from "@chessroyale/chess";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { applyOp, cond, ledgerAccount, ledgerMismatches, leg } from "../src/ledger.ts";
import { commitPartyFloor, finishTowerFloor, newTowerRun, preparePartyFloor, startTowerFloor, stopTower, towerDownload, towerResponse, useFloorItem, type Fight } from "../src/tower.ts";
import { TOWER_SHOP_LINES, buyTowerItem, carriedItemsOf, payTickets, ticketsOf, towerShopState, useTowerItem } from "../src/tower-shop.ts";
import { writeTowerEnds } from "../src/lobby-do.ts";
import { LobbyCore, newLobbyRecord, type LobbyRecord } from "../src/lobby.ts";
import { partyLobby } from "../src/boss-party.ts";
import { library } from "./lobby-fixture.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));

/**
 * The Battle Tower's piece items on the server (Dec 5, the seal's shop, step 2; docs/decisions/2026-12-05-tower-piece-items.md): the item
 * you carry goes into your next floor (its fight and the runner's settings), it's used once when it lands (the device's call, its result's
 * `used`, or a party room's write), safely on a retry, whatever the floor's end; one that never lands stays yours; a party member's item is
 * their own; and the shop's card says when it rests.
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
const held = async (sql: Sql, userId: string) => (await sql.all<{ item: string; n: number }>("SELECT item, n FROM tower_items WHERE user_id = ? AND n > 0 ORDER BY item", userId)).map((r) => `${r.item}:${r.n}`);
const usesOf = async (sql: Sql, userId: string) => (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ledger WHERE op_id LIKE 'tower-use:%' AND op_id LIKE ?", `%:${(await ledgerAccount(sql, userId))!.account}:%`))!.n;

/** An item put in your hands through the ledger (as a buy does), without the shop. */
async function give(sql: Sql, userId: string, item: TowerItemId, n = 1) {
  const a = (await ledgerAccount(sql, userId))!;
  expect(await applyOp(sql, a, { id: `test-give:${item}:${a.account}:${Math.random()}`, reason: "test", now: T0, legs: [leg.towerItems(userId, item, n)] })).toBe("applied");
}

type Start = { fight: Fight; settings: { towerItems?: { item: string; holder: string; off?: string }[] } };
async function start(sql: Sql, userId: string, now: number): Promise<Start> {
  const s = await startTowerFloor(sql, userId, now, { pool: POOL });
  expect(s.status).toBe(200);
  return s.body as unknown as Start;
}

describe("a solo floor: the item carried in, used once when it lands", () => {
  it("goes into the floor (its fight and the runner's settings, held by `you`), and a reload's start answers the same", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "reinforcement-bishop");
    expect((await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    const s = await start(sql, ann.id, T0 + 1);
    expect(s.fight.items).toEqual(["reinforcement-bishop"]);
    expect(s.settings.towerItems).toEqual([{ item: "reinforcement-bishop", holder: "you" }]);
    // (Not used by beginning the floor: only by landing.)
    expect(await held(sql, ann.id)).toEqual(["reinforcement-bishop:1"]);
    const again = await start(sql, ann.id, T0 + 2);
    expect(again.fight).toEqual(s.fight);
    expect(again.settings.towerItems).toEqual(s.settings.towerItems);
  });

  it("lands: the device's call uses it once; the call again, the result's `used` and a stop's do nothing more; it's gone for the next floor", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "extra-pawn");
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 });
    const { fight } = await start(sql, ann.id, T0 + 1);
    for (let i = 0; i < 3; i++) expect((await useFloorItem(sql, ann.id, T0 + 100 + i, { fight: fight.id }, {})).body).toEqual({ used: true });
    expect(await held(sql, ann.id)).toEqual([]);
    expect(await usesOf(sql, ann.id)).toBe(1);
    const won = await finishTowerFloor(sql, ann.id, T0 + 1 + MIN_WIN, { fight: fight.id, outcome: "won", used: true }, { pool: POOL, minWinMs: MIN_WIN });
    expect(won.status).toBe(200);
    expect(await usesOf(sql, ann.id)).toBe(1);
    // (The next floor carries nothing.)
    const next = await start(sql, ann.id, T0 + 2 + MIN_WIN);
    expect(next.fight.items).toBeUndefined();
    expect(next.settings.towerItems).toBeUndefined();
    // (A call for a floor no longer under way: refused, nothing used.)
    expect((await useFloorItem(sql, ann.id, T0 + 3 + MIN_WIN, { fight: fight.id }, {})).status).toBe(409);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("the device's call lost: the result's `used` uses it (a floor lost after it landed still uses it), once, its retry nothing more", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "comeback-knight");
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 });
    const { fight } = await start(sql, ann.id, T0 + 1);
    const lost = () => finishTowerFloor(sql, ann.id, T0 + 1 + MIN_WIN, { fight: fight.id, outcome: "lost", used: true }, { pool: POOL, minWinMs: MIN_WIN });
    expect((await lost()).status).toBe(200);
    expect((await lost()).status).toBe(200);
    expect(await held(sql, ann.id)).toEqual([]);
    expect(await usesOf(sql, ann.id)).toBe(1);
  });

  it("a floor left after it landed uses it (the stop's `used`); one left before, or a floor that ends without it landing (the Knight never behind), keeps it for the next floor", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "comeback-knight");
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 });
    // (Won without it landing: kept.)
    const one = await start(sql, ann.id, T0 + 1);
    expect((await finishTowerFloor(sql, ann.id, T0 + 1 + MIN_WIN, { fight: one.fight.id, outcome: "won" }, { pool: POOL, minWinMs: MIN_WIN })).status).toBe(200);
    expect(await held(sql, ann.id)).toEqual(["comeback-knight:1"]);
    // (Left before your 2nd move without it landing: kept, carried into the same floor again.)
    const two = await start(sql, ann.id, T0 + 2 + MIN_WIN);
    expect(two.fight.items).toEqual(["comeback-knight"]);
    expect((await stopTower(sql, ann.id, T0 + 3 + MIN_WIN, { fight: two.fight.id, moves: 0 }, { pool: POOL })).body.stopped).toBe("free");
    expect(await held(sql, ann.id)).toEqual(["comeback-knight:1"]);
    // (Left after it landed: used.)
    const three = await start(sql, ann.id, T0 + 4 + MIN_WIN);
    expect((await stopTower(sql, ann.id, T0 + 5 + MIN_WIN, { fight: three.fight.id, moves: 20, used: true }, { pool: POOL })).body.stopped).toBe("lost");
    expect(await held(sql, ann.id)).toEqual([]);
    expect(await usesOf(sql, ann.id)).toBe(1);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a free leave never uses it (the review of #1283, finding 5): as if the floor never began, an item its landing used is given back, once, and lands again on the replay", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "extra-pawn");
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 });
    // (Landed before your 2nd move: the device's call used it; then you leave: free, so it's yours again.)
    const one = await start(sql, ann.id, T0 + 1);
    expect((await useFloorItem(sql, ann.id, T0 + 2, { fight: one.fight.id }, {})).body).toEqual({ used: true });
    expect(await held(sql, ann.id)).toEqual([]);
    const stop = await stopTower(sql, ann.id, T0 + 3, { fight: one.fight.id, moves: 1, used: true }, { pool: POOL });
    expect(stop.body.stopped).toBe("free");
    expect(await held(sql, ann.id)).toEqual(["extra-pawn:1"]);
    // (Sent again (the stop's retry, the device's call late): nothing more given or taken.)
    expect((await stopTower(sql, ann.id, T0 + 4, { fight: one.fight.id, moves: 1, used: true }, { pool: POOL })).body.stopped).toBe("between");
    expect((await useFloorItem(sql, ann.id, T0 + 4, { fight: one.fight.id }, {})).status).toBe(409);
    expect(await useTowerItem(sql, ann.id, one.fight.id, "extra-pawn", T0 + 4)).toBe(true);
    expect(await held(sql, ann.id)).toEqual(["extra-pawn:1"]);
    // (The device's call lost: the free stop's `used` takes nothing.)
    const two = await start(sql, ann.id, T0 + 5);
    expect(two.fight.items).toEqual(["extra-pawn"]);
    expect((await stopTower(sql, ann.id, T0 + 6, { fight: two.fight.id, moves: 0, used: true }, { pool: POOL })).body.stopped).toBe("free");
    expect(await held(sql, ann.id)).toEqual(["extra-pawn:1"]);
    // (The replay carries it again; landed and left after your 2nd move, it's used for good.)
    const three = await start(sql, ann.id, T0 + 7);
    expect(three.fight.items).toEqual(["extra-pawn"]);
    expect((await useFloorItem(sql, ann.id, T0 + 8, { fight: three.fight.id }, {})).body).toEqual({ used: true });
    expect((await stopTower(sql, ann.id, T0 + 9, { fight: three.fight.id, moves: 5, used: true }, { pool: POOL })).body.stopped).toBe("lost");
    expect(await held(sql, ann.id)).toEqual([]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a use for a floor no longer under way takes nothing, so a free leave's give-back never misses one (useTowerItem's `underWay`)", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "extra-pawn");
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 });
    const { fight } = await start(sql, ann.id, T0 + 1);
    // (The device's call read the floor under way, then the leave ended it before its write: refused.)
    const row = (await sql.first<{ id: string; fight: string }>("SELECT id, fight FROM tower_runs WHERE user_id = ? AND status = 'open'", ann.id))!;
    expect((await stopTower(sql, ann.id, T0 + 2, { fight: fight.id, moves: 0 }, { pool: POOL })).body.stopped).toBe("free");
    const late = cond("EXISTS (SELECT 1 FROM tower_runs WHERE id = ? AND status = 'open' AND fight = ?)", row.id, row.fight);
    expect(await useTowerItem(sql, ann.id, fight.id, "extra-pawn", T0 + 3, late)).toBe(false);
    expect(await held(sql, ann.id)).toEqual(["extra-pawn:1"]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("the free leave and its give-back are one batch (the delta review of #1283, finding 3): a write that fails takes neither, and the stop sent again gives it back; a use landing just before the leave is given back with it", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "extra-pawn");
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 });
    const one = await start(sql, ann.id, T0 + 1);
    expect((await useFloorItem(sql, ann.id, T0 + 2, { fight: one.fight.id }, {})).body).toEqual({ used: true });
    // (The leave's batch fails (a D1 error): nothing written, the floor still under way and the item still used.)
    const batch = sql.batch.bind(sql);
    let fail = true;
    sql.batch = async (list) => {
      if (fail && list.some((x) => JSON.stringify(x.params).includes("tower-back:"))) {
        fail = false;
        throw new Error("D1 down");
      }
      return batch(list);
    };
    await expect(stopTower(sql, ann.id, T0 + 3, { fight: one.fight.id, moves: 1, used: true }, { pool: POOL })).rejects.toThrow("D1 down");
    expect(fail).toBe(false);
    expect(await held(sql, ann.id)).toEqual([]);
    expect((await sql.first<{ fight: string | null }>("SELECT fight FROM tower_runs WHERE user_id = ? AND status = 'open'", ann.id))?.fight).toBeTruthy();
    // (The device sends the stop again: free, and the item given back, once.)
    expect((await stopTower(sql, ann.id, T0 + 4, { fight: one.fight.id, moves: 1, used: true }, { pool: POOL })).body.stopped).toBe("free");
    expect(await held(sql, ann.id)).toEqual(["extra-pawn:1"]);
    expect((await stopTower(sql, ann.id, T0 + 5, { fight: one.fight.id, moves: 1, used: true }, { pool: POOL })).body.stopped).toBe("between");
    expect(await held(sql, ann.id)).toEqual(["extra-pawn:1"]);
    // (The replay: the device's call lands just as the leave's write goes (after the leave read it unused): given back with the leave.)
    const two = await start(sql, ann.id, T0 + 6);
    const row = (await sql.first<{ id: string; fight: string }>("SELECT id, fight FROM tower_runs WHERE user_id = ? AND status = 'open'", ann.id))!;
    const first = sql.first.bind(sql);
    let meanwhile: (() => Promise<unknown>) | null = () => useTowerItem(sql, ann.id, two.fight.id, "extra-pawn", T0 + 7, cond("EXISTS (SELECT 1 FROM tower_runs WHERE id = ? AND status = 'open' AND fight = ?)", row.id, row.fight));
    sql.first = (async (q: string, ...params: unknown[]) => {
      const m = meanwhile;
      if (m && q.startsWith("UPDATE tower_runs")) {
        meanwhile = null;
        expect(await m()).toBe(true);
      }
      return first(q, ...params);
    }) as Sql["first"];
    expect((await stopTower(sql, ann.id, T0 + 8, { fight: two.fight.id, moves: 0 }, { pool: POOL })).body.stopped).toBe("free");
    expect(meanwhile).toBeNull();
    expect(await held(sql, ann.id)).toEqual(["extra-pawn:1"]);
    expect(await usesOf(sql, ann.id)).toBe(2);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a buy while a floor whose item landed is under way is refused, so the free leave's give-back never carries you past the limit (the delta review of #1283, finding 6)", async () => {
    const sql = await world();
    // (Every item ready but those used as they're bought (Extra Life takes no slot): each one taken from this random counter takes a slot, so
    // hands full and the mid-floor refusal read as they should (the director's call on #1318; 06ea9965 had excused Extra Life below).)
    const ready = (id: TowerItemId): TowerItemDef => ({ ...towerItem(id), ready: towerItem(id).use !== "bought" });
    const buy = (userId: string, item: string, roll: number, request: string) => buyTowerItem(sql, userId, T0 + 100, { item, roll, request }, { best: 99, items: ready });
    const rich = async (email: string) => {
      const u = await signedIn(sql, email);
      for (let f = 1; f <= 10; f++) await payTickets(sql, u.id, { fight: `${email.length}${String(f).padStart(17, "0")}`, floor: 50, now: T0 + f });
      return u;
    };
    const ann = await rich("ann@example.com");
    // (Three held: TOWER_SHOP.carry. One of each item goes into the floor: one Extra Pawn.)
    await give(sql, ann.id, "extra-pawn", TOWER_SHOP.carry);
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 });
    const one = await start(sql, ann.id, T0 + 20);
    expect(one.fight.items).toEqual(["extra-pawn"]);
    const s = await towerShopState(sql, ann.id, 99, ready);
    const tickets = await ticketsOf(sql, ann.id);
    // (Not landed yet: you hold three, so the limit refuses as ever.)
    expect(await buy(ann.id, s.items[0]!.id, s.roll, "tap-000001")).toMatchObject({ status: 409, body: { message: "Your hands are full" } });
    // (Landed: you hold two now, but a free leave would give it back: refused, with why, nothing spent.)
    expect((await useFloorItem(sql, ann.id, T0 + 21, { fight: one.fight.id }, {})).body).toEqual({ used: true });
    expect(await buy(ann.id, s.items[0]!.id, s.roll, "tap-000002")).toMatchObject({ status: 409, body: { message: TOWER_SHOP_LINES.midFloor } });
    expect(await ticketsOf(sql, ann.id)).toBe(tickets);
    // (Left free: it's back, three held, never four.)
    expect((await stopTower(sql, ann.id, T0 + 22, { fight: one.fight.id, moves: 1, used: ["extra-pawn"] }, { pool: POOL })).body.stopped).toBe("free");
    expect(await held(sql, ann.id)).toEqual([`extra-pawn:${TOWER_SHOP.carry}`]);
    // (Landed again on the replay and left counted: used for good, the floor over (the counter moves on), so a buy goes through.)
    const two = await start(sql, ann.id, T0 + 23);
    expect((await useFloorItem(sql, ann.id, T0 + 24, { fight: two.fight.id, item: "extra-pawn" }, {})).body).toEqual({ used: true });
    expect((await stopTower(sql, ann.id, T0 + 25, { fight: two.fight.id, moves: 5, used: ["extra-pawn"] }, { pool: POOL })).body.stopped).toBe("lost");
    const s2 = await towerShopState(sql, ann.id, 99, ready);
    expect(s2.roll).toBe(s.roll + 1);
    expect((await buy(ann.id, s2.items[0]!.id, s2.roll, "tap-000003")).status).toBe(200);
    // (Every item on the counter reads "carrying": each takes a slot.)
    expect((await towerShopState(sql, ann.id, 99, ready)).items.every((i) => i.state === "carrying")).toBe(true);
    // (The buy's own statement holds it too: a landing between the buy's read and its write (an item merged in and landed meanwhile)
    // refuses it, with why.)
    const bo = await rich("bo@example.com");
    await give(sql, bo.id, "comeback-knight");
    await newTowerRun(sql, bo.id, T0, { confirm: true, pool: POOL, seed: 4242 });
    const bos = await start(sql, bo.id, T0 + 30);
    const sb = await towerShopState(sql, bo.id, 99, ready);
    const boTickets = await ticketsOf(sql, bo.id);
    const batch = sql.batch.bind(sql);
    let meanwhile: (() => Promise<unknown>) | null = async () => {
      expect(await useTowerItem(sql, bo.id, bos.fight.id, "comeback-knight", T0 + 31)).toBe(true);
    };
    sql.batch = async (list) => {
      const m = meanwhile;
      if (m && list.some((x) => JSON.stringify(x.params).includes("tower-buy:"))) {
        meanwhile = null;
        await m();
      }
      return batch(list);
    };
    expect(await buy(bo.id, sb.items[0]!.id, sb.roll, "tap-000004")).toMatchObject({ status: 409, body: { message: TOWER_SHOP_LINES.midFloor } });
    expect(meanwhile).toBeNull();
    expect(await ticketsOf(sql, bo.id)).toBe(boTickets);
    for (const u of [ann, bo]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("v2: everything you hold goes in, one of each, cheapest first; each is used once by its own op; a free leave gives back each one used", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "comeback-knight");
    await give(sql, ann.id, "extra-pawn", 2);
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 });
    const one = await start(sql, ann.id, T0 + 1);
    expect(one.fight.items).toEqual(["extra-pawn", "comeback-knight"]);
    expect(one.settings.towerItems).toEqual([
      { item: "extra-pawn", holder: "you" },
      { item: "comeback-knight", holder: "you" },
    ]);
    // (Each landing's use is its own: both land, each used once however often it's sent; an item not carried in is nothing to use.)
    for (let i = 0; i < 2; i++) {
      expect((await useFloorItem(sql, ann.id, T0 + 2, { fight: one.fight.id, item: "extra-pawn" }, {})).body).toEqual({ used: true });
      expect((await useFloorItem(sql, ann.id, T0 + 3, { fight: one.fight.id, item: "comeback-knight" }, {})).body).toEqual({ used: true });
    }
    expect((await useFloorItem(sql, ann.id, T0 + 3, { fight: one.fight.id, item: "dice-block" }, {})).body).toEqual({ used: false });
    expect(await usesOf(sql, ann.id)).toBe(2);
    expect(await held(sql, ann.id)).toEqual(["extra-pawn:1"]);
    // (Left free: both given back, in the leave's own batch.)
    expect((await stopTower(sql, ann.id, T0 + 4, { fight: one.fight.id, moves: 1, used: ["extra-pawn", "comeback-knight"] }, { pool: POOL })).body.stopped).toBe("free");
    expect(await held(sql, ann.id)).toEqual(["comeback-knight:1", "extra-pawn:2"]);
    // (The replay: the Knight lands (the result's `used` alone says so: its own call lost), the pawn never does; won.)
    const two = await start(sql, ann.id, T0 + 5);
    const won = await finishTowerFloor(sql, ann.id, T0 + 5 + MIN_WIN, { fight: two.fight.id, outcome: "won", used: ["comeback-knight"] }, { pool: POOL, minWinMs: MIN_WIN });
    expect(won.status).toBe(200);
    expect(await held(sql, ann.id)).toEqual(["extra-pawn:2"]);
    // (`used: true` (an app from before v2) means the floor's one item, so never two at a guess.)
    const three = await start(sql, ann.id, T0 + 6 + MIN_WIN);
    expect(three.fight.items).toEqual(["extra-pawn"]);
    await finishTowerFloor(sql, ann.id, T0 + 6 + 2 * MIN_WIN, { fight: three.fight.id, outcome: "lost", used: true }, { pool: POOL, minWinMs: MIN_WIN });
    expect(await held(sql, ann.id)).toEqual(["extra-pawn:1"]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a free leave whose second item's use lands while it's being taken gives that one back too (read again), never the floor left with it spent", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "comeback-knight");
    await give(sql, ann.id, "extra-pawn");
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 });
    const one = await start(sql, ann.id, T0 + 1);
    expect((await useFloorItem(sql, ann.id, T0 + 2, { fight: one.fight.id, item: "extra-pawn" }, {})).body).toEqual({ used: true });
    // (The Knight's use arrives between the leave's read of what was used and its batch.)
    const batch = sql.batch.bind(sql);
    let meanwhile: (() => Promise<unknown>) | null = () => useTowerItem(sql, ann.id, one.fight.id, "comeback-knight", T0 + 3);
    sql.batch = async (list) => {
      const m = meanwhile;
      if (m && list.some((x) => JSON.stringify(x.params).includes("tower-back:"))) {
        meanwhile = null;
        await m();
      }
      return batch(list);
    };
    expect((await stopTower(sql, ann.id, T0 + 4, { fight: one.fight.id, moves: 1 }, { pool: POOL })).body.stopped).toBe("free");
    expect(meanwhile).toBeNull();
    expect(await held(sql, ann.id)).toEqual(["comeback-knight:1", "extra-pawn:1"]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a use with none held (spent on another floor meanwhile) takes nothing and never goes below zero", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "extra-pawn");
    expect(await useTowerItem(sql, ann.id, "f00000000000000001", "extra-pawn", T0)).toBe(true);
    expect(await useTowerItem(sql, ann.id, "f00000000000000002", "extra-pawn", T0)).toBe(false);
    expect(await useTowerItem(sql, ann.id, "f00000000000000001", "extra-pawn", T0)).toBe(true);
    expect(await held(sql, ann.id)).toEqual([]);
    expect(await carriedItemsOf(sql, ann.id)).toEqual([]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});

describe("Queen's Return, \"1 a climb\" (the review of #1318, m1)", () => {
  it("solo: one that landed counts on the climb by its floor's end, so a held one goes into the climb's later floors off (never in `items`, nothing to use); a free leave gives it back uncounted; a new climb takes one in again", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "queens-return");
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 });
    // (Landed, then left free: given back, and the climb hasn't had one.)
    let s = await start(sql, ann.id, T0 + 1);
    expect(s.fight.items).toEqual(["queens-return"]);
    expect((await useFloorItem(sql, ann.id, T0 + 2, { fight: s.fight.id, item: "queens-return" }, {})).body).toEqual({ used: true });
    expect((await stopTower(sql, ann.id, T0 + 3, { fight: s.fight.id, moves: 0, free: true }, { pool: POOL })).body).toMatchObject({ stopped: "free" });
    expect(await held(sql, ann.id)).toEqual(["queens-return:1"]);
    // (Landed on a floor won: counted.)
    s = await start(sql, ann.id, T0 + 4);
    expect(s.fight.items).toEqual(["queens-return"]);
    await useFloorItem(sql, ann.id, T0 + 5, { fight: s.fight.id, item: "queens-return" }, {});
    expect((await finishTowerFloor(sql, ann.id, T0 + 5 + MIN_WIN, { fight: s.fight.id, outcome: "won", used: ["queens-return"] }, { pool: POOL, minWinMs: MIN_WIN })).status).toBe(200);
    // (Another held: off on this climb, listed for the God King's menu, nothing to use.)
    await give(sql, ann.id, "queens-return");
    const next = await start(sql, ann.id, T0 + 6 + MIN_WIN);
    expect(next.fight.items).toBeUndefined();
    expect(next.fight.off).toEqual(["queens-return"]);
    expect(next.settings.towerItems).toEqual([{ item: "queens-return", holder: "you", off: "climb" }]);
    expect((await useFloorItem(sql, ann.id, T0 + 7 + MIN_WIN, { fight: next.fight.id, item: "queens-return" }, {})).body).toEqual({ used: false });
    expect((await finishTowerFloor(sql, ann.id, T0 + 7 + 2 * MIN_WIN, { fight: next.fight.id, outcome: "lost", used: ["queens-return"] }, { pool: POOL, minWinMs: MIN_WIN })).status).toBe(200);
    expect(await held(sql, ann.id)).toEqual(["queens-return:1"]);
    expect((await towerDownload(sql, ann.id)).runs).toEqual([expect.objectContaining({ queens: 1 })]);
    // (A new climb: starting over took the one held (Dec 8, round 6: items last for one climb); one bought for it goes in again.)
    await newTowerRun(sql, ann.id, T0 + 8 + 2 * MIN_WIN, { confirm: true, pool: POOL, seed: 99 });
    expect(await held(sql, ann.id)).toEqual([]);
    await give(sql, ann.id, "queens-return");
    expect((await start(sql, ann.id, T0 + 9 + 2 * MIN_WIN)).fight.items).toEqual(["queens-return"]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a party: one that landed counts on every copy whose floor counted, and the next START carries a held one in off", async () => {
    const sql = await world();
    const now = Date.now();
    const [ann, bo] = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now)];
    await give(sql, ann.id, "queens-return");
    const read = await preparePartyFloor(sql, [ann.id, bo.id], now, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    const fight: Fight = { id: "f00000000000000078", startedAt: now, lobby: "FLOOR" };
    expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
    const rec = { code: "FLOOR", towerQueue: [{ fight: fight.id, use: { uid: ann.id, item: "queens-return" } }, ...[ann.id, bo.id].map((uid) => ({ fight: fight.id, end: { uid, outcome: "won" as const } }))] } as unknown as LobbyRecord;
    expect(await writeTowerEnds({ sql, paused: false, off: [] }, rec, now + 1000, async () => undefined)).toEqual({ written: 3, failure: null });
    for (const u of [ann, bo]) expect((await towerDownload(sql, u.id)).runs, u.id).toEqual([expect.objectContaining({ kind: "party", queens: 1 })]);
    await give(sql, bo.id, "queens-return");
    const again = await preparePartyFloor(sql, [ann.id, bo.id], now + 2000, { pool: POOL, seed: 778 });
    if (!again.ok) throw new Error("refused");
    expect(again.prep.settings.towerItems).toEqual([{ item: "queens-return", holder: bo.id, off: "climb" }]);
  });
});

describe("a party member's free leave gives back the items of theirs the floor used (the review of #1318, m2)", () => {
  it("their Slow Start used as the floor began, left before the party's 2nd move: given back in the leave's batch, once; a counted end keeps it used", async () => {
    const sql = await world();
    const now = Date.now();
    const [ann, bo] = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now)];
    await give(sql, ann.id, "slow-start");
    await give(sql, bo.id, "hush");
    const read = await preparePartyFloor(sql, [ann.id, bo.id], now, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    const fight: Fight = { id: "f00000000000000079", startedAt: now, lobby: "FLOOR" };
    expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
    const queue = () =>
      [
        { fight: fight.id, use: { uid: ann.id, item: "slow-start" } },
        { fight: fight.id, use: { uid: bo.id, item: "hush" } },
        { fight: fight.id, end: { uid: ann.id, outcome: "left" as const, moves: 0 } },
        { fight: fight.id, end: { uid: bo.id, outcome: "lost" as const } },
      ] as LobbyRecord["towerQueue"];
    expect(await writeTowerEnds({ sql, paused: false, off: [] }, { code: "FLOOR", towerQueue: queue() } as unknown as LobbyRecord, now + 1000, async () => undefined)).toEqual({ written: 4, failure: null });
    expect(await held(sql, ann.id)).toEqual(["slow-start:1"]);
    expect(await held(sql, bo.id)).toEqual([]);
    // (The room's retry: nothing more.)
    await writeTowerEnds({ sql, paused: false, off: [] }, { code: "FLOOR", towerQueue: queue() } as unknown as LobbyRecord, now + 2000, async () => undefined);
    expect(await held(sql, ann.id)).toEqual(["slow-start:1"]);
    for (const u of [ann, bo]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("a host's climb: a guest's free end written after the host's end (which clears the fight) still gives back their Slow Start, once (the delta review of #1318, m-a)", async () => {
    const sql = await world();
    const now = Date.now();
    const [ann, bo, cy] = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now), await signedIn(sql, "cy@example.com", now)];
    expect((await newTowerRun(sql, ann.id, now, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    await give(sql, bo.id, "slow-start");
    await give(sql, cy.id, "slow-start");
    const floor = async (guest: string, id: string) => {
      const read = await preparePartyFloor(sql, [ann.id, guest], now, { pool: POOL, seed: 777, host: ann.id });
      if (!read.ok) throw new Error("refused");
      expect(read.prep.plan.kind).toBe("host");
      expect(read.prep.settings.towerItems).toEqual([{ item: "slow-start", holder: guest }]);
      const fight: Fight = { id, startedAt: now, lobby: "FLOOR" };
      expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
      return fight;
    };
    const write = (queue: unknown[], at: number) => writeTowerEnds({ sql, paused: false, off: [] }, { code: "FLOOR", towerQueue: queue } as unknown as LobbyRecord, at, async () => undefined);
    // (Case 1: Bo was admitted but never came. His Slow Start was used as the floor began; the room tells the host's win first, then
    // Bo's free leave.)
    const a = await floor(bo.id, "f00000000000000080");
    const first = () => [
      { fight: a.id, use: { uid: bo.id, item: "slow-start" } },
      { fight: a.id, end: { uid: ann.id, outcome: "won" as const } },
      { fight: a.id, end: { uid: bo.id, outcome: "left" as const, moves: 0 } },
    ];
    expect(await write(first(), now + 1000)).toEqual({ written: 3, failure: null });
    expect(await held(sql, bo.id)).toEqual(["slow-start:1"]);
    // (Case 2: the host leaves free at the party's first move, and Cy leaves free right after, still before its 2nd.)
    const b = await floor(cy.id, "f00000000000000081");
    const second = () => [
      { fight: b.id, use: { uid: cy.id, item: "slow-start" } },
      { fight: b.id, end: { uid: ann.id, outcome: "left" as const, moves: 1 } },
      { fight: b.id, end: { uid: cy.id, outcome: "left" as const, moves: 1 } },
    ];
    expect(await write(second(), now + 2000)).toEqual({ written: 3, failure: null });
    expect(await held(sql, cy.id)).toEqual(["slow-start:1"]);
    // (The room's retries: nothing more.)
    await write(first(), now + 3000);
    await write(second(), now + 3000);
    for (const u of [bo, cy]) expect(await held(sql, u.id)).toEqual(["slow-start:1"]);
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });
});

describe("a party member kicked before they ever came still has their floor's end (phase B's leftover, Dec 7)", () => {
  it("through the floor's room (LobbyCore): Bo, kicked mid-battle without coming, is told a free leave at the end; his Slow Start comes back and his copy's fight is cleared", async () => {
    const sql = await world();
    let now = Date.now();
    const [ann, bo] = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now)];
    await give(sql, bo.id, "slow-start");
    const uids = [ann.id, bo.id];
    const read = await preparePartyFloor(sql, uids, now, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    expect(read.prep.settings.towerItems).toEqual([{ item: "slow-start", holder: bo.id }]);
    const fight: Fight = { id: "f00000000000000082", startedAt: now, lobby: "FLOOR" };
    expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
    const overrides = JSON.parse(JSON.stringify(read.prep.settings));
    const start = { id: 1, members: uids.map((userId, seat) => ({ id: `m${seat}`, seat, pass: `pass${seat}`, userId })), bots: 0, leaderSeat: 0, boss: "", difficulty: "normal" as const };
    const core = new LobbyCore(newLobbyRecord("FLOOR", now, overrides, partyLobby(start, "TOWER", now, { fight: fight.id })), { now: () => now, send: () => undefined }, library, mulberry32(3), {
      ...DEFAULT_SETTINGS,
      ...overrides,
      boardIntroSeconds: 0,
    } as Settings);
    const advance = (ms: number) => {
      const to = now + ms;
      while (core.nextAlarm !== null && core.nextAlarm <= to) {
        now = Math.max(now, core.nextAlarm);
        core.alarm();
      }
      now = to;
    };
    // (Ann comes; Bo never does, and the floor begins without him once the wait is over: his Slow Start is used as it begins.)
    expect(core.connect(undefined, "M0", "phone", false, 1500, undefined, ann.id, null, null, false, { pass: "pass0", seat: 0 }).ok).toBe(true);
    for (let i = 0; i < 4000 && core.record.phase === "lobby"; i++) advance(50);
    expect(core.record.phase).not.toBe("lobby");
    const queue: unknown[] = core.takeItemUses().map((use) => ({ fight: fight.id, use }));
    expect(queue).toEqual([{ fight: fight.id, use: { uid: bo.id, item: "slow-start" } }]);
    // (The party kicks Bo mid-battle: his pass no longer gets in, and nothing is told yet.)
    core.revokePartyMember("m1");
    expect(core.connect(undefined, "M1", "phone", false, 1500, undefined, bo.id, null, null, false, { pass: "pass1", seat: 1 }).ok).toBe(false);
    expect(core.takeTowerEnds()).toEqual([]);
    // (Ann resigns: the floor is over. Her end, and Bo's free leave: before, his admit was gone with the kick and he was never told.)
    core.message("p1", { t: "resign" });
    expect(core.record.phase).toBe("results");
    const ends = core.takeTowerEnds();
    expect(ends.find((e) => e.uid === bo.id)).toEqual({ uid: bo.id, outcome: "left", moves: 0 });
    queue.push(...ends.map((end) => ({ fight: fight.id, end })));
    const rec = { code: "FLOOR", towerQueue: queue } as unknown as LobbyRecord;
    expect(await writeTowerEnds({ sql, paused: false, off: [] }, rec, now, async () => undefined)).toEqual({ written: 3, failure: null });
    expect(await held(sql, bo.id)).toEqual(["slow-start:1"]);
    const copy = (uid: string) => sql.first<{ fight: string | null }>("SELECT fight FROM tower_runs WHERE user_id = ? AND kind = 'party' AND status = 'open'", uid);
    expect((await copy(bo.id))?.fight ?? null).toBeNull();
    expect((await copy(ann.id))?.fight ?? null).toBeNull();
    for (const u of [ann, bo]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  }, 60_000);
});

describe("a party floor: each member's item is their own", () => {
  it("every member's item goes into the room (seat order, by account); the room uses each as it lands, once, and only its holder's", async () => {
    const sql = await world();
    const now = Date.now();
    const [ann, bo, cy] = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now), await signedIn(sql, "cy@example.com", now)];
    await give(sql, ann.id, "extra-pawn");
    await give(sql, cy.id, "reinforcement-bishop");
    const read = await preparePartyFloor(sql, [ann.id, bo.id, cy.id], now, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    expect(read.prep.settings.towerItems).toEqual([
      { item: "extra-pawn", holder: ann.id },
      { item: "reinforcement-bishop", holder: cy.id },
    ]);
    const fight: Fight = { id: "f00000000000000077", startedAt: now, lobby: "FLOOR" };
    expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
    // (Ann's landed: the room's queue uses hers, then the ends; written again (its retry), nothing more.)
    const queue = () => [{ fight: fight.id, use: { uid: ann.id, item: "extra-pawn" } }, ...[ann.id, bo.id, cy.id].map((uid) => ({ fight: fight.id, end: { uid, outcome: "lost" as const } }))];
    const rec = { code: "FLOOR", towerQueue: queue() } as unknown as LobbyRecord;
    expect(await writeTowerEnds({ sql, paused: false, off: [] }, rec, now + 1000, async () => undefined)).toEqual({ written: 4, failure: null });
    expect(await held(sql, ann.id)).toEqual([]);
    expect(await held(sql, cy.id)).toEqual(["reinforcement-bishop:1"]);
    await writeTowerEnds({ sql, paused: false, off: [] }, { code: "FLOOR", towerQueue: queue() } as unknown as LobbyRecord, now + 2000, async () => undefined);
    expect(await usesOf(sql, ann.id)).toBe(1);
    expect(await held(sql, cy.id)).toEqual(["reinforcement-bishop:1"]);
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });
});

describe("a party floor: an item whose holder is gone before it lands is dropped and stays theirs (the review of #1283)", () => {
  it("through the floor's room (LobbyCore): a leaver's, a kicked member's and a no-show's items never land and stay held; the one still in it lands and is used", async () => {
    const sql = await world();
    let now = Date.now();
    const people = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now), await signedIn(sql, "cy@example.com", now), await signedIn(sql, "di@example.com", now)];
    const uids = people.map((u) => u.id);
    const items: TowerItemId[] = ["extra-pawn", "reinforcement-bishop", "comeback-knight", "extra-pawn"];
    for (const [i, u] of uids.entries()) await give(sql, u, items[i]!);
    const read = await preparePartyFloor(sql, uids, now, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    expect(read.prep.settings.towerItems?.map((t) => t.holder)).toEqual(uids);
    const fight: Fight = { id: "f00000000000000078", startedAt: now, lobby: "FLOOR" };
    expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
    // (The floor's room as the Durable Object makes it, with ?item=1's start: a pawn down, every item's rule holding at once, so each
    // one still carried lands as the first turn begins.)
    const overrides = JSON.parse(JSON.stringify({ ...read.prep.settings, towerItemTest: true }));
    const start = { id: 1, members: uids.map((userId, seat) => ({ id: `m${seat}`, seat, pass: `pass${seat}`, userId })), bots: 0, leaderSeat: 0, boss: "", difficulty: "normal" as const };
    const core = new LobbyCore(newLobbyRecord("FLOOR", now, overrides, partyLobby(start, "TOWER", now, { fight: fight.id })), { now: () => now, send: () => undefined }, library, mulberry32(3), {
      ...DEFAULT_SETTINGS,
      ...overrides,
      boardIntroSeconds: 0,
    } as Settings);
    const runner = () => (core as unknown as { runner: MatchRunner | null }).runner;
    const advance = (ms: number) => {
      const to = now + ms;
      while (core.nextAlarm !== null && core.nextAlarm <= to) {
        now = Math.max(now, core.nextAlarm);
        core.alarm();
      }
      now = to;
    };
    // (Ann, Bo and Cy come; Di never does: the floor begins without them once the wait is over.)
    for (const seat of [0, 1, 2]) expect(core.connect(undefined, `M${seat}`, "phone", false, 1500, undefined, uids[seat], null, null, false, { pass: `pass${seat}`, seat }).ok).toBe(true);
    for (let i = 0; i < 4000 && core.record.phase === "lobby"; i++) advance(50);
    expect(core.record.phase).not.toBe("lobby");
    // (Di's item dropped as the battle began.)
    expect(runner()!.state.towerItems?.map((t) => !!t.gone)).toEqual([false, false, false, true]);
    // (Before the first turn begins, Bo leaves and the party kicks Cy.)
    core.message("p2", { t: "leave" });
    core.revokePartyMember("m2");
    expect(core.record.humans.map((h) => h.id)).toEqual(["p1"]);
    expect(runner()!.state.towerItems?.map((t) => !!t.gone)).toEqual([false, true, true, true]);
    expect(runner()!.state.towerItems?.some((t) => t.landed)).toBe(false);
    // (The first turn: Ann's item lands (no host engine answers: the server's own square); the others never do, on this turn or later.)
    for (let i = 0; i < 400 && core.record.phase !== "play"; i++) advance(500);
    expect(core.record.phase).toBe("play");
    advance(30_000);
    const plays = runner()!.state.towerItems!;
    expect(plays.map((t) => (t.landed ? "landed" : t.gone ? "gone" : "waiting"))).toEqual(["landed", "gone", "gone", "gone"]);
    expect(runner()!.state.boss!.powers!.events.filter((e) => e.kind === "item").map((e) => (e as { item?: string }).item)).toEqual(["extra-pawn"]);
    // (The room sends only Ann's to be used; written, Bo's, Cy's and Di's stay in their hands for their next floor.)
    const uses = core.takeItemUses();
    expect(uses).toEqual([{ uid: uids[0], item: "extra-pawn" }]);
    expect(core.takeItemUses()).toEqual([]);
    const rec = { code: "FLOOR", towerQueue: uses.map((use) => ({ fight: fight.id, use })) } as unknown as LobbyRecord;
    expect(await writeTowerEnds({ sql, paused: false, off: [] }, rec, now, async () => undefined)).toEqual({ written: 1, failure: null });
    expect(await Promise.all(uids.map((u) => held(sql, u)))).toEqual([[], ["reinforcement-bishop:1"], ["comeback-knight:1"], ["extra-pawn:1"]]);
    for (const u of uids) expect(await ledgerMismatches(sql, u)).toEqual([]);
  }, 60_000);
});

describe("a party floor: the item a step is waiting on, dropped (the delta review of #1283, finding 4)", () => {
  it("its holder leaves while the host weighs it: the ask ends, the next item's is asked afresh under a new key, and the host's late answer about the dropped one is ignored", async () => {
    const sql = await world();
    let now = Date.now();
    const people = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now), await signedIn(sql, "cy@example.com", now)];
    const uids = people.map((u) => u.id);
    // (Ann's Bishop first, Bo's Pawn next: different items, so an answer about the Bishop is never one of the Pawn's squares.)
    await give(sql, uids[0]!, "reinforcement-bishop");
    await give(sql, uids[1]!, "extra-pawn");
    const read = await preparePartyFloor(sql, uids, now, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    expect(read.prep.settings.towerItems?.map((t) => t.item)).toEqual(["reinforcement-bishop", "extra-pawn"]);
    const fight: Fight = { id: "f00000000000000079", startedAt: now, lobby: "FLOOR" };
    expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
    const overrides = JSON.parse(JSON.stringify({ ...read.prep.settings, towerItemTest: true }));
    const start = { id: 1, members: uids.map((userId, seat) => ({ id: `m${seat}`, seat, pass: `pass${seat}`, userId })), bots: 0, leaderSeat: 0, boss: "", difficulty: "normal" as const };
    const sent: { id: string; m: { t?: string; key?: string; step?: { kind: string; ask: { index: number; candidates: string[] } } } }[] = [];
    const core = new LobbyCore(newLobbyRecord("FLOOR", now, overrides, partyLobby(start, "TOWER", now, { fight: fight.id })), { now: () => now, send: (id, m) => void sent.push({ id, m: m as never }) }, library, mulberry32(3), {
      ...DEFAULT_SETTINGS,
      ...overrides,
      boardIntroSeconds: 0,
    } as Settings);
    const runner = () => (core as unknown as { runner: MatchRunner | null }).runner;
    const fenNow = () => runner()!.boards.get(runner()!.state.boards[0]!)!.fen;
    const advance = (ms: number) => {
      const to = now + ms;
      while (core.nextAlarm !== null && core.nextAlarm <= to) {
        now = Math.max(now, core.nextAlarm);
        core.alarm();
      }
      now = to;
    };
    const asks = () => sent.filter((s) => s.id === "p3" && s.m.t === "bossRequest" && s.m.step?.kind === ITEM_STEP);
    // (Ann and Bo on phones; Cy on a computer whose app answers steps: the host for them.)
    for (const seat of [0, 1]) expect(core.connect(undefined, `M${seat}`, "phone", false, 1500, undefined, uids[seat], null, null, false, { pass: `pass${seat}`, seat }).ok).toBe(true);
    expect(core.connect(undefined, "M2", "computer", false, 1500, undefined, uids[2], null, null, false, { pass: "pass2", seat: 2 }, false, false, true).ok).toBe(true);
    for (let i = 0; i < 4000 && !asks().length; i++) advance(50);
    // (The first turn begins: Ann's Bishop is asked of Cy.)
    const first = asks()[0]!;
    expect(first.m.step!.ask.index).toBe(0);
    // (Ann leaves while Cy weighs it: hers is dropped, and the ask with it.)
    core.message("p1", { t: "leave" });
    expect(runner()!.state.towerItems?.map((t) => (t.landed ? "landed" : t.gone ? "gone" : "waiting"))).toEqual(["gone", "waiting"]);
    // (Cy's answer about the Bishop arrives late, under the old key: ignored, nothing lands.)
    core.message("p3", { t: "bossMove", key: first.m.key!, move: first.m.step!.ask.candidates[0]! });
    expect(runner()!.state.towerItems?.some((t) => t.landed)).toBe(false);
    // (Bo's Pawn is asked afresh, under a new key, and lands where Cy's answer to that says: never the first square as a fallback.)
    advance(0);
    const again = asks().at(-1)!;
    expect(asks()).toHaveLength(2);
    expect(again.m.key).not.toBe(first.m.key);
    expect(again.m.step!.ask.index).toBe(1);
    const candidates = again.m.step!.ask.candidates;
    expect(candidates.length).toBeGreaterThan(1);
    const fen = fenNow();
    core.message("p3", { t: "bossMove", key: again.m.key!, move: candidates.at(-1)! });
    expect(runner()!.state.towerItems?.map((t) => (t.landed ? "landed" : t.gone ? "gone" : "waiting"))).toEqual(["gone", "landed"]);
    expect(runner()!.state.towerItems?.[1]?.landed?.square).toBe(placedSquare(fen, candidates.at(-1)!));
    expect(core.takeItemUses()).toEqual([{ uid: uids[1], item: "extra-pawn" }]);
  }, 60_000);
});

describe("the seal's card says when the shop rests (the review of #1276, m4)", () => {
  it("GET /api/tower/shop carries `paused` while PAUSE_SHOP rests it, and not otherwise", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const get = (shopPaused: boolean) => towerResponse(new Request("https://x/api/tower/shop"), sql, ann.id, { off: [], soloPaused: false, testSwitches: false, shopPaused }, T0);
    expect(((await (await get(true))!.json()) as { paused?: boolean }).paused).toBe(true);
    expect(((await (await get(false))!.json()) as { paused?: boolean }).paused).toBeUndefined();
  });
});
