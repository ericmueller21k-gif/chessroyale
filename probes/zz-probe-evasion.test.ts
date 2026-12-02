import { afterEach, describe, expect, it, vi } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import type { FairMove } from "@chessroyale/anticheat";
import { createGuest, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { banCheck, caseOf, decide, isLinked, purgeEvidence, recordFairPlay, setCase } from "../src/fairplay.ts";
import { handleAdmin, openCases } from "../src/admin.ts";
import { poolOf } from "../src/fairplay-pool.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/engine.ts", async (real) => ({ ...(await real<object>()), serverScoreAt: async () => null }));

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 1, 12);
const DEVICE = "dev-shared-0123456789";
const OTHER = "dev-other-0123456789ab";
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
async function pooledPat(sql: Sql, deviceAt = T0 - DAY): Promise<User> {
  const pat = await made(sql, "Pat", T0 - 300 * DAY);
  await banCheck(sql, pat, DEVICE, deviceAt);
  await setCase(sql, pat.id, "pool", "detection", "level ban: one match", T0, null, "crowd");
  return pat;
}

describe("probes", () => {
  it("P1: the reviewer's Watch (its default when unsure) ends the link for good", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await pooledPat(sql);
    const alt = await made(sql, "Alt", T0 + DAY);
    await banCheck(sql, alt, DEVICE, T0 + DAY + 1);
    expect(await isLinked(sql, alt.id)).toBe(true);
    // The reviewer's open list shows the linked watch case.
    const open = await openCases(sql, T0 + DAY + 2, "open");
    expect(open.map((c) => c.userId)).toContain(alt.id);
    const r = await decide(sql, alt.id, "watch", "reviewer", "no games yet: watching", T0 + DAY + 3);
    expect(r).toMatchObject({ ok: true });
    await banCheck(sql, alt, DEVICE, T0 + DAY + 4);
    expect(await isLinked(sql, alt.id)).toBe(false);
    expect(await recordFairPlay(sql, alt.id, { lobby: "ALTAC", mode: "crowd", moves: review }, T0 + DAY + 5)).toMatchObject({ acted: "review" });
  });

  it("P2: the crowd's automatic release is undone at the next PLAY: linked again, and the next review-level match pools it as a second pooling (a person)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await pooledPat(sql);
    const alt = await made(sql, "Alt", T0 + DAY);
    await banCheck(sql, alt, DEVICE, T0 + DAY + 1);
    expect(await recordFairPlay(sql, alt.id, { lobby: "ALTAB", mode: "crowd", moves: review }, T0 + DAY + 5)).toMatchObject({ acted: "pool" });
    // The crowd's one look releases it (fairplay.ts crowdPoolAct's own write).
    await setCase(sql, alt.id, "watch", "anticheat", "released: looks human now (their first 5 pooled matches)", T0 + 5 * DAY);
    expect(await isLinked(sql, alt.id)).toBe(false);
    await banCheck(sql, alt, DEVICE, T0 + 5 * DAY + 1);
    expect(await isLinked(sql, alt.id)).toBe(true);
    expect(await recordFairPlay(sql, alt.id, { lobby: "ALTAD", mode: "crowd", moves: review }, T0 + 6 * DAY)).toMatchObject({ acted: "pool" });
    expect(await poolOf(sql, alt.id)).toMatchObject({ again: true });
  });

  it("P3: the pooled account released by a person, its linked account stays linked and is pooled at the review level", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    const alt = await made(sql, "Alt", T0 + DAY);
    await banCheck(sql, alt, DEVICE, T0 + DAY + 1);
    await decide(sql, pat.id, "release", "admin:eric@example.com", "honest: deep prep", T0 + 2 * DAY);
    expect((await caseOf(sql, pat.id))?.status).not.toBe("pool");
    await banCheck(sql, alt, DEVICE, T0 + 2 * DAY + 1);
    expect(await isLinked(sql, alt.id)).toBe(true);
    expect(await recordFairPlay(sql, alt.id, { lobby: "ALTAE", mode: "crowd", moves: review }, T0 + 3 * DAY)).toMatchObject({ acted: "pool" });
  });

  it("P4: 100 long-pooled players push a review with an appeal off the open list, the person's and the reviewer's", async () => {
    const now = T0 + 40 * DAY;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    const { sql, d1 } = memoryDb();
    await ensureSchema(sql, d1);
    for (let i = 0; i < 100; i++) {
      const u = await made(sql, `L${i}`, T0);
      await setCase(sql, u.id, "pool", "detection", "level ban", now - 20 * DAY, null, "1v1");
    }
    const rev = await made(sql, "Rev", T0);
    await setCase(sql, rev.id, "review", "detection", "a match scored 20", now - DAY);
    await sql.run("INSERT INTO fairplay_appeals (user_id, at, text, status) VALUES (?, ?, 'please', 'open')", rev.id, now - DAY);
    const open = await openCases(sql, now, "open");
    expect(open.length).toBe(100);
    expect(open.map((c) => c.userId)).not.toContain(rev.id);
    const env = { DB: d1, ADMIN_EMAILS: "eric@example.com", FAIRPLAY_REVIEW_TOKEN: "t".repeat(32) };
    const api = (await (await handleAdmin(new Request("https://hunchess.test/api/admin/fairplay/cases?status=open", { headers: { authorization: `Bearer ${"t".repeat(32)}` } }), env))!.json()) as { cases: unknown[] };
    expect(api.cases).toEqual([]);
  });

  it("P5: a device the pooled account used once, 200 days before its pooling (a library or school computer), links every account made after", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await pooledPat(sql, T0 - 200 * DAY);
    const kid = await made(sql, "Kid", T0 + DAY);
    await banCheck(sql, kid, DEVICE, T0 + DAY + 1);
    expect(await isLinked(sql, kid.id)).toBe(true);
  });

  it("P6: an account on the pooled account's mailbox made 250 days before the pooling (a parent's +tag for a sibling) is linked", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await pooledPat(sql);
    const sib = await made(sql, "Sib", T0 - 250 * DAY, "pat+sib@example.com");
    await banCheck(sql, sib, OTHER, T0 + DAY + 1);
    expect(await isLinked(sql, sib.id)).toBe(true);
  });

  it("P7: a linked account's watch closing on its own (purge) is linked again at its next PLAY", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0 + DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    await pooledPat(sql);
    const alt = await made(sql, "Alt", T0 + DAY);
    await banCheck(sql, alt, DEVICE, T0 + DAY + 1);
    await purgeEvidence(sql, T0 + 40 * DAY, true);
    expect((await caseOf(sql, alt.id))?.status).toBe("closed");
    await banCheck(sql, alt, DEVICE, T0 + 40 * DAY + 1);
    expect(await isLinked(sql, alt.id)).toBe(true);
  });
});
