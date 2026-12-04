import { afterEach, describe, expect, it, vi } from "vitest";
import { CHAT_MOD, modeSettings } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { decideChat } from "../src/chat-mod.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { Lobby } from "../src/lobby-do.ts";

/**
 * Chat moderation in a lobby's Durable Object (lobby-do.ts; docs/decisions/2026-10-16-chat-moderation.md): it reads a
 * player's chat ban as they join and again at most every CHAT_MOD.recheckMs as they chat, a read that fails never
 * stops them joining or chatting, and a seat takes its account's name (so a moderator's reset sticks).
 */

class FakeSocket {
  sent: { t: string; reason?: string; message?: string; playerId?: string; token?: string; line?: { say: string; text?: string } }[] = [];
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

async function account(sql: Sql, name: string): Promise<string> {
  const guest = await createGuest(sql, Date.now(), name);
  return (await signInWithIdentity(sql, guest.user, "email", `${name.toLowerCase()}@example.com`, {}, Date.now())).id;
}

/** A private Crowd lobby's Durable Object on a fake runtime, with D1. */
async function lobby() {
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
  const lobby = new Lobby(ctx as unknown as DurableObjectState, { DB: d1 } as never);
  await loading;
  await lobby.create("CHATS", JSON.parse(JSON.stringify(modeSettings("crowd", { augments: false }))) as LobbyRecord["overrides"]);
  const record = () => store.get("lobby") as LobbyRecord;
  /**
   * A socket as the lobby marks it when it opens (lobby-do.ts `fetch`), before any hello. `marks`: a signed-in account's is `typer`; a
   * device too young's is `young`; a guest's has neither.
   */
  const open = (userId: string, marks: { typer?: true; young?: true } = { typer: true }) => {
    const ws = new FakeSocket();
    ws.serializeAttachment({ userId, guest: false, banned: false, ...marks });
    sockets.push(ws);
    return ws;
  };
  /** Someone joins on their account's socket, their device asking for `name` (`token`: back to a seat they hold, from another socket). */
  const join = async (name: string, userId: string, marks: { typer?: true; young?: true } = { typer: true }, token?: string) => {
    const ws = open(userId, marks);
    await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", name, device: "computer", ...(token ? { token } : {}) }));
    expect(ws.sent.some((m) => m.t === "welcome")).toBe(true);
    return ws;
  };
  const send = (ws: FakeSocket, msg: object) => lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
  const say = (ws: FakeSocket, line: string) => send(ws, { t: "chat", say: line });
  const type = (ws: FakeSocket, text: string) => send(ws, { t: "chat", say: "", text });
  const refused = (ws: FakeSocket) => ws.sent.filter((m) => m.t === "chatNo").map((m) => m.reason);
  /** Why each of this socket's lines was refused, in the words it was sent. */
  const told = (ws: FakeSocket) => ws.sent.filter((m) => m.t === "chatNo").map((m) => m.message);
  const heard = (ws: FakeSocket) => ws.sent.filter((m) => m.t === "chat").map((m) => m.line!.text ?? m.line!.say);
  const seat = (ws: FakeSocket) => ws.sent.find((m) => m.t === "welcome")!;
  return { sql, record, open, join, send, say, type, refused, told, heard, seat };
}

describe("a lobby's Durable Object: chat bans", () => {
  afterEach(() => vi.useRealTimers());

  it("a ban is read as they join: their first line is refused, and others' still reach them", async () => {
    const L = await lobby();
    const [ann, troll] = [await account(L.sql, "Ann"), await account(L.sql, "Troll")];
    await decideChat(L.sql, troll, { action: "ban", days: 1, reason: "spamming taunts" }, "admin:e", Date.now());
    const a = await L.join("Ann", ann);
    const t = await L.join("Troll", troll);
    await L.say(t, "gg");
    expect(L.refused(t)).toEqual(["mod"]);
    expect(L.heard(a)).toEqual([]);
    await L.say(a, "hi-all");
    expect(L.heard(t)).toEqual(["hi-all"]);
  });

  it("a ban decided after they joined reaches the lobby once CHAT_MOD.recheckMs has passed, as they chat; a lift the same way", async () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
    const L = await lobby();
    const troll = await account(L.sql, "Troll");
    const t = await L.join("Troll", troll);
    await decideChat(L.sql, troll, { action: "ban", days: "forever", reason: "slurs again and again" }, "admin:e", Date.now());
    // (Read as they joined, a moment ago: not read again yet.)
    await L.say(t, "gg");
    expect(L.refused(t)).toEqual([]);
    vi.advanceTimersByTime(CHAT_MOD.recheckMs);
    await L.say(t, "wow");
    expect(L.refused(t)).toEqual(["mod"]);
    await decideChat(L.sql, troll, { action: "lift", reason: "appealed by email" }, "admin:e", Date.now());
    vi.advanceTimersByTime(CHAT_MOD.recheckMs);
    await L.say(t, "oops");
    expect(L.refused(t)).toEqual(["mod"]);
    expect(L.heard(t)).toEqual(["gg", "oops"]);
  });

  it("a read that fails stops nothing: they join and chat", async () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
    const L = await lobby();
    const ann = await account(L.sql, "Ann");
    await L.sql.run("DROP TABLE chat_mod_log");
    const a = await L.join("Ann", ann);
    await L.say(a, "gg");
    vi.advanceTimersByTime(CHAT_MOD.recheckMs);
    await L.say(a, "wow");
    expect(L.refused(a)).toEqual([]);
    expect(L.heard(a)).toEqual(["gg", "wow"]);
  });

  it("a seat takes its account's name, whatever the device asks for (a moderator's reset sticks)", async () => {
    const L = await lobby();
    const troll = await account(L.sql, "Troll");
    await decideChat(L.sql, troll, { action: "reset", reason: "rude name" }, "admin:e", Date.now());
    await L.join("Rude Name", troll);
    expect(L.record().humans.map((h) => h.name)).toEqual(["Player"]);
  });
});

/**
 * Who may send in chat is each socket's own mark, set as it opens (typed-chat.ts `socketRefusal`; Dec 3, and the review of #1228, M1 and
 * S1): a guest's socket and a device too young's send nothing, typed or a quick line, whatever the same seat's other sockets are and
 * whether or not the socket said hello. Each refusal goes to the socket that sent, and nothing reaches the lobby.
 */
describe("a lobby's Durable Object: who may send in chat is each socket's own", () => {
  afterEach(() => vi.useRealTimers());

  /** A signed-in account with chat's opt-in on. */
  const chatter = async (L: Awaited<ReturnType<typeof lobby>>, name: string) => {
    const id = await account(L.sql, name);
    await L.sql.run("UPDATE users SET chat_on = 1 WHERE id = ?", id);
    return id;
  };

  it("a guest's socket and a device too young's send nothing, typed or a quick line, before or after turning chat on; they read", async () => {
    const L = await lobby();
    const a = await L.join("Ann", await chatter(L, "Ann"));
    const g = await L.join("Gus", (await createGuest(L.sql, Date.now(), "Gus")).user.id, {});
    const k = await L.join("Kid", await chatter(L, "Kid"), { young: true });
    for (const [ws, why] of [
      [g, "Sign in to chat."],
      [k, "Chat is read-only."],
    ] as const) {
      await L.say(ws, "gg");
      await L.say(ws, "px-crown");
      await L.type(ws, "hello");
      await L.send(ws, { t: "chatPrefs", typed: true });
      await L.say(ws, "wow");
      await L.type(ws, "hello again");
      expect(L.refused(ws)).toEqual(["typed", "typed", "typed", "typed", "typed"]);
      expect(L.told(ws)).toEqual([why, why, why, why, why]);
    }
    expect(L.heard(a)).toEqual([]);
    // They read what a player types, as anyone with chat on.
    await L.type(a, "hi all");
    expect(L.heard(g)).toEqual(["hi all"]);
    expect(L.heard(k)).toEqual(["hi all"]);
  });

  it("two sockets on one seat (S1): the too-young device's sends nothing whichever said hello last, and never stops the other typing", async () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
    const L = await lobby();
    const a = await L.join("Ann", await chatter(L, "Ann"));
    await L.send(a, { t: "chatPrefs", typed: true });
    const kid = await chatter(L, "Kid");
    // The too-young device first, then the same account from a device that isn't (a typer's hello last).
    const young = await L.join("Kid", kid, { young: true });
    const other = await L.join("Kid", kid, { typer: true }, L.seat(young).token);
    expect(L.seat(other).playerId).toBe(L.seat(young).playerId);
    await L.type(young, "from the young socket");
    await L.say(young, "gg");
    expect(L.told(young)).toEqual(["Chat is read-only.", "Chat is read-only."]);
    // (Its refusals are its own: the other device hears none of them, and Ann hears nothing.)
    expect(L.refused(other)).toEqual([]);
    expect(L.heard(a)).toEqual([]);
    await L.type(other, "from the other device");
    expect(L.heard(a)).toEqual(["from the other device"]);
    // The reverse: a too-young device's hello last. It still sends nothing, and the other device still types.
    const late = await L.join("Kid", kid, { young: true }, L.seat(young).token);
    vi.advanceTimersByTime(5_000);
    await L.type(late, "from the late young socket");
    await L.say(late, "wow");
    expect(L.told(late)).toEqual(["Chat is read-only.", "Chat is read-only."]);
    await L.type(other, "still typing");
    expect(L.refused(other)).toEqual([]);
    expect(L.heard(a)).toEqual(["from the other device", "still typing"]);
  });

  it("a socket that never said hello sends nothing (M1): a guest's or a too-young device's is told why, a typer's has no seat yet", async () => {
    const L = await lobby();
    const a = await L.join("Ann", await chatter(L, "Ann"));
    const kid = await chatter(L, "Kid");
    const k = L.open(kid, { young: true });
    const g = L.open(kid, {});
    const t = L.open(kid);
    for (const ws of [k, g, t]) {
      await L.say(ws, "gg");
      await L.type(ws, "hello");
    }
    expect(L.told(k)).toEqual(["Chat is read-only.", "Chat is read-only."]);
    expect(L.told(g)).toEqual(["Sign in to chat.", "Sign in to chat."]);
    expect(t.sent).toEqual([]);
    expect(L.heard(a)).toEqual([]);
  });
});
