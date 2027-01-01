/**
 * The two-game rule as the game runs it (anticheat duel-odds.ts, settings `duel.odds`), on the raw records: who it pools after two games,
 * one pair of games in a row at a time. The measuring scripts beside this one have their own copy of the odds; this one has none.
 *   DATA=<J5's files> EDGE=<J4's half: older.jsonl, won-even.jsonl> npx tsx packages/sim/scripts/anticheat-real/two-games-live.ts
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelGameOdds, duelOdds } from "@chessroyale/anticheat";
import { pc } from "./two-games-read.ts";
import { ALONE, hardAt, input, july, pairs, read, runs, tail, users } from "./two-games-raw.ts";

const hard = hardAt(false);
const o = FAIRPLAY.duel.odds;
console.log(`The live rule: bar ${o.bars[0]}, past each game's first ${o.late.after}: ${o.late.least}\n\n| Played by | Pairs | Pooled | Noticed after one game |\n|---|---|---|---|`);
for (const [e, v] of users) {
  const ps = pairs(v.filter((g) => g.n < 2));
  const firsts = ps.map(([a]) => duelOdds([input(a)], [], ALONE));
  console.log(`| ${e} | ${ps.length} | ${pc(ps.filter((p) => read(p).cross).length, ps.length)} | ${pc(firsts.filter((x) => x.noticed).length, firsts.length)} |`);
}
console.log(`\n| Hard honest people | People | Pairs | Pairs pooled | Highest pair | Games noticed |\n|---|---|---|---|---|---|`);
const hp = pairs(hard);
for (const kind of ["all", ...new Set(hard.map((g) => g.kind))]) {
  const set = hp.filter(([a]) => kind === "all" || a.kind === kind);
  const own = hard.filter((g) => kind === "all" || g.kind === kind);
  const r = set.map(read);
  console.log(`| ${kind} | ${new Set(own.map((g) => g.who)).size} | ${set.length} | ${r.filter((x) => x.cross).length} | ${Math.max(...r.map((x) => x.run?.evidence ?? -99)).toFixed(1)} | ${pc(own.filter((g) => duelOdds([input(g)], [], ALONE).noticed).length, own.length)} |`);
}

// The bars: every honest person here (J4's, July's, and J5's as they played), runs of 2 to 6 games.
{
  const all = [...hard, ...(process.env.ANTICHEAT_MONTH ? july() : []), ...users.get("as they played")!];
  const rs = runs(all, o.bars);
  const PERS = [50_000, 100_000, 200_000, 400_000];
  console.log(`\n${new Set(all.map((g) => g.who)).size} honest people, ${all.length} games\n| Games in a row | Runs | Highest | ${PERS.map((p) => `Bar at 1 in ${p.toLocaleString("en-US")}`).join(" | ")} |\n|---|---|---|${PERS.map(() => "---|").join("")}`);
  for (const n of [2, 3, 4, 5, 6]) { const t = tail(rs.filter((r) => r.n === n).map((r) => r.v)); console.log(`| ${n} | ${rs.filter((r) => r.n === n).length} | ${t.top.map((x) => x.toFixed(1)).join(", ")} | ${PERS.map((p) => t.at(p).toFixed(1)).join(" | ")} |`); }
  console.log(`\n| Kind | People | Pairs | Highest | Wrongly pooled per 1,000 over 100 games, two games in a row |\n|---|---|---|---|---|`);
  for (const kind of ["all", ...new Set(all.map((g) => g.kind))]) { const set = rs.filter((r) => r.n === 2 && (kind === "all" || r.kind === kind)); if (set.length < 40) continue; const t = tail(set.map((r) => r.v)); console.log(`| ${kind} | ${new Set(set.map((r) => r.who)).size} | ${set.length} | ${t.top[0]!.toFixed(1)} | ${(1000 * (1 - (1 - t.past(o.bars[0]!)) ** 99)).toFixed(1)} |`); }
  const short = pairs(users.get("our judge")!.filter((g) => g.n < 2)).filter((p) => p.some((g) => !duelGameOdds(input(g)))).length;
  console.log(`\n${short} of 118 players have a game under ${o.minMoves} readable moves in their first two`);
}
