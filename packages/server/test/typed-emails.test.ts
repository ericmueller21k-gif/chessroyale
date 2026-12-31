import { afterEach, describe, expect, it, vi } from "vitest";
import { PASSWORD, SIGN_IN, SIGN_UP_LINES as L, noAccountLine } from "@chessroyale/core";
import { ensureSchema, getUser, passwordSession, signInWithIdentity } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { setCase } from "../src/fairplay.ts";
import { purgeClaims } from "../src/typed-emails.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Getting an account back by an email typed at sign-up and never confirmed (the director, Dec 24; typed-emails.ts). Ann typed `MAIL` and made
 * "Ann" with it. Bob is whoever really reads that mailbox when Ann mistyped it: he proves it, and must get nothing of hers without her username.
 */

const origin = "https://hunchess.com";
const PASS = "seven green lanterns";
const MAIL = "ann@gmail.com";
const T0 = Date.UTC(2026, 11, 24, 12);

async function world(more: Record<string, unknown> = {}) {
  vi.useFakeTimers({ now: T0, toFake: ["Date"] });
  const { db, sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const codes = new Map<string, string>();
  const google = { sub: "g-1", email: MAIL };
  const fetcher = (async (url: string, init: RequestInit) => {
    if (url.startsWith("https://api.resend.com")) {
      const b = JSON.parse(String(init.body)) as { to: string[]; subject: string };
      const code = /(\d{6}) is your/.exec(b.subject)?.[1];
      if (code) codes.set(b.to[0]!, code);
      return new Response("{}");
    }
    return new Response(JSON.stringify({ id_token: `x.${btoa(JSON.stringify({ sub: google.sub, aud: "cid", email: google.email, email_verified: true }))}.y` }));
  }) as unknown as typeof fetch;
  const env = { DB: d1, RESEND_API_KEY: "re_test", GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret", PASSWORD_KEY: "k".repeat(40), ...more };
  const browser = () => {
    const jar = new Map<string, string>();
    const call = async (path: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (jar.size) headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
      const res = (await handleAccountApi(new Request(origin + path, { ...init, headers }), env as never, fetcher))!;
      for (const c of res.headers.getSetCookie()) {
        const [k, v] = c.split(";")[0]!.split("=") as [string, string];
        if (/max-age=0/i.test(c)) jar.delete(k);
        else jar.set(k, v);
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return { status: res.status, body: (res.status === 302 ? null : await res.json().catch(() => null)) as any, location: res.headers.get("location") };
    };
    /** (A request about the account says which account the page shows.) */
    const post = async (path: string, body: object) => {
      const shown = /^\/api\/me\/(email|password)$/.test(path) ? { user: (await call("/api/me")).body.user.id } : {};
      return call(path, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ ...shown, ...body }) });
    };
    return {
      jar,
      call,
      post,
      signUp: async (name: string, email?: string) => (await post("/api/auth/signup", { name, password: PASS, ...(email ? { email } : {}) })).body.user.id as string,
      signIn: (who: string, password = PASS) => post("/api/auth/password", { who, password }),
      /** Proves an address by its code. */
      prove: async (email = MAIL) => {
        vi.setSystemTime(Date.now() + 31_000);
        await post("/api/auth/email/start", { email });
        return post("/api/auth/email/verify", { email, code: codes.get(email) });
      },
      google: async () => {
        const state = new URL((await call("/api/auth/google/start?next=/")).location!).searchParams.get("state");
        return call(`/api/auth/google/callback?state=${state}&code=c`);
      },
      say: (name: string) => post("/api/auth/claim", { name }),
      none: () => post("/api/auth/claim", { none: true }),
      me: async () => (await call("/api/me")).body.user,
    };
  };
  const typed = () => db.prepare("SELECT user_id, email FROM typed_emails ORDER BY user_id").all();
  return { db, sql, env, google, codes, browser, typed };
}
afterEach(() => vi.useRealTimers());

describe("an email typed at sign-up gets its account back", () => {
  it("the code, then the username: signed in, the address confirmed, the old password and every session ended, trading paused", async () => {
    const w = await world();
    const phone = w.browser();
    const id = await phone.signUp("Ann", MAIL);
    expect((await phone.me()).typedEmail).toBe(MAIL);
    const laptop = w.browser();
    await laptop.signIn("Ann");
    const b = w.browser();
    const asked = await b.prove();
    expect(asked).toMatchObject({ status: 200, body: { claim: true } });
    // (Asked only that: no name, no id, no session.)
    expect(Object.keys(asked.body)).toEqual(["claim"]);
    expect(b.jar.has("hc_session")).toBe(false);
    const back = await b.say(" aNN ");
    expect(back.body.user).toMatchObject({ id, name: "Ann", email: MAIL });
    expect(back.body.user.password).toBeUndefined();
    expect(back.body.user.typedEmail).toBeUndefined();
    expect(b.jar.has("hc_claim")).toBe(false);
    for (const old of [phone, laptop]) expect((await old.me()).signedIn).toBe(false);
    expect((await w.browser().signIn("Ann")).body.message).toBe(L.wrong);
    expect(w.db.prepare("SELECT way_in_at FROM users WHERE id = ?").get(id)).toEqual({ way_in_at: Date.now() });
    // A new password with no question, as after any emailed code.
    expect((await b.post("/api/me/password", { password: "nine quiet harbors" })).status).toBe(200);
    expect((await w.browser().signIn("Ann", "nine quiet harbors")).status).toBe(200);
    expect(w.typed()).toEqual([]);
  });

  it("a mistyped address: its real holder learns nothing and gets nothing without the username; the account keeps its password and sessions", async () => {
    const w = await world();
    const ann = w.browser();
    const id = await ann.signUp("Ann", MAIL);
    await w.browser().signUp("Cy");
    const bob = w.browser();
    expect(JSON.stringify((await bob.prove()).body)).toBe('{"claim":true}');
    // One same answer for a name nobody has, one another account has, and one that can't be a name.
    const wrong = [await bob.say("Nobody99"), await bob.say("Cy"), await bob.say("Player")];
    for (const r of wrong) expect(r).toMatchObject({ status: 400, body: { message: L.claimWrong } });
    expect(new Set(wrong.map((r) => JSON.stringify(r.body))).size).toBe(1);
    expect((await ann.me()).id).toBe(id);
    expect((await w.browser().signIn("Ann")).status).toBe(200);
    // "Make a new account": his own, with the address, and hers goes back to no email.
    const made = await bob.none();
    expect(made.body.user).toMatchObject({ email: MAIL, pickName: true });
    expect(made.body.user.id).not.toBe(id);
    expect(await ann.me()).toMatchObject({ id, email: null, password: true });
    expect((await ann.me()).typedEmail).toBeUndefined();
    expect((await bob.say("Ann")).body).toMatchObject({ over: true });
  });

  it("signed in to one account, another's username at its own step gets nothing: the other account stays signed in, its password and sessions as they were", async () => {
    const w = await world();
    const [ann, bo] = [w.browser(), w.browser()];
    const id = await ann.signUp("Ann", MAIL);
    const boId = await bo.signUp("Bo", "bo@gmail.com");
    const kept = () => w.db.prepare("SELECT (SELECT hash FROM passwords WHERE user_id = ?1) AS hash, (SELECT group_concat(token_hash) FROM sessions WHERE user_id = ?1) AS sessions").get(id);
    const before = kept();
    // Bo's own address, proven where Bo isn't signed in: Bo's step, which only Bo's username finishes.
    const b = w.browser();
    expect((await b.prove("bo@gmail.com")).body).toEqual({ claim: true });
    const other = await b.say("Ann");
    expect(other).toMatchObject({ status: 400, body: { message: L.claimWrong } });
    expect(JSON.stringify(other.body)).toBe(JSON.stringify((await b.say("Nobody99")).body));
    expect(kept()).toEqual(before);
    expect(await ann.me()).toMatchObject({ id, signedIn: true, typedEmail: MAIL });
    expect((await w.browser().signIn("Ann")).status).toBe(200);
    expect((await b.say("Bo")).body.user.id).toBe(boId);
  });

  it("wrong usernames are counted by address for a day, across codes and browsers; past them only a new account is left", async () => {
    const w = await world();
    const ann = w.browser();
    await ann.signUp("Ann", MAIL);
    let bob = w.browser();
    await bob.prove();
    for (let i = 0; i < SIGN_IN.claimWrongPerDay; i++) {
      if (i === 4) {
        bob = w.browser();
        await bob.prove();
      }
      expect((await bob.say(`Guess${i}`)).body.message, String(i)).toBe(L.claimWrong);
    }
    expect(await bob.say("Ann")).toMatchObject({ status: 429, body: { message: L.claimCapped, capped: true } });
    const again = w.browser();
    expect((await again.prove()).body).toEqual({ claim: true, capped: true });
    expect((await again.say("Ann")).status).toBe(429);
    // The purge leaves the day's count, then the day is over.
    await purgeClaims(w.sql, Date.now());
    expect((await again.say("Ann")).status).toBe(429);
    vi.setSystemTime(Date.now() + 86_400_000);
    const later = w.browser();
    expect((await later.prove()).body).toEqual({ claim: true });
    expect((await later.say("Ann")).body.user.name).toBe("Ann");
  });

  it("guesses sent at once can't share a count", async () => {
    const w = await world();
    await w.browser().signUp("Ann", MAIL);
    const bob = w.browser();
    await bob.prove();
    const all = await Promise.all(Array.from({ length: SIGN_IN.claimWrongPerDay + 5 }, (_, i) => bob.say(`Guess${i}`)));
    expect(all.filter((r) => r.status === 400)).toHaveLength(SIGN_IN.claimWrongPerDay);
    expect(all.filter((r) => r.status === 429)).toHaveLength(5);
  });

  it("50 other accounts made with your address don't stop you, and lose it", async () => {
    const w = await world();
    const id = await w.browser().signUp("Ann", MAIL);
    for (let i = 0; i < 50; i++) {
      w.db.prepare("INSERT INTO users (id, name, pass_at, created_at, last_seen) VALUES (?, ?, 1, 1, 1)").run(`f${i}`, `Fake${i}`);
      w.db.prepare("INSERT INTO name_keys (key, user_id, at) VALUES (?, ?, 1)").run(`fake${i}`, `f${i}`);
      w.db.prepare("INSERT INTO typed_emails (user_id, email, at) VALUES (?, ?, 1)").run(`f${i}`, MAIL);
    }
    const b = w.browser();
    await b.prove();
    expect((await b.say("Ann")).body.user.id).toBe(id);
    expect(w.typed()).toEqual([]);
  });

  it("an account someone made with your address is useless to them once you have it, whatever they had open", async () => {
    const w = await world();
    const maker = w.browser();
    const id = await maker.signUp("Trap", MAIL);
    const passAt = (await getUser(w.sql, id))!.pass_at;
    const you = w.browser();
    await you.prove();
    await you.say("Trap");
    expect((await maker.me()).signedIn).toBe(false);
    expect((await maker.signIn("Trap")).status).toBe(400);
    expect((await maker.post("/api/me/password", { password: "nine quiet harbors", now: PASS })).status).toBe(401);
    // A sign-in whose password was checked a moment before gets no session after.
    expect(await passwordSession(w.sql, id, passAt, Date.now())).toBeNull();
    // Nor is a Google account or an address added by a request that began before.
    const stale = { ...(await getUser(w.sql, id))!, email: null, pass_at: passAt };
    await expect(signInWithIdentity(w.sql, stale, "google", "g-maker", {}, Date.now())).rejects.toThrow();
    expect(await getUser(w.sql, id)).toMatchObject({ email: MAIL, google_sub: null, pass_at: null });
    expect((await you.me()).id).toBe(id);
  });

  it("two browsers at the same step: one gets the account, and the other's step is over", async () => {
    const w = await world();
    const id = await w.browser().signUp("Ann", MAIL);
    const [a, b] = [w.browser(), w.browser()];
    await a.prove();
    await b.prove();
    const both = await Promise.all([a.say("Ann"), b.say("Ann")]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(both.find((r) => r.status === 409)!.body).toMatchObject({ message: L.claimOver, over: true });
    expect(w.db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?").get(id)).toEqual({ n: 1 });
  });

  it("the step is one browser's, for its minutes: a cookie of nobody's, or one too old, opens nothing", async () => {
    const w = await world();
    const id = await w.browser().signUp("Ann", MAIL);
    const b = w.browser();
    await b.prove();
    expect((await w.browser().say("Ann")).body.over).toBe(true);
    const forged = w.browser();
    forged.jar.set("hc_claim", "x".repeat(43));
    expect((await forged.say("Ann")).body.over).toBe(true);
    vi.setSystemTime(Date.now() + SIGN_IN.claimMinutes * 60_000 + 1);
    expect((await b.say("Ann")).body.over).toBe(true);
    expect((await b.none()).body.over).toBe(true);
    await purgeClaims(w.sql, Date.now());
    expect(w.db.prepare("SELECT COUNT(*) AS n FROM email_claims").get()).toEqual({ n: 0 });
    expect((await getUser(w.sql, id))!.email).toBeNull();
  });

  it("another account confirmed the address meanwhile: refused, and nothing changes", async () => {
    const w = await world();
    const ann = w.browser();
    const id = await ann.signUp("Ann", MAIL);
    const b = w.browser();
    await b.prove();
    const other = await signInWithIdentity(w.sql, null, "email", MAIL, {}, Date.now());
    expect((await b.say("Ann")).status).not.toBe(200);
    expect(await ann.me()).toMatchObject({ id, email: null, password: true });
    expect((await getUser(w.sql, other.id))!.email).toBe(MAIL);
    // And from then on a code for it signs in to that account, with nothing asked.
    expect((await w.browser().prove()).body.user.id).toBe(other.id);
  });

  it("a banned or closed account, an under-age one, and one with an email or Google of its own never count: a new account is made", async () => {
    for (const how of ["banned", "chargebacks", "age-13", "google"]) {
      const w = await world();
      const id = await w.browser().signUp("Ann", MAIL);
      if (how === "banned") await setCase(w.sql, id, "banned", "admin:x", "engine moves", 5);
      else if (how === "google") w.db.prepare("UPDATE users SET google_sub = 'g-9' WHERE id = ?").run(id);
      else w.db.prepare("UPDATE users SET closed_at = ?, closed_reason = ? WHERE id = ?").run(Date.now(), how, id);
      const r = await w.browser().prove();
      expect(r.body.claim, how).toBeUndefined();
      expect(r.body.user, how).toMatchObject({ email: MAIL, pickName: true });
      expect(r.body.user.id, how).not.toBe(id);
    }
  });

  it("banned after the step began: its username is a wrong one", async () => {
    const w = await world();
    const id = await w.browser().signUp("Ann", MAIL);
    const b = w.browser();
    await b.prove();
    await setCase(w.sql, id, "banned", "admin:x", "engine moves", 5);
    expect((await b.say("Ann")).body.message).toBe(L.claimWrong);
    expect(b.jar.has("hc_session")).toBe(false);
  });

  it("Google with that address verified asks the same; the right username ties both to the account", async () => {
    const w = await world();
    const id = await w.browser().signUp("Ann", MAIL);
    const b = w.browser();
    expect((await b.google()).location).toBe(`${origin}/?signin=claim`);
    expect(b.jar.has("hc_session")).toBe(false);
    expect((await b.say("Bob")).body.message).toBe(L.claimWrong);
    expect((await b.say("Ann")).body.user).toMatchObject({ id, email: MAIL, google: true });
    expect((await w.browser().google()).location).toBe(`${origin}/?signin=google`);
    // A new account instead.
    const v = await world();
    await v.browser().signUp("Ann", MAIL);
    const c = v.browser();
    await c.google();
    expect((await c.none()).body.user).toMatchObject({ email: MAIL, google: true, pickName: true });
    expect(v.typed()).toEqual([]);
  });

  it("an address Google doesn't vouch for asks nothing and takes nothing: the account that gave it can still get back in by a code", async () => {
    const w = await world();
    const id = await w.browser().signUp("Ann", "ann@uni.edu");
    w.google.email = "ann@uni.edu";
    const g = w.browser();
    expect((await g.google()).location).toBe(`${origin}/?signin=google`);
    expect(await g.me()).toMatchObject({ email: null, google: true });
    const b = w.browser();
    expect((await b.prove("ann@uni.edu")).body).toEqual({ claim: true });
    expect((await b.say("Ann")).body.user.id).toBe(id);
  });

  it("nothing is said before the address is proven: a start answers the same, and a wrong code too", async () => {
    const w = await world();
    await w.browser().signUp("Ann", MAIL);
    vi.setSystemTime(Date.now() + 31_000);
    const b = w.browser();
    const starts = [await b.post("/api/auth/email/start", { email: MAIL }), await b.post("/api/auth/email/start", { email: "new@gmail.com" })];
    expect(starts[0]).toEqual(starts[1]);
    const wrong = [MAIL, "new@gmail.com"].map((email) => b.post("/api/auth/email/verify", { email, code: "000000" }));
    const [x, y] = await Promise.all(wrong);
    expect(x).toEqual(y);
    expect(b.jar.has("hc_claim")).toBe(false);
  });

  it("confirmed by its own account, the address stops being typed only, on every account; it's in the download and goes with the account", async () => {
    const w = await world();
    const ann = w.browser();
    const id = await ann.signUp("Ann", MAIL);
    const cyId = await w.browser().signUp("Cy", MAIL);
    expect(JSON.stringify(await accountDownload(w.sql, (await getUser(w.sql, cyId))!, Date.now()))).toContain(MAIL);
    await ann.post("/api/me/email", { email: MAIL, code: w.codes.get(MAIL) });
    expect(w.typed()).toEqual([]);
    expect((await getUser(w.sql, id))!.email).toBe(MAIL);
    const di = await w.browser().signUp("Di", "di@gmail.com");
    w.db.prepare("INSERT INTO claim_tries (email, n, since) VALUES ('di@gmail.com', 3, ?)").run(Date.now());
    // (The old age question's column isn't in one.)
    expect((await accountDownload(w.sql, (await getUser(w.sql, di))!, Date.now())).account).not.toHaveProperty("age_ok_at");
    // (Wrong usernames typed for her address are hers to see too.)
    expect(await accountDownload(w.sql, (await getUser(w.sql, di))!, Date.now())).toMatchObject({ unconfirmedEmail: { email: "di@gmail.com", wrong_usernames: 3, wrong_usernames_since: new Date().toISOString() } });
    await deleteAccount(w.sql, (await getUser(w.sql, di))!, Date.now());
    expect(w.typed()).toEqual([]);
    expect(w.db.prepare("SELECT COUNT(*) AS n FROM claim_tries").get()).toEqual({ n: 0 });
  });

  it("a code typed on a browser signed in to another account long ago is a sign-in, never a way in added to that account", async () => {
    const w = await world();
    const id = await w.browser().signUp("Ann", MAIL);
    const b = w.browser();
    const bo = await b.signUp("Bo");
    vi.setSystemTime(Date.now() + (PASSWORD.freshMinutes + 1) * 60_000);
    // (Later, an emailed code there is a sign-in of the address's own: the step, not a way in added to Bo.)
    expect((await b.prove()).body).toEqual({ claim: true });
    expect((await b.me()).id).toBe(bo);
    expect((await b.say("Ann")).body.user.id).toBe(id);
    expect((await getUser(w.sql, bo))!.email).toBeNull();
  });

  it("a browser that said its player is too young still gets an account back; only a new one is refused there, by a code or Google", async () => {
    const w = await world();
    const id = await w.browser().signUp("Ann", MAIL);
    const b = w.browser();
    b.jar.set("hc_young", "13");
    expect((await b.prove()).body).toEqual({ claim: true });
    expect(await b.none()).toMatchObject({ status: 403, body: { message: noAccountLine(13) } });
    expect((await b.say("Ann")).body.user.id).toBe(id);
    const c = w.browser();
    c.jar.set("hc_young", "13");
    w.google.email = "bo@gmail.com";
    w.google.sub = "g-bo";
    const bo = await w.browser().signUp("Bo", "bo@gmail.com");
    expect((await c.google()).location).toBe(`${origin}/?signin=claim`);
    expect((await c.none()).status).toBe(403);
    expect((await c.say("Bo")).body.user.id).toBe(bo);
    // An address nobody gave: refused as before.
    expect((await c.prove("cy@gmail.com")).status).toBe(403);
  });

  it("a new account isn't made for an address whose account closed since the step began", async () => {
    const w = await world();
    await w.browser().signUp("Ann", MAIL);
    const b = w.browser();
    await b.prove();
    await w.sql.run("INSERT INTO users (id, name, email, created_at, last_seen, closed_at, closed_reason) VALUES ('shut', 'Shut', ?, 0, 0, 1, 'chargebacks')", MAIL);
    expect((await b.none()).status).toBe(403);
    expect(w.db.prepare("SELECT COUNT(*) AS n FROM users").get()).toEqual({ n: 2 });
  });

  it("nor is an address Google doesn't vouch for taken when that Google account is added to another, or signs in again", async () => {
    const w = await world();
    await w.browser().signUp("Ann", "ann@uni.edu");
    w.google.email = "ann@uni.edu";
    const b = w.browser();
    const id = await b.signUp("Bo");
    await b.google();
    expect(await b.me()).toMatchObject({ id, google: true, email: null });
    await w.browser().google();
    expect(await getUser(w.sql, id)).toMatchObject({ google_sub: "g-1", email: null });
    expect(w.typed()).toHaveLength(1);
  });
});
