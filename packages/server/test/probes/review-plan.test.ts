import { it } from "vitest";
import { ensureSchema } from "../../src/accounts.ts";
import { filesRun, fileNow } from "../../src/fairplay-file.ts";
import { reportPlayer } from "../../src/fairplay.ts";
import { createGuest, signInWithIdentity, type Sql } from "../../src/accounts.ts";
import { memoryDb, sharedGame } from "../memory-db.ts";
it("plans", async () => {
  const { sql } = memoryDb();
  await ensureSchema(sql);
  const p = async (n: string) => signInWithIdentity(sql, (await createGuest(sql, 1000, n)).user, "email", `${n}@example.com`, {}, 1000);
  const [t, a, b] = [await p("t"), await p("a"), await p("b")];
  for (const x of [a, b]) await sharedGame(sql, x.id, t.id);
  const seen = new Set<string>();
  const w = (k: "run" | "first" | "all") => (async (q: string, ...v: unknown[]) => {
    if (!seen.has(q)) { seen.add(q); const pl = await sql.all<{ detail: string; id: number; parent: number }>(`EXPLAIN QUERY PLAN ${q}`, ...v); console.log(q.slice(0, 170).replace(/\s+/g, " ") + "\n   " + pl.map((x) => x.detail).join("\n   ")); }
    return (sql[k] as any)(q, ...v);
  });
  const spy = { ...sql, run: w("run"), first: w("first"), all: w("all") } as Sql;
  const T = Date.UTC(2027, 0, 1);
  for (const x of [a, b]) await reportPlayer(sql, x, t.id, "Cheating", null, T);
  await filesRun(spy, T + 1);
  await fileNow(spy, t.id, T + 2);
});
