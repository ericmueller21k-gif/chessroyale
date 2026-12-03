import { afterEach, describe, expect, it, vi } from "vitest";
import { modeSettings } from "@chessroyale/core";
import { legalMoves } from "@chessroyale/chess";
import { createGuest, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { Lobby } from "../src/lobby-do.ts";

/**
 * PROBE (review/fable-online, finding 1): lobby-do.ts builds its LobbyCore (which restores its own MatchRunner from the record) at
 * line 705, then for `chatPrefs {typed: true}` awaits a D1 read at line 771. D1 is outside I/O, so the Durable Object's input gate is
 * open: the match's next events run on a second core meanwhile. When the read comes back, the first core's persist() writes its stale
 * runner over the record (LobbyCore.save), and the match loses whatever happened in between.
 * This test holds that one D1 read open, lets a round resolve, lets the read finish, and expects the stored match not to go backwards.
 */
class FakeSocket {
  sent: { t: string; [k: string]: unknown }[] = [];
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

describe("probe: a core built before a D1 read and stored after it", () => {
  afterEach(() => vi.useRealTimers());

  it("a chatPrefs message whose D1 read is slow doesn't roll the match back", async () => {
    vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ["Date"] });
    const store = new Map<string, unknown>();
    const sockets: FakeSocket[] = [];
    let alarmAt: number | null = null;
    let loading: Promise<unknown> = Promise.resolve();
    const ctx = {
      storage: {
        get: async (k: string) => store.get(k),
        list: async () => new Map(),
        put: async (k: string | Record<string, unknown>, v?: unknown) => {
          for (const [key, val] of Object.entries(typeof k === "string" ? { [k]: v } : k)) store.set(key, JSON.parse(JSON.stringify(val)));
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
    // D1, with the one read lobby-do.ts:771 makes held open while `gate` is set.
    let gate: Promise<void> | null = null;
    const real = d1 as unknown as { prepare(q: string): { bind(...p: unknown[]): { first(): Promise<unknown> } } };
    const slow = {
      ...d1,
      prepare: (q: string) => {
        const s = real.prepare(q);
        if (!q.startsWith("SELECT chat_on FROM users")) return s;
        return { ...s, bind: (...p: unknown[]) => ({ ...s.bind(...p), first: async () => (gate && (await gate), s.bind(...p).first()) }) };
      },
    };
    const lobby = new Lobby(ctx as unknown as DurableObjectState, { DB: slow } as never);
    await loading;
    await lobby.create("RACEY", JSON.parse(JSON.stringify(modeSettings("crowd", { augments: false }))) as LobbyRecord["overrides"]);
    const rec = () => store.get("lobby") as LobbyRecord;
    const guest = await createGuest(sql, Date.now(), "Ann");
    const ann = (await signInWithIdentity(sql, guest.user, "email", "ann@example.com", {}, Date.now())).id;
    const ws = new FakeSocket();
    ws.serializeAttachment({ userId: ann, guest: false, banned: false, typer: true });
    sockets.push(ws);
    const send = (msg: object) => lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
    await send({ t: "hello", name: "Ann", device: "computer" });
    await send({ t: "start" });
    const tick = async () => {
      if (alarmAt === null) return;
      vi.setSystemTime(Math.max(Date.now(), alarmAt) + 1);
      await lobby.alarm();
    };
    for (let i = 0; i < 200 && rec().phase !== "play"; i++) await tick();
    expect(rec().phase).toBe("play");
    const plies = () => (rec().runner!.boards[0]!.history ?? []).length;
    const before = plies();

    // 1. Ann's app tells the lobby its typed-chat choice (chat.ts:160 sends this on every connect when typed chat is on).
    let release!: () => void;
    gate = new Promise<void>((r) => (release = r));
    const prefs = send({ t: "chatPrefs", typed: true });
    await new Promise((r) => setTimeout(r, 10));

    // 2. While that D1 read is out, the match goes on: picks come in, the round is scored and its move is played.
    for (let i = 0; i < 400 && plies() === before; i++) {
      const round = [...ws.sent].reverse().find((m) => m.t === "round") as { key: string; board?: { fen: string } } | undefined;
      if (rec().phase === "play" && round?.board && rec().round?.key === round.key && !rec().round?.picks?.p1) await send({ t: "pick", key: round.key, move: legalMoves(round.board.fen)[0] });
      await tick();
    }
    const played = plies();
    expect(played).toBeGreaterThan(before);
    const runnerAfterTheMove = JSON.stringify(rec().runner);

    // 3. The D1 read comes back; the first core stores what it holds.
    gate = null;
    release();
    await prefs;
    expect(plies(), "the move the round played is still on the stored board").toBe(played);
    expect(JSON.stringify(rec().runner)).toBe(runnerAfterTheMove);
  });
});
