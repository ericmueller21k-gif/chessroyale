import { DUNGEON_TOKENS, SANTA_MATCH, SERVER_LINES } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import { jsonBody } from "./body.ts";
import { ACCOUNT_THERE } from "./ledger.ts";

/**
 * The Holiday Dungeon's saving (docs/decisions/2026-12-18-dungeon-server-save.md; docs/areas/dungeon-tokens.md, "Saving"): a signed-in
 * player's run through a token maze, kept on the server too, so it follows the account to another device. The device keeps its own copy
 * and stays the truth on that device; this copy is written at checkpoints only (a fight's result: a minion's, the Abominable Snowman's or
 * Santa's; a present opened, a piece picked up, the end, a new run, leaving), never as you walk.
 *
 * This is progress only. A dungeon's fights are played on the device, so a run is the device's word, as a solo tower climb's is. Nothing
 * that pays, ranks or unlocks may read this table as proof enough: a reward for the dungeon is granted by its own check on the server (the
 * golden present's boss crate, the side boss's refereed match), never from a run stored here alone. One reward asks for a run as well
 * (Dec 21): Santa's crate needs his refereed match won and a run that got to him (santa-run.ts, which reads this table).
 *
 * The server doesn't know a maze's map (it lives in the app), so a run is checked generically: each field its type within tight bounds, the
 * fields it doesn't know dropped, and its size capped. A fight waiting for its result is never kept here: the device sends the run as it
 * stood before the move that met the minion (the app's server-save.ts), and a `fight` sent anyway is stored as null.
 *
 * Table (an account's: account-data.ts, "dungeon"):
 *   - `dungeon_runs`: one row an account and dungeon (the maze's id, one of core's `DUNGEON_TOKENS.saved`). `run`: the checked run as JSON;
 *     `saved_at`: the device's stamp for it (when it last changed there), which names this copy: a save names the copies it grew from.
 *     `santa_lives`: the lives the server counts left of this run for Santa's match, by the matches lost (santa-run.ts spendRun); null:
 *     none lost to him yet. It goes back to null with a new run (saveDungeonRun).
 *
 * Routes (api.ts, for the signed-in account; where sign-in is set up a guest never gets here: guest-gate.ts, and the route checks again):
 *   GET /api/dungeon/run?dungeon=<id> → {run, savedAt} (both null: nothing saved) | 400
 *   POST /api/dungeon/run {dungeon, run, savedAt, base} → {saved, run, savedAt}, what the server holds after it | 400
 * (Only types come from accounts.ts: it imports this file's schema while it loads.)
 */
export const DUNGEON_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS dungeon_runs (
    user_id TEXT NOT NULL,
    dungeon TEXT NOT NULL,
    run TEXT NOT NULL,
    saved_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, dungeon)
  )`,
];

/** Added Dec 21 (accounts.ts COLUMNS). */
export const DUNGEON_COLUMNS = [{ table: "dungeon_runs", column: "santa_lives", type: "INTEGER" }];

/** A run's checked shape (the app's state.ts `Run`, with no fight). */
export interface DungeonRun {
  at: { c: number; r: number };
  beaten: string[];
  tokens: Record<(typeof TOKENS)[number], number | null>;
  lives: number;
  fight: null;
  opened: string[];
  golden: boolean;
  seen: string;
  done: boolean;
  /**
   * The maze's newer fields (its second playtest, Dec 19): the tiles walked, your last move's way, the piece lit and the roll's seed, a
   * piece picked up this move and the pieces picked up; and the wall of ice (Dec 21, below). Each is optional, so a run from an app built before them still saves (the app
   * fills what's missing as it loads a run: state.ts `mended`); one that's sent is checked like the rest.
   */
  trail?: string;
  last?: (typeof WAYS)[number] | null;
  roll?: (typeof LIT)[number];
  seed?: number;
  next?: (typeof PICKED)[number] | null;
  grabbed?: string[];
  /**
   * The wall of ice is down (Dec 21, the Abominable Snowman's quest). Only a copy: the wall's state is the account's ledger op
   * (snowman-quest.ts `snowmanWallBroken`), and the app's run follows that wherever it's loaded (state.ts `wallAs`). Optional as the rest.
   */
  wallDown?: boolean;
  /** The run's own number, drawn as it starts and kept to its end (Dec 21): Santa's match is asked for from this very run (santa-run.ts). */
  id?: number;
}

/** The bounds a run is checked against: well above the Holiday maze (21 by 48 tiles, eight minions, seven presents, six pieces to pick up). */
export const DUNGEON_LIMITS = {
  /** A tile's column or row. */
  tile: 255,
  /** The minions beaten. */
  beaten: 64,
  /** The presents opened. */
  opened: 256,
  /** The tiles seen, one character a tile (the tiles walked are held to the same). */
  seen: 4096,
  /** The pieces picked up off their tiles. */
  grabbed: 64,
  /** A token's count (null: unlimited). */
  tokens: 999,
  lives: 9,
  /** The run as JSON, in characters. */
  run: 8192,
  /** The request's body, in bytes. */
  body: 16_384,
  /** The copies a save names as grown from (`base`): the device's last agreed with the server, and those it sent since unanswered. */
  base: DUNGEON_TOKENS.saveBaseMax,
} as const;

const TOKENS = ["pawn", "knight", "bishop", "rook", "queen"] as const;
/** The ways a move's last step can go, the pieces the roll can light, and the pieces that can be picked up (the app's rules.ts and state.ts). */
const WAYS = ["N", "E", "S", "W"] as const;
const LIT = ["knight", "bishop", "rook", "queen", "king"] as const;
const PICKED = ["knight", "bishop", "rook", "queen"] as const;
const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/;
const OPENED = /^(\d{1,3}),(\d{1,3})$/;
const SEEN = /^[01]*$/;

const count = (v: unknown, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;
const tileOf = (v: unknown): { c: number; r: number } | null => {
  if (!v || typeof v !== "object") return null;
  const { c, r } = v as { c?: unknown; r?: unknown };
  return count(c, DUNGEON_LIMITS.tile) && count(r, DUNGEON_LIMITS.tile) ? { c, r } : null;
};
const tileKey = (s: string): boolean => {
  const m = OPENED.exec(s);
  return !!m && Number(m[1]) <= DUNGEON_LIMITS.tile && Number(m[2]) <= DUNGEON_LIMITS.tile;
};
const oneOf = <T extends string>(all: readonly T[], v: unknown): v is T => typeof v === "string" && (all as readonly string[]).includes(v);
const listOf = (v: unknown, max: number, ok: (s: string) => boolean): string[] | null =>
  Array.isArray(v) && v.length <= max && v.every((s) => typeof s === "string" && ok(s)) && new Set(v).size === v.length ? [...(v as string[])] : null;

/**
 * A dungeon's id, or null: only a maze whose runs are kept (core's `DUNGEON_TOKENS.saved`), so an account can't fill the table with rows
 * under ids of its own making.
 */
export const dungeonIdOf = (v: unknown, kept: readonly string[] = DUNGEON_TOKENS.saved): string | null => (typeof v === "string" && SLUG.test(v) && kept.includes(v) ? v : null);

/** The run checked and rebuilt from the fields it should have (any other field dropped, `fight` null), or null when anything is off. */
export function dungeonRunOf(v: unknown): DungeonRun | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const r = v as Record<string, unknown>;
  const at = tileOf(r.at);
  const beaten = listOf(r.beaten, DUNGEON_LIMITS.beaten, (s) => SLUG.test(s));
  const opened = listOf(r.opened, DUNGEON_LIMITS.opened, tileKey);
  if (!at || !beaten || !opened) return null;
  if (!r.tokens || typeof r.tokens !== "object" || Array.isArray(r.tokens)) return null;
  const t = r.tokens as Record<string, unknown>;
  const tokens = {} as DungeonRun["tokens"];
  for (const k of TOKENS) {
    const n = t[k];
    if (n !== null && !count(n, DUNGEON_LIMITS.tokens)) return null;
    tokens[k] = n;
  }
  if (!count(r.lives, DUNGEON_LIMITS.lives) || typeof r.golden !== "boolean" || typeof r.done !== "boolean") return null;
  if (typeof r.seen !== "string" || r.seen.length > DUNGEON_LIMITS.seen || !SEEN.test(r.seen)) return null;
  const run: DungeonRun = { at, beaten, tokens, lives: r.lives, fight: null, opened, golden: r.golden, seen: r.seen, done: r.done };
  // The newer fields: left out when the run has none, refused when one is off.
  if (r.trail !== undefined) {
    if (typeof r.trail !== "string" || r.trail.length > DUNGEON_LIMITS.seen || !SEEN.test(r.trail)) return null;
    run.trail = r.trail;
  }
  if (r.last !== undefined) {
    if (r.last !== null && !oneOf(WAYS, r.last)) return null;
    run.last = r.last;
  }
  if (r.roll !== undefined) {
    if (!oneOf(LIT, r.roll)) return null;
    run.roll = r.roll;
  }
  if (r.seed !== undefined) {
    if (!count(r.seed, 0xffffffff)) return null;
    run.seed = r.seed;
  }
  if (r.next !== undefined) {
    if (r.next !== null && !oneOf(PICKED, r.next)) return null;
    run.next = r.next;
  }
  if (r.grabbed !== undefined) {
    const grabbed = listOf(r.grabbed, DUNGEON_LIMITS.grabbed, tileKey);
    if (!grabbed) return null;
    run.grabbed = grabbed;
  }
  if (r.wallDown !== undefined) {
    if (typeof r.wallDown !== "boolean") return null;
    run.wallDown = r.wallDown;
  }
  if (r.id !== undefined) {
    if (!count(r.id, 0xffffffff)) return null;
    run.id = r.id;
  }
  return JSON.stringify(run).length <= DUNGEON_LIMITS.run ? run : null;
}

/** The run got to Santa: every minion on the way to him is beaten (core SANTA_MATCH.way; nothing walks around them). */
export const reachedSanta = (r: Pick<DungeonRun, "beaten">): boolean => SANTA_MATCH.way.every((id) => r.beaten.includes(id));

const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const BAD = SERVER_LINES.badSave;

/** What the server holds for an account's dungeon: the run and when the device saved it (both null: nothing). */
export async function dungeonRun(sql: Sql, userId: string, dungeon: string): Promise<{ run: DungeonRun | null; savedAt: number | null }> {
  const row = await sql.first<{ run: string; saved_at: number }>("SELECT run, saved_at FROM dungeon_runs WHERE user_id = ? AND dungeon = ?", userId, dungeon);
  // (A row this file wrote is always a checked run; one that somehow isn't reads as nothing saved, so the device keeps its own.)
  let run: DungeonRun | null = null;
  try {
    run = row ? dungeonRunOf(JSON.parse(row.run)) : null;
  } catch {
    run = null;
  }
  return run && row ? { run, savedAt: row.saved_at } : { run: null, savedAt: null };
}

const stampOf = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
/** A save's `base` (the copies its run grew from), checked: distinct stamps, at most `DUNGEON_LIMITS.base`; null when it's off. */
const baseOf = (v: unknown): number[] | null => (Array.isArray(v) && v.length <= DUNGEON_LIMITS.base && v.every(stampOf) && new Set(v).size === v.length ? [...(v as number[])] : null);

/**
 * Saves a run only over the copy it grew from (S1 of #1522's review, Dec 21): `base` names the copies this device's run grew from (the
 * one it last agreed with the server on, taken or saved, and any it sent since without an answer), and the save goes in only when the
 * server holds one of them, or nothing yet. A copy saved meanwhile from another device isn't in it, so a run that never saw that copy
 * (a new device that played before the server answered, or one that played offline) can't replace it: that device takes the server's
 * copy on its next visit (the app's server-save.ts `weigh`). `savedAt` is kept as sent: it's the device's name for this copy, and stamps
 * only rise along a device's run, so it's above the copy it grew from. Answers what the server holds afterwards, and whether it was this save.
 *
 * `santa_lives` stays with its run: a save with another number (`id`), that hasn't got to Santa, has more lives than the last or isn't
 * finished when the last was is a new run's (within a run none of the four happens), and starts it again at null.
 */
export async function saveDungeonRun(
  sql: Sql,
  userId: string,
  body: Record<string, unknown>,
  kept: readonly string[] = DUNGEON_TOKENS.saved,
): Promise<{ status: 200; body: { saved: boolean; run: DungeonRun | null; savedAt: number | null } } | { status: 400; body: { message: string } }> {
  const dungeon = dungeonIdOf(body.dungeon, kept);
  const run = dungeonRunOf(body.run);
  const savedAt = body.savedAt;
  const base = baseOf(body.base);
  if (!dungeon || !run || !stampOf(savedAt) || !base) return { status: 400, body: { message: BAD } };
  const text = JSON.stringify(run);
  // (No base: the run grew from no copy of the server's, so it goes in only where there's none.)
  const grewFrom = base.length ? `dungeon_runs.saved_at IN (${base.map(() => "?").join(", ")})` : "0";
  await sql.run(
    `INSERT INTO dungeon_runs (user_id, dungeon, run, saved_at) SELECT ?, ?, ?, ? WHERE ${ACCOUNT_THERE}
     ON CONFLICT (user_id, dungeon) DO UPDATE SET run = excluded.run, saved_at = excluded.saved_at,
       santa_lives = CASE WHEN ? AND json_extract(dungeon_runs.run, '$.lives') >= ? AND json_extract(dungeon_runs.run, '$.done') <= ? AND json_extract(dungeon_runs.run, '$.id') IS ? THEN dungeon_runs.santa_lives END
     WHERE excluded.saved_at > dungeon_runs.saved_at AND ${grewFrom}`,
    userId,
    dungeon,
    text,
    savedAt,
    userId,
    reachedSanta(run) ? 1 : 0,
    run.lives,
    run.done ? 1 : 0,
    run.id ?? null,
    ...base,
  );
  const held = await dungeonRun(sql, userId, dungeon);
  // (The wall of ice is left out of it: following the account's word changes it under the stamp the run has, so one stamp can come twice with
  // the wall standing and down. The copy that landed first stays. Dropped, not evened out: a run kept before the wall has no such field.)
  const played = ({ wallDown: _, ...r }: DungeonRun) => JSON.stringify(r);
  return { status: 200, body: { saved: held.savedAt === savedAt && !!held.run && played(held.run) === played(run), ...held } };
}

/**
 * The dungeon's routes (api.ts), for the signed-in account `userId`; null for any other path or method. `reached`: called once a save of a
 * run that got to Santa is in (a win against him may be waiting for it: santa-match.ts grantWaiting). Its failure never fails the save.
 */
export async function dungeonResponse(request: Request, sql: Sql, userId: string, reached?: () => Promise<unknown>): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== "/api/dungeon/run") return null;
  if (request.method === "GET") {
    const dungeon = dungeonIdOf(url.searchParams.get("dungeon"));
    return dungeon ? json(await dungeonRun(sql, userId, dungeon)) : json({ message: BAD }, 400);
  }
  if (request.method !== "POST") return null;
  const a = await saveDungeonRun(sql, userId, await jsonBody(request, DUNGEON_LIMITS.body));
  if (reached && a.status === 200 && a.body.saved && a.body.run && reachedSanta(a.body.run)) await reached().catch((e: unknown) => console.log(`dungeon: a win waiting for its run: ${String(e)}`));
  return json(a.body, a.status);
}

/** The download: each dungeon's saved run, and when it was saved. */
export async function dungeonDownload(sql: Sql, userId: string): Promise<{ runs: unknown[] }> {
  const rows = await sql.all<{ dungeon: string; run: string; saved_at: number }>("SELECT dungeon, run, saved_at FROM dungeon_runs WHERE user_id = ? ORDER BY dungeon", userId);
  return {
    runs: rows.map((r) => {
      let run: unknown = null;
      try {
        run = JSON.parse(r.run);
      } catch {
        run = r.run;
      }
      return { dungeon: r.dungeon, run, saved_at: new Date(r.saved_at).toISOString() };
    }),
  };
}

/** Deleting the account: its runs go. */
export const dungeonDeletes = (userId: string): Stmt[] => [stmt("DELETE FROM dungeon_runs WHERE user_id = ?", userId)];
