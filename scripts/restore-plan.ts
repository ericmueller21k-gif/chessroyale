/**
 * What `scripts/restore-db.ts` does, apart from the terminal and wrangler themselves (given to it as `Io`), so it's tested without
 * Cloudflare (packages/server/test/restore-db.test.ts). The steps for a person are in RUNBOOK.md, "The database (D1) needs a restore".
 */
import { PAUSABLE, pauseVariable } from "../packages/core/src/pauses.ts";

export const PRODUCTION = "hunchess";
export const STAGING = "hunchess-staging";
/** How far back D1 Time Travel goes on Workers Paid (developers.cloudflare.com/d1/reference/time-travel). */
export const KEEP_DAYS = 30;

/** Switches that change a rule and stop nothing from being played or bought: a restore doesn't need them. */
const RULES_ONLY: readonly string[] = ["leave-penalties", "mode-ranks", "points-back"];
/** The parts that must rest before production is restored: every other switch, a new one included. */
export const MUST_REST = PAUSABLE.filter((p) => !RULES_ONLY.includes(p));
/** Their variables for the dashboard, and the residents' (which `/api/status` never shows). */
export const PAUSE_VARIABLES = [...MUST_REST.map(pauseVariable), "PAUSE_RESIDENTS"];

export interface Options {
  db: string;
  /** The moment to go back to (ISO, UTC), or a bookmark (an undo). One of the two. */
  at?: string;
  bookmark?: string;
  go: boolean;
  /** Reads this machine's own copy of the database (wrangler dev's): counts only, as Time Travel exists only at Cloudflare. */
  local: boolean;
  /** Staging's typed line, for a run with no terminal. Production's is always typed. */
  confirm?: string;
}

export const USAGE = `Puts a D1 database back to how it was at a moment (RUNBOOK.md, "The database (D1) needs a restore").

  npx tsx scripts/restore-db.ts --pauses                                       the switches to set first
  npx tsx scripts/restore-db.ts --db ${PRODUCTION} --at 2026-12-21T03:40-06:00       a dry run: what would be lost; changes nothing
  npx tsx scripts/restore-db.ts --db ${PRODUCTION} --at 2026-12-21T03:40-06:00 --go  the restore, after you type a line
  npx tsx scripts/restore-db.ts --db ${PRODUCTION} --bookmark <bookmark> --go        undo a restore (it prints this line for you)

--db is ${PRODUCTION} (the live game) or ${STAGING}. --local reads this machine's own copy (a dry run only).`;

const BOOKMARK = /^[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{32}$/;

/** A moment with its time zone, as ISO in UTC. Throws what's wrong with it. */
export function moment(text: string, now: number): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(text))
    throw new Error(`"${text}" needs a date, a time and a time zone, like 2026-12-21T03:40-06:00 (Central in winter; -05:00 in summer) or 2026-12-21T09:40Z (UTC).`);
  const t = Date.parse(text);
  if (Number.isNaN(t)) throw new Error(`"${text}" isn't a real date and time.`);
  if (t >= now) throw new Error(`${text} hasn't happened yet. Check the time zone.`);
  if (t < now - KEEP_DAYS * 86_400_000) throw new Error(`${text} is more than ${KEEP_DAYS} days ago, and D1 keeps ${KEEP_DAYS} days.`);
  return new Date(t).toISOString();
}

export function parse(args: readonly string[], now: number): Options {
  const values: Record<string, string> = {};
  const flags = new Set<string>();
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (["--db", "--at", "--bookmark", "--confirm"].includes(a)) {
      const v = args[++i];
      if (!v || v.startsWith("--")) throw new Error(`${a} needs a value.`);
      if (a in values) throw new Error(`${a} is there twice.`);
      values[a] = v;
    } else if (["--go", "--local"].includes(a)) flags.add(a);
    else throw new Error(`Unknown: ${a}\n\n${USAGE}`);
  }
  // (Exact names only: wrangler would also take the binding's name, DB, which is the live game.)
  const db = values["--db"];
  if (!db) throw new Error(`Name the database with --db.\n\n${USAGE}`);
  if (db !== PRODUCTION && db !== STAGING) throw new Error(`--db is ${PRODUCTION} (the live game) or ${STAGING}, not "${db}".`);
  if (!values["--at"] === !values["--bookmark"]) throw new Error("Give one of --at (a moment) or --bookmark (to undo a restore).");
  const bookmark = values["--bookmark"];
  if (bookmark && !BOOKMARK.test(bookmark)) throw new Error(`"${bookmark}" isn't a bookmark. Copy the whole line the restore printed.`);
  const [go, local] = [flags.has("--go"), flags.has("--local")];
  if (go && local) throw new Error("--local is for dry runs: only a database at Cloudflare can be restored.");
  if (values["--confirm"] && db === PRODUCTION) throw new Error("--confirm is for staging. For the live game, the line is typed in a terminal.");
  return { db, at: values["--at"] ? moment(values["--at"], now) : undefined, bookmark, go, local, confirm: values["--confirm"] };
}

/** What each table loses, by the time on its rows (ms). */
export const COUNTED = [
  { label: "accounts", table: "users", time: "created_at" },
  { label: "game results", table: "results", time: "played_at" },
  { label: "coin and item changes", table: "ledger", time: "created_at" },
  { label: "coin purchases", table: "purchases", time: "created_at" },
  { label: "refunds", table: "refunds", time: "created_at" },
  { label: "finished trades", table: "trades", time: "ended_at" },
  { label: "friendships", table: "friends", time: "since" },
  { label: "fair-play decisions and notes", table: "fairplay_log", time: "at" },
  { label: "chat moderation decisions", table: "chat_mod_log", time: "at" },
] as const;

export interface Count {
  label: string;
  /** Rows now, and rows since the moment. Null: the table couldn't be read (it may be what's broken). */
  rows: number | null;
  since: number | null;
}

export interface Io {
  /** Runs wrangler and returns its output; throws with its error. */
  wrangler(...args: string[]): string;
  say(line: string): void;
  /** What the person types, or null where there's no terminal. */
  ask(question: string): Promise<string | null>;
  /** The live game's `/api/status`, or null if it couldn't be read. */
  status(): Promise<{ paused: string[] } | null>;
  /** Keeps a record on this machine (never in the repository) and returns its path. */
  save(name: string, record: unknown): string;
  now(): number;
}

/** wrangler's JSON, past anything printed before it. */
export function json<T>(out: string): T {
  const at = out.search(/^[[{]/m);
  if (at < 0) throw new Error(`wrangler didn't answer with JSON:\n${out.trim().slice(0, 500)}`);
  return JSON.parse(out.slice(at)) as T;
}

const query = <T>(io: Io, o: Options, sql: string): T[] =>
  json<{ results: T[] }[]>(io.wrangler("d1", "execute", o.db, o.local ? "--local" : "--remote", "--json", "--command", sql))[0]!.results;
const attempt = <T>(read: () => T): T | null => {
  try {
    return read();
  } catch {
    return null;
  }
};

/** Every table in one read, or one at a time when that fails, so one broken table never hides the rest. */
export function counts(io: Io, o: Options, since: number | null): Count[] {
  const n = (c: (typeof COUNTED)[number], i: number) =>
    `(SELECT COUNT(*) FROM ${c.table}) AS n${i}, ${since === null ? "NULL" : `(SELECT COUNT(*) FROM ${c.table} WHERE ${c.time} > ${since})`} AS s${i}`;
  type Row = Record<string, number | null>;
  const all = attempt(() => query<Row>(io, o, `SELECT ${COUNTED.map(n).join(", ")}`)[0]!);
  return COUNTED.map((c, i) => {
    const row = all ?? attempt(() => query<Row>(io, o, `SELECT ${n(c, i)}`)[0]!);
    return { label: c.label, rows: row?.[`n${i}`] ?? null, since: row?.[`s${i}`] ?? null };
  });
}

const accounts = (io: Io, o: Options) => attempt(() => query<{ id: string }>(io, o, "SELECT id FROM users").map((r) => r.id));
const show = (n: number | null) => (n === null ? "can't be read" : n.toLocaleString("en-US"));
/** A moment in UTC and in Eric's time. */
export const both = (t: number) =>
  `${new Date(t).toISOString().slice(0, 19)}Z (${new Date(t).toLocaleString("en-US", { timeZone: "America/Chicago", dateStyle: "medium", timeStyle: "short" })} Central)`;

/** The line that must be typed for this restore, and no other. */
export const phrase = (o: Options) => `restore ${o.db} to ${o.at ?? o.bookmark!.slice(-6)}`;
const command = (db: string, bookmark: string) => `npx tsx scripts/restore-db.ts --db ${db} --bookmark ${bookmark} --go`;

/** The whole run. Returns whether the database was restored; throws when it refuses. */
export async function restore(o: Options, io: Io): Promise<boolean> {
  const live = o.db === PRODUCTION && !o.local;
  io.say(`Database:  ${o.db}${o.local ? " (this machine's own copy)" : live ? "  <-- THE LIVE GAME" : ""}`);
  io.say(`Back to:   ${o.at ? both(Date.parse(o.at)) : `bookmark ${o.bookmark}`}`);

  const before = counts(io, o, o.at ? Date.parse(o.at) : null);
  io.say(o.at ? "\nWhat's there now, and what was added since that moment (this part would be lost):" : "\nWhat's there now:");
  for (const c of before) io.say(`  ${c.label.padEnd(30)} ${show(c.rows).padStart(13)}${o.at ? `   ${show(c.since)} since` : ""}`);
  io.say("Rows changed or deleted since then go back too, and aren't counted here.");

  // (The bookmark is read once and the restore uses that one, so what's shown is what happens.)
  const target = o.local ? null : (o.bookmark ?? json<{ bookmark: string }>(io.wrangler("d1", "time-travel", "info", o.db, "--timestamp", o.at!, "--json")).bookmark);
  if (target) io.say(`\nIt would restore to bookmark ${target}`);

  const status = live ? await io.status() : null;
  const awake = status ? MUST_REST.filter((p) => !status.paused.includes(p)) : [];
  if (live) {
    if (!status) io.say("\nCouldn't read https://hunchess.com/api/status. Open it yourself and check that the game is paused.");
    else io.say(awake.length ? `\nStill running, so pause them first: ${awake.map(pauseVariable).join(", ")}` : "\nThe game is paused.");
    io.say("PAUSE_RESIDENTS never shows in /api/status: check it in the dashboard.");
  }

  if (!o.go) {
    io.say("\nDry run: nothing was changed. Add --go to restore.");
    return false;
  }
  if (awake.length) throw new Error("Not restored: pause the game first (RUNBOOK.md).");

  io.say(`\nThis replaces everything in ${o.db}. To go ahead, type:  ${phrase(o)}`);
  const typed = o.confirm ?? (await io.ask("> "));
  if (typed === null) throw new Error("Not restored: this needs a terminal to type the line in.");
  if (typed.trim() !== phrase(o)) throw new Error("Not restored: that isn't the line.");

  // The way back and what only the database knows, kept before anything changes.
  const undo = json<{ bookmark: string }>(io.wrangler("d1", "time-travel", "info", o.db, "--json")).bookmark;
  const ids = accounts(io, o);
  const since = o.at ? Date.parse(o.at) : null;
  const rows = (table: string, time: string) => (since === null ? null : attempt(() => query(io, o, `SELECT * FROM ${table} WHERE ${time} > ${since}`)));
  const name = `${o.db}-${new Date(io.now()).toISOString().replace(/[:.]/g, "-")}`;
  const record = {
    db: o.db,
    to: o.at ?? null,
    target,
    undo,
    before,
    purchases: attempt(() => query(io, o, "SELECT session_id, user_id, coins, cents, refunded_cents, status, created_at, paid_at FROM purchases")),
    refunds: attempt(() => query(io, o, "SELECT op_id, session_id, user_id, kind, cents, coins, status, created_at FROM refunds")),
    fairplay: rows("fairplay_log", "at"),
    chat: rows("chat_mod_log", "at"),
    accounts: ids,
  };
  const file = io.save(name, record);
  io.say(`\nKept on this machine: ${file}\nTo undo:  ${command(o.db, undo)}\n\nRestoring...`);

  const done = json<{ bookmark: string; previous_bookmark?: string }>(io.wrangler("d1", "time-travel", "restore", o.db, "--bookmark", target!, "--json"));
  const back = done.previous_bookmark ?? undo;
  // (Said at once, before the reads below, which could still fail.)
  io.say(`Restored to bookmark ${done.bookmark}\nTo undo:  ${command(o.db, back)}`);

  const after = counts(io, o, since);
  io.say("\nRows before and after:");
  after.forEach((c, i) => io.say(`  ${c.label.padEnd(30)} ${show(before[i]!.rows).padStart(13)} -> ${show(c.rows)}`));
  const late = after.filter((c) => c.since);
  if (late.length) io.say(`Newer than that moment, so saved after the restore by something still running: ${late.map((c) => `${c.label} (${c.since})`).join(", ")}`);

  const now = accounts(io, o);
  const had = new Set(ids ?? []);
  const returned = ids && now ? now.filter((id) => !had.has(id)) : null;
  io.save(name, { ...record, undo: back, after, returned });
  if (returned === null) io.say("\nCouldn't compare the accounts before and after.");
  else if (returned.length) io.say(`\nAccounts back that weren't there before the restore: ${returned.length}. Some may have asked to be deleted: "returned" in ${file}`);
  io.say("\nThe game is still paused. Next: RUNBOOK.md, \"Check that it's right\".");
  return true;
}
