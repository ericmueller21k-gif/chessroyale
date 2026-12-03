import { describe, expect, it, vi } from "vitest";
import { ADMIN, SIGN_IN } from "@chessroyale/core";
import { createSession, ensureSchema, startEmailCode, userFromToken, verifyEmailCode } from "../src/accounts.ts";
import { handleAccountApi } from "../src/api.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));

/**
 * Probes for review/accounts-audit-fixes (PR #1193, Dec 3, 2026). Each states what the PR body promises and FAILS on the PR's head (e0375fb).
 * Copy to packages/server/test/ and `npx vitest run packages/server/test/zz-review-audit-fixes.test.ts`.
 */

const origin = "https://hunchess.com";
const KEY = "re_test";

async function setUp(envExtra: Record<string, unknown> = {}) {
  const { db, sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const sent: { to: string; code: string }[] = [];
  const fetcher = (async (_url: string, init: RequestInit) => {
    const b = JSON.parse(String(init.body)) as { to: string[]; subject: string };
    sent.push({ to: b.to[0]!, code: /(\d{6}) is your/.exec(b.subject)![1]! });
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
  return { db, sql, d1, env, sent, call };
}
const sessionOf = (res: Response) => /hc_session=([^;]+)/.exec(res.headers.getSetCookie().find((c) => c.startsWith("hc_session=")) ?? "")?.[1] ?? null;

describe("review of #1193", () => {
  it("M1. a stranger can't lock an address's owner out of email sign-in (the PR body: 'a stranger's requests can't lock the owner out')", async () => {
    const s = await setUp();
    // The owner has an account by email.
    const guest = sessionOf(await s.call("/api/me"))!;
    await s.call("/api/auth/age", { method: "POST", cookie: `hc_session=${guest}`, body: { oldEnough: true } });
    await s.call("/api/auth/email/start", { method: "POST", cookie: `hc_session=${guest}; hc_age=ok`, body: { email: "owner@example.com" } });
    expect((await s.call("/api/auth/email/verify", { method: "POST", cookie: `hc_session=${guest}; hc_age=ok`, body: { email: "owner@example.com", code: s.sent.at(-1)!.code } })).status).toBe(200);
    await s.db.prepare("DELETE FROM email_codes").run();
    s.sent.length = 0;
    // A stranger, no cookie, from one address: 2 code requests and 10 wrong codes (12 requests, well under every limit).
    let requests = 0;
    for (let round = 0; round < 2; round++) {
      if (round) await s.db.prepare("UPDATE email_codes SET sent_at = sent_at - 31000").run(); // (31 s later)
      requests++;
      await s.call("/api/auth/email/start", { method: "POST", ip: "203.0.113.9", body: { email: "owner@example.com" } });
      for (let i = 0; i < SIGN_IN.triesPerCode; i++, requests++) await s.call("/api/auth/email/verify", { method: "POST", ip: "203.0.113.9", body: { email: "owner@example.com", code: "000000" } });
    }
    expect(requests).toBe(12);
    // The owner, minutes later, on their own phone: the newest email's code (the stranger's requests emailed it to them).
    const ownCode = s.sent.at(-1)!.code;
    const start = await s.call("/api/auth/email/start", { method: "POST", ip: "198.51.100.7", body: { email: "owner@example.com" } });
    const check = await s.call("/api/auth/email/verify", { method: "POST", ip: "198.51.100.7", body: { email: "owner@example.com", code: ownCode } });
    expect([start.status, check.status], "the owner is refused for 24 hours, renewable every day for 12 requests").toEqual([200, 200]);
  });

  it("M2. /admin/events (pays, holds and disqualifies prizes) refuses an admin session older than ADMIN.sessionHours, as every other admin page", async () => {
    const { handleEventsApi } = await import("../src/events-api.ts");
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    await sql.run("INSERT INTO users (id, name, email, created_at, last_seen) VALUES ('boss', 'Boss', 'boss@example.com', 1, 1)");
    const old = await createSession(sql, "boss", Date.now() - (ADMIN.sessionHours * 3_600_000 + 60_000));
    const env = { DB: d1, ADMIN_EMAILS: "boss@example.com" };
    const url = new URL(`${origin}/admin/events`);
    const res = (await handleEventsApi(new Request(url, { headers: { cookie: `hc_session=${old}` } }), env as never, url, () => undefined))!;
    const html = await res.text();
    expect(html, "a day-old admin session still opens the events admin").toContain("Sign in again");
  });

  it("S1. signing up never lets a copied guest token read as the account, not even between the email's attach and the session's end", async () => {
    const s = await setUp();
    const copied = sessionOf(await s.call("/api/me"))!;
    await s.call("/api/auth/age", { method: "POST", cookie: `hc_session=${copied}`, body: { oldEnough: true } });
    const jar = `hc_session=${copied}; hc_age=ok`;
    await s.call("/api/auth/email/start", { method: "POST", cookie: jar, body: { email: "victim@example.com" } });
    // Watch D1: right after the statement that gives the guest row its email runs, what does the copied token read as?
    let seenAs: string | null | undefined;
    const prepare = s.d1.prepare.bind(s.d1);
    (s.d1 as { prepare: unknown }).prepare = (q: string) => {
      const st = prepare(q) as { bind: (...p: unknown[]) => { run: () => Promise<unknown> } };
      if (!/^UPDATE users SET email = \? WHERE id = \?$/.test(q)) return st;
      return { ...st, bind: (...p: unknown[]) => ({ ...st.bind(...p), run: async () => { const r = await st.bind(...p).run(); seenAs = (await userFromToken(s.sql, copied, Date.now()))?.email ?? null; return r; } }) };
    };
    const done = await s.call("/api/auth/email/verify", { method: "POST", cookie: jar, body: { email: "victim@example.com", code: s.sent.at(-1)!.code } });
    expect(done.status).toBe(200);
    expect(seenAs, "the copied guest token is the new account's until signInAs ends it, several D1 calls later").toBeNull();
  });

  it("S2. (control) the owner's own live code also dies to a stranger's 5 wrong guesses: the 'code that keeps working all hour' is only as good as its 5 tries", async () => {
    const { sql } = await setUp();
    const t = 1_000_000;
    const owner = await startEmailCode(sql, "o@example.com", t, KEY);
    expect(owner.ok && owner.code).toBeTruthy();
    for (let i = 0; i < SIGN_IN.triesPerCode; i++) await verifyEmailCode(sql, "o@example.com", "000000", t + 1 + i, KEY);
    expect(await verifyEmailCode(sql, "o@example.com", (owner as { code: string }).code, t + 60_000, KEY), "the owner's own emailed code").toBe(true);
  });
});
