import { describe, expect, it } from "vitest";
import { ensureSchema, userFromToken } from "../src/accounts.ts";
import { handleAccountApi } from "../src/api.ts";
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
  const fetcher = (async (_url: string, init: RequestInit) => {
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
  return { db, sql, env, sent, call };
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
