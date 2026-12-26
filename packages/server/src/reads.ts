import { CAPACITY, WELCOME_GIFT, XP, SERVER_LINES } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import { keyFor, opKeys } from "./ledger.ts";
import { signedInSql } from "./signed-in.ts";

/**
 * An account's reads for the app's load (Dec 21; docs/decisions/2026-12-21-arrival-reads.md): 1,000 players arriving at once overloaded
 * D1, which answers one statement at a time, and GET /api/me asked it 37. Here each table an answer needs is read by one statement, which
 * the parts of the answer share (`readTogether`), and an overload is told from any other failed read (`overloaded`), so it's answered
 * "busy" and never as an empty account. Statements: test/arrival.test.ts holds their number.
 */

/** D1 has too much to do at the moment (its own words): asking again a little later works, and asking at once makes it worse. */
export const overloaded = (e: unknown): boolean => /D1 DB is overloaded|D1 DB storage operation exceeded timeout|queued for too long/i.test(String(e));

/** A part of an answer that has a fallback when it can't be read. Never on an overload: that one is thrown, for the whole answer to be asked again. */
export const orElse = <T, F>(part: Promise<T>, fallback: F, log?: string): Promise<T | F> =>
  part.catch((e: unknown) => {
    if (overloaded(e)) throw e;
    if (log) console.log(`${log}: ${String(e)}`);
    return fallback;
  });

const BUSY = { busy: true, message: SERVER_LINES.busy, retryMs: CAPACITY.overload.retry.firstMs };
/** The answer to a read the overloaded database refused: the app asks again by itself, a little later (account.ts). `headers`: the answer's own (a cookie). */
export function busyAnswer(headers = new Headers()): Response {
  headers.set("content-type", "application/json");
  headers.set("cache-control", "no-store");
  headers.set("retry-after", String(Math.ceil(BUSY.retryMs / 1000)));
  return new Response(JSON.stringify(BUSY), { status: 503, headers });
}
/**
 * What a request the overload stopped is answered (index.ts): a read, and the app's load (POST /api/me), "busy"; PLAY, a place in line, as
 * its own queue answers (asked again with the ticket), or for 1 v 1 and Auto chess a search that goes on. Any other action is the plain failure it was (500: the shop reads a 503 as
 * resting, and a buy or an open is sent once more with the same request id), in words that say why. So is PLAY `from` a queue ("let bots
 * fill"): there "busy" means that queue's seat was handed back, which the overload may have stopped, so the player stays in it.
 */
export function overloadAnswer(method: string, url: URL): Response {
  const path = url.pathname;
  if (method === "GET" || method === "HEAD" || path === "/api/me") return busyAnswer();
  const json = (body: object, status: number) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  if ((path === "/api/play" || path === "/api/squads/play") && !url.searchParams.has("from")) {
    const { maxMs, waitSeconds } = CAPACITY.overload.retry;
    // (Each told its own time, so those turned away together don't ask again together.)
    return json({ ...BUSY, ticket: url.searchParams.get("ticket") || crypto.randomUUID(), waitSeconds, retryMs: Math.round(maxMs * (0.5 + Math.random())) }, 200);
  }
  if (path === "/api/1v1/play" || path === "/api/autochess/play") {
    // (No ticket: these queues know only the ones they made (matchmaker.ts duelNext), so the app keeps the one it has. That one is asked
    // about again soon, before the queue drops it as gone (CAPACITY.queue.ticketTtlMs).)
    const { firstMs, maxMs } = CAPACITY.overload.retry;
    return json({ ...BUSY, retryMs: Math.round((url.searchParams.has("ticket") ? firstMs : maxMs) * (0.5 + Math.random())) }, 200);
  }
  return json({ message: BUSY.message }, 500);
}

const TOGETHER = Symbol("reads together");
type Row = Record<string, unknown>;

/**
 * `sql` for one answer made of many parts: the reads asked for in the same moment go to the database in one trip, and a read asked for
 * twice (the same words and values) is made once. Any write through it forgets the reads made so far, so what's read after it is new.
 * Made for one request and dropped with it.
 */
export function readTogether(sql: Sql): Sql {
  if (TOGETHER in sql) return sql;
  const made = new Map<string, Promise<Row[]>>();
  let queue: { s: Stmt; done: (rows: Row[]) => void; failed: (e: unknown) => void }[] = [];
  const alone = (s: Stmt) => sql.all<Row>(s.sql, ...s.params);
  const flush = async () => {
    const asked = queue;
    queue = [];
    if (sql.read && asked.length > 1) {
      try {
        const answers = await sql.read(asked.map((a) => a.s));
        return asked.forEach((a, i) => a.done(answers[i] as Row[]));
      } catch (e) {
        if (overloaded(e)) return asked.forEach((a) => a.failed(e));
        // (One statement refused fails the whole trip: each on its own, so only its own part of the answer goes without.)
      }
    }
    for (const a of asked) alone(a.s).then(a.done, a.failed);
  };
  const read = async (s: Stmt): Promise<Row[]> => {
    const key = JSON.stringify([s.sql, s.params]);
    let rows = made.get(key);
    if (!rows) {
      if (!queue.length) void Promise.resolve().then(flush);
      rows = new Promise<Row[]>((done, failed) => queue.push({ s, done, failed }));
      made.set(key, rows);
    }
    // (Each part its own copy: some change the rows they get.)
    return (await rows).map((r) => ({ ...r }));
  };
  const write = async <T>(run: () => Promise<T>): Promise<T> => {
    made.clear();
    try {
      return await run();
    } finally {
      made.clear();
    }
  };
  const isRead = (q: string) => /^\s*SELECT\b/i.test(q);
  const out: Sql = {
    run: (q, ...params) => write(() => sql.run(q, ...params)),
    batch: (statements) => write(() => sql.batch(statements)),
    first: async (q, ...params) => (isRead(q) ? ((await read({ sql: q, params }))[0] ?? null) : write(() => sql.first(q, ...params))) as never,
    all: async (q, ...params) => (isRead(q) ? read({ sql: q, params }) : write(() => sql.all(q, ...params))) as never,
  };
  return Object.assign(out, { [TOGETHER]: true });
}

/** An account's one-row tables, read together: `users`' settings, the wallet, the chat picks and the ranked 1 v 1 record (each null without a row), and whether it's a beta tester's (testers.ts isTester). */
export interface AccountRow {
  signed_in: number | null;
  chat_on: number | null;
  email_updates: number | null;
  email_offers: number | null;
  chargebacks: number | null;
  chargeback_seen: number | null;
  country: string | null;
  flag_off: number | null;
  /** The search screens' puzzles: 1 hidden, 0 shown, null never chosen. */
  puzzles_off: number | null;
  known: number;
  tester: number;
  /** The email typed at sign-up, while it isn't confirmed (typed-emails.ts). */
  typed_email?: string | null;
  coins: number | null;
  xp: number | null;
  crates: number | null;
  crate_keys: number | null;
  boss_picks: number | null;
  boost_crates: number | null;
  boost_minutes: number | null;
  crate_bonus: number | null;
  lines: string | null;
  emoji: string | null;
  games: number | null;
  wins: number | null;
  losses: number | null;
  draws: number | null;
  ladder: number | null;
  peak: number | null;
  streak: number | null;
  last_at: number | null;
  /** The tutorials finished, joined by commas (tutorial.ts finishedParts). */
  tutorials: string | null;
  /** Every tutorial started, finished or not, the same way (partsWaiting). */
  tutorials_started: string | null;
}
export const accountRow = async (sql: Sql, userId: string): Promise<AccountRow> =>
  (await sql.first<AccountRow>(
    `SELECT u.id IS NOT NULL AS known, ${signedInSql("u.")} AS signed_in, u.chat_on, u.email_updates, u.email_offers, u.chargebacks, u.chargeback_seen, u.country, u.flag_off, u.puzzles_off,
       w.coins, w.xp, w.crates, w.crate_keys, w.boss_picks, w.boost_crates, w.boost_minutes, w.crate_bonus, c.lines, c.emoji,
       r.games, r.wins, r.losses, r.draws, r.ladder, r.peak, r.streak, r.last_at,
       (SELECT group_concat(t.part) FROM tutorials t WHERE t.user_id = me.id AND t.finished_at IS NOT NULL) AS tutorials,
       (SELECT group_concat(t.part) FROM tutorials t WHERE t.user_id = me.id) AS tutorials_started,
       EXISTS (SELECT 1 FROM testers t WHERE t.user_id = me.id) AS tester,
       (SELECT t.email FROM typed_emails t WHERE t.user_id = me.id) AS typed_email
     FROM (SELECT ? AS id) me LEFT JOIN users u ON u.id = me.id LEFT JOIN wallets w ON w.user_id = me.id LEFT JOIN chat_picks c ON c.user_id = me.id LEFT JOIN ranked_1v1 r ON r.user_id = me.id`,
    userId,
    // (The guest profile's empty database answers nothing: guest-profile.ts.)
  )) ?? ({ known: 0 } as AccountRow);

/** The ranked 1 v 1 record of an account's row, or null: never played one. */
export const rankedRow = (a: AccountRow) => (a.games == null ? null : { games: a.games, wins: a.wins ?? 0, losses: a.losses ?? 0, draws: a.draws ?? 0, ladder: a.ladder, peak: a.peak, streak: a.streak, last_at: a.last_at });

/**
 * A `results` row is a finished game, in SQL: a game that reached a result, in any mode or against any boss.
 *   - every row of an online match (written by its match room: Classic, Crowd and 50 v 50, boss raids, friends' lobbies, Squads), except
 *     one recorded because its player abandoned it (`abandoned` = 1: gone too long, idle or removed mid-match; since Nov 6). A match left
 *     before its first move is never recorded, so never counted;
 *   - a solo match's row (posted by the app from the result screen) only with XP.minMoves moves (as its XP) and when the server timed it
 *     for WELCOME_GIFT.soloMinSeconds (`play_ms`, the server's clock: Nov 10, the outside review's finding 10; empty posts had earned
 *     crates). Solo rows from before the server timed games (Nov 9) no longer count.
 * Results from before Nov 6 have `abandoned` NULL and count (they can't be told apart).
 */
export const FINISHED_SQL = `(abandoned IS NULL OR abandoned = 0) AND (online = 1 OR (play_ms >= ${WELCOME_GIFT.soloMinSeconds * 1000} AND moves >= ${XP.minMoves}))`;

/** An account's results added up, one row for each mode; `finished`: how many are finished games (FINISHED_SQL). */
export interface ModeSums {
  mode: string;
  matches: number;
  wins: number | null;
  finals: number | null;
  total: number | null;
  best: number | null;
  team_wins: number | null;
  finished: number | null;
}
export const resultSums = (sql: Sql, userId: string): Promise<ModeSums[]> =>
  sql.all<ModeSums>(
    `SELECT mode, COUNT(*) AS matches, SUM(placement = 1) AS wins, SUM(placement <= 4) AS finals, SUM(placement) AS total, MIN(placement) AS best, SUM(team_won = 1) AS team_wins, SUM(${FINISHED_SQL}) AS finished FROM results WHERE user_id = ? GROUP BY mode`,
    userId,
  );

/** The shop items an account owns ("own"), the ones it has on ("on"; a crate board's row names a copy in the locker, Dec 19: `def`), and the locker's worn slots ("worn"). */
export const wearRows = (sql: Sql, userId: string): Promise<{ kind: "own" | "on" | "worn"; slot: string; item_id: string; def: string | null }[]> =>
  sql.all(
    `SELECT 'own' AS kind, '' AS slot, item_id, NULL AS def FROM inventory WHERE user_id = ?1
     UNION ALL SELECT 'on', e.slot, e.item_id, i.def FROM equipped e LEFT JOIN items i ON i.id = e.item_id AND i.user_id = e.user_id WHERE e.user_id = ?1
     UNION ALL SELECT 'worn', slot, item_id, NULL FROM equipped_items WHERE user_id = ?1`,
    userId,
  );

/** An account's unopened series crates ("series"), boss tokens ("token") and unopened boss crates ("boss"), counted, each kind by name. */
export const stockRows = async (sql: Sql, userId: string, kind: "series" | "token" | "boss"): Promise<Record<string, number>> => {
  const rows = await sql.all<{ kind: string; id: string; n: number }>(
    `SELECT 'series' AS kind, crate AS id, n FROM series_crates WHERE user_id = ?1 AND n > 0
     UNION ALL SELECT 'token', boss, n FROM boss_tokens WHERE user_id = ?1 AND n > 0
     UNION ALL SELECT 'boss', crate, COUNT(*) FROM boss_crates WHERE user_id = ?1 GROUP BY crate ORDER BY 1, 2`,
    userId,
  );
  return Object.fromEntries(rows.filter((r) => r.kind === kind).map((r) => [r.id, r.n]));
};

/** The ledger ops an account's profile asks about: its daily rewards' (`daily:…`, its streak) and its Claus Crate's, if it has won one. */
export const profileOps = async (sql: Sql, userId: string): Promise<string[]> =>
  (
    await sql.all<{ op_id: string }>(
      `SELECT op_id FROM ledger WHERE account = (SELECT account FROM ledger_accounts WHERE user_id = ?1) AND reason = 'daily' AND leg = 0
       UNION ALL SELECT l.op_id FROM ledger_accounts a JOIN ledger l ON l.op_id = ?2 || a.account AND l.leg = 0 WHERE a.user_id = ?1`,
      userId,
      CLAUS_OP,
    )
  ).map((r) => r.op_id);
/** The Claus Crate's op without its account (opKeys.clausCrate). */
export const CLAUS_OP = keyFor(opKeys.clausCrate, { user: "", account: "" });
