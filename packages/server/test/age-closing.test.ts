import { afterEach, describe, expect, it, vi } from "vitest";
import { PAYMENTS, PLAYER_AGE, TOO_YOUNG, ageClosedLine, noAccountLine } from "@chessroyale/core";
import { createSession, ensureSchema, getUser, publicProfile, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { accountDownload, deleteAccount, eraseClosed } from "../src/account-data.ts";
import { handleAccountApi } from "../src/api.ts";
import { friendsState, searchPlayers } from "../src/friends.ts";
import { claimIfFree } from "../src/names.ts";
import { PAY_LINES, eraseAccount, findAccount, reopen } from "../src/payments-admin.ts";
import { chargeback, closedBefore, creditPurchase } from "../src/purchases.ts";
import { answerBand, buyStatus, recordCheckout } from "./buying.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * An account closed because its player is under the age for one (Eric, Dec 24; docs/decisions/2026-12-24-sign-up.md): the first Buy's answer
 * closes it, it's refused at every way in, support can reopen it with everything in it, and it's erased on day 7.
 */

vi.mock("@chessroyale/core", async (orig) => {
  const real = await orig<typeof import("@chessroyale/core")>();
  return { ...real, PAYMENTS: { ...real.PAYMENTS, live: true } };
});

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 24, 12);
const KEEP = PLAYER_AGE.closedDays * DAY;
const origin = "https://hunchess.com";
const PASS = "seven green lanterns";

async function setUp() {
  vi.useFakeTimers({ now: T0, toFake: ["Date"] });
  const { db, sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const codes = new Map<string, string>();
  const google = { sub: "g-1", email: "kid@gmail.com" };
  const fetcher = (async (url: string, init: RequestInit) => {
    if (url.startsWith("https://api.resend.com")) {
      const b = JSON.parse(String(init.body)) as { to: string[]; subject: string };
      const code = /(\d{6}) is your/.exec(b.subject)?.[1];
      if (code) codes.set(b.to[0]!, code);
      return new Response("{}");
    }
    const claims = btoa(JSON.stringify({ sub: google.sub, aud: "cid", email: google.email, email_verified: true }));
    return new Response(JSON.stringify({ id_token: `x.${claims}.y` }));
  }) as unknown as typeof fetch;
  const forgotten: string[] = [];
  const LIVE = { idFromName: () => "global", get: () => ({ forgetAccount: async (id: string) => void forgotten.push(id) }) };
  // (TEST_SWITCHES: the stand-in checkout, as packs are on sale only where a payment can be taken, and nothing here ever asks Stripe.)
  const env = { DB: d1, RESEND_API_KEY: "re", GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "s", PASSWORD_KEY: "k".repeat(40), TEST_SWITCHES: "1", LIVE };
  return { db, sql, env, fetcher, codes, google, forgotten };
}
type World = Awaited<ReturnType<typeof setUp>>;

function browser(w: World, cf: object = { country: "US", regionCode: "OH" }) {
  const jar = new Map<string, string>();
  const call = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (jar.size) headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
    const req = Object.assign(new Request(origin + path, { ...init, headers }), { cf });
    const res = (await handleAccountApi(req, w.env as never, w.fetcher))!;
    for (const c of res.headers.getSetCookie()) {
      const [pair, ...attrs] = c.split(";");
      const at = pair!.indexOf("=");
      if (attrs.some((a) => a.trim().toLowerCase() === "max-age=0")) jar.delete(pair!.slice(0, at));
      else jar.set(pair!.slice(0, at), pair!.slice(at + 1));
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body: any = res.status === 302 ? null : await res.json().catch(() => null);
    return { status: res.status, body, location: res.headers.get("location") };
  };
  const post = (path: string, body: unknown) => call(path, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
  return {
    jar,
    call,
    post,
    byCode: async (email: string) => {
      await post("/api/auth/email/start", { email });
      return post("/api/auth/email/verify", { email, code: w.codes.get(email) });
    },
    byGoogle: async () => {
      const state = new URL((await call("/api/auth/google/start?next=/")).location!).searchParams.get("state");
      return (await call(`/api/auth/google/callback?state=${state}&code=c`)).location;
    },
    tooYoung: () => post("/api/buy/band", { band: TOO_YOUNG }),
  };
}
const row = (sql: Sql, id: string) => sql.first<{ closed_at: number | null; closed_reason: string | null; buy_band: string | null }>("SELECT closed_at, closed_reason, buy_band FROM users WHERE id = ?", id);
/** An account with every way in (a username and password, an email, Google), signed in on `b`. */
async function kid(w: World, b: ReturnType<typeof browser>) {
  const id = (await b.post("/api/auth/signup", { name: "Kiddo", password: PASS })).body.user.id as string;
  await w.sql.run("UPDATE users SET email = 'kid@gmail.com', google_sub = 'g-1' WHERE id = ?", id);
  return id;
}

afterEach(() => vi.useRealTimers());

describe("under the age at the first Buy", () => {
  it("closes the account: signed out everywhere, nothing bought or erased, no answer stored, gone from the live hub, the same line at every way in", async () => {
    const w = await setUp();
    const [b, other] = [browser(w), browser(w)];
    const id = await kid(w, b);
    await other.post("/api/auth/password", { who: "Kiddo", password: PASS });
    const r = await b.tooYoung();
    expect(r).toMatchObject({ status: 200, body: { closed: { min: 13, days: 7 } } });
    expect(await row(w.sql, id)).toEqual({ closed_at: T0, closed_reason: "under 13", buy_band: null });
    expect(w.forgotten).toEqual([id]);
    expect(b.jar.has("hc_session")).toBe(false);
    for (const x of [b, other]) expect((await x.call("/api/me")).body.user.signedIn).toBe(false);
    expect(await w.sql.all("SELECT * FROM sessions WHERE user_id = ?", id)).toEqual([]);
    expect(await w.sql.all("SELECT * FROM purchases")).toEqual([]);
    // Every way in says why and how long is left, from any browser, and makes nothing.
    for (const [after, days] of [[0, 7], [DAY, 6], [KEEP - DAY / 2, 1], [KEEP, 0]] as const) {
      vi.setSystemTime(T0 + after);
      const line = ageClosedLine({ min: 13, days });
      expect(await browser(w).post("/api/auth/password", { who: "kiddo", password: PASS }), String(days)).toMatchObject({ status: 403, body: { message: line } });
      expect(await browser(w).byCode("kid@gmail.com"), String(days)).toMatchObject({ status: 403, body: { message: line } });
      expect(await browser(w).byGoogle()).toBe(`${origin}/?signin=closed&age=13&days=${days}`);
    }
    // (A wrong password learns nothing.)
    expect((await browser(w).post("/api/auth/password", { who: "Kiddo", password: "not the password" })).status).toBe(400);
    expect(await w.sql.first("SELECT COUNT(*) AS n FROM users")).toEqual({ n: 1 });
  });

  it("is taken only while the question is due, from a signed-in account that could buy; two tabs answering at once close it once", async () => {
    const w = await setUp();
    const b = browser(w);
    const id = await kid(w, b);
    expect((await browser(w).tooYoung()).status).toBe(401);
    const abroad = browser(w, { country: "FR" });
    abroad.jar.set("hc_session", await createSession(w.sql, id, T0));
    expect((await abroad.tooYoung()).status).toBe(409);
    expect((await row(w.sql, id))!.closed_at).toBeNull();
    const both = await Promise.all([b.tooYoung(), b.tooYoung()]);
    expect(both.some((r) => r.status === 200)).toBe(true);
    expect((await row(w.sql, id))!.closed_at).toBe(T0);
    // An adult's answer is kept: a later "too young" changes nothing.
    const c = browser(w);
    c.jar.clear();
    const adult = (await c.post("/api/auth/signup", { name: "Grown", password: PASS })).body.user.id as string;
    expect((await c.post("/api/buy/band", { band: "18+" })).status).toBe(200);
    expect((await c.tooYoung()).status).toBe(409);
    expect((await row(w.sql, adult))!.closed_at).toBeNull();
  });

  it("Quebec: the question, the closing and the sign-up's line go by 14", async () => {
    const w = await setUp();
    const b = browser(w, { country: "CA", regionCode: "QC" });
    const id = await kid(w, b);
    expect((await b.call("/api/auth/config")).body.minAge).toBe(14);
    expect((await browser(w, {}).call("/api/auth/config")).body.minAge).toBe(13);
    expect((await b.call("/api/buy")).body.minAge).toBe(14);
    expect((await b.tooYoung()).body).toEqual({ closed: { min: 14, days: 7 } });
    expect((await row(w.sql, id))!.closed_reason).toBe("under 14");
    // (The closing's own age, wherever they sign in from.)
    expect((await browser(w).byCode("kid@gmail.com")).body.message).toContain("players 14 and older");
  });

  it("that browser makes no new account for a day, by any way; accounts others have still sign in on it", async () => {
    const w = await setUp();
    const mom = await signInWithIdentity(w.sql, null, "email", "mom@example.com", {}, 1);
    const b = browser(w);
    await kid(w, b);
    await b.tooYoung();
    const line = noAccountLine(13);
    expect(await b.post("/api/auth/signup", { name: "Kiddo Two", password: PASS })).toMatchObject({ status: 403, body: { message: line } });
    expect(await b.byCode("new@example.com")).toMatchObject({ status: 403, body: { message: line } });
    Object.assign(w.google, { sub: "g-2", email: "kid2@gmail.com" });
    expect(await b.byGoogle()).toBe(`${origin}/?signin=young&age=13`);
    expect(await w.sql.first("SELECT COUNT(*) AS n FROM users")).toEqual({ n: 2 });
    expect((await b.byCode("mom@example.com")).body.user.id).toBe(mom.id);
  });

  it("is shown to nobody while it's closed", async () => {
    const w = await setUp();
    const b = browser(w);
    const id = await kid(w, b);
    const pal = await signInWithIdentity(w.sql, null, "email", "pal@example.com", {}, 1);
    await w.sql.run("INSERT INTO friends (user_id, friend_id, since) VALUES (?, ?, 1), (?, ?, 1)", pal.id, id, id, pal.id);
    expect(JSON.stringify(await friendsState(w.sql, pal.id, T0))).toContain("Kiddo");
    await b.tooYoung();
    expect(JSON.stringify(await friendsState(w.sql, pal.id, T0))).not.toContain("Kiddo");
    expect(JSON.stringify(await searchPlayers(w.sql, pal.id, "Kiddo", false))).not.toContain("Kiddo");
    expect(await publicProfile(w.sql, id, T0)).toBeNull();
  });
});

describe("support reopens it", () => {
  it("found by its username, with everything intact; the closing is logged; the next Buy asks again", async () => {
    const w = await setUp();
    const b = browser(w);
    const id = await kid(w, b);
    await w.sql.run("INSERT OR REPLACE INTO wallets (user_id, coins) VALUES (?, 321)", id);
    // (Everything but the account's closing and its sessions.)
    const everything = async () => {
      const out: Record<string, unknown> = {};
      for (const { name } of await w.sql.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"))
        if (!["sessions", "payments_log", "password_tries", "email_codes", "meta", "sqlite_sequence"].includes(name)) out[name] = await w.sql.all(`SELECT * FROM "${name}"`);
      return out;
    };
    const before = await everything();
    await b.tooYoung();
    expect(await findAccount(w.sql, "kiddo")).toEqual({ id, order: null });
    expect(await reopen(w.sql, "admin:e", id, T0 + KEEP - 1)).toBe("Reopened: the account can sign in again. Its player is asked their birth month and year again at the next Buy.");
    expect(await everything()).toEqual(before);
    expect(await w.sql.all("SELECT by, action, detail FROM payments_log")).toEqual([{ by: "admin:e", action: "reopen", detail: "closed 2026-12-24" }]);
    // No word of the age is left, in the log or the player's download.
    expect(JSON.stringify(await accountDownload(w.sql, (await getUser(w.sql, id))!, T0 + KEEP))).not.toMatch(/under 1[34]/);
    const back = browser(w);
    expect((await back.post("/api/auth/password", { who: "Kiddo", password: PASS })).body.user.id).toBe(id);
    expect((await back.call("/api/buy")).body.askBand).toBe(true);
    expect((await back.post("/api/buy/band", { band: "18+" })).body.askBand).toBe(false);
    // Reopened, it isn't erased on day 7.
    expect(await eraseClosed(w.sql, T0 + KEEP)).toEqual({ erased: 0, failed: 0 });
  });

  it("not from day 7 on", async () => {
    const w = await setUp();
    const b = browser(w);
    const id = await kid(w, b);
    await b.tooYoung();
    expect(await reopen(w.sql, "admin:e", id, T0 + KEEP)).toBe(PAY_LINES.pastKeep(T0, 7));
    expect((await row(w.sql, id))!.closed_at).toBe(T0);
  });
});

describe("erased on day 7", () => {
  it("not a moment before; a run that fails is tried again, and two runs at once erase it once; its username and email are free again", async () => {
    const w = await setUp();
    const b = browser(w);
    const id = await kid(w, b);
    await b.tooYoung();
    expect(await eraseClosed(w.sql, T0 + KEEP - 1)).toEqual({ erased: 0, failed: 0 });
    expect(await getUser(w.sql, id)).not.toBeNull();
    // The database refuses every batch (the erase, and the run's own cleanup after it): nothing is erased, and the next run does it.
    const down: Sql = { ...w.sql, batch: () => Promise.reject(new Error("D1 is down")) };
    expect(await eraseClosed(down, T0 + KEEP)).toEqual({ erased: 0, failed: 2 });
    expect(await getUser(w.sql, id)).not.toBeNull();
    const runs = await Promise.all([eraseClosed(w.sql, T0 + KEEP), eraseClosed(w.sql, T0 + KEEP)]);
    expect(runs.reduce((n, r) => n + r.erased, 0)).toBe(1);
    expect(runs.reduce((n, r) => n + r.failed, 0)).toBe(0);
    // Nothing kept by its email or Google id: they may make an account when they're old enough.
    expect(await w.sql.all("SELECT * FROM closed_identities")).toEqual([]);
    vi.setSystemTime(T0 + KEEP);
    expect((await browser(w).post("/api/auth/signup", { name: "Kiddo", password: PASS })).status).toBe(200);
    expect((await browser(w).byCode("kid@gmail.com")).status).toBe(200);
  });

  it("erased early by an admin: the log says the day it closed, with no word of its player's age; a chargeback's closing keeps its reason", async () => {
    const w = await setUp();
    const b = browser(w);
    const id = await kid(w, b);
    await b.tooYoung();
    expect(await eraseAccount(w.sql, "admin:e", id, T0 + 1)).toMatchObject({ erased: true });
    const other = await signInWithIdentity(w.sql, null, "email", "wes@example.com", {}, 1);
    await w.sql.run("UPDATE users SET closed_at = ?, closed_reason = 'chargebacks' WHERE id = ?", T0, other.id);
    expect(await eraseAccount(w.sql, "admin:e", other.id, T0 + 1)).toMatchObject({ erased: true });
    const log = (await w.sql.all<{ detail: string }>("SELECT detail FROM payments_log WHERE action = 'erase' ORDER BY id")).map((l) => l.detail);
    expect(log).toHaveLength(2);
    expect(log[0]).toContain("closed 2026-12-24");
    expect(JSON.stringify(await w.sql.all("SELECT * FROM payments_log"))).not.toMatch(/under|13|14/);
    expect(log[1]).toContain("closed 2026-12-24 (chargebacks)");
  });

  it("a chargeback's closing still waits its 90 days", async () => {
    const w = await setUp();
    const u = await signInWithIdentity(w.sql, null, "email", "wes@example.com", {}, 1);
    await w.sql.run("UPDATE users SET closed_at = ?, closed_reason = 'chargebacks' WHERE id = ?", T0, u.id);
    expect(await eraseClosed(w.sql, T0 + KEEP)).toEqual({ erased: 0, failed: 0 });
    expect(await eraseClosed(w.sql, T0 + PAYMENTS.closed.keepDays * DAY)).toEqual({ erased: 1, failed: 0 });
  });

  it("one that bought, refunded and owes from a chargeback leaves what Delete account leaves, and no more", async () => {
    const w = await setUp();
    const pack = PAYMENTS.packs[0]!;
    const make = async (tag: string): Promise<User> => {
      const u = await signInWithIdentity(w.sql, null, "email", `${tag}@example.com`, {}, 1);
      await claimIfFree(w.sql, tag, u.id, 1);
      expect(await answerBand(w.sql, u.id, "16-17", "US", T0 - 400 * DAY)).toMatchObject({ ok: true });
      for (const n of [1, 2]) {
        const session = `cs_test_${tag}_${n}`;
        const at = T0 - 390 * DAY + n * 60_000;
        expect(await recordCheckout(w.sql, u, pack.id, session, at, "US", false)).toMatchObject({ ok: true });
        await creditPurchase(w.sql, { id: session, paid: true, subtotalCents: pack.cents, taxCents: 0, currency: "usd", paymentIntent: `pi_${session}`, cardCountry: "US" }, at);
      }
      // (The first one's coins were spent, so the chargeback leaves a debt, then paid back enough to be asked again.)
      expect(await chargeback(w.sql, { session: `cs_test_${tag}_1` }, T0 - 380 * DAY, null, T0 - 380 * DAY)).toMatchObject({ ok: true });
      return (await getUser(w.sql, u.id))!;
    };
    const count = async () =>
      Object.fromEntries(
        await Promise.all(
          (await w.sql.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")).map(
            async ({ name }) => [name, (await w.sql.first<{ n: number }>(`SELECT COUNT(*) AS n FROM "${name}"`))!.n] as const,
          ),
        ),
      );
    const [ann, bob] = [await make("ann"), await make("bob")];
    expect((await buyStatus(w.sql, ann.id, "US", T0)).askBand).toBe(true);
    const start = await count();
    await deleteAccount(w.sql, bob, T0);
    const deleted = await count();
    const b = browser(w);
    b.jar.set("hc_session", await createSession(w.sql, ann.id, T0));
    expect((await b.tooYoung()).status).toBe(200);
    expect(await eraseClosed(w.sql, T0 + KEEP)).toEqual({ erased: 1, failed: 0 });
    const erased = await count();
    const change = (x: Record<string, number>, y: Record<string, number>) => Object.fromEntries(Object.keys(y).map((k) => [k, y[k]! - x[k]!]).filter(([, d]) => d !== 0));
    // (The schedule's own log row, with no name in it, is the one difference.)
    expect(change(deleted, erased)).toEqual({ ...change(start, deleted), payments_log: (change(start, deleted).payments_log ?? 0) + 1 });
    expect(await closedBefore(w.sql, { email: "ann@example.com", google_sub: null }, T0 + KEEP)).toBe(false);
    for (const t of Object.keys(erased)) expect(JSON.stringify(await w.sql.all(`SELECT * FROM "${t}"`)), t).not.toContain(ann.id);
  });
});
