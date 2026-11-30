import { FAIRPLAY, bossDef, bossVerdict, referenceStrength, type BossBattle, type BossKind, type BossOutcome, type BossVerdict } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";

/**
 * The boss results guard (Eric, Nov 29; FAIRPLAY.bosses; core boss-guard.ts; docs/decisions/2026-11-30-boss-results-guard.md). Solo
 * boss battles and Battle Tower floors are played on the device, so nobody judges their moves: the server records each boss battle's
 * result where it takes it, and its schedule weighs a player's results against their online strength. A flag is a line on the review
 * page (admin.ts), a line in the morning digest (alerts.ts) and keeps them off the tower's leaderboards (NOT_BOSS_FLAGGED): never a ban,
 * never the engine pool. A person clears it (then only battles after that count).
 *
 * What was already stored, and why a table of its own: a battle's results row (accounts.ts) carries its boss, a tier for raids and the
 * win, but a solo row is all the device's word (Boss alone's Maia level isn't on it), a tower floor's row doesn't say it's one (nor which
 * floor: tower_runs keeps only the climb under way, and a new run deletes the last), and nothing kept who hosted an online boss or why his
 * moves stood unchecked (LobbyRecord.unvouched lives with the room). So one row a battle, written once (its `battle` key) beside the
 * result it comes with:
 *   - Boss alone (POST /api/results, a boss battle that isn't a tower floor): the device's word but for its time (the server's clock).
 *     A Solo raid (bots beside you) is recorded too, never weighed (bossCounts).
 *   - A tower floor played on the device (tower.ts: a finish, a counted leave): the server's floor, bosses, level and clock; the moves are
 *     the device's word.
 *   - An online raid, a Boss Battle party or a tower party's floor (lobby-do.ts writeResult): the room's moves and clock, the account
 *     hosting his moves at the end, and whether any of the match stood on one device's word (`checked` 0, `why`: the room's first reason).
 *     Shown to a person, never weighed (core bossCounts: the result is the crowd's or the party's, not one player's).
 * The player's online strength (fair play's reference strength from their judged matches, else their rating; their 1 v 1 rating with
 * FAIRPLAY.bosses.duelGames games or more) is filled in by the schedule's first read of the row, within its 15 minutes: no read on the
 * result's own path.
 * (Only types come from accounts.ts: it imports this file's schema while it loads.)
 */
export const FAIRPLAY_BOSSES_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS fairplay_bosses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    at INTEGER NOT NULL,
    kind TEXT NOT NULL,
    battle TEXT NOT NULL,
    boss TEXT,
    level INTEGER,
    floor INTEGER,
    outcome TEXT NOT NULL,
    moves INTEGER,
    ms INTEGER,
    host TEXT,
    checked INTEGER,
    why TEXT,
    strength INTEGER,
    duel INTEGER,
    seen INTEGER
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS fairplay_bosses_battle ON fairplay_bosses (user_id, battle)`,
  `CREATE INDEX IF NOT EXISTS fairplay_bosses_user ON fairplay_bosses (user_id, at)`,
  `CREATE INDEX IF NOT EXISTS fairplay_bosses_at ON fairplay_bosses (at)`,
  `CREATE INDEX IF NOT EXISTS fairplay_bosses_unseen ON fairplay_bosses (user_id) WHERE seen IS NULL`,
  // One row a flagged player: 'flagged' until a person clears it ('cleared': only battles after `decided_at` count again).
  `CREATE TABLE IF NOT EXISTS fairplay_boss_flags (
    user_id TEXT PRIMARY KEY,
    status TEXT NOT NULL,
    reasons TEXT NOT NULL,
    numbers TEXT,
    flagged_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    decided_at INTEGER,
    decided_by TEXT,
    decided_why TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS fairplay_boss_flags_status ON fairplay_boss_flags (status, updated_at)`,
];

/** SQL: the account in `column` isn't flagged by the boss results guard (a tower leaderboard leaves flagged players out). */
export const NOT_BOSS_FLAGGED = (column: string) => `${column} NOT IN (SELECT user_id FROM fairplay_boss_flags WHERE status = 'flagged')`;

/** One boss battle's result, as its caller knows it. */
export interface BossRecord {
  kind: BossKind;
  /** Its key, so it's written once: a solo game's id, a tower floor's fight id, an online match's code and start. */
  battle: string;
  boss: string | null;
  level: number | null;
  floor?: number | null;
  outcome: BossOutcome;
  moves: number | null;
  ms: number | null;
  host?: string | null;
  checked?: boolean | null;
  why?: string | null;
}

const int = (n: unknown, lo: number, hi: number) => (typeof n === "number" && Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : null);
/** A boss's strength as recorded (a rating): within what any boss plays. */
export const bossLevelOf = (n: unknown) => int(n, 100, 4000);
/** An outcome from a result's teamWon: a win, a loss, else a draw. */
export const outcomeOf = (teamWon: boolean | null | undefined): BossOutcome => (teamWon === true ? "won" : teamWon === false ? "lost" : "drew");

/** The statement that records one battle (once: its key; an account deleted since gets nothing). */
export function bossBattleStmt(userId: string, r: BossRecord, now: number): Stmt {
  const boss = typeof r.boss === "string" && r.boss.split(",").every((b) => !!bossDef(b)) ? r.boss.slice(0, 200) : null;
  return {
    sql: `INSERT OR IGNORE INTO fairplay_bosses (user_id, at, kind, battle, boss, level, floor, outcome, moves, ms, host, checked, why)
      SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?)`,
    params: [
      userId,
      now,
      r.kind,
      r.battle.slice(0, 120),
      boss,
      bossLevelOf(r.level),
      int(r.floor, 1, 999),
      r.outcome,
      int(r.moves, 0, 10_000),
      int(r.ms, 0, 86_400_000),
      typeof r.host === "string" ? r.host.slice(0, 64) : null,
      r.checked === true ? 1 : r.checked === false ? 0 : null,
      typeof r.why === "string" ? r.why.slice(0, 200) : null,
      userId,
    ],
  };
}

/**
 * Records one battle. A failure is logged, never thrown: the player's result, which this rides beside, stands without it (the guard
 * is a second look; the online room retries its own writes through writeResult's `soft`).
 */
export async function recordBossBattle(sql: Sql, userId: string, r: BossRecord, now: number): Promise<void> {
  const s = bossBattleStmt(userId, r, now);
  await sql.run(s.sql, ...s.params).catch((e: unknown) => console.log(`boss battle for ${userId}: ${String(e)}`));
}

/** A player's online strength now: fair play's reference strength (their judged matches, else their rating), and their 1 v 1 rating. */
export async function onlineStrength(sql: Sql, userId: string): Promise<{ strength: number | null; duel: number | null }> {
  const row = await sql.first<{ rating: number | null; duel: number | null; perfs: string | null }>(
    `SELECT u.rating AS rating,
       (SELECT r.rating FROM ranked_1v1 r WHERE r.user_id = ?1 AND r.games >= ?2) AS duel,
       (SELECT json_group_array(perf) FROM (SELECT perf FROM fairplay_matches WHERE user_id = ?1 ORDER BY played_at DESC, id DESC LIMIT 10)) AS perfs
     FROM users u WHERE u.id = ?1`,
    userId,
    FAIRPLAY.bosses.duelGames,
  );
  if (!row) return { strength: null, duel: null };
  let perfs: (number | null)[] = [];
  try {
    perfs = row.perfs ? (JSON.parse(row.perfs) as (number | null)[]) : [];
  } catch {
    // (Unreadable: none.)
  }
  const strength = referenceStrength(perfs, row.rating);
  return { strength: strength === null ? null : Math.round(strength), duel: row.duel === null ? null : Math.round(row.duel) };
}

/** A recorded battle as the review page shows it. */
export interface BossBattleRow extends BossBattle {
  battle: string;
  boss: string | null;
  ms: number | null;
  why: string | null;
  strength: number | null;
  duel: number | null;
}

/** A player's boss flag (none: never flagged). */
export interface BossFlag {
  user_id: string;
  status: "flagged" | "cleared";
  reasons: string[];
  numbers: BossVerdict["numbers"] | null;
  flagged_at: number;
  updated_at: number;
  decided_at: number | null;
  decided_by: string | null;
  decided_why: string | null;
}

interface FlagRow extends Omit<BossFlag, "reasons" | "numbers"> {
  reasons: string;
  numbers: string | null;
}
const parse = <T>(s: string | null, none: T): T => {
  try {
    return s ? (JSON.parse(s) as T) : none;
  } catch {
    return none;
  }
};
const flagOf = (r: FlagRow): BossFlag => ({ ...r, reasons: parse<string[]>(r.reasons, []), numbers: parse(r.numbers, null) });

export async function bossFlagOf(sql: Sql, userId: string): Promise<BossFlag | null> {
  const r = await sql.first<FlagRow>("SELECT * FROM fairplay_boss_flags WHERE user_id = ?", userId);
  return r ? flagOf(r) : null;
}

const BATTLE_COLUMNS = "kind, at, battle, boss, level, floor, outcome, moves, ms, host, checked, why, strength, duel";

/** A player's battles, the newest first: those after `after`, at most `limit`. */
export async function bossBattles(sql: Sql, userId: string, after = 0, limit: number = FAIRPLAY.bosses.windowBattles): Promise<BossBattleRow[]> {
  return sql.all<BossBattleRow>(`SELECT ${BATTLE_COLUMNS} FROM fairplay_bosses WHERE user_id = ? AND at > ? ORDER BY at DESC, id DESC LIMIT ?`, userId, after, limit);
}

/**
 * The guard's verdict on a player now: their battles in the window (after a person's clearing) against the most generous online
 * strength known for them (now, or as recorded with any of those battles).
 */
export async function weighBosses(
  sql: Sql,
  userId: string,
  now: number,
  given: { flag?: BossFlag | null; strength?: { strength: number | null; duel: number | null } } = {},
): Promise<{ verdict: BossVerdict; battles: BossBattleRow[] }> {
  const f = given.flag === undefined ? await bossFlagOf(sql, userId) : given.flag;
  const since = Math.max(now - FAIRPLAY.bosses.windowDays * 86_400_000, f?.status === "cleared" ? (f.decided_at ?? 0) : 0);
  const battles = await bossBattles(sql, userId, since);
  const nowStrength = given.strength ?? (await onlineStrength(sql, userId));
  const known = [nowStrength.strength, nowStrength.duel, ...battles.flatMap((b) => [b.strength, b.duel])].filter((x): x is number => typeof x === "number");
  return { verdict: bossVerdict(battles, known.length ? Math.max(...known) : null), battles };
}

/**
 * The schedule's check (every 15 minutes, index.ts scheduled()): players with battles it hasn't read yet (at most FAIRPLAY.bosses.perRun),
 * their strength filled in on those rows, then their verdict. Flagged: a new flag (or one cleared before is raised again by battles since
 * the clearing), or a flag's numbers brought up to date. Never unflags: a person clears. Residents are read and never flagged (fair play's
 * rule for them). Then battles past FAIRPLAY.bosses.keepDays go, a flagged player's kept. Returns how many it weighed and newly flagged.
 */
export async function bossGuardRun(sql: Sql, now: number): Promise<{ players: number; flagged: number }> {
  const b = FAIRPLAY.bosses;
  const who = await sql.all<{ user_id: string; resident: number | null }>(
    `SELECT p.user_id, u.resident FROM (SELECT DISTINCT user_id FROM fairplay_bosses WHERE seen IS NULL LIMIT ?) p LEFT JOIN users u ON u.id = p.user_id`,
    b.perRun,
  );
  let flagged = 0;
  for (const { user_id: userId, resident } of who) if ((await weighPlayer(sql, userId, now, resident === 1)) === "new") flagged++;
  await sql.run(
    "DELETE FROM fairplay_bosses WHERE at < ? AND user_id NOT IN (SELECT user_id FROM fairplay_boss_flags WHERE status = 'flagged')",
    now - b.keepDays * 86_400_000,
  );
  return { players: who.length, flagged };
}

/**
 * One player's turn in the check (the schedule's, or a person's "Weigh their boss results now" on the review page): their strength
 * filled in on the battles not read yet, then their verdict; flagged, the flag raised or brought up to date. "new": flagged now; "kept":
 * already flagged (its numbers updated); "none": nothing to flag (or a resident).
 */
export async function weighPlayer(sql: Sql, userId: string, now: number, resident?: boolean): Promise<"new" | "kept" | "none"> {
  const s = await onlineStrength(sql, userId);
  await sql.run("UPDATE fairplay_bosses SET seen = 1, strength = ?, duel = ? WHERE user_id = ? AND seen IS NULL", s.strength, s.duel, userId);
  if (resident ?? (await sql.first<{ resident: number | null }>("SELECT resident FROM users WHERE id = ?", userId))?.resident === 1) return "none";
  const f = await bossFlagOf(sql, userId);
  const { verdict } = await weighBosses(sql, userId, now, { flag: f, strength: s });
  if (!verdict.flag) return "none";
  await sql.run(
    `INSERT INTO fairplay_boss_flags (user_id, status, reasons, numbers, flagged_at, updated_at) VALUES (?1, 'flagged', ?2, ?3, ?4, ?4)
     ON CONFLICT (user_id) DO UPDATE SET status = 'flagged', reasons = excluded.reasons, numbers = excluded.numbers, updated_at = excluded.updated_at,
       flagged_at = CASE WHEN fairplay_boss_flags.status = 'flagged' THEN fairplay_boss_flags.flagged_at ELSE excluded.flagged_at END`,
    userId,
    JSON.stringify(verdict.reasons),
    JSON.stringify(verdict.numbers),
    now,
  );
  if (f?.status === "flagged") return "kept";
  console.log(`boss results guard: flagged ${userId} (${verdict.reasons[0]})`);
  return "new";
}

/** A person clears a player's boss flag (`by`: "admin:<email>"), with a reason: battles until now were weighed. */
export async function clearBossFlag(sql: Sql, userId: string, by: string, reason: unknown, now: number): Promise<{ ok: true } | { ok: false; message: string }> {
  const why = typeof reason === "string" ? reason.trim().slice(0, 500) : "";
  if (why.length < 5) return { ok: false, message: "a written reason is required" };
  const f = await bossFlagOf(sql, userId);
  if (f?.status !== "flagged") return { ok: false, message: "this player has no boss flag" };
  await sql.run("UPDATE fairplay_boss_flags SET status = 'cleared', decided_at = ?, decided_by = ?, decided_why = ?, updated_at = ? WHERE user_id = ?", now, by, why, now, userId);
  return { ok: true };
}

/** Flagged players, the latest first, with their names (a deleted account's: none). */
export async function bossFlagList(sql: Sql, limit = 200): Promise<(BossFlag & { name: string | null })[]> {
  const rows = await sql.all<FlagRow & { name: string | null }>(
    "SELECT f.*, u.name FROM fairplay_boss_flags f LEFT JOIN users u ON u.id = f.user_id WHERE f.status = 'flagged' ORDER BY f.updated_at DESC LIMIT ?",
    limit,
  );
  return rows.map((r) => ({ ...flagOf(r), name: r.name }));
}

/** The statements that move a guest's battles and flag to the account it signs in to (fairplay-schema.ts fairPlayMoves runs them). */
export function bossMoves(from: string, to: string): Stmt[] {
  return [
    { sql: "UPDATE OR IGNORE fairplay_bosses SET user_id = ?1, seen = NULL WHERE user_id = ?2", params: [to, from] },
    { sql: "DELETE FROM fairplay_bosses WHERE user_id = ?", params: [from] },
    // (The guest's flag stands for the account unless it has one of its own: a flag a person cleared stays cleared.)
    {
      sql: `INSERT OR IGNORE INTO fairplay_boss_flags (user_id, status, reasons, numbers, flagged_at, updated_at, decided_at, decided_by, decided_why)
        SELECT ?1, status, reasons, numbers, flagged_at, updated_at, decided_at, decided_by, decided_why FROM fairplay_boss_flags WHERE user_id = ?2`,
      params: [to, from],
    },
    { sql: "DELETE FROM fairplay_boss_flags WHERE user_id = ?", params: [from] },
  ];
}
