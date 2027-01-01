/** The reviewer's timing of the pairs tab on made-up games. Ratings stay as they began, so its honest listings are more than a real month's. */
// SHAPE=<people>,<how near in rating opponents are>,<looks> GAMES=<n> TAG=<name> npx vitest run <this file, copied to packages/server/test/>
import { it } from "vitest";
import { ensureSchema } from "../src/accounts.ts";
import { oneSidedPairs } from "../src/fairplay-pairs.ts";
import { FAIRPLAY } from "@chessroyale/core";
import { memoryDb } from "./memory-db.ts";
const DAY = 86_400_000, NOW = Date.UTC(2027, 0, 1, 12);
const [P, NEAR, LOOKS] = process.env.SHAPE!.split(",").map(Number) as [number, number, number];
const GAMES = Number(process.env.GAMES ?? 300_000);
let s = 7; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const norm = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
it("bench", async () => {
  const { sql, db } = memoryDb() as any;
  await ensureSchema(sql);
  const cols = (await sql.all("PRAGMA table_info(users)")) as any[];
  const need = cols.filter((c) => (c.notnull && c.dflt_value === null) || c.pk).map((c) => c.name);
  const id = (i: number) => `u${String(i).padStart(6, "0")}`;
  const ALTS = 5;
  db.exec("BEGIN");
  const u = db.prepare(`INSERT INTO users (${need.join(",")}) VALUES (${need.map(() => "?").join(",")})`);
  for (let i = 0; i < P + ALTS + 1; i++) u.run(...need.map((c: string) => { const t = cols.find((x) => x.name === c).type; return c === "id" ? id(i) : /INT/.test(t) ? 1 : `${c}${i}`; }));
  // True strength spread 300, ratings off by 60; the opponent is one of the NEAR nearest in rating.
  const t = Array.from({ length: P }, () => 1500 + 300 * norm()).sort((a, b) => a - b);
  const r = t.map((x) => x + 60 * norm());
  const g = db.prepare("INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, pre, white_points, black_points, nonce) VALUES (?, ?, ?, 'blitz', ?, 'resign', '', '', ?, ?, ?, 10, -10, 'n')");
  const add = (k: string, a: number, b: number, win: boolean, ra: number, rb: number, at: number) => g.run(k, id(a), id(b), win ? "1-0" : "0-1", at, at, JSON.stringify({ w: { r: ra, rd: 60 }, b: { r: rb, rd: 60 } }));
  const limit = new Map<string, number>();
  for (let i = 0, k = 0; k < GAMES && i < GAMES * 4; i++) {
    const a = Math.floor(rnd() * P); let b = a + Math.floor((rnd() - 0.5) * NEAR);
    if (b === a || b < 0 || b >= P) continue;
    const day = Math.floor(rnd() * 30), key = `${Math.min(a, b)} ${Math.max(a, b)} ${day}`;
    if ((limit.get(key) ?? 0) >= 3) continue; limit.set(key, (limit.get(key) ?? 0) + 1); k++;
    add(`g${k}`, a, b, rnd() < 1 / (1 + 10 ** ((t[b]! - t[a]!) / 400)), r[a]!, r[b]!, NOW - DAY * day - 1000 * i % DAY - 1);
  }
  for (let a = 0; a < ALTS; a++) for (let i = 0; i < 7; i++) add(`f${a}-${i}`, P, P + 1 + a, true, 1500, 1500, NOW - DAY * (i + 1));
  for (let i = 0; i < LOOKS; i++) db.prepare("INSERT OR IGNORE INTO fairplay_looked VALUES (?, '', ?, 'x')").run(id(Math.floor(rnd() * P)), NOW - 20 * DAY);
  db.exec("COMMIT");
  const fed = (z: any) => z.many.find((m: any) => m.winner.id === id(P))?.from.length ?? 0;
  const S = FAIRPLAY.duel.pairs as any;
  const run = async (name: string, set: any) => { const t0 = performance.now(); const x = await oneSidedPairs(sql, NOW, set); console.log(`RESULT ${process.env.TAG} ${P}/${NEAR}/${GAMES} ${name}: ${(performance.now() - t0).toFixed(0)} ms, pairs ${x.pairs.length}, many ${x.many.length}, fed ${fed(x)} of 5`); };
  await run("as sent", S);
  await run("pairs list alone (as at 5d69dcd06)", { ...S, many: { ...S.many, minGames: 15, accounts: 1e9 } });
  await run("read 3000", { ...S, read: 3000 });
  await run("read 5000", { ...S, read: 5000 });
}, 200_000);
