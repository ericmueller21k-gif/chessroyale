import { createRequire } from "node:module";
import type { Sql } from "../src/accounts.ts";

// node:sqlite through require (Vite doesn't know it as a built-in yet).
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");

/**
 * A statement's values, refused where D1 wouldn't keep them: it stores Infinity and NaN as NULL without an error (Dec 22: a count with no
 * cap, `<= Infinity`, was never written on the real database and every test passed), and takes no bigint. Thrown, so any test that runs it fails.
 */
function bound(values: readonly unknown[]): never[] {
  for (const v of values) if ((typeof v === "number" && !Number.isFinite(v)) || typeof v === "bigint") throw new Error(`D1 can't take ${String(v)} (${typeof v}) as a value`);
  return values as never[];
}

/** An in-memory SQLite standing in for D1: the SQL interface, and a fake D1 binding over the same database. */
export function memoryDb() {
  const db = new DatabaseSync(":memory:");
  const sql: Sql = {
    async run(q, ...p) {
      db.prepare(q).run(...bound(p));
    },
    async first(q, ...p) {
      return (db.prepare(q).get(...bound(p)) ?? null) as never;
    },
    async all(q, ...p) {
      return db.prepare(q).all(...bound(p)) as never;
    },
    // (One transaction, as D1's batch.)
    async batch(statements) {
      transaction(statements.map((s) => () => db.prepare(s.sql).run(...bound(s.params))));
    },
  };
  function transaction(steps: (() => unknown)[]) {
    db.exec("BEGIN");
    try {
      for (const step of steps) step();
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  const stmt = (q: string, params: unknown[] = []) => ({
    // (What it runs, for a test's fake failures: a batch of one kind failing, say.)
    sql: q,
    params,
    bind: (...p: unknown[]) => stmt(q, p),
    run: async () => (db.prepare(q).run(...bound(params)), { success: true }),
    first: async () => db.prepare(q).get(...bound(params)) ?? null,
    all: async () => ({ results: db.prepare(q).all(...bound(params)) }),
    // (For a batch: run at once, so its transaction holds it, and a statement that fails undoes them all, as D1's. A read's rows come back.)
    runNow: () => ({ success: true, results: db.prepare(q).all(...bound(params)) }),
  });
  const d1 = {
    prepare: (q: string) => stmt(q),
    batch: async (stmts: { runNow(): unknown }[]) => {
      const answers: unknown[] = [];
      transaction(stmts.map((s) => () => answers.push(s.runNow())));
      return answers;
    },
  } as unknown as D1Database;
  return { db, sql, d1 };
}

/**
 * Crates to open (Nov 9, XP phase 2: a series crate takes one you hold and a crate key): `n` of `crate` and `n` keys, through the
 * ledger as any grant (an op "test-stock"), so the balances and the ledger still agree.
 */
export async function stockCrates(sql: Sql, userId: string, crate: string, n: number, now = 1): Promise<void> {
  const { applyOp, leg, ledgerAccount } = await import("../src/ledger.ts");
  const me = await ledgerAccount(sql, userId);
  if (!me || n <= 0) return;
  await applyOp(sql, me, { id: `test-stock:${me.account}:${crypto.randomUUID()}`, reason: "test", now, legs: [leg.seriesCrates(userId, crate, n), leg.keys(userId, n)] });
}

let shared = 0;
/**
 * A 1 v 1 game between two accounts, kept as a slim row (no moves): they shared a match, so a cheating report between them counts
 * (fairplay.ts reviewIfReported, Dec 3).
 */
export async function sharedGame(sql: Sql, a: string, b: string, at = 1): Promise<void> {
  await sql.run(
    "INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce) VALUES (?, ?, ?, 'blitz', '1-0', 'resign', '', '', ?, ?, 'x')",
    `shared${++shared}`,
    a,
    b,
    at,
    at,
  );
}
