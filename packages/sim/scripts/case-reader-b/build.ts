/**
 * The learned case reader's learning files: each player as they were, then variants made by plant.ts, encoded as the reader encodes them.
 *   npx tsx packages/sim/scripts/case-reader-b/build.ts <out dir> <players.jsonl | bank:N:GAMES> <variants> <seed> [part/parts]
 * ANSWERS=<file,file> (the player table and the exam helper's answers): real players get variants, a simulated one is a case as it is, and
 * anyone the site marked, closed or lost is left out. SET=learn or choose keeps that set alone.
 * TODAY=1 adds today's rules' score after 5, 10 and 30 games (today.ts), for the held-out files.
 * Writes moves.f32, games.f32, start.i32, counted.u8, engine.u8 and cases.json (one row a case). None of it is ever committed.
 */
import { mkdirSync, readFileSync, writeFileSync, openSync, writeSync, closeSync } from "node:fs";
import { mulberry32 } from "@chessroyale/core";
import { CASE_STORIES, type CasePlayer } from "../../../anticheat/src/case-reader/format.ts";
import { encodePlayer } from "../../../anticheat/src/case-reader-b/encode.ts";
import { answersIn, playersIn, type CaseAnswer } from "../case-reader/lines.ts";
import { bankPlayer, bankSpots } from "./bank-players.ts";
import { plant, sham, type Case } from "./plant.ts";
import { todayScores } from "./today.ts";

const [dir, from, variants, seed, part = "0/1"] = process.argv.slice(2) as [string, string, string, string, string?];
const [k, n] = part.split("/").map(Number) as [number, number];
mkdirSync(dir, { recursive: true });
let players: CasePlayer[];
if (from.startsWith("bank:")) {
  const [, count, games] = from.split(":").map(Number) as [number, number, number];
  const spots = bankSpots();
  players = Array.from({ length: count }, (_, i) => (i % n === k ? bankPlayer(spots, `b${i}`, games, mulberry32(Number(seed) * 100_003 + i)) : null)).filter((x): x is CasePlayer => !!x);
} else {
  players = [];
  let i = 0;
  for await (const p of playersIn(from)) if (i++ % n === k) players.push(p);
}

/** What the answers files say: each player's truth, and for a simulated one its kind and the plies an engine chose, game by game. */
const told = (process.env.ANSWERS ?? "").split(",").filter(Boolean);
const answers: Map<string, CaseAnswer> = answersIn(told);
const planted = new Map<string, { kind: string; engine: number[][] }>();
/** How many of the month's players a real one stands for (0: picked on purpose, so never part of a bar). */
const weights = new Map<string, number>();
for (const f of told) {
  const text = readFileSync(f, "utf8").trim();
  type Row = { p: string | number; kind?: string; engine?: number[][]; weight?: number };
  for (const x of text.startsWith("[") ? (JSON.parse(text) as Row[]) : text.split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row)) {
    planted.set(String(x.p), { kind: x.kind ?? "", engine: x.engine ?? [] });
    weights.set(String(x.p), x.weight ?? 1);
  }
}
if (told.length) players = players.filter((p) => { const a = answers.get(p.id); return !!a && a.truth !== "out" && (!process.env.SET || a.set === process.env.SET); });

/** A simulated player as a case: the kept moves an engine chose, in the encoder's order. */
function asIs(p: CasePlayer, a: CaseAnswer): Case {
  const x = planted.get(p.id)!;
  const engine = p.games.flatMap((g, k) => g.moves.filter((m) => !m.book).map((m) => (x.engine[k]?.includes(m.ply) ? 1 : 0)));
  const said = x.engine.reduce((t, e) => t + e.length, 0);
  const found = engine.reduce((t: number, e) => t + e, 0);
  if (found < 0.8 * said) throw new Error(`player ${p.id}: ${found} of ${said} engine moves found among the judged ones`);
  return { player: p, story: a.truth as Case["story"], kind: `exam helper: ${x.kind}`, engine: Uint8Array.from(engine) };
}

const files = Object.fromEntries(["moves.f32", "games.f32", "start.i32", "counted.u8", "engine.u8"].map((f) => [f, openSync(`${dir}/${f}`, "w")]));
const put = (f: string, a: ArrayBufferView) => a.byteLength && writeSync(files[f]!, Buffer.from(a.buffer, a.byteOffset, a.byteLength));
const cases: { id: string; v: number; story: number; kind: string; games: number; moves: number; engine: number; counted: number; tags: string[]; weight: number; level: number; speed: string; today?: number[] }[] = [];
players.forEach((p, i) => {
  const r = mulberry32((Number(seed) * 7919 + (i * n + k) * 104_729) >>> 0);
  const list: Case[] = [{ player: p, story: "honest", kind: "real", engine: new Uint8Array(p.games.reduce((t, g) => t + g.moves.filter((m) => !m.book).length, 0)) }];
  const answer = answers.get(p.id);
  if (answer && answer.truth !== "real") list[0] = asIs(p, answer);
  else for (let v = 1; v < Number(variants); v++) list.push(v % 2 ? plant(p, r) : sham(p, r));
  list.forEach((c, v) => {
    const e = encodePlayer(c.player);
    put("moves.f32", e.moves);
    put("games.f32", e.games);
    put("start.i32", e.start);
    put("counted.u8", e.counted);
    put("engine.u8", c.engine);
    cases.push({ id: p.id, v: list.length === 1 && answer && answer.truth !== "real" ? -1 : v, tags: answer?.tags ?? [], weight: weights.get(p.id) ?? 1, level: p.games[0]!.levels[p.games[0]!.own]!, speed: p.games[0]!.speed, story: CASE_STORIES.indexOf(c.story), kind: c.kind, games: p.games.length, moves: e.counted.length, engine: c.engine.reduce((a, b) => a + b, 0), counted: e.counted.reduce((a, b) => a + b, 0), ...(process.env.TODAY ? { today: todayScores(c.player, [5, 10, 30]) } : {}) });
  });
});
Object.values(files).forEach((f) => closeSync(f));
writeFileSync(`${dir}/cases.json`, JSON.stringify(cases));
console.log(`${players.length} players, ${cases.length} cases, ${cases.reduce((t, c) => t + c.moves, 0)} moves; stories ${CASE_STORIES.map((s, j) => `${s} ${cases.filter((c) => c.story === j).length}`).join(", ")}`);
