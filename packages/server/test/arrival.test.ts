import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { codeHash, d1Sql, ensureSchema, type Sql } from "../src/accounts.ts";
import { forgetSecrets } from "../src/api.ts";
import { forgetBanChecks } from "../src/ban-cache.ts";
import { forgetToken } from "../src/presence.ts";
import { forgetKept } from "../src/events-api.ts";
import { ADMIN, NOW, everything, holdClock, put, signedIn } from "./arrival-fixture.ts";
import { readTogether } from "../src/reads.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const { default: worker } = await import("../src/index.ts");

/**
 * The app's arrival at the server (Dec 21; reads.ts): 1,000 players at once overloaded D1 (reports/load/staging-1000-dec.md), which counts
 * statements. Every call a load makes, its statements held to a number; /api/me's answer letter for letter; and an overload "busy".
 */
beforeEach(() => void holdClock());
afterEach(() => void vi.useRealTimers());

/** D1 over the test's database, each statement and round trip (a statement alone, or a batch) counted; `fail` may refuse a trip. */
function counting(d1: D1Database) {
  const n = { statements: 0, trips: 0, fail: null as ((trip: number, sqls: string[]) => string | null) | null };
  type S = { sql: string; bind(...p: unknown[]): S; run(): Promise<unknown>; first(): Promise<unknown>; all(): Promise<unknown> };
  const ask = (sqls: string[]) => {
    n.trips++;
    n.statements += sqls.length;
    const refused = n.fail?.(n.trips, sqls);
    if (refused) throw new Error(refused);
  };
  const inner = new WeakMap<S, S>();
  const wrap = (s: S): S => {
    const out: S = { sql: s.sql, bind: (...p) => wrap(s.bind(...p)), run: async () => (ask([s.sql]), s.run()), first: async () => (ask([s.sql]), s.first()), all: async () => (ask([s.sql]), s.all()) };
    inner.set(out, s);
    return out;
  };
  const real = d1 as unknown as { prepare(q: string): S; batch(s: unknown[]): Promise<unknown> };
  const db = { prepare: (q: string) => wrap(real.prepare(q)), batch: async (ss: S[]) => (ask(ss.map((s) => s.sql)), real.batch(ss.map((s) => inner.get(s)!))) } as unknown as D1Database;
  return { db, n };
}

/** The live hub, answering nothing in particular: presence goes to it, never to D1, as on the live site. */
const LIVE = { idFromName: () => "hub", get: () => new Proxy({}, { get: (_t, k) => (k === "then" ? undefined : async () => ({})) }) };

async function world(env: Record<string, unknown> = { RESEND_API_KEY: "k", ADMIN_EMAILS: ADMIN }) {
  const db = memoryDb();
  await ensureSchema(db.sql);
  forgetSecrets();
  const { db: DB, n } = counting(db.d1);
  await ensureSchema(d1Sql(DB), DB);
  const call = async (method: string, path: string, cookie?: string, json?: object) => {
    const headers = new Headers({ ...(cookie ? { cookie } : {}), "x-cc": "US", ...(json ? { "content-type": "application/json", origin: "https://hunchess.com" } : {}) });
    const req = new Request(`https://hunchess.com${path}`, { method, headers, ...(json ? { body: JSON.stringify(json) } : {}) });
    Object.assign(n, { statements: 0, trips: 0 });
    const res = await (worker as unknown as { fetch(r: Request, e: unknown, c: unknown): Promise<Response> }).fetch(req, { DB, LIVE, TEST_SWITCHES: "1", ...env }, { waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined) });
    return { status: res.status, res, body: await res.text() };
  };
  return { db, call, n };
}
/** A Worker instance that hasn't seen this player. */
const newInstance = (who: string, cookie: string) => (forgetBanChecks(who), forgetToken(cookie.split("=")[1]!), forgetKept());
const OVERLOADED = "D1_ERROR: D1 DB is overloaded. Too many resources consumed within a 10 second window.";

describe("GET /api/me answers what it did before its reads were joined (Dec 21)", () => {
  it("a new account, one with a bit of everything, letter for letter (a field added on purpose: run this file with -u)", async () => {
    const { db, call } = await world();
    const fresh = await signedIn(db, "fresh", "Ann", "ann@example.com");
    const full = await signedIn(db, "full", "Bo", "bo@example.com");
    everything(db, "full");
    const pretty = (t: string) => JSON.stringify(JSON.parse(t), null, 1);
    let out = "";
    for (const [name, c, path] of [["new", fresh, "/api/me"], ["new, again", fresh, "/api/me"], ["everything", full, "/api/me?resume=abcdefgh-1234"], ["everything, again", full, "/api/me"]] as const) {
      const r = await call("GET", path, c);
      expect(r.status).toBe(200);
      expect(pretty(r.body).length).toBeGreaterThan(500);
      out += `// ${name}\n${pretty(r.body)}\n`;
    }
    await expect(out).toMatchFileSnapshot("./golden/me-answers.txt");
  });
});

describe("what an arrival asks of D1", () => {
  // (Statements, at most: a new account's first load, then any later one. Dec 21; before: /api/me 41 and 37, the whole arrival 74 and 62.)
  const CALLS = [
    ["GET", "/api/auth/config", 1, 1],
    ["GET", "/api/status", 1, 1],
    ["POST", "/api/me?settle=1", 25, 17],
    ["GET", "/api/events", 4, 4],
    ["GET", "/api/quests", 10, 4],
    ["GET", "/api/friends", 8, 8],
    ["GET", "/api/live", 2, 2],
    ["GET", "/api/trades", 5, 5],
  ] as const;
  it("each call's statements stay within their number, on an instance that hasn't seen the player", async () => {
    const { db, call, n } = await world();
    const who = await signedIn(db, "fresh", "Ann", "a@example.com");
    for (const again of [0, 1] as const) {
      const over: string[] = [];
      for (const [method, path, first, later] of CALLS) {
        newInstance("fresh", who);
        const r = await call(method, path, who);
        expect(r.status, path).toBe(200);
        if (n.statements > (again ? later : first)) over.push(`${path}: ${n.statements}`);
      }
      expect(over).toEqual([]);
    }
  });
  it("/api/me in 4 trips for an account with a bit of everything (each of its top ranks' places is one more read)", async () => {
    const { db, call, n } = await world();
    const who = await signedIn(db, "full", "Bo", "b@example.com");
    everything(db, "full");
    await call("POST", "/api/me?settle=1", who);
    newInstance("full", who);
    await call("POST", "/api/me?settle=1", who);
    expect([n.statements, n.trips].join("/")).toBe("18/4");
  });
  it("a guest where sign-in is set up: none", async () => {
    const { call, n } = await world();
    expect((await call("POST", "/api/me?settle=1&name=Ann")).status).toBe(200);
    expect(n.statements).toBe(0);
  });
});

describe("D1 overloaded", () => {
  it("/api/me with any one trip refused: the whole answer, or \"busy\"; never an account with a part missing", async () => {
    const { db, call, n } = await world();
    const who = await signedIn(db, "full", "Bo", "b@example.com");
    everything(db, "full");
    await call("GET", "/api/me", who);
    const whole = (await call("GET", "/api/me", who)).body;
    const seen: number[] = [];
    for (let trip = 1; trip <= 4; trip++) {
      newInstance("full", who);
      n.fail = (at) => (at === trip ? OVERLOADED : null);
      const r = await call("GET", "/api/me", who);
      seen.push(r.status);
      if (r.status === 200) expect(r.body).toBe(whole);
      else {
        expect(JSON.parse(r.body)).toMatchObject({ busy: true, retryMs: expect.any(Number) });
        expect(r.res.headers.get("retry-after")).toBe("2");
        // (No cookie touched: the player is still signed in.)
        expect(r.res.headers.getSetCookie().filter((c) => c.startsWith("hc_session"))).toEqual([]);
      }
    }
    // (The first is the ban gate's, which lets a request through when it can't be read.)
    expect(seen).toEqual([200, 503, 503, 503]);
  });
  it("a first load refused at any trip, then asked again: the same account as if nothing had happened, its Welcome Crate granted once", async () => {
    for (let trip = 2; trip <= 7; trip++) {
      const { db, call, n } = await world();
      const who = await signedIn(db, "fresh", "Ann", "a@example.com");
      n.fail = (at) => (at === trip ? OVERLOADED : null);
      const r = await call("POST", "/api/me?settle=1", who);
      expect(r.status, `trip ${trip}`).toBe(503);
      n.fail = null;
      const me = JSON.parse((await call("POST", "/api/me?settle=1", who)).body) as { locker: { welcome: { unopened: number } } };
      expect(me.locker.welcome.unopened).toBe(1);
      expect(db.db.prepare("SELECT COUNT(*) AS n FROM welcome_crates").get()).toEqual({ n: 1 });
    }
  });
  it("one statement refused for good: its part has its fallback, the rest is whole", async () => {
    const { db, call, n } = await world();
    const who = await signedIn(db, "full", "Bo", "b@example.com");
    everything(db, "full");
    await call("GET", "/api/me", who);
    const whole = JSON.parse((await call("GET", "/api/me", who)).body) as Record<string, unknown>;
    n.fail = (_, sqls) => (sqls.some((q) => /FROM rank_protection/.test(q)) ? "D1_ERROR: no such table: rank_protection: SQLITE_ERROR" : null);
    const r = await call("GET", "/api/me", who);
    expect(r.status).toBe(200);
    const { pointsBack, ...rest } = whole;
    expect(pointsBack).toBeTruthy();
    expect(JSON.parse(r.body)).toEqual(rest);
  });
  it("the other reads are \"busy\" too; PLAY gives a place in line, the same one when it's asked again; another action is a plain failure", async () => {
    const { db, call, n } = await world();
    const who = await signedIn(db, "a", "Ann", "a@example.com");
    n.fail = () => OVERLOADED;
    for (const path of ["/api/events", "/api/quests", "/api/friends", "/api/trades"]) expect([path, (await call("GET", path, who)).status]).toEqual([path, 503]);
    for (const path of ["/api/play", "/api/squads/play"]) {
      const r = await call("POST", path, who);
      expect(r.status).toBe(200);
      const a = JSON.parse(r.body) as { busy: boolean; ticket: string; waitSeconds: number; retryMs: number };
      expect(a).toMatchObject({ busy: true, waitSeconds: expect.any(Number) });
      expect(a.ticket).toMatch(/^[\w-]{8,64}$/);
      expect(JSON.parse((await call("POST", `${path}?ticket=${a.ticket}`, who)).body)).toMatchObject({ ticket: a.ticket });
    }
    // ("Let bots fill": "busy" there means the seat in the queue left was handed back, and here nothing was. The player stays in it.)
    const fill = await call("POST", "/api/play?type=default&from=ABCDE", who, { seat: "s" });
    expect([fill.status, JSON.parse(fill.body)]).toEqual([500, { message: "Servers are busy. Try again in a moment." }]);
    const buy = await call("POST", "/api/shop/buy", who);
    expect([buy.status, JSON.parse(buy.body)]).toEqual([500, { message: "Servers are busy. Try again in a moment." }]);
  });
  it("where guests have accounts (local, staging): one made just before the overload keeps its session, so asking again makes no other", async () => {
    const { db, call, n } = await world({});
    // (Every trip after the one that makes the account.)
    let made = false;
    n.fail = (_, sqls) => (made ? OVERLOADED : ((made = sqls.some((q) => /^INSERT INTO users/.test(q))), null));
    const r = await call("GET", "/api/me?name=Ann");
    expect([made, r.status]).toEqual([true, 503]);
    n.fail = null;
    const cookie = r.res.headers.getSetCookie().find((c) => c.startsWith("hc_session="))!.split(";")[0]!;
    expect(JSON.parse((await call("GET", "/api/me?name=Ann", cookie)).body)).toMatchObject({ user: { name: "Ann" } });
    expect(db.db.prepare("SELECT COUNT(*) AS n FROM users").get()).toEqual({ n: 1 });
  });
});

describe("signing in as D1 is overloaded", () => {
  it("the account can't be read once the code is used: \"busy\", signed in, so asking again is all it takes", async () => {
    const { db, call, n } = await world();
    await signedIn(db, "a", "Ann", "a@example.com");
    put(db, "email_codes", { email: "a@example.com", code_hash: await codeHash("k", "a@example.com", "123456"), code_seed: "s", code_long: 0, expires_at: NOW + 600_000, attempts: 0, sent_at: NOW, hour_start: NOW, sends_this_hour: 1 });
    // (Every trip after the one that makes the session.)
    let session = false;
    n.fail = (_, sqls) => (session ? OVERLOADED : ((session = sqls.some((q) => /^INSERT INTO sessions/.test(q))), null));
    const r = await call("POST", "/api/auth/email/verify", undefined, { email: "a@example.com", code: "123456" });
    expect([session, r.status, JSON.parse(r.body)]).toEqual([true, 503, expect.objectContaining({ busy: true })]);
    n.fail = null;
    const cookie = r.res.headers.getSetCookie().find((c) => c.startsWith("hc_session="))!.split(";")[0]!;
    expect(JSON.parse((await call("GET", "/api/me", cookie)).body)).toMatchObject({ user: { id: "a", signedIn: true } });
  });
});

describe("readTogether", () => {
  it("one trip for the reads of a moment, one read for the same question, each asker its own rows; read again after a write", async () => {
    const { sql, db } = memoryDb();
    db.exec("CREATE TABLE t (id INTEGER, n INTEGER); INSERT INTO t VALUES (1, 5), (2, 6)");
    const trips: number[] = [];
    const counted: Sql = { ...sql, read: async (ss) => (trips.push(ss.length), Promise.all(ss.map((s) => sql.all(s.sql, ...s.params)))) };
    const together = readTogether(counted);
    const one = (id: number) => together.first<{ n: number }>("SELECT n FROM t WHERE id = ?", id);
    const [a, b, c] = await Promise.all([one(1), one(2), one(1)]);
    expect([a, b, c]).toEqual([{ n: 5 }, { n: 6 }, { n: 5 }]);
    expect(a).not.toBe(c);
    expect(trips).toEqual([2]);
    await together.run("UPDATE t SET n = 9 WHERE id = 1");
    expect(await one(1)).toEqual({ n: 9 });
    expect(await together.first("UPDATE t SET n = 10 WHERE id = 1 RETURNING n")).toEqual({ n: 10 });
    expect(await one(1)).toEqual({ n: 10 });
    expect(await one(3)).toBeNull();
  });
});
