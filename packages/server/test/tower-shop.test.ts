import { describe, expect, it, vi } from "vitest";
import { BATTLE_TOWER, BOSS_POWERS, TOWER_ITEM_IDS, TOWER_SHOP, finishFloor, floorTickets, newRun, sellPrice, shopShelf, shopStock, stackRun, stackTapsFor, towerItem, towerPool, type TowerItemDef, type TowerItemId } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { applyOp, ledgerAccount, ledgerMismatches, leg } from "../src/ledger.ts";
import { TOWER_LINES, commitPartyFloor, endTowerRun, finishTowerFloor, newTowerRun, partyFloorWrite, payStartTickets, preparePartyFloor, setTowerFloor, startTowerFloor, stopTower, towerDownload, towerResponse, towerState, type Fight } from "../src/tower.ts";
import { TOWER_SHOP_LINES, buyTowerItem, payTickets, refreshTowerShop, sellTowerItem, shopRoll, ticketsOf, towerShopState, useTowerItem, type TowerShopState } from "../src/tower-shop.ts";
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
/** A signed-in account with a solo climb open (Dec 8, round 2: the seal sells nothing outside a climb or a tower party). */
async function climber(sql: Sql, email: string, now = T0) {
  const u = await signedIn(sql, email, now);
  expect((await newTowerRun(sql, u.id, now, { confirm: true, pool: POOL, seed: 4141 })).status).toBe(200);
  return u;
}
const roll = async (sql: Sql, userId: string) => (await sql.first<{ roll: number }>("SELECT roll FROM tower_shop WHERE user_id = ?", userId))?.roll ?? 0;
const body = <T = Record<string, unknown>>(a: { body: Record<string, unknown> }) => a.body as T;
/** A floor of the account's ended elsewhere (another device, a party's room): the counter's roll moves on, as a floor's end moves it. */
const moveRoll = async (sql: Sql, userId: string, now = T0) => {
  const m = shopRoll(userId, now);
  await sql.run(m.sql, ...m.params);
};
/** Every item ready (phase B's switch), the prices and unlocks as set. */
/** Every item ready, as a counter deep in the tower deals them: Extra Life's tests' counter. */
const withLife = (id: TowerItemId): TowerItemDef => ({ ...towerItem(id), ready: true });
/**
 * The same counter with the items used as they're bought left off (Extra Life: it takes no slot and needs a climb), so every item a test
 * takes from a random counter takes a slot (the director's call on #1318: a drawn Extra Life answered "Start a climb first" where a test
 * filling your hands wanted "Your hands are full", 1 run in 8). Every test here but Extra Life's.
 */
const ready = (id: TowerItemId): TowerItemDef => ({ ...withLife(id), ready: towerItem(id).use !== "bought" });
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

  it("a loss, a draw or a win refused (too soon) pays none; the loss and the draw end their floors, so the counter moves on (v2); deeper floors never pay less", async () => {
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
    // (Deeper floors never pay less: 30 on every floor since Dec 7.)
    expect(floorTickets(31)).toBeGreaterThanOrEqual(floorTickets(1));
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

describe("Boingo's tower on a floor pays tickets (Eric, Dec 14: \"always pays out tickets ... 1,000 is the grand prize, and then 250, 100, 50, 25, 25\")", () => {
  /** Floor 1 of each open climb of theirs made Boingo's alone (the run's deal, as the admin's jump writes it), or one he's not on. */
  async function dealFloor1(sql: Sql, userId: string, bosses: string[]) {
    for (const row of await sql.all<{ id: string; met: string }>("SELECT id, met FROM tower_runs WHERE user_id = ? AND status = 'open'", userId)) {
      const met = JSON.parse(row.met) as { floors: string[][] };
      met.floors[0] = bosses;
      await sql.run("UPDATE tower_runs SET met = ? WHERE id = ?", JSON.stringify(met), row.id);
    }
  }
  const finishWith = (sql: Sql, userId: string, fight: string, outcome: "won" | "lost" | "drawn", now: number, stack: unknown, gaps?: readonly [number, number]) =>
    finishTowerFloor(sql, userId, now, { fight, outcome, stack }, { pool: POOL, minWinMs: MIN_WIN, ...(gaps ? { stackGapMs: gaps } : {}) });
  /** Long enough after a floor's start (T0 + 1) for every run a floor pays (runsMax of them, each the longest a run takes, and its gap). */
  const LATE = T0 + 10 * 60 * SEC;
  const G = BOSS_POWERS.boingoStack;
  /** A run's own time, from its tower's start to the pieces back (the intro, its rows, the hold, the return). */
  const runMs = (taps: number[]) => G.introMs + stackRun(taps).ms + G.holdMs + G.outroMs;

  it("solo: each run's height worked out on the server from the device's taps (one the rules can't have: a miss on row 1); won: the floor's and the tower's in one op; sent again, the same answer", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const fight = await floorUnderWay(sql, ann.id);
    await dealFloor1(sql, ann.id, ["clown"]);
    // (The top and a run the rules can't have: 1,000 + 25, with the floor's own.)
    const runs = [stackTapsFor(8), [BOSS_POWERS.boingoStack.rowMs]];
    const a = await finishWith(sql, ann.id, fight, "won", LATE, runs);
    expect(a.status).toBe(200);
    expect(a.body.tickets).toEqual({ earned: floorTickets(1) + 1025, total: floorTickets(1) + 1025, stack: 1025 });
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(1) + 1025);
    const again = await finishWith(sql, ann.id, fight, "won", LATE + 1, runs);
    expect(again.body.tickets).toEqual(a.body.tickets);
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(1) + 1025);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("solo: a floor lost or drawn still pays the tower's (the floor's own none); at most runsMax runs; a floor he's not on pays none for it", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    let t = T0;
    const f1 = await floorUnderWay(sql, ann.id, t);
    await dealFloor1(sql, ann.id, ["clown", "grex"]);
    const lost = await finishWith(sql, ann.id, f1, "lost", (t = LATE), [stackTapsFor(7), stackTapsFor(5), stackTapsFor(0), stackTapsFor(6), stackTapsFor(8)]);
    // (250 + 50 + 25 + 100; the fifth run isn't paid.)
    expect(lost.body.tickets).toEqual({ earned: 425, total: 425, stack: 425 });
    const again = await finishWith(sql, ann.id, f1, "lost", t + 5, []);
    expect(again.body.tickets).toEqual(lost.body.tickets);
    expect(await ticketsOf(sql, ann.id)).toBe(425);
    // (A floor Boingo isn't on: runs sent anyway pay nothing.)
    const sql2 = await world();
    const bo = await signedIn(sql2, "bo@example.com");
    const f2 = await floorUnderWay(sql2, bo.id, T0);
    await dealFloor1(sql2, bo.id, ["grex"]);
    expect((await finishWith(sql2, bo.id, f2, "drawn", LATE, [stackTapsFor(8)])).body.tickets).toBeUndefined();
    expect(await ticketsOf(sql2, bo.id)).toBe(0);
  });

  it("solo: only the runs that fit the server's clock pay (the review of #1413, H1): four tops 1 ms after the start pay none; one real-timed run pays; four in too little time, those that fit", async () => {
    const top = stackTapsFor(8);
    const four = [top, top, top, top];
    // (The probe: a floor dealt Boingo alone, four tops sent 1 ms after its start (T0 + 1): the result is taken, the tower pays nothing.)
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const f1 = await floorUnderWay(sql, ann.id);
    await dealFloor1(sql, ann.id, ["clown"]);
    const probe = await finishWith(sql, ann.id, f1, "lost", T0 + 2, four);
    expect(probe.status).toBe(200);
    expect(probe.body.tickets).toBeUndefined();
    expect(await ticketsOf(sql, ann.id)).toBe(0);
    // (One tower, real-timed: the shortest gap before the first, then its own time. A ms sooner, it isn't paid.)
    const first = G.minGapMs[0] + runMs(top);
    for (const [at, paid] of [[first - 1, 0], [first, 1000]] as const) {
      const db = await world();
      const bo = await signedIn(db, "bo@example.com");
      const f = await floorUnderWay(db, bo.id);
      await dealFloor1(db, bo.id, ["clown"]);
      const end = await finishWith(db, bo.id, f, "lost", T0 + 1 + at, [top]);
      expect(end.status).toBe(200);
      expect(await ticketsOf(db, bo.id)).toBe(paid);
    }
    // (Four tops sent when only two fit (each later one after the gap between towers): the first two pay.)
    const two = first + G.minGapMs[1] + runMs(top);
    const db = await world();
    const cy = await signedIn(db, "cy@example.com");
    const f = await floorUnderWay(db, cy.id);
    await dealFloor1(db, cy.id, ["clown"]);
    const end = await finishWith(db, cy.id, f, "won", T0 + 1 + two + G.minGapMs[1], four);
    expect(end.body.tickets).toEqual({ earned: floorTickets(1) + 2000, total: floorTickets(1) + 2000, stack: 2000 });
  });

  it("solo: where the gaps are lifted (test switches, admins: ?power=stack brings one tower after another), each run's own time still counts, and none pays sooner than minWinMs", async () => {
    const [miss, top] = [stackTapsFor(0), stackTapsFor(8)];
    expect(runMs(miss)).toBeLessThan(MIN_WIN);
    expect(runMs(miss) + runMs(top)).toBeGreaterThan(MIN_WIN);
    for (const [at, paid] of [[MIN_WIN - 1, 0], [MIN_WIN, 25], [runMs(miss) + runMs(top) - 1, 25], [runMs(miss) + runMs(top), 1025]] as const) {
      const sql = await world();
      const ann = await signedIn(sql, "ann@example.com");
      const f = await floorUnderWay(sql, ann.id);
      await dealFloor1(sql, ann.id, ["clown"]);
      expect((await finishWith(sql, ann.id, f, "drawn", T0 + 1 + at, [miss, top], [0, 0])).status).toBe(200);
      expect(await ticketsOf(sql, ann.id)).toBe(paid);
    }
  });

  it("a party floor: the room's heights (the crowd's), each member's on any end but a leave, once; the room's retry pays nothing more", async () => {
    const sql = await world();
    const now = Date.now();
    const [ann, bo] = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now)];
    const read = await preparePartyFloor(sql, [ann.id, bo.id], now, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    const fight: Fight = { id: "f00000000000000091", startedAt: now, lobby: "FLOOR" };
    expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
    for (const u of [ann, bo]) await dealFloor1(sql, u.id, ["clown"]);
    const rec = { code: "FLOOR", towerQueue: [ann.id, bo.id].map((uid) => ({ fight: fight.id, end: { uid, outcome: "lost" as const, stack: [7] } })) } as unknown as LobbyRecord;
    expect(await writeTowerEnds({ sql, paused: false, off: [] }, rec, now + 1000, async () => undefined)).toEqual({ written: 2, failure: null });
    expect([await ticketsOf(sql, ann.id), await ticketsOf(sql, bo.id)]).toEqual([250, 250]);
    await partyFloorWrite(sql, now + 2000, fight.id, { uid: ann.id, outcome: "lost", stack: [7] }, { pool: POOL, tickets: (uid, f, floor, best, stack, won) => payTickets(sql, uid, { fight: f, floor, now: now + 2000, best, stack, won }) });
    expect(await ticketsOf(sql, ann.id)).toBe(250);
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

  it("in this build only what's built shows (every item but Spyglass, Cleanse and Second Stand: the Crystal Ball since phase C, Dec 7); an item not built can't be bought", async () => {
    const sql = await world();
    const ann = await climber(sql, "ann@example.com");
    for (let f = 0; f < 4; f++) await payTickets(sql, ann.id, { fight: `${f}`.repeat(18), floor: 99, now: T0 });
    const built = TOWER_ITEM_IDS.filter((id) => towerItem(id).ready);
    expect(TOWER_ITEM_IDS.filter((id) => !towerItem(id).ready).sort()).toEqual(["cleanse", "second-stand", "spyglass"]);
    for (let r = 0; r < 6; r++) {
      const s = await towerShopState(sql, ann.id, 99);
      expect(s.items).toHaveLength(3);
      for (const i of s.items) expect(built, i.id).toContain(i.id);
      await moveRoll(sql, ann.id);
    }
    // (A new player: three of the built ones unlocked from the start.)
    const bo = await signedIn(sql, "bo@example.com");
    for (const i of (await towerShopState(sql, bo.id, 0)).items) expect(towerItem(i.id).unlockAfter, i.id).toBe(0);
    const s = await towerShopState(sql, ann.id, 99);
    const a = await buyTowerItem(sql, ann.id, T0, { item: "cleanse", roll: s.roll, draw: 0, request: "req-000001" }, { best: 99 });
    expect(a).toMatchObject({ status: 409, body: { message: "The shop has new items. Take another look." } });
    expect(await ticketsOf(sql, ann.id)).toBe(4 * floorTickets(99));
  });
});

describe("the free refresh (Eric, Dec 6: \"1 refresh is free every time you go to the shop\")", () => {
  it("once a visit, on the server: three new items; a reload, a retry or a second device sees it used; the next floor's end brings a new one", async () => {
    const sql = await world();
    const ann = await climber(sql, "ann@example.com");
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
    const bo = await climber(sql, "bo@example.com");
    expect((await refreshTowerShop(sql, bo.id, T0, { roll: 0 }, { best: 99, paused: true })).status).toBe(503);
    expect((await towerShopState(sql, bo.id, 99)).refresh).toBe("free");
  });

  it("a buy names its draw: a card read before the refresh is refused with \"new items\", nothing spent; one from after it buys", async () => {
    const sql = await world();
    const ann = await climber(sql, "ann@example.com");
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
    const u = await climber(sql, email);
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
    // (Enough tickets for any two of the counter's items, the first twice: it's drawn from a random ledger id.)
    const ann = await holder(sql, "ann@example.com", 20);
    const s = await towerShopState(sql, ann.id, 99, ready);
    // (Three held: TOWER_SHOP.carry, the counter's three bought (each buy deals its spot a new item, Dec 8), then one of the new ones refused.)
    for (const [k, it] of s.items.entries()) expect((await buy(sql, ann.id, it.id, s.roll, `tap-00000${k + 1}`)).status, it.id).toBe(200);
    const i0 = s.items[0]!;
    const full = await towerShopState(sql, ann.id, 99, ready);
    expect(full.items.some((i) => s.items.some((j) => j.id === i.id))).toBe(false);
    expect(await buy(sql, ann.id, full.items[0]!.id, s.roll, "tap-000010")).toMatchObject({ status: 409, body: { message: "Your hands are full" } });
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
    // (Off the counter the buy reads: the one at best floor 99, as `buy` sends. The card at best 0 is another draw, so an item off it can be on
    // this one: a flake by the random ledger id until Dec 7.)
    const s99 = await towerShopState(sql, cy.id, 99, ready);
    const off = (Object.keys(TOWER_SHOP.items) as TowerItemId[]).find((id) => !s99.items.some((i) => i.id === id))!;
    expect(await buy(sql, cy.id, off, sc.roll, "tap-000005")).toMatchObject({ status: 409, body: { message: "The shop has new items. Take another look." } });
    expect(await buy(sql, cy.id, sc.items[0]!.id, sc.roll + 1, "tap-000006")).toMatchObject({ status: 409, body: { message: "The shop has new items. Take another look." } });
    // (Bad requests, and the shop resting (PAUSE_SHOP).)
    expect((await buy(sql, cy.id, "dragon", sc.roll, "tap-000007")).status).toBe(400);
    expect((await buyTowerItem(sql, cy.id, T0, { item: sc.items[0]!.id, roll: sc.roll }, { best: 99, items: ready })).status).toBe(400);
    expect((await buy(sql, cy.id, sc.items[0]!.id, sc.roll, "tap-000008", 99, true)).status).toBe(503);
    // (While it rests, a buy that already went through, sent again, is answered as bought: the review of #1276, m4.)
    expect(await buy(sql, ann.id, i0.id, s.roll, "tap-000001", 99, true)).toMatchObject({ status: 200, body: { bought: i0.id } });
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("an item's own limit: a second Crystal Ball, or Dice Block (Eric, Dec 9: \"Only allow 1 dice block in your inventory at a time\"), is greyed \"You have one\" on the counter and refused with the seal's line, in the buy's own statement too", async () => {
    for (const [item, name] of [["crystal-ball", "Crystal Ball"], ["dice-block", "Dice Block"]] as const) {
      const sql = await world();
      const ann = await holder(sql, "ann@example.com", 20);
      const had = await ticketsOf(sql, ann.id);
      // (On every counter: the Dice Block's own chance made sure, the Crystal Ball by its weight.)
      const only = (id: TowerItemId): TowerItemDef => ({ ...ready(id), weight: id === item ? 1_000_000 : 1, ...(id === item && item === "dice-block" ? { chance: 1 } : {}) });
      const s = await towerShopState(sql, ann.id, 99, only);
      expect(s.items.map((i) => i.id)).toContain(item);
      const go = (request: string, roll = s.roll) => buyTowerItem(sql, ann.id, T0, { item, roll, draw: 0, request }, { best: 99, items: only });
      expect((await go("tap-000001")).status).toBe(200);
      // (Its spot dealt a new item; the next floor's counter shows one again, greyed "You have one".)
      await moveRoll(sql, ann.id, T0 + 1);
      const next = await towerShopState(sql, ann.id, 99, only);
      expect(next.items.find((i) => i.id === item)?.state, item).toBe("have");
      expect(await go("tap-000002", next.roll)).toMatchObject({ status: 409, body: { message: `You can only carry one ${name} at a time.` } });
      expect((await towerShopState(sql, ann.id, 99, only)).held).toEqual({ [item]: 1 });
      expect(await ticketsOf(sql, ann.id)).toBe(had - towerItem(item).price);
    }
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
    // (Enough tickets for any counter's three: it's drawn from a random ledger id.)
    const ann = await holder(sql, "ann@example.com", 40);
    const s = await towerShopState(sql, ann.id, 99, ready);
    const before = await ticketsOf(sql, ann.id);
    // (Two held: the counter's first and the new item dealt into its spot; another tab's buy goes in first: this one is refused because
    // your hands are full now.)
    const [first, other, last] = s.items;
    expect((await buy(sql, ann.id, first!.id, s.roll, "tap-000018")).status).toBe(200);
    const dealt = (await towerShopState(sql, ann.id, 99, ready)).items[0]!;
    expect((await buy(sql, ann.id, dealt.id, s.roll, "tap-000019")).status).toBe(200);
    meanwhile = () => buy(sql, ann.id, other!.id, s.roll, "tap-000020");
    expect(await buy(sql, ann.id, last!.id, s.roll, "tap-000021")).toMatchObject({ status: 409, body: { message: "Your hands are full" } });
    expect(await ticketsOf(sql, ann.id)).toBe(before - other!.price - first!.price - dealt.price);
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
    const ann = await climber(sql, "ann@example.com");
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
    // (Another bought (its spot holds a new item now: Dec 8), then a floor of the climb under way: what you hold is in it.)
    const next = (await towerShopState(sql, ann.id, 99, ready)).items.find((i) => i.state === "buy")!;
    expect((await buyTowerItem(sql, ann.id, T0, { item: next.id, roll: s.roll, draw: 0, request: "tap-000002" }, { best: 99, items: ready })).status).toBe(200);
    await nextFloor(sql, ann.id, T0 + 300);
    expect(await sell(sql, ann.id, next.id, "sell-000003")).toMatchObject({ status: 409, body: { message: "Finish the floor you're playing before you sell an item." } });
    expect((await sell(sql, ann.id, next.id, "sell-000004", true)).status).toBe(503);
    expect((await sell(sql, ann.id, "dragon", "sell-000005")).status).toBe(400);
    expect((await towerShopState(sql, ann.id, 99, ready)).held).toEqual({ [next.id]: 1 });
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

describe("the review of #1316: a host's party, the counter's floor, a refresh with nothing new, a sale sent again, the roll in its end's batch", () => {
  /**
   * `uid` holds tickets for six deep floors and buys the first item it can on its counter (every item ready, best floor 99): that item. As a
   * tower party's member (`party`), as these tests' players are or will be: no climb of their own needed.
   */
  async function buyOne(sql: Sql, uid: string, request: string) {
    for (let f = 0; f < 6; f++) await payTickets(sql, uid, { fight: `${request.slice(-1)}${f}`.padEnd(18, "0"), floor: 99, now: T0 });
    const s = await towerShopState(sql, uid, 99, ready);
    const i = s.items.find((x) => x.state === "buy")!;
    expect((await buyTowerItem(sql, uid, T0, { item: i.id, roll: s.roll, draw: s.draw, request, party: true }, { best: 99, items: ready })).status).toBe(200);
    return i;
  }
  const sell = (sql: Sql, uid: string, item: string, request: string, items = ready) => sellTowerItem(sql, uid, T0 + 200, { item, request, party: true }, { best: 99, items });
  const held = async (sql: Sql, uid: string) => (await towerShopState(sql, uid, 99, ready)).held;
  const keptFloor = async (sql: Sql, uid: string) => (await sql.first<{ floor: number | null }>("SELECT floor FROM tower_shop WHERE user_id = ?", uid))?.floor ?? null;

  it("M1 and m3: a guest's items go into the host's room, so nothing of theirs is sold and no floor of theirs begins until it ends; their counter moves with its end, once", async () => {
    const sql = await world();
    const [ann, bo] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com")];
    const item = await buyOne(sql, bo.id, "buy-00000b");
    expect((await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    expect((await newTowerRun(sql, bo.id, T0, { confirm: true, pool: POOL, seed: 4343 })).status).toBe(200);
    // (Ann leads: the party plays her solo climb, Bo's item in its room, and Bo named on her fight.)
    const read = await preparePartyFloor(sql, [ann.id, bo.id], T0 + 1, { pool: POOL, host: ann.id });
    if (!read.ok) throw new Error("refused");
    expect(read.prep.plan.kind).toBe("host");
    expect(read.prep.settings.towerItems).toEqual([expect.objectContaining({ item: item.id, holder: bo.id })]);
    const fight: Fight = { id: "f00000000000001316", startedAt: T0 + 1, lobby: "ROOMH" };
    expect(await commitPartyFloor(sql, read.prep, fight, T0 + 1, new Set())).toBe(true);
    // (Mid-floor, from Bo's second tab: the card says busy, the sale is refused and nothing moves; his own solo floor won't begin.)
    expect((await towerShopState(sql, bo.id, 99, ready)).busy).toBe(true);
    const before = await ticketsOf(sql, bo.id);
    expect(await sell(sql, bo.id, item.id, "sell-00000b")).toMatchObject({ status: 409, body: { message: TOWER_SHOP_LINES.sellMidFloor } });
    expect([await ticketsOf(sql, bo.id), await held(sql, bo.id)]).toEqual([before, { [item.id]: 1 }]);
    expect(await startTowerFloor(sql, bo.id, T0 + 2, { pool: POOL })).toMatchObject({ status: 409, body: { message: TOWER_LINES.elsewhere } });
    expect((await sql.first<{ fight: string | null }>("SELECT fight FROM tower_runs WHERE user_id = ? AND kind = 'solo'", bo.id))!.fight).toBeNull();
    // (Someone named on it whose account is gone by its end: no counter is made for them.)
    await sql.run("UPDATE tower_runs SET fight = json_set(fight, '$.with', json(?)) WHERE user_id = ?", JSON.stringify([bo.id, "gone-account"]), ann.id);
    // (The floor ends (both ends written; Bo's finds no climb of his): Ann's counter and Bo's move, once each, the room's retry never twice.)
    for (const uid of [ann.id, bo.id, ann.id]) await partyFloorWrite(sql, T0 + 60_000, fight.id, { uid, outcome: "lost" }, { pool: POOL });
    expect([await roll(sql, ann.id), await roll(sql, bo.id)]).toEqual([1, 1]);
    expect(await sql.first("SELECT 1 AS x FROM tower_shop WHERE user_id = 'gone-account'")).toBeNull();
    // (Bo's counter is weighed for his own climb's floor, Ann's for hers after the loss.)
    expect([await keptFloor(sql, ann.id), await keptFloor(sql, bo.id)]).toEqual([2, 1]);
    // (It's over: his sale goes through, and so does his own floor.)
    expect(await sell(sql, bo.id, item.id, "sell-00000c")).toMatchObject({ status: 200, body: { sold: item.id } });
    expect((await startTowerFloor(sql, bo.id, T0 + 60_001, { pool: POOL })).status).toBe(200);
    for (const u of [ann, bo]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("M1's sibling: no floor of yours begins while another is under way (your party copy's in its room, your solo climb's); a room gone is let go first", async () => {
    const sql = await world();
    const [ann, bo] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com")];
    expect((await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    // (A new party run: a copy each, its floor under way in the room.)
    const read = await preparePartyFloor(sql, [ann.id, bo.id], T0 + 1, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    const fight: Fight = { id: "f00000000000001317", startedAt: T0 + 1, lobby: "ROOMP" };
    expect(await commitPartyFloor(sql, read.prep, fight, T0 + 1, new Set())).toBe(true);
    expect(await startTowerFloor(sql, ann.id, T0 + 2, { pool: POOL })).toMatchObject({ status: 409, body: { message: TOWER_LINES.elsewhere } });
    // (The room still there: still refused. Gone without a result: its floor let go (free), and hers begins.)
    expect((await startTowerFloor(sql, ann.id, T0 + 3, { pool: POOL, lobbyGone: async () => false })).status).toBe(409);
    expect((await startTowerFloor(sql, ann.id, T0 + 4, { pool: POOL, lobbyGone: async () => true })).status).toBe(200);
    expect((await sql.first<{ fight: string | null }>("SELECT fight FROM tower_runs WHERE user_id = ? AND kind = 'party'", ann.id))!.fight).toBeNull();
    // (Her solo floor under way: her party copy's floor alone waits for it.)
    expect(await startTowerFloor(sql, ann.id, T0 + 5, { pool: POOL, kind: "party" })).toMatchObject({ status: 409, body: { message: TOWER_LINES.elsewhere } });
    // (A start again for the floor under way still answers it, as a reload does.)
    expect(body<{ under?: boolean }>(await startTowerFloor(sql, ann.id, T0 + 6, { pool: POOL })).under).toBe(true);
  });

  it("m1: the counter's odds are kept with its roll, so it never re-deals between floors when a climb is replaced or a party's START moves your copies", async () => {
    const sql = await world();
    const ann = await guest(sql);
    const bo = await guest(sql);
    // (A ledger id whose counter on floor 31 differs from floor 1's, both draws, made before the first read.)
    const seed = Array.from({ length: 40 }, (_, k) => `seed-m1-${k}`).find((k) => [0, 1].every((d) => stockOf(k, 1, d as 0 | 1, 99, 31).join() !== stockOf(k, 1, d as 0 | 1, 99, 1).join()))!;
    await sql.run("INSERT INTO ledger_accounts (user_id, account) VALUES (?, ?)", ann.id, seed);
    // (Before any roll: weighed for floor 1, whatever the climbs.)
    expect((await towerShopState(sql, ann.id, 99, ready)).items.map((i) => i.id)).toEqual(stockOf(seed, 0, 0, 99, 1));
    // (Floor 30 lost (a life spent): the next floor is 31, kept with roll 1.)
    expect((await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    expect((await setTowerFloor(sql, ann.id, T0, { floor: 30 }, { pool: POOL })).status).toBe(200);
    const f30 = await nextFloor(sql, ann.id, T0 + 1);
    expect(f30.floor).toBe(30);
    expect((await finish(sql, ann.id, f30.id, "lost", T0 + 2)).status).toBe(200);
    expect([await roll(sql, ann.id), await keptFloor(sql, ann.id)]).toEqual([1, 31]);
    const dealt = stockOf(seed, 1, 0, 99, 31);
    const card = async () => (await towerShopState(sql, ann.id, 99, ready)).items.map((i) => i.id);
    expect(await card()).toEqual(dealt);
    // (The climb replaced (no open floor deeper than 1 now): the same counter.)
    expect((await newTowerRun(sql, ann.id, T0 + 3, { confirm: true, pool: POOL, seed: 99 })).status).toBe(200);
    expect(await card()).toEqual(dealt);
    // (A party's START puts a copy on floor 1: the same counter, and its refresh draws from the same odds.)
    const read = await preparePartyFloor(sql, [ann.id, bo.id], T0 + 4, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    expect(await commitPartyFloor(sql, read.prep, { id: "f00000000000001318", startedAt: T0 + 4, lobby: "ROOMQ" }, T0 + 4, new Set())).toBe(true);
    expect(await card()).toEqual(dealt);
    expect((await refreshTowerShop(sql, ann.id, T0 + 5, { roll: 1 }, { best: 99, items: ready })).status).toBe(200);
    expect(await card()).toEqual(stockOf(seed, 1, 1, 99, 31));
    // (The party's floor ends: its copy goes on to floor 2, her deepest open climb now, kept with roll 2.)
    await partyFloorWrite(sql, T0 + 60_000, "f00000000000001318", { uid: ann.id, outcome: "won" }, { pool: POOL });
    expect([await roll(sql, ann.id), await keptFloor(sql, ann.id)]).toEqual([2, 2]);
    expect(await card()).toEqual(stockOf(seed, 2, 0, 99, 2));
  });

  it("m2: while the pool holds no more than the three shown, the refresh reads \"none\" and isn't used; it's \"free\" once there's something new", async () => {
    const sql = await world();
    const ann = await climber(sql, "ann@example.com");
    // (Phase A's four built: the Extra Pawn alone from the start, three by best floor 5, four from 10.)
    const phaseA = (id: TowerItemId): TowerItemDef => ({ ...towerItem(id), ready: ["extra-pawn", "reinforcement-bishop", "comeback-knight", "dice-block"].includes(id) });
    for (const best of [0, 5, 9]) expect((await towerShopState(sql, ann.id, best, phaseA)).refresh).toBe("none");
    expect(await refreshTowerShop(sql, ann.id, T0, { roll: 0 }, { best: 5, items: phaseA })).toMatchObject({ status: 409, body: { message: TOWER_SHOP_LINES.noneNew, shop: { refresh: "none", draw: 0 } } });
    expect(await sql.first("SELECT refreshed FROM tower_shop WHERE user_id = ?", ann.id)).toBeNull();
    // (A card from before a floor ended: new items, as before.)
    await moveRoll(sql, ann.id);
    expect(await refreshTowerShop(sql, ann.id, T0, { roll: 0 }, { best: 5, items: phaseA })).toMatchObject({ status: 409, body: { message: "The shop has new items. Take another look." } });
    expect((await towerShopState(sql, ann.id, 10, phaseA)).refresh).toBe("free");
    expect(await refreshTowerShop(sql, ann.id, T0, { roll: 1 }, { best: 10, items: phaseA })).toMatchObject({ status: 200, body: { shop: { refresh: "used", draw: 1 } } });
    // (This build (phase B): something new from the start.)
    expect((await towerShopState(sql, (await signedIn(sql, "bo@example.com")).id, 0)).refresh).toBe("free");
  });

  it("m4: a sale sent again answers what it sold and paid, from the ledger, whatever the request names now or the price became", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const a = await buyOne(sql, ann.id, "buy-00000a");
    const b = await buyOne(sql, ann.id, "buy-00000d");
    const first = await sell(sql, ann.id, a.id, "sell-00000a");
    expect(first).toMatchObject({ status: 200, body: { sold: a.id, message: TOWER_SHOP_LINES.sold(a.name, sellPrice(a)) } });
    const tickets = await ticketsOf(sql, ann.id);
    // (The same request naming the other item, with every price doubled since: the first sale's answer, nothing more moves.)
    const pricier = (id: TowerItemId): TowerItemDef => ({ ...ready(id), price: ready(id).price * 2 });
    expect(await sell(sql, ann.id, b.id, "sell-00000a", pricier)).toMatchObject({ status: 200, body: { sold: a.id, message: TOWER_SHOP_LINES.sold(a.name, sellPrice(a)) } });
    expect(await ticketsOf(sql, ann.id)).toBe(tickets);
    expect((await held(sql, ann.id))[b.id]).toBeGreaterThan(0);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("call 3: a solo floor's roll is in its end's batch: a write that fails moves nothing, and the end sent again moves it once (a loss, then a counted leave)", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const batch = sql.batch.bind(sql);
    let fail = 0;
    sql.batch = async (s) => {
      if (fail && s.some((x) => x.sql.includes("UPDATE tower_runs SET floor"))) {
        fail--;
        throw new Error("D1 hiccup");
      }
      return batch(s);
    };
    let t = T0;
    const f1 = await floorUnderWay(sql, ann.id, t);
    fail = 1;
    await expect(finish(sql, ann.id, f1, "lost", (t += MIN_WIN))).rejects.toThrow("D1 hiccup");
    expect(await roll(sql, ann.id)).toBe(0);
    expect((await finish(sql, ann.id, f1, "lost", ++t)).status).toBe(200);
    expect((await finish(sql, ann.id, f1, "lost", ++t)).status).toBe(200);
    expect(await roll(sql, ann.id)).toBe(1);
    const f2 = await nextFloor(sql, ann.id, ++t);
    fail = 1;
    await expect(stopTower(sql, ann.id, ++t, { fight: f2.id, moves: 5 }, { pool: POOL })).rejects.toThrow("D1 hiccup");
    expect(await roll(sql, ann.id)).toBe(1);
    expect(body<{ stopped: string }>(await stopTower(sql, ann.id, ++t, { fight: f2.id, moves: 5 }, { pool: POOL })).stopped).toBe("lost");
    expect(body<{ stopped: string }>(await stopTower(sql, ann.id, ++t, { fight: f2.id, moves: 5 }, { pool: POOL })).stopped).toBe("between");
    expect([await roll(sql, ann.id), await keptFloor(sql, ann.id)]).toEqual([2, 3]);
  });
});

describe("the delta review of #1316: a party floor's marks (n2: a member's items in one floor only; n1: a guest's end frees them)", () => {
  /** `uid` holds tickets for six deep floors and buys the first item it can on its counter (every item ready, best floor 99), as a party's member: its id. */
  async function buyOne(sql: Sql, uid: string, request: string): Promise<TowerItemId> {
    for (let f = 0; f < 6; f++) await payTickets(sql, uid, { fight: `${request.slice(-1)}${f}`.padEnd(18, "0"), floor: 99, now: T0 });
    const s = await towerShopState(sql, uid, 99, ready);
    const i = s.items.find((x) => x.state === "buy")!;
    expect((await buyTowerItem(sql, uid, T0, { item: i.id, roll: s.roll, draw: s.draw, request, party: true }, { best: 99, items: ready })).status).toBe(200);
    return i.id;
  }
  const sell = (sql: Sql, uid: string, item: string, request: string, now = T0 + 200) => sellTowerItem(sql, uid, now, { item, request, party: true }, { best: 99, items: ready });
  const held = async (sql: Sql, uid: string) => (await towerShopState(sql, uid, 99, ready)).held;
  const fightOfRow = async (sql: Sql, uid: string, kind: "solo" | "party") =>
    JSON.parse((await sql.first<{ fight: string | null }>("SELECT fight FROM tower_runs WHERE user_id = ? AND kind = ? AND status = 'open'", uid, kind))?.fight ?? "null") as Record<string, unknown> | null;

  it("n2: a member whose solo floor is under way joins a START: the party starts, none of their items go into its room, and the solo floor's are used once", async () => {
    const sql = await world();
    const [ann, bo] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com")];
    const item = await buyOne(sql, bo.id, "buy-0000n2");
    // (Bo begins a solo floor (his item in it) and closes the app.)
    const solo = await floorUnderWay(sql, bo.id, T0 + 300);
    expect((await fightOfRow(sql, bo.id, "solo"))?.items).toEqual([item]);
    // (Ann and Bo START a new party run: no refusal, and nothing of Bo's in its room.)
    const read = await preparePartyFloor(sql, [ann.id, bo.id], T0 + 400, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    expect(read.prep.settings.towerItems ?? []).toEqual([]);
    expect(await commitPartyFloor(sql, read.prep, { id: "f0000000000000n201", startedAt: T0 + 400, lobby: "ROOMN2" }, T0 + 400, new Set())).toBe(true);
    // (Back on his solo floor, the item lands there: used once, by that floor's op.)
    expect(await useTowerItem(sql, bo.id, solo, item, T0 + 500)).toBe(true);
    expect(await held(sql, bo.id)).toEqual({});
    expect((await sql.all("SELECT op_id FROM ledger WHERE op_id LIKE 'tower-use:%' AND leg = 0")).length).toBe(1);
    for (const u of [ann, bo]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("n2: a solo floor begun between a START's plan and its commit refuses the commit (read again, without those items); a START committing between a solo floor's look and its write refuses the floor", async () => {
    const sql = await world();
    const [ann, bo] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com")];
    const item = await buyOne(sql, bo.id, "buy-0000n3");
    expect((await newTowerRun(sql, bo.id, T0, { confirm: true, pool: POOL, seed: 4343 })).status).toBe(200);
    // (The plan read with Bo idle carries his item; his solo floor begins before the commit: the commit is refused.)
    const first = await preparePartyFloor(sql, [ann.id, bo.id], T0 + 1, { pool: POOL, seed: 777 });
    if (!first.ok) throw new Error("refused");
    expect(first.prep.settings.towerItems).toEqual([{ item, holder: bo.id }]);
    const solo = body<{ fight: { id: string } }>(await startTowerFloor(sql, bo.id, T0 + 2, { pool: POOL })).fight.id;
    expect(await commitPartyFloor(sql, first.prep, { id: "f0000000000000n301", startedAt: T0 + 3, lobby: "ROOMN3" }, T0 + 3, new Set())).toBe(false);
    expect(await sql.first("SELECT 1 AS x FROM tower_runs WHERE kind = 'party'")).toBeNull();
    // (Read again: without his item, and it begins.)
    const again = await preparePartyFloor(sql, [ann.id, bo.id], T0 + 4, { pool: POOL, seed: 777 });
    if (!again.ok) throw new Error("refused");
    expect(again.prep.settings.towerItems ?? []).toEqual([]);
    expect(await commitPartyFloor(sql, again.prep, { id: "f0000000000000n302", startedAt: T0 + 4, lobby: "ROOMN3" }, T0 + 4, new Set())).toBe(true);
    // (The other order: Ann's solo floor looks, finds nothing under way, and a START with her item commits just before her write.)
    const annItem = await buyOne(sql, ann.id, "buy-0000n4");
    await partyFloorWrite(sql, T0 + 5, "f0000000000000n302", { uid: ann.id, outcome: "left", moves: 0 }, { pool: POOL });
    await partyFloorWrite(sql, T0 + 5, "f0000000000000n302", { uid: bo.id, outcome: "left", moves: 0 }, { pool: POOL });
    expect((await stopTower(sql, bo.id, T0 + 6, { fight: solo, moves: 0 }, { pool: POOL })).status).toBe(200);
    expect((await newTowerRun(sql, ann.id, T0 + 7, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    const party = await preparePartyFloor(sql, [ann.id, bo.id], T0 + 8, { pool: POOL });
    if (!party.ok) throw new Error("refused");
    expect(party.prep.settings.towerItems).toEqual(expect.arrayContaining([{ item: annItem, holder: ann.id }]));
    let raced = false;
    const racing: Sql = {
      ...sql,
      async first(q, ...p) {
        if (q.startsWith("UPDATE tower_runs SET met = ?, members = ?, fight = ?") && !raced) {
          raced = true;
          expect(await commitPartyFloor(sql, party.prep, { id: "f0000000000000n303", startedAt: T0 + 9, lobby: "ROOMN4" }, T0 + 9, new Set())).toBe(true);
        }
        return sql.first(q, ...p);
      },
    };
    expect(await startTowerFloor(racing, ann.id, T0 + 9, { pool: POOL })).toMatchObject({ status: 409, body: { message: TOWER_LINES.elsewhere } });
    expect(await fightOfRow(sql, ann.id, "solo")).toBeNull();
    expect((await fightOfRow(sql, ann.id, "party"))?.id).toBe("f0000000000000n303");
  });

  it("n1: a guest who leaves a host's floor at the party's 6th move comes off it: their sale and their own floor go through mid-floor, their counter moves once there, never again at the host's end", async () => {
    const sql = await world();
    const [ann, bo] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com")];
    const item = await buyOne(sql, bo.id, "buy-0000n5");
    expect((await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    expect((await newTowerRun(sql, bo.id, T0, { confirm: true, pool: POOL, seed: 4343 })).status).toBe(200);
    const read = await preparePartyFloor(sql, [ann.id, bo.id], T0 + 1, { pool: POOL, host: ann.id });
    if (!read.ok) throw new Error("refused");
    const fight: Fight = { id: "f0000000000000n501", startedAt: T0 + 1, lobby: "ROOMN5" };
    expect(await commitPartyFloor(sql, read.prep, fight, T0 + 1, new Set())).toBe(true);
    expect((await fightOfRow(sql, ann.id, "solo"))?.with).toEqual([bo.id]);
    // (Bo leaves at the party's 6th move: written as it happens, and again (the room's retry).)
    for (let k = 0; k < 2; k++) await partyFloorWrite(sql, T0 + 30_000 + k, fight.id, { uid: bo.id, outcome: "left", moves: 6 }, { pool: POOL });
    const after = await fightOfRow(sql, ann.id, "solo");
    expect(after).toMatchObject({ id: fight.id, lobby: "ROOMN5" });
    expect(after && "with" in after).toBe(false);
    expect([await roll(sql, ann.id), await roll(sql, bo.id)]).toEqual([0, 1]);
    expect((await towerShopState(sql, bo.id, 99, ready)).busy).toBe(false);
    expect(await sell(sql, bo.id, item, "sell-0000n5")).toMatchObject({ status: 200, body: { sold: item } });
    expect((await startTowerFloor(sql, bo.id, T0 + 30_100, { pool: POOL })).status).toBe(200);
    // (Ann's party ends the floor: her counter moves, Bo's not again.)
    await partyFloorWrite(sql, T0 + 60_000, fight.id, { uid: ann.id, outcome: "won" }, { pool: POOL });
    expect([await roll(sql, ann.id), await roll(sql, bo.id)]).toEqual([1, 1]);
    for (const u of [ann, bo]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("n1: a guest who leaves free gets no roll, then or from the host's end; one who stays to the end gets one; their end waits for an item use of theirs the room hasn't written", async () => {
    const sql = await world();
    const [ann, bo, cy] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com"), await signedIn(sql, "cy@example.com")];
    const item = await buyOne(sql, cy.id, "buy-0000n6");
    expect((await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    const read = await preparePartyFloor(sql, [ann.id, bo.id, cy.id], T0 + 1, { pool: POOL, host: ann.id });
    if (!read.ok) throw new Error("refused");
    const fight: Fight = { id: "f0000000000000n601", startedAt: T0 + 1, lobby: "ROOMN6" };
    expect(await commitPartyFloor(sql, read.prep, fight, T0 + 1, new Set())).toBe(true);
    // (Bo leaves before the party's 2nd move: free. Off the fight, no roll.)
    await partyFloorWrite(sql, T0 + 2, fight.id, { uid: bo.id, outcome: "left", moves: 1 }, { pool: POOL });
    expect((await fightOfRow(sql, ann.id, "solo"))?.with).toEqual([cy.id]);
    expect(await roll(sql, bo.id)).toBe(0);
    // (Cy's item lands, then Cy leaves: the room's write of the use fails once, so Cy's end waits on it (still on the fight, nothing sold).)
    let failUse = true;
    const flaky: Sql = {
      ...sql,
      async batch(statements) {
        if (failUse && statements.some((s) => s.params.some((p) => typeof p === "string" && p.startsWith("tower-use:")))) {
          failUse = false;
          throw new Error("D1 hiccup");
        }
        return sql.batch(statements);
      },
    };
    const rec = { code: "ROOMN6", towerQueue: [{ fight: fight.id, use: { uid: cy.id, item } }, { fight: fight.id, end: { uid: cy.id, outcome: "left" as const, moves: 9 } }] } as unknown as LobbyRecord;
    expect((await writeTowerEnds({ sql: flaky, paused: false, off: [] }, rec, T0 + 3, async () => undefined)).written).toBe(0);
    expect(rec.towerQueue).toHaveLength(2);
    expect((await fightOfRow(sql, ann.id, "solo"))?.with).toEqual([cy.id]);
    expect(await sell(sql, cy.id, item, "sell-0000n6", T0 + 4)).toMatchObject({ status: 409 });
    // (The next wake writes both: the use first, then Cy's end (off the fight, one roll); Cy holds none to sell.)
    expect((await writeTowerEnds({ sql: flaky, paused: false, off: [] }, rec, T0 + 5, async () => undefined)).written).toBe(2);
    expect(await held(sql, cy.id)).toEqual({});
    expect(await fightOfRow(sql, ann.id, "solo")).not.toHaveProperty("with");
    expect(await roll(sql, cy.id)).toBe(1);
    // (Ann's end: hers moves; Bo's (free) and Cy's (already) don't.)
    await partyFloorWrite(sql, T0 + 60_000, fight.id, { uid: ann.id, outcome: "lost" }, { pool: POOL });
    expect([await roll(sql, ann.id), await roll(sql, bo.id), await roll(sql, cy.id)]).toEqual([1, 0, 1]);
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });
});

describe("tower shop v2, phase B: Extra Life (used as it's bought: a life for your open solo climb, one a climb, no slot)", () => {
  /** Extra Life on `uid`'s counter: tickets for it, and a seed whose counter shows it (every item ready, Extra Life too: withLife; best floor 99). */
  async function lifeCard(sql: Sql, uid: string) {
    for (let f = 0; f < 10; f++) await payTickets(sql, uid, { fight: `L${f}`.padEnd(18, "0"), floor: 99, now: T0 });
    for (let k = 0; k < 400; k++) {
      const s = await towerShopState(sql, uid, 99, withLife);
      if (s.items.some((i) => i.id === "extra-life")) return s;
      await moveRoll(sql, uid);
    }
    throw new Error("no Extra Life on the counter");
  }
  const buyLife = (sql: Sql, uid: string, s: { roll: number; draw: 0 | 1 }, request: string, now = T0 + 5) => buyTowerItem(sql, uid, now, { item: "extra-life", roll: s.roll, draw: s.draw, request }, { best: 99, items: withLife });

  it("adds a life to the open solo climb in the buy's own batch, once a climb; no climb or a floor under way: refused with why; it holds no slot", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    // (No climb open: greyed "Start a climb first", and the buy refused as every buy outside a climb is (Dec 8, round 2).)
    let s = await lifeCard(sql, ann.id);
    expect(s.items.find((i) => i.id === "extra-life")?.state).toBe("noclimb");
    expect(await buyLife(sql, ann.id, s, "life-00001")).toMatchObject({ status: 409, body: { message: TOWER_SHOP_LINES.closed } });
    // (A floor under way: "Finish your floor first".)
    const fight = await floorUnderWay(sql, ann.id, T0 + 1);
    s = await towerShopState(sql, ann.id, 99, withLife);
    expect(s.items.find((i) => i.id === "extra-life")?.state).toBe("busy");
    expect(await buyLife(sql, ann.id, s, "life-00002")).toMatchObject({ status: 409 });
    expect((await finish(sql, ann.id, fight, "lost", T0 + 2)).status).toBe(200);
    s = await lifeCard(sql, ann.id);
    const before = await ticketsOf(sql, ann.id);
    const a = await buyLife(sql, ann.id, s, "life-00003");
    expect(a).toMatchObject({ status: 200, body: { bought: "extra-life", message: TOWER_SHOP_LINES.boughtLife } });
    expect(await ticketsOf(sql, ann.id)).toBe(before - towerItem("extra-life").price);
    // (No slot: nothing held.)
    expect((a.body.shop as { held: Record<string, number> }).held).toEqual({});
    // (Sent again: answered as bought, nothing more taken; the climb has one more life.)
    expect(await buyLife(sql, ann.id, s, "life-00003")).toMatchObject({ status: 200, body: { bought: "extra-life" } });
    expect(await ticketsOf(sql, ann.id)).toBe(before - towerItem("extra-life").price);
    const run = await sql.first<{ met: string }>("SELECT met FROM tower_runs WHERE user_id = ? AND kind = 'solo' AND status = 'open'", ann.id);
    expect(JSON.parse(run!.met).extra).toBe(1);
    // (The download lists it with its climb, and the run's view carries it for the desk's "Start over" (the review of #1318, m6 and a nit).)
    expect((await towerDownload(sql, ann.id)).runs).toEqual([expect.objectContaining({ kind: "solo", extra: 1, queens: 0 })]);
    expect((await towerState(sql, ann.id, POOL)).runs.solo).toMatchObject({ extra: 1 });
    // (One a climb.)
    s = await lifeCard(sql, ann.id);
    expect(s.items.find((i) => i.id === "extra-life")?.state).toBe("once");
    expect(await buyLife(sql, ann.id, s, "life-00004")).toMatchObject({ status: 409, body: { message: "One a climb" } });
    // (Lives: two a climb and the one bought. Floor 1 was lost; two more losses leave the climb on, the third ends it.)
    for (let k = 0; k < 3; k++) {
      const next = await nextFloor(sql, ann.id, T0 + 100 + k * 10);
      const end = await finish(sql, ann.id, next.id, "lost", T0 + 101 + k * 10);
      expect(end.body, `loss ${k + 2}`).toMatchObject({ status: k < 2 ? "open" : "out", lives: k < 2 ? 1 - k : 0 });
    }
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("refused because your climb ended meanwhile, with none open now: \"Start a climb to shop.\", as every other buy (the delta review of #1335, n2)", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    expect((await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    let t = T0 + 1;
    // (Down to her last life, then Extra Life on her counter.)
    while (((await towerState(sql, ann.id, POOL)).runs.solo?.lives ?? 0) > 0) {
      const f = await nextFloor(sql, ann.id, ++t);
      await finish(sql, ann.id, f.id, "lost", (t += MIN_WIN));
    }
    const s = await lifeCard(sql, ann.id);
    expect(s.items.find((i) => i.id === "extra-life")?.state).toBe("buy");
    // (The floor that ends her climb begins and is lost between the buy's read and its statement.)
    const batch = sql.batch.bind(sql);
    let meanwhile = true;
    sql.batch = async (list) => {
      if (meanwhile && JSON.stringify(list.map((x) => x.params)).includes("life-000n2")) {
        meanwhile = false;
        const f = await nextFloor(sql, ann.id, ++t);
        expect(await finish(sql, ann.id, f.id, "lost", (t += MIN_WIN))).toMatchObject({ status: 200, body: { status: "out" } });
      }
      return batch(list);
    };
    const before = await ticketsOf(sql, ann.id);
    const out = await buyLife(sql, ann.id, s, "life-000n2", ++t);
    sql.batch = batch;
    expect(meanwhile).toBe(false);
    expect(out).toMatchObject({ status: 409, body: { message: TOWER_SHOP_LINES.closed } });
    // (Nothing bought: the end took her tickets, none to the seal.)
    expect([before > 0, await ticketsOf(sql, ann.id), await sql.first("SELECT 1 AS x FROM ledger WHERE reason = 'tower-shop'")]).toEqual([true, 0, null]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});

describe("a climb's start tickets (Eric, Dec 7: \"the first time you go to the shop ... Here's an extra 100 tickets to get you started\")", () => {
  const S = TOWER_SHOP.startTickets;
  /** Floors lost until the open solo climb is out (its lives, then the one that ends it). */
  async function outOf(sql: Sql, userId: string, t: number) {
    for (let k = 0; (await towerState(sql, userId, POOL)).runs.solo && k < 10; k++) {
      const f = await nextFloor(sql, userId, ++t);
      await finish(sql, userId, f.id, "lost", (t += MIN_WIN));
    }
    return t;
  }
  /** A party of `uids` (each a copy: their own climb) begins a floor and the room writes `outcome` for everyone. */
  async function partyFloor(sql: Sql, uids: string[], now: number, id: string, outcome: "won" | "lost", host?: string) {
    const read = await preparePartyFloor(sql, uids, now, { pool: POOL, seed: 777, ...(host ? { host } : {}) });
    if (!read.ok) throw new Error("refused");
    const fight: Fight = { id, startedAt: now, lobby: `R${id.slice(-4)}` };
    expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
    const rec = { code: fight.lobby, towerQueue: uids.map((uid) => ({ fight: id, end: { uid, outcome } })) } as unknown as LobbyRecord;
    await writeTowerEnds({ sql, paused: false, off: [] }, rec, now + 1000, async () => undefined);
    return read.prep.plan.kind;
  }

  it("paid on the first visit once the climb has won a floor, never before (none open, a floor under way, a floor lost), never twice (a second visit, two tabs at once)", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    expect(S).toBe(100);
    expect(await payStartTickets(sql, ann.id, T0)).toBeNull();
    let t = T0;
    const f1 = await floorUnderWay(sql, ann.id, t);
    expect(await payStartTickets(sql, ann.id, ++t)).toBeNull();
    // (Floor 1 lost: a life spent and floor 2 next, but no floor won yet.)
    await finish(sql, ann.id, f1, "lost", (t += MIN_WIN));
    expect(await payStartTickets(sql, ann.id, ++t)).toBeNull();
    const f2 = await nextFloor(sql, ann.id, ++t);
    await finish(sql, ann.id, f2.id, "won", (t += MIN_WIN));
    const won = await ticketsOf(sql, ann.id);
    expect(won).toBe(floorTickets(2));
    // (Two tabs opening his page at once, the first visits since the win: exactly one pays; then a second visit, nothing.)
    expect((await Promise.all([payStartTickets(sql, ann.id, ++t), payStartTickets(sql, ann.id, ++t)])).filter(Boolean)).toEqual([{ earned: S, total: won + S }]);
    expect(await payStartTickets(sql, ann.id, ++t)).toBeNull();
    // (Later floors and later visits: nothing more for this climb.)
    const f3 = await nextFloor(sql, ann.id, ++t);
    await finish(sql, ann.id, f3.id, "won", (t += MIN_WIN));
    expect(await payStartTickets(sql, ann.id, ++t)).toBeNull();
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(2) + floorTickets(3) + S);
    expect(await sql.all("SELECT op_id, delta, reason FROM ledger WHERE reason = 'tower-start'")).toHaveLength(1);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a visit read as due whose pay another visit took first (a race): nothing more, and it answers none", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const f1 = await floorUnderWay(sql, ann.id);
    await finish(sql, ann.id, f1, "won", T0 + 1 + MIN_WIN);
    // (The other visit's pay lands between this one's read and its statement.)
    const batch = sql.batch.bind(sql);
    let meanwhile = true;
    sql.batch = async (list) => {
      if (meanwhile && list.some((x) => JSON.stringify(x.params).includes("tower-start:"))) {
        meanwhile = false;
        expect((await payStartTickets(sql, ann.id, T0 + 2 + MIN_WIN))?.earned).toBe(S);
      }
      return batch(list);
    };
    expect(await payStartTickets(sql, ann.id, T0 + 3 + MIN_WIN)).toBeNull();
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(1) + S);
  });

  it("once per climb: a new climb pays again only once its own floor is won; starting over, a climb that's out and a climb replaced before a win pay nothing", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    let t = T0 + 1;
    const f1 = await floorUnderWay(sql, ann.id, T0);
    await finish(sql, ann.id, f1, "won", (t += MIN_WIN));
    expect((await payStartTickets(sql, ann.id, ++t))?.earned).toBe(S);
    // (Started over: a new climb, nothing until a floor of it is won.)
    expect((await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 99 })).status).toBe(200);
    expect(await payStartTickets(sql, ann.id, ++t)).toBeNull();
    for (let k = 0; k < 3; k++) expect((await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 100 + k })).status).toBe(200);
    expect(await payStartTickets(sql, ann.id, ++t)).toBeNull();
    const f = await nextFloor(sql, ann.id, ++t);
    await finish(sql, ann.id, f.id, "won", (t += MIN_WIN));
    expect((await payStartTickets(sql, ann.id, ++t))?.earned).toBe(S);
    // (A climb that has won a floor but ends before a visit (out): no climb, nothing.)
    expect((await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 200 })).status).toBe(200);
    const g = await nextFloor(sql, ann.id, ++t);
    await finish(sql, ann.id, g.id, "won", (t += MIN_WIN));
    t = await outOf(sql, ann.id, t);
    expect((await towerState(sql, ann.id, POOL)).runs.solo).toBeNull();
    expect(await payStartTickets(sql, ann.id, ++t)).toBeNull();
    expect(await sql.all("SELECT op_id FROM ledger WHERE reason = 'tower-start'")).toHaveLength(2);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("the card says whether a climb of yours is open (outside one, the page's shelves and buttons grey): none, solo, a party copy, a climb that's out", async () => {
    const sql = await world();
    const [ann, bo] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com")];
    expect((await towerShopState(sql, ann.id, 0)).climbing).toBe(false);
    let t = await floorUnderWay(sql, ann.id).then(() => T0 + 1);
    expect((await towerShopState(sql, ann.id, 0)).climbing).toBe(true);
    // (The floor under way ends: out after the lives.)
    const under = (await towerState(sql, ann.id, POOL)).runs.solo!.fight!.id;
    await finish(sql, ann.id, under, "lost", (t += MIN_WIN));
    t = await outOf(sql, ann.id, t);
    expect((await towerState(sql, ann.id, POOL)).runs.solo).toBeNull();
    expect((await towerShopState(sql, ann.id, 0)).climbing).toBe(false);
    // (Only a party copy: climbing.)
    await partyFloor(sql, [ann.id, bo.id], t + 1, "f00000000000000801", "lost");
    expect([(await towerShopState(sql, ann.id, 0)).climbing, (await towerShopState(sql, bo.id, 0)).climbing]).toEqual([true, true]);
  });

  it("outside a climb the seal sells nothing and buys nothing back (Dec 8, rounds 2 and 6): a buy, refresh or sale sent anyway is refused with why, nothing spent, used or sold; a party's member buys and sells", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    for (let f = 0; f < 6; f++) await payTickets(sql, ann.id, { fight: `${f}`.repeat(18), floor: 99, now: T0 });
    const tickets = await ticketsOf(sql, ann.id);
    const s = await towerShopState(sql, ann.id, 99, ready);
    expect(s.climbing).toBe(false);
    const item = s.items.find((i) => i.state === "buy")!;
    const buy = (request: string, party?: boolean) => buyTowerItem(sql, ann.id, T0 + 1, { item: item.id, roll: s.roll, draw: s.draw, request, ...(party ? { party } : {}) }, { best: 99, items: ready });
    expect(await buy("tap-c00001")).toMatchObject({ status: 409, body: { message: TOWER_SHOP_LINES.closed, shop: { climbing: false } } });
    expect(await refreshTowerShop(sql, ann.id, T0 + 1, { roll: s.roll }, { best: 99, items: ready })).toMatchObject({ status: 409, body: { message: TOWER_SHOP_LINES.closed } });
    expect([await ticketsOf(sql, ann.id), (await towerShopState(sql, ann.id, 99, ready)).held, (await towerShopState(sql, ann.id, 99, ready)).refresh]).toEqual([tickets, {}, "free"]);
    // (Only `party: true` itself counts: a host's guest holds no climb of their own.)
    expect((await buyTowerItem(sql, ann.id, T0 + 1, { item: item.id, roll: s.roll, draw: s.draw, request: "tap-c00002", party: "yes" }, { best: 99, items: ready })).status).toBe(409);
    expect(await buy("tap-c00003", true)).toMatchObject({ status: 200, body: { bought: item.id } });
    expect((await refreshTowerShop(sql, ann.id, T0 + 2, { roll: s.roll, party: true }, { best: 99, items: ready })).status).toBe(200);
    // (A sale outside a climb and a party: "Start a climb to shop.", nothing sold or paid. From a tower party's page: taken.)
    const paid = await ticketsOf(sql, ann.id);
    expect(await sellTowerItem(sql, ann.id, T0 + 3, { item: item.id, request: "sell-c00001" }, { best: 99, items: ready })).toMatchObject({ status: 409, body: { message: TOWER_SHOP_LINES.closed, shop: { held: { [item.id]: 1 } } } });
    expect(await ticketsOf(sql, ann.id)).toBe(paid);
    expect(await sellTowerItem(sql, ann.id, T0 + 3, { item: item.id, request: "sell-c00002", party: true }, { best: 99, items: ready })).toMatchObject({ status: 200, body: { sold: item.id } });
    // (A climb open: the same buy goes through without it.)
    expect((await newTowerRun(sql, ann.id, T0 + 4, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    const open = await towerShopState(sql, ann.id, 99, ready);
    const next = open.items.find((i) => i.state === "buy")!;
    expect((await buyTowerItem(sql, ann.id, T0 + 5, { item: next.id, roll: open.roll, draw: open.draw, request: "tap-c00004" }, { best: 99, items: ready })).status).toBe(200);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a party: each member once, for their own copy; a host's guest, holding no climb of theirs, nothing; where signing in is set up, a guest nothing", async () => {
    const sql = await world();
    const now = Date.now();
    const [ann, bo, cy] = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now), await signedIn(sql, "cy@example.com", now)];
    expect(await partyFloor(sql, [ann.id, bo.id], now, "f00000000000000901", "won")).toBe("new");
    for (const u of [ann, bo]) {
      expect(await payStartTickets(sql, u.id, now + 2000)).toEqual({ earned: S, total: floorTickets(1) + S });
      expect(await payStartTickets(sql, u.id, now + 3000)).toBeNull();
    }
    // (Ann leads Cy, who holds no climb, up Ann's solo climb: Ann's climb pays Ann once it's won a floor; Cy is paid nothing, ever.)
    expect((await newTowerRun(sql, ann.id, now + 4000, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    expect(await partyFloor(sql, [ann.id, cy.id], now + 5000, "f00000000000000902", "won", ann.id)).toBe("host");
    expect((await payStartTickets(sql, ann.id, now + 7000))?.earned).toBe(S);
    expect(await payStartTickets(sql, cy.id, now + 7000)).toBeNull();
    expect((await towerShopState(sql, cy.id, 0)).climbing).toBe(false);
    // (Where signing in is set up, a guest's climb pays nothing.)
    const g = await guest(sql, now);
    const f = await floorUnderWay(sql, g.id, now);
    await finish(sql, g.id, f, "won", now + 1 + MIN_WIN);
    expect(await payStartTickets(sql, g.id, now + 2 + MIN_WIN, { signedInOnly: true })).toBeNull();
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("a guest's climb paid, then signed in: the climb moves to the account and is never paid again", async () => {
    const sql = await world();
    const g = await guest(sql);
    const f = await floorUnderWay(sql, g.id);
    await finish(sql, g.id, f, "won", T0 + 1 + MIN_WIN);
    expect((await payStartTickets(sql, g.id, T0 + 2 + MIN_WIN))?.earned).toBe(S);
    const ann = await signInWithIdentity(sql, g, "email", "ann@example.com", {}, T0 + 3 + MIN_WIN);
    expect((await towerState(sql, ann.id, POOL)).runs.solo).not.toBeNull();
    expect(await payStartTickets(sql, ann.id, T0 + 4 + MIN_WIN)).toBeNull();
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(1) + S);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("startTickets 0 (turned off) or not a whole number: nothing paid or written, and his page still opens; set back, the climb is paid once (the review of #1335, finding 1)", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const f = await floorUnderWay(sql, ann.id);
    await finish(sql, ann.id, f, "won", T0 + 1 + MIN_WIN);
    const visit = async () => {
      const res = (await towerResponse(new Request("https://x/api/tower/shop/visit", { method: "POST", body: "{}" }), sql, ann.id, { off: [], soloPaused: false, testSwitches: false }, T0 + 2 + MIN_WIN))!;
      return { status: res.status, body: (await res.json()) as { tickets: number; climbing: boolean; start?: unknown } };
    };
    const shop: { startTickets: number } = TOWER_SHOP;
    const was = shop.startTickets;
    try {
      for (const off of [0, 0.5, -100]) {
        shop.startTickets = off;
        expect(await payStartTickets(sql, ann.id, T0 + 2 + MIN_WIN), `${off}`).toBeNull();
        const v = await visit();
        expect(v, `${off}`).toMatchObject({ status: 200, body: { tickets: floorTickets(1), climbing: true } });
        expect(v.body.start, `${off}`).toBeUndefined();
      }
    } finally {
      shop.startTickets = was;
    }
    expect(await sql.all("SELECT op_id FROM ledger WHERE reason = 'tower-start'")).toEqual([]);
    expect((await visit()).body).toMatchObject({ tickets: floorTickets(1) + S, start: { earned: S, total: floorTickets(1) + S } });
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("POST /api/tower/shop/visit: the card with the tickets in it and `start` on the visit that paid; then the card alone", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const f = await floorUnderWay(sql, ann.id);
    await finish(sql, ann.id, f, "won", T0 + 1 + MIN_WIN);
    const visit = async () => (await (await towerResponse(new Request("https://x/api/tower/shop/visit", { method: "POST", body: "{}" }), sql, ann.id, { off: [], soloPaused: false, testSwitches: false }, T0 + 2 + MIN_WIN))!.json()) as { tickets: number; climbing: boolean; start?: unknown };
    expect(await visit()).toMatchObject({ tickets: floorTickets(1) + S, climbing: true, start: { earned: S, total: floorTickets(1) + S } });
    const again = await visit();
    expect(again).toMatchObject({ tickets: floorTickets(1) + S, climbing: true });
    expect(again.start).toBeUndefined();
  });
});

describe("a bought item's spot refills (Eric, Dec 8: \"when you buy an item, it refreshes the item that you just bought and puts a new one in its place\")", () => {
  const dealt = async (sql: Sql, uid: string) => (await sql.first<{ shelf: string | null }>("SELECT shelf FROM tower_shop WHERE user_id = ?", uid))?.shelf ?? null;
  async function rich(sql: Sql, email: string) {
    const u = await climber(sql, email);
    for (let f = 0; f < 6; f++) await payTickets(sql, u.id, { fight: `${email[0]}${f}`.padEnd(18, "0"), floor: 99, now: T0 });
    return u;
  }
  const buy = (sql: Sql, uid: string, item: string, s: { roll: number; draw: 0 | 1 }, request: string, items = ready) => buyTowerItem(sql, uid, T0 + 100, { item, roll: s.roll, draw: s.draw, request }, { best: 99, items });

  it("the server deals a new item into the bought one's spot, stored with the counter: the other two stay put, a reload or second tab shows the same, the refresh and its count are untouched; a stale tab's buy of the bought item is refused", async () => {
    const sql = await world();
    const ann = await rich(sql, "ann@example.com");
    const a = (await ledgerAccount(sql, ann.id))!;
    const s = await towerShopState(sql, ann.id, 99, ready);
    const ids = s.items.map((i) => i.id);
    const before = await ticketsOf(sql, ann.id);
    const got = await buy(sql, ann.id, ids[1]!, s, "tap-r00001");
    expect(got.status).toBe(200);
    const shop = got.body.shop as TowerShopState;
    expect([shop.items[0]!.id, shop.items[2]!.id]).toEqual([ids[0], ids[2]]);
    expect(ids).not.toContain(shop.items[1]!.id);
    expect([shop.roll, shop.draw, shop.refresh]).toEqual([s.roll, s.draw, s.refresh]);
    // (Stored: a reload reads the same, drawn by core shopShelf from the spot bought.)
    expect(JSON.parse((await dealt(sql, ann.id))!)).toEqual({ roll: s.roll, draw: 0, bought: [1] });
    expect((await towerShopState(sql, ann.id, 99, ready)).items.map((i) => i.id)).toEqual(shop.items.map((i) => i.id));
    expect(shop.items.map((i) => i.id)).toEqual(shopShelf(a.account, s.roll, 0, { best: 99, floor: 1 }, [1], TOWER_ITEM_IDS, ready));
    // (A tab still showing the old counter buys the item bought: refused "new items", nothing spent.)
    expect(await buy(sql, ann.id, ids[1]!, s, "tap-r00002")).toMatchObject({ status: 409, body: { message: TOWER_SHOP_LINES.gone } });
    expect(await ticketsOf(sql, ann.id)).toBe(before - s.items[1]!.price);
    // (The new one bought: its spot is dealt another, new to this visit.)
    const third = await buy(sql, ann.id, shop.items[1]!.id, s, "tap-r00003");
    const again = (third.body.shop as TowerShopState).items.map((i) => i.id);
    expect([again[0], again[2]]).toEqual([ids[0], ids[2]]);
    expect([...ids, shop.items[1]!.id]).not.toContain(again[1]);
    // (The refresh still there, then used: its three are the refresh's own; the next buy there deals into its spot as well.)
    const r = await refreshTowerShop(sql, ann.id, T0 + 200, { roll: s.roll }, { best: 99, items: ready });
    expect(r.status).toBe(200);
    const fresh = r.body.shop as TowerShopState;
    expect(fresh.items.map((i) => i.id)).toEqual(stockOf(a.account, s.roll, 1, 99));
    expect((await buy(sql, ann.id, fresh.items[0]!.id, fresh, "tap-r00004")).status).toBe(200);
    expect(JSON.parse((await dealt(sql, ann.id))!)).toEqual({ roll: s.roll, draw: 1, bought: [0] });
    // (A floor's end: the next counter is dealt whole again.)
    await moveRoll(sql, ann.id, T0 + 300);
    const next = await towerShopState(sql, ann.id, 99, ready);
    expect(next.items.map((i) => i.id)).toEqual(stockOf(a.account, next.roll, 0, 99));
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("two tabs buying at once: the buy whose shelf changed under it is refused, nothing spent, and goes through when tried again; an Extra Life bought refills its spot too", async () => {
    const sql = await world();
    const ann = await rich(sql, "ann@example.com");
    const s = await towerShopState(sql, ann.id, 99, ready);
    const before = await ticketsOf(sql, ann.id);
    // (Another tab's buy goes in between this buy's read of the counter and its statement.)
    const batch = sql.batch.bind(sql);
    let meanwhile: (() => Promise<unknown>) | null = () => buy(sql, ann.id, s.items[0]!.id, s, "tap-t00001");
    sql.batch = async (list) => {
      const m = meanwhile;
      if (m && list.some((x) => JSON.stringify(x.params).includes("tower-buy:"))) {
        meanwhile = null;
        await m();
      }
      return batch(list);
    };
    expect(await buy(sql, ann.id, s.items[2]!.id, s, "tap-t00002")).toMatchObject({ status: 409, body: { message: TOWER_SHOP_LINES.again } });
    sql.batch = batch;
    expect(await ticketsOf(sql, ann.id)).toBe(before - s.items[0]!.price);
    expect((await buy(sql, ann.id, s.items[2]!.id, s, "tap-t00003")).status).toBe(200);
    const now = await towerShopState(sql, ann.id, 99, ready);
    expect(now.items[1]!.id).toBe(s.items[1]!.id);
    expect([now.items[0]!.id, now.items[2]!.id].some((id) => s.items.some((i) => i.id === id))).toBe(false);
    expect(now.held).toEqual({ [s.items[0]!.id]: 1, [s.items[2]!.id]: 1 });
    // (Extra Life: no slot, a life for the climb, and its spot dealt a new item.)
    const bo = await rich(sql, "bo@example.com");
    const life = (id: TowerItemId): TowerItemDef => ({ ...withLife(id), weight: id === "extra-life" ? 1_000_000 : 1 });
    const sb = await towerShopState(sql, bo.id, 99, life);
    const k = sb.items.findIndex((i) => i.id === "extra-life");
    expect(k).toBeGreaterThanOrEqual(0);
    expect((await buy(sql, bo.id, "extra-life", sb, "tap-l00001", life)).status).toBe(200);
    const after = await towerShopState(sql, bo.id, 99, life);
    expect(after.items[k]!.id).not.toBe("extra-life");
    expect(after.items.filter((_, j) => j !== k).map((i) => i.id)).toEqual(sb.items.filter((_, j) => j !== k).map((i) => i.id));
    for (const u of [ann, bo]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });
});

describe("tickets and items last for one climb (Eric, Dec 8: \"When your run ends, your tickets go to 0.\"; \"The tickets, the items, it's a fresh run is a fresh run\")", () => {
  const S = TOWER_SHOP.startTickets;
  const A_FLOOR = floorTickets(1) + S;
  const ends = (sql: Sql) => sql.all<{ op_id: string; delta: number }>("SELECT op_id, delta FROM ledger WHERE reason = 'tower-end' AND asset_kind = 'tickets' ORDER BY rowid");
  /** The items a climb's end took (round 6), as `<op id> <item> <delta>`. */
  const itemEnds = async (sql: Sql) =>
    (await sql.all<{ op_id: string; asset_id: string; delta: number }>("SELECT op_id, asset_id, delta FROM ledger WHERE reason = 'tower-end' AND asset_kind = 'tower_item' ORDER BY rowid")).map(
      (e) => `${e.op_id} ${e.asset_id} ${e.delta}`,
    );
  /** Items given to an account, as a buy would hold them (the counter's draw is random; these tests only need some held). */
  let gifts = 0;
  const give = async (sql: Sql, uid: string, item: TowerItemId, n = 1) =>
    expect(await applyOp(sql, (await ledgerAccount(sql, uid))!, { id: `test-gift:${++gifts}`, reason: "test", now: T0, legs: [leg.towerItems(uid, item, n, "gift")] })).toBe("applied");
  const held = async (sql: Sql, uid: string) => (await towerShopState(sql, uid, 99, ready)).held;
  const soloId = async (sql: Sql, userId: string) => (await towerState(sql, userId, POOL)).runs.solo!.id;
  const soloOpen = async (sql: Sql, userId: string) => !!(await towerState(sql, userId, POOL)).runs.solo;
  const lowest = async (sql: Sql) => (await sql.first<{ n: number }>("SELECT MIN(tickets) AS n FROM wallets"))!.n;
  /** The open solo climb's next floor won, then the seal visited (its start tickets, the first time). */
  async function winAndVisit(sql: Sql, userId: string, t: number) {
    const f = await nextFloor(sql, userId, ++t);
    await finish(sql, userId, f.id, "won", (t += MIN_WIN));
    await payStartTickets(sql, userId, ++t);
    return t;
  }
  /** One floor of a party's climb: its START (`ended`: who agreed to end the copy they hold) and every member's end, as its room writes them. */
  async function room(sql: Sql, uids: string[], now: number, n: number, outcome: "won" | "lost", opts: { host?: string; ended?: string[] } = {}) {
    const read = await preparePartyFloor(sql, uids, now, { pool: POOL, seed: 777, ...(opts.host ? { host: opts.host } : {}) });
    if (!read.ok) throw new Error(`refused: ${JSON.stringify(read)}`);
    const fight: Fight = { id: `f${String(n).padStart(17, "0")}`, startedAt: now, lobby: `R${n}` };
    if (!(await commitPartyFloor(sql, read.prep, fight, now, new Set(opts.ended ?? [])))) return null;
    const rec = { code: fight.lobby, towerQueue: uids.map((uid) => ({ fight: fight.id, end: { uid, outcome } })) } as unknown as LobbyRecord;
    expect(await writeTowerEnds({ sql, paused: false, off: [] }, rec, now + 1000, async () => undefined)).toMatchObject({ failure: null });
    return { plan: read.prep.plan.kind, fight: fight.id, items: read.prep.settings.towerItems ?? [] };
  }
  const partyOpen = async (sql: Sql, userId: string) => !!(await sql.first("SELECT 1 AS x FROM tower_runs WHERE user_id = ? AND kind = 'party' AND status = 'open'", userId));

  it("each way a solo climb ends takes your tickets to 0, once (replaced by a new start, out by a loss, out by a counted leave), and the next climb is paid its 100 only once its own floor is won, so starting over gains nothing", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    let t = T0;
    expect((await newTowerRun(sql, ann.id, t, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    const a = await soloId(sql, ann.id);
    t = await winAndVisit(sql, ann.id, t);
    expect(await ticketsOf(sql, ann.id)).toBe(A_FLOOR);
    // (Started over: climb A's tickets go with it, in the new start's batch.)
    expect((await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 99 })).status).toBe(200);
    expect(await ticketsOf(sql, ann.id)).toBe(0);
    expect(await ends(sql)).toEqual([{ op_id: `tower-end:${a}`, delta: -A_FLOOR }]);
    expect(await payStartTickets(sql, ann.id, ++t)).toBeNull();
    // (The restart farm: starting over after each floor-1 win holds one climb's tickets at a time, never more.)
    for (let k = 0; k < 3; k++) {
      t = await winAndVisit(sql, ann.id, t);
      expect(await ticketsOf(sql, ann.id), `restart ${k}`).toBe(A_FLOOR);
      expect((await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 100 + k })).status).toBe(200);
      expect(await ticketsOf(sql, ann.id), `restart ${k}`).toBe(0);
    }
    // (A start without `confirm` replaces nothing and takes nothing.)
    t = await winAndVisit(sql, ann.id, t);
    const c = await soloId(sql, ann.id);
    expect((await newTowerRun(sql, ann.id, ++t, { confirm: false, pool: POOL })).status).toBe(409);
    expect(await ticketsOf(sql, ann.id)).toBe(A_FLOOR);
    // (Out by losses: the floor that ends it takes them. That result sent again takes nothing more, whatever you hold by then.)
    let last = "";
    for (let k = 0; k < 10 && (await soloOpen(sql, ann.id)); k++) {
      const f = await nextFloor(sql, ann.id, ++t);
      last = f.id;
      expect((await finish(sql, ann.id, f.id, "lost", (t += MIN_WIN))).status).toBe(200);
      if (await soloOpen(sql, ann.id)) expect(await ticketsOf(sql, ann.id)).toBe(A_FLOOR);
    }
    expect(await soloOpen(sql, ann.id)).toBe(false);
    expect(await ticketsOf(sql, ann.id)).toBe(0);
    await payTickets(sql, ann.id, { fight: "e00000000000000001", floor: 1, now: ++t });
    expect(await finish(sql, ann.id, last, "lost", ++t)).toMatchObject({ status: 200, body: { status: "out" } });
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(1));
    expect(await payStartTickets(sql, ann.id, ++t)).toBeNull();
    // (Out by counted leaves (your 2nd move on): the same. A free leave never ends a climb, so it takes nothing. The 30 held outside a climb
    // go with the next climb's end, as anything in your purse does.)
    expect((await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 300 })).status).toBe(200);
    const d = await soloId(sql, ann.id);
    t = await winAndVisit(sql, ann.id, t);
    const free = await nextFloor(sql, ann.id, ++t);
    expect(body<{ stopped: string }>(await stopTower(sql, ann.id, ++t, { fight: free.id, moves: 0 }, { pool: POOL })).stopped).toBe("free");
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(1) + A_FLOOR);
    for (let k = 0; k < 10 && (await soloOpen(sql, ann.id)); k++) {
      const f = await nextFloor(sql, ann.id, ++t);
      expect(body<{ stopped: string }>(await stopTower(sql, ann.id, ++t, { fight: f.id, moves: 5 }, { pool: POOL })).stopped).toBe("lost");
    }
    expect(await ticketsOf(sql, ann.id)).toBe(0);
    const all = await ends(sql);
    expect(all.map((e) => e.op_id)).toEqual([`tower-end:${a}`, expect.any(String), expect.any(String), expect.any(String), `tower-end:${c}`, `tower-end:${d}`]);
    expect(new Set(all.map((e) => e.op_id)).size).toBe(6);
    expect(all.map((e) => e.delta)).toEqual([...Array(5).fill(-A_FLOOR), -(floorTickets(1) + A_FLOOR)]);
    expect(await sql.all("SELECT op_id FROM ledger WHERE reason = 'tower-start'")).toHaveLength(6);
    expect(await lowest(sql)).toBe(0);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("each way a solo climb ends takes the items you hold too, once, in the batch that ends it (started over, out by a loss, out by a counted leave); the next climb starts with none and its own 100", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    let t = T0;
    expect((await newTowerRun(sql, ann.id, t, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    const a = await soloId(sql, ann.id);
    t = await winAndVisit(sql, ann.id, t);
    await give(sql, ann.id, "extra-pawn", 2);
    await give(sql, ann.id, "hush");
    // (Started over: climb A's items go with its tickets, in the new start's batch, an op each.)
    expect((await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 99 })).status).toBe(200);
    expect([await held(sql, ann.id), await ticketsOf(sql, ann.id)]).toEqual([{}, 0]);
    expect(await itemEnds(sql)).toEqual([`tower-end:${a}:extra-pawn extra-pawn -2`, `tower-end:${a}:hush hush -1`]);
    // (The next climb: nothing held, nothing to sell, and its own 100 once it wins a floor.)
    const b = await soloId(sql, ann.id);
    expect((await sellTowerItem(sql, ann.id, ++t, { item: "hush", request: "sell-e00001" }, { best: 99, items: ready })).status).toBe(409);
    t = await winAndVisit(sql, ann.id, t);
    expect([await held(sql, ann.id), await ticketsOf(sql, ann.id)]).toEqual([{}, A_FLOOR]);
    // (Out by losses, an item used on the way (taken once, by its use) and one still held: the floor that ends it takes that one.)
    await give(sql, ann.id, "freeze");
    await give(sql, ann.id, "roadblock");
    let last = "";
    for (let k = 0; k < 10 && (await soloOpen(sql, ann.id)); k++) {
      const f = await nextFloor(sql, ann.id, ++t);
      last = f.id;
      if (k === 0) expect(await useTowerItem(sql, ann.id, f.id, "freeze", t)).toBe(true);
      expect((await finish(sql, ann.id, f.id, "lost", (t += MIN_WIN))).status).toBe(200);
      if (await soloOpen(sql, ann.id)) expect(await held(sql, ann.id)).toEqual({ roadblock: 1 });
    }
    expect(await held(sql, ann.id)).toEqual({});
    expect((await itemEnds(sql)).slice(2)).toEqual([`tower-end:${b}:roadblock roadblock -1`]);
    // (That result sent again takes nothing more.)
    expect(await finish(sql, ann.id, last, "lost", ++t)).toMatchObject({ status: 200, body: { status: "out" } });
    expect(await itemEnds(sql)).toHaveLength(3);
    // (Out by counted leaves: the same. A free leave never ends a climb, so it takes nothing.)
    expect((await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 300 })).status).toBe(200);
    const c = await soloId(sql, ann.id);
    t = await winAndVisit(sql, ann.id, t);
    await give(sql, ann.id, "lullaby");
    const free = await nextFloor(sql, ann.id, ++t);
    expect(body<{ stopped: string }>(await stopTower(sql, ann.id, ++t, { fight: free.id, moves: 0 }, { pool: POOL })).stopped).toBe("free");
    expect(await held(sql, ann.id)).toEqual({ lullaby: 1 });
    for (let k = 0; k < 10 && (await soloOpen(sql, ann.id)); k++) {
      const f = await nextFloor(sql, ann.id, ++t);
      expect(body<{ stopped: string }>(await stopTower(sql, ann.id, ++t, { fight: f.id, moves: 5 }, { pool: POOL })).stopped).toBe("lost");
    }
    expect([await held(sql, ann.id), await ticketsOf(sql, ann.id)]).toEqual([{}, 0]);
    expect((await itemEnds(sql)).slice(3)).toEqual([`tower-end:${c}:lullaby lullaby -1`]);
    expect((await sql.first<{ n: number }>("SELECT MIN(n) AS n FROM tower_items"))?.n ?? 0).toBe(0);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("the clerk's End run (Dec 11) ends the solo climb and starts none: its tickets and items go in the same batch, its floors count to the best, a retry finds none; a floor of its own under way doesn't stop it, another floor of yours does", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    let t = T0;
    expect((await newTowerRun(sql, ann.id, t, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    const a = await soloId(sql, ann.id);
    t = await winAndVisit(sql, ann.id, t);
    await give(sql, ann.id, "extra-pawn", 2);
    expect(await ticketsOf(sql, ann.id)).toBe(A_FLOOR);
    expect(await endTowerRun(sql, ann.id, ++t)).toEqual({ status: 200, body: { run: null } });
    expect(await soloOpen(sql, ann.id)).toBe(false);
    expect([await held(sql, ann.id), await ticketsOf(sql, ann.id)]).toEqual([{}, 0]);
    expect(await ends(sql)).toEqual([{ op_id: `tower-end:${a}`, delta: -A_FLOOR }]);
    expect(await itemEnds(sql)).toEqual([`tower-end:${a}:extra-pawn extra-pawn -2`]);
    expect((await towerState(sql, ann.id, POOL)).best.solo).toBe(1);
    // (Sent again, or from another device after: no run to end, and nothing more taken.)
    expect(await endTowerRun(sql, ann.id, ++t)).toMatchObject({ status: 404, body: { message: TOWER_LINES.noRun } });
    expect(await ends(sql)).toHaveLength(1);
    // (Its own floor under way, on this device or another: ended all the same, as a replace ends it.)
    expect((await newTowerRun(sql, ann.id, ++t, { confirm: false, pool: POOL, seed: 99 })).status).toBe(200);
    await nextFloor(sql, ann.id, ++t);
    expect((await endTowerRun(sql, ann.id, ++t)).status).toBe(200);
    expect(await soloOpen(sql, ann.id)).toBe(false);
    // (A party floor of yours under way in a room: refused, told why, and nothing taken.)
    const bo = await signedIn(sql, "bo@example.com");
    expect((await newTowerRun(sql, ann.id, ++t, { confirm: false, pool: POOL, seed: 7 })).status).toBe(200);
    const read = await preparePartyFloor(sql, [ann.id, bo.id], ++t, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error(`refused: ${JSON.stringify(read)}`);
    expect(await commitPartyFloor(sql, read.prep, { id: "f00000000000000099", startedAt: t, lobby: "R99" }, t, new Set())).toBeTruthy();
    expect(await endTowerRun(sql, ann.id, ++t)).toEqual({ status: 409, body: { message: TOWER_LINES.elsewhere } });
    expect(await soloOpen(sql, ann.id)).toBe(true);
    // (The second climb ended with an empty purse, so the ledger holds the first's end alone.)
    expect(await ends(sql)).toHaveLength(1);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a party's climb ends for each member: out in its room, each member's own tickets to 0 and the room's retry takes nothing more; a new party run that ends a member's copy takes theirs; a host's guest, holding no climb of it, keeps theirs; items the same", async () => {
    const sql = await world();
    const now = Date.now();
    const [ann, bo, cy] = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now), await signedIn(sql, "cy@example.com", now)];
    let t = now;
    // (Ann and Bo climb together: each copy pays its member, then each member's first visit pays their 100.)
    expect((await room(sql, [ann.id, bo.id], (t += 2000), 1, "won"))?.plan).toBe("new");
    for (const u of [ann, bo]) await payStartTickets(sql, u.id, (t += 10));
    expect([await ticketsOf(sql, ann.id), await ticketsOf(sql, bo.id)]).toEqual([A_FLOOR, A_FLOOR]);
    const annCopy = (await sql.first<{ id: string }>("SELECT id FROM tower_runs WHERE user_id = ? AND kind = 'party'", ann.id))!.id;
    // (Round 6: items go with the tickets.)
    await give(sql, ann.id, "extra-pawn");
    await give(sql, bo.id, "hush");
    // (Ann starts a new party climb with Cy: without her yes it's refused and nothing changes; with it her copy ends and takes her tickets.
    // Bo's copy of that climb stays open, and so do his.)
    // (Cy holds no copy for it to end: his item goes into its first floor. Ann's copy ends in the batch that begins it, so none of hers do:
    // the delta review of #1335, I1, a free use of each and a menu of items no longer held.)
    await give(sql, cy.id, "freeze");
    expect(await room(sql, [ann.id, cy.id], (t += 2000), 2, "won")).toBeNull();
    expect(await ticketsOf(sql, ann.id)).toBe(A_FLOOR);
    const fresh = await room(sql, [ann.id, cy.id], (t += 2000), 3, "won", { ended: [ann.id] });
    expect(fresh).toMatchObject({ plan: "new", items: [{ item: "freeze", holder: cy.id }] });
    expect(await ends(sql)).toEqual([{ op_id: `tower-end:${annCopy}`, delta: -A_FLOOR }]);
    expect([await ticketsOf(sql, ann.id), await ticketsOf(sql, bo.id), await ticketsOf(sql, cy.id)]).toEqual([floorTickets(1), A_FLOOR, floorTickets(1)]);
    expect([await held(sql, ann.id), await held(sql, bo.id)]).toEqual([{}, { hush: 1 }]);
    expect(await itemEnds(sql)).toEqual([`tower-end:${annCopy}:extra-pawn extra-pawn -1`]);
    // (The next climb is paid its own 100 once it has won a floor.)
    for (const u of [ann, cy]) expect((await payStartTickets(sql, u.id, (t += 10)))?.earned).toBe(S);
    // (Ann and Cy lose until they're out: the room's last ends take each member's tickets. Its retry takes nothing more.)
    let last = "";
    for (let n = 4; n < 14 && (await partyOpen(sql, ann.id)); n++) last = (await room(sql, [ann.id, cy.id], (t += 2000), n, "lost"))!.fight;
    expect([await partyOpen(sql, ann.id), await partyOpen(sql, cy.id)]).toEqual([false, false]);
    expect([await ticketsOf(sql, ann.id), await ticketsOf(sql, cy.id), await ticketsOf(sql, bo.id)]).toEqual([0, 0, A_FLOOR]);
    expect([await held(sql, ann.id), await held(sql, cy.id), await held(sql, bo.id)]).toEqual([{}, {}, { hush: 1 }]);
    expect(await itemEnds(sql)).toHaveLength(2);
    await payTickets(sql, ann.id, { fight: "e00000000000000002", floor: 1, now: (t += 10) });
    await partyFloorWrite(sql, (t += 10), last, { uid: ann.id, outcome: "lost" }, { pool: POOL });
    expect(await ticketsOf(sql, ann.id)).toBe(floorTickets(1));
    // (Ann leads Bo up her own solo climb: her climb's end takes hers; Bo, her guest, holds no climb of it and keeps his.)
    expect((await newTowerRun(sql, ann.id, (t += 10), { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    expect((await room(sql, [ann.id, bo.id], (t += 2000), 20, "won", { host: ann.id }))?.plan).toBe("host");
    expect(await ticketsOf(sql, ann.id)).toBe(2 * floorTickets(1));
    await give(sql, ann.id, "roadblock");
    for (let n = 21; n < 31 && (await soloOpen(sql, ann.id)); n++) await room(sql, [ann.id, bo.id], (t += 2000), n, "lost", { host: ann.id });
    expect(await soloOpen(sql, ann.id)).toBe(false);
    expect([await ticketsOf(sql, ann.id), await ticketsOf(sql, bo.id)]).toEqual([0, A_FLOOR]);
    expect([await held(sql, ann.id), await held(sql, bo.id)]).toEqual([{}, { hush: 1 }]);
    expect(await ends(sql)).toHaveLength(4);
    expect(await itemEnds(sql)).toHaveLength(3);
    expect(await lowest(sql)).toBe(0);
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("starting over solo waits while another floor of yours is under way (your party copy's, a host's you're in), looked at first and again in its batch: its end never takes what that floor holds, so a free leave of it gives nothing back after the end (the delta review of #1335, m1)", async () => {
    const sql = await world();
    const now = Date.now();
    const [ann, bo, cy] = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now), await signedIn(sql, "cy@example.com", now)];
    let t = now;
    // (Ann's solo climb, and a party climb with Bo, its floor 1 won. Then she holds a Freeze and the party's floor 2 is ready, her Freeze in it.)
    expect((await newTowerRun(sql, ann.id, t, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    const a = await soloId(sql, ann.id);
    expect((await room(sql, [ann.id, bo.id], (t += 2000), 1, "won"))?.plan).toBe("new");
    await give(sql, ann.id, "freeze");
    const read = await preparePartyFloor(sql, [ann.id, bo.id], (t += 2000), { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    expect(read.prep.settings.towerItems).toEqual([{ item: "freeze", holder: ann.id }]);
    const fight: Fight = { id: "f0000000000000m101", startedAt: t, lobby: "ROOMM1" };
    // (Her start-over in another tab looks and finds nothing under way; the party's floor begins before its batch: the batch is refused.)
    const batch = sql.batch.bind(sql);
    let meanwhile = true;
    sql.batch = async (list) => {
      if (meanwhile && list.some((x) => x.sql.startsWith("INSERT INTO tower_runs"))) {
        meanwhile = false;
        expect(await commitPartyFloor(sql, read.prep, fight, t, new Set())).toBe(true);
      }
      return batch(list);
    };
    expect(await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 99 })).toEqual({ status: 409, body: { message: TOWER_LINES.elsewhere } });
    sql.batch = batch;
    expect(meanwhile).toBe(false);
    expect([await soloId(sql, ann.id), await held(sql, ann.id), await itemEnds(sql)]).toEqual([a, { freeze: 1 }, []]);
    // (Her Freeze lands in the room. Starting over again: refused at the look, before any batch (the delta re-review of #1335, nit 1), nothing taken.)
    expect(await useTowerItem(sql, ann.id, fight.id, "freeze", ++t)).toBe(true);
    let batches = 0;
    sql.batch = async (list) => (batches++, batch(list));
    expect(await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 99 })).toEqual({ status: 409, body: { message: TOWER_LINES.elsewhere } });
    sql.batch = batch;
    expect(batches).toBe(0);
    expect([await soloId(sql, ann.id), await held(sql, ann.id), await itemEnds(sql)]).toEqual([a, {}, []]);
    // (She leaves the party's floor before her 2nd move: her Freeze is given back while her climbs are open. Now the start-over goes through
    // and its end takes it.)
    await partyFloorWrite(sql, ++t, fight.id, { uid: ann.id, outcome: "left", moves: 0 }, { pool: POOL });
    expect(await held(sql, ann.id)).toEqual({ freeze: 1 });
    expect((await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 99 })).status).toBe(200);
    expect([await held(sql, ann.id), await itemEnds(sql)]).toEqual([{}, [`tower-end:${a}:freeze freeze -1`]]);
    // (Cy, Ann's guest on a floor of her new solo climb, starts his own solo climb over: refused the same way.)
    expect((await newTowerRun(sql, cy.id, ++t, { confirm: true, pool: POOL, seed: 4343 })).status).toBe(200);
    const c = await soloId(sql, cy.id);
    const hosted = await preparePartyFloor(sql, [ann.id, cy.id], (t += 2000), { pool: POOL, host: ann.id });
    if (!hosted.ok) throw new Error("refused");
    expect(hosted.prep.plan.kind).toBe("host");
    expect(await commitPartyFloor(sql, hosted.prep, { id: "f0000000000000m102", startedAt: t, lobby: "ROOMM2" }, t, new Set())).toBe(true);
    expect(await newTowerRun(sql, cy.id, ++t, { confirm: true, pool: POOL, seed: 4344 })).toEqual({ status: 409, body: { message: TOWER_LINES.elsewhere } });
    expect(await soloId(sql, cy.id)).toBe(c);
    for (const u of [ann, bo, cy]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("starting over solo waits while the climb it ends hosts a party floor, looked at first (no batch) and again in its batch: a free leave there gives the floor's items back to that climb, never into the new one (the delta re-review of #1335, m1')", async () => {
    const sql = await world();
    const now = Date.now();
    const [ann, cy] = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "cy@example.com", now)];
    let t = now;
    // (Ann's solo climb, a Freeze held; its floor 1 hosted for Cy, her Freeze in it.)
    expect((await newTowerRun(sql, ann.id, t, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    const a = await soloId(sql, ann.id);
    await give(sql, ann.id, "freeze");
    const hosted = await preparePartyFloor(sql, [ann.id, cy.id], (t += 2000), { pool: POOL, host: ann.id });
    if (!hosted.ok) throw new Error("refused");
    expect(hosted.prep).toMatchObject({ plan: { kind: "host" }, settings: { towerItems: [{ item: "freeze", holder: ann.id }] } });
    const fight: Fight = { id: "f0000000000000h101", startedAt: t, lobby: "ROOMH1" };
    // (Her start-over in another tab looks and finds nothing under way; the party's floor begins on her climb before its batch: the batch is refused.)
    const batch = sql.batch.bind(sql);
    let meanwhile = true;
    sql.batch = async (list) => {
      if (meanwhile && list.some((x) => x.sql.startsWith("INSERT INTO tower_runs"))) {
        meanwhile = false;
        expect(await commitPartyFloor(sql, hosted.prep, fight, t, new Set())).toBe(true);
      }
      return batch(list);
    };
    expect(await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 99 })).toEqual({ status: 409, body: { message: TOWER_LINES.elsewhere } });
    sql.batch = batch;
    expect(meanwhile).toBe(false);
    expect([await soloId(sql, ann.id), await held(sql, ann.id), await itemEnds(sql), await ends(sql)]).toEqual([a, { freeze: 1 }, [], []]);
    // (Her Freeze lands in the room. Starting over again: refused at the look, before any batch, nothing taken.)
    expect(await useTowerItem(sql, ann.id, fight.id, "freeze", ++t)).toBe(true);
    let batches = 0;
    sql.batch = async (list) => (batches++, batch(list));
    expect(await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 99 })).toEqual({ status: 409, body: { message: TOWER_LINES.elsewhere } });
    sql.batch = batch;
    expect(batches).toBe(0);
    expect([await soloId(sql, ann.id), await held(sql, ann.id), await itemEnds(sql)]).toEqual([a, {}, []]);
    // (She leaves the room before her 2nd move: the floor is let go free on her climb, her Freeze given back to it. Now the start-over goes
    // through, and its end takes the Freeze: the new climb holds nothing.)
    await partyFloorWrite(sql, ++t, fight.id, { uid: ann.id, outcome: "left", moves: 0 }, { pool: POOL });
    expect(await held(sql, ann.id)).toEqual({ freeze: 1 });
    expect((await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 99 })).status).toBe(200);
    expect([await held(sql, ann.id), await itemEnds(sql)]).toEqual([{}, [`tower-end:${a}:freeze freeze -1`]]);
    // (Cy's end of that floor, written after: nothing of Ann's moves.)
    await partyFloorWrite(sql, ++t, fight.id, { uid: cy.id, outcome: "left", moves: 0 }, { pool: POOL });
    expect(await held(sql, ann.id)).toEqual({});
    for (const u of [ann, cy]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("a party floor begins only while each item listed for its room is still held: a carrier's start-over while the room is made takes theirs, so the START is read again, and lists none of them (the delta re-review of #1335, nit 2)", async () => {
    const sql = await world();
    const now = Date.now();
    const [ann, cy] = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "cy@example.com", now)];
    let t = now;
    for (const [u, seed] of [[ann, 4242], [cy, 4343]] as const) expect((await newTowerRun(sql, u.id, t, { confirm: true, pool: POOL, seed })).status).toBe(200);
    // (Ann hosts her climb's floor for Cy, and a new party climb of theirs: Cy's Freeze is listed for each room. He starts his solo climb over
    // while each room is made: its end takes his Freeze, so the floor isn't begun.)
    for (const host of [ann.id, null]) {
      await give(sql, cy.id, "freeze");
      const read = await preparePartyFloor(sql, [ann.id, cy.id], (t += 2000), { pool: POOL, seed: 777, host });
      if (!read.ok) throw new Error("refused");
      expect(read.prep).toMatchObject({ plan: { kind: host ? "host" : "new" }, settings: { towerItems: [{ item: "freeze", holder: cy.id }] } });
      expect((await newTowerRun(sql, cy.id, ++t, { confirm: true, pool: POOL, seed: 4343 })).status).toBe(200);
      expect(await held(sql, cy.id)).toEqual({});
      expect(await commitPartyFloor(sql, read.prep, { id: `f00000000000000n2${host ? "h" : "p"}`, startedAt: t, lobby: "ROOMN2" }, t, new Set())).toBe(false);
      expect(await sql.first("SELECT 1 AS x FROM tower_runs WHERE fight IS NOT NULL")).toBeNull();
      // (Read again: nothing of his listed, and it begins.)
      const again = await preparePartyFloor(sql, [ann.id, cy.id], (t += 2000), { pool: POOL, seed: 777, host });
      if (!again.ok) throw new Error("refused");
      expect(again.prep.settings.towerItems ?? []).toEqual([]);
      expect(await commitPartyFloor(sql, again.prep, { id: `f00000000000001n2${host ? "h" : "p"}`, startedAt: t, lobby: "ROOMN3" }, t, new Set())).toBe(true);
      // (The floor let go, for the next round.)
      await sql.run("UPDATE tower_runs SET fight = NULL");
    }
    for (const u of [ann, cy]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("a buy refused because your climb ended meanwhile, with none open now, says to start a climb, as a sale does (the delta review of #1335, n2)", async () => {
    const sql = await world();
    const ann = await climber(sql, "ann@example.com");
    let t = T0 + 1;
    for (let f = 1; f <= 4; f++) await payTickets(sql, ann.id, { fight: `e${String(f).padStart(17, "0")}`, floor: 50, now: t });
    while (((await towerState(sql, ann.id, POOL)).runs.solo?.lives ?? 0) > 0) {
      const f = await nextFloor(sql, ann.id, ++t);
      await finish(sql, ann.id, f.id, "lost", (t += MIN_WIN));
    }
    const s = await towerShopState(sql, ann.id, 99, ready);
    const item = s.items.find((i) => i.state === "buy")!;
    const f = await nextFloor(sql, ann.id, ++t);
    // (The floor that ends her climb lands between the buy's read and its statement.)
    const batch = sql.batch.bind(sql);
    let meanwhile = true;
    sql.batch = async (list) => {
      if (meanwhile && JSON.stringify(list.map((x) => x.params)).includes("buy-0000n2")) {
        meanwhile = false;
        expect(await finish(sql, ann.id, f.id, "lost", (t += MIN_WIN))).toMatchObject({ status: 200, body: { status: "out" } });
      }
      return batch(list);
    };
    const out = await buyTowerItem(sql, ann.id, ++t, { item: item.id, roll: s.roll, draw: s.draw, request: "buy-0000n2" }, { best: 99, items: ready });
    sql.batch = batch;
    expect(meanwhile).toBe(false);
    expect(out).toMatchObject({ status: 409, body: { message: TOWER_SHOP_LINES.closed } });
    expect([await ticketsOf(sql, ann.id), await held(sql, ann.id)]).toEqual([0, {}]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("an end racing a buy or a visit leaves no negative and no double: one just before it is taken with the rest, one just after takes or pays nothing; two tabs ending or starting over at once end the climb once", async () => {
    const sql = await world();
    const ann = await climber(sql, "ann@example.com");
    let t = T0 + 1;
    for (let f = 1; f <= 4; f++) await payTickets(sql, ann.id, { fight: `e${String(f).padStart(17, "0")}`, floor: 50, now: t });
    const had = await ticketsOf(sql, ann.id);
    // (Down to no lives left; then the floor that ends the climb lost, with a buy landing between the end's read and its batch.)
    while (((await towerState(sql, ann.id, POOL)).runs.solo?.lives ?? 0) > 0) {
      const f = await nextFloor(sql, ann.id, ++t);
      await finish(sql, ann.id, f.id, "lost", (t += MIN_WIN));
    }
    const s = await towerShopState(sql, ann.id, 99, ready);
    const item = s.items.find((i) => i.state === "buy")!;
    const f = await nextFloor(sql, ann.id, ++t);
    const batch = sql.batch.bind(sql);
    let meanwhile = true;
    sql.batch = async (list) => {
      if (meanwhile && list.some((x) => JSON.stringify(x.params).includes("tower-end:"))) {
        meanwhile = false;
        expect((await buyTowerItem(sql, ann.id, t, { item: item.id, roll: s.roll, draw: s.draw, request: "race-000001" }, { best: 99, items: ready })).status).toBe(200);
      }
      return batch(list);
    };
    expect(await finish(sql, ann.id, f.id, "lost", (t += MIN_WIN))).toMatchObject({ status: 200, body: { status: "out" } });
    sql.batch = batch;
    expect(meanwhile).toBe(false);
    expect(await ticketsOf(sql, ann.id)).toBe(0);
    // (Round 6: the item it bought goes with the rest.)
    expect((await towerShopState(sql, ann.id, 99, ready)).held).toEqual({});
    expect((await itemEnds(sql)).map((e) => e.split(" ").slice(1).join(" "))).toEqual([`${item.id} -1`]);
    expect((await ends(sql)).map((e) => e.delta)).toEqual([-(had - item.price)]);
    // (A buy just after: nothing to spend, nothing taken below 0.)
    const after = await towerShopState(sql, ann.id, 99, ready);
    const next = after.items.find((i) => i.id !== item.id)!;
    expect((await buyTowerItem(sql, ann.id, ++t, { item: next.id, roll: after.roll, draw: after.draw, request: "race-000002", party: true }, { best: 99, items: ready })).status).toBe(409);
    expect(await ticketsOf(sql, ann.id)).toBe(0);
    // (A new climb with a floor won; starting over with a visit landing between the start's read and its batch: the visit's 100 go with the
    // climb it was paid for. The next visit pays nothing until the new climb wins a floor.)
    expect((await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 4343 })).status).toBe(200);
    const g = await nextFloor(sql, ann.id, ++t);
    await finish(sql, ann.id, g.id, "won", (t += MIN_WIN));
    meanwhile = true;
    sql.batch = async (list) => {
      if (meanwhile && list.some((x) => JSON.stringify(x.params).includes("tower-end:"))) {
        meanwhile = false;
        expect((await payStartTickets(sql, ann.id, t))?.earned).toBe(S);
      }
      return batch(list);
    };
    expect((await newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 4344 })).status).toBe(200);
    sql.batch = batch;
    expect(meanwhile).toBe(false);
    expect(await ticketsOf(sql, ann.id)).toBe(0);
    expect((await ends(sql)).map((e) => e.delta)).toEqual([-(had - item.price), -(floorTickets(1) + S)]);
    expect(await payStartTickets(sql, ann.id, ++t)).toBeNull();
    // (Two tabs starting over at once, the climb holding tickets: it ends once, one new climb stays open.)
    const h = await nextFloor(sql, ann.id, ++t);
    await finish(sql, ann.id, h.id, "won", (t += MIN_WIN));
    const twice = await Promise.all([newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 1 }), newTowerRun(sql, ann.id, t, { confirm: true, pool: POOL, seed: 2 })]);
    expect(twice.map((x) => x.status)).toContain(200);
    expect(await ticketsOf(sql, ann.id)).toBe(0);
    expect((await ends(sql)).map((e) => e.delta)).toEqual([-(had - item.price), -(floorTickets(1) + S), -floorTickets(1)]);
    expect(await sql.all("SELECT id FROM tower_runs WHERE user_id = ? AND status = 'open'", ann.id)).toHaveLength(1);
    // (Two tabs sending the floor that ends a climb at once: it ends once, and both are answered as it was taken.)
    const k = await nextFloor(sql, ann.id, ++t);
    await finish(sql, ann.id, k.id, "won", (t += MIN_WIN));
    while (((await towerState(sql, ann.id, POOL)).runs.solo?.lives ?? 0) > 0) {
      const l = await nextFloor(sql, ann.id, ++t);
      await finish(sql, ann.id, l.id, "lost", (t += MIN_WIN));
    }
    const m = await nextFloor(sql, ann.id, ++t);
    const both = await Promise.all([finish(sql, ann.id, m.id, "lost", (t += MIN_WIN)), finish(sql, ann.id, m.id, "lost", t)]);
    expect(both.map((b) => [b.status, b.body.status])).toEqual([
      [200, "out"],
      [200, "out"],
    ]);
    expect(await ticketsOf(sql, ann.id)).toBe(0);
    expect((await ends(sql)).map((e) => e.delta)).toEqual([-(had - item.price), -(floorTickets(1) + S), -floorTickets(1), -floorTickets(1)]);
    expect(await lowest(sql)).toBe(0);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
  it("a sale racing a climb's end can't pay after it: one just before it is paid and then taken with the rest; one just after finds nothing held and pays nothing", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    let t = T0;
    expect((await newTowerRun(sql, ann.id, t, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
    t = await winAndVisit(sql, ann.id, t);
    await give(sql, ann.id, "extra-pawn");
    await give(sql, ann.id, "hush");
    const batch = sql.batch.bind(sql);
    /** `go` with `other` sent between its read and its batch (`key`: a param naming that batch). */
    async function race<T>(key: string, other: () => Promise<unknown>, go: () => Promise<T>): Promise<T> {
      let meanwhile = true;
      sql.batch = async (list) => {
        if (meanwhile && list.some((x) => JSON.stringify(x.params).includes(key))) {
          meanwhile = false;
          await other();
        }
        return batch(list);
      };
      const out = await go();
      sql.batch = batch;
      expect(meanwhile).toBe(false);
      return out;
    }
    // (The sale goes in between the start over's read and its batch: paid, then the end takes the tickets it paid and the item left.)
    const sold = { status: 0 };
    const restart = await race(
      "tower-end:",
      async () => Object.assign(sold, await sellTowerItem(sql, ann.id, t, { item: "extra-pawn", request: "sell-x00001" }, { best: 99, items: ready })),
      () => newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 77 }),
    );
    expect([restart.status, sold.status]).toEqual([200, 200]);
    expect([await held(sql, ann.id), await ticketsOf(sql, ann.id)]).toEqual([{}, 0]);
    expect((await ends(sql)).map((e) => e.delta)).toEqual([-(A_FLOOR + sellPrice(towerItem("extra-pawn")))]);
    expect((await itemEnds(sql)).map((e) => e.split(" ").slice(1).join(" "))).toEqual(["hush -1"]);
    // (The end goes in between the sale's read and its statement: the sale finds nothing held, pays nothing.)
    t = await winAndVisit(sql, ann.id, t);
    await give(sql, ann.id, "freeze");
    const late = await race(
      "tower-sell:",
      () => newTowerRun(sql, ann.id, ++t, { confirm: true, pool: POOL, seed: 78 }),
      () => sellTowerItem(sql, ann.id, t, { item: "freeze", request: "sell-x00002" }, { best: 99, items: ready }),
    );
    expect(late).toMatchObject({ status: 409, body: { message: TOWER_SHOP_LINES.notHeld } });
    expect([await held(sql, ann.id), await ticketsOf(sql, ann.id)]).toEqual([{}, 0]);
    expect(await sql.all("SELECT DISTINCT op_id FROM ledger WHERE reason = 'tower-sell'")).toHaveLength(1);
    expect(await lowest(sql)).toBe(0);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});
