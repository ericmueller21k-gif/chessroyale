import { beforeEach, describe, expect, it, vi } from "vitest";
import { ALERTS, FAIRPLAY, JUDGE_REPLAY } from "@chessroyale/core";

// (The real container needs the Workers runtime; nothing here searches.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => null }));

import { ensureSchema, type Sql } from "../src/accounts.ts";
import { alertState, checkAlerts, forgetAlerts, overLine, replaysLine, type DiscordPost } from "../src/alerts.ts";
import { purgeReplays } from "../src/judge-replays.ts";
import { memoryDb } from "./memory-db.ts";

/** Alerts to Discord (alerts.ts; docs/ideas/live-ops.md, sections 1 and 5). */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
// 4:02 am Central (UTC-6 in November): before the digest's hour.
const NOW = Date.UTC(2026, 10, 10, 10, 2);
const H = Math.floor(NOW / HOUR) * HOUR;
const HOOK = "https://discord.com/api/webhooks/123456789/abc-DEF_1";
const ASSETS = { fetch: async () => new Response(JSON.stringify({ version: "abc1234def56" })) } as unknown as Fetcher;

beforeEach(() => forgetAlerts());

async function setup(extra: Record<string, string> = {}) {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const posts: DiscordPost[] = [];
  const env = { DB: d1, ASSETS, ALERT_WEBHOOK: HOOK, ...extra };
  const check = (t: number, over: { sql?: Sql; post?: (b: DiscordPost) => Promise<void> } = {}) =>
    checkAlerts(env, over.sql ?? sql, t, { post: over.post ?? (async (b) => void posts.push(b)), sleep: async () => undefined });
  /** An error row's count for one clock hour (as the error store keeps them: one row per kind of error per hour). */
  const errors = (hour: number, n: number, kind = "fetch", route = "POST /api/play", message = `Error: ${kind} broke`) =>
    sql.run(
      `INSERT INTO ops_errors (fingerprint, hour, source, kind, message, version, count, first_seen, last_seen, sample) VALUES (?, ?, 'server', ?, ?, 'v1', ?, ?, ?, ?)
       ON CONFLICT (fingerprint, hour) DO UPDATE SET count = excluded.count`,
      `${kind} ${route}`,
      hour,
      kind,
      message,
      n,
      hour,
      hour,
      JSON.stringify({ route }),
    );
  return { sql, d1, env, posts, check, errors };
}

describe("alerts to Discord", () => {
  it("the line: a real count (20 in 15 minutes) and 3 times the same hour's normal", () => {
    expect(ALERTS.page).toMatchObject({ minErrors: 20, timesNormal: 3, inARow: 2 });
    expect(overLine(19, 0)).toBe(false);
    expect(overLine(20, 0)).toBe(true);
    // 400 an hour is normal: 100 a window, so 300 to page.
    expect(overLine(299, 400)).toBe(false);
    expect(overLine(300, 400)).toBe(true);
  });

  it("no webhook, one that isn't Discord's, or PAUSE_ALERTS: nothing is read or posted", async () => {
    for (const extra of [{ ALERT_WEBHOOK: "" }, { ALERT_WEBHOOK: "https://example.com/api/webhooks/1/x" }, { PAUSE_ALERTS: "1" }] as Record<string, string>[]) {
      const { check, errors, posts } = await setup(extra);
      await errors(H, 500);
      const fetch = vi.fn();
      vi.stubGlobal("fetch", fetch);
      expect(await checkAlerts({ ALERT_WEBHOOK: extra.ALERT_WEBHOOK ?? HOOK, ...extra }, { first: () => Promise.reject(new Error("read")) } as unknown as Sql, NOW)).toBeNull();
      expect(await check(NOW)).toBeNull();
      expect(await check(NOW + 15 * MIN)).toBeNull();
      expect(fetch).not.toHaveBeenCalled();
      expect(posts).toEqual([]);
      vi.unstubAllGlobals();
    }
  });

  it("two checks in a row over the line page once; still happening an hour on; recovered after two under", async () => {
    const { check, errors, posts, sql } = await setup();
    await errors(H, 0);
    expect(await check(NOW)).toEqual([]); // (The first check only sets where counting starts.)
    await errors(H, 25);
    expect(await check(NOW + 15 * MIN)).toEqual([]); // One check over: not yet.
    await errors(H, 50);
    expect(await check(NOW + 30 * MIN)).toEqual(["page:play"]);
    const page = posts.at(-1)!;
    expect(page.content).toMatch(/^@everyone 🚨 \*\*PAGE: players may not be able to play\.\*\* errors on the match, lobby and queue routes: 25, then 25/);
    expect(page.content).toContain("```\n50× fetch: Error: fetch broke\n```");
    expect(page.allowed_mentions).toEqual({ parse: ["everyone"] });
    // Still over, within the hour: no repeat.
    await errors(H, 75);
    expect(await check(NOW + 45 * MIN)).toEqual([]);
    await errors(H, 85);
    await errors(H + HOUR, 20); // (Across the hour's turn: 10 + 20.)
    expect(await check(NOW + 60 * MIN)).toEqual([]);
    await errors(H + HOUR, 50);
    expect(await check(NOW + 90 * MIN)).toEqual(["still:play"]);
    expect(posts.at(-1)!.content).toContain("**Still happening** (paged 4:32 AM Central)");
    // Under the line once, then twice: recovered, quietly.
    await errors(H + HOUR, 52);
    expect(await check(NOW + 105 * MIN)).toEqual([]);
    await errors(H + HOUR, 54);
    expect(await check(NOW + 120 * MIN)).toEqual(["recovered:play"]);
    expect(posts.at(-1)!.allowed_mentions).toEqual({ parse: [] });
    expect(posts.at(-1)!.content).not.toContain("@everyone");
    expect((await alertState(sql)).log.map((l) => l.what)).toEqual(["page", "still", "recovered"]);
  });

  it("over, under, over is not two in a row; under 20 never pages; well within normal never pages", async () => {
    const { check, errors, posts } = await setup();
    await errors(H, 0);
    await check(NOW);
    for (const [t, n] of [[15, 30], [30, 31], [45, 61]] as const) {
      await errors(H, n);
      await check(NOW + t * MIN);
    }
    expect(posts).toEqual([]);
    // 19 a window, twice.
    const b = await setup();
    await b.errors(H, 0);
    await b.check(NOW);
    for (const [t, n] of [[15, 19], [30, 38]] as const) {
      await b.errors(H, n);
      await b.check(NOW + t * MIN);
    }
    expect(b.posts).toEqual([]);
    // 400 an hour is this hour's normal (the median of the 7 days before): 250 a window twice is fine, 300 pages.
    const c = await setup();
    for (let d = 1; d <= 7; d++) await c.errors(H - d * DAY, d === 7 ? 5 : 400);
    await c.errors(H, 0);
    await c.check(NOW);
    for (const [t, n] of [[15, 250], [30, 500]] as const) {
      await c.errors(H, n);
      await c.check(NOW + t * MIN);
    }
    expect(c.posts).toEqual([]);
    await c.errors(H, 800);
    await c.check(NOW + 40 * MIN);
    await c.errors(H, 1100);
    expect(await c.check(NOW + 50 * MIN)).toEqual(["page:play"]);
  });

  it("the Durable Objects' errors page on their own; other routes' errors don't count; a failed post is tried again", async () => {
    const { check, errors, posts } = await setup({ ALERT_PING: "424242424242" });
    await errors(H, 0, "Lobby.alarm", "Lobby.alarm");
    await errors(H, 0, "fetch", "GET /api/me");
    await check(NOW);
    await errors(H, 30, "Lobby.alarm", "Lobby.alarm");
    await errors(H, 500, "fetch", "GET /api/me");
    await check(NOW + 15 * MIN);
    await errors(H, 60, "Lobby.alarm", "Lobby.alarm");
    await errors(H, 1000, "fetch", "GET /api/me");
    // Discord down: thrown (the cron counts it), and the page waits for the next check.
    await expect(check(NOW + 30 * MIN, { post: () => Promise.reject(new Error("Discord webhook answered 500")) })).rejects.toThrow("500");
    await errors(H, 90, "Lobby.alarm", "Lobby.alarm");
    expect(await check(NOW + 45 * MIN)).toEqual(["page:durable"]);
    expect(posts).toHaveLength(1);
    expect(posts[0]!.content).toMatch(/^<@424242424242> 🚨 \*\*PAGE.*Durable Object errors: 30, then 30/);
    expect(posts[0]!.content).toContain("Lobby.alarm");
    expect(posts[0]!.allowed_mentions).toEqual({ parse: [], users: ["424242424242"] });
  });

  it("D1 not answering twice, 30 s apart, pages at once; a blip doesn't; once an hour while it lasts; recovered", async () => {
    const { check, posts, sql } = await setup();
    const down = { first: () => Promise.reject(new Error("D1 down")), all: () => Promise.reject(new Error("D1 down")), run: () => Promise.reject(new Error("D1 down")), batch: () => Promise.reject(new Error("D1 down")) } as unknown as Sql;
    // A blip: the second read answers.
    let reads = 0;
    const blip = { ...sql, first: (q: string, ...p: unknown[]) => (reads++ ? sql.first(q, ...p) : Promise.reject(new Error("blip"))) } as Sql;
    expect(await check(NOW, { sql: blip })).toEqual([]);
    const waits: number[] = [];
    const run = (t: number, s: Sql) => checkAlerts({ ALERT_WEBHOOK: HOOK, ASSETS }, s, t, { post: async (b) => void posts.push(b), sleep: async (ms) => void waits.push(ms) });
    expect(await run(NOW + 15 * MIN, down)).toEqual(["page:d1"]);
    expect(waits).toEqual([ALERTS.d1RetryMs]);
    expect(posts.at(-1)!.content).toMatch(/^@everyone \*\*PAGE: D1 isn't answering\*\*/);
    expect(await run(NOW + 30 * MIN, down)).toEqual([]);
    expect(await run(NOW + 75 * MIN, down)).toEqual(["still:d1"]);
    expect(await run(NOW + 90 * MIN, sql)).toEqual(["recovered:d1"]);
    expect(posts.at(-1)!.allowed_mentions).toEqual({ parse: [] });
  });

  it("the morning digest: once a Central day from 8 am, the last 24 hours, players' text only in a code block, no pings", async () => {
    const { check, errors, posts, sql } = await setup();
    const morning = Date.UTC(2026, 10, 10, 14, 5); // 8:05 am Central
    const mh = Math.floor(morning / HOUR) * HOUR;
    await errors(mh - 3 * DAY, 4, "Lobby.alarm", "Lobby.alarm"); // seen before: not new
    await errors(mh - 2 * HOUR, 6, "Lobby.alarm", "Lobby.alarm");
    await errors(mh - HOUR, 3, "fetch", "POST /api/play", "Error: @everyone `boom` <https://example.com>‮");
    await sql.run("INSERT INTO ops_reports (id, at, kind, account, version, note, diag) VALUES ('AB12CD', ?, 'bug', NULL, 'v1', 'board froze ```@here', '{}')", morning - HOUR);
    await check(morning - 10 * MIN); // 7:55: not yet
    expect(posts).toEqual([]);
    expect(await check(morning)).toEqual(["digest"]);
    const d = posts[0]!;
    expect(d.allowed_mentions).toEqual({ parse: [] });
    expect(d.content).toContain("☀️ **HunChess digest, Tue, Nov 10** (the last 24 hours)");
    expect(d.content).toContain("**Pages:** none.");
    expect(d.content).toContain("**Errors:** 9 (the 24 hours before: 0), 2 kinds; 1 new kinds. **Durable Objects:** Lobby.alarm 6.");
    expect(d.content).toContain("**Players' reports:** 1 bugs, 0 feedback, 0 ideas.");
    const [head, code] = d.content.split("```\n");
    expect(head).not.toMatch(/@everyone|@here|boom|froze/);
    expect(code).toContain("[new server error, 3×] fetch: Error: @everyone 'boom' <https://example.com>\n[bug AB12CD] board froze '''@here\n");
    expect(d.content.endsWith("\n```")).toBe(true);
    expect(d.content.length).toBeLessThanOrEqual(2000);
    // Once a day: not again at 8:20, nor at 7:50 the next morning; again at 8:05.
    expect(await check(morning + 15 * MIN)).toEqual([]);
    expect(await check(morning + DAY - 15 * MIN)).toEqual([]);
    expect(await check(morning + DAY)).toEqual(["digest"]);
  });

  it("the Weekly Cup: a clock that failed its step twice pages once; an event waiting for sign-off is noted once, and in each digest while it waits", async () => {
    const { check, posts, sql } = await setup();
    // (The clock's line, event-do.ts: a step failed twice in a row.)
    await sql.run("INSERT INTO event_log (at, event_id, by, action, detail) VALUES (?, 'wc-2026-11-07', 'clock', 'step failed twice', 'Error: D1_ERROR @everyone')", NOW - MIN);
    expect(await check(NOW)).toEqual(["page:events"]);
    expect(posts[0]!.content).toContain("**PAGE: the Weekly Cup's clock is failing** (wc-2026-11-07)");
    expect(posts[0]!.content.split("```")[0]).not.toContain("D1_ERROR");
    expect(await check(NOW + 15 * MIN)).toEqual([]);
    // (A board whose game hasn't answered by its check, event-do.ts askGame: a page of its own, once.)
    await sql.run("INSERT INTO event_log (at, event_id, by, action, detail) VALUES (?, 'wc-2026-11-07', 'clock', 'board not answering', 'Round 2, board 7')", NOW + 16 * MIN);
    expect(await check(NOW + 20 * MIN)).toEqual(["page:events"]);
    expect(posts[1]!.content).toContain("**PAGE: a Weekly Cup board isn't answering** (wc-2026-11-07): its game hasn't reported, so its round waits.");
    expect(posts[1]!.content).not.toContain("clock is failing");
    expect(posts[1]!.content).toContain("Round 2, board 7");
    expect(await check(NOW + 25 * MIN)).toEqual([]);
    posts.splice(1, 1);
    // An event over with its prizes checked: one note, no ping.
    await sql.run("INSERT INTO events (id, kind, starts_at, status, ended_at, updated_at) VALUES ('wc-2026-11-07', 'weekly', ?, 'checking', ?, ?)", NOW - DAY, NOW - 20 * HOUR, NOW);
    await sql.run("INSERT INTO event_payouts (event_id, user_id, place, coins, chest, status) VALUES ('wc-2026-11-07', 'u1', 1, 24000, 1, 'checked'), ('wc-2026-11-07', 'u2', 2, 12000, 0, 'held')");
    expect(await check(NOW + 30 * MIN)).toEqual([]);
    await sql.run("UPDATE event_payouts SET status = 'checked'");
    expect(await check(NOW + 45 * MIN)).toEqual(["signoff:wc-2026-11-07"]);
    expect(posts[1]!.allowed_mentions).toEqual({ parse: [] });
    expect(posts[1]!.content).toContain("**The Weekly Cup wc-2026-11-07 is waiting for sign-off:** 2 prizes, 36,000 coins. No prize is paid until a person signs it off.");
    expect(await check(NOW + 60 * MIN)).toEqual([]);
    const morning = Date.UTC(2026, 10, 10, 14, 5);
    await sql.run("INSERT INTO fairplay_cases (user_id, status, opened_at, updated_at) VALUES ('u2', 'review', ?, ?)", NOW, NOW);
    expect(await check(morning)).toEqual(["digest"]);
    expect(posts[2]!.content).toContain("**Weekly Cup:** waiting for sign-off: wc-2026-11-07");
    expect(posts[2]!.content).toContain("Central; 2 prizes left, 1 held by fair play). No prize is paid until a person signs it off.");
    // Signed off: nothing more.
    await sql.run("UPDATE events SET status = 'done'");
    expect(await check(morning + DAY)).toEqual(["digest"]);
    expect(posts[3]!.content).not.toContain("Weekly Cup");
  });

  it("the digest says how many closed accounts' scheduled erase failed and is still waiting (the review of #1154, S2); nothing while none is", async () => {
    const { check, posts, sql } = await setup();
    const morning = Date.UTC(2026, 10, 10, 14, 5); // 8:05 am Central
    expect(await check(morning)).toEqual(["digest"]);
    expect(posts[0]!.content).not.toContain("Closed accounts");
    // Two accounts' marks (account-data.ts eraseClosed), and rows that only look alike: an erased account's kept mark (no op_id) and another op.
    const row = (user: string, op: string | null) =>
      sql.run("INSERT INTO payments_log (at, by, user_id, action, detail, op_id) VALUES (?, 'schedule', ?, 'erase failed', 'x', ?)", morning, user, op);
    await row("u1", "erasefail:u1");
    await row("u2", "erasefail:u2");
    await row("deleted", null);
    await row("u3", "erasefailz");
    expect(await check(morning + DAY)).toEqual(["digest"]);
    expect(posts[1]!.content).toContain(
      "**Closed accounts:** 2 past their days not erased yet: the scheduled erase failed, and it's tried again after the others due. The errors are on the ops page; each account's page has the mark. <https://",
    );
    expect(posts[1]!.content).toContain("/admin/payments>");
  });

  it("the digest names the Hidden Boss's fights with no result yesterday too (UTC days), not only since midnight UTC (the delta review of #683, m2)", async () => {
    const { check, posts, sql } = await setup();
    const morning = Date.UTC(2026, 10, 10, 14, 5); // 8:05 am Central, 14:05 UTC
    await sql.run("CREATE TABLE IF NOT EXISTS engine_usage (day TEXT PRIMARY KEY, searches INTEGER NOT NULL)");
    // (A fight at 9 am Central the day before: yesterday's UTC row, which the digest read as "today" missed.)
    await sql.run("INSERT INTO engine_usage (day, searches) VALUES ('2026-11-09:recluse-none', 2)");
    expect(await check(morning)).toEqual(["digest"]);
    expect(posts[0]!.content).toContain("the Hidden Boss's fights with no result (UTC days): yesterday 2, today so far 0.");
  });
});

describe("alerts: chat reports (Dec 3, docs/decisions/2026-12-03-chat-report.md)", () => {
  it("one quiet line when new chat reports came in: how many wait and the link, never the words; a person's decision clears it", async () => {
    const { sql, posts, check } = await setup();
    const report = (target: string, at: number, reason: string = FAIRPLAY.reports.typedReason) =>
      sql.run("INSERT INTO reports (reporter, target, reason, at, lines) VALUES ('r', ?, ?, ?, ?)", target, reason, at, JSON.stringify({ lines: [{ text: "secret words", at, where: "global" }] }));
    for (const id of ["t1", "t2", "t3", "t4"]) await sql.run("INSERT INTO users (id, name, created_at, last_seen) VALUES (?, ?, ?, ?)", id, id, NOW, NOW);
    await check(NOW);
    expect(posts).toEqual([]);
    await report("gone", NOW); // (A deleted account's: nobody is left to act on.)
    await check(NOW + 10 * MIN);
    expect(posts).toEqual([]);
    await report("t1", NOW + 10 * MIN + 1);
    await report("t2", NOW + 10 * MIN + 2, FAIRPLAY.reports.chatReason);
    await report("t3", NOW + 10 * MIN + 3, "Cheating");
    await check(NOW + 15 * MIN);
    expect(posts.map((p) => p.content)).toEqual([expect.stringContaining("**2 chat reports waiting** for a moderator.")]);
    expect(posts[0]!.content).toContain("/admin/fairplay>");
    expect(posts[0]!.content).not.toContain("secret words");
    expect(posts[0]!.allowed_mentions).toEqual({ parse: [] });
    // Nothing new: nothing posted. A person decides on t1's chat; a new report on t3: "2 waiting" again (t2 and t3).
    await check(NOW + 30 * MIN);
    expect(posts.length).toBe(1);
    await sql.run("INSERT INTO chat_mod_log (user_id, at, action, by) VALUES ('t1', ?, 'warn', 'admin:mod@example.com')", NOW + 31 * MIN);
    await report("t3", NOW + 32 * MIN);
    await check(NOW + 45 * MIN);
    expect(posts.at(-1)!.content).toContain("**2 chat reports waiting**");
    // Both decided (a fair-play decision counts too): a new report after them is the only one waiting.
    await sql.run("INSERT INTO fairplay_log (user_id, at, action, by, reason) VALUES ('t2', ?, 'watch', 'admin:mod@example.com', 'read it')", NOW + 46 * MIN);
    await sql.run("INSERT INTO chat_mod_log (user_id, at, action, by) VALUES ('t3', ?, 'warn', 'admin:mod@example.com')", NOW + 46 * MIN);
    await report("t4", NOW + 47 * MIN);
    await check(NOW + 60 * MIN);
    expect(posts.at(-1)!.content).toContain("**1 chat report waiting**");
  });
});

describe("alerts: the judges' replays (Dec 5, the review of #1249, V1)", () => {
  const replay = (sql: Sql, id: string, at: number) =>
    sql.run("INSERT INTO judge_replays (id, kind, match, accounts, fen, moves, nodes, job, board, created_at) VALUES (?, 'audit', 'M', '[]', 'f', '[]', 1, '{}', '{}', ?)", id, at);

  it("a PAGE when the oldest check waits JUDGE_REPLAY.alertHours, recovered (no ping) once it's under; nothing while the queue keeps up", async () => {
    const { sql, posts, check } = await setup();
    expect(JUDGE_REPLAY.alertHours).toBe(12);
    await replay(sql, "fresh", NOW - HOUR);
    await check(NOW);
    expect(posts).toEqual([]);
    await replay(sql, "old", NOW - JUDGE_REPLAY.alertHours * HOUR);
    expect(await check(NOW + 15 * MIN)).toEqual(["page:replays"]);
    expect(posts[0]!.content).toContain("**PAGE: the judges' replays are behind: 2 checks waiting, the oldest 12 h.");
    expect(posts[0]!.content).toContain("PAUSE_RESIDENTS");
    expect(posts[0]!.allowed_mentions).toEqual({ parse: ["everyone"] });
    expect(await check(NOW + 30 * MIN)).toEqual([]); // (Once while it lasts.)
    await sql.run("DELETE FROM judge_replays WHERE id = 'old'");
    expect(await check(NOW + 45 * MIN)).toEqual(["recovered:replays"]);
    expect(posts.at(-1)!.allowed_mentions).toEqual({ parse: [] });
  });

  it("a PAGE when checks expire unreplayed, at most once an hour while they keep expiring, counting every drop", async () => {
    const { sql, posts, check } = await setup();
    await check(NOW);
    await replay(sql, "a", NOW - DAY - MIN);
    await replay(sql, "b", NOW - DAY - MIN);
    expect(await purgeReplays(sql, NOW + 10 * MIN)).toBe(2);
    expect(await check(NOW + 15 * MIN)).toEqual(["page:replays-dropped"]);
    expect(posts[0]!.content).toContain("**PAGE: 2 judges' checks expired unreplayed**");
    await replay(sql, "c", NOW - DAY + 5 * MIN);
    expect(await purgeReplays(sql, NOW + 25 * MIN)).toBe(1);
    expect(await check(NOW + 30 * MIN)).toEqual([]); // (Within the hour: held.)
    expect(await check(NOW + 75 * MIN)).toEqual(["page:replays-dropped"]);
    expect(posts.at(-1)!.content).toContain("**PAGE: 1 judges' check expired unreplayed**");
    expect(await check(NOW + 2 * HOUR + 30 * MIN)).toEqual([]);
  });

  it("the digest's line: how many wait, the oldest, how many were dropped in 24 hours", async () => {
    const { sql, posts, check } = await setup();
    const morning = Date.UTC(2026, 10, 10, 14, 5); // 8:05 am Central
    await replay(sql, "old", morning - DAY - HOUR);
    expect(await purgeReplays(sql, morning - 30 * MIN)).toBe(1);
    await replay(sql, "w1", morning - 3 * HOUR);
    await replay(sql, "w2", morning - HOUR);
    expect(await check(morning)).toContain("digest");
    expect(posts.find((p) => p.content.includes("HunChess digest"))!.content).toContain("**Judges' replays:** 2 waiting, the oldest 3 h, 1 dropped unreplayed in 24 h.");
    expect(replaysLine({ waiting: 0, oldestMs: null }, 0)).toBe("**Judges' replays:** 0 waiting, 0 dropped unreplayed in 24 h.");
  });
});
