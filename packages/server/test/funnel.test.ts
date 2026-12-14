import { describe, expect, it } from "vitest";
import { createGuest, createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { GUEST } from "@chessroyale/core";
import { handleAccountApi } from "../src/api.ts";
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
    const { sql, d1 } = await fresh();
    const google = { sub: "g-1" };
    const codes: string[] = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
      if (url.includes("oauth2.googleapis.com")) return new Response(JSON.stringify({ id_token: `${part({})}.${part({ sub: google.sub, aud: "cid" })}.sig` }));
      codes.push(/^(\S+) is your/.exec((JSON.parse(String(init.body)) as { subject: string }).subject)?.[1] ?? "");
      return new Response("{}");
    }) as unknown as typeof fetch;
    const env = { DB: d1, RESEND_API_KEY: "re_test", GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret" };
    const call = (path: string, cookie: string, body?: unknown) =>
      handleAccountApi(
        new Request(`https://hunchess.com${path}`, {
          method: body === undefined ? "GET" : "POST",
          headers: { origin: "https://hunchess.com", "content-type": "application/json", cookie },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
        env as never,
        fetcher,
      ) as Promise<Response>;
    const mark = (res: Response) => res.headers.getSetCookie().find((c) => c.startsWith("hc_guest="));
    const byEmail = async (email: string, cookie: string) => {
      await call("/api/auth/email/start", "hc_age=ok", { email });
      const res = await call("/api/auth/email/verify", cookie, { email, code: codes.at(-1)! });
      expect(res.status).toBe(200);
      return res;
    };
    const byGoogle = async (sub: string, cookie: string) => {
      google.sub = sub;
      const res = await call("/api/auth/google/callback?state=st&code=c", `hc_oauth=st; hc_next=/; ${cookie}`);
      expect(res.headers.get("location")).toBe("https://hunchess.com/?signin=google");
      return res;
    };
    const counts = async () => (await funnelCounts(sql, Date.now())).today;
    // "Play as a guest" (no session: a guest where sign-in is set up) leaves the mark for GUEST.markDays.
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
