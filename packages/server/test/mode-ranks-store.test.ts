import { beforeEach, describe, expect, it } from "vitest";
import { CROWD_CUTS, DEFAULT_SETTINGS, LEAVES, MODE_RANKS, MODE_RANKS_LIVE, RANKED_1V1, SMALL_CROWD, crowdPairScore, modeSettings, mulberry32, crowdRankOf, modeRankSettings, newModeRecord, placeLadder, type CrowdEntrant, type ModeRecord } from "@chessroyale/core";
import { createGuest, ensureSchema, profile, publicProfile, recordResult, schemaParts, type MatchResult, type Sql } from "../src/accounts.ts";
import { accountDownload, deleteAccount } from "../src/account-data.ts";
import { setCase } from "../src/fairplay.ts";
import { forgetLadderTops, handleLadder } from "../src/ladder.ts";
import { marksOf, rankedLeaves } from "../src/ranked-schema.ts";
import { forgetModeTopPlaces, modeSummary } from "../src/mode-ranks-schema.ts";
import { gameRankOf, matchKey, modeRanksOn, modeRecordOf, modeSeatOf, recordCrowdResult, type CrowdRankWork } from "../src/mode-ranks.ts";
import { LobbyCore, crowdEntrantsOf, crowdRankedLobby, newLobbyRecord, type LobbyRecord } from "../src/lobby.ts";
import { library } from "./lobby-fixture.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The 50 v 50 rank recorded (mode ranks PR 3; server mode-ranks.ts, mode-ranks-schema.ts): the table and column, the join's read, the
 * one write in the result's own batch (a retry never counts twice, two matches close together both count in either order, `last_at`
 * never moves back), leaves, fair play's hold, the kill switch and its setting, the entrants from the lobby's record, the account's
 * data (download, delete, a guest's merge), the ladder, the profile and the results screen's answer.
 */

const T0 = 1_800_000_000_000;
const MIN = 60_000;
const TEST = { TEST_SWITCHES: "1" };

beforeEach(() => {
  forgetModeTopPlaces();
  forgetLadderTops();
});

async function setup() {
  const { sql, db, d1 } = memoryDb();
  await ensureSchema(sql);
  const user = async (name: string) => (await createGuest(sql, T0, name)).user.id;
  return { sql, db, d1, user };
}

/** A settled 50 v 50 record at `rating` (placed, its ladder at the hidden rating). */
const settled = (rating: number): ModeRecord => ({ rating, rd: RANKED_1V1.rating.minRd, games: 20, wins: 2, ladder: placeLadder(rating, modeRankSettings("crowd")), peak: null, lastAt: T0 - MIN });

/** `n` other real players at 1500 placed 1st to nth, and "me" (the player whose result is written) at `place`. */
function field(place: number, n = 9, more: Partial<CrowdEntrant> = {}): CrowdEntrant[] {
  const others = Array.from({ length: n }, (_, i): CrowdEntrant => ({ id: `o${i}`, record: settled(1500), party: null, place: i + 1 >= place ? i + 2 : i + 1, perMoveAt: [], left: false }));
  return [{ id: "me", record: settled(1500), party: null, place, perMoveAt: [], left: false, ...more }, ...others];
}

const result = (lobby: string, placement = 5): MatchResult & { lobby: string } => ({ mode: "crowd", online: true, placement, players: 100, lobby, ranked: true });
const work = (entrants: CrowdEntrant[], more: Partial<CrowdRankWork> = {}): CrowdRankWork => ({ playerId: "me", entrants, leave: false, penalties: true, held: false, ...more });
const row = (sql: Sql, id: string) => sql.first<{ rating: number; rd: number; games: number; wins: number; ladder: number | null; peak: number | null; last_at: number | null; last_match: string | null }>("SELECT * FROM ranked_modes WHERE user_id = ? AND mode = 'crowd'", id);
const results = (sql: Sql, id: string) => sql.all<{ lobby: string; rp: number | null; held: number }>("SELECT lobby, rp, held FROM results WHERE user_id = ? ORDER BY played_at", id);

/** A stored, placed 50 v 50 record. */
async function store(sql: Sql, id: string, r: ModeRecord) {
  await sql.run("INSERT INTO ranked_modes (user_id, mode, rating, rd, games, wins, ladder, peak, last_at) VALUES (?, 'crowd', ?, ?, ?, ?, ?, ?, ?)", id, r.rating, r.rd, r.games, r.wins, r.ladder, r.peak, r.lastAt);
}

describe("the table and its column (the migration)", () => {
  it("ranked_modes and its board index; results gains rp, added once to a results table made before it, every old row NULL", async () => {
    const { sql, db, user } = await setup();
    const ann = await user("Ann");
    await recordResult(sql, ann, { mode: "crowd", online: true, placement: 3, players: 100, lobby: "ABCDE" }, T0, { since: T0 - 1 });
    // A database from before: results without rp (nor Rank Protection's index on it, Dec 2), no ranked_modes, the schema's version not
    // yet this one.
    db.exec("DROP INDEX results_lobby_rp");
    db.exec("ALTER TABLE results DROP COLUMN rp");
    db.exec("DROP TABLE ranked_modes");
    db.exec("DELETE FROM meta WHERE key = 'schema'");
    // (A new key: this Worker instance hasn't run the schema for it yet.)
    await ensureSchema(sql, {});
    const cols = (await sql.all<{ name: string }>("PRAGMA table_info(results)")).map((c) => c.name);
    expect(cols.filter((c) => c === "rp")).toHaveLength(1);
    expect(await results(sql, ann)).toEqual([{ lobby: "ABCDE", rp: null, held: 0 }]);
    const indexes = (await sql.all<{ name: string }>("PRAGMA index_list(ranked_modes)")).map((i) => i.name);
    expect(indexes).toContain("ranked_modes_board");
    expect((await sql.all<{ name: string }>("PRAGMA index_list(results)")).map((i) => i.name)).toContain("results_lobby_rp");
    expect(schemaParts.COLUMNS.some((c) => c.table === "results" && c.column === "rp")).toBe(true);
  });

  it("the ladder's rows and its counts read the board index, never the table", async () => {
    const { sql } = await setup();
    const plan = async (q: string, ...p: unknown[]) => (await sql.all<{ detail: string }>(`EXPLAIN QUERY PLAN ${q}`, ...p)).map((r) => r.detail).join(" | ");
    expect(await plan("SELECT COUNT(*) FROM ranked_modes WHERE mode = ?1 AND ladder > ?2", "crowd", 100)).toMatch(/ranked_modes_board/);
    expect(await plan("SELECT user_id, ladder FROM ranked_modes WHERE mode = 'crowd' AND ladder IS NOT NULL ORDER BY ladder DESC, user_id DESC LIMIT 200")).toMatch(/ranked_modes_board/);
    expect(await plan("SELECT user_id, ladder FROM ranked_modes WHERE mode = 'crowd' AND ladder IS NOT NULL ORDER BY ladder DESC, user_id DESC LIMIT 200")).not.toMatch(/TEMP B-TREE/);
  });
});

/** Runs `fn` with players' switch for `mode` (MODE_RANKS_LIVE) set to `on`, then puts it back: on since Dec 5, the off case still tested. */
async function withLive<T>(mode: keyof typeof MODE_RANKS_LIVE, on: boolean, fn: () => Promise<T> | T): Promise<T> {
  const was = MODE_RANKS_LIVE[mode];
  MODE_RANKS_LIVE[mode] = on;
  try {
    return await fn();
  } finally {
    MODE_RANKS_LIVE[mode] = was;
  }
}

describe("whether it's recorded: the setting, test servers and the kill switch", () => {
  it("on for players since Dec 5 (MODE_RANKS_LIVE); switched off, only a test server records; PAUSE_MODE_RANKS rests it everywhere", async () => {
    expect(MODE_RANKS_LIVE).toEqual({ crowd: true, squads: true });
    expect(modeRanksOn({}, "crowd", T0)).toBe(true);
    expect(modeRanksOn({}, "squads", T0)).toBe(true);
    await withLive("crowd", false, () => {
      expect(modeRanksOn({}, "crowd", T0)).toBe(false);
      expect(modeRanksOn({ ...TEST }, "crowd", T0)).toBe(true);
    });
    const paused: object = { PAUSE_MODE_RANKS: "1" };
    const pausedTest: object = { ...TEST, PAUSE_MODE_RANKS: "1" };
    expect(modeRanksOn(paused, "crowd", T0)).toBe(false);
    expect(modeRanksOn(pausedTest, "crowd", T0)).toBe(false);
  });

  it("only a public 50 v 50: matchmade, not a raid, not a Boss Battle party's, not a test switch's", () => {
    const rec = (patch: Partial<LobbyRecord>) => ({ ...newLobbyRecord("ABCDE", T0), ...patch });
    const crowd = { mode: "crowd" } as LobbyRecord["overrides"];
    expect(crowdRankedLobby(rec({ auto: { fillAt: T0 }, overrides: crowd }))).toBe(true);
    expect(crowdRankedLobby(rec({ overrides: crowd }))).toBe(false);
    expect(crowdRankedLobby(rec({ auto: { fillAt: T0 }, overrides: { mode: "crowd", raid: true } as LobbyRecord["overrides"] }))).toBe(false);
    expect(crowdRankedLobby(rec({ auto: { fillAt: T0 }, overrides: { mode: "crowd", tested: true } as LobbyRecord["overrides"] }))).toBe(false);
    expect(crowdRankedLobby(rec({ auto: { fillAt: T0 }, overrides: { mode: "classic" } as LobbyRecord["overrides"] }))).toBe(false);
    expect(crowdRankedLobby(rec({ auto: { fillAt: T0 }, overrides: crowd, party: {} as LobbyRecord["party"] }))).toBe(false);
  });

  it("the lobby says it counts (its message's `ranked`, the cost line) only with someone to compare with: never bots, your party or guests alone", () => {
    // (#1263's review, B1: the server's own rule, core crowdCounts over the entrants its results are written with.)
    const seat = { rating: 1600, rd: 80, lastAt: null };
    /** A 50 v 50 (`auto`: matchmade) with `people` seated (a matchmade party's members by its pass; `read`: their record kept), to its start. */
    const lobbyWith = (people: { read: boolean; pass?: string; shares?: string[] }[], auto = true) => {
      let now = T0;
      const inbox = new Map<string, { t: string; ranked?: true }[]>();
      const send = (id: string, m: { t: string }) => inbox.set(id, [...(inbox.get(id) ?? []), m]);
      const core = new LobbyCore(newLobbyRecord("ABCDE", now, { mode: "crowd" } as LobbyRecord["overrides"]), { now: () => now, send }, library, mulberry32(7), { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }) });
      if (auto) core.setAuto(now + 60_000);
      for (const pass of new Set(people.flatMap((p) => p.pass ?? []))) core.reserveParty(people.filter((p) => p.pass === pass).length, pass, 50_000);
      people.forEach((p, i) => {
        core.connect(undefined, `P${i + 1}`, "phone", false, 1500, undefined, `u${i + 1}`, null, null, false, p.pass ? { pass: p.pass } : {});
        if (p.read) core.keepModeSeat(`p${i + 1}`, { ...seat, ...(p.shares ? { shares: p.shares } : {}) });
      });
      if (!auto) core.message("p1", { t: "start" });
      for (let i = 0; i < 40 && core.record.phase === "lobby"; i++) {
        now += 5_000;
        if (core.nextAlarm !== null && core.nextAlarm <= now) core.alarm();
      }
      expect(core.record.phase).not.toBe("lobby");
      return (id: string) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === "lobby")?.ranked;
    };
    // Alone with bots; your own matchmade party alone; one person read among guests (no account, nothing read): nothing counts.
    expect(lobbyWith([{ read: true }])("p1")).toBeUndefined();
    const party = lobbyWith([{ read: true, pass: "PASS" }, { read: true, pass: "PASS" }]);
    expect([party("p1"), party("p2")]).toEqual([undefined, undefined]);
    const guests = lobbyWith([{ read: true }, { read: false }, { read: false }]);
    expect([guests("p1"), guests("p2"), guests("p3")]).toEqual([undefined, undefined, undefined]);
    // One real player outside the party: it counts for everyone in it.
    const one = lobbyWith([{ read: true, pass: "PASS" }, { read: true, pass: "PASS" }, { read: true }]);
    expect([one("p1"), one("p2"), one("p3")]).toEqual([true, true, true]);
    // Each person's own answer (the review of Jan 1, F1): someone whose only others are their party and an account on their device, or two
    // accounts each on a device of theirs, has nobody; nor does someone with no record. The others have each other.
    const both = lobbyWith([{ read: true, pass: "PASS", shares: ["u3"] }, { read: true, pass: "PASS" }, { read: true, shares: ["u1"] }, { read: false }]);
    expect(["p1", "p2", "p3", "p4"].map(both)).toEqual([undefined, true, true, undefined]);
    const two = lobbyWith([{ read: true, shares: ["u2", "u3"] }, { read: true, shares: ["u1"] }, { read: true, shares: ["u1"] }]);
    expect(["p1", "p2", "p3"].map(two)).toEqual([undefined, true, true]);
    // A private lobby never counts, whoever is in it.
    expect(lobbyWith([{ read: true }, { read: true }], false)("p1")).toBeUndefined();
  });
});

describe("while the lobby fills (Dec 30: the queue's word)", () => {
  it("it says it will count once someone outside your party has a record, tells everyone then, and takes it back when they leave", () => {
    const seat = { rating: 1600, rd: 80, lastAt: null };
    const inbox = new Map<string, { t: string; ranked?: true }[]>();
    const core = new LobbyCore(newLobbyRecord("ABCDE", T0, { mode: "crowd" } as LobbyRecord["overrides"]), { now: () => T0, send: (id, m) => inbox.set(id, [...(inbox.get(id) ?? []), m as { t: string }]) }, library, mulberry32(7), { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }) });
    core.setAuto(T0 + 60_000);
    const told = (id: string) => inbox.get(id)!.filter((m) => m.t === "lobby").at(-1)!.ranked;
    core.reserveParty(2, "PASS", 50_000);
    const join = (i: number, pass?: string) => {
      core.connect(undefined, `P${i}`, "phone", false, 1500, undefined, `u${i}`, null, null, false, pass ? { pass } : {});
      core.keepModeSeat(`p${i}`, seat);
    };
    join(1, "PASS");
    join(2, "PASS");
    expect([told("p1"), told("p2")]).toEqual([undefined, undefined]);
    join(3);
    expect(core.record.phase).toBe("lobby");
    expect([told("p1"), told("p2"), told("p3")]).toEqual([true, true, true]);
    core.leave("p3");
    expect([told("p1"), told("p2")]).toEqual([undefined, undefined]);
  });

  it("a record read tells only those whose own answer it changes", () => {
    const seat = { rating: 1600, rd: 80, lastAt: null };
    const sent: [string, true | undefined][] = [];
    const core = new LobbyCore(newLobbyRecord("ABCDE", T0, { mode: "crowd" } as LobbyRecord["overrides"]), { now: () => T0, send: (id, m) => void (m.t === "lobby" && sent.push([id, (m as { ranked?: true }).ranked])) }, library, mulberry32(7), { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }) });
    core.setAuto(T0 + 60_000);
    const read = (i: number, shares?: string[]) => {
      core.connect(undefined, `P${i}`, "phone", false, 1500, undefined, `u${i}`, null, null, false, {});
      sent.length = 0;
      core.keepModeSeat(`p${i}`, { ...seat, ...(shares ? { shares } : {}) });
      return [...sent];
    };
    expect(read(1)).toEqual([]);
    // (On one device with the first: still nobody for either.)
    expect(read(2, ["u1"])).toEqual([]);
    expect(read(3)).toEqual([["p1", true], ["p2", true], ["p3", true]]);
    expect(read(4)).toEqual([["p4", true]]);
  });
});

describe("the join's read (the snapshot)", () => {
  it("a stored row as it is; none: seeded from the 1 v 1 rating, else the start, never the account's Rating; no account: null", async () => {
    const { sql, user } = await setup();
    const [ann, bo, cy, di] = [await user("Ann"), await user("Bo"), await user("Cy"), await user("Di")];
    await store(sql, ann, settled(1700));
    await sql.run("UPDATE users SET rating = 1300 WHERE id = ?", bo);
    await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws) VALUES (?, 1900, 80, 30, 15, 15, 0)", cy);
    expect(await modeRecordOf(sql, ann, "crowd")).toEqual({ record: settled(1700), stored: true });
    // (The account's Rating moves in casual play, so it never seeds a rank: the audit's pass 3, #2.)
    expect(await modeRecordOf(sql, bo, "crowd")).toEqual({ record: newModeRecord("crowd"), stored: false });
    expect((await modeRecordOf(sql, bo, "crowd"))!.record.rating).toBe(RANKED_1V1.rating.start);
    expect(await modeRecordOf(sql, cy, "crowd")).toEqual({ record: newModeRecord("crowd", { duel: 1900 }), stored: false });
    expect((await modeRecordOf(sql, di, "crowd"))!.record.rating).toBe(RANKED_1V1.rating.start);
    expect(await modeRecordOf(sql, "nobody", "crowd")).toBeNull();
    // What the lobby keeps of it: the rating, its deviation and when it last moved.
    expect(modeSeatOf(settled(1700))).toEqual({ rating: 1700, rd: RANKED_1V1.rating.minRd, lastAt: T0 - MIN });
  });
});

describe("one write: the rank in the result's own batch", () => {
  it("a first counted match: Placement 1/3, the row named by this match, no rank points on the result; the change worked from the fresh row", async () => {
    const { sql, user } = await setup();
    const me = await user("Me");
    const entrants = field(3);
    const done = await recordCrowdResult(sql, me, result("AAAAA"), T0, T0 - MIN, work(entrants));
    const want = crowdRankOf("me", newModeRecord("crowd"), entrants, T0)!;
    expect(done).toEqual(want);
    expect(await row(sql, me)).toMatchObject({ games: 1, wins: 0, ladder: null, peak: null, last_at: T0, last_match: matchKey("AAAAA", T0) });
    expect((await row(sql, me))!.rating).toBeCloseTo(want.next.rating, 9);
    expect(await results(sql, me)).toEqual([{ lobby: "AAAAA", rp: null, held: 0 }]);
  });

  it("a retry never counts twice: the same result written again (a try whose answer was lost) changes nothing", async () => {
    const { sql, user } = await setup();
    const me = await user("Me");
    await store(sql, me, settled(1500));
    const first = await recordCrowdResult(sql, me, result("AAAAA"), T0, T0 - MIN, work(field(1)));
    expect(first!.change.points).toBeGreaterThan(0);
    const after = await row(sql, me);
    for (let i = 0; i < 3; i++) expect(await recordCrowdResult(sql, me, result("AAAAA"), T0, T0 - MIN, work(field(1)))).not.toBeNull();
    expect(await row(sql, me)).toEqual(after);
    expect(await results(sql, me)).toEqual([{ lobby: "AAAAA", rp: first!.change.points, held: 0 }]);
    expect(after!.ladder).toBe(settled(1500).ladder! + first!.change.points!);
  });

  /** A database whose next read of `id`'s rank first lets another write land (another match of theirs ending at that moment). */
  function racing(sql: Sql, cut: (q: string) => boolean, between: () => Promise<unknown>, times = 1): Sql {
    let left = times;
    return {
      ...sql,
      first: async (q, ...p) => {
        const got = await sql.first(q, ...p);
        if (left > 0 && cut(q)) {
          left--;
          await between();
        }
        return got as never;
      },
    };
  }
  const isRankRead = (q: string) => q.includes("FROM users u LEFT JOIN ranked_1v1");

  for (const order of ["the earlier match first", "the later match first"] as const) {
    it(`two of a player's matches ending close together both count, ${order}; last_at never moves back`, async () => {
      const { sql, user } = await setup();
      const me = await user("Me");
      await store(sql, me, settled(1500));
      const [early, late] = [{ lobby: "AAAAA", at: T0 }, { lobby: "BBBBB", at: T0 + MIN }];
      const [first, second] = order === "the earlier match first" ? [early, late] : [late, early];
      // The first's write reads the row, then the second lands whole before the first writes: its write misses, reads again, counts.
      const raced = racing(sql, isRankRead, () => recordCrowdResult(sql, me, result(second.lobby, 1), second.at, T0 - 10 * MIN, work(field(1))));
      await recordCrowdResult(raced, me, result(first.lobby, 1), first.at, T0 - 10 * MIN, work(field(1)));
      const r = (await row(sql, me))!;
      expect(r.games).toBe(22);
      expect(r.wins).toBe(4);
      expect(r.last_at).toBe(late.at);
      expect(r.last_match).toBe(matchKey(first.lobby, first.at));
      // Both results in, each with its own rank points; the ladder moved by both.
      const rows = await results(sql, me);
      expect(rows.map((x) => x.lobby).sort()).toEqual(["AAAAA", "BBBBB"]);
      expect(r.ladder).toBe(settled(1500).ladder! + rows.reduce((t, x) => t + x.rp!, 0));
      expect(rows.every((x) => x.rp! > 0)).toBe(true);
    });
  }

  it("a record that keeps changing under every try: nothing written, and it throws (the room keeps it and tries again later)", async () => {
    const { sql, user } = await setup();
    const me = await user("Me");
    await store(sql, me, settled(1500));
    let k = 0;
    const raced = racing(sql, isRankRead, () => sql.run("UPDATE ranked_modes SET games = games + 1 WHERE user_id = ?", me).then(() => k++), 10);
    await expect(recordCrowdResult(raced, me, result("AAAAA"), T0, T0 - MIN, work(field(1)), 3)).rejects.toThrow(/couldn't be written/);
    expect(k).toBe(3);
    expect(await results(sql, me)).toEqual([]);
    expect((await row(sql, me))!.last_match).toBeNull();
  });

  it("the placements: the third places them from the hidden rating; then the match's rank points, on the result too; a 1st counts as a win", async () => {
    const { sql, user } = await setup();
    const me = await user("Me");
    for (const [i, lobby] of ["AAAAA", "BBBBB", "CCCCC"].entries()) await recordCrowdResult(sql, me, result(lobby, 1), T0 + i * MIN, T0 + i * MIN - 1, work(field(1)));
    const placed = (await row(sql, me))!;
    expect(placed.games).toBe(MODE_RANKS.crowd.placements);
    expect(placed.ladder).toBe(placeLadder(placed.rating, modeRankSettings("crowd")));
    expect(placed.peak).toBe(placed.ladder);
    expect(placed.wins).toBe(3);
    expect((await results(sql, me)).map((x) => x.rp)).toEqual([null, null, null]);
    const done = (await recordCrowdResult(sql, me, result("DDDDD", 10), T0 + 5 * MIN, T0 + 5 * MIN - 1, work(field(10))))!;
    expect(done.change.points).toBeLessThan(0);
    expect((await row(sql, me))!.ladder).toBe(placed.ladder! + done.change.points!);
    expect((await results(sql, me)).at(-1)!.rp).toBe(done.change.points);
  });

  it("fair play's hold, and nobody to compare with: the result alone, no rank row, no rank points", async () => {
    const { sql, user } = await setup();
    const [held, alone] = [await user("Held"), await user("Alone")];
    await store(sql, held, settled(1500));
    const before = await row(sql, held);
    expect(await recordCrowdResult(sql, held, { ...result("AAAAA"), held: true }, T0, T0 - MIN, work(field(1), { held: true }))).toBeNull();
    expect(await row(sql, held)).toEqual(before);
    expect(await results(sql, held)).toEqual([{ lobby: "AAAAA", rp: null, held: 1 }]);
    // Only bots (none listed) and no one else real: no rank change, and no placement match.
    expect(await recordCrowdResult(sql, alone, result("AAAAA"), T0, T0 - MIN, work([{ id: "me", record: settled(1500), party: null, place: 1, perMoveAt: [], left: false }]))).toBeNull();
    expect(await row(sql, alone)).toBeNull();
    expect(await results(sql, alone)).toEqual([{ lobby: "AAAAA", rp: null, held: 0 }]);
  });

  it("an account deleted before its result is written: nothing, and no endless retry", async () => {
    const { sql } = await setup();
    expect(await recordCrowdResult(sql, "gone", result("AAAAA"), T0, T0 - MIN, work(field(1)))).toBeNull();
    expect(await sql.first("SELECT 1 FROM ranked_modes")).toBeNull();
    expect(await sql.first("SELECT 1 FROM results")).toBeNull();
  });
});

describe("small 50 v 50s' daily limit (SMALL_CROWD)", () => {
  const HOUR = 60 * MIN;
  const { opponents, pointsPerDay, windowHours } = SMALL_CROWD;
  const SMALL = opponents - 1;
  const codes = ["AAAAA", "BBBBB", "CCCCC", "DDDDD", "EEEEE", "FFFFF"];
  /** "me" wins a match against `n` others that ended at `at`; `place` otherwise. */
  const play = (sql: Sql, me: string, k: number, at: number, n = SMALL, place = 1) => recordCrowdResult(sql, me, result(codes[k]!, place), at, at - MIN, work(field(place, n)));
  const start = async () => {
    const { sql, user } = await setup();
    const me = await user("Me");
    await store(sql, me, settled(1500));
    return { sql, me };
  };
  const given = async (sql: Sql, me: string) => (await results(sql, me)).reduce((t, x) => t + (x.rp ?? 0), 0);

  it("9 opponents: at most +40 together, on the result, the ladder and the screen's answer; the match still counts and the hidden rating moves", async () => {
    const { sql, me } = await start();
    for (let k = 0; k < 4; k++) await play(sql, me, k, T0 + k * MIN);
    expect(await given(sql, me)).toBe(pointsPerDay);
    const r = (await row(sql, me))!;
    expect(r.ladder).toBe(settled(1500).ladder! + pointsPerDay);
    expect(r.games).toBe(24);
    const rating = r.rating;
    expect(await gameRankOf(sql, me, codes[3], T0 - MIN, T0 + HOUR)).toMatchObject({ counted: true, rp: 0, limited: true });
    await play(sql, me, 4, T0 + 5 * MIN);
    expect((await row(sql, me))!.rating).toBeGreaterThan(rating);
  });

  it("10 opponents: no limit, before or after the small matches reached theirs, and they use none of it", async () => {
    const { sql, me } = await start();
    for (let k = 0; k < 4; k++) await play(sql, me, k, T0 + k * MIN, opponents);
    expect(await given(sql, me)).toBeGreaterThan(pointsPerDay);
    const big = await given(sql, me);
    expect((await gameRankOf(sql, me, codes[3], T0 - MIN, T0 + HOUR))!.limited).toBeUndefined();
    const small = (await play(sql, me, 4, T0 + 5 * MIN))!;
    expect(small.change.points).toBeGreaterThan(0);
    expect((await gameRankOf(sql, me, codes[4], T0 - MIN, T0 + HOUR))!.limited).toBeUndefined();
    expect(await given(sql, me)).toBe(big + small.change.points!);
  });

  it("10 opponents, one of them gone before the end: a small match, and the line says so; a row from before the count reads as it did", async () => {
    const { sql, me } = await start();
    const quit = (k: number, at: number) => recordCrowdResult(sql, me, result(codes[k]!, 1), at, at - MIN, work(field(1, opponents).map((e) => (e.place === opponents + 1 ? { ...e, left: true } : e))));
    for (let k = 0; k < 3; k++) await quit(k, T0 + k * MIN);
    expect(await given(sql, me)).toBe(pointsPerDay);
    expect((await gameRankOf(sql, me, codes[2], T0 - MIN, T0 + HOUR))!.limited).toBe(true);
    // (Rank Protection's own number is all ten, as before.)
    expect(await sql.all("SELECT DISTINCT rp_opponents, rp_stayed FROM results WHERE user_id = ?", me)).toEqual([{ rp_opponents: opponents, rp_stayed: opponents - 1 }]);
    // Nobody gone: a big match, whatever the small ones gave, and no line.
    expect((await play(sql, me, 3, T0 + 5 * MIN, opponents))!.change.points).toBeGreaterThan(0);
    expect((await gameRankOf(sql, me, codes[3], T0 - MIN, T0 + HOUR))!.limited).toBeUndefined();
    // Rows written before the count was kept: all their opponents, so these ten are big matches and use none of the limit.
    await sql.run("UPDATE results SET rp_stayed = NULL WHERE user_id = ?", me);
    expect((await play(sql, me, 4, T0 + 6 * MIN))!.change.points).toBeGreaterThan(0);
  });

  it("a loss counts in full at the limit, and makes room for what it took", async () => {
    const { sql, me } = await start();
    for (let k = 0; k < 3; k++) await play(sql, me, k, T0 + k * MIN);
    expect(await given(sql, me)).toBe(pointsPerDay);
    const lost = (await play(sql, me, 3, T0 + 4 * MIN, SMALL, 10))!.change.points!;
    expect(lost).toBeLessThan(0);
    expect(await given(sql, me)).toBe(pointsPerDay + lost);
    expect((await gameRankOf(sql, me, codes[3], T0 - MIN, T0 + HOUR))!.limited).toBeUndefined();
    await play(sql, me, 4, T0 + 5 * MIN);
    await play(sql, me, 5, T0 + 6 * MIN);
    expect(await given(sql, me)).toBe(pointsPerDay);
  });

  it("two matches ending at the same moment: whichever is written first, never more than the limit together", async () => {
    const { sql, me } = await start();
    await play(sql, me, 0, T0);
    await play(sql, me, 1, T0 + MIN, SMALL, 4);
    const before = await given(sql, me);
    expect(before).toBeLessThan(pointsPerDay);
    const at = T0 + 2 * MIN;
    // (The other lands whole at each point of this one's try: after its own row is read, and after the day's points are.)
    for (const [i, cut] of [(q: string) => q.includes("FROM users u LEFT JOIN ranked_1v1"), (q: string) => q.includes("rp_opponents) <")].entries()) {
      const w = await start();
      await play(w.sql, w.me, 0, T0);
      await play(w.sql, w.me, 1, T0 + MIN, SMALL, 4);
      let left = 1;
      const raced: Sql = {
        ...w.sql,
        first: async (q, ...p) => {
          const got = await w.sql.first(q, ...p);
          if (left > 0 && cut(q)) {
            left--;
            await play(w.sql, w.me, 2, at);
          }
          return got as never;
        },
      };
      await play(raced, w.me, 3, at);
      expect(left, `case ${i}`).toBe(0);
      expect(await given(w.sql, w.me), `case ${i}`).toBe(pointsPerDay);
      expect((await row(w.sql, w.me))!.games, `case ${i}`).toBe(24);
    }
    // (One that ended earlier but is written later is held to the same limit.)
    await play(sql, me, 2, at);
    await play(sql, me, 3, at - 30_000);
    expect(await given(sql, me)).toBe(pointsPerDay);
  });

  it("a match after the 24 hours earns again; one just inside them doesn't", async () => {
    const { sql, me } = await start();
    for (let k = 0; k < 3; k++) await play(sql, me, k, T0);
    const end = T0 + windowHours * HOUR;
    expect((await play(sql, me, 3, end - 1))!.change.points).toBe(0);
    const next = (await play(sql, me, 4, end))!;
    expect(next.change.points).toBeGreaterThan(0);
    expect((await gameRankOf(sql, me, codes[4], T0, end))!.limited).toBeUndefined();
  });
});

describe("leaving mid-match", () => {
  const leaver = (place = 10) => field(place, 9, { left: true });

  it("after the placements: the loss, then LEAVES.leaveRp more, on the result's rank points and as a mark (mode crowd), once", async () => {
    const { sql, user } = await setup();
    const me = await user("Me");
    await store(sql, me, settled(1500));
    const plain = crowdRankOf("me", settled(1500), leaver(), T0)!;
    const done = (await recordCrowdResult(sql, me, result("AAAAA", 10), T0, T0 - MIN, work(leaver(), { leave: true })))!;
    expect(done.change.points).toBe(plain.change.points! - LEAVES.leaveRp);
    expect((await row(sql, me))!.ladder).toBe(settled(1500).ladder! + plain.change.points! - LEAVES.leaveRp);
    expect((await results(sql, me))[0]!.rp).toBe(done.change.points);
    const marks = await sql.all("SELECT match_id, at, mode, kind, games, rp FROM ranked_conduct WHERE user_id = ?", me);
    expect(marks).toEqual([{ match_id: matchKey("AAAAA", T0), at: T0, mode: "crowd", kind: "leave", games: 21, rp: LEAVES.leaveRp }]);
    // Again (a retry): nothing more.
    await recordCrowdResult(sql, me, result("AAAAA", 10), T0, T0 - MIN, work(leaver(), { leave: true }));
    expect(await sql.all("SELECT rp FROM ranked_conduct WHERE user_id = ?", me)).toEqual([{ rp: LEAVES.leaveRp }]);
    // A 50 v 50's mark is never 1 v 1's: its lockouts and window count 1 v 1's own.
    expect(await marksOf(sql, me)).toEqual([]);
  });

  it("in the placements (the one that completes them too), held, or with PAUSE_LEAVE_PENALTIES: no fee; marked unless the penalties are off", async () => {
    const { sql, user } = await setup();
    const [fresh, third, held, off] = [await user("Fresh"), await user("Third"), await user("Held"), await user("Off")];
    await store(sql, third, { ...newModeRecord("crowd"), games: 2 });
    await store(sql, held, settled(1500));
    await store(sql, off, settled(1500));
    const write = (id: string, more: Partial<CrowdRankWork>, r = result("AAAAA", 10)) => recordCrowdResult(sql, id, r, T0, T0 - MIN, work(leaver(), { leave: true, ...more }));
    expect((await write(fresh, {}))!.change.points).toBeNull();
    expect((await write(third, {}))!.change.placed).toBe(true);
    expect((await row(sql, third))!.ladder).toBe(placeLadder((await row(sql, third))!.rating, modeRankSettings("crowd")));
    expect(await write(held, { held: true }, { ...result("AAAAA", 10), held: true })).toBeNull();
    const plain = crowdRankOf("me", settled(1500), leaver(), T0)!;
    expect((await write(off, { penalties: false }))!.change.points).toBe(plain.change.points);
    const rp = async (id: string) => (await sql.all<{ rp: number }>("SELECT rp FROM ranked_conduct WHERE user_id = ?", id)).map((m) => m.rp);
    expect(await rp(fresh)).toEqual([0]);
    expect(await rp(third)).toEqual([0]);
    expect(await rp(held)).toEqual([0]);
    expect(await rp(off)).toEqual([]);
  });

  it("nobody to compare with (a party of friends with bots, or a held player alone): no mark, so such leaves never lock 50 v 50 (#1252's review, F2)", async () => {
    const { sql, user } = await setup();
    const [me, held] = [await user("Me"), await user("Held")];
    await store(sql, me, settled(1500));
    await store(sql, held, settled(1500));
    // Me and a friend in one party; the other 98 seats bots (not listed). Party members aren't in each other's field.
    const friends: CrowdEntrant[] = [
      { id: "me", record: settled(1500), party: "P1", place: 2, perMoveAt: [], left: true },
      { id: "o0", record: settled(1500), party: "P1", place: 1, perMoveAt: [], left: false },
    ];
    expect(crowdRankOf("me", settled(1500), friends, T0)).toBeNull();
    const lobbies = ["AAAAA", "BBBBB", "CCCCC", "DDDDD", "EEEEE", "FFFFF", "GGGGG", "HHHHH", "JJJJJ"];
    expect(lobbies.length).toBeGreaterThan(LEAVES.lockAt);
    for (const [i, code] of lobbies.entries()) {
      expect(await recordCrowdResult(sql, me, result(code, 2), T0 + i * MIN, T0 + i * MIN - MIN, work(friends, { leave: true }))).toBeNull();
    }
    expect(await results(sql, me)).toHaveLength(lobbies.length);
    expect(await sql.all("SELECT 1 FROM ranked_conduct WHERE user_id = ?", me)).toEqual([]);
    expect((await rankedLeaves(sql, me, T0 + lobbies.length * MIN, "crowd")).lockedUntil).toBeNull();
    // Held with nobody to compare with: no mark either (held with a field is marked: the case above).
    const alone: CrowdEntrant[] = [{ id: "me", record: settled(1500), party: null, place: 1, perMoveAt: [], left: true }];
    expect(await recordCrowdResult(sql, held, { ...result("AAAAA", 1), held: true }, T0, T0 - MIN, work(alone, { leave: true, held: true }))).toBeNull();
    expect(await sql.all("SELECT 1 FROM ranked_conduct WHERE user_id = ?", held)).toEqual([]);
  });
});

describe("the entrants, from the lobby's own record", () => {
  it("everyone whose record was read: placed, a leaver at their result's place (the place part only), unplaced ahead; early leavers and bots out; parties", () => {
    const window = (after: number | null, perMove: number) => ({ after, perMove, moves: 14 });
    const players = [
      { id: "p1", isBot: false, placement: 1, perMoveAt: [window(CROWD_CUTS[0]!.after, 0.5), window(null, 0.7)] },
      { id: "p2", isBot: false, placement: 60, perMoveAt: [window(CROWD_CUTS[0]!.after, 1.5)] },
      { id: "p3", isBot: false, placement: null, perMoveAt: [] },
      { id: "rb1", isBot: true, placement: 5, perMoveAt: [] },
    ];
    const seat = { rating: 1600, rd: 90, lastAt: T0 };
    const rec = {
      modes: { p1: seat, p2: seat, p3: seat, p4: seat, p5: seat, p6: seat },
      runner: { state: { players } } as unknown as LobbyRecord["runner"],
      placements: { p1: 1 },
      left: [
        { id: "p4", name: "D", token: "t", how: "resigned", at: T0, result: { placement: 40 } },
        { id: "p5", name: "E", token: "t", how: "early", at: T0, result: null },
        { id: "p6", name: "F", token: "t", how: "away", at: T0, result: { placement: 30 } },
      ] as unknown as LobbyRecord["left"],
      crowdParties: { PASS1: { size: 2, ids: ["p1", "p2"], until: T0 }, PASS2: { size: 1, ids: ["p3"], until: T0 } },
    };
    const e = crowdEntrantsOf(rec);
    expect(e.map((x) => [x.id, x.place, x.left, x.party])).toEqual([
      ["p1", 1, false, "PASS1"],
      ["p2", 60, false, "PASS1"],
      ["p3", 0, false, null],
      ["p4", 40.5, true, null],
      ["p6", 30.5, true, null],
    ]);
    // (A stayer cut at the leaver's own place, at a later cut: ahead of the one who quit, never equal. The review of #1111, S2.)
    const stayer = { ...e[1]!, id: "p7", party: null, place: 40 };
    expect(crowdPairScore(stayer, e[3]!)).toBe(1);
    expect(e[0]!.perMoveAt).toEqual(players[0]!.perMoveAt);
    expect(e[3]!.perMoveAt).toEqual([]);
    expect(e[0]!.record).toEqual({ rating: 1600, rd: 90, games: 0, wins: 0, ladder: null, peak: null, lastAt: T0 });
  });
});

describe("the account's data", () => {
  async function withRanks() {
    const { sql, user } = await setup();
    const ann = await user("Ann");
    await store(sql, ann, settled(1500));
    await recordCrowdResult(sql, ann, result("AAAAA", 10), T0, T0 - MIN, work(field(10, 9, { left: true }), { leave: true }));
    return { sql, ann };
  }

  it("the download: each mode's rank and its last match; the mark with its mode; each result's rank points", async () => {
    const { sql, ann } = await withRanks();
    const u = (await sql.first<{ id: string; name: string; email: string | null }>("SELECT * FROM users WHERE id = ?", ann))!;
    const d = (await accountDownload(sql, u as never, T0)) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(d.modeRanks.ranks).toMatchObject([{ mode: "crowd", games: 21, last_match: matchKey("AAAAA", T0) }]);
    expect(d.ranked1v1.leaves).toMatchObject([{ game: matchKey("AAAAA", T0), mode: "crowd", kind: "leave", rp: LEAVES.leaveRp }]);
    expect(d.results[0].rp).toBeLessThan(0);
  });

  it("deleting: the rank and the mark go; the result stays as nobody's without its rank points", async () => {
    const { sql, ann } = await withRanks();
    const u = (await sql.first("SELECT * FROM users WHERE id = ?", ann)) as never;
    await deleteAccount(sql, u, T0);
    expect(await sql.first("SELECT 1 FROM ranked_modes")).toBeNull();
    expect(await sql.first("SELECT 1 FROM ranked_conduct")).toBeNull();
    expect(await sql.all("SELECT rp FROM results")).toEqual([{ rp: null }]);
  });

});

describe("the ladder, the profile and the results screen", () => {
  async function ladderWorld() {
    const { sql, d1, user } = await setup();
    const ids: string[] = [];
    for (const [i, rating] of [1900, 1700, 1500].entries()) {
      const id = await user(`P${i}`);
      ids.push(id);
      await store(sql, id, settled(rating));
    }
    const unplaced = await user("New");
    await store(sql, unplaced, { ...newModeRecord("crowd"), games: 2 });
    return { sql, d1, ids, unplaced };
  }

  it("GET /api/ladder?mode=50v50: only while recorded; its placed players in ladder order, each place and rank its own", async () => {
    const { d1, ids } = await ladderWorld();
    const ask = async (env: object) => handleLadder(new Request("https://x/api/ladder?mode=50v50"), { DB: d1, ...env } as never, T0);
    expect((await withLive("crowd", false, () => ask({})))!.status).toBe(404);
    expect((await ask({}))!.status).toBe(200);
    expect((await ask({ ...TEST, PAUSE_MODE_RANKS: "1" }))!.status).toBe(404);
    const a = (await (await ask(TEST))!.json()) as { mode: string; total: number; rows: { uid: string; place: number; games: number; wins: number; rank: { ladder: number } }[] };
    expect(a.mode).toBe("50v50");
    expect(a.total).toBe(3);
    expect(a.rows.map((r) => [r.uid, r.place, r.games, r.wins])).toEqual(ids.map((id, i) => [id, i + 1, 20, 2]));
    expect(a.rows[0]!.rank.ladder).toBe(settled(1900).ladder);
  });

  it("the profile's 50 v 50 entry (rank, matches, 1st places, peak) and its recent rows' rank points, only while recorded", async () => {
    const { sql, ids } = await ladderWorld();
    await recordCrowdResult(sql, ids[2]!, result("AAAAA", 1), T0, T0 - MIN, work(field(1)));
    const on = (await publicProfile(sql, ids[2]!, T0, undefined, { modeRanks: true }))!;
    expect(on.crowdRank).toEqual(await modeSummary(sql, ids[2]!, "crowd", T0));
    expect(on.crowdRank).toMatchObject({ games: 21, wins: 3 });
    expect(on.crowdRank!.peak!.ladder).toBe((await row(sql, ids[2]!))!.ladder);
    expect(on.recent[0]!.rp).toBeGreaterThan(0);
    const off = (await publicProfile(sql, ids[2]!, T0))!;
    expect(off.crowdRank).toBeNull();
    expect(off.recent[0]!.rp).toBeNull();
    // Banned: none, as 1 v 1's.
    await setCase(sql, ids[2]!, "banned", "admin:test", "a test", T0);
    expect((await publicProfile(sql, ids[2]!, T0, undefined, { modeRanks: true }))!.crowdRank).toBeNull();
  });

  it("a recent row reads ranked when the match moved your 50 v 50 rank, though the older rating's flag says no (under 30 people; Dec 30), a placement match too", async () => {
    const { sql, user } = await setup();
    const ann = await user("Ann");
    const few = (lobby: string) => ({ ...result(lobby), ranked: false });
    const play = (lobby: string, at: number, entrants: CrowdEntrant[]) => recordCrowdResult(sql, ann, few(lobby), at, at - 1, work(entrants));
    await play("AAAAA", T0, field(1, 1));
    await play("BBBBB", T0 + MIN, [field(1)[0]!]);
    await sql.run("UPDATE ranked_modes SET games = 20, ladder = 900 WHERE user_id = ?", ann);
    await play("CCCCC", T0 + 2 * MIN, field(1, 1));
    const recent = async (modeRanks: boolean) => (await publicProfile(sql, ann, T0 + 3 * MIN, undefined, { modeRanks }))!.recent.map((r) => [r.ranked, r.rp !== null]);
    // (Newest first: rank points; nobody to compare with; a placement match.)
    expect(await recent(true)).toEqual([[true, true], [false, false], [true, false]]);
    expect(await recent(false)).toEqual([[false, false], [false, false], [false, false]]);
    // The older rating stays where it was.
    expect((await sql.first<{ rating: number | null }>("SELECT rating FROM users WHERE id = ?", ann))!.rating).toBeNull();
  });

  it("your own profile (GET /api/me, R2): each mode's entry and its leave standing, only for a mode the caller says is recorded", async () => {
    const { sql, ids } = await ladderWorld();
    const user = (await sql.first<Parameters<typeof profile>[1]>("SELECT * FROM users WHERE id = ?", ids[2]!))!;
    const on = await profile(sql, user, undefined, { modes: { crowd: true, squads: true } });
    expect(on.crowdRank).toEqual(await modeSummary(sql, ids[2]!, "crowd", Date.now()));
    expect(on.squadsRank).toMatchObject({ games: 0, wins: 0, peak: null });
    expect(on.modeLeaves.crowd).toMatchObject({ marks: 0, lockedUntil: null });
    expect(on.modeLeaves.squads).toMatchObject({ marks: 0 });
    const off = await profile(sql, user, undefined, { modes: { crowd: false } });
    expect([off.crowdRank, off.squadsRank, off.modeLeaves.crowd, off.modeLeaves.squads]).toEqual([null, null, null, null]);
    // (The leave rules resting, PAUSE_LEAVE_PENALTIES: the ranks still, no standing.)
    const rest = await profile(sql, user, undefined, { modes: { crowd: true }, leaves: false });
    expect(rest.crowdRank).not.toBeNull();
    expect(rest.modeLeaves.crowd).toBeNull();
  });

  it("the results screen's answer: the rank now, whether this match counted (until the next one does) and its rank points", async () => {
    const { sql, ids, unplaced } = await ladderWorld();
    const me = ids[1]!;
    expect(await gameRankOf(sql, me, "AAAAA", T0 - MIN, T0)).toBeNull();
    const done = (await recordCrowdResult(sql, me, result("AAAAA", 1), T0, T0 - MIN, work(field(1))))!;
    const a = (await gameRankOf(sql, me, "AAAAA", T0 - MIN, T0))!;
    expect(a).toMatchObject({ mode: "50v50", counted: true, rp: done.change.points });
    expect(a.rank.ladder).toBe(done.next.ladder);
    await recordCrowdResult(sql, me, result("BBBBB", 1), T0 + MIN, T0, work(field(1)));
    expect(await gameRankOf(sql, me, "AAAAA", T0 - MIN, T0)).toMatchObject({ counted: false, rp: null });
    // The match that completes the placements: counted, no rank points, and the rank it placed them at.
    await recordCrowdResult(sql, unplaced, result("CCCCC", 1), T0, T0 - MIN, work(field(1)));
    expect(await gameRankOf(sql, unplaced, "CCCCC", T0 - MIN, T0)).toMatchObject({ counted: true, rp: null, rank: { placement: null } });
    // Not a 50 v 50's result, or not written: none.
    await recordResult(sql, me, { mode: "boss", online: true, placement: 1, players: 50, lobby: "DDDDD" }, T0, { since: T0 - 1 });
    expect(await gameRankOf(sql, me, "DDDDD", T0 - MIN, T0)).toBeNull();
    expect(await gameRankOf(sql, me, "bad!", T0 - MIN, T0)).toBeNull();
  });
});
