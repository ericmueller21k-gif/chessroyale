/**
 * picks.ts's quick moves, turned around: how rare is an honest person who hardly ever moves within 3 seconds? Somebody who passes every
 * move through an engine by hand can't. Public games, blitz and rapid, moves from move 9 on with over 60 s left, people with MIN such moves.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-beyond/quick-share.ts <range>
 */
import { tmpdir } from "node:os";
import { speedOf } from "../anticheat-real/common.ts";
import { chunkGames, fileSize } from "../anticheat-real/scan.ts";

const MIN = 60;
const BANDS = [1400, 1800, 2200] as const;
const range = Number(process.argv[2] ?? 142);
const by = new Map<string, { games: number; quick: number; all: number }>();
await chunkGames(range, fileSize(), tmpdir() + `/beyond-share-${range}.zst`, (g) => {
  const speed = speedOf(g[2]);
  if (speed !== "blitz" && speed !== "rapid") return;
  const inc = Number(g[2].split("+")[1]);
  for (const side of [0, 1] as const) {
    const band = BANDS.find((b) => Math.abs((g[5 + side] as number) - b) <= 100);
    if (!band) continue;
    const key = `${speed}|${band}|${(g[3 + side] as string).toLowerCase()}`;
    const at = by.get(key) ?? { games: 0, quick: 0, all: 0 };
    at.games++;
    for (let p = 16 + side; p < g[12].length; p += 2) {
      const left = g[12][p - 2]!;
      if (left <= 60) continue;
      at.all++;
      if (left - g[12][p]! + inc <= 3) at.quick++;
    }
    by.set(key, at);
  }
});
console.log(`| Speed | Rating | People with ${MIN}+ such moves | Moves within 3 s: middle person | Slowest 1 in 20 | 1 in 100 | 1 in 1,000 | Slowest of all | Under 5% | Under 10% |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |`);
for (const speed of ["blitz", "rapid"])
  for (const band of BANDS) {
    const v = [...by].filter(([k, x]) => k.startsWith(`${speed}|${band}|`) && x.all >= MIN).map(([, x]) => x.quick / x.all).sort((a, b) => a - b);
    if (!v.length) continue;
    const at = (q: number) => `${Math.round(100 * v[Math.floor(q * v.length)]!)}%`;
    const under = (s: number) => v.filter((x) => x < s).length;
    console.log(`| ${speed} | ${band} | ${v.length} | ${at(0.5)} | ${at(0.05)} | ${at(0.01)} | ${v.length >= 1000 ? at(0.001) : "too few"} | ${at(0)} | ${under(0.05)} | ${under(0.1)} |`);
  }
