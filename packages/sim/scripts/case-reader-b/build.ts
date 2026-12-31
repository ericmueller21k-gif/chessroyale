/**
 * The learned case reader's learning files: each player as they were, then variants made by plant.ts, encoded as the reader encodes them.
 *   npx tsx packages/sim/scripts/case-reader-b/build.ts <out dir> <players.jsonl | bank:N:GAMES> <variants> <seed> [part/parts]
 * TODAY=1 adds today's rules' score after 5, 10 and 30 games (today.ts), for the held-out files.
 * Writes moves.f32, games.f32, start.i32, counted.u8, engine.u8 and cases.json (one row a case). None of it is ever committed.
 */
import { mkdirSync, writeFileSync, openSync, writeSync, closeSync } from "node:fs";
import { mulberry32 } from "@chessroyale/core";
import { CASE_STORIES, type CasePlayer } from "../../../anticheat/src/case-reader/format.ts";
import { encodePlayer } from "../../../anticheat/src/case-reader-b/encode.ts";
import { playersIn } from "../case-reader/lines.ts";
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

const files = Object.fromEntries(["moves.f32", "games.f32", "start.i32", "counted.u8", "engine.u8"].map((f) => [f, openSync(`${dir}/${f}`, "w")]));
const put = (f: string, a: ArrayBufferView) => a.byteLength && writeSync(files[f]!, Buffer.from(a.buffer, a.byteOffset, a.byteLength));
const cases: { id: string; v: number; story: number; kind: string; games: number; moves: number; engine: number; counted: number; today?: number[] }[] = [];
players.forEach((p, i) => {
  const r = mulberry32((Number(seed) * 7919 + (i * n + k) * 104_729) >>> 0);
  const list: Case[] = [{ player: p, story: "honest", kind: "real", engine: new Uint8Array(p.games.reduce((t, g) => t + g.moves.filter((m) => !m.book).length, 0)) }];
  for (let v = 1; v < Number(variants); v++) list.push(v % 2 ? plant(p, r) : sham(p, r));
  list.forEach((c, v) => {
    const e = encodePlayer(c.player);
    put("moves.f32", e.moves);
    put("games.f32", e.games);
    put("start.i32", e.start);
    put("counted.u8", e.counted);
    put("engine.u8", c.engine);
    cases.push({ id: p.id, v, story: CASE_STORIES.indexOf(c.story), kind: c.kind, games: p.games.length, moves: e.counted.length, engine: c.engine.reduce((a, b) => a + b, 0), counted: e.counted.reduce((a, b) => a + b, 0), ...(process.env.TODAY ? { today: todayScores(c.player, [5, 10, 30]) } : {}) });
  });
});
Object.values(files).forEach((f) => closeSync(f));
writeFileSync(`${dir}/cases.json`, JSON.stringify(cases));
console.log(`${players.length} players, ${cases.length} cases, ${cases.reduce((t, c) => t + c.moves, 0)} moves; stories ${CASE_STORIES.map((s, j) => `${s} ${cases.filter((c) => c.story === j).length}`).join(", ")}`);
