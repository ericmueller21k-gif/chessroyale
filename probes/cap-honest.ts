/**
 * Delta review of PR 1195 (S5's cap): an HONEST established player who meets new accounts often (launch weeks, quiet hours: matchmaking
 * crosses new and established after crossAfterMs). Wins over new accounts are capped at newAccounts.pointsPerDay a day; losses to them
 * are not. Each game goes through core's rankedGame with the same `fromNew` the server's newToday would give (positive points won from an
 * account new at the time, in the window). Opponents are fresh accounts (newRankedRecord), each met once (no pair cap).
 * Run: npx tsx probes/cap-honest.ts
 */
import { RANKED_1V1, newRankedRecord, rankView, rankedGame, type RankedRecord } from "../packages/core/src/index.ts";

const HOUR = 3_600_000;
const NOCAP = { ...RANKED_1V1, newAccounts: { ...RANKED_1V1.newAccounts, pointsPerDay: Infinity } } as typeof RANKED_1V1;
const NETCAP = "net";

function run(label: string, perDay: number, days: number, pattern: number[], S: typeof RANKED_1V1, mode: "gross" | "net" = "gross") {
  let a: RankedRecord = { rating: 1700, rd: 60, games: 100, wins: 50, losses: 50, draws: 0, ladder: 1225, lastAt: 0 };
  let now = 1000;
  let log: { at: number; p: number }[] = [];
  let w = 0, l = 0, k = 0;
  for (let d = 0; d < days; d++) {
    for (let i = 0; i < perDay; i++) {
      log = log.filter((g) => g.at > now - S.pair.windowHours * HOUR);
      const fromNew = mode === "gross" ? log.reduce((s, g) => s + Math.max(0, g.p), 0) : Math.max(0, log.reduce((s, g) => s + g.p, 0));
      const score = pattern[k++ % pattern.length]!;
      const r = rankedGame(a, newRankedRecord(null), score, now, S, { games: 0, gained: 0, fromNew });
      log.push({ at: now, p: r.change.points ?? 0 });
      a = r.next;
      score ? w++ : l++;
      now += Math.floor((16 * HOUR) / perDay);
    }
    now += 8 * HOUR;
  }
  console.log(`${label.padEnd(62)} ${w}W ${l}L  ladder ${a.ladder} (${rankView(a).label}), hidden ${Math.round(a.rating)}`);
}

const sixty = [1, 1, 0, 1, 0]; // 60%
const fiftyfive = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1]; // 55%
console.log("start: ladder 1225", rankView({ games: 100, ladder: 1225 }).label);
for (const [perDay, days] of [[10, 7], [20, 7], [30, 7]] as const) {
  for (const [name, pat] of [["60%", sixty], ["55%", fiftyfive]] as const) {
    run(`${perDay}/day x ${days}d vs new accounts, ${name} wins, no cap`, perDay, days, pat, NOCAP);
    run(`${perDay}/day x ${days}d vs new accounts, ${name} wins, cap 80 (the PR: gross wins)`, perDay, days, pat, RANKED_1V1);
    run(`${perDay}/day x ${days}d vs new accounts, ${name} wins, cap 80 on the NET`, perDay, days, pat, RANKED_1V1, "net");
  }
}
