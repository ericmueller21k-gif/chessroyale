import { describe, expect, it } from "vitest";
import { cupId, startOnOrAfter } from "@chessroyale/core";
import { createGuest, ensureSchema, getUser, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import * as E from "../src/events.ts";
import { setCase } from "../src/fairplay.ts";
import { deleteAccount } from "../src/account-data.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { memoryDb } from "./memory-db.ts";

// Review probes (never merged).
const DAY = 86_400_000;
const START = startOnOrAfter(Date.UTC(2026, 11, 3));
const ID = cupId(START);
const T = START + 3_700_000;
const read: E.DeepCheck = async () => "read";
async function player(sql: Sql, name: string, rating: number): Promise<User> {
  const made = START - 30 * DAY;
  const u = await signInWithIdentity(sql, (await createGuest(sql, made, name)).user, "email", `${name.toLowerCase()}@example.com`, {}, made);
  await sql.run("INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder) VALUES (?, ?, 60, 12, 0, 0, 0, 500)", u.id, rating);
  return (await getUser(sql, u.id))!;
}
async function played(n = 16, rounds = 4) {
  const { sql, d1, db } = memoryDb();
  await ensureSchema(sql);
  await E.ensureEvents(sql, START - 7_200_000);
  const ps: User[] = [];
  for (let i = 0; i < n; i++) {
    const u = await player(sql, `P${i + 1}`, 2000 - i * 50);
    expect((await E.register(sql, u, ID, "US", START - 300_000)).ok).toBe(true);
    ps.push(u);
  }
  await sql.run("UPDATE events SET status = 'running', rounds = ?, checked_in = ? WHERE id = ?", rounds, n, ID);
  const rank = (id: string) => ps.findIndex((p) => p.id === id);
  for (let r = 1; r <= rounds; r++) {
    const plan = E.planRound(await E.entriesOf(sql, ID), await E.gamesOf(sql, ID))!;
    const boards = plan.pairs.map((p, i) => ({ board: i + 1, white: p.white, black: p.black, code: `C${r}-${i}` }));
    await E.startRound(sql, ID, r, boards, plan.bye, START + r * 600_000);
    for (const b of boards) await E.applyResult(sql, ID, { round: r, board: b.board, code: b.code, result: rank(b.white) < rank(b.black) ? "1-0" : "0-1", reason: "checkmate", gameId: `g${r}-${b.board}`, endedAt: START + r * 600_000 + 1, seen: { w: true, b: true } });
  }
  expect(await E.finishEvent(sql, (await E.eventRow(sql, ID))!, START + 3_600_000)).toBe(true);
  await E.advancePayouts(sql, T, read);
  return { sql, d1, db, ps };
}
const rowsOf = (sql: Sql) => sql.all<any>("SELECT user_id, place, coins, paid_coins, chest, status, why, unread, paid_at FROM event_payouts WHERE event_id = ? ORDER BY place, user_id", ID);
const coinsOf = async (sql: Sql, id: string) => (await sql.first<{ coins: number }>("SELECT coins FROM wallets WHERE user_id = ?", id))?.coins ?? 0;
const facts = async (sql: Sql) => (await E.signOffFacts(sql, (await E.eventRow(sql, ID))!, T)).prizes;
const card = async (sql: Sql) => E.cardOf((await facts(sql)).map((x) => x.p));
const first = async (sql: Sql, place: number) => (await facts(sql)).find((x) => x.p.place === place)!.p;

describe("probes", () => {
  it("P5: every pair of actions, the second landing before each database call of the first: paid once, never struck, ledger agrees", async () => {
    type Ctx = { sql: Sql; a: string; b: string; card: string; wait: string };
    const acts: Record<string, (c: Ctx, sql: Sql) => Promise<unknown>> = {
      signOff: (c, sql) => E.signOff(sql, ID, "s", T + 5, c.card),
      payAnyway: (c, sql) => E.payWaiting(sql, ID, c.a, "p", T + 5, c.wait),
      cron: (_c, sql) => E.advancePayouts(sql, T + 5, read),
      strike: (c, sql) => E.disqualify(sql, ID, c.a, "d", T + 5),
      strikeB: (c, sql) => E.disqualify(sql, ID, c.b, "d", T + 5),
      undoA: async (c, sql) => { await E.disqualify(sql, ID, c.a, "d", T + 5); return E.undoDisqualify(sql, ID, c.a, "d", T + 6); },
      clear: (c, sql) => setCase(sql, c.a, "cleared", "admin", "x", T + 5),
      openB: (c, sql) => setCase(sql, c.b, "review", "detection", "x", T + 5),
      erase: async (c, sql) => deleteAccount(sql, (await getUser(sql, c.a))!, T + 5),
    };
    const base = await played();
    let runs = 0;
    const bad: string[] = [];
    const fs = await import("node:fs"); const os = await import("node:os"); const path = await import("node:path");
    const a0 = (await first(base.sql, 1)).user_id, b0 = (await first(base.sql, 2)).user_id;
    await setCase(base.sql, a0, "review", "detection", "x", T);
    const file = path.join(os.tmpdir(), `probe-${process.pid}.db`);
    fs.rmSync(file, { force: true });
    base.db.exec(`VACUUM INTO '${file}'`);
    const { createRequire } = await import("node:module");
    const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
    for (const A of ["signOff", "payAnyway", "cron", "strike"]) for (const B of Object.keys(acts)) {
      for (let k = 0; k < 80; k++) {
        const copy = `${file}.run`;
        fs.copyFileSync(file, copy);
        const db = new DatabaseSync(copy);
        const fix = (p: unknown[]) => p.map((v) => (v === undefined ? null : v)) as never[];
        const sql: Sql = {
          run: async (q: string, ...p: unknown[]) => void db.prepare(q).run(...fix(p)),
          first: async (q: string, ...p: unknown[]) => (db.prepare(q).get(...fix(p)) ?? null) as never,
          all: async (q: string, ...p: unknown[]) => db.prepare(q).all(...fix(p)) as never,
          batch: async (s: any[]) => { db.exec("BEGIN"); try { for (const x of s) db.prepare(x.sql).run(...fix(x.params)); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; } },
        } as Sql;
        const c: Ctx = { sql, a: a0, b: b0, card: await card(sql), wait: E.waitingCardOf(await first(sql, 1)) };
        let n = 0, hit = false;
        const gate = async () => { if (n++ === k) { hit = true; await acts[B]!(c, sql).catch((e) => bad.push(`${A}/${B}@${k} B threw ${e}`)); } };
        const w: Sql = { run: async (...p: any) => (await gate(), (sql.run as any)(...p)), first: async (...p: any) => (await gate(), (sql.first as any)(...p)), all: async (...p: any) => (await gate(), (sql.all as any)(...p)), batch: async (...p: any) => (await gate(), (sql.batch as any)(...p)) } as Sql;
        await acts[A]!(c, w).catch((e) => bad.push(`${A}/${B}@${k} A threw ${e}`));
        runs++;
        for (const r of B === "erase" ? [] : await rowsOf(sql)) {
          const got = await coinsOf(sql, r.user_id);
          if (got !== r.paid_coins) bad.push(`${A}/${B}@${k} ${r.user_id} wallet ${got} row ${r.paid_coins} ${r.status}`);
          if ((await ledgerMismatches(sql, r.user_id)).length) bad.push(`${A}/${B}@${k} ledger`);
        }
        const ev = await E.eventRow(sql, ID);
        const left = await sql.first<any>("SELECT COUNT(*) n FROM event_payouts WHERE event_id = ? AND status IN ('held','checked')", ID);
        if (ev!.status === "done" && left.n) bad.push(`${A}/${B}@${k} done with ${left.n} left`);
        if (B === "erase" && !(await getUser(sql, a0)) && (await sql.first<any>("SELECT COUNT(*) n FROM wallets WHERE user_id = ?", a0))!.n) bad.push(`${A}/${B}@${k} coins for a deleted account`);
        const dup = await sql.first<any>("SELECT COUNT(*) n FROM (SELECT account FROM ledger WHERE op_id LIKE 'event:%' AND leg = 0 GROUP BY account HAVING COUNT(*) > 1)");
        if (dup.n) bad.push(`${A}/${B}@${k} dup`);
        // (The held winner is paid only by payAnyway or once cleared.)
        if (A !== "payAnyway" && B !== "payAnyway" && B !== "clear" && (await coinsOf(sql, a0)) > 0) bad.push(`${A}/${B}@${k} held one paid`);
        db.close();
        if (!hit) break;
      }
    }
    expect(bad).toEqual([]);
    console.log("P5 runs", runs, "bad", bad.length, [...new Set(bad.map((x) => x.replace(/@\d+/, "")))].slice(0, 20));
  }, 600_000);
});
