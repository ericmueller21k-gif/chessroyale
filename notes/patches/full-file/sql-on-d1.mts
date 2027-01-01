import { writeFileSync } from "node:fs";
import { memoryDb } from "/home/user/chessroyale/packages/server/test/memory-db.ts";
import { ensureSchema, type Sql } from "/home/user/chessroyale/packages/server/src/accounts.ts";
import { filesRun, fileNow, gamesOf } from "/home/user/chessroyale/packages/server/src/fairplay-file.ts";
const { sql } = memoryDb();
await ensureSchema(sql);
const T = Date.now();
const lit = (v: unknown) => (v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const out: string[] = [];
const fill = (q: string, p: unknown[]) => { let i = 0; return q.replace(/\?(\d+)?/g, (_, n) => lit(p[n ? Number(n) - 1 : i++])); };
const rec: Sql = { ...sql,
  run: async (q, ...p) => { out.push(fill(q, p)); await sql.run(q, ...p); },
  first: async (q, ...p) => { out.push(fill(q, p)); return sql.first(q, ...p) as never; },
  all: async (q, ...p) => { out.push(fill(q, p)); return sql.all(q, ...p) as never; } };
await filesRun(rec, T); await gamesOf(rec, "someone", T); await fileNow(rec, "someone", T);
const schema = (await sql.all<{ sql: string }>("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND type IN ('table','index') ORDER BY type DESC")).map((r) => r.sql);
writeFileSync(process.argv[2]!, [...schema, ...out].map((s) => s.replace(/\s+/g, " ").trim() + ";").join("\n"));
console.log(schema.length, out.length, Math.max(...out.map((o) => o.length)));
