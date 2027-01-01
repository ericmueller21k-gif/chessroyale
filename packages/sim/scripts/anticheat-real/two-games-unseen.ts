/**
 * J4's unseen half, read once by the live two-game rule on its frozen numbers (settings `duel.odds`, this commit's). Nothing is fitted here.
 *   npx tsx packages/sim/scripts/anticheat-real/two-games-unseen.ts <older.sealed> <won.sealed> <key.pem>
 * What counts, written down before it ran (Jan 1, 2027):
 *   1. The result: people the rule would pool, table A (each person's games in order, at the level the game reads them, games past Maia's
 *      range passed over as the game passes them over). Two games in a row: at most one person in all, or the rule doesn't go live on its
 *      own. Three to six: if they pool anybody two games don't, they wait for a second version.
 *   2. Told beside it, deciding nothing: with the games past Maia's range read as if they were inside it (B), and people with two ratings
 *      read at the lower one (C).
 *   No results are in the records, so nobody's bar is lifted for winning more than their rating expects: stricter on honest people than live.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelOdds } from "@chessroyale/anticheat";
import { ALONE, hardOf, input, runs, type Edge, type Side } from "./two-games-raw.ts";
import { unseal } from "./seal.ts";

const [older, won, key] = process.argv.slice(2);
if (!older || !won || !key) throw new Error("two-games-unseen.ts <older.sealed> <won.sealed> <key.pem>");
const open = (f: string) => unseal(f, key).flatMap((l) => l.split("\n")).filter(Boolean).map((l) => JSON.parse(l) as Edge);
const [a, b] = [open(older), open(won)];
const o = FAIRPLAY.duel.odds;
console.log(`Bars for 2 to ${o.bars.length + 1} games in a row: ${o.bars.join(", ")}; past each game's first ${o.late.after}: ${o.late.least}; noticed at ${o.notice.bar}`);
function table(name: string, sides: readonly Side[]) {
  const rs = runs(sides, o.bars);
  console.log(`\n${name}\n| Kind | People | Games | Pairs | People pooled by two games | By three to six only | Highest pair | Games noticed |\n|---|---|---|---|---|---|---|---|`);
  for (const kind of ["all", ...new Set(sides.map((g) => g.kind))]) {
    const own = sides.filter((g) => kind === "all" || g.kind === kind);
    const r = rs.filter((x) => kind === "all" || x.kind === kind);
    const over = (two: boolean) => new Set(r.filter((x) => (x.n === 2) === two && x.v >= o.bars[x.n - 2]!).map((x) => x.who));
    const [by2, more] = [over(true), over(false)];
    const pairs = r.filter((x) => x.n === 2).map((x) => x.v);
    console.log(`| ${kind} | ${new Set(own.map((g) => g.who)).size} | ${own.length} | ${pairs.length} | ${by2.size} | ${[...more].filter((w) => !by2.has(w)).length} | ${pairs.length ? Math.max(...pairs).toFixed(1) : "–"} | ${((100 * own.filter((g) => duelOdds([input(g)], [], ALONE).noticed).length) / own.length).toFixed(1)}% |`);
  }
}
table("A. As the game reads them", hardOf(a, b, false));
table("B. Games past Maia's range read too", hardOf(a, b, false, true));
table("C. People with two ratings, at the lower one", hardOf(a, b, true));
