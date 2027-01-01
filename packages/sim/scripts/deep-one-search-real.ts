/**
 * Real people's counted moves (deep-real-games.ts) read by the crowd's deep re-check both ways (deep-one-search.ts with that file): how often
 * each answer differs, which way, and which of the two is nearer a longer search; then the same matches' scores and levels both ways, for
 * the people who played them and for engine users of each kind on the same positions. With no room around them, a move is read by strength alone.
 *
 *   npx tsx packages/sim/scripts/deep-one-search-real.ts <picks.json> <both.json,...>
 */
import { readFileSync } from "node:fs";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { deepResult, matchSignals, nearBest, outside, playerLevel, referenceStrength, type FairMove } from "@chessroyale/anticheat";
import type { RealPick } from "./deep-real-games.ts";
import type { BothWays } from "./deep-one-search.ts";

type Deep = NonNullable<FairMove["deep"]>;
type Scores = { move: string; expected: number }[];
const both = new Map(process.argv[3]!.split(",").flatMap((f) => JSON.parse(readFileSync(f, "utf8")) as BothWays[]).map((x) => [x.fen, x]));
const real = (JSON.parse(readFileSync(process.argv[2]!, "utf8")) as RealPick[]).filter((x) => both.has(x.fen));
const one = (x: BothWays, move: string): Deep => {
  if (x.top.some((t) => t.move === move)) return deepResult(move, x.top)!;
  const two = x.more.find((y) => y.move === move)!.two;
  return deepResult(move, [...x.top, { move, expected: outside(move, x.top, two)! }])!;
};
const five = (x: BothWays, move: string): Deep => deepResult(move, x.groups)!;

// ---- Each answer ----
const people = real.map((r) => [both.get(r.fen)!, r.played] as const);
const engine = real.map((r) => [both.get(r.fen)!, r.other[0]!] as const);
const ASK: [string, (d: Deep) => boolean][] = [["the best", (d) => d.rank === 1], ["in the first 3", (d) => d.rank <= 3], ["near the best", (d) => nearBest(d)]];
console.log(`${real.length} counted moves of ${new Set(real.map((r) => r.p)).size} real people, rated ${Math.min(...real.map((r) => r.elo))} to ${Math.max(...real.map((r) => r.elo))}`);
console.log("whose move | the question | yes by groups, by one | only groups / only one");
for (const [who, picks] of [["people", people], ["another engine's first", engine]] as const)
  for (const [q, is] of ASK) {
    const a = picks.map(([x, m]) => is(five(x, m)));
    const b = picks.map(([x, m]) => is(one(x, m)));
    const n = (f: (i: number) => boolean) => a.filter((_, i) => f(i)).length;
    console.log(`${who} | ${q} | ${n((i) => a[i]!)}, ${n((i) => b[i]!)} of ${a.length} | ${n((i) => a[i]! && !b[i]!)} / ${n((i) => !a[i]! && b[i]!)}`);
  }
const inBest = (top: Scores, m: string) => top.some((t) => t.move === m);
const judged = [...people, ...engine].filter(([x, m]) => x.referee && inBest(x.referee, m) && x.again);
console.log(`\nagainst a 5M-node search, and the groups split another way (${judged.length} picks in its best 8)\nthe question | groups differ from it | one differs from it | the groups differ from themselves, split another way`);
for (const [q, is] of ASK) {
  const d = (f: (x: BothWays, m: string) => Deep, g: (x: BothWays, m: string) => Deep) => `${((100 * judged.filter(([x, m]) => is(f(x, m)) !== is(g(x, m))).length) / judged.length).toFixed(1)}%`;
  const ref = (x: BothWays, m: string) => deepResult(m, x.referee!)!;
  console.log(`${q} | ${d(five, ref)} | ${d(one, ref)} | ${d(five, (x, m) => deepResult(m, x.again!)!)}`);
}

// ---- Matches and records ----
// (Each person's own counted moves as one match: how far its evidence moves, and the spread over people.)
const byPerson = [...new Set(real.map((r) => r.p))].map((p) => real.filter((r) => r.p === p)).filter((g) => g.length >= 8);
const asMatch = (g: RealPick[], pick: (r: RealPick) => string, how: typeof five) =>
  matchSignals(g.map((r): FairMove => ({ ply: r.ply, fen: r.fen, move: pick(r), best: r.best, loss: pick(r) === r.played ? r.loss : r.otherLoss[0]!, bestExp: r.bestExp, near: r.near, gap: r.gap, crowd: 0, crowdFound: 0, thinkMs: 5000, away: 0, legal: r.legal, deep: how(both.get(r.fen)!, pick(r)) })), g[0]!.elo);
for (const [who, pick] of [["people", (r: RealPick) => r.played], ["another engine's first", (r: RealPick) => r.other[0]!]] as const) {
  const d = byPerson.map((g) => [asMatch(g, pick, five), asMatch(g, pick, one)] as const);
  const moved = d.map(([x, y]) => y.evidence - x.evidence);
  const mean = (xs: number[]) => xs.reduce((t, x) => t + x, 0) / xs.length;
  const se = Math.sqrt(mean(moved.map((x) => (x - mean(moved)) ** 2)) / moved.length);
  console.log(`${who}, one match each (${d.length}): evidence by groups ${mean(d.map(([x]) => x.evidence)).toFixed(2)}, by one ${mean(d.map(([, y]) => y.evidence)).toFixed(2)}, moved ${mean(moved).toFixed(2)} (95%: ${(mean(moved) - 2 * se).toFixed(2)} to ${(mean(moved) + 2 * se).toFixed(2)}); scores of 4 or more: ${d.filter(([x]) => x.score >= 4).length}, ${d.filter(([, y]) => y.score >= 4).length}`);
}
const rng = mulberry32(5);
const KINDS: [string, (r: RealPick) => string][] = [
  ["the people themselves", (r) => r.played],
  ["another engine's first, every move", (r) => r.other[0]!],
  ["its first 3, drawn 50/30/20", (r) => { const x = rng(); return r.other[x < 0.5 ? 0 : x < 0.8 ? 1 : 2] ?? r.other[0]!; }],
  ["its first on 3 moves in 10", (r) => (rng() < 0.3 ? r.other[0]! : r.played)],
  ["its first when their own gives 5 points away", (r) => (r.loss >= 5 ? r.other[0]! : r.played)],
  ["its 2nd or 3rd, every move", (r) => r.other[rng() < 0.5 ? 1 : 2] ?? r.other[0]!],
];
const RECORDS = 400;
const GAMES = 5;
const games = [...new Set(real.map((r) => r.p))].map((p) => real.filter((r) => r.p === p)).filter((g) => g.length >= 8).sort((a, b) => a[0]!.elo - b[0]!.elo);
console.log(`\n${games.length} games of 8 counted moves or more; records: ${RECORDS} a kind, each ${GAMES} games of people of about one strength`);
console.log("kind | a match's score moved: middle, 99th, most | its evidence: mean, 99th | records at review or more: groups, one (only groups / only one) | at the ban bar: groups, one (only groups / only one)");
const q = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))]!;
const rank = { none: 0, watch: 1, review: 2, ban: 3 } as const;
for (const [name, pick] of KINDS) {
  const ds: number[] = [];
  const de: number[] = [];
  const levels: [number, number][] = [];
  for (let i = 0; i < RECORDS; i++) {
    const at = Math.floor(rng() * games.length);
    const sums = [five, one].map(() => [] as (ReturnType<typeof matchSignals> & { at: number })[]);
    for (let k = 0; k < GAMES; k++) {
      const g = games[Math.max(0, Math.min(games.length - 1, at + Math.floor(rng() * 9) - 4))]!;
      const moves = g.map((r): FairMove => {
        const move = pick(r);
        const loss = move === r.played ? r.loss : r.otherLoss[r.other.indexOf(move)]!;
        return { ply: r.ply, fen: r.fen, move, best: r.best, loss, bestExp: r.bestExp, near: r.near, gap: r.gap, crowd: 0, crowdFound: 0, thinkMs: 3000 + 9000 * rng(), away: 0, legal: r.legal };
      });
      [five, one].forEach((how, w) => sums[w]!.push({ ...matchSignals(moves.map((m) => ({ ...m, deep: how(both.get(m.fen)!, m.move) })), referenceStrength(sums[w]!.map((s) => s.perf), g[0]!.elo)), at: (k + 1) * 3_600_000 }));
      ds.push(Math.abs(sums[0]![k]!.score - sums[1]![k]!.score));
      de.push(sums[1]![k]!.evidence - sums[0]![k]!.evidence);
    }
    levels.push(sums.map((s) => rank[playerLevel(s, GAMES * 3_600_000 + 1, FAIRPLAY.levels).level]) as [number, number]);
  }
  const over = (l: number) => `${levels.filter(([a]) => a >= l).length}, ${levels.filter(([, b]) => b >= l).length} (${levels.filter(([a, b]) => a >= l && b < l).length} / ${levels.filter(([a, b]) => a < l && b >= l).length})`;
  console.log(`${name} | ${q(ds, 0.5).toFixed(2)}, ${q(ds, 0.99).toFixed(2)}, ${Math.max(...ds).toFixed(2)} | ${(de.reduce((t, x) => t + x, 0) / de.length).toFixed(2)}, ${q(de.map(Math.abs), 0.99).toFixed(2)} | ${over(2)} | ${over(3)}`);
}
