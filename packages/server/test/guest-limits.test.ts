import { afterEach, describe, expect, it, vi } from "vitest";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false, countRecluseNoResult: async () => undefined, serverAllMovesAt: async () => null }));
import { GUEST, GUEST_LINES, guestBosses, playableBosses, xpDayStart } from "@chessroyale/core";
import { Lobby, guestCrowdLobby } from "../src/lobby-do.ts";
import { createGuest, ensureSchema, markAgeOk, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { SIGN_IN_TO_PLAY, handleAccountApi } from "../src/api.ts";
import { claimGuestCrowd, guestCrowdPlayed, purgeGuestCrowd, releaseGuestCrowd } from "../src/guest-crowd.ts";
import { deleteAccount } from "../src/account-data.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Guests where sign-in is set up (Eric, Dec 2; docs/decisions/2026-12-02-guest-limits.md): the first GUEST.bosses bosses, one public
 * 50 v 50 a day per device, and no shop, town or Battle Tower; each lock is the server's. And sign up's email choices, stored on the account
 * (docs/decisions/2026-12-02-email-choices.md).
 */

const origin = "https://hunchess.com";
const DAY = 86_400_000;

afterEach(() => void vi.useRealTimers());

describe("a guest's bosses", () => {
  it("the first GUEST.bosses of the boss menu, in its order", () => {
    expect(guestBosses()).toEqual(playableBosses().slice(0, GUEST.bosses).map((b) => b.id));
    expect(guestBosses()).toHaveLength(GUEST.bosses);
  });
});

describe("the daily 50 v 50 claim (guest-crowd.ts)", () => {
  const now = xpDayStart(Date.UTC(2026, 11, 2, 15)) + 3_600_000;
  it("one lobby a day per device and per guest; the same lobby again; given back before the match; the next XP day allowed", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const ann = { uid: "guest-ann", device: "dev-1" };
    expect(await guestCrowdPlayed(sql, ann, now)).toBe(false);
    expect(await claimGuestCrowd(sql, ann, "AAAAA", now)).toBe("new");
    expect(await claimGuestCrowd(sql, ann, "AAAAA", now + 1000)).toBe("again");
    expect(await guestCrowdPlayed(sql, ann, now)).toBe(true);
    // A second game the same day: refused, in another lobby, by a new guest on the same device, or by the guest on another device.
    expect(await claimGuestCrowd(sql, ann, "BBBBB", now + 2000)).toBeNull();
    expect(await claimGuestCrowd(sql, { uid: "guest-bo", device: "dev-1" }, "BBBBB", now + 2000)).toBeNull();
    expect(await claimGuestCrowd(sql, { uid: "guest-ann", device: "dev-2" }, "BBBBB", now + 2000)).toBeNull();
    // (A refused claim writes nothing: the other guest and the other device are still free elsewhere.)
    expect(await guestCrowdPlayed(sql, { uid: "guest-bo", device: "dev-9" }, now)).toBe(false);
    expect(await guestCrowdPlayed(sql, { uid: "guest-zed", device: "dev-2" }, now)).toBe(false);
    // Leaving before the match began gives it back.
    await releaseGuestCrowd(sql, ann, "AAAAA", now + 3000);
    expect(await guestCrowdPlayed(sql, ann, now)).toBe(false);
    expect(await claimGuestCrowd(sql, ann, "BBBBB", now + 4000)).toBe("new");
    // The next XP day: a game again.
    const tomorrow = xpDayStart(now) + DAY + 60_000;
    expect(await guestCrowdPlayed(sql, ann, tomorrow)).toBe(false);
    expect(await claimGuestCrowd(sql, ann, "CCCCC", tomorrow)).toBe("new");
    // Past GUEST.keepDays, the schedule purges them.
    await purgeGuestCrowd(sql, tomorrow + GUEST.keepDays * DAY + DAY);
    expect(await sql.all("SELECT * FROM guest_crowd")).toEqual([]);
  });

  it("deleting the guest's account doesn't give the day back: the device's claim stays (the #1130 review's 1)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, now);
    expect(await claimGuestCrowd(sql, { uid: user.id, device: "dev-1" }, "AAAAA", now)).toBe("new");
    await deleteAccount(sql, user, now + 1000);
    // (The account's own row is gone; the device's names no account.)
    expect(await sql.all("SELECT who FROM guest_crowd")).toEqual([{ who: "d:dev-1" }]);
    // The app starts again as a new guest on the same device: today's game is played.
    const again = (await createGuest(sql, now + 2000)).user.id;
    expect(await guestCrowdPlayed(sql, { uid: again, device: "dev-1" }, now + 2000)).toBe(true);
    expect(await claimGuestCrowd(sql, { uid: again, device: "dev-1" }, "BBBBB", now + 2000)).toBeNull();
  });

  it("two tabs claiming two lobbies at once get one", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const key = { uid: "guest-ann", device: "dev-1" };
    const both = await Promise.all([claimGuestCrowd(sql, key, "AAAAA", now), claimGuestCrowd(sql, key, "BBBBB", now)]);
    expect(both.filter((c) => c === "new")).toHaveLength(1);
    expect(both.filter((c) => c === null)).toHaveLength(1);
  });
});

/** A lobby's Durable Object on a fake runtime with D1 and sign-in set up; `kind`: a matchmade 50 v 50, a private one, or a raid. */
async function lobbyOf(code: string, sql: Sql, d1: D1Database, kind: "crowd" | "private" | "raid" = "crowd") {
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
  void sql;
  const lobby = new Lobby(ctx as unknown as DurableObjectState, { DB: d1, RESEND_API_KEY: "re_test" } as never);
  await loading;
  const overrides = (kind === "raid" ? { raid: true } : { mode: "crowd" }) as LobbyRecord["overrides"];
  await lobby.create(code, overrides, kind === "private" ? undefined : { fillAt: Date.now() + 600_000 });
  const record = () => store.get("lobby") as LobbyRecord;
  /** Someone's hello on a socket opened as `attached` says (as fetch() attaches it: a guest's, a 50 v 50 guest's, an account's). */
  const hello = async (userId: string, attached: Record<string, unknown>) => {
    const ws = new FakeSocket();
    ws.serializeAttachment({ userId, banned: false, ...attached });
    sockets.push(ws);
    await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "hello", name: "Player", device: "phone" }));
    return ws;
  };
  const leave = async (ws: FakeSocket) => lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify({ t: "leave" }));
  return { record, hello, leave };
}

class FakeSocket {
  sent: { t: string; message?: string; signUp?: boolean }[] = [];
  closed = false;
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
  close() {
    this.closed = true;
  }
}

const seated = (ws: FakeSocket) => ws.sent.some((m) => m.t === "welcome") && !ws.closed;

describe("the daily 50 v 50 in the lobby (lobby-do.ts)", () => {
  it("a guest sits in one matchmade 50 v 50; a second game is refused; the next UTC day allowed; an account is unaffected", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.UTC(2026, 11, 2, 15));
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const guest = (await createGuest(sql, Date.now())).user.id;
    const crowdGuest = { crowdGuest: { device: "dev-1" } };
    const one = await lobbyOf("AAAAA", sql, d1);
    const first = await one.hello(guest, crowdGuest);
    expect(seated(first)).toBe(true);
    // Back in the same lobby (a reload): the same game.
    expect(seated(await one.hello(guest, crowdGuest))).toBe(true);
    // Another lobby the same day: refused with the sign-up line, no seat.
    const two = await lobbyOf("BBBBB", sql, d1);
    const refused = await two.hello(guest, crowdGuest);
    expect(refused.closed).toBe(true);
    expect(refused.sent.find((m) => m.t === "error")).toMatchObject({ message: GUEST_LINES.crowdRefused, signUp: true });
    expect(two.record().humans).toHaveLength(0);
    // A signed-in account plays as many as it likes.
    const ann = (await signInWithIdentity(sql, null, "email", "ann@example.com", {}, Date.now())).id;
    expect(seated(await one.hello(ann, {}))).toBe(true);
    expect(seated(await two.hello(ann, {}))).toBe(true);
    // The next UTC XP day: a game again.
    vi.setSystemTime(xpDayStart(Date.now()) + DAY + 60_000);
    const three = await lobbyOf("CCCCC", sql, d1);
    expect(seated(await three.hello(guest, crowdGuest))).toBe(true);
  });

  it("a seated guest back after the XP day turns (08:00 UTC) doesn't use the new day's game (the #1130 review's 6)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(xpDayStart(Date.UTC(2026, 11, 2, 15)) + DAY - 60_000);
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const guest = (await createGuest(sql, Date.now())).user.id;
    const crowdGuest = { crowdGuest: { device: "dev-1" } };
    const one = await lobbyOf("AAAAA", sql, d1);
    expect(seated(await one.hello(guest, crowdGuest))).toBe(true);
    // The day turns; the socket drops and comes back to the same seat.
    vi.setSystemTime(Date.now() + 120_000);
    expect(seated(await one.hello(guest, crowdGuest))).toBe(true);
    expect(await guestCrowdPlayed(sql, { uid: guest, device: "dev-1" }, Date.now())).toBe(false);
    // So the new day's game is still theirs, in another lobby.
    const two = await lobbyOf("BBBBB", sql, d1);
    expect(seated(await two.hello(guest, crowdGuest))).toBe(true);
  });

  it("leaving before the match begins gives the day back", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const guest = (await createGuest(sql, Date.now())).user.id;
    const one = await lobbyOf("AAAAA", sql, d1);
    const ws = await one.hello(guest, { crowdGuest: { device: "dev-1" } });
    expect(await guestCrowdPlayed(sql, { uid: guest, device: "dev-1" }, Date.now())).toBe(true);
    await one.leave(ws);
    expect(await guestCrowdPlayed(sql, { uid: guest, device: "dev-1" }, Date.now())).toBe(false);
  });

  it("only a matchmade 50 v 50 lets a guest in: a private lobby or a raid refuses them as before", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    expect([await lobbyOf("AAAAA", sql, d1), await lobbyOf("BBBBB", sql, d1, "private"), await lobbyOf("CCCCC", sql, d1, "raid")].map((l) => guestCrowdLobby(l.record()))).toEqual([true, false, false]);
    const guest = (await createGuest(sql, Date.now())).user.id;
    const raid = await lobbyOf("DDDDD", sql, d1, "raid");
    const ws = await raid.hello(guest, { guest: true });
    expect(ws.sent.find((m) => m.t === "error")?.message).toBe(SIGN_IN_TO_PLAY);
    expect(await guestCrowdPlayed(sql, { uid: guest, device: null }, Date.now())).toBe(false);
  });
});

/** A browser on one device, its cookies kept between requests, against the account API with sign-in set up. */
function phone(env: object, fetcher = (async () => new Response("{}")) as unknown as typeof fetch) {
  const jar = new Map<string, string>();
  const call = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (jar.size) headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
    const res = (await handleAccountApi(new Request(origin + path, { ...init, headers }), env as never, fetcher))!;
    for (const c of res.headers.getSetCookie()) {
      const [pair, ...attrs] = c.split(";");
      const [k, v] = pair!.split("=") as [string, string];
      if (attrs.some((a) => a.trim().toLowerCase() === "max-age=0")) jar.delete(k);
      else jar.set(k, v);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body: any = res.status === 302 ? null : await res.json().catch(() => null);
    return { status: res.status, body, ...(res.status === 302 ? { location: res.headers.get("location") } : {}) };
  };
  const post = (path: string, body: unknown = {}) => call(path, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
  return { jar, call, post };
}

async function world() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  return { sql, env: { DB: d1, RESEND_API_KEY: "re_test" } };
}

describe("the shop, the town and the Battle Tower: a guest is refused, an account isn't", () => {
  const locked: [string, string][] = [
    ["/api/shop/buy", GUEST_LINES.shop],
    ["/api/shop/equip", GUEST_LINES.shop],
    ["/api/shop/boss-crate", GUEST_LINES.shop],
    ["/api/shop/claw", GUEST_LINES.shop],
    ["/api/shop/key", GUEST_LINES.shop],
    ["/api/shop/crate", GUEST_LINES.shop],
    ["/api/locker/open", GUEST_LINES.shop],
    ["/api/locker/equip", GUEST_LINES.shop],
    ["/api/locker/pick", GUEST_LINES.shop],
    ["/api/buy/band", GUEST_LINES.shop],
    ["/api/tower/run", GUEST_LINES.tower],
    ["/api/tower/floor/start", GUEST_LINES.tower],
  ];
  it("each with its sign-up line", async () => {
    const w = await world();
    const p = phone(w.env);
    await p.call("/api/me");
    for (const [path, line] of locked) expect([path, await p.post(path)]).toEqual([path, { status: 403, body: { message: line, signUp: true } }]);
    expect(await p.call("/api/tower")).toEqual({ status: 403, body: { message: GUEST_LINES.tower, signUp: true } });
    // The town's presence: refused (Chess Town needs an account). The LIVE binding is a stub here: a guest never reaches it.
    const town = phone({ ...w.env, LIVE: { idFromName: () => "hub", get: () => ({}) } });
    await town.call("/api/me");
    expect(await town.post("/api/town/here", { beat: true })).toEqual({ status: 403, body: { message: GUEST_LINES.town, signUp: true } });
  });

  it("where sign-in isn't set up (local, the e2e), a guest isn't limited", async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const p = phone({ DB: d1 });
    await p.call("/api/me");
    expect((await p.call("/api/tower")).status).toBe(200);
    expect((await p.post("/api/shop/equip", { item: "nothing" })).body?.signUp).toBeUndefined();
  });

  it("a signed-in account goes on as ever", async () => {
    const w = await world();
    const p = phone(w.env);
    await p.call("/api/me");
    const me = await signInWithIdentity(w.sql, null, "email", "ann@example.com", {}, Date.now());
    await markAgeOk(w.sql, me.id, Date.now());
    // (Signed in as Ann: her session in the jar, as a sign-in leaves it.)
    const { createSession } = await import("../src/accounts.ts");
    p.jar.set("hc_session", await createSession(w.sql, me.id, Date.now()));
    expect((await p.call("/api/tower")).status).toBe(200);
    expect((await p.post("/api/shop/equip", { item: "nothing" })).body?.signUp).toBeUndefined();
  });
});

describe("a guest's Boss Battle results", () => {
  it("a guest's boss is recorded; one beyond them is refused and never written", async () => {
    const w = await world();
    const p = phone(w.env);
    await p.call("/api/me");
    const [mine] = guestBosses();
    const beyond = playableBosses().find((b) => !guestBosses().includes(b.id))!.id;
    const result = (bossId: string) => ({ mode: "boss", placement: 1, players: 1, bossId, bossElo: 1500 });
    expect((await p.post("/api/results", result(mine!))).status).toBe(200);
    expect(await p.post("/api/results", result(beyond))).toEqual({ status: 403, body: { message: GUEST_LINES.boss, signUp: true } });
    expect((await w.sql.all<{ boss_id: string }>("SELECT boss_id FROM results")).map((r) => r.boss_id)).toEqual([mine]);
  });
});

describe("GET /api/me tells a guest whether today's 50 v 50 is played", () => {
  it("by this device or this guest; never for an account", async () => {
    const w = await world();
    const p = phone(w.env);
    const me = await p.call("/api/me");
    expect(me.body.guest).toEqual({ crowdPlayed: false });
    await claimGuestCrowd(w.sql, { uid: me.body.user.id, device: p.jar.get("hc_device") }, "AAAAA", Date.now());
    expect((await p.call("/api/me")).body.guest).toEqual({ crowdPlayed: true });
    // Another guest on the same device: played too.
    p.jar.delete("hc_session");
    expect((await p.call("/api/me")).body.guest).toEqual({ crowdPlayed: true });
  });
});

describe("email choices at sign-up", () => {
  /** Sign up by email on a fresh phone with the two boxes as given (sent with the code's check). `ask`: from the Sign in view, the age
   *  question not answered first: the server asks it, and the check goes again with the boxes shown with it (the #1130 review's 2). */
  async function signUp(emails: object | undefined, address = "ann@example.com", ask = false) {
    const w = await world();
    const sent: string[] = [];
    const p = phone({ ...w.env });
    const fetcher = (async (_url: string, init: RequestInit) => {
      sent.push(/(\d{6}) is your/.exec(JSON.parse(String(init.body)).subject)![1]!);
      return new Response("{}");
    }) as unknown as typeof fetch;
    const call = async (path: string, body: unknown) => {
      const headers = new Headers({ origin, "content-type": "application/json" });
      headers.set("cookie", [...p.jar].map(([k, v]) => `${k}=${v}`).join("; "));
      const res = (await handleAccountApi(new Request(origin + path, { method: "POST", headers, body: JSON.stringify(body) }), w.env as never, fetcher))!;
      for (const c of res.headers.getSetCookie()) {
        const [pair, ...attrs] = c.split(";");
        const [k, v] = pair!.split("=") as [string, string];
        if (attrs.some((a) => a.trim().toLowerCase() === "max-age=0")) p.jar.delete(k);
        else p.jar.set(k, v);
      }
      return res.json() as Promise<{ user?: { id: string } }>;
    };
    await p.call("/api/me");
    if (!ask) await call("/api/auth/age", { oldEnough: true });
    await call("/api/auth/email/start", { email: address });
    if (ask) {
      expect(await call("/api/auth/email/verify", { email: address, code: sent[0] })).toMatchObject({ askAge: true });
      await call("/api/auth/age", { oldEnough: true });
    }
    const done = await call("/api/auth/email/verify", { email: address, code: sent[0], ...(emails ? { emails } : {}) });
    const row = await w.sql.first<{ email_updates: number | null; email_offers: number | null }>("SELECT email_updates, email_offers FROM users WHERE email = ?", address);
    return { w, p, row, done };
  }

  it("the account keeps the two boxes as ticked; the cookie that carried them is gone", async () => {
    expect((await signUp({ updates: true, offers: false })).row).toEqual({ email_updates: 1, email_offers: 0 });
    const both = await signUp({ updates: false, offers: true });
    expect(both.row).toEqual({ email_updates: 0, email_offers: 1 });
    expect(both.p.jar.has("hc_emails")).toBe(false);
    expect((both.done as { emails?: unknown }).emails).toEqual({ updates: false, offers: true });
    // No boxes sent (an older app): never made, read as no (only a recorded yes gets an email).
    const none = await signUp(undefined);
    expect(none.row).toEqual({ email_updates: null, email_offers: null });
    expect((none.done as { emails?: unknown }).emails).toEqual({ updates: false, offers: false });
  });

  it("a new account from the Sign in view: the age question's boxes go with the check that makes it (the #1130 review's 2)", async () => {
    const { row, done } = await signUp({ updates: false, offers: true }, "bo@example.com", true);
    expect(row).toEqual({ email_updates: 0, email_offers: 1 });
    expect((done as { emails?: unknown }).emails).toEqual({ updates: false, offers: true });
  });

  it("the first box starts ticked only where the request is from the US (the #1130 review's 3)", async () => {
    const w = await world();
    const config = async (country?: string) => {
      const req = new Request(origin + "/api/auth/config");
      if (country) Object.assign(req, { cf: { country } });
      return (await handleAccountApi(req, w.env as never, fetch))!.json() as Promise<{ updatesTicked?: boolean }>;
    };
    expect((await config("US")).updatesTicked).toBe(true);
    for (const elsewhere of ["CA", "GB", "DE", undefined]) expect((await config(elsewhere)).updatesTicked, String(elsewhere)).toBeUndefined();
  });

  it("Google: the boxes ride on its start (?emails=) and the account its callback makes keeps them", async () => {
    const w = await world();
    const claims = btoa(JSON.stringify({ sub: "g-ann", aud: "cid", email: "ann@gmail.com", email_verified: true }));
    const google = (async () => new Response(JSON.stringify({ id_token: `x.${claims}.y` }))) as unknown as typeof fetch;
    const p = phone({ ...w.env, GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret" }, google);
    await p.call("/api/me");
    await p.post("/api/auth/age", { oldEnough: true });
    const start = await p.call("/api/auth/google/start?next=/&emails=01");
    expect(p.jar.get("hc_emails")).toBe("01");
    const state = new URL((start as { location: string }).location).searchParams.get("state");
    expect(((await p.call(`/api/auth/google/callback?state=${state}&code=c`)) as { location?: string }).location).toBe(`${origin}/?signin=google`);
    expect(await w.sql.first("SELECT email_updates, email_offers FROM users WHERE google_sub = 'g-ann'")).toEqual({ email_updates: 0, email_offers: 1 });
    expect(p.jar.has("hc_emails")).toBe(false);
  });

  it("changed in Settings (PATCH /api/me) by a signed-in account; a guest's change is ignored", async () => {
    const { w, p } = await signUp({ updates: true, offers: false });
    const patch = (emails: object) => p.call("/api/me", { method: "PATCH", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ emails }) });
    expect((await patch({ offers: true })).body.emails).toEqual({ updates: true, offers: true });
    expect((await patch({ updates: false })).body.emails).toEqual({ updates: false, offers: true });
    const g = phone(w.env);
    const me = await g.call("/api/me");
    await g.call("/api/me", { method: "PATCH", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ emails: { offers: true } }) });
    expect(await w.sql.first("SELECT email_offers FROM users WHERE id = ?", me.body.user.id)).toEqual({ email_offers: null });
  });
});
