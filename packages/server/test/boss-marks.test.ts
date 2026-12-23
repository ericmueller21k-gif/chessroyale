import { describe, expect, it, vi } from "vitest";
import { BOSS_DIFFICULTY } from "@chessroyale/core";
import { createGuest, ensureSchema, publicProfile, recordResult, type MatchResult } from "../src/accounts.ts";
import { bossMarks, bossMarksOf, difficultyOfLevel } from "../src/boss-marks.ts";
import { recordBossBattle } from "../src/fairplay-bosses.ts";
import { towerResponse } from "../src/tower.ts";
import { memoryDb } from "./memory-db.ts";

vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));

/**
 * The boss tiles' marks and the profile's best tower floor (Dec 3, the retention review's problem 7; docs/decisions/2026-12-03-boss-marks.md):
 * a boss is beaten by any win on his results rows; his difficulty is the hardest Boss alone win fair play's boss rows kept (its Maia
 * rating); GET /api/tower carries them; the public profile shows the best floor of solo and party, none for a banned or boss-flagged player.
 */
const maia = (id: string) => BOSS_DIFFICULTY.find((d) => d.id === id)!.maia;
const boss = (bossId: string, teamWon: boolean | null, online = false): MatchResult => ({ mode: "boss", online, placement: 1, players: online ? 8 : 1, teamWon, bossId });

async function world() {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const user = (await createGuest(sql, 1000, "Climber")).user;
  return { sql, user };
}

describe("boss marks", () => {
  it("a level is a difficulty only when it's one of Boss alone's Maia ratings", () => {
    expect(BOSS_DIFFICULTY.map((d) => difficultyOfLevel(d.maia))).toEqual(BOSS_DIFFICULTY.map((d) => d.id));
    expect([difficultyOfLevel(1601), difficultyOfLevel(null)]).toEqual([null, null]);
  });

  it("each boss won is marked, with the hardest difficulty won alone; losses, draws and unknown bosses mark nothing", () => {
    const marks = bossMarksOf(
      [{ boss: "bigboy" }, { boss: "clown" }, { boss: "nobody" }],
      [
        { boss: "clown", level: maia("easy") },
        { boss: "clown", level: maia("hard") },
        { boss: "clown", level: maia("normal") },
        { boss: "gingerbread", level: maia("very-easy") },
        { boss: "bigboy", level: 1234 },
      ],
    );
    expect(marks).toEqual([
      { boss: "bigboy", difficulty: null },
      { boss: "clown", difficulty: "hard" },
      { boss: "gingerbread", difficulty: "very-easy" },
    ]);
  });

  it("a win stored at Very easy's old 700 (before Dec 23) still marks Very easy and nothing harder, as a new one at 600 does; a harder win on top wins", async () => {
    const { sql, user } = await world();
    for (const [id, b, level] of [["old", "clown", 700], ["new", "bigboy", 600], ["both", "gingerbread", 700], ["hard", "gingerbread", maia("hard")]] as const) {
      await recordResult(sql, user.id, boss(b, true), 2000);
      await recordBossBattle(sql, user.id, { kind: "alone", battle: `solo:${id}`, boss: b, level, outcome: "won", moves: null, ms: null }, 2000);
    }
    expect(await bossMarks(sql, user.id)).toEqual([
      { boss: "bigboy", difficulty: "very-easy" },
      { boss: "clown", difficulty: "very-easy" },
      { boss: "gingerbread", difficulty: "hard" },
    ]);
    expect(maia("very-easy")).toBe(600);
    // (No rating, now or before, names two difficulties.)
    const all = BOSS_DIFFICULTY.flatMap((d) => [d.maia, ...("was" in d ? d.was : [])]);
    expect(new Set(all).size).toBe(all.length);
  });

  it("from what's stored: results rows' wins, fair play's Boss alone wins for the difficulty; GET /api/tower answers them", async () => {
    const { sql, user } = await world();
    await recordResult(sql, user.id, boss("bigboy", true, true), 2000);
    await recordResult(sql, user.id, boss("clown", true), 3000);
    await recordResult(sql, user.id, boss("gingerbread", false), 4000);
    await recordResult(sql, user.id, boss("gingerbread", null), 5000);
    await recordBossBattle(sql, user.id, { kind: "alone", battle: "solo:a", boss: "clown", level: maia("hard"), outcome: "won", moves: null, ms: null }, 3000);
    await recordBossBattle(sql, user.id, { kind: "alone", battle: "solo:b", boss: "clown", level: maia("hardest"), outcome: "lost", moves: null, ms: null }, 3500);
    await recordBossBattle(sql, user.id, { kind: "alone", battle: "solo:c", boss: "gingerbread", level: maia("easy"), outcome: "lost", moves: null, ms: null }, 4000);
    // (A Solo raid's win is a win, with no difficulty: its strength is matched to you.)
    await recordBossBattle(sql, user.id, { kind: "raid", battle: "solo:d", boss: "bigboy", level: maia("hardest"), outcome: "won", moves: null, ms: null }, 2000);
    const want = [
      { boss: "bigboy", difficulty: null },
      { boss: "clown", difficulty: "hard" },
    ];
    expect(await bossMarks(sql, user.id)).toEqual(want);
    const res = await towerResponse(new Request("https://x/api/tower"), sql, user.id, { off: [] } as never, 6000);
    expect(((await res!.json()) as { beaten: unknown }).beaten).toEqual(want);
    // Someone else's wins are theirs.
    const other = (await createGuest(sql, 1000, "Other")).user;
    expect(await bossMarks(sql, other.id)).toEqual([]);
  });

  it("the public profile's best tower floors (Dec 4): solo and squad apart; none until one is won; hidden for a banned player or a boss-flagged one", async () => {
    const { sql, user } = await world();
    expect((await publicProfile(sql, user.id, 2000))!.towerBests).toEqual({ solo: null, squad: null });
    await sql.run("INSERT INTO tower_best (user_id, kind, floor, at) VALUES (?, 'solo', 12, 1500), (?, 'party', 17, 1500)", user.id, user.id);
    expect((await publicProfile(sql, user.id, 2000))!.towerBests).toEqual({ solo: 12, squad: 17 });
    // (A kept climb counts as it's read: a squad climb on floor 31 (30 won) for the squad best, a solo one only up to its own.)
    await sql.run("INSERT INTO tower_runs (id, user_id, kind, seed, floor, met, status, started_at, updated_at, squad) VALUES ('r1', ?, 'solo', 1, 31, '{}', 'open', 1, 1, 1)", user.id);
    expect((await publicProfile(sql, user.id, 2000))!.towerBests).toEqual({ solo: 12, squad: 30 });
    await sql.run("INSERT INTO fairplay_boss_flags (user_id, status, reasons, flagged_at, updated_at) VALUES (?, 'flagged', '[]', 1, 1)", user.id);
    expect((await publicProfile(sql, user.id, 2000))!.towerBests).toBeNull();
    await sql.run("UPDATE fairplay_boss_flags SET status = 'cleared' WHERE user_id = ?", user.id);
    expect((await publicProfile(sql, user.id, 2000))!.towerBests).toEqual({ solo: 12, squad: 30 });
    await sql.run("INSERT INTO fairplay_cases (user_id, status, opened_at, updated_at) VALUES (?, 'banned', 1, 1)", user.id);
    expect((await publicProfile(sql, user.id, 2000))!.towerBests).toBeNull();
  });
});
