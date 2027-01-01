/**
 * What fair play's 1 v 1 check costs the database, a game: the server's own functions (server fairplay-duel.ts, fairplay.ts) run against a
 * real D1 (Miniflare's, the Workers runtime's SQLite, whose answers carry the rows read and written that D1 bills) holding a season of
 * games. Each step of a finished game is run in order and every statement counted, by step and by statement.
 *
 *   npx tsx packages/server/scripts/anticheat-db-cost.ts [players] [games a day] [days whole] [days slim] [sides waiting for the deep check] [games waiting for their devices]
 *
 * The filler games carry a played game's own row (its moves, times and checks), so rows are as wide as production's.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getPlatformProxy } from "wrangler";
import { FAIRPLAY } from "@chessroyale/core";
import { START_FEN, applyMove, legalMoves, type JudgeReport } from "@chessroyale/chess";
import { duelJudgePlies, duelJudgeVersion, duelPositions } from "@chessroyale/chess/duel";
import { createGuest, ensureSchema, type Sql } from "../src/accounts.ts";
import { purgeEvidence, reportPlayer } from "../src/fairplay.ts";
import { acceptJudging, duelDigestLine, duelRun, residentDeep, residentHuman, residentJudging, residentsDeepList, residentsHumanList, residentsJudgeList } from "../src/fairplay-duel.ts";
import { purgeDuelGames, recordDuel, type FinishedDuel } from "../src/ranked.ts";

const [PLAYERS = 1000, PER_DAY = 2000, WHOLE = 30, SLIM = 60, WAITING = 500, UNSETTLED = 60] = process.argv.slice(2).map(Number);
const MIN = 60_000;
const DAY = 86_400_000;
const NOW = Date.now();

interface Tally { calls: number; read: number; written: number; ms: number; worst: number }
const steps = new Map<string, Tally>();
const statements = new Map<string, Tally>();
let step = "setup";
const add = (m: Map<string, Tally>, k: string, read: number, written: number, ms: number) => {
  const t = m.get(k) ?? { calls: 0, read: 0, written: 0, ms: 0, worst: 0 };
  m.set(k, { calls: t.calls + 1, read: t.read + read, written: t.written + written, ms: t.ms + ms, worst: Math.max(t.worst, read) });
};

// (A config of its own: the database alone, in memory, nothing of the repo's or the account's.)
const config = join(mkdtempSync(join(tmpdir(), "db-cost-")), "wrangler.json");
writeFileSync(config, JSON.stringify({ name: "db-cost", compatibility_date: "2026-01-01", d1_databases: [{ binding: "DB", database_name: "cost", database_id: "cost" }] }));
const proxy = await getPlatformProxy<{ DB: D1Database }>({ configPath: config, persist: false });
const db = proxy.env.DB;
type Meta = { rows_read?: number; rows_written?: number; duration?: number };
const note = (q: string, meta: Meta) => {
  if (step === "setup") return;
  add(steps, step, meta.rows_read ?? 0, meta.rows_written ?? 0, meta.duration ?? 0);
  add(statements, `${step} | ${q.replace(/\s+/g, " ").trim().slice(0, 170)}`, meta.rows_read ?? 0, meta.rows_written ?? 0, meta.duration ?? 0);
};
const ask = async (q: string, p: unknown[]) => {
  const r = await db.prepare(q).bind(...p).all();
  note(q, r.meta as Meta);
  return r.results;
};
const sql: Sql = {
  run: async (q, ...p) => void (await ask(q, p)),
  first: async (q, ...p) => ((await ask(q, p))[0] ?? null) as never,
  all: async (q, ...p) => (await ask(q, p)) as never,
  batch: async (list) => {
    if (!list.length) return;
    const rs = await db.batch(list.map((s) => db.prepare(s.sql).bind(...s.params)));
    rs.forEach((r, i) => note(list[i]!.sql, r.meta as Meta));
  },
};

/** A long legal game, the same for a seed. */
function line(seed: number, plies = 64): string[] {
  let x = seed;
  let fen = START_FEN;
  const moves: string[] = [];
  for (let i = 0; i < plies; i++) {
    const legal = legalMoves(fen);
    if (!legal.length) break;
    x = (x * 1103515245 + 12345) % 2147483648;
    moves.push(legal[x % legal.length]!);
    fen = applyMove(fen, moves.at(-1)!);
  }
  return moves;
}
const hash = (m: string) => [...m].reduce((a, ch) => a + ch.charCodeAt(0), 0);
/** A person's report for a ply: the move played some points behind the best in every other position. */
function report(fen: string, played: string, ply: number): JudgeReport {
  const all = legalMoves(fen).map((m) => ({ move: m, expected: m === played ? (Math.floor(ply / 2) % 2 ? 0.56 : 0.5) : 0.56 - (hash(m) % 30) / 100 }));
  const top = [...all].sort((a, b) => b.expected - a.expected).slice(0, 8);
  return { top, extra: top.some((t) => t.move === played) ? [] : [all.find((a) => a.move === played)!] };
}
const BUILD = { app: "cost", engine: duelJudgeVersion() };
const CHUNK = 12;

await ensureSchema(sql, db);
const people = [];
for (let i = 0; i < 6; i++) people.push((await createGuest(sql, NOW - 90 * DAY, `P${i}`)).user);
let made = 0;
async function play(w: { id: string }, b: { id: string }, endedAt: number, seed: number): Promise<{ id: string; moves: string[] }> {
  const id = `G${String(made++).padStart(4, "0")}-${endedAt}`;
  const moves = line(seed);
  await recordDuel(sql, { id, players: { w: w.id, b: b.id }, control: "blitz", result: "1-0", reason: "resign", moves, times: moves.map(() => 3000), startedAt: endedAt - 6 * MIN, endedAt } satisfies FinishedDuel);
  return { id, moves };
}
/** Both devices' posts (or one's), a dozen plies at a time, as the app sends them. */
async function devices(g: { id: string; moves: string[] }, who: { id: string }[], at: number) {
  const fens = duelPositions(g.moves);
  const plies = duelJudgePlies(g.moves);
  for (let i = 0; i < plies.length; i += CHUNK)
    for (const u of who) await acceptJudging(sql, u, { game: g.id, reports: Object.fromEntries(plies.slice(i, i + CHUNK).map((p) => [String(p), report(fens[p]!, g.moves[p]!, p)])), version: BUILD }, at);
}
async function program(at: number) {
  const { games } = await residentsJudgeList(sql, 3, at);
  for (const g of games) {
    const fens = duelPositions(g.moves);
    for (let i = 0; i < g.plies.length; i += CHUNK)
      await residentJudging(sql, { game: g.game, reports: Object.fromEntries(g.plies.slice(i, i + CHUNK).map((p) => [String(p), report(fens[p]!, g.moves[p]!, p)])), version: { engine: BUILD.engine } }, at);
  }
  return games.length;
}
async function price(at: number) {
  const { sides } = await residentsHumanList(sql, 3);
  for (const s of sides) await residentHuman(sql, { game: s.game, side: s.side, level: s.level, prices: Object.fromEntries(s.plies.map((p) => [p.ply, [0.5, 0.3, 0.5]])) }, at);
  return sides.length;
}
async function deep(at: number) {
  const { sides } = await residentsDeepList(sql, 1, at);
  for (const s of sides) {
    const fens = duelPositions(s.moves);
    const scores = Object.fromEntries(s.plies.map((p) => [String(p.ply), report(fens[p.ply]!, s.moves[p.ply]!, p.ply).top.map((t) => [t.move, t.expected]).concat(report(fens[p.ply]!, s.moves[p.ply]!, p.ply).extra.map((t) => [t.move, t.expected]))]));
    const prices = Object.fromEntries(s.plies.map((p) => [String(p.ply), [0.5, 0.3, 0.5]]));
    await residentDeep(sql, { game: s.game, side: s.side, level: s.level, scores, prices, ...(s.top !== undefined ? { topPrices: prices } : {}) }, at);
  }
  return sides.length;
}

// ---------------- The filler: one played game's own row, copied over a season of players and days ----------------
const seedGame = await play(people[0]!, people[1]!, NOW - 40 * MIN, 3);
await devices(seedGame, [people[0]!, people[1]!], NOW - 39 * MIN);
while (await price(NOW - 38 * MIN));
const wide = await sql.first<{ n: number }>("SELECT length(checked) + length(moves) + length(times) AS n FROM ranked_1v1_games WHERE id = ?", seedGame.id);
await sql.run(`WITH RECURSIVE s(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM s WHERE n < ?) INSERT INTO users (id, name, icon, email, created_at, last_seen) SELECT 'f' || n, 'F', '♟', 'f' || n || '@example.com', ?, ? FROM s`, PLAYERS, NOW - 90 * DAY, NOW);
await sql.run(`INSERT INTO ranked_1v1 (user_id, rating, rd, games, ladder, updated_at) SELECT id, 1200 + abs(random()) % 900, 60, 200, 1000, ? FROM users WHERE id LIKE 'f%' AND email LIKE '%example.com'`, NOW).catch(async () => {
  const cols = (await db.prepare("SELECT * FROM ranked_1v1 LIMIT 1").all()).results[0]!;
  const names = Object.keys(cols).filter((c) => c !== "user_id");
  await db.prepare(`INSERT INTO ranked_1v1 (user_id, ${names.join(", ")}) SELECT u.id, ${names.map((c) => `r.${c}`).join(", ")} FROM users u, (SELECT * FROM ranked_1v1 LIMIT 1) r WHERE u.email LIKE 'f%@example.com'`).run();
});
const cols = Object.keys((await db.prepare("SELECT * FROM ranked_1v1_games WHERE id = ?").bind(seedGame.id).all()).results[0]!);
const waiting = new Set(["server_wait", "human_wait"]);
const copy = async (from: number, n: number, first: number, slim: boolean) => {
  const every = Math.max(1, Math.floor(DAY / PER_DAY));
  const value = (c: string) =>
    c === "id" ? `'X' || printf('%07d', s.n) || '-' || (${first} - s.n * ${every})` : c === "white_id" ? `'f' || (1 + abs(random()) % ${PLAYERS})` : c === "black_id" ? `'f' || (1 + abs(random()) % ${PLAYERS})` : c === "ended_at" || c === "started_at" || c === "fair_at" ? `${first} - s.n * ${every}` : waiting.has(c) ? "0" : slim && ["moves", "times"].includes(c) ? "''" : slim && c === "checked" ? "NULL" : `g.${c}`;
  for (let k = from; k < from + n; k += 20_000)
    await db.prepare(`WITH RECURSIVE s(n) AS (SELECT ${k} UNION ALL SELECT n + 1 FROM s WHERE n < ${Math.min(k + 20_000, from + n) - 1}) INSERT INTO ranked_1v1_games (${cols.join(", ")}) SELECT ${cols.map(value).join(", ")} FROM s, (SELECT * FROM ranked_1v1_games WHERE id = '${seedGame.id}') g`).run();
};
await copy(1, WHOLE * PER_DAY, NOW - 60 * MIN, false);
await copy(WHOLE * PER_DAY + 1, SLIM * PER_DAY, NOW - 60 * MIN, true);
// (Old checks from before the filler that still ask for the deep check, a few hundred, as a day's queue has.)
await db.prepare(`UPDATE ranked_1v1_games SET server_wait = 3, checked = json_set(checked, '$.w.want', 'a new or fast-rising account', '$.w.t', 2) WHERE id IN (SELECT id FROM ranked_1v1_games WHERE id LIKE 'X%' AND checked IS NOT NULL ORDER BY ended_at DESC LIMIT ${WAITING})`).run();
// (Games between people in the last half hour that still wait for their devices.)
await db.prepare(`UPDATE ranked_1v1_games SET fair_at = NULL, judged = NULL, ended_at = ${NOW} - (abs(random()) % ${25 * MIN}) WHERE id IN (SELECT id FROM ranked_1v1_games WHERE id LIKE 'X%' AND checked IS NOT NULL AND server_wait = 0 ORDER BY ended_at DESC LIMIT ${UNSETTLED})`).run();
// (The players measured have a history of their own.)
await db.prepare(`UPDATE ranked_1v1_games SET white_id = '${people[2]!.id}' WHERE id IN (SELECT id FROM ranked_1v1_games WHERE id LIKE 'X%' ORDER BY ended_at DESC LIMIT 40 OFFSET 1000)`).run();
await db.prepare(`UPDATE ranked_1v1_games SET black_id = '${people[3]!.id}' WHERE id IN (SELECT id FROM ranked_1v1_games WHERE id LIKE 'X%' ORDER BY ended_at DESC LIMIT 40 OFFSET 2000)`).run();
await db.prepare("ANALYZE").run().catch(() => undefined);
const total = await db.prepare("SELECT COUNT(*) AS n FROM ranked_1v1_games").first<{ n: number }>();

// ---------------- A finished game, step by step ----------------
const [ , , ann, bob, cat, dan] = people as unknown as { id: string }[];
const N = 5;
const games = [];
for (let i = 0; i < N; i++) {
  step = "1 the game recorded";
  games.push(await play(ann!, bob!, NOW - (20 - i) * MIN, 100 + i));
  step = "2 both devices' posts, the last one settling it";
  await devices(games[i]!, [ann!, bob!], NOW - (19 - i) * MIN);
}
step = "3 the pricing list and its posts";
for (let i = 0; i < 4 * N; i++) if (!(await price(NOW))) break;
step = "4 one deep check, listed and posted";
for (let i = 0; i < N; i++) await deep(NOW);
step = "5 an idle ask of the pricing list";
for (let i = 0; i < N; i++) await residentsHumanList(sql, 3);
step = "6 an idle ask of the judge's list";
for (let i = 0; i < N; i++) await residentsJudgeList(sql, 3, NOW);
step = "7 the 15-minute 1 v 1 pass";
await duelRun(sql, NOW, { queries: 300 });
step = "8 the 15-minute slimming of old games";
await purgeDuelGames(sql, NOW);
step = "9 a cheating report";
await reportPlayer(sql, { ...(ann as object), resident: 0 } as never, bob!.id, "Cheating", games[0]!.id.slice(0, 5), NOW);
step = "10 the digest's 1 v 1 line";
await duelDigestLine(sql, NOW);
step = "11 one side our program scores";
const late = await play(cat!, dan!, NOW - (FAIRPLAY.duel.settleMinutes + 5) * MIN, 900);
void late;
await program(NOW);
void purgeEvidence;

const per: Record<string, number> = { "1 the game recorded": N, "2 both devices' posts, the last one settling it": N, "3 the pricing list and its posts": N, "4 one deep check, listed and posted": N, "5 an idle ask of the pricing list": N, "6 an idle ask of the judge's list": N };
console.log(`${total!.n} games (${WHOLE} days whole, ${SLIM} days slim), ${PLAYERS} players, ${PER_DAY} games a day; ${WAITING} sides waiting for the deep check, ${UNSETTLED} games waiting for their devices; a whole game's text ${wide!.n} bytes\n`);
console.log("| Step | Statements | Rows read | Rows written | ms |\n| --- | --- | --- | --- | --- |");
for (const [k, t] of steps) console.log(`| ${k} | ${(t.calls / (per[k] ?? 1)).toFixed(1)} | ${Math.round(t.read / (per[k] ?? 1))} | ${(t.written / (per[k] ?? 1)).toFixed(1)} | ${(t.ms / (per[k] ?? 1)).toFixed(1)} |`);
console.log("\nThe statements that read the most, each call:");
for (const [k, t] of [...statements].sort((a, b) => b[1].read / b[1].calls - a[1].read / a[1].calls).slice(0, 22)) console.log(`${Math.round(t.read / t.calls)} rows (worst ${t.worst}), ${(t.ms / t.calls).toFixed(1)} ms, ${t.calls} calls: ${k}`);
await proxy.dispose();
process.exit(0);
