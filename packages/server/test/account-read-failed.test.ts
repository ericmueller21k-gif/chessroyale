import { afterEach, describe, expect, it, vi } from "vitest";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * An account read that fails is never taken for "signed out" (Dec 22, the review of #1630): one failed read as a player reconnected told
 * them to sign in and ended their Squads match for good. Every room answers 503 before it takes the socket, so the app asks the room's
 * status and tries again, and a route that tells someone signed out so answers 503 too.
 */
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const { default: worker } = await import("../src/index.ts");
const { Lobby } = await import("../src/lobby-do.ts");
const { SquadsLobby, SquadsParty } = await import("../src/squads-do.ts");
const { DuelGame } = await import("../src/duel-do.ts");

/** A database that answers nothing. */
const downDb = (why = "D1_ERROR: Network connection lost.") => ({
  prepare: () => {
    throw new Error(why);
  },
  batch: async () => {
    throw new Error(why);
  },
});

afterEach(() => vi.unstubAllGlobals());

describe("an account read that fails", () => {
  it("every room answers 503 and takes no socket: the 50 v 50, Squads, a party and the 1 v 1", async () => {
    vi.stubGlobal("WebSocketPair", function () {
      return [{}, { serializeAttachment() {}, accept() {}, close() {} }];
    });
    for (const [name, Room, path] of [
      ["the 50 v 50", Lobby, "lobby/ABCDE/ws"],
      ["Squads", SquadsLobby, "squads/lobby/ABCDE/ws"],
      ["a party", SquadsParty, "tower/party/ABCDE/ws"],
      ["the 1 v 1", DuelGame, "1v1/game/ABCDE/ws"],
      ["a watched 1 v 1", DuelGame, "1v1/game/ABCDE/ws?watch=1"],
    ] as const) {
      const taken: unknown[] = [];
      const ctx = {
        storage: { get: async () => undefined, list: async () => new Map(), put: async () => undefined, setAlarm: async () => undefined, deleteAlarm: async () => undefined },
        getWebSockets: () => [],
        acceptWebSocket: (ws: unknown) => void taken.push(ws),
        setWebSocketAutoResponse() {},
        waitUntil() {},
        blockConcurrencyWhile: (fn: () => Promise<unknown>) => fn(),
      };
      const room = new (Room as unknown as new (c: unknown, e: unknown) => { fetch(r: Request): Promise<Response> })(ctx, { DB: downDb() });
      await new Promise((r) => setTimeout(r));
      // (A match under way, as far as its door asks.)
      Object.assign(room, { record: { accounts: { p1: "u1" }, players: { w: { uid: "u1" }, b: { uid: "u2" } }, town: true }, closeIfDue: async () => false });
      const res = await room.fetch(new Request(`https://hunchess.test/api/${path}`, { headers: { Upgrade: "websocket", cookie: "hc_session=abc" } }));
      expect(res.status, name).toBe(503);
      expect(taken, name).toEqual([]);
    }
  });

  it("the watch, Santa's prize and the Snowman's quest and wall answer 503, and someone truly signed out hears what they did", async () => {
    const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
    let ip = 0;
    const ask = (DB: unknown, path: string, method = "GET", headers: Record<string, string> = {}) =>
      worker.fetch(new Request(`https://hunchess.test${path}`, { method, headers: { "cf-connecting-ip": `10.7.0.${++ip}`, ...headers } }), { DB } as never, ctx);
    const cookie = { cookie: "hc_session=abc" };
    for (const [path, method, headers] of [
      ["/api/1v1/game/ABCDE/ws?watch=1", "GET", { Upgrade: "websocket" }],
      ["/api/dungeon/santa", "GET", {}],
      ["/api/dungeon/snowman", "GET", {}],
      ["/api/dungeon/snowman/wall", "POST", {}],
    ] as const)
      expect((await ask(downDb(), path, method, { ...cookie, ...headers })).status, path).toBe(503);
    // (Overloaded: "busy", which the app asks again by itself. account.ts `api`.)
    for (const path of ["/api/dungeon/santa", "/api/dungeon/snowman"]) {
      const res = await ask(downDb("D1_ERROR: D1 DB is overloaded. Requests queued for too long."), path, "GET", cookie);
      expect([res.status, await res.json()], path).toEqual([503, expect.objectContaining({ busy: true })]);
    }
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    await createGuest(sql, Date.now(), "Gus");
    expect(await (await ask(d1, "/api/dungeon/santa")).json()).toEqual({ prize: "open" });
    expect(await (await ask(d1, "/api/dungeon/snowman")).json()).toMatchObject({ signedIn: false });
    expect((await ask(d1, "/api/dungeon/snowman/wall", "POST")).status).toBe(401);
  });
});
