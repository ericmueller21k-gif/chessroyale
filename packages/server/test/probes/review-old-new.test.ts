import { expect, it } from "vitest";
import { createGuest, ensureSchema, signInWithIdentity, type Sql, type User } from "../../src/accounts.ts";
import * as now_ from "../../src/fairplay.ts";
import * as old_ from "./old-fairplay.ts";
import { memoryDb } from "../memory-db.ts";
const DAY = 86_400_000;
const rng = (s: number) => () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
// The same random history through the old file and the new: each report's outcome and every row of the log, matches, games and cases must agree.
async function run(mod: typeof now_, seed: number) {
  const r = rng(seed), { sql } = memoryDb();
  await ensureSchema(sql);
  const us: User[] = [];
  for (let i = 0; i < 9; i++) {
    const g = (await createGuest(sql, 1000, `P${i}`)).user;
    await sql.run("UPDATE users SET id = ? WHERE id = ?", `u${i}`, g.id);
    const u = (await sql.first<User>("SELECT * FROM users WHERE id = ?", `u${i}`))!;
    us.push(r() < 0.85 ? await signInWithIdentity(sql, u, "email", `p${i}@example.com`, {}, 1000) : u);
  }
  if (r() < 0.5) await sql.run("UPDATE users SET resident = 1 WHERE id = 'u7'");
  if (r() < 0.5) await sql.run("UPDATE users SET test = 1 WHERE id = 'u8'");
  let n = 0;
  for (const a of us) for (const b of us) if (a.id < b.id && r() < 0.75) await sql.run("INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce) VALUES (?, ?, ?, 'blitz', '1-0', 'resign', '', '', 1, 1, 'x')", `g${n++}`, a.id, b.id);
  let t = Date.UTC(2027, 0, 1);
  let placed = 0;
  for (let i = 0; i < 70; i++) {
    t += Math.floor(r() * 1.2 * DAY);
    const a = us[Math.floor(r() * 9)]!, b = us[Math.floor(r() * 9)]!, k = r();
    if (k < 0.7) await mod.reportPlayer(sql, a, b.id, r() < 0.9 ? "Cheating" : "Something else", null, t);
    else if (k < 0.8) await sql.run("INSERT INTO fairplay_matches (user_id, lobby, mode, played_at, counted, perf, score, level, summary, moves, deep_queued, deep_done) VALUES (?, 'ABCDE', 'crowd', ?, 12, 1, 0, 'none', ?, '[]', 0, 1)", b.id, t - 1000, JSON.stringify({ counted: 12, deepAt: t, deepChecked: 12 }));
    else if (k < 0.86) await mod.setCase(sql, b.id, r() < 0.5 ? "review" : "cleared", "admin:x@example.com", "a look", t);
    else if (k < 0.9) await sql.run("DELETE FROM fairplay_cases WHERE user_id = ?", b.id);
    else await mod.placeWaiting(sql, t);
  }
  const rows = await Promise.all(["fairplay_log", "fairplay_cases", "fairplay_matches", "reports"].map((x) => sql.all(`SELECT * FROM ${x}`)));
  placed = (rows[0] as { by: string; action: string }[]).filter((l) => l.by === "reports" && l.action === "note").length;
  return { rows, placed };
}
it("old and new rules agree on random reports", async () => {
  let placed = 0;
  for (let s = 1; s <= 40; s++) {
    const [o, n] = [await run(old_ as never, s * 7919), await run(now_, s * 7919)];
    expect(n.rows).toEqual(o.rows);
    placed += n.placed;
  }
  console.log("40 histories agree; places given:", placed);
}, 100_000);
