import { afterEach, describe, expect, it, vi } from "vitest";
import { modeSettings } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { Lobby } from "../src/lobby-do.ts";

/**
 * PROBE (review/fable-online, finding 4): lobby-do.ts webSocketMessage has no limit on how many messages a socket sends or how big
 * they are, and every message from a seated socket, whatever its type, rebuilds the match (LobbyCore: MatchRunner.restore) and stores
 * the whole record again (persist → store, lines 779-780, 381-390). This counts what one junk message costs a 100-seat 50 v 50.
 */
class FakeSocket {
  sent = 0;
  private attachment: unknown = null;
  serializeAttachment(a: unknown) {
    this.attachment = JSON.parse(JSON.stringify(a));
  }
  deserializeAttachment() {
    return this.attachment;
  }
  send() {
    this.sent++;
  }
  close() {}
}

describe("probe: one socket's junk", () => {
  afterEach(() => vi.useRealTimers());

  it("a message the lobby has no use for writes nothing to storage", async () => {
    vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ["Date"] });
    const store = new Map<string, unknown>();
    const sockets: FakeSocket[] = [];
    let alarmAt: number | null = null;
    let puts = 0;
    let bytes = 0;
    let loading: Promise<unknown> = Promise.resolve();
    const ctx = {
      storage: {
        get: async (k: string) => store.get(k),
        list: async () => new Map(),
        put: async (k: string | Record<string, unknown>, v?: unknown) => {
          for (const [key, val] of Object.entries(typeof k === "string" ? { [k]: v } : k)) {
            const text = JSON.stringify(val);
            puts++;
            bytes += text.length;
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
    const guest = await createGuest(sql, Date.now(), "Ann");
    const ann = (await signInWithIdentity(sql, guest.user, "email", "ann@example.com", {}, Date.now())).id;
    const ws = new FakeSocket();
    ws.serializeAttachment({ userId: ann, guest: false, banned: false });
    sockets.push(ws);
    const send = (msg: object) => lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
    await send({ t: "hello", name: "Ann", device: "computer" });
    await send({ t: "start" });
    for (let i = 0; i < 200 && rec().phase !== "play"; i++) {
      vi.setSystemTime(Math.max(Date.now(), alarmAt ?? 0) + 1);
      await lobby.alarm();
    }
    expect(rec().phase).toBe("play");
    expect(rec().bots.length + rec().humans.length).toBe(100);

    puts = 0;
    bytes = 0;
    const N = 300;
    const t0 = performance.now();
    for (let i = 0; i < N; i++) await send({ t: "no-such-message", pad: "x".repeat(1000) });
    const ms = (performance.now() - t0) / N;
    console.log(`one junk message in a 100-seat 50 v 50 (1 person, 99 bots): ${ms.toFixed(2)} ms of the object's time here, ${(puts / N).toFixed(1)} storage values and ${Math.round(bytes / N / 1024)} KB written`);
    expect(puts, "storage writes for 300 messages the lobby ignores").toBe(0);
  });
});
