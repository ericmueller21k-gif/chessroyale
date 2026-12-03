import { describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { CODE_LINES, codeHash, createGuest, createSession, ensureSchema, purgeEmailCodes, purgeSessions, recordResult, sha256, startEmailCode, userFromToken, verifyEmailCode } from "../src/accounts.ts";
import { purgeIdleGuests } from "../src/account-data.ts";
import { cachedUserId } from "../src/presence.ts";
import { ADMIN, CAPACITY } from "@chessroyale/core";
import { STALE_ADMIN, adminPage } from "../src/admin.ts";
import { handlePaymentsAdmin } from "../src/payments-admin.ts";
import { SENDS_FROM_HERE, TURNSTILE_LINE, handleAccountApi, readCookie } from "../src/api.ts";
import { GUEST, SIGN_IN, pausedLine } from "@chessroyale/core";
import { memoryDb } from "./memory-db.ts";
import { wranglerConfig } from "./wrangler-config.ts";

// (The Worker itself, for the routes in front of the account API: its containers stubbed, as the other Worker tests do.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const { default: worker } = await import("../src/index.ts");

/**
 * The accounts and security audit of Dec 3, 2026 (review/fable-accounts, review.md; its probes in probes/accounts-probes.test.ts): each
 * probe made a real test here, beside what its fix adds. Where a test differs from its probe, the comment says how and why.
 */

const origin = "https://hunchess.com";

async function setUp(envExtra: Record<string, unknown> = {}) {
  const { db, sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const sent: { to: string; code: string }[] = [];
  /** Turnstile's siteverify, as the test sets it: which tokens pass. */
  const turnstile = { pass: new Set<string>(), asked: [] as string[] };
  const fetcher = (async (url: string, init: RequestInit) => {
    if (url.includes("turnstile")) {
      const t = JSON.parse(String(init.body)) as { secret: string; response: string };
      turnstile.asked.push(t.response);
      return new Response(JSON.stringify({ success: t.secret === "ts-secret" && turnstile.pass.has(t.response) }));
    }
    const b = JSON.parse(String(init.body)) as { to: string[]; subject: string };
    sent.push({ to: b.to[0]!, code: /(\d{6}) is your/.exec(b.subject)![1]! });
    return new Response("{}");
  }) as unknown as typeof fetch;
  const env = { DB: d1, RESEND_API_KEY: "re_test", ...envExtra };
  const call = (path: string, init: { method?: string; cookie?: string; body?: unknown; ip?: string } = {}) =>
    handleAccountApi(
      new Request(`${origin}${path}`, {
        method: init.method ?? "GET",
        headers: { origin, "content-type": "application/json", ...(init.cookie ? { cookie: init.cookie } : {}), ...(init.ip ? { "cf-connecting-ip": init.ip } : {}) },
        ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
      }),
      env as never,
      fetcher,
    ) as Promise<Response>;
  return { db, sql, env, sent, call, turnstile };
}

const sessionOf = (res: Response) => /hc_session=([^;]+)/.exec(res.headers.getSetCookie().find((c) => c.startsWith("hc_session=")) ?? "")?.[1] ?? null;

/** Signs `email` up on the browser holding `session` (the age answer, a code, the check): the check's answer. */
async function signUp(s: Awaited<ReturnType<typeof setUp>>, session: string, email: string) {
  expect((await s.call("/api/auth/age", { method: "POST", cookie: `hc_session=${session}`, body: { oldEnough: true } })).status).toBe(200);
  const jar = `hc_session=${session}; hc_age=ok`;
  expect((await s.call("/api/auth/email/start", { method: "POST", cookie: jar, body: { email } })).status).toBe(200);
  const done = await s.call("/api/auth/email/verify", { method: "POST", cookie: jar, body: { email, code: s.sent.at(-1)!.code } });
  expect(done.status).toBe(200);
  return done;
}

describe("issue 1: a new session at every sign-in, and Sign out everywhere", () => {
  it("probe 1: signing up gives the browser a new session; a guest token copied earlier is dead", async () => {
    const s = await setUp();
    // Someone opens the site on a shared computer: a guest session. They copy the cookie's value and walk away.
    const copied = sessionOf(await s.call("/api/me"))!;
    expect(copied).toBeTruthy();
    // The next person signs up on that browser (same cookie jar).
    const done = await signUp(s, copied, "victim@example.com");
    const fresh = sessionOf(done);
    expect(fresh, "the sign-in sets a new session").toBeTruthy();
    expect(fresh).not.toBe(copied);
    expect(await userFromToken(s.sql, copied, Date.now()), "the copied token signs in as nobody").toBeNull();
    expect((await userFromToken(s.sql, fresh, Date.now()))?.email).toBe("victim@example.com");
  });

  it("a sign-in into the account you're already on gives a new session too (Google attached, an email signed in again)", async () => {
    const s = await setUp();
    const guest = sessionOf(await s.call("/api/me"))!;
    const first = sessionOf(await signUp(s, guest, "ann@example.com"))!;
    // The same account signs in again on this browser (a code, no age question: the account answered).
    await s.db.prepare("UPDATE email_codes SET sent_at = 0, hour_start = 0").run();
    expect((await s.call("/api/auth/email/start", { method: "POST", cookie: `hc_session=${first}`, body: { email: "ann@example.com" } })).status).toBe(200);
    const again = await s.call("/api/auth/email/verify", { method: "POST", cookie: `hc_session=${first}`, body: { email: "ann@example.com", code: s.sent.at(-1)!.code } });
    expect(again.status).toBe(200);
    const second = sessionOf(again)!;
    expect(second).not.toBe(first);
    expect(await userFromToken(s.sql, first, Date.now())).toBeNull();
    expect((await userFromToken(s.sql, second, Date.now()))?.email).toBe("ann@example.com");
  });

  it("Sign out everywhere ends every session of a signed-in account and leaves this browser a new guest; a guest's ends only its own", async () => {
    const s = await setUp();
    const here = sessionOf(await signUp(s, sessionOf(await s.call("/api/me"))!, "bo@example.com"))!;
    const me = (await userFromToken(s.sql, here, Date.now()))!;
    // Another device, signed in to the same account.
    const other = await (await import("../src/accounts.ts")).createSession(s.sql, me.id, Date.now());
    const out = await s.call("/api/auth/logout/everywhere", { method: "POST", cookie: `hc_session=${here}` });
    expect(out.status).toBe(200);
    expect(((await out.json()) as { user: { signedIn: boolean } }).user.signedIn).toBe(false);
    const guest = sessionOf(out)!;
    expect(await userFromToken(s.sql, here, Date.now())).toBeNull();
    expect(await userFromToken(s.sql, other, Date.now())).toBeNull();
    expect((s.db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?").get(me.id) as { n: number }).n).toBe(0);
    // A guest's "everywhere" is its own session only: no other guest's or account's goes.
    const bystander = sessionOf(await s.call("/api/me"))!;
    expect((await s.call("/api/auth/logout/everywhere", { method: "POST", cookie: `hc_session=${guest}` })).status).toBe(200);
    expect(await userFromToken(s.sql, guest, Date.now())).toBeNull();
    expect(await userFromToken(s.sql, bystander, Date.now())).not.toBeNull();
  });
});

/**
 * A stand-in for Cloudflare's rate limit binding (wrangler.jsonc SIGNIN_LIMIT): `limit` a key in each 60-second window, as the edge counts
 * it in one location.
 */
function edgeLimit(limit: number, clock: () => number) {
  const windows = new Map<string, { start: number; n: number }>();
  return {
    async limit({ key }: { key: string }) {
      const now = clock();
      const w = windows.get(key);
      if (!w || now - w.start >= 60_000) return windows.set(key, { start: now, n: 1 }), { success: true };
      return { success: ++w.n <= limit };
    },
  };
}

describe("issues 2 and 3: guessing codes and sending them to anyone", () => {
  it("probe 2: a stranger asking for an address's code can't lock its owner out: the code is sent again, never replaced, and works all hour", async () => {
    const { sql } = await setUp();
    let t = 1_000_000;
    // A stranger asks for owner@'s code, five times, 30 s apart: one code, emailed to the owner each time (never a new one).
    const codes: string[] = [];
    for (let i = 0; i < 5; i++, t += 30_000) {
      const s = await startEmailCode(sql, "owner@example.com", t, "k");
      expect(s.ok && s.code).toBeTruthy();
      if (s.ok && s.code) codes.push(s.code);
    }
    expect(new Set(codes).size, "the same code each time").toBe(1);
    // The owner asks now: the hour's emails are used, and the answer says to use the code already sent (the probe's `ok`).
    const owner = await startEmailCode(sql, "owner@example.com", t + 60_000, "k");
    expect(owner).toEqual({ ok: true, code: null, again: true });
    // That code works for the owner even 50 minutes into the hour (past its own 10 minutes: the hour's last send keeps it).
    expect(await verifyEmailCode(sql, "owner@example.com", codes[0]!, 1_000_000 + 50 * 60_000, "k")).toBe(true);
  });

  it("probe 3: wrong codes are capped per address per day, across codes; then the address waits, with its line", async () => {
    const { sql } = await setUp();
    let t = 1_000_000;
    let guesses = 0;
    // (23 hours of it: the run takes a little longer than its hours, and a day after the first wrong code the address may try again.)
    for (let hour = 0; hour < 23; hour++) {
      for (let send = 0; send < 5; send++, t += 31_000) {
        if (!(await startEmailCode(sql, "target@example.com", t, "k")).ok) continue;
        for (let i = 0; i < 5; i++) {
          await verifyEmailCode(sql, "target@example.com", "x", t + 1 + i, "k");
          const row = await sql.first<{ attempts: number }>("SELECT attempts FROM email_codes WHERE email = ?", "target@example.com");
          if (row && row.attempts <= 5) guesses++;
        }
      }
      t += 3_600_000;
      await purgeEmailCodes(sql, t);
    }
    expect(guesses).toBe(SIGN_IN.wrongPerDay);
    expect(await startEmailCode(sql, "target@example.com", t, "k")).toEqual({ ok: false, message: CODE_LINES.wrongDay });
    // A day after its first wrong code, it may try again.
    expect((await startEmailCode(sql, "target@example.com", 1_000_000 + 86_400_000 + 1, "k")).ok).toBe(true);
  });

  it("through the API: a right code checked while the address waits is refused with the wait's line", async () => {
    const s = await setUp();
    const jar = `hc_session=${sessionOf(await s.call("/api/me"))}; hc_age=ok`;
    expect((await s.call("/api/auth/email/start", { method: "POST", cookie: jar, body: { email: "cy@example.com" } })).status).toBe(200);
    const right = s.sent.at(-1)!.code;
    const wrong = right === "000000" ? "111111" : "000000";
    for (let i = 0; i < SIGN_IN.triesPerCode; i++) await s.call("/api/auth/email/verify", { method: "POST", cookie: jar, body: { email: "cy@example.com", code: wrong } });
    await s.db.prepare("UPDATE email_codes SET sent_at = 0, hour_start = 0").run();
    expect((await s.call("/api/auth/email/start", { method: "POST", cookie: jar, body: { email: "cy@example.com" } })).status).toBe(200);
    for (let i = 0; i < SIGN_IN.wrongPerDay - SIGN_IN.triesPerCode; i++) await s.call("/api/auth/email/verify", { method: "POST", cookie: jar, body: { email: "cy@example.com", code: wrong } });
    const late = await s.call("/api/auth/email/verify", { method: "POST", cookie: jar, body: { email: "cy@example.com", code: s.sent.at(-1)!.code } });
    expect([late.status, ((await late.json()) as { message: string }).message]).toEqual([400, CODE_LINES.wrongDay]);
  });

  it("probe 4: one caller can't have codes emailed to hundreds of addresses (counted at the edge by their address, never stored)", async () => {
    // (Unlike the probe: the cap is Cloudflare's rate limit binding at the edge, keyed by the caller's address, which the Worker never
    // stores (the privacy page). The probe called the route with neither; here the route gets a stand-in of the binding and the
    // address Cloudflare would give it.)
    let now = 0;
    const s = await setUp({ SIGNIN_LIMIT: edgeLimit(SIGN_IN.sendsPerIpMinute, () => now) });
    const answers: number[] = [];
    for (let i = 0; i < 300; i++) answers.push((await s.call("/api/auth/email/start", { method: "POST", ip: "203.0.113.9", body: { email: `stranger${i}@example.com` } })).status);
    expect(s.sent.length, "emails sent from one caller in one burst").toBe(SIGN_IN.sendsPerIpMinute);
    expect(answers.filter((a) => a === 429)).toHaveLength(300 - SIGN_IN.sendsPerIpMinute);
    const refused = await s.call("/api/auth/email/start", { method: "POST", ip: "203.0.113.9", body: { email: "one-more@example.com" } });
    expect(((await refused.json()) as { message: string }).message).toBe(SENDS_FROM_HERE);
    // Another caller is counted apart, and the first gets more a minute later.
    expect((await s.call("/api/auth/email/start", { method: "POST", ip: "198.51.100.4", body: { email: "someone@example.com" } })).status).toBe(200);
    now += 60_000;
    expect((await s.call("/api/auth/email/start", { method: "POST", ip: "203.0.113.9", body: { email: "later@example.com" } })).status).toBe(200);
    // Nothing of the caller's address is kept.
    expect(JSON.stringify(s.db.prepare("SELECT * FROM email_codes").all())).not.toContain("203.0.113");
  });

  it("the edge's limit in wrangler.jsonc is SIGN_IN.sendsPerIpMinute a minute", () => {
    expect(wranglerConfig().ratelimits).toContainEqual({ name: "SIGNIN_LIMIT", namespace_id: "1001", simple: { limit: SIGN_IN.sendsPerIpMinute, period: 60 } });
  });

  it("codes are kept as a keyed hash (HMAC with the Worker's key), not a plain sha256 a million tries reverse", async () => {
    const { sql, db } = await setUp();
    const s = await startEmailCode(sql, "dee@example.com", 1_000, "the-key");
    const code = (s.ok && s.code) || "";
    const row = db.prepare("SELECT code_hash, code_seed FROM email_codes WHERE email = ?").get("dee@example.com") as { code_hash: string; code_seed: string };
    expect(row.code_hash).toBe(await codeHash("the-key", "dee@example.com", code));
    expect(row.code_hash).not.toBe(createHash("sha256").update(`dee@example.com:${code}`).digest("hex"));
    expect(row.code_hash).not.toContain(code);
    expect(row.code_seed).not.toContain(code);
    // Without the key, the right code doesn't check.
    expect(await verifyEmailCode(sql, "dee@example.com", code, 2_000, "another-key")).toBe(false);
    expect(await verifyEmailCode(sql, "dee@example.com", code, 3_000, "the-key")).toBe(true);
  });

  it("PAUSE_SIGNIN rests every way to sign in, with its line; signed-in sessions stay", async () => {
    const s = await setUp({ PAUSE_SIGNIN: "1", GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret" });
    const jar = `hc_session=${sessionOf(await s.call("/api/me"))}; hc_age=ok`;
    for (const path of ["/api/auth/email/start", "/api/auth/email/verify"]) {
      const res = await s.call(path, { method: "POST", cookie: jar, body: { email: "eve@example.com", code: "123456" } });
      expect([res.status, await res.json()]).toEqual([503, { message: pausedLine("signin"), paused: "signin" }]);
    }
    expect(s.sent).toEqual([]);
    const google = await s.call("/api/auth/google/start?next=/settings", { cookie: jar });
    expect([google.status, google.headers.get("location")]).toEqual([302, `${origin}/settings?signin=paused`]);
    expect((await s.call("/api/me", { cookie: jar })).status).toBe(200);
  });

  it("Turnstile: off until both its keys are set; on, the code's start needs a token siteverify passes", async () => {
    const off = await setUp({ TURNSTILE_SITE_KEY: "ts-site" });
    expect(await (await off.call("/api/auth/config")).json()).not.toHaveProperty("turnstile");
    expect((await off.call("/api/auth/email/start", { method: "POST", body: { email: "fay@example.com" } })).status).toBe(200);
    expect(off.turnstile.asked).toEqual([]);

    const on = await setUp({ TURNSTILE_SITE_KEY: "ts-site", TURNSTILE_SECRET_KEY: "ts-secret" });
    expect(await (await on.call("/api/auth/config")).json()).toMatchObject({ turnstile: "ts-site" });
    const none = await on.call("/api/auth/email/start", { method: "POST", body: { email: "fay@example.com" } });
    expect([none.status, await none.json()]).toEqual([403, { message: TURNSTILE_LINE, turnstile: true }]);
    const bad = await on.call("/api/auth/email/start", { method: "POST", body: { email: "fay@example.com", turnstile: "made-up" } });
    expect(bad.status).toBe(403);
    on.turnstile.pass.add("good-token");
    expect((await on.call("/api/auth/email/start", { method: "POST", body: { email: "fay@example.com", turnstile: "good-token" } })).status).toBe(200);
    expect(on.sent.map((m) => m.to)).toEqual(["fay@example.com"]);
  });
});

/** Every row in every table that names `id` anywhere (an account that's gone must leave none behind under its own id). */
function rowsNaming(db: ReturnType<typeof memoryDb>["db"], id: string): string[] {
  const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((t) => t.name);
  return tables.flatMap((t) => (db.prepare(`SELECT * FROM "${t}"`).all() as Record<string, unknown>[]).filter((r) => Object.values(r).includes(id)).map(() => t));
}

describe("issue 4: what was never erased", () => {
  const DAY = 86_400_000;

  it("probe 5: an expired session's row goes on the schedule; a live one stays", async () => {
    const { sql, db } = await setUp();
    const now = Date.now();
    await sql.run("INSERT INTO users (id, name, created_at, last_seen) VALUES ('u1', 'Player', 1, 1)");
    await sql.run("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, 'u1', 1, 2)", await sha256("some-old-token"));
    const live = await createSession(sql, "u1", now);
    await purgeSessions(sql, now);
    expect(await userFromToken(sql, "some-old-token", now)).toBeNull();
    expect((db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE expires_at < ?").get(now) as { n: number }).n, "expired session rows still stored").toBe(0);
    expect((await userFromToken(sql, live, now))?.id).toBe("u1");
  });

  it("probe 7: guests made by cookieless visits are erased once unused for GUEST.idleDays, in batches, with nothing left under their ids", async () => {
    // (Unlike the probe: a first visit still makes a guest account (guests are accounts: their solo games, their name); what the audit
    // found missing was the erase, so this checks that every one of them goes once it's idle, not that none is made.)
    const s = await setUp();
    for (let i = 0; i < 200; i++) await s.call("/api/me");
    const ids = (s.db.prepare("SELECT id FROM users").all() as { id: string }[]).map((r) => r.id);
    expect(ids).toHaveLength(200);
    // One of them played a solo game and played online from a device (its device link), and one came back yesterday.
    await recordResult(s.sql, ids[0]!, { mode: "boss", online: false, placement: 1, players: 20 }, Date.now());
    await s.sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('dev-1', ?, 1, 1)", ids[0]!);
    // A signed-in account unused as long stays: only guests go.
    await s.sql.run("INSERT INTO users (id, name, email, created_at, last_seen) VALUES ('signed', 'Ann', 'ann@example.com', 1, 1)");
    const later = Date.now() + (GUEST.idleDays + 1) * DAY;
    await s.sql.run("UPDATE users SET last_seen = ? WHERE id = ?", later - DAY, ids[1]!);
    let runs = 0;
    while ((await purgeIdleGuests(s.sql, later)).erased) runs++;
    expect(runs).toBe(Math.ceil(199 / GUEST.purgePerRun));
    expect((s.db.prepare("SELECT id FROM users ORDER BY id").all() as { id: string }[]).map((r) => r.id).sort()).toEqual([ids[1]!, "signed"].sort());
    expect(rowsNaming(s.db, ids[0]!), "rows still under an erased guest's id").toEqual([]);
    // Its result stays without it (as Delete account keeps results), its device link is gone.
    expect((s.db.prepare("SELECT COUNT(*) AS n FROM results WHERE user_id = 'deleted'").get() as { n: number }).n).toBe(1);
    expect((s.db.prepare("SELECT COUNT(*) AS n FROM fairplay_devices").get() as { n: number }).n).toBe(0);
  });

  it("a guest that comes back (or signs in) between the purge's read and its erase is kept whole", async () => {
    const s = await setUp();
    const g = await createGuest(s.sql, 1);
    await recordResult(s.sql, g.user.id, { mode: "boss", online: false, placement: 1, players: 20 }, 2);
    const later = (GUEST.idleDays + 2) * DAY;
    // The guest's next request lands just as the erase's batch is sent.
    const racing = { ...s.sql, batch: async (st: Parameters<typeof s.sql.batch>[0]) => (await s.sql.run("UPDATE users SET last_seen = ? WHERE id = ?", later, g.user.id), s.sql.batch(st)) };
    expect(await purgeIdleGuests(racing, later)).toEqual({ erased: 0, kept: 1 });
    expect(await userFromToken(s.sql, g.token, later)).not.toBeNull();
    expect((s.db.prepare("SELECT COUNT(*) AS n FROM results WHERE user_id = ?").get(g.user.id) as { n: number }).n).toBe(1);
    expect(s.db.prepare("SELECT * FROM meta WHERE key = 'idle-guest-guard'").get()).toBeUndefined();
  });
});

describe("issue 5: a malformed cookie", () => {
  it("probe 6: is ignored, never a thrown error", () => {
    const bad = new Request(`${origin}/api/status`, { headers: { cookie: "hc_session=%E0%A4%A" } });
    expect(() => readCookie(bad, "hc_session")).not.toThrow();
    expect(readCookie(bad, "hc_session")).toBeNull();
    expect(readCookie(new Request(origin, { headers: { cookie: "a=1; hc_session=ok%20yes" } }), "hc_session")).toBe("ok yes");
  });

  it("through the Worker: a route answers as for no cookie (a guest made), never a 500", async () => {
    const { d1 } = memoryDb();
    const ctx = { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext;
    const res = await worker.fetch(new Request(`${origin}/api/me`, { headers: { cookie: "hc_session=%E0%A4%A; hc_device=%ZZ", "cf-connecting-ip": "10.9.0.1" } }), { DB: d1 } as never, ctx);
    expect(res.status).toBe(200);
    expect(sessionOf(res)).toBeTruthy();
  });
});

describe("one Origin check for every request that changes something (Dec 3)", () => {
  // Every route that kept its own copy of the check, and some that had none (they leaned on SameSite=Lax alone), the API's and the admin
  // pages'. index.ts refuses another site's before any route runs, so no database is needed to see it.
  const ROUTES: [string, string][] = [
    ["POST", "/api/auth/age"],
    ["POST", "/api/auth/email/start"],
    ["POST", "/api/auth/email/verify"],
    ["POST", "/api/auth/logout"],
    ["POST", "/api/auth/logout/everywhere"],
    ["PATCH", "/api/me"],
    ["POST", "/api/me"],
    ["POST", "/api/me/delete"],
    ["POST", "/api/results"],
    ["POST", "/api/shop/buy"],
    ["POST", "/api/locker/open"],
    ["POST", "/api/buy/heads-up"],
    ["POST", "/api/buy/fake"],
    ["POST", "/api/buy/band"],
    ["POST", "/api/buy/tap"],
    ["POST", "/api/buy/refund"],
    ["POST", "/api/friends/request"],
    ["POST", "/api/play"],
    ["POST", "/api/engine/ping"],
    ["POST", "/api/admin/test-accounts"],
    ["DELETE", "/api/admin/test-accounts"],
    ["POST", "/api/admin/residents"],
    ["POST", "/api/admin/friend-bots"],
    ["POST", "/api/admin/payments/refund"],
    ["POST", "/admin/fairplay/case/someone"],
    ["POST", "/admin/payments/account/someone"],
    ["POST", "/admin/ops/backfill"],
  ];
  const ctx = { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext;
  const { d1 } = memoryDb();
  const send = (method: string, path: string, origin: string | null) =>
    worker.fetch(new Request(`https://hunchess.com${path}`, { method, headers: { "content-type": "application/json", "cf-connecting-ip": "10.8.0.1", ...(origin ? { origin } : {}) }, body: "{}" }), { DB: d1 } as never, ctx);

  it("another site's (and a page with no origin of its own, \"null\"): refused, 403, before the route runs", async () => {
    for (const [method, path] of ROUTES) {
      for (const origin of ["https://evil.example", "https://www.hunchess.com", "null"]) {
        const res = await send(method, path, origin);
        expect([res.status, await res.json()], `${method} ${path} from ${origin}`).toEqual([403, { message: "Not from here." }]);
      }
    }
  });

  it("this site's own, and a request with no Origin (no browser sends a change without one: a script's), go on to the route", async () => {
    // (Some routes then fail for want of this test's bindings, a lobby's say: logged, and not this check's business.)
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const [method, path] of ROUTES) {
      for (const origin of ["https://hunchess.com", null]) expect((await send(method, path, origin)).status, `${method} ${path} from ${origin}`).not.toBe(403);
    }
  });

  it("a GET is never refused by it (a GET changes nothing): the engine ping is a POST now, and a GET of it is no ping", async () => {
    const res = await worker.fetch(new Request("https://hunchess.com/api/engine/ping", { headers: { origin: "https://evil.example", "cf-connecting-ip": "10.8.0.2" } }), { DB: d1 } as never, ctx);
    expect(res.status).not.toBe(403);
    expect(((await res.json().catch(() => ({}))) as { ok?: unknown }).ok).toBeUndefined();
  });
});

describe("section 2: \"We never keep your IP address\"", () => {
  it("Cloudflare's line for every request (which may hold the address, and Google's code in its URL) is off; our own lines stay", () => {
    const c = wranglerConfig();
    for (const o of [c.observability, c.env.staging.observability]) expect(o).toEqual({ enabled: true, logs: { enabled: true, invocation_logs: false } });
  });
});

describe("\"Signed out on every device\": the session cache", () => {
  it("another Worker instance's cached session ends within CAPACITY.presence.sessionCacheMs (a minute, not 10); this one's at once", async () => {
    const s = await setUp();
    const here = sessionOf(await signUp(s, sessionOf(await s.call("/api/me"))!, "gil@example.com"))!;
    const me = (await userFromToken(s.sql, here, Date.now()))!;
    const other = await createSession(s.sql, me.id, Date.now());
    const t = Date.now();
    // Another instance read the other device's session a moment ago (its cache: the same module here, so the sign-out is made as that
    // instance would see it, without this instance's forgetting).
    expect(await cachedUserId(s.sql, other, t)).toBe(me.id);
    await s.sql.run("DELETE FROM sessions WHERE user_id = ?", me.id);
    expect(await cachedUserId(s.sql, other, t + CAPACITY.presence.sessionCacheMs - 1)).toBe(me.id);
    expect(await cachedUserId(s.sql, other, t + CAPACITY.presence.sessionCacheMs + 1)).toBeNull();
    expect(CAPACITY.presence.sessionCacheMs).toBeLessThanOrEqual(60_000);
    // On the instance that signs out everywhere, every cached session of the account goes at once.
    const third = await createSession(s.sql, me.id, Date.now());
    const fresh = await createSession(s.sql, me.id, Date.now());
    expect(await cachedUserId(s.sql, third, Date.now())).toBe(me.id);
    expect((await s.call("/api/auth/logout/everywhere", { method: "POST", cookie: `hc_session=${fresh}` })).status).toBe(200);
    expect(await cachedUserId(s.sql, third, Date.now())).toBeNull();
  });
});

describe("admin hardening (Dec 3)", () => {
  it("every admin page carries a Content-Security-Policy: only its own style and script run, by a new nonce each page", async () => {
    const a = adminPage("A", "<p>x</p>");
    const b = adminPage("B", "<p>y</p>");
    const csp = a.headers.get("content-security-policy")!;
    const nonce = /'nonce-([^']+)'/.exec(csp)![1]!;
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).not.toContain("unsafe-inline");
    const html = await a.text();
    expect(html.match(/<(script|style)\b[^>]*>/g)).toEqual([`<style nonce="${nonce}">`, `<script nonce="${nonce}">`]);
    expect(b.headers.get("content-security-policy")).not.toContain(nonce);
  });

  it(`an admin's session counts for the admin pages only ${ADMIN.sessionHours} hours after its sign-in; then they sign in again`, async () => {
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    const env = { DB: d1, ADMIN_EMAILS: "boss@example.com" };
    await sql.run("INSERT INTO users (id, name, email, created_at, last_seen) VALUES ('boss', 'Boss', 'boss@example.com', 1, 1)");
    await sql.run("INSERT INTO users (id, name, email, created_at, last_seen) VALUES ('pat', 'Pat', 'pat@example.com', 1, 1)");
    const page = (token: string) => handlePaymentsAdmin(new Request("https://hunchess.com/admin/payments", { headers: { cookie: `hc_session=${token}` } }), env as never);
    const fresh = await createSession(sql, "boss", Date.now());
    expect((await page(fresh))!.status).toBe(200);
    expect(await (await page(fresh))!.text()).not.toContain(STALE_ADMIN.slice(0, 20));
    // The same admin, signed in a day ago (the game's own session lasts a year): asked to sign in again, nothing shown.
    const old = await createSession(sql, "boss", Date.now() - (ADMIN.sessionHours * 3_600_000 + 60_000));
    const stale = (await page(old))!;
    expect(stale.status).toBe(200);
    expect(await stale.text()).toContain("Sign in again");
    const post = await handlePaymentsAdmin(new Request("https://hunchess.com/admin/payments/account/pat", { method: "POST", headers: { cookie: `hc_session=${old}` }, body: new URLSearchParams({ action: "erase" }) }), env as never);
    expect([post!.status, ((await post!.json()) as { message: string }).message]).toEqual([401, STALE_ADMIN]);
    expect(await userFromToken(sql, old, Date.now()), "the session still plays").not.toBeNull();
    // A player: not found, as ever.
    expect((await page(await createSession(sql, "pat", Date.now())))!.status).toBe(404);
  });
});
