/** The kinds of engine user the learning players are made of (the exam has others, kept outside the repository). */
import { FAIRPLAY } from "@chessroyale/core";
import type { Kind } from "./lines.ts";

const share = (x: number): Kind => ({ name: `${100 * x}% of moves`, story: "some", start: (rnd) => (s) => (rnd() < x ? s.engine[0]! : null) });
const games = (x: number, name: string): Kind => ({
  name: `every move, ${name}`,
  story: "some",
  start: (rnd) => {
    let [game, on] = [-1, false];
    return (s) => {
      if (s.game !== game) [game, on] = [s.game, rnd() < x];
      return on ? s.engine[0]! : null;
    };
  },
});

/**
 * Spikes (Eric, Dec 31: "they seem to play really well all of a sudden"): 1 or 2 runs of 2 to 8 engine moves anywhere in the game, in `x`
 * of their games. (A real game has about 10 counted moves: a run starts within the first 12.)
 */
const runs = (x: number, name: string): Kind => ({
  name: `runs of 2 to 8 moves, ${name}`,
  story: "spikes",
  start: (rnd) => {
    let game = -1;
    let on: [from: number, to: number][] = [];
    const run = (): [number, number] => {
      const from = Math.floor(12 * rnd());
      return [from, from + 2 + Math.floor(7 * rnd())];
    };
    return (s) => {
      if (s.game !== game) [game, on] = [s.game, rnd() < x ? (rnd() < 0.5 ? [run()] : [run(), run()]) : []];
      return on.some(([a, b]) => s.k >= a && s.k < b) ? s.engine[0]! : null;
    };
  },
});

export const KINDS: Kind[] = [
  { name: "every move", story: "every", start: () => (s) => s.engine[0]! },
  ...[0.4, 0.3, 0.2, 0.1].map(share),
  runs(0.8, "most games"),
  runs(0.3, "some games"),
  games(1 / 3, "1 game in 3"),
  games(0.1, "1 game in 10"),
  { name: "hard moments", story: "hard", start: () => (s) => (s.miss >= FAIRPLAY.duel.human.critMistake ? s.engine[0]! : null) },
  { name: "own move a mistake", story: "hard", start: () => (s) => (s.loss >= FAIRPLAY.duel.goodLoss ? s.engine[0]! : null) },
  { name: "2nd or 3rd choice", story: "hidden", start: (rnd) => (s) => s.engine[rnd() < 0.5 ? 1 : 2] ?? s.engine[1] ?? s.engine[0]! },
];
