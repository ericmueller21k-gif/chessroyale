/**
 * Spikes (a run of an engine's moves in game after game) and an engine on 3 moves in 10: what version 1 finds of them, how much there is to
 * find at best, and three simple ideas beside it (notes/briefs/spikes.md, step 1). Measuring only: no live rule reads this file.
 *   FILES=<folder> KEY=<key.pem> OUT=<folder> npx tsx packages/sim/scripts/anticheat-real/spikes.ts [check | one of PARTS]
 * With no part: every part, each in shares side by side, then the tables. DRAWS: careers a person and kind.
 *
 * Who: spikes-people.ts. A cheater is one of them with an engine's first choice put in where the kind says, in the positions they reached
 * themselves; a career draws its games again and again from the 10 to 12 they have. A spike is 2 to 8 of their OWN moves in a row (each
 * length as likely), anywhere past the book; those of its moves version 1 can't read (lost, forced) are played and never seen.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, duelMoveOdds, duelOdds, type DuelGameInput, type DuelMove, type DuelSettings } from "@chessroyale/anticheat";
import { rndOf } from "./release-options.ts";
import { ENGINES, gapsSeen, none, people, spike, type Engine, type Person, type PersonGame, type Plan } from "./spikes-people.ts";

const d = FAIRPLAY.duel;
const OUT = process.env.OUT ?? "spikes-out";
const DRAWS = Number(process.env.DRAWS ?? 4);
const SHARES = Number(process.env.SHARES ?? 16);

/** The own move that is a game's ninth readable one: a run from there on can't be taken for a learned opening by version 1's own cut. */
const ninth = (g: PersonGame) => g.spots[d.odds.late.after]?.at ?? g.to;
export const KINDS: [string, Plan][] = [
  ["spikes of 2 to 8, 4 games in 5", spike(0.8)],
  ["spikes of 2 to 8, half the games", spike(0.5)],
  ["the best move on 3 moves in 10", (_, rnd) => () => rnd() < 0.3],
  ["spikes of 2 to 4, 4 games in 5", spike(0.8, 2, 4)],
  ["spikes of 6 to 8, 4 games in 5", spike(0.8, 6, 8)],
  ["spikes of 2 to 8 in their first 8, 4 games in 5", spike(0.8, 2, 8, (g) => g.from, (g) => Math.min(g.to, g.from + 7))],
  ["spikes of 2 to 8 after their first 8, 4 games in 5", spike(0.8, 2, 8, ninth)],
  ["the best move always (a check on the script)", () => () => true],
];
const OWN = "their own moves";
/** The same places, with a person's moves put in and not an engine's: what the putting in does by itself. */
const PERSON: [string, Plan][] = [["3 moves in 10 drawn as a person's (a check)", KINDS[2]![1]], ["spikes drawn as a person's (a check)", KINDS[0]![1]]];

/** A game as somebody played it: its readable moves, and for the best case whether each was the engine's own first choice there. */
type Played = { moves: DuelMove[]; at: number[]; match: boolean[]; from: number; to: number };
function play(g: PersonGame, engine: Engine | null, by: (at: number, i: number) => boolean): Played {
  const moves = g.spots.map((x, i) => (engine && x.best && by(x.at, i) ? x.best[engine] : x.own));
  return { moves, at: g.spots.map((x) => x.at), match: g.spots.map((x, i) => !!engine && !!x.best && moves[i]!.move === x.best[engine].move), from: g.from, to: g.to };
}
const drawn = (g: PersonGame, by: (at: number, i: number) => boolean, rnd: () => number): Played => ({ moves: g.spots.map((x, i) => (by(x.at, i) ? x.person(rnd()) : x.own)), at: g.spots.map((x) => x.at), match: [], from: g.from, to: g.to });
const learned = (g: PersonGame, n: number): Played => ({ moves: g.spots.map((x, i) => (i < n ? x.learned : x.own)), at: g.spots.map((x) => x.at), match: [], from: g.from, to: g.to });

// --- version 1 -----------------------------------------------------------------------------------------------------------------
const AT = [5, 10, 20, 40];
const input = (moves: DuelMove[], n: number): DuelGameInput => ({ id: String(n), at: n * 3_600_000, moves, deep: moves, source: "devices", score: 0.5, rating: 1500, opp: 1500, rd: 60, level: 1620, above: false });
/** The game version 1 pools a career after, by every check, at these settings. */
function pooled(games: readonly Played[], s: DuelSettings): number | null {
  const all: DuelGameInput[] = [];
  for (let n = 1; n <= games.length; n++) { all.unshift(input(games[n - 1]!.moves, n)); if (duelLevel(all, 1500, n * 3_600_000 + 1, s).level === "review") return n; }
  return null;
}
/** A career read after each game as the live check reads it: the first game it's noticed at, and the one it's pooled after, by every check and by the odds alone (null: not within). */
function v1(games: readonly Played[]): { noticed: number | null; pooled: number | null; odds: number | null } {
  const all: DuelGameInput[] = [];
  let noticed: number | null = null;
  let odds: number | null = null;
  let pool: number | null = null;
  for (let n = 1; n <= games.length; n++) {
    all.unshift(input(games[n - 1]!.moves, n));
    const o = duelOdds(all.slice(0, d.windowGames), [], d);
    if (o.noticed) noticed ??= n;
    if (o.cross) odds ??= n;
    if (pool !== null) continue;
    // (A review is the pool: packages/anticheat decide.ts.)
    if (duelLevel(all, 1500, n * 3_600_000 + 1, d).level === "review") pool = n;
  }
  return { noticed, pooled: pool, odds };
}

// --- a game's evidence ---------------------------------------------------------------------------------------------------------
const MIXED = { ...d, odds: { ...d.odds, fit: d.odds.mix.fit } } as unknown as DuelSettings;
/** Each readable move's odds, an engine's over the person's (natural log): by version 1's two readings. */
const judged = (p: Played, s: DuelSettings = d) => p.moves.map((m) => duelMoveOdds(m, m.humanPlayed, s) ?? 0);
/** The same for somebody who knew the engine and its settings: its first choice or not, over Maia's chance of the move (never under 1 in 100). Nothing can read moves better. */
const known = (p: Played) => p.moves.map((m, i) => Math.log(0.02 + 0.98 * (p.match[i] ? 1 / Math.max(0.01, m.humanPlayed ?? 0.01) : 0)));
const LENGTHS = [2, 3, 4, 5, 6, 7, 8];
/** Every place a run could stand: its odds, each length the same weight and each place of a length. */
function places(p: Played, v: readonly number[]): { sum: number; weight: number }[] {
  const own = Math.max(1, p.to - p.from + 1);
  const upTo = new Array<number>(own + 1).fill(0);
  p.at.forEach((at, i) => { upTo[at - p.from + 1]! += v[i]!; });
  for (let i = 1; i <= own; i++) upTo[i]! += upTo[i - 1]!;
  return LENGTHS.flatMap((length) => {
    const of = Math.max(1, own - length + 1);
    return Array.from({ length: of }, (_, s) => ({ sum: upTo[Math.min(own, s + length)]! - upTo[s]!, weight: 1 / LENGTHS.length / of }));
  });
}
/** A spike somewhere in `share` of the games, against no engine at all. */
const spikeStory = (p: Played, v: readonly number[], share: number) => Math.log(1 - share + share * places(p, v).reduce((t, x) => t + x.weight * Math.exp(x.sum), 0));
const bestRun = (p: Played, v: readonly number[]) => Math.max(...places(p, v).map((x) => x.sum));
/** An engine on `share` of the moves, each move by itself. */
const partStory = (v: readonly number[], share: number) => v.reduce((t, x) => t + Math.log(1 - share + share * Math.exp(x)), 0);

/** Each number three ways: every readable move, and only those past a game's first 4 or 8 (an opening learned at home looks like an engine's). */
export const CUTS = [0, 4, 8];
/**
 * What is kept of a game, each number summed over games later. `k`: the best case (the engine known); `j`: by our judge's numbers, as
 * version 1 has them, one a cut (`run`, the best run's odds, with the moves it was found in: `left`).
 */
export type Kept = { k80: number; k50: number; k30: number; j80: number[]; j50: number[]; j30: number[]; run: number[]; left: number[]; all: [number, number]; late: [number, number]; n: number; nLate: number };
/** A game without its first `n` readable moves. */
const past = (p: Played, n: number): Played => ({ ...p, moves: p.moves.slice(n), at: p.at.slice(n), match: p.match.slice(n), from: n ? (p.at[n] ?? p.to) : p.from });
function keep(p: Played): Kept {
  const [k, j, x] = [known(p), judged(p), judged(p, MIXED)];
  const sum = (v: readonly number[], from = 0) => v.slice(from).reduce((t, y) => t + y, 0);
  const a = d.odds.late.after;
  const cut = (f: (q: Played, v: readonly number[]) => number) => CUTS.map((n) => (j.length > n ? f(past(p, n), j.slice(n)) : 0));
  return { k80: spikeStory(p, k, 0.8), k50: spikeStory(p, k, 0.5), k30: partStory(k, 0.3), j80: cut((q, v) => spikeStory(q, v, 0.8)), j50: cut((q, v) => spikeStory(q, v, 0.5)), j30: cut((_, v) => partStory(v, 0.3)), run: cut(bestRun), left: cut((_, v) => v.length), all: [sum(j), sum(x)], late: [sum(j, a), sum(x, a)], n: j.length, nLate: Math.max(0, j.length - a) };
}

// --- the shares ----------------------------------------------------------------------------------------------------------------
const ONCE = "no game twice";
type Row = { games?: number; who: string; set: string; level: number; engine: string; kind: string; noticed: number | null; pooled: number | null; odds: number | null };
/** One person's games kept as numbers: careers are drawn from these by spikes-read.ts. */
export type Games = { who: string; set: string; kinds: string[]; level: number; engine: string; kind: string; games: Kept[] };
/** One career: version 1 as it stands and with its two-game bars `RAISE` higher (room for an idea at the same honest rate), and its games' numbers. */
export type Career = { who: string; set: string; kinds: string[]; level: number; engine: string; kind: string; now: number | null; raised: number | null; picks?: number[]; games?: Kept[] };
const RAISE = Number(process.env.RAISE ?? 1.5);
const HIGHER = { ...d, odds: { ...d.odds, bars: d.odds.bars.map((b) => b + RAISE), mix: { ...d.odds.mix, bars: d.odds.mix.bars.map((b) => b && b + RAISE) } } } as unknown as DuelSettings;
const PARTS = ["v1", "games", "beside", "learned"] as const;
const file = (part: string, slot: number) => `${OUT}/${part}-${slot}.jsonl`;
const withChoices = (p: Person) => ({ ...p, games: p.games.filter((g) => g.spots.length && g.spots.every((x) => x.best)) });

const short = (_: string, v: unknown) => (typeof v === "number" ? Math.round(v * 1e3) / 1e3 : v);
function share(part: string, slot: number): void {
  const rnd = rndOf(7000 + slot);
  const one = <T>(v: readonly T[]): T => v[Math.floor(rnd() * v.length)]!;
  const all = people();
  // (GROUPS: only honest people of these kinds, in their own games: many more careers of the few.)
  const groups = process.env.GROUPS?.split(",");
  const mine = all.filter((p) => !groups || p.kinds.some((k) => groups.includes(k))).filter((_, i) => i % SHARES === slot);
  const out: string[] = [];
  for (const p of mine) {
    const own = p.games.filter((g) => g.spots.length);
    const c = withChoices(p);
    // (Under 10 different games, the same odd game comes back too often: version 1 found twice as many 4-in-5 spike users by game 20 drawing from 6 games as from 12.)
    const cheats = c.games.length >= 10 && !groups;
    const head = { who: p.id, set: p.set, level: p.level };
    if (part === "v1") {
      const career = (games: readonly PersonGame[], engine: Engine | null, plan: Plan, of = 40) => v1(Array.from({ length: of }, () => { const g = one(games); return play(g, engine, plan(g, rnd)); }));
      // (Nothing drawn: each honest person's games once, in their real order; and the three main kinds, 10 games with none twice.)
      if (own.length >= 6) out.push(JSON.stringify({ ...head, engine: "", kind: `in their real order, ${ONCE}`, games: own.length, ...v1(own.map((g) => play(g, null, none))) }));
      if (cheats) for (const engine of ENGINES) for (const [kind, plan] of KINDS.slice(0, 3)) for (let i = 0; i < DRAWS; i++) out.push(JSON.stringify({ ...head, engine, kind: `${kind}, ${ONCE}`, ...v1(c.games.map((g) => [rnd(), g] as const).sort((a, b) => a[0] - b[0]).slice(0, 10).map(([, g]) => play(g, engine, plan(g, rnd)))) } satisfies Row));
      if (own.length >= 6) for (let i = 0; i < DRAWS; i++) out.push(JSON.stringify({ ...head, engine: "", kind: OWN, ...career(own, null, () => none) } satisfies Row));
      if (cheats) for (const engine of ENGINES) for (const [kind, plan] of KINDS) for (let i = 0; i < DRAWS; i++) out.push(JSON.stringify({ ...head, engine, kind, ...career(c.games, engine, plan) } satisfies Row));
    } else if (part === "learned") {
      // (Version 1 on honest people with an opening learned at home: our judge's best on a game's first `n` readable moves, in `often` of their games.)
      if (own.length >= 6) for (const often of [1, 0.25]) for (const n of [8, 10, 12]) for (let i = 0; i < DRAWS; i++) out.push(JSON.stringify({ who: p.id, often, n, pooled: pooled(Array.from({ length: 100 }, () => { const g = one(own); return rnd() < often ? learned(g, n) : play(g, null, none); }), d) !== null }));
    } else if (part === "beside") {
      const row = (r: Omit<Career, "who" | "set" | "kinds" | "level">) => out.push(JSON.stringify({ ...head, kinds: p.kinds, ...r } satisfies Career, short));
      const both = (games: readonly Played[]) => { const now = pooled(games, d); return { now, raised: now === null ? null : pooled(games, HIGHER) }; };
      if (own.length >= 6) for (let i = 0; i < DRAWS; i++) { const picks = Array.from({ length: 100 }, () => Math.floor(rnd() * own.length)); row({ engine: "", kind: OWN, ...both(picks.map((n) => play(own[n]!, null, none))), picks }); }
      if (cheats) for (const engine of ENGINES) for (const [kind, plan] of KINDS.slice(0, 3)) for (let i = 0; i < DRAWS; i++) { const games = Array.from({ length: 40 }, () => { const g = one(c.games); return play(g, engine, plan(g, rnd)); }); row({ engine, kind, ...both(games), games: games.map(keep) }); }
    } else {
      const put = (engine: string, kind: string, games: Kept[]) => out.push(JSON.stringify({ ...head, kinds: p.kinds, engine, kind, games } satisfies Games, short));
      if (own.length >= 6) {
        put("", OWN, own.map((g) => keep(play(g, null, none))));
        for (const n of [4, 8]) put("", `first ${n} readable moves learned`, own.map((g) => keep(learned(g, n))));
      }
      if (cheats) for (const engine of ENGINES) {
        // (Honest, and known the engine: how often a person finds its first choice by themselves.)
        put(engine, OWN, c.games.map((g) => keep(play(g, engine, none))));
        if (engine === ENGINES[0]) for (const [kind, plan] of PERSON) put("", kind, c.games.flatMap((g) => Array.from({ length: 12 }, () => keep(drawn(g, plan(g, rnd), rnd)))));
        for (const [kind, plan] of KINDS) put(engine, kind, c.games.flatMap((g) => Array.from({ length: 12 }, () => keep(play(g, engine, plan(g, rnd))))));
      }
    }
  }
  writeFileSync(file(part, slot), out.join("\n") + "\n");
}

function groupBy<T>(v: readonly T[], of: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of v) (m.get(of(x)) ?? m.set(of(x), []).get(of(x))!).push(x);
  return m;
}
const pc = (v: number) => `${v.toFixed(v && v < 9.95 ? 1 : 0)}%`;
function v1Tables(): void {
  const rows = Array.from({ length: SHARES }, (_, i) => readFileSync(file("v1", i), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row)).flat();
  const rnd = rndOf(5);
  const part = (v: readonly Row[], f: (r: Row) => number | null, n: number) => (100 * v.filter((r) => (f(r) ?? Infinity) <= n).length) / Math.max(1, v.length);
  const range = (v: readonly Row[], f: (r: Row) => number | null, n: number) => {
    const by = [...groupBy(v, (r) => r.who).values()].map((x) => part(x, f, n));
    const s = Array.from({ length: 1000 }, () => by.reduce((t) => t + by[Math.floor(rnd() * by.length)]!, 0) / by.length).sort((a, b) => a - b);
    return `${Math.round(s[25]!)} to ${Math.round(s[974]!)}`;
  };
  const cells = (v: readonly Row[], f: (r: Row) => number | null) => AT.map((n) => pc(part(v, f, n))).join(" / ");
  console.log(`\nVersion 1, within ${AT.join(" / ")} games\n| Engine | They play | People | Noticed | Pooled | Pooled within 20, 95% range | Within 40 | By the two-game rule's odds alone |\n|---|---|---|---|---|---|---|---|`);
  for (const [key, v] of groupBy(rows, (r) => `${r.engine || "–"} | ${r.kind}`)) console.log(`| ${key} | ${new Set(v.map((r) => r.who)).size} | ${cells(v, (r) => r.noticed)} | ${cells(v, (r) => r.pooled)} | ${range(v, (r) => r.pooled, 20)} | ${range(v, (r) => r.pooled, 40)} | ${cells(v, (r) => r.odds)} |`);
  const real = rows.filter((r) => r.games);
  console.log(`\nHonest people once through, in their real order: ${real.length} people, ${real.reduce((t, r) => t + r.games!, 0)} games; ${real.filter((r) => r.pooled).length} pooled, ${real.filter((r) => r.odds).length} by the two-game rule's odds, ${real.filter((r) => r.noticed).length} noticed`);
  const BANDS = [0, 1200, 1500, 1800, 2100, 9999];
  console.log(`\nBy rating, both engines: pooled within ${AT.join(" / ")}\n| They play | ${BANDS.slice(1).map((b, i) => (b > 9000 ? `${BANDS[i]} and up` : `${BANDS[i]} to ${b - 1}`)).join(" | ")} |\n|---|${BANDS.slice(1).map(() => "---|").join("")}`);
  for (const [kind] of KINDS.slice(0, 3)) console.log(`| ${kind} | ${BANDS.slice(1).map((b, i) => { const v = rows.filter((r) => r.kind === kind && r.level >= BANDS[i]! && r.level < b); return `${cells(v, (r) => r.pooled)} (${new Set(v.map((r) => r.who)).size})`; }).join(" | ")} |`);
}

const [step, slot] = [process.argv[2], Number(process.argv[3])];
if (step === "check") {
  // (Counts alone.)
  const all = people();
  console.log("| Set | People | With 6 or more games | Their games | Readable moves a game, median | Own moves past the book, median | People with both engines' choices in 10 or more games |\n|---|---|---|---|---|---|---|");
  for (const [set, v] of groupBy(all, (p) => p.set)) {
    const g = v.flatMap((p) => p.games);
    const mid = (x: number[]) => x.sort((a, b) => a - b)[x.length >> 1];
    console.log(`| ${set} | ${v.length} | ${v.filter((p) => p.games.filter((x) => x.spots.length).length >= 6).length} | ${g.length} | ${mid(g.map((x) => x.spots.length))} | ${mid(g.map((x) => x.to - x.from + 1))} | ${v.filter((p) => withChoices(p).games.length >= 10).length} |`);
  }
  console.log(`${gapsSeen()} positions whose engines' choice our judge has no score for (their games aren't used for cheaters)`);
} else if (step && slot >= 0) share(step, slot);
else {
  mkdirSync(OUT, { recursive: true });
  const parts = step ? [step] : [...PARTS];
  const left = parts.flatMap((p) => Array.from({ length: SHARES }, (_, i) => [p, String(i)] as const)).filter(([p, i]) => !existsSync(file(p, Number(i))));
  const failed: string[] = [];
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), left.length) }, async () => {
    for (let x = left.shift(); x; x = left.shift()) {
      const args = [...process.execArgv, process.argv[1]!, ...x];
      if ((await new Promise((done) => spawn(process.execPath, args, { stdio: "inherit" }).on("close", done))) !== 0) failed.push(x.join(" "));
    }
  }));
  if (failed.length) throw new Error(`stopped: ${failed.join(", ")}`);
  if (parts.includes("v1")) v1Tables();
  if (parts.includes("learned")) {
    const rows = Array.from({ length: SHARES }, (_, i) => readFileSync(file("learned", i), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as { often: number; n: number; pooled: boolean })).flat();
    console.log("Version 1, honest people with openings learned at home: pooled per 1,000 over 100 games\n| Readable moves learned | In every game | In 1 game of 4 |\n|---|---|---|");
    for (const n of [8, 10, 12]) console.log(`| the first ${n} | ${[1, 0.25].map((often) => { const v = rows.filter((r) => r.n === n && r.often === often); return `${((1000 * v.filter((r) => r.pooled).length) / v.length).toFixed(0)} (${v.length} careers)`; }).join(" | ")} |`);
  }
}
