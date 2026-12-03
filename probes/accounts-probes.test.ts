import { describe, expect, it } from "vitest";
import { ensureSchema, purgeEmailCodes, sha256, startEmailCode, userFromToken, verifyEmailCode } from "../src/accounts.ts";
import { handleAccountApi, readCookie } from "../src/api.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Probes for review/fable-accounts (Dec 3, 2026). Each test states what an outsider would expect and FAILS on main as of 97b98d4.
 * Run: copy to packages/server/test/zz-review-accounts-probes.test.ts and `npx vitest run packages/server/test/zz-review-accounts-probes.test.ts`.
 * Nothing here changes the code under review.
 */

const origin = "https://hunchess.com";

async function setUp() {
  const { db, sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const sent: { to: string; code: string }[] = [];
  const fetcher = (async (_url: string, init: RequestInit) => {
    const b = JSON.parse(String(init.body)) as { to: string[]; subject: string };
    sent.push({ to: b.to[0]!, code: /(\d{6}) is your/.exec(b.subject)![1]! });
    return new Response("{}");
  }) as unknown as typeof fetch;
  const env = { DB: d1, RESEND_API_KEY: "re_test" };
  const call = (path: string, init: { method?: string; cookie?: string; body?: unknown } = {}) =>
    handleAccountApi(
      new Request(`${origin}${path}`, {
        method: init.method ?? "GET",
        headers: { origin, "content-type": "application/json", ...(init.cookie ? { cookie: init.cookie } : {}) },
        ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
      }),
      env,
      fetcher,
    ) as Promise<Response>;
  return { db, sql, env, sent, call };
}

const sessionOf = (res: Response) => /hc_session=([^;]+)/.exec(res.headers.getSetCookie().find((c) => c.startsWith("hc_session=")) ?? "")?.[1] ?? null;

describe("review/fable-accounts probes", () => {
  it("1. signing up gives the browser a NEW session: a guest token someone copied earlier must not become the account's", async () => {
    const s = await setUp();
    // Someone opens the site on a shared computer: a guest session. They copy the cookie's value and walk away.
    const copied = sessionOf(await s.call("/api/me"))!;
    expect(copied).toBeTruthy();
    // The next person signs up on that browser (same cookie jar): the age answer, a code, the check.
    const age = await s.call("/api/auth/age", { method: "POST", cookie: `hc_session=${copied}`, body: { oldEnough: true } });
    expect(age.status).toBe(200);
    const jar = `hc_session=${copied}; hc_age=ok`;
    expect((await s.call("/api/auth/email/start", { method: "POST", cookie: jar, body: { email: "victim@example.com" } })).status).toBe(200);
    const done = await s.call("/api/auth/email/verify", { method: "POST", cookie: jar, body: { email: "victim@example.com", code: s.sent[0]!.code } });
    expect(done.status).toBe(200);
    // Expected: the copied guest token is dead (or at least not the signed-in account's).
    const stillIn = await userFromToken(s.sql, copied, Date.now());
    expect(stillIn?.email ?? null, "the token copied before sign-up is now signed in as the new account").toBeNull();
  });

  it("2. a stranger can't lock an address's owner out of email sign-in", async () => {
    const { sql } = await setUp();
    let t = 1_000_000;
    // A stranger asks for a code for someone else's address, five times, 30 s apart (no session, no proof of anything).
    for (let i = 0; i < 5; i++, t += 30_000) expect((await startEmailCode(sql, "owner@example.com", t)).ok).toBe(true);
    // The owner now wants to sign in.
    const owner = await startEmailCode(sql, "owner@example.com", t + 60_000);
    expect(owner.ok, "the owner is refused for the rest of the hour; a stranger can repeat it every hour, forever").toBe(true);
  });

  it("3. wrong guesses at an address's code are capped across codes (not 5 per code, 25 an hour, every hour)", async () => {
    const { sql } = await setUp();
    let t = 1_000_000;
    let guesses = 0;
    for (let hour = 0; hour < 24; hour++) {
      for (let send = 0; send < 5; send++, t += 31_000) {
        if (!(await startEmailCode(sql, "target@example.com", t)).ok) continue;
        for (let i = 0; i < 5; i++) {
          // (A guess never right: the hash is of "target@example.com:<code>", and "x" is no code.)
          await verifyEmailCode(sql, "target@example.com", "x", t + 1 + i);
          const row = await sql.first<{ attempts: number }>("SELECT attempts FROM email_codes WHERE email = ?", "target@example.com");
          if (row && row.attempts <= 5) guesses++;
        }
      }
      t += 3_600_000;
      await purgeEmailCodes(sql, t);
    }
    // 600 counted guesses a day against one address, with no lock and no alert: about a 1 in 1,700 chance a day, per address.
    expect(guesses, "guesses accepted against one address in a day").toBeLessThanOrEqual(50);
  });

  it("4. one caller can't have codes emailed to hundreds of different addresses", async () => {
    const s = await setUp();
    for (let i = 0; i < 300; i++) await s.call("/api/auth/email/start", { method: "POST", body: { email: `stranger${i}@example.com` } });
    // (The Worker's only other guard is limits.ts perIp: 10,000 a minute, counted per isolate.)
    expect(s.sent.length, "emails sent from one caller in one burst").toBeLessThanOrEqual(20);
  });

  it("5. an expired session's row goes (the privacy page: a sign-in is kept for a year)", async () => {
    const { sql, db } = await setUp();
    const dead = await sha256("some-old-token");
    await sql.run("INSERT INTO users (id, name, created_at, last_seen) VALUES ('u1', 'Player', 1, 1)");
    await sql.run("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, 'u1', 1, 2)", dead);
    // Everything the Worker's schedule runs that could remove it (index.ts scheduled): there is no session purge to call.
    await purgeEmailCodes(sql, Date.now());
    expect(await userFromToken(sql, "some-old-token", Date.now())).toBeNull();
    const rows = db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE expires_at < ?").get(Date.now()) as { n: number };
    expect(rows.n, "expired session rows still stored").toBe(0);
  });

  it("6. a malformed cookie is ignored, not a thrown error (a 500 on every route, each logged as a server error)", () => {
    const bad = new Request(`${origin}/api/status`, { headers: { cookie: "hc_session=%E0%A4%A" } });
    expect(() => readCookie(bad, "hc_session")).not.toThrow();
  });

  it("7. requests without a cookie don't each leave an account behind for good", async () => {
    const s = await setUp();
    for (let i = 0; i < 200; i++) await s.call("/api/me");
    const n = (s.db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number }).n;
    expect(n, "accounts made by 200 cookieless GETs (never purged: no job deletes an idle guest)").toBeLessThanOrEqual(20);
  });
});
