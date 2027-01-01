import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { matchSignals, type FairMove } from "@chessroyale/anticheat";
import { createGuest, ensureSchema, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import { caseOf, letGoOld, purgeEvidence, raiseCase, recordFairPlay, roomOnly, setCase } from "../src/fairplay.ts";
import { settleSantaWin } from "../src/santa-match.ts";
import { memoryDb } from "./memory-db.ts";

// What a watch by the room record alone never does (docs/areas/fairplay.md, "The room record"), and what today's watch did still happens.
const DAY = 86_400_000;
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

// Review probes for e67d0006 (never for merging).
const santa = async (sql: Sql, id: string, at: number) => {
  const fair = await recordFairPlay(sql, id, { lobby: `S${++made}`, mode: "crowd", moves: room("bagsagbas").map(({ room: _r, ...m }) => m) }, at);
  return settleSantaWin(sql, { userId: id, matchId: `lobby:S${made}:1`, at, fair });
};
describe("the last look", () => {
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
    console.log("B LINES:", over, await sql.all("SELECT substr(reason, 1, 40) AS r, COUNT(*) AS n FROM fairplay_log WHERE user_id = ? GROUP BY 1", target.id));
    return [(await caseOf(sql, target.id))?.status, await roomOnly(sql, target.id, from + 46 * DAY), await santa(sql, target.id, from + 46 * DAY)];
  };
  it("A. today: an ordinary watch closes after 30 quiet days, and the prize is paid", async () => {
    expect(await later(false)).toEqual(["closed", false, "granted"]);
  });
  it("B. the room record's lines don't keep that watch's holds alive past those days", async () => {
    const r = await later(true);
    console.log("PROLONGED:", r);
    expect(r[2]).toBe("granted");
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
  it("C1. an old review is let go to a room-only watch", async () => {
    expect(await letGo(false)).toEqual(["watch", true]);
  });
  it("C2. and the same with a room record's line in its log", async () => {
    expect(await letGo(true)).toEqual(["watch", true]);
  });
});
void FAIRPLAY;
