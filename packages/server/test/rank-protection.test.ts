import { describe, expect, it } from "vitest";
import { CROWD_SHARED_DEVICE, RANKED_1V1, RANK_PROTECTION, expectedScore, placementBack, rankedGame, ratingNow, type RankedRecord } from "@chessroyale/core";
import { createGuest, ensureSchema, getUser, profile, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { caseDetail } from "../src/admin.ts";
import { decide, setCase } from "../src/fairplay.ts";
import { adoptPool, closePool } from "../src/fairplay-pool.ts";
import { purgeDuelGames, recordDuel, type FinishedDuel } from "../src/ranked.ts";
import { listOwed, payPointsBack, payPointsBackNow, pointsBackNotice, pointsBackSeen, relistRecentBans } from "../src/rank-protection.ts";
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
  await recordDuel(sql, { id, players: { w, b }, control: "blitz", result, reason: "resign", moves, times: moves.map(() => 2000), startedAt: at - 5 * MIN, endedAt: at });
  return id;
}

const ladder = async (sql: Sql, u: string) => (await sql.first<{ ladder: number }>("SELECT ladder FROM ranked_1v1 WHERE user_id = ?", u))!.ladder;
const points = async (sql: Sql, id: string, u: string) => {
  const g = (await sql.first<{ white_id: string; white_points: number | null; black_points: number | null }>("SELECT white_id, white_points, black_points FROM ranked_1v1_games WHERE id = ?", id))!;
  return g.white_id === u ? g.white_points : g.black_points;
};
const owed = (sql: Sql, u: string) => sql.all<{ mode: string; match: string; points: number; paid_at: number | null }>("SELECT mode, match, points, paid_at FROM rank_protection WHERE user_id = ? ORDER BY match", u);
/** What a placement game `loser` lost gives back by core's math, from the game's own `pre`: placementBack of their expected score. */
const placementOwed = async (sql: Sql, id: string, loser: string) => {
  const g = (await sql.first<{ white_id: string; pre: string }>("SELECT white_id, pre FROM ranked_1v1_games WHERE id = ?", id))!;
  const pre = JSON.parse(g.pre) as Record<"w" | "b", { r: number; rd: number }>;
  const [me, them] = g.white_id === loser ? [pre.w, pre.b] : [pre.b, pre.w];
  return placementBack(expectedScore({ rating: me.r, rd: me.rd }, { rating: them.r, rd: them.rd }));
};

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

  it("not to a banned opponent, nor for a 1 v 1 game played while they were in the silent pool (a 1 v 1 release puts that back itself)", async () => {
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

  it("a pool game before an adopted row's record was taken is paid: no release gives it back (the delta 3 review's R1)", async () => {
    const { sql, cheat, bob } = await setup();
    // Bob is pooled before rows were kept (his case, no row), loses to the cheater, and adopts a row later: its record is taken then.
    await setCase(sql, bob, "pool", "anticheat", "pooled", T0 + 5 * MIN);
    await sql.run("DELETE FROM anticheat_pool WHERE user_id = ?", bob);
    const g = await play(sql, cheat, bob, "1-0", T0 + 10 * MIN);
    const lost = -(await points(sql, g, bob))!;
    expect(lost).toBeGreaterThan(0);
    await adoptPool(sql, bob, T0 + 5 * MIN, T0 + 15 * MIN);
    // A person bans the cheater: the game is listed (it's before the row's record, so a release won't put it back), and paid.
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
    expect((await owed(sql, bob)).map((r) => [r.match, r.points])).toEqual([[g, lost]]);
    await payPointsBack(sql, T0 + 21 * MIN);
    // Released more than relistHours later: the release undoes nothing (no game after its record), and the give-back stays.
    await setCase(sql, bob, "watch", ADMIN, "released", T0 + 20 * MIN + (RANK_PROTECTION.relistHours + 1) * 60 * MIN);
    expect(await sql.first("SELECT 1 AS n FROM anticheat_events WHERE user_id = ? AND kind = 'undone'", bob)).toBeNull();
    expect(await ladder(sql, bob)).toBe(1100);
    expect((await owed(sql, bob)).map((r) => r.paid_at !== null)).toEqual([true]);
  });
});

describe("1 v 1: the review of #1143", () => {
  /** A player still in placements (`games` rated games, no ladder), seeded at 1500. */
  const newcomer = async (sql: Sql, name: string, games = 0) => {
    const id = (await createGuest(sql, T0, name)).user.id;
    if (games) await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at, peak, streak) VALUES (?, 1500, 300, ?, 0, 0, 0, NULL, ?, NULL, 0)", id, games, T0);
    return id;
  };

  it("every point back at any age: a game past gamesKeepDays keeps a slim row (its moves go), and a ban months later pays it (the review's 1)", async () => {
    const { sql, cheat, ann } = await setup();
    const g = await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    const lost = -(await points(sql, g, ann))!;
    const later = T0 + (RANKED_1V1.gamesKeepDays + 60) * 86_400_000;
    await purgeDuelGames(sql, later);
    const row = await sql.first<{ moves: string; times: string; checked: string | null; white_points: number; black_points: number }>(
      "SELECT moves, times, checked, white_points, black_points FROM ranked_1v1_games WHERE id = ?",
      g,
    );
    expect(row).toMatchObject({ moves: "", times: "", checked: null });
    await setCase(sql, cheat, "banned", ADMIN, "engine use", later + MIN);
    expect(await payPointsBack(sql, later + 2 * MIN)).toEqual({ paid: 1, points: lost, failed: 0 });
    expect(await ladder(sql, ann)).toBe(1000);
  });

  it("a loss below Wood 5 0 gives back only what the ladder lost (the stored points are its real change: the review's P1)", async () => {
    const { sql, cheat, ann } = await setup();
    await sql.run("UPDATE ranked_1v1 SET ladder = 3 WHERE user_id = ?", ann);
    const g = await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    expect(await points(sql, g, ann)).toBe(-3);
    expect(await ladder(sql, ann)).toBe(0);
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
    await payPointsBack(sql, T0 + 21 * MIN);
    expect(await ladder(sql, ann)).toBe(3);
  });

  it("a placement game lost to them gives back core placementBack of its odds once the player is placed (waiting till then); a placement game won or drawn, nothing", async () => {
    const { sql, cheat } = await setup();
    const nia = await newcomer(sql, "Nia");
    const g = await play(sql, cheat, nia, "1-0", T0 + 10 * MIN); // lost, her 1st placement game
    await play(sql, nia, cheat, "1/2-1/2", T0 + 11 * MIN); // drawn: nothing
    await play(sql, cheat, nia, "0-1", T0 + 12 * MIN); // won: nothing
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
    // (A 1500 newcomer against a 1600: her expected score about 0.36, so about 72 of the 100 a loss at even gives back.)
    const back = await placementOwed(sql, g, nia);
    expect(back).toBeGreaterThan(50);
    expect(back).toBeLessThan(RANK_PROTECTION.placementLoss);
    expect((await owed(sql, nia)).map((r) => r.points)).toEqual([back]);
    // Still in placements: it waits (no ladder to give it to), and holds nothing else up.
    expect(await payPointsBack(sql, T0 + 21 * MIN)).toEqual({ paid: 0, points: 0, failed: 0 });
    const bo = (await createGuest(sql, T0, "Bo")).user.id;
    for (let i = 0; i < 2; i++) await play(sql, nia, bo, "1-0", T0 + (30 + i) * MIN);
    const placed = await ladder(sql, nia);
    expect(placed).not.toBeNull();
    expect(await payPointsBack(sql, T0 + 40 * MIN)).toEqual({ paid: 1, points: back, failed: 0 });
    expect(await ladder(sql, nia)).toBe(placed + back);
  });

  it("losing placements to a much stronger partner can't be farmed: five lost by a 1500 newcomer to a 2300, 2100 or 1900 give back less than they cost against scoring as expected (the delta review of #1143, 2)", async () => {
    for (const [rating, rd] of [
      [2300, 150],
      [2100, 150],
      [1900, 150],
      [2300, 350],
    ] as const) {
      const { sql, cheat } = await setup();
      await sql.run("UPDATE ranked_1v1 SET rating = ?, rd = ? WHERE user_id = ?", rating, rd, cheat);
      const nia = await newcomer(sql, "Nia");
      // What scoring as expected in the same five games would have placed her at (core's rankedGame, from the same records).
      let mine: RankedRecord | null = null;
      let theirs: RankedRecord = { rating, rd, games: 40, wins: 20, losses: 20, draws: 0, ladder: 900, lastAt: T0 };
      const games: string[] = [];
      for (let i = 0; i < RANKED_1V1.placements.games; i++) {
        // (A day apart: never past RANKED_1V1.pair.gamesPerDay between the two, Dec 3.)
        const at = T0 + (10 + i) * MIN + i * 86_400_000;
        const id = i % 2 ? await play(sql, nia, cheat, "0-1", at) : await play(sql, cheat, nia, "1-0", at);
        games.push(id);
        if (!mine) {
          const pre = JSON.parse((await sql.first<{ pre: string }>("SELECT pre FROM ranked_1v1_games WHERE id = ?", id))!.pre) as { b: { r: number; rd: number } };
          expect(pre.b).toMatchObject({ r: 1500, rd: RANKED_1V1.rating.startRd });
          mine = { rating: pre.b.r, rd: pre.b.rd, games: 0, wins: 0, losses: 0, draws: 0, ladder: null, lastAt: null };
        }
        const e = expectedScore(ratingNow(mine, at), ratingNow(theirs, at));
        [mine, theirs] = [rankedGame(mine, theirs, e, at).next, rankedGame(theirs, mine, 1 - e, at).next];
      }
      const placed = await ladder(sql, nia);
      const expected = mine!.ladder!;
      // The listing works out each game's give-back as core does, from its own `pre`.
      const backs = await Promise.all(games.map((id) => placementOwed(sql, id, nia)));
      await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
      expect((await owed(sql, nia)).map((r) => r.points)).toEqual(backs.filter((b) => b > 0));
      await payPointsBack(sql, T0 + 21 * MIN);
      const back = (await ladder(sql, nia)) - placed;
      expect(back).toBe(backs.reduce((a, b) => a + b, 0));
      // Nothing positive: placed plus the give-back stays under where scoring as expected would have placed her (a flat 50 a game
      // gave back 250, more than it cost against a 2300 or a 2100).
      expect(placed + back).toBeLessThan(expected);
      if (rating >= 2100) expect(placed + 5 * 50).toBeGreaterThan(expected);
    }
  });

  it("a placement game lost by the stronger player gives back placementLoss, never more: 2 × placementLoss × E passes it once E is above ½ (the delta2 review's gap)", async () => {
    const { sql, cheat } = await setup();
    // (A 1500 newcomer losing to a 900: her expected score about 0.97, so 2 × 100 × E would be about 194.)
    await sql.run("UPDATE ranked_1v1 SET rating = 900, rd = 60 WHERE user_id = ?", cheat);
    const nia = await newcomer(sql, "Nia");
    const g = await play(sql, cheat, nia, "1-0", T0 + 10 * MIN);
    const pre = JSON.parse((await sql.first<{ pre: string }>("SELECT pre FROM ranked_1v1_games WHERE id = ?", g))!.pre) as Record<"w" | "b", { r: number; rd: number }>;
    const e = expectedScore({ rating: pre.b.r, rd: pre.b.rd }, { rating: pre.w.r, rd: pre.w.rd });
    expect(Math.round(2 * RANK_PROTECTION.placementLoss * e)).toBeGreaterThan(1.5 * RANK_PROTECTION.placementLoss);
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
    expect((await owed(sql, nia)).map((r) => r.points)).toEqual([RANK_PROTECTION.placementLoss]);
    expect(await placementOwed(sql, g, nia)).toBe(RANK_PROTECTION.placementLoss);
  });

  it("the schedule lists again what the last day's bans owe: a game recorded after the ban is paid; a ban older than relistHours isn't read (the review's 7)", async () => {
    const { sql, cheat, ann, bob } = await setup();
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
    // (The game's record was retried past the ban.)
    const g = await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    const lost = -(await points(sql, g, ann))!;
    expect(await owed(sql, ann)).toEqual([]);
    await payPointsBackNow(sql, {}, T0 + 30 * MIN, { relist: true });
    expect(await ladder(sql, ann)).toBe(1000);
    expect((await owed(sql, ann)).map((r) => r.points)).toEqual([lost]);
    // Listed again later changes nothing paid.
    expect(await relistRecentBans(sql, T0 + 40 * MIN)).toBe(1);
    expect(await payPointsBack(sql, T0 + 41 * MIN)).toEqual({ paid: 0, points: 0, failed: 0 });
    // A day on, the ban isn't read again.
    await play(sql, cheat, bob, "1-0", T0 + 50 * MIN);
    expect(await relistRecentBans(sql, T0 + 20 * MIN + RANK_PROTECTION.relistHours * 3_600_000 + 1)).toBe(0);
    expect(await owed(sql, bob)).toEqual([]);
    // (PAUSE_POINTS_BACK rests the paying, never the listing.)
    await setCase(sql, cheat, "banned", ADMIN, "still banned", T0 + 60 * MIN);
    await payPointsBackNow(sql, { PAUSE_POINTS_BACK: "1" }, T0 + 61 * MIN, { relist: true });
    expect(await owed(sql, bob)).toHaveLength(1);
    expect(await ladder(sql, bob)).toBeLessThan(1100);
  });

  it("two runs at once pay each give-back once: a run whose due list went stale pays nothing (the review's P5)", async () => {
    const { sql, cheat, ann, bob } = await setup();
    await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    await play(sql, cheat, bob, "1-0", T0 + 11 * MIN);
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
    const before = { ann: await ladder(sql, ann), bob: await ladder(sql, bob) };
    // Run A reads its due list, then waits while run B pays everything; then A goes on with what it read.
    let go!: () => void;
    const held = new Promise<void>((r) => (go = r));
    let read!: () => void;
    const listed = new Promise<void>((r) => (read = r));
    const stale: Sql = { ...sql, all: async <T,>(q: string, ...p: unknown[]) => { const rows = await sql.all<T>(q, ...p); read(); await held; return rows; } };
    const a = payPointsBack(stale, T0 + 21 * MIN);
    await listed;
    const b = await payPointsBack(sql, T0 + 21 * MIN);
    go();
    expect(b.paid).toBe(2);
    expect(await a).toEqual({ paid: 0, points: 0, failed: 0 });
    expect(await ladder(sql, ann)).toBe(before.ann + (await owed(sql, ann))[0]!.points);
    expect(await ladder(sql, bob)).toBe(before.bob + (await owed(sql, bob))[0]!.points);
  });

  it("a run pays RANK_PROTECTION.payChunk give-backs to a D1 batch with one read back, at most payBatch a run (the review's 8)", async () => {
    const { sql, cheat } = await setup();
    const n = RANK_PROTECTION.payBatch + 5;
    for (let i = 0; i < n; i++) {
      const u = (await createGuest(sql, T0, `P${i}`)).user.id;
      await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at, peak, streak) VALUES (?, 1600, 60, 40, 20, 20, 0, 1000, ?, 1000, 0)", u, T0);
      await play(sql, cheat, u, "1-0", T0 + 10 * MIN);
      // (The cheater's rating back where it was, so every loss to them costs points.)
      await sql.run("UPDATE ranked_1v1 SET rating = 1600, rd = 60 WHERE user_id = ?", cheat);
    }
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
    const calls = { batch: 0, reads: 0, statements: 0 };
    const counted: Sql = {
      ...sql,
      batch: async (st) => (calls.batch++, (calls.statements += st.length), sql.batch(st)),
      first: async (q, ...p) => (calls.reads++, sql.first(q, ...p)),
      all: async (q, ...p) => (calls.reads++, sql.all(q, ...p)),
    };
    expect((await payPointsBack(counted, T0 + 21 * MIN)).paid).toBe(RANK_PROTECTION.payBatch);
    const chunks = Math.ceil(RANK_PROTECTION.payBatch / RANK_PROTECTION.payChunk);
    expect(calls).toEqual({ batch: chunks, reads: 1 + chunks, statements: 3 * RANK_PROTECTION.payBatch });
    expect((await payPointsBack(sql, T0 + 22 * MIN)).paid).toBe(5);
  });

  it("a batch that fails is paid a row at a time, so one row can't hold the rest", async () => {
    const { sql, cheat, ann, bob } = await setup();
    await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    await play(sql, cheat, bob, "1-0", T0 + 11 * MIN);
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
    // (Any batch with Bob's give-back in it fails.)
    const flaky: Sql = { ...sql, batch: async (st) => (st.some((x) => x.params.includes(bob)) ? Promise.reject(new Error("D1 hiccup")) : sql.batch(st)) };
    const r = await payPointsBack(flaky, T0 + 21 * MIN);
    expect([r.paid, r.failed]).toEqual([1, 1]);
    expect(await ladder(sql, ann)).toBe(1000);
    expect((await payPointsBack(sql, T0 + 22 * MIN)).paid).toBe(1);
    expect(await ladder(sql, bob)).toBe(1100);
  });

  it("a release puts back the pool's saved rank as it stands in the release's own write: a give-back paid meanwhile is kept (the review's 9)", async () => {
    const { sql, cheat, ann } = await setup();
    const g = await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    const lost = -(await points(sql, g, ann))!;
    await setCase(sql, ann, "pool", "anticheat", "pooled", T0 + 12 * MIN);
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 20 * MIN);
    // The release reads the pool row; the give-back is paid before its batch.
    let paid = false;
    const racing: Sql = { ...sql, batch: async (st) => { if (!paid && st.some((x) => /DELETE FROM anticheat_pool/.test(x.sql))) { paid = true; await payPointsBack(sql, T0 + 29 * MIN); } return sql.batch(st); } };
    await closePool(racing, ann, T0 + 30 * MIN, "release");
    expect(paid).toBe(true);
    expect(await ladder(sql, ann)).toBe(1000 - lost + lost);
    expect(await sql.first("SELECT 1 AS n FROM anticheat_pool WHERE user_id = ?", ann)).toBeNull();
  });
});

describe("50 v 50: each result of the banned player's match outside their party that finished behind them and lost rank points", () => {
  /** Four more players placed in 50 v 50 (500 RP), and a result writer for one match. */
  async function crowdSetup() {
    const base = await setup();
    const { sql, ann, bob } = base;
    const carl = (await createGuest(sql, T0, "Carl")).user.id;
    const dee = (await createGuest(sql, T0, "Dee")).user.id;
    const eve = (await createGuest(sql, T0, "Eve")).user.id;
    for (const u of [ann, bob, carl, dee, eve]) await sql.run("INSERT INTO ranked_modes (user_id, mode, rating, rd, games, wins, ladder, peak, last_at) VALUES (?, 'crowd', 1500, 80, 20, 2, 500, 500, ?)", u, T0);
    const at = T0 + 30 * MIN;
    const result = (u: string, placement: number, rp: number | null, o: { opponents?: number | null; party?: string | null; lobby?: string; when?: number } = {}) =>
      sql.run(
        "INSERT INTO results (user_id, mode, online, placement, players, played_at, lobby, ranked, rp, rp_opponents, rp_party) VALUES (?, 'crowd', 1, ?, 100, ?, ?, 1, ?, ?, ?)",
        u,
        placement,
        o.when ?? at,
        o.lobby ?? "ABCDE",
        rp,
        rp === null ? null : (o.opponents ?? 5),
        o.party ?? null,
      );
    const crowdLadder = async (u: string) => (await sql.first<{ ladder: number }>("SELECT ladder FROM ranked_modes WHERE user_id = ? AND mode = 'crowd'", u))!.ladder;
    return { ...base, carl, dee, eve, at, result, crowdLadder };
  }

  it("the pair's share of their result's loss, ceil(−rp ÷ opponents) (a result is the average of one pair per opponent); ahead of them, a gain, or another match: nothing", async () => {
    const { sql, cheat, ann, bob, carl, dee, at, result, crowdLadder } = await crowdSetup();
    await result(cheat, 3, null); // (held while in review: no rp of their own)
    await result(ann, 10, -12, { opponents: 5 }); // behind, lost: back, the pair's share
    await result(bob, 1, 15); // ahead
    await result(carl, 20, 4); // behind, but gained
    await result(dee, 40, -9, { lobby: "ZZZZZ" }); // another match
    await result(dee, 41, -7, { when: at + RANK_PROTECTION.crowdMatchMs + 1 }); // the same code, a later match
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 60 * MIN);
    expect((await owed(sql, ann)).map((r) => [r.mode, r.match, r.points])).toEqual([["crowd", `ABCDE:${at}`, Math.ceil(12 / 5)]]);
    for (const u of [bob, carl, dee]) expect(await owed(sql, u)).toEqual([]);
    await payPointsBack(sql, T0 + 61 * MIN);
    expect(await crowdLadder(ann)).toBe(500 + Math.ceil(12 / 5));
    expect((await pointsBackNotice(sql, ann))?.modes).toEqual([{ mode: "crowd", points: Math.ceil(12 / 5) }]);
  });

  it("never to an account that shared a device with them then (not each other's opponents: CROWD_SHARED_DEVICE); before that rule, or on a device one of them had left, the share", async () => {
    const { sql, cheat, ann, bob, carl, dee, at, result } = await crowdSetup();
    const DAY = 24 * 60 * MIN;
    const played = (device: string, u: string, first: number, last: number) => sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES (?, ?, ?, ?)", device, u, first, last);
    for (const d of ["home", "later", "old"]) await played(d, cheat, at - 90 * DAY, at + DAY);
    await played("home", ann, at - DAY, at + DAY);
    await played("home", bob, at - DAY, at + DAY);
    await played("later", carl, at + 1, at + DAY);
    await played("old", dee, at - 80 * DAY, at - CROWD_SHARED_DEVICE.days * DAY);
    await result(cheat, 2, null);
    for (const u of [ann, bob, carl, dee]) await result(u, 30, -14, { opponents: 7 });
    // (Bob's result is from before the rule: he was measured against them.)
    await sql.run("UPDATE results SET rp_stayed = 7 WHERE user_id != ?", bob);
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 60 * MIN);
    expect(await owed(sql, ann)).toEqual([]);
    for (const u of [bob, carl, dee]) expect((await owed(sql, u)).map((r) => r.points)).toEqual([2]);
  });

  it("never to the banned player's own party (never measured against them: the review of #1143, P2); another party behind them is paid", async () => {
    const { sql, cheat, ann, bob, carl, result, crowdLadder } = await crowdSetup();
    await result(cheat, 2, null, { party: "p1" });
    await result(ann, 30, -14, { party: "p1", opponents: 7 }); // their party: nothing
    await result(bob, 31, -14, { party: "p2", opponents: 7 }); // another party: the share
    await result(carl, 32, -14, { opponents: 7 }); // no party: the share
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 60 * MIN);
    expect(await owed(sql, ann)).toEqual([]);
    expect((await owed(sql, bob)).map((r) => r.points)).toEqual([2]);
    expect((await owed(sql, carl)).map((r) => r.points)).toEqual([2]);
    await payPointsBack(sql, T0 + 61 * MIN);
    expect([await crowdLadder(ann), await crowdLadder(bob), await crowdLadder(carl)]).toEqual([500, 502, 502]);
  });

  it("two banned players in one match each give back their own share; lifting the first ban before paying keeps the second's (the review of #1143, P3)", async () => {
    const { sql, cheat, ann, dee, result, crowdLadder } = await crowdSetup();
    await result(cheat, 1, null);
    await result(dee, 2, null);
    await result(ann, 10, -10, { opponents: 4 });
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 60 * MIN);
    await setCase(sql, dee, "banned", ADMIN, "engine use", T0 + 61 * MIN);
    expect((await owed(sql, ann)).map((r) => r.points)).toEqual([3, 3]);
    // (PAUSE_POINTS_BACK held the paying; the first ban is lifted.)
    await setCase(sql, cheat, "cleared", ADMIN, "a mistake", T0 + 62 * MIN);
    expect(await payPointsBack(sql, T0 + 63 * MIN)).toEqual({ paid: 1, points: 3, failed: 0 });
    expect(await crowdLadder(ann)).toBe(503);
    // Banned again: its own row is listed again and paid once.
    await setCase(sql, cheat, "banned", ADMIN, "engine use after all", T0 + 64 * MIN);
    expect(await payPointsBack(sql, T0 + 65 * MIN)).toEqual({ paid: 1, points: 3, failed: 0 });
    expect(await payPointsBack(sql, T0 + 66 * MIN)).toEqual({ paid: 0, points: 0, failed: 0 });
    expect(await crowdLadder(ann)).toBe(506);
  });

  it("a pool match's victim pooled at the ban is paid, and keeps it through their release, as no release gives crowd points back; their 1 v 1 pool game isn't (the #1139 delta review)", async () => {
    const { sql, cheat, ann, result, crowdLadder } = await crowdSetup();
    // Both pooled by the crowd's detection; they meet in the pool's 50 v 50 and in a 1 v 1 pool game.
    await setCase(sql, cheat, "pool", "anticheat", "pooled", T0 + 1 * MIN, null, "crowd");
    await setCase(sql, ann, "pool", "anticheat", "pooled", T0 + 5 * MIN, null, "crowd");
    const duel = await play(sql, cheat, ann, "1-0", T0 + 10 * MIN);
    expect(await points(sql, duel, ann)).toBeLessThan(0);
    await result(cheat, 3, -1);
    await result(ann, 10, -12, { opponents: 5 });
    // A person bans the cheater while Ann is still pooled: her crowd share is listed in the ban's own write, her 1 v 1 pool game isn't.
    await setCase(sql, cheat, "banned", ADMIN, "engine use", T0 + 60 * MIN);
    const share = Math.ceil(12 / 5);
    expect((await owed(sql, ann)).map((r) => [r.mode, r.points])).toEqual([["crowd", share]]);
    // Released by the crowd's rule more than relistHours later (the schedule's re-listing would have missed her), then paid: it stays.
    const later = T0 + 60 * MIN + (RANK_PROTECTION.relistHours + 1) * 60 * MIN;
    await setCase(sql, ann, "watch", "anticheat", "looks human now", later);
    await payPointsBackNow(sql, {}, later + MIN, { relist: true });
    expect(await crowdLadder(ann)).toBe(500 + share);
    expect((await pointsBackNotice(sql, ann))?.modes).toEqual([{ mode: "crowd", points: share }]);
  });

  it("the result keeps its opponents and party from the match's write (mode-ranks.ts recordCrowdResult)", async () => {
    const { recordCrowdResult } = await import("../src/mode-ranks.ts");
    const { sql, ann, bob, carl } = await crowdSetup();
    const rec = (id: string) => ({ rating: 1500, rd: 80, games: 20, wins: 2, ladder: 500, peak: 500, lastAt: T0 });
    const entrants = [
      { id: "s1", record: rec(ann), party: "p9", place: 30, perMoveAt: [], left: false },
      { id: "s2", record: rec(bob), party: "p9", place: 1, perMoveAt: [], left: false },
      { id: "s3", record: rec(carl), party: null, place: 2, perMoveAt: [], left: false },
      { id: "s4", record: rec(carl), party: null, place: 3, perMoveAt: [], left: false },
    ];
    const r = { mode: "crowd", online: true, placement: 30, players: 100, ranked: true, lobby: "QWERT" } as const;
    const done = await recordCrowdResult(sql, ann, r, T0 + 30 * MIN, T0, { playerId: "s1", entrants, leave: false, penalties: true, held: false });
    expect(done!.change.opponents).toBe(2);
    expect(await sql.first("SELECT rp, rp_opponents, rp_party FROM results WHERE user_id = ? AND lobby = 'QWERT'", ann)).toEqual({ rp: done!.change.points, rp_opponents: 2, rp_party: "p9" });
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

  it("an account deleted while in review: a placement game lost to it, already slim, is listed from its odds before its side of the game is cleared (the delta review of #1143, 1)", async () => {
    const { sql, cheat } = await setup();
    const nia = (await createGuest(sql, T0, "Nia")).user.id;
    const g = await play(sql, cheat, nia, "1-0", T0 + 10 * MIN);
    const back = await placementOwed(sql, g, nia);
    const slim = T0 + 10 * MIN + RANKED_1V1.gamesKeepDays * 86_400_000 + 1;
    await purgeDuelGames(sql, slim);
    await setCase(sql, cheat, "review", "detection", "flagged", slim + MIN);
    await deleteAccount(sql, (await getUser(sql, cheat))!, slim + 2 * MIN);
    expect((await owed(sql, nia)).map((r) => r.points)).toEqual([back]);
    // Its side (White) keeps nothing of its own; Nia's stays.
    const row = (await sql.first<{ white_id: string; white_points: number | null; pre: string }>("SELECT white_id, white_points, pre FROM ranked_1v1_games WHERE id = ?", g))!;
    expect(row).toMatchObject({ white_id: "deleted", white_points: null });
    expect(Object.keys(JSON.parse(row.pre) as object)).toEqual(["b"]);
  });
});
