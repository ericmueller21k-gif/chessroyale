import { afterEach, describe, expect, it, vi } from "vitest";
import { CAPACITY, modeSettings } from "@chessroyale/core";

vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { Lobby } from "../src/lobby-do.ts";
import { Matchmaker } from "../src/matchmaker.ts";

/**
 * PLAY through the real matchmaker and the real lobbies on a fake clock: a player who presses PLAY and never connects (their phone drops on
 * the way) has their seat offered to the next in line once its hold lapses, so the lobby starts instead of waiting out the minute for them.
 */

class Socket {
  private attachment: unknown = null;
  sent: { t: string; filledAt?: number; message?: string }[] = [];
  serializeAttachment(v: unknown) {
    this.attachment = v;
  }
  deserializeAttachment() {
    return this.attachment;
  }
  send(text: string) {
    this.sent.push(JSON.parse(text));
  }
  close() {}
}

const storage = () => {
  const store = new Map<string, unknown>();
  let alarmAt: number | null = null;
  return {
    due: () => alarmAt !== null && alarmAt <= Date.now(),
    clear: () => void (alarmAt = null),
    api: {
      get: async (k: string) => store.get(k),
      list: async () => new Map(),
      put: async (k: string | Record<string, unknown>, v?: unknown) => {
        for (const [key, val] of Object.entries(typeof k === "string" ? { [k]: v } : k)) store.set(key, val);
      },
      delete: async () => true,
      setAlarm: async (t: number) => void (alarmAt = t),
      deleteAlarm: async () => void (alarmAt = null),
      deleteAll: async () => store.clear(),
    },
  };
};

/** `keeps`: false for the matchmaker as it was before Dec 24, which never went back to a lobby it had left. */
function queue(keeps = true, size = 100) {
  vi.useFakeTimers({ now: 1_700_000_000_000 });
  const lobbies = new Map<string, { do: InstanceType<typeof Lobby>; s: ReturnType<typeof storage>; sockets: Socket[] }>();
  let ready: Promise<unknown> = Promise.resolve();
  const ctxOf = (s: ReturnType<typeof storage>, sockets: Socket[]) =>
    ({ storage: s.api, getWebSockets: () => sockets, waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined), blockConcurrencyWhile: (fn: () => Promise<unknown>) => (ready = fn()) }) as unknown as DurableObjectState;
  const get = (code: string) => {
    if (!lobbies.has(code)) {
      const [s, sockets] = [storage(), [] as Socket[]];
      lobbies.set(code, { do: new Lobby(ctxOf(s, sockets), {} as never), s, sockets });
    }
    // (Its constructor's read of its storage first, as the runtime does it.)
    const [lobby, loaded] = [lobbies.get(code)!.do, ready];
    return new Proxy({}, { get: (_, k: string) => async (...a: unknown[]) => (await loaded, (lobby as unknown as Record<string, (...a: unknown[]) => unknown>)[k]!(...a)) });
  };
  const mm = new Matchmaker(ctxOf(storage(), []), { LOBBIES: { idFromName: (n: string) => n, get } } as never);
  if (!keeps) (mm as unknown as { earlier: unknown }).earlier = { get: () => undefined, set: () => undefined };
  const settings = { ...modeSettings("crowd", { augments: false }), lobbySize: size };
  const waits: number[] = [];
  const sockets: { at: number; ws: Socket; code: string; done?: boolean }[] = [];
  /** PLAY; a second later they're in their lobby, unless they never connect. */
  const play = async (connects: boolean, name = "Ann") => {
    const at = Date.now();
    const a = (await mm.next(JSON.parse(JSON.stringify(settings)), 60_000)) as { code: string };
    if (connects && a.code)
      setTimeout(() => {
        const l = lobbies.get(a.code)!;
        const ws = new Socket();
        l.sockets.push(ws);
        sockets.push({ at, ws, code: a.code });
        void l.do.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", name, device: "computer" }));
      }, 1_000);
    return a.code;
  };
  /** Time passes, every lobby's alarm rung as it's due; each player's wait is from PLAY to the seats being full. */
  const pass = async (ms: number) => {
    for (const end = Date.now() + ms; Date.now() < end; ) {
      await vi.advanceTimersByTimeAsync(100);
      for (const l of lobbies.values())
        if (l.s.due() && !l.sockets.some((w) => w.sent.some((m) => m.filledAt))) {
          l.s.clear();
          await l.do.alarm();
        }
      for (const p of sockets) {
        const filled = p.done ? undefined : p.ws.sent.find((m) => m.t === "lobby" && m.filledAt);
        if (filled) (p.done = true), waits.push(filled.filledAt! - p.at);
      }
    }
  };
  return { play, pass, waits, sockets, lobbies };
}

describe("a held seat whose player never connects", () => {
  afterEach(() => vi.useRealTimers());

  /** A lobby of `SIZE` filled but for one who never connects, and the next player in a lobby of their own. */
  const SIZE = 10;
  const oneLost = async (keeps = true) => {
    const q = queue(keeps, SIZE);
    const first = await Promise.all(Array.from({ length: SIZE }, (_, i) => q.play(i !== 4)));
    expect(new Set(first).size).toBe(1);
    const second = await q.play(true);
    expect(second).not.toBe(first[0]);
    await q.pass(5_000);
    return { ...q, first: first[0]!, second };
  };

  it("the next to press PLAY once it lapses gets the seat, and the lobby starts at once (before: everyone in it waited out the minute)", async () => {
    const q = await oneLost();
    await q.pass(CAPACITY.queue.reservationMs - 3_000);
    expect(q.waits).toEqual([]);
    expect(await q.play(true)).toBe(q.first);
    await q.pass(2_000);
    expect(q.waits).toHaveLength(SIZE);
    expect(Math.max(...q.waits)).toBeLessThan(CAPACITY.queue.reservationMs + 5_000);
    // (The one after goes on filling the newer lobby.)
    expect(await q.play(true)).toBe(q.second);
    vi.useRealTimers();
    const old = await oneLost(false);
    await old.pass(CAPACITY.queue.reservationMs - 3_000);
    expect(await old.play(true)).toBe(old.second);
    await old.pass(45_000);
    // (Its nine, and the newer lobby's first.)
    expect(old.waits.filter((w) => w >= 59_000)).toHaveLength(SIZE);
  });

  it("not while it's held: someone slow to connect still has their seat, and the next player goes to the newer lobby", async () => {
    const q = await oneLost();
    await q.pass(CAPACITY.queue.reservationMs - 7_000);
    expect(await q.play(true)).toBe(q.second);
  });

  it("the next one never connects either: the seat is offered again once that hold lapses too", async () => {
    const q = await oneLost();
    await q.pass(CAPACITY.queue.reservationMs - 3_000);
    expect(await q.play(false)).toBe(q.first);
    expect(await q.play(true)).toBe(q.second);
    await q.pass(CAPACITY.queue.reservationMs + 2_000);
    expect(await q.play(true)).toBe(q.first);
    await q.pass(2_000);
    expect(q.waits).toHaveLength(SIZE);
  });

  it("someone in it cancels later: that seat is offered too, while the lobby still waits", async () => {
    const q = await oneLost();
    await q.pass(CAPACITY.queue.reservationMs - 3_000);
    expect(await q.play(false)).toBe(q.first);
    expect(await q.play(true)).toBe(q.second);
    const { ws } = q.sockets[0]!;
    await q.lobbies.get(q.first)!.do.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "leave" }));
    await q.pass(CAPACITY.queue.reservationMs + 2_000);
    expect([await q.play(true), await q.play(true)]).toEqual([q.first, q.first]);
    await q.pass(2_000);
    expect(q.waits.length).toBeGreaterThanOrEqual(SIZE - 1);
  });

  it.each([[["joinable", "reserve"]], [["reserve"]]])("a lobby left earlier whose %s never answers holds nobody up: the next players are seated, and it's asked no more", async (calls) => {
    const q = await oneLost();
    await q.pass(CAPACITY.queue.reservationMs - 3_000);
    const asked: string[] = [];
    for (const c of calls) (q.lobbies.get(q.first)!.do as unknown as Record<string, unknown>)[c] = () => (asked.push(c), new Promise(() => undefined));
    const codes: string[] = [];
    for (let i = 0; i < 3; i++) {
      void q.play(true).then((c) => codes.push(c));
      await q.pass(10_000);
    }
    expect(codes).toEqual([q.second, q.second, q.second]);
    expect(asked).toHaveLength(1);
  });

  it("never a lobby that has started: after the minute its bots are in, and nobody is sent there", async () => {
    const q = await oneLost();
    await q.pass(58_000);
    expect(q.waits.length).toBeGreaterThanOrEqual(SIZE - 1);
    expect(await q.play(true)).not.toBe(q.first);
    await q.pass(2_000);
    expect(q.sockets.flatMap((p) => p.ws.sent).filter((m) => m.t === "error")).toEqual([]);
  });
});
