import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LEAVES, MODE_RANKS_LIVE, lockedLine, partyLockedLine } from "@chessroyale/core";
import { SQUADS_PROTOCOL } from "@chessroyale/chess/squads";
import { createGuest, createSession, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { modeLockOf } from "../src/mode-ranks.ts";
import { rankedLeaves } from "../src/ranked-schema.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server's container needs the Workers runtime; nothing here reaches it.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/engine.ts", async (real) => ({ ...(await real<object>()), serverScoreAt: async () => null }));
const { default: worker } = await import("../src/index.ts");
const { SquadsParty } = await import("../src/squads-do.ts");

/**
 * Ranked's leave rules in 50 v 50 and Squads (Dec 5, docs/decisions/2026-12-05-mode-ranks-live.md): each mode's own marks, counted among
 * its own counted matches, lock that mode's queue as 1 v 1's lock 1 v 1 (LEAVES, one set of numbers), at PLAY and at a party's Find match.
 */

const T0 = Date.UTC(2026, 11, 5, 12);
const MIN = 60_000;
const TEST = { TEST_SWITCHES: "1" };

async function player(sql: Sql, name: string): Promise<User> {
  const g = await createGuest(sql, T0 - 3_600_000, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, T0 - 3_600_000);
}

/** `n` leaves in `mode`, the latest `ago` before now, one counted match apart, with the mode's record at that many matches. */
async function leaves(sql: Sql, userId: string, mode: "1v1" | "crowd" | "squads", n: number, ago = 10 * MIN): Promise<void> {
  for (let i = 0; i < n; i++) {
    const at = T0 - ago - (n - 1 - i) * MIN;
    await sql.run("INSERT INTO ranked_conduct (user_id, match_id, at, mode, kind, games, rp, nonce) VALUES (?, ?, ?, ?, 'leave', ?, 10, ?)", userId, `M${mode}${i}`, at, mode, 10 + i, `M${mode}${i}`);
  }
  if (mode === "1v1") await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, 1500, 80, ?, 0, 0, 0, 500)", userId, 10 + n - 1);
  else await sql.run("INSERT INTO ranked_modes (user_id, mode, rating, rd, games, wins, ladder) VALUES (?, ?, 1500, 80, ?, 0, 500)", userId, mode, 10 + n - 1);
}

describe("each mode's standing from its own marks", () => {
  it("8 leaves among a mode's last 20 matches lock that mode alone, for LEAVES.lockHours from the latest", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const ann = await player(sql, "Ann");
    await leaves(sql, ann.id, "crowd", LEAVES.lockAt);
    const crowd = await rankedLeaves(sql, ann.id, T0, "crowd");
    expect(crowd).toMatchObject({ marks: LEAVES.lockAt, lock: "leaves", lockedUntil: T0 - 10 * MIN + LEAVES.lockHours * 3_600_000 });
    // (Squads' marks and 1 v 1's are their own: 50 v 50's leaves lock neither.)
    expect(await rankedLeaves(sql, ann.id, T0, "squads")).toMatchObject({ marks: 0, lockedUntil: null });
    expect(await rankedLeaves(sql, ann.id, T0)).toMatchObject({ marks: 0, lockedUntil: null });
    // One fewer: not locked (the delayed queue's count is worked out, but 50 v 50 and Squads don't use it).
    const bo = await player(sql, "Bo");
    await leaves(sql, bo.id, "squads", LEAVES.lockAt - 1);
    expect(await rankedLeaves(sql, bo.id, T0, "squads")).toMatchObject({ marks: LEAVES.lockAt - 1, lockedUntil: null });
    // Clean counted matches push old marks out of the window, as 1 v 1's games do.
    await sql.run("UPDATE ranked_modes SET games = games + ? WHERE user_id = ? AND mode = 'crowd'", LEAVES.window, ann.id);
    expect(await rankedLeaves(sql, ann.id, T0, "crowd")).toMatchObject({ lockedUntil: null });
    // And 1 v 1's marks still lock 1 v 1 only.
    const cy = await player(sql, "Cy");
    await leaves(sql, cy.id, "1v1", LEAVES.lockAt);
    expect((await rankedLeaves(sql, cy.id, T0)).lock).toBe("leaves");
    expect((await rankedLeaves(sql, cy.id, T0, "crowd")).lockedUntil).toBeNull();
  });

  it("a lock only while the mode's rank is recorded and the leave rules aren't resting; past its hours, none", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const ann = await player(sql, "Ann");
    await leaves(sql, ann.id, "crowd", LEAVES.lockAt);
    expect(await modeLockOf(TEST, sql, ann.id, "crowd", T0)).toMatchObject({ lock: "leaves" });
    const resting: object = { ...TEST, PAUSE_LEAVE_PENALTIES: "1" };
    const paused: object = { ...TEST, PAUSE_MODE_RANKS: "1" };
    expect(await modeLockOf(resting, sql, ann.id, "crowd", T0)).toBeNull();
    expect(await modeLockOf(paused, sql, ann.id, "crowd", T0)).toBeNull();
    expect(await modeLockOf(TEST, sql, ann.id, "crowd", T0 + LEAVES.lockHours * 3_600_000)).toBeNull();
    expect(await modeLockOf(TEST, sql, ann.id, "squads", T0)).toBeNull();
    // The gate itself (#1252's review, N6): the live switch alone locks, with no test server; switched off, nothing does.
    expect(MODE_RANKS_LIVE.crowd).toBe(true);
    expect(await modeLockOf({}, sql, ann.id, "crowd", T0)).toMatchObject({ lock: "leaves" });
    MODE_RANKS_LIVE.crowd = false;
    try {
      expect(await modeLockOf({}, sql, ann.id, "crowd", T0)).toBeNull();
    } finally {
      MODE_RANKS_LIVE.crowd = true;
    }
  });
});

describe("the queues refuse a locked player, as 1 v 1's", () => {
  const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
  let ip = 0;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0);
  });
  afterEach(() => vi.useRealTimers());

  async function world() {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const asked: string[] = [];
    const MATCHMAKER = { idFromName: (n: string) => n, get: (n: string) => ({ next: async () => (asked.push(n), { code: "ABCDE" }) }) };
    const env = { DB: d1, MATCHMAKER, ...TEST };
    const post = async (u: User, path: string, more: Record<string, string> = {}) => {
      asked.length = 0;
      const cookie = `hc_session=${await createSession(sql, u.id, Date.now())}`;
      const res = await worker.fetch(new Request(`https://hunchess.test${path}`, { method: "POST", headers: { cookie, "cf-connecting-ip": `10.3.0.${++ip}` } }), { ...env, ...more } as never, ctx);
      return { status: res.status, body: (await res.json()) as Record<string, unknown>, asked: [...asked] };
    };
    return { sql, post };
  }

  it("50 v 50's PLAY (Default and Bots off) and Squads' PLAY: 403 with the mode's line and until when, an ask with a ticket too; a raid and the other mode pass", async () => {
    const w = await world();
    const ann = await player(w.sql, "Ann");
    await leaves(w.sql, ann.id, "crowd", LEAVES.lockAt);
    const until = T0 - 10 * MIN + LEAVES.lockHours * 3_600_000;
    for (const path of ["/api/play", "/api/play?type=botsoff"]) {
      const r = await w.post(ann, path);
      expect(r, path).toMatchObject({ status: 403, body: { message: lockedLine("leaves", LEAVES, "crowd"), lockedUntil: until, lock: "leaves" }, asked: [] });
    }
    expect(lockedLine("leaves", LEAVES, "crowd")).toBe(`You've left too many 50 v 50 matches early, so 50 v 50 is locked for ${LEAVES.lockHours} hours.`);
    expect((await w.post(ann, "/api/play?mode=raid")).asked).toEqual(["raid-default"]);
    expect((await w.post(ann, "/api/squads/play")).asked).toEqual(["squads-default"]);
    // An ask with a ticket is read too: the matchmaker would start a new search for a ticket it never issued (#1252's review, F1).
    for (const path of ["/api/play?ticket=x", "/api/play?ticket=ticket-0001", "/api/play?type=botsoff&ticket=ticket-0001"]) {
      expect(await w.post(ann, path), path).toMatchObject({ status: 403, body: { lock: "leaves" }, asked: [] });
    }
    // The leave rules resting (PAUSE_LEAVE_PENALTIES) or the ranks (PAUSE_MODE_RANKS): no lock.
    expect((await w.post(ann, "/api/play", { PAUSE_LEAVE_PENALTIES: "1" })).asked).toEqual(["crowd-default"]);
    expect((await w.post(ann, "/api/play", { PAUSE_MODE_RANKS: "1" })).asked).toEqual(["crowd-default"]);
    // Squads' own marks lock Squads.
    const bo = await player(w.sql, "Bo");
    await leaves(w.sql, bo.id, "squads", LEAVES.lockAt);
    expect(await w.post(bo, "/api/squads/play")).toMatchObject({ status: 403, body: { message: lockedLine("leaves", LEAVES, "squads"), lock: "leaves" }, asked: [] });
    for (const path of ["/api/squads/play?ticket=x", "/api/squads/play?ticket=ticket-0001"]) {
      expect(await w.post(bo, path), path).toMatchObject({ status: 403, body: { lock: "leaves" }, asked: [] });
    }
    expect((await w.post(bo, "/api/play")).asked).toEqual(["crowd-default"]);
  });
});

describe("a party with a locked member waits with its line until the lock ends or they leave", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0);
  });
  afterEach(() => vi.useRealTimers());

  type Sock = { sent: { t: string; party?: { busy?: { message: string }; state?: string } }[]; closed: number | null; att: unknown; serializeAttachment(a: unknown): void; deserializeAttachment(): unknown; send(t: string): void; close(c: number): void };
  async function partyOf(kind: "crowd" | "squads") {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const asked: string[] = [];
    const MATCHMAKER = { idFromName: (n: string) => n, get: (n: string) => ({ next: async () => (asked.push(n), { busy: true, ticket: "t-1", position: 1, waitSeconds: 5, retryMs: 3000, message: "Servers are busy" }), cancel: async () => ({}) }) };
    const store = new Map<string, unknown>();
    const sockets: Sock[] = [];
    const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
    let loading: Promise<unknown> = Promise.resolve();
    const ctx = {
      storage: { get: async (k: string) => clone(store.get(k)), put: async (k: string, v: unknown) => void store.set(k, clone(v)), setAlarm: async () => {}, deleteAlarm: async () => {}, deleteAll: async () => store.clear() },
      getWebSockets: () => sockets.filter((s) => s.closed === null),
      acceptWebSocket: (ws: Sock) => void sockets.push(ws),
      waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined),
      blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
    };
    const party = new SquadsParty(ctx as unknown as DurableObjectState, { DB: d1, MATCHMAKER, ...TEST } as never);
    await loading;
    const ann = await player(sql, "Ann");
    const bo = await player(sql, "Bo");
    expect(await party.create("PRTYA", `${kind}-default`, 60_000, kind === "crowd" ? "crowd" : undefined, `${kind}-default.engine`, ann.id)).toBe(true);
    const hello = async (u: User) => {
      const ws: Sock = {
        sent: [],
        closed: null,
        att: { userId: u.id, name: u.name },
        serializeAttachment(a) {
          this.att = clone(a);
        },
        deserializeAttachment() {
          return this.att;
        },
        send(t) {
          this.sent.push(JSON.parse(t));
        },
        close(c) {
          this.closed = c;
        },
      };
      sockets.push(ws);
      await party.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", v: SQUADS_PROTOCOL }));
      return ws;
    };
    const send = (ws: Sock, msg: object) => party.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
    const busy = (ws: Sock) => ws.sent.flatMap((m) => (m.party?.busy ? [m.party.busy.message] : [])).at(-1);
    return { sql, party, ann, bo, hello, send, busy, asked };
  }

  it("50 v 50: a party of one can't get round the lock; once it ends, the party's next ask goes in", async () => {
    const P = await partyOf("crowd");
    const annWs = await P.hello(P.ann);
    await leaves(P.sql, P.ann.id, "crowd", LEAVES.lockAt);
    await P.send(annWs, { t: "queue" });
    expect(P.asked).toEqual([]);
    expect(P.busy(annWs)).toBe(partyLockedLine("Ann"));
    expect(partyLockedLine("Ann")).toBe("Ann is locked out for leaving matches early.");
    expect((await P.party.status())!.state).toBe("queueing");
    // Asked again each minute while it holds no ticket: still locked, still waiting.
    vi.setSystemTime(T0 + 61_000);
    await P.party.alarm();
    expect(P.asked).toEqual([]);
    vi.setSystemTime(T0 - 10 * MIN + LEAVES.lockHours * 3_600_000 + 1);
    await P.party.alarm();
    expect(P.asked).toEqual(["crowd-default"]);
  });

  it("Squads: Find match with a locked member asks no matchmaker and says who; once they've left the party, it goes in", async () => {
    const P = await partyOf("squads");
    const annWs = await P.hello(P.ann);
    const boWs = await P.hello(P.bo);
    await leaves(P.sql, P.bo.id, "squads", LEAVES.lockAt);
    await P.send(annWs, { t: "queue" });
    expect(P.asked).toEqual([]);
    expect(P.busy(annWs)).toBe(partyLockedLine("Bo"));
    await P.send(boWs, { t: "leave" });
    vi.setSystemTime(T0 + 61_000);
    await P.party.alarm();
    expect(P.asked).toEqual(["squads-default"]);
    // (Squads' lock is Squads' own: a 50 v 50 lock holds no Squads party.)
    const Q = await partyOf("squads");
    const qWs = await Q.hello(Q.ann);
    await leaves(Q.sql, Q.ann.id, "crowd", LEAVES.lockAt);
    await Q.send(qWs, { t: "queue" });
    expect(Q.asked).toEqual(["squads-default"]);
  });
});
