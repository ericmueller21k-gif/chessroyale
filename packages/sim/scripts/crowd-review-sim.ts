/**
 * Today's crowd levels over a long run of matches (nothing here ships): each player's match scores as the server reads them (before and
 * after the deep re-check), and the match their pooling level came, so any rule for a review can be read off the same matches.
 * fairplay-sim.ts measures the first five matches; this one measures thirty and more.
 *
 *   npx tsx packages/sim/scripts/crowd-review-sim.ts <players a kind> <matches> [shard/shards] [bank: a | folder]
 */
import { FAIRPLAY } from "@chessroyale/core";
import { matchSignals, playerLevel, referenceStrength, type FairSummary } from "@chessroyale/anticheat";
import { KINDS, deepAll, gauss, loadGames, playMatch, reseed, rng, type Player } from "./crowd-room-sim.ts";

const n = Number(process.argv[2] ?? 100);
const matches = Number(process.argv[3] ?? 30);
const [shard] = (process.argv[4] ?? "0/1").split("/").map(Number) as [number, number];
reseed(5);
const games = loadGames(process.argv[5] ?? "a");
const byFen = new Map(games.flat().map((p) => [p.fen, p]));
reseed(9100 + shard);
const people: Player[] = KINDS.flatMap((kind) => Array.from({ length: kind.honest ? n * 2 : n }, () => ({ kind, off: 60 * gauss(), rate: kind.rate ?? 0, matches: [] })));
const shuffle = <T>(xs: T[]) => {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [xs[i], xs[j]] = [xs[j]!, xs[i]!];
  }
  return xs;
};
for (let m = 0; m < matches; m++) {
  const all = shuffle([...people]);
  for (let t = 0; t * 20 < all.length; t++) playMatch(games[Math.floor(rng() * games.length)]!, all.slice(t * 20, t * 20 + 20), m, matches, { person: "mixed", mean: 1500, sd: 350 }, null);
}
const rank = { none: 0, watch: 1, review: 2, ban: 3 } as const;
const r2 = (x: number) => Math.round(x * 100) / 100;
for (const pl of people) {
  const HOUR = 3_600_000;
  const sums: (FairSummary & { at: number })[] = [];
  const raw: number[] = [];
  const checked: boolean[] = [];
  let [best, review, pool] = [0, -1, -1];
  const ref = (i: number) => referenceStrength(sums.slice(Math.max(0, i - 10), i).map((s) => s.perf), null);
  pl.matches.forEach((mt, m) => {
    const at = (m + 1) * HOUR * 12;
    let s = { ...matchSignals(mt.fair, ref(m)), at };
    raw.push(r2(s.score));
    let lv = rank[playerLevel([...sums, s], at + 1).level];
    if (s.score >= FAIRPLAY.deep.queueScore || lv || best) {
      s = { ...matchSignals(deepAll(mt.fair, byFen), ref(m)), at };
      checked[m] = true;
      for (let i = Math.max(0, m - 10); i < m; i++)
        if (!checked[i]) {
          sums[i] = { ...matchSignals(deepAll(pl.matches[i]!.fair, byFen), ref(i)), at: sums[i]!.at };
          checked[i] = true;
        }
      lv = rank[playerLevel([...sums, s], at + 1).level];
    }
    sums.push(s);
    best = Math.max(best, lv);
    if (lv >= 2 && review < 0) review = m;
    if (lv === 3 && pool < 0) pool = m;
  });
  console.log(JSON.stringify({ k: pl.kind.name, h: pl.kind.honest, review, pool, raw, s: sums.map((s) => r2(s.score)), perf: sums.map((s) => s.perf), ev: sums.map((s) => r2(s.evidence)), n: sums.map((s) => s.counted) }));
}
