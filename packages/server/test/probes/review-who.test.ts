import { describe, expect, it } from "vitest";
import { createGuest, ensureSchema, signInWithIdentity, type Sql, type User } from "../../src/accounts.ts";
import { reportPlayer } from "../../src/fairplay.ts";
import { fileNow, fileOf, filesRun } from "../../src/fairplay-file.ts";
import { memoryDb, sharedGame } from "../memory-db.ts";
const DAY = 86_400_000, T = Date.UTC(2027, 0, 1, 12);
const player = async (sql: Sql, n: string): Promise<User> => signInWithIdentity(sql, (await createGuest(sql, 1000, n)).user, "email", `${n.toLowerCase()}@example.com`, {}, 1000);
const rename = async (sql: Sql, u: User, id: string): Promise<User> => { for (const [t, c] of [["users", "id"], ["identities", "user_id"]] as const) await sql.run(`UPDATE ${t} SET ${c} = ? WHERE ${c} = ?`, id, u.id).catch(() => undefined); return { ...u, id }; };
const files = async (sql: Sql) => (await sql.all<{ user_id: string }>("SELECT user_id FROM fairplay_files")).length;
const db = async () => { const m = memoryDb(); await ensureSchema(m.sql); return m.sql; };
describe("who gets a file", () => {
  it("LIMIT: reports past a reporter's places (5 a week) never count later", async () => {
    const sql = await db();
    const [a, b] = [await player(sql, "Ann"), await player(sql, "Bo")];
    for (let i = 0; i < 18; i++) {
      const t = await player(sql, `T${i}`);
      for (const p of [a, b]) { await sharedGame(sql, p.id, t.id); await reportPlayer(sql, p, t.id, "Cheating", null, T + i); }
    }
    const byDay: number[] = [];
    for (const d of [0, 1, 6, 8, 10]) { await filesRun(sql, T + 100 + d * DAY); byDay.push(await files(sql)); }
    console.log("LIMIT files on day 0,1,6,8,10:", byDay);
    expect(byDay.at(-1)).toBe(byDay[0]);
  });
  it("GUEST: a guest's report that doesn't count hides no signed-in reporter on the same device", async () => {
    const sql = await db();
    const t = await player(sql, "Target");
    const g = await rename(sql, (await createGuest(sql, 1000, "Guest")).user, "a-guest");
    const ann = await rename(sql, await player(sql, "Ann"), "b-ann");
    const bo = await rename(sql, await player(sql, "Bo"), "c-bo");
    for (const p of [g, ann, bo]) { await sharedGame(sql, p.id, t.id); }
    for (const p of [g, ann]) await sql.run("INSERT INTO fairplay_devices (device, user_id, first_seen, last_seen) VALUES ('one', ?, ?, ?)", p.id, T, T);
    for (const p of [g, ann, bo]) await reportPlayer(sql, p, t.id, "Cheating", null, T);
    await filesRun(sql, T + 1);
    console.log("GUEST files:", await files(sql));
    expect(await files(sql)).toBe(1);
  });
  it("RESIDENT: the page's button makes none for a resident", async () => {
    const sql = await db();
    const r = await player(sql, "Resi");
    await sql.run("UPDATE users SET resident = 1 WHERE id = ?", r.id);
    await fileNow(sql, r.id, T);
    expect(await fileOf(sql, r.id)).toBeNull();
  });
  it("FAILED: a rebuild that fails keeps the day its file was really built", async () => {
    const sql = await db();
    const t = await player(sql, "Target");
    await fileNow(sql, t.id, T);
    await sql.run("UPDATE fairplay_files SET waiting = 1");
    const bad: Sql = { ...sql, all: ((q: string, ...p: unknown[]) => (q.includes("FROM fairplay_matches") ? Promise.reject(new Error("no")) : sql.all(q, ...p))) as Sql["all"] };
    await filesRun(bad, T + DAY, () => undefined);
    const f = (await fileOf(sql, t.id))!;
    console.log("FAILED builtAt moved by (days):", (f.builtAt! - T) / DAY, "file kept:", !!f.file);
    expect(f.builtAt).toBe(T);
  });
});
describe("cost", () => {
  it("SCAN: old cheating reports cost the run nothing", async () => {
    const time = async (n: number) => {
      const sql = await db();
      await sql.run(`WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM c WHERE i < ${n}) INSERT INTO reports (reporter, target, reason, at) SELECT 'r' || i, 't' || (i % 5000), 'Cheating', ${T - 200 * DAY} + i FROM c`);
      const s = performance.now();
      for (let i = 0; i < 5; i++) await filesRun(sql, T + i);
      return Math.round((performance.now() - s) / 5 * 10) / 10;
    };
    console.log("SCAN ms a run with 0, 50k, 200k cheating reports older than 30 days:", await time(1), await time(50_000), await time(200_000));
  }, 60_000);
});
