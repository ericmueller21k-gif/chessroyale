import { beforeEach, describe, expect, it } from "vitest";
import { LEAVES, RANKED_1V1, itemDef, placeLadder, rankView } from "@chessroyale/core";
import { DELETED_ID, createGuest, ensureSchema, profile, publicProfile, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { equipLocker, lockerState, openCrate } from "../src/locker.ts";
import { appeal, setCase } from "../src/fairplay.ts";
import { duelEntrant, duelGamesOf, duelPgnOf, marksOf, purgeConduct, purgeDuelGames, rankedLeaves, rankedRecordOf, recentColors, recordDuel, type FinishedDuel } from "../src/ranked.ts";
import { TOP_PLACE_MS, forgetTopPlaces, rankOf, rankedSummary, topPlace } from "../src/ranked-schema.ts";
import { memoryDb, stockCrates } from "./memory-db.ts";

/**
 * Ranked 1 v 1's records in D1 (ranked.ts): a game recorded once (ranks, coins, the kept game), safely beside
 * another game of the same player, a player fair play holds keeping their rank, aborted games recording nothing, the
 * keeping time, and every account path (the profile, the download, deleting, a guest signing in).
 */

const T0 = 1_800_000_000_000;
const MIN = 60_000;
/** A day and a minute: games this far apart are never more than RANKED_1V1.pair.gamesPerDay a day between the same two (Dec 3). */
const APART = 86_400_000 + MIN;

async function setup() {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  const a = (await createGuest(sql, T0, "Ann")).user;
  const b = (await createGuest(sql, T0, "Bob")).user;
  return { sql, db, a, b };
}

let n = 0;
/** A finished game between two accounts (White first): 30 moves each, 6 minutes long. */
const game = (w: string, b: string, result: FinishedDuel["result"], patch: Partial<FinishedDuel> = {}): FinishedDuel => ({
  id: `G${++n}`,
  players: { w, b },
  control: "blitz",
  result,
  reason: result === "1/2-1/2" ? "agreement" : "resign",
  moves: Array.from({ length: 60 }, () => "e2e4"),
  times: Array.from({ length: 60 }, () => 1500),
  startedAt: T0,
  endedAt: T0 + 6 * MIN,
  ...patch,
});

beforeEach(() => forgetTopPlaces());

/** Players straight onto the ladder at these ladders (40 games each; ids "t0", "t1", …). */
async function ladders(sql: Sql, ls: readonly number[], from = 0): Promise<void> {
  for (const [i, l] of ls.entries())
    await sql.run(
      "INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 2400, 60, 40, 20, 20, 0, ?, ?)",
      `t${from + i}`,
      l,
      T0,
    );
}

/** The SQL a database is asked, counted (the place's count). */
function counting(sql: Sql) {
  const asked: string[] = [];
  const spy: Sql = { ...sql, first: (q, ...p) => (asked.push(q), sql.first(q, ...p)) };
  return { spy, counts: () => asked.filter((q) => q.includes("COUNT(*)")).length };
}

describe("the top tiers: place among the top ladders (Oct 28, 2026)", () => {
  it("Transcendent in the top 100, Pearlescent in the top 500, only from 2800; outside them Radiant 1, its RP counting on", async () => {
    const { sql } = await setup();
    // 600 ladders from 3400 down, a point apart (3400 … 2801), and a few below the floor.
    await ladders(sql, Array.from({ length: 600 }, (_, i) => 3400 - i));
    await ladders(sql, [2799, 2500, 100], 600);
    const label = async (ladder: number) => (await rankOf(sql, { games: 40, ladder })).label;
    expect(await label(3400)).toBe("Transcendent – 600");
    expect(await label(3301)).toBe("Transcendent – 501"); // 100th
    expect(await label(3300)).toBe("Pearlescent – 500"); // 101st
    expect(await label(2901)).toBe("Pearlescent – 101"); // 500th
    expect(await label(2900)).toBe("Radiant I – 180"); // 501st
    expect(await label(2815)).toBe("Radiant I – 95");
    // Below the floor nobody is counted: the divisions as ever.
    expect(await label(2799)).toBe("Radiant I – 79");
    expect(await label(2500)).toBe("Radiant IV – 20");
    expect(await topPlace(sql, 2799)).toBeNull();
  });

  it("the floor: with few players everyone at 2800 or more is in the top 100, and nobody below it", async () => {
    const { sql } = await setup();
    await ladders(sql, [2800, 2799, 1500]);
    expect((await rankOf(sql, { games: 40, ladder: 2800 })).label).toBe("Transcendent – 0");
    expect((await rankOf(sql, { games: 40, ladder: 2799 })).label).toBe("Radiant I – 79");
  });

  it("ties share the better place: equal ladders are the same tier", async () => {
    const { sql } = await setup();
    // 99 above, then three at 3000: all three are 100th (Transcendent), the next below is 103rd.
    await ladders(sql, [...Array.from({ length: 99 }, (_, i) => 3200 - i), 3000, 3000, 3000, 2950]);
    expect(await topPlace(sql, 3000)).toBe(100);
    expect((await rankOf(sql, { games: 40, ladder: 3000 })).tier).toBe("Transcendent");
    expect(await topPlace(sql, 2950)).toBe(103);
    expect((await rankOf(sql, { games: 40, ladder: 2950 })).tier).toBe("Pearlescent");
  });

  it("the count is one query on the ladder's index, kept a minute per ladder, never asked below the floor", async () => {
    const { sql, db } = await setup();
    await ladders(sql, [3000, 2900, 2850]);
    const { spy, counts } = counting(sql);
    expect(await topPlace(spy, 2900, T0)).toBe(2);
    expect(counts()).toBe(1);
    // Kept: the same ladder within the minute asks nothing; another player at that ladder neither.
    await ladders(sql, [2950], 10);
    expect(await topPlace(spy, 2900, T0 + TOP_PLACE_MS - 1)).toBe(2);
    expect(counts()).toBe(1);
    // A minute on, counted again (the new ladder above it now counts).
    expect(await topPlace(spy, 2900, T0 + TOP_PLACE_MS)).toBe(3);
    expect(counts()).toBe(2);
    // Another ladder is its own count.
    expect(await topPlace(spy, 2850, T0 + TOP_PLACE_MS)).toBe(4);
    expect(counts()).toBe(3);
    // Below the floor, and in placements: no query.
    await rankOf(spy, { games: 40, ladder: 2799 });
    await rankOf(spy, { games: 2, ladder: null });
    await rankOf(spy, null);
    expect(counts()).toBe(3);
    // The plan: the ladder index, covering (its entries above the ladder), never a scan of the table.
    const plan = db.prepare("EXPLAIN QUERY PLAN SELECT COUNT(*) AS n FROM ranked_1v1 WHERE ladder > ?").all(2900) as { detail: string }[];
    expect(plan.map((r) => r.detail).join(" | ")).toMatch(/SEARCH ranked_1v1 USING COVERING INDEX ranked_1v1_ladder \(ladder>\?\)/);
  });

  it("the profile, the queue and a game's result show the top tier", async () => {
    const { sql, a, b } = await setup();
    await ladders(sql, [3500, 3400]);
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 2450, 60, 40, 20, 20, 0, 2805, ?)", a.id, T0);
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 2450, 60, 40, 20, 20, 0, 2790, ?)", b.id, T0);
    expect((await rankedSummary(sql, a.id)).rank.label).toBe("Transcendent – 5");
    expect((await duelEntrant(sql, a)).player.rank.label).toBe("Transcendent – 5");
    expect((await duelEntrant(sql, b)).player.rank.label).toBe("Radiant I – 70");
    // Bob beats Ann: he crosses the floor (a place counted with the game in), she may drop under it.
    const out = await recordDuel(sql, game(b.id, a.id, "1-0"));
    const bob = out!.w.change!;
    expect(bob.before.label).toBe("Radiant I – 70");
    const bobNow = (await rankedRecordOf(sql, b.id)).record.ladder!;
    expect(bobNow).toBeGreaterThanOrEqual(2800);
    expect(bob.after.label).toBe(`Transcendent – ${bobNow - 2800}`);
    expect(bob.after.emblem).toBe("transcendent");
    const ann = out!.b.change!;
    expect(ann.before.label).toBe("Transcendent – 5");
    const annNow = (await rankedRecordOf(sql, a.id)).record.ladder!;
    expect(ann.after.label).toBe((await rankOf(sql, { games: 41, ladder: annNow })).label);
  });
});

describe("recording a ranked game", () => {
  it("both players' records and the game kept; no coins of its own (since Nov 25 they come with its XP: PLAY_COINS)", async () => {
    const { sql, a, b } = await setup();
    const out = await recordDuel(sql, game(a.id, b.id, "1-0"));
    expect(out!.w.change!.after.label).toBe("Placement 1/5");
    expect(out!.b.change!.after.label).toBe("Placement 1/5");
    expect(out!.w.coins).toBe(0);
    expect(out!.b.coins).toBe(0);
    expect((await rankedRecordOf(sql, a.id)).record).toMatchObject({ games: 1, wins: 1, losses: 0, ladder: null });
    expect((await rankedRecordOf(sql, b.id)).record).toMatchObject({ games: 1, wins: 0, losses: 1 });
    expect((await rankedRecordOf(sql, a.id)).record.rating).toBeGreaterThan(1500);
    expect(await sql.first("SELECT coins FROM wallets WHERE user_id = ?", a.id)).toBeNull();
    expect(await sql.first("SELECT coins FROM wallets WHERE user_id = ?", b.id)).toBeNull();
    expect(await sql.first("SELECT 1 FROM ledger WHERE reason = 'ranked'")).toBeNull();
    const [kept] = await duelGamesOf(sql, a.id);
    expect(kept).toMatchObject({ white_id: a.id, black_id: b.id, control: "blitz", result: "1-0", reason: "resign", started_at: T0, ended_at: T0 + 6 * MIN });
    expect(kept!.moves.split(" ")).toHaveLength(60);
    expect(kept!.times.split(",")[0]).toBe("1500");
  });

  it("five placements, then a rank from the hidden rating; then rank points", async () => {
    const { sql, a, b } = await setup();
    for (let i = 0; i < 5; i++) await recordDuel(sql, game(a.id, b.id, "1-0", { endedAt: T0 + i * APART + 6 * MIN }));
    const { record } = await rankedRecordOf(sql, a.id);
    expect(record.games).toBe(5);
    expect(record.ladder).toBe(placeLadder(record.rating));
    expect(rankView(record).placement).toBeNull();
    const sixth = await recordDuel(sql, game(a.id, b.id, "0-1", { endedAt: T0 + 5 * APART + 6 * MIN }));
    expect(sixth!.w.change!.points).toBeLessThan(0);
    expect((await rankedRecordOf(sql, a.id)).record.ladder).toBe(record.ladder! + sixth!.w.change!.points!);
  });

  it("every new player's hidden rating starts at the same seed, whatever their account's rating from other modes (Dec 3)", async () => {
    const { sql, a, b } = await setup();
    await sql.run("UPDATE users SET rating = 2400 WHERE id = ?", a.id);
    expect((await rankedRecordOf(sql, a.id)).record.rating).toBe(RANKED_1V1.rating.start);
    expect((await rankedRecordOf(sql, b.id)).record.rating).toBe(RANKED_1V1.rating.start);
  });

  it("recorded once: the same game again changes nothing", async () => {
    const { sql, a, b } = await setup();
    const g = game(a.id, b.id, "1-0");
    await recordDuel(sql, g);
    // (Each player hears what the game did, from its row: the first answer was lost, say. A placement game: one of the five, no points.)
    const again = await recordDuel(sql, g);
    expect(again!.w).toEqual({ change: { before: rankView({ games: 0, ladder: null }), after: rankView({ games: 1, ladder: null }), points: null, placed: false }, coins: 0 });
    expect((await rankedRecordOf(sql, a.id)).record.games).toBe(1);
    expect(await sql.first("SELECT coins FROM wallets WHERE user_id = ?", a.id)).toBeNull();
  });

  it("a replayed recording (its answer lost: an eviction, a deploy) names the game's points from its row, so both result screens show the change (the outside review of Dec 3; ranked.md, \"loses nothing\")", async () => {
    const { sql, a, b } = await setup();
    // (A day and an hour apart: the same two accounts' games, each in a day of its own, past the pair's daily limit: RANKED_1V1.pair.)
    const day = (n: number) => T0 + n * (RANKED_1V1.pair.windowHours + 1) * 60 * MIN + 6 * MIN;
    for (let i = 0; i < RANKED_1V1.placements.games - 1; i++) await recordDuel(sql, game(a.id, b.id, i % 2 ? "0-1" : "1-0", { id: `p${i}`, endedAt: day(i) }));
    // The game that finishes the placements, then a ranked one: each replayed answers as the first answer did.
    const at = { placing: day(RANKED_1V1.placements.games - 1), ranked: day(RANKED_1V1.placements.games) };
    for (const [id, result] of [["placing", "1-0"], ["ranked", "0-1"]] as const) {
      const g = game(a.id, b.id, result, { id, endedAt: at[id] });
      const first = await recordDuel(sql, g);
      const again = await recordDuel(sql, g);
      expect(again).toEqual(first);
      if (id === "placing") expect(first!.w.change!.placed).toBe(true);
    }
    const ranked = (await recordDuel(sql, game(a.id, b.id, "0-1", { id: "ranked", endedAt: at.ranked })))!;
    expect(ranked.w.change!.points).toBeLessThan(0);
    expect(ranked.b.change!.points).toBeGreaterThan(0);
    // A game of theirs since: their rank as it stands, no points named.
    await recordDuel(sql, game(a.id, b.id, "1-0", { id: "later", endedAt: day(RANKED_1V1.placements.games + 1) }));
    const late = (await recordDuel(sql, game(a.id, b.id, "0-1", { id: "ranked", endedAt: at.ranked })))!;
    expect(late.w.change!.points).toBeNull();
    expect(late.w.change!.before).toEqual(late.w.change!.after);
  });

  it("another game of the same player recorded in between: read again and retried, both counted", async () => {
    const { sql, a, b } = await setup();
    const c = (await createGuest(sql, T0, "Cy")).user;
    // A game of Ann's against Cy lands between this recording's read and its write.
    let raced = false;
    const racing: Sql = {
      ...sql,
      async batch(statements) {
        if (!raced && statements.some((s) => s.sql.includes("INSERT OR IGNORE INTO ranked_1v1_games") && s.params[0] === "first")) {
          raced = true;
          await recordDuel(sql, game(a.id, c.id, "1-0"));
        }
        return sql.batch(statements);
      },
    };
    const out = await recordDuel(racing, game(a.id, b.id, "1-0", { id: "first" }));
    expect(raced).toBe(true);
    expect(out!.w.change!.after.label).toBe("Placement 2/5");
    expect((await rankedRecordOf(sql, a.id)).record).toMatchObject({ games: 2, wins: 2 });
    expect((await duelGamesOf(sql, a.id)).map((g) => g.id).sort()).toEqual(["first", expect.stringMatching(/^G/)].sort());
  });

  it("an aborted game records nothing", async () => {
    const { sql, a, b } = await setup();
    expect(await recordDuel(sql, game(a.id, b.id, "aborted"))).toBeNull();
    expect(await duelGamesOf(sql, a.id)).toEqual([]);
    expect((await rankedRecordOf(sql, a.id)).stored).toBe(false);
  });

  it("a player in review plays like anyone (Dec 3, the ranked audit's issue 1): both ranks move, and a cleared player keeps the games", async () => {
    const { sql, a, b } = await setup();
    await settledAt(sql, a.id, 1500);
    await settledAt(sql, b.id, 1500);
    await setCase(sql, a.id, "review", "reports", "test", T0);
    const out = await recordDuel(sql, game(a.id, b.id, "0-1"));
    expect(out!.w.change!.points).toBeLessThan(0);
    expect(out!.b.change!.points).toBeGreaterThan(0);
    expect((await rankedRecordOf(sql, a.id)).record).toMatchObject({ games: 41, ladder: 1500 + out!.w.change!.points! });
    expect((await rankedRecordOf(sql, b.id)).record).toMatchObject({ games: 41, ladder: 1500 + out!.b.change!.points! });
    await setCase(sql, a.id, "cleared", "admin:test", "test", T0 + MIN);
    expect((await rankedRecordOf(sql, a.id)).record.games).toBe(41);
  });

  it("ranked's own daily coin count (coin_day, coin_games, until Nov 25) is no longer moved: a row keeps what it had", async () => {
    const { sql, a, b } = await setup();
    await recordDuel(sql, game(a.id, b.id, "1-0"));
    await sql.run("UPDATE ranked_1v1 SET coin_day = 5, coin_games = 3 WHERE user_id = ?", a.id);
    await recordDuel(sql, game(a.id, b.id, "0-1", { startedAt: T0 + 10 * MIN, endedAt: T0 + 16 * MIN }));
    expect(await sql.first("SELECT games, coin_day, coin_games FROM ranked_1v1 WHERE user_id = ?", a.id)).toEqual({ games: 2, coin_day: 5, coin_games: 3 });
    expect(await sql.first("SELECT coin_day, coin_games FROM ranked_1v1 WHERE user_id = ?", b.id)).toEqual({ coin_day: null, coin_games: 0 });
  });

  it("an account deleted during the game: nothing for it; the game kept under 'deleted'", async () => {
    const { sql, a, b } = await setup();
    await deleteAccount(sql, a, T0);
    await recordDuel(sql, game(a.id, b.id, "0-1"));
    expect((await rankedRecordOf(sql, a.id)).stored).toBe(false);
    expect(await sql.first("SELECT coins FROM wallets WHERE user_id = ?", a.id)).toBeNull();
    expect((await duelGamesOf(sql, b.id))[0]!.white_id).toBe(DELETED_ID);
  });
});

/** A settled player straight onto the ladder (40 games, a hidden rating at that ladder's). */
async function settledAt(sql: Sql, id: string, ladder: number, extra = "") {
  await sql.run(`INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at${extra ? ", peak" : ""}) VALUES (?, ?, 60, 40, 20, 20, 0, ?, ?${extra ? ", ?" : ""})`, id, 800 + (ladder * 1600) / 2800, ladder, T0, ...(extra ? [Number(extra)] : []));
}

describe("the public profile's numbers (Oct 28, 2026): peak, streak, each game's points, the recent games", () => {
  it("the peak: the highest ladder reached, only ever up; null until placed", async () => {
    const { sql, a, b } = await setup();
    await settledAt(sql, a.id, 1270);
    await settledAt(sql, b.id, 1270);
    expect((await rankedSummary(sql, a.id)).peak!.label).toBe("Paragon V – 70");
    await recordDuel(sql, game(a.id, b.id, "1-0"));
    const up = (await rankedRecordOf(sql, a.id)).record.ladder!;
    expect(up).toBeGreaterThan(1270);
    expect((await sql.first<{ peak: number }>("SELECT peak FROM ranked_1v1 WHERE user_id = ?", a.id))!.peak).toBe(up);
    expect((await rankedSummary(sql, a.id)).peak!.label).toBe(rankView({ games: 41, ladder: up }).label);
    // A loss: the ladder down, the peak where it was; Bo's peak (he lost first) stays at his start.
    await recordDuel(sql, game(a.id, b.id, "0-1"));
    expect((await rankedRecordOf(sql, a.id)).record.ladder!).toBeLessThan(up);
    expect((await sql.first<{ peak: number }>("SELECT peak FROM ranked_1v1 WHERE user_id = ?", a.id))!.peak).toBe(up);
    expect((await sql.first<{ peak: number }>("SELECT peak FROM ranked_1v1 WHERE user_id = ?", b.id))!.peak).toBe(Math.max(1270, (await rankedRecordOf(sql, b.id)).record.ladder!));
    // In placements: none (the fifth game places the peak at the ladder).
    const c = (await createGuest(sql, T0, "Cy")).user;
    await recordDuel(sql, game(c.id, b.id, "1-0"));
    expect((await rankedSummary(sql, c.id)).peak).toBeNull();
    for (let i = 1; i < 5; i++) await recordDuel(sql, game(c.id, b.id, "1-0", { endedAt: T0 + i * APART }));
    const placed = (await rankedRecordOf(sql, c.id)).record.ladder!;
    expect((await rankedSummary(sql, c.id)).peak!.ladder).toBe(placed);
  });

  it("the streak: one more for each win, back to 0 on a loss or a draw (placements count)", async () => {
    const { sql, a, b } = await setup();
    const streak = async () => (await rankedSummary(sql, a.id)).streak;
    for (const [i, [r, want]] of ([["1-0", 1], ["1-0", 2], ["1-0", 3], ["1/2-1/2", 0], ["1-0", 1], ["0-1", 0], ["1-0", 1]] as const).entries()) {
      await recordDuel(sql, game(a.id, b.id, r, { endedAt: T0 + i * APART }));
      expect(await streak(), r).toBe(want);
    }
    expect((await rankedSummary(sql, b.id)).streak).toBe(0);
  });

  it("each game keeps the points it moved for each side: null in placements", async () => {
    const { sql, a, b } = await setup();
    await recordDuel(sql, game(a.id, b.id, "1-0", { id: "placing" }));
    expect(await sql.first("SELECT white_points, black_points FROM ranked_1v1_games WHERE id = 'placing'")).toEqual({ white_points: null, black_points: null });
    await sql.run("DELETE FROM ranked_1v1");
    await settledAt(sql, a.id, 1500);
    await settledAt(sql, b.id, 1500);
    const out = await recordDuel(sql, game(a.id, b.id, "0-1", { id: "ranked" }));
    const row = await sql.first<{ white_points: number; black_points: number }>("SELECT white_points, black_points FROM ranked_1v1_games WHERE id = 'ranked'");
    expect(row).toEqual({ white_points: out!.w.change!.points, black_points: out!.b.change!.points });
    expect(row!.white_points).toBeLessThan(0);
    expect(row!.black_points).toBeGreaterThan(0);
  });

  it("the recent games: the last 5, newest first, from this player's side (the opponent by id, name and look; never the hidden rating)", async () => {
    const { sql, a, b } = await setup();
    const c = (await createGuest(sql, T0, "Cy")).user;
    await settledAt(sql, a.id, 1500);
    await settledAt(sql, b.id, 1500);
    await settledAt(sql, c.id, 1500);
    // Bob wears a crate item (its look as his locker has it); Cy nothing.
    await stockCrates(sql, b.id, "winter-1", 1);
    const opened = await openCrate(sql, b.id, "winter-1", {}, T0);
    if (!opened.ok) throw new Error(opened.message);
    const slot = itemDef(opened.item.def)!.slot;
    expect((await equipLocker(sql, b.id, slot, opened.item.id)).ok).toBe(true);
    const plays: [string, string, FinishedDuel["result"]][] = [
      [a.id, b.id, "1-0"],
      [c.id, a.id, "1-0"],
      [a.id, c.id, "1/2-1/2"],
      [b.id, a.id, "0-1"],
      [a.id, b.id, "0-1"],
      [a.id, c.id, "1-0"],
    ];
    const outs: Awaited<ReturnType<typeof recordDuel>>[] = [];
    for (const [i, [w, k, r]] of plays.entries()) outs.push(await recordDuel(sql, game(w, k, r, { id: `r${i}`, endedAt: T0 + (i + 1) * MIN })));
    const s = await rankedSummary(sql, a.id);
    expect(s.recent).toHaveLength(5);
    expect(s.recent.map((g) => g.at)).toEqual([6, 5, 4, 3, 2].map((i) => T0 + i * MIN));
    expect(s.recent.map((g) => [g.opponent.name, g.result])).toEqual([["Cy", "win"], ["Bob", "loss"], ["Bob", "win"], ["Cy", "draw"], ["Cy", "loss"]]);
    expect(s.recent[0]!.opponent.id).toBe(c.id);
    expect(s.recent[0]!.opponent.look).toEqual({});
    // Ann's own points in each (white or black): the game's outcome for her.
    const mine = (i: number) => (plays[i]![0] === a.id ? outs[i]!.w : outs[i]!.b).change!.points;
    expect(s.recent.map((g) => g.points)).toEqual([5, 4, 3, 2, 1].map(mine));
    expect(s.recent[1]!.opponent.look).toEqual((await lockerState(sql, b.id)).look);
    expect(Object.keys(s.recent[1]!.opponent.look ?? {})).toEqual([slot]);
    expect(JSON.stringify(s)).not.toMatch(/"rating"|"rd"/);
    // A deleted opponent: the shared "deleted" account, by that name, with no look.
    await deleteAccount(sql, c, T0 + 10 * MIN);
    const after = await rankedSummary(sql, a.id);
    expect(after.recent[0]!.opponent).toEqual({ id: "deleted", name: "Deleted account", look: null });
  });

  it("the shape the public profile builds on: RankedSummary's fields, exactly", async () => {
    const { sql, a, b } = await setup();
    await settledAt(sql, a.id, 1500);
    await settledAt(sql, b.id, 1500);
    await recordDuel(sql, game(a.id, b.id, "1-0"));
    const s = await rankedSummary(sql, a.id);
    expect(Object.keys(s).sort()).toEqual(["draws", "games", "losses", "peak", "rank", "recent", "streak", "wins"]);
    // (The game's id and whether its moves are kept, for its Download PGN, Dec 13.)
    expect(Object.keys(s.recent[0]!).sort()).toEqual(["at", "game", "opponent", "pgn", "points", "result"]);
    expect(s.recent[0]!.pgn).toBe(true);
    expect(Object.keys(s.recent[0]!.opponent).sort()).toEqual(["id", "look", "name"]);
  });

  it("a game's PGN (Eric, Dec 13: the match history's Download PGN): only for its two players, only while its moves are kept", async () => {
    const { sql, a, b } = await setup();
    const c = (await createGuest(sql, T0, "Cy")).user;
    await recordDuel(sql, game(a.id, b.id, "0-1", { id: "PGN1", reason: "checkmate", moves: ["f2f3", "e7e5", "g2g4", "d8h4"], times: [900, 900, 900, 900] }));
    const mine = await duelPgnOf(sql, a.id, "PGN1");
    expect(mine!.text).toContain('[White "Ann"]\n[Black "Bob"]\n[Result "0-1"]\n[TimeControl "180+2"]\n[Termination "Normal"]');
    expect(mine!.text).toContain("1. f3 e5 2. g4 Qh4# 0-1");
    expect(mine!.name).toMatch(/^hunchess-ann-vs-bob-\d{4}-\d\d-\d\d\.pgn$/);
    expect((await duelPgnOf(sql, b.id, "PGN1"))!.text).toBe(mine!.text);
    // (Someone else's game, or one that doesn't exist: the same nothing.)
    expect(await duelPgnOf(sql, c.id, "PGN1")).toBeNull();
    expect(await duelPgnOf(sql, a.id, "NOPE")).toBeNull();
    // (Its moves slimmed after RANKED_1V1.gamesKeepDays: nothing, and the summary says so.)
    expect((await rankedSummary(sql, a.id)).recent[0]).toMatchObject({ game: "PGN1", pgn: true });
    await purgeDuelGames(sql, T0 + 6 * MIN + RANKED_1V1.gamesKeepDays * 86_400_000 + 1);
    expect(await duelPgnOf(sql, a.id, "PGN1")).toBeNull();
    expect((await rankedSummary(sql, a.id)).recent[0]).toMatchObject({ game: "PGN1", pgn: false });
  });
});

describe("the tables", () => {
  it("tables made before Oct 28 get the peak (at each ladder then), the streak (0) and each game's points (null)", async () => {
    const { sql } = memoryDb();
    await sql.run(
      "CREATE TABLE ranked_1v1 (user_id TEXT PRIMARY KEY, rating REAL NOT NULL, rd REAL NOT NULL, games INTEGER NOT NULL, wins INTEGER NOT NULL, losses INTEGER NOT NULL, draws INTEGER NOT NULL, ladder INTEGER, last_game TEXT, last_at INTEGER, coin_day INTEGER, coin_games INTEGER NOT NULL DEFAULT 0)",
    );
    await sql.run("INSERT INTO ranked_1v1 VALUES ('placed', 1700, 80, 30, 18, 12, 0, 1650, 'g', 0, NULL, 0)");
    await sql.run("INSERT INTO ranked_1v1 VALUES ('placing', 1500, 300, 2, 1, 1, 0, NULL, 'g', 0, NULL, 0)");
    await sql.run(
      "CREATE TABLE ranked_1v1_games (id TEXT PRIMARY KEY, white_id TEXT NOT NULL, black_id TEXT NOT NULL, control TEXT NOT NULL, result TEXT NOT NULL, reason TEXT NOT NULL, moves TEXT NOT NULL, times TEXT NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER NOT NULL, checked TEXT, nonce TEXT NOT NULL)",
    );
    await sql.run("INSERT INTO ranked_1v1_games VALUES ('old', 'placed', 'placing', 'blitz', '1-0', 'resign', '', '', 0, 1, NULL, 'n')");
    await ensureSchema(sql);
    expect(await sql.all("SELECT user_id, ladder, peak, streak FROM ranked_1v1 ORDER BY user_id")).toEqual([
      { user_id: "placed", ladder: 1650, peak: 1650, streak: 0 },
      { user_id: "placing", ladder: null, peak: null, streak: 0 },
    ]);
    expect(await sql.first("SELECT white_points, black_points FROM ranked_1v1_games WHERE id = 'old'")).toEqual({ white_points: null, black_points: null });
    // Nothing that was there changed meaning: the rank as before.
    expect((await rankedSummary(sql, "placed")).rank.label).toBe(rankView({ games: 30, ladder: 1650 }).label);
    expect((await rankedSummary(sql, "placed")).recent[0]).toMatchObject({ result: "win", points: null });
  });

  it("a ranked_1v1 table made before the daily cap (a test server's) gets its columns", async () => {
    const { sql } = memoryDb();
    await sql.run("CREATE TABLE ranked_1v1 (user_id TEXT PRIMARY KEY, rating REAL NOT NULL, rd REAL NOT NULL, games INTEGER NOT NULL, wins INTEGER NOT NULL, losses INTEGER NOT NULL, draws INTEGER NOT NULL, ladder INTEGER, last_game TEXT, last_at INTEGER)");
    await sql.run("INSERT INTO ranked_1v1 VALUES ('u', 1500, 350, 1, 1, 0, 0, NULL, 'g', 0)");
    await ensureSchema(sql);
    expect(await sql.first("SELECT coin_day, coin_games FROM ranked_1v1 WHERE user_id = 'u'")).toEqual({ coin_day: null, coin_games: 0 });
  });
});

describe("keeping, the profile and the account", () => {
  it("games are slimmed after RANKED_1V1.gamesKeepDays (their moves go; who, when, the result and the points stay: Rank Protection's any age), unless a player in them has a case open or an appeal of a ban waiting", async () => {
    const { sql, a, b } = await setup();
    const c = (await createGuest(sql, T0, "Cy")).user;
    const d = (await createGuest(sql, T0, "Di")).user;
    const e = (await createGuest(sql, T0, "Ed")).user;
    const f = (await createGuest(sql, T0, "Fay")).user;
    await recordDuel(sql, game(a.id, b.id, "1-0", { id: "old" }));
    await recordDuel(sql, game(c.id, b.id, "1-0", { id: "review" }));
    await recordDuel(sql, game(d.id, b.id, "1-0", { id: "watch" }));
    await recordDuel(sql, game(e.id, b.id, "1-0", { id: "banned" }));
    await recordDuel(sql, game(f.id, b.id, "1-0", { id: "appeal" }));
    await setCase(sql, c.id, "review", "reports", "test", T0);
    await setCase(sql, d.id, "watch", "reports", "test", T0);
    await setCase(sql, e.id, "banned", "admin:x", "test", T0);
    await setCase(sql, f.id, "banned", "admin:x", "test", T0);
    expect(await appeal(sql, f.id, "I didn't use an engine, honestly.", T0)).toEqual({ ok: true });
    const later = T0 + 6 * MIN + RANKED_1V1.gamesKeepDays * 86_400_000 + 1;
    const full = async () => (await duelGamesOf(sql, b.id)).filter((g) => g.moves !== "").map((g) => g.id).sort();
    const before = await sql.all("SELECT id, white_id, black_id, result, ended_at, white_points, black_points, pre FROM ranked_1v1_games ORDER BY id");
    await purgeDuelGames(sql, later - 2);
    expect(await full()).toHaveLength(5);
    await purgeDuelGames(sql, later);
    // A banned player with no appeal waiting: their games are slimmed like anyone's.
    expect(await full()).toEqual(["appeal", "review", "watch"]);
    expect(await duelGamesOf(sql, b.id)).toHaveLength(5);
    expect(await sql.all("SELECT id, white_id, black_id, result, ended_at, white_points, black_points, pre FROM ranked_1v1_games ORDER BY id")).toEqual(before);
    expect(await sql.first("SELECT moves, times, away, checked, judged, server_wait, human_wait, fair_at IS NOT NULL AS settled FROM ranked_1v1_games WHERE id = 'old'")).toEqual({
      moves: "",
      times: "",
      away: null,
      checked: null,
      judged: null,
      server_wait: 0,
      human_wait: 0,
      settled: 1,
    });
    // (Each run reads only the games not slimmed yet.)
    const plan = (await sql.all<{ detail: string }>("EXPLAIN QUERY PLAN UPDATE ranked_1v1_games SET moves = '' WHERE moves != '' AND ended_at < 1")).map((r) => r.detail).join(" | ");
    expect(plan).toMatch(/ranked_1v1_games_full/);
  });

  it("a deleted account's side of its games keeps nothing of its own once slim: its rank points and its part of `pre` go as a game is slimmed, and at once in one already slim; the opponent's side stays (the delta review of #1143, 1)", async () => {
    const { sql, a, b } = await setup();
    const c = (await createGuest(sql, T0, "Cy")).user;
    // (All three placed, so each game stores both sides' rank points.)
    for (const u of [a, b, c]) await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1600, 60, 40, 20, 20, 0, 1000, ?)", u.id, T0);
    const DAY = 86_400_000;
    const keep = RANKED_1V1.gamesKeepDays * DAY;
    // Ann's old game with Bob (slim before she deletes), her recent one with Cy (still whole), and Bob's with Cy (nobody deleted).
    await recordDuel(sql, game(a.id, b.id, "1-0", { id: "old", endedAt: T0 + 6 * MIN }));
    await purgeDuelGames(sql, T0 + 6 * MIN + keep + 1);
    await recordDuel(sql, game(c.id, a.id, "1-0", { id: "recent", endedAt: T0 + keep + 10 * MIN }));
    await recordDuel(sql, game(b.id, c.id, "0-1", { id: "others", endedAt: T0 + keep + 20 * MIN }));
    const row = (id: string) =>
      sql.first<{ white_id: string; black_id: string; white_points: number | null; black_points: number | null; pre: string | null; moves: string }>(
        "SELECT white_id, black_id, white_points, black_points, pre, moves FROM ranked_1v1_games WHERE id = ?",
        id,
      );
    const side = async (id: string) => {
      const r = (await row(id))!;
      return { ...r, pre: r.pre === null ? null : (JSON.parse(r.pre) as Record<string, unknown>) };
    };
    const before = { old: await side("old"), recent: await side("recent"), others: await side("others") };
    expect(before.old).toMatchObject({ moves: "", white_points: expect.any(Number), black_points: expect.any(Number) });
    expect(Object.keys(before.old.pre!).sort()).toEqual(["b", "w"]);
    await deleteAccount(sql, a, T0 + keep + 30 * MIN);
    // Already slim: her side (White) is cleared at once; Bob's stays as it was.
    expect(await side("old")).toEqual({ ...before.old, white_id: DELETED_ID, white_points: null, pre: { b: before.old.pre!.b } });
    // Still whole (fair play may still check Cy against it): only the name goes for now.
    expect(await side("recent")).toEqual({ ...before.recent, black_id: DELETED_ID });
    // Slimmed: her side (Black) goes with the moves; Cy's stays. A game without her is slimmed as ever.
    await purgeDuelGames(sql, T0 + 2 * keep + 30 * MIN);
    expect(await side("recent")).toEqual({ ...before.recent, black_id: DELETED_ID, moves: "", black_points: null, pre: { w: before.recent.pre!.w } });
    expect(await side("others")).toEqual({ ...before.others, moves: "" });
    // Bob and Cy still see each game, with their own points.
    expect((await profile(sql, b)).ranked1v1!.recent.map((g) => [g.opponent.id, g.points])).toEqual([
      [c.id, before.others.white_points],
      [DELETED_ID, before.old.black_points],
    ]);
    expect((await profile(sql, c)).ranked1v1!.recent.map((g) => g.points)).toEqual([before.others.black_points, before.recent.white_points]);
  });

  it("the profile (yours and anyone's) shows the rank and the record; a banned player's shows none", async () => {
    const { sql, a, b } = await setup();
    expect((await profile(sql, a)).ranked1v1).toEqual({ rank: rankView(null), games: 0, wins: 0, losses: 0, draws: 0, peak: null, streak: 0, recent: [] });
    await recordDuel(sql, game(a.id, b.id, "1/2-1/2"));
    expect((await profile(sql, a)).ranked1v1).toMatchObject({ games: 1, draws: 1, rank: { label: "Placement 1/5" } });
    expect((await publicProfile(sql, b.id, T0))!.ranked1v1).toMatchObject({ games: 1, draws: 1 });
    await setCase(sql, b.id, "banned", "admin:x", "test", T0);
    expect((await publicProfile(sql, b.id, T0))!.ranked1v1).toBeNull();
  });

  it("the queue's read of a player: their account's name, their look, their rank and hidden rating (with its deviation), and their rated games (Rank Protection's new accounts)", async () => {
    const { sql, a } = await setup();
    const e = await duelEntrant(sql, a);
    expect(e).toEqual({ player: { uid: a.id, name: "Ann", look: {}, rank: rankView(null) }, rating: 1500, rd: RANKED_1V1.rating.startRd, games: 0, colors: [] });
  });

  it("the queue's read of a player's colors (Nov 25): their last ranked games, newest first, only their own; a failed read is none", async () => {
    const { sql, a, b } = await setup();
    const c = (await createGuest(sql, T0, "Cy")).user;
    // Twelve games, Ann White in every third; then one between Bob and Cy, the newest.
    for (let i = 0; i < 12; i++) {
      const [w, bl] = i % 3 === 0 ? [a.id, b.id] : [b.id, a.id];
      await recordDuel(sql, game(w, bl, "1/2-1/2", { endedAt: T0 + (i + 1) * MIN }));
    }
    await recordDuel(sql, game(b.id, c.id, "1-0", { endedAt: T0 + 20 * MIN }));
    // The last 10 of them (Bob's: Cy's game and 9), newest first: Ann had White in every third.
    expect((await recentColors(sql, a.id)).join("")).toBe("bbwbbwbbwb");
    expect((await recentColors(sql, b.id)).join("")).toBe("wwwbwwbwwb");
    expect(await recentColors(sql, c.id)).toEqual(["b"]);
    expect((await duelEntrant(sql, c)).colors).toEqual(["b"]);
    const broken: Sql = { ...sql, all: async (q, ...p) => (q.includes("ranked_1v1_games") ? Promise.reject(new Error("D1 down")) : sql.all(q, ...p)) };
    expect((await duelEntrant(broken, a)).colors).toEqual([]);
  });

  it("the download has the rank and the games (the opponent by name, not fair play's check); deleting leaves the opponent's games", async () => {
    const { sql, a, b } = await setup();
    await recordDuel(sql, game(a.id, b.id, "1-0"));
    await sql.run("UPDATE ranked_1v1_games SET checked = '{}'");
    const data = (await accountDownload(sql, a, T0)) as { ranked1v1: { rank: { games: number }; games: Record<string, unknown>[] } };
    expect(data.ranked1v1.rank.games).toBe(1);
    expect(data.ranked1v1.games[0]).toMatchObject({ color: "white", opponent: "Bob", result: "1-0", control: "blitz" });
    expect(Object.keys(data.ranked1v1.games[0]!)).not.toContain("checked");
    await deleteAccount(sql, a, T0);
    expect((await rankedRecordOf(sql, a.id)).stored).toBe(false);
    expect((await duelGamesOf(sql, b.id))[0]).toMatchObject({ white_id: DELETED_ID, black_id: b.id });
    expect(await duelGamesOf(sql, a.id)).toEqual([]);
  });

  it("a guest signing in: its rank moves to an account without one, and its games with it", async () => {
    const { sql, a, b } = await setup();
    await recordDuel(sql, game(a.id, b.id, "1-0"));
    const owner = await signInWithIdentity(sql, null, "email", "owner@example.com", {}, T0);
    await signInWithIdentity(sql, a, "email", "owner@example.com", {}, T0);
    expect((await rankedRecordOf(sql, owner.id)).record).toMatchObject({ games: 1, wins: 1 });
    expect((await rankedRecordOf(sql, a.id)).stored).toBe(false);
    expect((await duelGamesOf(sql, owner.id))[0]!.white_id).toBe(owner.id);
    // An account with a rank of its own keeps it.
    const guest = (await createGuest(sql, T0, "Dee")).user;
    await recordDuel(sql, game(guest.id, b.id, "0-1"));
    await signInWithIdentity(sql, guest, "email", "owner@example.com", {}, T0);
    expect((await rankedRecordOf(sql, owner.id)).record).toMatchObject({ games: 1, wins: 1 });
    expect(await sql.first("SELECT user_id FROM ranked_1v1 WHERE user_id = ?", guest.id)).toBeNull();
  });
});

describe("leaving early (ranked's leave rules, L1, Nov 9)", () => {
  /** A player on the ladder (placements done) at this ladder. */
  const onLadder = (sql: Sql, uid: string, ladder: number, games = 20) =>
    sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 80, ?, 10, 10, 0, ?, ?)", uid, games, ladder, T0 - 60 * MIN);
  const ladderOf = async (sql: Sql, uid: string) => (await sql.first<{ ladder: number | null }>("SELECT ladder FROM ranked_1v1 WHERE user_id = ?", uid))?.ladder ?? null;
  /** What the same loss costs White with nobody leaving (both at 400, as the tests below set them): the leave's fee goes on top. */
  async function plainLoss(): Promise<number> {
    const { sql, a, b } = await setup();
    await onLadder(sql, a.id, 400);
    await onLadder(sql, b.id, 400);
    return (await recordDuel(sql, game(a.id, b.id, "0-1")))!.w.change!.points!;
  }
  /** A game called off before it started, `who` having dodged it. */
  const dodged = (w: string, b: string, who: "w" | "b", patch: Partial<FinishedDuel> = {}) =>
    game(w, b, "aborted", { reason: "abort", moves: [], times: [], startedAt: T0, endedAt: T0, conduct: { [who]: "dodge" }, ...patch });

  it("a dodge: −5 RP and a mark, no hidden-rating change, and nothing for the other player", async () => {
    const { sql, a, b } = await setup();
    await onLadder(sql, a.id, 400);
    await onLadder(sql, b.id, 400);
    const before = (await rankedRecordOf(sql, a.id)).record;
    const out = await recordDuel(sql, dodged(a.id, b.id, "w"));
    expect(out).toEqual({ w: { change: null, coins: 0, conduct: { kind: "dodge", rp: 5 } }, b: { change: null, coins: 0 } });
    expect(await ladderOf(sql, a.id)).toBe(395);
    expect(await ladderOf(sql, b.id)).toBe(400);
    const after = (await rankedRecordOf(sql, a.id)).record;
    expect({ ...after, ladder: 400 }).toEqual(before);
    expect(await marksOf(sql, a.id)).toEqual([{ kind: "dodge", at: T0, games: 20, rp: 5 }]);
    expect(await marksOf(sql, b.id)).toEqual([]);
    // No game row for a game that never happened.
    expect(await duelGamesOf(sql, a.id)).toEqual([]);
  });

  it("charged once: a retry, and two recordings of the same game at once (two tabs, a retry racing the first try)", async () => {
    const { sql, a, b } = await setup();
    await onLadder(sql, a.id, 400);
    const g = dodged(a.id, b.id, "w");
    const [one, two] = await Promise.all([recordDuel(sql, g), recordDuel(sql, g)]);
    expect(one!.w.conduct).toEqual({ kind: "dodge", rp: 5 });
    expect(two!.w.conduct).toEqual({ kind: "dodge", rp: 5 });
    const again = await recordDuel(sql, g);
    expect(again!.w.conduct).toEqual({ kind: "dodge", rp: 5 });
    expect(await ladderOf(sql, a.id)).toBe(395);
    expect(await marksOf(sql, a.id)).toHaveLength(1);
  });

  it("dodge levels: −10 from the second, with a lockout that grows; the level drops every 12 hours", async () => {
    const { sql, a, b } = await setup();
    await onLadder(sql, a.id, 400);
    await recordDuel(sql, dodged(a.id, b.id, "w", { endedAt: T0 }));
    expect((await rankedLeaves(sql, a.id, T0 + 1000)).lockedUntil).toBeNull();
    const second = await recordDuel(sql, dodged(a.id, b.id, "w", { endedAt: T0 + MIN }));
    expect(second!.w.conduct).toEqual({ kind: "dodge", rp: 10 });
    expect(await ladderOf(sql, a.id)).toBe(385);
    expect(await rankedLeaves(sql, a.id, T0 + 2 * MIN)).toMatchObject({ level: 2, lock: "dodge", lockedUntil: T0 + MIN + 5 * MIN, nextDodge: { rp: 10, lockoutMin: 30 } });
    await recordDuel(sql, dodged(a.id, b.id, "w", { endedAt: T0 + 7 * MIN }));
    expect((await rankedLeaves(sql, a.id, T0 + 8 * MIN)).lockedUntil).toBe(T0 + 7 * MIN + 30 * MIN);
    // A day later: level 3 − 2 = 1, so the next dodge is level 2 (−10, 5 minutes).
    const day = T0 + 7 * MIN + 24 * 3_600_000;
    expect(await rankedLeaves(sql, a.id, day)).toMatchObject({ level: 1, lockedUntil: null, nextDodge: { rp: 10, lockoutMin: 5 } });
  });

  it("in placements there are no rank points to take: the mark only (and what a dodge would cost says 0)", async () => {
    const { sql, a, b } = await setup();
    const out = await recordDuel(sql, dodged(a.id, b.id, "w"));
    expect(out!.w.conduct).toEqual({ kind: "dodge", rp: 0 });
    expect(await sql.first("SELECT user_id FROM ranked_1v1 WHERE user_id = ?", a.id)).toBeNull();
    expect(await marksOf(sql, a.id)).toEqual([{ kind: "dodge", at: T0, games: 0, rp: 0 }]);
    expect((await rankedLeaves(sql, a.id, T0)).nextDodge.rp).toBe(0);
  });

  it("a player in review pays a dodge like anyone (Dec 3: no hold)", async () => {
    const { sql, a, b } = await setup();
    await onLadder(sql, a.id, 400);
    await setCase(sql, a.id, "review", "reports", "test", T0 - MIN);
    const out = await recordDuel(sql, dodged(a.id, b.id, "w"));
    expect(out!.w.conduct).toEqual({ kind: "dodge", rp: LEAVES.dodgeRp[0] });
    expect(await ladderOf(sql, a.id)).toBe(400 - LEAVES.dodgeRp[0]!);
  });

  it("the kill switch (penalties off): nothing recorded or charged, for a dodge or a leave", async () => {
    const { sql, a, b } = await setup();
    await onLadder(sql, a.id, 400);
    await onLadder(sql, b.id, 400);
    expect(await recordDuel(sql, dodged(a.id, b.id, "w"), T0, { penalties: false })).toBeNull();
    const out = await recordDuel(sql, game(a.id, b.id, "0-1", { conduct: { w: "leave" } }), T0 + 6 * MIN, { penalties: false });
    expect(out!.w.conduct).toBeUndefined();
    expect(out!.w.change!.points).toBe(await plainLoss());
    expect(await marksOf(sql, a.id)).toEqual([]);
  });

  it("a leave: the full loss, then 10 RP more and a mark, once (the game's row has the points)", async () => {
    const { sql, a, b } = await setup();
    await onLadder(sql, a.id, 400);
    await onLadder(sql, b.id, 400);
    const g = game(a.id, b.id, "0-1", { reason: "resign", moves: ["e2e4", "e7e5"], conduct: { w: "leave" } });
    const out = await recordDuel(sql, g);
    // The loss as it would be anyway, then 10 more for leaving.
    const loss = await plainLoss();
    expect(out!.w).toMatchObject({ change: { points: loss - 10 }, conduct: { kind: "leave", rp: 10 } });
    expect(out!.b.conduct).toBeUndefined();
    expect(await ladderOf(sql, a.id)).toBe(400 + loss - 10);
    expect(await sql.first("SELECT white_points, black_points FROM ranked_1v1_games WHERE id = ?", g.id)).toEqual({ white_points: loss - 10, black_points: out!.b.change!.points });
    expect(await marksOf(sql, a.id)).toEqual([{ kind: "leave", at: g.endedAt, games: 21, rp: 10 }]);
    const again = await recordDuel(sql, g);
    expect(again!.w.conduct).toEqual({ kind: "leave", rp: 10 });
    expect(await ladderOf(sql, a.id)).toBe(400 + loss - 10);
    expect(await marksOf(sql, a.id)).toHaveLength(1);
  });

  it("the last 20: 3 leaves bring the delayed queue, clean games clear it; home's note after a dodge until a game is played", async () => {
    const { sql, a, b } = await setup();
    await onLadder(sql, a.id, 400);
    await onLadder(sql, b.id, 400);
    // (Games 9 hours apart: never more than RANKED_1V1.pair.gamesPerDay a day between the two, so every one is rated.)
    const GAP = 9 * 60 * MIN;
    let t = T0;
    for (let i = 0; i < 3; i++) {
      t += GAP;
      await recordDuel(sql, game(a.id, b.id, "0-1", { reason: "resign", moves: ["e2e4", "e7e5"], startedAt: t - MIN, endedAt: t, conduct: { w: "leave" } }));
    }
    expect(await rankedLeaves(sql, a.id, t)).toMatchObject({ marks: 3, delaySec: LEAVES.delayed[0]!.waitSec, lockedUntil: null, dodged: null });
    for (let i = 0; i < 18; i++) {
      t += GAP;
      await recordDuel(sql, game(a.id, b.id, "1/2-1/2", { startedAt: t - 6 * MIN, endedAt: t }));
    }
    expect(await rankedLeaves(sql, a.id, t)).toMatchObject({ marks: 2, delaySec: 0 });
    // A dodge: home's note, for LEAVES.noteMinutes or until the next game.
    t += MIN;
    await recordDuel(sql, dodged(a.id, b.id, "w", { endedAt: t }));
    expect((await rankedLeaves(sql, a.id, t + MIN)).dodged).toEqual({ at: t, rp: 5 });
    expect((await rankedLeaves(sql, a.id, t + LEAVES.noteMinutes * MIN)).dodged).toBeNull();
    // (Against someone else: Ann and Bo have played their day's rated games.)
    const c = (await createGuest(sql, T0, "Cy")).user;
    await onLadder(sql, c.id, 400);
    await recordDuel(sql, game(a.id, c.id, "1-0", { startedAt: t + MIN, endedAt: t + 2 * MIN }));
    expect((await rankedLeaves(sql, a.id, t + 3 * MIN)).dodged).toBeNull();
  });

  it("marks go after LEAVES.keepDays; the download has them, deleting erases them, a guest's go to the account", async () => {
    const { sql, a, b } = await setup();
    await recordDuel(sql, dodged(a.id, b.id, "w", { id: "old", endedAt: T0 }));
    await recordDuel(sql, dodged(a.id, b.id, "w", { id: "new", endedAt: T0 + 5 * 86_400_000 }));
    await purgeConduct(sql, T0 + LEAVES.keepDays * 86_400_000);
    expect(await marksOf(sql, a.id)).toHaveLength(2);
    await purgeConduct(sql, T0 + LEAVES.keepDays * 86_400_000 + 1);
    expect((await marksOf(sql, a.id)).map((m) => m.at)).toEqual([T0 + 5 * 86_400_000]);
    const data = (await accountDownload(sql, a, T0)) as { ranked1v1: { leaves: Record<string, unknown>[] } };
    expect(data.ranked1v1.leaves).toEqual([{ game: "new", at: new Date(T0 + 5 * 86_400_000).toISOString(), mode: "1v1", kind: "dodge", rp: 0 }]);
    // A guest signing in: its marks become the account's.
    const owner = await signInWithIdentity(sql, null, "email", "owner@example.com", {}, T0);
    await signInWithIdentity(sql, a, "email", "owner@example.com", {}, T0);
    expect(await marksOf(sql, owner.id)).toHaveLength(1);
    expect(await marksOf(sql, a.id)).toEqual([]);
    await deleteAccount(sql, owner, T0);
    expect(await sql.all("SELECT * FROM ranked_conduct")).toEqual([]);
  });

  it("a leave in the game that completes placements: the loss and the mark, no fee (the FAQ: in placements it only goes on the record)", async () => {
    const { sql, a, b } = await setup();
    const fourth = () => sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 200, 4, 2, 2, 0, NULL, ?)", a.id, T0 - 60 * MIN);
    await fourth();
    await onLadder(sql, b.id, 400);
    const g = game(a.id, b.id, "0-1", { reason: "resign", moves: ["e2e4", "e7e5"], conduct: { w: "leave" } });
    const out = await recordDuel(sql, g);
    expect(out!.w.change!.placed).toBe(true);
    expect(out!.w.conduct).toEqual({ kind: "leave", rp: 0 });
    expect(await marksOf(sql, a.id)).toEqual([{ kind: "leave", at: g.endedAt, games: 5, rp: 0 }]);
    // The ladder it placed at, untouched: the same as the same loss with nobody leaving.
    const plain = await setup();
    await plain.sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 200, 4, 2, 2, 0, NULL, ?)", plain.a.id, T0 - 60 * MIN);
    await onLadder(plain.sql, plain.b.id, 400);
    await recordDuel(plain.sql, game(plain.a.id, plain.b.id, "0-1", { reason: "resign", moves: ["e2e4", "e7e5"] }));
    expect(await ladderOf(sql, a.id)).toBe(await ladderOf(plain.sql, plain.a.id));
    expect(await ladderOf(sql, a.id)).not.toBeNull();
  });

  it("a dodge's fee landing between a game's read and its write isn't overwritten: the game is read again, the fee kept", async () => {
    const { sql, a, b } = await setup();
    const c = (await createGuest(sql, T0, "Cy")).user;
    await onLadder(sql, a.id, 400);
    await onLadder(sql, b.id, 400);
    // Ann dodges a game against Cy (another tab) just as her game against Bob is being written.
    let raced = false;
    const racing: Sql = {
      ...sql,
      async batch(statements) {
        if (!raced && statements.some((s) => s.sql.includes("INSERT OR IGNORE INTO ranked_1v1_games") && s.params[0] === "won")) {
          raced = true;
          await recordDuel(sql, dodged(a.id, c.id, "w", { id: "dodged" }));
        }
        return sql.batch(statements);
      },
    };
    const out = await recordDuel(racing, game(a.id, b.id, "1-0", { id: "won" }));
    expect(raced).toBe(true);
    expect(await marksOf(sql, a.id)).toEqual([expect.objectContaining({ kind: "dodge", rp: 5 })]);
    // The win's points on top of the ladder after the fee: 395, not 400.
    expect(await ladderOf(sql, a.id)).toBe(395 + out!.w.change!.points!);
  });

  it("a guest's marks moved to an account with more games: still as many games back (in the window), never newer than now", async () => {
    const { sql, a, b } = await setup();
    // The guest: a leave in its first game, then a dodge.
    await recordDuel(sql, game(a.id, b.id, "0-1", { id: "left", reason: "resign", moves: ["e2e4", "e7e5"], conduct: { w: "leave" } }));
    await recordDuel(sql, dodged(a.id, b.id, "w", { id: "dodge", endedAt: T0 + 10 * MIN }));
    expect(await marksOf(sql, a.id)).toEqual([expect.objectContaining({ kind: "dodge", games: 1 }), expect.objectContaining({ kind: "leave", games: 1 })]);
    // The account: 30 ranked games of its own (it keeps its rank).
    const owner = await signInWithIdentity(sql, null, "email", "owner@example.com", {}, T0);
    await onLadder(sql, owner.id, 400, 30);
    await signInWithIdentity(sql, a, "email", "owner@example.com", {}, T0);
    expect((await marksOf(sql, owner.id)).map((m) => m.games)).toEqual([30, 30]);
    expect((await rankedLeaves(sql, owner.id, T0 + 11 * MIN)).marks).toBe(2);
  });

  it("the profile carries the standing (null with the kill switch on)", async () => {
    const { sql, a, b } = await setup();
    await recordDuel(sql, dodged(a.id, b.id, "w", { endedAt: Date.now() - 1000 }));
    expect((await profile(sql, a)).leaves).toMatchObject({ marks: 1, level: 1, dodged: { rp: 0 } });
    expect((await profile(sql, a, undefined, { leaves: false })).leaves).toBeNull();
  });
});
