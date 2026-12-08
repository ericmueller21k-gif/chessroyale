import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOBBY_LIFE, MATCH_SAVE, RAID_SETTINGS, SQUADS_LOBBY, battleCounts, mulberry32 } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import type { SquadsRecord, SquadsReward } from "../src/squads-lobby.ts";
import { ledgerAccount, ledgerMismatches } from "../src/ledger.ts";
import { memoryDb } from "./memory-db.ts";
import { opsStats } from "../src/ops.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { Lobby } from "../src/lobby-do.ts";
import { SquadsLobby } from "../src/squads-do.ts";

/**
 * The ledger's part II in the match rooms (lobby-do.ts, squads-do.ts) on a fake runtime with D1: a room that stops between writing to
 * D1 and storing that it did writes again when it wakes, and the ledger's keys make that pay once; a Squads reward that fails to write
 * stays in the record and is written on the next alarm, once.
 */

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

/** A Durable Object's storage, alarm and sockets; `failPut` makes a store throw (the object stops there). */
function runtime() {
  const store = new Map<string, unknown>();
  const sockets: FakeSocket[] = [];
  const pending: Promise<unknown>[] = [];
  let alarm: number | null = null;
  let loading: Promise<unknown> = Promise.resolve();
  const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const rt = {
    store,
    sockets,
    failPut: () => false,
    get alarm() {
      return alarm;
    },
    /** What the object handed to waitUntil, finished. */
    settle: async () => {
      while (pending.length) await pending.shift()!.catch(() => undefined);
    },
    ctx: {
      storage: {
        get: async (k: string | string[]) => (Array.isArray(k) ? new Map(k.filter((x) => store.has(x)).map((x) => [x, clone(store.get(x))])) : clone(store.get(k))),
        list: async () => new Map(),
        put: async (k: string | Record<string, unknown>, v?: unknown) => {
          if (rt.failPut()) throw new Error("the object stopped here");
          for (const [key, val] of Object.entries(typeof k === "string" ? { [k]: v } : k)) store.set(key, clone(val));
        },
        getAlarm: async () => alarm,
        setAlarm: async (t: number) => void (alarm = t),
        deleteAlarm: async () => void (alarm = null),
        deleteAll: async () => store.clear(),
      },
      getWebSockets: () => sockets,
      acceptWebSocket: (ws: FakeSocket) => void sockets.push(ws),
      waitUntil: (p: Promise<unknown>) => void pending.push(p),
      blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
    },
    /** The object, (re)started from what's stored. */
    make: async <T>(Cls: new (ctx: DurableObjectState, env: never) => T, env: object): Promise<T> => {
      const o = new Cls(rt.ctx as unknown as DurableObjectState, env as never);
      await loading;
      return o;
    },
  };
  return rt;
}

/** D1 that can be down (every statement fails), over the in-memory database. */
function flakyD1(d1: D1Database) {
  const state = { down: false };
  const fail = async () => {
    throw new Error("D1 is down");
  };
  type Prepared = ReturnType<D1Database["prepare"]>;
  const wrap = (s: Prepared): Prepared =>
    ({
      bind: (...p: unknown[]) => wrap(s.bind(...p)),
      run: () => (state.down ? fail() : s.run()),
      first: () => (state.down ? fail() : s.first()),
      all: () => (state.down ? fail() : s.all()),
      // (A batch runs each statement as it is: the batch itself is what fails.)
      inner: s,
    }) as unknown as Prepared;
  const db = {
    prepare: (q: string) => wrap(d1.prepare(q)),
    batch: (list: { inner: Prepared }[]) => (state.down ? fail() : d1.batch(list.map((s) => s.inner))),
  } as unknown as D1Database;
  return { db, state };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(1_800_000_000_000);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const signedIn = async (sql: Sql, name: string) =>
  signInWithIdentity(sql, (await createGuest(sql, Date.now(), name)).user, "email", `${name.toLowerCase()}@example.com`, {}, Date.now());

describe("an online boss battle's token drop (lobby-do.ts: drop:<code>:<match start>:<ledger id>)", () => {
  it("a room that stops after writing the drop and before storing that it did drops nothing more when it plays on; the same code's next match drops again", async () => {
    const { sql, d1, db } = memoryDb();
    await ensureSchema(sql);
    const ann = await signedIn(sql, "Ann");
    // (Bo is in it when its first move is picked, then resigns, so the raid isn't one person's: a raid nobody else joins drops no token
    // since Dec 3 (SOLO_PAY), and one whose second account left before move 1 is still one person's (the review of #1204, S1).)
    const bo = await signedIn(sql, "Bo");
    const me = (await ledgerAccount(sql, ann.id))!;
    // Every roll a lucky one (the window takes up to BOSS_TOKENS.cap drops), so a second drop with a fresh key would go in.
    const real = crypto.getRandomValues.bind(crypto);
    vi.spyOn(crypto, "getRandomValues").mockImplementation(<T extends ArrayBufferView | null>(a: T): T => {
      if (a instanceof Uint32Array && a.length === 1) return ((a[0] = 0), a) as T;
      return real(a as never) as T;
    });
    // The game pinned: the room draws from Math.random for the boss's moves (no engine here) and the moves played when nobody picks.
    // Ann picks nothing, so a battle counts by its length alone (BOSS_TOKENS.minutes). Unpinned, about one raid in 1,000 ended in under
    // 5 minutes and rightly dropped nothing, and the test failed (Dec 8, on #1332). This seed's two raids run 46 and 52 minutes. If a
    // change makes one of them short, the test fails at `stopped` (the first) or `counted` (the second): pick another seed.
    vi.spyOn(Math, "random").mockImplementation(mulberry32(1));
    const rt = runtime();
    const tokens = () => (db.prepare("SELECT COALESCE(SUM(n), 0) AS n FROM boss_tokens WHERE user_id = ?").get(ann.id) as { n: number }).n;
    const drops = () => (db.prepare("SELECT COUNT(*) AS n FROM boss_token_drops WHERE user_id = ?").get(ann.id) as { n: number }).n;
    const phase = () => (rt.store.get("lobby") as LobbyRecord | undefined)?.phase;
    /** The match just ended counted as a boss battle for Ann (core battleCounts: her own moves, and its length by the room's clock). */
    const counted = () => {
      const r = rt.store.get("lobby") as LobbyRecord;
      const id = Object.keys(r.accounts ?? {}).find((p) => r.accounts![p] === ann.id)!;
      return battleCounts({ moves: r.picked?.[id] ?? 0, ms: r.endedAt! - r.startedAt! });
    };
    /**
     * A private raid with Ann in it (Bo resigns once its first move is being picked), played out by its alarms (Ann picks nothing: the
     * boss battle runs its clock).
     */
    const raid = async () => {
      let lobby = await rt.make(Lobby, { DB: d1 });
      expect(await lobby.create("RAIDS", { ...RAID_SETTINGS } as LobbyRecord["overrides"])).toBe(true);
      const ws = new FakeSocket();
      ws.serializeAttachment({ userId: ann.id, guest: false, banned: false });
      const ws2 = new FakeSocket();
      ws2.serializeAttachment({ userId: bo.id, guest: false, banned: false });
      rt.sockets.splice(0, rt.sockets.length, ws, ws2);
      await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", name: "Ann", device: "computer" }));
      await lobby.webSocketMessage(ws2 as unknown as WebSocket, JSON.stringify({ t: "hello", name: "Bo", device: "computer" }));
      await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "start" }));
      const ring = async (until: () => boolean) => {
        for (let i = 0; i < 5_000 && !until() && rt.alarm !== null; i++) {
          vi.setSystemTime(Math.max(Date.now(), rt.alarm));
          await lobby.alarm().catch(() => undefined);
          // (Results are written in the background since the review of #610, m2.)
          await rt.settle();
        }
      };
      await ring(() => !!(rt.store.get("lobby") as LobbyRecord | undefined)?.round);
      await lobby.webSocketMessage(ws2 as unknown as WebSocket, JSON.stringify({ t: "resign" }));
      // (After move 1 began: his leave isn't `early`, so he counts as a second person.)
      expect((rt.store.get("lobby") as LobbyRecord).left?.map((l) => l.how)).toEqual(["resigned"]);
      return { restart: async () => void (lobby = await rt.make(Lobby, { DB: d1 })), ring };
    };
    const first = await raid();
    // The room stops right after its D1 writes (the drop is in), before it stores the record that says so.
    let stopped = false;
    rt.failPut = () => !stopped && drops() > 0 && (stopped = true);
    await first.ring(() => stopped);
    expect(stopped).toBe(true);
    // (Since Nov 10 the match's end is stored first, with Ann's result waiting in it: the stop came after writing it, before storing
    // that it's written.)
    expect(phase()).toBe("results");
    expect((rt.store.get("lobby") as LobbyRecord).saveQueue).toHaveLength(1);
    expect(tokens()).toBe(1);
    // Restarted from what it stored: it writes the waiting result again.
    rt.failPut = () => false;
    await first.restart();
    await first.ring(() => phase() === "results" && !(rt.store.get("lobby") as LobbyRecord).saveQueue?.length);
    expect((rt.store.get("lobby") as LobbyRecord).saveQueue).toEqual([]);
    expect((rt.store.get("lobby") as LobbyRecord).resultsSaved).toBe(true);
    const start = (rt.store.get("lobby") as LobbyRecord).startedAt!;
    expect(tokens()).toBe(1);
    expect(drops()).toBe(1);
    expect(db.prepare("SELECT op_id, asset_kind, delta FROM ledger WHERE op_id LIKE 'drop:%' AND account = ?").all(me.account)).toEqual([{ op_id: `drop:RAIDS:${start}:${me.account}`, asset_kind: "token", delta: 1 }]);
    // The room closes (its code free), and a new match under the same code: its own key, its own drop.
    await first.ring(() => rt.store.size === 0);
    expect(rt.store.size).toBe(0);
    vi.setSystemTime(Date.now() + 60_000);
    const second = await raid();
    await second.ring(() => phase() === "results");
    expect(counted()).toBe(true);
    expect(tokens()).toBe(2);
    expect(db.prepare("SELECT COUNT(DISTINCT op_id) AS n FROM ledger WHERE op_id LIKE 'drop:RAIDS:%' AND account = ?").get(me.account)).toEqual({ n: 2 });
    expect(await ledgerMismatches(sql, ann.id)).toEqual([]);
  }, 120_000);
});

describe("a match's end waits for D1 (lobby-do.ts: the results in the record until written; the outside review of Nov 10, finding 9)", () => {
  it("D1 down at the end: the result stays in the record, retried every MATCH_SAVE.retrySeconds; the lobby stays past its closing time, then writes it once and closes", async () => {
    const { sql, d1, db } = memoryDb();
    await ensureSchema(sql);
    const D1 = flakyD1(d1);
    const ann = await signedIn(sql, "Ann");
    const rt = runtime();
    const env = { DB: D1.db };
    const lobby = await rt.make(Lobby, env);
    expect(await lobby.create("RAIDS", { ...RAID_SETTINGS } as LobbyRecord["overrides"])).toBe(true);
    const ws = new FakeSocket();
    ws.serializeAttachment({ userId: ann.id, guest: false, banned: false });
    rt.sockets.splice(0, rt.sockets.length, ws);
    await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", name: "Ann", device: "computer" }));
    await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "start" }));
    const record = () => rt.store.get("lobby") as LobbyRecord;
    const results = () => (db.prepare("SELECT COUNT(*) AS n FROM results WHERE user_id = ?").get(ann.id) as { n: number }).n;
    const ring = async (until: () => boolean, most = 5_000) => {
      for (let i = 0; i < most && !until() && rt.alarm !== null; i++) {
        vi.setSystemTime(Math.max(Date.now(), rt.alarm));
        await lobby.alarm().catch(() => undefined);
        await rt.settle();
      }
    };
    // Played out by its alarms (Ann picks nothing: the boss battle runs its clock); D1 goes down as it ends.
    await ring(() => record().phase === "boss" || record().phase === "results");
    D1.state.down = true;
    await ring(() => record().phase === "results");
    expect(record().resultsSaved).toBe(true);
    expect(record().saveQueue).toHaveLength(1);
    expect(record().saveQueue![0]!.failedAt).toBeLessThanOrEqual(Date.now());
    expect(rt.alarm).toBeLessThanOrEqual(Date.now() + MATCH_SAVE.retrySeconds * 1000);
    // Past its closing time: it stays (its code held), trying again.
    const closesAt = record().endedAt! + LOBBY_LIFE.lobbyResultsKeepMinutes * 60_000;
    await ring(() => Date.now() > closesAt + 5 * 60_000, 50);
    expect(Date.now()).toBeGreaterThan(closesAt);
    expect(rt.store.size).toBeGreaterThan(0);
    expect(record().saveQueue).toHaveLength(1);
    expect(await lobby.create("RAIDS", { ...RAID_SETTINGS } as LobbyRecord["overrides"])).toBe(false);
    // D1 back: written once, then it closes.
    D1.state.down = false;
    await ring(() => rt.store.size === 0, 10);
    expect(rt.store.size).toBe(0);
    expect(results()).toBe(1);
  }, 120_000);

  it("D1 down for MATCH_SAVE.retryHours past the closing time: the lobby closes anyway, and the ops page hears what it couldn't write", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    const D1 = flakyD1(d1);
    const ann = await signedIn(sql, "Ann");
    const rt = runtime();
    const lobby = await rt.make(Lobby, { DB: D1.db });
    await lobby.create("RAIDS", { ...RAID_SETTINGS } as LobbyRecord["overrides"]);
    const ws = new FakeSocket();
    ws.serializeAttachment({ userId: ann.id, guest: false, banned: false });
    rt.sockets.splice(0, rt.sockets.length, ws);
    await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", name: "Ann", device: "computer" }));
    await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "start" }));
    const record = () => rt.store.get("lobby") as LobbyRecord;
    for (let i = 0; i < 5_000 && record().phase !== "results" && rt.alarm !== null; i++) {
      // (D1 goes down as the boss battle begins.)
      if (record().phase === "boss") D1.state.down = true;
      vi.setSystemTime(Math.max(Date.now(), rt.alarm));
      await lobby.alarm().catch(() => undefined);
    }
    expect(D1.state.down).toBe(true);
    expect(record().saveQueue).toHaveLength(1);
    const lost = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.setSystemTime(record().endedAt! + LOBBY_LIFE.lobbyResultsKeepMinutes * 60_000 + MATCH_SAVE.retryHours * 3_600_000 + 1000);
    await lobby.alarm();
    expect(rt.store.size).toBe(0);
    expect(opsStats().calls["lobby.resultsLost"]).toBeGreaterThanOrEqual(1);
    lost.mockRestore();
  }, 120_000);
});

describe("Squads rewards, at least once (squads-do.ts: squads:<code>:<created>:<ledger id>)", () => {
  it("a failed write keeps the reward in the record and the next alarm writes it once; written again after a lost store, it pays nothing more; a lobby closes only once its rewards are written", async () => {
    const { sql, d1, db } = memoryDb();
    await ensureSchema(sql);
    const D1 = flakyD1(d1);
    const ann = await signedIn(sql, "Ann");
    const bob = await signedIn(sql, "Bob");
    const rt = runtime();
    const env = { DB: D1.db };
    let lobby = await rt.make(SquadsLobby, env);
    await lobby.create("SQUAD", { fillAt: Date.now() + 60_000 });
    const record = () => rt.store.get("lobby") as SquadsRecord;
    const created = record().createdAt;
    /** A reward the bracket queued (as placeNew does), in the stored record; the room restarts from it. */
    const queue = async (r: SquadsReward) => {
      record().rewardQueue.push(r);
      lobby = await rt.make(SquadsLobby, env);
    };
    const wake = async () => {
      vi.setSystemTime(Math.max(Date.now(), rt.alarm ?? Date.now()));
      await lobby.alarm();
      await rt.settle();
    };
    // (A placement's crates are Winter Crates since Nov 9: series_crates.)
    // (Coins since Nov 25: the lobby's play coins and its placement's bonus, paid with its XP: PLAY_COINS; the reward is its crates.)
    const wallet = (id: string) => db.prepare("SELECT COALESCE((SELECT coins FROM wallets WHERE user_id = ?1), 0) AS coins, (SELECT COALESCE(SUM(n), 0) FROM series_crates WHERE user_id = ?1) AS crates").get(id);
    const results = (id: string) => (db.prepare("SELECT COUNT(*) AS n FROM results WHERE user_id = ? AND mode = 'squads'").get(id) as { n: number }).n;
    // (14 minutes and 14 moves (short of the daily reward's crate): 25 play coins and 1st place's 40. Its old `coins` field (a reward
    // queued before Nov 25) is never paid.)
    const annWon: SquadsReward = { playerId: "p1", userId: ann.id, squadId: 0, placement: 1, coins: 100, crates: 1, recorded: true, moves: 14, playMs: 14 * 60_000 };

    // D1 down: the write fails; the reward stays stored, and a wake is due within rewardRetrySeconds.
    await queue(annWon);
    D1.state.down = true;
    await wake();
    expect(record().rewardQueue).toEqual([annWon]);
    expect(rt.alarm).toBeLessThanOrEqual(Date.now() + SQUADS_LOBBY.rewardRetrySeconds * 1000);
    expect(wallet(ann.id)).toEqual({ coins: 0, crates: 0 });
    // D1 back: the next alarm writes it, and only then it leaves the record.
    D1.state.down = false;
    await wake();
    expect(record().rewardQueue).toEqual([]);
    expect(wallet(ann.id)).toEqual({ coins: 65, crates: 1 });
    expect(results(ann.id)).toBe(1);
    const acct = (await ledgerAccount(sql, ann.id))!.account;
    expect(db.prepare("SELECT op_id, leg, asset_kind, delta FROM ledger WHERE reason = 'reward' ORDER BY leg").all()).toEqual([
      { op_id: `squads:SQUAD:${created}:${acct}`, leg: 0, asset_kind: "series_crate", delta: 1 },
    ]);
    expect(db.prepare("SELECT op_id, delta FROM ledger WHERE reason IN ('play', 'play-bonus') ORDER BY op_id").all()).toEqual([
      { op_id: `coins:squads:SQUAD:${created}:${acct}`, delta: 25 },
      { op_id: `coinsbonus:squads:SQUAD:${created}:${acct}`, delta: 40 },
    ]);
    // The room wrote it and stopped before storing that it had: it's written again on waking, and nothing changes.
    await queue(annWon);
    await wake();
    expect(record().rewardQueue).toEqual([]);
    expect(wallet(ann.id)).toEqual({ coins: 65, crates: 1 });
    expect(results(ann.id)).toBe(1);
    expect(db.prepare("SELECT COUNT(*) AS n FROM ledger WHERE reason IN ('reward', 'play', 'play-bonus')").get()).toEqual({ n: 3 });

    // The lobby's time to close comes while D1 is down with Bob's reward waiting: it stays (its code held) and tries again.
    await queue({ playerId: "p2", userId: bob.id, squadId: 1, placement: 2, coins: 60, crates: 1, recorded: true });
    D1.state.down = true;
    vi.setSystemTime(record().activeAt + LOBBY_LIFE.lobbyIdleMinutes * 60_000);
    expect(await lobby.status()).toEqual({ phase: "waiting" });
    await rt.settle();
    expect(record().rewardQueue).toHaveLength(1);
    expect(await lobby.create("SQUAD", { fillAt: null })).toBe(false);
    // D1 back: written, then it closes.
    D1.state.down = false;
    await wake();
    expect(rt.store.size).toBe(0);
    expect(wallet(bob.id)).toEqual({ coins: 0, crates: 1 });
    expect(results(bob.id)).toBe(1);
    for (const u of [ann, bob]) expect(await ledgerMismatches(sql, u.id)).toEqual([]);
  });

  it("D1 down for rewardRetryHours past the closing time: the lobby closes anyway, and says what it couldn't write", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    const D1 = flakyD1(d1);
    const ann = await signedIn(sql, "Ann");
    const rt = runtime();
    const env = { DB: D1.db };
    await (await rt.make(SquadsLobby, env)).create("SQUAD", { fillAt: Date.now() + 60_000 });
    (rt.store.get("lobby") as SquadsRecord).rewardQueue.push({ playerId: "p1", userId: ann.id, squadId: 0, placement: 3, coins: 40, crates: 0, recorded: true });
    const lobby = await rt.make(SquadsLobby, env);
    D1.state.down = true;
    const said = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const closeAt = (rt.store.get("lobby") as SquadsRecord).activeAt + LOBBY_LIFE.lobbyIdleMinutes * 60_000;
    vi.setSystemTime(closeAt + SQUADS_LOBBY.rewardRetryHours * 3_600_000 - 1);
    expect(await lobby.status()).toEqual({ phase: "waiting" });
    vi.setSystemTime(closeAt + SQUADS_LOBBY.rewardRetryHours * 3_600_000);
    expect(await lobby.status()).toBeNull();
    expect(rt.store.size).toBe(0);
    expect(said.mock.calls.flat().join(" ")).toMatch(/SQUAD: closing with 1 rewards never written/);
  });
});
