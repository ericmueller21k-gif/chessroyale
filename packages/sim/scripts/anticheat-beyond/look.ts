/**
 * Fair play beyond the moves, part 3: a few very fast games on the spot (1+0 or 1+1, against our own programs, whose strength is known).
 * How often does a real 2200 or 2400 fail, and how often does a weaker player who acted their way there pass? People's bullet strength
 * given their blitz strength, and how far people stray from it, are speeds.ts's numbers from real people (its cache, its clean players);
 * the games are simulated from strengths, one in ten a draw. The program plays at the strength the player's blitz says for bullet, less
 * `easier`; the player passes with `need` points of `games`, and may try again `tries` times.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-beyond/look.ts
 */
import { mulberry32 } from "@chessroyale/core";

/** From speeds.ts read, "blitz over bullet, 20 each": how far people stray from what their other speed says, beyond luck. */
const STRAY = Number(process.env.STRAY ?? 135);
/** Points of bullet strength a point of blitz strength carries (speeds.ts read, "bullet from blitz"). */
const SLOPE = Number(process.env.SLOPE ?? 1.06);
const N = 40_000;
const rnd = mulberry32(3);
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rnd()))) * Math.cos(2 * Math.PI * rnd());
const points = (me: number, opp: number, games: number) => {
  const e = 1 / (1 + 10 ** ((opp - me) / 400));
  const d = Math.min(0.1, 2 * e, 2 * (1 - e));
  let t = 0;
  for (let i = 0; i < games; i++) {
    const u = rnd();
    t += u < e - d / 2 ? 1 : u < e + d / 2 ? 0.5 : 0;
  }
  return t;
};
/** The share who pass: a player whose true strength is `real`, checked as somebody who plays at `act`. */
const passes = (real: number, act: number, easier: number, games: number, need: number, tries: number) => {
  let ok = 0;
  for (let i = 0; i < N; i++) {
    const me = act + SLOPE * (real - act) + STRAY * gauss();
    for (let t = 0; t < tries; t++)
      if (points(me, act - easier, games) >= need) {
        ok++;
        break;
      }
  }
  return ok / N;
};
console.log(`Stray ${STRAY}, slope ${SLOPE}. Each row: the easiest mark (program's strength under theirs, points needed) that fails at most 1 honest player in 50, or 1 in 200, and lets the fewest 1600s through.`);
console.log("| Plays at | Games | Tries | Honest fails at most | Program | Points needed | Honest fail | A real 1200 passes | 1600 | 2000 |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const act of [2400])
  for (const [games, tries] of [[3, 1], [5, 1], [5, 2], [8, 1], [8, 2], [12, 1]] as const)
    for (const most of [0.02, 0.005]) {
      let best: { easier: number; need: number; fail: number; pass: number } | null = null;
      for (const easier of [200, 300, 400, 500, 600])
        for (let need = 1; need <= games; need += 0.5) {
          const fail = 1 - passes(act, act, easier, games, need, tries);
          if (fail > most) continue;
          const pass = passes(1600, act, easier, games, need, tries);
          if (!best || pass < best.pass) best = { easier, need, fail, pass };
        }
      if (!best) {
        console.log(`| ${act} | ${games} | ${tries} | ${most * 100}% | none | | | | | |`);
        continue;
      }
      const p = (r: number) => `${(100 * passes(r, act, best!.easier, games, best!.need, tries)).toFixed(1)}%`;
      console.log(`| ${act} | ${games} | ${tries} | ${most * 100}% | ${best.easier} under | ${best.need} | ${(100 * best.fail).toFixed(1)}% | ${p(1200)} | ${p(1600)} | ${p(2000)} |`);
    }
