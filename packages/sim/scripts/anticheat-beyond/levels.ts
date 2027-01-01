/**
 * Fair play beyond the moves: how many picks show how strong somebody really is, where no engine helps them (the 50 v 50's and Squads'
 * picks, fast moves, a check on the spot), if we read WHICH move they chose and not only how many points it lost. In the positions of real
 * people's games Maia says what a person of each strength plays; an actor plays there as their real strength, and the
 * check asks which strength the picks fit. The best case: people are taken to be Maia, and Maia knows no clock.
 *
 *   npx tsx packages/sim/scripts/anticheat-beyond/levels.ts [positions=300]
 */
import { tmpdir } from "node:os";
import { HumanUciEngine, legalMoves } from "@chessroyale/chess";
import { duelPositions, isTheory } from "@chessroyale/chess/duel";
import { maiaProcess } from "../../src/maia-process.ts";
import { fnv1a, speedOf } from "../anticheat-real/common.ts";
import { toUci } from "../anticheat-real/judge.ts";
import { chunkGames, fileSize } from "../anticheat-real/scan.ts";
import { mean } from "../anticheat-real/stats.ts";

const WANT = Number(process.argv[2] ?? 300);
const LEVELS = [1200, 1400, 1600, 2000, 2200, 2400];
const fens: string[] = [];
const at = new Map<string, string>();
// (One position a game, of people rated 1800 to 2400, past the book and theory.)
await chunkGames(Number(process.env.RANGE ?? 120), fileSize(), tmpdir() + "/beyond-levels.zst", (g) => {
  if (Math.abs(g[5] - 2100) <= 300 && speedOf(g[2]) !== "bullet" && fnv1a(g[0]) % 8 === 0) at.set(g[0], g[11]);
});
for (const [id, san] of [...at].sort((a, b) => fnv1a(a[0]) - fnv1a(b[0]))) {
  const moves = toUci(san.split(" "));
  if (!moves || moves.length < 40) continue;
  const fen = duelPositions(moves)[16 + (fnv1a(id + "#ply") % Math.min(50, moves.length - 20))]!;
  if (!isTheory(fen) && legalMoves(fen).length > 1) fens.push(fen);
  if (fens.length >= WANT) break;
}
const maia = new HumanUciEngine(maiaProcess());
if (!(await maia.init(180_000))) throw new Error("Maia didn't load");
const rows: Map<number, Map<string, number>>[] = [];
for (const fen of fens) {
  const at = new Map<number, Map<string, number>>();
  for (const l of LEVELS) at.set(l, new Map((await maia.candidates(fen, l, null, { temperature: 0, topP: 1, multipv: 20 }))!.moves.map((m) => [m.move, m.p])));
  rows.push(at);
}
/** Evidence a pick for "this is a `real`" over "this is an `act`": its average and variance when a `real` or an `act` picks. */
function tell(at: Map<number, Map<string, number>>, real: number, act: number) {
  const [R, A] = [at.get(real)!, at.get(act)!];
  const moves = [...new Set([...R.keys(), ...A.keys()])];
  const p = (m: Map<string, number>, x: string) => 0.95 * (m.get(x) ?? 0) + 0.05 / moves.length;
  const lr = moves.map((x) => Math.log(p(R, x) / p(A, x)));
  const stat = (m: Map<string, number>) => {
    const w = moves.map((x) => p(m, x));
    const z = w.reduce((t, x) => t + x, 0);
    const mu = lr.reduce((t, x, i) => t + (x * w[i]!) / z, 0);
    return { mu, v: lr.reduce((t, x, i) => t + ((x - mu) ** 2 * w[i]!) / z, 0) };
  };
  return { r: stat(R), a: stat(A) };
}
console.log(`${fens.length} positions. Picks until half are past a mark 1 honest person in 1,000 of the acted strength passes: any position / the most telling fifth`);
for (const act of [2200, 2400])
  for (const real of [1200, 1400, 1600, 2000]) {
    const t = rows.map((x) => tell(x, real, act));
    const need = (v: typeof t) => {
      const d = mean(v.map((x) => x.r.mu)) - mean(v.map((x) => x.a.mu));
      return Math.ceil(((3.09 * Math.sqrt(mean(v.map((x) => x.a.v)))) / d) ** 2);
    };
    const best = [...t].sort((x, y) => y.r.mu - y.a.mu - (x.r.mu - x.a.mu)).slice(0, Math.ceil(t.length / 5));
    console.log(`  ${real} acting ${act}: ${need(t)} / ${need(best)}`);
  }
process.exit(0);
