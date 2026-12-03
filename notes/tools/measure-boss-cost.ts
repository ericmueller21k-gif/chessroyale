// Measures the boss host's unit costs (design-solo-pay-server-bosses.md, section 8): copy into packages/sim/scripts/, then `npx tsx packages/sim/scripts/measure-boss-cost.ts`.
import { HumanUciEngine } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../src/maia-process.ts";
const fens = [
  "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
  "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
  "r2q1rk1/pp2bppp/2np1n2/2p1p3/4P3/2PP1N2/PPB2PPP/RNBQR1K1 w - - 0 10",
  "2r2rk1/pp1q1ppp/2n1pn2/3p4/3P4/2NBPN2/PPQ2PPP/2R2RK1 b - - 5 15",
  "8/5pk1/6p1/3P4/2p5/2P3P1/5PK1/8 w - - 0 40",
  "r1b2rk1/1pq1bppp/p1nppn2/8/3NP3/2N1B3/PPPQBPPP/R4RK1 w - - 0 11",
];
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!;
let t0 = Date.now();
const maia = new HumanUciEngine(maiaProcess());
if (!(await maia.init(120_000))) throw new Error("maia " + maia.error);
console.log(`maia load ${Date.now() - t0} ms`);
const mt: number[] = [];
for (let r = 0; r < 5; r++) for (const f of fens) { const a = Date.now(); await maia.candidates(f, 1200, null, { temperature: 0.8, topP: 0.9, multipv: 1, seed: 7 + r }); mt.push(Date.now() - a); }
console.log(`maia move: median ${med(mt)} ms, max ${Math.max(...mt)} ms over ${mt.length}`);
t0 = Date.now();
const sf = await createNodeEngine({ nodes: 250_000, hashMb: 16 });
console.log(`stockfish lite start ${Date.now() - t0} ms`);
for (const [n, k] of [[250_000, 1], [250_000, 8], [30_000, 1], [50_000, 4], [700_000, 2]] as const) {
  const ts: number[] = [];
  for (const f of fens) { const a = Date.now(); await sf.topMovesAt(f, k, n); ts.push(Date.now() - a); }
  console.log(`stockfish lite ${n} nodes multipv ${k}: median ${med(ts)} ms, max ${Math.max(...ts)} ms`);
}
const ts: number[] = [];
for (const f of fens) { const a = Date.now(); await sf.playAtElo(f, 2000, 250_000); ts.push(Date.now() - a); }
console.log(`stockfish lite playAtElo 2000 @250k: median ${med(ts)} ms`);
process.exit(0);
