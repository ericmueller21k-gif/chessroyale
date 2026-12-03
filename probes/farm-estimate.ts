// The numbers quoted in review.md. Copy probes/ to the repo root, then: npx tsx probes/farm-estimate.ts
import { rankedGame, newRankedRecord, rankView, type RankedRecord } from "../packages/core/src/index.ts";
const DAY = 86_400_000;
const est = (rating: number, ladder: number): RankedRecord => ({ rating, rd: 60, games: 100, wins: 50, losses: 50, draws: 0, ladder, lastAt: 0 });
function run(label: string, feeder: () => RankedRecord, gamesPerFeeder: number, total: number, frozen = false) {
  let a = est(1500, 1225);
  let now = 1000;
  let f = feeder();
  let used = 0;
  for (let i = 0; i < total; i++) {
    if (used === gamesPerFeeder) { f = feeder(); used = 0; }
    const aNext = rankedGame(a, f, 1, now).next;
    if (!frozen) f = rankedGame(f, a, 0, now).next;
    a = aNext; used++; now += 600_000;
    if ([9, 49, 99, 199, 399].includes(i)) console.log(label, "after", i + 1, "wins:", rankView(a).label, "ladder", a.ladder, "hidden", Math.round(a.rating));
  }
}
console.log("start:", rankView(est(1500, 1225)).label);
run("fresh 1500 throwaways, 4 games each |", () => newRankedRecord(null), 4, 400);
run("fresh 2400-seeded throwaways, 4 each |", () => newRankedRecord(2400), 4, 400);
run("ONE held (in review) 2400 account, frozen |", () => est(2400, 2800), 1e9, 400, true);
run("ONE honest-recorded 2400 account throwing |", () => est(2400, 2800), 1e9, 400, false);

// A brand-new account's five placement games, all won against one frozen (held, rowless) account seeded at 2400.
{
  let a = newRankedRecord(null);
  for (let i = 0; i < 5; i++) a = rankedGame(a, newRankedRecord(2400), 1, 1000 + i * 600_000).next;
  console.log("new account, 5 placement wins over a frozen 2400 seed:", rankView(a).label, "ladder", a.ladder, "hidden", Math.round(a.rating));
  let b = newRankedRecord(null);
  for (let i = 0; i < 5; i++) b = rankedGame(b, newRankedRecord(null), 1, 1000 + i * 600_000).next;
  console.log("for comparison, 5 placement wins over fresh 1500 accounts:", rankView(b).label, "ladder", b.ladder, "hidden", Math.round(b.rating));
}
