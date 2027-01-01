/**
 * Off against main's own code, and the cost of one finished pool game's read: today's, off and on. Needs main's anticheat beside it:
 *   mkdir packages/anticheat/zz-old && git archive origin/main packages/anticheat/src | tar -x --strip-components=2 -C packages/anticheat/zz-old
 *   npx tsx reports/reviews/2027-01-01-way-out/off-and-cost.ts
 */
import { isDeepStrictEqual } from "node:util";
import { FAIRPLAY } from "../../../packages/core/src/index.ts";
import * as now from "../../../packages/anticheat/src/index.ts";
import * as old from "../../../packages/anticheat/zz-old/src/index.ts";
import { rndOf } from "../../../packages/sim/scripts/anticheat-real/release-options.ts";
const s = FAIRPLAY.anticheat;
const on = { ...s, release: { ...s.release, odds: { ...s.release.odds, on: true } } } as typeof s;
const rnd = rndOf(21);
const r = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const mv = (ply: number, cheat: boolean): now.DuelMove => {
  const rank = cheat ? 1 : r(1, 9);
  const priced = rnd() > 0.05;
  return { ply, move: "a2a3", best: "b2b3", loss: cheat ? 0 : 8 * rnd(), rank, ...(rnd() > 0.05 ? { place: rank - 1, ties: r(1, 3) } : {}), bestExp: [0.5, 0.99, 0.02, 0.7][r(0, 3)]!, gap: rnd() < 0.1 ? null : 12 * rnd(), near: r(1, 4), sound: r(2, 8), legal: r(1, 30), recapture: rnd() < 0.1, thinkMs: r(300, 20000), ...(priced ? { human: [0.3 * rnd() + 0.1, 0.4 * rnd()] as const, humanPlayed: 0.6 * rnd(), humanTop: [0.4, 0.3] as const, humanTopPlayed: 0.5 * rnd() } : {}) };
};
const stayOf = (n: number, moves: () => number, share: number): now.DuelGameInput[] => Array.from({ length: n }, (_, k) => {
  const m = Array.from({ length: moves() }, (_, i) => mv(10 + 2 * i, rnd() < share));
  return { id: `g${k}`, at: 1e12 - k * 3_600_000, moves: m, ...(rnd() < 0.7 ? { deep: m } : rnd() < 0.3 ? { deepWait: true } : {}), source: "devices", score: [0, 0.5, 1][r(0, 2)]!, rating: 1500, opp: r(1200, 1900), rd: 60, level: r(0, 4) ? 1620 : 1500, above: r(0, 9) === 0 };
});
let same = 0, acted = 0;
const N = 1500;
for (let t = 0; t < N; t++) {
  const games = stayOf(r(0, 24), () => r(0, 30), [0, 0.2, 0.6, 1][t % 4]!);
  const pool = { again: t % 11 === 0, locked: t % 13 === 0, mode: t % 7 === 0 ? null : t % 5 === 0 ? "crowd" as const : "1v1" as const };
  const pricing = t % 9 === 0 ? 1 : 0;
  const [a, b] = [old.poolRead(games, 1500, 1e12 + 1, pool, pricing), now.poolRead(games, 1500, 1e12 + 1, pool, pricing)];
  const odds = isDeepStrictEqual(old.duelOdds(games, [], FAIRPLAY.duel, [1e12 - 3_600_000]), now.duelOdds(games, [], FAIRPLAY.duel, [1e12 - 3_600_000]));
  if (isDeepStrictEqual(a, b) && odds) same++;
  if (a.action !== "none") acted++;
}
console.log(`off against main: ${same} of ${N} made-up stays the same in every field (and in the two-game rule); ${acted} of them locked or released`);
for (const n of [5, 20, 60]) {
  const games = stayOf(n, () => 30, 0);
  const time = (f: () => unknown) => { for (let i = 0; i < 20; i++) f(); const t = performance.now(); for (let i = 0; i < 60; i++) f(); return ((performance.now() - t) / 60).toFixed(2); };
  const pool = { again: false, locked: false, mode: "1v1" as const };
  console.log(`${n} pool games of 30 moves, one read: main ${time(() => old.poolRead(games, 1500, 1e12 + 1, pool))} ms, off ${time(() => now.poolRead(games, 1500, 1e12 + 1, pool))} ms, on ${time(() => now.poolRead(games, 1500, 1e12 + 1, pool, 0, on))} ms (its own reading ${time(() => now.poolOdds(games))} ms)`);
}
