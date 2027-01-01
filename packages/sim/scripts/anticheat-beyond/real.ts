/**
 * The examiner's question (c): does looking for telling positions also look for the places where our model of a person is wrong? Real people's
 * own moves (Lichess's open database, rated within 100 of LEVEL, rapid and blitz) are read as examiner.ts reads its players: the judge's
 * scores and Maia at LEVEL in every position the checks would count. `read` sorts the positions by how telling they are and sets what
 * real people show there beside what the model says a person shows. Accounts Lichess marked by now are left out.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-beyond/real.ts run <slot> <slots> <sides> | labels | read
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { HumanUciEngine, legalMoves } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { duelPositions, isTheory } from "@chessroyale/chess/duel";
import { maiaProcess } from "../../src/maia-process.ts";
import { fnv1a, speedOf } from "../anticheat-real/common.ts";
import { toUci } from "../anticheat-real/judge.ts";
import { chunkGames, fileSize } from "../anticheat-real/scan.ts";
import { mean, sd } from "../anticheat-real/stats.ts";
import { DIR, LEVEL, engineChances, personChance, telling, type Answer } from "./examiner.ts";

interface RealSide {
  key: string;
  g: string;
  rating: number;
  answers: Answer[];
}
const NODES = 60_000;
const [mode, a, b, c] = process.argv.slice(2);
const files = () => readdirSync(DIR).filter((x) => x.startsWith(`real-${LEVEL}-`));
const load = (): RealSide[] => files().flatMap((f) => readFileSync(DIR + f, "utf8").split("\n").filter((l) => l.endsWith("}")).map((l) => JSON.parse(l) as RealSide));

async function run(slot: number, slots: number, sides: number): Promise<void> {
  const have = new Set(load().map((s) => s.key));
  const pick: { key: string; g: string; rating: number; side: 0 | 1; moves: string[] }[] = [];
  const seen = new Set<string>();
  await chunkGames(Number(process.env.RANGE ?? 150), fileSize(), tmpdir() + `/beyond-real-${slot}.zst`, (g) => {
    if (speedOf(g[2]) === "bullet") return;
    for (const side of [0, 1] as const) {
      const key = (g[3 + side] as string).toLowerCase();
      const rating = g[5 + side] as number;
      // (One game a person, so no one person weighs more than another.)
      if (Math.abs(rating - LEVEL) > 100 || seen.has(key) || fnv1a(key) % slots !== slot) continue;
      const moves = toUci(g[11].split(" "));
      if (!moves || moves.length < 30) continue;
      seen.add(key);
      pick.push({ key, g: g[0], rating, side, moves });
    }
  });
  pick.sort((x, y) => fnv1a(x.key + "#real") - fnv1a(y.key + "#real"));
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
  const judge = await createNodeEngine({ nodes: NODES, hashMb: 32 });
  let n = 0;
  for (const p of pick.slice(0, sides)) {
    if (have.has(p.key)) continue;
    const fens = duelPositions(p.moves);
    const answers: Answer[] = [];
    for (let ply = p.side; ply < p.moves.length; ply += 2) {
      const fen = fens[ply]!;
      const legal = legalMoves(fen).length;
      if (ply < 8 || legal < 2 || isTheory(fen)) continue;
      const move = p.moves[ply]!;
      const top = (await judge.topMovesAt(fen, Math.min(8, legal), NODES)).map((x): [string, number] => [x.move, x.expected]);
      if (!top.some((x) => x[0] === move)) top.push(...(await judge.scoreMovesAt(fen, [move], NODES / 4)).map((x): [string, number] => [x.move, x.expected]));
      if (!top.some((x) => x[0] === move)) continue;
      const best = Math.max(...top.map((x) => x[1]));
      if (best >= 0.97 || best <= 0.03) continue;
      const m = (await maia.candidates(fen, LEVEL, null, { temperature: 0, topP: 1, multipv: 20 }))!.moves.map((x): [string, number] => [x.move, x.p]);
      answers.push({ ply, move, counts: true, maia: m, top });
    }
    appendFileSync(DIR + `real-${LEVEL}-${slot}.jsonl`, JSON.stringify({ key: p.key, g: p.g, rating: p.rating, answers }) + "\n");
    if (++n % 20 === 0) console.log(`slot ${slot}: ${n} sides`);
  }
  console.log(`slot ${slot} done: ${n} sides`);
  process.exit(0);
}

function labels(): void {
  const keys = [...new Set(load().map((s) => s.key))];
  const out: Record<string, boolean> = {};
  for (let i = 0; i < keys.length; i += 300) {
    const r = spawnSync("curl", ["-sS", "-X", "POST", "-H", "Content-Type: text/plain", "-A", "research-script", "--data-binary", "@-", "https://lichess.org/api/users?profile=false"], { input: keys.slice(i, i + 300).join(","), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    for (const u of JSON.parse(r.stdout) as { id: string; tosViolation?: boolean; disabled?: boolean }[]) out[u.id] = !u.tosViolation && !u.disabled;
  }
  writeFileSync(DIR + `real-labels-${LEVEL}.json`, JSON.stringify(out));
  console.log(`${keys.length} people, ${Object.values(out).filter(Boolean).length} clean`);
}

function read(): void {
  const file = DIR + `real-labels-${LEVEL}.json`;
  const ok: Record<string, boolean> | null = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  const sides = load().filter((s) => !ok || ok[s.key]);
  const rows = sides.flatMap((s) =>
    s.answers.map((x) => {
      const legal = Math.max(x.top.length, x.maia.length);
      const e = engineChances(x.top, legal);
      const ev = (m: string) => Math.log((e.get(m) ?? 0.05 / legal) / personChance(x.maia, m, legal));
      const moves = [...new Set([...x.maia.map((y) => y[0]), ...x.top.map((y) => y[0])])];
      // (What the model says a person's move here shows on average, and how often it's the judge's best.)
      const p = moves.map((m) => personChance(x.maia, m, legal));
      const z = p.reduce((t, v) => t + v, 0);
      const best = x.top.reduce((q, y) => (y[1] > q[1] ? y : q))[0];
      return { t: telling(x.maia, x.top, legal), real: ev(x.move), model: moves.reduce((t, m, i) => t + (p[i]! / z) * ev(m), 0), ratio: Math.exp(ev(x.move)), top: x.move === best ? 1 : 0, topModel: personChance(x.maia, best, legal) };
    }),
  );
  rows.sort((x, y) => x.t - y.t);
  console.log(`${sides.length} real people (one game each), ${rows.length} moves, rated ${LEVEL} ± 100; marks ${ok ? "left out" : "NOT checked yet"}`);
  console.log("| Positions | Evidence a move: real people | the model's people | Average ratio, real (1 or under is safe) | Plays the judge's best: real | model |\n| --- | --- | --- | --- | --- | --- |");
  const n = rows.length;
  for (const [name, lo, hi] of [["least telling fifth", 0, 0.2], ["second", 0.2, 0.4], ["third", 0.4, 0.6], ["fourth", 0.6, 0.8], ["most telling fifth", 0.8, 1], ["all", 0, 1]] as const) {
    const r = rows.slice(Math.floor(lo * n), Math.floor(hi * n));
    const se = sd(r.map((x) => x.real - x.model)) / Math.sqrt(r.length);
    console.log(`| ${name} (${r.length}) | ${mean(r.map((x) => x.real)).toFixed(2)} | ${mean(r.map((x) => x.model)).toFixed(2)} (apart ${(mean(r.map((x) => x.real - x.model))).toFixed(2)} ± ${(1.96 * se).toFixed(2)}) | ${mean(r.map((x) => x.ratio)).toFixed(2)} | ${(100 * mean(r.map((x) => x.top))).toFixed(0)}% | ${(100 * mean(r.map((x) => x.topModel))).toFixed(0)}% |`);
  }
  const g = sides.map((s) => s.answers.reduce((t, x) => t + Math.log((engineChances(x.top, Math.max(x.top.length, x.maia.length)).get(x.move) ?? 0.05 / Math.max(x.top.length, x.maia.length)) / personChance(x.maia, x.move, Math.max(x.top.length, x.maia.length))), 0));
  console.log(`A game's evidence, real people: ${mean(g).toFixed(2)}, spread ${sd(g).toFixed(2)}; highest ${Math.max(...g).toFixed(2)}`);
}
if (mode === "run") await run(Number(a), Number(b), Number(c));
else if (mode === "labels") labels();
else if (mode === "read") read();
else throw new Error("run <slot> <slots> <sides> | labels | read");
