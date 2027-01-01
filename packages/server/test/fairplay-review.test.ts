import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import type { FairMove } from "@chessroyale/anticheat";
import { createGuest, ensureSchema, recordResult, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { caseOf, decide, LET_GO, letGoOld, purgeEvidence, raiseCase, recordFairPlay, setCase } from "../src/fairplay.ts";
import { deepCheckRun, type DeepSearch } from "../src/fairplay-deep.ts";
import { memoryDb } from "./memory-db.ts";

const DAY = 86_400_000;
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
/** A stored match with just what the levels read. */
let made = 0;
const scored = (sql: Sql, id: string, at: number, score: number, counted = 20, mode = "crowd") =>
  sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves) VALUES (?, ?, ?, ?, ?, 1500, ?, 'none', ?, '[]')", id, `M${++made}`, mode, at, counted, score, JSON.stringify({ evidence: 0 }));
/** The deep check's numbers: Bb5 best, a3 the worst. */
const search: DeepSearch = async (_fen, moves) => moves.map((m) => ({ move: m, expected: m === "f1b5" ? 0.6 : m === "a2a3" ? 0.4 : 0.5 }));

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

  it("one match never opens a review by itself, however high it scores: alone, beside quiet matches, or on an account linked to a pooled one", async () => {
    const most = LV.reviewAverage * LV.reviewOver + 5;
    expect((await level([[most]]))[0]).toBe("watch");
    expect((await level([[most], ...same(3, LV.watch - 0.01)]))[0]).toBe("watch");
    expect((await level([[most], [LV.watch]]))[0]).toBe("review");
    // The real score: a rated player whose earlier matches were quiet, then an engine's match far above them.
    const { sql, target, ann } = await world();
    await setCase(sql, ann.id, "pool", "detection", "level ban: one match", T - 3 * DAY, null, "crowd");
    for (const linked of [false, true]) {
      const p = linked ? target : await player(sql, "Rated");
      await sql.run("UPDATE users SET rating = 1500 WHERE id = ?", p.id);
      if (linked) await raiseCase(sql, p.id, "watch", "evasion", `linked to pooled account ${ann.id}: plays from its device`, T - 1000);
      await recordFairPlay(sql, p.id, { lobby: "QUIET", mode: "crowd", moves: picks(20, false) }, T);
      const r = await recordFairPlay(sql, p.id, { lobby: "ENGIN", mode: "crowd", moves: picks(20, true) }, T + 1);
      expect(r.summary.score).toBeGreaterThanOrEqual(LV.reviewAverage * LV.reviewOver);
      expect([r.verdict.level, (await caseOf(sql, p.id))?.status], String(linked)).toEqual(["watch", "watch"]);
    }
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

  it("a match that reaches it while it's read waits for the rest, and is read in full; one a decision has weighed leaves the queue at the cap", async () => {
    for (const decided of [false, true]) {
      const { sql, target } = await world();
      await recordFairPlay(sql, target.id, { lobby: "STRNG", mode: "crowd", moves: picks(14, true) }, T - 1000);
      // (Its score before the reads, from the devices' numbers, was under it.)
      await sql.run("UPDATE fairplay_matches SET score = ?", FAIRPLAY.deep.fullScore - 1);
      if (decided) await sql.run("UPDATE fairplay_cases SET decided_at = ?, decided_by = 'admin:e'", T);
      const row = () => sql.first<{ score: number; q: number; done: number }>("SELECT score, deep_queued AS q, deep_done AS done FROM fairplay_matches");
      expect((await deepCheckRun(sql, search, T, { perRun: 100, all: true })).searches).toBe(LV.banMatchChecked * SEARCHES);
      expect((await row())!.score).toBeGreaterThanOrEqual(FAIRPLAY.deep.fullScore);
      expect(await row()).toMatchObject({ q: decided ? 0 : 1, done: 0 });
      expect((await deepCheckRun(sql, search, T + 1, { perRun: 100, all: true })).searches).toBe(decided ? 0 : (14 - LV.banMatchChecked) * SEARCHES);
      expect(await row()).toMatchObject({ q: 0, done: decided ? 0 : 1 });
    }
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
    // (By the schedule only: a match's end never spends its database calls on them.)
    await purgeEvidence(sql, T, true);
    expect(await status(sql, target.id)).toBe("review");
    await letGoOld(sql, T);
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

  it("two runs at once write one line, and a person's decision between its read and its write wins, let go or not", async () => {
    for (const again of [false, true]) {
      const { sql, target } = await world();
      if (again) for (let i = 0; i < LV.reviewOver; i++) await scored(sql, target.id, T - DAY - i, 9);
      await raiseCase(sql, target.id, "review", "detection", OLD.one, T - DAY);
      await Promise.all([letGoOld(sql, T), letGoOld(sql, T)]);
      expect(await sql.all("SELECT id FROM fairplay_log WHERE user_id = ? AND at >= ?", target.id, T), String(again)).toHaveLength(1);
      const other = await player(sql, "Other");
      if (again) for (let i = 0; i < LV.reviewOver; i++) await scored(sql, other.id, T - DAY - i, 9);
      await raiseCase(sql, other.id, "review", "detection", OLD.one, T - DAY);
      let cleared = false;
      const between: Sql = {
        ...sql,
        all: async (q: string, ...p: unknown[]) => {
          const rows = await sql.all(q, ...p);
          if (!cleared && q.includes("INDEXED BY fairplay_cases_status")) {
            cleared = true;
            await decide(sql, other.id, "clear", "admin:e", "a strong honest player", T + 1);
          }
          return rows as never;
        },
      };
      await letGoOld(between, T + 2);
      expect(cleared).toBe(true);
      expect(await caseOf(sql, other.id), String(again)).toMatchObject({ status: "cleared", decided_by: "admin:e" });
      expect(await sql.all("SELECT id FROM fairplay_log WHERE user_id = ? AND at >= ?", other.id, T + 2)).toEqual([]);
    }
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

describe("the room record on stored matches (Jan 1, 2027)", () => {
  /** A quiet match's picks in a room of 40 rated about 1500, a quarter of it on the best move: most of these the best, or few. */
  const room = (engine: boolean): FairMove[] =>
    (engine ? "bbsbbbbbs" : "bagsagbas").split("").map((c, i) => {
      const [move, loss] = ({ b: ["f1b5", 0], s: ["d2d4", 2], g: ["b1c3", 4], a: ["a2a3", 12] } as const)[c as "b" | "s" | "g" | "a"];
      return {
        ply: 22 + 2 * i, fen: OPEN, move, best: "f1b5", loss, bestExp: 0.55, near: 2, gap: 2, crowd: 40, crowdFound: 22, thinkMs: 6000, away: 0, legal: 27, top: ["f1b5", "d2d4", "f1c4"],
        room: { f1b5: [10, 16000, 0], d2d4: [8, 12160, 2], b1c3: [10, 14800, 4], a2a3: [12, 17040, 12] },
      } satisfies FairMove;
    });
  const play = async (sql: Sql, id: string, n: number, engine: boolean, from = T) => {
    let last;
    for (let i = 0; i < n; i++) last = await recordFairPlay(sql, id, { lobby: `R${++made}`, mode: "crowd", moves: room(engine) }, from + i * DAY);
    return last!;
  };
  const row = (sql: Sql, id: string) => sql.all<{ score: number; queued: number; room: number; moves: number }>("SELECT score, COALESCE(deep_queued, 0) AS queued, json_array_length(summary, '$.room') AS room, moves IS NOT NULL AS moves FROM fairplay_matches WHERE user_id = ? ORDER BY played_at", id);

  it("opens a watch with its own line, and asks for no deep check; a person's matches open nothing", async () => {
    const { sql, target, ann } = await world();
    await play(sql, ann.id, 12, false);
    expect(await caseOf(sql, ann.id)).toBeNull();
    const r = await play(sql, target.id, 12, true);
    expect(r).toMatchObject({ verdict: { level: "watch", path: "room" }, acted: "watch" });
    expect(await caseOf(sql, target.id)).toMatchObject({ status: "watch", reason: expect.stringMatching(/^the room record: \d+ moves of \d+ matches read /) });
    const rows = await row(sql, target.id);
    expect(Math.max(...rows.map((x) => x.score))).toBeLessThan(FAIRPLAY.deep.queueScore);
    expect(rows.every((x) => x.queued === 0 && x.room === 9)).toBe(true);
  });

  it("outlives the moves, which go on their day with the room's answers; a person's decision ends what came before it", async () => {
    const { sql, target } = await world();
    await play(sql, target.id, 1, true);
    const later = T + 10 * DAY;
    await purgeEvidence(sql, later, true);
    expect((await row(sql, target.id)).every((x) => x.moves === 0 && x.room === 9)).toBe(true);
    const one = await play(sql, target.id, 2, true, later - DAY);
    expect(one.verdict.reasons[0]).toMatch(/^the room record: 27 moves of 3 matches/);
    expect((await decide(sql, target.id, "clear", "admin:1", "looked at it", later + 1)).ok).toBe(true);
    const next = await recordFairPlay(sql, target.id, { lobby: "NEXT", mode: "crowd", moves: room(true) }, later + 2);
    expect(next.verdict.level).toBe("none");
  });
});
