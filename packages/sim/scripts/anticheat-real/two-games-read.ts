/**
 * The two-game rule's tables (two-games.ts): how often the trigger fires in game 1, and who is over the bar after game 2, for every engine
 * and for honest people. The bar is the highest honest pair of games in a row on the setting half; the other half counts them.
 *   DATA=<J5's files> EDGE=<J4's even half> ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/two-games-read.ts
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { CACHE } from "./common.ts";
import { load } from "./choice-read.ts";
import { duelSkip } from "@chessroyale/anticheat";
import { duelMove } from "./analyze.ts";
import { edgeGames, engineGames, fires, fitOf, later, like, odds, prepared, read, type Fit, type Game, type Honest, type Move, type Rule, type Why } from "./two-games.ts";

type WonLine = { id: string; plies: { ply: number; why: Why; played: string; scores: [string, number, number | null, number | null][]; maia: [string, number][] }[] };
/** The July sample's honest people: their games whose won and lost positions were read (first-won.ts). */
export function julyGames(): Honest[] {
  const won = new Map(readdirSync(CACHE).filter((f) => /^first-won-\d+\.jsonl$/.test(f)).flatMap((f) => readFileSync(CACHE + f, "utf8").split("\n").filter(Boolean)).map((l) => JSON.parse(l) as WonLine).map((x) => [x.id, x.plies]));
  return load().filter((p) => p.group === "clean").flatMap((p, pi) => p.games.flatMap((g, n): Honest[] => {
    const w = won.get(`${p.key}:${g.side.g}`);
    if (!w || g.side.above) return [];
    const held = w.filter((x) => x.why !== "lost");
    const own: Move[] = held.map((x) => read(x.ply, x.why, x.scores, x.maia, x.played));
    const best: Move[] = held.map((x) => read(x.ply, x.why, x.scores, x.maia, null));
    for (const j of g.judged) {
      const real = duelMove(g.side, j);
      const skip = real ? duelSkip(real) : "decided";
      if (!real || !j.scores || !j.maia || (skip !== null && skip !== "only" && skip !== "recapture")) continue;
      own.push(read(j.ply, skip ?? "counted", j.scores, j.maia, g.side.moves[j.ply]!));
      best.push(read(j.ply, skip ?? "counted", j.scores, j.maia, null));
    }
    own.sort((a, b) => a.ply - b.ply);
    best.sort((a, b) => a.ply - b.ply);
    return [{ who: `july:${pi}`, p: pi, n, level: g.side.level, rating: g.side.rating, by: { own, best }, full: true, kind: p.set === "N" ? "new" : "ordinary" }];
  }));
}
/** Pairs of games in a row, each person's. */
export function pairs<T extends Game>(games: readonly T[]): [T, T][] {
  const by = new Map<string, T[]>();
  for (const g of games) (by.get(g.who) ?? by.set(g.who, []).get(g.who)!).push(g);
  return [...by.values()].flatMap((v) => v.sort((a, b) => a.n - b.n).flatMap((g, i): [T, T][] => (i && v[i - 1]!.n === g.n - 1 ? [[v[i - 1]!, g]] : [])));
}
export const pc = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(a && a / b < 0.1 ? 1 : 0)}%` : "–");
export const sum = (ms: readonly Move[], f: Fit) => ms.reduce((t, m) => t + odds(m, f), 0);

if (process.argv[1]?.endsWith("two-games-read.ts")) {
  const j5 = engineGames(process.env.DATA!);
  const j4 = process.env.EDGE && existsSync(process.env.EDGE) ? edgeGames(process.env.EDGE) : [];
  const july = julyGames();
  const ready = j5.filter((g) => g.n < 2 && (g.full || process.env.PARTIAL));
  const ENGINES = Object.keys(ready[0]?.by ?? {}).filter((k) => k !== "own" && k !== "Stockfish 16, deep");
  const honest: Honest[] = [...j4.filter((g) => g.full || process.env.PARTIAL), ...july, ...ready.map((g) => ({ ...g, by: { own: g.by.own!, best: g.by["our judge"]! }, kind: "September" }))];
  const hp = pairs(honest);
  const people = new Set(honest.map((g) => g.who));
  const users = pairs(ready);
  console.log(`honest: ${people.size} people, ${honest.length} games, ${hp.length} pairs; engine users: ${users.length} people, two games each`);
  const fits: Fit[] = [0, 1].map((h) => fitOf(ready.filter((g) => g.p % 2 !== h), ENGINES));
  const fitFor = (g: Game) => fits[g.who.startsWith("j5") ? g.p % 2 : 0]!;
  const setting = (g: Game) => g.p % 4 < 2;
  const RULES: Rule[] = [8, 10, 12].flatMap((run) => [0.8, 0.9].flatMap((q) => [1, 3].map((top) => ({ run, of: Math.ceil(run * q - 1e-9), top, least: 20 }))));
  console.log(`\n| Trigger | ${ENGINES.join(" | ")} | Honest games it fires in |\n|---|${ENGINES.map(() => "---|").join("")}---|`);
  for (const r of RULES) {
    const first = users.map((u) => u[0]);
    console.log(`| ${r.of} of ${r.run}, ${r.top === 1 ? "first choice" : "top 3"} | ${ENGINES.map((e) => pc(first.filter((g) => fires(g.by[e] ?? [], r)).length, first.length)).join(" | ")} | ${pc(honest.filter((g) => fires(g.by.own!, r)).length, honest.length)} |`);
  }
  const METRICS: [string, (ms: Move[], g: Game) => number][] = [
    ["first choices", (ms) => ms.filter((m) => m.rank === 0).length / ms.length],
    ["top 3", (ms) => ms.filter((m) => like(m, 3)).length / ms.length],
    ["odds", (ms, g) => sum(ms, fitFor(g))],
  ];
  const TRIG: (Rule | null)[] = [null, ...RULES.filter((r) => r.top === 3)];
  for (const [name, f] of METRICS) {
    console.log(`\n${name} over two games\n| Trigger | Bar (highest honest, setting half) | Honest over it, other half | ${ENGINES.join(" | ")} |\n|---|---|---|${ENGINES.map(() => "---|").join("")}`);
    for (const r of TRIG) {
      const val = (a: Move[], b: Move[], g: Game) => {
        const ms = r ? later(a, b, r) : [...a, ...b];
        return !ms || (name !== "odds" && ms.length < 20) ? -Infinity : f(ms, g);
      };
      const h = hp.map(([a, b]) => ({ g: a, v: val(a.by.own!, b.by.own!, a) }));
      const bar = Math.max(...h.filter((x) => setting(x.g)).map((x) => x.v));
      const rest = h.filter((x) => !setting(x.g));
      const top = h.map((x) => x.v).sort((a, b) => b - a).slice(0, 4);
      const bar2 = top[0]!;
      console.log(`| ${r ? `${r.of} of ${r.run}, top ${r.top}` : "none"} | ${bar.toFixed(2)} (all: ${top.map((x) => x.toFixed(2)).join(", ")}) | ${new Set(rest.filter((x) => x.v > bar).map((x) => x.g.who)).size} of ${new Set(rest.map((x) => x.g.who)).size} | ${ENGINES.map((e) => pc(users.filter(([a, b]) => val(a.by[e] ?? [], b.by[e] ?? [], a) > bar2).length, users.length)).join(" | ")} |`);
    }
  }
  // The odds with no trigger: the bar by the honest tail's fit past its 99th percentile, and the moves past each game's first `cut` saying so too.
  const all = (a: readonly Move[], b: readonly Move[], g: Game) => sum([...a, ...b], fitFor(g));
  const past = (a: readonly Move[], b: readonly Move[], g: Game, cut: number) => (a.length > cut || b.length > cut ? sum([...a.slice(cut), ...b.slice(cut)], fitFor(g)) : -Infinity);
  const v = hp.map(([a, b]) => all(a.by.own!, b.by.own!, a)).sort((a, b) => b - a);
  const k = Math.round(v.length / 100);
  const q = v[k]!;
  const beta = v.slice(0, k).reduce((t, x) => t + x - q, 0) / k;
  console.log(`\nodds over two games, no trigger: honest pairs' highest ${v.slice(0, 6).map((x) => x.toFixed(1)).join(", ")}; 1 in 100 over ${q.toFixed(1)}, the tail's scale ${beta.toFixed(2)}\n| Bar, all moves | Honest pairs past it, per 100,000 (fitted) | Later moves | Honest people past both | Pairs with 4 / 8 / 12 learned moves in both games | ${ENGINES.join(" | ")} |\n|---|---|---|---|---|${ENGINES.map(() => "---|").join("")}`);
  for (const per of [25, 10, 2])
    for (const [cut, more] of [[0, 0], [4, 2.5], [4, 4], [8, 1.5], [8, 2.5], [8, 4]] as const) {
      const bar = q + beta * Math.log(1000 / per);
      const hit = (a: readonly Move[], b: readonly Move[], g: Game) => all(a, b, g) > bar && (!cut || past(a, b, g, cut) > more);
      console.log(`| ${bar.toFixed(1)} | ${per} | ${cut ? `past the first ${cut}: ${more}` : "no second look"} | ${new Set(hp.filter(([a, b]) => hit(a.by.own!, b.by.own!, a)).map((x) => x[0].who)).size} of ${people.size} | ${[4, 8, 12].map((n) => pc(hp.filter(([a, b]) => hit(prepared(a, n), prepared(b, n), a)).length, hp.length)).join(" / ")} | ${ENGINES.map((e) => pc(users.filter(([a, b]) => hit(a.by[e] ?? [], b.by[e] ?? [], a)).length, users.length)).join(" | ")} |`);
    }
}
