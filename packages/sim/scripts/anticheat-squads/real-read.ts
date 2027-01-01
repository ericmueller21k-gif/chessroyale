/**
 * The Squads reading on real people's moves (real.ts judge), beside the same moves priced by Maia (nothing here ships). Engine users are the
 * same people with the full network's first choice in place of some of their moves (another engine's than the judge's).
 *
 *   npx tsx packages/sim/scripts/anticheat-squads/real-read.ts <judged.jsonl>... [--but <a file whose players are left out>]
 */
import { readFileSync } from "node:fs";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { SQUADS_LATER, flatPosition, duelExpected, duelHonest, duelMoveRatio, duelOutcome, duelScoredClasses, matchSignals, skipReason, type DuelMove, squadsEvidence, squadsTally, type FairMove } from "@chessroyale/anticheat";
import type { RealMove } from "./real.ts";

const rng = mulberry32(77);
const load = (fs: string[]) => fs.flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as RealMove));
const [files, but] = [process.argv.slice(2).filter((f, i, a) => f !== "--but" && a[i - 1] !== "--but"), process.argv[process.argv.indexOf("--but") + 1]!];
const used = new Set(process.argv.includes("--but") ? load([but]).map((r) => r.p) : []);
const rows = load(files).filter((r) => !used.has(r.p));
const by = new Map<number, RealMove[]>();
for (const r of rows) by.set(r.p, [...(by.get(r.p) ?? []), r]);

interface Read {
  fair: FairMove;
  counted: boolean;
  /** How much likelier an engine user is to play it than a person at their rating + 120, by Maia. */
  ratio: number;
  /** Maia's and the tally's chances of [near the best, good, a mistake], and what was played. */
  maia: number[];
  shape: number[];
  kind: number;
  outcome: number;
}
/** A move as Squads would store it, `move` in the real one's place. */
function asRead(r: RealMove, move = r.move): Read {
  const scored = new Map(r.top);
  if (!scored.has(r.move)) scored.set(r.move, r.mine);
  const high = Math.max(...scored.values());
  const list = [...scored].map(([m, e]) => ({ m, loss: Math.max(0, (high - e) * 100) })).sort((a, b) => a.loss - b.loss);
  const judge = r.top.map(([, e]) => Math.max(0, (high - e) * 100)).sort((a, b) => a - b);
  const best = list[0]!.m;
  const loss = Math.round((list.find((x) => x.m === move)?.loss ?? judge.at(-1)!) * 100) / 100;
  const classes = duelScoredClasses([...scored].map(([m, expected]) => ({ move: m, expected })));
  const fair: FairMove = {
    ply: r.ply, fen: "", move, best, loss, bestExp: high, near: judge.filter((l) => l <= FAIRPLAY.signals.nearPoints).length, gap: judge[1] ?? null,
    crowd: 0, crowdFound: 0, thinkMs: 0, away: 0, legal: r.legal, ...(r.last && best.slice(2, 4) === r.last ? { recapture: true } : {}),
  };
  const sum = (ms: string[]) => r.h.reduce((t, [m, p]) => t + (ms.includes(m) ? p : 0), 0) / r.h.reduce((t, x) => t + x[1], 0);
  const level = Math.min(2500, Math.max(1000, r.elo + 120));
  const d: DuelMove = { ply: r.ply, move, best, loss, rank: loss === 0 ? 1 : 2, bestExp: high, gap: fair.gap, near: classes.near.length, legal: r.legal, thinkMs: 0, human: [sum(classes.near), sum(classes.good)] };
  const gap = fair.gap ?? 0;
  const near = gap <= 1 ? 2 : 1;
  return {
    fair, counted: skipReason(fair) === null && fair.gap !== null, ratio: duelMoveRatio(d, level).ratio, maia: [d.human![0], d.human![1], 1 - d.human![0] - d.human![1]],
    shape: duelHonest({ gap, near }, duelExpected(r.elo)), kind: gap >= FAIRPLAY.duel.hardGap ? 2 : near - 1, outcome: duelOutcome({ rank: d.rank, loss }),
  };
}
const people = [...by.entries()].map(([p, rs]) => ({ p, elo: rs[0]!.elo, rs, own: rs.map((r) => asRead(r)), engine: rs.map((r) => asRead(r, r.e)) }));
const enough = people.filter((p) => p.own.filter((m) => m.counted).length >= 20);
console.log(`${people.length} players, ${rows.length} moves, ${people.reduce((t, p) => t + p.own.filter((m) => m.counted).length, 0)} counted; ${enough.length} players with 20 or more (middle ${[...enough].map((p) => p.own.filter((m) => m.counted).length).sort((a, b) => a - b)[enough.length >> 1]})`);

console.log("\nReal people's picks against the chances, % near the best / good / mistake\nrating | position | picks | played | the tally's | Maia's at +120");
for (const [lo, hi] of [[0, 1400], [1400, 1800], [1800, 2200], [2200, 9999]] as const)
  for (const kind of [0, 1, 2]) {
    const ms = people.filter((p) => p.elo >= lo && p.elo < hi).flatMap((p) => p.own.filter((m) => m.counted && m.kind === kind));
    if (!ms.length) continue;
    const pct = (f: (m: Read, k: number) => number) => [0, 1, 2].map((k) => ((100 * ms.reduce((t, m) => t + f(m, k), 0)) / ms.length).toFixed(0)).join("/");
    console.log(`${lo}-${hi} | ${["one best", "two as good", "hard"][kind]} | ${ms.length} | ${pct((m, k) => (m.outcome === k ? 1 : 0))} | ${pct((m, k) => m.shape[k]!)} | ${pct((m, k) => m.maia[k]!)}`);
  }

// Today's live score on the same moves (fairplay.ts matchSignals, no crowd), 20 counted picks a match: as it is, and without flat positions.
const scores = (flat: boolean, q = 0) =>
  enough.flatMap((p) => {
    const ms = p.own.map((m, i) => (rng() < q ? p.engine[i]! : m)).filter((m) => m.counted && (flat || !flatPosition(m.fair)));
    return Array.from({ length: Math.floor(ms.length / 20) }, (_, k) => matchSignals(ms.slice(k * 20, k * 20 + 20).map((m) => m.fair), p.elo).score);
  });
for (const flat of [true, false]) {
  const s = scores(flat);
  console.log(`${flat ? "\nToday's live score" : "The same without flat positions"}: ${s.length} matches of 20 counted picks; ${s.filter((x) => x >= 3).length} at watch (3), ${s.filter((x) => x >= 8).length} at review (8); highest ${Math.max(...s).toFixed(1)}`);
  for (const q of [1, 0.5, 0.3]) {
    const e = scores(flat, q);
    console.log(`  engine on ${q * 100}% of picks: ${((100 * e.filter((x) => x >= 3).length) / e.length).toFixed(0)}% at watch, ${((100 * e.filter((x) => x >= 8).length) / e.length).toFixed(0)}% at review`);
  }
}

const SHARES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const shareEvidence = (rs: readonly number[]) => {
  const logs = SHARES.map((p) => rs.reduce((t, r) => t + Math.log(1 + p * (r - 1)), 0));
  const top = Math.max(...logs);
  return top + Math.log(logs.reduce((t, x) => t + Math.exp(x - top), 0) / logs.length);
};
const WAYS = ["match scores", "tally, any level", "tally, any level + later", "tally, rating known", "tally, rating known + later", "Maia's prices", "Maia's prices + later"];
/** Every way's highest value over a player's matches so far (20 counted picks a match, as the simulation's Squads averages), after each look. */
function look(ms: readonly Read[], elo: number, matches: number): number[] {
  const counted = ms.filter((m) => m.counted);
  const best = WAYS.map(() => 0);
  const ev: number[] = [];
  const perfs: number[] = [];
  let t = new Array<number>(18).fill(0);
  for (let m = 1; m <= matches && m * 20 <= counted.length; m++) {
    const now = counted.slice((m - 1) * 20, m * 20);
    const s = matchSignals(now.map((x) => x.fair), perfs.length ? [...perfs].sort((a, b) => a - b)[perfs.length >> 1]! : elo);
    ev.push(Math.exp(s.evidence));
    perfs.push(s.perf!);
    t = squadsTally(now.map((x) => x.fair)).map((n, i) => n + t[i]!);
    const all = t.slice(0, 9).map((n, i) => n + t[9 + i]!);
    const later = t.slice(9);
    const [a, k, r] = [squadsEvidence(all), squadsEvidence(all, elo + 120), shareEvidence(counted.slice(0, m * 20).map((x) => x.ratio))];
    [shareEvidence(ev), a, Math.min(a, squadsEvidence(later)), k, Math.min(k, squadsEvidence(later, elo + 120)), r, Math.min(r, shareEvidence(counted.slice(0, m * 20).filter((x) => x.fair.ply >= SQUADS_LATER).map((x) => x.ratio)))].forEach((v, i) => (best[i] = Math.max(best[i]!, v)));
  }
  return best;
}
const plant = (p: (typeof people)[number], q: number) => p.own.map((m, i) => (rng() < q ? p.engine[i]! : m));
const prepare = (p: (typeof people)[number], k: number) => {
  const n = new Map<number, number>();
  return p.own.map((m, i) => {
    const g = p.rs[i]!.g;
    n.set(g, (n.get(g) ?? 0) + 1);
    return n.get(g)! <= k ? p.engine[i]! : m;
  });
};
/** Runs of `len` engine moves in a row once every 20 judged moves. */
const runs = (p: (typeof people)[number], len: number) => p.own.map((m, i) => (i % 20 >= 7 && i % 20 < 7 + len ? p.engine[i]! : m));
const mistakes = (p: (typeof people)[number]) => p.own.map((m, i) => (m.outcome === 2 ? p.engine[i]! : m));
for (const matches of [3, 5]) {
  const ps = people.filter((p) => p.own.filter((m) => m.counted).length >= matches * 20);
  if (ps.length < 30) continue;
  const honest = ps.map((p) => ({ p, v: look(p.own, p.elo, matches) }));
  console.log(`\nWithin ${matches} matches' worth (${matches * 20} counted picks): ${ps.length} real people. Highest honest: ${WAYS.map((w, i) => `${w} ${Math.max(...honest.map((h) => h.v[i]!)).toFixed(1)}`).join("; ")}. At 3 or more: ${WAYS.map((_, i) => honest.filter((h) => h.v[i]! >= 3).length).join(", ")}`);
  for (const allowed of [1, 4]) {
    const bars = WAYS.map((_, i) => [...honest.map((h) => h.v[i]!)].sort((a, b) => b - a)[allowed]!);
    console.log(`Bars that flag ${allowed} of them: ${bars.map((b) => b.toFixed(1)).join(", ")}\nwho | ${WAYS.join(" | ")}`);
    const show = (name: string, f: (p: (typeof ps)[number]) => Read[], of = ps) => {
      const vs = [1, 2, 3].flatMap(() => of.map((p) => look(f(p), p.elo, matches)));
      console.log(`${name} (${of.length}) | ${WAYS.map((_, i) => `${((100 * vs.filter((v) => v[i]! > bars[i]!).length) / vs.length).toFixed(0)}%`).join(" | ")}`);
    };
    for (const q of [1, 0.5, 0.4, 0.3, 0.2]) show(`engine on ${q * 100}%`, (p) => plant(p, q));
    show("engine on 30%, under 1600", (p) => plant(p, 0.3), ps.filter((p) => p.elo < 1600));
    show("engine on 30%, 2000 and up", (p) => plant(p, 0.3), ps.filter((p) => p.elo >= 2000));
    show("only when theirs is a mistake", mistakes);
    show("a run of 6 in 20", (p) => runs(p, 6));
    show("honest, first 4 of every game prepared", (p) => prepare(p, 4));
  }
}
