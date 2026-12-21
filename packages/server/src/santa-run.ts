import { SANTA_MATCH } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { dungeonRunOf, reachedSanta, type DungeonRun } from "./dungeon.ts";
import type { SantaRun } from "./lobby.ts";

/**
 * The run behind Santa's match (Dec 21; docs/areas/santa-match.md, "A run that got to him"): his Claus Crate needs a run through the maze
 * that got to him. The server reads the account's saved run (dungeon.ts `dungeon_runs`) as his match is asked for and keeps what it says
 * with the lobby (lobby.ts `SantaRun`); the win's settle reads it back (santa-match.ts settleSantaWin). A run that got to him gives the right to one
 * match a life it had left: a loss there spends one (`dungeon_runs.santa_lives`), whatever the device saves after.
 *
 * Nobody is refused his match over it. The server can't tell a skipped maze from an honest run whose saves haven't landed, so he fights,
 * and a win with no run behind it waits (`claus_crate_holds`, status "waiting") until a save proves one.
 *
 * The run is still the device's word: the fights on the way are played there. What a cheater can fake, and what it costs, is on that page.
 */

interface Saved {
  run: DungeonRun;
  savedAt: number;
  /** The lives the server counts left of it for him, by the matches lost (null: none lost to him yet). */
  left: number | null;
}

async function savedRun(sql: Sql, userId: string): Promise<Saved | null> {
  const row = await sql.first<{ run: string; saved_at: number; santa_lives: number | null }>("SELECT run, saved_at, santa_lives FROM dungeon_runs WHERE user_id = ? AND dungeon = ?", userId, SANTA_MATCH.dungeon);
  const run = row ? dungeonRunOf(JSON.parse(row.run)) : null;
  return row && run ? { run, savedAt: row.saved_at, left: row.santa_lives } : null;
}

/** The lives a run that got to him still has for him: its own, or fewer by the server's count of the matches lost. Null: it gives no match. */
function livesFor(s: Saved): number | null {
  const lives = s.left === null ? s.run.lives : Math.min(s.run.lives, s.left);
  return reachedSanta(s.run) && lives >= 0 ? lives : null;
}

/** What the saved run says as his match is asked for. A failed read says nothing, and never stops the match. */
export async function santaRunNow(sql: Sql, userId: string): Promise<SantaRun> {
  const s = await savedRun(sql, userId).catch(() => null);
  return s ? { lives: s.run.done ? null : livesFor(s), at: s.savedAt } : { lives: null, at: null };
}

/**
 * Whether a run got to him for this win: the one the match was asked for from, unless a match lost since had spent that life already (two
 * asked for in the same moment); else the run saved now, which may have landed since. A finished run that was there before the match is an
 * earlier win's.
 */
export async function runProves(sql: Sql, userId: string, met: SantaRun): Promise<boolean> {
  const s = await savedRun(sql, userId);
  if (met.lives !== null && (!s || s.left === null || s.left >= met.lives)) return true;
  return !!s && livesFor(s) !== null && (!s.run.done || s.savedAt !== met.at);
}

/** His match is over with a result: the life it was played on is spent for the saved run (never twice for one match: a retried save sets the same). */
export async function spendRun(sql: Sql, userId: string, met: SantaRun): Promise<void> {
  if (met.lives === null) return;
  const s = await savedRun(sql, userId);
  // (A run started over meanwhile keeps its own lives.)
  if (!s || !reachedSanta(s.run)) return;
  const left = met.lives - 1;
  await sql.run("UPDATE dungeon_runs SET santa_lives = ? WHERE user_id = ? AND dungeon = ? AND (santa_lives IS NULL OR santa_lives > ?)", left, userId, SANTA_MATCH.dungeon, left);
}
