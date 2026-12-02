import { afterEach, describe, expect, it, vi } from "vitest";
import type { FairMove } from "@chessroyale/anticheat";
import { createGuest, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { LINK_LIVE, banCheck, caseOf, decide, isLinked, purgeEvidence, raiseCase, recordFairPlay, setCase } from "../src/fairplay.ts";
import { fairPlayDigest, longPooled, openCases } from "../src/admin.ts";
import { deleteAccount } from "../src/account-data.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/engine.ts", async (real) => ({ ...(await real<object>()), serverScoreAt: async () => null }));

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 1, 12);
const DEVICE = "dev-shared-0123456789";
afterEach(() => vi.useRealTimers());

function engineMatch(): FairMove[] {
  return Array.from({ length: 20 }, (_, i) => ({
    ply: 14 + 2 * i, fen: "8/8/8/8/8/8/8/K6k w - - 0 1", move: "a1a2", best: "a1a2", loss: 0, bestExp: 0.55, near: 2, gap: 3, crowd: 40,
    crowdFound: i % 4 === 0 ? 2 : 24, thinkMs: 3500, away: 0, legal: 3, top: ["a1a2", "a1b1", "a1b2"],
  }));
}
const review = engineMatch();
async function made(sql: Sql, name: string, at: number, email = `${name.toLowerCase()}@example.com`): Promise<User> {
  const g = await createGuest(sql, at, name);
  return signInWithIdentity(sql, g.user, "email", email, {}, at);
}
async function pooledPat(sql: Sql): Promise<User> {
  const pat = await made(sql, "Pat", T0 - 300 * DAY);
  await banCheck(sql, pat, DEVICE, T0 - DAY);
  await setCase(sql, pat.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
  return pat;
}

describe("delta probes", () => {
  it("D1: a device link to an account deleted while pooled never ends, and no person is ever asked about it", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0 + 2 * DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    await deleteAccount(sql, pat, T0 + DAY);
    // A sibling's account made on the family tablet after Pat deleted theirs.
    const kid = await made(sql, "Kid", T0 + 2 * DAY);
    await banCheck(sql, kid, DEVICE, T0 + 2 * DAY + 1);
    expect(await isLinked(sql, kid.id)).toBe(true);
    // A year on: the watch closed on its own several times, and each PLAY links it again.
    for (let d = 40; d <= 400; d += 40) {
      await purgeEvidence(sql, T0 + d * DAY, true);
      await banCheck(sql, kid, DEVICE, T0 + d * DAY + 1);
    }
    const now = T0 + 400 * DAY + 2;
    vi.setSystemTime(now);
    expect(await isLinked(sql, kid.id)).toBe(true);
    // The reviewer may never decide it; Pat is on no person's list or the digest.
    expect(await decide(sql, kid.id, "watch", "reviewer", "watching as anyone", now)).toMatchObject({ ok: false, status: 409 });
    expect(await longPooled(sql, now)).toEqual([]);
    expect(await fairPlayDigest(sql, now)).not.toContain(pat.id);
    // Its first review-level crowd match pools it.
    expect(await recordFairPlay(sql, kid.id, { lobby: "KIDAA", mode: "crowd", moves: review }, now + 1)).toMatchObject({ acted: "pool" });
    const lines = await sql.all<{ action: string }>("SELECT action FROM fairplay_log WHERE user_id = ? AND reason LIKE 'linked to pooled account%'", kid.id);
    console.log("D1 link lines over the year:", lines.length);
  });

  it("D2: a linked account in review (reports) is off the reviewer's list and refused it; its results are held until a person looks", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await pooledPat(sql);
    const alt = await made(sql, "Alt", T0 + DAY);
    await banCheck(sql, alt, DEVICE, T0 + DAY + 1);
    await raiseCase(sql, alt.id, "review", "reports", "cheating reports from 3 accounts in a week", T0 + 2 * DAY);
    expect((await caseOf(sql, alt.id))?.status).toBe("review");
    expect(await sql.first(`SELECT 1 AS n FROM fairplay_cases c WHERE c.user_id = ? AND ${LINK_LIVE("c")}`, alt.id)).toBeTruthy();
    expect((await openCases(sql, T0 + 2 * DAY, "open", 100, { reviewer: true })).map((c) => c.userId)).not.toContain(alt.id);
    expect(await decide(sql, alt.id, "clear", "reviewer", "reports look like salt", T0 + 2 * DAY + 1)).toMatchObject({ ok: false, status: 409 });
  });

  it("D3 (prints only): a linked +tag alias, then the pooled account deletes itself: the alias goes straight to the pool (the deleted-pooled identity path)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    const alias = await made(sql, "Alias", T0 + DAY, "pat+2@example.com");
    await banCheck(sql, alias, "dev-other-0123456789ab", T0 + DAY + 1);
    expect(await isLinked(sql, alias.id)).toBe(true);
    await deleteAccount(sql, pat, T0 + 2 * DAY);
    const r = await banCheck(sql, alias, "dev-other-0123456789ab", T0 + 2 * DAY + 1);
    console.log("D3 after Pat deleted:", JSON.stringify(r), (await caseOf(sql, alias.id))?.status, await isLinked(sql, alias.id));
  });
});

describe("delta cost", () => {
  it("D4: the per-PLAY queries for an account with no case, their plans after ANALYZE, and a busy device", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    // 2,000 pooled cases with a pool row and a device each; 20,000 other accounts' devices; one school machine with 3,000 accounts.
    for (let i = 0; i < 2000; i++) {
      await sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'pool', 'x', 1, 1)", `p${i}`);
      await sql.run("INSERT INTO anticheat_pool (user_id, since, again) VALUES (?, 1, 0)", `p${i}`);
      await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES (?, ?, 1, 1)", `d${i}`, `p${i}`);
    }
    for (let i = 0; i < 20000; i++) await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES (?, ?, 1, 1)", `x${i}`, `u${i}`);
    await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('school-0123456789ab', 'p0', 1, ?)", T0);
    for (let i = 0; i < 3000; i++) await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('school-0123456789ab', ?, 1, 1)", `s${i}`);
    for (let i = 0; i < 20000; i++) await sql.run("INSERT INTO fairplay_log (user_id, at, action, by, reason) VALUES (?, ?, 'watch', 'detection', 'x')", `u${i % 5000}`, i);
    await sql.run("ANALYZE");
    const seen: string[] = [];
    const params: unknown[][] = [];
    const spy: Sql = {
      run: (q, ...p) => (seen.push(q), params.push(p), sql.run(q, ...p)),
      first: (q, ...p) => (seen.push(q), params.push(p), sql.first(q, ...p)),
      all: (q, ...p) => (seen.push(q), params.push(p), sql.all(q, ...p)),
      batch: (s) => (s.forEach((x) => (seen.push(x.sql), params.push(x.params))), sql.batch(s)),
    };
    const u = await made(sql, "New", T0);
    seen.length = 0;
    params.length = 0;
    await banCheck(spy, u, "school-0123456789ab", T0 + 1);
    console.log("D4 queries for a PLAY (no case, school device):", seen.length);
    for (const [i, q] of seen.entries()) {
      if (!/^\s*SELECT/i.test(q)) continue;
      const plan = await sql.all<{ detail: string }>(`EXPLAIN QUERY PLAN ${q}`, ...(params[i] as never[]));
      console.log("D4 PLAN", q.replace(/\s+/g, " ").slice(0, 90), "\n   ", plan.map((r) => r.detail).join(" | "));
    }
    // Time the device read for the school device: should not scale with its 3,000 accounts.
    const q = seen.find((x) => x.includes("OFFSET ?3"))!;
    let t = performance.now();
    for (let i = 0; i < 200; i++) await sql.first(q, u.id, T0, 3, 30 * DAY);
    console.log("D4 device read, school device (ms per read):", ((performance.now() - t) / 200).toFixed(3));
    const small = await made(sql, "Small", T0);
    await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('d1', ?, 1, 1)", small.id);
    t = performance.now();
    for (let i = 0; i < 200; i++) await sql.first(q, small.id, T0, 3, 30 * DAY);
    console.log("D4 device read, a pooled player's own device (ms per read):", ((performance.now() - t) / 200).toFixed(3));
    // The reviewer's open list's WHERE with LINK_LIVE over 5,000 watch cases.
    for (let i = 0; i < 5000; i++) await sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'watch', 'x', 1, ?)", `u${i}`, i);
    t = performance.now();
    await openCases(sql, T0, "open", 100, { reviewer: true });
    console.log("D4 reviewer's open list over 5,000 watches (ms):", (performance.now() - t).toFixed(1));
    expect(1).toBe(1);
  });
});

describe("delta probes, pre-existing", () => {
  it("D5: an older +tag account (made 250 days before) of an account deleted while pooled goes straight to the pool, mode null", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0 + 2 * DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    const sib = await made(sql, "Sib", T0 - 250 * DAY, "pat+sib@example.com");
    await deleteAccount(sql, pat, T0 + DAY);
    expect(await banCheck(sql, sib, "dev-other-0123456789ab", T0 + 2 * DAY)).toEqual({ banned: false, pooled: true });
    const row = await sql.first<{ mode: string | null }>("SELECT mode FROM anticheat_pool WHERE user_id = ?", sib.id);
    expect(row).toEqual({ mode: null });
  });

  it("D6: 500 watches updated since push a review with an open appeal off the open list (SQL LIMIT 500 by updated_at before the priority sort)", async () => {
    const now = T0 + 10 * DAY;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const rev = await made(sql, "Rev", T0);
    await setCase(sql, rev.id, "review", "detection", "a match scored 20", now - 3 * DAY);
    await sql.run("INSERT INTO fairplay_appeals (user_id, at, text, status) VALUES (?, ?, 'please', 'open')", rev.id, now - 3 * DAY);
    for (let i = 0; i < 500; i++) await sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'watch', 'a report', ?, ?)", `w${i}`, now - DAY, now - DAY + i);
    const open = await openCases(sql, now, "open");
    expect(open.length).toBe(100);
    expect(open.map((c) => c.userId)).not.toContain(rev.id);
  });
});
