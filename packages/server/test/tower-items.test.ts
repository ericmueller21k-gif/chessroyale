import { describe, expect, it, vi } from "vitest";
import { BATTLE_TOWER, towerPool, type TowerItemId } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { applyOp, ledgerAccount, ledgerMismatches, leg } from "../src/ledger.ts";
import { commitPartyFloor, finishTowerFloor, newTowerRun, preparePartyFloor, startTowerFloor, stopTower, towerResponse, useFloorItem, type Fight } from "../src/tower.ts";
import { carriedItem, useTowerItem } from "../src/tower-shop.ts";
import { writeTowerEnds } from "../src/lobby-do.ts";
import type { LobbyRecord } from "../src/lobby.ts";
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
const usesOf = async (sql: Sql, userId: string) => (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM ledger WHERE op_id LIKE 'tower-use:%' AND op_id LIKE ?", `%:${(await ledgerAccount(sql, userId))!.account}`))!.n;

/** An item put in your hands through the ledger (as a buy does), without the shop. */
async function give(sql: Sql, userId: string, item: TowerItemId, n = 1) {
  const a = (await ledgerAccount(sql, userId))!;
  expect(await applyOp(sql, a, { id: `test-give:${item}:${a.account}:${Math.random()}`, reason: "test", now: T0, legs: [leg.towerItems(userId, item, n)] })).toBe("applied");
}

type Start = { fight: Fight; settings: { towerItems?: { item: string; holder: string }[] } };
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
    expect(s.fight.item).toBe("reinforcement-bishop");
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
    expect(next.fight.item).toBeUndefined();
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
    expect(two.fight.item).toBe("comeback-knight");
    expect((await stopTower(sql, ann.id, T0 + 3 + MIN_WIN, { fight: two.fight.id, moves: 0 }, { pool: POOL })).body.stopped).toBe("free");
    expect(await held(sql, ann.id)).toEqual(["comeback-knight:1"]);
    // (Left after it landed: used.)
    const three = await start(sql, ann.id, T0 + 4 + MIN_WIN);
    expect((await stopTower(sql, ann.id, T0 + 5 + MIN_WIN, { fight: three.fight.id, moves: 20, used: true }, { pool: POOL })).body.stopped).toBe("lost");
    expect(await held(sql, ann.id)).toEqual([]);
    expect(await usesOf(sql, ann.id)).toBe(1);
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
    expect(await carriedItem(sql, ann.id)).toBeNull();
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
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

describe("the seal's card says when the shop rests (the review of #1276, m4)", () => {
  it("GET /api/tower/shop carries `paused` while PAUSE_SHOP rests it, and not otherwise", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const get = (shopPaused: boolean) => towerResponse(new Request("https://x/api/tower/shop"), sql, ann.id, { off: [], soloPaused: false, testSwitches: false, shopPaused }, T0);
    expect(((await (await get(true))!.json()) as { paused?: boolean }).paused).toBe(true);
    expect(((await (await get(false))!.json()) as { paused?: boolean }).paused).toBeUndefined();
  });
});
