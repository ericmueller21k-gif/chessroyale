import type { Sql, User } from "../src/accounts.ts";
import { COVERED_TABLES, deleteAccount } from "../src/account-data.ts";
import type { memoryDb } from "./memory-db.ts";

type Db = ReturnType<typeof memoryDb>;

/** Fair play's file on an account that was banned, in review or in the pool as it went: kept on purpose (account-data.ts), with what its opponents get back. */
const KEPT = ["fairplay_cases", "fairplay_log", "fairplay_identities", "fairplay_devices", "anticheat_pool", "anticheat_events", "rank_protection"];

/** The table columns that still name `id`, but for a file kept on purpose. */
export function rowsNaming({ db }: Db, id: string): string[] {
  const kept = !!db.prepare("SELECT 1 FROM fairplay_log WHERE user_id = ? AND action = 'account deleted'").get(id);
  return COVERED_TABLES.filter((t) => !(kept && KEPT.includes(t))).flatMap((t) =>
    (db.prepare(`PRAGMA table_info(${t})`).all() as { name: string; type: string }[])
      .filter((c) => /TEXT/i.test(c.type) && db.prepare(`SELECT 1 FROM ${t} WHERE instr("${c.name}", ?) LIMIT 1`).get(id))
      .map((c) => `${t}.${c.name}`),
  );
}

export interface Write {
  m: Db;
  /** Who deletes their account meanwhile. */
  who: User;
  now: number;
  run: (sql: Sql) => Promise<unknown>;
  /** What else must hold once they've gone (a report's other player, say): its problems. */
  also?: () => string[];
}

/**
 * A write tried with the account deleted before its first database call, then before its second, and so on through its last: what each
 * left behind. `calls`: how many it made with nobody deleted, in a last run whose rows `done` can look at.
 */
export async function deletedMeanwhile(make: () => Promise<Write>): Promise<{ left: string[]; calls: number; done: Write }> {
  const left: string[] = [];
  for (let at = 0; ; at++) {
    const w = await make();
    let n = 0;
    const next = async () => {
      if (n++ === at) await deleteAccount(w.m.sql, w.who, w.now);
    };
    const sql: Sql = {
      run: async (q, ...p) => (await next(), w.m.sql.run(q, ...p)),
      first: async (q, ...p) => (await next(), w.m.sql.first(q, ...p)) as never,
      all: async (q, ...p) => (await next(), w.m.sql.all(q, ...p)) as never,
      batch: async (list) => (await next(), w.m.sql.batch(list)),
    };
    await w.run(sql);
    if (n <= at) return { left, calls: n, done: w };
    left.push(...[...rowsNaming(w.m, w.who.id), ...(w.also?.() ?? [])].map((x) => `${x} (deleted before call ${at + 1})`));
  }
}
