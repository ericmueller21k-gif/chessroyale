import { describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { CODE_LINES, codeHash, createGuest, createSession, ensureSchema, googleVouches, purgeEmailCodes, purgeSessions, recordResult, sha256, startEmailCode, userFromToken, verifyEmailCode } from "../src/accounts.ts";
import { purgeIdleGuests } from "../src/account-data.ts";
import { cachedUserId } from "../src/presence.ts";
import { ADMIN, CAPACITY, SERVER_LINES } from "@chessroyale/core";
import { STALE_ADMIN, adminPage } from "../src/admin.ts";
import { handlePaymentsAdmin } from "../src/payments-admin.ts";
import { GOOGLE_ADDED, SENDS_FROM_HERE, TURNSTILE_LINE, handleAccountApi, longCodeRefused, readCookie } from "../src/api.ts";
import { opsStats } from "../src/ops.ts";
import { GUEST, LONG_ALPHABET, SIGN_IN, pausedLine } from "@chessroyale/core";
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
  const sent: { to: string; code: string; subject?: string }[] = [];
  /** Google's token endpoint, as the test sets it: the account it answers with (`hd`: its Workspace domain; `verified`: email_verified). */
  const google = { sub: "g-1", email: null as string | null, hd: undefined as string | undefined, verified: true as unknown };
  /** Every URL the route fetched (Resend's, Turnstile's, Google's). */
  const fetched: string[] = [];
  /** Turnstile's siteverify, as the test sets it: which tokens pass. */
  const turnstile = { pass: new Set<string>(), asked: [] as string[] };
  const fetcher = (async (url: string, init: RequestInit) => {
    fetched.push(url);
    if (url.includes("oauth2.googleapis.com")) {
      const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
      return new Response(JSON.stringify({ id_token: `${part({})}.${part({ sub: google.sub, email: google.email, email_verified: google.verified, ...(google.hd ? { hd: google.hd } : {}), aud: "cid" })}.sig` }));
    }
    if (url.includes("turnstile")) {
      const t = JSON.parse(String(init.body)) as { secret: string; response: string };
      turnstile.asked.push(t.response);
      // (Its `hostname`: where the token was solved; a token the test marks "elsewhere:" was solved on another site.)
      return new Response(JSON.stringify({ success: t.secret === "ts-secret" && turnstile.pass.has(t.response), hostname: t.response.startsWith("elsewhere:") ? "evil.example" : "hunchess.com" }));
    }
    const b = JSON.parse(String(init.body)) as { to: string[]; subject: string };
    // (As the email shows it: a long code with its dash, as an owner would paste it.)
    const code = /^(\S+) is your/.exec(b.subject)?.[1];
    sent.push(code ? { to: b.to[0]!, code } : { to: b.to[0]!, code: "", subject: b.subject });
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
  return { db, sql, env, sent, call, turnstile, fetched, google };
}

const sessionOf = (res: Response) => /hc_session=([^;]+)/.exec(res.headers.getSetCookie().find((c) => c.startsWith("hc_session=")) ?? "")?.[1] ?? null;

/** Signs `email` up on the browser holding `session` (the age answer, a code, the check): the check's answer. */
async function signUp(s: Awaited<ReturnType<typeof setUp>>, session: string, email: string) {
  const jar = `hc_session=${session}`;
  expect((await s.call("/api/auth/email/start", { method: "POST", cookie: jar, body: { email } })).status).toBe(200);
  const done = await s.call("/api/auth/email/verify", { method: "POST", cookie: jar, body: { email, code: s.sent.at(-1)!.code } });
  expect(done.status).toBe(200);
  return done;
}

describe("issue 1: a new session at every sign-in, and Sign out everywhere", () => {
  it("probe 1: signing up gives the browser a new session; a guest token copied earlier is dead", async () => {
    const s = await setUp();
    // Someone opens the site on a shared computer: a guest session. They copy the cookie's value and walk away. (Since Dec 14 a guest has
    // no session where sign-in is set up: this is one from before, or made where sign-in wasn't set up.)
    const copied = (await createGuest(s.sql, Date.now())).token;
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
    // (Since Dec 14, where sign-in is set up, that guest has no session: nothing is made for it.)
    expect(sessionOf(out)).toBeNull();
    expect(await userFromToken(s.sql, here, Date.now())).toBeNull();
    expect(await userFromToken(s.sql, other, Date.now())).toBeNull();
    expect((s.db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?").get(me.id) as { n: number }).n).toBe(0);
    // A guest's "everywhere" (a guest session from before Dec 14) is its own session only: no other guest's or account's goes.
    const guest = (await createGuest(s.sql, Date.now())).token;
    const bystander = (await createGuest(s.sql, Date.now())).token;
    expect((await s.call("/api/auth/logout/everywhere", { method: "POST", cookie: `hc_session=${guest}` })).status).toBe(200);
    expect(await userFromToken(s.sql, guest, Date.now())).toBeNull();
    expect(await userFromToken(s.sql, bystander, Date.now())).not.toBeNull();
  });
});

it("a request about the account is for the account the page shows: another's id is refused with nothing done; none is a page from before (Dec 30)", async () => {
  const s = await setUp({ PASSWORD_KEY: "k".repeat(40) });
  const count = (id: string) => (s.db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?").get(id) as { n: number }).n;
  const account = (id: string) => ({ ...(s.db.prepare("SELECT email, pass_at FROM users WHERE id = ?").get(id) as object) });
  let n = 0;
  // [the route, its body, the answer with the right id, with none]
  for (const [path, body, right, old] of [
    ["/api/auth/logout", {}, 200, 200],
    ["/api/auth/logout/everywhere", {}, 200, 200],
    ["/api/me/delete", { confirm: "delete" }, 200, 409],
    ["/api/me/password", { password: "nine quiet harbors" }, 200, 409],
    // (These accounts have an email already: past the check, that's what they're told.)
    ["/api/me/email", { email: "new@example.com", code: "000000" }, 409, 409],
    ["/api/me/data", null, 200, 200],
  ] as const) {
    const signedIn = async () => {
      const token = sessionOf(await signUp(s, sessionOf(await s.call("/api/me"))!, `shown${n++}@example.com`))!;
      const { id } = (await userFromToken(s.sql, token, Date.now()))!;
      const name = await s.call("/api/me/name", { method: "POST", cookie: `hc_session=${token}`, body: { name: `Shown${n}` } });
      expect(name.status).toBe(200);
      return { token, id };
    };
    const [me, bo, third] = [await signedIn(), await signedIn(), await signedIn()];
    const ask = async (who: { token: string }, more: { user?: string }) => {
      const cookie = `hc_session=${who.token}`;
      const r = await (body ? s.call(path, { method: "POST", cookie, body: { ...body, ...more } }) : s.call(`${path}${more.user ? `?user=${more.user}` : ""}`, { cookie }));
      return { status: r.status, message: ((await r.json()) as { message?: string }).message };
    };
    const before = [account(me.id), account(bo.id)];
    expect(await ask(me, { user: bo.id }), path).toEqual({ status: 409, message: SERVER_LINES.otherAccount });
    expect([count(me.id), count(bo.id), account(me.id), account(bo.id)], path).toEqual([1, 1, ...before]);
    expect((await userFromToken(s.sql, me.token, Date.now()))?.id, path).toBe(me.id);
    const mine = await ask(me, { user: me.id });
    expect([mine.status, mine.message === SERVER_LINES.otherAccount], path).toEqual([right, false]);
    expect([count(me.id), count(bo.id)], path).toEqual([/logout|delete/.test(path) ? 0 : 1, 1]);
    const was = account(third.id);
    const none = await ask(third, {});
    expect(none.status, path).toBe(old);
    if (old === 409) expect([none.message, count(third.id), account(third.id)], path).toEqual([SERVER_LINES.oldPage, 1, was]);
    else expect(count(third.id), path).toBe(/logout/.test(path) ? 0 : 1);
  }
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
    expect(owner).toEqual({ ok: true, code: null, again: true, long: false });
    // That code works for the owner even 50 minutes into the hour (past its own 10 minutes: the hour's last send keeps it).
    expect(await verifyEmailCode(sql, "owner@example.com", codes[0]!, 1_000_000 + 50 * 60_000, "k")).toBe(true);
  });

  it("probe 3: wrong 6-digit codes are capped per address per day, across codes; then every code is long, and the address stays open", async () => {
    // (Since the review of #1193, M1: past the cap the address no longer waits out its day, which let a stranger lock its owner out with
    // 12 requests. Its codes are long instead: docs/decisions/2026-12-03-long-codes.md.)
    const { sql } = await setUp();
    let t = 1_000_000;
    let guesses = 0;
    const codes: string[] = [];
    // (23 hours of it: the run takes a little longer than its hours, and a day after the first wrong code the count starts again.)
    for (let hour = 0; hour < 23; hour++) {
      for (let send = 0; send < 5; send++, t += 31_000) {
        const s = await startEmailCode(sql, "target@example.com", t, "k");
        if (s.ok && s.code) codes.push(s.code);
        for (let i = 0; i < 5; i++) {
          // (A guess checked against a 6-digit code: the row holds a live one.)
          const row = await sql.first<{ live: number }>(
            "SELECT code_seed IS NOT NULL AND expires_at >= ? AND COALESCE(code_long, 0) = 0 AS live FROM email_codes WHERE email = ?",
            t + 1 + i,
            "target@example.com",
          );
          if (row?.live === 1) guesses++;
          await verifyEmailCode(sql, "target@example.com", "123456", t + 1 + i, "k");
        }
      }
      t += 3_600_000;
      await purgeEmailCodes(sql, t);
    }
    expect(guesses).toBe(SIGN_IN.wrongPerDay);
    // Every code after the cap is long (SIGN_IN.longLength of the 32 letters), and the address is open.
    const later = codes.slice(codes.findIndex((c) => c.length > 6));
    expect(later.length).toBeGreaterThan(20);
    for (const c of later) expect(c).toMatch(new RegExp(`^[${LONG_ALPHABET}]{${SIGN_IN.longLength}}$`));
    const open = await startEmailCode(sql, "target@example.com", t, "k");
    expect(open.ok && open.long).toBe(true);
    // A day after its first wrong code, the count starts again: codes are 6 digits once the long one is done.
    const next = await startEmailCode(sql, "target@example.com", 1_000_000 + 86_400_000 + 2 * 3_600_000, "k");
    expect(next.ok && next.code).toMatch(/^\d{6}$/);
  });

  it("review of #1193, M1: a stranger's 12 requests can't lock the owner out; the owner gets a long code (sent whatever the hour's count) and it works, pasted", async () => {
    const s = await setUp();
    // The owner has an account by email.
    await signUp(s, sessionOf(await s.call("/api/me"))!, "owner@example.com");
    await s.db.prepare("DELETE FROM email_codes").run();
    s.sent.length = 0;
    // A stranger, no cookie, from one address: 2 code requests and 10 wrong codes (well under every limit).
    let requests = 0;
    for (let round = 0; round < 2; round++) {
      if (round) await s.db.prepare("UPDATE email_codes SET sent_at = sent_at - 31000").run(); // (31 s later)
      requests++;
      await s.call("/api/auth/email/start", { method: "POST", ip: "203.0.113.9", body: { email: "owner@example.com" } });
      for (let i = 0; i < SIGN_IN.wrongPerDay / 2; i++, requests++) {
        const wrong = await s.call("/api/auth/email/verify", { method: "POST", ip: "203.0.113.9", body: { email: "owner@example.com", code: "000000" } });
        expect(wrong.status).toBe(400);
      }
    }
    expect(requests).toBe(12);
    // The owner, minutes later, types the newest email's 6-digit code: the day's last wrong code ended it, and the line says so.
    await s.db.prepare("UPDATE email_codes SET sent_at = sent_at - 120000").run();
    const typed = await s.call("/api/auth/email/verify", { method: "POST", ip: "198.51.100.7", body: { email: "owner@example.com", code: s.sent.at(-1)!.code } });
    expect([typed.status, ((await typed.json()) as { message: string }).message]).toEqual([400, CODE_LINES.wrongDay]);
    // Asked again, with the hour's sends used up as well (a stranger who asked 3 more times): a long code is emailed.
    await s.db.prepare("UPDATE email_codes SET sends_this_hour = ?").run(SIGN_IN.sendsPerHour);
    const start = await s.call("/api/auth/email/start", { method: "POST", ip: "198.51.100.7", body: { email: "owner@example.com" } });
    expect([start.status, await start.json()]).toEqual([200, { ok: true, long: true }]);
    const long = s.sent.at(-1)!.code;
    expect(long).toMatch(new RegExp(`^[${LONG_ALPHABET}]{5}-[${LONG_ALPHABET}]{5}$`));
    // The stranger keeps guessing: nothing ends the long code, and nothing more is sent this hour (the owner holds the code).
    for (let i = 0; i < 50; i++) {
      await s.call("/api/auth/email/verify", { method: "POST", ip: "203.0.113.9", body: { email: "owner@example.com", code: i % 2 ? "000000" : "ABCDE-FGHJK" } });
    }
    await s.db.prepare("UPDATE email_codes SET sent_at = sent_at - 31000").run();
    const asked = await s.call("/api/auth/email/start", { method: "POST", ip: "203.0.113.9", body: { email: "owner@example.com" } });
    expect(await asked.json()).toEqual({ ok: true, sent: false, message: CODE_LINES.keep, long: true });
    expect(s.sent.filter((m) => m.code === long)).toHaveLength(1);
    // The owner pastes it (in small letters, with spaces round it): signed in.
    const check = await s.call("/api/auth/email/verify", { method: "POST", ip: "198.51.100.7", body: { email: "owner@example.com", code: ` ${long.toLowerCase()} ` } });
    expect(check.status).toBe(200);
    expect((await userFromToken(s.sql, sessionOf(check), Date.now()))?.email).toBe("owner@example.com");
  });

  it("review of #1193, S2: a stranger's wrong codes never end the owner's live code early (a 6-digit one lasts until the day's last; a long one, always)", async () => {
    const { sql, db } = await setUp();
    const t = 1_000_000;
    const owner = await startEmailCode(sql, "o@example.com", t, "k");
    const code = (owner.ok && owner.code) || "";
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < SIGN_IN.wrongPerDay - 1; i++) expect(await verifyEmailCode(sql, "o@example.com", wrong, t + 1 + i, "k")).toBe(false);
    expect(await verifyEmailCode(sql, "o@example.com", code, t + 60_000, "k"), "the owner's own emailed code, after 9 wrong").toBe(true);
    // The day's last wrong code ends a 6-digit code (it can't take more guesses); the next is long, and no number of wrong codes ends it.
    const again = await startEmailCode(sql, "o@example.com", t + 120_000, "k");
    expect(again.ok && again.long).toBe(false);
    await verifyEmailCode(sql, "o@example.com", wrong, t + 120_001, "k");
    expect(await verifyEmailCode(sql, "o@example.com", (again.ok && again.code) || "", t + 120_002, "k")).toBe(false);
    const long = await startEmailCode(sql, "o@example.com", t + 180_000, "k");
    expect(long.ok && long.long).toBe(true);
    const before = db.prepare("SELECT * FROM email_codes").all();
    for (let i = 0; i < 200; i++) expect(await verifyEmailCode(sql, "o@example.com", i % 2 ? wrong : "ABCDEFGHJK", t + 180_001 + i, "k")).toBe(false);
    expect(db.prepare("SELECT * FROM email_codes").all(), "a wrong code against a long one writes nothing").toEqual(before);
    expect(await verifyEmailCode(sql, "o@example.com", (long.ok && long.code) || "", t + 240_000, "k")).toBe(true);
  });

  it("the delta review of #1193, S1: once the live code is long, a refused check says so (the app's field switches); the refusal is counted for ops", async () => {
    const s = await setUp();
    await signUp(s, sessionOf(await s.call("/api/me"))!, "owner@example.com");
    await s.db.prepare("DELETE FROM email_codes").run();
    // The owner's 6-digit field is open. A wrong code then is only wrong: no `long`.
    expect(await (await s.call("/api/auth/email/start", { method: "POST", body: { email: "owner@example.com" } })).json()).toEqual({ ok: true });
    const six = s.sent.at(-1)!.code;
    const plain = await s.call("/api/auth/email/verify", { method: "POST", body: { email: "owner@example.com", code: six === "000000" ? "111111" : "000000" } });
    expect(await plain.json()).toEqual({ message: "That code didn't work. Check it, or send a new one." });
    // A stranger spends the day's wrong codes and asks again: a long code goes to the owner's inbox.
    for (let i = 1; i < SIGN_IN.wrongPerDay; i++) await s.call("/api/auth/email/verify", { method: "POST", ip: "203.0.113.9", body: { email: "owner@example.com", code: "000000" } });
    await s.db.prepare("UPDATE email_codes SET sent_at = sent_at - 31000").run();
    await s.call("/api/auth/email/start", { method: "POST", ip: "203.0.113.9", body: { email: "owner@example.com" } });
    const long = s.sent.at(-1)!.code;
    expect(long).toMatch(new RegExp(`^[${LONG_ALPHABET}]{5}-[${LONG_ALPHABET}]{5}$`));
    // The owner types the older email's 6-digit code: refused, with `long`, and the refusal counted.
    const counted = opsStats().calls["signin.longWrong"] ?? 0;
    const typed = await s.call("/api/auth/email/verify", { method: "POST", body: { email: "owner@example.com", code: six } });
    expect([typed.status, await typed.json()]).toEqual([400, { message: "That code didn't work. Check it, or send a new one.", long: true }]);
    expect(opsStats().calls["signin.longWrong"]).toBe(counted + 1);
    // The newest email's code, pasted: signed in.
    expect((await s.call("/api/auth/email/verify", { method: "POST", body: { email: "owner@example.com", code: long } })).status).toBe(200);
  });

  it("the delta review's N2: refused long-code checks are logged on the first and every 1,000th (per instance), never with an address", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    let n = 0;
    for (let i = 0; i < 2001; i++) n = longCodeRefused();
    const lines = log.mock.calls.map((c) => String(c[0])).filter((l) => l.includes("signin-long-wrong"));
    log.mockRestore();
    // (Earlier tests in this file count too: the lines fall on the instance's 1st, 1,001st, 2,001st, ...)
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(lines.length).toBeLessThanOrEqual(3);
    for (const l of lines) expect(Object.keys(JSON.parse(l) as object)).toEqual(["ops", "n"]);
    expect(n).toBeGreaterThanOrEqual(2001);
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
    const jar = `hc_session=${sessionOf(await s.call("/api/me"))}`;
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
    // A token solved on another site with our key (siteverify's hostname isn't ours): refused (the review of #1193, N3).
    on.turnstile.pass.add("elsewhere:token");
    expect((await on.call("/api/auth/email/start", { method: "POST", body: { email: "fay@example.com", turnstile: "elsewhere:token" } })).status).toBe(403);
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
    // (Unlike the probe: what the audit found missing was the erase, so this checks that every guest account goes once it's idle. Since
    // Dec 14 a visit makes none where sign-in is set up (guest-limits.test.ts); these are the guests from before, or made where it isn't.)
    const s = await setUp();
    for (let i = 0; i < 200; i++) await createGuest(s.sql, Date.now());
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

describe("issue 4, the review of #1193's N6", () => {
  const DAY = 86_400_000;
  it("a guest whose erase keeps failing is tried again a day later, behind the rest, so it never holds up the purge", async () => {
    const s = await setUp();
    const a = await createGuest(s.sql, 1);
    await createGuest(s.sql, 2);
    const later = (GUEST.idleDays + 2) * DAY;
    const failing = { ...s.sql, batch: async (st: Parameters<typeof s.sql.batch>[0]) => (st.some((x) => x.params.includes(a.user.id)) ? Promise.reject(new Error("D1 said no")) : s.sql.batch(st)) };
    const failed: unknown[] = [];
    expect(await purgeIdleGuests(failing, later, (e) => failed.push(e))).toEqual({ erased: 1, kept: 1 });
    expect(failed).toHaveLength(1);
    // The next run, 15 minutes later, leaves it be; a day later it's tried again.
    expect(await purgeIdleGuests(failing, later + 15 * 60_000, (e) => failed.push(e))).toEqual({ erased: 0, kept: 0 });
    expect(await purgeIdleGuests(failing, later + DAY + 1, (e) => failed.push(e))).toEqual({ erased: 0, kept: 1 });
    expect(failed).toHaveLength(2);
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
    ["POST", "/api/auth/signup"],
    ["POST", "/api/auth/password"],
    ["POST", "/api/auth/claim"],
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
    ["POST", "/api/admin/residents/roster"],
    ["POST", "/api/admin/friend-bots"],
    ["POST", "/api/admin/test-ladder"],
    ["POST", "/api/admin/test-ladder/reset"],
    ["POST", "/api/admin/santa-unlock"],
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

describe("the review of #1193 (Dec 3)", () => {
  it("S1: signing up never lets a copied guest token read as the account, not even between the email's attach and the session's end", async () => {
    const s = await setUp();
    const copied = sessionOf(await s.call("/api/me"))!;
    const jar = `hc_session=${copied}`;
    await s.call("/api/auth/email/start", { method: "POST", cookie: jar, body: { email: "victim@example.com" } });
    // Watch D1: after every write the sign-up makes, once the guest's row has the email, what does the copied token read as?
    let seenAs: string | null | undefined;
    const look = async () => {
      if (seenAs === undefined && s.db.prepare("SELECT id FROM users WHERE email = 'victim@example.com'").get()) {
        seenAs = (await userFromToken(s.sql, copied, Date.now()))?.email ?? null;
      }
    };
    type St = { bind: (...p: unknown[]) => St; run: () => Promise<unknown>; first: () => Promise<unknown> };
    const d1 = s.env.DB as unknown as { prepare: (q: string) => St; batch: (st: unknown[]) => Promise<unknown> };
    const [prepare, batch] = [d1.prepare, d1.batch];
    const watched = (st: St): St => ({
      ...st,
      bind: (...p) => watched(st.bind(...p)),
      run: async () => {
        const r = await st.run();
        await look();
        return r;
      },
      first: async () => {
        const r = await st.first();
        await look();
        return r;
      },
    });
    d1.prepare = (q) => watched(prepare(q));
    d1.batch = async (st) => {
      const r = await batch(st);
      await look();
      return r;
    };
    const done = await s.call("/api/auth/email/verify", { method: "POST", cookie: jar, body: { email: "victim@example.com", code: s.sent.at(-1)!.code } });
    expect(done.status).toBe(200);
    expect(seenAs, "the copied guest token, the moment the guest's row became the account").toBeNull();
  });

  it("S2: Delete account ends the account's cached sessions on this instance at once, as Sign out everywhere does", async () => {
    const s = await setUp();
    const here = sessionOf(await signUp(s, sessionOf(await s.call("/api/me"))!, "hal@example.com"))!;
    const me = (await userFromToken(s.sql, here, Date.now()))!;
    const other = await createSession(s.sql, me.id, Date.now());
    expect(await cachedUserId(s.sql, other, Date.now())).toBe(me.id);
    expect((await s.call("/api/me/delete", { method: "POST", cookie: `hc_session=${here}`, body: { confirm: "delete", user: me.id } })).status).toBe(200);
    expect(await cachedUserId(s.sql, other, Date.now())).toBeNull();
  });

  it("S3: a Google account added to an account that signs in by email emails its owner; a sign-in with it later doesn't", async () => {
    const s = await setUp({ GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret" });
    const here = sessionOf(await signUp(s, sessionOf(await s.call("/api/me"))!, "ivy@example.com"))!;
    s.sent.length = 0;
    s.google.sub = "g-ivy";
    const added = await s.call("/api/auth/google/callback?state=st&code=c", { cookie: `hc_session=${here}; hc_oauth=st; hc_next=/settings` });
    expect([added.status, added.headers.get("location")]).toEqual([302, `${origin}/settings?signin=google`]);
    expect(s.sent).toEqual([{ to: "ivy@example.com", code: "", subject: GOOGLE_ADDED.subject }]);
    // The same Google account signing in on another browser: the account's own way in by now, so no email.
    const guest = sessionOf(await s.call("/api/me"))!;
    const again = await s.call("/api/auth/google/callback?state=st&code=c", { cookie: `hc_session=${guest}; hc_oauth=st; hc_next=/settings` });
    expect((await userFromToken(s.sql, sessionOf(again), Date.now()))?.email).toBe("ivy@example.com");
    expect(s.sent).toHaveLength(1);
  });

  it("a Google account linked to an email account by its verified address (the outside audit of Dec 4, finding 4), from a guest's browser: the same account, and its owner is emailed", async () => {
    const s = await setUp({ GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret" });
    const ivy = (await userFromToken(s.sql, sessionOf(await signUp(s, sessionOf(await s.call("/api/me"))!, "ivy@example.com"))!, Date.now()))!;
    s.sent.length = 0;
    // (A Workspace account of example.com, so Google is the address's authority: the review of #1244, R2.)
    Object.assign(s.google, { sub: "g-ivy", email: "ivy@example.com", hd: "example.com" });
    const guest = sessionOf(await s.call("/api/me"))!;
    const linked = await s.call("/api/auth/google/callback?state=st&code=c", { cookie: `hc_session=${guest}; hc_oauth=st; hc_next=/settings` });
    expect((await userFromToken(s.sql, sessionOf(linked), Date.now()))?.id).toBe(ivy.id);
    expect(s.sent).toEqual([{ to: "ivy@example.com", code: "", subject: GOOGLE_ADDED.subject }]);
  });

  it("the review of #1244, R2: a Google account links by its address only where Google is the address's authority (Gmail, or its Workspace domain); one made with an outside address is its own account", async () => {
    const s = await setUp({ GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret" });
    // Jo's school address went to a new person, who signed up by email code; the old holder's Google account is still verified for it.
    const jo = (await userFromToken(s.sql, sessionOf(await signUp(s, sessionOf(await s.call("/api/me"))!, "jo@uni.edu"))!, Date.now()))!;
    s.sent.length = 0;
    Object.assign(s.google, { sub: "g-old-jo", email: "jo@uni.edu" });
    const old = await s.call("/api/auth/google/callback?state=st&code=c", { cookie: `hc_session=${sessionOf(await s.call("/api/me"))!}; hc_oauth=st; hc_next=/` });
    const oldUser = (await userFromToken(s.sql, sessionOf(old), Date.now()))!;
    expect(oldUser.id).not.toBe(jo.id);
    expect([oldUser.google_sub, oldUser.email]).toEqual(["g-old-jo", null]);
    expect((await s.sql.first<{ google_sub: string | null }>("SELECT google_sub FROM users WHERE id = ?", jo.id))!.google_sub).toBeNull();
    expect(s.sent).toEqual([]);
    // Another Workspace's `hd` doesn't vouch for it either; the school's own does.
    Object.assign(s.google, { sub: "g-jo", email: "jo@uni.edu", hd: "other.edu" });
    const other = await s.call("/api/auth/google/callback?state=st&code=c", { cookie: `hc_session=${sessionOf(await s.call("/api/me"))!}; hc_oauth=st; hc_next=/` });
    expect((await userFromToken(s.sql, sessionOf(other), Date.now()))!.id).not.toBe(jo.id);
    Object.assign(s.google, { sub: "g-jo-2", email: "jo@uni.edu", hd: "UNI.edu" });
    const school = await s.call("/api/auth/google/callback?state=st&code=c", { cookie: `hc_session=${sessionOf(await s.call("/api/me"))!}; hc_oauth=st; hc_next=/` });
    expect((await userFromToken(s.sql, sessionOf(school), Date.now()))!.id).toBe(jo.id);
    // A Gmail address (and Google's other spelling of it) needs no `hd`.
    expect([googleVouches("Kim@Gmail.com", undefined), googleVouches("kim@googlemail.com", undefined), googleVouches("kim@gmail.com.evil.test", undefined)]).toEqual([true, true, false]);
    expect([googleVouches("jo@mail.uni.edu", "uni.edu"), googleVouches("jo@uni.edu", ""), googleVouches(null, "uni.edu")]).toEqual([false, false, false]);
  });

  it("the review of #1244, R3: Google's address counts as verified only for a real true, never a string", async () => {
    const s = await setUp({ GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret" });
    const kim = (await userFromToken(s.sql, sessionOf(await signUp(s, sessionOf(await s.call("/api/me"))!, "kim@gmail.com"))!, Date.now()))!;
    for (const [sub, verified] of [["g-kim-1", "false"], ["g-kim-2", "true"], ["g-kim-3", 1]] as const) {
      Object.assign(s.google, { sub, email: "kim@gmail.com", verified });
      const res = await s.call("/api/auth/google/callback?state=st&code=c", { cookie: `hc_session=${sessionOf(await s.call("/api/me"))!}; hc_oauth=st; hc_next=/` });
      expect((await userFromToken(s.sql, sessionOf(res), Date.now()))!.id).not.toBe(kim.id);
    }
    expect((await s.sql.first<{ google_sub: string | null }>("SELECT google_sub FROM users WHERE id = ?", kim.id))!.google_sub).toBeNull();
  });

  it("S3, the delta review's N1: an email account's browser switching to another account's Google sign-in emails no one", async () => {
    const s = await setUp({ GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret" });
    // Another account already signs in with Google g-2.
    s.google.sub = "g-2";
    const first = sessionOf(await s.call("/api/me"))!;
    await s.call("/api/auth/google/callback?state=st&code=c", { cookie: `hc_session=${first}; hc_oauth=st; hc_next=/` });
    // An email account's browser signs in with g-2: it lands on that account, and nothing was added to the email account.
    const ivy = sessionOf(await signUp(s, sessionOf(await s.call("/api/me"))!, "ivy@example.com"))!;
    s.sent.length = 0;
    const res = await s.call("/api/auth/google/callback?state=st&code=c", { cookie: `hc_session=${ivy}; hc_oauth=st; hc_next=/` });
    expect(res.status).toBe(302);
    expect((await userFromToken(s.sql, sessionOf(res), Date.now()))?.google_sub).toBe("g-2");
    expect(s.sent).toEqual([]);
  });

  it("S2: PAUSE_SIGNIN rests Google's callback too: nothing is asked of Google and no session is made", async () => {
    const s = await setUp({ PAUSE_SIGNIN: "1", GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret" });
    const guest = sessionOf(await s.call("/api/me"))!;
    const back = await s.call("/api/auth/google/callback?state=st&code=c", { cookie: `hc_session=${guest}; hc_oauth=st; hc_next=/settings` });
    expect([back.status, back.headers.get("location")]).toEqual([302, `${origin}/settings?signin=paused`]);
    expect(s.fetched.filter((u) => u.includes("google"))).toEqual([]);
    expect(sessionOf(back)).toBeNull();
  });
});

describe("every admin page and admin API refuses an admin's session older than ADMIN.sessionHours (the review of #1193, M2)", () => {
  // [method, path, how an admin's stale session is refused]: "page", the "Sign in again" page; "json", 401 with STALE_ADMIN; "none", as
  // anyone else's (404: the routes a script or the e2e also call, test-accounts.ts and the like).
  const ROUTES: [string, string, "page" | "json" | "none"][] = [
    ["GET", "/admin/fairplay", "page"],
    ["GET", "/admin/fairplay/find?q=someone", "page"],
    ["POST", "/admin/fairplay/case/someone", "json"],
    ["GET", "/api/admin/fairplay/cases", "json"],
    ["GET", "/admin/payments", "page"],
    ["GET", "/admin/payments/account/boss", "page"],
    ["POST", "/admin/payments/account/someone", "json"],
    ["GET", "/admin/ops", "page"],
    ["GET", "/api/admin/health", "json"],
    ["POST", "/api/admin/ledger/backfill", "json"],
    ["POST", "/api/admin/payments/refund", "json"],
    ["GET", "/admin/events", "page"],
    ["POST", "/admin/events/wc-2026-12-05/cancel", "json"],
    ["GET", "/admin/needs", "page"],
    ["POST", "/admin/needs/message/1", "json"],
    ["GET", "/admin/testers", "page"],
    ["POST", "/admin/testers/add", "json"],
    ["POST", "/admin/testers/remove", "json"],
    ["GET", "/api/admin/test-accounts", "none"],
    ["GET", "/api/admin/residents", "none"],
    ["GET", "/api/admin/residents/beat", "none"],
    ["GET", "/api/admin/residents/roster", "none"],
    ["GET", "/api/admin/residents/judge", "none"],
    ["GET", "/api/admin/residents/human", "none"],
    ["GET", "/api/admin/residents/deep", "none"],
    ["GET", "/api/admin/residents/replay", "none"],
    ["GET", "/api/admin/friend-bots", "none"],
    // (The test ladder's switch: as the admin APIs, "sign in again" (Dec 13; "none" until then, so Settings' switch greyed with no word why).
    // The two that change something, sent `{}`: a fresh admin's is answered 400 and 409.)
    ["GET", "/api/admin/test-ladder", "json"],
    ["POST", "/api/admin/test-ladder", "json"],
    ["POST", "/api/admin/test-ladder/reset", "json"],
    // (Santa unlocked for testing, Dec 21: as the test ladder's switch. Sent `{}`, a fresh admin's is answered 400.)
    ["GET", "/api/admin/santa-unlock", "json"],
    ["POST", "/api/admin/santa-unlock", "json"],
  ];
  const ctx = { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext;

  it("each one: a session from the last ADMIN.sessionHours gets in; an older one is refused", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    await sql.run("INSERT INTO users (id, name, email, created_at, last_seen) VALUES ('boss', 'Boss', 'boss@example.com', 1, 1)");
    const env = { DB: d1, ADMIN_EMAILS: "boss@example.com" };
    const fresh = await createSession(sql, "boss", Date.now());
    const old = await createSession(sql, "boss", Date.now() - (ADMIN.sessionHours * 3_600_000 + 60_000));
    const send = async (method: string, path: string, token: string) => {
      const api = path.startsWith("/api/");
      const headers = { cookie: `hc_session=${token}`, origin, "cf-connecting-ip": "10.7.0.1", "content-type": api ? "application/json" : "application/x-www-form-urlencoded" };
      const res = await worker.fetch(new Request(`${origin}${path}`, { method, headers, ...(method === "POST" ? { body: api ? "{}" : "" } : {}) }), env as never, ctx);
      return { status: res.status, text: await res.text() };
    };
    for (const [method, path, refused] of ROUTES) {
      const ok = await send(method, path, fresh);
      expect(ok.status, `${method} ${path}, a fresh admin session`).not.toBe(401);
      expect(ok.text, `${method} ${path}, a fresh admin session`).not.toContain(STALE_ADMIN);
      if (refused !== "json") expect(ok.status, `${method} ${path}, a fresh admin session`).not.toBe(404);
      const stale = await send(method, path, old);
      if (refused === "page") expect([stale.status, stale.text.includes("Sign in again")], `${method} ${path}`).toEqual([200, true]);
      if (refused === "json") expect([stale.status, JSON.parse(stale.text)], `${method} ${path}`).toEqual([401, { message: STALE_ADMIN }]);
      if (refused === "none") expect(stale.status, `${method} ${path}`).toBe(404);
    }
  });

  it("the table has every admin page the Worker serves and every /api/admin/ route in the server's code (a new one must join it)", () => {
    const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
    const pages = /\^\\\/admin\\\/\(([a-z|-]+)\)/.exec(src("index.ts"))![1]!.split("|");
    expect(pages.length).toBeGreaterThanOrEqual(4);
    const paths = ROUTES.map(([, p]) => p.split("?")[0]!);
    for (const p of pages) expect(paths.some((r) => r === `/admin/${p}`), `/admin/${p}`).toBe(true);
    const files = readdirSync(new URL("../src/", import.meta.url)).filter((f) => f.endsWith(".ts"));
    const api = new Set(files.flatMap((f) => [...src(f).matchAll(/["'`](\/api\/admin\/[a-z0-9/-]*)/g)].map((m) => m[1]!.replace(/\/$/, ""))));
    expect(api.size).toBeGreaterThanOrEqual(8);
    for (const p of api) expect(paths.some((r) => r === p || r.startsWith(`${p}/`)), p).toBe(true);
  });
});
