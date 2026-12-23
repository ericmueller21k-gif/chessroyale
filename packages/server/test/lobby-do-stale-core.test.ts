import { afterEach, describe, expect, it, vi } from "vitest";
import { CHAT_MOD, modeSettings } from "@chessroyale/core";
import { legalMoves } from "@chessroyale/chess";
import { createGuest, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import { opsStats } from "../src/ops.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { Lobby } from "../src/lobby-do.ts";

/**
 * The outside review of Dec 3, issue 1 (its probe, `probe-stale-core`, made a test): a lobby's core restores its own MatchRunner from the
 * record, so one held across a wait that isn't storage (D1, KV, a fetch: the object's input gate is open, and the match's next events run
 * meanwhile, each on its own core) stored its stale board over the match's. `chatPrefs` read D1 after building its core: a slow read rolled
 * a live match back, no cheater needed. Every message that waits on D1 now waits before its core is built, and persist() refuses a core
 * built before the last store (`lobby.staleCore`). Each case here holds that message's D1 reads open while a round plays its move, then
 * lets them finish: the stored board keeps the move, and no core was held across the wait. A path that holds one again fails here.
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

type Stmt = { bind(...p: unknown[]): Stmt; first(): Promise<unknown>; all(): Promise<unknown>; run(): Promise<unknown>; runNow(): unknown };

/** A 50 v 50 lobby on a fake runtime whose every D1 read and write waits while `hold()` is on. Ann (typed chat on) is in its match. */
async function playing() {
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
  let gate: Promise<void> | null = null;
  let held = 0;
  const wait = async <T>(f: () => Promise<T>) => {
    if (gate) {
      held++;
      await gate;
    }
    return f();
  };
  const wrap = (s: Stmt): Stmt => {
    return { bind: (...p) => wrap(s.bind(...p)), first: () => wait(() => s.first()), all: () => wait(() => s.all()), run: () => wait(() => s.run()), runNow: () => s.runNow() };
  };
  const real = d1 as unknown as { prepare(q: string): Stmt; batch(s: unknown[]): Promise<unknown> };
  const slow = { prepare: (q: string) => wrap(real.prepare(q)), batch: (s: unknown[]) => wait(() => real.batch(s)) };
  const lobby = new Lobby(ctx as unknown as DurableObjectState, { DB: slow } as never);
  await loading;
  await lobby.create("RACEY", JSON.parse(JSON.stringify(modeSettings("crowd", { augments: false }))) as LobbyRecord["overrides"]);
  const rec = () => store.get("lobby") as LobbyRecord;
  const account = async (name: string) => {
    const guest = await createGuest(sql, Date.now(), name);
    return (await signInWithIdentity(sql, guest.user, "email", `${name.toLowerCase()}@example.com`, {}, Date.now())).id;
  };
  const socket = async (name: string) => {
    const ws = new FakeSocket();
    ws.serializeAttachment({ userId: await account(name), guest: false, banned: false, typer: true });
    sockets.push(ws);
    return ws;
  };
  const ann = await socket("Ann");
  const send = (ws: FakeSocket, msg: object) => lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
  await sql.run("UPDATE users SET chat_on = 1");
  await send(ann, { t: "hello", name: "Ann", device: "computer" });
  await send(ann, { t: "start" });
  const tick = async () => {
    if (alarmAt === null) return;
    vi.setSystemTime(Math.max(Date.now(), alarmAt) + 1);
    await lobby.alarm();
  };
  for (let i = 0; i < 200 && rec().phase !== "play"; i++) await tick();
  expect(rec().phase).toBe("play");
  const plies = () => (rec().runner!.boards[0]!.history ?? []).length;
  /** The match plays on (Ann picks, the alarms run) until a round has played its move. */
  const playAMove = async () => {
    const before = plies();
    for (let i = 0; i < 400 && plies() === before; i++) {
      const round = [...ann.sent].reverse().find((m) => m.t === "round") as { key: string; board?: { fen: string } } | undefined;
      if (rec().phase === "play" && round?.board && rec().round?.key === round.key && !rec().round?.picks?.p1) await send(ann, { t: "pick", key: round.key, move: legalMoves(round.board.fen)[0] });
      await tick();
    }
    expect(plies()).toBeGreaterThan(before);
  };
  let release = () => undefined as void;
  const hold = () => {
    held = 0;
    gate = new Promise<void>((r) => (release = r));
  };
  const letGo = () => {
    gate = null;
    release();
  };
  return { lobby, ann, socket, send, rec, plies, playAMove, hold, letGo, heldReads: () => held, store, restarted: async () => {
      const l = new Lobby(ctx as unknown as DurableObjectState, { DB: slow } as never);
      await loading;
      return l;
    }, stale: () => opsStats().calls["lobby.staleCore"] ?? 0, sql, sockets };
}

describe("a lobby's core is never held across a wait that isn't storage (the outside review of Dec 3, issue 1)", () => {
  afterEach(() => vi.useRealTimers());

  it("everyone's own judged moves are stored under their own key, and a restarted lobby sends them back to their player (Dec 21)", async () => {
    const t = await playing();
    while (!(t.store.get("moves") as LobbyRecord["moves"])?.by.p1) await t.playAMove();
    expect(t.rec().moves).toBeUndefined();
    const token = (t.ann.sent.find((m) => m.t === "welcome") as unknown as { token: string }).token;
    const lobby = await t.restarted();
    t.ann.sent.length = 0;
    await lobby.webSocketMessage(t.ann as unknown as WebSocket, JSON.stringify({ t: "hello", name: "Ann", device: "computer", token }));
    const mine = t.ann.sent.find((m) => m.t === "myMoves") as unknown as { moves: { move: string | null }[] };
    expect(mine.moves).toHaveLength((t.store.get("moves") as NonNullable<LobbyRecord["moves"]>).by.p1!.length);
    expect(mine.moves[0]!.move).toBeTruthy();
  });

  const cases: { path: string; msg: (t: Awaited<ReturnType<typeof playing>>) => Promise<{ ws: FakeSocket; msg: object }> }[] = [
    // (The app sends this on every connect and reconnect while typed chat is on: chat.ts.)
    { path: "chatPrefs (the account's typed-chat switch, read again)", msg: async (t) => ({ ws: t.ann, msg: { t: "chatPrefs", typed: true } }) },
    // (Read again at most every CHAT_MOD.recheckMs.)
    {
      path: "chat (the chat ban, read again)",
      msg: async (t) => {
        vi.setSystemTime(Date.now() + CHAT_MOD.recheckMs + 1);
        return { ws: t.ann, msg: { t: "chat", say: "gg", text: "nice", to: "team" } };
      },
    },
    // (The joining profile, the mode rank's record: read before the seat is taken. The match has begun, so the seat is refused.)
    // (A player with a seat coming back: this one is stored, so a core held across the read shows. The refused seat below never is.)
    {
      path: "hello again (a seated player, back)",
      msg: async (t) => ({ ws: t.ann, msg: { t: "hello", name: "Ann", device: "computer", token: (t.ann.sent.find((m) => m.t === "welcome") as unknown as { token: string }).token } }),
    },
    { path: "hello (who's joining)", msg: async (t) => ({ ws: await t.socket("Bo"), msg: { t: "hello", name: "Bo", device: "computer" } }) },
  ];

  for (const c of cases) {
    it(`${c.path}: its D1 read held open while a round plays its move, the stored board keeps the move`, async () => {
      const t = await playing();
      await t.playAMove();
      const stale = t.stale();
      const { ws, msg } = await c.msg(t);
      t.hold();
      const pending = t.send(ws, msg);
      await new Promise((r) => setTimeout(r, 10));
      expect(t.heldReads(), "the message waits on D1").toBeGreaterThan(0);
      await t.playAMove();
      const played = t.plies();
      const runner = JSON.stringify(t.rec().runner);
      t.letGo();
      await pending;
      expect(t.plies(), "the move the round played is still on the stored board").toBe(played);
      expect(JSON.stringify(t.rec().runner)).toBe(runner);
      expect(t.stale() - stale, "no core was held across the wait").toBe(0);
    });
  }

  it("the live line's report never stores a lobby that closed while D1 answered (the review of #1194, N1)", async () => {
    const t = await playing();
    const inner = t.lobby as unknown as { record: LobbyRecord | null; core(code: string): object; reportLive(core: object): Promise<void>; ctx: { storage: { get(k: string): Promise<unknown>; deleteAll(): Promise<void> } } };
    // (A matchmade lobby whose wait is due to be recorded: reportLive stores the record once the hub or D1 has it.)
    inner.record!.auto = { fillAt: null, filledAt: Date.now(), waiters: 1, waitMs: 1000 } as LobbyRecord["auto"];
    t.hold();
    const pending = inner.reportLive(inner.core("RACEY"));
    await new Promise((r) => setTimeout(r, 10));
    expect(t.heldReads(), "the report waits on D1").toBeGreaterThan(0);
    // The lobby closes meanwhile (as close() leaves it: no record, its storage deleted).
    inner.record = null;
    await inner.ctx.storage.deleteAll();
    t.letGo();
    await pending;
    expect(await inner.ctx.storage.get("lobby"), "the closed lobby isn't put back").toBeUndefined();
  });

  it("persist() never stores a core built before the last store (lobby.staleCore): the match's board stands", async () => {
    const t = await playing();
    const inner = t.lobby as unknown as { core(code: string): object; persist(core: object): Promise<void> };
    const held = inner.core("RACEY");
    await t.playAMove();
    const played = t.plies();
    const stale = t.stale();
    await inner.persist(held);
    expect(t.plies()).toBe(played);
    expect(t.stale() - stale).toBe(1);
  });
});

describe("a lobby that closes while a socket's account is read (the outside audit of Dec 4, finding 9)", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("answers 404 and accepts no socket, never a 500 after accepting it", async () => {
    const t = await playing();
    const RealResponse = Response;
    // (The Workers runtime's WebSocketPair and 101 answer, on Node.)
    vi.stubGlobal("WebSocketPair", function () {
      return [new FakeSocket(), new FakeSocket()];
    });
    vi.stubGlobal(
      "Response",
      class extends RealResponse {
        constructor(body?: BodyInit | null, init?: ResponseInit) {
          super(body, init?.status === 101 ? { ...init, status: 200 } : init);
        }
      },
    );
    const { token } = await createGuest(t.sql, Date.now(), "Cy");
    const before = t.sockets.length;
    t.hold();
    const answer = t.lobby.fetch(new Request("https://hunchess.com/api/lobby/RACEY/ws", { headers: { Upgrade: "websocket", cookie: `hc_session=${token}` } }));
    // (The session's read waits behind its token's hash, which settles off the microtask queue.)
    for (let i = 0; i < 200 && !t.heldReads(); i++) await new Promise((r) => setTimeout(r, 5));
    expect(t.heldReads()).toBeGreaterThan(0);
    // (What close() leaves: the record gone.)
    (t.lobby as unknown as { record: LobbyRecord | null }).record = null;
    t.letGo();
    expect((await answer).status).toBe(404);
    expect(t.sockets.length).toBe(before);
  });
});
