import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { BATTLE_TOWER, DEFAULT_SETTINGS, TOWER_PARTY, botStrength, finishFloor, floorSettings, floorStrength, mulberry32, newRun, towerPool, type Settings } from "@chessroyale/core";
import { type ServerMessage } from "@chessroyale/chess";
import { createGuest, ensureSchema, schemaParts, signInWithIdentity, type Sql } from "../src/accounts.ts";
import {
  commitPartyFloor,
  finishTowerFloor,
  newTowerRun,
  partyFloorWrite,
  preparePartyFloor,
  setTowerFloor,
  startTowerFloor,
  towerBests,
  towerResponse,
  towerState,
  type Fight,
} from "../src/tower.ts";
import { PartyCore, newPartyRecord } from "../src/squads-party.ts";
import { LobbyCore, newLobbyRecord } from "../src/lobby.ts";
import { partyLobby } from "../src/boss-party.ts";
import { library } from "./lobby-fixture.ts";
import { memoryDb } from "./memory-db.ts";
import { SQUADS_PROTOCOL } from "@chessroyale/chess/squads";

// (The engine server is a Container, which needs the Workers runtime: the match rooms import it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));

/**
 * Solo and squad climbs, friends in a solo climb, and bots in a tower party (Eric, Nov 28 and Dec 4; docs/decisions/2026-12-04-tower-squad-climbs.md):
 * a party plays its leader's solo climb (the host's save is the climb); floors 1 to 10 played with others leave it solo; a floor after
 * 10 begun with anyone (a friend or a bot) makes the whole climb a squad climb, for good; the bests by kind, worked out as they're read;
 * an admin's bots seated, ready and voting, holding no copy; the squad heads-up's box kept on the account; the migration.
 */
const T0 = 1_800_000_000_000;
const POOL = towerPool();
const S10 = BATTLE_TOWER.soloFloors;

async function world() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  return sql;
}
const signedIn = async (sql: Sql, email: string) => signInWithIdentity(sql, (await createGuest(sql, T0, "Player")).user, "email", email, {}, T0);
const run = (sql: Sql, uid: string, kind = "solo") =>
  sql.first<{ id: string; floor: number; fight: string | null; squad: number; peak: number; status: string }>("SELECT id, floor, fight, squad, peak, status FROM tower_runs WHERE user_id = ? AND kind = ? AND status = 'open'", uid, kind);
/** A solo climb on `floor` (an admin's jump: every floor below it won). */
const soloAt = async (sql: Sql, uid: string, floor: number, now = T0) => expect((await setTowerFloor(sql, uid, now, { floor }, { pool: POOL })).status).toBe(200);

let fights = 0;
/** A party floor begun for `uids` led by `host` (prepare, then commit). */
async function begin(sql: Sql, uids: string[], host: string | null, now: number) {
  const read = await preparePartyFloor(sql, uids, now, { pool: POOL, host });
  if (!read.ok) throw new Error(`refused: ${JSON.stringify(read)}`);
  const fight: Fight = { id: `f${String(++fights).padStart(17, "0")}`, startedAt: now, lobby: "ROOMA" };
  expect(await commitPartyFloor(sql, read.prep, fight, now, new Set())).toBe(true);
  return { prep: read.prep, fight };
}
const end = async (sql: Sql, fight: Fight, uids: string[], outcome: "won" | "lost", now: number) => {
  for (const uid of uids) await partyFloorWrite(sql, now, fight.id, { uid, outcome }, { pool: POOL, crate: async () => void paid.push(`${uid}:${fight.id}`) });
};
const paid: string[] = [];
/** A solo floor won alone (the device's word). */
async function winAlone(sql: Sql, uid: string, now: number) {
  const s = (await startTowerFloor(sql, uid, now, { pool: POOL })).body as { fight: { id: string } };
  expect((await finishTowerFloor(sql, uid, now + 1, { fight: s.fight.id, outcome: "won" }, { pool: POOL, minWinMs: 0 })).status).toBe(200);
}

describe("a friend in your solo climb: the host's save is the climb", () => {
  it("floor 3 with a friend: the party plays the host's solo climb; it stays solo; the friend's own climbs untouched, nothing written for them", async () => {
    const sql = await world();
    const [ann, bo] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com")];
    await soloAt(sql, ann.id, 3);
    await soloAt(sql, bo.id, 7);
    const boBefore = await run(sql, bo.id);
    const { prep, fight } = await begin(sql, [ann.id, bo.id], ann.id, T0 + 1);
    expect(prep.plan).toEqual({ kind: "host", uid: ann.id, floor: 3, turns: false });
    // (Bo is named on the host's fight (`with`: what he holds is in the room, the review of #1316), the one row the floor is written on.)
    expect(await run(sql, ann.id)).toMatchObject({ floor: 3, fight: JSON.stringify({ ...fight, with: [bo.id] }), squad: 0 });
    // (No party copy for anyone; Bo's own solo climb as it was.)
    expect(await sql.all("SELECT 1 FROM tower_runs WHERE kind = 'party'")).toEqual([]);
    expect(await run(sql, bo.id)).toEqual(boBefore);
    // (A device can't finish or leave it: the room's word.)
    expect((await finishTowerFloor(sql, ann.id, T0 + 2, { fight: fight.id, outcome: "won" }, { pool: POOL, minWinMs: 0 })).status).toBe(409);
    await end(sql, fight, [ann.id, bo.id], "won", T0 + 60_000);
    expect(await run(sql, ann.id)).toMatchObject({ floor: 4, fight: null, squad: 0 });
    expect(await run(sql, bo.id)).toEqual(boBefore);
    expect(await towerBests(sql, ann.id)).toEqual({ solo: 3, party: 0 });
    expect(await towerBests(sql, bo.id)).toEqual({ solo: 6, party: 0 });
    // (The host's view says so: a solo climb.)
    expect((await towerState(sql, ann.id, POOL)).runs.solo).toMatchObject({ floor: 4, squad: false });
  });

  it("a floor after 10 begun with others turns the whole climb squad for good: its earlier floors stop counting for the solo best, its later floors alone count for the squad best", async () => {
    const sql = await world();
    const [ann, bo] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com")];
    // (An earlier climb that stayed solo, to floor 5 (4 won), no longer kept: its best stored, as a new run folds it.)
    await soloAt(sql, ann.id, 5);
    expect((await newTowerRun(sql, ann.id, T0 + 1, { confirm: true, pool: POOL })).status).toBe(200);
    expect(await sql.all("SELECT kind, floor FROM tower_best WHERE user_id = ?", ann.id)).toEqual([{ kind: "solo", floor: 4 }]);
    // (This climb to floor 10 shared, 11 shared: floor 10 with Bo keeps it solo, its solo best 10.)
    await soloAt(sql, ann.id, S10, T0 + 2);
    let f = await begin(sql, [ann.id, bo.id], ann.id, T0 + 3);
    expect(f.prep.plan).toMatchObject({ kind: "host", floor: S10, turns: false });
    await end(sql, f.fight, [ann.id, bo.id], "won", T0 + 60_000);
    expect(await run(sql, ann.id)).toMatchObject({ floor: S10 + 1, squad: 0 });
    expect(await towerBests(sql, ann.id)).toEqual({ solo: S10, party: 0 });
    // (Floor 11 with Bo: the plan says it turns; its START marks it.)
    f = await begin(sql, [ann.id, bo.id], ann.id, T0 + 70_000);
    expect(f.prep.plan).toMatchObject({ kind: "host", floor: S10 + 1, turns: true });
    expect(await run(sql, ann.id)).toMatchObject({ squad: 1 });
    // (At once: the climb counts for the squad best, and the solo best falls back to the climb that stayed solo, floors 1 to 10 included.)
    expect(await towerBests(sql, ann.id)).toEqual({ solo: 4, party: S10 });
    await end(sql, f.fight, [ann.id, bo.id], "lost", T0 + 130_000);
    // (A loss there: still squad, for good. Floors won alone after it count for the squad best.)
    await winAlone(sql, ann.id, T0 + 140_000);
    expect(await run(sql, ann.id)).toMatchObject({ floor: S10 + 3, squad: 1 });
    expect(await towerBests(sql, ann.id)).toEqual({ solo: 4, party: S10 + 2 });
    // (The next party START needs no heads-up: the plan no longer turns it.)
    expect((await begin(sql, [ann.id, bo.id], ann.id, T0 + 150_000)).prep.plan).toMatchObject({ kind: "host", turns: false });
    // (A new climb is solo again; the squad climb, no longer kept, is folded into the squad best.)
    await sql.run("UPDATE tower_runs SET fight = NULL WHERE user_id = ?", ann.id);
    expect((await newTowerRun(sql, ann.id, T0 + 160_000, { confirm: true, pool: POOL })).status).toBe(200);
    expect(await run(sql, ann.id)).toMatchObject({ floor: 1, squad: 0 });
    expect(await towerBests(sql, ann.id)).toEqual({ solo: 4, party: S10 + 2 });
    expect(await sql.all("SELECT kind, floor FROM tower_best WHERE user_id = ? ORDER BY kind", ann.id)).toEqual([
      { kind: "party", floor: S10 + 2 },
      { kind: "solo", floor: 4 },
    ]);
    // (GET's answer and the profile read the same bests.)
    expect((await towerState(sql, ann.id, POOL)).best).toEqual({ solo: 4, party: S10 + 2 });
  });

  it("a squad climb that has just ended answers with the squad best, and so does its result sent again (the review of #1242, finding 11)", async () => {
    const sql = await world();
    const [ann, bo] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com")];
    const top = BATTLE_TOWER.floors;
    await soloAt(sql, ann.id, top);
    // (The top floor begun with Bo, which turns the climb squad, then left free in the room: Ann plays it alone.)
    const { fight: room } = await begin(sql, [ann.id, bo.id], ann.id, T0 + 1);
    await partyFloorWrite(sql, T0 + 2, room.id, { uid: ann.id, outcome: "left", moves: 0 }, { pool: POOL });
    expect(await run(sql, ann.id)).toMatchObject({ floor: top, fight: null, squad: 1 });
    const s = (await startTowerFloor(sql, ann.id, T0 + 3, { pool: POOL })).body as { fight: { id: string } };
    const first = await finishTowerFloor(sql, ann.id, T0 + 4, { fight: s.fight.id, outcome: "won" }, { pool: POOL, minWinMs: 0 });
    expect(first.body).toMatchObject({ status: "top", best: top, squad: true });
    const again = await finishTowerFloor(sql, ann.id, T0 + 5, { fight: s.fight.id, outcome: "won" }, { pool: POOL, minWinMs: 0 });
    expect(again).toMatchObject({ status: 200, body: { status: "top", best: top, squad: true } });
  });

  it("party copies: a shared floor 1 to 10 leaves every copy solo, a shared floor 11 turns every copy squad; a copy gone back keeps what it won (peak)", async () => {
    const sql = await world();
    const [ann, bo] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com")];
    const uids = [ann.id, bo.id];
    let f = await begin(sql, uids, null, T0);
    expect(f.prep.plan).toMatchObject({ kind: "new" });
    // (Both copies brought to floor 10 under way: the same deal as winning 9 floors.)
    let deal = newRun(777, POOL);
    for (let i = 1; i < S10; i++) deal = finishFloor(deal, "won", POOL);
    await sql.run("UPDATE tower_runs SET floor = ?, met = ? WHERE kind = 'party'", S10, JSON.stringify({ floors: deal.floors, deck: deal.deck, decks: deal.decks }));
    await end(sql, f.fight, uids, "won", T0 + 60_000);
    for (const u of uids) expect(await run(sql, u, "party")).toMatchObject({ floor: S10 + 1, squad: 0 });
    expect(await towerBests(sql, ann.id)).toEqual({ solo: S10, party: 0 });
    f = await begin(sql, uids, null, T0 + 70_000);
    expect(f.prep.plan).toMatchObject({ kind: "continue", floor: S10 + 1 });
    for (const u of uids) expect(await run(sql, u, "party")).toMatchObject({ squad: 1 });
    expect(await towerBests(sql, bo.id)).toEqual({ solo: 0, party: S10 });
    // (No crate below its floors: floor 11 isn't one.)
    await end(sql, f.fight, uids, "won", T0 + 130_000);
    expect(await towerBests(sql, bo.id)).toEqual({ solo: 0, party: S10 + 1 });
  });

  it("which climb a party plays: a run's own members climbing on first; else the leader's open solo climb; else a new party climb", async () => {
    const sql = await world();
    const [ann, bo, cy] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com"), await signedIn(sql, "cy@example.com")];
    // (No solo climb for the leader: a new party climb, as before.)
    let read = await preparePartyFloor(sql, [ann.id, bo.id], T0, { pool: POOL, host: ann.id });
    expect(read.ok && read.prep.plan).toMatchObject({ kind: "new" });
    const f = await begin(sql, [ann.id, bo.id], ann.id, T0);
    await end(sql, f.fight, [ann.id, bo.id], "won", T0 + 60_000);
    await soloAt(sql, ann.id, 6, T0 + 70_000);
    // (Ann and Bo again: their party climb goes on, her solo climb untouched.)
    read = await preparePartyFloor(sql, [ann.id, bo.id], T0 + 80_000, { pool: POOL, host: ann.id });
    expect(read.ok && read.prep.plan).toMatchObject({ kind: "continue", floor: 2 });
    // (Ann with Cy, new to that run: Ann's solo climb, nobody's party copy ended.)
    read = await preparePartyFloor(sql, [ann.id, cy.id], T0 + 80_000, { pool: POOL, host: ann.id });
    expect(read.ok && read.prep.plan).toEqual({ kind: "host", uid: ann.id, floor: 6, turns: false });
    // (Cy leading: Cy has no solo climb, so a new party climb that ends Ann's copy, asked first as before.)
    read = await preparePartyFloor(sql, [ann.id, cy.id], T0 + 80_000, { pool: POOL, host: cy.id });
    expect(read.ok && read.prep.plan).toMatchObject({ kind: "new", ends: [{ uid: ann.id, floor: 2 }] });
    // (The host on a floor alone right now: the party waits, naming them.)
    await startTowerFloor(sql, ann.id, T0 + 90_000, { pool: POOL });
    expect(await preparePartyFloor(sql, [ann.id, cy.id], T0 + 91_000, { pool: POOL, host: ann.id })).toEqual({ ok: false, busy: ann.id, party: false });
  });

  it("a host's climb never pays a party's crate (its floors below were its device's word); a party copy's still does", async () => {
    const sql = await world();
    const [ann, bo] = [await signedIn(sql, "ann@example.com"), await signedIn(sql, "bo@example.com")];
    const crate = TOWER_PARTY.crateFloors[0]!;
    await soloAt(sql, ann.id, crate);
    paid.length = 0;
    const f = await begin(sql, [ann.id, bo.id], ann.id, T0 + 1);
    await end(sql, f.fight, [ann.id, bo.id], "won", T0 + 60_000);
    expect(paid).toEqual([]);
    expect(await run(sql, ann.id)).toMatchObject({ floor: crate + 1, squad: 1 });
  });
});

describe("bots in a tower party (admins first, for playtests)", () => {
  function party() {
    const sent: { to: string; msg: unknown }[] = [];
    let n = 0;
    const core = new PartyCore(newPartyRecord("TOWER", T0, "tower"), { now: () => T0, send: (to, msg) => sent.push({ to, msg }), random: () => `r${++n}` });
    const join = (uid: string, name: string) => (core.connect(undefined, { name, device: "phone", v: SQUADS_PROTOCOL, userId: uid }) as { memberId: string }).memberId;
    return { core, join, sent };
  }

  it("up to three bots fill the seats; each counts toward START, stays ready through a new plan, and isn't one of the plan's people", () => {
    const P = party();
    const lead = P.join("ua", "Ann");
    for (let i = 0; i < 4; i++) P.core.message(lead, { t: "bot", add: true }, { test: true });
    const bots = P.core.record.members.filter((m) => m.bot);
    expect(bots.map((b) => b.seat)).toEqual([1, 2, 3]);
    expect(new Set(bots.map((b) => b.name)).size).toBe(3);
    expect(P.core.towerPeople()).toEqual(["ua"]);
    expect(P.core.towerSeats()).toBe(4);
    // (A new plan un-readies the people, never the bots.)
    P.core.setTowerPlan({ key: P.core.towerKey(), plan: { kind: "host", uid: "ua", floor: 12, lives: 2, turns: true } });
    expect(P.core.record.members.filter((m) => m.bot).every((m) => m.ready)).toBe(true);
    expect(P.core.view(lead).tower!.plan).toEqual({ kind: "host", host: lead, name: "Ann", floor: 12, lives: 2, turns: true });
    // (START: the bots go with it by name, in seat order; the people are those placed.)
    P.core.message(lead, { t: "start" });
    expect(P.core.takeStart()).toMatchObject({ members: [{ userId: "ua" }], bots: 3, botNames: bots.map((b) => b.name) });
    // (No bot while a floor is under way.)
    P.core.message(lead, { t: "bot", add: false }, { test: true });
    expect(P.core.record.members.filter((m) => m.bot)).toHaveLength(3);
  });

  it("an admin and a bot climb their floor: the bots sit under their seats' names at the floor's strength and pick with the party; only the admin's climb is written", async () => {
    let now = 1_000_000;
    const inbox = new Map<string, ServerMessage[]>();
    const deal = newRun(5, POOL);
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    await soloAt(sql, ann.id, 1);
    const read = await preparePartyFloor(sql, [ann.id], now, { pool: POOL, host: ann.id });
    expect(read.ok && read.prep.plan).toMatchObject({ kind: "host", floor: 1 });
    const settings = read.ok ? read.prep.settings : {};
    expect(settings.botLevel).toBe(floorStrength(1, deal.floors[0]!.length).rating);
    const overrides = JSON.parse(JSON.stringify({ ...settings, ...floorSettings(deal) }));
    const start = { id: 1, members: [{ id: "m0", seat: 0, pass: "pass0", userId: ann.id }], bots: 2, botNames: ["Queenie", "Pawnstar"], leaderSeat: 0, boss: "", difficulty: "normal" as const };
    const core = new LobbyCore(
      newLobbyRecord("FLOOR", now, overrides, partyLobby(start, "TOWER", now, { fight: "f1" })),
      { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), msg as ServerMessage]) },
      library,
      mulberry32(3),
      { ...DEFAULT_SETTINGS, ...overrides, boardIntroSeconds: 0 } as Settings,
    );
    const advance = (ms: number) => {
      const to = now + ms;
      while (core.nextAlarm !== null && core.nextAlarm <= to) {
        now = Math.max(now, core.nextAlarm);
        core.alarm();
      }
      now = to;
    };
    expect(core.connect(undefined, "Ann", "phone", false, 1500, undefined, ann.id, null, null, false, { pass: "pass0", seat: 0 }).ok).toBe(true);
    advance(60_000);
    advance(60_000);
    expect(core.record.bots.map((b) => b.name)).toEqual(["Queenie", "Pawnstar"]);
    expect(core.record.bots.map((b) => b.skill)).toEqual(["Queenie", "Pawnstar"].map((n) => botStrength(n, { ...DEFAULT_SETTINGS, ...overrides } as Settings).skill));
    expect(Object.values(core.record.party!.seats).sort()).toEqual([0, 1, 2]);
    // (The party's turn waits on the bots' picks with the people's: they vote, each in its own time.)
    expect(core.record.phase).toBe("play");
    expect(Object.keys((core.record.round as unknown as { botsDoneIn: Record<string, number> }).botsDoneIn).sort()).toEqual(core.record.bots.map((b) => b.id).sort());
    // (Its end: the admin's only; bots hold no copy.)
    core.record.phase = "results";
    (core as unknown as { runner: { state: { boss: { result: string } } } }).runner.state.boss.result = "crowd";
    expect(core.takeTowerEnds()).toEqual([{ uid: ann.id, outcome: "won" }]);
  });
});

describe("the squad heads-up's box, and the migration", () => {
  it("GET says the heads-up shows until its Don't show this again is ticked (POST /api/tower/notice), kept on the account", async () => {
    const sql = await world();
    const ann = await signedIn(sql, "ann@example.com");
    const get = async () => (await (await towerResponse(new Request("https://x/api/tower"), sql, ann.id, { off: [], soloPaused: false, testSwitches: false }, T0))!.json()) as { notice: boolean };
    expect((await get()).notice).toBe(true);
    const res = await towerResponse(new Request("https://x/api/tower/notice", { method: "POST", body: "{}" }), sql, ann.id, { off: [], soloPaused: false, testSwitches: false }, T0);
    expect(await res!.json()).toEqual({ notice: false });
    expect((await get()).notice).toBe(false);
    expect((await sql.first<{ off: number }>("SELECT tower_notice_off AS off FROM users WHERE id = ?", ann.id))!.off).toBe(1);
  });

  it("on a copy of the schema as it was before: the columns added with their defaults (solo, nothing kept, the heads-up on), every row as it was, its bests as before", async () => {
    const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "fixtures/schema-2026-11-26.json");
    const before = JSON.parse(readFileSync(FIXTURE, "utf8")) as { version: string; statements: string[] };
    const { sql, db } = memoryDb();
    for (const s of before.statements) db.exec(s);
    db.prepare("INSERT INTO meta (key, value) VALUES ('schema', ?)").run(before.version);
    expect(before.version).not.toBe(schemaParts.version);
    db.prepare("INSERT INTO users (id, name, created_at, last_seen) VALUES ('ann', 'Ann', 1, 2)").run();
    db.prepare("INSERT INTO tower_runs (id, user_id, kind, seed, floor, met, status, started_at, updated_at) VALUES ('r1', 'ann', 'solo', 1, 14, '{}', 'open', 1, 1), ('r2', 'ann', 'party', 2, 6, '{}', 'open', 1, 1)").run();
    db.prepare("INSERT INTO tower_best (user_id, kind, floor, at) VALUES ('ann', 'solo', 20, 1), ('ann', 'party', 3, 1)").run();
    const old = db.prepare("SELECT * FROM tower_runs ORDER BY id").all() as Record<string, unknown>[];
    await ensureSchema(sql);
    expect(db.prepare("SELECT * FROM tower_runs ORDER BY id").all()).toEqual(old.map((r) => ({ ...r, squad: 0, peak: 0 })));
    expect((db.prepare("SELECT tower_notice_off AS off FROM users WHERE id = 'ann'").get() as { off: unknown }).off).toBeNull();
    // (The bests as they were: the stored ones and the kept climbs, all solo till now: a party copy with no shared floor after 10 marked.)
    expect(await towerBests(sql, "ann")).toEqual({ solo: 20, party: 3 });
    expect((await towerState(sql, "ann", POOL)).notice).toBe(true);
  });

  it("on a copy of the schema as it was before: a party copy whose party began a floor after 10 is marked squad (its floors stay the squad best's); one that only reached 11, or went past 10 alone, stays solo (the review of #1242, finding 1)", async () => {
    const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "fixtures/schema-2026-11-26.json");
    const before = JSON.parse(readFileSync(FIXTURE, "utf8")) as { version: string; statements: string[] };
    const { sql, db } = memoryDb();
    for (const s of before.statements) db.exec(s);
    db.prepare("INSERT INTO meta (key, value) VALUES ('schema', ?)").run(before.version);
    const copy = db.prepare("INSERT INTO tower_runs (id, user_id, kind, seed, floor, met, members, fight, last, status, started_at, updated_at) VALUES (?, ?, 'party', 1, ?, '{}', ?, ?, ?, ?, 1, 1)");
    const m = (party: number, more: object = {}) => JSON.stringify({ run: "k", uids: ["bo", "cy"], party, ...more });
    const room = (floor: number, outcome: string) => JSON.stringify({ id: "f1", outcome, floor, status: "open", party: true });
    const cases: [user: string, floor: number, members: string | null, fight: string | null, last: string | null, status: string, squad: number][] = [
      // (Bo's copy reached floor 25 with its party: his solo best 5, his party best 24 as stored.)
      ["bo", 25, m(25), null, room(24, "won"), "open", 1],
      // (Floor 11 reached by winning floor 10 together: nothing after 10 begun with others yet.)
      ["cy", 11, m(11), null, room(10, "won"), "open", 0],
      // (Floor 11's START under way in its room.)
      ["di", 11, m(11), JSON.stringify({ id: "f2", startedAt: 1, lobby: "ROOMA" }), room(10, "won"), "open", 1],
      // (Floor 11 left free in its room, so the climb stays on it.)
      ["ed", 11, m(11), null, room(11, "left"), "open", 1],
      // (Floor 11 played alone, under way on the device: no room.)
      ["fa", 11, m(11, { alone: true }), JSON.stringify({ id: "f3", startedAt: 1, device: "0123456789abcdef" }), room(10, "won"), "open", 0],
      // (A copy climbed alone from its party's floor 8 up to 25.)
      ["gu", 25, m(8, { alone: true }), null, JSON.stringify({ id: "f4", outcome: "won", floor: 24, status: "open" }), "open", 0],
      // (Out on floor 30 with its party, ended and kept.)
      ["ha", 30, m(30), null, JSON.stringify({ id: "f5", outcome: "lost", floor: 30, status: "out", party: true }), "out", 1],
      // (Members that aren't JSON, and none at all: left alone.)
      ["ia", 20, "x", null, "x", "open", 0],
      ["jo", 20, null, null, null, "open", 0],
    ];
    for (const [user, floor, members, fight, last, status] of cases) {
      db.prepare("INSERT INTO users (id, name, created_at, last_seen) VALUES (?, ?, 1, 2)").run(user, user);
      copy.run(`r-${user}`, user, floor, members, fight, last, status);
    }
    db.prepare("INSERT INTO tower_best (user_id, kind, floor, at) VALUES ('bo', 'solo', 5, 1), ('bo', 'party', 24, 1)").run();
    await ensureSchema(sql);
    const marked = db.prepare("SELECT user_id AS user, squad FROM tower_runs ORDER BY user_id").all() as { user: string; squad: number }[];
    expect(marked).toEqual(cases.map(([user, , , , , , squad]) => ({ user, squad })));
    expect(await towerBests(sql, "bo")).toEqual({ solo: 5, party: 24 });
    expect(await towerBests(sql, "gu")).toEqual({ solo: 24, party: 0 });
    expect(await towerBests(sql, "ha")).toEqual({ solo: 0, party: 29 });
  });
});
