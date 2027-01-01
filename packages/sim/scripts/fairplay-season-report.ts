/**
 * The season sim's tables (fairplay-season-sim.ts), from its runs' files: the whole season, one column a set of rules, or the crowd's deep
 * check by itself, one row a set of rules. Prints Markdown.
 *
 *   npx tsx packages/sim/scripts/fairplay-season-report.ts season <dir>
 *   npx tsx packages/sim/scripts/fairplay-season-report.ts crowd <dir> [names, comma-separated]
 */
import { readdirSync, readFileSync } from "node:fs";

interface Row {
  kind: string;
  honest: boolean;
  joins: number;
  cheatsIn: { duel: boolean; crowd: boolean };
  inPool: string;
  games: number;
  matches: number;
  status: string;
  poolDays: number[];
  outDays: number;
  firstOut: number | null;
  locks: number;
  reviews: number;
  released: number;
  helped: number;
  helpedCrowd: number;
  inside: number;
  insideCrowd: number;
  matchesOut: number | null;
}
interface Run {
  rules: { name: string };
  share: number;
  model: string;
  seed: number;
  players: number;
  days: number;
  rows: Row[];
  daily: Record<string, number>[];
}
const [what, dir, names] = process.argv.slice(2) as [string, string, string?];
const runs = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) as Run);

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: readonly number[]) => sum(xs) / Math.max(1, xs.length);
/** The middle one, those it never happened to counted as never. */
const middle = (xs: readonly (number | null)[]) => [...xs].map((x) => x ?? Infinity).sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)] ?? Infinity;
const n0 = (x: number) => (Number.isFinite(x) ? Math.round(x).toLocaleString("en-US") : "never");
const n1 = (x: number) => (Number.isFinite(x) ? (Math.round(x * 10) / 10).toLocaleString("en-US") : "never");
const pct = (part: number, of: number) => (of ? `${n1((100 * part) / of)}%` : "–");
const line = (cells: readonly string[]) => `| ${cells.join(" | ")} |`;
/** The engine on every move of every game or match: who should be caught within a few. */
const blatant = (r: Row) => r.kind.startsWith("Every move") && !r.kind.includes("1 game of 3");
const byKey = <T>(xs: readonly T[], key: (x: T) => string) => {
  const m = new Map<string, T[]>();
  for (const x of xs) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return m;
};
const modelName = (m: string) => (m === "maia" ? "human-like" : "Stockfish-like");

if (what === "crowd") {
  const order = names?.split(",") ?? [...new Set(runs.map((r) => r.rules.name))].sort();
  console.log(line(["Rules", "Engine users", "Honest players", "Seeds", "Asked a day per 1,000", "Made a day per 1,000", "On honest players", "Every-move users out by 3 / 5 / 10 matches", "Middle one out after, matches / days", "Part-time users out", "Honest pooled", "Honest reviewed"]));
  console.log(line(Array.from({ length: 12 }, () => "---")));
  for (const name of order)
    for (const [, rs] of [...byKey(runs.filter((r) => r.rules.name === name), (r) => `${r.share} ${r.model}`)].sort()) {
      const last = rs.flatMap((r) => r.daily.slice(-30));
      const per = (k: string) => (1000 * sum(last.map((d) => d[k]!))) / sum(last.map((d) => d.here!));
      const rows = rs.flatMap((r) => r.rows);
      // (Whoever played 10 matches or was out before that: the others had no time to be caught.)
      const b = rows.filter((r) => blatant(r) && (r.matches >= 10 || r.matchesOut !== null));
      const part = rows.filter((r) => !r.honest && !blatant(r));
      const honest = rows.filter((r) => r.honest);
      const all = rs.flatMap((r) => r.daily);
      const by = (k: number) => pct(b.filter((r) => r.matchesOut !== null && r.matchesOut <= k).length, b.length);
      console.log(
        line([
          name,
          `${rs[0]!.share * 100}%`,
          modelName(rs[0]!.model),
          String(rs.length),
          n0(per("crowdAsked")),
          n0(per("crowdSearched")),
          pct(sum(all.map((d) => d.onHonest!)), sum(all.map((d) => d.crowdSearched!))),
          `${by(3)} / ${by(5)} / ${by(10)} of ${b.length}`,
          `${n0(middle(b.map((r) => r.matchesOut)))} / ${n0(middle(b.map((r) => (r.firstOut === null ? null : r.firstOut - r.joins))))}`,
          `${pct(part.filter((r) => r.matchesOut !== null).length, part.length)} of ${part.length}`,
          `${honest.filter((r) => r.poolDays.length).length} of ${honest.length}`,
          pct(honest.filter((r) => r.reviews).length, honest.length),
        ]),
      );
    }
} else if (what === "season") {
  const groups = [...byKey(runs, (r) => `${r.rules.name}, ${r.share * 100}% engine users, ${modelName(r.model)} honest players`)];
  const head = (title: string) => {
    console.log(`\n**${title}**\n`);
    console.log(line(["", ...groups.map(([k, rs]) => `${k} (${rs.length} × ${rs[0]!.players.toLocaleString("en-US")})`)]));
    console.log(line(["---", ...groups.map(() => "---:")]));
  };
  const row = (label: string, f: (rs: Run[], rows: Row[], daily: Record<string, number>[]) => string) => console.log(line([label, ...groups.map(([, rs]) => f(rs, rs.flatMap((r) => r.rows), rs.flatMap((r) => r.daily)))]));
  const d = (daily: Record<string, number>[], k: string) => sum(daily.map((x) => x[k]!));
  const perDay = (rs: Run[], k: string) => mean(rs.flatMap((r) => r.daily.slice(7)).map((x) => x[k]!));

  head("What honest people outside the pool meet");
  row("1 v 1 games against an engine user using it, per 100", (_, __, y) => n1((100 * d(y, "duelMet")) / d(y, "duel")));
  row("the same in the last 30 days", (rs) => n1((100 * sum(rs.flatMap((r) => r.daily.slice(-30)).map((x) => x.duelMet!))) / sum(rs.flatMap((r) => r.daily.slice(-30)).map((x) => x.duel!))));
  row("with the engine on half the moves or more, per 100", (_, __, y) => n1((100 * d(y, "duelHeavy")) / d(y, "duel")));
  row("50 v 50 matches with an engine user in the last 8, per 100", (_, __, y) => n1((100 * d(y, "crowdFinal")) / d(y, "crowd")));
  row("engine users who finish ahead of an honest player, a match", (_, __, y) => n1(d(y, "crowdAhead") / d(y, "crowd")));

  head("The way out: games with engine help outside the pool, and honest games inside it");
  row("helped 1 v 1 games against honest people, per engine user", (_, rows) => { const c = rows.filter((r) => r.cheatsIn.duel); return n1(sum(c.map((r) => r.helped)) / c.length); });
  row("those per 100 honest 1 v 1 games", (_, rows, y) => n1((100 * sum(rows.map((r) => r.helped))) / d(y, "duel")));
  row("honest 1 v 1 games played inside the pool, in all", (_, rows) => n0(sum(rows.filter((r) => r.honest).map((r) => r.inside))));
  row("an honest pooled player's 1 v 1 games inside, middle", (_, rows) => n0(middle(rows.filter((r) => r.honest && r.poolDays.length).map((r) => r.inside))));

  head("Honest players");
  row("ever in the pool", (_, rows) => { const h = rows.filter((r) => r.honest); return `${h.filter((r) => r.poolDays.length).length} of ${h.length} (${pct(h.filter((r) => r.poolDays.length).length, h.length)})`; });
  row("days there, middle / longest", (_, rows) => { const h = rows.filter((r) => r.honest && r.poolDays.length); return `${n0(middle(h.map((r) => r.outDays)))} / ${n0(Math.max(0, ...h.map((r) => r.outDays)))}`; });
  row("pooled twice or more", (_, rows) => String(rows.filter((r) => r.honest && r.poolDays.length > 1).length));
  row("ever locked", (_, rows) => String(rows.filter((r) => r.honest && r.locks).length));
  row("ever in review", (_, rows) => { const h = rows.filter((r) => r.honest); return pct(h.filter((r) => r.reviews).length, h.length); });

  head("Engine users: out of honest people's way (pooled or banned), middle day after joining, and how many within the season");
  for (const k of new Set(runs.flatMap((r) => r.rows.filter((x) => !x.honest).map((x) => x.kind))))
    row(k, (_, rows) => { const c = rows.filter((r) => r.kind === k); return `${n0(middle(c.map((r) => (r.firstOut === null ? null : r.firstOut - r.joins))))}; ${c.filter((r) => r.firstOut !== null).length} of ${c.length}`; });

  head("The pool and the people who read cases, a day after the first week, for this many players");
  row("in the pool (honest)", (rs) => `${n1(perDay(rs, "pool"))} (${n1(perDay(rs, "poolHonest"))})`);
  row("pool games against a resident", (_, __, y) => pct(d(y, "residentGames"), d(y, "poolGames")));
  row("a pooled search's wait, seconds", (_, __, y) => n0((60 * d(y, "waitMin")) / Math.max(1, d(y, "waited"))));
  row("new cases for a person (honest)", (rs) => `${n1(perDay(rs, "deskNew"))} (${n1(perDay(rs, "deskNewHonest"))})`);
  row("most in one day", (_, __, y) => n0(Math.max(...y.map((x) => x.deskNew!))));
  row("1 v 1 sides asked for / read on the host", (rs) => `${n0(perDay(rs, "hostAsked"))} / ${n0(perDay(rs, "hostRead"))}`);
  row("the crowd's searches asked for / made", (rs) => `${n0(perDay(rs, "crowdAsked"))} / ${n0(perDay(rs, "crowdSearched"))}`);
} else throw new Error("season or crowd");
