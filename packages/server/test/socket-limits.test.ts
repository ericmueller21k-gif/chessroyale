import { afterEach, describe, expect, it, vi } from "vitest";
import { SOCKET_LIMITS, modeSettings } from "@chessroyale/core";
import { legalMoves } from "@chessroyale/chess";
import { createGuest, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import { opsStats } from "../src/ops.ts";
import { socketAllows } from "../src/socket-limits.ts";
import { memoryDb } from "./memory-db.ts";

const warm = vi.hoisted(() => ({ calls: 0 }));
vi.mock("../src/engine.ts", () => ({
  SERVER_RECHECK_NODES: 2_000_000,
  serverRecheck: async () => null,
  serverScoreAt: async () => null,
  warmEngine: async () => (warm.calls++, false),
}));
import { Lobby } from "../src/lobby-do.ts";
import { SquadsLobby, SquadsParty } from "../src/squads-do.ts";
import { DuelGame } from "../src/duel-do.ts";

/**
 * The outside review of Dec 3, issue 4 (its probe, `probe-message-flood`, made a test): no room limited how often a socket sent or how
 * big a message was, and every message from a seat, whatever it was, rebuilt the match and stored the whole record (43 KB with one
 * person and 99 bots). Now each room reads a socket's messages within SOCKET_LIMITS (the rest dropped unread, a socket that keeps
 * flooding closed), the Lobby stores nothing for a message that changed nothing (as DuelGame.change), and a hello wakes the engine
 * server only once its seat is taken (a signed-out socket's hellos no longer keep the container up).
 */
class FakeSocket {
  sent: { t: string; [k: string]: unknown }[] = [];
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

const calls = (name: string) => opsStats().calls[name] ?? 0;

describe("socketAllows: each socket's size and rate (SOCKET_LIMITS)", () => {
  it("a burst, then perSecond; a message past maxChars dropped; closeAfter drops within windowMs close the socket", () => {
    const ws = new FakeSocket() as unknown as WebSocket;
    const t = 1_000_000;
    let read = 0;
    for (let i = 0; i < SOCKET_LIMITS.burst + 10; i++) if (socketAllows(ws, "{}", "test", t)) read++;
    expect(read).toBe(SOCKET_LIMITS.burst);
    // A second on: perSecond more.
    read = 0;
    for (let i = 0; i < SOCKET_LIMITS.perSecond + 10; i++) if (socketAllows(ws, "{}", "test", t + 1000)) read++;
    expect(read).toBe(SOCKET_LIMITS.perSecond);
    expect((ws as unknown as FakeSocket).closed).toBeNull();
    // A fresh socket: too long is dropped whatever its bucket holds.
    const big = new FakeSocket() as unknown as WebSocket;
    expect(socketAllows(big, "x".repeat(SOCKET_LIMITS.maxChars + 1), "test", t)).toBe(false);
    expect(socketAllows(big, "x".repeat(SOCKET_LIMITS.maxChars), "test", t)).toBe(true);
    // A flood: closed at closeAfter drops (the app's busiest second is a handful of messages).
    const flood = new FakeSocket();
    const before = calls("test.socketClosed");
    for (let i = 0; i < SOCKET_LIMITS.burst + SOCKET_LIMITS.closeAfter; i++) socketAllows(flood as unknown as WebSocket, "{}", "test", t);
    expect(flood.closed).toBe(1008);
    expect(calls("test.socketClosed") - before).toBe(1);
  });

  it("drops spread past windowMs never close a socket", () => {
    const ws = new FakeSocket();
    let t = 5_000_000;
    for (let i = 0; i < SOCKET_LIMITS.burst; i++) socketAllows(ws as unknown as WebSocket, "{}", "test", t);
    for (let w = 0; w < 5; w++) {
      t += SOCKET_LIMITS.windowMs + 1;
      // (A window's worth of over-quick messages, short of closeAfter drops.)
      for (let i = 0; i < SOCKET_LIMITS.burst + SOCKET_LIMITS.closeAfter - 1; i++) socketAllows(ws as unknown as WebSocket, "{}", "test", t);
    }
    expect(ws.closed).toBeNull();
  });

  // Every room that reads players' messages runs them through it first, before anything else (a room with nothing in it too).
  const rooms: [string, (ctx: DurableObjectState) => { webSocketMessage(ws: WebSocket, raw: string): Promise<unknown> }][] = [
    ["lobby", (ctx) => new Lobby(ctx, {} as never)],
    ["squads", (ctx) => new SquadsLobby(ctx, {} as never)],
    ["party", (ctx) => new SquadsParty(ctx, {} as never)],
    ["duel", (ctx) => new DuelGame(ctx, {} as never)],
  ];
  for (const [room, make] of rooms) {
    it(`${room}: a flooding socket is closed, and a message past maxChars is dropped`, async () => {
      const ctx = {
        storage: { get: async () => undefined, list: async () => new Map(), put: async () => undefined, setAlarm: async () => undefined, deleteAlarm: async () => undefined, deleteAll: async () => undefined },
        getWebSockets: () => [],
        acceptWebSocket: () => undefined,
        waitUntil: () => undefined,
        blockConcurrencyWhile: async (fn: () => Promise<unknown>) => fn(),
      };
      const obj = make(ctx as unknown as DurableObjectState);
      const dropped = calls(`${room}.socketDropped`);
      await obj.webSocketMessage(new FakeSocket() as unknown as WebSocket, JSON.stringify({ t: "hello", pad: "x".repeat(SOCKET_LIMITS.maxChars) }));
      expect(calls(`${room}.socketDropped`) - dropped).toBe(1);
      const ws = new FakeSocket();
      for (let i = 0; i < SOCKET_LIMITS.burst + SOCKET_LIMITS.closeAfter; i++) await obj.webSocketMessage(ws as unknown as WebSocket, '{"t":"sync"}');
      expect(ws.closed).toBe(1008);
    });
  }
});

/** A 100-seat 50 v 50 (Ann and 99 bots) on a fake runtime that counts storage writes. */
async function crowd() {
  vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ["Date"] });
  const store = new Map<string, unknown>();
  const sockets: FakeSocket[] = [];
  let alarmAt: number | null = null;
  const writes = { puts: 0, bytes: 0 };
  let loading: Promise<unknown> = Promise.resolve();
  const ctx = {
    storage: {
      get: async (k: string) => store.get(k),
      list: async () => new Map(),
      put: async (k: string | Record<string, unknown>, v?: unknown) => {
        for (const [key, val] of Object.entries(typeof k === "string" ? { [k]: v } : k)) {
          const text = JSON.stringify(val);
          writes.puts++;
          writes.bytes += text.length;
          store.set(key, JSON.parse(text));
        }
      },
      setAlarm: async (t: number) => void (alarmAt = t),
      deleteAlarm: async () => void (alarmAt = null),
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
  await lobby.create("FLOOD", JSON.parse(JSON.stringify(modeSettings("crowd", { augments: false }))) as LobbyRecord["overrides"]);
  const rec = () => store.get("lobby") as LobbyRecord;
  const socket = async (name: string, attached: Record<string, unknown> = {}) => {
    const guest = await createGuest(sql, Date.now(), name);
    const id = (await signInWithIdentity(sql, guest.user, "email", `${name.toLowerCase()}@example.com`, {}, Date.now())).id;
    const ws = new FakeSocket();
    ws.serializeAttachment({ userId: id, guest: false, banned: false, ...attached });
    sockets.push(ws);
    return ws;
  };
  const send = (ws: FakeSocket, msg: object) => lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
  const tick = async () => {
    vi.setSystemTime(Math.max(Date.now(), alarmAt ?? 0) + 1);
    await lobby.alarm();
  };
  return { lobby, rec, socket, send, tick, writes };
}

describe("the Lobby stores nothing for a message that changed nothing (as DuelGame.change)", () => {
  afterEach(() => vi.useRealTimers());

  it("300 messages it has no use for, and picks for a round gone by, in a 100-seat 50 v 50: no writes; a real pick still stores", async () => {
    const t = await crowd();
    const ann = await t.socket("Ann");
    await t.send(ann, { t: "hello", name: "Ann", device: "computer" });
    await t.send(ann, { t: "start" });
    for (let i = 0; i < 200 && t.rec().phase !== "play"; i++) await t.tick();
    expect(t.rec().phase).toBe("play");
    expect(t.rec().bots.length + t.rec().humans.length).toBe(100);
    t.writes.puts = 0;
    t.writes.bytes = 0;
    for (let i = 0; i < 300; i++) {
      // (Spaced as a person would send them: the socket's own limit isn't what's measured here.)
      vi.setSystemTime(Date.now() + 100);
      await t.send(ann, { t: "no-such-message", pad: "x".repeat(1000) });
      await t.send(ann, { t: "pick", key: "a-round-gone-by", move: "e2e4" });
    }
    expect(t.writes.puts, "storage writes for 600 messages that changed nothing").toBe(0);
    expect(ann.closed).toBeNull();
    // A pick for a round of her team's (a new one, once the alarms have run: the old one's clock ran out meanwhile; her side is the
    // lobby's random draw, and on the other team's turn she only watches): stored.
    const seen = ann.sent.length;
    const mine = (m: { t: string; [k: string]: unknown }) => m.t === "round" && !m.watching && m.key === t.rec().round?.key && t.rec().phase === "play";
    for (let i = 0; i < 400 && !ann.sent.slice(seen).some(mine); i++) await t.tick();
    const round = [...ann.sent].reverse().find((m) => m.t === "round") as unknown as { key: string; board: { fen: string } };
    expect(t.rec().round?.key).toBe(round.key);
    t.writes.puts = 0;
    await t.send(ann, { t: "pick", key: round.key, move: legalMoves(round.board.fen)[0] });
    expect(t.writes.puts).toBeGreaterThan(0);
  });

  it("a flood at once: a burst read, the rest dropped unread, the socket closed; still nothing stored", async () => {
    const t = await crowd();
    const ann = await t.socket("Ann");
    await t.send(ann, { t: "hello", name: "Ann", device: "computer" });
    t.writes.puts = 0;
    for (let i = 0; i < 300; i++) await t.send(ann, { t: "no-such-message" });
    expect(ann.closed).toBe(1008);
    expect(t.writes.puts).toBe(0);
  });
});

describe("a hello wakes the engine server only once its seat is taken (the outside review of Dec 3)", () => {
  afterEach(() => vi.useRealTimers());

  it("a guest's, a banned player's: never; a seated person's: yes", async () => {
    const t = await crowd();
    const before = warm.calls;
    for (const attached of [{ guest: true }, { banned: true }]) {
      const ws = await t.socket(`X${Object.keys(attached)[0]}`, attached);
      for (let i = 0; i < 5; i++) await t.send(ws, { t: "hello", name: "X", device: "computer" });
    }
    expect(warm.calls - before).toBe(0);
    const ann = await t.socket("Ann");
    await t.send(ann, { t: "hello", name: "Ann", device: "computer" });
    expect(warm.calls - before).toBe(1);
  });
});
