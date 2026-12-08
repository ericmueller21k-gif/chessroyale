import { describe, expect, it, vi } from "vitest";
import { BATTLE_TOWER, DEFAULT_SETTINGS, diceDraw, diceSeed, mulberry32, towerPool, type Settings, type TowerItemId } from "@chessroyale/core";
import type { MatchRunner } from "@chessroyale/chess";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { applyOp, ledgerAccount, ledgerMismatches, leg } from "../src/ledger.ts";
import { commitPartyFloor, diceMatches, newTowerRun, preparePartyFloor, startTowerFloor, stopTower, useFloorItem, type Fight } from "../src/tower.ts";
import { buyTowerItem, payTickets, ticketsOf, towerShopState } from "../src/tower-shop.ts";
import { writeTowerEnds } from "../src/lobby-do.ts";
import { LobbyCore, newLobbyRecord, type LobbyRecord } from "../src/lobby.ts";
import { partyLobby } from "../src/boss-party.ts";
import { library } from "./lobby-fixture.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));

/**
 * The Dice Block on the server (Eric, Dec 6; docs/decisions/2026-12-06-dice-block.md): a solo floor carries it in with its dice seed (the
 * server's: from the run's seed and the floor's id), a solo roll's use is checked against that seed, a free leave never gives a rolled one
 * back, the seal says "tap your God King" once a run, and a party floor's room rolls it on a member's tap, lands it as the turn begins
 * again and deals the turn afresh.
 */
const T0 = 1_800_000_000_000;
const SEC = 1000;
const POOL = towerPool();

async function world() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  return sql;
}
const guest = async (sql: Sql, now = T0) => (await createGuest(sql, now, "Player")).user;
const signedIn = async (sql: Sql, email: string, now = T0) => signInWithIdentity(sql, await guest(sql, now), "email", email, {}, now);
/** The counter's roll raised by one (its row made the first time: a turn of the counter before any floor has ended). */
const turn = (sql: Sql, userId: string) => sql.run("INSERT INTO tower_shop (user_id, roll, at) VALUES (?, 1, 0) ON CONFLICT (user_id) DO UPDATE SET roll = roll + 1", userId);
const held = async (sql: Sql, userId: string) => (await sql.all<{ item: string; n: number }>("SELECT item, n FROM tower_items WHERE user_id = ? AND n > 0 ORDER BY item", userId)).map((r) => `${r.item}:${r.n}`);

async function give(sql: Sql, userId: string, item: TowerItemId, n = 1) {
  const a = (await ledgerAccount(sql, userId))!;
  expect(await applyOp(sql, a, { id: `test-give:${item}:${a.account}:${Math.random()}`, reason: "test", now: T0, legs: [leg.towerItems(userId, item, n)] })).toBe("applied");
}

type Start = { fight: Fight; settings: { towerItems?: { item: string; holder: string; seed?: number }[] } };
async function start(sql: Sql, userId: string, now: number): Promise<Start> {
  const s = await startTowerFloor(sql, userId, now, { pool: POOL });
  expect(s.status).toBe(200);
  return s.body as unknown as Start;
}

describe("a solo floor: the Dice Block carried in with the server's dice seed", () => {
  it("goes into the floor (held by `you`, its seed from the run's seed and the floor's id), the same on a reload's start; the next floor's seed differs", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "dice-block");
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 4242 });
    const s = await start(sql, ann.id, T0 + 1);
    expect(s.fight.items).toEqual(["dice-block"]);
    expect(s.settings.towerItems).toEqual([{ item: "dice-block", holder: "you", seed: diceSeed(4242, s.fight.id, "you") }]);
    expect((await start(sql, ann.id, T0 + 2)).settings.towerItems).toEqual(s.settings.towerItems);
    // (A free leave and a new start: a new fight, a new seed.)
    expect((await stopTower(sql, ann.id, T0 + 3, { fight: s.fight.id, moves: 0 }, { pool: POOL })).body.stopped).toBe("free");
    const next = await start(sql, ann.id, T0 + 4);
    expect(next.settings.towerItems?.[0]?.seed).not.toBe(s.settings.towerItems?.[0]?.seed);
  });

  it("a roll's use is checked against the seed (the server draws it again): the right roll `ok`, a tampered one `mismatch`, used once either way", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "dice-block");
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 99 });
    const s = await start(sql, ann.id, T0 + 1);
    const seed = s.settings.towerItems![0]!.seed!;
    const can = { faces: ["pawn", "boss", "knight", "bishop", "rook", "queen"], moves: ["freeze", "gnaw", "tusks"] };
    const draw = diceDraw(seed, 7, can as never)!;
    const roll = { at: 7, can, face: draw.face, ...(draw.move ? { move: draw.move } : {}) };
    expect(diceMatches(seed, roll)).toBe(true);
    expect(diceMatches(seed, { ...roll, face: draw.face === "queen" ? "pawn" : "queen", move: undefined })).toBe(false);
    expect(diceMatches(seed, { ...roll, at: 8 })).toBe(diceMatches(seed, { at: 8, can, face: diceDraw(seed, 8, can as never)!.face, move: diceDraw(seed, 8, can as never)!.move }) && JSON.stringify(diceDraw(seed, 8, can as never)) === JSON.stringify(draw));
    expect(diceMatches(seed, null)).toBe(false);
    expect(diceMatches(seed, { at: -1, can, face: "pawn" })).toBe(false);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect((await useFloorItem(sql, ann.id, T0 + 2, { fight: s.fight.id, dice: { ...roll, face: draw.face === "queen" ? "pawn" : "queen", move: undefined } }, {})).body).toEqual({ used: true, dice: "mismatch" });
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    expect((await useFloorItem(sql, ann.id, T0 + 3, { fight: s.fight.id, dice: roll }, {})).body).toEqual({ used: true, dice: "ok" });
    expect(await held(sql, ann.id)).toEqual([]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a free leave never gives a rolled Dice Block back (a new floor would roll again); one never rolled stays carried", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "dice-block");
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 5 });
    // (Not rolled, left free: still carried, into the replay.)
    const one = await start(sql, ann.id, T0 + 1);
    expect((await stopTower(sql, ann.id, T0 + 2, { fight: one.fight.id, moves: 0 }, { pool: POOL })).body.stopped).toBe("free");
    expect(await held(sql, ann.id)).toEqual(["dice-block:1"]);
    // (Rolled on your first turn, left free: used for good.)
    const two = await start(sql, ann.id, T0 + 3);
    expect(two.fight.items).toEqual(["dice-block"]);
    expect((await useFloorItem(sql, ann.id, T0 + 4, { fight: two.fight.id }, {})).body).toEqual({ used: true });
    expect((await stopTower(sql, ann.id, T0 + 5, { fight: two.fight.id, moves: 1, used: true }, { pool: POOL })).body.stopped).toBe("free");
    expect(await held(sql, ann.id)).toEqual([]);
    expect((await start(sql, ann.id, T0 + 6)).fight.items).toBeUndefined();
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("M1 (the review of #1305): rolled, its use never reaching the server, then left free: the leave uses it (never carried into the next floor to roll again)", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "dice-block");
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 6 });
    const one = await start(sql, ann.id, T0 + 1);
    expect(one.fight.items).toEqual(["dice-block"]);
    // (Rolled on your first turn; the device's POST /api/tower/item/use never arrives. The leave says `used`.)
    expect((await stopTower(sql, ann.id, T0 + 2, { fight: one.fight.id, moves: 1, used: true }, { pool: POOL })).body.stopped).toBe("free");
    expect(await held(sql, ann.id)).toEqual([]);
    // (The late use finds the floor over: nothing more is taken.)
    expect((await useFloorItem(sql, ann.id, T0 + 3, { fight: one.fight.id }, {})).status).toBe(409);
    expect((await start(sql, ann.id, T0 + 4)).fight.items).toBeUndefined();
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });

  it("a piece item that landed, left free: still given back (only a rolled Dice Block is kept used)", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await give(sql, ann.id, "extra-pawn");
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 6 });
    const one = await start(sql, ann.id, T0 + 1);
    expect(one.fight.items).toEqual(["extra-pawn"]);
    expect((await stopTower(sql, ann.id, T0 + 2, { fight: one.fight.id, moves: 1, used: true }, { pool: POOL })).body.stopped).toBe("free");
    expect(await held(sql, ann.id)).toEqual(["extra-pawn:1"]);
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  });
});

describe("the seal's hint: \"Tap your God King\" after the first Dice Block bought in a run, never again in that run", () => {
  it("once a run; a new run hears it again; a piece item never", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    // (Tickets for several buys; the best past floor 3, so the Dice Block is unlocked.)
    for (let f = 1; f <= 60; f++) await payTickets(sql, ann.id, { fight: `fight-${f}`, floor: 1, now: T0 });
    const best = 5;
    /** The counter turned (its roll raised) until it shows `item`; then bought. */
    const buy = async (item: TowerItemId, request: string) => {
      for (let i = 0; i < 400 && !(await towerShopState(sql, ann.id, best)).items.some((x) => x.id === item); i++) await turn(sql, ann.id);
      const shop = await towerShopState(sql, ann.id, best);
      expect(shop.items.map((x) => x.id)).toContain(item);
      const a = await buyTowerItem(sql, ann.id, T0, { item, roll: shop.roll, request }, { best });
      expect(a.status, JSON.stringify(a.body)).toBe(200);
      await sql.run("UPDATE tower_items SET n = 0 WHERE user_id = ?", ann.id);
      return (a.body as { hint?: true }).hint;
    };
    await newTowerRun(sql, ann.id, T0, { confirm: true, pool: POOL, seed: 11 });
    expect(await buy("extra-pawn", "aa00000000000001")).toBeUndefined();
    expect(await buy("dice-block", "aa00000000000002")).toBe(true);
    expect(await buy("dice-block", "aa00000000000003")).toBeUndefined();
    await newTowerRun(sql, ann.id, T0 + 1, { confirm: true, pool: POOL, seed: 12 });
    // (The climb replaced took its tickets (Dec 8: tickets last for one climb), so the new one is paid its own for these buys.)
    expect(await ticketsOf(sql, ann.id)).toBe(0);
    for (let f = 1; f <= 60; f++) await payTickets(sql, ann.id, { fight: `fight-2-${f}`, floor: 1, now: T0 + 1 });
    expect(await buy("dice-block", "aa00000000000004")).toBe(true);
    expect(await buy("dice-block", "aa00000000000005")).toBeUndefined();
  });

  it("a guest who heard it signs in: their run and the hint's mark go with them, so it isn't said again in that run", async () => {
    const sql = await world();
    const best = 5;
    // (Ann's account exists already, with no counter of its own yet: the guest's row moves to it.)
    const ann0 = await signedIn(sql, "ann@example.com");
    const g = await guest(sql);
    for (let f = 1; f <= 60; f++) await payTickets(sql, g.id, { fight: `fight-${f}`, floor: 1, now: T0 });
    const buy = async (userId: string, request: string) => {
      for (let i = 0; i < 400 && !(await towerShopState(sql, userId, best)).items.some((x) => x.id === "dice-block"); i++) await turn(sql, userId);
      const shop = await towerShopState(sql, userId, best);
      const a = await buyTowerItem(sql, userId, T0, { item: "dice-block", roll: shop.roll, request }, { best });
      expect(a.status, JSON.stringify(a.body)).toBe(200);
      await sql.run("UPDATE tower_items SET n = 0 WHERE user_id = ?", userId);
      return (a.body as { hint?: true }).hint;
    };
    await newTowerRun(sql, g.id, T0, { confirm: true, pool: POOL, seed: 21 });
    expect(await buy(g.id, "bb00000000000001")).toBe(true);
    const ann = await signInWithIdentity(sql, g, "email", "ann@example.com", {}, T0 + 10);
    expect(ann.id).toBe(ann0.id);
    expect(await buy(ann.id, "bb00000000000002")).toBeUndefined();
  });
});

describe("a party floor: a member rolls their Dice Block; the room lands it and deals the turn again", () => {
  it("each Dice Block has its seed; a member's `dice` message rolls it on their turn, the turn set aside, the roll lands as a step, the turn dealt again; used once", async () => {
    const sql = await world();
    let now = Date.now();
    const people = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now)];
    const uids = people.map((u) => u.id);
    await give(sql, uids[0]!, "dice-block");
    await give(sql, uids[1]!, "extra-pawn");
    const read = await preparePartyFloor(sql, uids, now, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    const items = read.prep.settings.towerItems!;
    expect(items.map((t) => t.item)).toEqual(["dice-block", "extra-pawn"]);
    expect(typeof (items[0] as { seed?: number }).seed).toBe("number");
    expect((items[1] as { seed?: number }).seed).toBeUndefined();
    // (m2, the review of #1305: the seed is drawn at each START, never the floor's number alone: the same floor dealt again rolls afresh.)
    const again = await preparePartyFloor(sql, uids, now, { pool: POOL, seed: 777 });
    if (!again.ok) throw new Error("refused");
    expect(again.prep.floor).toBe(read.prep.floor);
    expect((again.prep.settings.towerItems![0] as { seed?: number }).seed).not.toBe((items[0] as { seed?: number }).seed);
    const fight: Fight = { id: "f00000000000000088", startedAt: now, lobby: "FLOOR" };
    expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
    // (Tusks can land from the starting position: the test switch rolls it.)
    const overrides = JSON.parse(JSON.stringify({ ...read.prep.settings, towerDiceTest: "tusks" }));
    const start = { id: 1, members: uids.map((userId, seat) => ({ id: `m${seat}`, seat, pass: `pass${seat}`, userId })), bots: 0, leaderSeat: 0, boss: "", difficulty: "normal" as const };
    const sent: { id: string; m: { t?: string; key?: string } }[] = [];
    const core = new LobbyCore(newLobbyRecord("FLOOR", now, overrides, partyLobby(start, "TOWER", now, { fight: fight.id })), { now: () => now, send: (id, m) => void sent.push({ id, m: m as never }) }, library, mulberry32(3), {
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
    const fen = runner()!.boards.get(runner()!.state.boards[0]!)!.fen;
    // (Bo has no Dice Block: nothing happens. A wrong key: nothing.)
    core.message("p2", { t: "dice", key });
    core.message("p1", { t: "dice", key: "old" });
    expect(core.record.phase).toBe("play");
    // (Ann rolls 4 s into the move: the turn as dealt is set aside at once, its 4 s off the team's bank (the review of #1318, m4), and the
    // roll is asked of the host; no host engine answers, so it lands the server's first candidate when the wait is over.)
    const bank = runner()!.teamBankMs();
    now += 4000;
    core.message("p1", { t: "dice", key });
    expect(core.record.phase).toBe("boss");
    expect(runner()!.teamBankMs()).toBe(bank - 4000);
    expect(runner()!.state.towerItems?.[0]?.roll).toMatchObject({ face: "boss", move: "tusks" });
    // (No host engine here: the step lands the server's first candidate at once, then shows. Ann's Tusks leaves 6 pawns, so Bo's Extra
    // Pawn can land next, as the turn begins again.)
    expect(runner()!.state.towerItems?.[0]?.roll?.done).toBeTruthy();
    // (The room sends Ann's use as it's rolled, once.)
    const uses = core.takeItemUses();
    expect(uses).toEqual([{ uid: uids[0], item: "dice-block" }]);
    expect(core.takeItemUses()).toEqual([]);
    for (let i = 0; i < 400 && core.record.phase !== "play"; i++) advance(500);
    expect(core.record.phase).toBe("play");
    expect(core.record.round!.key).not.toBe(key);
    const roll = runner()!.state.towerItems![0]!.roll!;
    expect(roll.done?.square).toBeTruthy();
    expect(runner()!.boards.get(runner()!.state.boards[0]!)!.fen).not.toBe(fen);
    expect(runner()!.state.boss!.powers!.events.some((e) => e.kind === "diceCast")).toBe(true);
    // (Once a floor: a second tap does nothing.)
    core.message("p1", { t: "dice", key: core.record.round!.key });
    expect(core.record.phase).toBe("play");
    // (Bo's Extra Pawn landed as the turn began again: its use too.)
    expect(runner()!.state.towerItems?.[1]?.landed).toBeTruthy();
    const all = [...uses, ...core.takeItemUses()];
    expect(all).toEqual([{ uid: uids[0], item: "dice-block" }, { uid: uids[1], item: "extra-pawn" }]);
    const rec = { code: "FLOOR", towerQueue: all.map((use) => ({ fight: fight.id, use })) } as unknown as LobbyRecord;
    expect(await writeTowerEnds({ sql, paused: false, off: [] }, rec, now, async () => undefined)).toEqual({ written: 2, failure: null });
    expect(await held(sql, uids[0]!)).toEqual([]);
    expect(await held(sql, uids[1]!)).toEqual([]);
    for (const u of uids) expect(await ledgerMismatches(sql, u)).toEqual([]);
  }, 60_000);
});

describe("a party floor: a member uses an item from the God King's menu (v2, Dec 7); the room uses it, once", () => {
  it("only its holder's, on their turn: Hush and Freeze deal the turn again (Freeze's hold landing as its step), Extra Strike strikes free; each used once", async () => {
    const sql = await world();
    let now = Date.now();
    const people = [await signedIn(sql, "ann@example.com", now), await signedIn(sql, "bo@example.com", now)];
    const uids = people.map((u) => u.id);
    await give(sql, uids[0]!, "hush");
    await give(sql, uids[0]!, "freeze");
    await give(sql, uids[1]!, "extra-strike");
    const read = await preparePartyFloor(sql, uids, now, { pool: POOL, seed: 777 });
    if (!read.ok) throw new Error("refused");
    const fight: Fight = { id: "f00000000000000089", startedAt: now, lobby: "FLOOR" };
    expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
    const overrides = JSON.parse(JSON.stringify(read.prep.settings));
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
    const toPlay = () => {
      for (let i = 0; i < 4000 && core.record.phase !== "play"; i++) advance(100);
      expect(core.record.phase).toBe("play");
      return core.record.round!.key;
    };
    for (const seat of [0, 1]) expect(core.connect(undefined, `M${seat}`, "phone", false, 1500, undefined, uids[seat], null, null, false, { pass: `pass${seat}`, seat }).ok).toBe(true);
    let key = toPlay();
    const plays = () => runner()!.state.towerItems ?? [];
    const order = read.prep.settings.towerItems!.map((t) => t.item);
    const at = (item: string) => order.indexOf(item);
    // (Bo holds no Hush, and a wrong key: nothing.)
    core.message("p2", { t: "item", key, item: "hush" });
    core.message("p1", { t: "item", key: "old", item: "hush" });
    expect(plays()[at("hush")]?.used).toBeUndefined();
    expect(core.record.round!.key).toBe(key);
    // (Ann's Hush 5 s into the move: used, the turn dealt again, the 5 s off the team's bank first (a used item never gives back the time
    // spent on the move: the review of #1318, m4). (Lullaby waits for a meter with something in it: the chess tests.))
    const bank = runner()!.teamBankMs();
    now += 5000;
    core.message("p1", { t: "item", key, item: "hush" });
    expect(plays()[at("hush")]?.used).toEqual({ at: 0 });
    expect(runner()!.teamBankMs()).toBe(bank - 5000);
    key = toPlay();
    // (Ann's Freeze: used, its hold landed as its step (no host engine: the server's first candidate), the turn dealt again.)
    core.message("p1", { t: "item", key, item: "freeze" });
    key = toPlay();
    expect(plays()[at("freeze")]?.hold?.squares).toHaveLength(1);
    // (Bo's Extra Strike: the God King strikes, no charge spent, and the move goes on.)
    const charges = runner()!.boss!.kingCharges;
    core.message("p2", { t: "item", key, item: "extra-strike" });
    expect(runner()!.boss!.staggerNext).toBe(true);
    expect(runner()!.boss!.kingCharges).toBe(charges);
    expect(core.record.round!.strike).toBeTruthy();
    expect(core.record.round!.key).toBe(key);
    // (Once a floor: again, nothing.)
    core.message("p1", { t: "item", key, item: "hush" });
    const uses = core.takeItemUses();
    expect(uses).toEqual(expect.arrayContaining([{ uid: uids[0], item: "hush" }, { uid: uids[0], item: "freeze" }, { uid: uids[1], item: "extra-strike" }]));
    expect(uses).toHaveLength(3);
    expect(core.takeItemUses()).toEqual([]);
    const rec = { code: "FLOOR", towerQueue: uses.map((use) => ({ fight: fight.id, use })) } as unknown as LobbyRecord;
    expect(await writeTowerEnds({ sql, paused: false, off: [] }, rec, now, async () => undefined)).toEqual({ written: 3, failure: null });
    for (const u of uids) expect(await held(sql, u)).toEqual([]);
    for (const u of uids) expect(await ledgerMismatches(sql, u)).toEqual([]);
  }, 60_000);
});

// (So the floor's numbers are read: the soloWinMinSeconds the tests above never need to wait out.)
void BATTLE_TOWER.soloWinMinSeconds;
void SEC;
