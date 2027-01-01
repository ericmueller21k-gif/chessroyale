import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FAIRPLAY, RANKED_1V1, SERVER_LINES, TRADE_LINES, WEEKLY_CUP_TEXT, cupId, holdLine, startOnOrAfter } from "@chessroyale/core";
import { SQUADS_PROTOCOL } from "@chessroyale/chess/squads";
import { countRefused, limitedAmong, limitsOf, tradesSincePool } from "../src/account-limits.ts";
import { createGuest, createSession, ensureSchema, publicProfile, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { handleAdmin } from "../src/admin.ts";
import { advancePayouts, checkIn, cupRecord, ensureEvents, entriesOf, eventsList, pastEvents, register } from "../src/events.ts";
import { decide, setCase } from "../src/fairplay.ts";
import { lockPool } from "../src/fairplay-pool.ts";
import { LIMITED } from "../src/fairplay-schema.ts";
import { answerRequest, sendRequest } from "../src/friends.ts";
import { ladderTop } from "../src/ladder.ts";
import { applyOp, ledgerAccount, leg } from "../src/ledger.ts";
import { forgetTopPlaces, topPlace } from "../src/ranked-schema.ts";
import { modePlaceOf } from "../src/mode-ranks-schema.ts";
import { myTradeHold, openTrade, setOffer, setReady, type TradeCtx } from "../src/trades.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server's container needs the Workers runtime; nothing here reaches it.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/engine.ts", async (real) => ({ ...(await real<object>()), warmEngine: async () => false }));
const { default: worker } = await import("../src/index.ts");
const { SquadsParty } = await import("../src/squads-do.ts");
const { Lobby } = await import("../src/lobby-do.ts");

/**
 * What a limited account can't do (account-limits.ts; docs/decisions/2026-12-31-account-limits.md): trade, be in a party or a private lobby,
 * join a Weekly Cup; from the stage FAIRPLAY.anticheat.limitsFrom names, and never before it. And one test over every board: nobody else's
 * place, count or percentage has a pooled or limited account in it. (The cup's finish: events.test.ts.)
 */

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 3, 12);

async function player(sql: Sql, name: string, at = NOW - 30 * DAY): Promise<User> {
  const g = await createGuest(sql, at, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, at);
}
const pool = (sql: Sql, id: string) => setCase(sql, id, "pool", "detection", "test", NOW);
async function limit(sql: Sql, id: string) {
  await pool(sql, id);
  expect(await lockPool(sql, id, NOW)).toBe(true);
}
const befriend = async (sql: Sql, a: string, b: string) => {
  await sendRequest(sql, a, b, false, NOW);
  await answerRequest(sql, b, a, true, NOW);
};

class FakeSocket {
  sent: { t: string; message?: string; ended?: boolean; party?: { members: { name: string }[] }; token?: string }[] = [];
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
  get error() {
    return this.sent.find((m) => m.t === "error");
  }
}

function fakeCtx() {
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
    getWebSockets: () => sockets.filter((s) => s.closed === null),
    acceptWebSocket: (ws: FakeSocket) => void sockets.push(ws),
    waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined),
    blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
  };
  return { ctx: ctx as unknown as DurableObjectState, store, sockets, loaded: () => loading };
}

async function db() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  return { sql, d1 };
}

describe("from which stage", () => {
  it("the lock (the setting); an account on a watch, in review or pooled isn't limited, and a lift ends it", async () => {
    const { sql } = await db();
    expect(FAIRPLAY.anticheat.limitsFrom).toBe("lock");
    const [ann, bo, cy, di] = [await player(sql, "Ann"), await player(sql, "Bo"), await player(sql, "Cy"), await player(sql, "Di")];
    await setCase(sql, ann.id, "watch", "detection", "test", NOW);
    await setCase(sql, bo.id, "review", "detection", "test", NOW);
    await pool(sql, cy.id);
    await limit(sql, di.id);
    const all = [ann, bo, cy, di].map((u) => u.id);
    expect(await limitedAmong(sql, all)).toEqual([di.id]);
    // (The setting's other value: the whole pool.)
    expect((await sql.all<{ id: string }>(`SELECT id FROM users WHERE ${LIMITED("users.id", "pool")}`)).map((r) => r.id).sort()).toEqual([cy.id, di.id].sort());
    await decide(sql, di.id, "release", "admin:eric@example.com", "", NOW + 1);
    expect(await limitedAmong(sql, all)).toEqual([]);
  });
});

describe("trades and gifts", () => {
  const ctx: TradeCtx = { now: NOW, sessionAt: NOW - 7 * DAY, isAdmin: () => true };

  it("an open trade ends at the lock with every copy where it was; then neither side can trade, each with a true line; counted; a lift turns it back on", async () => {
    const { sql } = await db();
    const [ann, bo] = [await player(sql, "Ann"), await player(sql, "Bo")];
    await befriend(sql, ann.id, bo.id);
    const hat = "hat-1";
    await applyOp(sql, (await ledgerAccount(sql, ann.id))!, { id: "test-item:1", reason: "test", now: NOW, legs: [leg.item(ann.id, { id: hat, def: "santa-hat", color: "red", blemish: 10, seed: 3, fischer: false }, "winter-1", NOW - 20 * DAY)] });
    await pool(sql, ann.id);
    // (Pooled: as anyone.)
    const open = await openTrade(sql, ann.id, bo.id, ctx);
    if (!open.ok) throw new Error(open.message);
    const offer = await setOffer(sql, ann.id, open.trade.id, { version: open.trade.version, give: [hat], get: [] }, ctx);
    if (!offer.ok) throw new Error(offer.message);
    await lockPool(sql, ann.id, NOW);
    expect(await sql.first("SELECT status, ended_by FROM trades WHERE id = ?", open.trade.id)).toEqual({ status: "canceled", ended_by: null });
    expect(await setReady(sql, bo.id, open.trade.id, { version: offer.trade.version, ready: true }, ctx)).toMatchObject({ ok: false, message: TRADE_LINES.gone });
    expect(await sql.first("SELECT user_id FROM items WHERE id = ?", hat)).toEqual({ user_id: ann.id });
    expect(await openTrade(sql, ann.id, bo.id, ctx)).toMatchObject({ ok: false, status: 403, message: "Trading isn't available right now." });
    expect(await openTrade(sql, bo.id, ann.id, ctx)).toMatchObject({ ok: false, status: 403, message: TRADE_LINES.cantTrade("Ann") });
    // (The window's line before a try is the same one.)
    const { hold } = await myTradeHold(sql, ann.id, ctx);
    expect(holdLine(hold!)).toBe(TRADE_LINES.notNow);
    expect((await myTradeHold(sql, bo.id, ctx)).hold).toBeNull();
    expect(await limitsOf(sql, ann.id)).toEqual({ since: NOW, trades: 2, parties: 0 });
    await decide(sql, ann.id, "release", "admin:eric@example.com", "", NOW + 1);
    expect(await openTrade(sql, ann.id, bo.id, ctx)).toMatchObject({ ok: true });
  });
});

describe("parties and private lobbies", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it("making one: every kind of party and a private lobby is refused with its own true line, an open queue isn't", async () => {
    const { sql, d1 } = await db();
    const [ann, bo] = [await player(sql, "Ann"), await player(sql, "Bo")];
    await limit(sql, ann.id);
    await pool(sql, bo.id);
    const made: string[] = [];
    const object = (kind: string) => ({ idFromName: (n: string) => n, get: () => ({ create: async () => (made.push(kind), true), next: async () => ({ code: "ABCDE" }) }) });
    const env = { DB: d1, PARTIES: object("party"), LOBBIES: object("lobby"), MATCHMAKER: object("queue") };
    const post = async (u: User, path: string) => {
      const cookie = `hc_session=${await createSession(sql, u.id, NOW)}`;
      const res = await worker.fetch(new Request(`https://hunchess.com${path}`, { method: "POST", headers: { cookie, origin: "https://hunchess.com", "sec-fetch-site": "same-origin" } }) as never, env as never, { waitUntil: () => undefined, passThroughOnException: () => undefined } as never);
      return { status: res.status, message: ((await res.json()) as { message?: string }).message };
    };
    for (const path of ["/api/squads/party", "/api/crowd/party", "/api/tower/party", "/api/boss/party"]) {
      expect(await post(ann, path), path).toEqual({ status: 403, message: SERVER_LINES.noPartyNow });
      expect((await post(bo, path)).status, path).toBe(200);
    }
    expect(await post(ann, "/api/lobby?mode=crowd")).toEqual({ status: 403, message: SERVER_LINES.noLobbyNow });
    expect((await post(bo, "/api/lobby?mode=crowd")).status).toBe(200);
    expect(made).toEqual(["party", "party", "party", "party", "lobby"]);
    expect((await post(ann, "/api/play?mode=crowd")).status).toBe(200);
    expect(await limitsOf(sql, ann.id)).toMatchObject({ parties: 5 });
  });

  async function party() {
    const { sql, d1 } = await db();
    const [ann, bo] = [await player(sql, "Ann"), await player(sql, "Bo")];
    const f = fakeCtx();
    const room = { idFromName: (n: string) => n, get: () => ({ next: async () => ({ busy: true, ticket: "t-1", position: 4, waitSeconds: 12, retryMs: 3000, message: "Servers are busy" }), cancel: async () => ({}), partyState: async () => null }) };
    const p = new SquadsParty(f.ctx, { DB: d1, MATCHMAKER: room, LOBBIES: room, SQUADS: room } as never);
    await f.loaded();
    await p.create("PRTY2", "squads-q", 60_000, undefined, "squads-pool");
    const hello = async (u: User, token?: string) => {
      const ws = new FakeSocket();
      ws.serializeAttachment({ userId: u.id, name: u.name });
      f.sockets.push(ws);
      await p.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", v: SQUADS_PROTOCOL, ...(token ? { token } : {}) }));
      return ws;
    };
    const send = (ws: FakeSocket, msg: object) => p.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
    const names = () => (f.store.get("party") as { members: { name: string }[] }).members.map((m) => m.name);
    const place = () => {
      const core = (p as unknown as { record: { state: string; placed?: { at: number; code: string } } }).record;
      core.state = "placed";
      core.placed = { at: Date.now(), code: "LOBBY" };
    };
    return { sql, ann, bo, hello, send, names, place };
  }

  it("joining a friend's party: refused, told for good, and the friend's party unchanged", async () => {
    const W = await party();
    const ann = await W.hello(W.ann);
    await limit(W.sql, W.bo.id);
    const bo = await W.hello(W.bo);
    expect(bo.error).toMatchObject({ message: "You can't join a party right now.", ended: true });
    expect(bo.closed).toBe(1008);
    expect(W.names()).toEqual(["Ann"]);
    expect(ann.error).toBeUndefined();
    expect(await limitsOf(W.sql, W.bo.id)).toMatchObject({ parties: 1 });
  });

  it("a party they're in at the lock: they stay while its game is on, their own way back into it too, and leave before the next search; the others just see them gone", async () => {
    const W = await party();
    const ann = await W.hello(W.ann);
    const bo = await W.hello(W.bo);
    W.place();
    await limit(W.sql, W.bo.id);
    const back = await W.hello(W.bo, bo.sent.find((m) => m.t === "welcome")!.token);
    expect(back.error).toBeUndefined();
    expect(W.names()).toEqual(["Ann", "Bo"]);
    // (The game over: the party is idle again, and its leader searches.)
    vi.setSystemTime(NOW + 6 * 3_600_000);
    await W.send(ann, { t: "queue" });
    expect(W.names()).toEqual(["Ann"]);
    expect(back.error).toMatchObject({ message: SERVER_LINES.noJoinNow, ended: true });
    expect(ann.error).toBeUndefined();
    expect(ann.sent.filter((m) => m.t === "party").at(-1)!.party!.members.map((m) => m.name)).toEqual(["Ann"]);
  });

  it("a seat in a private lobby: refused; one in the open queue's lobby, or a party's own battle, isn't; one already taken stays", async () => {
    const { sql, d1 } = await db();
    const ann = await player(sql, "Ann");
    const open = async (kind: "private" | "queue") => {
      const f = fakeCtx();
      const lobby = new Lobby(f.ctx, { DB: d1 } as never);
      await f.loaded();
      await lobby.create("LOBBY", { mode: "crowd" } as LobbyRecord["overrides"], kind === "queue" ? { fillAt: Date.now() + 600_000 } : undefined);
      const hello = async (token?: string) => {
        const ws = new FakeSocket();
        // (`pooled`: the socket's own mark, from the ban check as it opened.)
        ws.serializeAttachment({ userId: ann.id, guest: false, banned: false, pooled: true });
        f.sockets.push(ws);
        await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", name: "Ann", device: "phone", ...(token ? { token } : {}) }));
        return ws;
      };
      return { hello, humans: () => (f.store.get("lobby") as LobbyRecord).humans };
    };
    const before = await open("private");
    await before.hello();
    const token = before.humans()[0]!.token;
    await limit(sql, ann.id);
    expect((await before.hello(token)).error).toBeUndefined();
    const after = await open("private");
    expect((await after.hello()).error).toMatchObject({ message: "You can't join this lobby right now." });
    expect(after.humans()).toEqual([]);
    expect((await (await open("queue")).hello()).error).toBeUndefined();
    expect(await limitsOf(sql, ann.id)).toMatchObject({ parties: 1 });
  });
});

describe("the Weekly Cup", () => {
  it("a sign-up for a cup that hasn't started goes at the lock; signing up and checking in are refused with one line; a pooled player's stays", async () => {
    const { sql } = await db();
    const start = startOnOrAfter(NOW);
    const id = cupId(start);
    const at = start - 10 * 60_000;
    await ensureEvents(sql, NOW);
    const [ann, bo] = [await player(sql, "Ann"), await player(sql, "Bo")];
    for (const u of [ann, bo]) {
      await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, 1500, 60, 12, 6, 6, 0, 500)", u.id);
      expect(await register(sql, u, id, "US", NOW)).toEqual({ ok: true });
    }
    await pool(sql, bo.id);
    await limit(sql, ann.id);
    expect((await entriesOf(sql, id)).map((e) => e.user_id)).toEqual([bo.id]);
    const no = { ok: false, message: "You can't join the Weekly Cup right now." };
    expect(await register(sql, ann, id, "US", NOW)).toEqual(no);
    expect(await checkIn(sql, ann.id, id, at)).toEqual(no);
    expect((await eventsList(sql, ann, "US", NOW, false)).refusal).toBe(WEEKLY_CUP_TEXT.limited);
    expect(await checkIn(sql, bo.id, id, at)).toEqual({ ok: true });
  });
});

describe("every board (nobody else's has an account in it that's limited, pooled or in review)", () => {
  it("the three ladders' rows and counts, the places on them and the top tiers', the share of players in Top N%, and the Weekly Cup's past winners", async () => {
    const { sql } = await db();
    const users: User[] = [];
    for (let i = 0; i < 13; i++) users.push(await player(sql, `P${i}`));
    const top = RANKED_1V1.topFloor + 100;
    for (const [i, u] of users.entries()) {
      await sql.run("UPDATE users SET rating = ? WHERE id = ?", 2000 - 10 * i, u.id);
      await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, 1500, 60, 40, 20, 20, 0, ?)", u.id, top + 100 - i);
      for (const mode of ["crowd", "squads"]) await sql.run("INSERT INTO ranked_modes (user_id, mode, rating, rd, games, wins, ladder) VALUES (?, ?, 1500, 60, 40, 20, ?)", u.id, mode, top + 100 - i);
    }
    const look = async (u: User) => {
      forgetTopPlaces();
      const boards = await Promise.all((["1v1", "50v50", "squads"] as const).map((m) => ladderTop(sql, undefined, m)));
      return {
        rows: boards.map((b) => b.rows.map((r) => r.uid)),
        totals: boards.map((b) => b.total),
        places: [await topPlace(sql, top + 100 - users.indexOf(u)), await modePlaceOf(sql, "crowd", top + 100 - users.indexOf(u)), await modePlaceOf(sql, "squads", top + 100 - users.indexOf(u))],
        share: (await publicProfile(sql, u.id, NOW))!.topPercent,
      };
    };
    const fourth = users[3]!;
    // (A cup that ended before the lock, its prizes not signed off yet.)
    const cup = cupId(startOnOrAfter(NOW - 14 * DAY));
    await sql.run("INSERT INTO events (id, kind, starts_at, status, rounds, round, ended_at, updated_at) VALUES (?, 'weekly', ?, 'checking', 3, 3, ?, ?)", cup, NOW - DAY, NOW - DAY / 2, NOW);
    for (const [i, u] of users.slice(0, 3).entries()) {
      await sql.run("INSERT INTO event_entries (event_id, user_id, name, seed, registered_at, checked_in_at, place) VALUES (?, ?, ?, 1500, ?, ?, ?)", cup, u.id, u.name, NOW, NOW, i + 1);
      await sql.run("INSERT INTO event_payouts (event_id, user_id, place, coins, status) VALUES (?, ?, ?, 100, 'checked')", cup, u.id, i + 1);
    }
    const winners = async () => (await pastEvents(sql, NOW)).find((e) => e.id === cup)!.top.map((p) => p.name);
    expect(await winners()).toEqual(["P0", "P1", "P2"]);
    expect(await cupRecord(sql, users[0]!.id)).toEqual({ wins: 1, best: 1 });
    expect(await look(fourth)).toMatchObject({ totals: [13, 13, 13], places: [4, 4, 4] });
    // (The first three: one limited, one pooled, one in review.)
    await limit(sql, users[0]!.id);
    await pool(sql, users[1]!.id);
    await setCase(sql, users[2]!.id, "review", "reports", "3 reports", NOW);
    const after = await look(fourth);
    const rest = users.slice(3).map((u) => u.id);
    expect(after.rows).toEqual([rest, rest, rest]);
    expect(after).toMatchObject({ totals: [10, 10, 10], places: [1, 1, 1] });
    // (Top 1 of 10, where it was 4 of 13. The three's own counts them in: 1 of 11.)
    expect(after.share).toBe(10);
    for (const u of users.slice(0, 3)) expect((await look(u)).share).toBe(10);
    await advancePayouts(sql, NOW, async () => "waiting");
    expect(await winners()).not.toContain("P0");
    expect(await cupRecord(sql, users[0]!.id)).toEqual({ wins: 0, best: null });
  });
});

describe("the case page", () => {
  it("says the limits are on, since when, and how often a trade or a party was refused, and lists the trades since the pooling; nothing for a pooled player with none", async () => {
    const { sql, d1 } = await db();
    const [mod, ann, bo] = [await player(sql, "Mod"), await player(sql, "Ann"), await player(sql, "Bo")];
    await pool(sql, ann.id);
    const cookie = `hc_session=${await createSession(sql, mod.id, Date.now())}`;
    const page = async () => (await handleAdmin(new Request(`https://x/admin/fairplay/case/${ann.id}`, { headers: { cookie } }), { ADMIN_EMAILS: "mod@example.com", DB: d1 } as never))!.text();
    expect(await page()).not.toMatch(/data-limits|data-pool-trades/);
    const trade = (id: string, at: number) => sql.run("INSERT INTO trades (id, a, b, status, version, nonce, created_at, updated_at, ended_at) VALUES (?, ?, ?, 'done', 1, 'n', ?, ?, ?)", id, bo.id, ann.id, at, at, at);
    await trade("before", NOW - DAY);
    await trade("since", NOW + 1);
    await sql.run("INSERT INTO trade_items (trade_id, item_id, from_user, def, color) VALUES ('since', 'i1', ?1, 'santa-hat', 'red'), ('since', 'i2', ?1, 'santa-hat', 'red'), ('since', 'i3', ?2, 'santa-hat', 'red')", ann.id, bo.id);
    await lockPool(sql, ann.id, NOW + 2);
    await countRefused(sql, ann.id, "trade");
    await countRefused(sql, ann.id, "party");
    await countRefused(sql, ann.id, "party");
    expect(await limitsOf(sql, ann.id)).toEqual({ since: NOW + 2, trades: 1, parties: 2 });
    expect(await tradesSincePool(sql, ann.id)).toEqual([{ at: NOW + 1, id: bo.id, name: "Bo", gave: 2, got: 1 }]);
    const html = await page();
    expect(html).toContain("Refused so far: <b>1</b> trade, <b>2</b> parties or private lobbies.");
    expect(html).toContain("Trades since the pooling (1)");
  });
});
