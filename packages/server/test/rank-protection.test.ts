import { describe, expect, it } from "vitest";
import { RANK_PROTECTION } from "@chessroyale/core";
import { createGuest, ensureSchema, getUser, profile, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { caseDetail } from "../src/admin.ts";
import { decide, setCase } from "../src/fairplay.ts";
import { closePool } from "../src/fairplay-pool.ts";
import { recordDuel, type FinishedDuel } from "../src/ranked.ts";
import { listOwed, payPointsBack, payPointsBackNow, pointsBackNotice, pointsBackSeen } from "../src/rank-protection.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * Rank Protection's points back (Eric, Dec 1 and 2; rank-protection.ts): a person's ban gives each opponent back exactly the rank points
 * each ranked match's own row says they lost to the banned player, once a match; nothing for a match they won; nothing more for a second
 * ban decision or a retry; nothing taken back when the ban is lifted; the notice once; the account's data.
 */

const T0 = 1_800_000_000_000;
const MIN = 60_000;
const ADMIN = "admin:eric@example.com";

async function setup() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const cheat = (await createGuest(sql, T0, "Cheat")).user;
  const ann = (await createGuest(sql, T0, "Ann")).user;
  const bob = (await createGuest(sql, T0, "Bob")).user;
  // (Everyone placed, 40 games in: each game moves rank points.)
  for (const [u, ladder] of [
    [cheat.id, 900],
    [ann.id, 1000],
    [bob.id, 1100],
  ] as const)
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at, peak, streak) VALUES (?, 1600, 60, 40, 20, 20, 0, ?, ?, ?, 0)", u, ladder, T0, ladder);
  return { sql, cheat: cheat.id, ann: ann.id, bob: bob.id };
}

let n = 0;
/** A ranked game, recorded as the game's object records it (its stored points are recordDuel's). The game's id. */
async function play(sql: Sql, w: string, b: string, result: FinishedDuel["result"], at: number): Promise<string> {
  const id = `G${++n}`;
  const moves = Array.from({ length: 40 }, () => "e2e4");
  await recordDuel(sql, { id, players: { w, b }, control: "blitz", result, reason: "resign", moves, times: moves.map(() => 2000), startedAt: at - 5 * MIN, endedAt: at }, async () => false);
  return id;
}

const ladder = async (sql: Sql, u: string) => (await sql.first<{ ladder: number }>("SELECT ladder FROM ranked_1v1 WHERE user_id = ?", u))!.ladder;
const points = async (sql: Sql, id: string, u: string) => {
  const g = (await sql.first<{ white_id: string; white_points: number | null; black_points: number | null }>("SELECT white_id, white_points, black_points FROM ranked_1v1_games WHERE id = ?", id))!;
  return g.white_id === u ? g.white_points : g.black_points;
};
const owed = (sql: Sql, u: string) => sql.all<{ mode: string; match: string; points: number; paid_at: number | null }>("SELECT mode, match, points, paid_at FROM rank_protection WHERE user_id = ? ORDER BY match", u);

describe("a person's ban gives back what each opponent lost (1 v 1)", () => {
  it("exactly each lost game's stored rank points, once; a game they won gives nothing; the hidden rating and record stay as played", async () => {
    const { sql, cheat, ann, bob } = await setup();
    const g1 = await play(sql, cheat, ann, "1-0", T0 + 10 * MIN); // Ann lost
    const g2 = await play(sql, ann, cheat, "0-1", T0 + 20 * MIN); // Ann lost again
    const g3 = await play(sql, bob, cheat, "1-0", T0 + 30 * MIN); // Bob won: nothing
    const lost = -((await points(sql, g1, ann))! + (await points(sql, g2, ann))!);
    expect(lost).toBeGreaterThan(0);
    expect(await points(sql, g3, bob)).toBeGreaterThan(0);
    const before = { ann: await ladder(sql, ann), bob: await ladder(sql, bob) };
    const rating = await sql.first("SELECT rating, rd, games, wins, losses FROM ranked_1v1 WHERE user_id = ?", ann);

    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 60 * MIN);
    expect((await owed(sql, ann)).map((r) => r.match)).toEqual([g1, g2]);
    expect(await owed(sql, bob)).toEqual([]);
    const r = await payPointsBack(sql, T0 + 61 * MIN);
    expect(r).toEqual({ paid: 2, points: lost, failed: 0 });
    expect(await ladder(sql, ann)).toBe(before.ann + lost);
    expect(await ladder(sql, bob)).toBe(before.bob);
    // (Rank points only: the hidden rating and the record stay as played.)
    expect(await sql.first("SELECT rating, rd, games, wins, losses FROM ranked_1v1 WHERE user_id = ?", ann)).toEqual(rating);

    // A retry, and a second ban decision, pay nothing more.
    expect(await payPointsBack(sql, T0 + 62 * MIN)).toEqual({ paid: 0, points: 0, failed: 0 });
    await setCase(sql, cheat, "banned", ADMIN, "still banned", T0 + 63 * MIN);
    expect(await payPointsBack(sql, T0 + 64 * MIN)).toEqual({ paid: 0, points: 0, failed: 0 });
    expect(await ladder(sql, ann)).toBe(before.ann + lost);

    // Unbanned: the points given stay given.
    await setCase(sql, cheat, "cleared", ADMIN, "appeal upheld", T0 + 70 * MIN);
    expect(await ladder(sql, ann)).toBe(before.ann + lost);
    expect((await owed(sql, ann)).every((x) => x.paid_at !== null)).toBe(true);
  });

  it("the peak rises with the points when they pass it", async () => {
    const { sql, cheat, ann, bob } = await setup();
    await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    // (Ann climbs back past her old peak before the ban: the points then lift it.)
    for (let i = 0; i < 3; i++) await play(sql, ann, bob, "1-0", T0 + (20 + i) * MIN);
    const top = await ladder(sql, ann);
    expect((await sql.first<{ peak: number }>("SELECT peak FROM ranked_1v1 WHERE user_id = ?", ann))!.peak).toBe(top);
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 60 * MIN);
    const r = await payPointsBack(sql, T0 + 61 * MIN);
    expect(await ladder(sql, ann)).toBe(top + r.points);
    expect((await sql.first<{ peak: number }>("SELECT peak FROM ranked_1v1 WHERE user_id = ?", ann))!.peak).toBe(top + r.points);
  });

  it("never for a flag, the pool or an automatic ban; a ban lifted before paying forgets what it listed", async () => {
    const { sql, cheat, ann } = await setup();
    await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    await setCase(sql, cheat, "review", "detection", "flagged", T0 + 20 * MIN);
    await setCase(sql, cheat, "pool", "anticheat", "pooled", T0 + 21 * MIN);
    await setCase(sql, cheat, "banned", "evasion", "a banned account's email", T0 + 22 * MIN);
    expect(await owed(sql, ann)).toEqual([]);
    // A person's ban lists it; lifted before it's paid (PAUSE_POINTS_BACK held it), nothing is paid.
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 30 * MIN);
    expect(await owed(sql, ann)).toHaveLength(1);
    await setCase(sql, cheat, "cleared", ADMIN, "a mistake", T0 + 31 * MIN);
    expect(await owed(sql, ann)).toEqual([]);
    expect(await payPointsBack(sql, T0 + 32 * MIN)).toEqual({ paid: 0, points: 0, failed: 0 });
  });

  it("PAUSE_POINTS_BACK holds the paying; the list waits and is paid once it's off; a ban decided on the review page pays at once", async () => {
    const { sql, cheat, ann } = await setup();
    const g = await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    const lost = -(await points(sql, g, ann))!;
    await decide(sql, cheat, "ban", ADMIN, "engine use", T0 + 20 * MIN);
    await payPointsBackNow(sql, { PAUSE_POINTS_BACK: "1" }, T0 + 21 * MIN);
    expect(await ladder(sql, ann)).toBe(1000 - lost);
    await payPointsBackNow(sql, {}, T0 + 22 * MIN);
    expect(await ladder(sql, ann)).toBe(1000);
  });

  it("not to a banned opponent, nor for a game played while they were in the silent pool (a release puts that back itself)", async () => {
    const { sql, cheat, ann, bob } = await setup();
    // Bob is pooled (by mistake) and meets the cheater in the pool; Ann is pooled after her game, and is paid.
    await setCase(sql, bob, "pool", "anticheat", "pooled", T0 + 5 * MIN);
    const gb = await play(sql, cheat, bob, "1-0", T0 + 10 * MIN);
    const ga = await play(sql, cheat, ann, "1-0", T0 + 11 * MIN);
    const lost = -(await points(sql, ga, ann))!;
    expect(await points(sql, gb, bob)).toBeLessThan(0);
    await setCase(sql, ann, "pool", "anticheat", "pooled", T0 + 12 * MIN);
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
    expect(await owed(sql, bob)).toEqual([]);
    expect(await owed(sql, ann)).toHaveLength(1);
    await payPointsBack(sql, T0 + 21 * MIN);
    // Ann's pool snapshot gains the points too: her release keeps them.
    await setCase(sql, ann, "watch", ADMIN, "released", T0 + 30 * MIN);
    expect(await ladder(sql, ann)).toBe(1000);
    expect(lost).toBeGreaterThan(0);
    // Bob's release undoes his pool game (his rank as when pooled): nothing on top.
    await closePool(sql, bob, T0 + 31 * MIN, "release");
    expect(await owed(sql, bob)).toEqual([]);
  });

  it("a game a release undid is never listed", async () => {
    const { sql, cheat, ann } = await setup();
    const g = await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    await sql.run("INSERT INTO anticheat_events (at, kind, user_id, game, opp, points) VALUES (?, 'undone', ?, ?, ?, ?)", T0 + 15 * MIN, ann, g, cheat, -10);
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
    expect(await owed(sql, ann)).toEqual([]);
  });
});

describe("50 v 50: each result of the banned player's match that finished behind them and lost rank points", () => {
  it("their result's own rp back; ahead of them, a gain, or another match: nothing", async () => {
    const { sql, cheat, ann, bob } = await setup();
    const carl = (await createGuest(sql, T0, "Carl")).user.id;
    const dee = (await createGuest(sql, T0, "Dee")).user.id;
    for (const u of [ann, bob, carl, dee]) await sql.run("INSERT INTO ranked_modes (user_id, mode, rating, rd, games, wins, ladder, peak, last_at) VALUES (?, 'crowd', 1500, 80, 20, 2, 500, 500, ?)", u, T0);
    const at = T0 + 30 * MIN;
    const result = (u: string, placement: number, rp: number | null, lobby = "ABCDE", when = at) =>
      sql.run("INSERT INTO results (user_id, mode, online, placement, players, played_at, lobby, ranked, rp) VALUES (?, 'crowd', 1, ?, 100, ?, ?, 1, ?)", u, placement, when, lobby, rp);
    await result(cheat, 3, null); // (held while in review: no rp of their own)
    await result(ann, 10, -12); // behind, lost: back
    await result(bob, 1, 15); // ahead
    await result(carl, 20, 4); // behind, but gained
    await result(dee, 40, -9, "ZZZZZ"); // another match
    await result(dee, 41, -7, "ABCDE", at + RANK_PROTECTION.crowdMatchMs + 1); // the same code, a later match
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 60 * MIN);
    expect((await owed(sql, ann)).map((r) => [r.mode, r.match, r.points])).toEqual([["crowd", `ABCDE:${at}`, 12]]);
    for (const u of [bob, carl, dee]) expect(await owed(sql, u)).toEqual([]);
    await payPointsBack(sql, T0 + 61 * MIN);
    expect((await sql.first<{ ladder: number }>("SELECT ladder FROM ranked_modes WHERE user_id = ? AND mode = 'crowd'", ann))!.ladder).toBe(512);
    expect((await pointsBackNotice(sql, ann))?.modes).toEqual([{ mode: "crowd", points: 12 }]);
  });
});

describe("the listing's reads", () => {
  it("1 v 1 by the games' players, 50 v 50 by the banned player's results and their match's lobby code: never a whole table", async () => {
    const { sql, cheat } = await setup();
    const [duel, crowd] = listOwed(cheat, T0);
    const plan = async (q: string, p: unknown[]) => (await sql.all<{ detail: string }>(`EXPLAIN QUERY PLAN ${q}`, ...p)).map((r) => r.detail).join(" | ");
    const c = await plan(crowd!.sql, crowd!.params);
    expect(c).toMatch(/results_user/);
    expect(c).toMatch(/results_lobby_rp/);
    expect(c).not.toMatch(/SCAN (results|r|c)\b(?! USING)/);
    expect(await plan(duel!.sql, duel!.params)).not.toMatch(/SCAN ranked_1v1_games\b(?! USING)/);
  });
});

describe("the notice, the case page and the account's data", () => {
  it("the notice once, summed by mode; a give-back paid after it was read shows next time", async () => {
    const { sql, cheat, ann } = await setup();
    const g1 = await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    const g2 = await play(sql, cheat, ann, "1-0", T0 + 11 * MIN);
    const lost = -((await points(sql, g1, ann))! + (await points(sql, g2, ann))!);
    expect(await pointsBackNotice(sql, ann)).toBeNull();
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
    await payPointsBack(sql, T0 + 21 * MIN);
    const notice = await pointsBackNotice(sql, ann);
    expect(notice).toEqual({ modes: [{ mode: "1v1", points: lost }], upTo: T0 + 21 * MIN });
    // (With the profile, as the app reads it.)
    expect((await profile(sql, (await getUser(sql, ann))!)).pointsBack).toEqual(notice);
    await pointsBackSeen(sql, ann, notice!.upTo, T0 + 22 * MIN);
    expect(await pointsBackNotice(sql, ann)).toBeNull();
    // Another banned opponent's give-back, paid later: a new notice.
    const other = (await createGuest(sql, T0, "Other")).user.id;
    const g3 = await play(sql, other, ann, "1-0", T0 + 30 * MIN);
    await setCase(sql, other, "banned", ADMIN, "engine use", T0 + 40 * MIN);
    await payPointsBack(sql, T0 + 41 * MIN);
    expect((await pointsBackNotice(sql, ann))?.modes).toEqual([{ mode: "1v1", points: -(await points(sql, g3, ann))! }]);
  });

  it("the case page shows the total given back; the download has when, the mode and the points, never the match or who", async () => {
    const { sql, cheat, ann, bob } = await setup();
    const g1 = await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    const g2 = await play(sql, cheat, bob, "1-0", T0 + 11 * MIN);
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
    await payPointsBack(sql, T0 + 21 * MIN);
    const total = -((await points(sql, g1, ann))! + (await points(sql, g2, bob))!);
    expect((await caseDetail(sql, cheat))!.pointsBack).toEqual({ points: total, players: 2, matches: 2, waiting: 0 });
    const me = (await getUser(sql, ann))!;
    const data = await accountDownload(sql, me, T0 + 30 * MIN);
    expect(data.rankProtection).toEqual([{ at: new Date(T0 + 21 * MIN).toISOString(), mode: "1v1", points: -(await points(sql, g1, ann))! }]);
    expect(JSON.stringify(data.rankProtection)).not.toContain(cheat);
    // Deleted with the account.
    await deleteAccount(sql, me, T0 + 40 * MIN);
    expect(await owed(sql, ann)).toEqual([]);
  });

  it("an account deleted while in review lists what its opponents lost as it goes; a person's ban later pays it", async () => {
    const { sql, cheat, ann } = await setup();
    const g = await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    const lost = -(await points(sql, g, ann))!;
    await setCase(sql, cheat, "review", "detection", "flagged", T0 + 20 * MIN);
    const c = (await getUser(sql, cheat))!;
    await deleteAccount(sql, c, T0 + 21 * MIN);
    // (Its games no longer name it.)
    expect(await sql.first("SELECT 1 AS n FROM ranked_1v1_games WHERE white_id = ? OR black_id = ?", cheat, cheat)).toBeNull();
    expect(await owed(sql, ann)).toHaveLength(1);
    // Not paid while it's only in review.
    expect(await payPointsBack(sql, T0 + 22 * MIN)).toEqual({ paid: 0, points: 0, failed: 0 });
    expect((await decide(sql, cheat, "ban", ADMIN, "engine use", T0 + 30 * MIN)).ok).toBe(true);
    expect(await payPointsBack(sql, T0 + 31 * MIN)).toEqual({ paid: 1, points: lost, failed: 0 });
    expect(await ladder(sql, ann)).toBe(1000);
  });
});
