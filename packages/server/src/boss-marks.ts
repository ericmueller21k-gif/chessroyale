import { BOSS_DIFFICULTY, bossDef, type BossDifficultyId } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";

/**
 * The bosses an account has beaten, for the marks on the boss tiles (Dec 3, the retention review's problem 7;
 * docs/decisions/2026-12-03-boss-marks.md). Served with GET /api/tower (tower.ts), beside the bosses unlocked.
 *
 * What's stored, and what this reads (no new table or column):
 *   - `results` (accounts.ts): every boss battle's row carries its boss (`boss_id`) and the win (`team_won`): Boss alone, a Solo raid, an
 *     online raid, a Boss Battle party, a tower floor. A boss is beaten once any of them is a win. A solo row is the device's word, as
 *     its XP and its tower floor are; these marks are only ever shown to the account itself.
 *   - The difficulty is on no results row. Boss alone's is its Maia rating (BOSS_DIFFICULTY's `maia`), which the result's `bossLevel`
 *     carries into fair play's boss results guard (`fairplay_bosses.level`, kind 'alone', since Nov 30). So a boss's difficulty is the
 *     hardest one a Boss alone win was on there; a boss beaten only another way, or before then, is beaten with no difficulty (null).
 */
export interface BossMark {
  boss: string;
  difficulty: BossDifficultyId | null;
}

/** Very easy's Maia rating until Dec 23: the wins stored at it stay Very easy wins. */
const OLD_VERY_EASY = 700;
/** Boss alone's difficulty from its level (its Maia rating), or null for any other level (a test switch's strength). */
export const difficultyOfLevel = (level: number | null): BossDifficultyId | null => (level === OLD_VERY_EASY ? "very-easy" : (BOSS_DIFFICULTY.find((d) => d.maia === level)?.id ?? null));

const rankOf = (d: BossDifficultyId | null) => (d === null ? -1 : BOSS_DIFFICULTY.findIndex((x) => x.id === d));

/** The marks from the rows: each boss won (results) or won alone (fair play's rows), with its hardest known difficulty; by id. */
export function bossMarksOf(wins: readonly { boss: string }[], alone: readonly { boss: string; level: number | null }[]): BossMark[] {
  const marks = new Map<string, BossDifficultyId | null>();
  for (const w of wins) if (bossDef(w.boss) && !marks.has(w.boss)) marks.set(w.boss, null);
  for (const a of alone) {
    if (!bossDef(a.boss)) continue;
    const d = difficultyOfLevel(a.level);
    if (!marks.has(a.boss) || rankOf(d) > rankOf(marks.get(a.boss)!)) marks.set(a.boss, d);
  }
  return [...marks].map(([boss, difficulty]) => ({ boss, difficulty })).sort((a, b) => (a.boss < b.boss ? -1 : a.boss > b.boss ? 1 : 0));
}

/** An account's marks (two reads, each on its table's user index). */
export async function bossMarks(sql: Sql, userId: string): Promise<BossMark[]> {
  const [wins, alone] = await Promise.all([
    sql.all<{ boss: string }>("SELECT DISTINCT boss_id AS boss FROM results WHERE user_id = ? AND mode = 'boss' AND team_won = 1 AND boss_id IS NOT NULL", userId),
    sql.all<{ boss: string; level: number | null }>(
      "SELECT DISTINCT boss, level FROM fairplay_bosses WHERE user_id = ? AND kind = 'alone' AND outcome = 'won' AND boss IS NOT NULL",
      userId,
    ),
  ]);
  return bossMarksOf(wins, alone);
}
