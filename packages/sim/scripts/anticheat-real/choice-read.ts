/**
 * Reads the judged games of choice.ts with the shipped 1 v 1 level and with the move-choice evidence (choice-model.ts), side by side:
 * fitted on the fit half's clean players, everything below on the held-out half. Prints rates and quantiles only, never a name.
 *
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/choice-read.ts [games=20]
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { mulberry32 } from "@chessroyale/core";
import { duelSkip, type DuelMove } from "@chessroyale/anticheat";
import { CACHE, fnv1a, groupOf } from "./common.ts";
import type { Label } from "./labels.ts";
import { allMoves, duelMove, gameInput, replaced, replay } from "./analyze.ts";
import type { Judged, Side } from "./judge.ts";
import { DELTAS, SHARES, careerEvidence, deltaPrior, gameLikelihood, logSum, personChance, type Choice, type EngineFit, type Model, type Parts, type PersonFit } from "./choice-model.ts";

const N = Number(process.argv[2] ?? 20);
/** READ_PARTS=classes,firstOnly,noStrength,results: what the move-choice read leaves out (or, results, adds). */
const PARTS: Parts = Object.fromEntries((process.env.READ_PARTS ?? "").split(",").filter(Boolean).map((k) => [k, true]));
const MIN = Number(process.env.READ_MIN ?? 5);
type Ply = { j: Judged; m: DuelMove; c: Choice; moves: string[]; alt: string[] | null };
type Game = { side: Side; judged: Judged[]; plies: Ply[] };
export type Person = { key: string; set: string; group: string; split: 0 | 1; rating: number; title: string; games: Game[] };

const read = (re: RegExp) => readdirSync(CACHE).filter((f) => re.test(f)).flatMap((f) => readFileSync(CACHE + f, "utf8").split("\n").filter(Boolean));

/** A judged ply as a choice among moves, with `move` played. */
export function choiceOf(j: Judged, m: DuelMove, rating: number, move: string): { c: Choice; moves: string[] } {
  const scored = j.scores!.slice(0, 8);
  const best = Math.max(...j.scores!.map((x) => x[1]));
  const list = scored.map(([mv, e]) => ({ mv, l: Math.max(0, (best - e) * 100) })).sort((a, b) => a.l - b.l);
  const maia = new Map(j.maia ?? []);
  const inTop = new Set(list.map((x) => x.mv));
  const rest = [...maia].filter(([mv]) => !inTop.has(mv)).map(([, p]) => p);
  const n = Math.max(0, m.legal - list.length - rest.length);
  const left = Math.max(0, 1 - [...maia.values()].reduce((a, b) => a + b, 0));
  const played = list.findIndex((x) => x.mv === move);
  return {
    moves: list.map((x) => x.mv),
    c: { loss: list.map((x) => x.l), maia: list.map((x) => maia.get(x.mv) ?? 0), rest, tail: { n, p: left }, restLoss: list.at(-1)!.l + 3, played: played < 0 ? null : played, playedMaia: maia.get(move) ?? left / Math.max(1, n), rating },
  };
}

export function load(): Person[] {
  const labels = JSON.parse(readFileSync(CACHE + "labels.json", "utf8")) as Record<string, Label>;
  const files = readdirSync(CACHE).filter((f) => /^sides.*\.jsonl$/.test(f)).map((f) => readFileSync(CACHE + f, "utf8")).join("\n");
  const sides = new Map(files.split("\n").filter(Boolean).map((l) => JSON.parse(l) as Side).map((s) => [s.key + ":" + s.g, s]));
  const alt = new Map(read(/^alt-\d+\.jsonl$/).map((l) => JSON.parse(l) as { id: string; top: Record<string, string[]> }).map((o) => [o.id, o.top]));
  const by = new Map<string, Game[]>();
  const seen = new Set<string>();
  for (const l of read(/^judged-\d+\.jsonl$/)) {
    let o: { key: string; g: string; plies: Judged[] };
    try {
      o = JSON.parse(l) as typeof o;
    } catch {
      continue;
    }
    const side = sides.get(o.key + ":" + o.g);
    if (!side || side.n >= N || seen.has(o.key + ":" + o.g)) continue;
    seen.add(o.key + ":" + o.g);
    const top = alt.get(o.key + ":" + o.g);
    const plies: Ply[] = [];
    for (const j of o.plies) {
      const m = j.m ? duelMove(side, j) : null;
      if (!m || !m.human || !j.scores || duelSkip(m) !== null) continue;
      plies.push({ j, m, ...choiceOf(j, m, side.rating, m.move), alt: top?.[j.ply] ?? null });
    }
    let a = by.get(o.key);
    if (!a) by.set(o.key, (a = []));
    a.push({ side, judged: o.plies, plies });
  }
  const out: Person[] = [];
  for (const [key, games] of by) {
    games.sort((a, b) => a.side.n - b.side.n);
    // (Only the games in a row from their first: a partial run may miss a later one.)
    const run = games.filter((g, i) => g.side.n === i);
    if (run.length < MIN) continue;
    const r = run.map((g) => g.side.rating).sort((a, b) => a - b);
    // (A key past "~" is a copy of a player read another way: the same label and half.)
    const group = groupOf(labels[key.split("~")[0]!]);
    if (!group) continue;
    out.push({ key, set: (run[0]!.side as Side & { set: string }).set, group, split: run[0]!.side.split, rating: r[Math.floor(r.length / 2)]!, title: run[0]!.side.title, games: run });
  }
  return out;
}

// ---------------- The fits (the fit half's clean players) ----------------

function fitPerson(people: Person[]): PersonFit {
  const cs = people.flatMap((p) => p.games.flatMap((g) => g.plies.map((x) => x.c)));
  const sample = cs.length > 15_000 ? cs.filter((_, i) => i % Math.ceil(cs.length / 15_000) === 0) : cs;
  const ll = (v: number[]) => sample.reduce((t, c) => t + Math.log(Math.max(1e-4, personChance(c, c.rating, { beta: [v[0]!, v[1]!], kappa: [v[2]!, v[3]!], sigma: 1 }).played)), 0) / sample.length;
  let v = [1, 0, 0, 0];
  const start = ll(v);
  let best = start;
  for (let step = 0.4; step > 0.01; step /= 2)
    for (let again = true; again; ) {
      again = false;
      for (let i = 0; i < 4; i++)
        for (const s of [step, -step]) {
          const t = [...v];
          t[i]! += s;
          const x = ll(t);
          if (x > best + 1e-7) {
            best = x;
            v = t;
            again = true;
          }
        }
    }
  const f: PersonFit = { beta: [v[0]!, v[1]!], kappa: [v[2]!, v[3]!], sigma: 150 };
  // The spread of people's own strength against their rating: the likeliest for whole players.
  const S = SHARES.length + 1;
  const m: Model = { person: f, first: FLAT, other: FLAT };
  const per = people.map((p) => DELTAS.map((d) => p.games.reduce((t, g) => t + g.plies.reduce((u, x) => u + Math.log(Math.max(1e-4, personChance(x.c, x.c.rating + d, m.person).played)), 0), 0)));
  void S;
  let bs = -Infinity;
  for (const sigma of [60, 100, 150, 200, 250, 300, 400]) {
    const pr = deltaPrior(sigma);
    const x = per.reduce((t, l) => t + logSum(l.map((y, i) => y + pr[i]!)), 0);
    if (x > bs) {
      bs = x;
      f.sigma = sigma;
    }
  }
  console.log(`person: ${sample.length} moves, log-likelihood a move Maia alone ${start.toFixed(4)}, fitted ${best.toFixed(4)}; beta ${f.beta.map((x) => x.toFixed(2))}, kappa ${f.kappa.map((x) => x.toFixed(2))}, sigma ${f.sigma}`);
  return f;
}
const FLAT: EngineFit = { rank: [0, 0, 0, 0, 0, 0, 0, 0], loss: 1, out: 0.02 };

function fitEngine(people: Person[], which: number[], name: string): EngineFit {
  const rows: { loss: number[]; k: number }[] = [];
  let out = 0;
  let n = 0;
  for (const p of people)
    for (const g of p.games)
      for (const x of g.plies)
        for (const w of which) {
          const mv = x.alt?.[w];
          if (!mv) continue;
          n++;
          const k = x.moves.indexOf(mv);
          if (k < 0) out++;
          else rows.push({ loss: x.c.loss, k });
        }
  if (!rows.length) return name === "first" ? { rank: [0, -1.2, -1.9, -2.4, -2.8, -3.1, -3.4, -3.7], loss: 2, out: 0.02 } : { rank: [-2, 0, 0, -0.9, -1.4, -1.8, -2.1, -2.4], loss: 1, out: 0.05 };
  const v = [0, 0, 0, 0, 0, 0, 0, 0, 1];
  for (let it = 0; it < 400; it++) {
    const g = v.map(() => 0);
    for (const r of rows) {
      const w = r.loss.map((l, i) => Math.exp(v[i]! - (v[8]! * Math.min(30, l)) / 10));
      const z = w.reduce((a, b) => a + b, 0);
      r.loss.forEach((l, i) => {
        const d = (i === r.k ? 1 : 0) - w[i]! / z;
        g[i]! += d;
        g[8]! -= (d * Math.min(30, l)) / 10;
      });
    }
    for (let i = 0; i < 9; i++) v[i]! += (2 * g[i]!) / rows.length;
  }
  const f = { rank: v.slice(0, 8), loss: v[8]!, out: Math.max(0.005, out / n) };
  console.log(`engine's ${name}: ${n} positions, ranks ${f.rank.map((x) => (x - f.rank[0]!).toFixed(2)).join(" ")}, loss ${f.loss.toFixed(2)}, outside ${f.out.toFixed(3)}`);
  return f;
}

// ---------------- Engine's readers planted on the held-out clean players ----------------

interface Plant {
  name: string;
  share: number;
  /** Which of the other engine's top 3 (drawn), and only where a person goes wrong. */
  pick: (r: number) => number;
  crit?: boolean;
}
const PLANTS: Plant[] = [
  { name: "engine's 1st, every move", share: 1, pick: () => 0 },
  { name: "engine's 1st, 50% of moves", share: 0.5, pick: () => 0 },
  { name: "engine's 1st, 40% of moves", share: 0.4, pick: () => 0 },
  { name: "engine's 1st, 30% of moves", share: 0.3, pick: () => 0 },
  { name: "engine's 1st, 20% of moves", share: 0.2, pick: () => 0 },
  { name: "engine's 1st, critical moments", share: 1, pick: () => 0, crit: true },
  { name: "engine's top 3 at random, every move", share: 1, pick: (r) => Math.floor(r * 3) },
  { name: "engine's top 3 at random, 50%", share: 0.5, pick: (r) => Math.floor(r * 3) },
  { name: "engine's 2nd or 3rd, every move", share: 1, pick: (r) => 1 + Math.floor(r * 2) },
];

function planted(p: Person, k: Plant, seed: number): Person {
  const rnd = mulberry32(seed);
  return {
    ...p,
    games: p.games.map((g) => {
      const plies = g.plies.map((x): Ply => {
        const a = rnd();
        const b = rnd();
        if (a >= k.share || (k.crit && 1 - x.m.human![0] - x.m.human![1] < 0.5)) return x;
        const src = x.alt ?? (process.env.READ_JUDGE ? x.moves : null);
        const mv = src?.[Math.min(k.pick(b), src.length - 1)];
        const nm = mv ? replaced(g.side, x.j, mv) : null;
        if (!mv || !nm) return x;
        return { ...x, m: nm, ...choiceOf(x.j, nm, g.side.rating, mv) };
      });
      if (!PARTS.results) return { ...g, plies };
      // (Their results drawn as someone that much stronger than their rating: 600 points on every move, less than the model assumes.)
      const n = g.plies.filter((x, i) => x !== plies[i]).length / Math.max(1, plies.length);
      const e = 1 / (1 + 10 ** ((g.side.opp - g.side.rating - 600 * Math.max(n, k.share === 1 && !k.crit ? 1 : 0)) / 400));
      return { ...g, plies, side: { ...g.side, score: rnd() < e ? 1 : 0 } };
    }),
  };
}

// ---------------- Both reads ----------------

export interface Read {
  /** The first game at review by the shipped level (its index; null: never), and the new evidence after each game. */
  today: number | null;
  watch: number | null;
  ev: number[];
  /** The shipped level's nearest approach to a review: the highest of each number over its bar. */
  near: number;
}
function readPerson(p: Person, m: Model, prior: number[]): Read {
  const r = replay(p.games.map((g) => gameInput(g.side, mergeMoves(g))));
  return { today: r.review, watch: r.watch, near: Math.max(r.fastMax / 8, r.runMax / 14), ev: careerEvidence(p.games.map((g) => gameLikelihood(g.plies.map((x) => x.c), m, PARTS, { score: g.side.score, rating: g.side.rating, opp: g.side.opp })), prior) };
}
/** The game's checked moves with the counted ones as they now stand (planted or not). */
function mergeMoves(g: Game): DuelMove[] {
  const now = new Map(g.plies.map((x) => [x.m.ply, x.m]));
  return allMoves(g.side, g.judged).map((m) => now.get(m.ply) ?? m);
}

const q = (x: number[], p: number) => [...x].sort((a, b) => a - b)[Math.min(x.length - 1, Math.floor(p * x.length))] ?? NaN;

function main(): void {
  const all = load();
  const clean = all.filter((p) => p.group === "clean" && p.set === "R");
  const others = [["improvers", "I"], ["new accounts", "N"], ["rated 200 under their strength", "U"]].map(([name, set]) => ({ name: name!, people: all.filter((p) => p.group === "clean" && p.set === set) }));
  const fit = clean.filter((p) => p.split === 0);
  const held = clean.filter((p) => p.split === 1);
  const marked = all.filter((p) => p.group !== "clean");
  console.log(`clean: ${fit.length} to fit, ${held.length} held out; marked ${marked.length}; games a player ${(all.reduce((t, p) => t + p.games.length, 0) / all.length).toFixed(1)}, counted moves a game ${(clean.reduce((t, p) => t + p.games.reduce((u, g) => u + g.plies.length, 0), 0) / clean.reduce((t, p) => t + p.games.length, 0)).toFixed(1)}`);
  const person = fitPerson(fit);
  const m: Model = { person, first: fitEngine(fit, [0], "first"), other: fitEngine(fit, [1, 2], "2nd or 3rd") };
  const prior = deltaPrior(person.sigma);
  const maxEv = (r: Read) => Math.max(...r.ev);
  const rf = fit.map((p) => readPerson(p, m, prior));
  const rh = held.map((p) => readPerson(p, m, prior));
  const rm = marked.map((p) => readPerson(p, m, prior));
  for (const [name, rs, ps] of [["fit", rf, fit], ["held out", rh, held]] as const) {
    const e = rs.map(maxEv);
    console.log(`${name}: reviewed today ${rs.filter((r) => r.today !== null).length} of ${rs.length}; new evidence median ${q(e, 0.5).toFixed(2)}, 90th ${q(e, 0.9).toFixed(2)}, 95th ${q(e, 0.95).toFixed(2)}, highest ${[...e].sort((a, b) => b - a).slice(0, 5).map((x) => x.toFixed(2)).join(" ")}; past 2400: ${ps.filter((p) => p.rating >= 2380).length}, highest ${Math.max(...rs.filter((_, i) => ps[i]!.rating >= 2380).map(maxEv)).toFixed(2)}; today's nearest to its bars ${[...rs].map((r) => r.near).sort((a, b) => b - a).slice(0, 4).map((x) => x.toFixed(2)).join(" ")}`);
  }
  const bars = (process.env.READ_BARS ?? "3,4,5,6,7").split(",").map(Number);
  const line = (name: string, rs: Read[], honest = false) => {
    const by = (f: (r: Read) => number | null, k: number) => rs.filter((r) => { const i = f(r); return i !== null && i < k; }).length;
    const at = (b: number) => (r: Read) => { const i = r.ev.findIndex((x) => x >= b); return i < 0 ? null : i; };
    const cell = (f: (r: Read) => number | null) => (honest ? [N] : [3, 10, N]).map((k) => (honest ? `${by(f, k)}` : `${Math.round((100 * by(f, k)) / rs.length)}%`)).join("/");
    console.log(`| ${name} | ${rs.length} | ${cell((r) => r.today)} | ${bars.map((b) => cell(at(b))).join(" | ")} |`);
  };
  console.log(`\n| who | players | today | ${bars.map((b) => `new, bar ${b}`).join(" | ")} |\n|---|---|---|${bars.map(() => "---|").join("")}`);
  line("clean, fit half (count)", rf, true);
  line("clean, held out (count)", rh, true);
  for (const o of others) if (o.people.length) line(o.name + " (count)", o.people.map((p) => readPerson(p, m, prior)), true);
  line("marked (count)", rm, true);
  const ready = held.filter((p) => process.env.READ_JUDGE || p.games.every((g) => g.plies.every((x) => x.alt)));
  const dump: Record<string, Read[]> = { fit: rf, held: rh, marked: rm };
  for (const [name, ps] of [["under 2380", ready.filter((p) => p.rating < 2380)], ["2380 and over", ready.filter((p) => p.rating >= 2380)]] as const) {
    if (!ps.length) continue;
    for (const [i, k] of PLANTS.entries()) {
      const rs = ps.map((p) => readPerson(planted(p, k, (fnv1a(p.key) % 1e6) + 7919 * i), m, prior));
      dump[`${name}: ${k.name}`] = rs;
      line(`${name}: ${k.name}`, rs);
    }
  }
  writeFileSync(CACHE + "choice-read.json", JSON.stringify({ m, dump, ratings: { fit: fit.map((p) => p.rating), held: held.map((p) => p.rating) } }));
}
if (existsSync(CACHE + "sides.jsonl") && process.argv[1]?.endsWith("choice-read.ts")) main();
