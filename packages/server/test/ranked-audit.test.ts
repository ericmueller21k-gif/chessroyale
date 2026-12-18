import { describe, expect, it } from "vitest";
import { RANKED_1V1, rankView } from "@chessroyale/core";
import type { Color, DuelPlayerView } from "@chessroyale/chess/duel";
import { createGuest, ensureSchema, signInWithIdentity, type Sql } from "../src/accounts.ts";
import { caseOf, decide, reportPlayer, setCase } from "../src/fairplay.ts";
import { closePool } from "../src/fairplay-pool.ts";
import { PAIR_BY_RATING } from "../src/queue.ts";
import { marksOf, rankedRecordOf, recordDuel, type FinishedDuel } from "../src/ranked.ts";
import { rankedSummary } from "../src/ranked-schema.ts";
import { DuelCore, newDuelRecord, type DuelIO } from "../src/duel-room.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The ranked audit's probes (review/fable-ranked, Dec 3), each now a test of its fix (docs/decisions/2026-12-03-ranked-*.md).
 */
const T0 = 1_800_000_000_000;
async function signedInUser(sql: Sql, name: string) {
  const g = await createGuest(sql, T0, name);
  return signInWithIdentity(sql, g.user, "email", `${name}@example.com`, {}, T0);
}

describe("probe 1: an account in review is no rank-point faucet, and strangers' reports can't put it there", () => {
  it("two throwaways' reports open a watch only; in review, 50 thrown games move both ranks and don't carry a Paragon player to the top tiers", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const friend = (await createGuest(sql, T0, "Friend")).user;
    const held = (await createGuest(sql, T0, "Held")).user;
    // The friend: an established 1500 at Paragon V - 25. The other: a 2400 that played like an engine.
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 60, 100, 50, 50, 0, 1225, ?)", friend.id, T0);
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 2400, 60, 100, 90, 10, 0, 2800, ?)", held.id, T0);
    // Two throwaway accounts that never played it report it for cheating: kept, a watch, no review.
    for (const name of ["alt1", "alt2"]) {
      const alt = await signedInUser(sql, name);
      expect(await reportPlayer(sql, alt, held.id, "Cheating", null, T0 + 1)).toMatchObject({ ok: true });
    }
    expect((await caseOf(sql, held.id))?.status).toBe("watch");
    // In review all the same (detection, or a person): its games count as anyone's.
    await setCase(sql, held.id, "review", "detection", "test", T0 + 2);
    // (A day apart, so the same pair's daily limit (RANKED_1V1.pair, issue 3) plays no part: this is the hold's own test.)
    for (let i = 0; i < 50; i++) {
      const at = T0 + i * 86_460_000;
      const g: FinishedDuel = {
        id: `P${i}`,
        players: { w: friend.id, b: held.id },
        control: "blitz",
        result: "1-0",
        reason: "resign",
        moves: Array.from({ length: 20 }, () => "e2e4"),
        times: Array.from({ length: 20 }, () => 1500),
        startedAt: at,
        endedAt: at + 300_000,
      };
      await recordDuel(sql, g);
    }
    const f = await sql.first<{ ladder: number; rating: number; games: number }>("SELECT ladder, rating, games FROM ranked_1v1 WHERE user_id = ?", friend.id);
    const h = await sql.first<{ ladder: number; rating: number; games: number }>("SELECT ladder, rating, games FROM ranked_1v1 WHERE user_id = ?", held.id);
    console.log(`friend: ${rankView({ games: f!.games, ladder: f!.ladder }).label} (ladder ${f!.ladder}); the reviewed account: ladder ${h!.ladder}, hidden ${Math.round(h!.rating)}`);
    // The reviewed account lost 50 games, and they count.
    expect(h!.games).toBe(150);
    expect(h!.ladder).toBeLessThan(2800);
    expect(h!.rating).toBeLessThan(2400);
    // 50 thrown games don't put the friend at the top tiers' floor (2800). Before: about 2868.
    expect(f!.ladder).toBeLessThan(2800);
  });
});

describe("probe 2: Cancel after the code was delivered, having looked at the opponent, is a dodge", () => {
  const player = (uid: string, name: string): DuelPlayerView => ({ uid, name, look: null, rank: rankView(null) });
  const game = (town: boolean) => {
    let now = T0;
    const conn: Record<Color, boolean> = { w: false, b: false };
    const io: DuelIO = { now: () => now, send: () => undefined, connected: (c) => conn[c] };
    const record = newDuelRecord("ABCDE", now, { w: player("attacker", "Picky"), b: player("victim", "Strong Player") }, { town });
    return { record, core: () => new DuelCore(record, io), conn, later: (ms: number) => (now += ms) };
  };

  it("a player who was told the game's code, read it as a watcher (now refused for a player) and cancelled is charged a dodge", () => {
    const { record, core, conn, later } = game(true);
    // The queue answered the attacker's ask with the code (Matchmaker.told -> DuelGame.delivered).
    core().delivered("w");
    // The victim connects and waits on the versus stage.
    conn.b = true;
    core().connect("b");
    // A watcher's view (another account's: the game's own players are refused, duel-do.ts) names the opponent.
    later(2_000);
    expect((core().welcomeWatcher() as { game: { players: Record<Color, DuelPlayerView> } }).game.players.b.name).toBe("Strong Player");
    // They don't like the pairing: the queue's Cancel.
    later(1_000);
    core().cancelled("w");
    expect(core().end).toMatchObject({ result: "aborted", reason: "abort", by: "w" });
    expect(record.excused).toBeUndefined();
    expect(record.conduct).toEqual({ w: "dodge" });
    expect(core().toRecord()).toBe(true);
  });

  it("the town seats the pair (#1195's review, S2 and its probe B): the one who searched from home, still searching, cancels for free; the one at the table is told", () => {
    // White searched from a town table; Black from home. Neither has the code yet, neither connected.
    const home = game(false);
    home.core().townSeated(["w"]);
    home.core().cancelled("b");
    expect(home.record.town).toBe(true);
    expect(home.record.excused).toBe(true);
    expect(home.record.conduct).toEqual({});
    const table = game(false);
    table.core().townSeated(["w"]);
    table.core().cancelled("w");
    expect(table.record.excused).toBeUndefined();
    expect(table.record.conduct).toEqual({ w: "dodge" });
  });

  it("pressed before the code reached them (never told, never connected): called off, nobody's dodge, as before", () => {
    const { record, core, conn } = game(false);
    conn.b = true;
    core().connect("b");
    core().cancelled("w");
    expect(record.excused).toBe(true);
    expect(record.conduct).toEqual({});
  });
});

describe("issue 3: the same two accounts' day (RANKED_1V1.pair)", () => {
  const HOUR = 3_600_000;
  let n = 0;
  const duel = (w: string, b: string, result: FinishedDuel["result"], endedAt: number, patch: Partial<FinishedDuel> = {}): FinishedDuel => ({
    id: `F${++n}`,
    players: { w, b },
    control: "blitz",
    result,
    reason: "resign",
    moves: Array.from({ length: 20 }, () => "e2e4"),
    times: Array.from({ length: 20 }, () => 1500),
    startedAt: endedAt - 300_000,
    endedAt,
    ...patch,
  });
  async function pair() {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const a = (await createGuest(sql, T0, "Ann")).user;
    const b = (await createGuest(sql, T0, "Bo")).user;
    const c = (await createGuest(sql, T0, "Cy")).user;
    for (const u of [a, b, c]) await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 60, 40, 20, 20, 0, 1225, ?)", u.id, T0);
    return { sql, a, b, c };
  }

  it("after gamesPerDay rated games between them, the next is unranked (kept, nothing moved, a leave marked with no fee); a day on, rated again", async () => {
    const { sql, a, b, c } = await pair();
    const P = RANKED_1V1.pair;
    for (let i = 0; i < P.gamesPerDay; i++) expect((await recordDuel(sql, duel(a.id, b.id, i % 2 ? "0-1" : "1-0", T0 + i * HOUR)))!.w.change).not.toBeNull();
    const before = { a: (await rankedRecordOf(sql, a.id)).record, b: (await rankedRecordOf(sql, b.id)).record };
    const out = await recordDuel(sql, duel(b.id, a.id, "1-0", T0 + 5 * HOUR, { conduct: { b: "leave" } }));
    expect(out).toEqual({ w: { change: null, coins: 0, unranked: true }, b: { change: null, coins: 0, unranked: true, conduct: { kind: "leave", rp: 0 } } });
    expect((await rankedRecordOf(sql, a.id)).record).toEqual(before.a);
    expect((await rankedRecordOf(sql, b.id)).record).toEqual(before.b);
    expect(await sql.first("SELECT unrated, white_points, black_points FROM ranked_1v1_games WHERE id = ?", `F${n}`)).toEqual({ unrated: 1, white_points: null, black_points: null });
    expect((await marksOf(sql, a.id)).map((m) => m.rp)).toEqual([0]);
    // Anyone else: rated as ever.
    expect((await recordDuel(sql, duel(a.id, c.id, "1-0", T0 + 6 * HOUR)))!.w.change!.points).toBeGreaterThan(0);
    // The window moves on: the first of the day's games is past it.
    expect((await recordDuel(sql, duel(a.id, b.id, "1-0", T0 + (P.windowHours + 1) * HOUR)))!.w.change).not.toBeNull();
  });

  it("neither gains more than pointsPerDay from the other in the window (the game that passes it gains up to it)", async () => {
    const { sql, a, b } = await pair();
    const P = RANKED_1V1.pair;
    const gains: number[] = [];
    for (let i = 0; i < P.gamesPerDay; i++) gains.push((await recordDuel(sql, duel(a.id, b.id, "1-0", T0 + i * HOUR)))!.w.change!.points!);
    expect(gains[0]).toBeGreaterThan(0);
    expect(gains.reduce((x, y) => x + y, 0)).toBe(Math.min(P.pointsPerDay, gains.reduce((x, y) => x + y, 0)));
    expect(gains.reduce((x, y) => x + y, 0)).toBeLessThanOrEqual(P.pointsPerDay);
    expect(gains.at(-1)).toBeLessThan(gains[0]!);
  });

  it("all new accounts together give an established player at most newAccounts.pointsPerDay in the window (#1195's review, S5); a day on, again", async () => {
    const { sql, a } = await pair();
    const N = RANKED_1V1.newAccounts;
    const fresh = async (i: number) => (await createGuest(sql, T0, `New${i}`)).user.id;
    // An established player beats one-game throwaways, one every 10 minutes (each a new pair: the pair's cap never applies).
    const gains: number[] = [];
    for (let i = 0; i < 20; i++) gains.push((await recordDuel(sql, duel(a.id, await fresh(i), "1-0", T0 + i * 600_000)))!.w.change!.points!);
    expect(gains[0]).toBeGreaterThan(0);
    expect(gains.reduce((x, y) => x + y, 0)).toBe(N.pointsPerDay);
    expect(gains.at(-1)).toBe(0);
    // An established opponent the same day: rated in full.
    const est = (await createGuest(sql, T0, "Est")).user.id;
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 60, 40, 20, 20, 0, 1225, ?)", est, T0);
    expect((await recordDuel(sql, duel(a.id, est, "1-0", T0 + 4 * HOUR)))!.w.change!.points).toBeGreaterThan(0);
    // The window moves on past the first wins: a new account gives points again.
    expect((await recordDuel(sql, duel(a.id, await fresh(99), "1-0", T0 + (RANKED_1V1.pair.windowHours + 1) * HOUR)))!.w.change!.points).toBeGreaterThan(0);
  });

  it("the cap is on the net, losses to new accounts counted (#1195's delta review, M2 and its probe): a day of 60% wins against new accounts gains rank", async () => {
    const { sql, a } = await pair();
    // The review's probe: Ann (Paragon V, 1225) meets 30 fresh accounts in a day, one every half hour, and wins 3 of every 5. Counting
    // only her gains, the cap stopped her wins at 80 RP while her losses still cost, and she ended the day at 1197.
    const pattern: FinishedDuel["result"][] = ["1-0", "1-0", "0-1", "1-0", "0-1"];
    const points: number[] = [];
    for (let i = 0; i < 30; i++) points.push((await recordDuel(sql, duel(a.id, (await createGuest(sql, T0, `New${i}`)).user.id, pattern[i % 5]!, T0 + i * 1_800_000)))!.w.change!.points!);
    expect(points.filter((p, i) => pattern[i % 5] === "1-0" && p <= 0)).toEqual([]);
    const net = points.reduce((x, y) => x + y, 0);
    expect(net).toBeGreaterThan(0);
    expect(net).toBeLessThanOrEqual(RANKED_1V1.newAccounts.pointsPerDay);
    expect((await rankedRecordOf(sql, a.id)).record.ladder).toBe(1225 + net);
  });

  it("a loss to a new account makes room again, and the farm's bound holds: what Ann nets from new accounts in the window stays at most the cap", async () => {
    const { sql, a } = await pair();
    const N = RANKED_1V1.newAccounts;
    const fresh = async (i: number) => (await createGuest(sql, T0, `New${i}`)).user.id;
    const won: number[] = [];
    for (let i = 0; i < 20; i++) won.push((await recordDuel(sql, duel(a.id, await fresh(i), "1-0", T0 + i * 600_000)))!.w.change!.points!);
    expect(won.reduce((x, y) => x + y, 0)).toBe(N.pointsPerDay);
    const lost = (await recordDuel(sql, duel(a.id, await fresh(50), "0-1", T0 + 4 * HOUR)))!.w.change!.points!;
    expect(lost).toBeLessThan(0);
    // The next win over a new account earns back up to what was lost, never more.
    const back = (await recordDuel(sql, duel(a.id, await fresh(51), "1-0", T0 + 5 * HOUR)))!.w.change!.points!;
    expect(back).toBeGreaterThan(0);
    expect(back).toBeLessThanOrEqual(-lost);
    expect(won.reduce((x, y) => x + y, 0) + lost + back).toBeLessThanOrEqual(N.pointsPerDay);
  });

  it("only games against accounts that were new count toward the cap: an opponent with exactly newAccounts.games games is established (newToday's `< ?5`)", async () => {
    const { sql, a } = await pair();
    const N = RANKED_1V1.newAccounts;
    const ten = (await createGuest(sql, T0, "Ten")).user.id;
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 60, ?, 5, 5, 0, 1225, ?)", ten, N.games, T0);
    expect((await recordDuel(sql, duel(a.id, ten, "1-0", T0)))!.w.change!.points).toBeGreaterThan(0);
    const gains: number[] = [];
    for (let i = 0; i < 20; i++) gains.push((await recordDuel(sql, duel(a.id, (await createGuest(sql, T0, `New${i}`)).user.id, "1-0", T0 + (i + 1) * 600_000)))!.w.change!.points!);
    expect(gains.reduce((x, y) => x + y, 0)).toBe(N.pointsPerDay);
  });

  it("a game recorded late counts only the games against new accounts that ended before it (newToday's `ended_at <= ?3`)", async () => {
    const { sql, a } = await pair();
    const fresh = async (i: number) => (await createGuest(sql, T0, `New${i}`)).user.id;
    for (let i = 0; i < 20; i++) await recordDuel(sql, duel(a.id, await fresh(i), "1-0", T0 + 2 * HOUR + i * 600_000));
    // Ended before all of them, recorded after (its room kept trying while D1 failed): it earns, as the day's first win over a new account.
    expect((await recordDuel(sql, duel(a.id, await fresh(99), "1-0", T0 + HOUR)))!.w.change!.points).toBeGreaterThan(0);
  });
});

describe("section 2: promises the code keeps (Dec 3)", () => {
  it("a resident's game is rated for everyone (Dec 3, the review's M1): a person's and a pooled player's alike, so the result says nothing", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const [res, ann, pooled] = [(await createGuest(sql, T0, "Res")).user, (await createGuest(sql, T0, "Ann")).user, (await createGuest(sql, T0, "Pia")).user];
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", res.id);
    for (const u of [res, ann, pooled]) await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 60, 40, 20, 20, 0, 1225, ?)", u.id, T0);
    await setCase(sql, pooled.id, "pool", "detection", "test", T0);
    const g = (w: string, b: string, at: number): FinishedDuel => ({ id: `R${at}`, players: { w, b }, control: "blitz", result: "1-0", reason: "resign", moves: ["e2e4"], times: [1000], startedAt: at - 60_000, endedAt: at });
    const person = await recordDuel(sql, g(res.id, ann.id, T0 + 1000));
    const pool = await recordDuel(sql, g(res.id, pooled.id, T0 + 2000));
    for (const out of [person!, pool!]) {
      expect(out.b.change!.points).toBeLessThan(0);
      expect(out.b.unranked).toBeUndefined();
    }
    expect((await rankedRecordOf(sql, ann.id)).record).toMatchObject({ games: 41 });
    expect((await rankedRecordOf(sql, res.id)).record).toMatchObject({ games: 42 });
    expect((await sql.all<{ unrated: number | null }>("SELECT unrated FROM ranked_1v1_games")).map((r) => r.unrated)).toEqual([null, null]);
  });

  it("a resident's profile shows everyone it played, people and pooled players mixed (the review's probe E, which showed the pool alone)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const res = (await createGuest(sql, T0, "Kestrel")).user;
    const ann = (await createGuest(sql, T0, "Ann")).user;
    const pia = (await createGuest(sql, T0, "Pia")).user;
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", res.id);
    for (const u of [res, ann, pia]) await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 60, 40, 20, 20, 0, 1225, ?)", u.id, T0);
    await setCase(sql, pia.id, "pool", "detection", "test", T0);
    const g = (b: string, at: number): FinishedDuel => ({ id: `R${at}`, players: { w: res.id, b }, control: "blitz", result: "1-0", reason: "resign", moves: ["e2e4"], times: [1000], startedAt: at - 60_000, endedAt: at });
    await recordDuel(sql, g(ann.id, T0 + 1000));
    await recordDuel(sql, g(pia.id, T0 + 2000));
    await recordDuel(sql, g(ann.id, T0 + 3000));
    expect((await rankedSummary(sql, res.id)).recent.map((r) => r.opponent.name)).toEqual(["Ann", "Pia", "Ann"]);
  });

  it("a profile's recent games leave out the same pair's unranked games (S6: the filter had no test)", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const [a, b] = [(await createGuest(sql, T0, "Ann")).user, (await createGuest(sql, T0, "Bo")).user];
    for (const u of [a, b]) await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 60, 40, 20, 20, 0, 1225, ?)", u.id, T0);
    const n = RANKED_1V1.pair.gamesPerDay + 1;
    for (let i = 0; i < n; i++)
      await recordDuel(sql, { id: `P${i}`, players: { w: a.id, b: b.id }, control: "blitz", result: "1/2-1/2", reason: "agreement", moves: ["e2e4"], times: [1000], startedAt: T0 + i * 600_000 - 60_000, endedAt: T0 + i * 600_000 });
    expect((await sql.first<{ unrated: number | null }>("SELECT unrated FROM ranked_1v1_games WHERE id = ?", `P${n - 1}`))?.unrated).toBe(1);
    expect((await rankedSummary(sql, a.id)).recent).toHaveLength(RANKED_1V1.pair.gamesPerDay);
  });

  it("a delayed ticket's wait counts from when its delay ends: it comes out at the narrow range, never the widest", () => {
    const t0 = T0;
    const delayMs = 5 * 60_000;
    const ticket = (id: string, rating: number, at: number, notBefore?: number) => ({
      id,
      at,
      seenAt: t0 + delayMs,
      info: { uid: id, rating, rd: 60, games: 50, player: { uid: id, name: id, look: null, rank: null }, ...(notBefore ? { notBefore } : {}) },
    });
    const now = t0 + delayMs + 1_000;
    // 700 apart: within the widest range (1000), far outside the narrow one a fresh wait has.
    const late = ticket("leaver", 1500, t0, t0 + delayMs);
    const other = ticket("other", 2200, now);
    expect(PAIR_BY_RATING.group([late, other], now)).toEqual([]);
    // Without the delay, the same first press long ago meets them at once.
    expect(PAIR_BY_RATING.group([ticket("leaver", 1500, t0), other], now)).toHaveLength(1);
  });
});

describe("#1195's review, S6: the mutations no test caught", () => {
  const HOUR = 3_600_000;
  const game = (id: string, w: string, b: string, endedAt: number, result: FinishedDuel["result"] = "1-0"): FinishedDuel => {
    const moves = Array.from({ length: 40 }, () => "e2e4");
    return { id, players: { w, b }, control: "blitz", result, reason: "resign", moves, times: moves.map(() => 2000), startedAt: endedAt - 300_000, endedAt };
  };
  async function two(rows = true) {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const a = (await createGuest(sql, T0, "Ann")).user.id;
    const b = (await createGuest(sql, T0, "Bo")).user.id;
    if (rows) for (const u of [a, b]) await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at) VALUES (?, 1500, 60, 40, 20, 20, 0, 1225, ?)", u, T0);
    return { sql, a, b };
  }

  it("a banned player's unranked games give nothing back (the review's probe C: rank-protection.ts `unrated IS NULL`)", async () => {
    // Two accounts in placements play gamesPerDay + 1 games in a day; the winner is banned: only the rated losses are owed.
    const { sql, a: cheat, b: ann } = await two(false);
    const ids: string[] = [];
    for (let i = 0; i <= RANKED_1V1.pair.gamesPerDay; i++) {
      ids.push(`U${i}`);
      await recordDuel(sql, game(`U${i}`, cheat, ann, T0 + i * HOUR));
    }
    expect((await sql.first<{ unrated: number | null }>("SELECT unrated FROM ranked_1v1_games WHERE id = ?", ids.at(-1)!))?.unrated).toBe(1);
    expect((await decide(sql, cheat, "ban", "admin:eric@example.com", "engine use", T0 + 30 * HOUR)).ok).toBe(true);
    const owed = await sql.all<{ match: string }>("SELECT match FROM rank_protection WHERE user_id = ? ORDER BY match", ann);
    expect(owed.map((o) => o.match)).toEqual(ids.slice(0, RANKED_1V1.pair.gamesPerDay));
  });

  it("a pooled player's release undoes their rated games only, never an unranked one (fairplay-pool.ts `g.unrated IS NULL`)", async () => {
    const { sql, a: pia, b: bo } = await two();
    await setCase(sql, pia, "pool", "anticheat", "pooled", T0);
    const ids: string[] = [];
    for (let i = 0; i <= RANKED_1V1.pair.gamesPerDay; i++) {
      ids.push(`P${i}`);
      await recordDuel(sql, game(`P${i}`, pia, bo, T0 + (i + 1) * HOUR));
    }
    expect((await sql.first<{ unrated: number | null }>("SELECT unrated FROM ranked_1v1_games WHERE id = ?", ids.at(-1)!))?.unrated).toBe(1);
    await closePool(sql, pia, T0 + 10 * HOUR, "release");
    const undone = await sql.all<{ game: string }>("SELECT game FROM anticheat_events WHERE user_id = ? AND kind = 'undone' ORDER BY game", pia);
    expect(undone.map((e) => e.game)).toEqual(ids.slice(0, RANKED_1V1.pair.gamesPerDay));
  });

  it("a game recorded late counts only the pair's games that ended before it (pairToday's `ended_at <= ?4`)", async () => {
    const { sql, a, b } = await two();
    for (let i = 0; i < RANKED_1V1.pair.gamesPerDay; i++) await recordDuel(sql, game(`L${i}`, a, b, T0 + (i + 2) * HOUR));
    // Ended before all of them, recorded after (its room kept trying while D1 failed): rated, as it was first of the day.
    const late = await recordDuel(sql, game("EARLY", a, b, T0 + HOUR));
    expect(late!.w.unranked).toBeUndefined();
    expect(late!.w.change).not.toBeNull();
  });

  it("a retried recording answers as the row says (nit 1): an unranked game is \"Unranked game\" again, a rated one names no points", async () => {
    const { sql, a, b } = await two();
    for (let i = 0; i <= RANKED_1V1.pair.gamesPerDay; i++) await recordDuel(sql, game(`R${i}`, a, b, T0 + i * HOUR));
    const again = await recordDuel(sql, game(`R${RANKED_1V1.pair.gamesPerDay}`, a, b, T0 + RANKED_1V1.pair.gamesPerDay * HOUR));
    expect(again).toEqual({ w: { change: null, coins: 0, unranked: true }, b: { change: null, coins: 0, unranked: true } });
    const rated = await recordDuel(sql, game("R0", a, b, T0));
    expect(rated!.w.unranked).toBeUndefined();
    expect(rated!.w.change).toMatchObject({ points: null, placed: false });
  });

  it("a retried recording goes by the row even when the pair's count has changed since (#1195's delta review, nit 1: `row.unrated`)", async () => {
    const { sql, a, b } = await two();
    const P = RANKED_1V1.pair;
    // The pair's last rated game of the day, then a game that ended before it, recorded late (rated: fewer ended before it).
    for (let i = 0; i < P.gamesPerDay; i++) await recordDuel(sql, game(`Q${i}`, a, b, T0 + 2 * i * HOUR));
    expect((await recordDuel(sql, game("LATE", a, b, T0 + (2 * P.gamesPerDay - 3) * HOUR)))!.w.unranked).toBeUndefined();
    // The last one's answer was lost and it's tried again: worked out now, gamesPerDay games ended before it, but it was recorded rated.
    const last = `Q${P.gamesPerDay - 1}`;
    expect((await sql.first<{ unrated: number | null }>("SELECT unrated FROM ranked_1v1_games WHERE id = ?", last))?.unrated).toBeNull();
    const again = await recordDuel(sql, game(last, a, b, T0 + 2 * (P.gamesPerDay - 1) * HOUR));
    expect(again!.w.unranked).toBeUndefined();
    expect(again!.w.change).toMatchObject({ points: null, placed: false });
  });
});
