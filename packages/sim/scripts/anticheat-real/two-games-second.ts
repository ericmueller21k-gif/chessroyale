/**
 * Could a second reading of the same moves, fitted on people who mix in second and third choices, catch more of them? The two-game rule's own
 * code with another `fit` and its own bars, beside the rule as it ships. Fitted on half of J5's people, read on the other half, both ways
 * round. Its bars come from every honest person here (1 run in PER passes, each length), so nothing here has met unseen honest people.
 *   DATA=… EDGE=<J4's even half> ASKED=… ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/two-games-second.ts
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelGameOdds, duelOdds, type DuelMove, type DuelSettings } from "@chessroyale/anticheat";
import { HABITS, whole, type Person } from "./two-games-mixed.ts";
import { pc } from "./two-games-read.ts";
import { ALONE, hardAt, input, july, tail, users, type Side } from "./two-games-raw.ts";

const D = ALONE;
const o = D.odds;
export const ENGINES = ["Stockfish 19, full network", "Stockfish 16, phone"];
const PER = (process.env.PER ?? "50000,200000").split(",").map(Number);
const DRAWS = 40;
/** Bars to try as they are, too: the rule's own by default. */
const SAME = (process.env.BARS?.split(",").map(Number) ?? o.bars) as number[];
export const gamesOf = (p: Person, engine: string, habit: string) => [0, 1, 2, 3, 4, 5].map((n) => p.games.get(n)!.flatMap((x) => x.play(HABITS[habit]!(x.choices[engine]!)) ?? []));
export const live = (moves: DuelMove[], n: number) => ({ ...input({ who: "", n, kind: "", moves } satisfies Side), score: 1, rating: 1500, opp: 1500, rd: 60, level: 1620 });

/** The share of moves standing at each place among the judge's, in the rule's own eight rows (a tie shares its places). */
export function fitOn(people: readonly Person[], habits: readonly string[]): number[][] {
  const n = Array.from({ length: 8 }, () => [1, 1, 1, 1, 1]);
  const per = [1, 1, 1, 2, 4];
  for (const p of people) for (const e of ENGINES) for (const h of habits) for (let k = 0; k < 4; k++) for (const m of gamesOf(p, e, h).flat()) {
    if (m.place === undefined || m.ties === undefined || m.legal <= 1 || m.bestExp <= FAIRPLAY.signals.decided) continue;
    const won = m.bestExp >= 1 - FAIRPLAY.signals.decided;
    const r = n[(won ? 4 : 0) + o.leads.filter((x) => (m.gap ?? 99) >= x).length]!;
    const [from, ties] = won ? [m.place, 1] : [m.rank - 1, Math.max(1, Math.min(12, m.ties))];
    for (let i = 0; i < ties; i++) r[o.places.filter((x) => from + i >= x).length]! += 1 / ties;
  }
  return n.map((r) => { const t = r.reduce((a, b) => a + b, 0); return r.map((x, i) => Math.round((1e4 * x) / t / per[i]!) / 1e4); });
}
if (process.argv[1]?.endsWith("two-games-second.ts")) {
  const honest = [...hardAt(false), ...july(), ...users.get("as they played")!];
  /** Honest runs' sums by length, a run whose later moves don't agree left that much further down, as two-games-raw.ts `runs`. */
  function honestBars(d: DuelSettings): { at: (per: number) => number[]; top: number[] } {
    const by = new Map<string, Side[]>();
    for (const g of honest) (by.get(g.who) ?? by.set(g.who, []).get(g.who)!).push(g);
    const v: number[][] = [[], [], [], [], []];
    for (const x of by.values()) {
      const read = x.sort((a, b) => a.n - b.n).flatMap((g) => duelGameOdds(input(g), d) ?? []);
      read.forEach((_, i) => { for (let n = 2; n <= 6 && i + n <= read.length; n++) v[n - 2]!.push(read.slice(i, i + n).reduce((t, y) => t + y.evidence, 0)); });
    }
    const t = v.map((x) => tail(x));
    return { at: (per) => t.map((x) => Math.round(10 * x.at(per)) / 10), top: t.map((x) => x.top[0]!) };
  }
  const READS: [string, string[]][] = [["a mixer's (any of the top 3, and best half the time)", ["any of the top 3", "best half the time, else 2nd or 3rd"]], ["an avoider's (2nd or 3rd only)", ["only the 2nd or 3rd"]]];
  console.log(`${new Set(honest.map((g) => g.who)).size} honest people, ${honest.length} games; ${whole.length} people with engines' choices, each read by a fit of the other half\n`);
  const halves = [whole.filter((_, i) => i % 2 === 0), whole.filter((_, i) => i % 2 === 1)];
  const own = honestBars(D);
  console.log(`The rule's own fit: bars ${o.bars.join(", ")}; 1 in ${PER.join(" / ")}: ${PER.map((p) => own.at(p).join(", ")).join(" / ")}`);
  const sets = halves.map((_, i) => READS.map(([name, habits]) => {
    const d = { ...D, odds: { ...o, fit: fitOn(halves[1 - i]!, habits) } } as unknown as DuelSettings;
    const b = honestBars(d);
    console.log(`${name}, half ${i + 1}: honest highest ${b.top.map((x) => x.toFixed(1)).join(", ")}; 1 in ${PER.join(" / ")}: ${PER.map((p) => b.at(p).join(", ")).join(" / ")}; fit, clear best and won: ${(d.odds.fit as number[][]).filter((_, k) => k === 0 || k === 4).map((r) => r.join(" ")).join(" | ")}`);
    return [SAME, ...PER.map((p) => b.at(p))].map((bars) => ({ ...d, odds: { ...d.odds, bars } }) as unknown as DuelSettings);
  }));
  console.log(`\n| Engine | They play | The rule alone: by 2 / 4 / 6 | ${READS.flatMap(([n]) => [`With ${n}, bars ${SAME.join(", ")}`, ...PER.map((p) => `1 in ${p}`)]).join(" | ")} |\n|---|---|---|${READS.flatMap(() => [0, ...PER].map(() => "---|")).join("")}`);
  for (const e of ENGINES) for (const h of Object.keys(HABITS)) {
    const got: number[][] = Array.from({ length: 1 + READS.length * (1 + PER.length) }, () => []);
    halves.forEach((ps, i) => { for (const p of ps) for (let k = 0; k < (h.startsWith("always") ? 1 : DRAWS); k++) {
      const g = gamesOf(p, e, h).map(live);
      const at = (d: DuelSettings) => [2, 3, 4, 5, 6].find((n) => duelOdds(g.slice(0, n).reverse(), [], d).cross) ?? 99;
      const base = at(D);
      got[0]!.push(base);
      sets[i]!.flat().forEach((d, j) => got[j + 1]!.push(Math.min(base, at(d))));
    } });
    console.log(`| ${e} | ${h} | ${got.map((v) => [2, 4, 6].map((n) => pc(v.filter((x) => x <= n).length, v.length)).join(" / ")).join(" | ")} |`);
  }
  for (const [name, habits] of READS) console.log(`\n${name}, fitted on everybody:\n${JSON.stringify(fitOn(whole, habits))}`);
}
