/**
 * What the quick moves' extra pricing costs our residents' host: real 2200s' sides (real.ts's cache has none of the clocks, so public games),
 * priced as the residents' program does (Maia only), without and with the lower level.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-beyond/quick-cost.ts <sides>
 */
import { tmpdir } from "node:os";
import { FAIRPLAY } from "@chessroyale/core";
import { isQuick } from "@chessroyale/anticheat";
import { HumanUciEngine, legalMoves } from "@chessroyale/chess";
import { duelJudgePlies, duelPositions } from "@chessroyale/chess/duel";
import { priceSide, type HumanAsk, type QuickPrices } from "../../../../scripts/residents/human-price.ts";
import { maiaProcess } from "../../src/maia-process.ts";
import { toUci } from "../anticheat-real/judge.ts";
import { chunkGames, fileSize } from "../anticheat-real/scan.ts";

const want = Number(process.argv[2] ?? 12);
const asks: HumanAsk[] = [];
const ENOUGH = new Error("enough");
await chunkGames(145, fileSize(), tmpdir() + "/beyond-cost.zst", (g) => {
  const [base, inc] = g[2].split("+").map(Number) as [number, number];
  if (base < 180) return;
  for (const side of [0, 1] as const) {
    if (Math.abs((g[5 + side] as number) - 2200) > 100) continue;
    const moves = toUci(g[11].split(" "));
    if (!moves) continue;
    const fens = duelPositions(moves);
    const clk = g[12];
    const plies = duelJudgePlies(moves).filter((p) => p % 2 === side && p >= 2 && p < clk.length).map((ply) => {
      const clockMs = clk[ply - 2]! * 1000;
      // (Lichess's clocks are whole seconds: none counts as a tenth.)
      const thinkMs = Math.max(100, clockMs - clk[ply]! * 1000 + inc * 1000);
      return { ply, near: [moves[ply]!], good: [], ...(isQuick({ thinkMs, clockMs, legal: legalMoves(fens[ply]!).length }) ? { quick: 1 as const } : {}) };
    });
    asks.push({ game: g[0], side: side ? "b" : "w", moves, level: 2320, low: 2320 - FAIRPLAY.duel.quick.below, plies });
    if (asks.length >= want) throw ENOUGH;
  }
}).catch((e) => {
  if (e !== ENOUGH) throw e;
});
const maia = new HumanUciEngine(maiaProcess());
if (!(await maia.init(180_000))) throw new Error("Maia didn't load");
await priceSide(maia, asks[0]!);
let [plain, extra, plies, quicks] = [0, 0, 0, 0];
for (const a of asks) {
  const t = performance.now();
  await priceSide(maia, { ...a, low: undefined });
  const mid = performance.now();
  const q: QuickPrices = {};
  await priceSide(maia, a, null, q);
  plain += mid - t;
  extra += performance.now() - mid - (mid - t);
  plies += a.plies.length;
  quicks += Object.keys(q).length;
}
const n = asks.length;
console.log(`${n} sides: ${(plies / n).toFixed(1)} judged moves a side, ${(quicks / n).toFixed(1)} of them quick; Maia ${(plain / n / 1000).toFixed(2)} s a side today, ${(extra / n / 1000).toFixed(2)} s more with the lower level (${(extra / quicks).toFixed(0)} ms a quick move)`);
process.exit(0);
