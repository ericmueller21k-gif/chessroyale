/**
 * Engine users who don't always play the first choice (Eric, Jan 1: "most cheaters mix in second and third choices"), by the two-game rule
 * as it ships: J5's people with Stockfish 19 or Stockfish 16's choices (two-games-mixed-ask.ts) put in. A choice more than 100 centipawns
 * below the engine's first is skipped, and a mate is only swapped for a mate. "Every check": the whole 1 v 1 reading (duelLevel), whose
 * older checks read only the counted moves (near-best and second choices), for the live pool's bar.
 *   DATA=<J5's files> ASKED=<two-games-mixed-ask.ts's folder> npx tsx packages/sim/scripts/anticheat-real/two-games-mixed.ts
 */
import { duelLevel, duelOdds, type DuelMove } from "@chessroyale/anticheat";
import { FAIRPLAY } from "@chessroyale/core";
import { askedGames, type Choice } from "./two-games-mixed-ask.ts";
import { pc } from "./two-games-read.ts";
import { ALONE, input, kept, lines, won, type Ply, type Score, type Side } from "./two-games-raw.ts";

/** The first reading alone (ALONE=1), or both as they ship. */
const RULE = process.env.ALONE ? ALONE : FAIRPLAY.duel;
const DRAWS = Number(process.env.DRAWS ?? 100);
let seed = 7;
/** (mulberry32: the moves are drawn one after another, which a plain linear generator links.) */
export const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const one = <T>(v: readonly T[]): T => v[Math.floor(rnd() * v.length)]!;
export const HABITS: Record<string, (v: readonly string[]) => string> = {
  "always the best move": (v) => v[0]!,
  "any of the top 3": (v) => one(v),
  "best half the time, else 2nd or 3rd": (v) => (v.length < 2 || rnd() < 0.5 ? v[0]! : one(v.slice(1))),
  "only the 2nd or 3rd": (v) => (v.length < 2 ? v[0]! : one(v.slice(1))),
};
/** The choices a cheater takes: the first, and those within 100 centipawns of it on the engine's own screen. */
export const good = (v: readonly Choice[]) => v.filter((x, i) => i === 0 || (Math.abs(v[0]![1]) > 100_000 || Math.abs(x[1]) > 100_000 ? Math.sign(x[1]) === Math.sign(v[0]![1]) && Math.abs(x[1]) > 100_000 && Math.abs(v[0]![1]) > 100_000 : v[0]![1] - x[1] <= 100)).map((x) => x[0]);

export type Place = { ply: number; own: string; play: (move: string) => DuelMove | null; choices: Record<string, string[]> };
const asked = new Map(askedGames(process.env.ASKED!).map((g) => [`${g.p}|${g.n}`, g]));
export type Person = { level: number; games: Map<number, Place[]> };
const people = new Map<number, Person>();
for (const g of lines<{ p: number; n: number; level: number; plies: Ply[] }>(`${process.env.DATA}/games.jsonl`)) {
  const [more, a] = [won.get(`${g.p}|${g.n}`), asked.get(`${g.p}|${g.n}`)];
  if (!more || !a || g.n > 5) continue;
  const places = [...g.plies.filter((y) => !more.some((x) => x.ply === y.ply)), ...more].filter((x) => a.at[x.ply]).map((x): Place => {
    const own = x.m ? [...x.scores!].sort((y, z) => z[1] - y[1]) : x.scores!;
    const list: Score[] = [...own];
    for (const y of [...(x.more ?? []), ...(a.more[x.ply] ?? [])]) if (!list.some((z) => z[0] === y[0])) list.push(y);
    const counted = x as Ply & { human?: [number, number] };
    const play = (move: string) => {
      const m = kept(x.ply, move, list, x.maia!, x.m?.legal ?? x.legal ?? 2);
      // (What the older checks need of a counted move: how many moves are about as good, and Maia's chances of those and of the next class.)
      return m && x.m && counted.human ? ({ ...x.m, ...m, near: (x.m as unknown as DuelMove).near, human: [counted.human[0], counted.human[1]] } as DuelMove) : m;
    };
    return { ply: x.ply, own: x.played ?? x.m!.move, play, choices: Object.fromEntries(Object.entries(a.at[x.ply]!).map(([e, v]) => [e, good(v)])) };
  });
  const p = people.get(g.p) ?? { level: g.level, games: new Map() };
  p.games.set(g.n, places.sort((x, y) => x.ply - y.ply));
  people.set(g.p, p);
}
export const whole = [...people.values()].filter((p) => [0, 1, 2, 3, 4, 5].every((n) => p.games.get(n)?.length));
const BANDS: [string, number, number][] = [["under 1200", 0, 1200], ["1200 to 1499", 1200, 1500], ["1500 to 1799", 1500, 1800], ["1800 to 2099", 1800, 2100], ["2100 and up", 2100, 9999]];

const OWN = "their own moves";
type Read = { level: number; noticed: boolean; at: number; any: number };
/** One person's six games played by a habit: noticed after the first, and the game the rule pools them after (99: not within six). */
function life(p: (typeof whole)[number], engine: string, habit: string, tally: { n: number; first: number }): Read {
  const games = [0, 1, 2, 3, 4, 5].map((n) => {
    const moves = p.games.get(n)!.flatMap((x) => {
      const mv = habit === OWN ? x.own : HABITS[habit]!(x.choices[engine]!);
      tally.n++;
      if (mv === x.choices[engine]![0]) tally.first++;
      return x.play(mv) ?? [];
    });
    return { ...input({ who: "", n, kind: "", moves } satisfies Side), score: habit === OWN ? 0.5 : 1, rating: 1500, opp: 1500, rd: 60, level: 1620 };
  });
  const at = [2, 3, 4, 5, 6].find((k) => duelOdds(games.slice(0, k).reverse(), [], RULE).cross) ?? 99;
  const any = [1, 2, 3, 4, 5, 6].find((k) => duelLevel(games.slice(0, k).reverse(), 1500, 7, RULE).level === "review") ?? 99;
  return { level: p.level, any, noticed: !!duelOdds([games[0]!], [], RULE).noticed, at };
}
/** A share's 95% range, the people drawn again. */
function range(r: readonly Read[], per: number, hit: (x: Read) => boolean): string {
  const each = Array.from({ length: r.length / per }, (_, i) => r.slice(i * per, (i + 1) * per).filter(hit).length / per);
  const v = Array.from({ length: 1000 }, () => each.reduce((t) => t + one(each), 0) / each.length).sort((a, b) => a - b);
  return `${Math.round(100 * v[25]!)} to ${Math.round(100 * v[974]!)}`;
}
const row = (r: readonly Read[]) => [r.filter((x) => x.noticed).length, ...[2, 4, 6].map((k) => r.filter((x) => x.at <= k).length)].map((n) => pc(n, r.length)).join(" | ");
if (process.argv[1]?.endsWith("two-games-mixed.ts")) {
  console.log(`${whole.length} people, ${DRAWS} draws each\n\n| Engine | They play | First choices among their moves | Noticed after 1 | Pooled by game 2 | By 4 | By 6 | Range at 2 | At 6 | Every check: by 2 | By 4 | By 6 |\n|---|---|---|---|---|---|---|---|---|---|---|---|`);
  const bands: string[] = [];
  for (const engine of ["Stockfish 19, full network", "Stockfish 16, phone"])
    for (const habit of [...Object.keys(HABITS), ...(engine.startsWith("Stockfish 19") ? [OWN] : [])]) {
      const tally = { n: 0, first: 0 };
      const n = habit.startsWith("always") || habit === OWN ? 1 : DRAWS;
      const r = whole.flatMap((p) => Array.from({ length: n }, () => life(p, engine, habit, tally)));
      console.log(`| ${engine} | ${habit} | ${pc(tally.first, tally.n)} | ${row(r)} | ${range(r, n, (x) => x.at <= 2)} | ${range(r, n, (x) => x.at <= 6)} | ${[2, 4, 6].map((k) => pc(r.filter((x) => x.any <= k).length, r.length)).join(" | ")} |`);
      for (const [name, from, to] of BANDS) { const b = r.filter((x) => x.level >= from && x.level < to); if (b.length) bands.push(`| ${engine} | ${habit} | ${name} | ${whole.filter((p) => p.level >= from && p.level < to).length} | ${row(b)} |`); }
    }
  console.log(`\n| Engine | They play | Our game's rating | People | Noticed after 1 | Pooled by game 2 | By 4 | By 6 |\n|---|---|---|---|---|---|---|---|\n${bands.join("\n")}`);
}
