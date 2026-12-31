import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import type { FairMove } from "@chessroyale/anticheat";
import { createGuest, ensureSchema, recordResult, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { caseOf, decide, eligibleForRanked, LET_GO, letGoOld, PLACE, purgeEvidence, raiseCase, recordFairPlay, reportPlayer, setCase } from "../src/fairplay.ts";
import { deepCheckRun, type DeepSearch } from "../src/fairplay-deep.ts";
import { memoryDb, sharedGame } from "./memory-db.ts";

const DAY = 86_400_000;
const R = FAIRPLAY.reports;
const LV = FAIRPLAY.levels;
/** Noon (UTC): not one of the deep check's off-peak hours. */
const T = Date.UTC(2026, 11, 1, 12);

async function player(sql: Sql, name: string): Promise<User> {
  const g = await createGuest(sql, 1000, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, 1000);
}
async function world() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const [target, ann, bo] = [await player(sql, "Target"), await player(sql, "Ann"), await player(sql, "Bo")];
  for (const p of [ann, bo]) await sharedGame(sql, p.id, target.id);
  return { sql, target, ann, bo };
}
/** A real position: 27 legal moves, so SEARCHES searches (one group of 8 each). */
const OPEN = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
const SEARCHES = 4;
/** `n` counted picks: the engine's, or a person's (none of them its best). */
const picks = (n: number, engine: boolean): FairMove[] =>
  Array.from({ length: n }, (_, i) => ({
    ply: 14 + 2 * i, fen: OPEN, move: engine ? "f1b5" : "a2a3", best: "f1b5", loss: engine ? 0 : 12, bestExp: 0.55, near: 1, gap: 3,
    crowd: 40, crowdFound: engine && i % 4 === 0 ? 2 : 24, thinkMs: engine ? 3500 : 6000, away: 0, legal: 27, top: ["f1b5", "f1c4", "d2d4"],
  }));
const quietMatch = (sql: Sql, id: string, lobby: string, at: number) => recordFairPlay(sql, id, { lobby, mode: "crowd", moves: picks(12, false) }, at);
const queued = async (sql: Sql, id: string) => (await sql.all<{ q: number | null }>("SELECT deep_queued AS q FROM fairplay_matches WHERE user_id = ? ORDER BY played_at", id)).map((r) => r.q ?? 0);
const places = async (sql: Sql, id: string) => (await sql.all<{ reason: string }>("SELECT reason FROM fairplay_log WHERE user_id = ? AND by = 'reports' ORDER BY id", id)).map((l) => l.reason).filter((r) => r.startsWith(PLACE)).length;
/** A stored match with just what the levels read. */
let made = 0;
const scored = (sql: Sql, id: string, at: number, score: number, counted = 20, mode = "crowd") =>
  sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves) VALUES (?, ?, ?, ?, ?, 1500, ?, 'none', ?, '[]')", id, `M${++made}`, mode, at, counted, score, JSON.stringify({ evidence: 0 }));
/** The deep check's numbers: Bb5 best, a3 the worst. */
const search: DeepSearch = async (_fen, moves) => moves.map((m) => ({ move: m, expected: m === "f1b5" ? 0.6 : m === "a2a3" ? 0.4 : 0.5 }));

describe("a cheating report asks for a deeper look; only the games decide (Dec 31)", () => {
  it("it opens no case and holds nothing, however many report; one place a player in placeDays", async () => {
    const { sql, target, ann, bo } = await world();
    for (let i = 0; i < R.placeGames + 2; i++) await quietMatch(sql, target.id, `QU${i}AA`, T - (20 - i) * 60_000);
    expect(await queued(sql, target.id)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    // The match reported and the newest `placeGames` wait for the deep check.
    expect(await reportPlayer(sql, ann, target.id, "Cheating", "QU2AA", T)).toEqual({ ok: true });
    expect(await queued(sql, target.id)).toEqual([0, 0, 1, 1, 1, 1, 1]);
    // A second reporter within the minute, and a third days later: kept, and no second place.
    expect(await reportPlayer(sql, bo, target.id, "Cheating", "QU2AA", T + 30_000)).toEqual({ ok: true });
    const cy = await player(sql, "Cy");
    await sharedGame(sql, cy.id, target.id);
    await reportPlayer(sql, cy, target.id, "Cheating", null, T + R.placeDays * DAY - 1);
    expect(await places(sql, target.id)).toBe(1);
    expect(await sql.all("SELECT id FROM reports WHERE target = ?", target.id)).toHaveLength(3);
    expect(await caseOf(sql, target.id)).toBeNull();
    expect(await eligibleForRanked(sql, target.id)).toBe(true);
    // Once placeDays are over, a report buys another.
    await reportPlayer(sql, cy, target.id, "Cheating", "ZZZZZ", T + R.placeDays * DAY);
    expect(await places(sql, target.id)).toBe(2);
  });

  it("two reports at the same moment make one place", async () => {
    const { sql, target, ann, bo } = await world();
    await Promise.all([ann, bo].map((p) => reportPlayer(sql, p, target.id, "Cheating", null, T)));
    expect(await places(sql, target.id)).toBe(1);
  });

  it("the place takes in what they play in the next placeNextDays, kept the full time; after that a quiet match is as anyone's", async () => {
    const { sql, target, ann } = await world();
    await reportPlayer(sql, ann, target.id, "Cheating", null, T);
    const last = T + R.placeNextDays * DAY - 1;
    await quietMatch(sql, target.id, "NEXTA", last);
    await quietMatch(sql, target.id, "NEXTB", last + 1);
    expect(await queued(sql, target.id)).toEqual([1, 0]);
    expect((await sql.all<{ k: number }>("SELECT keep_until AS k FROM fairplay_matches ORDER BY played_at")).map((r) => r.k)).toEqual([last + FAIRPLAY.evidenceDays * DAY, last + 1 + FAIRPLAY.evidenceDaysUnflagged * DAY]);
  });

  it("the games decide: a reported player's quiet match read by the deep check opens nothing; an engine's match opens what its score does", async () => {
    const { sql, target, ann, bo } = await world();
    await quietMatch(sql, target.id, "QUIET", T - 1000);
    await reportPlayer(sql, ann, target.id, "Cheating", "QUIET", T);
    // (Off-peak only, as a watch's.)
    expect((await deepCheckRun(sql, search, T + 1, { perRun: 100 })).searches).toBe(0);
    expect((await deepCheckRun(sql, search, T + 1, { perRun: 100, all: true })).matches).toBe(1);
    expect(await caseOf(sql, target.id)).toBeNull();
    const other = await player(sql, "Other");
    await sharedGame(sql, bo.id, other.id);
    await reportPlayer(sql, bo, other.id, "Cheating", null, T);
    expect(await recordFairPlay(sql, other.id, { lobby: "ENGIN", mode: "crowd", moves: picks(20, true) }, T + 5)).toMatchObject({ acted: "watch" });
    expect(await caseOf(sql, other.id)).toMatchObject({ status: "watch", reason: expect.stringMatching(/^a match scored/) });
  });

  it("a report on a player in review, pooled or banned changes nothing but the list of reports; one at watch or cleared gets a place", async () => {
    for (const status of ["review", "pool", "banned", "watch", "cleared"] as const) {
      const { sql, target, ann } = await world();
      await setCase(sql, target.id, status, "admin:e", "a person's decision", T - 1000);
      const before = await caseOf(sql, target.id);
      expect(await reportPlayer(sql, ann, target.id, "Cheating", null, T)).toEqual({ ok: true });
      expect(await caseOf(sql, target.id)).toEqual(before);
      expect(await places(sql, target.id), status).toBe(status === "watch" || status === "cleared" ? 1 : 0);
      expect(await sql.all("SELECT id FROM reports")).toHaveLength(1);
    }
  });

  it("only a signed-in player who shared a match asks for it: no guest, stranger, test account or resident, and none about a resident; a 50 v 50 is shared whichever result came first", async () => {
    const { sql, target, ann } = await world();
    const guest = (await createGuest(sql, 1000, "Guest")).user;
    const [stranger, tester, res] = [await player(sql, "Stranger"), await player(sql, "Tester"), await player(sql, "Res")];
    for (const p of [guest, tester, res]) await sharedGame(sql, p.id, target.id);
    await sql.run("UPDATE users SET test = 1 WHERE id = ?", tester.id);
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", res.id);
    for (const p of [guest, stranger, tester]) expect(await reportPlayer(sql, p, target.id, "Cheating", null, T)).toEqual({ ok: true });
    expect(await reportPlayer(sql, { ...res, resident: 1 } as User, target.id, "Cheating", null, T)).toEqual({ ok: true });
    await sharedGame(sql, ann.id, res.id);
    await reportPlayer(sql, ann, res.id, "Cheating", null, T);
    expect([await places(sql, target.id), await places(sql, res.id)]).toEqual([0, 0]);
    // (Kept to read, but for the resident's own.)
    expect(await sql.all("SELECT id FROM reports")).toHaveLength(4);
    for (const [name, first] of [["Early", true], ["Late", false]] as const) {
      const [p, q] = [await player(sql, name), await player(sql, `${name}Two`)];
      for (const [u, at] of [[p, first ? 9000 : 9500], [q, first ? 9500 : 9000]] as const) await recordResult(sql, u.id, { mode: "crowd", online: true, placement: 3, players: 100, lobby: "QWERT", ranked: true }, at);
      await reportPlayer(sql, p, q.id, "Cheating", "QWERT", T);
      expect(await places(sql, q.id), name).toBe(1);
    }
  });

  it("a reporter gets placesPerReporter places in placeDays", async () => {
    const { sql, ann } = await world();
    const about: User[] = [];
    for (let i = 0; i <= R.placesPerReporter; i++) {
      about.push(await player(sql, `P${i}`));
      await sharedGame(sql, ann.id, about[i]!.id);
      await reportPlayer(sql, ann, about[i]!.id, "Cheating", null, T + i);
    }
    expect(await Promise.all(about.map((p) => places(sql, p.id)))).toEqual([...Array.from({ length: R.placesPerReporter }, () => 1), 0]);
  });

  it("a reporter whose places keep coming back clean buys none until they're cleanDays old; one that led to a review keeps them buying", async () => {
    for (const found of [false, true]) {
      const { sql, ann } = await world();
      const about = async (name: string, at: number) => {
        const p = await player(sql, name);
        await sharedGame(sql, ann.id, p.id);
        await quietMatch(sql, p.id, "QUIET", at - 1000);
        await reportPlayer(sql, ann, p.id, "Cheating", null, at);
        return p;
      };
      if (found) await setCase(sql, (await about("Zed", T)).id, "review", "detection", "5 matches averaged 4", T + 1);
      for (let i = 0; i < R.cleanReports; i++) await about(`P${i}`, T + i);
      // (Not read yet: they count for nothing either way.)
      const at = T + R.placeDays * DAY;
      expect(await places(sql, (await about("Four", at)).id)).toBe(1);
      while ((await deepCheckRun(sql, search, at + 1, { perRun: 1000, all: true })).matches);
      expect(await places(sql, (await about("Five", at + 2)).id)).toBe(found ? 1 : 0);
      expect(await places(sql, (await about("Six", at + 3 + R.cleanDays * DAY)).id)).toBe(1);
    }
  });

  it("a reporter who deletes their account: the place stands, and the report is off the list as any of theirs", async () => {
    const { sql, target, ann } = await world();
    await quietMatch(sql, target.id, "QUIET", T - 1000);
    await reportPlayer(sql, ann, target.id, "Cheating", "QUIET", T);
    await deleteAccount(sql, (await sql.first<User>("SELECT * FROM users WHERE id = ?", ann.id))!, T + 1000);
    expect(await places(sql, target.id)).toBe(1);
    expect(await queued(sql, target.id)).toEqual([1]);
    expect(await caseOf(sql, target.id)).toBeNull();
  });
});

describe("the crowd's review: the average of the newest matches, on stored matches (Dec 31)", () => {
  /** What the next quiet match (its own score 0, of too few moves to count) makes of the scores stored, newest first. */
  const level = async (scores: readonly (readonly [number, number?, string?])[]) => {
    const { sql, target } = await world();
    for (const [i, [s, counted, mode]] of scores.entries()) await scored(sql, target.id, T - i - 1, s, counted, mode);
    const r = await recordFairPlay(sql, target.id, { lobby: "LASTT", mode: "crowd", moves: picks(LV.reviewCounted - 1, false) }, T);
    return [r.verdict.level, (await caseOf(sql, target.id))?.reason ?? null];
  };
  const same = (n: number, s: number) => Array.from({ length: n }, () => [s] as const);

  it("exactly at the bar is a review; a hundredth under it in the sum isn't", async () => {
    expect(await level(same(LV.windowMatches, LV.reviewAverage))).toEqual(["review", `${LV.windowMatches} matches averaged ${LV.reviewAverage}`]);
    expect((await level([...same(LV.windowMatches - 1, LV.reviewAverage), [LV.reviewAverage - 0.01]]))[0]).toBe("watch");
  });

  it("fewer than reviewOver matches are counted over reviewOver; matches of too few counted moves say nothing", async () => {
    const needed = LV.reviewAverage * LV.reviewOver;
    expect(await level([[needed / 2], [needed / 2]])).toEqual(["review", `2 matches averaged ${LV.reviewAverage}, counted over ${LV.reviewOver}`]);
    expect((await level([[needed / 2], [needed / 2 - 0.01]]))[0]).toBe("watch");
    expect((await level([[needed / 2, LV.reviewCounted], [needed / 2, LV.reviewCounted - 1]]))[0]).toBe("watch");
  });

  it("every mode's matches count together", async () => {
    expect((await level([[4, 20, "crowd"], [4, 20, "raid"], [4, 20, "squads"], [4, 20, "crowd"], [4, 20, "raid"]]))[0]).toBe("review");
  });
});

describe("a match at deep.fullScore is read as a review's are (Dec 31)", () => {
  it("at any hour and every counted move; one under it off-peak, as far as levels.banMatchChecked", async () => {
    const { sql, target, ann } = await world();
    const at = (score: number, id: string) => sql.run("UPDATE fairplay_matches SET score = ? WHERE user_id = ?", score, id);
    for (const p of [target, ann]) await recordFairPlay(sql, p.id, { lobby: "STRNG", mode: "crowd", moves: picks(12, true) }, T - 1000);
    await at(FAIRPLAY.deep.fullScore, target.id);
    await at(FAIRPLAY.deep.fullScore - 0.01, ann.id);
    expect((await caseOf(sql, target.id))?.status).toBe("watch");
    expect(await deepCheckRun(sql, search, T, { perRun: 100 })).toEqual({ searches: 12 * SEARCHES, matches: 1 });
    expect((await sql.all<{ user_id: string }>("SELECT user_id FROM fairplay_matches WHERE deep_done = 1")).map((r) => r.user_id)).toEqual([target.id]);
    expect(await deepCheckRun(sql, search, T, { perRun: 100, all: true })).toEqual({ searches: LV.banMatchChecked * SEARCHES, matches: 1 });
  });
});

describe("cases open from before Dec 31 that rest only on the rules that ended (letGoOld)", () => {
  const OLD = { one: "a match scored 9.1", two: "two matches scored 13", many: "3 players reported cheating within 7 days", report: "reported: Cheating" };
  const status = async (sql: Sql, id: string) => (await caseOf(sql, id))?.status;

  it("a review goes back to watch when a match of theirs is at watch, else closes; its held results count again; a report's watch closes; a second pass writes nothing", async () => {
    const { sql, target, ann, bo } = await world();
    await scored(sql, target.id, T - DAY, 9.1);
    await recordResult(sql, target.id, { mode: "crowd", online: true, placement: 1, players: 100, rating: 2000, ranked: true }, T - DAY);
    await raiseCase(sql, target.id, "review", "detection", OLD.one, T - DAY);
    expect(await sql.first("SELECT held FROM results WHERE user_id = ?", target.id)).toEqual({ held: 1 });
    await raiseCase(sql, ann.id, "watch", "reports", OLD.report, T - 2 * DAY);
    await raiseCase(sql, ann.id, "review", "reports", OLD.many, T - DAY);
    await raiseCase(sql, bo.id, "watch", "reports", OLD.report, T - DAY);
    await purgeEvidence(sql, T, true);
    expect(await Promise.all([target, ann, bo].map((p) => status(sql, p.id)))).toEqual(["watch", "closed", "closed"]);
    expect(await sql.first("SELECT held FROM results WHERE user_id = ?", target.id)).toEqual({ held: 0 });
    // (No decision: what they played before still counts.)
    expect(await caseOf(sql, target.id)).toMatchObject({ decided_at: null, reason: LET_GO });
    const lines = (await sql.all("SELECT id FROM fairplay_log")).length;
    await letGoOld(sql, T + 1);
    expect((await sql.all("SELECT id FROM fairplay_log")).length).toBe(lines);
  });

  it("another report of theirs keeps them at watch, for a person to read", async () => {
    const { sql, target } = await world();
    await raiseCase(sql, target.id, "watch", "reports", "reported: Offensive name or icon", T - 2 * DAY);
    await raiseCase(sql, target.id, "review", "reports", OLD.many, T - DAY);
    await letGoOld(sql, T);
    expect(await status(sql, target.id)).toBe("watch");
  });

  it("today's rule says review too: the case stays, its log says today's reason once", async () => {
    const { sql, target } = await world();
    for (let i = 0; i < LV.reviewOver; i++) await scored(sql, target.id, T - DAY - i, 9);
    await raiseCase(sql, target.id, "review", "detection", OLD.two, T - DAY);
    await letGoOld(sql, T);
    await letGoOld(sql, T + 1);
    expect(await status(sql, target.id)).toBe("review");
    expect(await sql.all("SELECT action, by, reason FROM fairplay_log WHERE at >= ?", T)).toEqual([{ action: "note", by: "detection", reason: "5 matches averaged 9" }]);
  });

  it("what a person, evasion or 1 v 1's own review opened, decided or added to stays", async () => {
    const { sql, target, ann, bo } = await world();
    const cy = await player(sql, "Cy");
    // A person opened it in the same words; a person said Keep in review; evasion added its line; 1 v 1 is at review.
    await setCase(sql, target.id, "review", "admin:e", OLD.one, T - DAY);
    await raiseCase(sql, ann.id, "review", "detection", OLD.one, T - DAY);
    await decide(sql, ann.id, "review", "admin:e", "still looking", T - 1000);
    await raiseCase(sql, bo.id, "review", "detection", OLD.one, T - DAY);
    await raiseCase(sql, bo.id, "watch", "evasion", "shares a device", T - 1000);
    await raiseCase(sql, cy.id, "review", "reports", OLD.many, T - DAY);
    await sql.run("INSERT INTO fairplay_duel (user_id, at, level, score, verdict) VALUES (?, ?, 'review', 15, '{}')", cy.id, T - 1000);
    await letGoOld(sql, T);
    for (const p of [target, ann, bo, cy]) expect(await status(sql, p.id), p.name).toBe("review");
  });
});
