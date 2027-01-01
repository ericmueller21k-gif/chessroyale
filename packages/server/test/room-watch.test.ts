import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { atRoomWatch, matchSignals, roomPicks, roomRecord, type FairMove } from "@chessroyale/anticheat";
import { createGuest, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { caseDetail, caseLine, openCases } from "../src/admin.ts";
import { BACK_TO_NONE, caseOf, decide, eligibleForRanked, LET_GO, letGoOld, logCase, purgeEvidence, raiseCase, recordFairPlay, roomOnly, setCase } from "../src/fairplay.ts";
import { settleSantaWin } from "../src/santa-match.ts";
import { memoryDb } from "./memory-db.ts";

// What a watch by the room record alone never does (docs/areas/fairplay.md, "The room record"), and what today's watch did still happens.
const DAY = 86_400_000;
const LV = FAIRPLAY.levels;
const T = Date.UTC(2027, 0, 1, 12);
const OPEN = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
async function player(sql: Sql, name: string): Promise<User> {
  const g = await createGuest(sql, 1000, name);
  return signInWithIdentity(sql, g.user, "email", `${name.toLowerCase()}@example.com`, {}, 1000);
}
async function world() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  return { sql, target: await player(sql, "Target") };
}
const room = (said: string): FairMove[] =>
  said.split("").map((c, i) => {
    const [move, loss] = ({ b: ["f1b5", 0], s: ["d2d4", 2], g: ["b1c3", 4], a: ["a2a3", 12] } as const)[c as "b" | "s" | "g" | "a"];
    return {
      ply: 22 + 2 * i, fen: OPEN, move, best: "f1b5", loss, bestExp: 0.55, near: 2, gap: 2, crowd: 40, crowdFound: 22, thinkMs: 6000, away: 0, legal: 27, top: ["f1b5", "d2d4", "f1c4"],
      room: { f1b5: [10, 16000, 0], d2d4: [8, 12160, 2], b1c3: [10, 14800, 4], a2a3: [12, 17040, 12] },
    } satisfies FairMove;
  });
let made = 0;
/** Matches whose record reads over the bar, then the case. */
async function roomWatch(sql: Sql, id: string, from = T - 12 * DAY) {
  for (let i = 0; i < 12; i++) await recordFairPlay(sql, id, { lobby: `R${++made}`, mode: "crowd", moves: room("bbsbbbbbs") }, from + i * 3_600_000);
  expect(await caseOf(sql, id)).toMatchObject({ status: "watch", reason: expect.stringMatching(/^the room record/) });
}
const scored = (sql: Sql, id: string, at: number, score: number, counted = 20, more = {}) =>
  sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves) VALUES (?, ?, 'crowd', ?, ?, 1500, ?, 'none', ?, '[]')", id, `M${++made}`, at, counted, score, JSON.stringify({ evidence: 0, ...more }));

describe("the room record's watch does nothing more", () => {
  it("a clean Santa win is paid, whatever the room record says", async () => {
    const { sql, target } = await world();
    await roomWatch(sql, target.id);
    const fair = await recordFairPlay(sql, target.id, { lobby: "SANTA", mode: "crowd", moves: room("bagsagbas").map(({ room: _r, ...m }) => m) }, T);
    expect(fair.summary.score).toBeLessThan(LV.watch);
    expect(await settleSantaWin(sql, { userId: target.id, matchId: "lobby:SANTA:1", at: T, fair })).toBe("granted");
  });
  it("today's review reads what it read: matches past the newest 20 stored don't open one", async () => {
    const { sql, target } = await world();
    for (let i = 0; i < 2; i++) await scored(sql, target.id, T - 10 * DAY - i, 6);
    for (let i = 0; i < 21; i++) await scored(sql, target.id, T - DAY - i, 0, LV.reviewCounted - 1);
    await recordFairPlay(sql, target.id, { lobby: "LASTT", mode: "crowd", moves: room("ba") }, T);
    await scored(sql, target.id, T + 1, 6);
    const again = await recordFairPlay(sql, target.id, { lobby: "LASTU", mode: "crowd", moves: room("ba") }, T + 2);
    expect([again.verdict.level, (await caseOf(sql, target.id))?.status]).toEqual(["watch", "watch"]);
  });
  it("the case page's first line says what was seen", async () => {
    const { sql, target } = await world();
    await roomWatch(sql, target.id);
    const d = (await caseDetail(sql, target.id, { email: false, now: T }))!;
    const line = caseLine(d, null, false, T);
    expect(line).not.toContain("Matches: .");
    expect(line).toMatch(/room/);
  });
  it("a case the old rule's letting go puts at watch for the room record alone asks for no deep check", async () => {
    const { sql, target } = await world();
    await setCase(sql, target.id, "review", "detection", "a match scored 9", T - 20 * DAY);
    const summary = { ...matchSignals(room("bbsbbbbbs"), null), score: 0 };
    for (let i = 0; i < 12; i++) await scored(sql, target.id, T - DAY - i, 0, 9, summary);
    await letGoOld(sql, T);
    expect(await caseOf(sql, target.id)).toMatchObject({ status: "watch", reason: expect.stringContaining(LET_GO) });
    expect((await sql.all<{ q: number | null }>("SELECT deep_queued AS q FROM fairplay_matches")).every((x) => !x.q)).toBe(true);
  });
});

describe("what today's watch did still happens", () => {
  it("a judge's strikes on a player at watch by the room record still send their matches to the deep check", async () => {
    const { recordJudgeStrikes } = await import("../src/fairplay.ts");
    const queued = async (first: boolean) => {
      const { sql, target } = await world();
      if (first) await roomWatch(sql, target.id);
      else await recordFairPlay(sql, target.id, { lobby: "QUIET", mode: "crowd", moves: room("bagsagbas") }, T - DAY);
      await recordJudgeStrikes(sql, target.id, "AAAAA:1", ["a failed audit"], T);
      return (await sql.all<{ q: number | null }>("SELECT deep_queued AS q FROM fairplay_matches")).every((x) => x.q === 1);
    };
    expect(await queued(false)).toBe(true);
    expect(await queued(true)).toBe(true);
  });
  it("a room of two says nothing, however alike they play", () => {
    const duo = room("bbbbbbbbbbbb").map((m): FairMove => ({ ...m, crowd: 1, crowdFound: 1, picks: { f1b5: 1 }, room: { f1b5: [2, 3600, 0] }, rated: 1800 }));
    const r = roomRecord([duo, duo].map((m) => roomPicks(m)));
    expect(atRoomWatch(r)).toBe(false);
  });
});

describe("the automated reviewer", () => {
  it("can't put a player in review (off the ranks, results held) from the room record alone", async () => {
    const { sql, target } = await world();
    await roomWatch(sql, target.id);
    expect((await openCases(sql, T, "open", 100, { reviewer: true })).map((c) => c.userId)).toEqual([]);
    await decide(sql, target.id, "review", "reviewer", "the room record is far past its bar", T);
    expect(await eligibleForRanked(sql, target.id)).toBe(true);
    // A person still sees it, and decides.
    expect((await openCases(sql, T, "open", 100)).map((c) => c.userId)).toEqual([target.id]);
  });
});

describe("its lines in the case's log", () => {
  const lines = async (sql: Sql, id: string) => (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM fairplay_log WHERE user_id = ? AND reason LIKE 'the room record%'", id))!.n;
  it("one a day at most while the case is open; a case let go since can be opened again the same day", async () => {
    const { sql, target } = await world();
    await roomWatch(sql, target.id);
    expect(await lines(sql, target.id)).toBe(1);
    const later = T - 12 * DAY + 12 * 3_600_000;
    await recordFairPlay(sql, target.id, { lobby: "NEXT1", mode: "crowd", moves: room("bbsbbbbbs") }, later);
    expect(await lines(sql, target.id)).toBe(1);
    await recordFairPlay(sql, target.id, { lobby: "NEXT2", mode: "crowd", moves: room("bbsbbbbbs") }, later + DAY);
    expect(await lines(sql, target.id)).toBe(2);
    await sql.run("UPDATE fairplay_cases SET status = 'closed' WHERE user_id = ?", target.id);
    await recordFairPlay(sql, target.id, { lobby: "NEXT3", mode: "crowd", moves: room("bbsbbbbbs") }, later + DAY + 3_600_000);
    expect([(await caseOf(sql, target.id))?.status, await lines(sql, target.id)]).toEqual(["watch", 3]);
  });
});

const santa = async (sql: Sql, id: string, at: number) => {
  const fair = await recordFairPlay(sql, id, { lobby: `S${++made}`, mode: "crowd", moves: room("bagsagbas").map(({ room: _r, ...m }) => m) }, at);
  return settleSantaWin(sql, { userId: id, matchId: `lobby:S${made}:1`, at, fair });
};
describe("beside another watch, over time", () => {
  /** One match at the watch bar, then 45 days of play, `over` the room's bar or not; then a clean Santa win. */
  const later = async (over: boolean) => {
    const { sql, target } = await world();
    const from = T - 60 * DAY;
    await scored(sql, target.id, from, 5);
    await raiseCase(sql, target.id, "watch", "detection", "a match scored 5", from);
    for (let i = 1; i <= 45; i++) {
      await recordFairPlay(sql, target.id, { lobby: `L${++made}`, mode: "crowd", moves: room(over ? "bbsbbbbbs" : "bagsagbas") }, from + i * DAY);
      await purgeEvidence(sql, from + i * DAY + 1, true);
    }
    return [(await caseOf(sql, target.id))?.status, await roomOnly(sql, target.id, from + 46 * DAY), await santa(sql, target.id, from + 46 * DAY)];
  };
  it("an ordinary watch closes after 30 quiet days, and the prize is paid", async () => {
    expect(await later(false)).toEqual(["closed", false, "granted"]);
  });
  it("the room record's lines don't keep that watch's holds alive past those days", async () => {
    expect((await later(true))[2]).toBe("granted");
  });
  it("1 v 1's \"back to none\" line is no evidence: 30 days after 1 v 1's own watch, the room record's holds nothing (the join's review, F2)", async () => {
    const { sql, target } = await world();
    const from = T - 60 * DAY;
    await setCase(sql, target.id, "watch", "detection", "1 v 1: 5 games, a test", from);
    for (let i = 1; i <= 40; i++) {
      await recordFairPlay(sql, target.id, { lobby: `N${++made}`, mode: "crowd", moves: room("bbsbbbbbs") }, from + i * DAY);
      if (i === 25) {
        // (As duelRelevel writes it.)
        expect(await roomOnly(sql, target.id, from + i * DAY)).toBe(false);
        await logCase(sql, target.id, "note", "detection", `${BACK_TO_NONE} (it was watch); still watch, for a person to release`, from + i * DAY + 1);
      }
      await purgeEvidence(sql, from + i * DAY + 2, true);
    }
    expect([(await caseOf(sql, target.id))?.status, await roomOnly(sql, target.id, from + 40 * DAY)]).toEqual(["watch", true]);
  });
  const letGo = async (withRoom: boolean) => {
    const { sql, target } = await world();
    await setCase(sql, target.id, "review", "detection", "a match scored 9", T - 20 * DAY);
    const summary = { ...matchSignals(room("bbsbbbbbs"), null), score: 0 };
    for (let i = 0; i < 12; i++) await scored(sql, target.id, T - DAY - i, 0, 9, summary);
    if (withRoom) await raiseCase(sql, target.id, "watch", "detection", "the room record: 108 moves of 12 matches", T - 1000);
    await letGoOld(sql, T);
    return [(await caseOf(sql, target.id))?.status, await roomOnly(sql, target.id, T)];
  };
  it("an old review is let go to a room-only watch", async () => {
    expect(await letGo(false)).toEqual(["watch", true]);
  });
  it("the same with a room record's line in its log", async () => {
    expect(await letGo(true)).toEqual(["watch", true]);
  });
});
