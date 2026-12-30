import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LEAVES, lockedLine, modeSettings, partyLockedLine } from "@chessroyale/core";
import { SQUADS_PROTOCOL } from "@chessroyale/chess/squads";
import { createGuest, createSession, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { setCase } from "../src/fairplay.ts";
import { MATCH_STARTED, type LobbyRecord } from "../src/lobby.ts";
import { seatIsFor, type SeatAccounts } from "../src/party-seats.ts";
import { SQUADS_STARTED, type SquadsRecord } from "../src/squads-lobby.ts";
import type { PartyRecord } from "../src/squads-party.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
const { Lobby } = await import("../src/lobby-do.ts");
const { Matchmaker } = await import("../src/matchmaker.ts");
const { SquadsLobby, SquadsParty } = await import("../src/squads-do.ts");

/**
 * A party's seats are for its members' accounts (Dec 30), in Squads and 50 v 50 alike: what the party asks with, what the matchmaker
 * hands on, and who the lobby gives the seats to.
 */

const T0 = Date.UTC(2026, 11, 30, 12);
const MIN = 60_000;

class FakeSocket {
  sent: { t: string; message?: string; party?: { busy?: { message: string }; placed?: { pass: string } } }[] = [];
  closed: number | null = null;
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
  close(code: number) {
    this.closed = code;
  }
}

function runtime() {
  const store = new Map<string, unknown>();
  const sockets: FakeSocket[] = [];
  const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  let loading: Promise<unknown> = Promise.resolve();
  const ctx = {
    storage: {
      get: async (k: string | string[]) => (Array.isArray(k) ? new Map(k.filter((x) => store.has(x)).map((x) => [x, clone(store.get(x))])) : clone(store.get(k))),
      list: async () => new Map(),
      put: async (k: string | Record<string, unknown>, v?: unknown) => {
        for (const [key, val] of Object.entries(typeof k === "string" ? { [k]: v } : k)) store.set(key, clone(val));
      },
      setAlarm: async () => undefined,
      deleteAlarm: async () => undefined,
      deleteAll: async () => store.clear(),
    },
    getWebSockets: () => sockets.filter((s) => s.closed === null),
    acceptWebSocket: (ws: FakeSocket) => void sockets.push(ws),
    waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined),
    blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
  };
  return { ctx: ctx as unknown as DurableObjectState, store, sockets, loaded: () => loading };
}

async function player(sql: Sql, name: string): Promise<User> {
  const g = await createGuest(sql, T0 - 60 * MIN, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, T0 - 60 * MIN);
}

/** Locked out of `mode` for leaving (LEAVES.lockAt marks, the latest 10 minutes ago), as mode-leaves.test.ts makes one. */
async function lock(sql: Sql, userId: string, mode: Mode): Promise<void> {
  for (let i = 0; i < LEAVES.lockAt; i++)
    await sql.run("INSERT INTO ranked_conduct (user_id, match_id, at, mode, kind, games, rp, nonce) VALUES (?, ?, ?, ?, 'leave', ?, 10, ?)", userId, `M${mode}${i}`, T0 - (10 + LEAVES.lockAt - 1 - i) * MIN, mode, 10 + i, `M${mode}${i}`);
  await sql.run("INSERT INTO ranked_modes (user_id, mode, rating, rd, games, wins, ladder) VALUES (?, ?, 1500, 80, ?, 0, 500)", userId, mode, 10 + LEAVES.lockAt - 1);
}

type Mode = "crowd" | "squads";

/** The database with something happening while a table is read: `when(table, change)`, once, as that read is asked for. */
function busy(d1: D1Database) {
  let next: { table: string; change: () => unknown } | null = null;
  const db = new Proxy(d1, {
    get(on, k) {
      const v = Reflect.get(on, k) as unknown;
      if (typeof v !== "function") return v;
      return (...a: unknown[]) => {
        if (k === "prepare" && next && String(a[0]).includes(next.table)) {
          const { change } = next;
          next = null;
          change();
        }
        return (v as (...a: unknown[]) => unknown).apply(on, a);
      };
    },
  });
  return { db, when: (table: string, change: () => unknown) => void (next = { table, change }), waiting: () => next !== null };
}
const STARTED = { crowd: MATCH_STARTED, squads: SQUADS_STARTED };
const RealResponse = Response;
let pair: FakeSocket[] = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  // (The Workers runtime's WebSocketPair and 101 answer, on Node.)
  vi.stubGlobal("WebSocketPair", function () {
    pair = [new FakeSocket(), new FakeSocket()];
    return pair;
  });
  vi.stubGlobal(
    "Response",
    class extends RealResponse {
      constructor(body?: BodyInit | null, init?: ResponseInit) {
        super(body, init?.status === 101 ? { ...init, status: 200 } : init);
      }
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function world(mode: Mode) {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const { db, when, waiting } = busy(d1);
  const env = { DB: db, TEST_SWITCHES: "1" };
  const overrides = modeSettings("crowd", { augments: true }) as LobbyRecord["overrides"];
  /** A public lobby under a code, on its object's own runtime. */
  const lobbyAt = async () => {
    const rt = runtime();
    const lobby = mode === "crowd" ? new Lobby(rt.ctx, env as never) : new SquadsLobby(rt.ctx, env as never);
    await rt.loaded();
    /** Through the door as the app comes in: the socket (its account from the cookie), then hello (what `open` answers). */
    const open = async (u: User, party?: string) => {
      const headers = { upgrade: "websocket", cookie: `hc_session=${await createSession(sql, u.id, Date.now())}` };
      await lobby.fetch(new Request("https://hunchess.test/ws", { headers }));
      const ws = pair[1]!;
      return async () => {
        await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", v: SQUADS_PROTOCOL, name: u.name, device: "computer", ...(party ? { party } : {}) }));
        const id = (ws.deserializeAttachment() as { playerId?: string }).playerId;
        return ws.sent.find((m) => m.t === "error")?.message ?? (id ? (group("pass-1").includes(id) || group("pass-2").includes(id) ? "with the party" : "alone") : "nothing");
      };
    };
    const join = async (u: User, party?: string) => (await open(u, party))();
    const record = () => rt.store.get("lobby");
    /** Who sits in the seats held under this pass. */
    const group = (pass: string): string[] =>
      mode === "crowd" ? ((record() as LobbyRecord).crowdParties?.[pass]?.ids ?? []) : Object.values((record() as SquadsRecord).parties).find((p) => p.pass === pass)?.members ?? [];
    return { lobby, open, join, record, group };
  };
  /** One made with a party's seats held (`accounts` left out: by a party that asked before the deploy). */
  const withParty = async (accounts: SeatAccounts | undefined, more: { engine?: boolean; size?: number } = {}) => {
    const L = await lobbyAt();
    const party = { size: more.size ?? 2, pass: "pass-1", ...(accounts ? { accounts } : {}) };
    const auto = { fillAt: Date.now() + MIN, ...(more.engine ? { engine: true } : {}) };
    if (L.lobby instanceof Lobby) expect(await L.lobby.create("SEATS", overrides, { ...auto, party })).toBe(true);
    else expect(await L.lobby.create("SEATS", { ...auto, reserve: [party] })).toEqual([0]);
    return L;
  };
  return { sql, env, overrides, lobbyAt, withParty, when, waiting };
}

describe.each<Mode>(["squads", "crowd"])("a party's seats are for its members' accounts (%s)", (mode) => {
  it("a member's account sits with the party, once however many devices; another account sits on its own", async () => {
    const W = await world(mode);
    const [ann, bo, cy] = [await player(W.sql, "Ann"), await player(W.sql, "Bo"), await player(W.sql, "Cy")];
    const L = await W.withParty([ann.id, bo.id]);
    expect(await L.join(ann, "pass-1")).toBe("with the party");
    expect(await L.join(cy, "pass-1")).toBe("alone");
    expect(await L.join(ann, "pass-1")).toBe("with the party");
    expect(L.group("pass-1")).toHaveLength(1);
    // (Bo's connection dropped on the way: his seat is still his.)
    expect(await L.join(bo, "pass-1")).toBe("with the party");
    expect(L.group("pass-1")).toHaveLength(2);
  });

  it("a newcomer is checked as PLAY checks them, a member as their party's ask did", async () => {
    const W = await world(mode);
    const [ann, bo, cy, di] = [await player(W.sql, "Ann"), await player(W.sql, "Bo"), await player(W.sql, "Cy"), await player(W.sql, "Di")];
    await lock(W.sql, cy.id, mode);
    await setCase(W.sql, di.id, "pool", "detection", "test", T0);
    const L = await W.withParty([ann.id, bo.id]);
    for (const pass of ["pass-1", undefined]) {
      expect(await L.join(cy, pass)).toBe(lockedLine("leaves", LEAVES, mode));
      expect(await L.join(di, pass)).toBe(STARTED[mode]);
    }
    // (Di's own party queued in Di's queue, and its lobby seats them both.)
    const P = await W.withParty([ann.id, di.id], { engine: true });
    expect(await P.join(ann, "pass-1")).toBe("with the party");
    expect(await P.join(di, "pass-1")).toBe("with the party");
    expect(await P.join(bo, "pass-1")).toBe(STARTED[mode]);
    // The other mode's lock is its own; and a seat taken already stays.
    await lock(W.sql, bo.id, mode === "crowd" ? "squads" : "crowd");
    expect(await L.join(bo, "pass-1")).toBe("with the party");
    await lock(W.sql, bo.id, mode);
    expect(await L.join(bo, "pass-1")).toBe("with the party");
  });

  it("a member is never refused for a lock, also after the time their seat was held for; a single player keeps the seat they have", async () => {
    const W = await world(mode);
    const [ann, bo, cy] = [await player(W.sql, "Ann"), await player(W.sql, "Bo"), await player(W.sql, "Cy")];
    const L = await W.withParty([ann.id, bo.id]);
    expect(await L.join(cy)).toBe("alone");
    for (const u of [bo, cy]) await lock(W.sql, u.id, mode);
    vi.setSystemTime(T0 + 25_000);
    expect(await L.join(cy)).toBe("alone");
    expect(await L.join(bo, "pass-1")).toBe("with the party");
  });

  it("the lock is read as they ask for their seat, whenever their connection opened", async () => {
    const W = await world(mode);
    const [ann, cy] = [await player(W.sql, "Ann"), await player(W.sql, "Cy")];
    const L = await W.withParty([ann.id]);
    const hello = await L.open(cy);
    await lock(W.sql, cy.id, mode);
    expect(await hello()).toBe(lockedLine("leaves", LEAVES, mode));
  });

  it("a private lobby takes anyone, a player locked out of the mode's queue too", async () => {
    const W = await world(mode);
    const cy = await player(W.sql, "Cy");
    await lock(W.sql, cy.id, mode);
    const L = await W.lobbyAt();
    if (L.lobby instanceof Lobby) expect(await L.lobby.create("FRNDS", W.overrides)).toBe(true);
    else expect(await L.lobby.create("FRNDS", { fillAt: null, test: { final: false } as never })).toEqual([]);
    expect(await L.join(cy)).toBe("alone");
  });

  it("a lobby that closes while a newcomer is being checked seats nobody", async () => {
    const W = await world(mode);
    const [ann, cy] = [await player(W.sql, "Ann"), await player(W.sql, "Cy")];
    const L = await W.withParty([ann.id]);
    const hello = await L.open(cy);
    W.when("ranked_conduct", () => void ((L.lobby as unknown as { record: unknown }).record = null));
    expect(await hello()).toBe("nothing");
    expect(W.waiting()).toBe(false);
  });

  it("a lobby from before the deploy (no accounts kept): a party's members sit together as before", async () => {
    const W = await world(mode);
    const [ann, bo, cy] = [await player(W.sql, "Ann"), await player(W.sql, "Bo"), await player(W.sql, "Cy")];
    const L = await W.withParty(undefined);
    expect(await L.join(ann, "pass-1")).toBe("with the party");
    expect(await L.join(bo, "pass-1")).toBe("with the party");
    expect(await L.join(cy)).toBe("alone");
  });

  it("the matchmaker hands the accounts on, to a new lobby and to one already filling", async () => {
    const W = await world(mode);
    const [ann, bo, cy] = [await player(W.sql, "Ann"), await player(W.sql, "Bo"), await player(W.sql, "Cy")];
    const lobbies = new Map<string, Awaited<ReturnType<typeof W.lobbyAt>>>();
    const get = (code: string) => {
      const at = async () => lobbies.get(code) ?? (lobbies.set(code, await W.lobbyAt()), lobbies.get(code)!);
      return new Proxy({}, { get: (_, k: string) => (k === "then" ? undefined : async (...a: unknown[]) => ((await at()).lobby as unknown as Record<string, (...a: unknown[]) => unknown>)[k]!(...a)) });
    };
    const space = { idFromName: (c: string) => c, get };
    const rt = runtime();
    const mm = new Matchmaker(rt.ctx, { ...W.env, LOBBIES: space, SQUADS: space } as never);
    await rt.loaded();
    const ask = (pass: string, of: User) => mm.next(mode === "crowd" ? W.overrides : {}, MIN, mode === "crowd" ? { crowdWaitsForFull: true } : { squads: true }, null, { size: 1, pass, accounts: [of.id] });
    const [first, second] = [await ask("pass-1", ann), await ask("pass-2", bo)] as { code: string }[];
    expect(second!.code).toBe(first!.code);
    const L = lobbies.get(first!.code)!;
    expect(await L.join(cy, "pass-1")).toBe("alone");
    expect(await L.join(ann, "pass-2")).toBe("alone");
    expect(await L.join(bo, "pass-2")).toBe("with the party");
    expect(L.group("pass-1")).toEqual([]);
  });
});

describe("a member with no account (where they're allowed)", () => {
  it("has their seat by the pass while the party counted one; never in a party of accounts only", () => {
    expect(seatIsFor(["ann", null], undefined)).toBe(true);
    expect(seatIsFor(["ann", null], "ann")).toBe(true);
    expect(seatIsFor(["ann", null], "cy")).toBe(false);
    expect(seatIsFor(["ann", "bo"], undefined)).toBe(false);
    expect(seatIsFor([], "ann")).toBe(false);
    expect(seatIsFor(undefined, "anyone")).toBe(true);
  });
});

describe("what a Squads party asks with", () => {
  async function partyOf() {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const asked: { queue: string; ticket: string | null; size: number; accounts?: SeatAccounts }[] = [];
    const next = (queue: string) => async (_o: unknown, _f: unknown, _p: unknown, ticket: string | null, info: { size: number; accounts?: SeatAccounts }) => {
      asked.push({ queue, ticket, size: info.size, ...(info.accounts ? { accounts: info.accounts } : {}) });
      return { busy: true, ticket: "ticket-1", position: 1, waitSeconds: 5, retryMs: 3000, message: "Servers are busy" };
    };
    const { db, when, waiting } = busy(d1);
    const env = { DB: db, TEST_SWITCHES: "1", MATCHMAKER: { idFromName: (q: string) => q, get: (q: string) => ({ next: next(q), cancel: async () => ({}) }) } };
    const rt = runtime();
    const open = async () => {
      const p = new SquadsParty(rt.ctx, env as never);
      await rt.loaded();
      return p;
    };
    let party = await open();
    expect(await party.create("PRTYA", "usual", MIN, undefined, "other")).toBe(true);
    const hello = async (u: User, token?: string) => {
      const ws = new FakeSocket();
      ws.serializeAttachment({ userId: u.id, name: u.name });
      rt.sockets.push(ws);
      await party.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", v: SQUADS_PROTOCOL, ...(token ? { token } : {}) }));
      return { ws, token: (ws.sent.find((m) => m.t === "welcome") as { token?: string } | undefined)?.token };
    };
    const send = (ws: FakeSocket, msg: object) => party.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
    /** The next ask, once its retry time has come. */
    const again = async (ms = 61_000) => {
      vi.setSystemTime(Date.now() + ms);
      await party.alarm();
      return asked.at(-1)!;
    };
    /** The record changed under it (one stored by an earlier version), then read back as after a restart. */
    const restored = async (change: (r: PartyRecord) => void) => {
      const r = rt.store.get("party") as PartyRecord;
      change(r);
      party = await open();
    };
    return { sql, asked, hello, send, again, restored, when, waiting };
  }

  it("the accounts of the members PLAY counted; one who leaves is out of the next ask, and nobody is added", async () => {
    const P = await partyOf();
    const [ann, bo, cy] = [await player(P.sql, "Ann"), await player(P.sql, "Bo"), await player(P.sql, "Cy")];
    const [a, b] = [await P.hello(ann), await P.hello(bo)];
    await P.send(a.ws, { t: "queue" });
    expect(P.asked).toEqual([{ queue: "usual", ticket: null, size: 2, accounts: [ann.id, bo.id] }]);
    await P.hello(cy);
    expect((await P.again()).accounts).toEqual([ann.id, bo.id]);
    await P.send(b.ws, { t: "leave" });
    await P.hello(bo);
    expect(await P.again()).toEqual({ queue: "usual", ticket: "ticket-1", size: 2, accounts: [ann.id] });
  });

  it("a member signed in to another account on the way: this search's seat stays the first account's, and the next PLAY counts and checks the new one", async () => {
    const P = await partyOf();
    const [ann, bo, cy] = [await player(P.sql, "Ann"), await player(P.sql, "Bo"), await player(P.sql, "Cy")];
    await lock(P.sql, cy.id, "squads");
    const [a, b] = [await P.hello(ann), await P.hello(bo)];
    await P.send(a.ws, { t: "queue" });
    await P.hello(cy, b.token);
    expect((await P.again()).accounts).toEqual([ann.id]);
    await P.send(a.ws, { t: "cancel" });
    const asks = P.asked.length;
    await P.send(a.ws, { t: "queue" });
    expect(P.asked).toHaveLength(asks);
    expect(a.ws.sent.flatMap((m) => m.party?.busy?.message ?? []).at(-1)).toBe(partyLockedLine("Cy"));
  });

  it("the accounts sent are the ones checked, whatever changes while they're read", async () => {
    for (const table of ["fairplay_cases", "ranked_conduct"]) {
      const P = await partyOf();
      const [ann, bo, cy, di] = [await player(P.sql, "Ann"), await player(P.sql, "Bo"), await player(P.sql, "Cy"), await player(P.sql, "Di")];
      await lock(P.sql, bo.id, "squads");
      const [a, b] = [await P.hello(ann), await P.hello(bo)];
      // Bo's device signs in to Cy's account meanwhile: Bo was asked for, so Bo is checked.
      let change: Promise<unknown> | undefined;
      P.when(table, () => (change = P.hello(cy, b.token)));
      await P.send(a.ws, { t: "queue" });
      expect(P.waiting()).toBe(false);
      await change;
      expect(P.asked).toEqual([]);
      // Held by a lock, the next ask is for who's here by then: Cy. And Cy is who was checked, though it's Di's device by the time it's sent.
      P.when(table, () => (change = P.hello(di, b.token)));
      expect((await P.again()).accounts).toEqual([ann.id, cy.id]);
      await change;
    }
  });

  it("in line since before the deploy (a ticket, no accounts kept): asks with none until its next PLAY", async () => {
    const P = await partyOf();
    const [ann, bo] = [await player(P.sql, "Ann"), await player(P.sql, "Bo")];
    const a = await P.hello(ann);
    await P.hello(bo);
    await P.send(a.ws, { t: "queue" });
    await P.restored((r) => delete r.queue!.accounts);
    expect((await P.again()).accounts).toBeUndefined();
    await P.send(a.ws, { t: "cancel" });
    await P.send(a.ws, { t: "queue" });
    expect(P.asked.at(-1)!.accounts).toEqual([ann.id, bo.id]);
  });
});
