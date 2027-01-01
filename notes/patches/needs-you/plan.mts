import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
const src = readFileSync("packages/server/src/fairplay.ts", "utf8");
const q = src.slice(src.indexOf("`WITH open AS") + 1, src.indexOf("ORDER BY random() LIMIT ?`") + 25);
const db = new DatabaseSync(":memory:");
const sch = readFileSync("packages/server/src/fairplay-schema.ts", "utf8") + readFileSync("packages/server/src/accounts.ts", "utf8");
db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE fairplay_duel(user_id TEXT PRIMARY KEY, level TEXT, at INTEGER);");
for (const t of ["fairplay_cases", "fairplay_log", "fairplay_matches"]) db.exec(sch.match(new RegExp("CREATE TABLE IF NOT EXISTS " + t + " \\([\\s\\S]*?\\n  \\)"))![0]);
db.exec("ALTER TABLE fairplay_matches ADD COLUMN deep_queued INTEGER; ALTER TABLE fairplay_matches ADD COLUMN deep_done INTEGER;");
for (const m of sch.matchAll(/`(CREATE INDEX IF NOT EXISTS fairplay_(?:cases|log|matches)_[^`]*)`/g)) try { db.exec(m[1]!); } catch (e) { console.log(String(e)); }
const show = (t: string) => { console.log("--", t); for (const r of db.prepare("EXPLAIN QUERY PLAN " + q).all(10) as { detail: string }[]) console.log(r.detail); };
show("no statistics");
db.exec("BEGIN"); for (let i = 0; i < 20000; i++) db.exec(`INSERT INTO fairplay_matches(user_id,mode,played_at,counted,score,level,summary,moves,deep_queued) VALUES('u${i % 500}','crowd',${i},9,1,'none','{}','[]',${i % 40 ? 0 : 1})`);
for (let i = 0; i < 500; i++) db.exec(`INSERT INTO fairplay_cases(user_id,status,opened_at,updated_at) VALUES('u${i}','${i % 10 ? "closed" : "review"}',1,1); INSERT INTO fairplay_log(user_id,at,action,by) VALUES('u${i}',1,'review','detection')`);
db.exec("COMMIT; ANALYZE"); show("with statistics");
