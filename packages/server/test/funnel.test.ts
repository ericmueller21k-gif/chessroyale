import { describe, expect, it } from "vitest";
import { createGuest, createSession, ensureSchema, recordResult, signInWithIdentity } from "../src/accounts.ts";
import { handleAccountApi } from "../src/api.ts";
import { countFunnel, frontDoorSection, funnelCounts, funnelDay } from "../src/funnel.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The front door's daily counts (Eric, Dec 3; funnel.ts): guest starts from the landing page, sign-ups, and sign-ups by a guest that had
 * already played. Numbers per day only, in `meta`.
 */
const T0 = Date.UTC(2026, 11, 3, 12);
const DAY = 86_400_000;

async function fresh() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  return { sql, d1 };
}

describe("the front door's daily counts", () => {
  it("a guest signing up counts a sign-up; one that had finished a game counts as after playing as a guest too", async () => {
    const { sql } = await fresh();
    const quiet = await createGuest(sql, T0, "Quiet");
    await signInWithIdentity(sql, quiet.user, "email", "quiet@example.com", {}, T0);
    expect((await funnelCounts(sql, T0)).today).toEqual({ guest: 0, signup: 1, signupAfterGuest: 0 });
    const player = await createGuest(sql, T0, "Player");
    await recordResult(sql, player.user.id, { mode: "crowd", online: false, placement: 3, players: 100 }, T0);
    await signInWithIdentity(sql, player.user, "google", "sub-1", {}, T0);
    expect((await funnelCounts(sql, T0)).today).toEqual({ guest: 0, signup: 2, signupAfterGuest: 1 });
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
