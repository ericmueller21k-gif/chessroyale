import { expect } from "vitest";
import { mulberry32 } from "@chessroyale/core";
import type { Sql } from "../src/accounts.ts";
import type { memoryDb } from "./memory-db.ts";

/** Two writes at the same moment: their database calls in random orders, and what they may leave behind. */
type Memory = ReturnType<typeof memoryDb>;
type Job = (sql: Sql) => Promise<unknown>;

/** Runs these at once, one database call at a time, whichever `rand` picks next. */
export async function inOrder(sql: Sql, rand: () => number, jobs: readonly Job[]) {
  let held: (() => void)[] = [];
  const turn = () => new Promise<void>((go) => held.push(go));
  const gate: Sql = {
    run: async (q, ...p) => (await turn(), sql.run(q, ...p)),
    first: async (q, ...p) => (await turn(), sql.first(q, ...p)) as never,
    all: async (q, ...p) => (await turn(), sql.all(q, ...p)) as never,
    batch: async (list) => (await turn(), sql.batch(list)),
  };
  let left = jobs.length;
  const all = Promise.allSettled(jobs.map((j) => j(gate).finally(() => left--)));
  while (left > 0) {
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    if (held.length) held.splice(Math.floor(rand() * held.length), 1)[0]!();
  }
  return (await all).map((r) => (r.status === "fulfilled" ? r.value : `threw: ${String(r.reason)}`));
}

/** Puts every table a case's write can touch back as it is now: a new database for every order would take most of a test's time. */
export function restorer(db: Memory["db"]): () => void {
  const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND (name GLOB 'fairplay_*' OR name GLOB 'anticheat_*' OR name IN ('results', 'users', 'ranked_1v1', 'rank_protection'))").all() as { name: string }[]).map((t) => t.name);
  const rows = tables.map((t) => db.prepare(`SELECT * FROM ${t}`).all() as Record<string, never>[]);
  return () =>
    tables.forEach((t, i) => {
      db.exec(`DELETE FROM ${t}`);
      for (const r of rows[i]!) db.prepare(`INSERT INTO ${t} (${Object.keys(r).join()}) VALUES (${Object.keys(r).map(() => "?").join()})`).run(...Object.values(r));
    });
}

/** A player's case and every row that goes with it. */
const caseRows = ({ db }: Memory, id: string) =>
  JSON.stringify([
    db.prepare("SELECT status, reason, decided_by FROM fairplay_cases WHERE user_id = ?").get(id),
    db.prepare("SELECT action, by, reason FROM fairplay_log WHERE user_id = ? ORDER BY action, by, reason").all(id),
    db.prepare("SELECT held FROM results WHERE user_id = ? ORDER BY id").all(id),
    db.prepare("SELECT rating FROM users WHERE id = ?").get(id),
    db.prepare("SELECT kind FROM fairplay_identities WHERE user_id = ? ORDER BY kind").all(id),
    db.prepare("SELECT match, points FROM rank_protection WHERE cheater = ? ORDER BY match").all(id),
    db.prepare("SELECT status, reply FROM fairplay_appeals WHERE user_id = ?").all(id),
    db.prepare("SELECT mode, again, locked_at, snap FROM anticheat_pool WHERE user_id = ?").all(id),
    db.prepare("SELECT rating, rd, ladder FROM ranked_1v1 WHERE user_id = ?").get(id),
    db.prepare("SELECT kind, game FROM anticheat_events WHERE user_id = ? AND kind = 'undone' ORDER BY game").all(id),
  ]);

/** Plays two jobs on one player's case in `orders` random orders: its status is one of `ends`, and its rows as if one ran after the other. */
export async function oneAfterTheOther(m: Memory, id: string, ends: string[], [a, b]: readonly [Job, Job], orders: number) {
  const putBack = restorer(m.db);
  const right: string[] = [];
  for (const [first, then] of [[a, b], [b, a]] as const) {
    putBack();
    await first(m.sql);
    await then(m.sql);
    right.push(caseRows(m, id));
  }
  const ended: Record<string, number> = {};
  const answers: unknown[][] = [];
  for (let seed = 0; seed < orders; seed++) {
    putBack();
    answers.push(await inOrder(m.sql, mulberry32(seed), [a, b]));
    expect(answers.at(-1)!.filter((x) => String(x).startsWith("threw"))).toEqual([]);
    const status = (m.db.prepare("SELECT status FROM fairplay_cases WHERE user_id = ?").get(id) as { status: string }).status;
    const key = `${status}${right.includes(caseRows(m, id)) ? "" : ", its rows not as one after the other"}`;
    ended[key] = (ended[key] ?? 0) + 1;
  }
  expect(Object.keys(ended).filter((k) => !ends.includes(k)).map((k) => `${k}: ${ended[k]}`)).toEqual([]);
  return answers;
}
