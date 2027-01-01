/** The kinds of engine user the learning players are made of (the exam has others, kept outside the repository). */
import { FAIRPLAY } from "@chessroyale/core";
import type { Kind, Spot } from "./lines.ts";

const share = (x: number): Kind => ({ name: `${100 * x}% of moves`, story: "some", ...(x <= 0.1 ? { light: true as const } : {}), start: (rnd) => (s) => (rnd() < x ? s.engine[0]! : null) });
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

/**
 * Someone who sits at about 2200 on purpose (Eric, Jan 1): decent moves far from the engine's first choices, every move, in the games of
 * real players rated near there, so that the results fit the rating.
 */
const sits = (name: string, start: Kind["start"], light?: true): Kind => ({ name: `sits at 2200, ${name}`, story: "hidden", rated: [2000, 2400], ...(light ? { light } : {}), start });
const byLoss = (s: Spot) => [...s.scored].sort((a, b) => a.loss - b.loss);
const SITS: Kind[] = [
  // Any move but the best that gives away no more than their own limit, 2 to 6 points.
  sits("any move within a set loss", (rnd) => {
    const most = 2 + 4 * rnd();
    return (s) => {
      const some = byLoss(s).slice(1).filter((x) => x.loss <= most);
      return some[Math.floor(rnd() * some.length)]?.move ?? s.engine[0]!;
    };
  }),
  // The 4th to 10th choice that gives away no more than 10 points.
  sits("4th to 10th choice", (rnd) => (s) => {
    const some = byLoss(s).slice(3, 10).filter((x) => x.loss <= 10);
    return some[Math.floor(rnd() * some.length)]?.move ?? s.engine[0]!;
  }),
  // (The last two play as a real 2200 does, move by move: shown, never counted.) The move whose loss is nearest to one the real player, rated there, gave away somewhere in the same game.
  sits("a real 2200's loss", (rnd) => (s) => {
    const real = s.line.plies.flatMap((j) => (j.m ? [j.m.loss] : []));
    const want = real[Math.floor(rnd() * real.length)] ?? 0;
    return byLoss(s).reduce((a, b) => (Math.abs(b.loss - want) < Math.abs(a.loss - want) ? b : a)).move;
  }, true),
  // A human-like engine's own draw at their level, among the moves that were scored.
  sits("a human-like engine", (rnd) => (s) => {
    const row = s.maia.filter(([m]) => s.scored.some((x) => x.move === m));
    let x = rnd() * row.reduce((t, [, p]) => t + p, 0);
    return row.find(([, p]) => (x -= p) <= 0)?.[0] ?? null;
  }, true),
];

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
  ...SITS,
];
