/**
 * How often the one-sided pair list (anticheat pairs.ts, FAIRPLAY.duel.pairs) names honest pairs and thrown games: 30 days of rated ranked
 * 1 v 1 games between the same two accounts, through core's rankedGame with the pair's daily limits, each also playing others or not.
 * Seeded, no engine. Writes nothing: reports/one-sided-pairs.md is its output with the reading. A part runs every nth kind of pair (about
 * a minute each for 10,000 pairs, four at once).
 * Run: npx tsx packages/sim/scripts/one-sided-pairs-sim.ts [pairs=10000] [part=1/4]
 */
import { FAIRPLAY, RANKED_1V1, rankedGame, ratingNow, type RankedRecord } from "../../core/src/index.ts";
import { oneSided, pairRead, type PairGame } from "../../anticheat/src/index.ts";

const DAY = 86_400_000;
const N = Number(process.argv.find((a) => a.startsWith("pairs="))?.slice(6) ?? 10_000);
const [part, parts] = (process.argv.find((a) => a.startsWith("part="))?.slice(5) ?? "1/1").split("/").map(Number) as [number, number];
let seed = 5;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), (seed + 0.5) / 4294967296);
const norm = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
const ladder = (r: number) => Math.max(0, Math.round((r - RANKED_1V1.baseRating) / RANKED_1V1.ratingPerPoint));
const settled = (r: number): RankedRecord => ({ rating: r, rd: 60, games: 100, wins: 50, losses: 50, draws: 0, ladder: ladder(r), lastAt: 0 });

/** A kind of pair. Strengths are true ones; `rated` is how far A's rating starts from A's strength; `curve` stretches the true edge a gap gives. */
interface Kind {
  name: string;
  gap: () => number;
  rated?: number;
  /** A's strength gained over the 30 days (B's: `pupil`). */
  climb?: number;
  pupil?: number;
  /** B plays this much weaker in days 10 to 16. */
  slump?: number;
  /** The true result follows the gap times this (1: exactly the ratings' curve). */
  curve?: number;
  /** The share of games given away to A (`lets`: by the stronger player, to B). */
  thrown?: number;
  lets?: number;
}
const even = () => 80 * norm();
const HONEST: Kind[] = [
  { name: "Two friends, about equal", gap: even },
  { name: "Friends, 300 apart", gap: () => 300 },
  { name: "Friends, 600 apart", gap: () => 600 },
  { name: "Friends, 600 apart, the stronger wins even more than ratings say", gap: () => 600, curve: 1.3 },
  { name: "Friends, 600 apart, the stronger wins less than ratings say", gap: () => 600, curve: 0.75 },
  { name: "Coach and pupil, 800 apart", gap: () => 800 },
  { name: "Coach and pupil, 800 apart, the pupil gains 200", gap: () => 800, pupil: 200 },
  { name: "Coach and pupil, 800 apart, the coach lets them win 1 game in 10", gap: () => 800, lets: 0.1 },
  { name: "Coach and pupil, 800 apart, the coach lets them win 1 game in 4", gap: () => 800, lets: 0.25 },
  { name: "One rated 150 too low", gap: even, rated: -150 },
  { name: "One rated 300 too low", gap: even, rated: -300 },
  { name: "One gains 200 in the month", gap: even, climb: 200 },
  { name: "A week-long losing streak, 200 weaker", gap: even, slump: 200 },
];
const THROWN: Kind[] = [1, 0.7, 0.5, 0.3].map((t) => ({ name: `${t * 100}% of games thrown`, gap: even, thrown: t }));

const wins = (gap: number) => rnd() < 1 / (1 + 10 ** (-gap / 400));

function month(k: Kind, perDay: number, others: number): boolean {
  const sa = 1500 + 200 * norm();
  const gap = k.gap();
  let ta = sa;
  let tb = sa - gap;
  let a = settled(ta + (k.rated ?? 0));
  let b = settled(tb);
  const games: PairGame[] = [];
  const other = (x: RankedRecord, strength: number, now: number) => {
    const o = settled(x.rating + 60 * norm());
    return rankedGame(x, o, wins(strength - o.rating) ? 1 : 0, now).next;
  };
  for (let d = 0; d < 30; d++) {
    ta += (k.climb ?? 0) / 30;
    tb += (k.pupil ?? 0) / 30;
    const weak = d >= 10 && d < 17 ? (k.slump ?? 0) : 0;
    const got = [0, 0];
    for (let g = 0; g < Math.min(perDay, RANKED_1V1.pair.gamesPerDay); g++) {
      const now = d * DAY + g * 600_000 + 1000;
      const me = ratingNow(a, now);
      const opp = ratingNow(b, now);
      const given = rnd() < (k.thrown ?? 0);
      const let_ = !given && rnd() < (k.lets ?? 0);
      const score = given ? 1 : let_ ? 0 : wins((ta - tb + weak) * (k.curve ?? 1)) ? 1 : 0;
      games.push({ me, opp, score });
      const ra = rankedGame(a, b, score, now, RANKED_1V1, { games: g, gained: got[0]! });
      const rb = rankedGame(b, a, 1 - score, now, RANKED_1V1, { games: g, gained: got[1]! });
      got[0]! += Math.max(0, ra.change.points ?? 0);
      got[1]! += Math.max(0, rb.change.points ?? 0);
      a = ra.next;
      b = rb.next;
    }
    for (let i = 0; i < others; i++) {
      const now = d * DAY + 3_600_000 * (i + 2);
      a = other(a, ta, now);
      b = other(b, tb - weak, now);
    }
  }
  return oneSided(pairRead(games));
}

const s = FAIRPLAY.duel.pairs;
if (part === 1) console.log(`${s.minGames} games or more in ${s.days} days, ${s.bar} standard deviations, ${100 * s.minShare}% of the points. Share of pairs listed, by rated games a day against each other / other games a day:\n`);
const plays = [[1, 0], [1, 5], [3, 0], [3, 5]] as const;
for (const [title, kinds, n] of [["Honest pairs", HONEST, N], ["Games given away", THROWN, Math.min(N, 2000)]] as const) {
  console.log(`| ${title} (${n.toLocaleString("en-US")} each) | ${plays.map(([p, o]) => `${p} / ${o}`).join(" | ")} |\n| --- | ${plays.map(() => "---").join(" | ")} |`);
  kinds.forEach((k, i) => {
    if (i % parts !== part - 1) return;
    seed = 1000 + i;
    const cells = plays.map(([p, o]) => {
      let hit = 0;
      for (let j = 0; j < n; j++) if (month(k, p, o)) hit++;
      return `${((100 * hit) / n).toFixed(2)}%`;
    });
    console.log(`| ${k.name} | ${cells.join(" | ")} |`);
  });
  console.log("");
}
