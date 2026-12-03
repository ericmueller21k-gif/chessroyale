// What if a win over a new account also moved the established side's HIDDEN rating by winShare (not just its rank points)?
import { RANKED_1V1, newRankedRecord, pairUnranked, rankView, rankedGame, isNewAccount, type PairToday, type RankedRecord } from "../packages/core/src/index.ts";
const HOUR = 3_600_000;
const est = (rating: number, ladder: number): RankedRecord => ({ rating, rd: 60, games: 100, wins: 50, losses: 50, draws: 0, ladder, lastAt: 0 });
function run(label: string, gamesPerFeeder: number, total: number, scaleHidden: boolean) {
  let a = est(1500, 1225), now = 1000, f = newRankedRecord(null), used = 0, rated = 0;
  let today: { at: number; gained: number }[] = [];
  for (let i = 0; i < total; i++) {
    if (used === gamesPerFeeder) [f, used, today] = [newRankedRecord(null), 0, []];
    today = today.filter((g) => g.at > now - RANKED_1V1.pair.windowHours * HOUR);
    const pair: PairToday = { games: today.length, gained: today.reduce((s, g) => s + Math.max(0, g.gained), 0) };
    if (!pairUnranked(pair)) {
      const ra = rankedGame(a, f, 1, now, RANKED_1V1, pair);
      let next = ra.next;
      if (scaleHidden && isNewAccount(f.games) && !isNewAccount(a.games)) next = { ...next, rating: a.rating + (next.rating - a.rating) * RANKED_1V1.newAccounts.winShare };
      f = rankedGame(f, a, 0, now, RANKED_1V1, { games: pair.games, gained: 0 }).next;
      today.push({ at: now, gained: ra.change.points ?? 0 });
      a = next; rated++;
    }
    used++; now += 600_000;
  }
  console.log(label, rankView(a).label, "ladder", a.ladder, "hidden", Math.round(a.rating), `(${rated} rated)`);
}
for (const n of [1, 4, 10]) { run(`PR as is   | throwaways ${n} game(s) each, 400 games |`, n, 400, false); run(`hidden too | throwaways ${n} game(s) each, 400 games |`, n, 400, true); }
