/** How a career's moves add up, as the live check does it: read.ts's and opening.ts's. */
import { FAIRPLAY } from "@chessroyale/core";
import { mixtureFit } from "@chessroyale/anticheat";

const D = FAIRPLAY.duel;
export type R = { r: number; crit: boolean };
export const two = (g: R[]) => mixtureFit(g.filter((x) => x.crit).map((x) => x.r)).evidence + mixtureFit(g.filter((x) => !x.crit).map((x) => x.r)).evidence;
/** Some games with help on a share of the moves, the others with none. */
export function onOff(games: R[][]): number {
  let best = 0;
  for (const p of [0.25, 0.5, 0.75, 1]) {
    const l = games.map((g) => g.reduce((t, x) => t + Math.log(1 - p + p * x.r), 0));
    for (const q of [0.1, 0.2, 0.35, 0.5, 0.75, 1]) best = Math.max(best, l.reduce((t, x) => t + Math.log(1 - q + q * Math.exp(Math.min(x, 50))), 0));
  }
  return best;
}
/** The strongest evidence a career ever shows: one game, two in a row, a run of the newest games (as duelLevel reads them). */
export interface Peak {
  one: number[];
  run: number[];
}
export function peaks(games: R[][], add: "run" | "games"): Peak {
  const one: number[] = [];
  const run: number[] = [];
  for (let k = 0; k < games.length; k++) {
    const g = games[k]!;
    const a = g.length >= D.fast.minCounted ? two(g) : 0;
    const prev = k ? games[k - 1]! : [];
    const pair = k && g.length + prev.length >= D.fast.minCounted ? two([...prev, ...g]) * (D.fast.one / D.fast.two) : 0;
    one.push(Math.max(a, pair));
    let best = 0;
    const solid = games.slice(Math.max(0, k - D.windowGames + 1), k + 1).filter((x) => x.length >= D.minCounted).length;
    if (solid >= D.minGames)
      for (let n = Math.min(D.minRun, k + 1); n <= Math.min(D.slow.games, k + 1); n++) {
        const part = games.slice(k + 1 - n, k + 1);
        best = Math.max(best, (add === "run" ? two(part.flat()) : onOff(part)) - Math.max(0, n - D.windowGames) * D.slow.step);
      }
    run.push(best);
  }
  return { one, run };
}
