/**
 * The examiner's room: in positions where our program is to move, how telling is the answer after the move it would draw, and after the most
 * telling move of a set it may pick from? Wider sets cost a stranger or weaker move. No games are played, so each set is measured on the
 * same positions. `telling`: examiner.ts's, how far apart a person's and a careful engine user's answers are.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-beyond/reach.ts [positions=150]
 */
import { tmpdir } from "node:os";
import { HumanUciEngine, applyMove, gameEnd, legalMoves } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { duelPositions, isTheory } from "@chessroyale/chess/duel";
import { maiaProcess } from "../../src/maia-process.ts";
import { fnv1a, speedOf } from "../anticheat-real/common.ts";
import { toUci } from "../anticheat-real/judge.ts";
import { chunkGames, fileSize } from "../anticheat-real/scan.ts";
import { mean, sd } from "../anticheat-real/stats.ts";
import { telling } from "./examiner.ts";

const WANT = Number(process.argv[2] ?? 150);
const LEVEL = 2200;
const at: [string, string][] = [];
await chunkGames(Number(process.env.RANGE ?? 121), fileSize(), tmpdir() + "/beyond-reach.zst", (g) => {
  if (Math.abs(g[5] - LEVEL) <= 150 && speedOf(g[2]) !== "bullet") at.push([g[0], g[11]]);
});
const maia = new HumanUciEngine(maiaProcess());
if (!(await maia.init(180_000))) throw new Error("Maia didn't load");
const judge = await createNodeEngine({ nodes: 20_000, hashMb: 32 });
const ask = async (fen: string) => (await maia.candidates(fen, LEVEL, null, { temperature: 0, topP: 1, multipv: 20 }))!.moves.map((m): [string, number] => [m.move, m.p]);
/** The sets: Maia's chance at least, points lost against the program's own average there at most. */
const SETS = [[0.07, 1.5], [0.03, 1.5], [0.03, 4], [0.01, 4], [0.01, 10]] as const;
const got: { usual: number; best: { t: number; p: number; loss: number; n: number }[] }[] = [];
for (const [id, san] of at.sort((a, b) => fnv1a(a[0]) - fnv1a(b[0]))) {
  if (got.length >= WANT) break;
  const moves = toUci(san.split(" "));
  if (!moves || moves.length < 40) continue;
  const fen = duelPositions(moves)[14 + (fnv1a(id + "#ply") % Math.min(50, moves.length - 20))]!;
  if (isTheory(fen)) continue;
  const m = (await ask(fen)).filter((x) => x[1] >= 0.01);
  const s = new Map((await judge.scoreMovesAt(fen, m.map((x) => x[0]), 40_000)).map((x) => [x.move, x.expected]));
  const top = Math.max(...s.values());
  if (top > 0.9 || top < 0.1 || m.length < 2) continue;
  const rows: { t: number; p: number; loss: number }[] = [];
  for (const [x, p] of m) {
    const f = applyMove(fen, x);
    const l = gameEnd(f, []) ? [] : legalMoves(f);
    let t = 0;
    if (l.length > 1) {
      const sc = (await judge.topMovesAt(f, Math.min(8, l.length), 20_000)).map((y): [string, number] => [y.move, y.expected]);
      if (sc[0]![1] < 0.97 && sc[0]![1] > 0.03) t = telling(await ask(f), sc, l.length);
    }
    rows.push({ t, p, loss: (top - (s.get(x) ?? 0)) * 100 });
  }
  const z = rows.reduce((q, x) => q + x.p, 0);
  const usual = rows.reduce((q, x) => q + (x.p / z) * x.t, 0);
  const loses = rows.reduce((q, x) => q + (x.p / z) * x.loss, 0);
  got.push({ usual, best: SETS.map(([p, d]) => {
    const may = rows.filter((x) => x.p >= p && x.loss <= loses + d);
    const from = may.length ? may : rows;
    return { ...from.reduce((a, b) => (b.t > a.t ? b : a)), n: from.length };
  }) });
}
const se = (v: number[]) => ((1.96 * sd(v)) / Math.sqrt(v.length)).toFixed(2);
console.log(`${got.length} positions. The program's own move: ${mean(got.map((g) => g.usual)).toFixed(2)} telling.`);
SETS.forEach(([p, d], i) => {
  const b = got.map((g) => g.best[i]!);
  console.log(`  moves of ${p * 100}% or more, up to ${d} points worse than its average: ${mean(b.map((x) => x.n)).toFixed(1)} to pick from, ${mean(b.map((x) => x.t)).toFixed(2)} telling, +${mean(got.map((g) => g.best[i]!.t - g.usual)).toFixed(2)} ± ${se(got.map((g) => g.best[i]!.t - g.usual))} (× ${(mean(b.map((x) => x.t)) / mean(got.map((g) => g.usual))).toFixed(2)}); its move's chance ${(100 * mean(b.map((x) => x.p))).toFixed(0)}%, ${mean(b.map((x) => x.loss)).toFixed(1)} points lost`);
});
process.exit(0);
