import { describe, expect, it, vi } from "vitest";
import { BATTLE_TOWER, DEFAULT_SETTINGS, mulberry32, towerPool, type Settings, type TowerItemId } from "@chessroyale/core";
import type { MatchRunner } from "@chessroyale/chess";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { applyOp, cond, ledgerAccount, ledgerMismatches, leg } from "../src/ledger.ts";
import { commitPartyFloor, finishTowerFloor, newTowerRun, preparePartyFloor, startTowerFloor, stopTower, towerResponse, useFloorItem, type Fight } from "../src/tower.ts";
import { carriedItem, useTowerItem } from "../src/tower-shop.ts";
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
    expect(two.fight.item).toBe("extra-pawn");
    expect((await stopTower(sql, ann.id, T0 + 6, { fight: two.fight.id, moves: 0, used: true }, { pool: POOL })).body.stopped).toBe("free");
    expect(await held(sql, ann.id)).toEqual(["extra-pawn:1"]);
    // (The replay carries it again; landed and left after your 2nd move, it's used for good.)
    const three = await start(sql, ann.id, T0 + 7);
    expect(three.fight.item).toBe("extra-pawn");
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

describe("the seal's card says when the shop rests (the review of #1276, m4)", () => {
  it("GET /api/tower/shop carries `paused` while PAUSE_SHOP rests it, and not otherwise", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const get = (shopPaused: boolean) => towerResponse(new Request("https://x/api/tower/shop"), sql, ann.id, { off: [], soloPaused: false, testSwitches: false, shopPaused }, T0);
    expect(((await (await get(true))!.json()) as { paused?: boolean }).paused).toBe(true);
    expect(((await (await get(false))!.json()) as { paused?: boolean }).paused).toBeUndefined();
  });
});
