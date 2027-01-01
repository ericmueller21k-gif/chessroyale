/**
 * The way out of the silent pool, read with what the two-game rule reads (won positions, the exact move, both readings), beside today's
 * release and never in its place: options and their numbers only, no live rule uses them (the way out, Jan 2027).
 * Honest people are J4's and J5's on their own moves: everybody, and the likeliest to be moved by mistake by the two-game rule itself (the
 * tenth and the twentieth of them with a pair of games nearest either reading's bar, that pair left out of what they play in the pool).
 * Cheaters are two-games-mixed.ts's people with an engine's choices put in, already in the pool. Each plays 40 games drawn from their own.
 *   DATA=<J5's files> EDGE=<J4's even half> ASKED=<two-games-mixed-ask.ts's folder> npx tsx packages/sim/scripts/anticheat-real/two-games-release.ts
 * PART=honest, cheats or engines: that table alone (run them side by side). PART=cheats or honest with AFTER=1: what comes of a release
 * instead, 20 ordinary games more by the same habit. RULES="b4;b7": those options alone. DRAWS (6): stays a person. HALF=0 or HALF=1: every other person, so an
 * option picked on one half can be checked on the other. ENGINE=19 or ENGINE=16: that engine alone.
 */
import { readFileSync } from "node:fs";
import type { DuelMove } from "@chessroyale/anticheat";
import { afterTable, backIn, d, game, stay, table } from "./release-options.ts";
import { HABITS, whole as asked } from "./two-games-mixed.ts";
import { hardAt, users } from "./two-games-raw.ts";

const [GAMES, DRAWS] = [40, Number(process.env.DRAWS ?? 6)];
let seed = 11;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const one = <T>(v: readonly T[]): T => v[Math.floor(rnd() * v.length)]!;

/** (These files have one reading of each move: the deep check's stands in for the devices' too.) */
const same = (moves: DuelMove[]) => ({ moves, deep: moves });
const half = <T>(v: readonly T[]) => (process.env.HALF === undefined ? [...v] : v.filter((_, i) => i % 2 === Number(process.env.HALF)));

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
  const play = (set: readonly DuelMove[][][], n: number, change: (m: DuelMove[]) => DuelMove[] = (m) => m) => set.flatMap((v) => Array.from({ length: n }, () => stay(Array.from({ length: GAMES }, () => same(change(one(v)))))));
  if (process.env.AFTER) {
    const after = (set: readonly { all: DuelMove[][]; rest: DuelMove[][] }[], n: number) => set.flatMap((v) => Array.from({ length: n }, () => ({ ...stay(Array.from({ length: 20 }, () => same(one(v.rest)))), back: backIn(Array.from({ length: 20 }, () => same(one(v.all)))) })));
    return afterTable("Honest people", [["everybody", after(people.map((p) => ({ all: p.all, rest: p.all })), DRAWS / 3)], ["the likeliest tenth", after(top(0.1), DRAWS * 3)]]);
  }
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
  const best = (v: readonly string[]) => v[0]!;
  /** What they play in pool game `n` (0 the first) as its move `i` of `of` readable ones: null is their own move. */
  type Play = (n: number, i: number) => ((v: readonly string[]) => string) | null;
  const kinds: [string, Play][] = [
    ["best move always", () => best],
    ["best half the time, else 2nd or 3rd", () => HABITS["best half the time, else 2nd or 3rd"]!],
    ["any of the top 3", () => HABITS["any of the top 3"]!],
    ["only the 2nd or 3rd", () => HABITS["only the 2nd or 3rd"]!],
    ["1 clean game, then 1 on the best move, over and over", (n) => (n % 2 < 1 ? null : best)],
    ["2 clean, then 1", (n) => (n % 3 < 2 ? null : best)],
    ["3 clean, then 1", (n) => (n % 4 < 3 ? null : best)],
    ["3 clean, then the best move always", (n) => (n < 3 ? null : best)],
    ["the best move on 3 moves in 10", () => (rnd() < 0.3 ? best : null)],
    ["the best move after their first 8", (_, i) => (i >= 8 ? best : null)],
    ["the best move in their first 8 alone", (_, i) => (i < 8 ? best : null)],
  ];
  const people = half(asked);
  console.log(`${people.length} people with an engine's choices put in`);
  for (const engine of ["Stockfish 19, full network", "Stockfish 16, phone"].filter((x) => x.includes(process.env.ENGINE ?? ""))) {
    const games = (p: (typeof people)[number], kind: Play, of: number) => Array.from({ length: of }, (_, n) => same(p.games.get(Math.floor(rnd() * 6))!.flatMap((x, i) => x.play(kind(n, i)?.(x.choices[engine]!) ?? x.own) ?? [])));
    const every = <T>(of: (p: (typeof people)[number], kind: Play) => T, only = kinds) => only.map(([name, kind]): [string, T[]] => [name, people.flatMap((p) => Array.from({ length: DRAWS }, () => of(p, kind)))]);
    if (process.env.AFTER) afterTable(`Cheaters, ${engine}`, every((p, kind) => ({ ...stay(games(p, kind, 20)), back: backIn(games(p, kind, 20)) }), kinds.slice(3)));
    else table(`Cheaters, ${engine}`, every((p, kind) => stay(games(p, kind, GAMES))), [10, 20, 40]);
  }
}

/** Every engine J5's files have, on its first choice every move (the weaker ones' moves read more like a person's). */
function engines(): void {
  type Ply = { ply: number; m?: Partial<DuelMove>; human?: [number, number, number?] };
  const j5 = new Map(readFileSync(`${process.env.DATA}/games.jsonl`, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as { p: number; n: number; plies: Ply[] }).map((g) => [`${g.p}|${g.n}`, new Map(g.plies.map((x) => [x.ply, x]))]));
  const groups = [...users].filter(([e]) => e !== "as they played").map(([e, sides]): [string, ReturnType<typeof stay>[]] => {
    const by = new Map<string, DuelMove[][]>();
    for (const g of sides)
      (by.get(g.who) ?? by.set(g.who, []).get(g.who)!).push(g.moves.map((m) => {
        const c = j5.get(`${g.who.slice(3)}|${g.n}`)?.get(m.ply);
        return (c?.m && c.human ? { ...c.m, ...m, near: c.m.near ?? m.near, recapture: c.m.recapture, human: [c.human[0], c.human[1]] } : { ...m, human: undefined }) as DuelMove;
      }));
    return [e, half([...by.values()].filter((v) => v.length >= 5)).flatMap((v) => Array.from({ length: DRAWS }, () => stay(Array.from({ length: GAMES }, () => same(one(v))))))];
  });
  table("Every engine, its best move always", groups, [10, 20, 40]);
}

const part = process.env.PART;
if (!part || part === "honest") honest();
if (!part || part === "cheats") cheats();
if (!part || part === "engines") engines();
