/**
 * The options for the silent pool's way out (the way out, Jan 2027), each beside today's release and never in its place: who they let out,
 * and when. Read by two-games-release.ts (real people and real engines' choices) and way-out-level.ts (the pool simulation's people, read
 * at other levels). No live rule uses them.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, duelMoveOdds, duelSkip, poolRead, poolSays, type DuelGameInput, type DuelMove, type DuelSettings } from "@chessroyale/anticheat";

export const d = FAIRPLAY.duel;
const s = FAIRPLAY.anticheat;
/** The two readings: for somebody who always plays the best move, and for somebody who mixes in the 2nd and 3rd. */
const READINGS = [d, { ...d, odds: { ...d.odds, fit: d.odds.mix.fit } }] as unknown as DuelSettings[];

/** A game by each reading: its evidence for an engine on every move, and for one on 3 moves in 10. */
type Read = { every: number; part: number };
type Played = { counted: number; readable: number; by: Read[] };
type Game = Played & { /** Without its first 8 readable moves, as the two-game rule's own check of the later moves. */ late: Played };
const read = (moves: readonly DuelMove[], from: number): Played => {
  const by = READINGS.map((r) => {
    const v = moves.flatMap((m) => duelMoveOdds(m, m.humanPlayed, r) ?? []).slice(from);
    return { n: v.length, every: v.reduce((t, x) => t + x, 0), part: v.reduce((t, x) => t + Math.log(0.7 + 0.3 * Math.exp(x)), 0) };
  });
  return { counted: moves.filter((m) => m.human && duelSkip(m) === null).length, readable: by[0]!.n, by };
};
export const game = (moves: readonly DuelMove[]): Game => ({ ...read(moves, 0), late: read(moves, d.odds.late.after) });
/** Some pool games summed up: over both readings, always the one nearer an engine's. */
type Sum = { games: number; counted: number; every: number; part: number; third: number; half: number; hottest: number };
function sumUp(gs: readonly Played[], least: number = d.odds.minMoves): Sum {
  // (Under `minMoves` readable moves the two-game rule passes a game over; its counted moves are still counted.)
  const v = gs.filter((g) => g.readable >= least);
  const most = (f: (r: Read) => number) => Math.max(...READINGS.map((_, i) => v.reduce((t, g) => t + f(g.by[i]!), 0)));
  const some = (share: number) => most((r) => Math.log(1 - share + share * Math.exp(Math.min(r.every, 300))));
  return { games: v.length, counted: gs.reduce((t, g) => t + g.counted, 0), every: most((r) => r.every), part: most((r) => r.part), third: some(1 / 3), half: some(0.5), hottest: Math.max(-Infinity, ...v.flatMap((g) => g.by.map((r) => r.every))) };
}

/** What an option reads: the newest `window` games (all of them when it has none). `today`: what today's release reads of them (anticheat poolSays, whole games). */
type View = { x: Sum; late: () => Sum; today: () => { games: number; moves: number; person: number } };
/** An option: lets out when this says so and the same games are below watch together, or when today's rule does. */
type Option = { rule: (v: View) => boolean; window?: number };
const over = (window: number, o: Option): Option => ({ ...o, window });
const bar = (least: number): Option => ({ rule: (v) => { const t = v.today(); return t.games >= s.release.games && t.moves >= s.release.moves && t.person >= least; } });
const sum = (far: number, games: number, counted: number, hottest = Infinity): Option => ({ rule: ({ x }) => x.games >= games && x.counted >= counted && x.every <= -far && x.hottest <= hottest });
/** A person likelier by `least` than each of three engine users, as today's rule: on every move, on 3 in 10, and on every move of a third (or half) of the games. */
const three = (least: number, games: number, counted: number, some: "third" | "half", hottest = Infinity, late = -Infinity, part = least): Option => ({
  rule: (v) => v.x.games >= games && v.x.counted >= counted && Math.max(v.x.every, v.x[some]) <= -least && v.x.part <= -part && v.x.hottest <= hottest && (late === -Infinity || Math.max(v.late().every, v.late().part) <= -late),
});
const ALL: [string, Option][] = [
  ["today's rule", { rule: () => false }],
  ["a: today's rule at 4 to 1", bar(1.4)],
  ["a: today's rule at 2 to 1", bar(0.7)],
  ["a: today's rule, or its newest 8 games alone", over(8, bar(2))],
  ["a: today's rule, or its newest 12 games alone", over(12, bar(2))],
  ["b1: sum -10, 4 games, 15 counted", sum(10, 4, 15)],
  ["b1: sum -20, 4 games, 15 counted", sum(20, 4, 15)],
  ["b1: sum -30, 5 games, 30 counted", sum(30, 5, 30)],
  ["b2: sum -10, 4 games, 15 counted, no game over -1", sum(10, 4, 15, -1)],
  ["b2: sum -20, 5 games, 20 counted, no game over -1", sum(20, 5, 20, -1)],
  ["b2: sum -20, 5 games, 20 counted, no game over -2", sum(20, 5, 20, -2)],
  ["b2: the same, its newest 8 games alone", over(8, sum(20, 5, 20, -2))],
  ["b3: 7 to 1 over three users, 4 games, 15 counted", three(2, 4, 15, "third")],
  ["b3: the same, its newest 8 games alone", over(8, three(2, 4, 15, "third"))],
  ["b3: the same, its newest 12 games alone", over(12, three(2, 4, 15, "third"))],
  ["b3: 4 to 1 over three users, 4 games, 15 counted", three(1.4, 4, 15, "third")],
  ["b3: 7 to 1, a cheater in half the games, 3 games, 15 counted", three(2, 3, 15, "half")],
  ["b4: 7 to 1 over three users, no game over -1", three(2, 4, 15, "third", -1)],
  ["b5: 7 to 1 over three users, 4 to 1 past each game's first 8", three(2, 4, 15, "third", Infinity, 1.4)],
  ["b6: b4 and b5 together", three(2, 4, 15, "third", -1, 1.4)],
  ["b7: b4 at 20 to 1 against 3 moves in 10", three(2, 4, 15, "third", -1, -Infinity, 3)],
  ["b8: b4 at 50 to 1 against 3 moves in 10", three(2, 4, 15, "third", -1, -Infinity, 3.9)],
];
/** (RULES="b4;b7": those alone, by the start of their names, beside today's.) */
export const OPTIONS = ALL.filter(([name], i) => i === 0 || !process.env.RULES || process.env.RULES.split(";").some((r) => name.startsWith(r)));

/** A pool game as it's read: the devices' (or our program's) numbers, and the deep check's. */
export type PoolGame = { moves: DuelMove[]; deep: DuelMove[] };
/** When each option lets a stay out (a game number, Infinity never), and whether the lock came first. Once locked, nobody gets out. */
export function stay(drawn: readonly PoolGame[], rating = 1500, level: number | readonly number[] = 1620): { out: number[]; locked: boolean } {
  const out = OPTIONS.map(() => Infinity);
  const inputs: DuelGameInput[] = [];
  const games: Game[] = [];
  for (let n = 1; n <= drawn.length; n++) {
    const { moves, deep } = drawn[n - 1]!;
    const at = n * 3_600_000;
    inputs.unshift({ id: String(n), at, moves, deep, source: "devices", score: 0.5, rating, opp: rating, rd: 60, level: typeof level === "number" ? level : level[n - 1]!, above: false });
    games.push(game(moves));
    const pool = { again: false, locked: false, mode: "1v1" as const };
    const today = poolRead(inputs, rating, at + 1, pool, 0, s, d);
    if (today.action === "lock") return { out, locked: true };
    // (Each option's newest games once: the view of them, and whether they're below watch together.)
    const views = new Map<number, { view: View; clean: () => boolean }>();
    const seen = (window: number) => {
      const had = views.get(window);
      if (had) return had;
      const [gs, ins] = [games.slice(-window), inputs.slice(0, window)];
      let below: boolean | null = null;
      const made = {
        view: { x: sumUp(gs), late: () => sumUp(gs.map((g) => g.late), 1), today: () => (ins.length === inputs.length ? today.release!.all : poolSays(ins, 0, s, d)) },
        clean: () => (below ??= duelLevel(ins, rating, at + 1, { ...d, windowGames: ins.length, windowDays: Infinity } as DuelSettings).level === "none"),
      };
      views.set(window, made);
      return made;
    };
    OPTIONS.forEach(([, o], i) => {
      if (out[i]! < Infinity) return;
      const { view, clean } = seen(Math.min(n, o.window ?? n));
      if (today.action === "release" || (o.rule(view) && clean())) out[i] = n;
    });
    if (out.every((t) => t < Infinity)) break;
  }
  return { out, locked: false };
}
/** Ordinary ranked games after a release, read from nothing as the live check reads them: the game that puts them in the pool again (Infinity: none of these). Even results, so no lift of the bars. */
export function backIn(drawn: readonly PoolGame[], rating = 1500, level = 1620): number {
  const inputs: DuelGameInput[] = [];
  for (let n = 1; n <= drawn.length; n++) {
    const at = n * 3_600_000;
    inputs.unshift({ id: String(n), at, ...drawn[n - 1]!, source: "devices", score: 0.5, rating, opp: rating, rd: 60, level, above: false });
    if (duelLevel(inputs, rating, at + 1, d).level === "review") return n;
  }
  return Infinity;
}
/** What came of a release: of those let out within 20 pool games, back in within 10 and 20 ordinary games; and of everybody pooled, out then and still out 20 games on. */
export function afterTable(title: string, groups: [string, { out: number[]; locked: boolean; back: number }[]][]): void {
  table(title, groups, [5, 10, 20]);
  console.log(`\n${title}: of those let out within 20 pool games, pooled again within 10 / 20 ordinary games; and of all of them, out within 20 and still out 20 ordinary games later\n| Rule | ${groups.map((g) => g[0]).join(" | ")} |\n|---|${groups.map(() => "---|").join("")}`);
  OPTIONS.forEach(([name], i) => console.log(`| ${name} | ${groups.map(([, v]) => { const freed = v.filter((x) => x.out[i]! <= 20); return `${freed.length ? [10, 20].map((n) => pc(freed.filter((x) => x.back <= n).length, freed.length)).join(" / ") : "nobody out"}; ${pc(freed.filter((x) => x.back > 20).length, v.length)}`; }).join(" | ")} |`));
  console.log(`| (anybody, from their first ordinary game) | ${groups.map(([, v]) => [10, 20].map((n) => pc(v.filter((x) => x.back <= n).length, v.length)).join(" / ")).join(" | ")} |`);
}
const pc = (n: number, of: number) => { const v = (100 * n) / Math.max(1, of); return `${v.toFixed(v && v < 10 ? 1 : 0)}%`; };
/** A table: an option a row, a column a group of stays, each "out within" these numbers of games. */
export function table(title: string, groups: [string, ReturnType<typeof stay>[]][], within: readonly number[]): void {
  console.log(`\n${title}: let out within ${within.join(" / ")} pool games\n| Rule | ${groups.map((g) => g[0]).join(" | ")} |\n|---|${groups.map(() => "---|").join("")}`);
  OPTIONS.forEach(([name], i) => console.log(`| ${name} | ${groups.map(([, v]) => within.map((n) => pc(v.filter((x) => x.out[i]! <= n).length, v.length)).join(" / ")).join(" | ")} |`));
  console.log(`| (locked, by any rule) | ${groups.map(([, v]) => pc(v.filter((x) => x.locked).length, v.length)).join(" | ")} |`);
}
