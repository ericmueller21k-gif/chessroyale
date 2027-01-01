import { describe, expect, it, vi } from "vitest";
import { SERVER_LINES, cupId, startOnOrAfter } from "@chessroyale/core";
import type { FairMove } from "@chessroyale/anticheat";
import { createGuest, ensureSchema, equipItem, getUser, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { ensureEvents, register } from "../src/events.ts";
import { caseOf, logCase, raiseCase, recordFairPlay, recordJudgeStrikes, reportPlayer, setCase, type FairRecord } from "../src/fairplay.ts";
import { deleteAccount } from "../src/account-data.ts";
import { equipLocker } from "../src/locker.ts";
import { claimIfFree, fillNameKeys, forgetFilled, takeName } from "../src/names.ts";
import { claimByName, claimOf, startClaim } from "../src/typed-emails.ts";
import { saveReport } from "../src/problems.ts";
import { SANTA, settleSantaWin, startRefereedMatch } from "../src/santa-match.ts";
import { settleSnowmanWin } from "../src/snowman-quest.ts";
import { unlockBoss } from "../src/tower.ts";
import { deletedMeanwhile, type Write } from "./gone-lib.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * A write that crosses its account's deletion leaves no row behind (Dec 24): each is tried with the account deleted before every one of its
 * database calls (gone-lib.ts). Fair play's file on a banned, in-review or pooled account outlives it on purpose, and still takes notes.
 */

// (Each write is played once per database call it makes, each time in a new database.)
vi.setConfig({ testTimeout: 60_000 });

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 24, 12);
const START = startOnOrAfter(T0);
const CUP = cupId(START);

async function world() {
  const m = memoryDb();
  await ensureSchema(m.sql);
  const player = async (name: string): Promise<User> => {
    const g = await createGuest(m.sql, T0 - 30 * DAY, name);
    const u = await signInWithIdentity(m.sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, T0 - 30 * DAY);
    await m.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, 1500, 60, 12, 0, 0, 0, 500)", u.id);
    return (await getUser(m.sql, u.id))!;
  };
  return { m, ann: await player("Ann"), bob: await player("Bob") };
}
type World = Awaited<ReturnType<typeof world>>;

const picks: FairMove[] = Array.from({ length: 20 }, (_, i) => ({ ply: 10 + i, exp: 0.5, best: 0.5, loss: 0, rank: 1, crowd: 0.1, ms: 4000 }) as unknown as FairMove);
const clean = { summary: { score: 0, counted: 30, perf: 1500 }, verdict: { level: "none", reasons: [] }, acted: "none" } as unknown as FairRecord;
const win = (w: World, more: object = {}) => ({ userId: w.ann.id, matchId: "lobby:AAAAA:1", at: T0, fair: clean, ...more });

/** Ann's account by a username and a password alone, with an email typed and not confirmed, and the step that asks for its username. */
const step = { token: "" };
async function claiming({ m, ann }: World) {
  await m.sql.run("UPDATE users SET email = NULL, pass_at = 1 WHERE id = ?", ann.id);
  await m.sql.run("INSERT INTO typed_emails (user_id, email, at) VALUES (?, 'ann2@example.com', 1)", ann.id);
  step.token = await startClaim(m.sql, "ann2@example.com", null, T0);
}

/** And Bob's the same, the address typed there too: the account that goes isn't the last one it could open. */
async function claimingBoth(w: World) {
  await claiming(w);
  await w.m.sql.run("UPDATE users SET email = NULL, pass_at = 1 WHERE id = ?", w.bob.id);
  await w.m.sql.run("INSERT INTO typed_emails (user_id, email, at) VALUES (?, 'ann2@example.com', 1)", w.bob.id);
}

/** Each write, and the table a run with nobody deleted fills. */
const WRITES: [name: string, table: string, run: (sql: Sql, w: World) => Promise<unknown>, before?: (w: World) => Promise<unknown>][] = [
  ["a Weekly Cup sign-up", "event_entries", (sql, w) => register(sql, w.ann, CUP, "US", T0), (w) => ensureEvents(w.m.sql, T0)],
  ["Santa's win, held", "claus_crate_holds", (sql, w) => settleSantaWin(sql, win(w, { fair: "none" }))],
  ["Santa's win, waiting for its run", "claus_crate_holds", (sql, w) => settleSantaWin(sql, win(w, { run: { lives: null, at: null } }))],
  ["the Snowman's win, held", "snowman_prize_holds", (sql, w) => settleSnowmanWin(sql, win(w, { fair: "none" }))],
  ["a match against Santa", "santa_matches", (sql, w) => startRefereedMatch(SANTA, w.ann.id, async () => true, { sql, live: async () => false }, T0)],
  ["a match's fair play", "fairplay_matches", (sql, w) => recordFairPlay(sql, w.ann.id, { lobby: "AAAAA", mode: "crowd", moves: picks, since: T0 - 1 }, T0)],
  ["a match's fair play, with no lobby start", "fairplay_matches", (sql, w) => recordFairPlay(sql, w.ann.id, { lobby: null, mode: "crowd", moves: picks }, T0)],
  ["a judge's strikes", "fairplay_cases", (sql, w) => recordJudgeStrikes(sql, w.ann.id, "AAAAA:1", ["a failed audit"], T0)],
  ["a case put in the pool", "anticheat_pool", (sql, w) => setCase(sql, w.ann.id, "pool", "detection", "why", T0, null, "crowd")],
  ["a ban", "fairplay_identities", (sql, w) => setCase(sql, w.ann.id, "banned", "admin:x", "why", T0)],
  ["a watch raised to a review", "fairplay_cases", (sql, w) => raiseCase(sql, w.ann.id, "review", "detection", "why", T0), (w) => setCase(w.m.sql, w.ann.id, "watch", "detection", "first", T0 - 1)],
  ["a note on a watch", "fairplay_log", (sql, w) => raiseCase(sql, w.ann.id, "watch", "detection", "why", T0), (w) => setCase(w.m.sql, w.ann.id, "watch", "detection", "first", T0 - 1)],
  ["a starter item put on", "equipped", (sql, w) => equipItem(sql, w.ann.id, "king-holy")],
  ["an admin's copy worn", "equipped_items", (sql, w) => equipLocker(sql, w.ann.id, "face", "admin:scarf", true)],
  ["a boss unlocked", "boss_unlocks", (sql, w) => unlockBoss(sql, w.ann.id, "santa", T0)],
  ["a username picked", "name_keys", (sql, w) => takeName(sql, w.ann.id, "Annie", T0), (w) => fillNameKeys(w.m.sql, T0)],
  ["a name for an account of ours", "name_keys", (sql, w) => claimIfFree(sql, "Annie", w.ann.id, T0), (w) => fillNameKeys(w.m.sql, T0)],
  ["the usernames of accounts from before, filled in", "name_keys", (sql) => (forgetFilled(), fillNameKeys(sql, T0))],
  ["the way back in by an email typed at sign-up", "users", async (sql, w) => claimByName(sql, (await claimOf(w.m.sql, step.token, T0 + 1))!, "Ann", T0 + 1), claiming],
  ["the way back in, the address typed on a second account too", "users", async (sql, w) => {
    const got = await claimByName(sql, (await claimOf(w.m.sql, step.token, T0 + 1))!, "Ann", T0 + 1);
    // (Hers, or an answer: never an error.)
    expect([w.ann.id, "wrong", "over"]).toContain(typeof got === "string" ? got : got.id);
  }, claimingBoth],
  ["a bug report", "ops_reports", (sql, w) => saveReport(sql, { kind: "bug", note: "stuck", where: "home", trail: [], recent: [], diag: { device: "phone", version: "1", account: w.ann.id } } as never, w.ann.id, T0)],
];

describe("an account deleted while something of its own is being written", () => {
  it.each(WRITES)("%s: no row is left", async (_name, table, run, before) => {
    const make = async (): Promise<Write> => {
      const w = await world();
      await before?.(w);
      return { m: w.m, who: w.ann, now: T0, run: (sql) => run(sql, w) };
    };
    const { left, done } = await deletedMeanwhile(make);
    expect(left).toEqual([]);
    // (With nobody deleted, it wrote.)
    expect(done.m.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()).not.toMatchObject({ n: 0 });
  });

  it.each(["reporter", "reported"] as const)("a report, its %s gone: no report, and no case without one", async (gone) => {
    const { left, done } = await deletedMeanwhile(async () => {
      const w = await world();
      const { db } = w.m;
      let written = false;
      return {
        m: w.m,
        who: gone === "reporter" ? w.ann : w.bob,
        now: T0,
        run: async (sql) => {
          const see: Sql = { ...sql, first: async (q, ...p) => ((r) => ((written ||= /INTO reports/.test(q) && !!r), r))(await sql.first(q, ...p)) as never };
          const r = await reportPlayer(see, w.ann, w.bob.id, "Something else", null, T0);
          // (The reported player gone before they're looked up: no such player.)
          if (!r.ok) expect([gone, r.message]).toEqual(["reported", SERVER_LINES.noPlayer]);
        },
        // (A report that went in opens its case, though the reporter left right after.)
        also: () => (!written && db.prepare("SELECT 1 FROM fairplay_cases").get() ? ["a case with no report"] : []),
      };
    });
    expect(left).toEqual([]);
    expect(done.m.db.prepare("SELECT (SELECT COUNT(*) FROM reports) AS reports, (SELECT COUNT(*) FROM fairplay_cases) AS cases").get()).toMatchObject({ reports: 1, cases: 1 });
  });

  it("a bug report whose account just went is kept, naming nobody", async () => {
    const { m, ann } = await world();
    expect(await saveReport(m.sql, { kind: "bug", note: "stuck", where: "home", trail: [], recent: [], diag: { device: "phone", version: "1", account: "gone" } } as never, "gone", T0)).toMatch(/^\w{6}$/);
    const r = m.db.prepare("SELECT account, note, diag FROM ops_reports").get() as { account: string | null; note: string; diag: string };
    expect(r).toMatchObject({ account: null, note: "stuck" });
    expect(JSON.parse(r.diag)).toMatchObject({ where: "home", account: null });
    await saveReport(m.sql, { kind: "bug", note: "mine", where: "home", trail: [], recent: [], diag: { device: "phone", version: "1", account: ann.id } } as never, ann.id, T0);
    expect(m.db.prepare("SELECT account, json_extract(diag, '$.account') AS said FROM ops_reports WHERE note = 'mine'").get()).toMatchObject({ account: ann.id, said: ann.id });
  });

  it("a kept file still takes a note, and a person's decision, once its account is gone", async () => {
    const { m, ann } = await world();
    await setCase(m.sql, ann.id, "review", "detection", "why", T0);
    expect(await deleteAccount(m.sql, ann, T0 + 1)).toEqual({ keptFairPlay: true });
    await logCase(m.sql, ann.id, "note", "detection", "one more", T0 + 2);
    await setCase(m.sql, ann.id, "banned", "admin:x", "sure", T0 + 3);
    expect(await caseOf(m.sql, ann.id)).toMatchObject({ status: "banned", reason: "sure" });
    expect((m.db.prepare("SELECT action FROM fairplay_log WHERE user_id = ? ORDER BY id").all(ann.id) as { action: string }[]).map((r) => r.action)).toEqual(["review", "account deleted", "note", "banned"]);
  });
});
