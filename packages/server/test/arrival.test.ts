import { CAPACITY, TUTORIAL } from "@chessroyale/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteAccount } from "../src/account-data.ts";
import { codeHash, createSession, d1Sql, endSession, ensureSchema, getUser, sha256, userOfRequest, type Sql } from "../src/accounts.ts";
import { forgetSecrets } from "../src/api.ts";
import { forgetBanChecks } from "../src/ban-cache.ts";
import { banAnswer, banGate } from "../src/ban-gate.ts";
import { setCase } from "../src/fairplay.ts";
import { cachedUserId, forgetToken } from "../src/presence.ts";
import { forgetKept } from "../src/events-api.ts";
import { ADMIN, NOW, counting, everything, holdClock, put, signedIn } from "./arrival-fixture.ts";
import { readTogether } from "../src/reads.ts";
import { residentSession } from "../src/residents.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const { default: worker } = await import("../src/index.ts");

/**
 * The app's arrival at the server (Dec 21; reads.ts): 1,000 players at once overloaded D1 (reports/load/staging-1000-dec.md), which counts
 * statements. Every call a load makes, its statements held to a number; /api/me's answer letter for letter; and an overload "busy".
 */
beforeEach(() => void holdClock());
afterEach(() => void vi.useRealTimers());

/** The live hub, answering nothing in particular: presence goes to it, never to D1, as on the live site. */
const LIVE = { idFromName: () => "hub", get: () => new Proxy({}, { get: (_t, k) => (k === "then" ? undefined : async () => ({})) }) };

/** The queues and rooms, answering a code to anything asked: what they do is their own tests'. */
const QUEUE = { idFromName: () => "queue", get: () => new Proxy({}, { get: (_t, k) => (k === "then" ? undefined : async () => ({ code: "ABCDE" })) }) };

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
    const after: Promise<unknown>[] = [];
    const res = await (worker as unknown as { fetch(r: Request, e: unknown, c: unknown): Promise<Response> }).fetch(req, { DB, LIVE, MATCHMAKER: QUEUE, LOBBIES: QUEUE, DUELS: QUEUE, SQUADS: QUEUE, PARTIES: QUEUE, AUTOCHESS: QUEUE, TEST_SWITCHES: "1", ...env }, { waitUntil: (p: Promise<unknown>) => void after.push(p.catch(() => undefined)) });
    const body = await res.text();
    // (What it does once it has answered counts too. Not the presence's own wait, which is its next batch's: presence.ts.)
    await Promise.race([Promise.all(after), new Promise((done) => setTimeout(done, 20))]);
    return { status: res.status, res, body };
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

  it("an admin's answer reads their test ladder in a trip it makes already", async () => {
    const { db, call, n } = await world();
    const boss = await signedIn(db, "boss", "Cy", ADMIN);
    const ladder = async (on: number | null) => (await db.sql.run("UPDATE users SET test_ladder = ? WHERE id = 'boss'", on), JSON.parse((await call("GET", "/api/me", boss)).body).testLadder);
    await call("GET", "/api/me", boss);
    expect([await ladder(null), await ladder(1)]).toEqual([false, true]);
    expect(n.trips).toBeLessThanOrEqual(4);
  });

  it("an account made since TUTORIAL.newFrom counts as new to the tutorials; on a test server every account does", async () => {
    const waiting = async (env: Record<string, unknown>, madeAt?: number) => {
      const { db, call } = await world(env);
      const who = await signedIn(db, "fresh", "Ann", "ann@example.com");
      if (madeAt) await db.sql.run("UPDATE users SET created_at = ? WHERE id = 'fresh'", madeAt);
      return JSON.parse((await call("GET", "/api/me", who)).body).tutorialsWaiting;
    };
    expect(await waiting({ TEST_SWITCHES: "1" })).toEqual(["crowd", "tower"]);
    for (const TEST_SWITCHES of [undefined, "0"]) {
      expect(await waiting({ TEST_SWITCHES }, TUTORIAL.newFrom! - 1)).toBeUndefined();
      expect(await waiting({ TEST_SWITCHES }, TUTORIAL.newFrom!)).toEqual(["crowd", "tower"]);
    }
  });
});

describe("what an arrival asks of D1", () => {
  // (Statements, exactly: a new account's first ask, then any later one, on an instance that hasn't seen the player. A change that adds one
  // fails here: join it to a read the call makes already (reads.ts), and where that can't be, raise the number with the reason in the PR. One
  // that takes some away lowers it, so the next can't put them back unseen. Dec 21; the numbers before and since: reports/load/arrival-2026-12-23.md.)
  const CALLS = [
    // Home.
    ["GET", "/api/auth/config", 1, 1],
    ["GET", "/api/status", 1, 1],
    // (Two more since Jan 1, in the same trips: the tutorials are on, so the Welcome Chest and the tutorials' crates are read for everyone. A
    // new account's first ask makes them twice, for its gifts are written in between.)
    // (And three more, in the same trip: the blacksmith is open, so your etchings, forges and Forge Crate are read with the locker.)
    ["POST", "/api/me?settle=1", 36, 22],
    ["GET", "/api/events", 3, 3],
    // (One more the first time, since Jan 1: the Item Forger is dealt, once per account.)
    ["GET", "/api/quests", 10, 3],
    ["GET", "/api/friends", 4, 4],
    ["GET", "/api/tower", 4, 4],
    ["GET", "/api/live?doing=home", 1, 1],
    // The trade page and the winter dungeon's door.
    ["GET", "/api/trades", 4, 4],
    ["GET", "/api/dungeon/run?dungeon=holiday", 2, 2],
    // PLAY, and a lobby looked at before it's joined (its socket's reads: looks-from-locker.test.ts).
    ["POST", "/api/play", 6, 6],
    ["POST", "/api/squads/play", 6, 6],
    // (One more since Jan 1: the etchings on what you wear, for the other player to see.)
    ["POST", "/api/1v1/play", 13, 13],
    ["POST", "/api/1v1/play?ticket=abcdefgh-1234", 7, 7],
    ["POST", "/api/autochess/play", 7, 7],
    ["GET", "/api/lobby/ABCDE", 1, 1],
  ] as const;
  it("each call's statements, on an instance that hasn't seen the player", async () => {
    const { db, call, n } = await world();
    const who = await signedIn(db, "fresh", "Ann", "a@example.com");
    for (const again of [0, 1] as const) {
      const asked: string[] = [];
      for (const [method, path] of CALLS) {
        newInstance("fresh", who);
        const r = await call(method, path, who, method === "POST" ? {} : undefined);
        expect(r.status, `${path}: ${r.body}`).toBe(200);
        asked.push(`${path}: ${n.statements}`);
      }
      expect(asked).toEqual(CALLS.map(([, path, first, later]) => `${path}: ${again ? later : first}`));
    }
  });
  it("/api/me in 3 trips for an account with a bit of everything (each of its top ranks' places is one more read)", async () => {
    const { db, call, n } = await world();
    const who = await signedIn(db, "full", "Bo", "b@example.com");
    everything(db, "full");
    await call("POST", "/api/me?settle=1", who);
    newInstance("full", who);
    await call("POST", "/api/me?settle=1", who);
    expect([n.statements, n.trips].join("/")).toBe("23/3");
  });
  it("the calls home waits on, in trips: the session's read, then one more", async () => {
    const { db, call, n } = await world();
    const who = await signedIn(db, "full", "Bo", "b@example.com");
    everything(db, "full");
    for (const path of ["/api/friends", "/api/tower"]) {
      newInstance("full", who);
      expect((await call("GET", path, who)).status).toBe(200);
      expect([path, n.trips]).toEqual([path, 2]);
    }
  });
  it("1 v 1 PLAY refused for a lockout leaves a former admin's test ladder and rank as they are; the next search let in puts them back to the start", async () => {
    const { db, call } = await world();
    const who = await signedIn(db, "x", "Ann", "x@example.com");
    db.db.exec("UPDATE users SET test_ladder = 1 WHERE id = 'x'");
    put(db, "ranked_1v1", { user_id: "x", rating: 2900, rd: 40, games: 40, wins: 40, losses: 0, draws: 0, ladder: 2900, last_at: NOW - 9e6, peak: 2900, streak: 4 });
    for (let i = 0; i < 12; i++) put(db, "ranked_conduct", { user_id: "x", match_id: `m${i}`, at: NOW - i * 60_000, mode: "1v1", kind: "dodge", games: 5, rp: 0, nonce: "n" });
    const now = () => [db.db.prepare("SELECT test_ladder FROM users WHERE id = 'x'").get()!.test_ladder, db.db.prepare("SELECT COUNT(*) AS n FROM ranked_1v1 WHERE user_id = 'x'").get()!.n];
    expect((await call("POST", "/api/1v1/play", who, {})).status).toBe(403);
    expect(now()).toEqual([1, 1]);
    db.db.exec("DELETE FROM ranked_conduct WHERE user_id = 'x'");
    expect((await call("POST", "/api/1v1/play", who, {})).status).toBe(200);
    expect(now()).toEqual([null, 0]);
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
    for (let trip = 1; trip <= 3; trip++) {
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
    expect(seen).toEqual([200, 503, 503]);
  });
  it("a first load refused at any trip, then asked again: the same account as if nothing had happened, its Welcome Crate granted once", async () => {
    for (let trip = 2; trip <= 6; trip++) {
      const { db, call, n } = await world();
      const who = await signedIn(db, "fresh", "Ann", "a@example.com");
      n.fail = (at) => (at === trip ? OVERLOADED : null);
      const r = await call("POST", "/api/me?settle=1", who);
      expect(r.status, `trip ${trip}`).toBe(503);
      n.fail = null;
      const me = JSON.parse((await call("POST", "/api/me?settle=1", who)).body) as { locker: { welcome: { unopened: number } } };
      expect(me.locker.welcome.unopened).toBe(1);
      expect(db.db.prepare("SELECT COUNT(*) AS n FROM welcome_crates").get()).toEqual({ n: 1 });
      // (And its Welcome Champion Capsule.)
      expect(db.db.prepare("SELECT COUNT(*) AS n FROM champion_capsules").get()).toEqual({ n: 1 });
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
    // (1 v 1 and Auto chess: the search goes on, with no ticket, as their queues know only the ones they made. One already held is asked about
    // again before its queue would drop it.)
    for (const path of ["/api/1v1/play", "/api/autochess/play"])
      for (const [query, most] of [["", CAPACITY.overload.retry.maxMs * 1.5], ["?ticket=abcdefgh-1234", 5000]] as const) {
        const r = await call("POST", path + query, who);
        const a = JSON.parse(r.body) as { retryMs: number };
        expect([path, r.status, a]).toEqual([path, 200, { busy: true, message: expect.any(String), retryMs: expect.any(Number) }]);
        expect(a.retryMs).toBeLessThanOrEqual(most);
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

describe("the session read once a request (Dec 22)", () => {
  const FRIENDS = "/api/friends";
  /** The statements that read a session in the last call. */
  const watch = (n: { fail: ((trip: number, sqls: string[]) => string | null) | null }, refuse = false) => {
    const reads: string[] = [];
    n.fail = (_, sqls) => {
      const s = sqls.filter((q) => /^SELECT .* FROM sessions/.test(q));
      reads.push(...s);
      return refuse && s.length ? OVERLOADED : null;
    };
    return reads;
  };
  it("a call reads it once, whether the ban gate's answer is kept or has run out, and answers the same", async () => {
    const { db, call, n } = await world();
    const who = await signedIn(db, "a", "Ann", "a@example.com");
    for (const path of [FRIENDS, "/api/events", "/api/quests", "/api/ladder?mode=1v1", "/api/me"]) {
      newInstance("a", who);
      let reads = watch(n);
      const gate = await call("GET", path, who);
      expect([path, gate.status, reads.length]).toEqual([path, 200, 1]);
      expect(reads[0]).toMatch(/fairplay_cases/);
      reads = watch(n);
      const kept = await call("GET", path, who);
      expect([path, reads.length]).toEqual([path, 1]);
      expect(reads[0]).not.toMatch(/fairplay_cases/);
      expect(kept.body).toBe(gate.body);
    }
  });
  it("signed out, signed out everywhere, expired, banned or closed: refused on the very next call here, whether the gate's answer is kept or not", async () => {
    // (One database, an account a case: making its tables is most of a case's time, about 0.1 s each. Dec 22.)
    const { db, call } = await world();
    for (const how of ["signed out", "everywhere", "expired", "banned", "closed"] as const)
      for (const kept of [true, false]) {
        const id = `${how.replace(" ", "-")}-${kept}`;
        const who = await signedIn(db, id, "Ann", `${id}@example.com`);
        const other = `hc_session=${await createSession(db.sql, id, NOW)}`;
        expect((await call("GET", FRIENDS, who)).status).toBe(200);
        const by = async (path: string, cookie: string) => expect((await call("POST", path, cookie, {})).status).toBe(200);
        if (how === "signed out") await by("/api/auth/logout", who);
        if (how === "everywhere") await by("/api/auth/logout/everywhere", other);
        if (how === "expired") db.db.prepare("UPDATE sessions SET expires_at = ? WHERE user_id = ?").run(NOW - 1, id);
        if (how === "banned") await setCase(db.sql, id, "banned", "admin", "engine moves", NOW);
        if (how === "closed") db.db.prepare("UPDATE users SET closed_at = ? WHERE id = ?").run(NOW, id);
        if (!kept) newInstance(id, who);
        const r = await call("GET", FRIENDS, who);
        expect([401, 403], `${how}, ${kept}: ${r.status} ${r.body}`).toContain(r.status);
        expect(r.res.headers.has("x-hc-banned"), how).toBe(how === "banned");
        // (The ban's answer above ended the session too: a guest from here, without the browser's mark, which this test doesn't carry.)
        expect(JSON.parse((await call("GET", "/api/me", who)).body), how).toMatchObject({ user: { id: "guest", signedIn: false } });
      }
  });
  it("a call read while its session is ending: once it has ended, the old cookie is refused at once, on a call that keeps the account too", async () => {
    const ONLINE = "/api/friends/online";
    const { db, call, n } = await world();
    await signedIn(db, "barred", "Cy", "c@example.com");
    await setCase(db.sql, "barred", "banned", "admin", "engine moves", NOW);
    const ends = {
      "sign-out": (who: string) => call("POST", "/api/auth/logout", who, {}),
      "sign out everywhere": (who: string) => call("POST", "/api/auth/logout/everywhere", who, {}),
      "a new sign-in": (who: string, id: string) => {
        put(db, "email_codes", { email: `${id}@example.com`, code_hash: "", code_seed: "s", code_long: 0, expires_at: NOW + 600_000, attempts: 0, sent_at: NOW, hour_start: NOW, sends_this_hour: 1 });
        return codeHash("k", `${id}@example.com`, "123456").then((hash) => {
          db.db.prepare("UPDATE email_codes SET code_hash = ? WHERE email = ?").run(hash, `${id}@example.com`);
          return call("POST", "/api/auth/email/verify", who, { email: `${id}@example.com`, code: "123456" });
        });
      },
      "the ban's answer": (who: string) => call("GET", "/api/friends", `${who}; hc_banned=barred`),
    };
    const after: string[] = [];
    for (const [how, end] of Object.entries(ends)) {
      const id = how.replace(/\W/g, "");
      const who = await signedIn(db, id, "Ann", `${id}@example.com`);
      let during = 0;
      n.hold = (sql) => {
        if (!/^DELETE FROM sessions/.test(sql) || during) return null;
        during = 1;
        newInstance(id, who);
        return call("GET", ONLINE, who).then((r) => void (during = r.status));
      };
      expect((await end(who, id)).status, how).toBe(how === "the ban's answer" ? 403 : 200);
      n.hold = null;
      expect([how, during]).toEqual([how, 200]);
      after.push(`${how}: ${(await call("GET", ONLINE, who)).status}`);
    }
    // (403: the guest gate's, as the ban's answer forgets that this session was signed in.)
    expect(after).toEqual(["sign-out: 401", "sign out everywhere: 401", "a new sign-in: 401", "the ban's answer: 403"]);
  });
  it("the live line's own read of a session, back after that session ended: not kept", async () => {
    const { db } = await world();
    const token = (await signedIn(db, "a", "Ann", "a@example.com")).split("=")[1]!;
    const late: Sql = { ...db.sql, first: async (q, ...p) => { const row = await db.sql.first(q, ...p); await endSession(db.sql, token); forgetToken(token); return row as never; } };
    expect(await cachedUserId(late, token, NOW)).toBe("a");
    expect(await cachedUserId(db.sql, token, NOW)).toBeNull();
  });
  it("a sign-in in a request that carried another account's session: the new account's answer, the old session ended", async () => {
    const { db, call } = await world();
    const ann = await signedIn(db, "a", "Ann", "a@example.com");
    await signedIn(db, "b", "Bo", "b@example.com");
    put(db, "email_codes", { email: "b@example.com", code_hash: await codeHash("k", "b@example.com", "123456"), code_seed: "s", code_long: 0, expires_at: NOW + 600_000, attempts: 0, sent_at: NOW, hour_start: NOW, sends_this_hour: 1 });
    const r = await call("POST", "/api/auth/email/verify", ann, { email: "b@example.com", code: "123456" });
    expect(JSON.parse(r.body)).toMatchObject({ user: { id: "b" } });
    expect((await call("GET", FRIENDS, ann)).status).not.toBe(200);
  });
  it("the gate's read is its own request's, handed on once, and never used after a session ended", async () => {
    const { db } = await world();
    const token = (await signedIn(db, "a", "Ann", "a@example.com")).split("=")[1]!;
    const asks = async () => {
      newInstance("a", `hc_session=${token}`);
      const request = new Request("https://hunchess.com/", { headers: { cookie: `hc_session=${token}` } });
      expect(await banGate(db.sql, db.d1, request, NOW)).toBeNull();
      return request;
    };
    const ask = async (r: Request, t = token) => (await userOfRequest(db.sql, r, t, NOW, () => undefined))?.id ?? null;
    const stranger = await createSession(db.sql, "nobody", NOW);
    const drop = async () => db.db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(await sha256(token));
    // (The row goes as another instance would end it, so only a read of its own can tell.)
    const [first, twin] = [await asks(), new Request("https://hunchess.com/", { headers: { cookie: `hc_session=${token}` } })];
    const wrong = await asks();
    const late = await asks();
    await drop();
    expect(await ask(twin), "another request with the same token").toBeNull();
    expect(await ask(wrong, stranger), "another token").toBeNull();
    expect(await ask(first), "its own").toBe("a");
    expect(await ask(first), "asked again").toBeNull();
    // (Any session ended here, even before the request's first ask.)
    await endSession(db.sql, stranger);
    expect(await ask(late), "a session ended since").toBeNull();
  });
  it("a session that ends while the gate's read is on its way back, whatever ends it: the row isn't used", async () => {
    const ends = {
      "signed out": (sql: Sql, token: string) => endSession(sql, token),
      "the ban's answer": (sql: Sql, token: string) => banAnswer(sql, token, "a"),
      "account deleted": async (sql: Sql) => deleteAccount(sql, (await getUser(sql, "a"))!, NOW),
      "a resident signed in again": (sql: Sql) => residentSession(sql, new Request("https://hunchess.com/"), "a", NOW),
    };
    for (const [how, end] of Object.entries(ends)) {
      const { db } = await world();
      const cookie = await signedIn(db, "a", "Ann", "a@example.com");
      const token = cookie.split("=")[1]!;
      newInstance("a", cookie);
      const request = new Request("https://hunchess.com/", { headers: { cookie } });
      let raced = 0;
      const slow: Sql = {
        ...db.sql,
        first: async <T>(q: string, ...p: unknown[]) => {
          const row = await db.sql.first<T>(q, ...(p as never[]));
          if (/FROM sessions .*fairplay_cases/.test(q)) (raced++, await end(db.sql, token));
          return row;
        },
      };
      expect(await banGate(slow, db.d1, request, NOW), how).toBeNull();
      expect(raced, how).toBe(1);
      expect(await userOfRequest(db.sql, request, token, NOW, () => undefined), how).toBeNull();
    }
  });
  it("the gate's read refused: the request goes on and the account is read for itself; an overload there too is \"busy\", and the player is still signed in", async () => {
    const { db, call, n } = await world();
    const who = await signedIn(db, "a", "Ann", "a@example.com");
    n.fail = (trip) => (trip === 1 ? OVERLOADED : null);
    expect((await call("GET", FRIENDS, who)).status).toBe(200);
    for (const path of [FRIENDS, "/api/me", "/api/events"]) {
      newInstance("a", who);
      expect(watch(n, true)).toEqual([]);
      const r = await call("GET", path, who);
      expect([path, r.status, JSON.parse(r.body).busy]).toEqual([path, 503, true]);
      expect(r.res.headers.getSetCookie().filter((c) => c.startsWith("hc_session"))).toEqual([]);
    }
    n.fail = null;
    expect((await call("GET", FRIENDS, who)).status).toBe(200);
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
