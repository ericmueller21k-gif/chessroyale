import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ItemLook } from "@chessroyale/core";
import { SQUADS_PROTOCOL, type PartyServerMessage } from "@chessroyale/chess/squads";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { equipLocker } from "../src/locker.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import type { SquadsRecord } from "../src/squads-lobby.ts";
import { counting } from "./arrival-fixture.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
const { Lobby } = await import("../src/lobby-do.ts");
const { SquadsLobby, SquadsParty } = await import("../src/squads-do.ts");

/**
 * Audit job D (Dec 6): what a player wears in a lobby, a Squads lobby and a Boss Battle or Battle Tower party is read from their
 * locker on the server, never taken from the device. Before, each hello (and a party's "look") took `look` from the app and only
 * checked the item existed, so a modified app showed everyone a crown it never owned.
 */

class FakeSocket {
  sent: { t: string }[] = [];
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

/** A Durable Object's fake runtime, with D1 (the locker). */
async function runtime() {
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
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const socket = (attached: Record<string, unknown>) => {
    const ws = new FakeSocket();
    ws.serializeAttachment(attached);
    sockets.push(ws);
    return ws;
  };
  return { ctx: ctx as unknown as DurableObjectState, env: { DB: d1 } as never, sql, store, socket, loaded: () => loading };
}

async function account(sql: Sql, name: string): Promise<string> {
  const g = await createGuest(sql, 1000, name);
  return (await signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, 1000)).id;
}

/** `userId` gets an item (`id`, of `def`) and wears it. */
async function wear(sql: Sql, userId: string, id: string, def: string, slot: string) {
  await sql.run("INSERT INTO items (id, user_id, def, color, blemish, seed, crate, created_at) VALUES (?, ?, ?, 'cobalt', 12, 7, 'test', 900)", id, userId, def);
  expect((await equipLocker(sql, userId, slot, id)).ok).toBe(true);
}

/** What a modified app claims to wear: a crown and a snowman suit nobody here owns. */
const CLAIMED = { head: { def: "fire-ice-crown", color: "red", blemish: 0, seed: 1 }, skin: { def: "snowman", color: "red", blemish: 0, seed: 1 } };
const PARTY_HAT: ItemLook = { head: { def: "party-hat", color: "cobalt", blemish: 12, seed: 7 } };
const WIZARD_HAT: ItemLook = { head: { def: "wizard-hat", color: "cobalt", blemish: 12, seed: 7 } };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(10_000_000);
});
afterEach(() => vi.useRealTimers());

describe("what a player wears comes from their locker, never the device (audit job D)", () => {
  it("a lobby's hello reads who's joining in one trip of four statements (their account, items, chat ban and look: arrival.test.ts's guard, for the socket)", async () => {
    const rt = await runtime();
    const { db, n } = counting((rt.env as { DB: D1Database }).DB);
    await ensureSchema(rt.sql, db);
    const lobby = new Lobby(rt.ctx, { DB: db } as never);
    await rt.loaded();
    await lobby.create("LOOKS");
    const ws = rt.socket({ userId: await account(rt.sql, "Ann"), guest: false, banned: false });
    Object.assign(n, { statements: 0, trips: 0 });
    await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", name: "Ann", device: "computer" }));
    expect(n).toMatchObject({ statements: 4, trips: 1 });
  });
  it("a lobby (raids, 50 v 50, boss battles): the hello's look is ignored; a reconnect reads the locker again", async () => {
    const rt = await runtime();
    const lobby = new Lobby(rt.ctx, rt.env);
    await rt.loaded();
    await lobby.create("LOOKS");
    const [ann, bo] = [await account(rt.sql, "Ann"), await account(rt.sql, "Bo")];
    await wear(rt.sql, ann, "hat-1", "party-hat", "head");
    const hello = async (name: string, userId: string | undefined, token?: string) => {
      const ws = rt.socket({ userId, guest: false, banned: false });
      await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", name, device: "computer", look: CLAIMED, ...(token ? { token } : {}) }));
      return ws;
    };
    const annWs = await hello("Ann", ann);
    const boWs = await hello("Bo", bo);
    await hello("Cy", undefined);
    const looks = () => Object.fromEntries((rt.store.get("lobby") as LobbyRecord).humans.map((h) => [h.name, h.look]));
    expect(looks()).toEqual({ Ann: PARTY_HAT, Bo: {}, Cy: {} });
    // Every look of Ann's that Bo was sent (everyone's, as he joined): her party hat, never the crown.
    const lobbies = boWs.sent.filter((m) => m.t === "lobby") as unknown as { players: { name: string; look?: ItemLook }[] }[];
    const annSeen = lobbies.flatMap((l) => l.players.filter((p) => p.name === "Ann" && p.look).map((p) => p.look));
    expect(annSeen.length).toBeGreaterThan(0);
    expect(annSeen.every((l) => JSON.stringify(l) === JSON.stringify(PARTY_HAT))).toBe(true);
    // Ann changes hats and comes back (a reload): the new one, read again; still never the claim.
    await wear(rt.sql, ann, "hat-2", "wizard-hat", "head");
    const token = (annWs.sent.find((m) => m.t === "welcome") as { token?: string }).token!;
    await hello("Ann", ann, token);
    expect(looks().Ann).toEqual(WIZARD_HAT);
    // A reconnect whose read fails keeps the seat's look.
    await rt.sql.run("DROP TABLE equipped_items");
    await hello("Ann", ann, token);
    expect(looks().Ann).toEqual(WIZARD_HAT);
  });

  it("a Squads lobby: the hello's look is ignored", async () => {
    const rt = await runtime();
    const lobby = new SquadsLobby(rt.ctx, rt.env);
    await rt.loaded();
    await lobby.create("SQUAD", { fillAt: Date.now() + 60_000 });
    const [ann, bo] = [await account(rt.sql, "Ann"), await account(rt.sql, "Bo")];
    await wear(rt.sql, ann, "hat-1", "party-hat", "head");
    for (const [name, userId] of [["Ann", ann], ["Bo", bo]] as const) {
      const ws = rt.socket({ userId, name });
      await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", v: SQUADS_PROTOCOL, name, device: "computer", look: CLAIMED }));
      expect(ws.sent.some((m) => m.t === "welcome")).toBe(true);
    }
    const looks = Object.fromEntries((rt.store.get("lobby") as SquadsRecord).humans.map((h) => [h.name, h.look]));
    expect(looks).toEqual({ Ann: PARTY_HAT, Bo: {} });
  });

  it("a Boss Battle party: the hello's look and a \"look\" update are ignored; the update reads the locker again", async () => {
    const rt = await runtime();
    const party = new SquadsParty(rt.ctx, rt.env);
    await rt.loaded();
    expect(await party.create("PARTY", "", 0, "boss")).toBe(true);
    const [ann, bo] = [await account(rt.sql, "Ann"), await account(rt.sql, "Bo")];
    await wear(rt.sql, ann, "hat-1", "party-hat", "head");
    const send = (ws: FakeSocket, msg: object) => party.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
    const annWs = rt.socket({ userId: ann, name: "Ann" });
    const boWs = rt.socket({ userId: bo, name: "Bo" });
    await send(annWs, { t: "hello", v: SQUADS_PROTOCOL, look: CLAIMED });
    await send(boWs, { t: "hello", v: SQUADS_PROTOCOL, look: CLAIMED });
    // What each sees of the other: Ann's party hat; Bo in nothing.
    const seenBy = (ws: FakeSocket) => {
      const view = (ws.sent as PartyServerMessage[]).filter((m) => m.t === "party").at(-1) as Extract<PartyServerMessage, { t: "party" }>;
      return Object.fromEntries(view.party.members.map((m) => [m.name, (m as { look?: ItemLook }).look ?? null]));
    };
    expect(seenBy(boWs)).toEqual({ Ann: PARTY_HAT, Bo: null });
    // A "look" message changes nothing: neither one claiming the crown, nor one sent after a real change in the locker (the new hat
    // shows at the next hello).
    await send(boWs, { t: "look", look: CLAIMED });
    await send(annWs, { t: "look", look: CLAIMED });
    expect(seenBy(annWs)).toEqual({ Ann: PARTY_HAT, Bo: null });
    await wear(rt.sql, ann, "hat-2", "wizard-hat", "head");
    await send(annWs, { t: "look", look: CLAIMED });
    expect(seenBy(boWs)).toEqual({ Ann: PARTY_HAT, Bo: null });
  });

  it("a Battle Tower party: the hello's look is ignored", async () => {
    const rt = await runtime();
    const party = new SquadsParty(rt.ctx, rt.env);
    await rt.loaded();
    expect(await party.create("TOWER", "", 0, "tower")).toBe(true);
    const ann = await account(rt.sql, "Ann");
    await wear(rt.sql, ann, "hat-1", "party-hat", "head");
    const ws = rt.socket({ userId: ann, name: "Ann" });
    await party.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", v: SQUADS_PROTOCOL, look: CLAIMED }));
    const view = (ws.sent as PartyServerMessage[]).filter((m) => m.t === "party").at(-1) as Extract<PartyServerMessage, { t: "party" }>;
    expect((view.party.members[0] as { look?: ItemLook }).look).toEqual(PARTY_HAT);
  });

  // (The review of audit D, m5: the three cases it found untested.)
  it("a 50 v 50 party: the hello's look is ignored", async () => {
    const rt = await runtime();
    const party = new SquadsParty(rt.ctx, rt.env);
    await rt.loaded();
    expect(await party.create("CROWD", "", 0, "crowd")).toBe(true);
    const ann = await account(rt.sql, "Ann");
    await wear(rt.sql, ann, "hat-1", "party-hat", "head");
    const ws = rt.socket({ userId: ann, name: "Ann" });
    await party.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", v: SQUADS_PROTOCOL, look: CLAIMED }));
    const view = (ws.sent as PartyServerMessage[]).filter((m) => m.t === "party").at(-1) as Extract<PartyServerMessage, { t: "party" }>;
    expect((view.party.members[0] as { look?: ItemLook }).look).toEqual(PARTY_HAT);
  });

  it("a lobby: an admin wearing an admin copy shows it; a new seat whose locker read fails wears nothing, never the claim", async () => {
    const rt = await runtime();
    const lobby = new Lobby(rt.ctx, rt.env);
    await rt.loaded();
    await lobby.create("LOOKS");
    const [dee, ann] = [await account(rt.sql, "Dee"), await account(rt.sql, "Ann")];
    expect((await equipLocker(rt.sql, dee, "head", "admin:fire-ice-crown", true)).ok).toBe(true);
    const hello = (name: string, userId: string, admin: boolean) =>
      lobby.webSocketMessage(rt.socket({ userId, guest: false, banned: false, admin }) as unknown as WebSocket, JSON.stringify({ t: "hello", name, device: "computer", look: CLAIMED }));
    const looks = () => Object.fromEntries((rt.store.get("lobby") as LobbyRecord).humans.map((h) => [h.name, h.look]));
    await hello("Dee", dee, true);
    expect(looks().Dee).toEqual({ head: { def: "fire-ice-crown", color: "red", blemish: 0, seed: 1 } });
    await wear(rt.sql, ann, "hat-1", "party-hat", "head");
    await rt.sql.run("DROP TABLE equipped_items");
    await hello("Ann", ann, false);
    expect(looks().Ann).toEqual({});
  });
});
