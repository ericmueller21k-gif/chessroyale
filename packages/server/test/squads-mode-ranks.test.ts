import { beforeEach, describe, expect, it, vi } from "vitest";
import { LEAVES, MODE_RANKS, MODE_RANKS_LIVE, RANKED_1V1, SQUADS, leaverBotSkill, modeRankSettings, placeLadder, squadFillBotSkill, squadsRankOf, type ModeRecord } from "@chessroyale/core";
import { SQUADS_PROTOCOL, placements, reportWinner, type Bracket } from "@chessroyale/chess/squads";
import { createGuest, ensureSchema, publicProfile, recordResult, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { randomCode } from "../src/codes.ts";
import { setCase } from "../src/fairplay.ts";
import { forgetLadderTops, handleLadder } from "../src/ladder.ts";
import { forgetModeTopPlaces } from "../src/mode-ranks-schema.ts";
import { LOBBY_CODE, gameRankOf, matchKey, modeSeatOf, recordModeResult, type ModeSeat } from "../src/mode-ranks.ts";
import { gameXpOf } from "../src/xp.ts";
import { newSquadsRecord, seatBotSkill, squadsEntrantsOf, type SquadsRecord, type SquadsReward } from "../src/squads-lobby.ts";
import { memoryDb } from "./memory-db.ts";
import { squadsLobby } from "./squads-fixture.ts";

// (The engine server is a Container, which needs the Workers runtime: the Squads object imports it.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
const { SquadsLobby, writeRank, writeReward, writeRewardQueue } = await import("../src/squads-do.ts");

/**
 * The Squads rank recorded (mode ranks PR 4; server mode-ranks.ts, squads-lobby.ts, squads-do.ts): each person's record read as they
 * take a seat, kept once; ranked fill bots at their people's level and a person's seat's bot at theirs; the rank in the reward's own
 * batch (a retry never counts twice, two matches in either order, teammates' shares, a squad of one with bots, a leaver's worst place
 * while the teammates keep the squad's, a place written only once it can be compared); the ladder, the profile, the results screen's
 * answer and the account's data. And #1111's review: N1 (a rank write with no lobby code to key it).
 */

const T0 = Date.UTC(2026, 10, 30, 12, 0);
const MIN = 60_000;
const TEST = { TEST_SWITCHES: "1" };
const ON = { on: true, penalties: true };
const S = modeRankSettings("squads");

beforeEach(() => {
  forgetModeTopPlaces();
  forgetLadderTops();
});

async function setup() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  let n = 0;
  const user = async (name: string) => (await signInWithIdentity(sql, (await createGuest(sql, T0, name)).user, "email", `${name.toLowerCase()}${++n}@example.com`, {}, T0)).id;
  return { sql, d1, user };
}

/** A settled Squads record at `rating` (placed, its ladder at the hidden rating). */
const settled = (rating: number, rd = RANKED_1V1.rating.minRd): ModeRecord => ({ rating, rd, games: 20, wins: 2, ladder: placeLadder(rating, S), peak: null, lastAt: T0 - 10 * MIN });

async function store(sql: Sql, id: string, r: ModeRecord, mode = "squads") {
  await sql.run("INSERT INTO ranked_modes (user_id, mode, rating, rd, games, wins, ladder, peak, last_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", id, mode, r.rating, r.rd, r.games, r.wins, r.ladder, r.peak, r.lastAt);
}
const row = (sql: Sql, id: string) => sql.first<{ rating: number; rd: number; games: number; wins: number; ladder: number | null; last_at: number | null; last_match: string | null }>("SELECT * FROM ranked_modes WHERE user_id = ? AND mode = 'squads'", id);
const results = (sql: Sql, id: string) => sql.all<{ lobby: string; placement: number; rp: number | null; held: number; played_at: number }>("SELECT lobby, placement, rp, held, played_at FROM results WHERE user_id = ? ORDER BY played_at", id);

/** The bracket (round 1's matches: squads 2i v 2i+1) after these winners (null: not decided yet). */
function bracketAfter(r0: (number | null)[], r1: (number | null)[] = [null, null], final: number | null = null): Bracket {
  let b: Bracket = [0, 1, 2].map((r) =>
    Array.from({ length: 4 >> r }, (_, index) => ({ round: r as 0 | 1 | 2, index, squads: (r === 0 ? [2 * index, 2 * index + 1] : [null, null]) as [number | null, number | null], winner: null })),
  );
  r0.forEach((w, i) => w !== null && (b = reportWinner(b, 0, i as 0, w)));
  r1.forEach((w, i) => w !== null && (b = reportWinner(b, 1, i as 0, w)));
  if (final !== null) b = reportWinner(b, 2, 0, final);
  return b;
}
/** Every round decided: 1st squad 0, 2nd 4, 3rd-4th 2 and 6, 5th-8th the odd ones. */
const DONE = bracketAfter([0, 2, 4, 6], [0, 4], 0);

interface Person {
  id: string;
  squad: number;
  user: string;
  seat?: ModeSeat;
}

/** A ranked Squads lobby's record in its bracket: these people in their squads (bots in the other seats), their records as read. */
function lobby(people: Person[], bracket: Bracket, patch: Partial<SquadsRecord> = {}): SquadsRecord {
  const rec = newSquadsRecord("SQUAD", T0 - 60 * MIN, 7, { auto: true, fillAt: T0 - 59 * MIN });
  const seat = (id: string, isBot: boolean) => ({ id, name: id, isBot, skill: isBot ? 3 : null, partyId: isBot ? null : `s:${id}`, misses: 0, missStreak: 0, replacedByBot: false });
  rec.phase = "bracket";
  rec.squads = Array.from({ length: SQUADS.squadCount }, (_, sq) => {
    const mine = people.filter((p) => p.squad === sq);
    return { id: sq, bankMs: 0, players: [...mine.map((p) => seat(p.id, false)), ...Array.from({ length: SQUADS.squadSize - mine.length }, (_, i) => seat(`b${sq}${i}`, true))] };
  });
  rec.humans = people.map((p) => ({ id: p.id, name: p.id, token: p.id, connected: true, device: "phone" as const, partyId: `s:${p.id}`, joinedAt: T0 - 60 * MIN }));
  rec.accounts = Object.fromEntries(people.map((p) => [p.id, p.user]));
  rec.modes = Object.fromEntries(people.flatMap((p) => (p.seat ? [[p.id, p.seat]] : [])));
  rec.bracket = bracket;
  rec.placed = Object.fromEntries(placements(bracket));
  return Object.assign(rec, patch);
}

/** A reward for a person's placement (or their leave), decided at `at`. */
const reward = (p: Person, placement: SquadsReward["placement"], at: number, more: Partial<SquadsReward> = {}): SquadsReward => ({
  playerId: p.id,
  userId: p.user,
  squadId: p.squad,
  placement,
  coins: 0,
  crates: 0,
  recorded: true,
  moves: 12,
  playMs: 14 * MIN,
  queuedAt: at,
  ...more,
});

/** What core says the write should do for `id`: their own row as stored swapped in, everyone else as the lobby read them. */
const want = (id: string, fresh: ModeRecord, rec: SquadsRecord, at: number) => squadsRankOf(id, fresh, squadsEntrantsOf(rec), at)!;

/** Runs `fn` with players' switch for `mode` (MODE_RANKS_LIVE) set to `on`, then puts it back: on since Dec 5, the off case still tested. */
async function withLive<T>(mode: keyof typeof MODE_RANKS_LIVE, on: boolean, fn: () => Promise<T> | T): Promise<T> {
  const was = MODE_RANKS_LIVE[mode];
  MODE_RANKS_LIVE[mode] = on;
  try {
    return await fn();
  } finally {
    MODE_RANKS_LIVE[mode] = was;
  }
}

describe("a ranked Squads lobby: the join's read and its bots", () => {
  it("each person's record is kept as they take a new seat, before the fill; once (a reconnect or a second tab keeps the first)", () => {
    const L = squadsLobby();
    const first = { rating: 1700, rd: 80, lastAt: null };
    const r = L.core.connect(undefined, { name: "Ann", v: SQUADS_PROTOCOL, userId: "ua", modeSeat: first });
    const ann = (r as { playerId: string }).playerId;
    expect(L.core.record.modes).toEqual({ [ann]: first });
    // The same account again (a second tab): its seat, not a new one, and the record it kept.
    expect(L.core.connect(undefined, { name: "Ann", v: SQUADS_PROTOCOL, userId: "ua", modeSeat: { rating: 900, rd: 80, lastAt: null } })).toEqual({ ok: true, playerId: ann });
    expect(L.core.record.modes).toEqual({ [ann]: first });
    // Nobody read (a guest's seat, ranks off): none kept.
    L.join("Bo");
    expect(Object.keys(L.core.record.modes!)).toEqual([ann]);
    // Leaving while it's still waiting: the seat and its record go (back, a new seat reads again).
    L.core.message(ann, { t: "leave" });
    expect(L.core.record.modes).toEqual({});
  });

  it("ranked fill bots play at their people's level (squadFillBotSkill); a squad with no person read keeps its bots' own draws", () => {
    const seats: Record<string, ModeSeat> = { Ann: { rating: 2100, rd: 60, lastAt: null }, Bo: { rating: 2100, rd: 60, lastAt: null }, Cy: { rating: 2100, rd: 60, lastAt: null }, Di: { rating: 1100, rd: 60, lastAt: null } };
    const make = (ranked: boolean) => {
      const L = squadsLobby({ seed: 3 });
      L.core.reserve([{ size: 3, pass: "high" }, { size: 3, pass: "low" }], 20_000);
      for (const name of ["Ann", "Bo", "Cy"]) L.core.connect(undefined, { name, v: SQUADS_PROTOCOL, party: "high", userId: name, ...(ranked ? { modeSeat: seats[name] } : {}) });
      // (Di is read; her friends' records weren't: their squad's level is hers.)
      for (const name of ["Di", "Ed", "Flo"]) L.core.connect(undefined, { name, v: SQUADS_PROTOCOL, party: "low", userId: name, ...(ranked && name === "Di" ? { modeSeat: seats[name] } : {}) });
      L.advance(60_000);
      return L;
    };
    const L = make(true);
    const plain = make(false);
    expect(L.core.record.phase).toBe("filled");
    const squadWith = (rec: SquadsRecord, id: string) => rec.squads.find((sq) => sq.players.some((p) => !p.isBot && rec.humans.find((h) => h.id === p.id)?.name === id))!;
    const filledAt = L.core.record.filledAt!;
    const people = (names: string[]) => names.map((n) => ({ id: n, record: { ...seats[n]!, games: 0, wins: 0, ladder: null, peak: null } }));
    const botsOf = (sq: SquadsRecord["squads"][number]) => sq.players.filter((p) => p.isBot).map((p) => p.skill);
    expect(botsOf(squadWith(L.core.record, "Ann"))).toEqual([squadFillBotSkill({ people: people(["Ann", "Bo", "Cy"]) }, filledAt)]);
    expect(botsOf(squadWith(L.core.record, "Di"))).toEqual([squadFillBotSkill({ people: people(["Di"]) }, filledAt)]);
    expect(squadFillBotSkill({ people: people(["Ann"]) }, filledAt)).toBeLessThan(squadFillBotSkill({ people: people(["Di"]) }, filledAt)!);
    // Every squad of bots alone: as an unranked lobby's draws.
    const botSquads = (rec: SquadsRecord) => rec.squads.filter((sq) => sq.players.every((p) => p.isBot));
    expect(botSquads(L.core.record)).toEqual(botSquads(plain.core.record));
    expect(botSquads(L.core.record)).toHaveLength(6);
  });

  it("the lobby says it counts (its view's `ranked`, the cost line) only with two squads or more with a person: never one squad, or one person, alone", () => {
    // (#1263's review, B1: the server's own rule, core squadsCounts over the squads its ranks are written from. A seat with no record
    // read is a guest's in 50 v 50 (Squads refuses guests), a read that failed, or one taken with the ranks off.)
    const seat = { rating: 1700, rd: 80, lastAt: null };
    /** A matchmade lobby with `people` ([name, their party's pass or none, whether their record was read]), to its fill. */
    const filled = (people: readonly (readonly [string, string | null, boolean])[]) => {
      const L = squadsLobby({ seed: 3 });
      const passes = [...new Set(people.flatMap(([, pass]) => (pass ? [pass] : [])))];
      L.core.reserve(passes.map((pass) => ({ size: people.filter(([, p]) => p === pass).length, pass })), 20_000);
      const ids = people.map(([name, pass, read]) => (L.core.connect(undefined, { name, v: SQUADS_PROTOCOL, userId: name, ...(pass ? { party: pass } : {}), ...(read ? { modeSeat: seat } : {}) }) as { playerId: string }).playerId);
      L.advance(60_000);
      expect(L.core.record.phase).toBe("filled");
      return { L, ranked: ids.map((id) => L.last(id, "lobby")?.lobby.ranked) };
    };
    // Your own matchmade party alone with bot squads; one person read among people who weren't: nothing counts.
    expect(filled([["Ann", "high", true], ["Bo", "high", true], ["Cy", "high", true]]).ranked).toEqual([undefined, undefined, undefined]);
    expect(filled([["Ann", null, true], ["Bo", null, false], ["Cy", null, false]]).ranked).toEqual([undefined, undefined, undefined]);
    // Another squad with one person read: it counts for everyone.
    const two = filled([["Ann", "high", true], ["Bo", "high", false], ["Cy", "high", false], ["Di", "low", true], ["Ed", "low", false], ["Flo", "low", false]]);
    expect(two.ranked).toEqual([true, true, true, true, true, true]);
    // A test control used: not a ranked lobby, so never.
    two.L.core.record.testUsed = true;
    expect(two.L.core.lobbyView(null).ranked).toBeUndefined();
  });

  it("a person's seat a bot plays (left, or three misses) plays at their level; anyone else's at replacementBotSkill; a bot at its own", () => {
    const person = { id: "p1", name: "Ann", isBot: false, skill: null, partyId: "s:p1", misses: 0, missStreak: 3, replacedByBot: true };
    const modes = { p1: { rating: 2000, rd: 60, lastAt: null } };
    expect(seatBotSkill(person, modes)).toBe(leaverBotSkill(2000));
    expect(seatBotSkill(person, undefined)).toBe(SQUADS.replacementBotSkill);
    expect(seatBotSkill({ ...person, id: "b1", isBot: true, skill: 2.5 }, { b1: modes.p1 })).toBe(2.5);
  });

  it("a reward's time is when its placement was decided, or its leave taken (its result's and its rank's: never a retry's)", () => {
    const L = squadsLobby({ seed: 5 });
    const a = L.join("Ann", { userId: "ua" });
    const b = L.join("Bo", { userId: "ub" });
    L.players.add(a);
    L.runUntil(() => L.core.record.phase === "bracket", 10 * 60_000, "the bracket");
    L.core.message(b, { t: "leave" });
    expect(L.core.takeRewards()).toMatchObject([{ playerId: b, placement: 5, resigned: true, queuedAt: L.now }]);
  });
});

describe("the Squads object: the read as a person takes a seat", () => {
  class FakeSocket {
    sent: { t: string }[] = [];
    private attachment: unknown = null;
    serializeAttachment(a: unknown) {
      this.attachment = JSON.parse(JSON.stringify(a));
    }
    deserializeAttachment() {
      return this.attachment;
    }
    send(text: string) {
      this.sent.push(JSON.parse(text));
    }
    close() {}
  }

  /** A Squads lobby's Durable Object on a fake runtime with D1 and `env`: matchmade, or a test lobby. */
  async function squadsObject(env: Record<string, string>, test = false) {
    const store = new Map<string, unknown>();
    const sockets: FakeSocket[] = [];
    let loading: Promise<unknown> = Promise.resolve();
    const ctx = {
      storage: {
        get: async (k: string | string[]) => (Array.isArray(k) ? new Map() : store.get(k)),
        put: async (k: string | Record<string, unknown>, v?: unknown) => {
          for (const [key, val] of Object.entries(typeof k === "string" ? { [k]: v } : k)) store.set(key, JSON.parse(JSON.stringify(val)));
        },
        setAlarm: async () => undefined,
        deleteAlarm: async () => undefined,
        deleteAll: async () => store.clear(),
      },
      getWebSockets: () => sockets,
      acceptWebSocket: (ws: FakeSocket) => void sockets.push(ws),
      waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined),
      blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
    };
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    const obj = new SquadsLobby(ctx as unknown as DurableObjectState, { DB: d1, ...env } as never);
    await loading;
    await obj.create("SQUAD", test ? { fillAt: null, test: { start: 0 } } : { fillAt: Date.now() + 600_000 });
    const record = () => store.get("lobby") as SquadsRecord;
    const hello = async (userId: string, token?: string) => {
      const ws = new FakeSocket();
      ws.serializeAttachment({ userId, guest: false, banned: false, pooled: false });
      sockets.push(ws);
      await obj.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", name: userId, device: "phone", v: SQUADS_PROTOCOL, ...(token ? { token } : {}) }));
      return ws;
    };
    let n = 0;
    const user = async (rating: number | null) => {
      const id = (await signInWithIdentity(sql, (await createGuest(sql, T0, "P")).user, "email", `p${++n}@example.com`, {}, T0)).id;
      if (rating !== null) await store2(sql, id, rating);
      return id;
    };
    return { sql, record, hello, user };
  }
  const store2 = (sql: Sql, id: string, rating: number) => store(sql, id, settled(rating));
  const seatOf = (rec: SquadsRecord, userId: string) => rec.modes?.[Object.entries(rec.accounts).find(([, u]) => u === userId)?.[0] ?? ""];

  it("a matchmade lobby on a test server: each person's Squads record as they take their seat, kept once (not again on coming back)", async () => {
    const O = await squadsObject(TEST);
    const ann = await O.user(1700);
    const bo = await O.user(null);
    await O.hello(ann);
    await O.hello(bo);
    expect(seatOf(O.record(), ann)).toEqual(modeSeatOf(settled(1700)));
    expect(seatOf(O.record(), bo)).toEqual({ rating: RANKED_1V1.rating.start, rd: RANKED_1V1.rating.startRd, lastAt: null });
    await O.sql.run("UPDATE ranked_modes SET rating = 2400 WHERE user_id = ?", ann);
    const token = O.record().humans.find((h) => O.record().accounts[h.id] === ann)!.token;
    await O.hello(ann, token);
    expect(seatOf(O.record(), ann)!.rating).toBe(1700);
  });

  it("a reward queued during a pass is written by the next, while another's rank still waits; not done until it's written (#1116's S2)", async () => {
    const { sql, d1, user } = await setup();
    const people: Person[] = [];
    for (const [id, squad, seat] of [["ann", 0, true], ["bo", 2, true], ["cy", 4, true], ["di", 6, false]] as const) {
      const u = await user(id);
      if (seat) await store(sql, u, settled(1500));
      people.push({ id, squad, user: u, ...(seat ? { seat: modeSeatOf(settled(1500)) } : {}) });
    }
    const [ann, bo, , di] = people as [Person, Person, Person, Person];
    // Ann's squad is out in round 1 (her rank waits: Bo's and Cy's still play theirs); Di's reward carries no rank.
    const rec = lobby(people, bracketAfter([1, null, null, null]));
    rec.rewardQueue = [reward(ann, 5, T0), reward(di, 5, T0, { recorded: false, crates: 1 })];
    // The pass's first write: meanwhile Bo's squad loses its match (SquadsCore.placeNew queues his reward, and persist asks for a write
    // while this one is on).
    let racing = true;
    const db = {
      ...d1,
      batch: async (stmts: never[]) => {
        if (racing) {
          racing = false;
          rec.bracket = bracketAfter([1, 3, null, null]);
          rec.placed = Object.fromEntries(placements(rec.bracket));
          rec.rewardQueue.push(reward(bo, 5, T0 + MIN));
          void o.writeRewards();
        }
        return d1.batch(stmts);
      },
    } as unknown as D1Database;
    let loading: Promise<unknown> = Promise.resolve();
    const ctx = {
      storage: { get: async () => undefined, put: async () => undefined, setAlarm: async () => undefined, deleteAlarm: async () => undefined },
      getWebSockets: () => [],
      waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined),
      blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
    };
    const obj = new SquadsLobby(ctx as unknown as DurableObjectState, { DB: db, ...TEST } as never);
    await loading;
    const o = obj as unknown as { record: SquadsRecord | null; writeRewards(): Promise<boolean> };
    o.record = rec;
    // Not done (Ann's and Bo's ranks wait for Cy's squad), but Bo's reward is in at once, not at the next wake (up to a minute).
    expect(await o.writeRewards()).toBe(false);
    expect(racing).toBe(false);
    expect(await results(sql, bo.user)).toMatchObject([{ placement: 5, rp: null, played_at: T0 + MIN }]);
    expect(rec.rewardQueue.map((r) => [r.playerId, r.rankOnly])).toEqual([
      ["ann", true],
      ["bo", true],
    ]);
    // Cy's squad wins its match: both ranks go in, and nothing is left.
    rec.bracket = bracketAfter([1, 3, 4, null]);
    rec.placed = Object.fromEntries(placements(rec.bracket));
    expect(await o.writeRewards()).toBe(true);
    expect(rec.rewardQueue).toEqual([]);
    expect((await results(sql, ann.user))[0]!.rp).toBeLessThan(0);
    expect((await results(sql, bo.user))[0]!.rp).toBeLessThan(0);
  });

  it("none for players while it's switched off (MODE_RANKS_LIVE), none while PAUSE_MODE_RANKS rests it, none in a test lobby", async () => {
    const seated = async (env: Record<string, string>, test: boolean) => {
      const O = await squadsObject(env, test);
      await O.hello(await O.user(1700));
      expect(O.record().humans).toHaveLength(1);
      return O.record().modes;
    };
    expect(await withLive("squads", false, () => seated({}, false))).toBeUndefined();
    for (const [env, test] of [[{ ...TEST, PAUSE_MODE_RANKS: "1" }, false], [{ PAUSE_MODE_RANKS: "1" }, false], [TEST, true]] as const) {
      expect(await seated(env, test)).toBeUndefined();
    }
    // On for players since Dec 5: a matchmade Squads lobby off a test server reads each person's record as they take their seat.
    expect(Object.values((await seated({}, false)) ?? {})).toHaveLength(1);
  });
});

describe("the Squads write: the rank in the reward's own batch", () => {
  async function world(people: (Omit<Person, "user" | "seat"> & { stored?: ModeRecord })[]) {
    const { sql, d1, user } = await setup();
    const out: Person[] = [];
    for (const p of people) {
      const id = await user(p.id);
      if (p.stored) await store(sql, id, p.stored);
      out.push({ id: p.id, squad: p.squad, user: id, seat: modeSeatOf(p.stored ?? settled(1500)) });
    }
    return { sql, d1, people: out };
  }

  it("a placement: the rank moves with the result (its rank points on it, the row named by this match); a retry never counts twice", async () => {
    const { sql, people } = await world([{ id: "ann", squad: 0, stored: settled(1500) }, { id: "bo", squad: 2, stored: settled(1500) }]);
    const [ann, bo] = people as [Person, Person];
    const rec = lobby(people, DONE, { phase: "results" });
    rec.rewardQueue = [reward(ann, 1, T0), reward(bo, 3, T0 - 5 * MIN)];
    expect(await writeRewardQueue(sql, rec, true, false, undefined, undefined, ON)).toEqual({ written: 2, refused: [], failure: null });
    const w = want("ann", settled(1500), rec, T0);
    expect(w.change.points).toBeGreaterThan(0);
    const r = (await row(sql, ann.user))!;
    expect(r).toMatchObject({ games: 21, wins: 3, ladder: settled(1500).ladder! + w.change.points!, last_at: T0, last_match: matchKey("SQUAD", T0) });
    expect(r.rating).toBeCloseTo(w.next.rating, 9);
    expect(await results(sql, ann.user)).toEqual([{ lobby: "SQUAD", placement: 1, rp: w.change.points, held: 0, played_at: T0 }]);
    // Behind it: bo's 3rd cost rank points, as worked out from his own row.
    expect((await results(sql, bo.user))[0]!.rp).toBe(want("bo", settled(1500), rec, T0 - 5 * MIN).change.points);
    expect((await results(sql, bo.user))[0]!.rp).toBeLessThan(0);
    // Again (a retry whose answer was lost): nothing more.
    const work = { entrants: squadsEntrantsOf(rec), leave: false, penalties: true, settled: true };
    await writeReward(sql, "SQUAD", rec.createdAt, reward(ann, 1, T0), T0 + MIN, true, false, false, { moves: [] }, work);
    await writeRank(sql, "SQUAD", rec.createdAt, reward(ann, 1, T0), T0 + MIN, work);
    expect(await row(sql, ann.user)).toEqual(r);
    expect(await results(sql, ann.user)).toHaveLength(1);
  });

  /** A database whose next read of a rank first lets another write land (another match of theirs ending at that moment). */
  function racing(sql: Sql, between: () => Promise<unknown>): Sql {
    let left = 1;
    return {
      ...sql,
      first: async (q, ...p) => {
        const got = await sql.first(q, ...p);
        if (left > 0 && q.includes("FROM users u LEFT JOIN ranked_1v1")) {
          left--;
          await between();
        }
        return got as never;
      },
    };
  }

  for (const order of ["the earlier lobby first", "the later lobby first"] as const) {
    it(`two of a player's lobbies ending close together both count, ${order}; last_at never moves back`, async () => {
      const { sql, people } = await world([{ id: "ann", squad: 0, stored: settled(1500) }, { id: "bo", squad: 2 }]);
      const ann = people[0]!;
      const entrants = squadsEntrantsOf(lobby(people, DONE));
      const write = (s: Sql, lobbyCode: string, at: number) =>
        recordModeResult(s, ann.user, "squads", { mode: "squads", online: true, placement: 1, players: 8, lobby: lobbyCode }, at, T0 - 60 * MIN, {
          rankOf: (fresh) => squadsRankOf("ann", fresh, entrants, at),
          leave: false,
          penalties: true,
          held: false,
        });
      const [early, late] = [{ code: "AAAAA", at: T0 }, { code: "BBBBB", at: T0 + MIN }];
      const [first, second] = order === "the earlier lobby first" ? [early, late] : [late, early];
      await write(racing(sql, () => write(sql, second.code, second.at)), first.code, first.at);
      const r = (await row(sql, ann.user))!;
      expect(r).toMatchObject({ games: 22, wins: 4, last_at: late.at, last_match: matchKey(first.code, first.at) });
      const rows = await results(sql, ann.user);
      expect(rows.map((x) => x.lobby).sort()).toEqual(["AAAAA", "BBBBB"]);
      expect(rows.every((x) => x.rp! > 0)).toBe(true);
      expect(r.ladder).toBe(settled(1500).ladder! + rows.reduce((t, x) => t + x.rp!, 0));
    });
  }

  it("teammates get the same result, each their own share: a regular and one back after weeks differ a little", async () => {
    const back = { ...settled(1500, 200), lastAt: T0 - 40 * 86_400_000 };
    const { sql, people } = await world([{ id: "ann", squad: 0, stored: settled(1500) }, { id: "cy", squad: 0, stored: back }, { id: "bo", squad: 2, stored: settled(1500) }]);
    const [ann, cy] = people as [Person, Person];
    const rec = lobby(people, DONE, { phase: "results" });
    rec.rewardQueue = [reward(ann, 1, T0), reward(cy, 1, T0)];
    await writeRewardQueue(sql, rec, true, false, undefined, undefined, ON);
    const [a, c] = [want("ann", settled(1500), rec, T0), want("cy", back, rec, T0)];
    expect((await results(sql, ann.user))[0]!.rp).toBe(a.change.points);
    expect((await results(sql, cy.user))[0]!.rp).toBe(c.change.points);
    expect(a.change.points).toBeGreaterThan(0);
    expect(c.change.points).not.toBe(a.change.points);
  });

  it("a squad of one with bots: measured against the other squads with a person in them only, its bots never counted", async () => {
    const { sql, people } = await world([{ id: "ann", squad: 0, stored: settled(1500) }, { id: "bo", squad: 4, stored: settled(1500) }]);
    const ann = people[0]!;
    const rec = lobby(people, DONE, { phase: "results" });
    rec.rewardQueue = [reward(ann, 1, T0)];
    await writeRewardQueue(sql, rec, true, false, undefined, undefined, ON);
    const w = want("ann", settled(1500), rec, T0);
    // (One other real squad: half a full field's step, MODE_RANKS.squads.fullField 2, as one other real player in 50 v 50.)
    expect(w.change.opponents).toBe(1);
    expect(MODE_RANKS.squads.fullField).toBe(2);
    expect((await results(sql, ann.user))[0]!.rp).toBe(w.change.points);
    // Counted: its row is ranked (the profile's "Ranked").
    expect(await sql.all("SELECT ranked FROM results WHERE user_id = ?", ann.user)).toEqual([{ ranked: 1 }]);
    // Nobody else real at all: the result alone (not ranked: "Casual"), no rank row, not a placement match.
    const { sql: sql2, people: alone } = await world([{ id: "solo", squad: 0 }]);
    const r2 = lobby(alone, DONE, { phase: "results" });
    r2.rewardQueue = [reward(alone[0]!, 1, T0)];
    await writeRewardQueue(sql2, r2, true, false, undefined, undefined, ON);
    expect(await row(sql2, alone[0]!.user)).toBeNull();
    expect(await results(sql2, alone[0]!.user)).toMatchObject([{ placement: 1, rp: null }]);
    expect(await sql2.all("SELECT ranked FROM results")).toEqual([{ ranked: 0 }]);
  });

  it("a leaver: the worst place the squad could still finish, LEAVES.leaveRp more and a mark (mode squads); the teammates keep the squad's", async () => {
    const { sql, people } = await world([{ id: "ann", squad: 0, stored: settled(1500) }, { id: "cy", squad: 0, stored: settled(1500) }, { id: "bo", squad: 2, stored: settled(1500) }]);
    const [ann, cy] = people as [Person, Person];
    // Ann left in round 1 (her squad then won it all): her result is 5th, as squads-lobby.ts leaveForGood recorded it.
    const rec = lobby(people, DONE, { phase: "results" });
    const h = rec.humans.find((x) => x.id === "ann")!;
    h.left = true;
    h.leftAs = { how: "resigned", result: { placement: 5, players: 8 } };
    rec.rewardQueue = [reward(ann, 5, T0 - 30 * MIN, { resigned: true }), reward(cy, 1, T0)];
    expect(await writeRewardQueue(sql, rec, true, false, undefined, undefined, ON)).toMatchObject({ written: 2, failure: null });
    const plain = want("ann", settled(1500), rec, T0 - 30 * MIN);
    expect(plain.change.points).toBeLessThan(0);
    expect((await results(sql, ann.user))[0]!.rp).toBe(plain.change.points! - LEAVES.leaveRp);
    expect((await row(sql, ann.user))!.ladder).toBe(settled(1500).ladder! + plain.change.points! - LEAVES.leaveRp);
    expect(await sql.all("SELECT match_id, mode, kind, rp FROM ranked_conduct WHERE user_id = ?", ann.user)).toEqual([{ match_id: matchKey("SQUAD", T0 - 30 * MIN), mode: "squads", kind: "leave", rp: LEAVES.leaveRp }]);
    // Cy keeps the squad's 1st.
    expect((await results(sql, cy.user))[0]).toMatchObject({ placement: 1, rp: want("cy", settled(1500), rec, T0).change.points });
    expect((await results(sql, cy.user))[0]!.rp).toBeGreaterThan(0);
    expect(await sql.all("SELECT 1 FROM ranked_conduct WHERE user_id = ?", cy.user)).toEqual([]);
    // A squad of friends with only bots against them: nobody to compare with, so no mark (#1252's review, F2: only counted matches clear
    // the window, so such leaves would mark and never clear).
    const { sql: sql2, people: friends } = await world([{ id: "ann", squad: 0, stored: settled(1500) }, { id: "cy", squad: 0, stored: settled(1500) }]);
    const r2 = lobby(friends, DONE, { phase: "results" });
    const h2 = r2.humans.find((x) => x.id === "ann")!;
    h2.left = true;
    h2.leftAs = { how: "resigned", result: { placement: 5, players: 8 } };
    r2.rewardQueue = [reward(friends[0]!, 5, T0 - 30 * MIN, { resigned: true }), reward(friends[1]!, 1, T0)];
    expect(await writeRewardQueue(sql2, r2, true, false, undefined, undefined, ON)).toMatchObject({ written: 2, failure: null });
    expect(await results(sql2, friends[0]!.user)).toMatchObject([{ placement: 5, rp: null }]);
    expect(await sql2.all("SELECT 1 FROM ranked_conduct")).toEqual([]);
  });

  it("only the rank waits: a round-1 loser's XP, coins and row go in at once, its rank once its place can be compared (#1116's S1)", async () => {
    const { sql, people } = await world([{ id: "ann", squad: 0, stored: settled(1500) }, { id: "bo", squad: 2, stored: settled(1500) }, { id: "di", squad: 6 }]);
    const [ann, , di] = people as [Person, Person, Person];
    const before = await row(sql, ann.user);
    // Ann's squad lost round 1's first match; Bo's is still playing its own (it may yet finish level with hers, or ahead).
    const rec = lobby(people, bracketAfter([1, null, null, 6]));
    expect(rec.placed[0]).toBe(5);
    rec.rewardQueue = [reward(ann, 5, T0), reward(di, 3, T0, { recorded: false, crates: 1 })];
    // (Di's squad went on (round 2): ahead whatever happens. A reward with no rank goes as ever.)
    expect(await writeRewardQueue(sql, rec, true, false, undefined, undefined, ON)).toEqual({ written: 2, refused: [], failure: null });
    // Ann's reward is in: her XP for the results screen at once (GET /api/xp's, asked within XP.asksMs), her row waiting for its rank.
    expect((await gameXpOf(sql, ann.user, "SQUAD", T0 + 1_000))!.after).toBeGreaterThan(0);
    expect(await gameRankOf(sql, ann.user, "SQUAD", T0 - MIN, T0 + 1_000)).toMatchObject({ mode: "squads", counted: false, rp: null, waiting: true });
    expect(await results(sql, ann.user)).toEqual([{ lobby: "SQUAD", placement: 5, rp: null, held: 0, played_at: T0 }]);
    expect(await sql.all("SELECT ranked, rank_wait FROM results WHERE user_id = ?", ann.user)).toEqual([{ ranked: 1, rank_wait: 1 }]);
    expect(await row(sql, ann.user)).toEqual(before);
    expect(rec.rewardQueue).toMatchObject([{ playerId: "ann", rankOnly: true }]);
    // Nothing moved: still waiting, written again as often as asked, nothing more.
    expect(await writeRewardQueue(sql, rec, true, false, undefined, undefined, ON)).toEqual({ written: 0, refused: [], failure: null });
    // Bo's squad wins its match: certainly ahead of hers now. Her rank, with the time it was decided, on her row; its wait over.
    rec.bracket = bracketAfter([1, 2, null, 6]);
    rec.placed = Object.fromEntries(placements(rec.bracket));
    expect(await writeRewardQueue(sql, rec, true, false, undefined, undefined, ON)).toEqual({ written: 1, refused: [], failure: null });
    expect(rec.rewardQueue).toEqual([]);
    const w = want("ann", settled(1500), rec, T0);
    expect(await results(sql, ann.user)).toMatchObject([{ placement: 5, played_at: T0, rp: w.change.points }]);
    expect(await sql.all("SELECT ranked, rank_wait FROM results WHERE user_id = ?", ann.user)).toEqual([{ ranked: 1, rank_wait: null }]);
    const after = (await row(sql, ann.user))!;
    expect(after).toMatchObject({ games: 21, last_at: T0, last_match: matchKey("SQUAD", T0) });
    // The results screen and the profile show it.
    const answer = (await gameRankOf(sql, ann.user, "SQUAD", T0 - MIN, T0 + 2 * MIN))!;
    expect(answer).toMatchObject({ counted: true, rp: w.change.points });
    expect(answer.waiting).toBeUndefined();
    expect((await publicProfile(sql, ann.user, T0 + 2 * MIN, undefined, { modeRanks: true }))!.recent[0]).toMatchObject({ ranked: true, rp: w.change.points });
    // Again (a retry whose answer was lost): nothing more.
    await writeRank(sql, "SQUAD", rec.createdAt, { ...reward(ann, 5, T0), rankOnly: true }, T0 + 3 * MIN, { entrants: squadsEntrantsOf(rec), leave: false, penalties: true, settled: true });
    expect(await row(sql, ann.user)).toEqual(after);
    // The same, Bo's squad losing it instead: level with hers (her expected result against it).
    const tie = lobby(people, bracketAfter([1, 3, null, 6]));
    expect(squadsEntrantsOf(tie).find((q) => q.id === "2")!.place).toBe(5);
    // A lobby over before its bracket was (everyone left: its results): each squad still in at the worst it could finish; nothing waits.
    const over = lobby(people, bracketAfter([1, null, null, 6]), { phase: "results", code: "SQUAE" });
    over.rewardQueue = [reward(ann, 5, T0 + MIN)];
    expect(await writeRewardQueue(sql, over, true, false, undefined, undefined, ON)).toMatchObject({ written: 1 });
    expect(over.rewardQueue).toEqual([]);
    expect((await results(sql, ann.user)).map((r) => r.lobby)).toEqual(["SQUAD", "SQUAE"]);
    expect(await sql.all("SELECT rank_wait FROM results WHERE user_id = ?", ann.user)).toEqual([{ rank_wait: null }, { rank_wait: null }]);
  });

  it("a rank that waits: written unranked if the ranks are paused meanwhile; held by fair play, labeled not ranked (#1116's S1, N2)", async () => {
    const { sql, people } = await world([{ id: "ann", squad: 0, stored: settled(1500) }, { id: "bo", squad: 2, stored: settled(1500) }]);
    const [ann, bo] = people as [Person, Person];
    const before = await row(sql, ann.user);
    const rec = lobby(people, bracketAfter([1, null, null, null]));
    rec.rewardQueue = [reward(ann, 5, T0)];
    await writeRewardQueue(sql, rec, true, false, undefined, undefined, ON);
    expect(rec.rewardQueue).toMatchObject([{ rankOnly: true }]);
    // PAUSE_MODE_RANKS meanwhile: no rank any more; the row stops waiting, not ranked.
    expect(await writeRewardQueue(sql, rec, true, false, undefined, undefined, { on: false, penalties: true })).toEqual({ written: 1, refused: [], failure: null });
    expect(rec.rewardQueue).toEqual([]);
    expect(await sql.all("SELECT rp, ranked, rank_wait FROM results WHERE user_id = ?", ann.user)).toEqual([{ rp: null, ranked: 0, rank_wait: null }]);
    expect(await row(sql, ann.user)).toEqual(before);
    // Bo, held by fair play once his rank comes to be written: unmoved, and his row not "Ranked" (nothing moved).
    await setCase(sql, bo.user, "review", "admin:test", "a test", T0);
    const boBefore = await row(sql, bo.user);
    rec.bracket = bracketAfter([1, 3, null, null]);
    rec.placed = Object.fromEntries(placements(rec.bracket));
    rec.rewardQueue = [reward(bo, 5, T0 + MIN)];
    rec.phase = "results";
    await writeRewardQueue(sql, rec, true, false, undefined, undefined, ON);
    expect(await row(sql, bo.user)).toEqual(boBefore);
    expect(await sql.all("SELECT rp, ranked, held, rank_wait FROM results WHERE user_id = ?", bo.user)).toEqual([{ rp: null, ranked: 0, held: 1, rank_wait: null }]);
  });

  it("a failed write marks the rewards it holds up, not a rank that waits anyway: its window starts when it fails itself (#1116's N3)", async () => {
    const { sql, people } = await world([{ id: "ann", squad: 0, stored: settled(1500) }, { id: "bo", squad: 2, stored: settled(1500) }, { id: "cy", squad: 4, stored: settled(1500) }]);
    const [ann, bo] = people as [Person, Person, Person];
    // Ann's rank waits (Cy's squad still plays round 1); then Bo's squad loses its match (his record wasn't read: no rank), and D1
    // fails as his reward goes in.
    const rec = lobby(people, bracketAfter([1, 3, null, null]));
    delete rec.modes!.bo;
    rec.rewardQueue = [{ ...reward(ann, 5, T0), rankOnly: true }, reward(bo, 5, T0 + MIN)];
    const fail = async () => {
      throw new Error("D1 is down");
    };
    const broken: Sql = { ...sql, run: fail, first: fail, all: fail, batch: fail };
    expect(String((await writeRewardQueue(broken, rec, true, false, undefined, undefined, ON)).failure)).toContain("D1 is down");
    expect(rec.rewardQueue[0]!.failedAt).toBeUndefined();
    expect(rec.rewardQueue[1]!.failedAt).toBeTypeOf("number");
  });

  it("a reward's XP and crates count on the day it was decided, not the day it was written (#1116's S1: the result's own time)", async () => {
    const { sql, people } = await world([{ id: "ann", squad: 0 }]);
    const ann = people[0]!;
    const midnight = Date.UTC(2026, 11, 2);
    await writeReward(sql, "SQUAD", midnight - 60 * MIN, reward(ann, 1, midnight - 5_000, { crates: 1 }), midnight + 15_000, true);
    // (Its XP, play coins and crate: the game's own. The Welcome Crate, given as it's written, is the write's.)
    const ops = await sql.all<{ reason: string; created_at: number }>(
      "SELECT DISTINCT reason, created_at FROM ledger WHERE reason <> 'welcome' AND account IN (SELECT account FROM ledger_accounts WHERE user_id = ?)",
      ann.user,
    );
    expect(ops.map((o) => o.reason).sort()).toEqual(["play", "play-bonus", "reward", "xp", "xp-win"]);
    expect(ops.every((o) => o.created_at === midnight - 5_000)).toBe(true);
  });

  it("not counted: ranks off, a test lobby, a test control used, a seat whose record wasn't read, a squad on its own devices' word, fair play's hold", async () => {
    const { sql, people } = await world([{ id: "ann", squad: 0, stored: settled(1500) }, { id: "bo", squad: 2, stored: settled(1500) }]);
    const [ann, bo] = people as [Person, Person];
    const plain = async (rec: SquadsRecord, ranks = ON, p: Person = ann) => {
      rec.rewardQueue = [reward(p, p === ann ? 1 : 3, T0)];
      await writeRewardQueue(sql, rec, true, false, undefined, undefined, ranks);
      const out = { row: await row(sql, p.user), results: await results(sql, p.user), ranked: await sql.all("SELECT ranked FROM results WHERE user_id = ?", p.user) };
      await sql.run("DELETE FROM results");
      return out;
    };
    const before = await row(sql, ann.user);
    for (const [rec, ranks] of [
      [lobby(people, DONE, { phase: "results" }), { on: false, penalties: true }],
      [lobby(people, DONE, { phase: "results", test: { start: 0 } }), ON],
      [lobby(people, DONE, { phase: "results", testUsed: true }), ON],
      [lobby(people, DONE, { phase: "results", modes: {} }), ON],
    ] as const) {
      const out = await plain(rec, ranks);
      expect(out.row).toEqual(before);
      expect(out.results).toMatchObject([{ placement: 1, rp: null }]);
      expect(out.ranked).toEqual([{ ranked: 0 }]);
    }
    // Bo's squad on its own devices' word: his rank doesn't move, and Ann has nobody to compare with.
    const lone = lobby(people, DONE, { phase: "results", unvouched: { 2: "one" } });
    const boBefore = await row(sql, bo.user);
    expect(await plain(lone, ON, bo)).toMatchObject({ row: boBefore, results: [{ rp: null }] });
    expect((await plain(lone)).results).toMatchObject([{ rp: null }]);
    expect(await row(sql, ann.user)).toEqual(before);
    // Held by fair play: the result (held), the rank unmoved.
    await setCase(sql, ann.user, "review", "admin:test", "a test", T0);
    const held = await plain(lobby(people, DONE, { phase: "results" }));
    expect(held.row).toEqual(before);
    expect(held.results).toMatchObject([{ rp: null, held: 1 }]);
    // (And its row isn't "Ranked": nothing moved. #1116's N2.)
    expect(held.ranked).toEqual([{ ranked: 0 }]);
  });

  it("not counted: a squad whose only person left during the votes played as bots; one who left early from a squad with someone still counts (#1116's S3)", async () => {
    const { sql, people } = await world([
      { id: "ann", squad: 0, stored: settled(1500) },
      { id: "cy", squad: 4, stored: settled(1500) },
      { id: "dee", squad: 6, stored: settled(1500) },
      { id: "eve", squad: 6, stored: settled(1500) },
    ]);
    const ann = people[0]!;
    const rec = lobby(people, DONE, { phase: "results" });
    for (const id of ["cy", "dee"]) Object.assign(rec.humans.find((h) => h.id === id)!, { left: true, leftAs: { how: "early", result: null } });
    const entrants = squadsEntrantsOf(rec);
    expect(entrants.find((q) => q.id === "4")!.people).toEqual([]);
    expect(entrants.find((q) => q.id === "6")!.people.map((p) => p.id)).toEqual(["dee", "eve"]);
    // Ann is measured against Dee and Eve's squad alone, never Cy's four bots.
    rec.rewardQueue = [reward(ann, 1, T0)];
    await writeRewardQueue(sql, rec, true, false, undefined, undefined, ON);
    const w = want("ann", settled(1500), rec, T0);
    expect(w.change.opponents).toBe(1);
    expect((await results(sql, ann.user))[0]!.rp).toBe(w.change.points);
    // Everyone else real left during the votes: nobody to compare with.
    for (const id of ["eve"]) Object.assign(rec.humans.find((h) => h.id === id)!, { left: true, leftAs: { how: "early", result: null } });
    expect(squadsEntrantsOf(rec).filter((q) => q.id !== "0").every((q) => q.people.length === 0)).toBe(true);
  });
});

describe("#1111's review, N1: a rank write never loses its key", () => {
  it("recordResult refuses a rank part it can't key (a lobby code that fails its test): nothing written", async () => {
    const { sql, user } = await setup();
    const ann = await user("Ann");
    const r = { mode: "squads" as const, online: true, placement: 1, players: 8, lobby: "bad!1" };
    await expect(recordResult(sql, ann, r, T0, { since: T0 - MIN }, { pre: [], rp: 5 })).rejects.toThrow(/rank part/);
    expect(await results(sql, ann)).toEqual([]);
  });

  it("the rank write sends such a code to one plain write: the result once, unranked, no row of its rank", async () => {
    const { sql, user } = await setup();
    const ann = await user("Ann");
    await store(sql, ann, settled(1500));
    const done = await recordModeResult(sql, ann, "squads", { mode: "squads", online: true, placement: 1, players: 8, lobby: "sq-ad" }, T0, T0 - MIN, {
      rankOf: () => {
        throw new Error("never worked out");
      },
      leave: false,
      penalties: true,
      held: false,
    });
    expect(done).toBeNull();
    expect(await sql.all("SELECT placement, rp FROM results WHERE user_id = ?", ann)).toEqual([{ placement: 1, rp: null }]);
    expect((await row(sql, ann))!.games).toBe(20);
  });

  it("every lobby code (codes.ts: 50 v 50's and Squads' alike) passes the same test", () => {
    for (let i = 0; i < 2_000; i++) expect(LOBBY_CODE.test(randomCode())).toBe(true);
  });
});

describe("what's shown: the ladder, the profile, the results screen, the account's data", () => {
  it("GET /api/ladder?mode=squads: only while Squads' rank is recorded; its own placed players, never 50 v 50's", async () => {
    const { sql, d1, user } = await setup();
    const ids = [await user("Hi"), await user("Lo")];
    await store(sql, ids[0]!, settled(1900));
    await store(sql, ids[1]!, settled(1400));
    await store(sql, await user("Crowd"), settled(2200), "crowd");
    const ask = async (env: object) => handleLadder(new Request("https://x/api/ladder?mode=squads"), { DB: d1, ...env } as never, T0);
    expect((await withLive("squads", false, () => ask({})))!.status).toBe(404);
    expect((await ask({}))!.status).toBe(200);
    expect((await ask({ ...TEST, PAUSE_MODE_RANKS: "1" }))!.status).toBe(404);
    const a = (await (await ask(TEST))!.json()) as { mode: string; total: number; rows: { uid: string; place: number; games: number; wins: number }[] };
    expect(a.mode).toBe("squads");
    expect(a.total).toBe(2);
    expect(a.rows.map((r) => [r.uid, r.place, r.games, r.wins])).toEqual([
      [ids[0], 1, 20, 2],
      [ids[1], 2, 20, 2],
    ]);
  });

  it("the profile's Squads entry and its rows' rank points, each mode only while its own rank is recorded; the results screen's answer", async () => {
    const { sql, user } = await setup();
    const ann = await user("Ann");
    await store(sql, ann, settled(1500));
    const p: Person = { id: "ann", squad: 0, user: ann, seat: modeSeatOf(settled(1500)) };
    const rec = lobby([p, { id: "bo", squad: 2, user: await user("Bo"), seat: modeSeatOf(settled(1500)) }], DONE, { phase: "results" });
    rec.rewardQueue = [reward(p, 1, T0)];
    await writeRewardQueue(sql, rec, true, false, undefined, undefined, ON);
    const rp = (await results(sql, ann))[0]!.rp!;
    const both = (await publicProfile(sql, ann, T0, undefined, { modeRanks: true }))!;
    expect(both.squadsRank).toMatchObject({ games: 21, wins: 3 });
    expect(both.recent[0]!.rp).toBe(rp);
    const crowdOnly = (await publicProfile(sql, ann, T0, undefined, { modeRanks: { crowd: true, squads: false } }))!;
    expect(crowdOnly.squadsRank).toBeNull();
    expect(crowdOnly.crowdRank).not.toBeNull();
    expect(crowdOnly.recent[0]!.rp).toBeNull();
    const answer = (await gameRankOf(sql, ann, "SQUAD", T0 - MIN, T0))!;
    expect(answer).toMatchObject({ mode: "squads", counted: true, rp });
    expect(answer.rank.ladder).toBe(settled(1500).ladder! + rp);
    expect(await gameRankOf(sql, ann, "SQUAD", T0 - MIN, T0, (m) => m === "crowd")).toBeNull();
  });

  it("the account's data: the Squads rank and its mark in the download, gone on deleting, a guest's moved to an account without one", async () => {
    const { sql, user } = await setup();
    const ann = await user("Ann");
    await store(sql, ann, settled(1500));
    const p: Person = { id: "ann", squad: 0, user: ann, seat: modeSeatOf(settled(1500)) };
    const rec = lobby([p, { id: "bo", squad: 2, user: await user("Bo"), seat: modeSeatOf(settled(1500)) }], DONE, { phase: "results" });
    rec.humans[0]!.leftAs = { how: "resigned", result: { placement: 5, players: 8 } };
    rec.rewardQueue = [reward(p, 5, T0, { resigned: true })];
    await writeRewardQueue(sql, rec, true, false, undefined, undefined, ON);
    const u = (await sql.first("SELECT * FROM users WHERE id = ?", ann)) as never;
    const d = (await accountDownload(sql, u, T0)) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(d.modeRanks.ranks).toMatchObject([{ mode: "squads", games: 21, last_match: matchKey("SQUAD", T0) }]);
    expect(d.ranked1v1.leaves).toMatchObject([{ game: matchKey("SQUAD", T0), mode: "squads", kind: "leave" }]);
    await deleteAccount(sql, u, T0);
    expect(await sql.first("SELECT 1 FROM ranked_modes WHERE user_id = ?", ann)).toBeNull();
    expect(await sql.first("SELECT 1 FROM ranked_conduct WHERE user_id = ?", ann)).toBeNull();
    // A guest's Squads rank, beside an account's 50 v 50 one: the account takes it.
    const guest = await createGuest(sql, T0, "Gus");
    await store(sql, guest.user.id, settled(1600));
    const owner = await signInWithIdentity(sql, (await createGuest(sql, T0, "Own")).user, "email", "own@example.com", {}, T0);
    await store(sql, owner.id, settled(1800), "crowd");
    await signInWithIdentity(sql, guest.user, "email", "own@example.com", {}, T0 + MIN);
    expect(await sql.all("SELECT user_id, mode FROM ranked_modes WHERE user_id IN (?, ?) ORDER BY mode", owner.id, guest.user.id)).toEqual([
      { user_id: owner.id, mode: "crowd" },
      { user_id: owner.id, mode: "squads" },
    ]);
  });
});
