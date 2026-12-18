import { afterEach, describe, expect, it, vi } from "vitest";
import { GUEST, GUEST_LINES, TRIAL_ENDED, guestBosses, guestMayCall, playableBosses, trialLeft } from "@chessroyale/core";
import { createGuest, createSession, ensureSchema, markAgeOk, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { forgetSecrets, handleAccountApi } from "../src/api.ts";
import { guestProfile } from "../src/guest-profile.ts";
import { memoryDb } from "./memory-db.ts";

// (The engine server's container needs the Workers runtime; nothing here reaches it.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/engine.ts", async (real) => ({ ...(await real<object>()), serverScoreAt: async () => null }));
const { default: worker } = await import("../src/index.ts");

/**
 * Guests where sign-in is set up (Eric, Dec 14: "I would limit guests to honestly just playing against the bosses"; "I don't want anything
 * wasting our server resources for them"; docs/decisions/2026-12-14-guests-bosses-only.md): a guest has no account, session or stored row,
 * its /api/me is an empty profile made without the database, and every route but the few a guest's device needs is refused by the guest
 * gate before it runs (guest-gate.ts), writing nothing. A sign-in carries nothing of a guest's. And sign up's email choices, stored on the
 * account (docs/decisions/2026-12-02-email-choices.md).
 */

const origin = "https://hunchess.com";
const ctx = { waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined), passThroughOnException() {} } as unknown as ExecutionContext;

afterEach(() => void vi.unstubAllGlobals());

describe("a guest's bosses and trial (core guest.ts)", () => {
  it("the first GUEST.bosses of the boss menu, in its order", () => {
    expect(guestBosses()).toEqual(playableBosses().slice(0, GUEST.bosses).map((b) => b.id));
    expect(guestBosses()).toHaveLength(GUEST.bosses);
  });

  it("the trial: GUEST.trialMinutes (15) from its start on the device, then none left", () => {
    expect(GUEST.trialMinutes).toBe(15);
    const start = 1_000_000;
    expect(trialLeft(start, start)).toBe(15 * 60_000);
    expect(trialLeft(start, start + 14 * 60_000)).toBe(60_000);
    expect(trialLeft(start, start + 15 * 60_000)).toBe(0);
    expect(trialLeft(start, start + 60 * 60_000)).toBe(0);
    // (A test switch shortens it: the minutes given.)
    expect(trialLeft(start, start + 6_000, 0.1)).toBe(0);
    // The screen's words keep Eric's points (Dec 14).
    expect(TRIAL_ENDED.title).toBe("Your guest trial has ended.");
    expect(TRIAL_ENDED.body.join(" ")).toMatch(/sign up with an email address/);
    expect(TRIAL_ENDED.body.join(" ")).toMatch(/throwaway/);
    expect(TRIAL_ENDED.body.join(" ")).toMatch(/cheaters out of HunChess, which is why guests can only try the bosses/);
  });

  it("what a guest's device may ask: signing in and up, its profile, the kill switches, crash reports and an invite's check; nothing else", () => {
    for (const [m, p] of [
      ["GET", "/api/auth/config"],
      ["POST", "/api/auth/age"],
      ["POST", "/api/auth/email/start"],
      ["POST", "/api/auth/email/verify"],
      ["GET", "/api/auth/google/start"],
      ["GET", "/api/auth/google/callback"],
      ["POST", "/api/auth/guest-start"],
      ["GET", "/api/me"],
      ["POST", "/api/me"],
      ["GET", "/api/status"],
      ["POST", "/api/problems"],
      ["GET", "/api/lobby/ABCDE"],
    ])
      expect(guestMayCall(m!, p!), `${m} ${p}`).toBe(true);
    for (const [m, p] of [
      ["PATCH", "/api/me"],
      ["GET", "/api/me/data"],
      ["POST", "/api/me/delete"],
      ["GET", "/api/live"],
      ["GET", "/api/lobby/ABCDE/ws"],
      ["POST", "/api/lobby"],
      ["POST", "/api/results"],
      ["POST", "/api/boss/solo/start"],
      ["POST", "/api/engine/score"],
      ["GET", "/api/profile/abc"],
    ])
      expect(guestMayCall(m!, p!), `${m} ${p}`).toBe(false);
  });
});

/** A fresh database and the Worker's environment over it (`signIn`: email sign-in set up, as in production; else none, as locally). */
async function setUp(signIn = true) {
  // (The sign-in secrets are kept 5 minutes per Worker instance: withSecrets. Each world starts with its own.)
  forgetSecrets();
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const codes = new Map<string, string>();
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const b = JSON.parse(String(init.body)) as { to: string[]; subject: string };
    const code = /(\d{6}) is your/.exec(b.subject)?.[1];
    if (code) codes.set(b.to[0]!, code);
    return new Response("{}");
  });
  const env = { DB: d1, LOAD_TEST: "1", ...(signIn ? { RESEND_API_KEY: "re_test" } : {}) };
  return { sql, env, codes };
}
type World = Awaited<ReturnType<typeof setUp>>;

/** A browser: its cookies kept between requests (Max-Age=0 removes one), every request through the whole Worker, its gates included. */
function browser(w: World) {
  const jar = new Map<string, string>();
  const call = async (path: string, init: RequestInit & { json?: unknown } = {}) => {
    const headers = new Headers(init.headers);
    if (jar.size) headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
    if (init.json !== undefined) headers.set("content-type", "application/json");
    if (init.json !== undefined && !headers.has("origin")) headers.set("origin", origin);
    const body = init.json !== undefined ? JSON.stringify(init.json) : init.body;
    const res = await worker.fetch(new Request(origin + path, { method: init.method ?? (init.json !== undefined ? "POST" : "GET"), headers, body }), w.env as never, ctx);
    for (const c of res.headers.getSetCookie()) {
      const [pair, ...attrs] = c.split(";");
      const i = pair!.indexOf("=");
      if (attrs.some((a) => a.trim().toLowerCase() === "max-age=0")) jar.delete(pair!.slice(0, i));
      else jar.set(pair!.slice(0, i), pair!.slice(i + 1));
    }
    const text = await res.text();
    let read: Record<string, unknown> | null = null;
    try {
      read = JSON.parse(text) as Record<string, unknown>;
    } catch {
      // (A redirect, or nothing.)
    }
    return { status: res.status, body: read };
  };
  return { jar, call };
}

/** Rows in the tables a player's play writes, all together. */
async function stored(sql: Sql) {
  const n = async (t: string) => (await sql.first<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`))!.n;
  return { users: await n("users"), sessions: await n("sessions"), results: await n("results"), solo: await n("solo_games"), engine: await n("engine_calls") };
}
const NOTHING = { users: 0, sessions: 0, results: 0, solo: 0, engine: 0 };

/** Every route a guest tapping a locked thing (or a modified app) could ask, each refused with the sign-up line. */
const LOCKED: [string, string, unknown?][] = [
  // 50 v 50 (each queue, its party), 1 v 1, Squads, raids' and the tower's parties, private lobbies and their sockets.
  ["POST", "/api/play?mode=crowd&type=default"],
  ["POST", "/api/play?mode=crowd&type=botsoff"],
  ["POST", "/api/crowd/party"],
  ["POST", "/api/1v1/play"],
  ["POST", "/api/squads/play"],
  ["POST", "/api/squads/party"],
  ["POST", "/api/boss/party"],
  ["POST", "/api/tower/party"],
  ["POST", "/api/lobby?mode=crowd"],
  ["GET", "/api/lobby/ABCDE/ws"],
  // The Battle Tower, the shop, the locker, buying coins, quests, events and the ladder.
  ["GET", "/api/tower"],
  ["POST", "/api/tower/run", {}],
  ["GET", "/api/shop"],
  ["POST", "/api/shop/buy", { item: "x" }],
  ["POST", "/api/locker/open", {}],
  ["POST", "/api/buy/band", {}],
  ["GET", "/api/quests"],
  ["GET", "/api/events"],
  ["GET", "/api/ladder?mode=duel"],
  // Results, XP, boss tokens and the engine server: a guest's boss battle is the device's alone.
  ["POST", "/api/results", { mode: "boss", placement: 1, players: 1, bossId: guestBosses()[0], bossElo: 1500 }],
  ["POST", "/api/xp/solo/start", { mode: "boss" }],
  ["POST", "/api/boss/solo/start", {}],
  ["POST", "/api/boss/solo/finish", { battle: "x" }],
  ["POST", "/api/engine/score", {}],
  ["POST", "/api/engine/ping"],
  // Chat, the town, friends, profiles, the live line; the profile's edits and its data.
  ["POST", "/api/chat", { text: "hi" }],
  ["POST", "/api/town/chat", { text: "hi" }],
  ["POST", "/api/town/here", { beat: true }],
  ["GET", "/api/live"],
  ["GET", "/api/friends"],
  ["GET", "/api/profile/someone"],
  ["PATCH", "/api/me", { name: "Ann" }],
  ["GET", "/api/me/data"],
  ["POST", "/api/me/delete", { confirm: "delete" }],
  ["POST", "/api/report", {}],
];

describe("a guest where sign-in is set up: nothing on our servers", () => {
  it("GET and POST /api/me: the empty guest profile, with no account, session or row made; only the device's marker", async () => {
    const w = await setUp();
    const b = browser(w);
    const me = await b.call("/api/me");
    expect(me.status).toBe(200);
    expect(me.body).toEqual(JSON.parse(JSON.stringify(await guestProfile())));
    expect(me.body).toMatchObject({ user: { signedIn: false, email: null, name: "Guest" }, xp: 0, recent: [], rating: null });
    expect(b.jar.has("hc_session")).toBe(false);
    expect(b.jar.has("hc_device")).toBe(true);
    expect((await b.call("/api/me?settle=1", { method: "POST", headers: { origin } })).status).toBe(200);
    expect(await stored(w.sql)).toEqual(NOTHING);
  });

  it("each locked route answers the sign-up line before it runs, and writes nothing", async () => {
    const w = await setUp();
    const b = browser(w);
    await b.call("/api/me");
    for (const [method, path, json] of LOCKED) {
      const r = await b.call(path, { method, ...(json !== undefined ? { json } : { headers: { origin } }) });
      expect([method, path, r]).toEqual([method, path, { status: 403, body: { message: GUEST_LINES.account, signUp: true } }]);
    }
    expect(await stored(w.sql)).toEqual(NOTHING);
  });

  it("what a guest may ask still answers: the sign-in options, the kill switches, the landing's count, the device's errors (a report needs an account)", async () => {
    const w = await setUp();
    const b = browser(w);
    expect((await b.call("/api/auth/config")).body).toMatchObject({ email: true, onlineNeedsSignIn: true });
    expect((await b.call("/api/status")).status).toBe(200);
    expect((await b.call("/api/auth/guest-start", { json: {} })).status).toBe(200);
    // ("Play as a guest" on the landing: the day's count, the one write a guest's device makes, and nothing about who: funnel.ts.)
    expect(await w.sql.first("SELECT value FROM meta WHERE key LIKE 'funnel:%:guest'")).toEqual({ value: "1" });
    const diag = { version: "test", screen: "home", ua: "test" };
    expect((await b.call("/api/problems", { json: { kind: "errors", diag, errors: [{ kind: "error", message: "boom", stack: "" }] } })).status).toBe(200);
    expect(await b.call("/api/problems", { json: { kind: "bug", diag, note: "a bug" } })).toEqual({ status: 403, body: { message: GUEST_LINES.account, signUp: true } });
    expect(await stored(w.sql)).toEqual(NOTHING);
  });

  it("signing out leaves an empty guest, with no account made", async () => {
    const w = await setUp();
    const ann = await signInWithIdentity(w.sql, null, "email", "ann@example.com", {}, 1000);
    const b = browser(w);
    b.jar.set("hc_session", await createSession(w.sql, ann.id, Date.now()));
    expect((await b.call("/api/shop")).status).toBe(200);
    const out = await b.call("/api/auth/logout", { json: {} });
    expect(out.body).toMatchObject({ user: { signedIn: false, name: "Guest" } });
    expect(b.jar.has("hc_session")).toBe(false);
    expect(await w.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM users")).toEqual({ n: 1 });
    expect(await w.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM sessions")).toEqual({ n: 0 });
  });

  it("a signed-in account passes the gate as ever", async () => {
    const w = await setUp();
    const ann = await signInWithIdentity(w.sql, null, "email", "ann@example.com", {}, 1000);
    const b = browser(w);
    b.jar.set("hc_session", await createSession(w.sql, ann.id, Date.now()));
    expect((await b.call("/api/tower")).status).toBe(200);
    expect((await b.call("/api/shop")).status).toBe(200);
    expect((await b.call("/api/quests")).body?.signUp).toBeUndefined();
    expect((await b.call("/api/me")).body).toMatchObject({ user: { id: ann.id, signedIn: true } });
  });

  it("a made-up session cookie is a guest", async () => {
    const w = await setUp();
    const b = browser(w);
    b.jar.set("hc_session", "x".repeat(43));
    expect(await b.call("/api/tower")).toEqual({ status: 403, body: { message: GUEST_LINES.account, signUp: true } });
  });
});

describe("a guest account from before Dec 14 (or made where sign-in wasn't set up)", () => {
  it("is refused as any guest; its /api/me ends its session and answers the empty guest", async () => {
    const w = await setUp();
    const { user, token } = await createGuest(w.sql, Date.now());
    const b = browser(w);
    b.jar.set("hc_session", token);
    expect(await b.call("/api/tower")).toEqual({ status: 403, body: { message: GUEST_LINES.account, signUp: true } });
    const me = await b.call("/api/me");
    expect(me.body).toMatchObject({ user: { id: "guest", signedIn: false } });
    expect(b.jar.has("hc_session")).toBe(false);
    expect(await w.sql.first("SELECT user_id FROM sessions WHERE user_id = ?", user.id)).toBeNull();
  });

  it("nothing of it carries to the account it signs in to, or becomes a new one", async () => {
    const w = await setUp();
    const ann = await signInWithIdentity(w.sql, null, "email", "ann@example.com", {}, 1000);
    await markAgeOk(w.sql, ann.id, 1000);
    const { user: guest, token } = await createGuest(w.sql, Date.now());
    await w.sql.run("INSERT INTO results (user_id, mode, online, placement, players, played_at) VALUES (?, 'boss', 0, 1, 1, ?)", guest.id, Date.now());
    const b = browser(w);
    b.jar.set("hc_session", token);
    // Signs in to Ann's account by email: Ann's own, the guest's result left where it was (for the idle guests' purge).
    await b.call("/api/auth/email/start", { json: { email: "ann@example.com" } });
    const done = await b.call("/api/auth/email/verify", { json: { email: "ann@example.com", code: w.codes.get("ann@example.com") } });
    expect(done.body).toMatchObject({ user: { id: ann.id, signedIn: true } });
    expect(await w.sql.all("SELECT user_id FROM results")).toEqual([{ user_id: guest.id }]);
    expect(await w.sql.first("SELECT id FROM users WHERE id = ?", guest.id)).toEqual({ id: guest.id });
    // A new address from another old guest: a new account, never the guest's row.
    const other = await createGuest(w.sql, Date.now());
    const c = browser(w);
    c.jar.set("hc_session", other.token);
    await c.call("/api/auth/age", { json: { oldEnough: true } });
    await c.call("/api/auth/email/start", { json: { email: "bo@example.com" } });
    const bo = await c.call("/api/auth/email/verify", { json: { email: "bo@example.com", code: w.codes.get("bo@example.com") } });
    expect((bo.body as { user: { id: string } }).user.id).not.toBe(other.user.id);
    expect(await w.sql.first("SELECT email FROM users WHERE id = ?", other.user.id)).toEqual({ email: null });
  });
});

describe("where sign-in isn't set up (local, the e2e, staging): guests as before", () => {
  it("a guest account is made, and nothing is gated", async () => {
    const w = await setUp(false);
    const b = browser(w);
    const me = await b.call("/api/me");
    expect(b.jar.has("hc_session")).toBe(true);
    expect((me.body as { user: { id: string } }).user.id).not.toBe("guest");
    expect((await b.call("/api/tower")).status).toBe(200);
    expect((await b.call("/api/shop")).status).toBe(200);
    expect((await b.call("/api/results", { json: { mode: "boss", placement: 1, players: 1, bossId: playableBosses().at(-1)!.id, bossElo: 1500 } })).status).toBe(200);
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

  it("changed in Settings (PATCH /api/me) by a signed-in account; a guest has none to change", async () => {
    const { w, p } = await signUp({ updates: true, offers: false });
    const patch = (emails: object) => p.call("/api/me", { method: "PATCH", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ emails }) });
    expect((await patch({ offers: true })).body.emails).toEqual({ updates: true, offers: true });
    expect((await patch({ updates: false })).body.emails).toEqual({ updates: false, offers: true });
    // (A guest has no account to change: refused, nothing written. Since Dec 14 there's no guest row where sign-in is set up.)
    const g = phone(w.env);
    await g.call("/api/me");
    expect((await g.call("/api/me", { method: "PATCH", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ emails: { offers: true } }) })).status).toBe(401);
    expect(await w.sql.all("SELECT email_offers FROM users WHERE email IS NULL")).toEqual([]);
  });
});
