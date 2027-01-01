/**
 * Four rules for two games in a row, at bars set on the same honest games (the director, Jan 1). Every own move after the opening but
 * lost positions and single replies counts (the trigger's later moves count lost ones too):
 *   - plain first choice: the share of moves that are our judge's first;
 *   - plain close: the share within 1 point (won positions: 20 centipawns) of it;
 *   - trigger then share: 8 of 10 moves in a row our judge's first in the first game, then the share of first choices from there on;
 *   - odds: the 1 v 1 lane's (anticheat-real/two-games.ts), an engine's chance of a move of this rank over Maia's chance of the move, from
 *     a fit on the other engines and the other half of the people.
 * LEAST: the fewest moves a pair needs. Honest: each pair of games in a row. DATA: games, won, own and lost .jsonl (share.ts, unzipped);
 * EDGE: J4's hard honest people, their even half, for the theory players.
 *
 *   DATA=<dir> [EDGE=<dir>] npx tsx packages/sim/scripts/anticheat-engines/four-rules.ts
 */
import { COUNTS, edgeGames, engineGames, fires, fitOf, odds, prepared, type Fit, type Game, type Move } from "../anticheat-real/two-games.ts";

const LEAST = Number(process.env.LEAST ?? 20);
const all = engineGames(process.env.DATA!).filter((g) => g.full);
const ENGINES = ["Stockfish 19, full network", "Stockfish 16, phone", "Stockfish 10", "Ethereal 12", "Stockfish 16, weak", "Toga II 3", "Glaurung 2.2"];
const MODERN = ENGINES.slice(0, 2);
for (const g of all) if ((g.by["our judge"]?.length ?? 0) !== g.by.own!.length) throw new Error(`our judge's best is missing in a game of ${g.who}`);
/** Each person's pairs of games in a row. */
const pairsOf = <T extends Game>(v: readonly T[]): [T, T][] => {
  const by = new Map<string, T[]>();
  for (const g of v) by.set(g.who, [...(by.get(g.who) ?? []), g]);
  return [...by.values()].flatMap((x) => x.sort((a, b) => a.n - b.n).flatMap((g, i): [T, T][] => (i && x[i - 1]!.n === g.n - 1 ? [[x[i - 1]!, g]] : [])));
};
// (Engine users: the games with every engine's moves.)
const played = all.filter((g) => ENGINES.every((e) => g.by[e]?.length === g.by.own!.length || !g.by.own!.length));
const withAll = played.filter((g) => g.n < 2);
const users = pairsOf(withAll);
const edge = process.env.EDGE ? edgeGames(process.env.EDGE).filter((g) => g.full) : [];
// (J4's control people were picked at random, as ours were: they set the bars too.)
const honest = pairsOf<Game>([...all, ...edge.filter((g) => g.kind === "control")]);
const theory = pairsOf<Game>(edge.filter((g) => /theory/i.test(g.kind)));
const order = [...new Set(honest.map(([a]) => a.who))];
const halfOf = new Map(order.map((w, i) => [w, i % 2]));

const fits = new Map<string, Fit>();
const fitFor = (engine: string | null, p: number): Fit => {
  const names = engine === null ? ENGINES : MODERN.includes(engine) ? ENGINES.filter((e) => !MODERN.includes(e)) : ENGINES.filter((e) => e !== engine);
  const k = names.join() + (p % 2);
  if (!fits.has(k)) fits.set(k, fitOf(withAll.filter((g) => g.p % 2 !== p % 2), names));
  return fits.get(k)!;
};
const counted = (m: Move) => COUNTS.has(m.why);
const won = (m: Move) => m.why === "won" || m.why === "open";
const close = (m: Move) => m.rank === 0 || (won(m) ? m.cp !== null && m.cp <= 20 : m.points <= 1);
const share = (v: readonly Move[], ok: (m: Move) => boolean): [number, number] => [v.filter(ok).length, v.length];
const TRIGGER = { run: 10, of: 8, top: 1, least: LEAST };
type Read = { score: number; say: string };
type Rule = { name: string; read: (a: readonly Move[], b: readonly Move[], f: Fit) => Read | null };
const asShare = ([k, n]: [number, number]): Read | null => (n >= LEAST ? { score: k / n, say: `${k} of ${n}` } : null);
const RULES: Rule[] = [
  { name: "Plain first choice", read: (a, b) => asShare(share([...a, ...b].filter(counted), (m) => m.rank === 0)) },
  { name: "Plain within 20 centipawns", read: (a, b) => asShare(share([...a, ...b].filter(counted), close)) },
  {
    name: "Trigger then share",
    read: (a, b) => {
      const f = fires(a, TRIGGER);
      if (!f) return null;
      return asShare(share([...a.slice(f[0], f[1]).filter(counted), ...a.slice(f[1]), ...b], (m) => m.rank === 0));
    },
  },
  { name: "Odds", read: (a, b, f) => ((v) => (v.length >= LEAST ? { score: v.reduce((t, m) => t + odds(m, f), 0), say: `${v.length} moves` } : null))([...a, ...b].filter(counted)) },
];
const pc = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(a && a / b < 0.1 ? 1 : 0)}%` : "-");
const show = (r: Rule, x: number) => (r.name === "Odds" ? x.toFixed(1) : `${(100 * x).toFixed(0)}%`);
const people = new Set(honest.map(([a]) => a.who));
const long = honest.filter(([a, b]) => [...a.by.own!, ...b.by.own!].filter(counted).length >= LEAST).length;
console.log(`${people.size} honest people, ${honest.length + people.size} games or more, ${honest.length} pairs of games in a row (${long} with ${LEAST} moves or more); ${users.length} people with each engine's moves in games 1 and 2\n`);

const scores = RULES.map((r) => honest.map(([a, b]) => r.read(a.by.own!, b.by.own!, fitFor(null, a.p))));
/** The bar that leaves `k` honest pairs over it (over: strictly above). */
const barOf = (v: readonly (Read | null)[], k: number) => [...v.map((x) => x?.score ?? -Infinity)].sort((a, b) => b - a)[k]!;
for (const k of [-1, 0, 2, 5]) {
  if (k < 0 && !theory.length) continue;
  console.log(`## ${k < 0 ? "Bars that catch no honest pair and no theory player's" : k ? `Bars that leave ${k} honest pairs over them (1 in ${Math.round(honest.length / k)})` : "Bars that catch no honest pair"}\n`);
  console.log(`| Rule | Bar | ${ENGINES.join(" | ")} | Honest pairs over the other half's bar |${theory.length ? " Theory players' pairs (people) |" : ""} Learned 4 / 8 moves past the book |\n|---|---|${ENGINES.map(() => "---|").join("")}---|${theory.length ? "---|" : ""}---|`);
  for (const [i, r] of RULES.entries()) {
    const th = theory.map(([a, b]) => r.read(a.by.own!, b.by.own!, fitFor(null, a.p)));
    const bar = k < 0 ? barOf([...scores[i]!, ...th], 0) : barOf(scores[i]!, k);
    const hit = (x: Read | null) => x !== null && x.score > bar;
    const row = ENGINES.map((e) => pc(users.filter(([a, b]) => hit(r.read(a.by[e]!, b.by[e]!, fitFor(e, a.p)))).length, users.length));
    // (The same count of pairs left over on half the people, then the other half counted.)
    const other = [0, 1].flatMap((h) => {
      const set = scores[i]!.filter((_, j) => halfOf.get(honest[j]![0].who) !== h);
      const b = barOf(set, Math.max(0, Math.round(k / 2)));
      return honest.flatMap(([a], j) => (halfOf.get(a.who) === h && (scores[i]![j]?.score ?? -Infinity) > b ? [a.who] : []));
    });
    const over = theory.filter((_, j) => hit(th[j]!));
    const home = [4, 8].map((n) => pc(honest.filter(([a, b]) => hit(r.read(prepared(a, n), prepared(b, n), fitFor(null, a.p)))).length, honest.length));
    console.log(`| ${r.name} | ${show(r, bar)} | ${row.join(" | ")} | ${other.length} (${new Set(other).size} people) |${theory.length ? ` ${over.length} of ${theory.length} (${new Set(over.map(([a]) => a.who)).size} of ${new Set(theory.map(([a]) => a.who)).size}) |` : ""} ${home.join(" / ")} |`);
  }
  console.log("");
}
console.log(`## The honest people who came closest (each one's highest pair)\n`);
for (const [i, r] of RULES.entries()) {
  console.log(`**${r.name}**\n\n| Person | Read at | Games | Their pair | Score | Their own pairs in the middle |\n|---|---|---|---|---|---|`);
  const rows = honest.map(([a, b], j) => ({ a, b, x: scores[i]![j]! })).filter((y) => y.x);
  const seen = new Set<string>();
  for (const { a, b, x } of rows.sort((p, q) => q.x.score - p.x.score).filter((y) => !seen.has(y.a.who) && seen.add(y.a.who)).slice(0, 6)) {
    const own = rows.filter((y) => y.a.who === a.who).map((y) => y.x.score).sort((p, q) => p - q);
    console.log(`| ${a.who} | ${a.level} | ${a.n + 1} and ${b.n + 1} | ${x.say} | ${show(r, x.score)} | ${show(r, own[Math.floor(own.length / 2)]!)} of ${own.length} |`);
  }
  console.log("");
}
