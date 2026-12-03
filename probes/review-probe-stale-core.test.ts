import { afterEach, describe, expect, it, vi } from "vitest";
import { modeSettings } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { Lobby } from "../src/lobby-do.ts";

/**
 * REVIEW PROBE (review/fable-crowd, finding 1). Drop into packages/server/test/ and run:
 *   npx vitest run packages/server/test/review-probe-stale-core.test.ts
 * It FAILS on main at 1327cd4: that is the finding.
 *
 * lobby-do.ts webSocketMessage builds its LobbyCore (line 705: the runner restored from the stored snapshot), and then, for
 * { t: "chatPrefs", typed: true } from a signed-in socket, awaits a D1 read (line 771) before it goes on and persists. A D1 read is not
 * Durable Object storage, so the input gate is open: the lobby's alarm (the lock, the scores, the cut) or anyone's message runs
 * meanwhile on its own core and stores a newer runner. The first handler then resumes and persist() writes ITS runner snapshot back:
 * the move just played, the scores and any cut are gone from the runner, while the record's phase, timer and placements moved on.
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

async function account(sql: Sql, name: string): Promise<string> {
  const guest = await createGuest(sql, Date.now(), name);
  return (await signInWithIdentity(sql, guest.user, "email", `${name.toLowerCase()}@example.com`, {}, Date.now())).id;
}

describe("review probe: a handler that awaits D1 with its core in hand writes a stale runner back", () => {
  afterEach(() => vi.useRealTimers());

  it("a chatPrefs message in flight while a move is played must not un-play the move", async () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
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
    // D1, with the chatPrefs read ("SELECT chat_on FROM users WHERE id = ?") held until the test lets it go: a slow D1 read.
    let release: () => void = () => undefined;
    const held = new Promise<void>((r) => (release = r));
    let holding = false;
    const slow = new Proxy(d1 as object, {
      get(target, prop, receiver) {
        if (prop !== "prepare") return Reflect.get(target, prop, receiver);
        return (q: string) => {
          const stmt = (target as { prepare(q: string): unknown }).prepare(q);
          if (!holding || !/^SELECT chat_on FROM users/.test(q)) return stmt;
          const wrap = (s: object): object =>
            new Proxy(s, {
              get(t, p, r) {
                const v = Reflect.get(t, p, r) as unknown;
                if (typeof v !== "function") return v;
                if (p === "bind") return (...a: unknown[]) => wrap((v as (...a: unknown[]) => object).apply(t, a));
                return async (...a: unknown[]) => {
                  await held;
                  return (v as (...a: unknown[]) => unknown).apply(t, a);
                };
              },
            });
          return wrap(stmt as object);
        };
      },
    });
    const lobby = new Lobby(ctx as unknown as DurableObjectState, { DB: slow } as never);
    await loading;
    await lobby.create("PROBE", JSON.parse(JSON.stringify(modeSettings("crowd", { augments: false }))) as LobbyRecord["overrides"]);
    const record = () => store.get("lobby") as LobbyRecord;
    const join = async (name: string, userId: string) => {
      const ws = new FakeSocket();
      ws.serializeAttachment({ userId, guest: false, banned: false, typer: true });
      sockets.push(ws);
      await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", name, device: "computer" }));
      return ws;
    };
    // (One person and 99 bots: with two silent devices the round never leaves "scoring", the review's finding on scoreTimeout.)
    const bob = await join("Bob", await account(sql, "Bob"));
    await lobby.webSocketMessage(bob as unknown as WebSocket, JSON.stringify({ t: "start" }));
    const step = async (ms: number) => {
      vi.advanceTimersByTime(ms);
      await lobby.alarm();
    };
    for (let i = 0; i < 60 && record().phase !== "play"; i++) await step(1000);
    expect(record().phase).toBe("play");
    const history = (r: LobbyRecord): number => r.runner!.boards[0]!.history.length;
    const before = history(record());

    // Bob's app sends chatPrefs { typed: true }: its handler builds its core, then waits on D1.
    holding = true;
    const inFlight = lobby.webSocketMessage(bob as unknown as WebSocket, JSON.stringify({ t: "chatPrefs", typed: true }));
    await Promise.resolve();

    // Meanwhile the match goes on: the move's clock runs out, nobody can score (no host answers), every pick counts the same, the
    // timeout move is played and the reveal goes out. (Any route to a played move would do: this one needs no engine.)
    for (let i = 0; i < 120 && record().phase !== "reveal"; i++) await step(1000);
    expect(record().phase).toBe("reveal");
    const played = history(record());
    expect(played).toBe(before + 1);
    const good = JSON.stringify(record().runner);

    // D1 answers; Bob's handler resumes and persists.
    release();
    await inFlight;

    // The record still says "reveal" (the reveal went out to everyone)...
    expect(record().phase).toBe("reveal");
    // ...and the runner must still hold the move that was revealed. On main it doesn't: the stale core's snapshot replaced it.
    expect(history(record()), "the move everyone was just shown is gone from the stored match").toBe(played);
    expect(JSON.stringify(record().runner)).toBe(good);
  });
});
