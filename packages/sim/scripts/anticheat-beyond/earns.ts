/**
 * Fair play beyond the moves, part 4: what somebody who acts a strong player gets, by the game's own rules (core's ranked.ts, weekly-cup.ts),
 * and what the climb shows by itself. The act is taken as perfect (they score as the strength they act), so this is the most it can earn.
 * Opponents are matched near their hidden rating and play at theirs. Simulated; prints tables.
 *
 *   npx tsx packages/sim/scripts/anticheat-beyond/earns.ts [careers=400]
 */
import { RANKED_1V1, WEEKLY_CUP, mulberry32, newRankedRecord, pairRound, paidPlaces, prizesFor, rankedGame, roundsFor, swissStandings, type RankedRecord, type SwissGame } from "@chessroyale/core";
import { duelAnchor } from "@chessroyale/anticheat";
import { mean, median } from "../anticheat-real/stats.ts";

const N = Number(process.argv[2] ?? 400);
const rnd = mulberry32(20270101);
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rnd()))) * Math.cos(2 * Math.PI * rnd());
/** A game's result by strength alone, one in ten a draw. */
const play = (a: number, b: number) => {
  const e = 1 / (1 + 10 ** ((b - a) / 400));
  const d = Math.min(0.1, 2 * e, 2 * (1 - e));
  const u = rnd();
  return u < e - d / 2 ? 1 : u < e + d / 2 ? 0.5 : 0;
};
const r0 = RANKED_1V1;
const ladderOf = (r: number) => Math.max(0, Math.round((r - r0.baseRating) / r0.ratingPerPoint));
const old = (rating: number): RankedRecord => ({ rating, rd: r0.rating.minRd, games: 100, wins: 50, losses: 50, draws: 0, ladder: ladderOf(rating), lastAt: null });

console.log(`Top tiers' floor: ${r0.topFloor} rank points (about a ${Math.round(r0.baseRating + r0.topFloor * r0.ratingPerPoint)} rating). ${N} careers each.`);
console.log("| Who | Games to within 100 of the strength they play at | Rank points after 25 / 50 / 100 / 200 games | Top tiers' floor by 200 games | Games read at least 200 below how they play, of their first 50 | Rank points their opponents lost in 100 games, net |\n| --- | --- | --- | --- | --- | --- |");
for (const [name, act, start] of [
  ["New account, plays as 2200", 2200, null],
  ["New account, plays as 2400", 2400, null],
  ["A 1600 with 100 games, now plays as 2200", 2200, 1600],
  ["A 1600 with 100 games, now plays as 2400", 2400, 1600],
  ["A 2000 with 100 games, now plays as 2400", 2400, 2000],
] as const) {
  const near: number[] = [];
  const at: Record<number, number[]> = { 25: [], 50: [], 100: [], 200: [] };
  const low: number[] = [];
  const lost: number[] = [];
  let top = 0;
  for (let c = 0; c < N; c++) {
    let me = start === null ? newRankedRecord(null) : old(start);
    const past: { r: number; rd: number }[] = start === null ? [] : Array.from({ length: 100 }, () => ({ r: start, rd: r0.rating.minRd }));
    let reached = 0;
    let under = 0;
    let taken = 0;
    for (let g = 1; g <= 200; g++) {
      const then = past.length >= 50 ? past[past.length - 50]! : null;
      const now = { r: me.rating, rd: me.rd };
      if (g <= 50 && duelAnchor(now, then).level <= act - 200) under++;
      past.push(now);
      const opp = old(Math.max(600, me.rating + 60 * gauss()));
      const s = play(act, opp.rating);
      if (g <= 100) taken -= rankedGame(opp, me, 1 - s, 0).change.points ?? 0;
      me = { ...rankedGame(me, opp, s, 0).next, lastAt: null };
      if (!reached && Math.abs(me.rating - act) <= 100) reached = g;
      if (at[g]) at[g]!.push(me.ladder ?? 0);
    }
    near.push(reached || 999);
    low.push(under);
    lost.push(taken);
    if ((me.ladder ?? 0) >= r0.topFloor) top++;
  }
  console.log(`| ${name} | ${median(near)} | ${[25, 50, 100, 200].map((g) => Math.round(mean(at[g]!))).join(" / ")} | ${Math.round((100 * top) / N)}% | ${mean(low).toFixed(0)} | ${Math.round(mean(lost))} |`);
}

// The Weekly Cup: entrants' strengths spread around 1500 (the game's start rating) by 300 or 400; the field's real spread isn't known.
console.log("\n| Weekly Cup | Plays as | Wins it | In the prizes | Coins a week, average | The same player at their own 1600 |\n| --- | --- | --- | --- | --- | --- |");
const cup = (field: number, spread: number, strength: number) => {
  const ps = Array.from({ length: field }, (_, i) => ({ id: `p${i}`, str: i === 0 ? strength : Math.max(600, 1500 + spread * gauss()) }));
  const rounds = roundsFor(field);
  const games: SwissGame[] = [];
  const byes = new Map<string, number[]>();
  const st = new Map(ps.map((p) => [p.id, { id: p.id, seed: p.str, points: 0, met: [] as string[], colors: [] as ("w" | "b")[], hadBye: false }]));
  const strOf = new Map(ps.map((p) => [p.id, p.str]));
  for (let r = 1; r <= rounds; r++) {
    const { pairs, bye } = pairRound([...st.values()], rounds - r + 1);
    if (bye) (st.get(bye)!.hadBye = true), (st.get(bye)!.points += 1), byes.set(bye, [...(byes.get(bye) ?? []), r]);
    for (const { white, black } of pairs) {
      const s = play(strOf.get(white)!, strOf.get(black)!);
      games.push({ round: r, white, black, result: s === 1 ? "1-0" : s === 0 ? "0-1" : "1/2-1/2" });
      const [w, b] = [st.get(white)!, st.get(black)!];
      (w.points += s), (b.points += 1 - s), w.met.push(black), b.met.push(white), w.colors.push("w"), b.colors.push("b");
    }
  }
  const rows = swissStandings(ps.map((p) => ({ id: p.id, seed: p.str, byes: byes.get(p.id) ?? [] })), games, rounds);
  const mine = prizesFor(rows, paidPlaces(field)).find((x) => x.id === "p0") as { coins?: number } | undefined;
  return { first: rows.find((x) => x.id === "p0")!.place === 1, coins: mine?.coins ?? 0 };
};
const M = Math.min(N, 200);
for (const [field, spread] of [[32, 300], [32, 400], [100, 300], [100, 400]] as const)
  for (const act of [2200, 2400]) {
    const x = Array.from({ length: M }, () => cup(field, spread, act));
    const own = Array.from({ length: M }, () => cup(field, spread, 1600));
    console.log(`| ${field} players, spread ${spread} | ${act} | ${Math.round((100 * x.filter((y) => y.first).length) / M)}% | ${Math.round((100 * x.filter((y) => y.coins > 0).length) / M)}% | ${Math.round(mean(x.map((y) => y.coins)))} of ${WEEKLY_CUP.prizes[0]} | ${Math.round(mean(own.map((y) => y.coins)))} |`);
  }
