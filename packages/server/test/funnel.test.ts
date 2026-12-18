import { describe, expect, it } from "vitest";
import { createGuest, createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { GUEST } from "@chessroyale/core";
import { handleAccountApi } from "../src/api.ts";
import { caseOf, setCase } from "../src/fairplay.ts";
import { countFunnel, frontDoorSection, funnelCounts, funnelDay } from "../src/funnel.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The front door's daily counts (Eric, Dec 3 and 14; funnel.ts): guest starts from the landing page, sign-ups, and sign-ups on a browser
 * with the guest mark (api.ts GUEST_COOKIE). Numbers per day only, in `meta`.
 */
const T0 = Date.UTC(2026, 11, 3, 12);
const DAY = 86_400_000;

async function fresh() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  return { sql, d1 };
}

/**
 * The guest mark's world: the account API over a fresh database, with email and Google sign-in set up. `call` sends a request from
 * `country` (Cloudflare's `request.cf.country`; null: none), the US unless a test says otherwise.
 */
async function markWorld() {
  const { sql, d1 } = await fresh();
  const google: { sub: string; email?: string } = { sub: "g-1" };
  const codes: string[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const claims = { sub: google.sub, aud: "cid", ...(google.email ? { email: google.email, email_verified: true } : {}) };
    if (url.includes("oauth2.googleapis.com")) return new Response(JSON.stringify({ id_token: `${part({})}.${part(claims)}.sig` }));
    codes.push(/^(\S+) is your/.exec((JSON.parse(String(init.body)) as { subject: string }).subject)?.[1] ?? "");
    return new Response("{}");
  }) as unknown as typeof fetch;
  const env = { DB: d1, RESEND_API_KEY: "re_test", GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret" };
  const call = (path: string, cookie: string, body?: unknown, country: string | null = "US") => {
    const req = new Request(`https://hunchess.com${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { origin: "https://hunchess.com", "content-type": "application/json", cookie },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (country) Object.assign(req, { cf: { country } });
    return handleAccountApi(req, env as never, fetcher) as Promise<Response>;
  };
  const mark = (res: Response) => res.headers.getSetCookie().find((c) => c.startsWith("hc_guest="));
  /** A sign-in by an emailed code; `status`, the answer it expects (200: signed in; 403: the ban answer). */
  const byEmail = async (email: string, cookie: string, status = 200, country: string | null = "US") => {
    await call("/api/auth/email/start", "hc_age=ok", { email }, country);
    const res = await call("/api/auth/email/verify", cookie, { email, code: codes.at(-1)! }, country);
    expect(res.status).toBe(status);
    return res;
  };
  /** "Continue with Google"'s callback; `signin`, where it sends the page (google: signed in; banned: the ban). */
  const byGoogle = async (sub: string, cookie: string, signin = "google") => {
    google.sub = sub;
    const res = await call("/api/auth/google/callback?state=st&code=c", `hc_oauth=st; hc_next=/; ${cookie}`);
    expect(res.headers.get("location")).toBe(`https://hunchess.com/?signin=${signin}`);
    return res;
  };
  const counts = async () => (await funnelCounts(sql, Date.now())).today;
  return { sql, google, call, mark, byEmail, byGoogle, counts };
}

describe("the front door's daily counts", () => {
  it("sign-ups after a guest trial (Dec 14): counted on the ops page beside sign-ups, and a kind it doesn't know is skipped", async () => {
    const { sql } = await fresh();
    await countFunnel(sql, "signup", T0);
    await countFunnel(sql, "signupAfterGuest", T0);
    await sql.run("INSERT INTO meta (key, value) VALUES (?, '4')", `funnel:${funnelDay(T0)}:other`);
    const c = await funnelCounts(sql, T0);
    expect(c).toEqual({ today: { guest: 0, signup: 1, signupAfterGuest: 1 }, week: { guest: 0, signup: 1, signupAfterGuest: 1 } });
    expect(frontDoorSection(c)).toContain("<td>Sign-ups</td><td>1</td><td>1</td>");
    expect(frontDoorSection(c)).toContain("<td>Sign-ups after a guest trial</td><td>1</td><td>1</td>");
  });

  it("the guest mark (Dec 14): Play as a guest leaves it, a new account made with it counts once more (email and Google), the sign-in clears it, and without it nothing more is counted", async () => {
    const { sql, call, mark, byEmail, byGoogle, counts } = await markWorld();
    // "Play as a guest" (no session: a guest where sign-in is set up; the request from the US) leaves the mark for GUEST.markDays.
    const tapped = await call("/api/auth/guest-start", "", {});
    expect(mark(tapped)).toBe(`hc_guest=1; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${GUEST.markDays * 86_400}`);
    // A new account by email with the mark: counted as a sign-up and as one after a guest trial; the answer clears the mark.
    expect(mark(await byEmail("ann@example.com", "hc_age=ok; hc_guest=1"))).toBe("hc_guest=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
    expect(await counts()).toEqual({ guest: 1, signup: 1, signupAfterGuest: 1 });
    // Without it: a sign-up only, and nothing to clear.
    expect(mark(await byEmail("bo@example.com", "hc_age=ok"))).toBeUndefined();
    expect(await counts()).toEqual({ guest: 1, signup: 2, signupAfterGuest: 1 });
    // Google, the same: with the mark, counted twice over and cleared; without it, a sign-up only.
    expect(mark(await byGoogle("g-cy", "hc_age=ok; hc_guest=1"))).toMatch(/^hc_guest=;.*Max-Age=0$/);
    expect(await counts()).toEqual({ guest: 1, signup: 3, signupAfterGuest: 2 });
    await byGoogle("g-dee", "hc_age=ok");
    expect(await counts()).toEqual({ guest: 1, signup: 4, signupAfterGuest: 2 });
    // Signing in to an account that exists, with the mark: nothing counted, and the mark cleared all the same. (Eve's account is made
    // without a count; a second code for Ann's address would wait out SIGN_IN.resendSeconds.)
    await sql.run("INSERT INTO users (id, name, email, created_at, last_seen, age_ok_at) VALUES ('eve', 'Player', 'eve@example.com', 0, 0, 0)");
    expect(mark(await byEmail("eve@example.com", "hc_guest=1"))).toMatch(/^hc_guest=;.*Max-Age=0$/);
    expect(mark(await byGoogle("g-cy", "hc_guest=1"))).toMatch(/^hc_guest=;.*Max-Age=0$/);
    expect(await counts()).toEqual({ guest: 1, signup: 4, signupAfterGuest: 2 });
    // A signed-in account's tap counts nothing and leaves no mark.
    const ann = await signInWithIdentity(sql, null, "email", "ann@example.com", {}, Date.now());
    expect(mark(await call("/api/auth/guest-start", `hc_session=${await createSession(sql, ann.id, Date.now())}`, {}))).toBeUndefined();
    expect((await counts()).guest).toBe(1);
  });

  it("the guest mark's countries (the review of #1422, M1): never set in the EU, the EEA, the UK or Switzerland, nor where the country is unknown (the safe side); a mark brought there isn't counted, and goes", async () => {
    const { call, mark, byEmail, counts } = await markWorld();
    // The places themselves: the EU's 27, the rest of the EEA, the UK, Switzerland and the unknown codes (Cloudflare's "XX", Tor's "T1").
    const eu = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"];
    expect(eu).toHaveLength(27);
    // (Each by name, so dropping one fails: the EU's outermost regions and Åland, France's overseas collectivities, the EEA, the UK with
    // Gibraltar and the Crown Dependencies, Switzerland, and the unknown codes.)
    const rest = ["GF", "GP", "MQ", "RE", "YT", "MF", "AX", "BL", "PM", "NC", "PF", "WF", "TF", "IS", "LI", "NO", "GB", "GI", "GG", "JE", "IM", "CH", "XX", "T1"];
    for (const c of [...eu, ...rest]) expect(GUEST.markNotIn).toContain(c);
    expect(GUEST.markNotIn).toHaveLength(eu.length + rest.length);
    // Elsewhere, the mark: the US and Canada, say.
    for (const c of ["US", "CA"]) expect(mark(await call("/api/auth/guest-start", "", {}, c))).toMatch(/^hc_guest=1;/);
    // Every place on the list, and no country at all: no mark. The tap is counted all the same (a number, nothing on the device).
    const none = [...GUEST.markNotIn, null];
    for (const c of none) expect(mark(await call("/api/auth/guest-start", "", {}, c))).toBeUndefined();
    expect((await counts()).guest).toBe(2 + none.length);
    // A mark set elsewhere and brought to Germany: the new account is a sign-up only (the mark isn't read there), and the mark goes.
    expect(mark(await byEmail("gus@example.com", "hc_age=ok; hc_guest=1", 200, "DE"))).toMatch(/^hc_guest=;.*Max-Age=0$/);
    expect(await counts()).toMatchObject({ signup: 1, signupAfterGuest: 0 });
  });

  it("ban evasion with the guest mark (the review of #1422, L1): the account it makes is banned, and isn't counted as a sign-up after a guest trial (email and Google)", async () => {
    const { sql, google, byEmail, byGoogle, counts } = await markWorld();
    // Two banned accounts; a browser with the guest mark (in the US) signs up with each one's address in a new form.
    for (const email of ["a.b@gmail.com", "cleo@gmail.com"]) {
      const banned = await signInWithIdentity(sql, null, "email", email, {}, Date.now());
      await setCase(sql, banned.id, "banned", "admin:test", "engine moves", Date.now());
    }
    await byEmail("a.b+2@gmail.com", "hc_age=ok; hc_guest=1", 403);
    google.email = "c.l.e.o@gmail.com";
    await byGoogle("g-new-cleo", "hc_age=ok; hc_guest=1", "banned");
    const evaders = await sql.all<{ id: string }>("SELECT id FROM users WHERE email = 'a.b+2@gmail.com' OR google_sub = 'g-new-cleo'");
    expect(evaders).toHaveLength(2);
    for (const e of evaders) expect(await caseOf(sql, e.id)).toMatchObject({ status: "banned", decided_by: "evasion" });
    expect(await counts()).toMatchObject({ signupAfterGuest: 0 });
  });

  it("a brand-new account counts; signing in to an account that exists, or adding a way in, counts nothing", async () => {
    const { sql } = await fresh();
    const owner = await signInWithIdentity(sql, null, "email", "owner@example.com", {}, T0);
    expect((await funnelCounts(sql, T0)).today.signup).toBe(1);
    const g = await createGuest(sql, T0, "Guest");
    await signInWithIdentity(sql, g.user, "email", "owner@example.com", {}, T0);
    await signInWithIdentity(sql, owner, "google", "sub-2", {}, T0);
    expect((await funnelCounts(sql, T0)).today).toEqual({ guest: 0, signup: 1, signupAfterGuest: 0 });
  });

  it("counts by UTC day: today's and the last 7 days' (today among them), never older", async () => {
    const { sql } = await fresh();
    for (const [at, n] of [
      [T0, 2],
      [T0 - DAY, 3],
      [T0 - 6 * DAY, 1],
      [T0 - 7 * DAY, 5],
    ] as const)
      for (let i = 0; i < n; i++) await countFunnel(sql, "guest", at);
    expect(funnelDay(T0)).toBe("2026-12-03");
    const c = await funnelCounts(sql, T0);
    expect(c.today.guest).toBe(2);
    expect(c.week.guest).toBe(6);
    // (Only numbers are kept: each a key of a day and a kind.)
    expect((await sql.all<{ key: string }>("SELECT key FROM meta WHERE key LIKE 'funnel:%' ORDER BY key")).map((r) => r.key)).toEqual([
      "funnel:2026-11-26:guest",
      "funnel:2026-11-27:guest",
      "funnel:2026-12-02:guest",
      "funnel:2026-12-03:guest",
    ]);
    expect(frontDoorSection(c)).toContain("<td>Guest starts from the landing page</td><td>2</td><td>6</td>");
  });

  it("POST /api/auth/guest-start counts a guest's tap (with no session since Dec 14, or a guest account's); a signed-in account's counts nothing", async () => {
    const { sql, d1 } = await fresh();
    const origin = "https://hunchess.com";
    const post = (cookie?: string) =>
      handleAccountApi(new Request(`${origin}/api/auth/guest-start`, { method: "POST", headers: { origin, ...(cookie ? { cookie } : {}) } }), { DB: d1 } as never);
    const g = await createGuest(sql, Date.now(), "Guest");
    expect((await post(`hc_session=${g.token}`))!.status).toBe(200);
    // (No session: a guest where sign-in is set up, Dec 14. Counted.)
    expect((await post())!.status).toBe(200);
    const s = await createGuest(sql, Date.now(), "Signed");
    await signInWithIdentity(sql, s.user, "email", "s@example.com", {}, Date.now());
    await post(`hc_session=${await createSession(sql, s.user.id, Date.now())}`);
    expect((await funnelCounts(sql, Date.now())).today.guest).toBe(2);
    // (The review of #1225, S4: "thirty POSTs counted 31". Each POST counts once; 29 more make 30.)
    for (let i = 0; i < 28; i++) await post(`hc_session=${g.token}`);
    expect((await funnelCounts(sql, Date.now())).today.guest).toBe(30);
  });
});
