/**
 * Fair play ideas: how far apart one honest player's strengths at two speeds are, from ratings alone (no search). One stretch of the
 * month's public games: players with GAMES_EACH rated games or more in both blitz and rapid, each speed's rating as those games left it.
 * Rapid is read against what the same player's blitz says (a line fitted on one half of the players, read on the other), then how many
 * players are that far over it. Prints totals only.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-ideas/speeds.ts [stretch=100]
 */
import { tmpdir } from "node:os";
import { speedOf, splitOf } from "../anticheat-real/common.ts";
import { CHUNK, chunkGames, fileSize } from "../anticheat-real/scan.ts";
import { mean, quantile, sd } from "../anticheat-real/stats.ts";

const EACH = Number(process.env.GAMES_EACH ?? 3);
const size = fileSize();
const by = new Map<string, Record<string, { n: number; at: number; r: number }>>();
await chunkGames(Math.min(Math.floor(size / CHUNK) - 1, Number(process.argv[2] ?? 100)), size, tmpdir() + "/ideas-speeds.zst", (rec) => {
  const sp = speedOf(rec[2]);
  if (!sp) return;
  for (const [name, r] of [[rec[3], rec[5]], [rec[4], rec[6]]] as const) {
    const key = name.toLowerCase();
    let p = by.get(key);
    if (!p) by.set(key, (p = {}));
    const x = (p[sp] ??= { n: 0, at: 0, r: 0 });
    x.n++;
    if (rec[1] >= x.at) (x.at = rec[1]), (x.r = r);
  }
});
const both = [...by].flatMap(([key, p]) => ((p.blitz?.n ?? 0) >= EACH && (p.rapid?.n ?? 0) >= EACH ? [{ half: splitOf(key), b: p.blitz!.r, r: p.rapid!.r }] : []));
const off: number[] = [];
for (const h of [0, 1] as const) {
  const t = both.filter((x) => x.half !== h);
  const mb = mean(t.map((x) => x.b));
  const mr = mean(t.map((x) => x.r));
  const k = t.reduce((s, x) => s + (x.b - mb) * (x.r - mr), 0) / t.reduce((s, x) => s + (x.b - mb) ** 2, 0);
  off.push(...both.filter((x) => x.half === h).map((x) => x.r - (mr + k * (x.b - mb))));
}
console.log(`${by.size} players, ${both.length} with ${EACH}+ games in both blitz and rapid; rapid over what their blitz says: spread ${sd(off).toFixed(0)}, 95th / 99th / 99.9th percentile ${[0.95, 0.99, 0.999].map((q) => quantile(off, q).toFixed(0)).join(" / ")}`);
for (const d of [200, 300, 400, 500, 600]) console.log(`${d} or more over: ${((1000 * off.filter((x) => x >= d).length) / off.length).toFixed(1)} per 1,000`);
