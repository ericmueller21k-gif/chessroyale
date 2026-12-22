import { describe, expect, it } from "vitest";
import { legalMoves, stockfishRefuses } from "@chessroyale/chess";
import { FAIRPLAY } from "@chessroyale/core";
import { matchSignals, type FairMove } from "@chessroyale/anticheat";
import { createGuest, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { banCheck, caseOf, decide, isLinked, queueDeep, recordFairPlay, relevel, setCase, type CaseMailer } from "../src/fairplay.ts";
import { RECOUNT_BEFORE, deepCheckRun, deepResult, offPeak, recountDeep, type DeepSearch } from "../src/fairplay-deep.ts";
import { memoryDb } from "./memory-db.ts";

const HOUR = 3_600_000;
/** A day at 05:00 UTC (off-peak) and at 18:00 UTC (peak). */
const QUIET = Date.UTC(2026, 9, 10, 5);
const BUSY = Date.UTC(2026, 9, 10, 18);

async function player(sql: Sql, name: string): Promise<User> {
  const g = await createGuest(sql, 1000, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, 1000);
}

/** An engine user's match: every counted move the best; every fourth position one the crowd missed. */
function engineMatch(n = 20): FairMove[] {
  return Array.from({ length: n }, (_, i) => ({
    ply: 14 + 2 * i,
    fen: "8/8/8/8/8/8/8/K6k w - - 0 1",
    move: "a1a2",
    best: "a1a2",
    loss: 0,
    bestExp: 0.55,
    near: 1,
    gap: 3,
    crowd: 40,
    crowdFound: i % 4 === 0 ? 2 : 24,
    thinkMs: 3500,
    away: 0,
    legal: 3,
    top: ["a1a2", "a1b1", "a1b2"],
  }));
}

/** A deep search where `best` is best and the rest lose 5 points each; counts its calls. */
function fakeSearch(best = "a1a2") {
  const calls: string[][] = [];
  const search: DeepSearch = async (_fen, moves) => {
    calls.push([...moves]);
    return moves.map((m) => ({ move: m, expected: m === best ? 0.55 : 0.5 }));
  };
  return { calls, search };
}

describe("the deep re-check", () => {
  it("a pick's rank among the candidates and its loss by the deep search's numbers", () => {
    const scores = [
      { move: "a", expected: 0.6 },
      { move: "b", expected: 0.58 },
      { move: "c", expected: 0.5 },
    ];
    expect(deepResult("a", scores)).toEqual({ best: "a", rank: 1, loss: 0, top: ["a", "b", "c"] });
    expect(deepResult("c", scores)).toEqual({ best: "a", rank: 3, loss: 10, top: ["a", "b", "c"] });
    expect(deepResult("z", scores)).toBeNull();
  });

  it("off-peak hours", () => {
    expect(offPeak(QUIET)).toBe(true);
    expect(offPeak(BUSY)).toBe(false);
  });

  it("checks a flagged player's counted moves (every legal move, the pick's group first), then the level can ban", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Cheat");
    const sent: string[] = [];
    const mail: CaseMailer = async (_u, kind) => void sent.push(kind);
    const saved = FAIRPLAY.enforcement;
    (FAIRPLAY as { enforcement: string }).enforcement = "ban";
    try {
      const a = await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: engineMatch() }, QUIET - 2 * HOUR, mail);
      const b = await recordFairPlay(sql, p.id, { lobby: "BBBBB", mode: "crowd", moves: engineMatch() }, QUIET - HOUR, mail);
      // Without the deep re-check, no ban: review at most.
      expect([a.acted, b.acted]).not.toContain("ban");
      expect((await caseOf(sql, p.id))?.status).toBe("review");
      const { calls, search } = fakeSearch();
      const r = await deepCheckRun(sql, search, QUIET, { mail, perRun: 100 });
      expect(r).toEqual({ searches: 40, matches: 2 });
      // (The engine's own candidates: every legal move of the position, the pick first; a1 has three.)
      expect(calls[0]![0]).toBe("a1a2");
      expect([...calls[0]!].sort()).toEqual(["a1a2", "a1b1", "a1b2"]);
      const rows = await sql.all<{ summary: string; deep_done: number }>("SELECT summary, deep_done FROM fairplay_matches ORDER BY id");
      expect(rows.map((x) => x.deep_done)).toEqual([1, 1]);
      expect(JSON.parse(rows[0]!.summary)).toMatchObject({ deepChecked: 20, deepMatch: 20 });
      expect((await caseOf(sql, p.id))?.status).toBe("banned");
      expect(sent).toEqual(["banned"]);
      // Done: nothing more to search.
      expect((await deepCheckRun(sql, search, QUIET + 1000, { mail })).searches).toBe(0);
    } finally {
      (FAIRPLAY as { enforcement: string }).enforcement = saved;
    }
  });

  it("as shipped (Nov 10, the engine pool), detection never bans: the same overwhelming evidence pools them, and emails nobody", async () => {
    expect(FAIRPLAY.enforcement).toBe("pool");
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Cheat");
    const sent: string[] = [];
    const mail: CaseMailer = async (_u, kind) => void sent.push(kind);
    await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: engineMatch() }, QUIET - 2 * HOUR, mail);
    await recordFairPlay(sql, p.id, { lobby: "BBBBB", mode: "crowd", moves: engineMatch() }, QUIET - HOUR, mail);
    await deepCheckRun(sql, fakeSearch().search, QUIET, { mail, perRun: 100 });
    expect(JSON.parse((await sql.first<{ summary: string }>("SELECT summary FROM fairplay_matches ORDER BY id LIMIT 1"))!.summary)).toMatchObject({ deepChecked: 20, deepMatch: 20 });
    expect((await caseOf(sql, p.id))?.status).toBe("pool");
    expect(sent).toEqual([]);
  });

  it("the near-best catch-up (Nov 11): an open case's matches stored before the count are worked out again from their stored deep results, no searches; an engine user pools with no new match; a second run changes nothing", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Eddie");
    // Another engine's top move every pick: our deep re-check's exact best on 15 of 20, the rest half a point off (Stockfish 19 against
    // our 17.1, the live demo). As the deep re-check stored it before Nov 11: deepMatch the exact count, no deepExact.
    const top = ["a1a2", "a1b1", "a1b2"];
    const eddie = engineMatch().map((m, i) => ({ ...m, deep: i % 4 === 1 ? { best: "a1b1", rank: 2, loss: 0.5, top: ["a1b1", "a1a2", "a1b2"] } : { best: "a1a2", rank: 1, loss: 0, top } }));
    const old = (moves: FairMove[]) => {
      const { deepExact, ...rest } = matchSignals(moves, null);
      return JSON.stringify({ ...rest, deepMatch: deepExact });
    };
    for (const [lobby, at] of [["AAAAA", QUIET - 2 * HOUR], ["BBBBB", QUIET - HOUR]] as const) {
      await recordFairPlay(sql, p.id, { lobby, mode: "crowd", moves: engineMatch() }, at);
      await sql.run("UPDATE fairplay_matches SET moves = ?, summary = ?, deep_done = 1, deep_queued = 0 WHERE user_id = ? AND lobby = ?", JSON.stringify(eddie), old(eddie), p.id, lobby);
    }
    await setCase(sql, p.id, "review", "detection", "a match scored 14", QUIET - HOUR);
    // Someone with no open case: left alone.
    const q = await player(sql, "Quiet");
    await recordFairPlay(sql, q.id, { lobby: "CCCCC", mode: "crowd", moves: engineMatch() }, QUIET - HOUR);
    await sql.run("UPDATE fairplay_matches SET moves = ?, summary = ? WHERE user_id = ?", JSON.stringify(eddie), old(eddie), q.id);
    await sql.run("DELETE FROM fairplay_cases WHERE user_id = ?", q.id);
    expect(await recountDeep(sql, QUIET)).toBe(2);
    const rows = await sql.all<{ summary: string }>("SELECT summary FROM fairplay_matches WHERE user_id = ?", p.id);
    for (const r of rows) expect(JSON.parse(r.summary)).toMatchObject({ deepChecked: 20, deepMatch: 20, deepExact: 15 });
    expect(await caseOf(sql, p.id)).toMatchObject({ status: "pool", reason: expect.stringMatching(/^level ban: .*moves near the engine's best/) });
    expect(JSON.parse((await sql.first<{ summary: string }>("SELECT summary FROM fairplay_matches WHERE user_id = ?", q.id))!.summary).deepExact).toBeUndefined();
    // Idempotent: nothing left to catch up, so no new log line either.
    const log = async () => (await sql.all("SELECT id FROM fairplay_log WHERE user_id = ?", p.id)).length;
    const lines = await log();
    expect(await recountDeep(sql, QUIET + HOUR)).toBe(0);
    expect(await log()).toBe(lines);
    expect((await caseOf(sql, p.id))?.status).toBe("pool");
  });

  it("the catch-up's bounds (the review of #629, m3 and m5): a cleared case (a Release) and any match played from RECOUNT_BEFORE on are left as they are", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const top = ["a1a2", "a1b1", "a1b2"];
    const eddie = engineMatch().map((m, i) => ({ ...m, deep: i % 4 === 1 ? { best: "a1b1", rank: 2, loss: 0.5, top: ["a1b1", "a1a2", "a1b2"] } : { best: "a1a2", rank: 1, loss: 0, top } }));
    const { deepExact, ...rest } = matchSignals(eddie, null);
    // (As the deep re-check stored it before Nov 11: deepMatch the exact count, no deepExact.)
    const old = JSON.stringify({ ...rest, deepMatch: deepExact });
    const store = async (userId: string, lobby: string, at: number) => {
      await recordFairPlay(sql, userId, { lobby, mode: "crowd", moves: engineMatch() }, at);
      await sql.run("UPDATE fairplay_matches SET moves = ?, summary = ?, deep_done = 1, deep_queued = 0 WHERE user_id = ? AND lobby = ?", JSON.stringify(eddie), old, userId, lobby);
    };
    const row = async (userId: string, lobby: string) => {
      const r = (await sql.first<{ summary: string; moves: string | null }>("SELECT summary, moves FROM fairplay_matches WHERE user_id = ? AND lobby = ?", userId, lobby))!;
      return { deepExact: (JSON.parse(r.summary) as { deepExact?: number }).deepExact, kept: r.moves !== null };
    };
    const lines = async (userId: string) => (await sql.all("SELECT id FROM fairplay_log WHERE user_id = ?", userId)).length;
    // Released from the pool (a clearing): a person weighed these matches, so they stay as they are, moves and all.
    const r = await player(sql, "Released");
    await store(r.id, "AAAAA", RECOUNT_BEFORE - 3 * HOUR);
    await setCase(sql, r.id, "pool", "detection", "level ban: one match", RECOUNT_BEFORE - 3 * HOUR);
    expect(await decide(sql, r.id, "release", "admin:eric@example.com", "", RECOUNT_BEFORE - 2 * HOUR)).toEqual({ ok: true, status: "cleared" });
    // In review: a match from before the cutoff, and one from it on.
    const l = await player(sql, "Late");
    await store(l.id, "BBBBB", RECOUNT_BEFORE - HOUR);
    await store(l.id, "CCCCC", RECOUNT_BEFORE);
    expect((await caseOf(sql, l.id))?.status).toBe("review");
    const released = await lines(r.id);
    expect(await recountDeep(sql, RECOUNT_BEFORE + HOUR)).toBe(1);
    expect(await row(r.id, "AAAAA")).toEqual({ deepExact: undefined, kept: true });
    expect((await caseOf(sql, r.id))?.status).toBe("cleared");
    expect(await lines(r.id)).toBe(released);
    expect(await row(l.id, "BBBBB")).toEqual({ deepExact: 15, kept: true });
    expect(await row(l.id, "CCCCC")).toEqual({ deepExact: undefined, kept: true });
  });

  it("a strong player whose picks often aren't the engine's: no ban", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Strong");
    const saved = FAIRPLAY.enforcement;
    (FAIRPLAY as { enforcement: string }).enforcement = "ban";
    try {
      await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: engineMatch() }, QUIET - 2 * HOUR);
      await recordFairPlay(sql, p.id, { lobby: "BBBBB", mode: "crowd", moves: engineMatch() }, QUIET - HOUR);
      // The deep search prefers another move: the picks match it half the time at most.
      const { search } = fakeSearch("a1b1");
      await deepCheckRun(sql, search, QUIET, { perRun: 100 });
      expect((await caseOf(sql, p.id))?.status).not.toBe("banned");
    } finally {
      (FAIRPLAY as { enforcement: string }).enforcement = saved;
    }
  });

  it("at peak hours only cases in review are checked; a run stops at its share and at the day's budget", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const watched = await player(sql, "Watched");
    const reviewed = await player(sql, "Reviewed");
    await recordFairPlay(sql, watched.id, { lobby: "AAAAA", mode: "crowd", moves: engineMatch(12) }, BUSY - HOUR);
    await recordFairPlay(sql, reviewed.id, { lobby: "BBBBB", mode: "crowd", moves: engineMatch(12) }, BUSY - HOUR);
    await setCase(sql, watched.id, "watch", "reports", "a report", BUSY - HOUR);
    await setCase(sql, reviewed.id, "review", "reports", "3 reports", BUSY - HOUR);
    const { calls, search } = fakeSearch();
    expect(await deepCheckRun(sql, search, BUSY, { perRun: 5 })).toEqual({ searches: 5, matches: 0 });
    expect(await deepCheckRun(sql, search, BUSY, { perRun: 100 })).toEqual({ searches: 7, matches: 1 });
    // The watched player waits for the quiet hours; then, not in review, only as far as a ban could need (banMatchChecked moves).
    expect((await deepCheckRun(sql, search, BUSY, { perRun: 100 })).searches).toBe(0);
    expect((await deepCheckRun(sql, search, QUIET, { perRun: 100 })).searches).toBe(FAIRPLAY.levels.banMatchChecked);
    expect(calls).toHaveLength(12 + FAIRPLAY.levels.banMatchChecked);
    const row = () => sql.first<{ deep_done: number; summary: string }>("SELECT deep_done, summary FROM fairplay_matches WHERE user_id = ?", watched.id);
    expect(await row()).toMatchObject({ deep_done: 0 });
    expect(JSON.parse((await row())!.summary)).toMatchObject({ deepChecked: FAIRPLAY.levels.banMatchChecked });
    // In review (that much evidence puts them there, or a person does): the rest.
    await setCase(sql, watched.id, "review", "reports", "3 reports", QUIET);
    expect((await deepCheckRun(sql, search, QUIET, { perRun: 100 })).searches).toBe(12 - FAIRPLAY.levels.banMatchChecked);
    expect(await row()).toMatchObject({ deep_done: 1 });
    // The budget: no more than the day's searches.
    await sql.run("INSERT OR REPLACE INTO fairplay_budget (day, searches) VALUES (?, ?)", new Date(QUIET + 2 * 86_400_000).toISOString().slice(0, 10), FAIRPLAY.deep.dailySearches);
    const late = await player(sql, "Late");
    await recordFairPlay(sql, late.id, { lobby: "CCCCC", mode: "crowd", moves: engineMatch(12) }, QUIET + 2 * 86_400_000 - HOUR);
    expect((await deepCheckRun(sql, search, QUIET + 2 * 86_400_000, { perRun: 100 })).searches).toBe(0);
  });

  it("an account linked to a pooled one (Fable 1.4): its matches at peak hours too, and in full, as a review's", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const device = "dev-shared-0123456789";
    const pat = await player(sql, "Pat");
    await banCheck(sql, pat, device, BUSY - 4 * HOUR);
    await setCase(sql, pat.id, "pool", "detection", "level ban: one match", BUSY - 3 * HOUR, null, "crowd");
    const g = await createGuest(sql, BUSY - 2 * HOUR, "Alt");
    const alt = await signInWithIdentity(sql, g.user, "email", "alt@example.com", {}, BUSY - 2 * HOUR);
    await banCheck(sql, alt, device, BUSY - 2 * HOUR);
    expect(await isLinked(sql, alt.id)).toBe(true);
    // (A quiet match: none, its every move a mistake; queued all the same, and read now rather than off-peak.)
    const quiet = engineMatch(12).map((m) => ({ ...m, move: "a1b1", loss: 12 }));
    expect(await recordFairPlay(sql, alt.id, { lobby: "ALTAA", mode: "crowd", moves: quiet }, BUSY - HOUR)).toMatchObject({ acted: "none" });
    const { search } = fakeSearch();
    expect(await deepCheckRun(sql, search, BUSY, { perRun: 100 })).toEqual({ searches: 12, matches: 1 });
    expect(await sql.first("SELECT deep_done FROM fairplay_matches WHERE user_id = ?", alt.id)).toEqual({ deep_done: 1 });
  });

  it("outside a review, a match checked as far as a ban could need leaves the queue undone; a review queues it again (the review of #610, m4)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Strong");
    await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: engineMatch(12) }, QUIET - HOUR);
    await setCase(sql, p.id, "watch", "reports", "a report", QUIET - HOUR);
    // The deep search prefers another move: the evidence drops, the case stays on watch.
    const { calls, search } = fakeSearch("a1b1");
    expect((await deepCheckRun(sql, search, QUIET, { perRun: 100 })).searches).toBe(FAIRPLAY.levels.banMatchChecked);
    expect((await caseOf(sql, p.id))?.status).toBe("watch");
    const row = () => sql.first<{ deep_done: number; deep_queued: number }>("SELECT deep_done, deep_queued FROM fairplay_matches WHERE user_id = ?", p.id);
    expect(await row()).toEqual({ deep_done: 0, deep_queued: 0 });
    expect((await deepCheckRun(sql, search, QUIET + 1000, { perRun: 100 })).searches).toBe(0);
    await setCase(sql, p.id, "review", "admin:eric@example.com", "a closer look", QUIET + 2000);
    expect(await row()).toEqual({ deep_done: 0, deep_queued: 1 });
    expect((await deepCheckRun(sql, search, QUIET + 3000, { perRun: 100 })).searches).toBe(12 - FAIRPLAY.levels.banMatchChecked);
    expect(calls).toHaveLength(12);
    expect(await row()).toEqual({ deep_done: 1, deep_queued: 0 });
  });

  it("a position's whole budget is taken before its first search: never half a position searched and thrown away (the review of #610, m4)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Pat");
    // Kings and a rook: 19 legal moves, three searches a position.
    const fen = "6k1/8/6K1/8/8/8/8/R7 w - - 0 1";
    await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: engineMatch(12).map((m) => ({ ...m, fen, move: "a1a8", best: "a1a8" })) }, QUIET - HOUR);
    await setCase(sql, p.id, "review", "reports", "3 reports", QUIET - HOUR);
    const day = new Date(QUIET).toISOString().slice(0, 10);
    const used = async () => (await sql.first<{ searches: number }>("SELECT searches FROM fairplay_budget WHERE day = ?", day))?.searches;
    await sql.run("INSERT OR REPLACE INTO fairplay_budget (day, searches) VALUES (?, ?)", day, FAIRPLAY.deep.dailySearches - 5);
    const { calls, search } = fakeSearch("a1a8");
    // Room for one position (3), not two: one searched, the second never started, its 2 left in the budget.
    expect(await deepCheckRun(sql, search, QUIET, { perRun: 100 })).toEqual({ searches: 3, matches: 0 });
    expect(calls).toHaveLength(3);
    expect(await used()).toBe(FAIRPLAY.deep.dailySearches - 2);
    // A server that stops answering halfway: the searches it never made go back. (Three made: the answered one, the silent one and the
    // known position's, which tells a server that's down from a position with no answer.)
    await sql.run("UPDATE fairplay_budget SET searches = 0 WHERE day = ?", day);
    let n = 0;
    await deepCheckRun(sql, async (_f, ms) => (++n === 1 ? ms.map((m) => ({ move: m, expected: 0.5 })) : null), QUIET, { perRun: 100 });
    expect(n).toBe(3);
    expect(await used()).toBe(3);
  });

  it("reads at most perRunPlayers players a run, so it stays far under D1's 1,000 queries; the next run reads the rest", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const n = FAIRPLAY.deep.perRunPlayers + 2;
    for (let i = 0; i < n; i++) {
      const p = await player(sql, `Pat${i}`);
      await recordFairPlay(sql, p.id, { lobby: `L${i}`, mode: "crowd", moves: engineMatch(1) }, QUIET - HOUR + i);
      await setCase(sql, p.id, "review", "reports", "3 reports", QUIET - HOUR);
    }
    const { search } = fakeSearch();
    expect(await deepCheckRun(sql, search, QUIET)).toEqual({ searches: n - 2, matches: n - 2 });
    expect(await deepCheckRun(sql, search, QUIET + 1)).toEqual({ searches: 2, matches: 2 });
  });

  it("queues a player's every kept match once one is flagged (an earlier, honest-looking match can clear them)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Pat");
    const quiet = engineMatch(12).map((m, i) => ({ ...m, move: i % 2 ? "a1b1" : "a1a2", loss: i % 2 ? 9 : 0, crowdFound: 30 }));
    await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: quiet }, QUIET - 2 * HOUR);
    const queued = () => sql.all<{ lobby: string; deep_queued: number | null }>("SELECT lobby, deep_queued FROM fairplay_matches ORDER BY id");
    expect((await queued()).map((r) => r.deep_queued ?? 0)).toEqual([0]);
    await recordFairPlay(sql, p.id, { lobby: "BBBBB", mode: "crowd", moves: engineMatch(12) }, QUIET - HOUR);
    expect((await queued()).map((r) => r.deep_queued)).toEqual([1, 1]);
    const { calls, search } = fakeSearch();
    await deepCheckRun(sql, search, QUIET, { perRun: 100 });
    expect(calls).toHaveLength(24);
    expect((await queued()).map((r) => r.deep_queued)).toEqual([0, 0]);
  });

  it("a server that doesn't answer leaves the match for a later run", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Pat");
    await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: engineMatch(12) }, QUIET - HOUR);
    const r = await deepCheckRun(sql, async () => null, QUIET, { perRun: 100 });
    expect(r.matches).toBe(0);
    expect((await sql.first<{ deep_done: number | null }>("SELECT deep_done FROM fairplay_matches"))!.deep_done ?? 0).toBe(0);
    const { search } = fakeSearch();
    expect((await deepCheckRun(sql, search, QUIET + 1, { perRun: 100 })).matches).toBe(1);
  });

  it("the candidates are the engine's own: a judges' list forged to make the pick look best (poor moves and the pick) can't (Nov 10, finding 3)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Victim");
    // Kings and a rook: 19 legal moves for White, so three searches (7, 6 and 6). The engine's best is the mate in one (a1a8), which the
    // forged list leaves out; it names the pick (g6h6) best among two other king moves.
    const fen = "6k1/8/6K1/8/8/8/8/R7 w - - 0 1";
    const forged = engineMatch(12).map((m) => ({ ...m, fen, move: "g6h6", best: "g6h6", top: ["g6h6", "g6f6", "g6f5"] }));
    await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves: forged }, QUIET - HOUR);
    await setCase(sql, p.id, "review", "reports", "forged", QUIET - HOUR);
    const calls: string[][] = [];
    const search: DeepSearch = async (_fen, moves) => {
      calls.push([...moves]);
      return moves.map((m) => ({ move: m, expected: m === "a1a8" ? 1 : m === "g6h6" ? 0.6 : 0.55 }));
    };
    await deepCheckRun(sql, search, QUIET, { perRun: 100 });
    // Every legal move searched, at most 8 a search, the pick's group first.
    expect(calls.slice(0, 3).flat().sort()).toEqual(legalMoves(fen).sort());
    expect(calls.every((c) => c.length <= 8)).toBe(true);
    expect(calls[0]![0]).toBe("g6h6");
    const kept = JSON.parse((await sql.first<{ moves: string }>("SELECT moves FROM fairplay_matches"))!.moves) as FairMove[];
    const checked = kept.filter((m) => m.deep);
    expect(checked.length).toBeGreaterThan(0);
    // The engine's best is its own (the mate), so the pick is never a "deep match".
    expect(checked.every((m) => m.deep!.best === "a1a8" && m.deep!.rank === 2)).toBe(true);
  });

  it("a position Stockfish refuses is passed over, not waited on: the match is still done", async () => {
    // (The engine server never gets one, so it would never answer: engine.ts, containerScore. No game makes one.)
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const p = await player(sql, "Pat");
    const ninePawns = "4k3/8/8/8/8/P7/PPPPPPPP/4K3 w - - 0 1";
    expect(stockfishRefuses(ninePawns)).not.toBeNull();
    const moves = engineMatch(12).map((m, i) => (i === 3 ? { ...m, fen: ninePawns } : m));
    await recordFairPlay(sql, p.id, { lobby: "AAAAA", mode: "crowd", moves }, QUIET - HOUR);
    const fens: string[] = [];
    const search: DeepSearch = async (fen, ms) => {
      fens.push(fen);
      return stockfishRefuses(fen) ? null : ms.map((m) => ({ move: m, expected: m === "a1a2" ? 0.55 : 0.5 }));
    };
    const r = await deepCheckRun(sql, search, QUIET, { perRun: 100 });
    expect(fens).toHaveLength(11);
    expect(fens).not.toContain(ninePawns);
    expect(r.matches).toBe(1);
    expect((await sql.first<{ deep_done: number | null }>("SELECT deep_done FROM fairplay_matches"))!.deep_done).toBe(1);
  });
});

const DAY = 24 * HOUR;
/** A real position (27 legal moves: 4 searches), its moves in the order the fake engine ranks them. */
const OPEN = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
const RANKED = legalMoves(OPEN).sort();
const rankSearch: DeepSearch = async (_fen, moves) => moves.map((m) => ({ move: m, expected: 0.55 - 0.02 * RANKED.indexOf(m) }));
/** A match of 20 counted moves (80 searches): an honest 1,900's, or an engine's. */
const PER_MATCH = 80;
function matchOf(kind: "honest" | "engine"): FairMove[] {
  return Array.from({ length: 20 }, (_, i) => {
    const off = kind === "honest" && i % 3 !== 0;
    const move = RANKED[kind === "engine" ? 0 : off ? (i % 2 ? 1 : 5) : i % 2 ? 1 : 0]!;
    return { ply: 14 + 2 * i, fen: OPEN, move, best: off ? RANKED[0]! : move, loss: off ? 10 : 0, bestExp: 0.55, near: 2, gap: 3, crowd: 40, crowdFound: i % 4 === 0 ? 2 : 24, thinkMs: 3500, away: 0, legal: 27, top: RANKED.slice(0, 3) };
  });
}

describe("the queue and the crowd's one look (Dec 22)", () => {
  const LOOK = FAIRPLAY.release.lookAt;
  const START = QUIET - 5 * HOUR;
  async function world() {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    let n = 0;
    const play = (id: string, at: number, kind: "honest" | "engine" = "honest") => recordFairPlay(sql, id, { lobby: `L${n++}`, mode: "crowd", moves: matchOf(kind) }, at);
    const status = async (id: string) => (await caseOf(sql, id))?.status;
    /** Reads up to `matches` matches, a run each with its own day's budget (`spent`: the look's share of it gone): which, in the order they were read. */
    const read = async (at: number, matches: number, spent = false) => {
      const order: string[] = [];
      const seen: Sql = { ...sql, run: async (q, ...a) => {
        // (Read to the end: out of the queue. One a run stops halfway is saved still waiting.)
        if (q.startsWith("UPDATE fairplay_matches SET moves = ?") && a.at(-2) === 0) order.push((await sql.first<{ lobby: string }>("SELECT lobby FROM fairplay_matches WHERE id = ?", a.at(-1)))!.lobby);
        return sql.run(q, ...a);
      } };
      for (let i = 0; i < matches; i++) {
        await sql.run("DELETE FROM fairplay_budget");
        if (spent) await sql.run("INSERT INTO fairplay_budget (day, searches) VALUES (?, ?)", `${new Date(at).toISOString().slice(0, 10)}:look`, Math.floor(FAIRPLAY.deep.dailySearches * FAIRPLAY.deep.lookShare));
        await deepCheckRun(seen, rankSearch, at + i, { perRun: PER_MATCH });
      }
      return order;
    };
    return { sql, play, status, read };
  }
  const pool = (sql: Sql, id: string, at: number, mode: "crowd" | "1v1" | null = "crowd") => setCase(sql, id, "pool", "detection", "level ban: one match", at, null, mode);

  /** Days until `pat`, pooled at START, is out, playing two matches a day while `others` play two each and three matches a day are read. */
  async function daysToRelease(w: Awaited<ReturnType<typeof world>>, pat: string, others: string[]): Promise<number | null> {
    for (let d = 0; d < 30; d++) {
      for (let k = 0; k < 2; k++) {
        await w.play(pat, START + d * DAY + (k * 2 + 1) * 60_000);
        for (const [i, o] of others.entries()) await w.play(o, START + d * DAY + (k * 2 + 2) * 60_000 + i);
      }
      // (A pooled player's are queued as they're played; a watched one's with any match over the line.)
      for (const o of others) await queueDeep(w.sql, o);
      await w.read(QUIET + d * DAY, 3);
      if ((await w.status(pat)) !== "pool") return d + 1;
    }
    return null;
  }

  it("a newly pooled player's look is read though pooled players past theirs keep playing: out the day their 20th match is", async () => {
    const w = await world();
    const others = [(await player(w.sql, "Una")).id, (await player(w.sql, "Vic")).id];
    // (Theirs is done and freed neither: three of its newest ten too strong for a person at their level, short of the bar.)
    for (const o of others) {
      await pool(w.sql, o, START - 40 * DAY);
      for (let i = 1; i <= LOOK; i++) await w.play(o, START - 40 * DAY + i * HOUR);
      await w.sql.run("UPDATE fairplay_matches SET deep_done = 1, deep_queued = 0, perf = CASE WHEN played_at % 7200000 = ? AND played_at > ? THEN 3200 ELSE perf END WHERE user_id = ?", (START - 40 * DAY) % (2 * HOUR), START - 40 * DAY + (LOOK - 6) * HOUR, o);
      await relevel(w.sql, o, START - 38 * DAY);
      expect(await w.status(o)).toBe("pool");
      expect(await w.sql.first("SELECT locked_at, again, mode FROM anticheat_pool WHERE user_id = ?", o)).toEqual({ locked_at: null, again: 0, mode: "crowd" });
    }
    const pat = (await player(w.sql, "Pat")).id;
    await pool(w.sql, pat, START);
    expect(await daysToRelease(w, pat, others)).toBe(LOOK / 2);
    for (const o of others) expect(await w.status(o)).toBe("pool");
  });

  it("nor do players at watch, who keep playing, hold it up", async () => {
    const w = await world();
    const others = [(await player(w.sql, "Wes")).id, (await player(w.sql, "Xan")).id];
    for (const o of others) await setCase(w.sql, o, "watch", "detection", "a match scored 4", START - DAY);
    const pat = (await player(w.sql, "Pat")).id;
    await pool(w.sql, pat, START);
    expect(await daysToRelease(w, pat, others)).toBe(LOOK / 2);
    for (const o of others) expect(await w.status(o)).toBe("watch");
  });

  it("the order once the look's share of the day is spent: a review's first, then each look's matches, the oldest first and each once, then the rest, the newest first", async () => {
    const w = await world();
    const ids = Object.fromEntries(await Promise.all(["Rev", "Pat", "Duo", "Two", "Wat"].map(async (n) => [n, (await player(w.sql, n)).id])));
    await pool(w.sql, ids.Pat, START);
    await pool(w.sql, ids.Duo, START, "1v1");
    await pool(w.sql, ids.Two, START);
    await w.sql.run("UPDATE anticheat_pool SET again = 1 WHERE user_id = ?", ids.Two);
    // (L0 to L21: Pat's, two past the look. The first five are read already: they count toward the 20, and aren't read again.)
    for (let i = 0; i < LOOK + 2; i++) await w.play(ids.Pat, START + (i + 1) * 60_000);
    await w.sql.run("UPDATE fairplay_matches SET deep_done = 1, deep_queued = 0 WHERE lobby IN ('L0', 'L1', 'L2', 'L3', 'L4')");
    // (L22 to L25, each newer than the last.)
    for (const [i, n] of ["Duo", "Two", "Wat", "Rev"].entries()) await w.play(ids[n], START + HOUR + i * 60_000);
    await setCase(w.sql, ids.Wat, "watch", "detection", "a match scored 4", QUIET - HOUR);
    await setCase(w.sql, ids.Rev, "review", "detection", "a match scored 9", QUIET - HOUR);
    const order = await w.read(QUIET, 30, true);
    expect(order).toEqual(["L25", ...Array.from({ length: LOOK - 5 }, (_, i) => `L${i + 5}`), ...order.slice(LOOK - 4)]);
    expect([...order.slice(LOOK - 4)].sort()).toEqual(["L20", "L21", "L22", "L23", "L24"]);
    expect(new Set(order).size).toBe(order.length);
  });

  it("never freed on fewer than 20, nor before every one is read; a match played since and still waiting then counts after the release", async () => {
    const w = await world();
    const eve = (await player(w.sql, "Eve")).id;
    await pool(w.sql, eve, START);
    for (let i = 1; i < LOOK; i++) await w.play(eve, START + i * 60_000);
    await w.read(QUIET, 30);
    expect(await w.status(eve)).toBe("pool");
    // (The 20th, then one at the one-match bar, both waiting: the look reads the 20th, and frees them.)
    await w.play(eve, QUIET + HOUR);
    await w.play(eve, QUIET + 2 * HOUR, "engine");
    expect(await w.read(QUIET + DAY, 1)).toEqual([`L${LOOK - 1}`]);
    expect(await caseOf(w.sql, eve)).toMatchObject({ status: "watch", decided_by: "anticheat" });
    // (Not read yet, it counts for nothing, though the devices' numbers alone are a review's.)
    await w.play(eve, QUIET + DAY + HOUR);
    expect(await w.status(eve)).toBe("watch");
    // (The closer watch: read next, at a busy hour too, and weighed though it was played before the release.)
    expect(await w.read(BUSY + DAY, 2)).toEqual([`L${LOOK + 1}`, `L${LOOK}`]);
    expect(await w.status(eve)).toBe("pool");
    expect(await w.sql.first("SELECT again FROM anticheat_pool WHERE user_id = ?", eve)).toEqual({ again: 1 });
  });

  const MIDNIGHT = QUIET - 5 * HOUR;
  const daily = FAIRPLAY.deep.dailySearches;
  const share = Math.floor(daily * FAIRPLAY.deep.lookShare);
  /** The schedule's runs from hour `from` to hour `to` of the day that starts at `day`, as shipped: how many searches they made. */
  async function schedule(sql: Sql, day: number, from: number, to: number, search: DeepSearch = rankSearch): Promise<number> {
    let made = 0;
    for (let t = day + from * HOUR; t < day + to * HOUR; t += HOUR / 4) made += (await deepCheckRun(sql, search, t, { failed: () => undefined })).searches;
    return made;
  }

  it("two players in review who fill the day never hold a look up: it has its share of each day, and the day's budget stays", async () => {
    const w = await world();
    const revs = [(await player(w.sql, "Una")).id, (await player(w.sql, "Vic")).id];
    const pat = (await player(w.sql, "Pat")).id;
    for (const r of revs) await setCase(w.sql, r, "review", "detection", "a match scored 9", MIDNIGHT - DAY);
    await pool(w.sql, pat, MIDNIGHT - DAY);
    let out: number | null = null;
    for (let d = 0; d < 20 && out === null; d++) {
      const day = MIDNIGHT + d * DAY;
      for (let k = 0; k < 4; k++) for (const [i, p] of [...revs, ...(k < 2 ? [pat] : [])].entries()) await w.play(p, day - 12 * HOUR + k * HOUR + i);
      for (const r of revs) await queueDeep(w.sql, r);
      expect(await schedule(w.sql, day, 0, 12)).toBeLessThanOrEqual(daily);
      if ((await w.status(pat)) !== "pool") out = d + 1;
    }
    // (Two matches a day played, and its share reads two and a bit.)
    expect(out).toBe(LOOK / 2);
  });

  it("the look's share is kept from the others only while one waits and can still be read that day; the rest of it goes back to them", async () => {
    for (const waits of [true, false]) {
      const w = await world();
      const rev = (await player(w.sql, "Rev")).id;
      const pat = (await player(w.sql, "Pat")).id;
      for (let i = 0; i < 10; i++) await w.play(rev, MIDNIGHT - DAY + i * HOUR);
      await setCase(w.sql, rev, "review", "detection", "a match scored 9", MIDNIGHT - 2 * HOUR);
      await pool(w.sql, pat, MIDNIGHT - DAY);
      if (waits) await w.play(pat, MIDNIGHT - HOUR);
      // (Before the off-peak hours: all but the share, within a position's 4 searches.)
      const early = await schedule(w.sql, MIDNIGHT, 0, 3);
      expect(early).toBeGreaterThan((waits ? daily - share : 480) - 4);
      expect(early).toBeLessThanOrEqual(waits ? daily - share : 480);
      // (Then the look's one match, 80 searches, and what's left of its share to the review.)
      expect(early + (await schedule(w.sql, MIDNIGHT, 3, 24))).toBe(daily);
      expect((await w.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM fairplay_matches WHERE user_id = ? AND deep_done = 1", pat))!.n).toBe(waits ? 1 : 0);
      // (Its searches, over the runs they took, are on the look's own row: what's kept for it is worked out from that.)
      const look = await w.sql.first<{ searches: number }>("SELECT searches FROM fairplay_budget WHERE day = ?", `${new Date(MIDNIGHT).toISOString().slice(0, 10)}:look`);
      expect(look?.searches ?? 0).toBe(waits ? PER_MATCH : 0);
    }
  });

  it("players pooled together: their looks' matches are read the oldest first, whoever's, and a look that can't finish holds up nobody else's", async () => {
    for (const stuck of [false, true]) {
      const w = await world();
      const [ann, bob] = [(await player(w.sql, "Ann")).id, (await player(w.sql, "Bob")).id];
      await pool(w.sql, ann, START);
      await pool(w.sql, bob, START + 1);
      // (Even: Ann's, odd: Bob's, taking turns.)
      for (let i = 0; i < LOOK * 2; i++) await w.play(i % 2 ? bob : ann, START + (i + 1) * 60_000);
      if (stuck) await w.sql.run("UPDATE fairplay_matches SET deep_fails = ? WHERE lobby = 'L0'", FAIRPLAY.deep.failTries);
      expect(await w.read(QUIET, LOOK)).toEqual(Array.from({ length: LOOK }, (_, i) => `L${stuck ? i * 2 + 1 : i}`));
      expect(await Promise.all([ann, bob].map(w.status))).toEqual(["pool", stuck ? "watch" : "pool"]);
    }
  });

  it("three or four matches with such a position at the front never stop the queue: each has its tries, one ops line, and the rest are read", async () => {
    const bad = OPEN.replace(" 2 3", " 2 4");
    for (const stuck of [3, 4]) {
      const w = await world();
      const ids: string[] = [];
      for (const n of ["Una", "Vic", "Wes", "Xan", "Yul", "Zoe"]) ids.push((await player(w.sql, n)).id);
      for (const id of ids) await pool(w.sql, id, START);
      for (let i = 0; i < 12; i++) await w.play(ids[i % 6]!, START + (i + 1) * 60_000);
      for (let i = 0; i < stuck; i++) await w.sql.run("UPDATE fairplay_matches SET moves = json_set(moves, '$[2].fen', ?) WHERE lobby = ?", bad, `L${i}`);
      const lines: string[] = [];
      const search: DeepSearch = async (fen, moves) => (fen === bad ? null : rankSearch(fen, moves));
      for (let d = 1; d <= 4; d++)
        for (let t = MIDNIGHT + d * DAY + 3 * HOUR; t < MIDNIGHT + d * DAY + 10 * HOUR; t += HOUR / 4) await deepCheckRun(w.sql, search, t, { failed: (e) => lines.push(e.message) });
      expect((await w.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM fairplay_matches WHERE deep_done = 1"))!.n).toBe(12 - stuck);
      expect(lines).toHaveLength(stuck);
    }
  });

  it("an engine asleep at each run's start counts against no match: the look is read as soon as with one awake", async () => {
    const out: number[] = [];
    for (const asleep of [false, true]) {
      const w = await world();
      const pat = (await player(w.sql, "Pat")).id;
      await pool(w.sql, pat, START);
      for (let i = 0; i < LOOK; i++) await w.play(pat, START + (i + 1) * 60_000);
      let day = 0;
      for (; day < 10 && (await w.status(pat)) === "pool"; day++)
        for (let t = MIDNIGHT + (day + 1) * DAY + 3 * HOUR; t < MIDNIGHT + (day + 1) * DAY + 10 * HOUR; t += HOUR / 4) {
          let first = asleep;
          await deepCheckRun(w.sql, async (fen, moves) => (first ? ((first = false), null) : rankSearch(fen, moves)), t);
          expect((await w.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM fairplay_matches WHERE deep_fails > 0"))!.n).toBe(0);
        }
      out.push(day);
    }
    expect(out[0]).toBeLessThan(6);
    expect(out[1]).toBe(out[0]);
  });

  it("a match whose position gets no answer never holds up those behind it, nor counts as read; a server that's down counts against none", async () => {
    const w = await world();
    const bad = OPEN.replace(" 2 3", " 2 4");
    const pat = (await player(w.sql, "Pat")).id;
    await pool(w.sql, pat, START);
    for (let i = 0; i < LOOK; i++) await w.play(pat, START + (i + 1) * 60_000);
    // (Their first two each have such a position, the third counted move.)
    for (const l of ["L0", "L1"]) await w.sql.run("UPDATE fairplay_matches SET moves = json_set(moves, '$[2].fen', ?) WHERE lobby = ?", bad, l);
    const row = (l: string) => w.sql.first("SELECT COALESCE(deep_fails, 0) AS fails, COALESCE(deep_done, 0) AS done, deep_queued AS queued FROM fairplay_matches WHERE lobby = ?", l);
    for (let i = 0; i < 5; i++) await deepCheckRun(w.sql, async () => null, QUIET + i);
    expect(await row("L0")).toEqual({ fails: 0, done: 0, queued: 1 });
    let answers = false;
    const search: DeepSearch = async (fen, moves) => (fen === bad && !answers ? null : rankSearch(fen, moves));
    for (let d = 1; d <= 14; d++) await schedule(w.sql, MIDNIGHT + d * DAY, 3, 10, search);
    expect((await w.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM fairplay_matches WHERE deep_done = 1"))!.n).toBe(LOOK - 2);
    for (const l of ["L0", "L1"]) expect(await row(l)).toMatchObject({ fails: FAIRPLAY.deep.failTries, done: 0, queued: 1 });
    expect(await w.status(pat)).toBe("pool");
    // (Once it's answered, they're read as any, and the look with them.)
    answers = true;
    await schedule(w.sql, MIDNIGHT + 15 * DAY, 3, 10, search);
    expect(await row("L0")).toEqual({ fails: 0, done: 1, queued: 0 });
    expect(await w.status(pat)).toBe("watch");
  });
});
