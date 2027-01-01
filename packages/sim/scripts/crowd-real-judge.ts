/**
 * Real people's answers to one position, judged (nothing here ships): positions many rated Lichess games passed through (database.lichess.org,
 * CC0), each with what everybody played there and their rating, scored as the crowd's bank is (the judge's top 8 and every move people
 * chose, the full network's top 3). The input and output stay outside the repo; no names are read.
 *
 *   npx tsx packages/sim/scripts/crowd-real-judge.ts <picked.json> <out.jsonl> <worker> <workers>
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { isTheory } from "@chessroyale/chess/duel";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";

const [input, output, w, n] = [process.argv[2]!, process.argv[3]!, Number(process.argv[4]), Number(process.argv[5])];
const rows = JSON.parse(readFileSync(input, "utf8")) as { k: number; pre: string; ans: [string, number][] }[];
const done = new Set(existsSync(output) ? readFileSync(output, "utf8").split("\n").filter(Boolean).map((l) => (JSON.parse(l) as { pre: string }).pre) : []);
const judge = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
const deep = await createNodeEngine({ nodes: 1_000_000, hashMb: 64 }, STOCKFISH_FULL_BUILD);
for (let i = w; i < rows.length; i += n) {
  const r = rows[i]!;
  if (done.has(r.pre)) continue;
  const c = new Chess();
  for (const m of r.pre.split(" ")) c.move(m);
  const fen = c.fen();
  const uci = new Map(c.moves({ verbose: true }).map((m) => [m.san, m.from + m.to + (m.promotion ?? "")]));
  const ans = r.ans.flatMap(([san, elo]) => (uci.get(san) ? [[uci.get(san)!, elo] as const] : []));
  const count = new Map<string, number>();
  for (const [m] of ans) count.set(m, (count.get(m) ?? 0) + 1);
  const top = (await judge.topMoves(fen, DEFAULT_SETTINGS.botCandidateMoves)).map((m) => [m.move, m.expected] as const);
  const have = new Set(top.map(([m]) => m));
  const rest = [...count].filter(([m, k]) => !have.has(m) && k / ans.length >= 0.003).map(([m]) => m);
  const extra = rest.length ? (await judge.scoreMoves(fen, rest)).map((m) => [m.move, m.expected] as const) : [];
  const cheat = (await deep.topMoves(fen, 3)).map((m) => m.move);
  appendFileSync(output, JSON.stringify({ pre: r.pre, ply: r.k, fen, legal: uci.size, theory: isTheory(fen), last: c.history({ verbose: true }).at(-1), top, extra: Object.fromEntries(extra), cheat, ans }) + "\n");
}
judge.close();
deep.close();
