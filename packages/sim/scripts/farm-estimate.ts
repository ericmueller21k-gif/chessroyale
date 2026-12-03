/**
 * How far rank points can be farmed between accounts (the ranked audit's issue 3, Dec 3; its probe's numbers before the fix are in
 * docs/decisions/2026-12-03-ranked-farming.md; the rules before are BEFORE here). An established Paragon V player wins every game, one every 10 minutes, against a supply of
 * feeders; each game goes through core's rankedGame with the same pair's day (RANKED_1V1.pair: unranked past gamesPerDay a day, gains
 * capped at pointsPerDay) and new accounts' half share (newAccounts.winShare). Run: npx tsx packages/sim/scripts/farm-estimate.ts
 */
import { RANKED_1V1, newRankedRecord, pairUnranked, rankView, rankedGame, type PairToday, type RankedRecord } from "../../core/src/index.ts";

const HOUR = 3_600_000;
const est = (rating: number, ladder: number): RankedRecord => ({ rating, rd: 60, games: 100, wins: 50, losses: 50, draws: 0, ladder, lastAt: 0 });

/** The rules before Dec 3, for comparison: no half share for wins over new accounts, no pair limit. */
const BEFORE = { ...RANKED_1V1, newAccounts: { ...RANKED_1V1.newAccounts, winShare: 1 }, pair: { ...RANKED_1V1.pair, gamesPerDay: Infinity, pointsPerDay: Infinity } } as typeof RANKED_1V1;

function run(label: string, feeder: () => RankedRecord, gamesPerFeeder: number, total: number, S: typeof RANKED_1V1 = RANKED_1V1): void {
  let a = est(1500, 1225);
  let now = 1000;
  let f = feeder();
  let used = 0;
  // The pair's rated games in the window, with the points the farmer gained in each (one feeder at a time).
  let today: { at: number; gained: number }[] = [];
  let rated = 0;
  for (let i = 0; i < total; i++) {
    if (used === gamesPerFeeder) [f, used, today] = [feeder(), 0, []];
    today = today.filter((g) => g.at > now - S.pair.windowHours * HOUR);
    const pair: PairToday = { games: today.length, gained: today.reduce((s, g) => s + Math.max(0, g.gained), 0) };
    if (!pairUnranked(pair, S)) {
      const ra = rankedGame(a, f, 1, now, S, pair);
      f = rankedGame(f, a, 0, now, S, { games: pair.games, gained: 0 }).next;
      today.push({ at: now, gained: ra.change.points ?? 0 });
      a = ra.next;
      rated++;
    }
    used++;
    now += 600_000;
    if ([9, 49, 99, 199, 399].includes(i)) console.log(label, "after", i + 1, "games:", rankView(a).label, "ladder", a.ladder, "hidden", Math.round(a.rating), `(${rated} rated)`);
  }
}

console.log("start:", rankView(est(1500, 1225)).label);
for (const [when, S] of [["before", BEFORE], ["after", RANKED_1V1]] as const) {
  run(`${when} | fresh throwaways, 1 game each |`, () => newRankedRecord(null), 1, 400, S);
  run(`${when} | fresh throwaways, 4 games each |`, () => newRankedRecord(null), 4, 400, S);
  run(`${when} | fresh throwaways, 10 games each |`, () => newRankedRecord(null), 10, 400, S);
  run(`${when} | ONE 2400 account throwing (in review or not) |`, () => est(2400, 2800), 1e9, 400, S);
}
{
  let a = newRankedRecord(null);
  for (let i = 0; i < 5; i++) a = rankedGame(a, newRankedRecord(null), 1, 1000 + i * 600_000).next;
  console.log("new account, 5 placement wins over fresh accounts (every new account is seeded 1500 now):", rankView(a).label, "ladder", a.ladder, "hidden", Math.round(a.rating));
}
