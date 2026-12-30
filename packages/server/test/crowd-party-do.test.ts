import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PARTY_LEAD, modeSettings } from "@chessroyale/core";
import { SQUADS_PROTOCOL, type PartyServerMessage } from "@chessroyale/chess/squads";
import { createGuest, createSession, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { setCase } from "../src/fairplay.ts";
import { answerRequest, block, sendInvite, sendRequest, setFriendSettings } from "../src/friends.ts";
import { MATCH_STARTED, type LobbyRecord } from "../src/lobby.ts";
import { CROWD_PARTY_LINES } from "../src/squads-party.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
const { Lobby } = await import("../src/lobby-do.ts");
const { Matchmaker } = await import("../src/matchmaker.ts");
const { SquadsParty } = await import("../src/squads-do.ts");

/**
 * 50 v 50's party through its Durable Objects on a fake runtime (the fix round of PR #747): the lobby's door (H1, a pooled member's
 * party), and the party's own door and search (L2, L4, L5).
 */

class FakeSocket {
  sent: { t: string; message?: string }[] = [];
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

function fakeCtx(sockets: FakeSocket[] = []) {
  const store = new Map<string, unknown>();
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
    getWebSockets: () => sockets.filter((s) => s.closed === null),
    acceptWebSocket: (ws: FakeSocket) => void sockets.push(ws),
    waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined),
    blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
  };
  return { ctx: ctx as unknown as DurableObjectState, store, loaded: () => loading };
}

async function player(sql: Sql, name: string): Promise<User> {
  const g = await createGuest(sql, 1000, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, 1000);
}

describe("H1: a party with a pooled member, in the pool's lobby", () => {
  const RealResponse = Response;
  let pair: FakeSocket[] = [];
  beforeEach(() => {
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
  afterEach(() => vi.unstubAllGlobals());

  it("its clean member comes in with the party's pass (the server sent them); without it, or once the group is whole, still turned away", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const [ann, bo, cy, di] = [await player(sql, "Ann"), await player(sql, "Bo"), await player(sql, "Cy"), await player(sql, "Di")];
    await setCase(sql, ann.id, "pool", "detection", "level ban: test", Date.now());
    const f = fakeCtx();
    const lobby = new Lobby(f.ctx, { DB: d1 } as never);
    await f.loaded();
    // (Ann pooled: the party's ticket went to the pool's queue, which made this lobby for it: its 2 seats held under the pass.)
    expect(await lobby.create("POOLS", { ...modeSettings("crowd", { augments: true }) } as LobbyRecord["overrides"], { fillAt: Date.now() + 60_000, engine: true, party: { size: 2, pass: "pass-1" } })).toBe(true);
    const join = async (u: User, party?: string) => {
      const headers = { upgrade: "websocket", cookie: `hc_session=${await createSession(sql, u.id, Date.now())}` };
      await lobby.fetch(new Request("https://hunchess.test/api/lobby/POOLS/ws", { headers }));
      const ws = pair[1]!;
      await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", name: u.name, device: "computer", ...(party ? { party } : {}) }));
      const error = ws.sent.find((m) => m.t === "error");
      return error ? error.message : (ws.deserializeAttachment() as { playerId?: string }).playerId ? "seated" : "nothing";
    };
    expect(await join(cy)).toBe(MATCH_STARTED);
    expect(await join(ann, "pass-1")).toBe("seated");
    expect(await join(bo, "pass-1")).toBe("seated");
    expect((f.store.get("lobby") as LobbyRecord).crowdParties!["pass-1"]!.ids).toHaveLength(2);
    // (The group is whole: the pass lets nobody else past the pool's door.)
    expect(await join(di, "pass-1")).toBe(MATCH_STARTED);
  });
});

describe("the matchmaker's holds: one per account (ROADMAP, Launch readiness 7; PR #601's review, minor 8)", () => {
  const RealResponse = Response;
  let pair: FakeSocket[] = [];
  beforeEach(() => {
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
  afterEach(() => vi.unstubAllGlobals());

  it("an account's second ticket is placed holding nothing more; its seat taken (or a second tab) lets its hold go; a ticket with no account holds one as before", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const [ann, bo] = [await player(sql, "Ann"), await player(sql, "Bo")];
    const f = fakeCtx();
    const lobby = new Lobby(f.ctx, { DB: d1 } as never);
    await f.loaded();
    const holds = () => (lobby as unknown as { reservations: { uid?: string }[] }).reservations.map((r) => r.uid ?? null);
    // A batch of three tickets, two of them Ann's (two tabs): all three placed here, two seats held.
    expect(await lobby.create("HOLDS", { ...modeSettings("crowd", { augments: true }) } as LobbyRecord["overrides"], { fillAt: Date.now() + 60_000, reserve: 3, reserveFor: [ann.id, ann.id, bo.id], reserveMs: 20_000 })).toBe(3);
    expect(holds()).toEqual([ann.id, bo.id]);
    // Another batch: Ann again (nothing more), and a ticket with no account (one, as before).
    expect(await lobby.reserve(2, 20_000, [ann.id, null])).toBe(2);
    expect(holds()).toEqual([ann.id, bo.id, null]);
    const join = async (u: User) => {
      const headers = { upgrade: "websocket", cookie: `hc_session=${await createSession(sql, u.id, Date.now())}` };
      await lobby.fetch(new Request("https://hunchess.test/api/lobby/HOLDS/ws", { headers }));
      await lobby.webSocketMessage(pair[1]! as unknown as WebSocket, JSON.stringify({ t: "hello", name: u.name, device: "computer" }));
    };
    // Ann takes her seat: her own hold goes (never Bo's, the oldest); her second tab changes nothing.
    await join(ann);
    expect(holds()).toEqual([bo.id, null]);
    await join(ann);
    expect(holds()).toEqual([bo.id, null]);
    expect((f.store.get("lobby") as LobbyRecord).humans).toHaveLength(1);
    // Seated, a ticket of hers is placed here holding nothing.
    expect(await lobby.reserve(1, 20_000, [ann.id])).toBe(1);
    expect(holds()).toEqual([bo.id, null]);
  });

  it("a lobby that no longer takes players takes no ticket, its own players' included: a PLAY after a match never leads back into it", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(10_000_000);
      const { sql, d1 } = memoryDb();
      await ensureSchema(sql, d1);
      const [ann, bo] = [await player(sql, "Ann"), await player(sql, "Bo")];
      const f = fakeCtx();
      const lobby = new Lobby(f.ctx, { DB: d1 } as never);
      await f.loaded();
      const holds = () => (lobby as unknown as { reservations: { uid?: string }[] }).reservations.map((r) => r.uid ?? null);
      expect(await lobby.create("AFTER", { ...modeSettings("crowd", { augments: true }) } as LobbyRecord["overrides"], { fillAt: Date.now() + 60_000, reserve: 2, reserveFor: [ann.id, bo.id], reserveMs: 20_000 })).toBe(2);
      const headers = { upgrade: "websocket", cookie: `hc_session=${await createSession(sql, ann.id, Date.now())}` };
      await lobby.fetch(new Request("https://hunchess.test/api/lobby/AFTER/ws", { headers }));
      await lobby.webSocketMessage(pair[1]! as unknown as WebSocket, JSON.stringify({ t: "hello", name: ann.name, device: "computer" }));
      expect(holds()).toEqual([bo.id]);
      // About to fill (and so on through its match and its results): it takes nobody. Ann, seated here, pressing PLAY again is not placed
      // here (the matchmaker opens her a new lobby); nor is Bo, whose hold still stands.
      vi.setSystemTime(10_000_000 + 59_000);
      expect(await lobby.joinable()).toBe(false);
      expect(await lobby.reserve(1, 20_000, [ann.id])).toBe(0);
      expect(await lobby.reserve(2, 20_000, [bo.id, ann.id])).toBe(0);
      expect(await lobby.reserve(1, 20_000, [null])).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("through the matchmaker: an account that presses PLAY twice is placed twice and holds one seat, so a lobby of 4 takes 4 accounts before the next one opens; once it fills, its players' next PLAY opens a new lobby", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(10_000_000);
      const { sql, d1 } = memoryDb();
      await ensureSchema(sql, d1);
      const [ann, bo, cy, di, ed] = [await player(sql, "Ann"), await player(sql, "Bo"), await player(sql, "Cy"), await player(sql, "Di"), await player(sql, "Ed")];
      // The real matchmaker over real lobby objects, one per code (each loaded before its first call, as the runtime does).
      const made = new Map<string, { lobby: InstanceType<typeof Lobby>; loaded: () => Promise<unknown> }>();
      const at = (code: string) => {
        if (!made.has(code)) {
          const f = fakeCtx();
          made.set(code, { lobby: new Lobby(f.ctx, { DB: d1 } as never), loaded: f.loaded });
        }
        return made.get(code)!;
      };
      const ns = {
        idFromName: (name: string) => name,
        get: (code: string) => ({
          create: async (...a: Parameters<InstanceType<typeof Lobby>["create"]>) => (await at(code).loaded(), at(code).lobby.create(...a)),
          reserve: async (...a: Parameters<InstanceType<typeof Lobby>["reserve"]>) => (await at(code).loaded(), at(code).lobby.reserve(...a)),
          joinable: async () => (await at(code).loaded(), at(code).lobby.joinable()),
          hurry: async () => undefined,
        }),
      };
      const store = new Map<string, unknown>();
      const ctx = { storage: { get: async (k: string) => store.get(k), put: async (k: string, v: unknown) => void store.set(k, v), delete: async (k: string) => store.delete(k), list: async () => new Map() }, blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn() };
      const mm = new (class extends Matchmaker {
        protected override holdMs = 500;
      })(ctx as unknown as DurableObjectState, { LOBBIES: ns } as never);
      const overrides = { ...modeSettings("crowd", { augments: true }), lobbySize: 4 } as LobbyRecord["overrides"];
      const play = async (u: User) => {
        const a = await mm.next(overrides, 60_000, { crowdWaitsForFull: true }, null, { uid: u.id });
        if (!("code" in a)) throw new Error("not seated");
        return a.code;
      };
      const holds = (code: string) => (at(code).lobby as unknown as { reservations: { uid?: string }[] }).reservations.map((r) => r.uid ?? null);
      // Ann presses twice (her first ticket placed already, so her second is a new one): the same lobby both times, one seat held.
      const first = await play(ann);
      expect(await play(ann)).toBe(first);
      expect(holds(first)).toEqual([ann.id]);
      // Three more accounts fit beside her: the lobby's 4 seats go to 4 accounts. (A seat per ticket sent Di to a new lobby.)
      expect([await play(bo), await play(cy), await play(di)]).toEqual([first, first, first]);
      expect(holds(first)).toEqual([ann.id, bo.id, cy.id, di.id]);
      // Full of players on their way: Ann's third press is still placed here (nothing more held), and Ed opens the next lobby.
      expect(await play(ann)).toBe(first);
      expect(holds(first)).toHaveLength(4);
      const second = await play(ed);
      expect(second).not.toBe(first);
      expect(holds(second)).toEqual([ed.id]);
      // Bo takes his seat in the first lobby; later it's about to fill (then playing, then its results). Its code is still the last one a
      // batch asked when he presses PLAY again (the filling lobby is `second`, so first the matchmaker is pointed back at `first`, as it is
      // whenever nobody else has pressed since): he's given another lobby, never the one he just played.
      const headers = { upgrade: "websocket", cookie: `hc_session=${await createSession(sql, bo.id, Date.now())}` };
      await at(first).lobby.fetch(new Request(`https://hunchess.test/api/lobby/${first}/ws`, { headers }));
      await at(first).lobby.webSocketMessage(pair[1]! as unknown as WebSocket, JSON.stringify({ t: "hello", name: bo.name, device: "computer" }));
      expect(holds(first)).toEqual([ann.id, cy.id, di.id]);
      (mm as unknown as { current: Map<string, string> }).current.set("all", first);
      vi.setSystemTime(10_000_000 + 59_000);
      const after = await play(bo);
      expect(after).not.toBe(first);
      expect(holds(after)).toContain(bo.id);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("the party's Durable Object (kind crowd)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(10_000_000);
  });
  afterEach(() => vi.useRealTimers());

  async function world() {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const now = Date.now();
    const [ann, bo] = [await createGuest(sql, now - 60_000, "Ann"), await createGuest(sql, now - 60_000, "Bo")].map((g) => g.user.id) as [string, string];
    await sendRequest(sql, ann, bo, false, now);
    await answerRequest(sql, bo, ann, true, now);
    const sockets: FakeSocket[] = [];
    const f = fakeCtx(sockets);
    const canceled: [string, string][] = [];
    const matchmaker = (queue: string) => ({
      next: async () => ({ busy: true, ticket: "t-1", position: 4, waitSeconds: 12, retryMs: 3000, message: "Servers are busy" }),
      cancel: async (ticket: string) => (canceled.push([queue, ticket]), {}),
    });
    // (The lobby a search found, as its status says.)
    const lobby = { phase: "waiting" as "waiting" | "playing" | "over" | null, asked: 0, out: {} as Record<string, number> };
    const LOBBIES = { idFromName: (c: string) => c, get: () => ({ crowdState: async (leader?: string) => (lobby.asked++, leader && lobby.out[leader] ? { is: "over", at: lobby.out[leader] } : { is: lobby.phase === "playing" ? "on" : lobby.phase === "waiting" ? "filling" : "over" }) }) };
    const env = { DB: d1, MATCHMAKER: { idFromName: (q: string) => q, get: matchmaker }, LOBBIES };
    const party = new SquadsParty(f.ctx, env as never);
    await f.loaded();
    expect(await party.create("PRTY2", "crowd-q", 60_000, "crowd", "crowd-pool", ann)).toBe(true);
    const hello = async (userId: string, token?: string) => {
      const ws = new FakeSocket();
      ws.serializeAttachment({ userId, name: userId === ann ? "Ann" : "Bo" });
      sockets.push(ws);
      await party.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", v: SQUADS_PROTOCOL, ...(token ? { token } : {}) }));
      return ws;
    };
    const welcome = (ws: FakeSocket) => ws.sent.find((m) => m.t === "welcome") as Extract<PartyServerMessage, { t: "welcome" }> | undefined;
    const error = (ws: FakeSocket) => ws.sent.find((m) => m.t === "error")?.message;
    const send = (ws: FakeSocket, msg: object) => party.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
    return { sql, now, ann, bo, party, hello, welcome, error, send, canceled, lobby };
  }

  it("L2: an invite taken back since (a block, or their Do Not Disturb) lets nobody in, though the party still lists it", async () => {
    const W = await world();
    await W.hello(W.ann);
    expect(await sendInvite(W.sql, W.ann, W.bo, "crowdparty", "PRTY2", false, W.now)).toMatchObject({ ok: true });
    await W.party.crowdInvited(W.ann, W.bo, "Bo", W.now + 600_000);
    await setFriendSettings(W.sql, W.bo, { dnd: true });
    expect(W.error(await W.hello(W.bo))).toBe(CROWD_PARTY_LINES.invitedOnly);
    await setFriendSettings(W.sql, W.bo, { dnd: false });
    await block(W.sql, W.bo, W.ann, W.now);
    expect(W.error(await W.hello(W.bo))).toBe(CROWD_PARTY_LINES.invitedOnly);
  });

  it("L4: on a shared device, another member's stored token never puts you in their seat: yours is your account's", async () => {
    const W = await world();
    const annWs = await W.hello(W.ann);
    const annSeat = W.welcome(annWs)!;
    expect(await sendInvite(W.sql, W.ann, W.bo, "crowdparty", "PRTY2", false, W.now)).toMatchObject({ ok: true });
    await W.party.crowdInvited(W.ann, W.bo, "Bo", W.now + 600_000);
    // (Bo signs in on Ann's device, which kept her token for this party.)
    const boWs = await W.hello(W.bo, annSeat.token);
    const boSeat = W.welcome(boWs)!;
    expect(boSeat.memberId).not.toBe(annSeat.memberId);
    expect((boWs.deserializeAttachment() as { playerId: string }).playerId).toBe(boSeat.memberId);
    // (And what Bo does is Bo's: his Find match isn't the leader's.)
    await W.send(boWs, { t: "queue" });
    expect((await W.party.status())!.state).toBe("open");
  });

  it("L5: the leader's Cancel takes the party's ticket out of the matchmaker's line, in both queues", async () => {
    const W = await world();
    const annWs = await W.hello(W.ann);
    await W.send(annWs, { t: "queue" });
    expect((await W.party.status())!.state).toBe("queueing");
    expect(W.canceled).toEqual([]);
    await W.send(annWs, { t: "cancel" });
    expect((await W.party.status())!.state).toBe("open");
    expect(W.canceled).toEqual([
      ["crowd-q", "t-1"],
      ["crowd-pool", "t-1"],
    ]);
  });

  it("back from a match before its leader (Dec 30): the lobby is asked, and the leader leads until 60 s after it's over", async () => {
    const W = await world();
    const annWs = await W.hello(W.ann);
    await W.party.crowdInvited(W.ann, W.bo, "Bo", W.now + 600_000);
    expect(await sendInvite(W.sql, W.ann, W.bo, "crowdparty", "PRTY2", false, W.now)).toMatchObject({ ok: true });
    const boWs = await W.hello(W.bo);
    const record = () => (W.party as unknown as { record: { leaderId: string; state: string; placed?: object } }).record;
    const annId = W.welcome(annWs)!.memberId;
    const boId = W.welcome(boWs)!.memberId;
    Object.assign(record(), { state: "placed", placed: { lobby: "LOBBY", pass: "p", at: Date.now() } });
    // The match on, everyone's socket closed; Bo is back first.
    for (const ws of [annWs, boWs]) await W.party.webSocketClose(ws as unknown as WebSocket);
    const after = async (ms: number) => (vi.setSystemTime(Date.now() + ms), await W.party.alarm(), record().leaderId);
    vi.setSystemTime(Date.now() + 600_000);
    W.lobby.phase = "playing";
    await W.hello(W.bo);
    expect(await after(0)).toBe(annId);
    expect(W.lobby.asked).toBe(1);
    expect(await after(PARTY_LEAD.afterGameMs)).toBe(annId);
    W.lobby.phase = "over";
    expect(await after(PARTY_LEAD.gameCheckMs)).toBe(annId);
    expect(await after(PARTY_LEAD.afterGameMs - 1)).toBe(annId);
    expect(await after(1)).toBe(boId);
    expect(W.lobby.asked).toBe(3);
  });

  it("back from a match its leader has left (their tab closed): the lead passes on 60 s after the match let them go, not at its end", async () => {
    const W = await world();
    const annWs = await W.hello(W.ann);
    await W.party.crowdInvited(W.ann, W.bo, "Bo", W.now + 600_000);
    expect(await sendInvite(W.sql, W.ann, W.bo, "crowdparty", "PRTY2", false, W.now)).toMatchObject({ ok: true });
    const boWs = await W.hello(W.bo);
    const record = () => (W.party as unknown as { record: { leaderId: string } }).record;
    const [annId, boId] = [W.welcome(annWs)!.memberId, W.welcome(boWs)!.memberId];
    Object.assign(record(), { state: "placed", placed: { lobby: "LOBBY", pass: "p", at: Date.now() } });
    for (const ws of [annWs, boWs]) await W.party.webSocketClose(ws as unknown as WebSocket);
    const after = async (ms: number) => (vi.setSystemTime(Date.now() + ms), await W.party.alarm(), record().leaderId);
    vi.setSystemTime(Date.now() + 60_000);
    W.lobby.phase = "playing";
    await W.hello(W.bo);
    expect(await after(0)).toBe(annId);
    // (Someone else out of it changes nothing: the leader is who's asked about.)
    W.lobby.out = { [W.bo]: Date.now() };
    expect(await after(PARTY_LEAD.gameCheckMs)).toBe(annId);
    W.lobby.out = { [W.ann]: Date.now() };
    expect(await after(PARTY_LEAD.gameCheckMs)).toBe(annId);
    expect(await after(PARTY_LEAD.afterGameMs - PARTY_LEAD.gameCheckMs - 1)).toBe(annId);
    expect(await after(1)).toBe(boId);
  });

  it("a Squads party the same way: the first ask sets a real alarm; a game that ended long ago holds the lead no longer; a lobby out of reach for five minutes counts as over, for 25 s not (Dec 30)", async () => {
    let answer: () => { is: "on" | "over"; at?: number } = () => ({ is: "on" });
    const f = fakeCtx();
    const party = new SquadsParty(f.ctx, { SQUADS: { idFromName: (c: string) => c, get: () => ({ partyState: async () => answer() }) } } as never);
    await f.loaded();
    expect(await party.create("SQPTY", "q", 60_000)).toBe(true);
    const hello = async (name: string, token?: string) => {
      const ws = new FakeSocket();
      ws.serializeAttachment({ name });
      f.ctx.acceptWebSocket(ws as unknown as WebSocket);
      await party.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", v: SQUADS_PROTOCOL, device: "phone", ...(token ? { token } : {}) }));
      return { ws, ...(ws.sent.find((m) => (m as { t: string }).t === "welcome") as unknown as { memberId: string; token: string }) };
    };
    const [ann, bo] = [await hello("Ann"), await hello("Bo")];
    const record = () => (party as unknown as { record: { leaderId: string; placed?: { at: number }; overAt?: number } }).record;
    const play = async () => {
      Object.assign(record(), { state: "placed", leaderId: ann.memberId, placed: { lobby: "SQLOB", pass: "p", at: Date.now() } });
      for (const ws of f.ctx.getWebSockets()) {
        ws.close(1000);
        await party.webSocketClose(ws);
      }
      vi.setSystemTime(Date.now() + 40 * 60_000);
      await hello("Bo", bo.token);
    };
    const after = async (ms: number) => (vi.setSystemTime(Date.now() + ms), await party.alarm(), record().leaderId);
    await play();
    expect(await after(0)).toBe(ann.memberId);
    answer = () => ({ is: "over", at: Date.now() - 30 * 60_000 });
    expect(await after(PARTY_LEAD.gameCheckMs)).toBe(bo.memberId);

    await play();
    answer = () => {
      throw new Error("gone");
    };
    expect(await after(0)).toBe(ann.memberId);
    for (let i = 0; i < 29; i++) expect(await after(PARTY_LEAD.gameCheckMs)).toBe(ann.memberId);
    expect(record().overAt! < record().placed!.at).toBe(true);
    expect(await after(PARTY_LEAD.gameCheckMs)).toBe(ann.memberId);
    expect(record().overAt).toBe(Date.now());
    expect(await after(PARTY_LEAD.afterGameMs)).toBe(bo.memberId);
  });
});
