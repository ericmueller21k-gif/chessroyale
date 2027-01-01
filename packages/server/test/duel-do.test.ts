import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RANKED_1V1, TOWN_TABLES, WATCH_GUEST } from "@chessroyale/core";
import { DUEL_PING, DUEL_PONG, DUEL_PROTOCOL, DUEL_UPDATE, type DuelServerMessage } from "@chessroyale/chess/duel";
import { createGuest, createSession, d1Sql, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { duelEntrant, duelGamesOf, rankedRecordOf, recordDuel, type FinishedDuel } from "../src/ranked.ts";
import { DuelGame, withXp } from "../src/duel-do.ts";
import { setCase } from "../src/fairplay.ts";
import { xpOf } from "../src/xp.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Ranked 1 v 1's game object (duel-do.ts) on a fake runtime: a game through to checkmate over its sockets, recorded in
 * D1 once with each player told what it did for them, picked up again after a restart, its alarm on the next thing
 * due, and closed (everything deleted) once its results have been up their time.
 */

class FakeSocket {
  sent: DuelServerMessage[] = [];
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
  reason = "";
  close(code: number, reason = "") {
    this.closed = code;
    this.reason = reason;
  }
  accept() {}
  last<T extends DuelServerMessage["t"]>(t: T) {
    return [...this.sent].reverse().find((m) => m.t === t) as Extract<DuelServerMessage, { t: T }> | undefined;
  }
}

const T0 = 1_800_000_000_000;

/**
 * A fake runtime: storage (writes counted), alarms, sockets, waitUntil. `envExtra`: the Worker's variables;
 * `slowDb`: D1's next batch hangs until `failBatch` is called (a recording slow to fail, or cut short by an eviction).
 */
async function runtime(envExtra: Record<string, unknown> = {}) {
  const store = new Map<string, unknown>();
  const writes = { put: 0 };
  let alarm: number | null = null;
  let autoResponse: unknown = null;
  const sockets: FakeSocket[] = [];
  const pending: Promise<unknown>[] = [];
  const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const ctx = {
    storage: {
      get: async (k: string) => clone(store.get(k)),
      put: async (k: string, v: unknown) => {
        writes.put++;
        store.set(k, clone(v));
      },
      setAlarm: async (t: number) => void (alarm = t),
      deleteAlarm: async () => void (alarm = null),
      deleteAll: async () => store.clear(),
    },
    getWebSockets: () => sockets.filter((s) => s.closed === null),
    acceptWebSocket: (ws: FakeSocket) => void sockets.push(ws),
    setWebSocketAutoResponse: (pair: unknown) => void (autoResponse = pair),
    waitUntil: (p: Promise<unknown>) => void pending.push(p.catch(() => undefined)),
    blockConcurrencyWhile: (fn: () => Promise<unknown>) => fn(),
  };
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  const ann = (await createGuest(sql, T0, "Ann")).user;
  const bob = (await createGuest(sql, T0, "Bob")).user;
  const slow = { hang: false, fail: null as ((e: Error) => void) | null, down: false, xpFails: 0, prepared: 0, gate: null as Promise<void> | null, dead: false };
  const db = new Proxy(d1 as object, {
    get(t, k) {
      // (Every D1 statement the game asks for, counted.)
      if (k === "prepare") slow.prepared++;
      // (`dead`: nothing D1 is asked works. `gate`: it says nothing until then.)
      if (slow.dead && (k === "prepare" || k === "batch"))
        return () => {
          throw new Error("D1 is dead");
        };
      if (k === "batch" && slow.gate) return (stmts: unknown[]) => slow.gate!.then(() => (slow.dead ? Promise.reject(new Error("D1 is dead")) : (d1.batch as (s: unknown[]) => Promise<unknown>)(stmts)));
      // (`down`: every batch fails at once, as in a D1 outage.)
      if (k === "batch" && slow.down) return () => Promise.reject(new Error("D1 is down"));
      // (`xpFails`: the next that many XP grants' batches (their ops keyed "xp:duel:…", "coins:duel:…" and so on) fail; the rest go in.)
      if (k === "batch" && slow.xpFails > 0)
        return (stmts: { params?: unknown[] }[]) => {
          if (slow.xpFails > 0 && stmts.some((s) => s.params?.some((p) => typeof p === "string" && /^(xp|xpwin|coins|coinsbonus):duel:/.test(p)))) {
            slow.xpFails--;
            return Promise.reject(new Error("D1_ERROR: Network connection lost."));
          }
          return (d1.batch as (s: unknown[]) => Promise<unknown>)(stmts);
        };
      if (k === "batch" && slow.hang)
        return () =>
          new Promise((_, reject) => {
            slow.hang = false;
            slow.fail = reject;
          });
      const v = (t as Record<string | symbol, unknown>)[k as string];
      return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(t) : v;
    },
  });
  const env = { DB: db, ...envExtra } as never;
  const make = async () => {
    const g = new DuelGame(ctx as unknown as DurableObjectState, env);
    await Promise.resolve();
    return g;
  };
  /** A player's socket as the game marks it when it opens (`marks`: chat's sender marks, typed-chat.ts ChatSocket). */
  const socket = (color: "w" | "b", uid: string, marks: { typer?: true } = {}) => {
    const ws = new FakeSocket();
    ws.serializeAttachment({ color, uid, ...marks });
    sockets.push(ws);
    return ws;
  };
  const settle = async () => {
    while (pending.length) await pending.shift();
  };
  return { store, writes, slow, sockets, make, socket, settle, sql, ann, bob, d1, get alarm() { return alarm; }, get autoResponse() { return autoResponse; } };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});
afterEach(() => vi.useRealTimers());

describe("the 1 v 1 game object", () => {
  it("answers the app's heartbeat (Dec 18): its ping gets its pong from the runtime's auto-response, set as the object starts", async () => {
    vi.stubGlobal(
      "WebSocketRequestResponsePair",
      class {
        constructor(
          readonly request: string,
          readonly response: string,
        ) {}
      },
    );
    try {
      const rt = await runtime();
      await rt.make();
      expect(rt.autoResponse).toEqual({ request: DUEL_PING, response: DUEL_PONG });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("a hello again on a socket that said one is answered from the room alone (Dec 3, the ranked audit's issue 5): no D1 reads, no storage write", async () => {
    const rt = await runtime();
    const game = await rt.make();
    const players = { w: (await duelEntrant(d1Sql(rt.d1), rt.ann)).player, b: (await duelEntrant(d1Sql(rt.d1), rt.bob)).player };
    expect(await game.create("ABCDE", players)).toBe(true);
    const w = rt.socket("w", rt.ann.id);
    const b = rt.socket("b", rt.bob.id);
    const hello = JSON.stringify({ t: "hello", v: DUEL_PROTOCOL });
    await game.webSocketMessage(b as never, hello);
    await game.webSocketMessage(w as never, hello);
    const [reads, writes, toBob] = [rt.slow.prepared, rt.writes.put, b.sent.length];
    expect(reads).toBeGreaterThan(0);
    // (50: under the socket's burst, SOCKET_LIMITS, #1194; more would be refused for the rate, not answered.)
    for (let i = 0; i < 50; i++) await game.webSocketMessage(w as never, hello);
    expect([rt.slow.prepared, rt.writes.put]).toEqual([reads, writes]);
    // (Each was answered with the game as it is, to Ann's socket alone: Bob heard none of it.)
    expect(w.sent.filter((m) => m.t === "welcome")).toHaveLength(51);
    expect(w.last("welcome")!.game.phase).toBe("versus");
    expect(b.sent.length).toBe(toBob);
    // A new socket of the same player (a reload) says hello as ever: its reads again.
    const again = rt.socket("w", rt.ann.id);
    const [beforeAgain, putsAgain] = [rt.slow.prepared, rt.writes.put];
    await game.webSocketMessage(again as never, hello);
    expect(rt.slow.prepared).toBeGreaterThan(reads);
    const one = { reads: rt.slow.prepared - beforeAgain, puts: rt.writes.put - putsAgain };
    // A burst on a fresh socket (hellos sent together, all arriving before the first one's reads are back): one hello's reads, the rest
    // answered from the room (#1195's review, S4: the flag was set after the reads, so every one of them read and wrote).
    const burst = rt.socket("w", rt.ann.id);
    const [before, putsBefore] = [rt.slow.prepared, rt.writes.put];
    await Promise.all(Array.from({ length: 20 }, () => game.webSocketMessage(burst as never, hello)));
    expect({ reads: rt.slow.prepared - before, puts: rt.writes.put - putsBefore }).toEqual(one);
    expect(burst.sent.filter((m) => m.t === "welcome")).toHaveLength(20);
  });

  it("who may send in chat is each socket's own (the review of #1228, M1 and S1): a socket with no mark sends nothing with no hello, after its hello, or beside the same account's other socket, and never stops that one typing", async () => {
    const rt = await runtime();
    const game = await rt.make();
    const sql = d1Sql(rt.d1);
    for (const u of [rt.ann, rt.bob]) await sql.run("UPDATE users SET chat_on = 1 WHERE id = ?", u.id);
    const players = { w: (await duelEntrant(sql, rt.ann)).player, b: (await duelEntrant(sql, rt.bob)).player };
    expect(await game.create("ABCDE", players)).toBe(true);
    const hello = JSON.stringify({ t: "hello", v: DUEL_PROTOCOL });
    const send = (ws: FakeSocket, msg: object) => game.webSocketMessage(ws as never, JSON.stringify(msg));
    const told = (ws: FakeSocket) => ws.sent.filter((m) => m.t === "chatNo").map((m) => (m as { message?: string }).message);
    const heard = (ws: FakeSocket) => ws.sent.filter((m) => m.t === "chat").map((m) => (m as { line: { text?: string; say: string } }).line).map((l) => l.text ?? l.say);
    const w = rt.socket("w", rt.ann.id, { typer: true });
    await game.webSocketMessage(w as never, hello);
    await send(w, { t: "chatPrefs", typed: true });
    // M1: a socket of Bob's with no mark, saying no hello. A quick line and a typed one: refused on that socket, and Ann hears nothing.
    const kid = rt.socket("b", rt.bob.id);
    await send(kid, { t: "chat", say: "good-luck" });
    await send(kid, { t: "chat", say: "", text: "hi" });
    expect(told(kid)).toEqual(["Sign in to chat.", "Sign in to chat."]);
    expect(kid.last("chatNo")).toMatchObject({ reason: "typed", say: "" });
    expect(heard(w)).toEqual([]);
    // After its hello, and after it asks for typed lines: the same.
    await game.webSocketMessage(kid as never, hello);
    await send(kid, { t: "chatPrefs", typed: true });
    await send(kid, { t: "chat", say: "good-luck" });
    expect(told(kid)).toHaveLength(3);
    // S1: the same account's other device, a typer. Its hello doesn't open the unmarked one; its own lines go.
    const other = rt.socket("b", rt.bob.id, { typer: true });
    await game.webSocketMessage(other as never, hello);
    await send(kid, { t: "chat", say: "", text: "from the unmarked socket" });
    await send(kid, { t: "chat", say: "good-luck" });
    expect(told(kid)).toEqual(Array(5).fill("Sign in to chat."));
    expect(other.sent.filter((m) => m.t === "chatNo")).toEqual([]);
    await send(other, { t: "chat", say: "", text: "from the other device" });
    expect(heard(w)).toEqual(["from the other device"]);
    // The reverse: an unmarked socket's hello last never stops the other device typing.
    const late = rt.socket("b", rt.bob.id);
    await game.webSocketMessage(late as never, hello);
    vi.setSystemTime(Date.now() + 6_000);
    await send(late, { t: "chat", say: "good-luck" });
    expect(told(late)).toEqual(["Sign in to chat."]);
    await send(other, { t: "chat", say: "", text: "still typing" });
    await send(other, { t: "chat", say: "good-luck" });
    expect(other.sent.filter((m) => m.t === "chatNo")).toEqual([]);
    expect(heard(w)).toEqual(["from the other device", "still typing", "good-luck"]);
  });

  it("a game to checkmate over its sockets: recorded once, each player told, then closed and forgotten", async () => {
    const rt = await runtime();
    const game = await rt.make();
    const players = { w: (await duelEntrant(d1Sql(rt.d1), rt.ann)).player, b: (await duelEntrant(d1Sql(rt.d1), rt.bob)).player };
    expect(await game.create("ABCDE", players)).toBe(true);
    expect(await game.create("ABCDE", players)).toBe(false);
    expect(rt.alarm).toBe(T0 + RANKED_1V1.joinSeconds * 1000);
    const w = rt.socket("w", rt.ann.id);
    const b = rt.socket("b", rt.bob.id);
    await game.webSocketMessage(w as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
    await game.webSocketMessage(b as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
    expect(b.last("game")!.game.phase).toBe("versus");
    expect(b.last("chatLog")!.packs.length).toBeGreaterThan(0);
    // The vote, the overlay, play: on its alarms.
    vi.setSystemTime(T0 + RANKED_1V1.versusMs + 100);
    await game.webSocketMessage(w as never, JSON.stringify({ t: "pick", zone: "bullet" }));
    for (const t of [T0 + RANKED_1V1.versusMs + RANKED_1V1.voteSeconds * 1000, T0 + RANKED_1V1.versusMs + RANKED_1V1.voteSeconds * 1000 + (RANKED_1V1.overlayMs + RANKED_1V1.countdownMs)]) {
      expect(rt.alarm).toBe(t);
      vi.setSystemTime(t);
      await game.alarm();
    }
    expect(w.last("game")!.game).toMatchObject({ phase: "play", control: "bullet" });
    // A restart picks it up where it was.
    const again = await rt.make();
    for (const [i, m] of ["f2f3", "e7e5", "g2g4", "d8h4"].entries()) {
      vi.setSystemTime(Date.now() + 1000);
      await again.webSocketMessage((i % 2 ? b : w) as never, JSON.stringify({ t: "move", uci: m, ply: i }));
    }
    expect(b.last("game")!.game.end).toMatchObject({ result: "0-1", reason: "checkmate" });
    await rt.settle();
    expect(w.last("outcome")!.outcome.change!.after.label).toBe("Placement 1/5");
    expect(b.last("outcome")!.outcome.change!.after.label).toBe("Placement 1/5");
    // (XP, Nov 9: a game of 2 moves each counts for no one.)
    expect(w.last("outcome")!.outcome.xp).toMatchObject({ none: "short", parts: [] });
    expect(b.last("outcome")!.outcome.xp).toMatchObject({ none: "short", parts: [] });
    const sql = d1Sql(rt.d1);
    expect((await rankedRecordOf(sql, rt.bob.id)).record).toMatchObject({ games: 1, wins: 1 });
    expect((await duelGamesOf(sql, rt.ann.id))[0]).toMatchObject({ result: "0-1", reason: "checkmate", control: "bullet" });
    // Closed once the results have been up their time: everything deleted, the sockets told.
    const end = (rt.store.get("game") as { closeAt: number }).closeAt;
    expect(rt.alarm).toBe(end);
    vi.setSystemTime(end);
    await again.alarm();
    expect(rt.store.size).toBe(0);
    expect(w.last("closed")).toBeDefined();
    expect(await again.exists()).toBe(false);
  });

  it("XP (Nov 9): 10 moves each counts; the winner's +50 in the outcome, the resigner's counted loss; once, whatever the retries", async () => {
    const rt = await runtime();
    const game = await rt.make();
    const players = { w: (await duelEntrant(d1Sql(rt.d1), rt.ann)).player, b: (await duelEntrant(d1Sql(rt.d1), rt.bob)).player };
    await game.create("FGHJK", players);
    const w = rt.socket("w", rt.ann.id);
    const b = rt.socket("b", rt.bob.id);
    await game.webSocketMessage(w as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
    await game.webSocketMessage(b as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
    for (const t of [T0 + RANKED_1V1.versusMs + RANKED_1V1.voteSeconds * 1000, T0 + RANKED_1V1.versusMs + RANKED_1V1.voteSeconds * 1000 + (RANKED_1V1.overlayMs + RANKED_1V1.countdownMs)]) {
      vi.setSystemTime(t);
      await game.alarm();
    }
    const line = "e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 c2c3 d7d6 b1d2 e8g8 e1g1 a7a6 a2a4 c8e6 f1e1 h7h6 h2h3 f8e8".split(" ");
    for (const [i, m] of line.entries()) {
      vi.setSystemTime(Date.now() + 1000);
      await game.webSocketMessage((i % 2 ? b : w) as never, JSON.stringify({ t: "move", uci: m, ply: i }));
    }
    await game.webSocketMessage(w as never, JSON.stringify({ t: "resign" }));
    await rt.settle();
    expect(b.last("game")!.game.end).toMatchObject({ result: "0-1", reason: "resign" });
    // (Its coins with its XP since Nov 25 (PLAY_COINS): a 20-second game's play coin (at least 1) and the win's 15; the outcome's
    // coin line is their sum.)
    expect(b.last("outcome")!.outcome.xp).toEqual({
      before: 0,
      after: 50,
      levelBefore: 1,
      levelAfter: 1,
      parts: [{ label: "Win", xp: 50 }],
      coins: { play: 1, bonus: 15, parts: [{ label: "Win", coins: 15 }], step: 0, today: { play: 1, bonus: 15 } },
    });
    expect(b.last("outcome")!.outcome.coins).toBe(16);
    expect(w.last("outcome")!.outcome.xp).toEqual({ before: 0, after: 0, levelBefore: 1, levelAfter: 1, parts: [], coins: { play: 1, bonus: 0, parts: [], step: null, today: { play: 1, bonus: 0 } } });
    expect(w.last("outcome")!.outcome.coins).toBe(1);
    expect(await xpOf(d1Sql(rt.d1), rt.bob.id)).toBe(50);
  });

  it("XP and its coins when D1 fails (Nov 25, the review's M1): a grant refused once is tried again at once and pays once; one still failing keeps the ranks, and the room's next try pays it, never recording the game twice", async () => {
    // (Two hours before T0: a failed recording reports itself to the ops page, whose module keeps when it last wrote; later tests, at
    // T0, then find that long past and write at once, never on a timer these fake timers hold.)
    const base = T0 - 2 * 3_600_000;
    /** A game of 10 moves each, White resigning (Black's win: 50 XP, 1 play coin and the win's 15). */
    const play = async (rt: Awaited<ReturnType<typeof runtime>>, code: string) => {
      vi.setSystemTime(base);
      const game = await rt.make();
      await game.create(code, { w: (await duelEntrant(d1Sql(rt.d1), rt.ann)).player, b: (await duelEntrant(d1Sql(rt.d1), rt.bob)).player });
      const w = rt.socket("w", rt.ann.id);
      const b = rt.socket("b", rt.bob.id);
      await game.webSocketMessage(w as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
      await game.webSocketMessage(b as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
      for (const t of [base + RANKED_1V1.versusMs + RANKED_1V1.voteSeconds * 1000, base + RANKED_1V1.versusMs + RANKED_1V1.voteSeconds * 1000 + (RANKED_1V1.overlayMs + RANKED_1V1.countdownMs)]) {
        vi.setSystemTime(t);
        await game.alarm();
      }
      const line = "e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 c2c3 d7d6 b1d2 e8g8 e1g1 a7a6 a2a4 c8e6 f1e1 h7h6 h2h3 f8e8".split(" ");
      for (const [i, m] of line.entries()) {
        vi.setSystemTime(Date.now() + 1000);
        await game.webSocketMessage((i % 2 ? b : w) as never, JSON.stringify({ t: "move", uci: m, ply: i }));
      }
      await game.webSocketMessage(w as never, JSON.stringify({ t: "resign" }));
      await rt.settle();
      return { game, w, b };
    };
    const coins = async (rt: Awaited<ReturnType<typeof runtime>>, uid: string) => (await d1Sql(rt.d1).first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", uid))?.coins ?? 0;
    // Once: White's first grant fails; tried again at once, it goes in. Each side paid once.
    const once = await runtime();
    once.slow.xpFails = 1;
    const a = await play(once, "FGHJK");
    expect(once.slow.xpFails).toBe(0);
    expect(a.b.last("outcome")!.outcome).toMatchObject({ coins: 16, xp: { after: 50 } });
    expect(a.w.last("outcome")!.outcome).toMatchObject({ coins: 1 });
    expect([await coins(once, once.bob.id), await coins(once, once.ann.id), await xpOf(d1Sql(once.d1), once.bob.id)]).toEqual([16, 1, 50]);
    // Three times in a row (all its tries): no outcome yet, the ranks kept on the room's record; the alarm's try goes on from them.
    const rt = await runtime();
    rt.slow.xpFails = 3;
    const { game, w, b } = await play(rt, "FGHJK");
    expect(w.last("outcome")).toBeUndefined();
    const stored = rt.store.get("game") as { outcomes: unknown; ranks?: Record<"w" | "b", { change: { before: { label: string }; after: { label: string } } }> };
    expect(stored.outcomes).toBeNull();
    expect(stored.ranks!.b.change.after.label).toBe("Placement 1/5");
    expect(await duelGamesOf(d1Sql(rt.d1), rt.ann.id)).toHaveLength(1);
    vi.setSystemTime(rt.alarm!);
    await game.alarm();
    await rt.settle();
    // (Its outcome as first recorded: the rank it moved from and to, not "as it stands"; the game recorded once; each side paid once.)
    const out = b.last("outcome")!.outcome;
    expect(out).toMatchObject({ coins: 16, xp: { after: 50 }, change: { after: { label: "Placement 1/5" } } });
    expect(out.change!.before.label).not.toBe(out.change!.after.label);
    expect(w.last("outcome")!.outcome).toMatchObject({ coins: 1 });
    expect(await duelGamesOf(d1Sql(rt.d1), rt.ann.id)).toHaveLength(1);
    expect((await rankedRecordOf(d1Sql(rt.d1), rt.bob.id)).record).toMatchObject({ games: 1, wins: 1 });
    expect([await coins(rt, rt.bob.id), await coins(rt, rt.ann.id), await xpOf(d1Sql(rt.d1), rt.bob.id)]).toEqual([16, 1, 50]);
  });

  it("Cancel just as it paired (abandon): called off before anyone arrives, nothing recorded; a stranger can't", async () => {
    const rt = await runtime();
    const game = await rt.make();
    const sql = d1Sql(rt.d1);
    await game.create("ABCDE", { w: (await duelEntrant(sql, rt.ann)).player, b: (await duelEntrant(sql, rt.bob)).player });
    await game.abandon("someone-else");
    expect(await game.status()).toMatchObject({ phase: "waiting" });
    await game.abandon(rt.bob.id);
    expect((rt.store.get("game") as { noShow: { result: string; reason: string; by: string } }).noShow).toMatchObject({ result: "aborted", reason: "abort", by: "b" });
    expect(await game.status()).toMatchObject({ phase: "over" });
    expect((await rankedRecordOf(sql, rt.ann.id)).stored).toBe(false);
    expect(await duelGamesOf(sql, rt.ann.id)).toEqual([]);
  });

  it("a recording lost mid-way (slow to fail, or cut short by an eviction) is tried again on a wake; the alarm never spins meanwhile", async () => {
    const rt = await runtime();
    const sql = d1Sql(rt.d1);
    const game = await rt.make();
    await game.create("ABCDE", { w: (await duelEntrant(sql, rt.ann)).player, b: (await duelEntrant(sql, rt.bob)).player });
    const w = rt.socket("w", rt.ann.id);
    const b = rt.socket("b", rt.bob.id);
    await game.webSocketMessage(w as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
    await game.webSocketMessage(b as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
    vi.setSystemTime(T0 + RANKED_1V1.versusMs + RANKED_1V1.voteSeconds * 1000 + (RANKED_1V1.overlayMs + RANKED_1V1.countdownMs));
    await game.alarm();
    await game.alarm();
    rt.slow.hang = true;
    for (const [i, m] of ["f2f3", "e7e5", "g2g4", "d8h4"].entries()) {
      vi.setSystemTime(Date.now() + 1000);
      await game.webSocketMessage((i % 2 ? b : w) as never, JSON.stringify({ t: "move", uci: m, ply: i }));
    }
    for (let i = 0; i < 100 && !rt.slow.fail; i++) await Promise.resolve();
    expect(rt.slow.fail).not.toBeNull();
    // Still recording at its retry time: the alarm moves on, never into the past (no tight loop), and no second try.
    const end = Date.now();
    vi.setSystemTime(end + 20_000);
    await game.alarm();
    expect(rt.alarm).toBeGreaterThanOrEqual(end + 20_000 + 15_000);
    // The slow try fails at last; a later alarm tries again, and this time it goes in.
    rt.slow.fail!(new Error("D1 timed out"));
    await rt.settle();
    vi.setSystemTime(rt.alarm!);
    await game.alarm();
    await rt.settle();
    expect(w.last("outcome")!.outcome.change!.after.label).toBe("Placement 1/5");
    expect(await duelGamesOf(sql, rt.ann.id)).toHaveLength(1);
    // An eviction mid-recording: a fresh object from storage (outcome not stored) records again on its alarm, harmlessly.
    const stored = rt.store.get("game") as { outcomes: unknown; recordTries: number };
    expect(stored.outcomes).not.toBeNull();
    rt.store.set("game", { ...stored, outcomes: null });
    const fresh = await rt.make();
    vi.setSystemTime(Date.now() + 15_000);
    await fresh.alarm();
    await rt.settle();
    expect(await duelGamesOf(sql, rt.ann.id)).toHaveLength(1);
    expect((await rankedRecordOf(sql, rt.bob.id)).record).toMatchObject({ games: 1, wins: 1 });
    // (Recorded before: each hears their rank as it stands, with no points named.)
    expect(w.last("outcome")!.outcome).toMatchObject({ change: { points: null, after: { label: "Placement 1/5" } }, coins: 0 });
  });

  it("a game on a test's clock where test switches are off is unranked: nothing recorded, no coins", async () => {
    for (const [envExtra, ranked] of [[{}, false], [{ TEST_SWITCHES: "1" }, true]] as const) {
      vi.setSystemTime(T0);
      const rt = await runtime(envExtra);
      const sql = d1Sql(rt.d1);
      const game = await rt.make();
      await game.create("ABCDE", { w: (await duelEntrant(sql, rt.ann)).player, b: (await duelEntrant(sql, rt.bob)).player }, { testSeconds: 30 });
      const w = rt.socket("w", rt.ann.id);
      const b = rt.socket("b", rt.bob.id);
      await game.webSocketMessage(w as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
      await game.webSocketMessage(b as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
      vi.setSystemTime(T0 + RANKED_1V1.versusMs + RANKED_1V1.voteSeconds * 1000 + (RANKED_1V1.overlayMs + RANKED_1V1.countdownMs));
      await game.alarm();
      await game.alarm();
      for (const [i, m] of ["f2f3", "e7e5", "g2g4", "d8h4"].entries()) {
        vi.setSystemTime(Date.now() + 1000);
        await game.webSocketMessage((i % 2 ? b : w) as never, JSON.stringify({ t: "move", uci: m, ply: i }));
      }
      await rt.settle();
      if (ranked) expect(b.last("outcome")!.outcome.change!.after.label).toBe("Placement 1/5");
      else expect(b.last("outcome")!.outcome).toEqual({ change: null, coins: 0, unranked: true });
      expect(await duelGamesOf(sql, rt.ann.id)).toHaveLength(ranked ? 1 : 0);
      expect((await rankedRecordOf(sql, rt.bob.id)).stored).toBe(ranked);
    }
  });

  it("an app on another protocol is told to reload; a sync or a refused move stores nothing", async () => {
    const rt = await runtime();
    const sql = d1Sql(rt.d1);
    const game = await rt.make();
    await game.create("ABCDE", { w: (await duelEntrant(sql, rt.ann)).player, b: (await duelEntrant(sql, rt.bob)).player });
    const w = rt.socket("w", rt.ann.id);
    const b = rt.socket("b", rt.bob.id);
    await game.webSocketMessage(w as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL + 1 }));
    expect(w.last("error")).toMatchObject({ message: DUEL_UPDATE, reload: true });
    expect(w.last("welcome")).toBeUndefined();
    await game.webSocketMessage(w as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
    await game.webSocketMessage(b as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
    vi.setSystemTime(T0 + RANKED_1V1.versusMs + RANKED_1V1.voteSeconds * 1000 + (RANKED_1V1.overlayMs + RANKED_1V1.countdownMs));
    await game.alarm();
    await game.alarm();
    await game.webSocketMessage(w as never, JSON.stringify({ t: "move", uci: "e2e4", ply: 0 }));
    const before = rt.writes.put;
    for (let i = 0; i < 20; i++) await game.webSocketMessage(w as never, JSON.stringify({ t: "sync" }));
    for (let i = 0; i < 20; i++) await game.webSocketMessage(w as never, JSON.stringify({ t: "move", uci: "d2d4", ply: 1 }));
    expect(rt.writes.put).toBe(before);
    expect(w.last("moveNo")).toMatchObject({ ply: 1 });
  });

  it("never a game with a seat nobody can take: create refuses a missing player", async () => {
    const rt = await runtime();
    const game = await rt.make();
    const sql = d1Sql(rt.d1);
    const bob = (await duelEntrant(sql, rt.bob)).player;
    await expect(game.create("ABCDE", { w: undefined as never, b: bob })).rejects.toThrow();
    await expect(game.create("ABCDE", { w: bob, b: bob })).rejects.toThrow();
    expect(rt.store.size).toBe(0);
  });

  it("only its two players get in", async () => {
    const rt = await runtime();
    const game = await rt.make();
    const sql = d1Sql(rt.d1);
    await game.create("ABCDE", { w: (await duelEntrant(sql, rt.ann)).player, b: (await duelEntrant(sql, rt.bob)).player });
    const res = await game.fetch(new Request("https://x/api/1v1/game/ABCDE/ws", { headers: { Upgrade: "websocket" } }));
    expect(res.status).toBe(403);
  });
});

describe("a game's recording waits out a D1 outage (Nov 10, finding 7: before, four tries in a minute, then given up)", () => {
  it("D1 down for an hour after checkmate: tried again each minute, the room stays past its closing; D1 back: recorded once, then it closes", async () => {
    const rt = await runtime();
    const game = await rt.make();
    const sql = d1Sql(rt.d1);
    // (Each failed try reports itself to the ops page, whose write waits on a timer these fake timers hold: so no rt.settle() here,
    // just the recording's own steps.)
    const tick = async () => {
      for (let i = 0; i < 200; i++) await Promise.resolve();
    };
    await game.create("ABCDE", { w: (await duelEntrant(sql, rt.ann)).player, b: (await duelEntrant(sql, rt.bob)).player });
    const w = rt.socket("w", rt.ann.id);
    const b = rt.socket("b", rt.bob.id);
    await game.webSocketMessage(w as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
    await game.webSocketMessage(b as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
    vi.setSystemTime(T0 + RANKED_1V1.versusMs + RANKED_1V1.voteSeconds * 1000 + (RANKED_1V1.overlayMs + RANKED_1V1.countdownMs));
    await game.alarm();
    await game.alarm();
    rt.slow.down = true;
    for (const [i, m] of ["f2f3", "e7e5", "g2g4", "d8h4"].entries()) {
      vi.setSystemTime(Date.now() + 1000);
      await game.webSocketMessage((i % 2 ? b : w) as never, JSON.stringify({ t: "move", uci: m, ply: i }));
    }
    await tick();
    const end = Date.now();
    // An hour of alarms with D1 down: no outcome, the room still there (its results keep 10 minutes).
    for (let i = 0; i < 200 && rt.alarm !== null && rt.alarm < end + 3_600_000; i++) {
      vi.setSystemTime(Math.max(Date.now(), rt.alarm));
      await game.alarm();
      await tick();
    }
    expect(Date.now()).toBeGreaterThan(end + RANKED_1V1.resultsKeepMinutes * 60_000);
    expect(rt.store.has("game")).toBe(true);
    expect((rt.store.get("game") as { recordTries: number }).recordTries).toBeGreaterThan(20);
    expect(await duelGamesOf(sql, rt.ann.id)).toHaveLength(0);
    // D1 back: the next try records it (once), each player hears, and the room closes.
    rt.slow.down = false;
    for (let i = 0; i < 10 && rt.store.has("game"); i++) {
      vi.setSystemTime(Math.max(Date.now(), rt.alarm ?? Date.now()));
      await game.alarm();
      await tick();
    }
    expect(await duelGamesOf(sql, rt.ann.id)).toHaveLength(1);
    expect(w.last("outcome")).toBeDefined();
    expect(rt.store.has("game")).toBe(false);
  });
});


// (The Worker, for its watch route: the engine server's container class mocked, as engine-pool.test.ts does.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const { default: worker } = await import("../src/index.ts");

describe("a game found from a town's table (#1027's review: S1, S3, S5, S6, S7)", () => {
  const RealResponse = Response;
  let pair: FakeSocket[] = [];
  beforeEach(() => {
    // (The Workers runtime's WebSocketPair and 101 answer, on Node.)
    vi.stubGlobal("WebSocketPair", function () {
      pair = [new FakeSocket(), new FakeSocket()];
      return pair;
    });
    vi.stubGlobal(
      "Response",
      class extends RealResponse {
        constructor(body?: BodyInit | null, init?: ResponseInit) {
          super(body, init?.status === 101 ? { ...init, status: 200 } : init);
        }
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  /** The town's hub as the game calls it: `townMatchOver` tells it, fails (`down`) or never answers (`hang`), as `mode` says now. */
  const hubOf = () => {
    const h = { calls: 0, mode: "ok" as "ok" | "down" | "hang" };
    const LIVE = {
      idFromName: (n: string) => n,
      get: () => ({
        async townMatchOver() {
          h.calls++;
          if (h.mode === "down") throw new Error("hub busy");
          if (h.mode === "hang") await new Promise(() => {});
        },
      }),
    };
    return { h, LIVE };
  };
  /** A game found from the town (or not, `town` false), Ann v Bob. */
  const townGame = async (env: Record<string, unknown> = {}, town = true) => {
    const rt = await runtime(env);
    const game = await rt.make();
    const sql = d1Sql(rt.d1);
    const players = { w: (await duelEntrant(sql, rt.ann)).player, b: (await duelEntrant(sql, rt.bob)).player };
    expect(await game.create("ABCDE", players)).toBe(true);
    if (town) expect(await game.townSeated([rt.ann.id, rt.bob.id])).toBe(true);
    const closeAt = () => (rt.store.get("game") as { closeAt: number }).closeAt;
    const told = () => (rt.store.get("game") as { townTold?: boolean } | undefined)?.townTold === true;
    return { rt, game, players, closeAt, told };
  };

  it("tellTown (S7): the end tells the town once, and that's stored; nothing more after, nor at the close", async () => {
    const { h, LIVE } = hubOf();
    const { rt, game, closeAt, told } = await townGame({ LIVE });
    await game.alarm();
    await rt.settle();
    expect(h.calls, "not over yet: nobody told").toBe(0);
    await game.abandon(rt.bob.id);
    await rt.settle();
    expect([h.calls, told()]).toEqual([1, true]);
    vi.setSystemTime(closeAt());
    await game.alarm();
    await rt.settle();
    expect([rt.store.has("game"), h.calls]).toEqual([false, 1]);
  });

  it("tellTown (S7): a tell that failed is tried again at the next change, then stored; a game not from the town tells nobody", async () => {
    const { h, LIVE } = hubOf();
    h.mode = "down";
    const { rt, game, told } = await townGame({ LIVE });
    await game.abandon(rt.bob.id);
    await rt.settle();
    const tries = h.calls;
    expect(tries).toBeGreaterThanOrEqual(1);
    expect(told()).toBe(false);
    h.mode = "ok";
    vi.setSystemTime(T0 + 1000);
    await game.alarm();
    await rt.settle();
    expect([h.calls, told()]).toEqual([tries + 1, true]);
    const other = await townGame({ LIVE }, false);
    await other.game.abandon(other.rt.bob.id);
    await other.rt.settle();
    expect(h.calls).toBe(tries + 1);
  });

  it("still untold as the room closes (S7, S3): one last try after the close, never awaited: a hung hub holds nothing, and the code's next game is kept", async () => {
    const { h, LIVE } = hubOf();
    h.mode = "down";
    const { rt, game, players, closeAt } = await townGame({ LIVE });
    await game.abandon(rt.bob.id);
    await rt.settle();
    h.mode = "hang";
    const before = h.calls;
    vi.setSystemTime(closeAt());
    // (Before: the close awaited the hub between its check and the close. Hung, this never came back.)
    await game.alarm();
    expect([rt.store.has("game"), h.calls]).toEqual([false, before + 1]);
    expect(await game.create("ABCDE", players)).toBe(true);
    await Promise.resolve();
    expect((rt.store.get("game") as { players: { w: { uid: string } } }).players.w.uid).toBe(rt.ann.id);
    expect(await game.exists()).toBe(true);
  });

  it("a watcher (S1): its one hello is answered with the game; a second hello, anything else or a long message closes it, unread", async () => {
    const { rt, game } = await townGame();
    const watcher = () => {
      const ws = new FakeSocket();
      ws.serializeAttachment({ color: null, watch: true });
      rt.sockets.push(ws);
      return ws;
    };
    const hello = JSON.stringify({ t: "hello", v: DUEL_PROTOCOL });
    const a = watcher();
    // (Before: 500 hellos, 500 full welcomes, each read off every socket.)
    for (let i = 0; i < 500; i++) await game.webSocketMessage(a as never, hello);
    expect(a.sent.map((m) => m.t)).toEqual(["welcome"]);
    expect(a.closed).toBe(1008);
    const writes = rt.writes.put;
    for (const text of [JSON.stringify({ t: "move", uci: "e2e4", ply: 0 }), JSON.stringify({ t: "resign" }), "{", JSON.stringify({ t: "hello", v: DUEL_PROTOCOL, x: "x".repeat(TOWN_TABLES.watchMessageMax) })]) {
      const ws = watcher();
      await game.webSocketMessage(ws as never, text);
      expect([ws.sent, ws.closed], text.slice(0, 30)).toEqual([[], 1008]);
    }
    // (Nothing a watcher sent reached the game.)
    expect(rt.writes.put).toBe(writes);
    expect(await game.status()).toMatchObject({ phase: "waiting" });
  });

  it("a refused watch is a socket closed at once with why (S5): 4003 for a game not found from the town, 4029 once TOWN_TABLES.watchersMax watch", async () => {
    const watchOf = (game: DuelGame) => () => game.fetch(new Request("https://x/api/1v1/game/ABCDE/ws?watch=1", { headers: { Upgrade: "websocket" } }));
    const plain = await townGame({}, false);
    await watchOf(plain.game)();
    expect([pair[1]!.closed, pair[1]!.reason]).toEqual([4003, "This game can't be watched."]);
    const { game } = await townGame();
    const watch = watchOf(game);
    for (let i = 0; i < TOWN_TABLES.watchersMax; i++) {
      await watch();
      expect(pair[1]!.closed).toBeNull();
    }
    await watch();
    expect([pair[1]!.closed, pair[1]!.reason]).toEqual([4029, "Too many are watching this game."]);
  });

  it("a game's own players can't watch it (Dec 3, the ranked audit's issue 2): 4003 with why; an account not in it can", async () => {
    const { rt, game } = await townGame();
    const sql = d1Sql(rt.d1);
    const watchAs = async (uid: string) =>
      game.fetch(new Request("https://x/api/1v1/game/ABCDE/ws?watch=1", { headers: { Upgrade: "websocket", cookie: `hc_session=${await createSession(sql, uid, Date.now())}` } }));
    await watchAs(rt.ann.id);
    expect([pair[1]!.closed, pair[1]!.reason]).toEqual([4003, "You're playing in this game."]);
    const cy = (await createGuest(sql, Date.now(), "Cy")).user;
    await watchAs(cy.id);
    expect(pair[1]!.closed).toBeNull();
  });

  it("a town game only on the town's word (Dec 3): made plain, townSeated makes it one and its town searchers told of it (S2); a game gone answers false", async () => {
    const { rt, game } = await townGame({}, false);
    const rec = () => rt.store.get("game") as { town?: boolean; delivered?: Record<string, boolean> };
    expect(rec().town).toBeUndefined();
    // (Bob searched from the town's table; Ann from home.)
    expect(await game.townSeated([rt.bob.id])).toBe(true);
    expect(rec()).toMatchObject({ town: true, delivered: { b: true } });
    expect(rec().delivered?.w).toBeUndefined();
    // Told of it and never connected: the queue's Cancel is their dodge.
    await game.abandon(rt.bob.id);
    expect(rt.store.get("game")).toMatchObject({ conduct: { b: "dodge" } });
    const none = await (await runtime()).make();
    expect(await none.townSeated()).toBe(false);
  });

  it("watching needs an account (S6): a guest's watch is refused at the Worker, 4003 with why, never asking the game; an account's goes to it", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const guest = await createGuest(sql, Date.now(), "Gus");
    const ann = await signInWithIdentity(sql, (await createGuest(sql, Date.now(), "Ann")).user, "email", "ann@example.com", {}, Date.now());
    const asked: string[] = [];
    const DUELS = {
      idFromName: (n: string) => n,
      get: () => ({
        exists: async () => (asked.push("exists"), true),
        fetch: async () => (asked.push("fetch"), new Response(null, { status: 101 })),
      }),
    };
    const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
    let ip = 0;
    const watch = (cookie: string) =>
      worker.fetch(new Request("https://hunchess.test/api/1v1/game/ABCDE/ws?watch=1", { headers: { Upgrade: "websocket", cookie, "cf-connecting-ip": `10.3.0.${++ip}` } }), { DB: d1, DUELS } as never, ctx);
    await watch(`hc_session=${guest.token}`);
    expect([pair[1]!.closed, pair[1]!.reason, asked]).toEqual([4003, WATCH_GUEST, []]);
    await watch(`hc_session=${await createSession(sql, ann.id, Date.now())}`);
    expect(asked).toEqual(["exists", "fetch"]);
    // (The re-review's R2: a guest asking without an upgrade gets a plain 426, never a refusal answered with a socket, which throws.)
    const plain = await worker.fetch(new Request("https://hunchess.test/api/1v1/game/ABCDE/ws?watch=1", { headers: { cookie: `hc_session=${guest.token}`, "cf-connecting-ip": "10.3.1.1" } }), { DB: d1, DUELS } as never, ctx);
    expect(plain.status).toBe(426);
    expect(asked).toEqual(["exists", "fetch"]);
  });
});

describe("the same two players' win bonus (Dec 23): from their 4th game in 24 hours it grows with the game's length, full at 3 minutes", () => {
  const MIN = 60_000;
  const PAIR = RANKED_1V1.pair;
  async function rig() {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const signed = async (name: string) => signInWithIdentity(sql, (await createGuest(sql, T0, name)).user, "email", `${name.toLowerCase()}@example.com`, {}, T0);
    const [ann, bo, cy] = [await signed("Ann"), await signed("Bo"), await signed("Cy")];
    let n = 0;
    /** One game of `ms`, recorded and paid as the game's room does it (duel-do.ts), twice, as a retry would: White's and Black's answers. */
    const play = async (w: string, b: string, ms: number, endedAt: number, over: Partial<FinishedDuel> = {}, savedAt = endedAt) => {
      const f: FinishedDuel = { id: `g${++n}`, players: { w, b }, control: "blitz", result: "1-0", reason: "resign", moves: Array.from({ length: 24 }, () => "e2e4"), times: Array.from({ length: 24 }, () => 1000), startedAt: endedAt - ms, endedAt, ...over };
      vi.setSystemTime(savedAt);
      const ranks = (await recordDuel(sql, f, endedAt))!;
      const paid = await withXp(sql, f, ranks, true);
      const again = await withXp(sql, f, (await recordDuel(sql, f, endedAt))!, true);
      expect([again.w.xp?.parts, again.b.xp?.parts]).toEqual([paid.w.xp?.parts, paid.b.xp?.parts]);
      return paid;
    };
    const win = (o: Awaited<ReturnType<typeof play>>) => [o.w.xp!.parts.find((p) => p.label === "Win")?.xp ?? 0, o.w.xp!.coins!.parts.find((p) => p.label === "Win")?.coins ?? 0];
    return { ann, bo, cy, play, win, sql };
  }
  beforeEach(() => void vi.useFakeTimers({ now: T0, toFake: ["Date"] }));
  afterEach(() => void vi.useRealTimers());

  it("a player in the silent pool is paid the same XP and coins for the same game: nothing in the answer tells them (Jan 1, 2027)", async () => {
    const pay = async (pool: boolean) => {
      const { ann, bo, play, sql } = await rig();
      if (pool) for (const p of [ann, bo]) await setCase(sql, p.id, "pool", "detection", "1 v 1: a test", T0, null, "1v1");
      if (pool) await sql.run("UPDATE anticheat_pool SET locked_at = ? WHERE user_id = ?", T0, bo.id);
      const games = [];
      for (let i = 1; i <= PAIR.gamesPerDay + 1; i++) games.push(await play(ann.id, bo.id, 2 * MIN, T0 + i * 5 * MIN));
      // (Without the day's quests, drawn by the account's id, and the totals they add to: each call makes new accounts.)
      return games.flatMap((g) => [g.w, g.b]).map(({ xp, ...o }) => ({ ...o, parts: xp!.parts.filter((p) => p.label !== "Quest"), coinParts: xp!.coins!.parts }));
    };
    const usual = await pay(false);
    expect(usual[0]!.coinParts.length).toBeGreaterThan(0);
    expect(await pay(true)).toEqual(usual);
  });

  it("the first 3 pay in full at any length; the 4th by its length; full from 3 minutes; someone else, or the next day, in full again", async () => {
    expect(PAIR).toMatchObject({ gamesPerDay: 3, fullWinMinutes: 3 });
    const { ann, bo, cy, play, win } = await rig();
    for (let i = 1; i <= PAIR.gamesPerDay; i++) expect(win(await play(ann.id, bo.id, 2 * MIN, T0 + i * 5 * MIN)), `game ${i}`).toEqual([50, 15]);
    const fourth = await play(ann.id, bo.id, 2 * MIN, T0 + 20 * MIN);
    expect(fourth.w.unranked).toBe(true);
    expect(win(fourth)).toEqual([33, 10]);
    // (Its time, and the loser's, as ever.)
    expect(fourth.w.xp!.parts[0]).toEqual({ label: "2 min", xp: 20 });
    expect(fourth.b.xp!.parts).toEqual([{ label: "2 min", xp: 20 }]);
    expect(win(await play(ann.id, bo.id, 6_000, T0 + 25 * MIN))[0]).toBe(2);
    expect(win(await play(ann.id, bo.id, 3 * MIN, T0 + 30 * MIN))[0]).toBe(50);
    expect(win(await play(ann.id, bo.id, 9 * MIN, T0 + 45 * MIN))[0]).toBe(50);
    expect(win(await play(ann.id, cy.id, 2 * MIN, T0 + 50 * MIN))[0]).toBe(50);
    expect(win(await play(ann.id, bo.id, 2 * MIN, T0 + 26 * 60 * MIN))).toEqual([50, 15]);
  });

  it("a game that ended a second before the day turned, saved after it, pays its own day's reward (Dec 24)", async () => {
    const { ann, bo, play, sql } = await rig();
    // (New Year's Eve's XP day ends on January 1 at 08:00 UTC; the room's save lands 5 minutes later.)
    const turn = Date.UTC(2027, 0, 1, 8);
    await play(ann.id, bo.id, 9 * MIN, turn - 1000, { moves: Array.from({ length: 40 }, () => "e2e4"), times: Array.from({ length: 40 }, () => 1000) }, turn + 5 * MIN);
    const days = (await sql.all<{ op_id: string }>("SELECT DISTINCT op_id FROM ledger WHERE reason = 'daily'")).map((r) => Number(r.op_id.split(":")[1]));
    expect(days).toEqual([turn - 24 * 60 * MIN, turn - 24 * 60 * MIN]);
  });

  it("a draw's coins follow the same rule", async () => {
    const { ann, bo, play } = await rig();
    const draw = { result: "1/2-1/2", reason: "agreement" } as Partial<FinishedDuel>;
    const coins = async (ms: number, at: number) => (await play(ann.id, bo.id, ms, T0 + at * MIN, draw)).b.xp!.coins!.parts.find((p) => p.label === "Draw")?.coins ?? 0;
    for (let i = 1; i <= PAIR.gamesPerDay; i++) expect(await coins(1 * MIN, i * 5)).toBe(5);
    expect(await coins(1 * MIN, 20)).toBe(2);
    expect(await coins(3 * MIN, 30)).toBe(5);
  });
});

describe("coming back into a game while the database is slow (Dec 30)", () => {
  type Rt = Awaited<ReturnType<typeof runtime>>;
  const send = (g: DuelGame, ws: FakeSocket, msg: object) => g.webSocketMessage(ws as never, JSON.stringify(msg));
  const hello = { t: "hello", v: DUEL_PROTOCOL };
  const typed = (text: string) => ({ t: "chat", say: "", text });
  const lines = (ws: FakeSocket) => ws.sent.flatMap((m) => (m.t === "chat" ? [m.line.text ?? m.line.say] : []));
  const refusals = (ws: FakeSocket) => ws.sent.flatMap((m) => (m.t === "chatNo" ? [{ reason: m.reason, message: m.message }] : []));
  const count = (ws: FakeSocket, t: string) => ws.sent.filter((m) => m.t === t).length;
  const flush = () => vi.advanceTimersByTimeAsync(0);
  const ban = (rt: Rt, id: string) => rt.sql.run("INSERT INTO chat_mod_log (user_id, at, action, until, by, reason, seen) VALUES (?, ?, 'ban', NULL, 'admin:test', 'a test ban', 0)", id, T0);

  /** Both in and in play, chat on for both and typed lines read by both; then the connection of White's drops. */
  async function inPlay(chatOn = true) {
    const rt = await runtime();
    const game = await rt.make();
    if (chatOn) for (const u of [rt.ann, rt.bob]) await rt.sql.run("UPDATE users SET chat_on = 1 WHERE id = ?", u.id);
    await game.create("ABCDE", { w: (await duelEntrant(rt.sql, rt.ann)).player, b: (await duelEntrant(rt.sql, rt.bob)).player });
    const w = rt.socket("w", rt.ann.id, { typer: true });
    const b = rt.socket("b", rt.bob.id, { typer: true });
    for (const ws of [w, b]) {
      await send(game, ws, hello);
      if (chatOn) await send(game, ws, { t: "chatPrefs", typed: true });
    }
    vi.setSystemTime(Date.now() + RANKED_1V1.versusMs + RANKED_1V1.voteSeconds * 1000 + RANKED_1V1.overlayMs + RANKED_1V1.countdownMs + 100);
    await game.alarm();
    expect(w.last("game")!.game.phase).toBe("play");
    w.closed = 1006;
    await game.webSocketClose(w as never);
    return { rt, game, b };
  }
  /** D1 says nothing until `open` is called. */
  const silence = (rt: Rt) => {
    let open = () => {};
    rt.slow.gate = new Promise<void>((r) => (open = r));
    return () => {
      rt.slow.gate = null;
      open();
    };
  };

  it("D1 silent: the game comes at once and is played, its chat once D1 answers; a line said meanwhile waits and goes", async () => {
    const { rt, game, b } = await inPlay();
    await send(game, b, typed("while you were gone"));
    const open = silence(rt);
    const w = rt.socket("w", rt.ann.id, { typer: true });
    void send(game, w, hello);
    await flush();
    expect(w.last("welcome")!.game.phase).toBe("play");
    expect(count(w, "chatLog")).toBe(0);
    // Played, with D1 still silent.
    await send(game, w, { t: "move", uci: "e2e4", ply: 0 });
    expect(b.last("move")).toMatchObject({ uci: "e2e4", ply: 0 });
    // Its device's own chat choices: no chat before the reads, whatever they are.
    void send(game, w, { t: "chatPrefs", typed: true });
    void send(game, w, typed("back"));
    void send(game, w, { t: "chat", say: "good-luck" });
    await flush();
    expect([count(w, "chatLog"), lines(b), refusals(w)]).toEqual([0, ["while you were gone"], []]);
    // The other player's line reaches them as ever, with no word that it won't be seen.
    vi.setSystemTime(Date.now() + 6000);
    await send(game, b, typed("hello again"));
    expect(lines(w)).toEqual(["hello again"]);
    expect(b.sent.filter((m) => m.t === "chat" && m.note)).toEqual([]);
    open();
    await flush();
    expect(w.last("chatLog")!.lines.map((l) => l.text)).toEqual(["while you were gone", "hello again"]);
    expect(count(w, "chatLog")).toBe(1);
    expect(lines(b)).toEqual(["while you were gone", "hello again", "back", "good-luck"]);
    expect(refusals(w)).toEqual([]);
  });

  it("a ban made while they were gone: nothing they say before it's read goes through, typed or a quick line", async () => {
    const { rt, game, b } = await inPlay();
    await ban(rt, rt.ann.id);
    const open = silence(rt);
    const w = rt.socket("w", rt.ann.id, { typer: true });
    void send(game, w, hello);
    void send(game, w, typed("let me in"));
    void send(game, w, { t: "chat", say: "good-luck" });
    await flush();
    expect(lines(b)).toEqual([]);
    open();
    await flush();
    expect(lines(b)).toEqual([]);
    expect(refusals(w).map((r) => r.reason)).toEqual(["mod", "mod"]);
  });

  it("a read that fails: the chat so far comes, and nothing goes out until the ban and the switch are read", async () => {
    const { rt, game, b } = await inPlay();
    rt.slow.dead = true;
    const w = rt.socket("w", rt.ann.id, { typer: true });
    await send(game, w, hello);
    expect(w.last("welcome")!.game.phase).toBe("play");
    expect(count(w, "chatLog")).toBe(1);
    await send(game, w, { t: "chatPrefs", typed: true });
    await send(game, w, typed("one"));
    await send(game, w, { t: "chat", say: "good-luck" });
    expect(lines(b)).toEqual([]);
    // (Told why, and never "Turn on chat to type.": theirs is on.)
    expect(refusals(w)).toEqual(Array(2).fill({ reason: "gap", message: "Servers are busy. Try again in a moment." }));
    // After a restart of the room the same: it's still not read.
    const again = await rt.make();
    await send(again, w, typed("two"));
    expect(lines(b)).toEqual([]);
    // D1 back: the next line reads them and goes.
    rt.slow.dead = false;
    await send(again, w, typed("three"));
    await send(again, w, { t: "chat", say: "good-luck" });
    expect(lines(b)).toEqual(["three", "good-luck"]);
    // A ban in force once it's back is read before the line.
    const { rt: r2, game: g2, b: b2 } = await inPlay();
    await ban(r2, r2.ann.id);
    r2.slow.dead = true;
    const w2 = r2.socket("w", r2.ann.id, { typer: true });
    await send(g2, w2, hello);
    r2.slow.dead = false;
    await send(g2, w2, { t: "chat", say: "good-luck" });
    expect([lines(b2), refusals(w2).map((r) => r.reason)]).toEqual([[], ["mod"]]);
  });

  it("chat turned on during the game: read again, so they may type; one with chat off is told to turn it on", async () => {
    const { rt, game, b } = await inPlay(false);
    const w = rt.socket("w", rt.ann.id, { typer: true });
    await send(game, w, hello);
    await send(game, w, typed("off"));
    expect(refusals(w)).toEqual([{ reason: "typed", message: "Turn on chat to type." }]);
    await rt.sql.run("UPDATE users SET chat_on = 1 WHERE id = ?", rt.ann.id);
    // (Typed right after the switch: the line waits for it.)
    await Promise.all([send(game, w, { t: "chatPrefs", typed: true }), send(game, w, typed("on"))]);
    expect(refusals(w)).toHaveLength(1);
    expect(b.last("chat")).toBeUndefined();
    await send(game, b, { t: "chatPrefs", typed: true });
    expect(b.last("chatLog")!.lines.map((l) => l.text)).toEqual(["on"]);
  });

  it("back twice while D1 is silent: the newest hello's reads count, and the chat comes once", async () => {
    const { rt, game } = await inPlay();
    const open = silence(rt);
    const first = rt.socket("w", rt.ann.id, { typer: true });
    void send(game, first, hello);
    await flush();
    first.closed = 1006;
    await game.webSocketClose(first as never);
    const w = rt.socket("w", rt.ann.id, { typer: true });
    void send(game, w, hello);
    await flush();
    expect(w.last("welcome")!.game.connected).toEqual({ w: true, b: true });
    open();
    await flush();
    expect([count(first, "chatLog"), count(w, "chatLog")]).toEqual([0, 1]);
  });

  it("another socket of theirs without the chat mark joins while the marked one's reads are out: they type as before", async () => {
    const { rt, game, b } = await inPlay();
    const open = silence(rt);
    const w = rt.socket("w", rt.ann.id, { typer: true });
    void send(game, w, hello);
    await flush();
    void send(game, rt.socket("w", rt.ann.id), hello);
    await flush();
    open();
    await flush();
    await send(game, w, typed("still here"));
    expect([lines(b), refusals(w)]).toEqual([["still here"], []]);
  });

  it("nothing is said by a side whose chat was never read: it's read first", async () => {
    const { rt, game, b } = await inPlay();
    await ban(rt, rt.ann.id);
    const w = rt.socket("w", rt.ann.id, { typer: true });
    const stored = (game as unknown as { record: { chat: { reads?: object } } }).record;
    delete stored.chat.reads;
    rt.slow.dead = true;
    await send(game, w, { t: "chat", say: "good-luck" });
    rt.slow.dead = false;
    await send(game, w, { t: "chat", say: "good-luck" });
    expect([lines(b), refusals(w).map((r) => r.reason)]).toEqual([[], ["gap", "mod"]]);
  });
});
