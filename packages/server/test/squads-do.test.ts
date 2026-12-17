import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOBBY_LIFE, SQUADS_LOBBY } from "@chessroyale/core";
import { SQUADS_PROTOCOL, squadsLegalMoves, type SquadsServerMessage } from "@chessroyale/chess/squads";
import { Matchmaker } from "../src/matchmaker.ts";
import { SquadsLobby } from "../src/squads-do.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ serverScoreAt: async () => null }));
import { type SquadsRecord } from "../src/squads-lobby.ts";

/**
 * The Squads lobby's Durable Object (squads-do.ts) on a fake runtime: it stores each match under its own key and only
 * the ones that changed, picks up where it was after a restart, keeps its alarm on the next thing due, and closes
 * itself (everything deleted) once its results have been up long enough.
 */

class FakeSocket {
  sent: SquadsServerMessage[] = [];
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
  last<T extends SquadsServerMessage["t"]>(t: T) {
    return [...this.sent].reverse().find((m) => m.t === t) as Extract<SquadsServerMessage, { t: T }> | undefined;
  }
}

function runtime() {
  const store = new Map<string, unknown>();
  let alarm: number | null = null;
  const sockets: FakeSocket[] = [];
  const writes: string[][] = [];
  const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const storage = {
    async get(k: string | string[]) {
      if (Array.isArray(k)) return new Map(k.filter((x) => store.has(x)).map((x) => [x, clone(store.get(x))]));
      return clone(store.get(k));
    },
    async put(k: string | Record<string, unknown>, v?: unknown) {
      const entries = typeof k === "string" ? { [k]: v } : k;
      writes.push(Object.keys(entries));
      for (const [key, val] of Object.entries(entries)) store.set(key, clone(val));
    },
    async setAlarm(t: number) {
      alarm = t;
    },
    async deleteAlarm() {
      alarm = null;
    },
    async deleteAll() {
      store.clear();
    },
  };
  let loading: Promise<unknown> = Promise.resolve();
  const ctx = {
    storage,
    getWebSockets: () => sockets.filter((s) => s.closed === null),
    acceptWebSocket: (ws: FakeSocket) => void sockets.push(ws),
    waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined),
    blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
  };
  const make = async () => {
    const lobby = new SquadsLobby(ctx as unknown as DurableObjectState, {} as never);
    await loading;
    return lobby;
  };
  /** A socket that has connected (the request's checks done: a signed-in person, or a test player). */
  const socket = (attached: Record<string, unknown> = {}) => {
    const ws = new FakeSocket();
    ws.serializeAttachment(attached);
    sockets.push(ws);
    return ws;
  };
  return {
    store,
    writes,
    make,
    socket,
    get alarm() {
      return alarm;
    },
  };
}

const send = (lobby: SquadsLobby, ws: FakeSocket, msg: object) => lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(10_000_000);
});
afterEach(() => vi.useRealTimers());

describe("the Squads lobby's Durable Object", () => {
  it("a test lobby at the final: stored apart by match, restored after a restart, to its results, then closed", async () => {
    const rt = runtime();
    let lobby = await rt.make();
    expect(await lobby.create("SQUAD", { fillAt: Date.now() + 5_000, test: { start: 2 }, keepMs: 30_000 })).toEqual([]);
    expect(rt.alarm).toBe(Date.now() + 5_000);
    const ws = rt.socket({ test: true });
    await send(lobby, ws, { t: "hello", v: SQUADS_PROTOCOL, name: "Ann" });
    const welcome = ws.last("welcome")!;
    expect(welcome).toMatchObject({ v: SQUADS_PROTOCOL, code: "SQUAD", test: true });
    expect(await lobby.status()).toEqual({ phase: "waiting" });
    // Its alarms, as the runtime would ring them.
    const ring = async (until: () => boolean, limit = 50_000) => {
      for (let i = 0; i < limit && !until(); i++) {
        if (rt.alarm === null) throw new Error("no alarm");
        vi.setSystemTime(Math.max(Date.now(), rt.alarm));
        await lobby.alarm();
      }
    };
    await ring(() => !!rt.store.get("m:r2m0"));
    // The final is stored under its own key; nothing else is a match yet.
    expect([...rt.store.keys()].filter((k) => k.startsWith("m:"))).toEqual(["m:r2m0"]);
    await ring(() => ws.sent.some((m) => m.t === "turn"));
    // A restart (the object was evicted): it picks up where it was.
    lobby = await rt.make();
    expect(await lobby.status()).toEqual({ phase: "bracket" });
    // A person's choice after the restart lands in the stored half.
    const turn = ws.last("turn")!;
    const duty = turn.current.duties.find((d) => d.players.includes(welcome.playerId));
    type Stored = { half: { inputs: { choices: Record<string, string> } } | null; m: { boards: { fen: string }[] } };
    const stored = () => rt.store.get("m:r2m0") as Stored;
    if (duty && stored().half) {
      const move = squadsLegalMoves(stored().m.boards[duty.board]!.fen)[0]!;
      await send(lobby, ws, { t: "choose", key: turn.key, seq: turn.current.seq, move });
      expect(stored().half!.inputs.choices[welcome.playerId]).toBe(move);
    }
    // Each store writes the lobby and only the matches that changed.
    expect(rt.writes.every((w) => w.every((k) => k === "lobby" || k.startsWith("m:")))).toBe(true);
    // "Next round" (a test player) ends the final: results.
    await send(lobby, ws, { t: "nextRound" });
    expect(await lobby.status()).toEqual({ phase: "results" });
    expect(ws.last("results")).toBeDefined();
    // Its results stay up (here 30 s, a test's keep), then it closes: everyone told, everything deleted.
    expect(rt.alarm).toBe(Date.now() + 30_000);
    vi.setSystemTime(Date.now() + 30_000);
    await lobby.alarm();
    expect(ws.last("closed")).toMatchObject({ reason: "ended" });
    expect(rt.store.size).toBe(0);
    expect(await lobby.status()).toBeNull();
  }, 60_000);

  it("fair play's picks are stored under their own key, only when picks were added, and come back after a restart", async () => {
    const rt = runtime();
    let lobby = await rt.make();
    await lobby.create("FAIRS", { fillAt: Date.now() + 60_000 });
    const ws = rt.socket({ test: true });
    await send(lobby, ws, { t: "hello", v: SQUADS_PROTOCOL, name: "Ann" });
    const rec = (lobby as unknown as { record: SquadsRecord }).record;
    const picks = { p1: [{ ply: 20, fen: "8/8/8/8/8/8/8/K6k w - - 0 11", move: "a1a2", best: "a1a2", loss: 0, bestExp: 0.5, near: 1, gap: 3, crowd: 0, crowdFound: 0, thinkMs: 900, away: 0, legal: 3 }] };
    rec.fair = picks;
    rec.fairV = 1;
    rt.writes.length = 0;
    await send(lobby, ws, { t: "sync" });
    expect(rt.writes).toEqual([["lobby", "fair"]]);
    expect(rt.store.get("fair")).toEqual(picks);
    expect((rt.store.get("lobby") as SquadsRecord).fair).toBeUndefined();
    // A message that records no pick leaves them be.
    await send(lobby, ws, { t: "sync" });
    expect(rt.writes.at(-1)).toEqual(["lobby"]);
    lobby = await rt.make();
    expect((lobby as unknown as { record: SquadsRecord }).record.fair).toEqual(picks);
  });

  it("a lobby nobody fills closes after LOBBY_LIFE's idle time; its code is free again", async () => {
    const rt = runtime();
    const lobby = await rt.make();
    await lobby.create("IDLE2", { fillAt: Date.now() + 60_000, reserve: [{ size: 1, pass: "" }] });
    expect(await lobby.create("IDLE2", { fillAt: null })).toBe(false);
    // (The fill time comes with nobody there: it waits.)
    vi.setSystemTime(Date.now() + 61_000);
    await lobby.alarm();
    expect(await lobby.status()).toEqual({ phase: "waiting" });
    vi.setSystemTime(Date.now() + LOBBY_LIFE.lobbyIdleMinutes * 60_000);
    expect(await lobby.status()).toBeNull();
    expect(await lobby.create("IDLE2", { fillAt: null })).toEqual([]);
  });

  it("a guest where sign-in is needed, or a banned account, is refused on hello", async () => {
    const rt = runtime();
    const lobby = await rt.make();
    await lobby.create("GUEST", { fillAt: Date.now() + 60_000 });
    const guest = rt.socket({ guest: true });
    await send(lobby, guest, { t: "hello", v: SQUADS_PROTOCOL, name: "G" });
    expect(guest.last("error")!.message).toMatch(/Sign in/);
    expect(guest.closed).toBe(1008);
    const banned = rt.socket({ banned: true });
    await send(lobby, banned, { t: "hello", v: SQUADS_PROTOCOL, name: "B" });
    expect(banned.last("error")).toMatchObject({ banned: true });
    void SQUADS_LOBBY;
  });

  it("a matchmade lobby seats newcomers from its own side of the engine pool only (a party's members by its pass)", async () => {
    const rt = runtime();
    const lobby = await rt.make();
    // (The engine pool's queue made it: #618's review, m4. A party with a pooled member queued there, its clean members too.)
    await lobby.create("POOLS", { fillAt: Date.now() + 60_000, reserve: [{ size: 2, pass: "PARTY1" }], engine: true });
    const told = async (attached: Record<string, unknown>, party?: string) => {
      const ws = rt.socket(attached);
      await send(lobby, ws, { t: "hello", v: SQUADS_PROTOCOL, name: "P", ...(party ? { party } : {}) });
      return ws.last("error")?.message ?? (ws.last("welcome") ? "seated" : "nothing");
    };
    expect(await told({ userId: "clean", pooled: false })).toBe("This match has already started.");
    expect(await told({ userId: "cheat", pooled: true })).toBe("seated");
    expect(await told({ userId: "friend", pooled: false }, "PARTY1")).toBe("seated");
    // (A read that failed lets them in, as a ban's does.)
    expect(await told({ userId: "unknown", pooled: null })).toBe("seated");
    const usual = runtime();
    const clean = await usual.make();
    await clean.create("CLEAN", { fillAt: Date.now() + 60_000 });
    const ws = usual.socket({ userId: "cheat", pooled: true });
    await send(clean, ws, { t: "hello", v: SQUADS_PROTOCOL, name: "P" });
    expect(ws.last("error")?.message).toBe("This match has already started.");
  });

  it("the matchmaker's holds: a solo player's account holds one seat here, however many of its tickets are placed; a party and a ticket with no account hold as before", async () => {
    const rt = runtime();
    const lobby = await rt.make();
    const held = () => (rt.store.get("lobby") as SquadsRecord).solos.filter((t) => t > Date.now()).length;
    const solo = { size: 1, pass: "" };
    // A batch with two of Ann's tickets and one of Bo's: all three placed, two seats held.
    expect(await lobby.create("HOLDS", { fillAt: Date.now() + 60_000, reserve: [solo, solo, solo], reserveFor: ["ann", "ann", "bo"] })).toEqual([0, 1, 2]);
    expect(held()).toBe(2);
    // Ann presses over and over (each press a new ticket once her last was placed): placed here every time, nothing more held.
    for (let i = 0; i < 40; i++) expect(await lobby.reserve([solo], 20_000, ["ann"])).toEqual([0]);
    expect(held()).toBe(2);
    // A ticket with no account and a party's hold as before; the party's leader's account plays no part.
    expect(await lobby.reserve([solo, solo, { size: 2, pass: "DUO" }], 20_000, [null, null, "ann"])).toEqual([0, 1, 2]);
    expect(held()).toBe(4);
    expect(Object.values((rt.store.get("lobby") as SquadsRecord).parties).map((p) => p.size)).toEqual([2]);
    // The other seats are everyone else's: 32 seats, 6 taken or held, so 26 more accounts fit and the 27th doesn't.
    const others = Array.from({ length: 27 }, (_, i) => `u${i}`);
    expect(await lobby.reserve(others.map(() => solo), 20_000, others)).toEqual(Array.from({ length: 26 }, (_, i) => i));
    expect(held()).toBe(30);
    // Full of players on their way, Ann's next ticket is still placed here (her seat is held already).
    expect(await lobby.reserve([solo, solo], 20_000, ["ann", "late"])).toEqual([0]);
    // Ann takes her seat: one promised seat goes with it. Seated, her tickets (a second tab) are placed here holding nothing.
    await send(lobby, rt.socket({ userId: "ann" }), { t: "hello", v: SQUADS_PROTOCOL, name: "Ann" });
    expect(held()).toBe(29);
    expect(await lobby.reserve([solo], 20_000, ["ann"])).toEqual([0]);
    expect(held()).toBe(29);
    // Bo never came. His hold over, his next ticket holds a seat again, once.
    vi.setSystemTime(Date.now() + 21_000);
    expect(held()).toBe(0);
    expect(await lobby.reserve([solo], 20_000, ["bo"])).toEqual([0]);
    expect(await lobby.reserve([solo], 20_000, ["bo"])).toEqual([0]);
    expect(held()).toBe(1);
    // About to fill, it takes nobody, the seated Ann included: her PLAY after this match gets a new lobby.
    vi.setSystemTime(10_000_000 + 59_000);
    expect(await lobby.reserve([solo, solo], 20_000, ["ann", "bo"])).toEqual([]);
  });

  it("through the matchmaker: one account pressing PLAY 40 times holds one seat of the filling lobby, and 31 other players still share it", async () => {
    // The real matchmaker over real Squads lobby objects, one per code.
    const made = new Map<string, { rt: ReturnType<typeof runtime>; lobby: Promise<SquadsLobby> }>();
    const at = (code: string) => {
      if (!made.has(code)) {
        const rt = runtime();
        made.set(code, { rt, lobby: rt.make() });
      }
      return made.get(code)!;
    };
    const ns = {
      idFromName: (name: string) => name,
      get: (code: string) => ({
        create: async (...a: Parameters<SquadsLobby["create"]>) => (await at(code).lobby).create(...a),
        reserve: async (...a: Parameters<SquadsLobby["reserve"]>) => (await at(code).lobby).reserve(...a),
      }),
    };
    const store = new Map<string, unknown>();
    const ctx = { storage: { get: async (k: string) => store.get(k), put: async (k: string, v: unknown) => void store.set(k, v), delete: async (k: string) => store.delete(k), list: async () => new Map() }, blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn() };
    const mm = new (class extends Matchmaker {
      protected override holdMs = 500;
    })(ctx as unknown as DurableObjectState, { SQUADS: ns } as never);
    const play = async (uid: string) => {
      const a = await mm.next({}, 60_000, { squads: true }, null, { size: 1, pass: "", uid });
      if (!("code" in a)) throw new Error("not seated");
      return a.code;
    };
    const held = (code: string) => (at(code).rt.store.get("lobby") as SquadsRecord).solos.filter((t) => t > Date.now()).length;
    const first = await play("ann");
    for (let i = 0; i < 39; i++) expect(await play("ann")).toBe(first);
    expect(held(first)).toBe(1);
    // (A seat per ticket: her 32nd press took the lobby's last seat, and every player after her opened a lobby of their own.)
    const codes = await Promise.all(Array.from({ length: 31 }, (_, i) => play(`u${i}`)));
    expect(codes.every((c) => c === first)).toBe(true);
    expect(held(first)).toBe(32);
    expect(made.size).toBe(1);
    // The lobby is promised to 32 accounts: the next one opens a new lobby.
    expect(await play("zed")).not.toBe(first);
  });

  it("a seat takes its account's name, whatever the device asks for (a moderator's reset sticks); no account's name: the device's", async () => {
    const rt = runtime();
    const lobby = await rt.make();
    await lobby.create("NAMES", { fillAt: Date.now() + 60_000 });
    // (The account's name comes with the socket: whoIsAsking reads it with the session as they connect.)
    await send(lobby, rt.socket({ userId: "u1", name: "Player" }), { t: "hello", v: SQUADS_PROTOCOL, name: "Rude Name" });
    await send(lobby, rt.socket({}), { t: "hello", v: SQUADS_PROTOCOL, name: "Ann" });
    expect((rt.store.get("lobby") as { humans: { name: string }[] }).humans.map((h) => h.name)).toEqual(["Player", "Ann"]);
  });
});
