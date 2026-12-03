import { describe, expect, it, vi } from "vitest";
import { SIGN_IN, cleanCode } from "@chessroyale/core";
import { CODE_LINES, ensureSchema, startEmailCode, userFromToken, verifyEmailCode } from "../src/accounts.ts";
import { GOOGLE_ADDED, handleAccountApi } from "../src/api.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));

/**
 * Delta probes for review/accounts-audit-fixes-delta (PR #1193, head 574c8ab5, Dec 3, 2026). Copy to packages/server/test/ and
 * `npx vitest run packages/server/test/zz-delta.test.ts`. D1, D2, D4 and D5 pass on 574c8ab5 (they re-run the first review's probes
 * against the new rules, and pin what a mutation of the fixes would break); D3 fails on it (the Should S1 in review.md).
 */

const origin = "https://hunchess.com";
const KEY = "re_test";

async function setUp(envExtra: Record<string, unknown> = {}) {
  const { db, sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const sent: { to: string; code: string; at: number; subject: string }[] = [];
  const clock = { now: Date.now() };
  const google = { sub: "g-1", email: null as string | null };
  const fetcher = (async (url: string, init: RequestInit) => {
    if (url.includes("oauth2.googleapis.com")) {
      const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
      return new Response(JSON.stringify({ id_token: `${part({})}.${part({ sub: google.sub, email: google.email, email_verified: true, aud: "cid" })}.sig` }));
    }
    const b = JSON.parse(String(init.body)) as { to: string[]; subject: string };
    sent.push({ to: b.to[0]!, code: /^(\S+) is your/.exec(b.subject)?.[1] ?? "", at: clock.now, subject: b.subject });
    return new Response("{}");
  }) as unknown as typeof fetch;
  const env = { DB: d1, RESEND_API_KEY: KEY, ...envExtra };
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
  return { db, sql, d1, env, sent, call, clock, google };
}
const sessionOf = (res: Response) => /hc_session=([^;]+)/.exec(res.headers.getSetCookie().find((c) => c.startsWith("hc_session=")) ?? "")?.[1] ?? null;
async function signUp(s: Awaited<ReturnType<typeof setUp>>, email: string) {
  const guest = sessionOf(await s.call("/api/me"))!;
  await s.call("/api/auth/age", { method: "POST", cookie: `hc_session=${guest}`, body: { oldEnough: true } });
  const jar = `hc_session=${guest}; hc_age=ok`;
  await s.call("/api/auth/email/start", { method: "POST", cookie: jar, body: { email } });
  const done = await s.call("/api/auth/email/verify", { method: "POST", cookie: jar, body: { email, code: s.sent.at(-1)!.code } });
  expect(done.status).toBe(200);
  return sessionOf(done)!;
}

describe("delta review of #1193", () => {
  it("D1 (the first review's M1, re-run on the new rules): three days of a stranger's 12 requests a day; each day the owner asks once and gets in", async () => {
    const s = await setUp();
    await signUp(s, "owner@example.com");
    await s.db.prepare("DELETE FROM email_codes").run();
    for (let day = 0; day < 3; day++) {
      s.sent.length = 0;
      // A stranger, no cookie: 2 starts and 10 wrong codes, 31 s apart (D1 rows moved back instead of waiting).
      for (let round = 0; round < 2; round++) {
        if (round) await s.db.prepare("UPDATE email_codes SET sent_at = sent_at - 31000").run();
        await s.call("/api/auth/email/start", { method: "POST", ip: "203.0.113.9", body: { email: "owner@example.com" } });
        for (let i = 0; i < SIGN_IN.wrongPerDay / 2; i++) await s.call("/api/auth/email/verify", { method: "POST", ip: "203.0.113.9", body: { email: "owner@example.com", code: "000000" } });
      }
      await s.db.prepare("UPDATE email_codes SET sent_at = sent_at - 31000").run();
      // The owner, on their phone: one request, the newest email's code.
      const start = await s.call("/api/auth/email/start", { method: "POST", ip: "198.51.100.7", body: { email: "owner@example.com" } });
      expect([start.status, await start.json()], `day ${day}`).toEqual([200, { ok: true, long: true }]);
      const check = await s.call("/api/auth/email/verify", { method: "POST", ip: "198.51.100.7", body: { email: "owner@example.com", code: s.sent.at(-1)!.code } });
      expect(check.status, `day ${day}: the owner signs in`).toBe(200);
      // The next day (a day and a minute after the first wrong code).
      await s.db.prepare("UPDATE email_codes SET sent_at = sent_at - 86460000, hour_start = hour_start - 86460000, wrong_at = wrong_at - 86460000, expires_at = 0").run();
    }
  });

  it("D2 (email floods): a stranger asking every 31 s for 48 hours, ending each 6-digit code with wrong codes, gets at most the hour's 5 plus one a day emailed", async () => {
    const { sql } = await setUp();
    let t = 1_000_000;
    const sends: number[] = [];
    for (; t < 1_000_000 + 48 * 3_600_000; t += 31_000) {
      const s = await startEmailCode(sql, "v@example.com", t, KEY);
      if (s.ok && s.code) sends.push(t);
      // Whenever the live code is 6 digits, the stranger spends the day's wrong codes on it (to force the long code's extra send).
      const live = await sql.first<{ short: number }>("SELECT code_seed IS NOT NULL AND expires_at >= ? AND COALESCE(code_long, 0) = 0 AS short FROM email_codes WHERE email = ?", t, "v@example.com");
      if (live?.short === 1) for (let i = 0; i < SIGN_IN.wrongPerDay; i++) await verifyEmailCode(sql, "v@example.com", "000000", t + 1 + i, KEY);
    }
    // Per sliding hour: at most sendsPerHour + 1 (the forced long send). Per day: about 24 hours of the hour's sends plus one.
    let worstHour = 0;
    for (const a of sends) worstHour = Math.max(worstHour, sends.filter((b) => b >= a && b < a + 3_600_000).length);
    expect(worstHour).toBeLessThanOrEqual(SIGN_IN.sendsPerHour + 1);
    expect(sends.length).toBeLessThanOrEqual(2 * (24 * SIGN_IN.sendsPerHour + 1) + SIGN_IN.sendsPerHour);
  }, 60_000);

  it("D3 (fails on 574c8ab5): after a stranger's wrong codes and one more request, the owner's open 6-digit field is told the code is now long", async () => {
    const s = await setUp();
    await signUp(s, "owner@example.com");
    await s.db.prepare("DELETE FROM email_codes").run();
    // The owner asks for a code on their phone: a 6-digit field opens (the start's answer has no `long`).
    const owner = await s.call("/api/auth/email/start", { method: "POST", ip: "198.51.100.7", body: { email: "owner@example.com" } });
    expect(await owner.json()).toEqual({ ok: true });
    const six = s.sent.at(-1)!.code;
    // Before they type it, a stranger ends it with 10 wrong codes and asks again (the forced send: a long code to the owner's inbox).
    for (let i = 0; i < SIGN_IN.wrongPerDay; i++) await s.call("/api/auth/email/verify", { method: "POST", ip: "203.0.113.9", body: { email: "owner@example.com", code: "000000" } });
    await s.db.prepare("UPDATE email_codes SET sent_at = sent_at - 31000").run();
    await s.call("/api/auth/email/start", { method: "POST", ip: "203.0.113.9", body: { email: "owner@example.com" } });
    const long = s.sent.at(-1)!.code;
    expect(long).toMatch(/^[0-9A-Z]{5}-[0-9A-Z]{5}$/);
    // The owner pastes the newest email's code into the 6-digit field: the field keeps only its digits (cleanCode(…, false)), so it
    // can't be sent as typed.
    expect(cleanCode(long, false)).not.toBe(long.replace("-", ""));
    // They type the older 6-digit email's code instead: the answer must say the code is long now (the line, or `long`), so the app can
    // switch the field. On 574c8ab5 it's "That code didn't work. Check it, or send a new one." with nothing to switch on.
    const typed = await s.call("/api/auth/email/verify", { method: "POST", ip: "198.51.100.7", body: { email: "owner@example.com", code: six } });
    const body = (await typed.json()) as { message: string; long?: boolean };
    expect(body.long === true || body.message === CODE_LINES.wrongDay, `the answer: ${JSON.stringify(body)}`).toBe(true);
  });

  it("D4 (control, by design): wrong guesses at a long code are never written, so their only bound is the request rate", async () => {
    const { sql, db } = await setUp();
    const t = 1_000_000;
    await startEmailCode(sql, "g@example.com", t, KEY);
    for (let i = 0; i < SIGN_IN.wrongPerDay; i++) await verifyEmailCode(sql, "g@example.com", "000000", t + 1 + i, KEY);
    const long = await startEmailCode(sql, "g@example.com", t + 60_000, KEY);
    expect(long.ok && long.long).toBe(true);
    const before = JSON.stringify(db.prepare("SELECT * FROM email_codes").all());
    for (let i = 0; i < 5_000; i++) await verifyEmailCode(sql, "g@example.com", `ZZZZZ${String(i).padStart(5, "0")}`, t + 60_001 + i, KEY);
    expect(JSON.stringify(db.prepare("SELECT * FROM email_codes").all()), "5,000 wrong guesses leave no trace").toBe(before);
    expect(await verifyEmailCode(sql, "g@example.com", (long.ok && long.code) || "", t + 120_000, KEY)).toBe(true);
  }, 60_000);

  it("D5 (S3's condition): an email account's browser switching to another account's Google sign-in emails no one 'a Google account was added'", async () => {
    const s = await setUp({ GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret" });
    // Another account already signs in with Google g-2.
    const guest = sessionOf(await s.call("/api/me"))!;
    s.google.sub = "g-2";
    await s.call("/api/auth/google/callback?state=st&code=c", { cookie: `hc_session=${guest}; hc_age=ok; hc_oauth=st; hc_next=/` });
    // An email account's browser signs in with g-2: it switches to that account; nothing was added to the email account.
    const ivy = await signUp(s, "ivy@example.com");
    s.sent.length = 0;
    const res = await s.call("/api/auth/google/callback?state=st&code=c", { cookie: `hc_session=${ivy}; hc_oauth=st; hc_next=/` });
    expect(res.status).toBe(302);
    expect((await userFromToken(s.sql, sessionOf(res), Date.now()))?.google_sub).toBe("g-2");
    expect(s.sent.filter((m) => m.subject === GOOGLE_ADDED.subject)).toEqual([]);
  });
});
