/**
 * The way out of the silent pool, read with what the two-game rule reads (won positions, the exact move, both readings), beside today's
 * release and never in its place: options and their numbers only, no live rule uses them (the way out, Jan 2027).
 * Honest people are J4's and J5's on their own moves: everybody, and the likeliest to be moved by mistake by the two-game rule itself (the
 * tenth and the twentieth of them with a pair of games nearest either reading's bar, that pair left out of what they play in the pool).
 * Cheaters are two-games-mixed.ts's people with an engine's choices put in, already in the pool. Each plays 40 games drawn from their own.
 *   DATA=<J5's files> EDGE=<J4's even half> ASKED=<two-games-mixed-ask.ts's folder> npx tsx packages/sim/scripts/anticheat-real/two-games-release.ts
 * PART=honest or PART=cheats: that table alone (run both at once). DRAWS (6): stays a person. HALF=0 or HALF=1: every other person, so an
 * option picked on one half can be checked on the other. ENGINE=19 or ENGINE=16: that engine alone.
 */
import { readFileSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, duelMoveOdds, duelSkip, poolRead, type DuelGameInput, type DuelMove, type DuelSettings } from "@chessroyale/anticheat";
import { HABITS, whole as asked } from "./two-games-mixed.ts";
import { hardAt } from "./two-games-raw.ts";

const [GAMES, DRAWS] = [40, Number(process.env.DRAWS ?? 6)];
const d = FAIRPLAY.duel;
const s = FAIRPLAY.anticheat;
/** The two readings: for somebody who always plays the best move, and for somebody who mixes in the 2nd and 3rd. */
const READINGS = [d, { ...d, odds: { ...d.odds, fit: d.odds.mix.fit } }] as unknown as DuelSettings[];
let seed = 11;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const one = <T>(v: readonly T[]): T => v[Math.floor(rnd() * v.length)]!;

/** A game by each reading: its evidence for an engine on every move, and for one on 3 moves in 10. */
type Read = { every: number; part: number };
type Game = { moves: DuelMove[]; counted: number; readable: number; by: Read[] };
const game = (moves: DuelMove[]): Game => {
  const by = READINGS.map((r) => {
    const v = moves.flatMap((m) => duelMoveOdds(m, m.humanPlayed, r) ?? []);
    return { n: v.length, every: v.reduce((t, x) => t + x, 0), part: v.reduce((t, x) => t + Math.log(0.7 + 0.3 * Math.exp(x)), 0) };
  });
  return { moves, counted: moves.filter((m) => m.human && duelSkip(m) === null).length, readable: by[0]!.n, by };
};
/** The pool games so far, summed up: over both readings, always the one nearer an engine's. */
type Sum = { games: number; counted: number; every: number; part: number; third: number; half: number; hottest: number };
/** What today's release reads of them (anticheat poolSays, over whole games): a lower bar is this against it. */
type Today = { games: number; moves: number; person: number };
function sumUp(gs: readonly Game[]): Sum {
  // (Under `minMoves` readable moves the two-game rule passes a game over; its counted moves are still counted.)
  const read = gs.filter((g) => g.readable >= d.odds.minMoves);
  const most = (f: (r: Read) => number) => Math.max(...READINGS.map((_, i) => read.reduce((t, g) => t + f(g.by[i]!), 0)));
  const some = (share: number) => most((r) => Math.log(1 - share + share * Math.exp(Math.min(r.every, 300))));
  return { games: read.length, counted: gs.reduce((t, g) => t + g.counted, 0), every: most((r) => r.every), part: most((r) => r.part), third: some(1 / 3), half: some(0.5), hottest: Math.max(-Infinity, ...read.flatMap((g) => g.by.map((r) => r.every))) };
}

/** An option: lets out when this says so and the games are below watch together, or when today's rule does. */
type Option = (x: Sum, today: Today) => boolean;
const sum = (far: number, games: number, counted: number, hottest = Infinity): Option => (x) => x.games >= games && x.counted >= counted && x.every <= -far && x.hottest <= hottest;
const three = (bar: number, games: number, counted: number, some: "third" | "half", hottest = Infinity): Option => (x) => x.games >= games && x.counted >= counted && Math.max(x.every, x.part, x[some]) <= -bar && x.hottest <= hottest;
const bar = (least: number): Option => (_, t) => t.games >= s.release.games && t.moves >= s.release.moves && t.person >= least;
const OPTIONS: [string, Option][] = [
  ["today's rule", () => false],
  ["a: today's rule at 4 to 1", bar(1.4)],
  ["a: today's rule at 2 to 1", bar(0.7)],
  ["b1: sum -10, 4 games, 15 counted", sum(10, 4, 15)],
  ["b1: sum -15, 4 games, 15 counted", sum(15, 4, 15)],
  ["b1: sum -20, 4 games, 15 counted", sum(20, 4, 15)],
  ["b1: sum -30, 5 games, 30 counted", sum(30, 5, 30)],
  ["b2: sum -10, 4 games, 15 counted, no game over -1", sum(10, 4, 15, -1)],
  ["b2: sum -15, 4 games, 15 counted, no game over -1", sum(15, 4, 15, -1)],
  ["b2: sum -15, 4 games, 15 counted, no game over -2", sum(15, 4, 15, -2)],
  ["b2: sum -20, 5 games, 20 counted, no game over -1", sum(20, 5, 20, -1)],
  ["b3: 7 to 1 over all three users, 4 games, 15 counted", three(2, 4, 15, "third")],
  ["b3: 4 to 1 over all three users, 4 games, 15 counted", three(1.4, 4, 15, "third")],
  ["b3: 7 to 1, a cheater in half the games, 3 games, 15 counted", three(2, 3, 15, "half")],
  ["b4: 7 to 1 over all three users, no game over -1", three(2, 4, 15, "third", -1)],
];

/** When each option lets a stay out (a game number, Infinity never), and whether the lock came first. Once locked, nobody gets out. */
function stay(drawn: readonly DuelMove[][]): { out: number[]; locked: boolean } {
  const out = OPTIONS.map(() => Infinity);
  const inputs: DuelGameInput[] = [];
  const games: Game[] = [];
  for (let n = 1; n <= drawn.length; n++) {
    const moves = drawn[n - 1]!;
    const at = n * 3_600_000;
    inputs.unshift({ id: String(n), at, moves, deep: moves, source: "devices", score: 0.5, rating: 1500, opp: 1500, rd: 60, level: 1620, above: false });
    games.push(game(moves));
    const pool = { again: false, locked: false, mode: "1v1" as const };
    const today = poolRead(inputs, 1500, at + 1, pool, 0, s, d);
    if (today.action === "lock") return { out, locked: true };
    const x = sumUp(games);
    let below: boolean | null = null;
    const clean = () => (below ??= duelLevel(inputs, 1500, at + 1, { ...d, windowGames: n, windowDays: Infinity } as DuelSettings).level === "none");
    OPTIONS.forEach(([, rule], i) => {
      if (out[i]! < Infinity) return;
      if (today.action === "release" || (rule(x, today.release!.all) && clean())) out[i] = n;
    });
    if (out.every((t) => t < Infinity)) break;
  }
  return { out, locked: false };
}
const pc = (n: number, of: number) => { const v = (100 * n) / Math.max(1, of); return `${v.toFixed(v && v < 10 ? 1 : 0)}%`; };
const half = <T>(v: readonly T[]) => (process.env.HALF === undefined ? [...v] : v.filter((_, i) => i % 2 === Number(process.env.HALF)));
/** A table: an option a row, a column a group of stays, each "out within" these numbers of games. */
function table(title: string, groups: [string, ReturnType<typeof stay>[]][], within: readonly number[]): void {
  console.log(`\n${title}: let out within ${within.join(" / ")} pool games\n| Rule | ${groups.map((g) => g[0]).join(" | ")} |\n|---|${groups.map(() => "---|").join("")}`);
  OPTIONS.forEach(([name], i) => console.log(`| ${name} | ${groups.map(([, v]) => within.map((n) => pc(v.filter((x) => x.out[i]! <= n).length, v.length)).join(" / ")).join(" | ")} |`));
  console.log(`| (locked, by any rule) | ${groups.map(([, v]) => pc(v.filter((x) => x.locked).length, v.length)).join(" | ")} |`);
}

function honest(): void {
  type Counted = { ply: number; m?: Partial<DuelMove>; human?: [number, number, number?] };
  const j4 = new Map(readFileSync(`${process.env.EDGE}/older.jsonl`, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as { p: number; n: number; plies: Counted[] }).map((g) => [`${g.p}|${g.n}`, new Map(g.plies.map((x) => [x.ply, x]))]));
  const by = new Map<string, DuelMove[][]>();
  for (const g of hardAt(false).sort((a, b) => a.n - b.n))
    (by.get(g.who) ?? by.set(g.who, []).get(g.who)!).push(g.moves.map((m) => {
      const c = j4.get(`${g.who.slice(3)}|${g.n}`)?.get(m.ply);
      return (c?.m && c.human ? { ...c.m, ...m, near: c.m.near ?? m.near, human: [c.human[0], c.human[1]] } : { ...m, human: undefined }) as DuelMove;
    }));
  const all = [...[...by.values()].filter((v) => v.length >= 7), ...asked.map((p) => [0, 1, 2, 3, 4, 5].map((n) => p.games.get(n)!.flatMap((x) => x.play(x.own) ?? [])))];
  // (How near a bar each person's likeliest pair came, by either reading.)
  const bars = [d.odds.bars[0]!, d.odds.mix.bars[0]!];
  const people = half(all).map((v) => {
    const g = v.map(game);
    const pair = (i: number) => (Math.min(g[i - 1]!.readable, g[i]!.readable) < d.odds.minMoves ? -Infinity : Math.max(...bars.map((b, r) => g[i - 1]!.by[r]!.every + g[i]!.by[r]!.every - b)));
    const at = v.slice(1).reduce((b, _, i) => (pair(i + 1) > pair(b) ? i + 1 : b), 1);
    return { near: pair(at), all: v, rest: v.filter((_, i) => i !== at && i !== at - 1) };
  }).sort((a, b) => b.near - a.near);
  const top = (share: number) => people.slice(0, Math.max(1, Math.round(people.length * share)));
  console.log(`${people.length} honest people; their likeliest pairs against the bar: the tenth ${top(0.1).at(-1)!.near.toFixed(1)} or nearer, the twentieth ${top(0.05).at(-1)!.near.toFixed(1)}, the nearest ${people[0]!.near.toFixed(1)}`);
  const play = (set: readonly DuelMove[][][], n: number, change: (m: DuelMove[]) => DuelMove[] = (m) => m) => set.flatMap((v) => Array.from({ length: n }, () => stay(Array.from({ length: GAMES }, () => change(one(v))))));
  const short = (m: DuelMove[]) => m.slice(0, Math.max(1, Math.ceil(m.length / 2)));
  const low = (m: DuelMove[]) => m.map((x) => ({ ...x, ...(x.human ? { human: [x.human[0] / 1.5, x.human[1]] } : {}), ...(x.humanPlayed === undefined ? {} : { humanPlayed: x.humanPlayed / 1.5 }) }) as DuelMove);
  const tenth = top(0.1).map((p) => p.rest);
  table("Honest people", [
    ["everybody", play(people.map((p) => p.all), DRAWS / 3)],
    ["the likeliest tenth", play(tenth, DRAWS * 3)],
    ["the likeliest twentieth", play(top(0.05).map((p) => p.rest), DRAWS * 3)],
    ["the tenth, half of each game", play(tenth, DRAWS * 3, short)],
    ["the tenth, read 1.5 times too low", play(tenth, DRAWS * 3, low)],
  ], [5, 10, 20]);
}

function cheats(): void {
  const own = "own";
  const best = (v: readonly string[]) => v[0]!;
  /** What they play in pool game `n` (0 the first), a move at a time. */
  const kinds: [string, (n: number) => ((v: readonly string[]) => string) | typeof own | "three in ten"][] = [
    ["best move always", () => best],
    ["best half the time, else 2nd or 3rd", () => HABITS["best half the time, else 2nd or 3rd"]!],
    ["any of the top 3", () => HABITS["any of the top 3"]!],
    ["only the 2nd or 3rd", () => HABITS["only the 2nd or 3rd"]!],
    ["2 clean games, then 1 on the best move, over and over", (n) => (n % 3 < 2 ? own : best)],
    ["3 clean games, then 1, over and over", (n) => (n % 4 < 3 ? own : best)],
    ["3 clean games, then the best move always", (n) => (n < 3 ? own : best)],
    ["the best move on 3 moves in 10", () => "three in ten"],
  ];
  const people = half(asked);
  console.log(`${people.length} people with an engine's choices put in`);
  for (const engine of ["Stockfish 19, full network", "Stockfish 16, phone"].filter((x) => x.includes(process.env.ENGINE ?? "")))
    table(`Cheaters, ${engine}`, kinds.map(([name, kind]) => [name, people.flatMap((p) => Array.from({ length: DRAWS }, () => stay(Array.from({ length: GAMES }, (_, n) => {
      const how = kind(n);
      return p.games.get(Math.floor(rnd() * 6))!.flatMap((x) => {
        const choices = x.choices[engine]!;
        return x.play(how === own || (how === "three in ten" && rnd() >= 0.3) ? x.own : typeof how === "function" ? how(choices) : choices[0]!) ?? [];
      });
    }))))]), [10, 20, 40]);
}

if (process.env.PART !== "cheats") honest();
if (process.env.PART !== "honest") cheats();
