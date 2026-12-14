import { afterEach, describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
import { QUICK_CHAT, XP, crateDef, defaultChatPicks, itemDef, ownedChatPacks } from "@chessroyale/core";
import {
  createSession,
  getUser,
  isPixelIcon,
  buyItem,
  setChatPicks,
  createGuest,
  equipItem,
  shopState,
  ensureSchema,
  profile,
  publicProfile,
  recordResult,
  signInWithIdentity,
  startEmailCode,
  updateProfile,
  userFromToken,
  verifyEmailCode,
  type Sql,
} from "../src/accounts.ts";
import { handleAccountApi, isSignedIn, signInRequired } from "../src/api.ts";
import { deleteLockerItems, equipLocker, lockerState, looksOf, openCrate } from "../src/locker.ts";
import { stockCrates } from "./memory-db.ts";
import { soloLog } from "./solo-log.ts";

// node:sqlite through require (Vite doesn't know it as a built-in yet).
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");

/** The SQL interface over an in-memory SQLite (stands in for D1). */
function memorySql(): Sql {
  const db = new DatabaseSync(":memory:");
  return {
    async run(sql, ...p) {
      db.prepare(sql).run(...(p as never[]));
    },
    async first(sql, ...p) {
      return (db.prepare(sql).get(...(p as never[])) ?? null) as never;
    },
    async all(sql, ...p) {
      return db.prepare(sql).all(...(p as never[])) as never;
    },
    async batch(statements) {
      for (const s of statements) db.prepare(s.sql).run(...(s.params as never[]));
    },
  };
}

/** A fake D1 binding over the same in-memory SQLite, for the HTTP handler. */
function memoryD1(): D1Database {
  const db = new DatabaseSync(":memory:");
  const stmt = (sql: string, params: unknown[] = []) => ({
    bind: (...p: unknown[]) => stmt(sql, p),
    run: async () => (db.prepare(sql).run(...(params as never[])), { success: true }),
    first: async () => db.prepare(sql).get(...(params as never[])) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...(params as never[])) }),
  });
  return {
    prepare: (sql: string) => stmt(sql),
    // (Each statement runs as it's called, in order, so nothing comes between them.)
    batch: async (stmts: { run(): Promise<unknown> }[]) => Promise.all(stmts.map((s) => s.run())),
  } as unknown as D1Database;
}

describe("accounts", () => {
  it("guest accounts, sessions, profile edits", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user, token } = await createGuest(sql, 1000, "  Eric  ");
    expect(user.name).toBe("Eric");
    expect((await userFromToken(sql, token, 2000))!.id).toBe(user.id);
    expect(await userFromToken(sql, "nope", 2000)).toBeNull();
    const u = await updateProfile(sql, user.id, { name: "Hunter", icon: "🦁" });
    expect([u.name, u.icon]).toEqual(["Hunter", "🦁"]);
    expect((await updateProfile(sql, user.id, { icon: "not-an-icon" })).icon).toBe("🦁");
  });

  it("profile stats from results", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000);
    await recordResult(sql, user.id, { mode: "classic", online: false, placement: 1, players: 64, rating: 1700 }, 2000);
    await recordResult(sql, user.id, { mode: "crowd", online: true, placement: 30, players: 100, team: "w", teamWon: true, rating: 1650, ranked: true }, 3000);
    await recordResult(sql, user.id, { mode: "crowd", online: true, placement: 3, players: 100, team: "w", teamWon: false }, 4000);
    const p = await profile(sql, user);
    expect(p.stats.all).toMatchObject({ matches: 3, wins: 1, finals: 2, best: 1, avgPlacement: 11.3, teamWins: 1 });
    expect(p.stats.crowd.matches).toBe(2);
    expect(p.recent[0]!.placement).toBe(3);
    // Your rating is your latest ranked one: the solo game (all bots) counts in the stats, not for ranking.
    expect(p.rating).toBe(1650);
  });

  it("profile reads each mode's sums, the latest rating and the 10 latest results, never every result (the outside audit of Dec 4, finding 6)", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000);
    const modes = ["classic", "crowd", "boss", "squads"] as const;
    const made: { mode: string; placement: number; teamWon: boolean | null }[] = [];
    for (let i = 0; i < 300; i++) {
      const r = { mode: modes[i % 4]!, placement: 1 + ((i * 7) % 40), teamWon: i % 3 === 0 ? true : i % 3 === 1 ? false : null };
      made.push(r);
      await recordResult(sql, user.id, { mode: r.mode, online: i % 2 === 0, placement: r.placement, players: 64, ...(r.teamWon === null ? {} : { teamWon: r.teamWon }), ...(i === 290 ? { rating: 1712, ranked: true } : {}) }, 2000 + i);
    }
    let rowsRead = 0;
    const counted: Sql = {
      ...sql,
      first: async (q, ...p) => {
        const r = await sql.first(q, ...p);
        if (/FROM results/.test(q) && r) rowsRead++;
        return r as never;
      },
      all: async (q, ...p) => {
        const rs = await sql.all(q, ...p);
        if (/FROM results/.test(q)) rowsRead += rs.length;
        return rs as never;
      },
    };
    const p = await profile(counted, user);
    // (Each mode's sums, the rating, the 10 latest; and the Welcome Crate's one count: welcome.ts FINISHED_GAMES_SQL.)
    expect(rowsRead).toBeLessThanOrEqual(4 + 1 + 10 + 1);
    const expected = (rs: typeof made) => ({
      matches: rs.length,
      wins: rs.filter((r) => r.placement === 1).length,
      finals: rs.filter((r) => r.placement <= 4).length,
      avgPlacement: Math.round((rs.reduce((s, r) => s + r.placement, 0) / rs.length) * 10) / 10,
      best: Math.min(...rs.map((r) => r.placement)),
      teamWins: rs.filter((r) => r.teamWon === true).length,
    });
    expect(p.stats.all).toEqual(expected(made));
    expect(p.stats.crowd).toEqual(expected(made.filter((r) => r.mode === "crowd")));
    expect(p.recent.map((r) => r.playedAt)).toEqual(Array.from({ length: 10 }, (_, i) => 2299 - i));
    expect(p.rating).toBe(1712);
  });

  it("a result keeps a side's letter and a finite average only (the outside audit of Dec 4, pass 2a, finding 3: they were bound raw)", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000);
    const junk = { mode: "classic", online: false, placement: 1, players: 64 } as const;
    await recordResult(sql, user.id, { ...junk, team: "x".repeat(200_000) as never, avgScore: "y".repeat(200_000) as never }, 2000);
    await recordResult(sql, user.id, { ...junk, team: "b", avgScore: 1e300 }, 3000);
    await recordResult(sql, user.id, { ...junk, team: "w", avgScore: 12.5 }, 4000);
    await recordResult(sql, user.id, { ...junk, avgScore: Number.NaN }, 5000);
    expect(await sql.all("SELECT team, avg_score AS avg FROM results WHERE user_id = ? ORDER BY played_at", user.id)).toEqual([
      { team: null, avg: null },
      { team: "b", avg: 1_000_000 },
      { team: "w", avg: 12.5 },
      { team: null, avg: null },
    ]);
  });

  it("keeps with each result whether the player had the eval bar on (unknown from older apps)", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000);
    await recordResult(sql, user.id, { mode: "boss", online: false, placement: 1, players: 1, evalBar: true }, 2000);
    await recordResult(sql, user.id, { mode: "crowd", online: true, placement: 3, players: 100, evalBar: false }, 3000);
    await recordResult(sql, user.id, { mode: "crowd", online: true, placement: 4, players: 100 }, 4000);
    const rows = await sql.all<{ eval_bar: number | null }>("SELECT eval_bar FROM results WHERE user_id = ? ORDER BY played_at", user.id);
    expect(rows.map((r) => r.eval_bar)).toEqual([1, 0, null]);
  });

  it("the Hidden Boss's forms beaten (results.forms_beaten, Nov 26): his fights' rows only; won, all three; else held to 0-2; none known: NULL", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000);
    const his = { mode: "boss" as const, online: true, placement: 1, players: 4, bossId: "recluse" };
    await recordResult(sql, user.id, { ...his, teamWon: false, formsBeaten: 1 }, 2000);
    // (A device's word can't say more than the row can be: a fight not won beat at most two; won beat all three, whatever was sent.)
    await recordResult(sql, user.id, { ...his, online: false, teamWon: false, formsBeaten: 3 }, 3000);
    await recordResult(sql, user.id, { ...his, online: false, teamWon: true, formsBeaten: 0 }, 4000);
    await recordResult(sql, user.id, { ...his, teamWon: null, formsBeaten: -4 }, 5000);
    // (None sent: NULL, as on his rows from before; won without a number: all three.)
    await recordResult(sql, user.id, { ...his, teamWon: false }, 6000);
    await recordResult(sql, user.id, { ...his, teamWon: true }, 7000);
    // (Anyone else's fight, and a Crowd's boss final against him (a 50 v 50 row), keep none.)
    await recordResult(sql, user.id, { ...his, bossId: "gingerbread", teamWon: true, formsBeaten: 2 }, 8000);
    await recordResult(sql, user.id, { ...his, mode: "crowd", teamWon: false, formsBeaten: 2 }, 9000);
    const rows = await sql.all<{ forms_beaten: number | null }>("SELECT forms_beaten FROM results WHERE user_id = ? ORDER BY played_at", user.id);
    expect(rows.map((r) => r.forms_beaten)).toEqual([1, 2, 3, 0, null, 3, null, null]);
    // The profile's recent matches carry it, newest first.
    const p = (await publicProfile(sql, user.id, 10_000))!;
    expect(p.recent.map((r) => r.formsBeaten)).toEqual([null, null, 3, null, 0, 3, 2, 1]);
  });

  it("a solo result from before the ranked rule (ranked NULL, the browser's rating) never counts, and the next schema run fixes a rating it set", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000);
    await recordResult(sql, user.id, { mode: "crowd", online: true, placement: 3, players: 100, rating: 1700, ranked: true }, 2000);
    // An old solo post, as stored before Oct 7 (no `ranked`), with the rating its browser sent; the old rule took it.
    await sql.run("INSERT INTO results (user_id, mode, online, placement, players, rating, played_at) VALUES (?, 'classic', 0, 1, 64, 3000, 3000)", user.id);
    await sql.run("UPDATE users SET rating = 3000 WHERE id = ?", user.id);
    expect((await profile(sql, user)).rating).toBe(1700);
    // The deploy's schema run (a newer schema than the one recorded) gets the stored rating again from online results.
    await sql.run("UPDATE meta SET value = 'older' WHERE key = 'schema'");
    await ensureSchema(sql, {});
    expect((await sql.first<{ rating: number }>("SELECT rating FROM users WHERE id = ?", user.id))!.rating).toBe(1700);
    const pub = (await publicProfile(sql, user.id, 4000))!;
    expect(pub.rating).toBe(1700);
    expect(pub.ratingHistory).toEqual([1700]);
  });

  it("Boss tiers beaten: online raids only (a solo boss win is the browser's word)", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000);
    await recordResult(sql, user.id, { mode: "boss", online: true, placement: 1, players: 50, teamWon: true, bossElo: 1800 }, 2000);
    await recordResult(sql, user.id, { mode: "boss", online: false, placement: 1, players: 1, teamWon: true, bossElo: 3190 }, 3000);
    const pub = (await publicProfile(sql, user.id, 4000))!;
    expect(pub.bossesBeaten).toEqual([1800]);
    expect(pub.boss.bossesBeaten).toBe(1);
  });

  it("signing in: attaches to the guest, or switches to the existing account and brings the guest's results", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const a = await createGuest(sql, 1000);
    const linked = await signInWithIdentity(sql, a.user, "google", "sub-1", { email: "e@x.com" }, 2000);
    expect(linked.id).toBe(a.user.id);
    expect(linked.google_sub).toBe("sub-1");
    expect(linked.email).toBe("e@x.com");
    // A new device: a guest plays a match, then signs in with the same Google account.
    const b = await createGuest(sql, 3000);
    await recordResult(sql, b.user.id, { mode: "classic", online: false, placement: 5, players: 64 }, 3500);
    const back = await signInWithIdentity(sql, b.user, "google", "sub-1", {}, 4000);
    expect(back.id).toBe(a.user.id);
    expect((await profile(sql, back)).stats.all.matches).toBe(1);
    // The email from Google signs in to the same account too.
    const c = await createGuest(sql, 5000);
    expect((await signInWithIdentity(sql, c.user, "email", "e@x.com", {}, 6000)).id).toBe(a.user.id);
  });

  it("a Google account's email is kept however the account was made, and added on the next sign-in if missing", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    // No guest on this device: a new account made by Google keeps the email (normalized).
    const fresh = await signInWithIdentity(sql, null, "google", "sub-2", { email: "Admin@Example.com" }, 1000);
    expect(fresh.email).toBe("admin@example.com");
    // Its name is "Player" until its owner picks one: never from Google or the email address.
    expect(fresh.name).toBe("Player");
    expect((await signInWithIdentity(sql, null, "email", "jane.doe1987@example.com", {}, 1100)).name).toBe("Player");
    // An older Google account saved without its email gets it when it signs in again.
    await sql.run("INSERT INTO users (id, name, google_sub, created_at, last_seen) VALUES ('old', 'Old', 'sub-3', 0, 0)");
    const g = await createGuest(sql, 2000);
    const back = await signInWithIdentity(sql, g.user, "google", "sub-3", { email: "old@example.com" }, 3000);
    expect(back.id).toBe("old");
    expect(back.email).toBe("old@example.com");
    // Never one already used by another account, and never an unverified one (the caller passes null).
    const other = await signInWithIdentity(sql, null, "google", "sub-4", { email: "old@example.com" }, 4000);
    expect(other.email).toBeNull();
    expect((await signInWithIdentity(sql, null, "google", "sub-5", { email: null }, 5000)).email).toBeNull();
  });

  it("email codes: one use, expiry, attempts and rate limits", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const s = await startEmailCode(sql, "a@b.co", 0, "re_test");
    expect(s.ok).toBe(true);
    const code = (s.ok && s.code) || "";
    expect(code).toMatch(/^\d{6}$/);
    expect((await startEmailCode(sql, "a@b.co", 10_000, "re_test")).ok).toBe(false); // too soon
    expect(await verifyEmailCode(sql, "a@b.co", code === "000000" ? "111111" : "000000", 20_000, "re_test")).toBe(false);
    expect(await verifyEmailCode(sql, "a@b.co", code, 20_000, "re_test")).toBe(true);
    expect(await verifyEmailCode(sql, "a@b.co", code, 21_000, "re_test")).toBe(false); // used
    const t = await startEmailCode(sql, "a@b.co", 60_000, "re_test");
    expect(t.ok).toBe(true);
    expect(await verifyEmailCode(sql, "a@b.co", (t.ok && t.code) || "", 60_000 + 11 * 60_000, "re_test")).toBe(false); // expired
    // 5 a hour. (Dec 3: then no email, but the hour's last code still works, so the answer asks for it: no code to send.)
    for (let i = 2; i < 5; i++) expect((await startEmailCode(sql, "a@b.co", 60_000 + i * 40_000, "re_test")).ok).toBe(true);
    expect(await startEmailCode(sql, "a@b.co", 60_000 + 6 * 40_000, "re_test")).toEqual({ ok: true, code: null, again: true, long: false });
  });
});

describe("account API", () => {
  const origin = "https://hunchess.com";
  /** JSON from this site's own page, as the app sends it (the emailed code's routes check both: the review of #687, minor 2). */
  const PAGE = { origin, "content-type": "application/json" };
  const call = async (env: object, path: string, init: RequestInit & { cookie?: string } = {}, fetcher?: typeof fetch) => {
    const headers = new Headers(init.headers);
    if (init.cookie) headers.set("cookie", init.cookie);
    const res = (await handleAccountApi(new Request(origin + path, { ...init, headers }), env as never, fetcher))!;
    // (The session cookie: /api/me also gives a new device its fair-play marker.)
    const set = res.headers.getSetCookie().find((c) => c.startsWith("hc_session=")) ?? null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body: any = res.status === 302 ? null : await res.json().catch(() => null);
    return { res, cookie: set?.split(";")[0] ?? init.cookie, body };
  };

  it("config says what's set up; /api/me answers a guest with no account (Dec 14; made where sign-in isn't set up); email code sign-in works end to end", async () => {
    // (Where sign-in isn't set up, a first visit makes a guest account under the name it asks for.)
    expect((await call({ DB: memoryD1() }, "/api/me?name=Eric")).body.user.name).toBe("Eric");
    const env = { DB: memoryD1(), RESEND_API_KEY: "re_test" };
    expect((await call(env, "/api/auth/config")).body).toEqual({ accounts: true, google: false, email: true, onlineNeedsSignIn: true });
    const me = await call(env, "/api/me?name=Eric");
    expect(me.body.user).toMatchObject({ id: "guest", name: "Guest", signedIn: false });
    let sentCode = "";
    const fakeResend = (async (_url: string, init: RequestInit) => {
      sentCode = /(\d{6}) is your/.exec(JSON.parse(String(init.body)).subject)![1]!;
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;
    // (This device answered the age question "old enough": age-gate.test.ts has the question itself.)
    const answered = `${me.cookie}; hc_age=ok`;
    const start = await call(env, "/api/auth/email/start", { method: "POST", headers: PAGE, body: JSON.stringify({ email: "Eric@Example.com" }), cookie: answered }, fakeResend);
    expect(start.body).toEqual({ ok: true });
    const bad = await call(env, "/api/auth/email/verify", { method: "POST", headers: PAGE, body: JSON.stringify({ email: "eric@example.com", code: "000000" === sentCode ? "111111" : "000000" }), cookie: answered });
    expect(bad.res.status).toBe(400);
    const ok = await call(env, "/api/auth/email/verify", { method: "POST", headers: PAGE, body: JSON.stringify({ email: "eric@example.com", code: sentCode }), cookie: answered });
    expect(ok.body.user.signedIn).toBe(true);
    expect(ok.body.user.email).toBe("eric@example.com");
    // Results go on the profile.
    await call(env, "/api/results", { method: "POST", body: JSON.stringify({ mode: "crowd", placement: 2, players: 100 }), cookie: ok.cookie });
    expect((await call(env, "/api/me", { cookie: ok.cookie })).body.stats.crowd.matches).toBe(1);
  });

  it("PATCH /api/me {pawn} (Eric, Nov 7): white or black is saved and shows on /api/me; anything else is a 400 and nothing changes", async () => {
    const env = { DB: memoryD1() };
    const me = await call(env, "/api/me?name=Painter");
    expect(me.body.user.pawn).toBe("white");
    const black = await call(env, "/api/me", { method: "PATCH", body: JSON.stringify({ pawn: "black" }), cookie: me.cookie });
    expect(black.res.status).toBe(200);
    expect(black.body.user.pawn).toBe("black");
    expect((await call(env, "/api/me", { cookie: me.cookie })).body.user.pawn).toBe("black");
    const bad = await call(env, "/api/me", { method: "PATCH", body: JSON.stringify({ pawn: "green" }), cookie: me.cookie });
    expect(bad.res.status).toBe(400);
    expect((await call(env, "/api/me", { cookie: me.cookie })).body.user.pawn).toBe("black");
  });

  it("HunChess in a name is staff's only (Eric, Nov 27): a guest made with it is Player; a player's PATCH to it is a 400; an admin's goes", async () => {
    const env = { DB: memoryD1(), ADMIN_EMAILS: "boss@example.com" };
    expect((await call(env, "/api/me?name=Hun%20Chess")).body.user.name).toBe("Player");
    const me = await call(env, "/api/me?name=Painter");
    const bad = await call(env, "/api/me", { method: "PATCH", body: JSON.stringify({ name: "HunChess" }), cookie: me.cookie });
    expect(bad.res.status).toBe(400);
    expect((await call(env, "/api/me", { cookie: me.cookie })).body.user.name).toBe("Painter");
  });

  describe("POST /api/results: a solo game's XP (review of #569, Nov 9)", () => {
    const T = Date.UTC(2026, 10, 9, 12, 0);
    afterEach(() => {
      vi.useRealTimers();
    });
    const at = (t: number) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(t);
    };
    // (With the game itself as the app sends it, its turns as many as the moves it says: the server replays it before it pays, Dec 3.)
    const result = (env: object, cookie: string | undefined, body: { moves?: number } & Record<string, unknown>) =>
      call(env, "/api/results", { method: "POST", body: JSON.stringify({ mode: "classic", placement: 1, players: 64, log: soloLog(body.moves ?? 0, "classic"), ...body }), cookie });
    const start = async (env: object, cookie: string | undefined, body: object = {}) =>
      (await call(env, "/api/xp/solo/start", { method: "POST", body: JSON.stringify({ mode: "classic", ...body }), cookie })).body.game as string;

    it("M1: no server-timed game earns nothing (time or win), however many times; a win needs XP.soloWinMinMinutes of the server's time (and a board that shows it: never Classic's)", async () => {
      const env = { DB: memoryD1() };
      at(T);
      const me = await call(env, "/api/me?name=Solo");
      for (let i = 0; i < 3; i++) expect((await result(env, me.cookie, { won: true, moves: 10 })).body).toEqual({ ok: true, xp: null });
      // (A game id the server never gave, or one already ended: the same.)
      expect((await result(env, me.cookie, { game: "0123456789abcdef01", won: true, moves: 10 })).body.xp).toBeNull();
      const a = await start(env, me.cookie);
      at(T + 1_000);
      expect((await result(env, me.cookie, { game: a, won: true, moves: 10 })).body.xp).toMatchObject({ after: 0, parts: [] });
      expect((await result(env, me.cookie, { game: a, won: true, moves: 10 })).body.xp).toBeNull();
      // (Under the floor: the minutes, no win; at it: both.)
      const b = await start(env, me.cookie);
      at(T + 1_000 + (XP.soloWinMinMinutes - 1) * 60_000 + 59_000);
      expect((await result(env, me.cookie, { game: b, won: true, moves: 10 })).body.xp.parts).toEqual([{ label: `${XP.soloWinMinMinutes - 1} min`, xp: (XP.soloWinMinMinutes - 1) * XP.perMinute }]);
      // (At the floor, a boss battle its board shows won (a mate): both. Classic's win is the device's word, so never paid: the review of
      // #1192, Must 1.)
      // (A quest these games complete adds its own part: the account's quests are a random draw, so they're left out of the comparison.)
      type Part = { label: string; xp: number };
      const noQuest = (parts: Part[]) => parts.filter((p) => p.label !== "Quest");
      const c = await start(env, me.cookie, { mode: "boss" });
      at(Date.now() + XP.soloWinMinMinutes * 60_000);
      const won = (await result(env, me.cookie, { game: c, won: true, moves: 10, mode: "boss", players: 1, log: soloLog(10, "boss", true) })).body.xp.parts as Part[];
      expect(noQuest(won)).toEqual([
        { label: `${XP.soloWinMinMinutes} min`, xp: XP.soloWinMinMinutes * XP.perMinute },
        { label: "Win", xp: XP.win },
      ]);
      const d = await start(env, me.cookie);
      at(Date.now() + XP.soloWinMinMinutes * 60_000);
      const classic = (await result(env, me.cookie, { game: d, won: true, moves: 10 })).body.xp.parts as Part[];
      expect(noQuest(classic)).toEqual([{ label: `${XP.soloWinMinMinutes} min`, xp: XP.soloWinMinMinutes * XP.perMinute }]);
      const quests = [...won, ...classic].filter((p) => p.label === "Quest").reduce((n, p) => n + p.xp, 0);
      expect((await call(env, "/api/me", { cookie: me.cookie })).body.xp).toBe((3 * XP.soloWinMinMinutes - 1) * XP.perMinute + XP.win + quests);
    });

    it("m6: a game the device ended for idling (left) answers \"left\"; an app from before XP stores its moves as NULL", async () => {
      const env = { DB: memoryD1() };
      at(T);
      const me = await call(env, "/api/me?name=Idle");
      const a = await start(env, me.cookie);
      at(T + 12 * 60_000);
      expect((await result(env, me.cookie, { game: a, moves: 14, resigned: false, left: true })).body.xp).toMatchObject({ none: "left", parts: [] });
      await result(env, me.cookie, { mode: "crowd" });
      const rows = await (env.DB as D1Database).prepare("SELECT moves FROM results ORDER BY id").all<{ moves: number | null }>();
      expect(rows.results.map((r) => r.moves)).toEqual([14, null]);
    });

    it("m1: ?xpgame counts the game only where TEST_SWITCHES is on; an admin's elsewhere makes a test game (no XP)", async () => {
      at(T);
      const test = { DB: memoryD1(), TEST_SWITCHES: "1" };
      const t = await call(test, "/api/me?name=Tester");
      const a = await start(test, t.cookie, { xpgame: 12 });
      expect((await result(test, t.cookie, { game: a, moves: 0 })).body.xp.parts).toEqual([{ label: "12 min", xp: 120 }]);
      // (Production: an admin, signed in.)
      const prod = { DB: memoryD1(), RESEND_API_KEY: "re_test", ADMIN_EMAILS: "boss@example.com" };
      const me = await call(prod, "/api/me?name=Admin");
      let code = "";
      const fakeResend = (async (_url: string, init: RequestInit) => {
        code = /(\d{6}) is your/.exec(JSON.parse(String(init.body)).subject)![1]!;
        return new Response("{}", { status: 200 });
      }) as unknown as typeof fetch;
      const answered = `${me.cookie}; hc_age=ok`;
      await call(prod, "/api/auth/email/start", { method: "POST", headers: PAGE, body: JSON.stringify({ email: "boss@example.com" }), cookie: answered }, fakeResend);
      const admin = await call(prod, "/api/auth/email/verify", { method: "POST", headers: PAGE, body: JSON.stringify({ email: "boss@example.com", code }), cookie: answered });
      expect(admin.body.user.signedIn).toBe(true);
      const b = await start(prod, admin.cookie, { xpgame: 12 });
      at(T + 20 * 60_000);
      expect((await result(prod, admin.cookie, { game: b, moves: 30, won: true })).body.xp).toMatchObject({ none: "test", parts: [] });
      expect((await call(prod, "/api/me", { cookie: admin.cookie })).body.xp).toBe(0);
      // (Review of #574, M1: an admin's XP jump is refused off a test server, so no level rewards can be owed from it.)
      expect((await call(prod, "/api/xp/test", { method: "POST", body: JSON.stringify({ xp: 100000 }), cookie: admin.cookie })).res.status).toBe(403);
      expect((await call(test, "/api/xp/test", { method: "POST", body: JSON.stringify({ xp: 1000 }), cookie: t.cookie })).res.status).toBe(200);
    });
  });

  it("POST /api/results: a solo result never becomes your rating, whatever rating (or online, ranked) it claims", async () => {
    const env = { DB: memoryD1() };
    const me = await call(env, "/api/me?name=Solo");
    await call(env, "/api/results", { method: "POST", body: JSON.stringify({ mode: "boss", placement: 1, players: 50, rating: 400, online: true, ranked: true }), cookie: me.cookie });
    const after = await call(env, "/api/me", { cookie: me.cookie });
    expect(after.body.stats.boss.matches).toBe(1);
    // (So a raid, which reads the stored rating as you join, never meets a boss matched to it.)
    expect(after.body.rating).toBeNull();
    expect((await call(env, `/api/profile/${me.body.user.id}`, { cookie: me.cookie })).body.rating).toBeNull();
  });

  it("POST /api/results: a solo fight against the Hidden Boss keeps its forms beaten, held to what the row can be, on the public profile", async () => {
    const env = { DB: memoryD1() };
    const me = await call(env, "/api/me?name=Solo");
    const post = (body: object) => call(env, "/api/results", { method: "POST", body: JSON.stringify({ mode: "boss", placement: 1, players: 1, bossId: "recluse", ...body }), cookie: me.cookie });
    await post({ teamWon: false, formsBeaten: 1 });
    await post({ teamWon: false, formsBeaten: 9 });
    const recent = (await call(env, `/api/profile/${me.body.user.id}`, { cookie: me.cookie })).body.recent as { formsBeaten: number | null }[];
    expect(recent.map((r) => r.formsBeaten)).toEqual([2, 1]);
  });

  it("POST /api/shop/chat: your quick chat picks, saved to your account and on your profile", async () => {
    const env = { DB: memoryD1() };
    const me = await call(env, "/api/me?name=Chatty");
    expect(me.body.shop.chat).toEqual(defaultChatPicks());
    const post = (body: unknown) => call(env, "/api/shop/chat", { method: "POST", body: JSON.stringify(body), cookie: me.cookie });
    const r = await post({ lines: ["push-pawns", "gg", "gk-crown"], emoji: ["px-brilliant"] });
    expect(r.res.status).toBe(200);
    expect(r.body.chat).toEqual({ lines: ["push-pawns", "gg"], emoji: ["px-brilliant"] });
    expect((await call(env, "/api/me", { cookie: me.cookie })).body.shop.chat).toEqual({ lines: ["push-pawns", "gg"], emoji: ["px-brilliant"] });
    expect((await post({ emoji: null })).body.chat.emoji).toEqual(defaultChatPicks().emoji);
    expect((await post("junk")).body.chat.lines).toEqual(["push-pawns", "gg"]);
    // Only for someone with an account on this device.
    expect((await call(env, "/api/shop/chat", { method: "POST", body: "{}" })).res.status).toBe(401);
  });

  it("Google: start redirects with state; the callback checks it and signs in", async () => {
    const env = { DB: memoryD1(), GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret" };
    const me = await call(env, "/api/me");
    // (This device answered the age question "old enough": age-gate.test.ts has the question itself.)
    const answered = `${me.cookie}; hc_age=ok`;
    const start = await call(env, "/api/auth/google/start", { cookie: answered });
    const loc = new URL(start.res.headers.get("location")!);
    expect(loc.origin).toBe("https://accounts.google.com");
    expect(loc.searchParams.get("redirect_uri")).toBe(`${origin}/api/auth/google/callback`);
    const state = loc.searchParams.get("state")!;
    const stateCookie = start.res.headers.get("set-cookie")!.split(";")[0]!;
    const claims = btoa(JSON.stringify({ sub: "g-123", aud: "cid", email: "e@gmail.com", email_verified: true, name: "Eric M" }));
    const fakeGoogle = (async () => new Response(JSON.stringify({ id_token: `x.${claims}.y` }), { status: 200 })) as unknown as typeof fetch;
    // A wrong state is refused.
    const forged = await call(env, `/api/auth/google/callback?state=nope&code=c`, { cookie: `${answered}; ${stateCookie}` }, fakeGoogle);
    expect(forged.res.headers.get("location")).toContain("signin=failed");
    const cb = await call(env, `/api/auth/google/callback?state=${state}&code=c`, { cookie: `${answered}; ${stateCookie}` }, fakeGoogle);
    expect(cb.res.headers.get("location")).toBe(`${origin}/?signin=google`);
    const after = await call(env, "/api/me", { cookie: cb.cookie });
    expect(after.body.user).toMatchObject({ signedIn: true, google: true, email: "e@gmail.com" });
  });

  it("Google sends you back where you started (an invite link), and only to a path on this site", async () => {
    const env = { DB: memoryD1(), GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "secret" };
    const claims = btoa(JSON.stringify({ sub: "g-9", aud: "cid" }));
    const fakeGoogle = (async () => new Response(JSON.stringify({ id_token: `x.${claims}.y` }), { status: 200 })) as unknown as typeof fetch;
    for (const [next, back] of [["/lobby/ABCDE", "/lobby/ABCDE"], ["//evil.example", "/"], ["https://evil.example", "/"]] as const) {
      const me = await call(env, "/api/me");
      const answered = `${me.cookie}; hc_age=ok`;
      const start = await call(env, `/api/auth/google/start?next=${encodeURIComponent(next)}`, { cookie: answered });
      const cookies = start.res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
      const state = new URL(start.res.headers.get("location")!).searchParams.get("state");
      const cb = await call(env, `/api/auth/google/callback?state=${state}&code=c`, { cookie: `${answered}; ${cookies}` }, fakeGoogle);
      expect(cb.res.headers.get("location")).toBe(`${origin}${back}?signin=google`);
    }
  });

  it("online play needs a signed-in account once sign-in is set up", () => {
    expect(signInRequired({})).toBe(false);
    expect(signInRequired({ RESEND_API_KEY: "k" })).toBe(true);
    expect(signInRequired({ GOOGLE_CLIENT_ID: "a" })).toBe(false);
    expect(signInRequired({ GOOGLE_CLIENT_ID: "a", GOOGLE_CLIENT_SECRET: "b" })).toBe(true);
    const base = { id: "u", name: "P", icon: "♟", created_at: 0 };
    expect(isSignedIn(null)).toBe(false);
    expect(isSignedIn({ ...base, email: null, google_sub: null })).toBe(false);
    expect(isSignedIn({ ...base, email: "a@b.co", google_sub: null })).toBe(true);
    expect(isSignedIn({ ...base, email: null, google_sub: "g" })).toBe(true);
  });

  it("without a database, only the config answers", async () => {
    expect((await call({}, "/api/auth/config")).body).toEqual({ accounts: false, google: false, email: false, onlineNeedsSignIn: false });
    expect((await call({}, "/api/me")).res.status).toBe(503);
  });

  it("the shop: starters for everyone, get (free while testing) and equip, and a guest's items follow them when they sign in", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user: guest } = await createGuest(sql, 1000, "Guest");
    // Everyone starts with the starters, equipped.
    let shop = await shopState(sql, guest.id);
    expect(shop.equipped).toEqual({ king: "king-holy" });
    expect(shop.owned).toEqual(expect.arrayContaining(["king-holy"]));
    expect(shop.owned).not.toContain("king-storm");
    expect(shop.coins).toBe(0);
    // You can't equip what you don't own, or anything not in the shop.
    expect(await equipItem(sql, guest.id, "king-storm")).toEqual({ ok: false, message: "Get it first." });
    expect((await buyItem(sql, guest.id, "king-nope", 1100)).ok).toBe(false);
    // Get it (free while testing), then equip it (the locker does that, with the crate items).
    const bought = await buyItem(sql, guest.id, "king-storm", 1100);
    expect(bought.ok && bought.shop.owned).toContain("king-storm");
    const eq = await equipItem(sql, guest.id, "king-storm");
    expect(eq.ok && eq.shop.equipped.king).toBe("king-storm");
    await buyItem(sql, guest.id, "king-void", 1200);
    // The profile carries it, so a match knows your look.
    expect((await profile(sql, guest)).shop.equipped).toEqual({ king: "king-storm" });
    // An existing account keeps its own choices; the guest's items join it.
    const account = await signInWithIdentity(sql, null, "email", "owner@example.com", {}, 1300);
    await buyItem(sql, account.id, "king-hellfire", 1300);
    await equipItem(sql, account.id, "king-hellfire");
    const merged = await signInWithIdentity(sql, guest, "email", "owner@example.com", {}, 1400);
    expect(merged.id).toBe(account.id);
    shop = await shopState(sql, account.id);
    expect(shop.owned).toEqual(expect.arrayContaining(["king-void", "king-storm", "king-hellfire"]));
    expect(shop.equipped).toEqual({ king: "king-hellfire" });
    expect((await shopState(sql, guest.id)).owned).not.toContain("king-void");
  });

  it("the old pawn hats (now Beta crate items): stored from testing, they're simply gone, and nothing breaks", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000, "Guest");
    // Owned and worn before the move, the way the shop stored them.
    for (const id of ["hat-party", "hat-none", "king-void"]) await sql.run("INSERT INTO inventory (user_id, item_id, acquired_at) VALUES (?, ?, 900)", user.id, id);
    await sql.run("INSERT INTO equipped (user_id, slot, item_id) VALUES (?, 'hat', 'hat-party')", user.id);
    await sql.run("INSERT INTO equipped (user_id, slot, item_id) VALUES (?, 'king', 'king-void')", user.id);
    const shop = await shopState(sql, user.id);
    expect(shop.equipped).toEqual({ king: "king-void" });
    expect(shop.owned).not.toContain("hat-party");
    expect((await buyItem(sql, user.id, "hat-crown", 1000)).ok).toBe(false);
    expect((await equipItem(sql, user.id, "hat-party")).ok).toBe(false);
    // The profile doesn't carry a hat any more; a crate head item is what's on the head.
    await sql.run("INSERT INTO items (id, user_id, def, color, blemish, seed, crate, created_at) VALUES ('party-1', ?, 'party-hat', 'red', 40, 7, 'beta-001', 900)", user.id);
    const on = await equipLocker(sql, user.id, "head", "party-1");
    expect(on.ok && on.locker.look.head?.def).toBe("party-hat");
    const pub = await publicProfile(sql, user.id, 1000);
    expect(pub && "hat" in pub).toBe(false);
    expect(pub?.look.head?.def).toBe("party-hat");
  });

  it("an outfit (Nov 10): worn in its own slot over the rest, which stay equipped underneath and come back when it's off", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000, "Guest");
    const add = (id: string, def: string) => sql.run("INSERT INTO items (id, user_id, def, color, blemish, seed, crate, created_at) VALUES (?, ?, ?, 'yellow', 20, 7, 'beta-001', 900)", id, user.id, def);
    await add("hat", "top-hat");
    await add("banana", "banana-suit");
    await equipLocker(sql, user.id, "head", "hat");
    expect((await equipLocker(sql, user.id, "head", "banana")).ok).toBe(false);
    const on = await equipLocker(sql, user.id, "outfit", "banana");
    if (!on.ok) throw new Error(on.message);
    expect(on.locker.equipped).toEqual({ head: "hat", outfit: "banana" });
    expect([on.locker.look.outfit?.def, on.locker.look.head?.def]).toEqual(["banana-suit", "top-hat"]);
    expect((await looksOf(sql, [user.id])).get(user.id)?.outfit?.def).toBe("banana-suit");
    const off = await equipLocker(sql, user.id, "outfit", null);
    expect(off.ok && off.locker.equipped).toEqual({ head: "hat" });
  });

  it("deleting crate items: your own only, for good, taken off first if worn", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000, "Guest");
    const { user: other } = await createGuest(sql, 1000, "Other");
    const add = (id: string, userId: string, blemish: number) =>
      sql.run("INSERT INTO items (id, user_id, def, color, blemish, seed, crate, created_at) VALUES (?, ?, 'santa-beard', 'red', ?, 7, 'winter-1', 900)", id, userId, blemish);
    await add("a", user.id, 10);
    await add("b", user.id, 40);
    await add("c", user.id, 70);
    await add("theirs", other.id, 5);
    await equipLocker(sql, user.id, "face", "b");
    expect((await deleteLockerItems(sql, user.id, "b")).ok).toBe(false);
    expect((await deleteLockerItems(sql, user.id, [])).ok).toBe(false);
    const r = await deleteLockerItems(sql, user.id, ["b", "c", "theirs"]);
    if (!r.ok) throw new Error(r.message);
    expect(r.locker.items.map((i) => i.id)).toEqual(["a"]);
    expect(r.locker.equipped.face).toBeUndefined();
    expect((await lockerState(sql, other.id)).items.map((i) => i.id)).toEqual(["theirs"]);
  });

  it("chat packs: the free ones everyone has; a pack you get is yours to use (nothing to equip) and follows you when you sign in", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user: guest } = await createGuest(sql, 1000, "Guest");
    let shop = await shopState(sql, guest.id);
    expect(shop.owned).toEqual(expect.arrayContaining(["chat-basics", "chat-emoji-basics"]));
    expect(shop.owned).not.toContain("chat-godking");
    expect(ownedChatPacks(shop.owned)).toEqual(["basics", "emoji-pixel"]);
    const got = await buyItem(sql, guest.id, "chat-godking", 1100);
    expect(got.ok && got.shop.owned).toContain("chat-godking");
    // Equipping a pack changes nothing: the equipped slots are the King's and the hat's.
    const eq = await equipItem(sql, guest.id, "chat-godking");
    expect(eq.ok && eq.shop.equipped).toEqual({ king: "king-holy" });
    shop = await shopState(sql, guest.id);
    expect(ownedChatPacks(shop.owned)).toEqual(["basics", "emoji-pixel", "godking"]);
    const account = await signInWithIdentity(sql, guest, "email", "chatty@example.com", {}, 1200);
    expect(ownedChatPacks((await shopState(sql, account.id)).owned)).toContain("godking");
  });

  it("quick chat picks: the defaults until chosen; cleaned, in order, capped; a pack fills empty slots; they follow you when you sign in", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user: guest } = await createGuest(sql, 1000, "Guest");
    // New (and existing) players: the defaults, in the shop state the profile and the match read.
    expect((await shopState(sql, guest.id)).chat).toEqual(defaultChatPicks());
    expect((await profile(sql, guest)).shop.chat).toEqual(defaultChatPicks());
    // Chosen: kept in their order; unknown ids, the other kind, repeats and lines from packs they don't own dropped.
    let shop = await setChatPicks(sql, guest.id, { lines: ["rematch", "gg", "free text!", "px-brilliant", "gg", "gk-crown", "push-pawns"] });
    expect(shop.chat.lines).toEqual(["rematch", "gg", "push-pawns"]);
    expect(shop.chat.emoji).toEqual(defaultChatPicks().emoji);
    // At most the caps.
    shop = await setChatPicks(sql, guest.id, { emoji: ["px-brilliant", "px-blunder"] });
    expect(shop.chat).toEqual({ lines: ["rematch", "gg", "push-pawns"], emoji: ["px-brilliant", "px-blunder"] });
    const tooMany = await setChatPicks(sql, guest.id, { lines: defaultChatPicks().lines.concat(["rematch", "hi-all", "lets-go"]) });
    expect(tooMany.chat.lines).toHaveLength(QUICK_CHAT.maxLines);
    // Junk changes nothing; null puts a kind back to the defaults.
    expect((await setChatPicks(sql, guest.id, { lines: "gg", emoji: 3 })).chat).toEqual(tooMany.chat);
    shop = await setChatPicks(sql, guest.id, { lines: ["gg", "wow"] });
    expect(shop.chat.lines).toEqual(["gg", "wow"]);
    // Getting a pack: its lines go into the empty slots (in its order, up to the cap).
    let got = await buyItem(sql, guest.id, "chat-godking", 1100);
    expect(got.ok && got.shop.chat.lines).toEqual(["gg", "wow", "gk-crown", "gk-stand", "gk-call", "gk-long-live"]);
    // A retired pack (the Unicode emoji of before Dec 3) is off sale until it's redrawn: nothing bought, nothing added.
    expect(await buyItem(sql, guest.id, "chat-emoji-royal", 1150)).toEqual({ ok: false, message: "That pack is off sale while it's redrawn." });
    expect((await shopState(sql, guest.id)).owned).not.toContain("chat-emoji-royal");
    expect((await shopState(sql, guest.id)).chat.emoji).toEqual(["px-brilliant", "px-blunder"]);
    // A pack's lines can be picked once it's owned.
    shop = await setChatPicks(sql, guest.id, { lines: ["gk-crown", "gg"] });
    expect(shop.chat.lines).toEqual(["gk-crown", "gg"]);
    // Picks that are all lines since gone (an app loaded before Dec 3 saving its Unicode emoji): stored as none chosen, so the defaults
    // show, never an empty row nobody chose (the review of #1228, N4). An empty list sent stays empty; then back to their picks.
    expect((await setChatPicks(sql, guest.id, { emoji: ["e-thumbs", "e-fire"] })).chat.emoji).toEqual(defaultChatPicks().emoji);
    expect((await setChatPicks(sql, guest.id, { emoji: [] })).chat.emoji).toEqual([]);
    expect((await setChatPicks(sql, guest.id, { emoji: ["px-brilliant", "px-blunder"] })).chat.emoji).toEqual(["px-brilliant", "px-blunder"]);
    // Full picks (the defaults are 10/10 and 8/8): getting a pack changes nothing in them.
    const { user: other } = await createGuest(sql, 1200, "Other");
    got = await buyItem(sql, other.id, "chat-winter", 1200);
    expect(got.ok && got.shop.chat).toEqual(defaultChatPicks());
    expect((await shopState(sql, other.id)).chat).toEqual(defaultChatPicks());
    // Signing in to an existing account: the guest's picks come along unless the account has its own.
    const fresh = await signInWithIdentity(sql, null, "email", "fresh@example.com", {}, 1300);
    const merged = await signInWithIdentity(sql, guest, "email", "fresh@example.com", {}, 1400);
    expect(merged.id).toBe(fresh.id);
    expect((await shopState(sql, fresh.id)).chat.lines).toEqual(["gk-crown", "gg"]);
    const owner = await signInWithIdentity(sql, null, "email", "owner@example.com", {}, 1500);
    await setChatPicks(sql, owner.id, { lines: ["thanks"] });
    await setChatPicks(sql, other.id, { lines: ["wow"] });
    await signInWithIdentity(sql, other, "email", "owner@example.com", {}, 1600);
    expect((await shopState(sql, owner.id)).chat.lines).toEqual(["thanks"]);
  });

  it("two crates: each opens to its own items, Fischer Random included", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000, "Guest");
    for (const id of ["beta-001", "winter-1"]) {
      const crate = crateDef(id)!;
      await stockCrates(sql, user.id, id, 12);
      for (let i = 0; i < 12; i++) {
        const r = await openCrate(sql, user.id, id, { fischer: i % 3 === 0 }, 1100 + i);
        if (!r.ok) throw new Error(r.message);
        expect(crate.items).toContain(r.item.def);
        if (i % 3 === 0) expect(["legendary", "mythic"]).toContain(itemDef(r.item.def)?.tier);
      }
    }
  });

  it("the locker: crates open on the server (one you hold and a key, Nov 9), items equip by slot, and a guest's items follow them", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user: guest } = await createGuest(sql, 1000, "Guest");
    expect((await lockerState(sql, guest.id)).items).toEqual([]);
    expect((await openCrate(sql, guest.id, "nope", {}, 1100)).ok).toBe(false);
    // (None held, no key: refused, nothing changes.)
    expect(await openCrate(sql, guest.id, "winter-1", {}, 1100)).toEqual({ ok: false, message: "You need a Winter Crate and a crate key to open it." });
    await stockCrates(sql, guest.id, "winter-1", 1);
    // The test switch lands on Fischer Random: a Legendary or Mythic item, shiny when asked.
    const r = await openCrate(sql, guest.id, "winter-1", { fischer: true, shiny: true }, 1100);
    if (!r.ok) throw new Error(r.message);
    expect(r.roll.fischer).toBe(true);
    expect(["gift-tube", "candy-cane", "fire-ice-crown"]).toContain(r.item.def);
    expect(r.item.blemish).toBeLessThan(10);
    expect(r.locker.items).toHaveLength(1);
    // Equip it in its own slot only; empty the slot again.
    const slot = r.item.def === "fire-ice-crown" ? "head" : "weapon";
    expect((await equipLocker(sql, guest.id, slot === "head" ? "face" : "head", r.item.id)).ok).toBe(false);
    const eq = await equipLocker(sql, guest.id, slot, r.item.id);
    expect(eq.ok && eq.locker.look[slot]?.def).toBe(r.item.def);
    expect((await profile(sql, guest)).locker.equipped[slot]).toBe(r.item.id);
    // Someone else's item can't be equipped.
    const { user: other } = await createGuest(sql, 1200, "Other");
    expect(await equipLocker(sql, other.id, slot, r.item.id)).toEqual({ ok: false, message: "That isn't yours." });
    // Signing in to an existing account brings the guest's items along.
    const account = await signInWithIdentity(sql, null, "email", "crates@example.com", {}, 1300);
    await signInWithIdentity(sql, guest, "email", "crates@example.com", {}, 1400);
    const merged = await lockerState(sql, account.id);
    expect(merged.items.map((i) => i.id)).toContain(r.item.id);
    expect(merged.equipped[slot]).toBe(r.item.id);
    const emptied = await equipLocker(sql, account.id, slot, null);
    expect(emptied.ok && emptied.locker.equipped[slot]).toBeUndefined();
  });

  it("a ride (Oct 31): equipped in the ride slot only, one at a time, in your look and in what others see; no other slot takes it", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000, "Rider");
    // (No crate holds a ride yet: given straight, as the e2e tests give them.)
    const add = (id: string, def: string, color: string) =>
      sql.run("INSERT INTO items (id, user_id, def, color, blemish, seed, crate, created_at) VALUES (?, ?, ?, ?, 25, 7, 'test', 900)", id, user.id, def, color);
    await add("chirp", "riding-chirp", "cobalt");
    await add("moon", "moon-ride", "pearl");
    await add("hat", "beanie", "red");
    expect(await equipLocker(sql, user.id, "head", "chirp")).toEqual({ ok: false, message: "That doesn't go there." });
    expect(await equipLocker(sql, user.id, "ride", "hat")).toEqual({ ok: false, message: "That doesn't go there." });
    expect(await equipLocker(sql, user.id, "saddle", "chirp")).toEqual({ ok: false, message: "No such slot." });
    await equipLocker(sql, user.id, "head", "hat");
    const on = await equipLocker(sql, user.id, "ride", "chirp");
    expect(on.ok && on.locker.look).toEqual({ head: { def: "beanie", color: "red", blemish: 25, seed: 7 }, ride: { def: "riding-chirp", color: "cobalt", blemish: 25, seed: 7 } });
    // One ride at a time: the moon takes the chirp's place.
    const moon = await equipLocker(sql, user.id, "ride", "moon");
    expect(moon.ok && moon.locker.equipped.ride).toBe("moon");
    expect((await looksOf(sql, [user.id])).get(user.id)?.ride).toEqual({ def: "moon-ride", color: "pearl", blemish: 25, seed: 7 });
    expect((await publicProfile(sql, user.id, 1000))?.look.ride?.def).toBe("moon-ride");
    const off = await equipLocker(sql, user.id, "ride", null);
    expect(off.ok && off.locker.look.ride).toBeUndefined();
  });

  it("the locker keeps a present's second color, and adding that column again is harmless", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    await ensureSchema(sql, {}); // a second connection runs the column migration again
    const { user } = await createGuest(sql, 1000, "Guest");
    await stockCrates(sql, user.id, "winter-1", 400);
    let present;
    for (let i = 0; i < 400 && !present; i++) {
      const r = await openCrate(sql, user.id, "winter-1", {}, 1100 + i);
      if (r.ok && r.item.def === "present") present = r.item;
    }
    if (!present) throw new Error("no present in 400 opens");
    expect(present.color2).toBeTruthy();
    const eq = await equipLocker(sql, user.id, "head", present.id);
    expect(eq.ok && eq.locker.look.head?.color2).toBe(present.color2);
    const st = await lockerState(sql, user.id);
    // One-color items have none (goggles, like the present, have two).
    for (const i of st.items) if (itemDef(i.def)?.colors !== 2) expect(i.color2).toBeUndefined();
  });

  it("items rolled under the old purity odds (51-100%) keep their purity", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000, "Guest");
    const old = (id: string, blemish: number) =>
      sql.run("INSERT INTO items (id, user_id, def, color, blemish, seed, crate, created_at) VALUES (?, ?, 'santa-hat', 'red', ?, 7, 'winter-1', 900)", id, user.id, blemish);
    await old("old-rough", 49);
    await old("old-shiny", 9.5);
    const eq = await equipLocker(sql, user.id, "head", "old-shiny");
    expect(eq.ok && eq.locker.look.head?.blemish).toBe(9.5);
    const st = await lockerState(sql, user.id);
    expect(Object.fromEntries(st.items.map((i) => [i.id, i.blemish]))).toEqual({ "old-rough": 49, "old-shiny": 9.5 });
    // New rolls use the whole range, 100% down to 0%.
    await stockCrates(sql, user.id, "winter-1", 1);
    const r = await openCrate(sql, user.id, "winter-1", {}, 1100);
    if (!r.ok) throw new Error(r.message);
    expect(r.item.blemish).toBeGreaterThanOrEqual(0);
    expect(r.item.blemish).toBeLessThanOrEqual(100);
  });

  it("icons: a drawn 48 × 48 PNG is accepted; other sizes, other formats and junk are not", async () => {
    // Real PNG headers: 48 × 48 and 32 × 32 (signature, IHDR, then a little data).
    const png = (w: number, h: number) => {
      const bytes = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, w, 0, 0, 0, h, 8, 6, 0, 0, 0, 1, 2, 3];
      return "data:image/png;base64," + btoa(String.fromCharCode(...bytes));
    };
    expect(isPixelIcon(png(48, 48))).toBe(true);
    expect(isPixelIcon(png(32, 32))).toBe(false);
    expect(isPixelIcon("data:image/jpeg;base64,/9j/4AAQ")).toBe(false);
    expect(isPixelIcon("data:image/png;base64,<script>")).toBe(false);
    expect(isPixelIcon(png(48, 48) + "A".repeat(20_000))).toBe(false);
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000, "Artist");
    expect((await updateProfile(sql, user.id, { icon: png(48, 48) })).icon).toBe(png(48, 48));
    // A bad one leaves the icon as it was.
    expect((await updateProfile(sql, user.id, { icon: png(64, 64) })).icon).toBe(png(48, 48));
    // The old emoji still work for older accounts.
    expect((await updateProfile(sql, user.id, { icon: "🐉" })).icon).toBe("🐉");
  });

  it("the default pawn color (Eric, Nov 7): white until chosen, saved on the account and read back; only white or black is kept", async () => {
    const sql = memorySql();
    await ensureSchema(sql);
    const { user } = await createGuest(sql, 1000, "Painter");
    // White until they pick (no change for anyone who hasn't).
    expect((await profile(sql, user)).user.pawn).toBe("white");
    expect((await publicProfile(sql, user.id, 1000))!.pawn).toBe("white");
    // Saved on the account, and read back by a later load of it (a new request's user), on the profile and the public one.
    await updateProfile(sql, user.id, { pawn: "black" });
    const later = (await userFromToken(sql, (await createSession(sql, user.id, 1000)), 1000))!;
    expect((await profile(sql, later)).user.pawn).toBe("black");
    expect((await publicProfile(sql, user.id, 1000))!.pawn).toBe("black");
    // Anything else is no change: not "green", not a number, not nothing at all.
    for (const junk of ["green", "Black", 1, null, ""]) await updateProfile(sql, user.id, { pawn: junk });
    expect((await getUser(sql, user.id))!.pawn_color).toBe("black");
    // Back to white.
    await updateProfile(sql, user.id, { pawn: "white" });
    expect((await getUser(sql, user.id))!.pawn_color).toBe("white");
  });
});
