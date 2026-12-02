// Probes for the review of the #1169 follow-up (branch claude/anticheat-evasion-followup). Copy into packages/server/test/ and run
// `npx vitest run packages/server/test/zz-followup-probe`. Each `it` passes at be8d94ea and so confirms what its name says.
import { afterEach, describe, expect, it, vi } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { createGuest, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { banCheck, caseOf, decide, isLinked, purgeEvidence, setCase } from "../src/fairplay.ts";
import { openCases } from "../src/admin.ts";
import { deleteAccount } from "../src/account-data.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
vi.mock("../src/engine.ts", async (real) => ({ ...(await real<object>()), serverScoreAt: async () => null }));

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 1, 12);
const DEVICE = "dev-shared-0123456789";
const OTHER = "dev-other-0123456789ab";
afterEach(() => vi.useRealTimers());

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
const devices = async (sql: Sql, id: string) => (await sql.all("SELECT device FROM fairplay_devices WHERE user_id = ?", id)).length;

describe("the #1169 follow-up: probes", () => {
  it("F1 (S2's appeal half): a banned account's open appeal, updated 3 days ago, stays on the open list past 500 newer watches", async () => {
    vi.useFakeTimers();
    const now = T0 + 10 * DAY;
    vi.setSystemTime(now);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const ban = await made(sql, "Ban", T0 - 100 * DAY);
    await setCase(sql, ban.id, "banned", "admin:eric@example.com", "engine moves", now - 3 * DAY);
    await sql.run("INSERT INTO fairplay_appeals (user_id, at, text, status) VALUES (?, ?, 'please look again', 'open')", ban.id, now - 3 * DAY);
    for (let i = 0; i < 500; i++)
      await sql.run("INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'watch', 'a report', ?, ?)", `w${i}`, now - DAY, now - DAY + i);
    const open = await openCases(sql, now, "open");
    expect(open[0]).toMatchObject({ userId: ban.id, openAppeal: true });
  });

  it("F2 (setCase's guard): a live account's device markers stay when a person decides its review", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(T0);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const u = await made(sql, "Live", T0 - 100 * DAY);
    await banCheck(sql, u, DEVICE, T0 - DAY);
    await setCase(sql, u.id, "review", "detection", "a match scored 20", T0 - DAY);
    expect(await decide(sql, u.id, "clear", "admin:eric@example.com", "nothing there", T0)).toMatchObject({ ok: true });
    expect(await devices(sql, u.id)).toBe(1);
  });

  it("F3 (N5): the reviewer may decide an older account's review from a deleted pooled account's email: it is not 'for a person'", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(T0 + 2 * DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    const sib = await made(sql, "Sib", T0 - 250 * DAY, "pat+sib@example.com");
    await deleteAccount(sql, pat, T0 + DAY);
    await banCheck(sql, sib, OTHER, T0 + 2 * DAY);
    expect((await caseOf(sql, sib.id))?.status).toBe("review");
    // On the reviewer's own list, and its decision is taken (no 409).
    expect((await openCases(sql, T0 + 2 * DAY, "open", 100, { reviewer: true })).map((c) => c.userId)).toEqual([sib.id]);
    expect(await decide(sql, sib.id, "clear", "reviewer", "no engine use in its games", T0 + 2 * DAY + 1)).toMatchObject({ ok: true, status: "cleared" });
    // Cleared by the reviewer: the deleted pooled account's email no longer counts for it.
    await banCheck(sql, sib, OTHER, T0 + 3 * DAY);
    expect((await caseOf(sql, sib.id))?.status).toBe("cleared");
  });

  it("F4 (N5): the reviewer's Watch on that review is undone at the next PLAY, each review holding its results again, until day 90", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(T0 + 2 * DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    const sib = await made(sql, "Sib", T0 - 250 * DAY, "pat+sib@example.com");
    await deleteAccount(sql, pat, T0 + DAY);
    let t = T0 + 2 * DAY;
    let reviews = 0;
    for (let k = 0; k < 5; k++) {
      await banCheck(sql, sib, OTHER, t);
      if ((await caseOf(sql, sib.id))?.status === "review") reviews++;
      expect(await decide(sql, sib.id, "watch", "reviewer", "unsure: watching", t + 1)).toMatchObject({ ok: true });
      t += 7 * DAY;
    }
    expect(reviews).toBe(5);
    // After the 90 days' purge the email no longer counts.
    const end = T0 + DAY + FAIRPLAY.deletedKeepDays * DAY;
    vi.setSystemTime(end);
    await purgeEvidence(sql, end, true);
    await banCheck(sql, sib, OTHER, end + 1);
    expect((await caseOf(sql, sib.id))?.status).not.toBe("review");
  });

  it("F5 (the same loop, older than the PR): an account with a deleted in-review account's identity goes back to review after the reviewer's Watch", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(T0 + 2 * DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const rev = await made(sql, "Rev", T0 - 300 * DAY);
    await setCase(sql, rev.id, "review", "detection", "a match scored 20", T0);
    const sib = await made(sql, "Sib", T0 - 250 * DAY, "rev+sib@example.com");
    await deleteAccount(sql, rev, T0 + DAY);
    await banCheck(sql, sib, OTHER, T0 + 2 * DAY);
    expect((await caseOf(sql, sib.id))?.status).toBe("review");
    expect(await decide(sql, sib.id, "watch", "reviewer", "unsure: watching", T0 + 2 * DAY + 1)).toMatchObject({ ok: true });
    await banCheck(sql, sib, OTHER, T0 + 3 * DAY);
    expect((await caseOf(sql, sib.id))?.status).toBe("review");
  });

  it("F6 (S1): a link to a deleted pooled account lives 14 days; Kid, linked within them, is the reviewer's once they pass", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(T0 + 2 * DAY);
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const pat = await pooledPat(sql);
    await deleteAccount(sql, pat, T0 + DAY);
    const kid = await made(sql, "Kid", T0 + 10 * DAY);
    vi.setSystemTime(T0 + 10 * DAY);
    await banCheck(sql, kid, DEVICE, T0 + 10 * DAY + 1);
    expect(await isLinked(sql, kid.id, T0 + 10 * DAY + 2)).toBe(true);
    const end = T0 + DAY + FAIRPLAY.anticheat.personAfterDays * DAY;
    vi.setSystemTime(end);
    expect(await decide(sql, kid.id, "watch", "reviewer", "watching as anyone", end)).toMatchObject({ ok: true });
  });
});
