import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, FAIRPLAY, crowdRankOf, modeSettings, mulberry32, type CrowdEntrant, type ModeRecord } from "@chessroyale/core";
import { createGuest, ensureSchema, type Sql } from "../src/accounts.ts";
import { setCase } from "../src/fairplay.ts";
import { oneSidedPairs } from "../src/fairplay-pairs.ts";
import { LobbyCore, crowdEntrantsOf, newLobbyRecord, type LobbyRecord } from "../src/lobby.ts";
import { recordCrowdResult, sharedDeviceAccounts } from "../src/mode-ranks.ts";
import { library } from "./lobby-fixture.ts";
import { memoryDb } from "./memory-db.ts";

/** The review of claude/anticheat-not-engines at 80e43f42c: probes, made-up players only. F1 and F2 fail there. */
const T0 = 1_800_000_000_000;
const MIN = 60_000;
const DAY = 86_400_000;
const seat = { rating: 1600, rd: 80, lastAt: null };

/** A matchmade 50 v 50 of `people` (their party's pass, who they share a device with), to its start: each one's own word on `ranked`. */
function lobbyWith(people: { pass?: string; shares?: string[] }[]) {
  let now = T0;
  const inbox = new Map<string, { t: string; ranked?: true }[]>();
  const core = new LobbyCore(newLobbyRecord("ABCDE", now, { mode: "crowd" } as LobbyRecord["overrides"]), { now: () => now, send: (id: string, m: { t: string }) => inbox.set(id, [...(inbox.get(id) ?? []), m]) } as never, library, mulberry32(7), { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }) });
  core.setAuto(now + 60_000);
  for (const pass of new Set(people.flatMap((p) => p.pass ?? []))) core.reserveParty(people.filter((p) => p.pass === pass).length, pass, 50_000);
  people.forEach((p, i) => {
    core.connect(undefined, `P${i + 1}`, "phone", false, 1500, undefined, `u${i + 1}`, null, null, false, p.pass ? { pass: p.pass } : {});
    core.keepModeSeat(`p${i + 1}`, { ...seat, ...(p.shares ? { shares: p.shares } : {}) });
  });
  for (let i = 0; i < 40 && core.record.phase === "lobby"; i++) {
    now += 5_000;
    if (core.nextAlarm !== null && core.nextAlarm <= now) core.alarm();
  }
  const entrants = crowdEntrantsOf({ ...core.record, runner: null, humans: core.record.humans });
  return { entrants, told: (id: string) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === "lobby")?.ranked };
}
const fresh: ModeRecord = { rating: 1600, rd: 60, games: 20, wins: 2, ladder: 500, peak: 500, lastAt: T0 - MIN };

describe("F1: someone with an empty field in a match that counts for the others", () => {
  it.each([
    ["one party mate, and someone they share a device with", [{ pass: "PASS", shares: ["u3"] }, { pass: "PASS" }, { shares: ["u1"] }]],
    ["two people, each on a different device of theirs", [{ shares: ["u2", "u3"] }, { shares: ["u1"] }, { shares: ["u1"] }]],
  ])("%s: what they're told equals what is written", (_, people) => {
    const { entrants, told } = lobbyWith(people);
    const moves = ["p1", "p2", "p3"].map((id) => crowdRankOf(id, fresh, entrants, T0) !== null);
    expect(moves).toEqual([false, true, true]);
    expect(["p1", "p2", "p3"].map((id) => !!told(id))).toEqual(moves);
  });
});

async function pair() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const cheat = (await createGuest(sql, T0 - 100 * DAY, "Cheat")).user.id;
  const ann = (await createGuest(sql, T0 - 100 * DAY, "Ann")).user.id;
  await sql.run("INSERT INTO ranked_modes (user_id, mode, rating, rd, games, wins, ladder, peak, last_at) VALUES (?, 'crowd', 1500, 80, 20, 2, 500, 500, ?)", ann, T0);
  const device = (u: string, first: number, last: number) =>
    sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('home', ?, ?, ?) ON CONFLICT (device, user_id) DO UPDATE SET last_seen = excluded.last_seen", u, first, last);
  return { sql, cheat, ann, device };
}
const crowd = (place: Record<string, number>, shares: Record<string, string[]> = {}): CrowdEntrant[] =>
  Object.entries(place).map(([id, p]) => ({ id, record: { ...fresh, rating: 1500 }, party: null, place: p, perMoveAt: [], left: false, ...(shares[id] ? { shares: shares[id] } : {}) }));
const owed = (sql: Sql, u: string) => sql.all<{ points: number }>("SELECT points FROM rank_protection WHERE user_id = ?", u);

describe("F2: who was measured in the match, and who is given points back after the ban", () => {
  const write = (sql: Sql, ann: string, cheat: string, shares: Record<string, string[]>) => {
    const entrants = crowd({ me: 9, cheat: 1, ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`o${i}`, i + 2])) }, shares);
    return Promise.all([
      recordCrowdResult(sql, ann, { mode: "crowd", online: true, placement: 90, players: 100, lobby: "ABCDE", ranked: true }, T0, T0 - MIN, { playerId: "me", entrants, leave: false, penalties: true, held: false }),
      sql.run("INSERT INTO results (user_id, mode, online, placement, players, played_at, lobby, ranked) VALUES (?, 'crowd', 1, 1, 100, ?, 'ABCDE', 1)", cheat, T0),
    ]);
  };

  it("not on one device for 60 days at the match, so measured against them; on it again a week later: still paid", async () => {
    const { sql, cheat, ann, device } = await pair();
    await device(cheat, T0 - 90 * DAY, T0);
    await device(ann, T0 - 90 * DAY, T0 - 60 * DAY);
    const shares = await sharedDeviceAccounts(sql, ann, T0);
    expect(shares).toEqual([]);
    const [done] = await write(sql, ann, cheat, {});
    expect(done!.change.points).toBeLessThan(0);
    expect(done!.change.opponents).toBe(7);
    await device(ann, T0 - 90 * DAY, T0 + 7 * DAY);
    await setCase(sql, cheat, "banned", "admin:someone", "engine use", T0 + 8 * DAY);
    expect(await owed(sql, ann)).toHaveLength(1);
  });

  it("control: on one device then, left out of the match, nothing owed", async () => {
    const { sql, cheat, ann, device } = await pair();
    await device(cheat, T0 - 90 * DAY, T0);
    await device(ann, T0 - 90 * DAY, T0 - DAY);
    expect(await sharedDeviceAccounts(sql, ann, T0)).toEqual([cheat]);
    const [done] = await write(sql, ann, cheat, { me: ["cheat"] });
    expect(done!.change.opponents).toBe(6);
    await setCase(sql, cheat, "banned", "admin:someone", "engine use", T0 + 8 * DAY);
    expect(await owed(sql, ann)).toEqual([]);
  });
});

describe("note N1: what stays under the pair rule (passes: it shows the gap)", () => {
  it("one account fed 14 wins each by 10 others: 140 wins, and no pair is listed", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const main = (await createGuest(sql, T0 - 60 * DAY, "Main")).user.id;
    for (let k = 0; k < 10; k++) {
      const alt = (await createGuest(sql, T0 - 60 * DAY, `Alt ${k}`)).user.id;
      for (let g = 0; g < FAIRPLAY.duel.pairs.minGames - 1; g++)
        await sql.run(
          "INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, pre, white_points, black_points, nonce) VALUES (?, ?, ?, 'blitz', '1-0', 'resign', '', '', ?, ?, ?, 12, -12, 'n')",
          `A${k}-${g}`, main, alt, T0 - DAY * (g + 1) - MIN, T0 - DAY * (g + 1) + k, JSON.stringify({ w: { r: 1500, rd: 60 }, b: { r: 1500, rd: 60 } }),
        );
    }
    expect(await oneSidedPairs(sql, T0)).toEqual([]);
  });
});
