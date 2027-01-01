import { describe, expect, it, vi } from "vitest";
import { CROWD_CUTS, CROWD_SHARED_DEVICE, MATCH_SAVE, MODE_RANKS_LIVE, RANKED_1V1, newModeRecord } from "@chessroyale/core";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { createGuest, ensureSchema, getUser, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { setCase } from "../src/fairplay.ts";
import { crowdEntrantsOf, newLobbyRecord, type LobbyRecord, type PendingResult } from "../src/lobby.ts";
import { modeSeatOf } from "../src/mode-ranks.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { Lobby, writeResult, type SaveContext } from "../src/lobby-do.ts";

/**
 * The 50 v 50 rank in the lobby's Durable Object (mode ranks PR 3): each person's record read as they take a seat in a public 50 v 50
 * while the ranks are recorded (once, never from the app), and each result written with its rank (lobby-do.ts writeResult →
 * mode-ranks.ts recordCrowdResult), or without one where it doesn't count.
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

async function account(sql: Sql, name: string, rating: number | null): Promise<string> {
  const now = Date.now();
  const guest = await createGuest(sql, now, name);
  const id = (await signInWithIdentity(sql, guest.user, "email", `${name.toLowerCase()}@example.com`, {}, now)).id;
  if (rating !== null) await sql.run("UPDATE users SET rating = ? WHERE id = ?", rating, id);
  return id;
}

/** A lobby's Durable Object on a fake runtime with D1 and `env`, made as `kind`: matchmade (public) or private. */
async function lobbyOf(env: Record<string, string>, kind: "public" | "private" = "public") {
  const store = new Map<string, unknown>();
  const sockets: FakeSocket[] = [];
  let loading: Promise<unknown> = Promise.resolve();
  const ctx = {
    storage: {
      get: async (k: string) => store.get(k),
      list: async () => new Map(),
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
  const lobby = new Lobby(ctx as unknown as DurableObjectState, { DB: d1, ...env } as never);
  await loading;
  await lobby.create("CRWDS", { mode: "crowd" } as LobbyRecord["overrides"], kind === "public" ? { fillAt: Date.now() + 600_000 } : undefined);
  const record = () => store.get("lobby") as LobbyRecord;
  const hello = async (name: string, userId: string, token?: string) => {
    const ws = new FakeSocket();
    ws.serializeAttachment({ userId, guest: false, banned: false });
    sockets.push(ws);
    await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", name, device: "phone", ...(token ? { token } : {}) }));
    return ws;
  };
  return { sql, hello, record };
}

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

const seatOf = (rec: LobbyRecord, userId: string) => {
  const pid = Object.entries(rec.accounts ?? {}).find(([, u]) => u === userId)?.[0];
  return pid ? rec.modes?.[pid] : undefined;
};

describe("the join's read", () => {
  it("a public 50 v 50 on a test server: each person's record as they take their seat, seeded from 1 v 1 (never the Rating), kept once", async () => {
    const L = await lobbyOf({ TEST_SWITCHES: "1" });
    // (Each with an account Rating, which moves in casual play and so never seeds a rank: Ann's seed is her 1 v 1 rating, Bo's the start.)
    const ann = await account(L.sql, "Ann", 2300);
    await L.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws) VALUES (?, 1700, 80, 30, 15, 15, 0)", ann);
    const bo = await account(L.sql, "Bo", 2000);
    await L.hello("Ann", ann);
    await L.hello("Bo", bo);
    expect(seatOf(L.record(), ann)).toEqual(modeSeatOf(newModeRecord("crowd", { duel: 1700 })));
    expect(seatOf(L.record(), bo)).toEqual({ rating: RANKED_1V1.rating.start, rd: RANKED_1V1.rating.startRd, lastAt: null });
    // Coming back to the seat (or a stored row appearing meanwhile) changes nothing: the match keeps what it read first.
    await L.sql.run("INSERT INTO ranked_modes (user_id, mode, rating, rd, games, wins) VALUES (?, 'crowd', 2400, 60, 9, 0)", ann);
    const token = L.record().humans.find((h) => L.record().accounts?.[h.id] === ann)!.token;
    await L.hello("Ann", ann, token);
    expect(seatOf(L.record(), ann)!.rating).toBe(1700);
  });

  it("who they share a device with lately is kept with it, and leaves the two out of each other's field; an old or another device doesn't", async () => {
    const L = await lobbyOf({ TEST_SWITCHES: "1" });
    const [ann, bo, cy, di] = [await account(L.sql, "Ann", null), await account(L.sql, "Bo", null), await account(L.sql, "Cy", null), await account(L.sql, "Di", null)];
    const played = (device: string, id: string, daysAgo: number) =>
      L.sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES (?, ?, 0, ?)", device, id, Date.now() - daysAgo * 86_400_000);
    await played("home", ann, 1);
    await played("home", bo, CROWD_SHARED_DEVICE.days - 1);
    await played("home", cy, CROWD_SHARED_DEVICE.days + 1);
    await played("other", di, 0);
    for (const [name, id] of [["Ann", ann], ["Bo", bo], ["Cy", cy], ["Di", di]] as const) await L.hello(name, id);
    expect(seatOf(L.record(), ann)!.shares).toEqual([bo]);
    expect(seatOf(L.record(), bo)!.shares).toEqual([ann]);
    for (const id of [cy, di]) expect(seatOf(L.record(), id)).toEqual(modeSeatOf(newModeRecord("crowd")));
    const pid = (id: string) => Object.entries(L.record().accounts!).find(([, u]) => u === id)![0];
    const entrants = crowdEntrantsOf({ ...L.record(), runner: null });
    expect(entrants).toHaveLength(4);
    expect(entrants.map((e) => [e.id, e.shares])).toEqual([[pid(ann), [pid(bo)]], [pid(bo), [pid(ann)]], [pid(cy), undefined], [pid(di), undefined]]);
  });

  it("none for players while it's switched off (MODE_RANKS_LIVE), none while PAUSE_MODE_RANKS rests it, none in a private lobby", async () => {
    const seated = async (env: Record<string, string>, kind: "public" | "private") => {
      const L = await lobbyOf(env, kind);
      const ann = await account(L.sql, "Ann", 1700);
      await L.hello("Ann", ann);
      expect(L.record().humans).toHaveLength(1);
      return L.record().modes;
    };
    expect(await withLive("crowd", false, () => seated({}, "public"))).toBeUndefined();
    for (const [env, kind] of [[{ TEST_SWITCHES: "1", PAUSE_MODE_RANKS: "1" }, "public"], [{ PAUSE_MODE_RANKS: "1" }, "public"], [{ TEST_SWITCHES: "1" }, "private"]] as const) {
      expect(await seated(env, kind)).toBeUndefined();
    }
    // On for players since Dec 5: a public 50 v 50 off a test server reads each person's record as they take their seat.
    expect(Object.values((await seated({}, "public")) ?? {})).toHaveLength(1);
  });
});

// (The lobby's word to the app, its message's `ranked`, is the lobby's own: mode-ranks-store.test.ts, "the lobby says it counts".)

describe("writing a result with its rank", () => {
  /** A finished public 50 v 50's record: two real players (p1 1st, p2 2nd), their records as read at join. */
  async function finished(patch: Partial<LobbyRecord> = {}) {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const [ann, bo] = [await account(sql, "Ann", null), await account(sql, "Bo", null)];
    const w = (perMove: number) => [{ after: CROWD_CUTS[0]!.after, perMove, moves: 14 }, { after: null, perMove, moves: 60 }];
    const rec: LobbyRecord = {
      ...newLobbyRecord("CRWDS", 1_000, { mode: "crowd" } as LobbyRecord["overrides"]),
      auto: { fillAt: 1_000 },
      accounts: { p1: ann, p2: bo },
      modes: { p1: { rating: 1500, rd: 350, lastAt: null }, p2: { rating: 1500, rd: 350, lastAt: null } },
      placements: { p1: 1, p2: 2 },
      runner: { state: { players: [{ id: "p1", isBot: false, placement: 1, perMoveAt: w(0.5) }, { id: "p2", isBot: false, placement: 2, perMoveAt: w(1.5) }] } } as unknown as LobbyRecord["runner"],
      ...patch,
    };
    const c = { sql, mode: "crowd", mail: null, signedInOnly: false, paused: true, off: [], modeRanks: true, penalties: true } as unknown as SaveContext;
    const pending = (playerId: string, userId: string, placement: number): PendingResult => ({
      playerId,
      userId,
      result: { playerId, placement, players: 100, team: "w", teamWon: placement === 1, avgScore: null, rating: null, brilliant: 0, bestMove: null, ranked: true, evalBar: null } as never,
      at: 5_000,
      span: { moves: 30, ms: 600_000 },
      opponents: [],
      battle: null,
    });
    return { sql, rec, c, ann, bo, pending };
  }
  const rankRow = (sql: Sql, id: string) => sql.first<{ games: number; wins: number }>("SELECT games, wins FROM ranked_modes WHERE user_id = ? AND mode = 'crowd'", id);

  it("a public 50 v 50: each person's rank moves with their result, against the others as read at join", async () => {
    const F = await finished();
    await writeResult(F.c, F.rec, F.pending("p1", F.ann, 1));
    await writeResult(F.c, F.rec, F.pending("p2", F.bo, 2));
    expect(await rankRow(F.sql, F.ann)).toEqual({ games: 1, wins: 1 });
    expect(await rankRow(F.sql, F.bo)).toEqual({ games: 1, wins: 0 });
    // Written again (a restart): nothing more.
    await writeResult(F.c, F.rec, F.pending("p1", F.ann, 1));
    expect(await rankRow(F.sql, F.ann)).toEqual({ games: 1, wins: 1 });
    expect(await F.sql.all("SELECT COUNT(*) AS n FROM results")).toEqual([{ n: 2 }]);
  });

  /** Six placed players, first to last: the banned one to be, Dee, Eli, Flo, Cy, and Bo (on a device with the first as they took their seats). */
  async function banned() {
    const F = await finished();
    const [dee, eli, flo, cy] = [await account(F.sql, "Dee", null), await account(F.sql, "Eli", null), await account(F.sql, "Flo", null), await account(F.sql, "Cy", null)];
    const ids = [F.ann, dee, eli, flo, cy, F.bo];
    const seat = { rating: 1500, rd: 80, lastAt: null };
    Object.assign(F.rec, {
      accounts: Object.fromEntries(ids.map((id, i) => [`p${i + 1}`, id])),
      modes: Object.fromEntries(ids.map((_, i) => [`p${i + 1}`, i === 5 ? { ...seat, shares: [F.ann] } : seat])),
      placements: Object.fromEntries(ids.map((_, i) => [`p${i + 1}`, i + 1])),
      runner: { state: { players: ids.map((_, i) => ({ id: `p${i + 1}`, isBot: false, placement: i + 1, perMoveAt: [] })) } },
    });
    for (const id of ids) await F.sql.run("INSERT INTO ranked_modes (user_id, mode, rating, rd, games, wins, ladder, peak, last_at) VALUES (?, 'crowd', 1500, 80, 20, 2, 500, 500, 1)", id);
    for (const [i, id] of ids.entries()) await writeResult(F.c, F.rec, F.pending(`p${i + 1}`, id, i + 1));
    const apart = (id: string) => F.sql.first<{ rp: number; rp_opponents: number; rp_apart: string | null }>("SELECT rp, rp_opponents, rp_apart FROM results WHERE user_id = ?", id);
    return { ...F, dee, cy, apart };
  }

  it("who a shared device kept out of your field is kept on a result that lost points; a ban then pays by that, whatever the devices say by now (the review of Jan 1, F2)", async () => {
    const { sql, ann, bo, dee, cy, apart } = await banned();
    expect(await apart(bo)).toMatchObject({ rp_opponents: 4, rp_apart: JSON.stringify([ann]) });
    for (const id of [bo, cy]) expect((await apart(id))!.rp).toBeLessThan(0);
    for (const id of [cy, dee]) expect(await apart(id)).toMatchObject({ rp_opponents: 5, rp_apart: null });
    // (The one on a device with Bo gained: nothing kept.)
    expect(await apart(ann)).toMatchObject({ rp_opponents: 4, rp_apart: null });
    // After the match Cy plays on a device of the banned player's, which Cy had last used long before it: measured against them, so paid.
    for (const [id, first] of [[ann, 0], [cy, 0]] as const) await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('home', ?, ?, ?)", id, first, 6_000);
    await setCase(sql, ann, "banned", "admin:someone", "engine use", 7_000);
    const owed = async (id: string) => (await sql.all("SELECT points FROM rank_protection WHERE user_id = ?", id)).length;
    expect([await owed(bo), await owed(cy)]).toEqual([0, 1]);
  });

  it("the accounts kept on a result aren't in the download, and one that's deleted is taken out of it", async () => {
    const { sql, ann, bo, apart } = await banned();
    const mine = await accountDownload(sql, (await getUser(sql, bo))!, 8_000);
    expect(JSON.stringify(mine)).not.toContain(ann);
    await sql.run("UPDATE results SET rp_apart = json_array(?, 'another') WHERE user_id = ?", ann, bo);
    await deleteAccount(sql, (await getUser(sql, ann))!, 9_000);
    expect((await apart(bo))!.rp_apart).toBe('["another"]');
  });

  it("a rank that can't be written, once the result is lenient: the result goes in alone (rp null), the rank unmoved; strict, it waits (the review of #1111, S1)", async () => {
    const F = await finished();
    // (Every read or write of the ranks fails: an error in the new path, on every try.)
    const boom = (q: string) => q.includes("ranked_modes");
    const broken: Sql = {
      run: (q, ...a) => (boom(q) ? Promise.reject(new Error("boom")) : F.sql.run(q, ...a)),
      first: (q, ...a) => (boom(q) ? Promise.reject(new Error("boom")) : F.sql.first(q, ...a)),
      all: (q, ...a) => (boom(q) ? Promise.reject(new Error("boom")) : F.sql.all(q, ...a)),
      batch: (st) => (st.some((x) => boom(x.sql)) ? Promise.reject(new Error("boom")) : F.sql.batch(st)),
    };
    const c = { ...F.c, sql: broken };
    // Strict (a first try): it throws, to be tried again; nothing written.
    await expect(writeResult(c, F.rec, F.pending("p1", F.ann, 1))).rejects.toThrow("boom");
    expect(await F.sql.all("SELECT placement FROM results WHERE user_id = ?", F.ann)).toEqual([]);
    // Lenient (failing past MATCH_SAVE.strictMinutes): the result alone.
    const late = { ...F.pending("p1", F.ann, 1), failedAt: Date.now() - (MATCH_SAVE.strictMinutes + 1) * 60_000 };
    await writeResult(c, F.rec, late);
    expect(await F.sql.all("SELECT placement, rp FROM results WHERE user_id = ?", F.ann)).toEqual([{ placement: 1, rp: null }]);
    expect(await rankRow(F.sql, F.ann)).toBeNull();
  });

  it("a judge whose job went unchecked (unaudited): no rank for them, the result as ever; everyone else's rank moves (the delta review of #1194, S1)", async () => {
    const F = await finished({ unaudited: { p1: "the day's checks on the engine server are spent" } });
    await writeResult(F.c, F.rec, F.pending("p1", F.ann, 1));
    await writeResult(F.c, F.rec, F.pending("p2", F.bo, 2));
    expect(await rankRow(F.sql, F.ann)).toBeNull();
    expect(await F.sql.all("SELECT placement, rp FROM results WHERE user_id = ?", F.ann)).toEqual([{ placement: 1, rp: null }]);
    expect(await rankRow(F.sql, F.bo)).toEqual({ games: 1, wins: 0 });
  });

  it("no rank: while it's off, in a match resting on one device's word, for a seat whose record wasn't read; the result as ever", async () => {
    for (const [patch, on] of [[{}, false], [{ unvouched: "a test" }, true], [{ modes: {} }, true]] as const) {
      const F = await finished(patch as Partial<LobbyRecord>);
      await writeResult({ ...F.c, modeRanks: on }, F.rec, F.pending("p1", F.ann, 1));
      expect(await rankRow(F.sql, F.ann)).toBeNull();
      expect(await F.sql.all("SELECT placement, rp FROM results WHERE user_id = ?", F.ann)).toEqual([{ placement: 1, rp: null }]);
    }
  });
});
