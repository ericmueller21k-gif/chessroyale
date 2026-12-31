import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AUTOCHESS, AUTOCHESS_PVP, CAPACITY, FRIENDS, mulberry32 } from "@chessroyale/core";
import { AC_PROTOCOL, AC_UPDATE, type AcPlayer, type AcServerMessage, type AcView } from "@chessroyale/chess/autochess";
import { ensureSchema } from "../src/accounts.ts";
import { AutoChessGame } from "../src/autochess-do.ts";
import { dismissInvite } from "../src/friends.ts";
import { Matchmaker, type DuelPlayAnswer } from "../src/matchmaker.ts";
import { PAIR_OLDEST, type Ticket } from "../src/queue.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Auto Chess between two people: the game's object (autochess-do.ts) on a fake runtime, and its queue (queue.ts PAIR_OLDEST, matchmaker.ts
 * autochessNext). The game itself: autochess-room.test.ts; on the real runtime: e2e/autochess-online.spec.ts.
 */

const T0 = 1_800_000_000_000;
const player = (uid: string): AcPlayer => ({ uid, name: uid, look: null });

class FakeSocket {
  readyState = 1;
  sent: AcServerMessage[] = [];
  constructor(private attachment: unknown) {}
  serializeAttachment(a: unknown) {
    this.attachment = JSON.parse(JSON.stringify(a));
  }
  deserializeAttachment() {
    return this.attachment;
  }
  send(text: string) {
    this.sent.push(JSON.parse(text));
  }
  close() {
    this.readyState = 3;
  }
  get game(): AcView {
    return (this.sent.filter((m) => m.t === "state").at(-1) as Extract<AcServerMessage, { t: "state" }>).game;
  }
}

function runtime() {
  const store = new Map<string, unknown>();
  const sockets: FakeSocket[] = [];
  const pending: Promise<unknown>[] = [];
  const r = { alarm: null as number | null, puts: 0 };
  const ctx = {
    storage: {
      get: async (k: string) => structuredClone(store.get(k)),
      put: async (k: string, v: unknown) => (r.puts++, void store.set(k, structuredClone(v))),
      setAlarm: async (t: number) => void (r.alarm = t),
      deleteAlarm: async () => void (r.alarm = null),
      deleteAll: async () => store.clear(),
    },
    getWebSockets: () => sockets,
    waitUntil: (p: Promise<unknown>) => void pending.push(p),
    blockConcurrencyWhile: (fn: () => Promise<unknown>) => fn(),
  };
  /** The object as Cloudflare starts it (again): the storage and sockets stay, everything in memory is new. */
  const wake = async (env: object = {}) => {
    const g = new AutoChessGame(ctx as unknown as DurableObjectState, env as never);
    await new Promise((res) => setImmediate(res));
    return g;
  };
  const socket = (seat: "a" | "b", marks: object = { typer: true }) => {
    const ws = new FakeSocket({ seat, uid: seat === "a" ? "ann" : "bob", ...marks });
    sockets.push(ws);
    return ws;
  };
  const say = (g: AutoChessGame, ws: FakeSocket, msg: object) => g.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
  const at = async (g: AutoChessGame, ms: number) => {
    vi.setSystemTime(ms);
    await g.alarm();
  };
  return { r, store, wake, socket, say, at, settled: () => Promise.all(pending) };
}

const hello = { t: "hello", v: AC_PROTOCOL };

async function playing(env: object = {}) {
  const rt = runtime();
  const g = await rt.wake(env);
  expect(await g.create("ABCDE", { a: player("ann"), b: player("bob") })).toBe(true);
  const [a, b] = [rt.socket("a"), rt.socket("b")];
  await rt.say(g, a, hello);
  await rt.say(g, b, hello);
  return { ...rt, g, a, b };
}

describe("the game's object", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: T0 });
    // (The same rolls every run: by chance two first buys can draw at once, a fight with no moves.)
    const rng = mulberry32(3);
    vi.spyOn(crypto, "getRandomValues").mockImplementation((into) => {
      const list = into as unknown as Uint32Array;
      for (let i = 0; i < list.length; i++) list[i] = Math.floor(rng() * 2 ** 32);
      return into;
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("plays a round: each step on its alarm, the fight worked out by the object, the same moves to both", async () => {
    const { r, g, a, b, at, settled, say } = await playing();
    expect(a.game.phase).toBe("meet");
    expect(r.alarm).toBe(T0 + AUTOCHESS.introSeconds * 1000);
    await at(g, r.alarm!);
    expect(b.game).toMatchObject({ phase: "buy", round: 1 });
    // (The next alarm is the first reveal.)
    expect(r.alarm).toBe(Date.now() + AUTOCHESS.revealSeconds * 1000);
    for (const ws of [a, b]) {
      const offer = ws.game.you!.shop!.slots[0]!;
      await say(g, ws, { t: "buy", round: 1, slot: 0, ...offer });
    }
    while (a.game.phase !== "fight") await at(g, r.alarm!);
    await settled();
    expect(a.game.fight).toMatchObject({ done: true });
    expect(a.game.fight!.moves.length).toBeGreaterThan(0);
    expect(b.game.fight).toEqual(a.game.fight);
    expect(r.alarm).toBe(a.game.endsAt);
    await at(g, r.alarm!);
    expect(a.game.phase).toBe("result");
  }, 30_000);

  it("a restart in the middle of a fight works it out again, the same", async () => {
    const rt = await playing();
    const { r, g, a, at } = rt;
    await at(g, r.alarm!);
    for (const ws of [a, rt.b]) await rt.say(g, ws, { t: "buy", round: 1, slot: 0, ...ws.game.you!.shop!.slots[0]! });
    while (a.game.phase !== "fight") await at(g, r.alarm!);
    // (As stored when the fight began: nothing of it worked out yet.)
    const stored = structuredClone(rt.store.get("game"));
    expect(stored).toMatchObject({ phase: "fight", fight: { done: false } });
    await rt.settled();
    const moves = a.game.fight!.moves;
    rt.store.set("game", stored);
    const again = await rt.wake();
    await at(again, Date.now() + AUTOCHESS_PVP.fightRetrySeconds * 1000);
    await rt.settled();
    expect(a.game.fight).toMatchObject({ done: true, moves });
  }, 30_000);

  it("a player who drops can come back after a restart; the socket's own seat decides who it is", async () => {
    const rt = await playing();
    await rt.at(rt.g, rt.r.alarm!);
    rt.a.close();
    await rt.g.webSocketClose(rt.a as unknown as WebSocket);
    expect(rt.b.game.themGoneUntil).toBe(Date.now() + AUTOCHESS_PVP.goneSeconds * 1000);
    const again = await rt.wake();
    const back = rt.socket("a");
    await rt.say(again, back, hello);
    expect(back.game).toMatchObject({ phase: "buy", players: { you: { uid: "ann" } } });
    expect(rt.b.game.themGoneUntil).toBeNull();
  });

  it("an older app is told to reload, and one that hasn't said hello is sent nothing and does nothing", async () => {
    const rt = await playing();
    const old = rt.socket("a");
    await rt.say(rt.g, old, { t: "leave" });
    await rt.say(rt.g, old, { t: "hello", v: 0 });
    expect(old.sent).toMatchObject([{ t: "error", message: AC_UPDATE, reload: true }]);
    expect(rt.a.game.phase).toBe("meet");
  });

  it("a guest sends no line; a player signed in does", async () => {
    const rt = await playing();
    const guest = rt.socket("a", { hello: true });
    await rt.say(rt.g, guest, { t: "say", line: 1 });
    expect(guest.sent.at(-1)).toMatchObject({ t: "sayNo", reason: "signin" });
    expect(rt.b.sent.some((m) => m.t === "said")).toBe(false);
    await rt.say(rt.g, rt.a, { t: "say", line: 1 });
    expect(rt.b.sent.at(-1)).toMatchObject({ t: "said", from: "them", line: 1 });
  });

  it("a player with a chat ban sends no line, and is told until when", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql);
    await sql.run("INSERT INTO chat_mod_log (at, user_id, action, by, reason, until) VALUES (?, 'ann', 'ban', 'admin:e', 'slurs', ?)", T0, T0 + 86_400_000);
    const rt = await playing({ DB: d1 });
    for (const ws of [rt.a, rt.b]) await rt.say(rt.g, ws, { t: "say", line: 1 });
    expect(rt.a.sent.filter((m) => m.t === "sayNo")).toMatchObject([{ reason: "mod", block: { until: T0 + 86_400_000 } }]);
    expect(rt.a.sent.filter((m) => m.t === "said")).toMatchObject([{ from: "them" }]);
  });

  it("Cancel just after pairing calls the game off at once, so the other player isn't left waiting", async () => {
    const rt = runtime();
    const g = await rt.wake();
    await g.create("ABCDE", { a: player("ann"), b: player("bob") });
    const b = rt.socket("b");
    await rt.say(g, b, hello);
    await g.abandon("someone-else");
    expect(b.game.phase).toBe("waiting");
    await g.abandon("ann");
    expect(b.game.end).toEqual({ winner: null, why: "noshow" });
  });

  it("two open tabs nobody touches: the game ends by itself, closes, and sets no alarm again", async () => {
    const rt = await playing();
    for (let i = 0; rt.r.alarm !== null; i++) {
      expect(i).toBeLessThan(200);
      await rt.at(rt.g, rt.r.alarm);
      await rt.settled();
    }
    expect(rt.a.game).toMatchObject({ round: AUTOCHESS_PVP.idleRounds, end: { winner: null, why: "both_gone" } });
    expect([rt.store.size, rt.r.alarm, await rt.g.status()]).toEqual([0, null, null]);
  }, 30_000);

  it("a finished game refuses its code to another until it closes, then deletes everything", async () => {
    const rt = await playing();
    await rt.say(rt.g, rt.a, { t: "leave" });
    expect(rt.b.game.end).toEqual({ winner: "you", why: "left" });
    expect(await rt.g.create("ABCDE", { a: player("cy"), b: player("di") })).toBe(false);
    // (Its two players are told it's theirs, so an app refused its socket for another reason tries again; anyone else's stops.)
    expect(await Promise.all(["ann", "bob", "cy", undefined].map(async (uid) => (await rt.g.status(uid))!.yours))).toEqual([true, true, false, false]);
    await rt.at(rt.g, rt.r.alarm!);
    expect(rt.b.sent.at(-1)).toMatchObject({ t: "closed" });
    expect([rt.store.size, rt.r.alarm, await rt.g.status()]).toEqual([0, null, null]);
  });
});

describe("the queue", () => {
  const ticket = (uid: string, blocks: string[] = []): Ticket => ({ id: uid, at: 0, seenAt: 0, info: { uid, player: player(uid), blocks } });
  const pairs = (...t: Ticket[]) => PAIR_OLDEST.group(t, 0).map((g) => g.tickets.map((x) => x.id).join("+"));

  it("pairs the two who waited longest; never an account with itself, nor two with a block between them, whoever made it", () => {
    expect(pairs(ticket("ann"), ticket("bob"), ticket("cy"))).toEqual(["ann+bob"]);
    expect(pairs(ticket("ann"), ticket("ann"), ticket("bob"))).toEqual(["ann+bob"]);
    expect(pairs(ticket("ann", ["bob"]), ticket("bob"), ticket("cy"), ticket("di"))).toEqual(["ann+cy", "bob+di"]);
    expect(pairs(ticket("bob"), ticket("ann", ["bob"]))).toEqual([]);
    expect(pairs({ id: "x", at: 0, seenAt: 0 }, ticket("ann"))).toEqual([]);
    // (A friend's invite: those two alone, each named on the other's ticket.)
    const to = (uid: string, friend: string, code = "AAAAA"): Ticket => ({ ...ticket(uid), info: { ...ticket(uid).info, invite: { code, friend } } });
    expect(pairs(to("ann", "bob"), ticket("bob"), ticket("cy"), to("bob", "ann"))).toEqual(["ann+bob", "bob+cy"]);
    const took = to("bob", "ann", "BBBBB");
    for (const other of [to("cy", "ann"), to("bob", "cy"), { ...took, info: { ...took.info, invite: { code: "BBBBB", friend: "ann", accepts: true } } }]) expect(pairs(to("ann", "bob"), other)).toEqual([]);
    // (Two who invited each other, each by a code of their own.)
    expect(pairs(to("ann", "bob"), took)).toEqual(["ann+bob"]);
  });

  class Queue extends Matchmaker {
    protected override holdMs = 60;
    hold(ms: number) {
      this.holdMs = ms;
    }
  }
  it("two searches make one game with both in it; a second search while it's open answers that game", async () => {
    const made = new Map<string, { a: AcPlayer; b: AcPlayer }>();
    const over = new Set<string>();
    const games = {
      idFromName: (n: string) => n,
      get: (code: string) => ({
        create: async (c: string, players: { a: AcPlayer; b: AcPlayer }) => !!made.set(c, players),
        status: async () => ({ phase: over.has(code) ? "over" : "buy" }),
      }),
    };
    const store = new Map<string, unknown>();
    const ctx = {
      storage: { get: async (k: string) => store.get(k), put: async (k: string, v: unknown) => void store.set(k, v), delete: async (k: string) => store.delete(k), list: async () => new Map() },
      blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn(),
      waitUntil: () => undefined,
    };
    const mm = new Queue(ctx as unknown as DurableObjectState, { AUTOCHESS: games } as never);
    const ask = (uid: string, n = 1): Promise<DuelPlayAnswer> => mm.autochessNext(null, { ...ticket(uid).info, search: { tab: uid, n } });
    const first = await ask("ann");
    expect(first).toMatchObject({ searching: true });
    const second = await ask("bob");
    const code = (second as { code: string }).code;
    expect(made.size).toBe(1);
    expect([made.get(code)!.a.uid, made.get(code)!.b.uid].sort()).toEqual(["ann", "bob"]);
    expect(await mm.autochessNext((first as { ticket: string }).ticket)).toMatchObject({ code });
    expect(await ask("ann", 2)).toEqual({ playing: code });
    // (That game is the second search's now: the first one's late cancel leaves it be.)
    expect(await mm.cancel((first as { ticket: string }).ticket, { tab: "ann", n: 1 })).toEqual({});
    over.add(code);
    expect(await ask("ann")).toMatchObject({ searching: true });
    expect(await mm.autochessNext("unknown-ticket")).toEqual({ expired: true });
  });

  /** A queue on a real invites table: `invite` stores one and searches as its sender, `accept` as the friend it's to. */
  async function invites() {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const made: { players: Record<string, AcPlayer>; invited: boolean }[] = [];
    const games = { idFromName: (n: string) => n, get: () => ({ create: async (_c: string, players: Record<string, AcPlayer>, _quick: boolean, invited: boolean) => !!made.push({ players, invited }), status: async () => ({ phase: "buy" }) }) };
    const ctx = { storage: { get: async () => undefined, put: async () => undefined, delete: async () => true, list: async () => new Map() }, blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn(), waitUntil: () => undefined };
    const mm = new Queue(ctx as unknown as DurableObjectState, { AUTOCHESS: games, DB: d1 } as never);
    const search = (uid: string, n: number, invite?: object, tab = uid): Promise<DuelPlayAnswer> => mm.autochessNext(null, { ...ticket(uid).info, search: { tab, n }, ...(invite ? { invite } : {}) });
    const invite = async (from: string, to: string, code: string, n = 1) => {
      await sql.run("INSERT OR REPLACE INTO invites (from_id, to_id, kind, code, at, expires_at) VALUES (?, ?, 'autochess', ?, ?, ?)", from, to, code, Date.now(), Date.now() + FRIENDS.inviteMinutes * 60_000);
      return ((await search(from, n, { code, friend: to })) as { ticket: string }).ticket;
    };
    const accept = (uid: string, from: string, code: string) => search(uid, 1, { code, friend: from, accepts: true });
    const open = async () => (await sql.all<{ code: string }>("SELECT code FROM invites WHERE expires_at > ?", Date.now())).map((r) => r.code);
    return { sql, mm, made, search, invite, accept, open };
  }
  const asks = (w: Awaited<ReturnType<typeof invites>>, t: string) => w.mm.autochessNext(t);

  it("a search's first ask is answered with its ticket at once, so a Cancel reaches it: nobody is paired with a search already canceled", async () => {
    const w = await invites();
    w.mm.hold(3000);
    const at = Date.now();
    const ann = (await w.search("ann", 1)) as { ticket: string };
    expect(ann).toMatchObject({ searching: true, ticket: expect.any(String) });
    expect(Date.now() - at).toBeLessThan(1000);
    await w.mm.cancel(ann.ticket, { tab: "ann", n: 1 });
    expect(await w.search("bob", 1)).toMatchObject({ searching: true });
    expect(w.made).toHaveLength(0);
    expect(await w.search("ann", 2)).toHaveProperty("code");
    expect(w.made).toHaveLength(1);
  });

  it("a friend's invite is for those two alone: strangers pair with each other, and the one who accepts gets the one who asked", async () => {
    const w = await invites();
    const ann = await w.invite("ann", "bob", "AAAAA");
    expect(await w.search("cy", 1)).toMatchObject({ searching: true });
    // (Someone else with the code, or its friend with another's: not let in.)
    expect(await w.accept("di", "ann", "AAAAA")).toEqual({ ended: "ended" });
    expect(await w.accept("bob", "ann", "BBBBB")).toEqual({ ended: "ended" });
    const { code } = (await w.accept("bob", "ann", "AAAAA")) as { code: string };
    expect(await asks(w, ann)).toMatchObject({ code });
    expect(w.made.map((m) => [Object.values(m.players).map((p) => p.uid).sort(), m.invited])).toEqual([[["ann", "bob"], true]]);
    expect(await w.sql.all("SELECT 1 FROM invites")).toEqual([]);
    expect(await w.search("di", 1)).toHaveProperty("code");
    expect(w.made[1]!.invited).toBe(false);
  });

  it("every way out drops the invite, and an Accept after it opens nothing: Cancel, another search in this tab or another, no more asking", async () => {
    const w = await invites();
    const gone = async (code: string) => {
      expect(await w.accept("bob", "ann", code)).toEqual({ ended: "ended" });
      expect(await w.open()).toEqual([]);
    };
    await w.mm.cancel(await w.invite("ann", "bob", "AAAAA", 1), { tab: "ann", n: 1 });
    await gone("AAAAA");
    await w.invite("ann", "bob", "BBBBB", 2);
    await w.search("ann", 3);
    await gone("BBBBB");
    // (An invite ends a search the same way, and its other tab, asking again, joins it rather than ending it.)
    await w.search("ann", 1, undefined, "laptop");
    const c = await w.invite("ann", "bob", "CCCCC", 4);
    expect(await w.search("ann", 1, undefined, "laptop")).toMatchObject({ ticket: c });
    expect(await w.search("ann", 3)).toMatchObject({ ticket: c });
    await w.search("ann", 1, undefined, "phone");
    await gone("CCCCC");
    await w.invite("ann", "bob", "DDDDD", 5);
    vi.useFakeTimers({ now: Date.now() + CAPACITY.queue.ticketTtlMs + 1, toFake: ["Date"] });
    await gone("DDDDD");
    vi.useRealTimers();
    expect(w.made).toEqual([]);
  });

  it("the one who asked hears what became of it: declined, unanswered, or still open; a read that fails ends nothing", async () => {
    const w = await invites();
    const first = await w.invite("ann", "bob", "AAAAA", 1);
    expect(await asks(w, first)).toMatchObject({ searching: true });
    await w.sql.run("DELETE FROM invites");
    expect(await asks(w, first)).toEqual({ ended: "declined" });
    expect(await asks(w, first)).toEqual({ expired: true });
    const second = await w.invite("ann", "bob", "BBBBB", 2);
    await w.sql.run("UPDATE invites SET at = 1, expires_at = ?", 1 + FRIENDS.inviteMinutes * 60_000);
    expect(await asks(w, second)).toEqual({ ended: "unanswered" });
    const closed = await w.invite("ann", "bob", "DDDDD", 3);
    await dismissInvite(w.sql, "bob", "ann", Date.now());
    expect(await asks(w, closed)).toEqual({ ended: "declined" });
    const third = await w.invite("ann", "bob", "CCCCC", 4);
    await w.sql.run("ALTER TABLE invites RENAME TO away");
    expect(await asks(w, third)).toMatchObject({ searching: true });
  });

  it("the one who accepted stops waiting once the one who asked has left", async () => {
    const w = await invites();
    const ann = await w.invite("ann", "bob", "AAAAA");
    // (Kept apart by a block made meanwhile, so the two wait in line together.)
    const bob = (await w.mm.autochessNext(null, { ...ticket("bob", ["ann"]).info, search: { tab: "bob", n: 1 }, invite: { code: "AAAAA", friend: "ann", accepts: true } })) as { ticket: string };
    expect(await asks(w, bob.ticket)).toMatchObject({ searching: true });
    await w.mm.cancel(ann, { tab: "ann", n: 1 });
    expect(await asks(w, bob.ticket)).toEqual({ ended: "ended" });
    expect(await asks(w, bob.ticket)).toEqual({ expired: true });
  });

  it("both invite each other at the same moment: one game, and neither invite is left", async () => {
    const w = await invites();
    const [ann, bob] = [await w.invite("ann", "bob", "AAAAA"), await w.invite("bob", "ann", "BBBBB")];
    const [a, b] = [await asks(w, ann), await asks(w, bob)] as { code: string }[];
    expect(a!.code).toBeTruthy();
    expect(b!.code).toBe(a!.code);
    expect(w.made.map((m) => m.invited)).toEqual([true]);
    await vi.waitFor(async () => expect(await w.sql.all("SELECT 1 FROM invites")).toEqual([]));
  });

  it("an app that goes without a word: its invite closes by itself, though nobody asks the queue anything", async () => {
    const w = await invites();
    await w.invite("ann", "bob", "AAAAA");
    expect(await w.open()).toEqual(["AAAAA"]);
    vi.useFakeTimers({ now: Date.now() + CAPACITY.queue.ticketTtlMs + 1, toFake: ["Date"] });
    await vi.waitFor(async () => expect(await w.open()).toEqual([]), { timeout: CAPACITY.queue.formEveryMs * 3 });
  });

  it("a search asked again is given its own ticket for that friend, or the game it found; another search, tab or friend isn't", async () => {
    const w = await invites();
    const ann = await w.invite("ann", "bob", "AAAAA", 2);
    const again = (tab: string, n: number, friend: string) => w.mm.autochessOpen("ann", { tab, n }, friend);
    expect(await again("ann", 2, "bob")).toMatchObject({ searching: true, ticket: ann });
    for (const [tab, n, friend] of [["ann", 1, "bob"], ["ann", 3, "bob"], ["laptop", 2, "bob"], ["ann", 2, "cy"]] as const) expect(await again(tab, n, friend)).toBeNull();
    // (Nor is another account, whatever it sends.)
    expect(await w.mm.autochessOpen("cy", { tab: "ann", n: 2 }, "bob")).toBeNull();
    const { code } = (await w.accept("bob", "ann", "AAAAA")) as { code: string };
    expect(await again("ann", 2, "bob")).toEqual({ playing: code });
    expect(await w.mm.autochessOpen("bob", { tab: "bob", n: 1 })).toEqual({ playing: code });
  });
});
