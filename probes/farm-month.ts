/**
 * Delta review of PR 1195 (S5): the farm over a month, not 2.8 days. An established Paragon V player (real strength 1500) beats K fresh
 * throwaways a day, 3 games each (the pair's daily limit), through core's rankedGame with the pair's day and the new accounts' cap
 * (`fromNew`, as the server's newToday sums it). Then 50 even games against real 1500s. Run: npx tsx probes/farm-month.ts
 */
import { RANKED_1V1, newRankedRecord, rankView, rankedGame, type RankedRecord } from "../packages/core/src/index.ts";
const HOUR = 3_600_000;
for (const [K, days] of [[1, 30], [2, 30], [3, 30], [3, 60]] as const) {
  let a: RankedRecord = { rating: 1500, rd: 60, games: 100, wins: 50, losses: 50, draws: 0, ladder: 1225, lastAt: 0 };
  let now = 1000;
  let log: { at: number; p: number }[] = [];
  for (let d = 0; d < days; d++) {
    for (let k = 0; k < K; k++) {
      let f = newRankedRecord(null);
      let gained = 0;
      for (let i = 0; i < 3; i++) {
        log = log.filter((g) => g.at > now - RANKED_1V1.pair.windowHours * HOUR);
        const fromNew = log.reduce((s, g) => s + Math.max(0, g.p), 0);
        const wasNew = f.games < RANKED_1V1.newAccounts.games;
        const r = rankedGame(a, f, 1, now, RANKED_1V1, { games: i, gained, fromNew });
        f = rankedGame(f, a, 0, now, RANKED_1V1, { games: i, gained: 0 }).next;
        if (wasNew) log.push({ at: now, p: r.change.points ?? 0 });
        gained += Math.max(0, r.change.points ?? 0);
        a = r.next;
        now += 20 * 60_000;
      }
    }
    now += 24 * HOUR - K * 3 * 20 * 60_000;
  }
  const farmed = { ...a };
  for (let i = 0; i < 50; i++) { a = rankedGame(a, { rating: 1500, rd: 60, games: 100, wins: 50, losses: 50, draws: 0, ladder: 1225, lastAt: 0 }, i % 2, now, RANKED_1V1).next; now += 600_000; }
  console.log(`${K} throwaway(s) a day, 3 games each, ${days} days: ${rankView(farmed).label} (ladder ${farmed.ladder}, hidden ${Math.round(farmed.rating)}); after 50 even games vs 1500s: ${rankView(a).label} (ladder ${a.ladder})`);
}
