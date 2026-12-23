import { TUTORIAL, type TutorialPartId } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import { cond, type Cond } from "./ledger.ts";

/**
 * Which of the five tutorials an account has finished (Dec 23; docs/areas/tutorial.md): one row a part, from its first start. The device says when
 * a part starts and when it's played to its end; the times are the server's, and a part never counts as finished sooner after its start than
 * TUTORIAL.minPlaySec. A skipped part sends nothing. Signed-in accounts only: a guest has no tutorials.
 */
export const TUTORIAL_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS tutorials (
    user_id TEXT NOT NULL,
    part TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    finished_at INTEGER,
    PRIMARY KEY (user_id, part)
  )`,
];

const FIVE = TUTORIAL.parts.map((p) => `'${p}'`).join(", ");

export const isTutorialPart = (p: unknown): p is TutorialPartId => (TUTORIAL.parts as readonly unknown[]).includes(p);

/**
 * Whether the account has finished all five parts, as a condition for another write. The Welcome Chest opens on this and nothing else
 * (welcome-chest.ts), so finishing the fifth part has no prize of its own to pay.
 */
export const tutorialsDone = (userId: string): Cond =>
  cond(`(SELECT COUNT(*) FROM tutorials WHERE user_id = ? AND finished_at IS NOT NULL AND part IN (${FIVE})) = ${TUTORIAL.parts.length}`, userId);

/** The finished parts in the account row's one column (reads.ts accountRow), as a list in the parts' order. */
export const finishedParts = (column: string | null | undefined): TutorialPartId[] => {
  const done = (column ?? "").split(",");
  return TUTORIAL.parts.filter((p) => done.includes(p));
};

/** The parts a new account is taken into by itself: the first, and the tower's at its door. */
const TAKEN_IN: readonly TutorialPartId[] = [TUTORIAL.parts[0], "tower"];

/** Those of them still to come for an account made at `madeAt`: new (`from` on: TUTORIAL.newFrom), and the part never started, played or skipped. */
export function partsWaiting(madeAt: number, started: string | null | undefined, from: number | null): TutorialPartId[] {
  if (from === null || madeAt < from) return [];
  const begun = (started ?? "").split(",");
  return TAKEN_IN.filter((p) => !begun.includes(p));
}

/** Whether the tower's was ever started, on any device: its door never opens it again (the app's tutorial/progress.ts `doorAsks`). */
export const towerBegun = (started: string | null | undefined): boolean => (started ?? "").split(",").includes("tower");

/** A part starts, now by the server's clock: played again before it was ever finished, it starts over; once finished, nothing changes. */
const startOf = (userId: string, part: TutorialPartId, now: number, onStarted: "again" | "keep"): Stmt => ({
  sql: `INSERT INTO tutorials (user_id, part, started_at) SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ? AND (email IS NOT NULL OR google_sub IS NOT NULL))
        ON CONFLICT (user_id, part) DO ${onStarted === "again" ? "UPDATE SET started_at = excluded.started_at WHERE finished_at IS NULL" : "NOTHING"}`,
  params: [userId, part, now, userId],
});

export async function startTutorial(sql: Sql, userId: string, part: TutorialPartId, now: number): Promise<void> {
  await sql.batch([startOf(userId, part, now, "again")]);
}

/**
 * A part was played to its end: it counts if it started TUTORIAL.minPlaySec ago or more. Sooner, `waitMs` is how long until the device may say
 * so again. A part whose start never arrived starts now, so it counts that long from here. The answer is every part finished so far.
 */
export async function finishTutorial(sql: Sql, userId: string, part: TutorialPartId, now: number): Promise<{ finished: TutorialPartId[]; waitMs?: number }> {
  const least = TUTORIAL.minPlaySec * 1000;
  await sql.batch([
    startOf(userId, part, now, "keep"),
    { sql: "UPDATE tutorials SET finished_at = ? WHERE user_id = ? AND part = ? AND finished_at IS NULL AND started_at <= ?", params: [now, userId, part, now - least] },
  ]);
  const rows = await sql.all<{ part: string; started_at: number; finished_at: number | null }>("SELECT part, started_at, finished_at FROM tutorials WHERE user_id = ?", userId);
  const finished = finishedParts(rows.filter((r) => r.finished_at !== null).map((r) => r.part).join());
  const mine = rows.find((r) => r.part === part);
  return mine && mine.finished_at === null ? { finished, waitMs: Math.max(1, Math.min(least, mine.started_at + least - now)) } : { finished };
}
