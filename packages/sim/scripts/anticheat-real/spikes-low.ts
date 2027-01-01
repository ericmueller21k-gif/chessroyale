/**
 * Spikes, step 2a: light use (an engine on 3 moves in 10) added up over games, and the honest people it reads too low: improvers, players of
 * one speed, new and strong ones. Is there a rule under which no group passes about 10 in 1,000? Used people only. Measuring only.
 *   FILES=… KEY=… npx tsx packages/sim/scripts/anticheat-real/spikes-low.ts       (DRAWS: careers an honest person)
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelMoveOdds, type DuelMove } from "@chessroyale/anticheat";
import { rndOf } from "./release-options.ts";
import { ENGINES, people, type Person, type Spot } from "./spikes-people.ts";
import { barAt, mean, pc, run, steadied } from "./spikes-sums.ts";

const CUT = FAIRPLAY.duel.odds.late.after;
const [TRIES, CAREER, AT] = [12, 100, [10, 20, 40]];
const DRAWS = Number(process.env.DRAWS ?? 40);
const rnd = rndOf(31);
const one = <T>(v: readonly T[]): T => v[Math.floor(rnd() * v.length)]!;
/** A move's odds on 3 moves in 10, for a person of their level and for one about 400 stronger (the same where Maia wasn't asked). */
const light = (x: number) => Math.log(0.7 + 0.3 * Math.exp(x));
function both(x: Spot, m: DuelMove): [number, number] {
  const own = duelMoveOdds(m, m.humanPlayed) ?? 0;
  return [light(own), light(x.up ? (duelMoveOdds(m, x.up(m.move)) ?? 0) : own)];
}
const sum = (v: readonly [number, number][]): [number, number] => [v.reduce((t, x) => t + x[0], 0), v.reduce((t, x) => t + x[1], 0)];

const all = people().map((p) => ({ ...p, games: p.games.filter((g) => g.spots.length) })).filter((p) => p.games.length >= 6);
const stronger = all.map((p) => p.set === "300" || p.set === "246");
/** person, level read at, game */
const own = all.map((p) => { const v = p.games.map((g) => sum(g.spots.slice(CUT).map((x) => both(x, x.own)))); return [v.map((x) => x[0]), v.map((x) => x[1])]; });
const users = all.flatMap((p) => { const games = p.games.filter((g) => g.spots.every((x) => x.best)); return games.length >= 10 ? [{ p, games }] : []; });
const light10 = ENGINES.map((e) => users.map(({ games }) => { const v = games.flatMap((g) => Array.from({ length: TRIES }, () => sum(g.spots.slice(CUT).map((x) => both(x, rnd() < 0.3 ? x.best![e] : x.own))))); return [v.map((x) => x[0]), v.map((x) => x[1])]; }));
const picks = (n: number, length: number, times: number) => Array.from({ length: times }, () => Uint16Array.from({ length }, () => Math.floor(rnd() * n)));
const [hp, cp] = [all.map((p) => picks(p.games.length, CAREER, DRAWS)), users.map((u) => picks(u.games.length * TRIES, 40, 20))];

/** The level read at, and on whom (only the 300 and the 246 have the higher one). */
const RULES: [string, number, boolean][] = [["Read at their level, everybody", 0, false], ["Read at their level, the 300 and the 246 alone", 0, true], ["Read at 400 above their level, the 300 and the 246", 1, true]];
const sides = (p: Person): string[] => [...new Set(p.kinds.map((k) => (k === "random" || k === "no tag" ? "no group" : k)))];
const coverage = mean(all.flatMap((p, i) => (stronger[i] ? p.games.flatMap((g) => g.spots.slice(CUT).map((x) => +!!x.up)) : [])));
console.log(`${all.length} honest people, ${DRAWS} careers of ${CAREER} games each; ${users.length} light users (3 moves in 10, each with both engines). Only moves past each game's first ${CUT}.`);
console.log(`A chance for a person 400 stronger is on file for ${pc(coverage)} of the 300's and the 246's moves there (the counted ones), and for nobody else's.\n`);
for (const [name, s, some] of RULES) {
  const people0 = some ? stronger : all.map(() => true);
  const idx = all.flatMap((_, i) => (people0[i] ? [i] : []));
  const h = steadied(idx.map((i) => [own[i]![s]!]), 1).games;
  const tops = idx.map((i, j) => hp[i]!.map((x) => run(h[j]!, x).top));
  const groups = new Map<string, number[]>();
  idx.forEach((i, j) => { for (const k of sides(all[i]!)) (groups.get(k) ?? groups.set(k, []).get(k)!).push(j); });
  const rate = (js: readonly number[], bar: number) => 1000 * mean(js.flatMap((j) => tops[j]!.map((x) => +(x >= bar))));
  const named = [...groups].filter(([k, js]) => k !== "no group" && js.length >= 8).sort((a, b) => b[1].length - a[1].length);
  const flat = tops.flat();
  const least = (most: number) => { let bar = barAt(flat, 0.004); while (named.some(([, js]) => rate(js, bar) > most)) bar += 0.1; return bar; };
  const bars: [string, number][] = [["4 in 1,000 of everybody", barAt(flat, 0.004)], ["2 in 1,000 of everybody", barAt(flat, 0.002)], ["no group over 10 in 1,000", least(10)], ["no group over 5 in 1,000", least(5)]];
  const c = light10.map((v) => steadied(v.map((x) => [x[s]!]), TRIES).games);
  const hits = (bar: number, j: number) => c.flatMap((v) => cp[j]!.map((x) => run(v[j]!, x, bar).first));
  console.log(`\n**${name}** (${idx.length} people)\n| Bar | | Honest per 1,000 over ${CAREER} games | ${named.map(([k, js]) => `${k} (${js.length})`).join(" | ")} | Light users found within ${AT.join(" / ")} (within 20, range) |\n|---|---|---|${named.map(() => "---|").join("")}---|`);
  for (const [what, bar] of bars) {
    const f = users.map((_, j) => hits(bar, j));
    const share = (n: number, v = f) => mean(v.flat().map((x) => +(x <= n)));
    const again = Array.from({ length: 300 }, () => share(20, f.map(() => one(f)))).sort((a, b) => a - b);
    const cell = (js: readonly number[]) => { const over = js.map((j) => mean(tops[j]!.map((x) => +(x >= bar)))); const v = Array.from({ length: 300 }, () => 1000 * mean(over.map(() => one(over)))).sort((a, b) => a - b); return `${(1000 * mean(over)).toFixed(1)} (to ${v[292]!.toFixed(0)}; ${over.filter((x) => x >= 0.05).length} people)`; };
    console.log(`| ${what} | ${bar.toFixed(1)} | ${rate(idx.map((_, j) => j), bar).toFixed(1)} | ${named.map(([, js]) => cell(js)).join(" | ")} | ${AT.map((n) => pc(share(n))).join(" / ")} (${pc(again[7]!)} to ${pc(again[292]!)}) |`);
  }
}
// Openings learned at home: our judge's best on a game's first readable moves, in every game, past the cut too.
{
  const h = steadied(all.map((_, i) => [own[i]![0]!]), 1);
  const rows = [1, 0.25].flatMap((often) => [8, 10, 12, 16].map((n) => {
    const tops = all.flatMap((p, i) => {
      const by = h.by[i]![0]!;
      const v = [own[i]![0]!.map((y) => y + by), p.games.map((g) => sum(g.spots.slice(CUT).map((x, k) => both(x, k < n - CUT ? x.learned : x.own)))[0] + by)];
      // (Every game twice in the list: as played, then with the opening learned.)
      return hp[i]!.slice(0, 10).map((x) => run([v.flat()], x.map((y) => (rnd() < often ? y + p.games.length : y))).top);
    });
    return `| the first ${n}, in ${often === 1 ? "every game" : "1 game of 4"} | ${[8.9, 11.1, 12, 15].map((bar) => (1000 * mean(tops.map((x) => +(x >= bar)))).toFixed(1)).join(" | ")} |`;
  }));
  console.log(`\nOpenings learned at home, per 1,000 honest people over ${CAREER} games at a bar of\n| Readable moves learned | 8.9 | 11.1 | 12 | 15 |\n|---|---|---|---|---|\n${rows.join("\n")}`);
}
console.log(`\n"(to n; k people)": the top of the 95% range with other people of the group drawn, and how many of them pass in 1 career of 20 or more.`);
