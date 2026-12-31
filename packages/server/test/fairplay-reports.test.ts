import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import type { FairMove } from "@chessroyale/anticheat";
import { createGuest, ensureSchema, recordResult, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { deleteAccount } from "../src/account-data.ts";
import { caseOf, eligibleForRanked, PLACE, recordFairPlay, reportPlayer, setCase } from "../src/fairplay.ts";
import { deepCheckRun, type DeepSearch } from "../src/fairplay-deep.ts";
import { memoryDb, sharedGame } from "./memory-db.ts";

const DAY = 86_400_000;
const R = FAIRPLAY.reports;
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
