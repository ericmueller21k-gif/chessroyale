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
import { createGuest, ensureSchema, type Sql } from "/home/user/chessroyale/packages/server/src/accounts.ts";
import { purgeEvidence, reportPlayer } from "/home/user/chessroyale/packages/server/src/fairplay.ts";
import { acceptJudging, duelDigestLine, duelRun, residentDeep, residentHuman, residentJudging, residentsDeepList, residentsHumanList, residentsJudgeList } from "/home/user/chessroyale/packages/server/src/fairplay-duel.ts";
import { purgeDuelGames, recordDuel, type FinishedDuel } from "/home/user/chessroyale/packages/server/src/ranked.ts";

const [PLAYERS = 1000, PER_DAY = 2000, WHOLE = 30, SLIM = 60, WAITING = 500, UNSETTLED = 60] = []  as number[];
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


const H = people[0]!;
for (const p of people) await sql.run("UPDATE users SET email = ? WHERE id = ?", p.id + "@example.com", p.id);
const show = async (what: string) => {
  const c = await sql.all("SELECT * FROM fairplay_cases WHERE user_id = ?", H.id).catch((e) => [String(e)]);
  const w = await sql.all<{ id: string; server_wait: number; c: string }>("SELECT id, server_wait, json_extract(checked,'$.w.want') AS c FROM ranked_1v1_games WHERE white_id = ? AND ended_at > ? ORDER BY ended_at", H.id, NOW);
  console.log("\n##", what, "\ncase:", JSON.stringify(c).slice(0, 700), "\ngames:", JSON.stringify(w));
};
const settle = async (g: {id: string; moves: string[]}, b: {id: string}, at: number) => { await devices(g, [H, b], at); while (await price(at)); };
const pre: { id: string; moves: string[] }[] = [];
for (let i = 0; i < 14; i++) { const g = await play(H, people[1 + (i % 5)]!, NOW - (40 - i) * 60 * MIN, 50 + i); await settle(g, people[1 + (i % 5)]!, NOW - (40 - i) * 60 * MIN + MIN); pre.push(g); }
await show("before any report, 14 games");
await sql.run("UPDATE ranked_1v1_games SET server_wait = 0, checked = json_remove(checked, '$.w.want', '$.w.t', '$.b.want', '$.b.t')");
const R = (i: number) => ({ ...(people[i] as object), resident: 0 }) as never;
console.log(await reportPlayer(sql, R(1), H.id, "Cheating", null, NOW));
await show("one report");
const g = await play(H, people[2]!, NOW + MIN, 99); await settle(g, people[2]!, NOW + 2 * MIN);
await show("the next game after it");
console.log(await reportPlayer(sql, R(2), H.id, "Cheating", null, NOW + 3 * MIN)); 
console.log(await reportPlayer(sql, R(3), H.id, "Cheating", null, NOW + 3 * MIN));
await show("three reporters");
await proxy.dispose(); process.exit(0);
