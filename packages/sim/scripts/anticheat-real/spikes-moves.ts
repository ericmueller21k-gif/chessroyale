/**
 * Spikes, step 2b: does reading each move better bring the games down? (notes/anticheat/spikes.md has the kill line, set first.) The same
 * people, games, places and draws for every reading; only moves past each game's first 8 readable ones; used people only. Measuring only.
 *   FILES=… KEY=… [ASKED=<folder of spikes-ask.ts's sealed files>] npx tsx packages/sim/scripts/anticheat-real/spikes-moves.ts
 * DRAWS: careers an honest person. RAW=1: each person's games as drawn (spikes-read.ts `steady`).
 */
import { readdirSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { duelMoveOdds, type DuelMove, type DuelSettings } from "@chessroyale/anticheat";
import { rndOf } from "./release-options.ts";
import { unseal } from "./seal.ts";
import { ENGINES, kept, people, spike, type PersonGame, type Spot } from "./spikes-people.ts";
import { at, barAt, mean, pc, run, steadied } from "./spikes-sums.ts";

const CUT = FAIRPLAY.duel.odds.late.after;
const [GAMES, TRIES, CAREER, MOST] = [10, 12, 100, 200];
const DRAWS = Number(process.env.DRAWS ?? 40);
const rnd = rndOf(77);
const one = <T>(v: readonly T[]): T => v[Math.floor(rnd() * v.length)]!;

/** What spikes-ask.ts says of a game: each position's first choices by engine, and our judge's scores of those it hadn't scored. */
type Asked = { p: number; n: number; at: Record<string, Record<string, string>>; more: Record<string, [string, number][]>; error?: string };
const asked = new Map<string, Asked>();
if (process.env.ASKED) for (const f of readdirSync(process.env.ASKED).filter((x) => /^spikes-asked-.*\.sealed$/.test(x))) for (const l of unseal(`${process.env.ASKED}/${f}`, process.env.KEY!)) { const a = JSON.parse(l) as Asked; if (!a.error) asked.set(`${a.p}|${a.n}`, a); }
/** The deep check of the same positions: its groups of 8 moves by the move they were searched for, at today's 2 million and at 6 million (1 person in 8). */
type Deep = { p: number; n: number; error?: string; at: Record<string, { deep: Groups; more?: Groups }> };
type Groups = Record<string, [string, number][]>;
const deeply = new Map<string, Deep>();
if (process.env.ASKED) for (const f of readdirSync(process.env.ASKED).filter((x) => /^spikes-deep-.*\.sealed$/.test(x))) for (const l of unseal(`${process.env.ASKED}/${f}`, process.env.KEY!)) { const a = JSON.parse(l) as Deep; if (!a.error) deeply.set(`${a.p}|${a.n}`, a); }
const NEW = [...new Set([...asked.values()].flatMap((a) => Object.values(a.at).flatMap((x) => Object.keys(x))))].sort();
/** On the list, and off it. */
const OFF = ["Stockfish 19 full, 300,000", "Stockfish 16, 1 million", "Ethereal 12"];
const LIST = [...ENGINES, ...NEW.filter((e) => !OFF.includes(e))];
/** One version of Stockfish: what is left out together. */
const family = (e: string) => /^\S+ [\d.]+/.exec(e)![0];

/** A position past the cut: each engine's first choice, and every move somebody here might have played, by our judge's numbers and Maia's chance. */
type Place = { at: number; own: string; choice: Record<string, string>; move: Map<string, Move> };
/** `m`, `deep`, `more`: the move as our judge, the deep check and the longer deep check have it. */
type Move = { judge: number; maia: number; m: DuelMove; deep?: DuelMove; more?: DuelMove };
type Game = { g: PersonGame; places: Place[]; to: number; from: number };
type One = { id: string; kinds: string[]; games: Game[]; half: 0 | 1 };
let lost = 0;
const odds = (m: DuelMove): Move => ({ judge: duelMoveOdds(m, m.humanPlayed) ?? 0, maia: Math.max(0.01, m.humanPlayed ?? 0), m });
/** A move as a deep search has it: in the group it was searched for, or the one it's in. */
const inGroup = (g: Groups | undefined, m: DuelMove, mv: string): DuelMove | undefined => { const v = g && (g[mv] ?? Object.values(g).find((x) => x.some((y) => y[0] === mv))); return v?.some((y) => y[0] === mv) ? kept(m.ply, mv, v, [[mv, m.humanPlayed ?? 0]], m.legal) : undefined; };
function placeOf(x: Spot, a: Asked | undefined, deep: Deep | undefined): Place | null {
  const choice: Record<string, string> = { ...a?.at[x.ply] };
  for (const e of ENGINES) choice[e] = x.best![e].move;
  const move = new Map([[x.own.move, odds(x.own)]]);
  for (const mv of new Set(Object.values(choice))) { const m = x.play(mv, a?.more[x.ply]); if (!m) { lost++; return null; } move.set(mv, odds(m)); }
  const y = deep?.at[x.ply];
  if (y) for (const [mv, o] of move) { o.deep = inGroup(y.deep, o.m, mv); o.more = inGroup(y.more, o.m, mv); }
  return { at: x.at, own: x.own.move, choice, move };
}
const everybody: One[] = people().filter((p) => p.set === "300" || p.set === "246").flatMap((p, i) => {
  const games = p.games.filter((g) => g.spots.length && g.spots.every((x) => x.best)).slice(0, GAMES).flatMap((g): Game[] => {
    const a = asked.get(`${p.id.split(":")[1]}|${g.n}`);
    if (asked.size && !a && g.spots.length > CUT) return [];
    const spots = g.spots.slice(CUT);
    return [{ g, places: spots.flatMap((x) => (asked.size && !a!.at[x.ply] ? (lost++, []) : (placeOf(x, a, deeply.get(`${p.id.split(":")[1]}|${g.n}`)) ?? []))), from: spots[0]?.at ?? g.to, to: g.to }];
  });
  return games.length === GAMES ? [{ id: p.id, kinds: p.kinds, games, half: (i % 2) as 0 | 1 }] : [];
});
/** The share of a person's moves the deep check has a number for. DEEP=0.95 reads only people with at least that. */
const deepShare = (p: One) => mean(p.games.flatMap((g) => g.places.flatMap((x) => [...x.move.values()].map((m) => +!!m.deep))));
const all = process.env.DEEP ? everybody.filter((p) => deepShare(p) >= Number(process.env.DEEP)) : everybody;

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
const DUEL = FAIRPLAY.duel;
/** duelMoveOdds with the engine's places counted again on the other half's people, both engines on file: for a judge whose numbers its fit wasn't made on. */
function refit(of: (m: Move) => DuelMove | undefined): [DuelSettings, DuelSettings] {
  const { leads, places } = DUEL.odds;
  return ([0, 1] as const).map((half) => {
    const n = DUEL.odds.fit.map((r) => r.map(() => 0.5));
    for (const p of all) if (p.half !== half) for (const g of p.games) for (const x of g.places) for (const e of ENGINES) {
      const m = of(x.move.get(x.choice[e]!)!);
      if (!m) continue;
      const won = m.bestExp >= 1 - FAIRPLAY.signals.decided;
      const row = n[(won ? 4 : 0) + leads.filter((y) => (m.gap ?? 99) >= y).length]!;
      const ties = won ? 1 : Math.max(1, Math.min(12, m.ties!));
      for (let i = 0; i < ties; i++) row[places.filter((y) => (won ? m.place! : m.rank - 1) + i >= y).length]! += 1 / ties;
    }
    const wide = [...places, 8].map((y, i) => y - (places[i - 1] ?? 0));
    const fit = n.map((r) => { const t = r.reduce((a, b) => a + b, 0); return r.map((y, i) => y / t / wide[i]!); });
    return { ...DUEL, odds: { ...DUEL.odds, fit } } as unknown as DuelSettings;
  }) as [DuelSettings, DuelSettings];
}
/** A judge's numbers under version 1's odds. (A move a deep search has no number for keeps our judge's.) */
function judgeReading(name: string, of: (m: Move) => DuelMove | undefined, again: boolean): Reading {
  const s = again ? refit(of) : [DUEL, DUEL];
  return { name, streams: 1, value: (x, mv, _, half) => { const m = of(x.move.get(mv)!) ?? x.move.get(mv)!.m; return duelMoveOdds(m, m.humanPlayed, s[half]) ?? 0; } };
}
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
const plants = all.map((p) => p.games.flatMap((g) => Array.from({ length: TRIES }, () => { const by = plan(g.g, rnd); return { g, by, on: g.places.map((x, i): boolean => by(x.at, i)) }; })));
/** What somebody prepares with at home. */
const HOME = "Stockfish 19 full, 1 million";
/** Version 1 notices a game: its odds over all its readable moves, by either reading. */
const MIXED = { ...DUEL, odds: { ...DUEL.odds, fit: DUEL.odds.mix.fit } } as unknown as DuelSettings;
const notices = (g: PersonGame, on: (at: number, i: number) => DuelMove) => { const v = g.spots.map((x, i) => on(x.at, i)); const sum = (s: DuelSettings) => v.reduce((t, m) => t + (duelMoveOdds(m, m.humanPlayed, s) ?? 0), 0); return v.length >= DUEL.odds.minMoves && (sum(DUEL) >= DUEL.odds.notice.bar || sum(MIXED) >= DUEL.odds.mix.notice); };
const honestNoticed = all.map((p) => p.games.map((g) => notices(g.g, (_, i) => g.g.spots[i]!.own)));
const honest = (r: Reading, target: string, learned = 0) => all.map((p) => Array.from({ length: r.streams }, (_, s) => p.games.map((g) => story(g, g.places.map((x, i) => r.value(x, i < learned ? x.choice[HOME]! : x.own, s, p.half, target))))));
const cheats = (r: Reading, target: string) => all.map((p, i) => Array.from({ length: r.streams }, (_, s) => plants[i]!.map(({ g, on }) => story(g, g.places.map((x, k) => r.value(x, on[k] ? x.choice[target]! : x.own, s, p.half, target))))));

// (The same draws for every reading.)
const picksOf = (games: number, length: number, n: number) => all.map(() => Array.from({ length: n }, () => Uint16Array.from({ length }, () => Math.floor(rnd() * games))));
const honestPicks = picksOf(GAMES, CAREER, DRAWS);
const cheatPicks = picksOf(GAMES * TRIES, MOST, 10);
/** The game of a career a player is first noticed after (999: never), by what was put in their games. */
const firstNoticed = (v: readonly boolean[], picks: Uint16Array) => { const n = picks.findIndex((x) => v[x] === true); return n < 0 ? 999 : n + 1; };
const honestFirst = all.map((_, i) => honestPicks[i]!.map((x) => firstNoticed(honestNoticed[i]!, x)));
const cheatFirst = new Map<string, number[][]>();
function cheatNoticed(target: string): number[][] {
  // (Noticed by version 1's own numbers, the first 8 moves included. There, only the engines on file have a choice: the nearest stands in for a newer one.)
  const near = target.startsWith("Stockfish 16") ? ENGINES[1] : ENGINES[0];
  return cheatFirst.get(target) ?? cheatFirst.set(target, all.map((_, i) => { const v = plants[i]!.map(({ g, by }) => { const late = new Map(g.places.map((x) => [x.at, x])); return notices(g.g, (at, k) => { const x = g.g.spots[k]!; return !by(at, k) ? x.own : (late.get(at)?.move.get(late.get(at)!.choice[target]!)?.m ?? x.best![near]); }); }); return cheatPicks[i]!.map((x) => firstNoticed(v, x)); })).get(target)!;
}
const games = (x: number) => (x > MOST ? `over ${MOST}` : String(x));

console.log(`${all.length} people, ${GAMES} games each, ${all.reduce((t, p) => t + p.games.reduce((u, g) => u + g.places.length, 0), 0)} positions past the first ${CUT}; ${lost} left out for want of a score or a choice`);
console.log(`The list: ${LIST.join("; ")}\n`);
/** One line: a reading against the users of one engine. */
const honestKept = new Map<string, { by: number[][]; bars: [number, number]; range: [number, number][]; told: string; gated: number; mean: number; tops: number[][] }>();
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
  // (Only noticed players read: whoever is never noticed can't be flagged.)
  const gated = barAt(tops.flatMap((v, i) => v.map((x, j) => (honestFirst[i]![j]! <= CAREER ? x : -99))), 0.001);
  const made = { tops, gated, mean: mean(h.games.flat(2)), by: h.by, bars, range: [[range[2]!, range[97]!]] as [number, number][], told: `${over(tops.filter((_, i) => theory[i]))} (${theory.filter(Boolean).length})${learned ? ` / ${over(learned)}` : ""}` };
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
  const seen = cheatNoticed(target);
  const behind = first(h.gated).map((x, i) => Math.max(x, seen[Math.floor(i / 10)]![i % 10]!));
  const best = raw.map((p) => Math.max(...p.map(mean)));
  rows.push(`| ${target} | ${r.name} | ${mean(best).toFixed(2)} (${h.mean.toFixed(2)}) | ${h.bars[0].toFixed(1)} (${h.range[0]![0].toFixed(1)} to ${h.range[0]![1].toFixed(1)}) | **${games(at(f, 0.5))}** (${games(at(low, 0.5))} to ${games(at(high, 0.5))}) | ${[10, 20, 40].map((n) => pc(mean(f.map((x) => +(x <= n))))).join(" / ")} | ${games(at(loose, 0.5))} | ${h.gated.toFixed(1)}: ${games(at(behind, 0.5))} | ${h.told} |`);
}
const both = (list: readonly string[], tail = ""): Reading[] => [listReading(`4. any engine on the list${tail}`, list), apartReading(`5. the list, one engine at a time${tail}`, list)];
const deepOnes = deeply.size ? [judgeReading("2. the deep check as it runs today", (m) => m.deep, false), judgeReading("2. the deep check, fitted to its own numbers", (m) => m.deep, true)] : [];
const main = [KNOWN, OURS, judgeReading("1. our judge, fitted again", (m) => m.m, true), ...deepOnes, ...both(LIST)];
for (const target of [...LIST, ...OFF.filter((e) => NEW.includes(e))]) for (const r of main) line(r, target);
for (const f of [...new Set(LIST.map(family))]) { const rest = LIST.filter((e) => family(e) !== f); for (const r of both(rest, `, without ${f}`)) for (const target of LIST.filter((e) => family(e) === f)) line(r, target); }
console.log(`Spikes in 4 games of 5. Bar: 1 honest person in 1,000 over ${CAREER} games (95% range, other honest people drawn).\n| They follow | Read by | A game adds (an honest one) | Bar | Games until half are found (at the bar's range) | Found within 10 / 20 / 40 | Half found at 4 in 1,000 | Only noticed players read, bar: half found | Over the bar per 1,000: the theory group (people) / everybody with their first 12 learned |\n|---|---|---|---|---|---|---|---|---|\n${rows.join("\n")}`);
console.log(`\n${notes.join("\n")}`);
// Is the bar one odd person's? (A cheater nobody caught among the honest would do that.)
console.log(`\nWithout the honest people who set the bar\n| Read by | The top 2 in 100 careers come from | The top person's share | Bar: everybody / without the top person / without the top 3 | Half found, ${ENGINES[0]}: the same three |\n|---|---|---|---|---|`);
for (const r of main) {
  const h = honestOf(r, ENGINES[0]);
  const cut = [...h.tops.flat()].sort((a, b) => b - a)[Math.round(h.tops.flat().length / 50)]!;
  const share = h.tops.map((v, i) => [v.filter((x) => x > cut).length, i] as const).sort((a, b) => b[0] - a[0]);
  const c = steadied(cheats(r, ENGINES[0]), TRIES).games;
  const without = [0, 1, 3].map((n) => { const out = new Set(share.slice(0, n).map((x) => x[1])); return barAt(h.tops.filter((_, i) => !out.has(i)).flat(), 0.001); });
  console.log(`| ${r.name} | ${share.filter((x) => x[0]).length} people | ${pc(share[0]![0] / share.reduce((t, x) => t + x[0], 0))} | ${without.map((x) => x.toFixed(1)).join(" / ")} | ${without.map((bar) => games(at(c.flatMap((p, i) => cheatPicks[i]!.map((x) => run(p, x, bar).first)), 0.5))).join(" / ")} |`);
}
if (deeply.size) {
  const has = all.flatMap((p) => p.games.flatMap((g) => g.places.flatMap((x) => [...x.move.values()].map((m) => +!!m.deep))));
  console.log(`\nThe deep check has a number for ${pc(mean(has))} of the moves read; our judge's stands in for the rest.`);
  // (The longer search: 1 person in 8, so only what a game holds, beside the other readings of the same games.)
  const some = all.map((p) => p.games.some((g) => g.places.some((x) => x.move.get(x.own)!.more)));
  const three = [OURS, ...deepOnes, judgeReading("3. the same search at 6 million", (m) => m.more, false), judgeReading("3. at 6 million, fitted to its own numbers", (m) => m.more, true)];
  console.log(`\nThe longer deep check, on ${some.filter(Boolean).length} people\n| Read by | An honest game | ${ENGINES.map((e) => `A spike user's, ${e}`).join(" | ")} |\n|---|---|${ENGINES.map(() => "---|").join("")}`);
  const part = (v: number[][][]) => { const x = v.filter((_, i) => some[i]).map((p) => mean(p[0]!)); const t = Array.from({ length: 300 }, () => mean(x.map(() => one(x)))).sort((a, b) => a - b); return `${mean(x).toFixed(2)} (${t[7]!.toFixed(2)} to ${t[292]!.toFixed(2)})`; };
  for (const r of three) console.log(`| ${r.name} | ${part(honest(r, ENGINES[0]))} | ${ENGINES.map((e) => part(cheats(r, e))).join(" | ")} |`);
}
