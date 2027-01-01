import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { atRoomWatch, matchSignals, roomPicks, roomRecord, type FairMove } from "@chessroyale/anticheat";
import { createGuest, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { caseDetail, caseLine, openCases } from "../src/admin.ts";
import { caseOf, decide, eligibleForRanked, LET_GO, letGoOld, recordFairPlay, setCase } from "../src/fairplay.ts";
import { settleSantaWin } from "../src/santa-match.ts";
import { memoryDb } from "./memory-db.ts";

// Review probes for 6354bbae0 (never for merging): each says what should hold.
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
  it("1. a clean Santa win is paid, whatever the room record says", async () => {
    const { sql, target } = await world();
    await roomWatch(sql, target.id);
    const fair = await recordFairPlay(sql, target.id, { lobby: "SANTA", mode: "crowd", moves: room("bagsagbas").map(({ room: _r, ...m }) => m) }, T);
    expect(fair.summary.score).toBeLessThan(LV.watch);
    expect(await settleSantaWin(sql, { userId: target.id, matchId: "lobby:SANTA:1", at: T, fair })).toBe("granted");
  });
  it("2. today's review reads what it read: matches past the newest 20 stored don't open one", async () => {
    const { sql, target } = await world();
    for (let i = 0; i < 2; i++) await scored(sql, target.id, T - 10 * DAY - i, 6);
    for (let i = 0; i < 21; i++) await scored(sql, target.id, T - DAY - i, 0, LV.reviewCounted - 1);
    const r = await recordFairPlay(sql, target.id, { lobby: "LASTT", mode: "crowd", moves: room("ba") }, T);
    void r;
    await scored(sql, target.id, T + 1, 6);
    const again = await recordFairPlay(sql, target.id, { lobby: "LASTU", mode: "crowd", moves: room("ba") }, T + 2);
    expect([again.verdict.level, (await caseOf(sql, target.id))?.status]).toEqual(["watch", "watch"]);
  });
  it("3. the case page's first line says what was seen", async () => {
    const { sql, target } = await world();
    await roomWatch(sql, target.id);
    const d = (await caseDetail(sql, target.id, { email: false, now: T }))!;
    const line = caseLine(d, null, false, T);
    console.log("CASE LINE:", line);
    expect(line).not.toContain("Matches: .");
    expect(line).toMatch(/room/);
  });
  it("4. a case the old rule's letting go puts at watch for the room record alone asks for no deep check", async () => {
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
  it("5. a judge's strikes on a player at watch by the room record still send their matches to the deep check", async () => {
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
  it("6. a room of two says nothing, however alike they play", () => {
    const duo = room("bbbbbbbbbbbb").map((m): FairMove => ({ ...m, crowd: 1, crowdFound: 1, picks: { f1b5: 1 }, room: { f1b5: [2, 3600, 0] }, rated: 1800 }));
    const r = roomRecord([duo, duo].map((m) => roomPicks(m)));
    console.log("DUO, 2 matches:", r);
    expect(atRoomWatch(r)).toBe(false);
  });
  it("7. a saved match restored mid-way keeps each position's answers once, and its size", async () => {
    const { serialize, deserialize } = await import("node:v8");
    const { crowdPicks } = await import("@chessroyale/anticheat");
    const ids = Array.from({ length: 100 }, (_, i) => `p${i}`);
    const ms = ["f1b5", "f1c4", "d2d4", "b1c3", "a2a3", "h2h3", "d2d3", "c2c3", "f1e2", "g2g3", "b2b3", "h2h4", "a2a4", "b2b4", "g2g4", "c2c4"];
    let fair: Record<string, FairMove[]> = {};
    for (let r = 0; r < 120; r++) {
      if (r % 7 === 0) fair = deserialize(serialize(fair)) as typeof fair;
      const team = ids.filter((_, i) => i % 2 === r % 2);
      const out = crowdPicks([{ fenBefore: OPEN, legal: 27, last: null, scored: ms.map((m, i) => ({ move: m, expected: 0.56 - i / 100, loss: i })), players: team.map((id, i) => ({ playerId: id, move: ms[(i * 7 + r) % 16]!, loss: (i * 7 + r) % 16 })) }], new Set(ids), new Set(), {}, Object.fromEntries(ids.map((id, i) => [id, 1200 + i])));
      for (const [id, x] of out) (fair[id] ??= []).push(...x);
    }
    const mb = serialize(fair).length / 2 ** 20;
    const copies = serialize(JSON.parse(JSON.stringify(fair))).length / 2 ** 20;
    console.log(`SIZE: 120 turns of a full 50 v 50, 60 picks each: ${mb.toFixed(2)} MB (a copy each: ${copies.toFixed(2)} MB)`);
    expect(new Set(Object.values(fair).flat().map((m) => m.room)).size).toBe(120);
  });
});

describe("the automated reviewer", () => {
  it("8. can't put a player in review (off the ranks, results held) from the room record alone", async () => {
    const { sql, target } = await world();
    await roomWatch(sql, target.id);
    expect((await openCases(sql, T, "open", 100, { reviewer: true })).map((c) => c.userId)).toEqual([]);
    await decide(sql, target.id, "review", "reviewer", "the room record is far past its bar", T);
    expect(await eligibleForRanked(sql, target.id)).toBe(true);
    // A person still sees it, and decides.
    expect((await openCases(sql, T, "open", 100)).map((c) => c.userId)).toEqual([target.id]);
  });
});
