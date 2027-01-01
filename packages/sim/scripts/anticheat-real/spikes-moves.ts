/**
 * Spikes, step 2b: does reading each move better bring the games down? (notes/anticheat/spikes.md has the kill line, set first.) The same
 * people, games, places and draws for every reading; only moves past each game's first 8 readable ones; used people only. Measuring only.
 *   FILES=… KEY=… [ASKED=<folder of spikes-ask.ts's sealed files>] npx tsx packages/sim/scripts/anticheat-real/spikes-moves.ts
 * DRAWS: careers an honest person. RAW=1: each person's games as drawn (spikes-read.ts `steady`).
 */
import { readdirSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { duelMoveOdds, type DuelMove } from "@chessroyale/anticheat";
import { rndOf } from "./release-options.ts";
import { unseal } from "./seal.ts";
import { ENGINES, people, spike, type PersonGame, type Spot } from "./spikes-people.ts";

const CUT = FAIRPLAY.duel.odds.late.after;
const [GAMES, TRIES, CAREER, WINDOW, MOST] = [10, 12, 100, 40, 200];
const DRAWS = Number(process.env.DRAWS ?? 40);
const rnd = rndOf(77);
const one = <T>(v: readonly T[]): T => v[Math.floor(rnd() * v.length)]!;
const mean = (v: readonly number[]) => v.reduce((t, x) => t + x, 0) / Math.max(1, v.length);
const at = (v: readonly number[], q: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(q * v.length))]!;

/** What spikes-ask.ts says of a game: each position's first choices by engine, and our judge's scores of those it hadn't scored. */
type Asked = { p: number; n: number; at: Record<string, Record<string, string>>; more: Record<string, [string, number][]>; error?: string };
const asked = new Map<string, Asked>();
if (process.env.ASKED) for (const f of readdirSync(process.env.ASKED).filter((x) => /^spikes-asked-.*\.sealed$/.test(x))) for (const l of unseal(`${process.env.ASKED}/${f}`, process.env.KEY!)) { const a = JSON.parse(l) as Asked; if (!a.error) asked.set(`${a.p}|${a.n}`, a); }
const NEW = [...new Set([...asked.values()].flatMap((a) => Object.values(a.at).flatMap((x) => Object.keys(x))))].sort();
/** On the list, and off it. */
const OFF = ["Stockfish 19 full, 300,000", "Stockfish 16, 1 million", "Ethereal 12"];
const LIST = [...ENGINES, ...NEW.filter((e) => !OFF.includes(e))];
/** One version of Stockfish: what is left out together. */
const family = (e: string) => /^\S+ [\d.]+/.exec(e)![0];

/** A position past the cut: each engine's first choice, and every move somebody here might have played, by our judge's numbers and Maia's chance. */
type Place = { at: number; own: string; choice: Record<string, string>; move: Map<string, { judge: number; maia: number }> };
type Game = { g: PersonGame; places: Place[]; to: number; from: number };
type One = { id: string; kinds: string[]; games: Game[]; half: 0 | 1 };
let lost = 0;
const odds = (m: DuelMove) => ({ judge: duelMoveOdds(m, m.humanPlayed) ?? 0, maia: Math.max(0.01, m.humanPlayed ?? 0) });
function placeOf(x: Spot, a: Asked | undefined): Place | null {
  const choice: Record<string, string> = { ...a?.at[x.ply] };
  for (const e of ENGINES) choice[e] = x.best![e].move;
  const move = new Map([[x.own.move, odds(x.own)]]);
  for (const mv of new Set(Object.values(choice))) { const m = x.play(mv, a?.more[x.ply]); if (!m) { lost++; return null; } move.set(mv, odds(m)); }
  return { at: x.at, own: x.own.move, choice, move };
}
const all: One[] = people().filter((p) => p.set === "300" || p.set === "246").flatMap((p, i) => {
  const games = p.games.filter((g) => g.spots.length && g.spots.every((x) => x.best)).slice(0, GAMES).flatMap((g): Game[] => {
    const a = asked.get(`${p.id.split(":")[1]}|${g.n}`);
    if (asked.size && !a && g.spots.length > CUT) return [];
    const spots = g.spots.slice(CUT);
    return [{ g, places: spots.flatMap((x) => (asked.size && !a!.at[x.ply] ? (lost++, []) : (placeOf(x, a) ?? []))), from: spots[0]?.at ?? g.to, to: g.to }];
  });
  return games.length === GAMES ? [{ id: p.id, kinds: p.kinds, games, half: (i % 2) as 0 | 1 }] : [];
});

// --- the readings ----------------------------------------------------------------------------------------------------------------
/** What a move adds (natural log), one number an engine for a reading that keeps them apart. */
type Reading = { name: string; streams: number; value: (x: Place, mv: string, stream: number, half: 0 | 1, target: string) => number };
/** An engine user's move: one of the choices (`share` of the time), or whatever our judge's numbers say an engine plays. */
const mix = (share: number, hit: boolean, of: number, m: { judge: number; maia: number }) => Math.log((hit ? share / of / m.maia : 0) + (1 - share) * Math.exp(m.judge));
/** The share for a list, fitted on the other half's people with each version left out read by the rest: nobody tells us which engine it is. */
const SHARES = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95];
function fitted(list: readonly string[], apart: boolean): [number, number] {
  // (A list of one version has nobody to leave out: the whole list's share.)
  if (new Set(list.map(family)).size < 2) return fitted(LIST, apart);
  const fams = [...new Set(list.map(family))];
  return ([0, 1] as const).map((half) => {
    const v = SHARES.map((s) => mean(all.filter((p) => p.half !== half).flatMap((p) => p.games.flatMap((g) => g.places.flatMap((x) => fams.flatMap((f) => {
      const rest = list.filter((e) => family(e) !== f);
      if (!rest.length) return [];
      const mv = x.choice[list.find((e) => family(e) === f)!]!;
      // (Kept apart: the one of the rest that's nearest is the one that will speak, so the average of them is a low guess.)
      if (apart) return [mean(rest.map((e) => mix(s, x.choice[e] === mv, 1, x.move.get(mv)!)))];
      const set = new Set(rest.map((e) => x.choice[e]!));
      return [mix(s, set.has(mv), set.size, x.move.get(mv)!)];
    }))))));
    return SHARES[v.indexOf(Math.max(...v))]!;
  }) as [number, number];
}
const notes: string[] = [];
function listReading(name: string, list: readonly string[]): Reading {
  const s = fitted(list, false);
  notes.push(`${name}: a list's choice ${s.join(" / ")} of the time (each half of the people by the other's)`);
  return { name, streams: 1, value: (x, mv, _, half) => { const set = new Set(list.map((e) => x.choice[e]!)); return mix(s[half], set.has(mv), set.size, x.move.get(mv)!); } };
}
function apartReading(name: string, list: readonly string[]): Reading {
  const s = fitted(list, true);
  notes.push(`${name}: the engine's choice ${s.join(" / ")} of the time`);
  return { name, streams: list.length, value: (x, mv, i, half) => mix(s[half], x.choice[list[i]!] === mv, 1, x.move.get(mv)!) };
}
const KNOWN: Reading = { name: "the exact engine and depth known (nobody has this)", streams: 1, value: (x, mv, _s, _h, target) => Math.log(0.02 + (x.choice[target] === mv ? 0.98 / x.move.get(mv)!.maia : 0)) };
const OURS: Reading = { name: "1. our judge as now", streams: 1, value: (x, mv) => x.move.get(mv)!.judge };

// --- a game, a career ------------------------------------------------------------------------------------------------------------
const LENGTHS = [2, 3, 4, 5, 6, 7, 8];
/** spikes.ts `spikeStory`: a run of 2 to 8 own moves somewhere, in 4 games of 5, against none. */
function story(g: Game, v: readonly number[]): number {
  const own = Math.max(1, g.to - g.from + 1);
  const upTo = new Float64Array(own + 1);
  g.places.forEach((x, i) => { upTo[x.at - g.from + 1]! += v[i]!; });
  for (let i = 1; i <= own; i++) upTo[i]! += upTo[i - 1]!;
  let t = 0;
  for (const length of LENGTHS) { const of = Math.max(1, own - length + 1); let s = 0; for (let k = 0; k < of; k++) s += Math.exp(upTo[Math.min(own, k + length)]! - upTo[k]!); t += s / of / LENGTHS.length; }
  return Math.log(0.2 + 0.8 * t);
}
const plan = spike(0.8);
/** Which of a cheater's places are the engine's, the same for every engine and reading: a spike falls anywhere past the book, the first 8 included. */
const plants = all.map((p) => p.games.flatMap((g) => Array.from({ length: TRIES }, () => { const by = plan(g.g, rnd); return { g, on: g.places.map((x, i) => by(x.at, i)) }; })));
/** What somebody prepares with at home. */
const HOME = "Stockfish 19 full, 1 million";
const honest = (r: Reading, target: string, learned = 0) => all.map((p) => Array.from({ length: r.streams }, (_, s) => p.games.map((g) => story(g, g.places.map((x, i) => r.value(x, i < learned ? x.choice[HOME]! : x.own, s, p.half, target))))));
const cheats = (r: Reading, target: string) => all.map((p, i) => Array.from({ length: r.streams }, (_, s) => plants[i]!.map(({ g, on }) => story(g, g.places.map((x, k) => r.value(x, on[k] ? x.choice[target]! : x.own, s, p.half, target))))));

/** spikes-read.ts `steady`: a person's games moved toward everybody's average by the share of their own average that is luck. One stream. */
function steady(v: number[][], tries: number): { games: number[][]; by: number[] } {
  if (process.env.RAW) return { games: v, by: v.map(() => 0) };
  const means = v.map(mean);
  const middle = mean(means);
  const within = mean(v.map((x, i) => x.reduce((t, y) => t + (y - means[i]!) ** 2, 0) / Math.max(1, x.length - 1)));
  const luck = (tries * within) / v[0]!.length;
  const between = Math.max(0, mean(means.map((m) => (m - middle) ** 2)) - luck);
  const by = means.map((m) => -(1 - Math.sqrt(between / (between + luck || 1))) * (m - middle));
  return { games: v.map((x, i) => x.map((y) => y + by[i]!)), by };
}
const steadied = (v: number[][][], tries: number) => { const s = v[0]!.map((_, k) => steady(v.map((p) => p[k]!), tries)); return { games: v.map((_, i) => s.map((x) => x.games[i]!)), by: v.map((_, i) => s.map((x) => x.by[i]!)) }; };
// (The same draws for every reading.)
const picksOf = (games: number, length: number, n: number) => all.map(() => Array.from({ length: n }, () => Uint16Array.from({ length }, () => Math.floor(rnd() * games))));
const honestPicks = picksOf(GAMES, CAREER, DRAWS);
const cheatPicks = picksOf(GAMES * TRIES, MOST, 10);
/** The most any row of up to WINDOW games adds up to (the best stream's, less what having several is worth); `bar`: the game it's first past. */
function run(streams: readonly number[][], picks: Uint16Array, bar = Infinity): { top: number; first: number } {
  let [top, first] = [-Infinity, 999];
  const fee = Math.log(streams.length);
  for (const v of streams) {
    const upTo = new Float64Array(picks.length + 1);
    const low: number[] = [];
    let head = 0;
    for (let i = 0; i < picks.length; i++) {
      upTo[i + 1] = upTo[i]! + v[picks[i]!]!;
      while (low.length > head && upTo[low.at(-1)!]! >= upTo[i]!) low.pop();
      low.push(i);
      if (low[head]! < i + 1 - WINDOW) head++;
      const s = upTo[i + 1]! - upTo[low[head]!]! - fee;
      if (s > top) top = s;
      if (s >= bar) { first = Math.min(first, i + 1); break; }
    }
  }
  return { top, first };
}
/** The value this share of careers passes: the top 2 in 100 carried on as an exponential. */
function barAt(tops: readonly number[], share: number): number {
  const s = [...tops].sort((a, b) => b - a);
  const k = Math.max(5, Math.round(s.length / 50));
  return share >= k / s.length ? s[Math.round(share * s.length)]! : s[k]! + mean(s.slice(0, k).map((x) => x - s[k]!)) * Math.log(k / s.length / share);
}
const games = (x: number) => (x > MOST ? `over ${MOST}` : String(x));
const pc = (v: number) => `${(100 * v).toFixed(v && v < 0.0995 ? 1 : 0)}%`;

console.log(`${all.length} people, ${GAMES} games each, ${all.reduce((t, p) => t + p.games.reduce((u, g) => u + g.places.length, 0), 0)} positions past the first ${CUT}; ${lost} left out for want of a score or a choice`);
console.log(`The list: ${LIST.join("; ")}\n`);
/** One line: a reading against the users of one engine. */
const honestKept = new Map<string, { by: number[][]; bars: [number, number]; range: [number, number][]; told: string }>();
const theory = all.map((p) => p.kinds.some((k) => /theory|prepared/i.test(k)));
function honestOf(r: Reading, target: string) {
  const k = r === KNOWN ? `${r.name}|${target}` : r.name;
  const had = honestKept.get(k);
  if (had) return had;
  const h = steadied(honest(r, target), 1);
  const tops = all.map((_, i) => honestPicks[i]!.map((x) => run(h.games[i]!, x).top));
  const bars: [number, number] = [barAt(tops.flat(), 0.001), barAt(tops.flat(), 0.004)];
  const range = Array.from({ length: 100 }, () => barAt(tops.map(() => one(tops)).flat(), 0.001)).sort((a, b) => a - b);
  const over = (t: readonly number[][]) => `${(1000 * mean(t.flat().map((x) => +(x >= bars[0])))).toFixed(1)}`;
  // (What was learned stays in: moved by as much as the same person's own games are.)
  const learned = NEW.includes(HOME) ? honest(r, target, 4).map((p, i) => honestPicks[i]!.map((x) => run(p.map((v, s) => v.map((y) => y + h.by[i]![s]!)), x).top)) : null;
  const made = { by: h.by, bars, range: [[range[2]!, range[97]!]] as [number, number][], told: `${over(tops.filter((_, i) => theory[i]))} (${theory.filter(Boolean).length})${learned ? ` / ${over(learned)}` : ""}` };
  honestKept.set(k, made);
  return made;
}
const rows: string[] = [];
function line(r: Reading, target: string): void {
  const h = honestOf(r, target);
  const raw = cheats(r, target);
  const c = steadied(raw, TRIES).games;
  const first = (bar: number) => c.flatMap((p, i) => cheatPicks[i]!.map((x) => run(p, x, bar).first));
  const [f, low, high, loose] = [first(h.bars[0]), first(h.range[0]![0]), first(h.range[0]![1]), first(h.bars[1])];
  const best = raw.map((p) => Math.max(...p.map(mean)));
  rows.push(`| ${target} | ${r.name} | ${mean(best).toFixed(2)} | ${h.bars[0].toFixed(1)} (${h.range[0]![0].toFixed(1)} to ${h.range[0]![1].toFixed(1)}) | **${games(at(f, 0.5))}** (${games(at(low, 0.5))} to ${games(at(high, 0.5))}) | ${[10, 20, 40].map((n) => pc(mean(f.map((x) => +(x <= n))))).join(" / ")} | ${games(at(loose, 0.5))} | ${h.told} |`);
}
const both = (list: readonly string[], tail = ""): Reading[] => [listReading(`4. any engine on the list${tail}`, list), apartReading(`5. the list, one engine at a time${tail}`, list)];
const main = [KNOWN, OURS, ...both(LIST)];
for (const target of [...LIST, ...OFF.filter((e) => NEW.includes(e))]) for (const r of main) line(r, target);
for (const f of [...new Set(LIST.map(family))]) { const rest = LIST.filter((e) => family(e) !== f); for (const r of both(rest, `, without ${f}`)) for (const target of LIST.filter((e) => family(e) === f)) line(r, target); }
console.log(`Spikes in 4 games of 5. Bar: 1 honest person in 1,000 over ${CAREER} games (95% range, other honest people drawn).\n| They follow | Read by | A game adds | Bar | Games until half are found (at the bar's range) | Found within 10 / 20 / 40 | Half found at 4 in 1,000 | Over the bar per 1,000: the theory group (people) / everybody with their first 12 learned |\n|---|---|---|---|---|---|---|---|\n${rows.join("\n")}`);
console.log(`\n${notes.join("\n")}`);
