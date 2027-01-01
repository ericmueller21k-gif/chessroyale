// One-sided pairs in 1 v 1: z = (score - expected) / sd over a pair's rated games in 30 days, from each game's own ratings before it.
import { RANKED_1V1, expectedScore, rankedGame, ratingNow, type RankedRecord } from "../../../../packages/core/src/index.ts";
const DAY = 86_400_000;
let seed = 5; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), (seed + 0.5) / 4294967296);
const norm = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
const lad = (r: number) => Math.max(0, Math.round((r - 800) / (1600 / 2800)));
const est = (r: number): RankedRecord => ({ rating: r, rd: 60, games: 100, wins: 50, losses: 50, draws: 0, ladder: lad(r), lastAt: 0 });
const p = (d: number) => 1 / (1 + 10 ** (-d / 400));
function pair(kind: string, others: number, days = 30) {
  const sa = 1500 + 200 * norm();
  const gap = kind === "gap" ? 300 : 80 * norm();
  let ta = sa, tb = sa - gap;
  // "off": the ratings are wrong at the start by 150 (one underrated, e.g. back after a break)
  let a = est(kind === "off" ? ta - 150 : ta), b = est(tb);
  let s = 0, e = 0, v = 0, n = 0;
  const step = (x: RankedRecord, tx: number, now: number) => { const o = est(x.rating + 60 * norm()); return rankedGame(x, o, rnd() < p(tx - o.rating) ? 1 : 0, now).next; };
  for (let d = 0; d < days; d++) {
    if (kind === "improve") ta += 200 / 30;
    const slump = kind === "tilt" && d >= 10 && d < 17 ? 200 : 0;
    let gained = 0, lost = 0;
    for (let g = 0; g < RANKED_1V1.pair.gamesPerDay; g++) {
      const now = d * DAY + g * 600_000 + 1000;
      const E = expectedScore(ratingNow(a, now), ratingNow(b, now));
      const win = kind === "thrown" ? 1 : kind === "thrown70" ? (rnd() < 0.7 ? 1 : rnd() < p(ta - tb) ? 1 : 0) : rnd() < p(ta - (tb - slump)) ? 1 : 0;
      s += win; e += E; v += E * (1 - E); n++;
      const ra = rankedGame(a, b, win, now, RANKED_1V1, { games: g, gained }), rb = rankedGame(b, a, 1 - win, now, RANKED_1V1, { games: g, gained: lost });
      gained += Math.max(0, ra.change.points ?? 0); lost += Math.max(0, rb.change.points ?? 0); a = ra.next; b = rb.next;
    }
    for (let k = 0; k < others; k++) { const now = d * DAY + 3_600_000 * (k + 2); a = step(a, ta, now); b = step(b, tb - slump, now); }
  }
  return (s - e) / Math.sqrt(v);
}
for (const others of [0, 5]) for (const k of ["equal", "gap", "off", "improve", "tilt", "thrown", "thrown70"]) {
  const N = k.startsWith("thrown") ? 2000 : 40000; const z = Array.from({ length: N }, () => pair(k, others));
  console.log(`${others} other games a day | ${k} | z>=3: ${(100 * z.filter((x) => x >= 3).length / N).toFixed(2)}%, z>=4: ${(100 * z.filter((x) => x >= 4).length / N).toFixed(3)}%, z>=5: ${(100 * z.filter((x) => x >= 5).length / N).toFixed(3)}%, median ${[...z].sort((x, y) => x - y)[N >> 1]!.toFixed(1)}`);
}
