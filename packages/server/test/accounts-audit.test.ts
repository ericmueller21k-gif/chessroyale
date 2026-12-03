import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { CODE_LINES, codeHash, ensureSchema, purgeEmailCodes, startEmailCode, userFromToken, verifyEmailCode } from "../src/accounts.ts";
import { SENDS_FROM_HERE, TURNSTILE_LINE, handleAccountApi } from "../src/api.ts";
import { SIGN_IN, pausedLine } from "@chessroyale/core";
import { memoryDb } from "./memory-db.ts";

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

/** wrangler.jsonc as the Worker is deployed with it (its comments are whole lines). */
export const wranglerConfig = () =>
  JSON.parse(
    readFileSync(new URL("../../../wrangler.jsonc", import.meta.url), "utf8")
      .split("\n")
      .filter((l) => !/^\s*\/\//.test(l))
      .join("\n"),
  ) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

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
