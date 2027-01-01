import { describe, expect, it } from "vitest";
import { MODE_RANKS, RANKED_1V1, SMALL_CROWD, crowdRankOf, modeRankSettings, mulberry32, placeLadder, type CrowdEntrant, type ModeRecord } from "@chessroyale/core";
import { createGuest, ensureSchema, type MatchResult, type Sql } from "../src/accounts.ts";
import { setCase } from "../src/fairplay.ts";
import { gameRankOf, modeRecordOf, recordCrowdResult, smallCrowdNet, type CrowdRankWork } from "../src/mode-ranks.ts";
import { memoryDb } from "./memory-db.ts";

/** Review of claude/anticheat-not-engines at 0ece96eb (never for merging): the small matches' daily limit against a model of its own. */
const T0 = 1_800_000_000_000;
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const s = modeRankSettings("crowd");
const settled = (rating: number, more: Partial<ModeRecord> = {}): ModeRecord => ({ rating, rd: RANKED_1V1.rating.minRd, games: 20, wins: 2, ladder: placeLadder(rating, s), peak: null, lastAt: T0 - MIN, ...more });
const CODE = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const code = (i: number) => Array.from({ length: 5 }, (_, k) => CODE[Math.floor(i / CODE.length ** k) % CODE.length]).join("");
const field = (place: number, n: number, rating = 1500, friends = 0): CrowdEntrant[] => [
  { id: "me", record: settled(1500), party: friends ? "P" : null, place, perMoveAt: [], left: false },
  ...Array.from({ length: n + friends }, (_, i): CrowdEntrant => ({ id: `o${i}`, record: settled(rating), party: i < friends ? "P" : null, place: i + 1 >= place ? i + 2 : i + 1, perMoveAt: [], left: false })),
];
const result = (lobby: string, placement: number): MatchResult & { lobby: string } => ({ mode: "crowd", online: true, placement, players: 100, lobby, ranked: true });
const work = (entrants: CrowdEntrant[], more: Partial<CrowdRankWork> = {}): CrowdRankWork => ({ playerId: "me", entrants, leave: false, penalties: true, held: false, ...more });
const store = (sql: Sql, id: string, r: ModeRecord) =>
  sql.run("INSERT INTO ranked_modes (user_id, mode, rating, rd, games, wins, ladder, peak, last_at) VALUES (?, 'crowd', ?, ?, ?, ?, ?, ?, ?)", id, r.rating, r.rd, r.games, r.wins, r.ladder, r.peak, r.lastAt);
const ladder = async (sql: Sql, id: string) => (await sql.first<{ ladder: number }>("SELECT ladder FROM ranked_modes WHERE user_id = ? AND mode = 'crowd'", id))!.ladder;
type Row = { played_at: number; rp: number | null; rp_opponents: number | null; lobby: string };
const rows = (sql: Sql, id: string) => sql.all<Row>("SELECT played_at, rp, rp_opponents, lobby FROM results WHERE user_id = ? ORDER BY played_at, id", id);
async function setup(r = settled(1500)) {
  const { sql, db } = memoryDb();
  await ensureSchema(sql);
  const me = (await createGuest(sql, T0, "Me")).user.id;
  await store(sql, me, r);
  return { sql, db, me };
}

describe("the sum against a model", () => {
  it("random days of matches: every gain is what the model gives, the hidden rating as without the limit, the ladder the sum of the points, `limited` true only at the limit", async () => {
    let capped = 0;
    let limitedSeen = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const rng = mulberry32(seed);
      const { sql, me } = await setup(settled(1100 + Math.floor(rng() * 900)));
      const first = await ladder(sql, me);
      let at = T0;
      for (let i = 0; i < 45; i++) {
        at += Math.floor(rng() * rng() * 6 * 60) * MIN + 1;
        const n = rng() < 0.75 ? 1 + Math.floor(rng() * 9) : 10 + Math.floor(rng() * 20);
        const friends = rng() < 0.3 ? 1 + Math.floor(rng() * 3) : 0;
        const place = rng() < 0.6 ? 1 : 1 + Math.floor(rng() * (n + friends + 1));
        const leave = rng() < 0.05;
        const entrants = field(place, n, 1200 + Math.floor(rng() * 800), friends);
        if (leave) entrants[0]!.left = true;
        const fresh = (await modeRecordOf(sql, me, "crowd"))!.record;
        const free = crowdRankOf("me", fresh, entrants, at)!;
        const net = (await rows(sql, me)).filter((x) => x.played_at > at - DAY && x.rp !== null && x.rp_opponents! < 10).reduce((t, x) => t + x.rp!, 0);
        const want = free.change.points! > 0 && n < 10 ? Math.min(free.change.points!, Math.max(0, 40 - net)) : free.change.points!;
        const done = (await recordCrowdResult(sql, me, result(code(i), place), at, at - MIN, work(entrants, { leave })))!;
        expect(done.change.opponents).toBe(n);
        const fee = leave ? want - done.change.points! : 0;
        expect(fee, `${seed}/${i}`).toBeGreaterThanOrEqual(0);
        expect(done.change.points! + fee, `${seed}/${i}`).toBe(want);
        if (want < free.change.points!) capped++;
        for (const k of ["rating", "rd", "games", "wins", "lastAt"] as const) expect(done.next[k], k).toBe(free.next[k]);
        const shown = (await gameRankOf(sql, me, code(i), at - MIN, at + 5 * MIN))!;
        expect(shown.rp).toBe(done.change.points);
        const reached = n < 10 && done.change.points! >= 0 && net + done.change.points! >= 40;
        expect(!!shown.limited, `${seed}/${i}`).toBe(reached);
        if (reached) {
          limitedSeen++;
          // (True: a small win right now would give nothing.)
          expect(Math.max(0, 40 - (await smallCrowdNet(sql, me, "ZZZZZ", at + 1)))).toBe(0);
        }
      }
      const all = await rows(sql, me);
      expect(await ladder(sql, me)).toBe(first + all.reduce((t, x) => t + (x.rp ?? 0), 0));
      // No 24 hours ending at a small gain hold more than the limit.
      for (const g of all.filter((x) => x.rp! > 0 && x.rp_opponents! < 10))
        expect(all.filter((x) => x.played_at > g.played_at - DAY && x.played_at <= g.played_at && x.rp_opponents! < 10).reduce((t, x) => t + x.rp!, 0)).toBeLessThanOrEqual(40);
    }
    expect(capped).toBeGreaterThan(50);
    expect(limitedSeen).toBeGreaterThan(50);
  }, 120_000);

  it("the edge: 39 given leaves 1, 40 leaves 0; a match exactly 24 hours before is out, one a millisecond later is in", async () => {
    for (const [given, age, left] of [[39, DAY - 1, 1], [40, DAY - 1, 0], [41, DAY - 1, 0], [40, DAY, 40]] as const) {
      const { sql, me } = await setup();
      const at = T0 + 2 * DAY;
      await sql.run("INSERT INTO results (user_id, mode, online, placement, players, played_at, lobby, ranked, rp, rp_opponents) VALUES (?, 'crowd', 1, 1, 100, ?, 'AAAAA', 1, ?, 9)", me, at - age, given);
      const free = crowdRankOf("me", (await modeRecordOf(sql, me, "crowd"))!.record, field(1, 9), at)!.change.points!;
      expect((await recordCrowdResult(sql, me, result("BBBBB", 1), at, at - MIN, work(field(1, 9))))!.change.points).toBe(Math.min(free, left));
    }
  });

  it("only 50 v 50's small matches are summed: Squads', raids', solo results, placement matches, held ones and 10 or more opponents aren't", async () => {
    const { sql, me } = await setup();
    const add = (mode: string, online: number, rp: number | null, opp: number | null, lobby: string) =>
      sql.run("INSERT INTO results (user_id, mode, online, placement, players, played_at, lobby, ranked, rp, rp_opponents) VALUES (?, ?, ?, 1, 100, ?, ?, 1, ?, ?)", me, mode, online, T0, lobby, rp, opp);
    await add("squads", 1, 30, 3, "AAAAA");
    await add("boss", 1, null, null, "BBBBB");
    await add("crowd", 0, null, null, "CCCCC");
    await add("crowd", 1, null, 5, "DDDDD");
    await add("crowd", 1, 25, 10, "EEEEE");
    expect(await smallCrowdNet(sql, me, "FFFFF", T0 + MIN)).toBe(0);
    await add("crowd", 1, 7, 9, "GGGGG");
    expect(await smallCrowdNet(sql, me, "FFFFF", T0 + MIN)).toBe(7);
  });

  it("placements: small matches move no points, use none of the limit, and the line never shows", async () => {
    const { sql, me } = await setup(settled(1500, { games: 0, wins: 0, ladder: null, peak: null }));
    for (let i = 0; i < MODE_RANKS.crowd.placements; i++) {
      const at = T0 + i * MIN;
      expect((await recordCrowdResult(sql, me, result(code(i), 1), at, at - 1, work(field(1, 9))))!.change.points).toBeNull();
      expect((await gameRankOf(sql, me, code(i), T0 - 1, at + 1))!.limited).toBeUndefined();
    }
    expect(await smallCrowdNet(sql, me, "ZZZZZ", T0 + DAY / 2)).toBe(0);
  });

  it("a ban and a cleared case: the points that moved still count, a held match moves and counts nothing", async () => {
    const { sql, me } = await setup();
    await recordCrowdResult(sql, me, result("AAAAA", 1), T0, T0 - 1, work(field(1, 9)));
    const net = await smallCrowdNet(sql, me, "ZZZZZ", T0 + MIN);
    const before = await ladder(sql, me);
    await setCase(sql, me, "banned", "admin:test", "a test", T0 + 1);
    expect(await recordCrowdResult(sql, me, { ...result("BBBBB", 1), held: true }, T0 + MIN, T0, work(field(1, 9), { held: true }))).toBeNull();
    await setCase(sql, me, "cleared", "admin:test", "a test", T0 + 2);
    expect(await smallCrowdNet(sql, me, "ZZZZZ", T0 + 2 * MIN)).toBe(net);
    expect(await ladder(sql, me)).toBe(before);
  });
});

describe("races and failed writes", () => {
  it("2 to 4 matches written at once, every statement in a random order: each in once, 40 together, the ladder their sum", async () => {
    for (let seed = 1; seed <= 60; seed++) {
      const rng = mulberry32(seed);
      const { sql, me } = await setup();
      const first = await ladder(sql, me);
      const pause = async () => {
        for (let k = Math.floor(rng() * 6); k > 0; k--) await new Promise((r) => setImmediate(r));
      };
      const slow: Sql = {
        run: async (q, ...p) => (await pause(), sql.run(q, ...p)),
        first: async (q, ...p) => (await pause(), sql.first(q, ...p)) as never,
        all: async (q, ...p) => (await pause(), sql.all(q, ...p)) as never,
        batch: async (b) => (await pause(), sql.batch(b)),
      };
      const n = 2 + Math.floor(rng() * 3);
      const one = async (i: number) => {
        // (As the room: a write that ran out of tries is tried again later.)
        for (let k = 0; k < 10; k++)
          try {
            return await recordCrowdResult(slow, me, result(code(i), 1), T0 + i, T0 - MIN, work(field(1, 9)));
          } catch {
            /* again */
          }
        throw new Error("never in");
      };
      await Promise.all([...Array.from({ length: n }, (_, i) => one(i)), one(0)]);
      const all = await rows(sql, me);
      expect(all).toHaveLength(n);
      const sum = all.reduce((t, x) => t + x.rp!, 0);
      expect(sum, `seed ${seed}`).toBeLessThanOrEqual(40);
      if (n === 4) expect(sum).toBe(40);
      expect(await ladder(sql, me)).toBe(first + sum);
      expect((await modeRecordOf(sql, me, "crowd"))!.record.games).toBe(20 + n);
    }
  }, 60_000);

  it("the day's points can't be read: nothing is written; the next try writes it once. An answer lost after the batch: the next try writes nothing more", async () => {
    const { sql, me } = await setup();
    const first = await ladder(sql, me);
    const noRead: Sql = { ...sql, first: async (q, ...p) => (q.includes("rp_opponents <") ? Promise.reject(new Error("boom")) : sql.first(q, ...p)) as never };
    await expect(recordCrowdResult(noRead, me, result("AAAAA", 1), T0, T0 - 1, work(field(1, 9)))).rejects.toThrow("boom");
    expect(await rows(sql, me)).toEqual([]);
    expect(await ladder(sql, me)).toBe(first);
    const lost: Sql = { ...sql, batch: async (b) => (await sql.batch(b), Promise.reject(new Error("lost"))) };
    await expect(recordCrowdResult(lost, me, result("AAAAA", 1), T0, T0 - 1, work(field(1, 9)))).rejects.toThrow("lost");
    await recordCrowdResult(sql, me, result("AAAAA", 1), T0, T0 - 1, work(field(1, 9)));
    await recordCrowdResult(sql, me, result("AAAAA", 1), T0, T0 - 1, work(field(1, 9)));
    const all = await rows(sql, me);
    expect(all).toHaveLength(1);
    expect(await ladder(sql, me)).toBe(first + all[0]!.rp!);
  });

  it("a match with 10 or more opponents, or a loss, never makes the new read", async () => {
    const { sql, me } = await setup();
    let reads = 0;
    const counted: Sql = { ...sql, first: async (q, ...p) => ((reads += q.includes("rp_opponents <") ? 1 : 0), sql.first(q, ...p)) as never };
    await recordCrowdResult(counted, me, result("AAAAA", 1), T0, T0 - 1, work(field(1, 10)));
    await recordCrowdResult(counted, me, result("BBBBB", 10), T0 + 1, T0, work(field(10, 9)));
    expect(reads).toBe(0);
    await recordCrowdResult(counted, me, result("CCCCC", 1), T0 + 2, T0 + 1, work(field(1, 9)));
    expect(reads).toBe(1);
  });
});

describe("cost", () => {
  it("with a year of results (200 players, 20 a day for this one), the read uses results_user's range alone, with and without ANALYZE", async () => {
    const { sql, db, me } = await setup();
    const ins = db.prepare("INSERT INTO results (user_id, mode, online, placement, players, played_at, lobby, ranked, rp, rp_opponents) VALUES (?, 'crowd', 1, 5, 100, ?, ?, 1, 3, ?)");
    db.exec("BEGIN");
    for (let d = 0; d < 365; d++) {
      for (let k = 0; k < 20; k++) ins.run(me, T0 - d * DAY - k * 60 * MIN, code(d * 20 + k), k % 2 ? 9 : 40);
      for (let u = 0; u < 200; u++) ins.run(`u${u}`, T0 - d * DAY - u * MIN, code(d * 200 + u), 40);
    }
    db.exec("COMMIT");
    const seen: string[] = [];
    await smallCrowdNet({ ...sql, first: async (q, ...p) => (seen.push((await sql.all<{ detail: string }>(`EXPLAIN QUERY PLAN ${q}`, ...p)).map((x) => x.detail).join(" | ")), sql.first(q, ...p)) as never }, me, "ZZZZZ", T0 + 1);
    db.exec("ANALYZE");
    await smallCrowdNet({ ...sql, first: async (q, ...p) => (seen.push((await sql.all<{ detail: string }>(`EXPLAIN QUERY PLAN ${q}`, ...p)).map((x) => x.detail).join(" | ")), sql.first(q, ...p)) as never }, me, "ZZZZZ", T0 + 1);
    console.log(seen);
    for (const plan of seen) expect(plan).toMatch(/SEARCH results USING INDEX results_user \(user_id=\? AND played_at>\?\)/);
    const inRange = await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM results WHERE user_id = ? AND played_at > ?", me, T0 + 1 - DAY);
    console.log("rows in the range", inRange);
    const t = performance.now();
    for (let i = 0; i < 1000; i++) await smallCrowdNet(sql, me, "ZZZZZ", T0 + 1);
    console.log("ms a read", (performance.now() - t) / 1000);
  }, 60_000);
});
