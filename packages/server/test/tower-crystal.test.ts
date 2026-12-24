import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, TOWER_SHOP, floorTickets, mulberry32, towerPool, type Settings, type TowerItemId } from "@chessroyale/core";
import { legalMoves, type MatchRunner, type ServerMessage } from "@chessroyale/chess";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { applyOp, ledgerAccount, ledgerMismatches, leg } from "../src/ledger.ts";
import { commitPartyFloor, finishTowerFloor, newTowerRun, preparePartyFloor, startTowerFloor, useFloorItem, type Fight } from "../src/tower.ts";
import { ticketsOf } from "../src/tower-shop.ts";
import { writeTowerEnds } from "../src/lobby-do.ts";
import { LobbyCore, newLobbyRecord, type LobbyRecord } from "../src/lobby.ts";
import { partyLobby } from "../src/boss-party.ts";
import { library } from "./lobby-fixture.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));

/**
 * The Crystal Ball and best-move tickets on the server (v2, Dec 7, phase C; docs/decisions/2026-12-07-tower-shop-v2-crystal.md): a solo
 * floor's ball is spent once a floor by the device's ask with the board's ply (its yes before any line shows), however many a device
 * sends; the boss results guard records every item and the helped move; a won floor pays its best moves with its tickets, at most TOWER_SHOP.bestMove.perFloor, once;
 * and a party's room uses a member's ball on their tap, tells only them, once, and pays each member's own best moves.
 */
const T0 = 1_800_000_000_000;
const POOL = towerPool();

async function world() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  return sql;
}
const guest = async (sql: Sql, now = T0) => (await createGuest(sql, now, "Player")).user;
const signedIn = async (sql: Sql, email: string, now = T0) => signInWithIdentity(sql, await guest(sql, now), "email", email, {}, now);
const held = async (sql: Sql, userId: string) => (await sql.all<{ item: string; n: number }>("SELECT item, n FROM tower_items WHERE user_id = ? AND n > 0 ORDER BY item", userId)).map((r) => `${r.item}:${r.n}`);

async function give(sql: Sql, userId: string, item: TowerItemId, n = 1) {
  const a = (await ledgerAccount(sql, userId))!;
  expect(await applyOp(sql, a, { id: `test-give:${item}:${a.account}:${Math.random()}`, reason: "test", now: T0, legs: [leg.towerItems(userId, item, n)] })).toBe("applied");
}

/** A solo climb begun and its first floor under way: the floor's id. */
async function floorUnderWay(sql: Sql, userId: string, now = T0): Promise<string> {
  expect((await newTowerRun(sql, userId, now, { confirm: true, pool: POOL, seed: 4242 })).status).toBe(200);
  const s = await startTowerFloor(sql, userId, now + 1, { pool: POOL });
  expect(s.status).toBe(200);
  return (s.body as unknown as { fight: Fight }).fight.id;
}
const ask = async (sql: Sql, userId: string, fight: string, ply: number, now = T0 + 5000) => (await useFloorItem(sql, userId, now, { fight, item: "crystal-ball", ply }, {})).body as { used?: boolean };

describe("a solo floor's Crystal Ball: spent by the device's ask, once a floor, before its lines show", () => {
  it("the ask with the ply spends it (yes); the same ask again, yes; another ply, no; a device sending 50 asks spends one and marks one move", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "crystal-ball");
    const fight = await floorUnderWay(sql, ann.id);
    expect(await ask(sql, ann.id, fight, 20)).toEqual({ used: true });
    expect(await held(sql, ann.id)).toEqual([]);
    // (A retry whose answer was lost: the same yes, nothing more spent.)
    expect(await ask(sql, ann.id, fight, 20)).toEqual({ used: true });
    // (Any other move's ask: no lines, nothing spent; 50 of them, the same.)
    for (let ply = 21; ply < 71; ply++) expect(await ask(sql, ann.id, fight, ply)).toEqual({ used: false });
    const spends = await sql.all<{ source_id: string }>("SELECT source_id FROM ledger WHERE op_id LIKE 'tower-use:%:crystal-ball' AND leg = 0");
    expect(spends).toEqual([{ source_id: `tower:${fight}@20` }]);
    // (A bad ply is refused outright.)
    expect((await useFloorItem(sql, ann.id, T0 + 5000, { fight, item: "crystal-ball", ply: -1 }, {})).status).toBe(400);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("none held (sold, or used up elsewhere) or the floor over: no, nothing spent; one carried in but not held any more: no", async () => {
    const sql = await world();
    const bo = await signedIn(sql, "bo@example.com");
    await give(sql, bo.id, "crystal-ball");
    const fight = await floorUnderWay(sql, bo.id);
    // (Gone from Bo's hands meanwhile: taken out through the ledger, as a sale on another device would.)
    const a = (await ledgerAccount(sql, bo.id))!;
    await applyOp(sql, a, { id: "test-take", reason: "test", now: T0, legs: [leg.towerItems(bo.id, "crystal-ball", -1)] });
    expect(await ask(sql, bo.id, fight, 18)).toEqual({ used: false });
    // (Not a floor under way: 409.)
    expect((await useFloorItem(sql, bo.id, T0, { fight: "f00000000000000999", item: "crystal-ball", ply: 18 }, {})).status).toBe(409);
  });

  it("the floor's record for fair play's boss results guard lists every item it used and the helped move", async () => {
    const sql = await world();
    const cy = await signedIn(sql, "cy@example.com");
    await give(sql, cy.id, "crystal-ball");
    await give(sql, cy.id, "extra-time");
    const fight = await floorUnderWay(sql, cy.id);
    expect(await ask(sql, cy.id, fight, 22)).toEqual({ used: true });
    const done = await finishTowerFloor(sql, cy.id, T0 + 600_000, { fight, outcome: "won", used: ["crystal-ball", "extra-time"] }, { pool: POOL, minWinMs: 0 });
    expect(done.status).toBe(200);
    expect(await sql.all("SELECT outcome, item, items, helps FROM fairplay_bosses WHERE user_id = ?", cy.id)).toEqual([{ outcome: "won", item: "extra-time", items: "extra-time,crystal-ball", helps: 1 }]);
  });
});

/** More best moves than a floor pays for (the cap is TOWER_SHOP.bestMove.perFloor). */
const OVER = TOWER_SHOP.bestMove.perFloor + 2;

describe("best-move tickets: a won floor pays 1 more for each best move, at most bestMove.perFloor, with its tickets, once", () => {
  it("solo: the device's count (over the cap) pays the cap on top of the floor's; the answer says how many; the result sent again pays nothing more; a loss pays none", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const fight = await floorUnderWay(sql, ann.id);
    const won = await finishTowerFloor(sql, ann.id, T0 + 600_000, { fight, outcome: "won", bestMoves: OVER }, { pool: POOL, minWinMs: 0 });
    const paid = floorTickets(1) + TOWER_SHOP.bestMove.perFloor;
    expect((won.body as { tickets?: unknown }).tickets).toEqual({ earned: paid, total: paid, best: TOWER_SHOP.bestMove.perFloor });
    const again = await finishTowerFloor(sql, ann.id, T0 + 601_000, { fight, outcome: "won", bestMoves: OVER }, { pool: POOL, minWinMs: 0 });
    expect((again.body as { tickets?: unknown }).tickets).toEqual({ earned: paid, total: paid, best: TOWER_SHOP.bestMove.perFloor });
    expect(await ticketsOf(sql, ann.id)).toBe(paid);
    // (The next floor lost, with best moves said: nothing.)
    const s = await startTowerFloor(sql, ann.id, T0 + 602_000, { pool: POOL });
    const next = (s.body as unknown as { fight: Fight }).fight.id;
    await finishTowerFloor(sql, ann.id, T0 + 1_300_000, { fight: next, outcome: "lost", bestMoves: 3 }, { pool: POOL, minWinMs: 0 });
    expect(await ticketsOf(sql, ann.id)).toBe(paid);
    // (Junk counts pay none.)
    const s2 = await startTowerFloor(sql, ann.id, T0 + 1_301_000, { pool: POOL });
    const third = (s2.body as unknown as { fight: Fight; floor: number });
    await finishTowerFloor(sql, ann.id, T0 + 2_000_000, { fight: third.fight.id, outcome: "won", bestMoves: "3" }, { pool: POOL, minWinMs: 0 });
    expect(await ticketsOf(sql, ann.id)).toBe(paid + floorTickets(third.floor));
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});

describe("a party floor's Crystal Ball and best moves (the floor's room)", () => {
  it("a member's tap uses theirs for their move now, tells only them, once; never after their pick, never twice; each member's best moves pay with the win", async () => {
    const sql = await world();
    let now = Date.now();
    const people = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now)];
    const uids = people.map((u) => u.id);
    for (const u of uids) await give(sql, u, "crystal-ball");
    const read = await preparePartyFloor(sql, uids, now, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    const fight: Fight = { id: "f00000000000000090", startedAt: now, lobby: "FLOOR" };
    expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
    const overrides = JSON.parse(JSON.stringify(read.prep.settings));
    const start = { id: 1, members: uids.map((userId, seat) => ({ id: `m${seat}`, seat, pass: `pass${seat}`, userId })), bots: 0, leaderSeat: 0, boss: "", difficulty: "normal" as const };
    const sent: { id: string; m: ServerMessage }[] = [];
    const core = new LobbyCore(newLobbyRecord("FLOOR", now, overrides, partyLobby(start, "TOWER", now, { fight: fight.id })), { now: () => now, send: (id, m) => void sent.push({ id, m: m as ServerMessage }) }, library, mulberry32(3), {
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
    for (const seat of [0, 1]) expect(core.connect(undefined, `M${seat}`, "phone", false, 1500, undefined, uids[seat], null, null, false, { pass: `pass${seat}`, seat }).ok).toBe(true);
    for (let i = 0; i < 4000 && core.record.phase !== "play"; i++) advance(100);
    expect(core.record.phase).toBe("play");
    const key = core.record.round!.key;
    const crystals = () => sent.filter((s) => s.m.t === "crystal");
    // (Bo's pick is in: his ball stays his, and only he's told it's refused, once for his one tap (Dec 7: his device then says so).)
    const fen = runner()!.boards.get(runner()!.state.boards[0]!)!.fen;
    core.message("p2", { t: "pick", key, move: legalMoves(fen)[0]! });
    core.message("p2", { t: "item", key, item: "crystal-ball" });
    expect(crystals()).toEqual([{ id: "p2", m: { t: "crystal", key, used: false } }]);
    sent.length = 0;
    // (Ann's: used for her move now, only she's told, the turn goes on as it is (no new deal).)
    core.message("p1", { t: "item", key, item: "crystal-ball" });
    expect(crystals()).toEqual([{ id: "p1", m: { t: "crystal", key } }]);
    expect(core.record.round!.key).toBe(key);
    expect(runner()!.state.towerItems?.find((p) => p.item === "crystal-ball")?.used).toEqual({ at: 0, by: "p1" });
    // (A client that sends more: 20 more taps this move, nothing more spent; each is refused to her alone.)
    for (let i = 0; i < 20; i++) core.message("p1", { t: "item", key, item: "crystal-ball" });
    expect(crystals()).toHaveLength(21);
    expect(crystals().slice(1).every((c) => c.id === "p1" && (c.m as { used?: false }).used === false)).toBe(true);
    // (Back in the turn, a reload: the turn's board, then her ball's lines. Bo's refusal takes the turn from nobody either. Dec 23.)
    for (const [i, id] of ["p1", "p2"].entries()) {
      core.disconnect(id);
      sent.length = 0;
      expect(core.connect(core.record.humans.find((h) => h.id === id)!.token, `M${i}`, "phone", false, 1500, undefined, uids[i]).ok).toBe(true);
      expect(sent.filter((s) => s.id === id && (s.m.t === "round" || s.m.t === "crystal")).map((s) => s.m.t)).toEqual(i ? ["round"] : ["round", "crystal"]);
    }
    const uses = core.takeItemUses();
    expect(uses).toEqual([{ uid: uids[0], item: "crystal-ball" }]);
    expect(core.takeItemUses()).toEqual([]);
    // (The floor won, each member's best moves as the room counted them (Ann 2, Bo over the cap: capped at bestMove.perFloor when paid).)
    const r = runner()!;
    r.state = { ...r.state, bestMoves: { p1: 2, p2: OVER }, boss: { ...r.state.boss!, result: "crowd" } };
    core.record.phase = "results";
    const ends = core.takeTowerEnds();
    expect(ends).toEqual([
      { uid: uids[0], outcome: "won", best: 2 },
      { uid: uids[1], outcome: "won", best: OVER },
    ]);
    const queue = [...uses.map((use) => ({ fight: fight.id, use })), ...ends.map((end) => ({ fight: fight.id, end }))];
    const rec = { code: "FLOOR", towerQueue: queue } as unknown as LobbyRecord;
    expect(await writeTowerEnds({ sql, paused: false, off: [] }, rec, now, async () => undefined)).toEqual({ written: 3, failure: null });
    const floor = read.prep.settings.towerFloor!;
    expect(await ticketsOf(sql, uids[0]!)).toBe(floorTickets(floor) + 2);
    expect(await ticketsOf(sql, uids[1]!)).toBe(floorTickets(floor) + TOWER_SHOP.bestMove.perFloor);
    expect(await held(sql, uids[0]!)).toEqual([]);
    expect(await held(sql, uids[1]!)).toEqual(["crystal-ball:1"]);
    for (const u of uids) expect(await ledgerMismatches(sql, u)).toEqual([]);
  }, 60_000);
});
