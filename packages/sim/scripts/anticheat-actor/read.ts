/**
 * The actor: simulated accounts that play like a strong person, read beside real strong players (data.ts's games). Every simulated move sits
 * on a real player's position; everybody is read by the same signals, over careers of LENGTHS games. Detection research: totals only.
 *
 * Signals, each an average over a career's counted moves (the first SKIP counted moves of a game left out: what's prepared is left out):
 *   odd        how unlikely the moves are for a person of that rating, against how unlikely that person's moves usually are
 *   odd mist.  the same among the mistakes only: the mistake made, against the mistakes people there make
 *   odd sound  the same among the sound moves only
 *   mistakes, best   how many of each, against the number a person there would make
 *   size       how much the mistakes give away, against what people's give away there
 *   place      whether mistakes come where the position is hard for a person
 *   after      whether a mistake makes the next one likelier (people: it does, or doesn't; fitted on them)
 *   safe       whether mistakes come when the game is already decided one way
 *   even       how alike the games are
 *   weaker     whether the moves, class by class, suit a weaker person better than one of this rating
 *   time       whether the time taken follows how hard the position is (timeline kinds only change this one)
 * `all` is one linear score over them, fitted on one half's real players and simulated kinds, and read on the other half; `all, unseen kind`
 * is fitted without the kind it reads. Bars: 1 in 100 of the other half's real careers, by a normal tail and by count, the higher.
 *
 * The reading knows only what the game would before a move is played: the judge's best 8 and Maia's 20 likeliest (PORTABLE=0: every move
 * data.ts scored). FREEZE=<file> writes the fits and bars made on every player here; FROZEN=<file> reads players never seen with them, and
 * needs no more than judge.ts's own output (ACTOR_DIR: a folder with sides.jsonl, judged-*.jsonl and, if there is one, labels.json).
 *
 *   ANTICHEAT_MONTH=2026-09 npx tsx packages/sim/scripts/anticheat-actor/read.ts [set=2200]
 *   PEOPLE=<lines.jsonl> PEOPLE_TABLE=<table.json> [PEOPLE_SET=learn] FROZEN=<file> npx tsx packages/sim/scripts/anticheat-actor/read.ts 2200
 *   ACTOR_DIR=<folder>/ FROZEN=packages/sim/scripts/anticheat-actor/frozen-2200.json npx tsx packages/sim/scripts/anticheat-actor/read.ts 2200
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { duelLevel, duelSkip, type DuelMove } from "@chessroyale/anticheat";
import { CACHE, fnv1a } from "../anticheat-real/common.ts";
import { duelMove, gameInput } from "../anticheat-real/analyze.ts";
import { maiaChance, type Side } from "../anticheat-real/judge.ts";
import { mean, quantile, sd } from "../anticheat-real/stats.ts";
import type { ActorPly } from "./data.ts";

const DIR = process.env.ACTOR_DIR ?? CACHE + "actor/";
const SET = process.argv[2] ?? "2200";
const SKIP = Number(process.env.SKIP ?? 8);
const LENGTHS = (process.env.LENGTHS ?? "10,25,50,100").split(",").map(Number);
const MIN_GAMES = Number(process.env.MIN_GAMES ?? 8);
const PORTABLE = process.env.PORTABLE !== "0";
/** FROZEN=<file>: real players only, read with fits and bars made elsewhere (FREEZE=<file> writes them: numbers only). */
const HONEST = !!process.env.FROZEN;
const GOOD = FAIRPLAY.duel.goodLoss;
const NEAR = FAIRPLAY.deep.nearBestLoss;

export interface Pos {
  s: Side;
  m: DuelMove;
  moves: string[];
  loss: number[];
  /** A person's chance of each move at the account's rating, and at each weaker strength. */
  p: number[];
  low: number[][];
  menu: number[];
  menuLoss: number[];
  played: number;
  /** PORTABLE: how many of `moves` the reading knows of before the move is played, and what it takes each to give away. */
  known: number;
  lk: number[];
  /** The person model, filled in once fitted: log chance of each move, before it's played and as played; of each class. */
  lp: number[];
  la: number[];
  pc: [number, number, number];
}
export interface Person { key: string; half: 0 | 1; games: Pos[][] }
const cls = (l: number): 0 | 1 | 2 => (l <= NEAR ? 0 : l <= GOOD ? 1 : 2);

function posOf(s: Side, j: ActorPly): Pos | null {
  const m = duelMove(s, j);
  if (!m || duelSkip(m) !== null || !j.scores?.length || !j.maia?.length || (!HONEST && !j.menu?.length)) return null;
  const best = Math.max(...j.scores.map((x) => x[1]));
  const loss = new Map<string, number>();
  for (const [mv, e] of [...j.scores, ...(j.more ?? [])]) if (!loss.has(mv)) loss.set(mv, Math.max(0, (best - e) * 100));
  // (PORTABLE: a reading every lane's games can have: the judge's list and Maia's 20 likeliest, a stand-in for what the judge didn't score.)
  const lost = Math.max(...j.scores.slice(0, 8).map((x) => (best - x[1]) * 100)) + 3;
  const listed = new Set(j.scores.slice(0, 8).map((x) => x[0]));
  const ahead = PORTABLE ? [...new Set([...listed, ...(j.maia ?? []).map((x) => x[0])])] : [];
  // (The ideas lane's games have no judge's score for the rest of the second engine's list: its own number, never under the judge's 8th.)
  if (!j.more && j.menu) {
    const worst = Math.max(...j.scores.slice(0, 8).map((x) => (best - x[1]) * 100));
    const first = Math.max(...j.menu.map((x) => x[1]));
    for (const [mv, e] of j.menu) if (!loss.has(mv)) loss.set(mv, Math.max(worst, (first - e) * 100));
  }
  for (const mv of ahead) if (!loss.has(mv)) loss.set(mv, lost);
  const moves = PORTABLE ? [...ahead, ...[...loss.keys()].filter((x) => !ahead.includes(x))] : [...loss.keys()];
  const known = PORTABLE ? ahead.length : moves.length;
  const gives = moves.map((x) => loss.get(x)!);
  const chance = (v: [string, number][]) => { const t = v.map(([move, p]) => ({ move, p })); const c = moves.map((x) => maiaChance(t, x, m.legal)); const z = c.slice(0, known).reduce((a, b) => a + b, 0); return c.map((x) => x / z); };
  const menu = [...(j.menu ?? [])].filter((x) => loss.has(x[0])).sort((a, b) => b[1] - a[1]);
  return { s, m, moves, known, loss: gives, lk: moves.map((x, i) => (PORTABLE && !listed.has(x) ? lost : gives[i]!)), p: chance(j.maia ?? []), low: (j.at ?? []).map(chance), menu: menu.map((x) => moves.indexOf(x[0])), menuLoss: menu.map((x) => Math.max(0, (menu[0]![1] - x[1]) * 100)), played: moves.indexOf(m.move), lp: [], la: [], pc: [0, 0, 0] };
}

/** data.ts's set; for other lanes' games, by the middle of the player's ratings. */
function groupOf(sides: (Side & { set: string })[]): string {
  if (["2200", "2400", "I"].includes(sides[0]!.set)) return sides[0]!.set;
  const r = quantile(sides.map((x) => x.rating), 0.5);
  return r >= 2100 && r < 2300 ? "2200" : r >= 2350 && r < 2550 ? "2400" : r >= 1900 && r < 2100 ? "2000" : "other";
}

export function load(): { people: Person[]; set: Map<string, string> } {
  const judged = new Map<string, ActorPly[]>();
  const by = new Map<string, (Side & { set: string })[]>();
  // (The case reader's people: anticheat-people/score.ts's Line, one a side, and their player table. The exam's players are never read.)
  if (process.env.PEOPLE) {
    const text = readFileSync(process.env.PEOPLE_TABLE!, "utf8");
    const rows = (text.trimStart().startsWith("[") ? JSON.parse(text) : text.split("\n").filter(Boolean).map((l) => JSON.parse(l))) as { p: number; set?: string }[];
    const may = new Set(rows.filter((t) => t.set !== "exam" && (!process.env.PEOPLE_SET || t.set === process.env.PEOPLE_SET)).map((t) => String(t.p)));
    for (const l of readFileSync(process.env.PEOPLE, "utf8").split("\n").filter(Boolean)) {
      const { plies, p, error, lv, ...x } = JSON.parse(l) as Side & { p: number; error?: string; lv: number[]; plies: (Omit<ActorPly, "maia"> & { maia?: [string, number][][] })[] };
      const key = String(p);
      if (error || !may.has(key)) continue;
      const at = lv.indexOf(x.level);
      if (at < 0) throw new Error("a side's own level isn't among its Maia levels");
      by.set(key, [...(by.get(key) ?? []), { ...x, key, g: String(x.n), split: 1, set: "" }]);
      judged.set(`${key}:${x.n}`, plies.map(({ maia, ...j }) => ({ ...j, ...(maia ? { maia: maia[at]! } : {}) })));
    }
  } else for (const f of readdirSync(DIR).filter((x) => /^judged-\d+\.jsonl$/.test(x)))
    for (const l of readFileSync(DIR + f, "utf8").split("\n"))
      try {
        if (l) (({ key, g, plies }) => judged.set(key + ":" + g, plies))(JSON.parse(l) as { key: string; g: string; plies: ActorPly[] });
      } catch {
        // (A line still being written.)
      }
  if (!process.env.PEOPLE) for (const l of readFileSync(DIR + "sides.jsonl", "utf8").split("\n"))
    try {
      if (l) { const s = JSON.parse(l) as Side & { set: string }; by.set(s.key, [...(by.get(s.key) ?? []), s]); }
    } catch {
      // (The same.)
    }
  const people: Person[] = [];
  const set = new Map<string, string>();
  const marks = !process.env.PEOPLE && existsSync(DIR + "labels.json") ? (JSON.parse(readFileSync(DIR + "labels.json", "utf8")) as Record<string, { tos: boolean; closed?: boolean }>) : null;
  for (const [key, sides] of by) {
    if (marks && (!marks[key] || marks[key]!.tos || marks[key]!.closed)) continue;
    const games: Pos[][] = [];
    for (const s of sides.sort((a, b) => a.n - b.n)) {
      const js = judged.get(key + ":" + s.g);
      if (!js) continue;
      const g = js.map((j) => posOf(s, j)).filter((x): x is Pos => x !== null && x.played >= 0);
      if (g.length) games.push(g);
    }
    if (games.length >= MIN_GAMES) people.push({ key, half: sides[0]!.split, games }), set.set(key, groupOf(sides));
  }
  return { people, set };
}

// ---------------- The person ----------------

/** Each move's chance: Maia's to a power, less what it gives away. Fitted by likelihood on `from`. */
function personFit(from: Person[]): { beta: number; kappa: number } {
  const all = from.flatMap((x) => x.games.flat());
  const at = ({ beta, kappa }: { beta: number; kappa: number }) => all.reduce((t, p) => t + chances(p, beta, kappa).la[p.played]!, 0);
  let best = { beta: 0.9, kappa: 0.02 };
  let top = at(best);
  for (let step = 0.2; step > 0.02; step /= 2)
    for (let moved = true; moved; ) {
      moved = false;
      for (const [b, k] of [[step, 0], [-step, 0], [0, step / 5], [0, -step / 5]] as const) {
        const c = { beta: best.beta + b, kappa: Math.max(0, best.kappa + k) };
        const v = at(c);
        if (v > top + 1e-6) (best = c), (top = v), (moved = true);
      }
    }
  return best;
}
function chances(p: Pos, beta: number, kappa: number): { lp: number[]; la: number[] } {
  const w = (loss: number[]) => p.p.map((x, i) => beta * Math.log(Math.max(x, 1e-5)) - kappa * Math.min(40, loss[i]!));
  const l = w(p.lk).slice(0, p.known);
  const top = Math.max(...l);
  const z = top + Math.log(l.reduce((t, x) => t + Math.exp(x - top), 0));
  return { lp: l.map((x) => x - z), la: w(p.loss).map((x) => x - z) };
}

// ---------------- The signals ----------------

type Move = { p: Pos; at: number; think: number };
type Career = Move[][];
const own = (g: Pos[]): Move[] => g.map((p) => ({ p, at: p.played, think: p.m.thinkMs }));
export const NAMES = ["odd", "odd mist.", "odd sound", "mistakes", "best", "size", "place", "after", "safe", "even", "weaker", "time"] as const;
const hardOf = (p: Pos) => Math.log(Math.min(0.97, Math.max(0.03, p.pc[2])) / (1 - Math.min(0.97, Math.max(0.03, p.pc[2]))));
const baseOf = (p: Pos) => Number(p.s.tc.split("+")[0]);
const logT = (ms: number) => Math.log(0.3 + ms / 1000);
/** What a move's time goes by: the clock and the ply alone, then the position too. */
const plainX = (p: Pos, pace: number) => [1, pace, Math.log(1 + (p.m.clockMs ?? 0) / 1000) - Math.log(1 + baseOf(p)), Math.min(p.m.ply, 80) / 40, Math.log(baseOf(p))];
const entropy = (p: Pos) => p.p.slice(0, p.known).reduce((t, x) => t - (x > 0 ? x * Math.log(x) : 0), 0);
const hardX = (p: Pos) => [entropy(p), Math.max(...p.p), p.pc[0], p.pc[2], Math.min(p.m.gap ?? 0, 20) / 10, Math.abs(p.m.bestExp - 0.5), Math.log(p.m.legal), p.m.recapture ? 1 : 0];
interface TimeFit { a: number[]; b: number[]; va: number; vb: number }
const solve = (X: number[][], y: number[], ridge = 1e-6): number[] => {
  const k = X[0]!.length;
  const A = Array.from({ length: k }, (_, i) => [...Array.from({ length: k }, (_, j) => (i === j ? ridge : 0)), 0]);
  X.forEach((x, n) => { for (let i = 0; i < k; i++) { for (let j = 0; j < k; j++) A[i]![j]! += x[i]! * x[j]!; A[i]![k]! += x[i]! * y[n]!; } });
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) if (Math.abs(A[j]![i]!) > Math.abs(A[i]![i]!)) [A[i], A[j]] = [A[j]!, A[i]!];
    for (let j = 0; j < k; j++) if (j !== i) { const f = A[j]![i]! / A[i]![i]!; for (let c = i; c <= k; c++) A[j]![c]! -= f * A[i]![c]!; }
  }
  return A.map((x, i) => x[k]! / x[i]!);
};
const dot = (w: number[], x: number[]) => w.reduce((t, v, i) => t + v * x[i]!, 0);
const paceOf = (g: Move[]) => mean(g.map((x) => logT(x.think) - Math.log(baseOf(x.p))));
function timeFit(from: Person[]): TimeFit {
  const t = from.flatMap((x) => x.games.filter((g) => g.length >= 4).flatMap((g) => { const pace = paceOf(own(g)); return g.map((p) => ({ y: logT(p.m.thinkMs), a: plainX(p, pace), b: [...plainX(p, pace), ...hardX(p)] })); }));
  const a = solve(t.map((x) => x.a), t.map((x) => x.y));
  const b = solve(t.map((x) => x.b), t.map((x) => x.y));
  return { a, b, va: mean(t.map((x) => (x.y - dot(a, x.a)) ** 2)), vb: mean(t.map((x) => (x.y - dot(b, x.b)) ** 2)) };
}

function signals(c: Career, tf: TimeFit): number[] {
  const g = c.map((x) => x.slice(SKIP)).filter((x) => x.length);
  const all = g.flat();
  const n = all.length || 1;
  let [odd, oddM, nM, oddS, nS, mist, best, size, place, after, nA, safe, weaker, time] = new Array<number>(14).fill(0) as [number, number, number, number, number, number, number, number, number, number, number, number, number, number];
  const mh = mean(all.map((x) => hardOf(x.p)));
  const ms = mean(all.map((x) => Math.abs(x.p.m.bestExp - 0.5)));
  const games: number[] = [];
  for (const game of g) {
    const pace = paceOf(game);
    let last = 0;
    let sum = 0;
    game.forEach(({ p, at, think }, i) => {
      const k = cls(p.loss[at]!);
      const e = p.lp.map(Math.exp);
      odd += -p.la[at]! + p.lp.reduce((t, l, q) => t + e[q]! * l, 0);
      // (Inside the class of the move played: how odd this one is among its like.)
      const inK = p.lk.map((l) => (k === 2 ? cls(l) === 2 : cls(l) < 2));
      const z = Math.max(1e-4, e.reduce((t, x, q) => t + (inK[q] ? x : 0), 0));
      const o = -(p.la[at]! - Math.log(z)) + e.reduce((t, x, q) => t + (inK[q] ? (x / z) * (p.lp[q]! - Math.log(z)) : 0), 0);
      const lowP = p.low[1] ?? p.p;
      const zl = Math.max(1e-4, lowP.reduce((t, x, q) => t + (inK[q] && q < p.known ? x : 0), 0));
      const tilt = p.la.map((l, q) => (inK[q] ? Math.log(Math.max(lowP[q]!, 1e-5) / zl) - (l - Math.log(z)) : 0));
      weaker += tilt[at]! - e.reduce((t, x, q) => t + (inK[q] ? (x / z) * tilt[q]! : 0), 0);
      if (k === 2) {
        oddM += o; nM++;
        size += Math.min(40, p.loss[at]!) - e.reduce((t, x, q) => t + (inK[q] ? (x / z) * Math.min(40, p.lk[q]!) : 0), 0);
      } else (oddS += o), nS++;
      const r = (k === 2 ? 1 : 0) - p.pc[2];
      mist += r;
      best += (k === 0 ? 1 : 0) - p.pc[0];
      place += r * (hardOf(p) - mh);
      safe += r * (Math.abs(p.m.bestExp - 0.5) - ms);
      if (i) (after += r * last), nA++;
      last = r;
      sum += r;
      const a = plainX(p, pace);
      const y = logT(think);
      time += Math.max(-1.5, Math.min(1.5, (((y - dot(tf.b, [...a, ...hardX(p)])) ** 2 / tf.vb + Math.log(tf.vb)) - ((y - dot(tf.a, a)) ** 2 / tf.va + Math.log(tf.va))) / 2));
    });
    games.push(sum / Math.sqrt(game.length));
  }
  return [odd / n, oddM / Math.max(1, nM), oddS / Math.max(1, nS), mist / n, best / n, size / Math.max(1, nM), place / n, after / Math.max(1, nA), safe / n, sd(games) || 0, weaker / n, time / n];
}

// ---------------- The simulated accounts ----------------

const any = <T,>(v: T[], rnd: () => number): T => v[Math.floor(rnd() * v.length)]!;
const near = (v: number[], x: number) => v.reduce((b, l, i) => (Math.abs(l - x) < Math.abs(v[b]! - x) ? i : b), 0);
const draw = (w: number[], rnd: () => number) => { let x = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((x -= w[i]!) <= 0) return i; return w.length - 1; };
const top = (p: Pos) => p.menu[0]!;
type Play = (g: Pos[], rnd: () => number, real: number[], low: number) => number[];
interface Kind { name: string; play: Play; lows?: number[]; level?: (p: Pos) => number }
/** A loss from real players of this rating for each position; the nearest thing on the list. */
const sized = (pick: (p: Pos, want: number, low: number) => number): Play => (g, rnd, real, low) => g.map((p) => pick(p, any(real, rnd), low));
const natural = (p: Pos, want: number, low: number) => {
  const v = p.menu.filter((_, i) => Math.abs(p.menuLoss[i]! - want) <= Math.max(3, want * 0.3));
  return v.length ? v.reduce((b, i) => (p.low[low]![i]! > p.low[low]![b]! ? i : b)) : p.menu[near(p.menuLoss, want)]!;
};
/** The same losses, the big ones where the position is hardest to somebody of the true strength. */
const placed = (pick: (p: Pos, want: number, low: number) => number): Play => (g, rnd, real, low) => {
  const want = g.map(() => any(real, rnd)).sort((a, b) => b - a);
  const hard = g.map((p, i) => ({ i, h: p.low[low]!.reduce((t, x, q) => t + (cls(p.loss[q]!) === 2 ? x : 0), 0) + 0.3 * (rnd() - 0.5) })).sort((a, b) => b.h - a.h);
  const out = new Array<number>(g.length);
  hard.forEach((x, k) => (out[x.i] = pick(g[x.i]!, want[k]!, low)));
  return out;
};
let matched = 10;
let fixShare = [0.5, 0.5, 0.5];
const KINDS: Kind[] = [
  { name: "any move within 10 points", play: (g, r) => g.map((p) => any(p.menu.filter((_, i) => p.menuLoss[i]! <= 10), r)) },
  { name: "any move within a set loss, matched", play: (g, r) => g.map((p) => any(p.menu.filter((_, i) => p.menuLoss[i]! <= matched), r)) },
  { name: "4th to 10th choice", play: (g, r) => g.map((p) => { const v = p.menu.filter((_, i) => i >= 3 && i < 10 && p.menuLoss[i]! < 10); return v.length ? any(v, r) : top(p); }) },
  { name: "sound moves, never the top 3", play: (g, r) => g.map((p) => { const v = p.menu.filter((_, i) => i >= 3 && p.menuLoss[i]! <= GOOD); return v.length ? any(v, r) : top(p); }) },
  { name: "sized mistakes, anywhere", play: sized((p, w) => p.menu[near(p.menuLoss, w)]!) },
  { name: "sized mistakes, hard places", play: placed((p, w) => p.menu[near(p.menuLoss, w)]!), lows: [0, 1, 2] },
  { name: "sized, natural to them", play: sized(natural), lows: [0, 1, 2] },
  { name: "sized, natural, hard places", play: placed(natural), lows: [0, 1, 2] },
  { name: "own moves, engine mends mistakes", play: (g, r, _real, low) => g.map((p) => { const i = draw(p.low[low]!, r); return cls(p.loss[i]!) === 2 && r() < fixShare[low]! ? top(p) : i; }), lows: [0, 1, 2] },
  { name: "best moves, human-like mistakes", play: (g, r) => g.map((p) => { const i = draw(p.p, r); return cls(p.loss[i]!) === 2 ? i : top(p); }) },
  { name: "human-like engine, every move", play: (g, r) => g.map((p) => draw(p.p, r)) },
];
const TRUE = [1200, 1600, 2000];

const { people: everyone, set: sets } = load();
const people = everyone.filter((x) => sets.get(x.key) === SET);
/** What FREEZE writes: fits and bars, no player, game or position. `w`: the linear score's weights, on signals standardized by mu and s. */
interface Score { mu: number[]; s: number[]; w: number[]; bar: number; bar1000: number }
interface Frozen { set: string; skip: number; players: number; person: { beta: number; kappa: number }; time: TimeFit; at: Record<string, { all: Score; plain: Score }> }
const frozen = HONEST ? (JSON.parse(readFileSync(process.env.FROZEN!, "utf8")) as Frozen) : null;
const whole = !!process.env.FREEZE;
const fitted = frozen ? [frozen.person, frozen.person] : [0, 1].map((h) => personFit(people.filter((x) => whole || x.half !== h)));
for (const x of everyone) {
  const f = fitted[x.half]!;
  for (const p of x.games.flat()) {
    Object.assign(p, chances(p, f.beta, f.kappa));
    p.pc = [0, 0, 0];
    p.lp.forEach((l, i) => (p.pc[cls(p.lk[i]!)] += Math.exp(l)));
  }
}
const tfs = frozen ? [frozen.time, frozen.time] : [0, 1].map((h) => timeFit(people.filter((x) => whole || x.half !== h)));
const flat = people.flatMap((x) => x.games.flat());
const give = (v: { p: Pos; at: number }[]) => mean(v.map(({ p, at }) => Math.min(40, p.loss[at]!)));
const target = give(flat.map((p) => ({ p, at: p.played })));
const realLoss = [0, 1].map((h) => people.filter((x) => x.half !== h).flatMap((x) => x.games.flat().map((p) => Math.min(40, p.loss[p.played]!))));
{
  let off = Infinity;
  for (let s = 4; s <= 80; s += 2) { const d = Math.abs(mean(flat.map((p) => mean(p.menu.filter((_, i) => p.menuLoss[i]! <= s).map((i) => Math.min(40, p.loss[i]!))))) - target); if (d < off) (off = d), (matched = s); }
  if (flat[0]?.low.length) fixShare = [0, 1, 2].map((low) => { const raw = mean(flat.map((p) => p.low[low]!.reduce((t, x, i) => t + x * Math.min(40, p.loss[i]!), 0))); const bad = mean(flat.map((p) => p.low[low]!.reduce((t, x, i) => t + (cls(p.loss[i]!) === 2 ? x * Math.min(40, p.loss[i]!) : 0), 0))); return Math.max(0, Math.min(1, (raw - target) / bad)); });
}
console.log(`set ${SET}: ${people.length} real players (${people.filter((x) => !x.half).length} + ${people.filter((x) => x.half).length}), ${people.reduce((t, x) => t + x.games.length, 0)} games, ${flat.length} counted moves, ${flat.length - people.reduce((t, x) => t + x.games.reduce((a, g) => a + Math.min(SKIP, g.length), 0), 0)} read; they give away ${target.toFixed(1)} points a move`);
console.log(`person fit: ${fitted.map((f) => `Maia's chance to the ${f.beta.toFixed(2)}, ${f.kappa.toFixed(3)} a point`).join("; ")}; time's spread ${tfs.map((t) => `${Math.sqrt(t.va).toFixed(3)} -> ${Math.sqrt(t.vb).toFixed(3)}`).join("; ")}; matched set loss ${matched}; mended share ${fixShare.map((x) => x.toFixed(2)).join("/")}`);

// ---------------- Careers, bars and rows ----------------

interface Read { half: 0 | 1; key: string; x: number[]; c: Career }
/** Disjoint runs of n games from each player (a shorter player: none). */
const chunks = (x: Person, n: number): Pos[][][] => Array.from({ length: Math.floor(x.games.length / n) }, (_, i) => x.games.slice(i * n, i * n + n));
const readAll = (c: { half: 0 | 1; key: string; c: Career }[]): Read[] => c.map((v) => ({ ...v, x: signals(v.c, tfs[v.half]!) }));
const perGame = (name: string, make: (g: Pos[], rnd: () => number, half: 0 | 1) => Move[], n: number, who = people) =>
  readAll(who.flatMap((x) => chunks(x, n).map((gs, i) => { const rnd = mulberry32(fnv1a(`${x.key}|${name}|${i}`)); return { half: x.half, key: x.key, c: gs.map((g) => make(g, rnd, x.half)) }; })));
const hasLow = people.some((x) => x.games.some((g) => g.some((p) => p.low.length)));
const kinds = KINDS.filter((k) => !k.lows || hasLow).flatMap((k) => (k.lows ?? [1]).map((low) => ({ name: k.name + (k.lows ? ` (true ${TRUE[low]})` : ""), make: (g: Pos[], rnd: () => number, half: 0 | 1): Move[] => k.play(g, rnd, realLoss[half]!, low).map((at, i) => ({ p: g[i]!, at, think: g[i]!.m.thinkMs })) })));
// (Times: everything else the person's own.)
const TIMES: { name: string; make: (g: Pos[], rnd: () => number, half: 0 | 1) => Move[] }[] = [
  { name: "times at random", make: (g, rnd) => { const t = g.map((p) => p.m.thinkMs); for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [t[i], t[j]] = [t[j]!, t[i]!]; } return g.map((p, i) => ({ p, at: p.played, think: t[i]! })); } },
  { name: "times copied from another game", make: (g, rnd, half) => { const from = pools[half]!; const o = from.length ? any(from, rnd) : g; return g.map((p, i) => { const q = o[Math.min(i, o.length - 1)]!; return { p, at: p.played, think: (q.m.thinkMs * baseOf(p)) / baseOf(q) }; }); } },
  { name: "longer when the engine is unsure", make: (g, rnd) => { const t = g.map((p) => p.m.thinkMs).sort((a, b) => b - a); const order = g.map((p, i) => ({ i, u: p.menuLoss.filter((l) => l <= NEAR).length + 2 * rnd() })).sort((a, b) => b.u - a.u); const out = new Array<Move>(g.length); order.forEach((o, k) => (out[o.i] = { p: g[o.i]!, at: g[o.i]!.played, think: t[k]! })); return out; } },
];
const pools = [0, 1].map((h) => people.filter((x) => x.half !== h).flatMap((x) => x.games.filter((g) => g.length >= 8)));
const honestMake = (g: Pos[]) => own(g);
const prepared = (k: number) => (g: Pos[]) => own(g).map((m, i) => (i < k ? { ...m, at: top(m.p) } : m));

const z99 = 2.326;
/** One linear score: honest against kinds, each kind weighing the same, a ridge (the signals standardized on the honest). */
const apply = (c: Pick<Score, "mu" | "s" | "w">, x: number[]) => dot(c.w, [1, ...x.map((v, i) => Math.max(-6, Math.min(6, (v - c.mu[i]!) / c.s[i]!)))]);
function linear(honest: Read[], sim: Read[][], without: readonly string[] = []): (x: number[]) => number {
  const c = weigh(honest, sim, without);
  return (x) => apply(c, x);
}
function weigh(honest: Read[], sim: Read[][], without: readonly string[] = []): Pick<Score, "mu" | "s" | "w"> {
  const mu = NAMES.map((_, i) => mean(honest.map((r) => r.x[i]!)));
  // (A signal left out: no spread is wide enough to weigh.)
  const s = NAMES.map((k, i) => (without.includes(k) ? 1e9 : sd(honest.map((r) => r.x[i]!)) || 1));
  const std = (x: number[]) => x.map((v, i) => Math.max(-6, Math.min(6, (v - mu[i]!) / s[i]!)));
  const X: number[][] = [];
  const y: number[] = [];
  const w: number[] = [];
  for (const r of honest) X.push([1, ...std(r.x)]), y.push(0), w.push(1 / honest.length);
  for (const v of sim) for (const r of v) X.push([1, ...std(r.x)]), y.push(1), w.push(1 / v.length / sim.length);
  const b = solve(X.map((x, i) => x.map((v) => v * Math.sqrt(w[i]!))), y.map((v, i) => v * Math.sqrt(w[i]!)), 0.02);
  return { mu, s, w: b };
}
const barOf = (v: number[]) => Math.max(quantile(v, 0.99), mean(v) + z99 * sd(v));
const today = (c: Career): boolean => {
  const inputs = c.filter((g) => g.length).map((g) => gameInput(g[0]!.p.s, g.map(({ p, at, think }) => ({ ...p.m, move: p.moves[at]!, loss: p.loss[at]!, rank: 1 + p.loss.filter((l) => l < p.loss[at]! - 1e-9).length, humanPlayed: p.p[at]!, thinkMs: think }))));
  return inputs.length > 0 && duelLevel(inputs, inputs.at(-1)!.rating ?? null, inputs.at(-1)!.at + 1000).level !== "none";
};
const pct = (v: boolean[]) => `${Math.round((100 * v.filter(Boolean).length) / Math.max(1, v.length))}%`;
/** The quarter of real players whose games differ most from one another in what they give away. */
const wild = (() => {
  const u = people.map((x) => ({ x, v: sd(x.games.map((g) => g.slice(SKIP)).filter((g) => g.length >= 4).map((g) => give(g.map((p) => ({ p, at: p.played }))))) || 0 })).sort((a, b) => b.v - a.v);
  return u.slice(0, Math.ceil(u.length / 4)).map((v) => v.x);
})();
/** The quarter who make the fewest mistakes for how hard their positions are: strong solid people. */
const solid = people.map((x) => ({ x, v: mean(x.games.flatMap((g) => g.slice(SKIP)).map((p) => (cls(p.loss[p.played]!) === 2 ? 1 : 0) - p.pc[2])) })).sort((a, b) => a.v - b.v).slice(0, Math.ceil(people.length / 4)).map((v) => v.x);
const improvers = everyone.filter((x) => sets.get(x.key) === "I");

if (process.env.FREEZE) {
  const out: Frozen = { set: SET, skip: SKIP, players: people.length, person: fitted[0]!, time: tfs[0]!, at: {} };
  for (const n of LENGTHS) {
    const honest = perGame("real", honestMake, n);
    const sims = kinds.filter((k) => k.name !== "human-like engine, every move").map((k) => perGame(k.name, k.make, n));
    const one = (without: string[]): Score => { const c = weigh(honest, sims, without); const v = honest.map((x) => apply(c, x.x)); return { ...c, bar: barOf(v), bar1000: Math.max(...v, mean(v) + 3.09 * sd(v)) }; };
    out.at[n] = { all: one([]), plain: one(["weaker"]) };
    console.log(`frozen at ${n} games: ${honest.length} careers of ${new Set(honest.map((x) => x.key)).size} players`);
  }
  writeFileSync(process.env.FREEZE, JSON.stringify(out, (_k, v: unknown) => (typeof v === "number" ? Number(v.toPrecision(6)) : v)) + "\n");
  process.exit(0);
}
if (frozen) {
  console.log(`read with fits and bars from ${frozen.players} other players (first ${SKIP} judged moves of a game left out${SKIP === frozen.skip ? "" : ", NOT as frozen"}); plain: without \`weaker\`, which needs moves priced at 1600 too`);
  console.log("| Games | Who | Careers, players | plain: past 1 in 100 | past 1 in 1,000 | all: past 1 in 100 | past 1 in 1,000 |\n| --- | --- | --- | --- | --- | --- | --- |");
  const low = people.some((x) => x.games.some((g) => g.some((p) => p.low.length)));
  const listed = people.some((x) => x.games.some((g) => g.some((p) => p.menu.length)));
  for (const n of LENGTHS) {
    const c = frozen.at[n];
    if (!c) continue;
    const row = (name: string, v: Read[]) => {
      const over = (k: Score, bar: number) => { const o = v.filter((x) => apply(k, x.x) > bar); return `${o.length} (${((100 * o.length) / Math.max(1, v.length)).toFixed(1)}%), ${new Set(o.map((x) => x.key)).size} players`; };
      console.log(`| ${n} | ${name} | ${v.length}, ${new Set(v.map((x) => x.key)).size} | ${over(c.plain, c.plain.bar)} | ${over(c.plain, c.plain.bar1000)} | ${low ? `${over(c.all, c.all.bar)} | ${over(c.all, c.all.bar1000)}` : "- | -"} |`);
    };
    row("real players", perGame("real", honestMake, n));
    row("the most uneven quarter", perGame("real", honestMake, n, wild));
    row("the most solid quarter", perGame("real", honestMake, n, solid));
    if (improvers.length) row("fast improvers", perGame("real", honestMake, n, improvers));
    if (listed) for (const k of kinds) row(k.name, perGame(k.name, k.make, n));
  }
  process.exit(0);
}

for (const n of LENGTHS) {
  const honest = perGame("real", honestMake, n);
  const halves = [0, 1].map((h) => honest.filter((r) => r.half === h));
  if (halves.some((h) => new Set(h.map((r) => r.key)).size < Number(process.env.HALF_MIN ?? 8))) { console.log(`\n${n} games: too few real players with that many yet (${halves.map((h) => h.length).join(" + ")} careers)`); continue; }
  const sims = kinds.map((k) => ({ name: k.name, v: perGame(k.name, k.make, n) }));
  const times = TIMES.map((k) => ({ name: k.name, v: perGame(k.name, k.make, n) }));
  const rows = [
    { name: "real players", v: honest, honest: true },
    { name: "real, first 4 counted moves prepared", v: perGame("prep4", prepared(4), n), honest: true },
    { name: "real, first 8 prepared", v: perGame("prep8", prepared(8), n), honest: true },
    ...(improvers.length ? [{ name: "fast improvers", v: perGame("real", honestMake, n, improvers), honest: true }] : []),
    { name: "the most uneven quarter", v: perGame("real", honestMake, n, wild), honest: true },
    { name: "the most solid quarter", v: perGame("real", honestMake, n, solid), honest: true },
    ...sims.map((s) => ({ ...s, honest: false })),
    ...times.map((s) => ({ ...s, honest: false })),
  ];
  // (Each half is read with the other half's bars and fit.)
  const mu = [0, 1].map((h) => NAMES.map((_, i) => mean(halves[1 - h]!.map((r) => r.x[i]!))));
  const s = [0, 1].map((h) => NAMES.map((_, i) => sd(halves[1 - h]!.map((r) => r.x[i]!)) || 1));
  const score = (without: string) => [0, 1].map((h) => {
    const use = sims.filter((k) => k.name.replace(/ \(true.*/, "") !== without && k.name !== "human-like engine, every move").map((k) => k.v.filter((r) => r.half !== h));
    const f = linear(halves[1 - h]!, use);
    return { f, bar: barOf(halves[1 - h]!.map((r) => f(r.x))) };
  });
  const every = score("");
  console.log(`\n### ${n} games (${honest.length} real careers of ${new Set(honest.map((r) => r.key)).size} players)\n| Who | gives away | ${NAMES.join(" | ")} | all | all, unseen kind | today: watch or review |\n|${" --- |".repeat(NAMES.length + 5)}`);
  for (const r of rows) {
    const base = r.name.replace(/ \(true.*/, "");
    const other = r.honest || TIMES.some((t) => t.name === r.name) ? every : score(base);
    // (Each signal alone: how far the kind's middle is from real players', in their spread, and how many pass 2.33 spreads that way.)
    const cells = NAMES.map((_, i) => { const d = r.v.map((v) => (v.x[i]! - mu[v.half]![i]!) / s[v.half]![i]!); const m = quantile(d, 0.5); return `${m.toFixed(1)}, ${pct(d.map((x) => (m >= 0 ? x : -x) > z99))}`; });
    const some = r.v.filter((_, i) => i % Math.max(1, Math.floor(r.v.length / 60)) === 0);
    console.log(`| ${r.name} (${r.v.length}) | ${give(r.v.flatMap((v) => v.c.flat())).toFixed(1)} | ${cells.join(" | ")} | ${pct(r.v.map((v) => every[v.half]!.f(v.x) > every[v.half]!.bar))} | ${pct(r.v.map((v) => other[v.half]!.f(v.x) > other[v.half]!.bar))} | ${pct(some.map((v) => today(v.c)))} |`);
  }
}

// ---------------- How many games: between people, and within one ----------------

/**
 * Past the games a real player has here, a career's average is worked out, not seen: how much real players differ for good (`between`, from
 * how the odd and the even games of one player agree) and how much one player's games differ (`within`, falls with the number of games).
 * For each signal and kind: the fewest games at which half, and nine in ten, such accounts pass a bar one real player in 100 (1,000) passes.
 */
{
  const n0 = Number(process.env.BLOCK ?? 4);
  const sig = (c: Career) => signals(c, tfs[0]!);
  const blocks = (make: (g: Pos[], rnd: () => number, half: 0 | 1) => Move[], name: string, who = people) => who.map((x) => { const rnd = mulberry32(fnv1a(`${x.key}|${name}|b`)); return chunks(x, n0).map((gs) => sig(gs.map((g) => make(g, rnd, x.half)))); }).filter((b) => b.length >= 2);
  const parts = (b: number[][][], i: number) => {
    const within = mean(b.map((v) => sd(v.map((x) => x[i]!)) ** 2));
    const ms = b.map((v) => mean(v.map((x) => x[i]!)));
    const size = 1 / mean(b.map((v) => 1 / v.length));
    return { mu: mean(ms), between: Math.max(0, sd(ms) ** 2 - within / size), within };
  };
  const real = blocks(honestMake, "real");
  if (real.length >= 12) {
    const SHOW = ["odd", "odd mist.", "odd sound", "best", "place", "weaker", "time"] as const;
    const games = (h: ReturnType<typeof parts>, k: ReturnType<typeof parts>, za: number, zb: number): string => {
      const d = Math.abs(k.mu - h.mu);
      for (let n = n0; n <= 400; n++) if (d >= za * Math.sqrt(h.between + (h.within * n0) / n) + zb * Math.sqrt(k.between + (k.within * n0) / n)) return String(n);
      return "never";
    };
    console.log(`\n### Games needed, worked out from ${real.length} real players' runs of ${n0} games (half / nine in ten of such accounts past a bar 1 real player in 100 passes; then half at 1 in 1,000)\n| Who | ${SHOW.join(" | ")} |\n|${" --- |".repeat(SHOW.length + 1)}`);
    console.log(`| real players: how much they differ for good, in points of one run's noise | ${SHOW.map((w) => { const h = parts(real, NAMES.indexOf(w)); return Math.sqrt(h.between / h.within).toFixed(2); }).join(" | ")} |`);
    for (const k of [...kinds, ...TIMES]) {
      const v = blocks(k.make, k.name);
      console.log(`| ${k.name} | ${SHOW.map((w) => { const i = NAMES.indexOf(w); const h = parts(real, i); const q = parts(v, i); return `${games(h, q, 2.326, 0)} / ${games(h, q, 2.326, 1.282)}; ${games(h, q, 3.09, 0)}`; }).join(" | ")} |`);
    }
  }
}

/**
 * The same for the whole score: one weighing of runs of BLOCK5 games, fitted on the other half without the kind it reads; a career's score
 * is the average of its runs'. Past the games a player has here this is worked out, and a bar for 1 in 1,000 rests on a normal tail.
 */
{
  const n0 = Number(process.env.BLOCK5 ?? 5);
  const of = (make: (g: Pos[], rnd: () => number, half: 0 | 1) => Move[], name: string) => people.map((x) => { const rnd = mulberry32(fnv1a(`${x.key}|${name}|w`)); return { half: x.half, key: x.key, runs: chunks(x, n0).map((gs) => signals(gs.map((g) => make(g, rnd, x.half)), tfs[x.half]!)) }; }).filter((v) => v.runs.length);
  const real = of(honestMake, "real");
  const many = real.filter((v) => v.runs.length >= 2);
  if ([0, 1].every((h) => many.filter((v) => v.half === h).length >= 8)) {
    const sims = kinds.map((k) => ({ name: k.name, base: k.name.replace(/ \(true.*/, ""), v: of(k.make, k.name) }));
    const reads = (v: typeof real): Read[] => v.flatMap((x) => x.runs.map((r) => ({ half: x.half, key: x.key, x: r, c: [] })));
    const parts = (v: number[][]) => {
      const two = v.filter((r) => r.length >= 2);
      const within = mean(two.map((r) => sd(r) ** 2));
      const ms = two.map((r) => mean(r));
      return { mu: mean(v.map((r) => mean(r))), within, between: Math.max(0, sd(ms) ** 2 - within * mean(two.map((r) => 1 / r.length))) };
    };
    const TIMED = TIMES.map((t) => ({ name: t.name, base: t.name, v: of(t.make, t.name) }));
    console.log(`\n### Games the whole score needs, from ${many.length} real players with ${2 * n0} games or more\n| Who | 1 real player in 100 over: half caught | nine in ten | 1 in 1,000 over: half | nine in ten | fitted on it too, 1 in 100: half | nine in ten |\n| --- | --- | --- | --- | --- | --- | --- |`);
    const weighed = (leave: string) => [0, 1].map((h) => weigh(reads(real.filter((v) => v.half !== h)), sims.filter((s) => s.base !== leave && s.name !== "human-like engine, every move").map((s) => reads(s.v.filter((v) => v.half !== h)))));
    const needs = (score: (half: 0 | 1, r: number[]) => number, v: typeof real) => {
      const all = (x: typeof real) => parts(x.map((y) => y.runs.map((r) => score(y.half, r))));
      const [h, q] = [all(real), all(v)];
      return (za: number, zb: number) => { for (let n = 1; n <= 300; n++) if (q.mu - h.mu >= za * Math.sqrt(h.between + (h.within * n0) / n) + zb * Math.sqrt(q.between + (q.within * n0) / n)) return String(n); return "not in 300"; };
    };
    const every = weighed("");
    for (const k of sims) {
      const unseen = weighed(k.base);
      const [u, e] = [unseen, every].map((c) => needs((h, r) => apply(c[h]!, r), k.v)) as [ReturnType<typeof needs>, ReturnType<typeof needs>];
      console.log(`| ${k.name} | ${u(2.326, 0)} | ${u(2.326, 1.282)} | ${u(3.09, 0)} | ${u(3.09, 1.282)} | ${e(2.326, 0)} | ${e(2.326, 1.282)} |`);
    }
    // (Staged times: the time signal alone.)
    const t = NAMES.indexOf("time");
    for (const k of TIMED) { const q = needs((_h, r) => r[t]!, k.v); console.log(`| ${k.name} (time alone) | ${q(2.326, 0)} | ${q(2.326, 1.282)} | ${q(3.09, 0)} | ${q(3.09, 1.282)} | - | - |`); }
  }
}
