import { describe, expect, it } from "vitest";
import { cupId, startOnOrAfter } from "@chessroyale/core";
import { createGuest, ensureSchema, getUser, signInWithIdentity, type Sql, type User } from "../src/accounts.ts";
import * as E from "../src/events.ts";
import { setCase } from "../src/fairplay.ts";
import { deleteAccount } from "../src/account-data.ts";
import { ledgerMismatches } from "../src/ledger.ts";
import { memoryDb } from "./memory-db.ts";
import { createRequire } from "node:module";
import { copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");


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


function open(file: string) {
  const db = new DatabaseSync(file);
  const fix = (p: unknown[]) => p.map((v) => (v === undefined ? null : v)) as never[];
  const sql: Sql = {
    run: async (q: string, ...p: unknown[]) => void db.prepare(q).run(...fix(p)),
    first: async (q: string, ...p: unknown[]) => (db.prepare(q).get(...fix(p)) ?? null) as never,
    all: async (q: string, ...p: unknown[]) => db.prepare(q).all(...fix(p)) as never,
    batch: async (s: any[]) => { db.exec("BEGIN"); try { for (const x of s) db.prepare(x.sql).run(...fix(x.params)); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; } },
  } as Sql;
  return { db, sql };
}
let files = 0;
const snap = (db: any) => { const f = join(tmpdir(), `probe-${process.pid}-${files++}.db`); rmSync(f, { force: true }); db.exec(`VACUUM INTO '${f}'`); return f; };
const copy = (f: string) => { copyFileSync(f, `${f}.run`); return open(`${f}.run`); };
/** What must hold at any moment: balances as the rows say, at most one first payment and one difference an account, done only with nothing left. */
async function broken(sql: Sql, erased = ""): Promise<string[]> {
  const bad: string[] = [];
  for (const r of await rowsOf(sql)) {
    if (erased && r.user_id.startsWith("deleted-")) continue;
    const got = await coinsOf(sql, r.user_id);
    if (got !== r.paid_coins) bad.push(`wallet ${got} row ${r.paid_coins} ${r.status}`);
    if (r.paid_coins > r.coins) bad.push("paid over its prize");
    if (r.status === "paid" && r.coins !== r.paid_coins) bad.push("paid but short");
    if ((await ledgerMismatches(sql, r.user_id)).length) bad.push("ledger");
  }
  const ops = await sql.all<any>("SELECT account, SUM(op_id NOT LIKE '%:up') f, SUM(op_id LIKE '%:up') u FROM ledger WHERE op_id LIKE 'event:%' AND leg = 0 GROUP BY account");
  for (const o of ops) if (o.f > 1 || o.u > 1) bad.push("paid twice");
  const ev = (await E.eventRow(sql, ID))!;
  const left = (await sql.first<any>("SELECT COUNT(*) n FROM event_payouts WHERE event_id = ? AND status IN ('held','checked')", ID)).n;
  if (ev.status === "done" && left) bad.push("done with prizes left");
  if ((await sql.first<any>("SELECT COUNT(*) n FROM event_chests")).n > (await sql.first<any>("SELECT COUNT(*) n FROM event_payouts WHERE paid_chest = 1")).n) bad.push("a chest no row paid");
  return bad;
}
const names = async (sql: Sql) => new Map((await E.entriesOf(sql, ID)).map((e) => [e.user_id, e.name]));
const show = async (sql: Sql) => { const n = await names(sql); return (await rowsOf(sql)).map((r) => `${n.get(r.user_id)} #${r.place} ${r.status} prize ${r.coins}${r.chest ? "+chest" : ""} paid ${r.paid_coins}`); };

describe("the last look: the difference", () => {
  it("P6: with a difference pending, every pair of actions, the second landing before each database call of the first", async () => {
    // 1st waits, the others are paid, 1st is struck: 2nd (b) is owed the difference and 1st's chest.
    const base = await played();
    const a = (await first(base.sql, 1)).user_id, b = (await first(base.sql, 2)).user_id, c = (await first(base.sql, 3)).user_id;
    await setCase(base.sql, a, "review", "detection", "x", T);
    await E.signOff(base.sql, ID, "s", T + 1, await card(base.sql));
    await E.disqualify(base.sql, ID, a, "d", T + 2);
    const before = snap(base.db);
    await E.advancePayouts(base.sql, T + 3, read);
    console.log("P6 pending", await show(base.sql));
    const settled = snap(base.db);
    const acts: Record<string, (sql: Sql, k: { card: string }) => Promise<unknown>> = {
      signOff: (sql, k) => E.signOff(sql, ID, "s", T + 5, k.card),
      cron: (sql) => E.advancePayouts(sql, T + 5, read),
      strikeB: (sql) => E.disqualify(sql, ID, b, "d", T + 5),
      strikeC: (sql) => E.disqualify(sql, ID, c, "d", T + 5),
      undoA: (sql) => E.undoDisqualify(sql, ID, a, "d", T + 5),
      openB: (sql) => setCase(sql, b, "review", "detection", "x", T + 5),
      openC: (sql) => setCase(sql, c, "pool", "detection", "x", T + 5, null, "1v1"),
      eraseB: async (sql) => deleteAccount(sql, (await getUser(sql, b))!, T + 5),
    };
    const bad = new Set<string>();
    let runs = 0, ups = 0;
    for (const file of [before, settled]) for (const A of ["signOff", "strikeC", "undoA", "strikeB", "cron"]) for (const B of Object.keys(acts)) for (let k = 0; k < 120; k++) {
      const { db, sql } = copy(file);
      const seen = { card: await card(sql) };
      let n = 0, hit = false;
      const gate = async () => { if (n++ === k) { hit = true; await acts[B]!(sql, seen).catch((e) => bad.add(`${A}/${B} B threw ${e}`)); } };
      const w = Object.fromEntries((["run", "first", "all", "batch"] as const).map((m) => [m, async (...p: any) => (await gate(), (sql[m] as any)(...p))])) as unknown as Sql;
      await acts[A]!(w, seen).catch((e) => bad.add(`${A}/${B} A threw ${e}`));
      runs++;
      const erased = B === "eraseB" ? b : "";
      for (const x of await broken(sql, erased)) bad.add(`${A}/${B} ${x}`);
      if ((await sql.first<any>("SELECT COUNT(*) n FROM ledger WHERE op_id LIKE '%:up' AND leg = 0")).n) {
        ups++;
        // (A difference paid to b with the place it had: never once struck or under review before it.)
        if (A === "signOff" && ["strikeB", "openB"].includes(B) && k < 3) bad.add(`${A}/${B}@${k} difference paid after B`);
      }
      // Whatever landed, a later look and sign-off settles it.
      for (let i = 0; i < 3; i++) { await E.advancePayouts(sql, T + 10 + i, read); await setCase(sql, b, "cleared", "admin", "x", T + 10 + i).catch(() => 0); await setCase(sql, c, "cleared", "admin", "x", T + 10 + i).catch(() => 0); await setCase(sql, a, "cleared", "admin", "x", T + 10 + i).catch(() => 0); await E.signOff(sql, ID, "s", T + 10 + i, await card(sql)); }
      for (const x of await broken(sql, erased)) bad.add(`${A}/${B} later ${x}`);
      if ((await E.eventRow(sql, ID))!.status !== "done") bad.add(`${A}/${B} never done`);
      db.close();
      if (!hit) break;
    }
    console.log("P6 runs", runs, "with a difference paid", ups, "bad", [...bad]);
    expect([...bad]).toEqual([]);
  }, 600_000);
});
