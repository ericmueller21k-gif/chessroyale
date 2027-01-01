/**
 * Fair play ideas, measured (data.ts's games). Each idea is another way to turn the same judged moves into evidence, so none costs a search:
 *   - `today`: the check's own ratio for each counted move (anticheat duelMoveRatio): near the best, good or a mistake.
 *   - `refit`: the person's chances fitted again on real people (today's blend was fitted on simulated ones).
 *   - `clock`: the same, also reading how long this move took and how much time was left: a person who moves at once errs more.
 *   - `+move`: which of the near-best (or good) moves was played. A person plays the natural one, an engine user their engine's.
 *   - `own`: `refit` moved by how this player did against it in their games before (a shift, pulled toward none by how much people differ);
 *     `own down`: only ever toward weaker, so nobody's good past games excuse a move; `own hard`: at a hard moment, moved by how they do at
 *     the easy ones (every game so far, this one too); `own both`: `own down` and `own hard`'s shifts together, the lower one.
 * And ways to add moves up: `run` (today's two mixtures over a run of games) and `games` (some games with help, others without).
 *
 * Everything fitted is fitted on one half of the players and read on the other, both ways round. Bars: today's bars leave some fitted
 * share of clean players over them; each idea's bar is put where the same tail fit leaves the same share.
 *
 * Chosen before the final reading (Dec 31, after a look at 38 players over 6 games): the candidate is `refit+move late` with today's bars
 * unchanged. The final reading is on the players not in that look (FRESH=1; the look's players: seen.json), clean by Lichess's marks. The
 * candidate passes if it flags no more clean, improving or prepared players than today, and catches more of the part-time kinds.
 *
 * FREEZE=<file> writes the models and bars fitted on the first half of the players alone. FROZEN=<file> reads with them, nothing fitted,
 * on the second half only (common.ts splitOf goes by the player's name, so nobody read was in the fit, whatever the month). SAMPLE=choice
 * reads the cache ../anticheat-real/choice.ts leaves (its `alt` engine's moves for the planted kinds) in place of data.ts's.
 *
 * ENGINES=1: engine users of many kinds in place of KINDS (../anticheat-engines), on the games put to those engines.
 *
 *   ANTICHEAT_MONTH=2026-08 [FRESH=1] [CHECKS=1] npx tsx packages/sim/scripts/anticheat-ideas/read.ts [maxGames=24]
 */
import { peaks, type Peak, type R } from "./adding.ts";
import { loadScores, openingOf } from "./openings.ts";
import { gameRatios, whichMove, whichStored } from "./reading.ts";
import { appendFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { duelHumanClasses, duelLevel, duelMoveRatio, duelOutcome, duelSecondRatio, duelSkip, mixtureFit, type DuelMove } from "@chessroyale/anticheat";
import { CACHE, fnv1a } from "../anticheat-real/common.ts";
import { duelMove, gameInput, ranked, replaced } from "../anticheat-real/analyze.ts";
import { maiaChance, type Judged, type Side } from "../anticheat-real/judge.ts";
import { logisticFit, median, quantile } from "../anticheat-real/stats.ts";
import { askedSides } from "../anticheat-engines/engines.ts";
import { HABITS, SOURCES, type Seen } from "../anticheat-engines/kinds.ts";
import { DIR as OWN } from "./data.ts";

type J = Judged & { other?: string[]; at?: Record<string, string[]>; more?: [string, number][] };
type S = Side & { set: "R" | "I" | "N" };
/**
 * SAMPLE=people: the case reader's people (anticheat-people/score.ts's Line, one a side), PEOPLE=<jsonl> and PEOPLE_TABLE=<their player table>,
 * with FROZEN: nobody there was in the fit, so the whole file is read, not one half by name. Kinds from the table's `tags` and `extra`.
 */
const PEOPLE = process.env.SAMPLE === "people";
const CHOICE = process.env.SAMPLE === "choice" || PEOPLE;
const DIR = CHOICE ? CACHE : OWN;
if (PEOPLE && !process.env.FROZEN) throw new Error("SAMPLE=people reads frozen numbers: set FROZEN");
const D = FAIRPLAY.duel;
const MAX = Number(process.argv[2] ?? 24);
const LATE = Number(process.env.LATE ?? 24);
const RIDGE = Number(process.env.RIDGE ?? 1e-3);

/** One counted move of a position: what each idea reads. */
interface Pos {
  s: S;
  j: J;
  real: DuelMove;
  maia: { move: string; p: number }[];
  order: { move: string; exp: number; rank: number }[];
}
interface Player {
  key: string;
  set: S["set"];
  half: 0 | 1;
  games: Pos[][];
}

const judged = new Map<string, J[]>();
if (!PEOPLE) for (const f of readdirSync(DIR).filter((x) => /^judged-\d+\.jsonl$/.test(x)))
  for (const l of readFileSync(DIR + f, "utf8").split("\n"))
    try {
      if (l) {
        const o = JSON.parse(l) as { key: string; g: string; plies: J[] };
        judged.set(o.key + ":" + o.g, o.plies);
      }
    } catch {
      // (A line still being written.)
    }
const bySide = new Map<string, S[]>();
const tagsOf = new Map<string, string[]>();
if (PEOPLE) {
  const text = readFileSync(process.env.PEOPLE_TABLE!, "utf8");
  const parsed = text.trimStart().startsWith("[") ? (JSON.parse(text) as unknown[]) : text.split("\n").filter(Boolean).map((l) => JSON.parse(l) as unknown);
  for (const t of parsed as { p: number; set?: string; tags?: string[]; extra?: string }[]) {
    if (t.set === "exam") continue;
    tagsOf.set(String(t.p), [...new Set([...(t.tags ?? []), ...(t.extra ? [t.extra] : [])])]);
  }
  for (const l of readFileSync(process.env.PEOPLE!, "utf8").split("\n").filter(Boolean)) {
    const { plies, p, error, ...x } = JSON.parse(l) as Omit<S, "key"> & { p: number; error?: string; lv: number[]; plies: (Omit<J, "maia"> & { maia?: [string, number][][] })[] };
    const key = String(p);
    const tags = tagsOf.get(key);
    // (Not in the table, or the exam's: never read.)
    if (error || !tags) continue;
    const at = x.lv.indexOf(x.level);
    if (at < 0) throw new Error("a side's own level isn't among its Maia levels");
    bySide.set(key, [...(bySide.get(key) ?? []), { ...x, key, g: String(x.n), split: 1, set: tags.includes("improver") ? "I" : "R" }]);
    judged.set(key + ":" + x.n, plies.map(({ maia, ...j }) => ({ ...j, ...(maia ? { maia: maia[at]! } : {}) })));
  }
}
if (!PEOPLE) for (const l of readFileSync(DIR + "sides.jsonl", "utf8").split("\n"))
  if (l) {
    const s = JSON.parse(l) as S;
    bySide.set(s.key, [...(bySide.get(s.key) ?? []), s]);
  }
if (CHOICE && !PEOPLE)
  for (const f of readdirSync(DIR).filter((x) => /^alt-\d+\.jsonl$/.test(x)))
    for (const l of readFileSync(DIR + f, "utf8").split("\n").filter(Boolean)) {
      const o = JSON.parse(l) as { id: string; top: Record<string, string[]> };
      for (const j of judged.get(o.id) ?? []) if (o.top[j.ply]?.length) j.other = o.top[j.ply]!;
    }
const MANY = !!process.env.ENGINES;
const asked = new Set<string>();
if (MANY)
  for (const a of askedSides()) {
    asked.add(a.key + ":" + a.g);
    for (const j of judged.get(a.key + ":" + a.g) ?? []) if (a.at[j.ply]) Object.assign(j, { at: a.at[j.ply], more: a.more[j.ply] });
  }
const labels = (PEOPLE ? Object.fromEntries([...bySide.keys()].map((k) => [k, { tos: false }])) : JSON.parse(readFileSync(DIR + "labels.json", "utf8"))) as Record<string, { tos: boolean; closed?: boolean; disabled?: boolean; missing?: boolean }>;
const players: Player[] = [];
const marked: Player[] = [];
for (const [key, sides] of bySide) {
  const label = labels[key];
  if (!label || (!label.tos && (label.closed || label.disabled || label.missing))) continue;
  const games: Pos[][] = [];
  for (const s of sides.sort((a, b) => a.n - b.n)) {
    const js = judged.get(key + ":" + s.g);
    if (!js || games.length >= MAX || (MANY && !asked.has(key + ":" + s.g))) break;
    const g: Pos[] = [];
    for (const j of js) {
      const real = duelMove(s, j);
      if (real && duelSkip(real) === null && (CHOICE || j.other?.length)) g.push({ s, j, real, maia: (j.maia ?? []).map(([move, p]) => ({ move, p })), order: ranked(j) });
    }
    games.push(g);
  }
  // (Players past Maia's range are read by their own bars, which nothing here changes.)
  if (games.length >= 5 && !sides[0]!.above) (label.tos ? marked : players).push({ key, set: sides[0]!.set, half: sides[0]!.split, games });
}

// ---------------- The models ----------------

const logit = (p: number) => Math.log(Math.min(0.995, Math.max(0.005, p)) / (1 - Math.min(0.995, Math.max(0.005, p))));
const features = (p: Pos, m: DuelMove, time: boolean): number[] => {
  const [near, good] = m.human!;
  const x = [logit(near), logit(near + good), Math.min(m.gap ?? 0, 20) / 10, m.near >= 2 ? 1 : 0, Math.min(1, (m.near - 1) / 7), (p.s.level - 1500) / 400, Math.abs(m.bestExp - 0.5) * 2];
  if (time) {
    const base = Number(p.s.tc.split("+")[0]);
    const left = (m.clockMs ?? base * 1000) / 1000;
    const think = m.thinkMs / 1000;
    x.push(Math.log(0.3 + think), Math.log(1 + left), left < 20 ? 1 : 0, think < 1.5 ? 1 : 0);
  }
  return x;
};
type Fit = { w: number[]; mu: number[]; sigma: number[] };
interface Raw {
  plain: { near: Fit; ok: Fit };
  timed: { near: Fit; ok: Fit };
  seat: number[];
}
const lineOf = (f: Fit, x: number[]) => f.w[0]! + x.reduce((t, v, j) => t + f.w[j + 1]! * ((v - f.mu[j]!) / f.sigma[j]!), 0);
interface Model {
  shifted: (p: Pos, m: DuelMove, shift: number) => [number, number, number];
  raw: Raw;
  classes: (p: Pos, m: DuelMove, time: boolean) => [number, number, number];
  within: (p: Pos, m: DuelMove) => number;
}
const fitRaw = (from: Player[]): Raw => {
  if (process.env.CHECKS) console.log(`fit on ${from.length} players, ${from.flatMap((p) => p.games).length} games, ${from.flatMap((p) => p.games.flat()).filter((p) => p.j.other?.length).length} moves; half ${[...new Set(from.map((p) => p.half))]}`);
  const all = from.flatMap((p) => p.games.flat()).filter((p) => p.j.other?.length);
  const of = (time: boolean) => {
    const X = all.map((p) => features(p, p.real, time));
    const o = all.map((p) => duelOutcome(p.real));
    const fit = (y: boolean[]): Fit => (({ w, mu, sigma }) => ({ w, mu, sigma }))(logisticFit(X, y, RIDGE));
    return { near: fit(o.map((v) => v === 0)), ok: fit(o.map((v) => v <= 1)) };
  };
  // The engine user's pick inside a class: how often another engine's best is the class's 1st, 2nd, … by the judge's order.
  const seat = [1, 1, 1, 1, 1, 1, 1, 1];
  for (const p of all) {
    const at = p.order.findIndex((x) => x.move === p.j.other![0]);
    if (at < 0) continue;
    const cls = classOf(p, p.j.other![0]!);
    const same = p.order.filter((x) => classOf(p, x.move) === cls);
    if (same.length > 1) seat[Math.min(7, same.findIndex((x) => x.move === p.j.other![0]))]!++;
  }
  return { plain: of(false), timed: of(true), seat: process.env.SEAT === "flat" ? seat.map(() => 1) : seat };
};
const modelOf = (raw: Raw): Model => {
  const { plain, timed } = raw;
  // (SEAT=flat here too: a frozen file brings its own.)
  const seat = process.env.SEAT === "flat" ? raw.seat.map(() => 1) : raw.seat;
  const sig = (x: number) => 1 / (1 + Math.exp(-x));
  const floor = D.human.floor;
  const classes = (p: Pos, m: DuelMove, time: boolean, shift = 0): [number, number, number] => {
      const f = time ? timed : plain;
      const x = features(p, m, time);
      const near = sig(lineOf(f.near, x) + shift);
      const ok = Math.max(near + 0.005, sig(lineOf(f.ok, x) + shift));
      const c = [near, ok - near, 1 - ok].map((v) => Math.max(floor, v));
      const z = c[0]! + c[1]! + c[2]!;
      return [c[0]! / z, c[1]! / z, c[2]! / z];
  };
  return {
    raw,
    classes,
    shifted: (p, m, shift) => classes(p, m, false, shift),
    within: (p, m) => {
      // (STORED=1: from the fields the live check keeps, alone.)
      if (process.env.STORED) return whichStored(seat, m, p.j.m!.classes);
      const cls = duelOutcome(m);
      if (cls === 2) return 1;
      const same = p.order.filter((x) => classOf(p, x.move) === cls);
      if (same.length < 2) return 1;
      const i = same.findIndex((x) => x.move === m.move);
      if (i < 0) return 1;
      const e = same.map((_, k) => seat[Math.min(7, k)]!);
      const h = same.map((x) => maiaChance(p.maia, x.move, m.legal));
      const he = h.reduce((a, b) => a + b, 0);
      const ee = e.reduce((a, b) => a + b, 0);
      // (A tenth of the person's chance is spread evenly: Maia isn't every person.)
      // (Maia gives none of them any chance: then a person is as likely to pick one as another.)
      return e[i]! / ee / (0.9 * (he > 0 ? h[i]! / he : 1 / same.length) + 0.1 / same.length);
    },
  };
};
function classOf(p: Pos, move: string): 0 | 1 | 2 {
  const x = p.order.find((v) => v.move === move);
  if (!x) return 2;
  return duelOutcome({ rank: x.rank, loss: Math.max(0, (p.order[0]!.exp - x.exp) * 100) });
}

// ---------------- Time against difficulty ----------------

/**
 * How likely a move's time is when the player's times don't follow the position, over how likely when they do as people's do: log(time) from
 * the clock, the ply and the player's own pace, then with the position added, each a normal fitted on one half and read on the other.
 */
interface TimeFit { wa: number[]; wb: number[]; va: number; vb: number }
const solve = (X: number[][], y: number[]): number[] => {
  const k = X[0]!.length;
  const A = Array.from({ length: k }, (_, i) => [...Array.from({ length: k }, (_, j) => (i === j ? 1e-6 : 0)), 0]);
  X.forEach((x, n) => {
    for (let i = 0; i < k; i++) {
      for (let j = 0; j < k; j++) A[i]![j]! += x[i]! * x[j]!;
      A[i]![k]! += x[i]! * y[n]!;
    }
  });
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) if (Math.abs(A[j]![i]!) > Math.abs(A[i]![i]!)) [A[i], A[j]] = [A[j]!, A[i]!];
    for (let j = 0; j < k; j++)
      if (j !== i) {
        const f = A[j]![i]! / A[i]![i]!;
        for (let c = i; c <= k; c++) A[j]![c]! -= f * A[i]![c]!;
      }
  }
  return A.map((x, i) => x[k]! / x[i]!);
};
const dot = (w: number[], x: number[]) => w.reduce((t, v, i) => t + v * x[i]!, 0);
const baseOf = (p: Pos) => Number(p.s.tc.split("+")[0]);
const logTime = (m: DuelMove) => Math.log(0.3 + m.thinkMs / 1000);
/** Each game's usual pace: the player's games before it, against their clock (none before: the average player's, set by the fit's data). */
const usual = new Map<Pos[], number>();
const paceX = (p: Pos, u: number) => [1, u, Math.log(1 + (p.real.clockMs ?? baseOf(p) * 1000) / 1000) - Math.log(1 + baseOf(p)), Math.min(p.real.ply, 80) / 40, Math.log(baseOf(p))];
const hardX = (p: Pos) => {
  const h = p.maia.filter((x) => x.p > 0);
  const [near, good] = p.real.human!;
  return [h.reduce((t, x) => t - x.p * Math.log(x.p), 0), h[0]?.p ?? 0, near, near + good, Math.min(p.real.gap ?? 0, 20) / 10, Math.abs(p.real.bestExp - 0.5), Math.log(p.real.legal)];
};
const paces = (from: Player[]): void => {
  const all = from.flatMap((pl) => pl.games.flat().map((p) => logTime(p.real) - Math.log(baseOf(p))));
  const avg = all.reduce((a, b) => a + b, 0) / Math.max(1, all.length);
  for (const pl of from) {
    let sum = 0;
    let n = 0;
    for (const g of pl.games) {
      usual.set(g, (sum + 10 * avg) / (n + 10));
      for (const p of g) (sum += logTime(p.real) - Math.log(baseOf(p))), n++;
    }
  }
};
const fitTime = (from: Player[]): TimeFit => {
  const t = from.flatMap((pl) => pl.games.flatMap((g) => g.map((p) => ({ y: logTime(p.real), a: paceX(p, usual.get(g)!), b: [...paceX(p, usual.get(g)!), ...hardX(p)] }))));
  const wa = solve(t.map((x) => x.a), t.map((x) => x.y));
  const wb = solve(t.map((x) => x.b), t.map((x) => x.y));
  const v = (w: number[], k: "a" | "b") => t.reduce((q, x) => q + (x.y - dot(w, x[k])) ** 2, 0) / t.length;
  return { wa, wb, va: v(wa, "a"), vb: v(wb, "b") };
};
const timeRatio = (f: TimeFit, g: Pos[], p: Pos, m: DuelMove): number => {
  const a = paceX(p, usual.get(g)!);
  const y = logTime(m);
  const ea = (y - dot(f.wa, a)) ** 2 / f.va + Math.log(f.va);
  const eb = (y - dot(f.wb, [...a, ...hardX(p)])) ** 2 / f.vb + Math.log(f.vb);
  // (Never more than 3 times either way on one move.)
  return Math.exp(Math.max(-Math.log(3), Math.min(Math.log(3), (eb - ea) / 2)));
};
/** The same game's times dealt out again among its moves: times that don't follow the position. */
const dealt = (g: Pos[], rnd: () => number): number[] => {
  const t = g.map((p) => p.real.thinkMs);
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [t[i], t[j]] = [t[j]!, t[i]!];
  }
  return t;
};

/**
 * GUARD=4: the 1 v 1 lane's guard, beside each row without it: a review stands only when the moves past each game's first GUARD counted ones
 * say so on their own, GUARD_BAR of evidence over some run of the newest ten games (by the same model, or as an engine's 2nd or 3rd choice).
 */
const GUARD = Number(process.env.GUARD ?? 4);
const GUARD_BAR = Number(process.env.GUARD_BAR ?? Math.log(20));
const nth = new Map<Pos, number>();
for (const pl of [...players, ...marked]) for (const g of pl.games) g.forEach((p, i) => nth.set(p, i));
const MODELS = ["today", "refit", "clock", "today+move", "refit+move", "refit+move late", "refit+move after", "refit+move capped", "own", "own down", "own hard", "own both", "today+time", "refit+time"] as const;
type ModelName = (typeof MODELS)[number];
const today = (p: Pos, m: DuelMove) => duelMoveRatio(m, p.s.level);
/** A move's ratio under a model, and whether it's a critical moment (today's reading for every model, so only the ratio changes). */
function ratioOf(name: ModelName, M: Model, p: Pos, m: DuelMove): { r: number; crit: boolean } {
  const t = today(p, m);
  let r = t.ratio;
  // (`late`: before this ply, where people play what they prepared, today's reading stands.)
  if (name.endsWith("late") && m.ply < LATE) return { r, crit: t.crit };
  // (`after`: the same for a game's first GUARD counted moves, the guard's own cut, in place of a ply.)
  if (name.endsWith("after") && nth.get(p)! < GUARD) return { r, crit: t.crit };
  if (name.startsWith("refit") || name === "clock") {
    const h = M.classes(p, m, name === "clock");
    // The engine user's chances: today's, but never less often near the best than this person.
    const e = engineChances(m, h[0]);
    r = e[t.outcome]! / h[t.outcome]!;
  }
  if (name.includes("+move")) r *= M.within(p, m);
  // (`capped`: before it, never more evidence than today's reading gives.)
  if (name.endsWith("capped") && m.ply < LATE) r = Math.min(r, t.ratio);
  return { r, crit: t.crit };
}
/** How much people differ from `refit` (a logit's spread): the likeliest for real players' next games given their games before. */
const SPREAD = Number(process.env.SPREAD ?? 0.3);
/** A player's shift from these moves: the likeliest, pulled toward 0. */
function shiftOf(M: Model, at: { p: Pos; m: DuelMove }[], spread = SPREAD): number {
  let d = 0;
  for (let it = 0; it < 6; it++) {
    let g = -d / spread ** 2;
    let h = 1 / spread ** 2;
    for (const { p, m } of at) {
      const c = M.shifted(p, m, d);
      const o = duelOutcome(m);
      // (Two cuts, near the best and good or better, each worth half.)
      g += 0.5 * ((o === 0 ? 1 : 0) - c[0] + (o <= 1 ? 1 : 0) - (c[0] + c[1]));
      h += 0.5 * (c[0] * (1 - c[0]) + (c[0] + c[1]) * c[2]);
    }
    d += g / h;
  }
  return d;
}
/** A career's moves under a model. The history models read the career as it was played, engine help and all. */
function rowsOf(name: ModelName, M: Model, pl: Player, games: DuelMove[][]): R[][] {
  if (name.endsWith("+time")) {
    const f = T[pl.half];
    return games.map((g, gi) => g.map((m, i) => (({ r, crit }) => ({ r: r * timeRatio(f, pl.games[gi]!, pl.games[gi]![i]!, m), crit }))(ratioOf(name, M, pl.games[gi]![i]!, m))));
  }
  if (!name.startsWith("own")) return games.map((g, gi) => g.map((m, i) => ratioOf(name, M, pl.games[gi]![i]!, m)));
  const past: { p: Pos; m: DuelMove }[] = [];
  const easy: { p: Pos; m: DuelMove }[] = [];
  return games.map((g, gi) => {
    const now = g.map((m, i) => ({ p: pl.games[gi]![i]!, m, t: today(pl.games[gi]![i]!, m) }));
    const before = name === "own hard" ? 0 : shiftOf(M, past);
    easy.push(...now.filter((x) => !x.t.crit));
    const calm = name === "own hard" || name === "own both" ? shiftOf(M, easy) : 0;
    past.push(...now);
    return now.map(({ p, m, t }) => {
      let d = name === "own" ? before : Math.min(0, before);
      if (t.crit && (name === "own hard" || name === "own both")) d = Math.min(d, calm);
      const h = M.shifted(p, m, d);
      return { r: engineChances(m, h[0])[t.outcome]! / h[t.outcome]!, crit: t.crit };
    });
  });
}
const sigm = (x: number) => 1 / (1 + Math.exp(-x));
function engineChances(m: DuelMove, person: number): [number, number, number] {
  const f = [1, (m.gap ?? 0) >= D.hardGap ? 1 : 0, m.near >= 2 ? 1 : 0];
  const lin = (w: readonly number[]) => w.reduce((t, c, i) => t + c * f[i]!, 0);
  const p0 = Math.min(0.98, sigm(lin(D.cheat.best)));
  const p01 = Math.max(p0 + 0.02 * (1 - p0), Math.min(0.98, sigm(lin(D.cheat.good))));
  const q0 = Math.max(p0, person);
  const good = (p01 - p0) / (1 - p0);
  return [q0, (1 - q0) * good, Math.max(1e-3, (1 - q0) * (1 - good))];
}

// ---------------- Adding up ----------------

/** The game's own check for an engine's 2nd or 3rd choice, over the newest ten games: every row has it, as the game does. */
function second(games: DuelMove[][], level: (g: number) => number): number[] {
  const rs = games.map((g, i) => g.map((m) => duelSecondRatio(m, level(i))).filter((x): x is number => x !== null));
  return games.map((_, k) => {
    const from = Math.max(0, k - D.windowGames + 1);
    return games.slice(from, k + 1).filter((x) => x.length >= D.minCounted).length >= D.minGames ? mixtureFit(rs.slice(from, k + 1).flat()).evidence : 0;
  });
}
/** The share of clean careers fitted over a bar: an exponential past the careers' `from` quantile. */
const tail = (x: number[]) => {
  const from = x.length >= 200 ? 0.9 : 0.8;
  const u = quantile(x, from);
  const over = x.filter((v) => v > u).map((v) => v - u);
  const mean = over.reduce((a, b) => a + b, 0) / Math.max(1, over.length);
  return { share: (bar: number) => (1 - from) * Math.exp(-(bar - u) / mean), bar: (share: number) => u + mean * Math.log((1 - from) / share) };
};

// ---------------- Engine users planted on these positions, with another engine's own moves ----------------

/** Spikes: in a share of the games, one run of the player's own moves in a row (counted or not), from a counted move at random. */
const spike = (share: number, from: number, to: number) => ({ share, from, to });
const seenAt = (p: Pos): Seen => ({ bestExp: p.real.bestExp, judge: p.order[0]!.move, full: p.j.other![0]!, at: p.j.at ?? {} });
/** A planted move as the check would record it: one our judge didn't list among its best is scored as a pick is (`more`). */
const swapped = (p: Pos, move: string | null): DuelMove | null => (move === null ? null : replaced(p.s, p.j.more ? { ...p.j, scores: [...p.j.scores!, ...p.j.more] } : p.j, move));
/**
 * Whose move a planted engine user plays. The seat counts how the second engine picks inside a class, and by default the same engine is
 * planted, so the reading knows its habits. PLANT takes other habits: the judge's own best (`judge`), any near-best move alike (`any`), the
 * near-best move a person is likeliest to play (`natural`). SEAT=flat takes the knowledge away.
 */
const PLANT = process.env.PLANT ?? "second";
const nearBest = (p: Pos) => p.order.filter((x) => classOf(p, x.move) === 0).map((x) => x.move);
const theirs = (p: Pos, rnd: () => number): string => {
  if (PLANT === "judge") return p.order[0]!.move;
  if (PLANT === "any") return ((v) => v[Math.floor(rnd() * v.length)]!)(nearBest(p));
  if (PLANT === "natural") return nearBest(p).sort((a, b) => maiaChance(p.maia, b, p.real.legal) - maiaChance(p.maia, a, p.real.legal))[0]!;
  return p.j.other![0]!;
};
const topOf = (p: Pos): string[] => (PLANT === "second" ? p.j.other! : p.order.slice(0, 3).map((x) => x.move));
const DRAWS = (process.env.DRAWS ?? "0,1").split(",").map(Number);
const KINDS: { name: string; spike?: ReturnType<typeof spike>; when: (p: Pos, game: number, rnd: () => number) => boolean; pick: (p: Pos, rnd: () => number) => string | null }[] = MANY ? HABITS.map((h) => ({ name: h.name, when: (p, _g, r) => h.when(seenAt(p), r), pick: (p, r) => h.pick(seenAt(p), r) })) : [
  { name: "every move", when: () => true, pick: theirs },
  { name: "40% of moves", when: (_p, _g, r) => r() < 0.4, pick: theirs },
  { name: "30% of moves", when: (_p, _g, r) => r() < 0.3, pick: theirs },
  { name: "20% of moves", when: (_p, _g, r) => r() < 0.2, pick: theirs },
  { name: "hard moments only", when: (p) => today(p, p.real).crit, pick: theirs },
  { name: "every move, 1 game in 3", when: (_p, g) => g % 3 === 1, pick: theirs },
  { name: "60% of moves, 1 game in 3", when: (_p, g, r) => g % 3 === 1 && r() < 0.6, pick: theirs },
  { name: "every move when behind", when: (p) => p.real.bestExp < 0.45, pick: theirs },
  ...([["spikes of 2 to 8 moves, 4 games in 5", spike(0.8, 2, 8)], ["spikes of 2 to 8 moves, half the games", spike(0.5, 2, 8)], ["spikes of 2 to 4, 4 games in 5", spike(0.8, 2, 4)], ["spikes of 5 to 8, 4 games in 5", spike(0.8, 5, 8)]] as const).map(([name, sp]) => ({ name, spike: sp, when: () => false, pick: theirs })),
  { name: "its top 3 at random", when: () => true, pick: (p, r) => topOf(p)[Math.floor(r() * topOf(p).length)]! },
];

/** Honest people whose first counted moves past theory were prepared with an engine: the judge's best there (as earlier reports planted it). */
const PREPARED = (process.env.PREPARED ?? "2,4").split(",").map(Number);

const readable = players.filter((p) => p.games.flat().length >= 30);
if (!CHOICE && !existsSync(DIR + "seen.json")) writeFileSync(DIR + "seen.json", JSON.stringify(readable.map((p) => p.key)));
// (FRESH=seen-first.json: another list of players already looked at.)
const seen = new Set(CHOICE ? [] : (JSON.parse(readFileSync(DIR + (process.env.FRESH?.endsWith(".json") ? process.env.FRESH : "seen.json"), "utf8")) as string[]));
const people = (process.env.FRESH ? readable.filter((p) => !seen.has(p.key)) : readable).filter((p) => !process.env.FROZEN || p.half === 1);
{
  const plies = people.flatMap((p) => p.games.flatMap((g) => g.slice(0, 4).map((x) => x.real.ply)));
  console.log(`a game's first four counted moves: ply ${quantile(plies, 0.1)} to ${quantile(plies, 0.9)}, median ${median(plies)}`);
}
interface Frozen { raw: Raw; bars: Record<string, { one: number; run: number }> }
const frozen = process.env.FROZEN ? (JSON.parse(readFileSync(process.env.FROZEN, "utf8")) as Frozen) : null;
const M = frozen ? ([modelOf(frozen.raw), modelOf(frozen.raw)] as const) : ([modelOf(fitRaw(readable.filter((p) => p.half === 1))), modelOf(fitRaw(readable.filter((p) => p.half === 0)))] as const);
console.log(`${people.length} clean players (${people.filter((p) => p.set === "I").length} improvers), ${people.reduce((t, p) => t + p.games.length, 0)} games, median ${median(people.map((p) => p.games.length))} a player; ${people.reduce((t, p) => t + p.games.flat().length, 0)} counted moves`);

if (process.env.CHECKS) {
  // (reading.ts says the same as this file, move by move.)
  let most = 0;
  let n = 0;
  for (const pl of people) for (const g of pl.games) {
    const Mx = M[pl.half];
    const f = { near: Mx.raw.plain.near, ok: Mx.raw.plain.ok, seat: Mx.raw.seat };
    const pure = gameRatios(f, { level: g[0]?.s.level ?? 0, moves: g.map((p) => ({ m: p.real, which: whichMove(f.seat, p.real, p.order, (mv) => maiaChance(p.maia, mv, p.real.legal)) })) }, GUARD);
    g.forEach((p, i) => (n++, (most = Math.max(most, Math.abs(Math.log(pure[i]!.r / ratioOf("refit+move after", Mx, p, p.real).r))))));
  }
  const gaps = people.flatMap((pl) => pl.games.flat().flatMap((p) => [p.real, ...(p.j.other?.length ? [replaced(p.s, p.j, p.j.other[0]!) ?? p.real] : [])].map((m) => {
    const seat = M[pl.half].raw.seat;
    return Math.abs(Math.log(whichStored(seat, m, p.j.m!.classes) / whichMove(seat, m, p.order, (mv) => maiaChance(p.maia, mv, p.real.legal))));
  }))).sort((a, b) => a - b);
  const q = (x: number) => gaps[Math.min(gaps.length - 1, Math.floor(x * gaps.length))]!.toFixed(4);
  console.log(`which move, from the stored fields alone: ${gaps.length} moves, apart in log ratio: middle ${q(0.5)}, 90% ${q(0.9)}, 99% ${q(0.99)}, most ${q(1)}; over 0.05: ${gaps.filter((v) => v > 0.05).length}`);
  console.log(`reading.ts against this file: ${n} moves, at most ${most.toExponential(1)} apart in log ratio`);
}
if (process.env.MOVES_OUT) {
  // (share.ts's input: each counted move as numbers, the player's own and the same position with the second engine's best; no name, no move.)
  const side = (m: DuelMove, M1: Model, p: Pos) => [duelOutcome(m), +M1.within(p, m).toFixed(4), +today(p, m).ratio.toFixed(4)];
  // (Somebody with a position the second engine never saw counts as an honest person only: `honest`, no engine moves planted.)
  // (OPEN=1: each game's first five moves too, openings.ts.)
  if (process.env.OPEN) loadScores();
  const out = people.map((pl) => {
    const all = pl.games.flat().every((p) => p.j.other?.length);
    const Mx = M[pl.half];
    return { half: pl.half, set: pl.set, ...(all ? {} : { honest: true }), ...(PEOPLE ? { tags: tagsOf.get(pl.key) } : {}), level: pl.games.flat()[0]!.s.level, ...(process.env.OPEN ? { opens: pl.games.map((g) => (g[0] ? openingOf(g[0].s) : null)) } : {}), games: pl.games.map((g) => g.map((p) => {
      const x = features(p, p.real, false);
      const f = [1, (p.real.gap ?? 0) >= D.hardGap ? 1 : 0, p.real.near >= 2 ? 1 : 0];
      const lin = (w: readonly number[]) => w.reduce((t, c, i) => t + c * f[i]!, 0);
      const e0 = Math.min(0.98, sigm(lin(D.cheat.best)));
      const e1 = Math.max(e0 + 0.02 * (1 - e0), Math.min(0.98, sigm(lin(D.cheat.good))));
      // (FINDS=1: what finds.ts reads, [ply, Maia's chance of the near-best moves, gap, near, expected, sixth best within a point, her likeliest move's chance, legal moves].)
      const more = process.env.FINDS ? { f: [p.real.ply, p.real.human![0], p.real.gap ?? 100, p.real.near, p.real.bestExp, p.order[5] && (p.order[0]!.exp - p.order[5].exp) * 100 <= 1 ? 1 : 0, Math.max(0, ...p.maia.map((v) => v.p)), p.real.legal] } : {};
      return { ...more, a: +lineOf(Mx.raw.plain.near, x).toFixed(4), b: +lineOf(Mx.raw.plain.ok, x).toFixed(4), e0: +e0.toFixed(4), g: +((e1 - e0) / (1 - e0)).toFixed(4), c: today(p, p.real).crit ? 1 : 0, own: side(p.real, Mx, p), eng: side((all && replaced(p.s, p.j, p.j.other![0]!)) || p.real, Mx, p) };
    })) };
  });
  writeFileSync(process.env.MOVES_OUT, out.map((x) => JSON.stringify(x)).join("\n") + "\n");
  console.log(`${out.length} players' moves written`);
  process.exit(0);
}
// How well each person model explains real people's moves it wasn't fitted on (mean log chance of the outcome; higher is better).
{
  const rows: Record<string, number[]> = { refit: [], clock: [] };
  for (const pl of people) for (const p of pl.games.flat()) for (const k of ["refit", "clock"]) rows[k]!.push(Math.log(M[pl.half].classes(p, p.real, k === "clock")[duelOutcome(p.real)]!));
  for (const k of Object.keys(rows)) console.log(`fit on people not used: ${k} ${(rows[k]!.reduce((a, b) => a + b, 0) / rows[k]!.length).toFixed(4)}`);
}

// Does a player's past say anything about their next game? The mean log chance of each next game's moves, by how far a shift may go.
if (process.env.CHECKS)
  for (const spread of [1e-6, 0.1, 0.2, 0.3, 0.45, 0.7]) {
    let sum = 0;
    let n = 0;
    for (const pl of people)
      for (let k = 1; k < pl.games.length; k++) {
        const d = shiftOf(M[pl.half], pl.games.slice(0, k).flat().map((p) => ({ p, m: p.real })), spread);
        for (const p of pl.games[k]!) (sum += Math.log(M[pl.half].shifted(p, p.real, d)[duelOutcome(p.real)]!)), n++;
      }
    console.log(`next games given the games before, spread ${spread}: ${(sum / n).toFixed(5)} a move over ${n}`);
  }
/** Players Lichess marked, read as everyone else is (their own half's models are the other half's clean people's). */
paces([...readable, ...marked]);
const T = [fitTime(readable.filter((p) => p.half === 1 || frozen)), fitTime(readable.filter((p) => p.half === 0 || frozen))] as const;
{
  const ev = (g: Pos[], half: 0 | 1, t?: number[]) => g.reduce((x, p, i) => x + Math.log(timeRatio(T[half], g, p, t ? { ...p.real, thinkMs: t[i]! } : p.real)), 0);
  const rnd = mulberry32(7);
  const rows = (from: Player[]) => from.flatMap((pl) => pl.games.filter((g) => g.length >= 8).map((g) => ({ n: g.length, real: ev(g, pl.half), dealt: ev(g, pl.half, dealt(g, rnd)) })));
  const clean = rows(people);
  const bar = quantile(clean.map((x) => x.real), 0.99);
  const a = (v: { n: number; real: number; dealt: number }[], k: "real" | "dealt") => `${(v.reduce((t, x) => t + x[k], 0) / Math.max(1, v.reduce((t, x) => t + x.n, 0))).toFixed(4)} a move, ${v.filter((x) => x[k] > bar).length} of ${v.length} games over the bar 1 clean game in 100 passes`;
  console.log(`times that ignore the position, log time's spread ${Math.sqrt(T[0].va).toFixed(3)} by clock and pace, ${Math.sqrt(T[0].vb).toFixed(3)} with the position; evidence: clean ${a(clean, "real")}; the same times dealt out again ${a(clean, "dealt")}; marked players (${marked.length}) ${a(rows(marked), "real")}`);
}
type Res = { name: ModelName; add: "run" | "games"; one: number[]; run: number[]; clean: Peak[] };
const results: Res[] = [];
if (process.env.CHECKS) {
  // Where today's person differs from real ones: the share near the best and of mistakes, expected and seen.
  const all = people.flatMap((p) => p.games.flat().map((x) => ({ x, half: p.half })));
  const base = (p: Pos) => Number(p.s.tc.split("+")[0]) * 1000;
  const cuts: [string, (p: Pos) => boolean][] = [
    ["all", () => true],
    ["level under 1500", (p) => p.s.level < 1500],
    ["1500 to 1900", (p) => p.s.level >= 1500 && p.s.level < 1900],
    ["1900 and over", (p) => p.s.level >= 1900],
    ["played within 1.5 s", (p) => p.real.thinkMs < 1500],
    ["1.5 to 8 s", (p) => p.real.thinkMs >= 1500 && p.real.thinkMs < 8000],
    ["8 s or more", (p) => p.real.thinkMs >= 8000],
    ["under a tenth of the clock left", (p) => (p.real.clockMs ?? 1e9) < 0.1 * base(p)],
    ["over half the clock left", (p) => (p.real.clockMs ?? 0) > 0.5 * base(p)],
    ["a mistake likelier than not", (p) => today(p, p.real).crit],
  ];
  console.log("| Real people's moves | Moves | Near the best: expected today / seen | Mistakes: expected today / seen | Expected by `clock`: near / mistakes |\n| --- | --- | --- | --- | --- |");
  for (const [name, f] of cuts) {
    const w = all.filter(({ x }) => f(x));
    const avg = (g: (v: (typeof w)[number]) => number) => ((100 * w.reduce((t, v) => t + g(v), 0)) / Math.max(1, w.length)).toFixed(1);
    console.log(`| ${name} | ${w.length} | ${avg(({ x }) => duelHumanClasses(x.real, x.s.level)[0])} / ${avg(({ x }) => (duelOutcome(x.real) === 0 ? 1 : 0))} | ${avg(({ x }) => duelHumanClasses(x.real, x.s.level)[2])} / ${avg(({ x }) => (duelOutcome(x.real) === 2 ? 1 : 0))} | ${avg(({ x, half }) => M[half].classes(x, x.real, true)[0])} / ${avg(({ x, half }) => M[half].classes(x, x.real, true)[2])} |`);
  }
  // How few moves carry a game's evidence: the share of all |log ratio| in each game's strongest 3, 5 and 8 moves (an engine user's game).
  const share = (n: number) => {
    let top = 0;
    let sum = 0;
    for (const p of people) for (const g of p.games) {
      const l = g.filter((x) => x.j.other?.length).map((x) => Math.abs(Math.log(today(x, replaced(x.s, x.j, x.j.other![0]!) ?? x.real).ratio))).sort((a, b) => b - a);
      top += l.slice(0, n).reduce((a, b) => a + b, 0);
      sum += l.reduce((a, b) => a + b, 0);
    }
    return Math.round((100 * top) / sum);
  };
  console.log(`a game's strongest 3 / 5 / 8 moves hold ${share(3)}% / ${share(5)}% / ${share(8)}% of its evidence (${(all.length / people.reduce((t, p) => t + p.games.length, 0)).toFixed(1)} counted moves a game)`);
}
if (MANY) {
  // Each engine's best move in the same positions: how it looks to our judge, and the evidence a move under each reading, with the range
  // (95%, players drawn again) of its difference from the full network's, the engine the other lanes plant.
  const NAMES = ["today", "refit+move late", "refit+move after"] as const;
  const at = people.flatMap((pl, who) => pl.games.flat().map((p) => ({ p, who, half: pl.half })));
  const ev = (name: ModelName, x: (typeof at)[number], m: DuelMove) => Math.log(ratioOf(name, M[x.half], x.p, m).r);
  const rnd = mulberry32(11);
  const draws = Array.from({ length: 400 }, () => people.map(() => Math.floor(rnd() * people.length)));
  const range = (v: { who: number; d: number }[]): string => {
    const sum = people.map(() => [0, 0]);
    for (const x of v) (sum[x.who]![0]! += x.d), sum[x.who]![1]!++;
    const means = draws.map((d) => d.reduce((t, i) => t + sum[i]![0]!, 0) / Math.max(1, d.reduce((t, i) => t + sum[i]![1]!, 0)));
    return `${quantile(means, 0.025).toFixed(2)} to ${quantile(means, 0.975).toFixed(2)}`;
  };
  console.log(`| Whose move | Positions | Our judge's best | Near the best | Mistakes | Outside our judge's list | ${NAMES.map((n) => `${n}: evidence a move (against the full network's)`).join(" | ")} |\n|${" --- |".repeat(6 + NAMES.length)}`);
  const rows: { name: string; of: (p: Pos) => DuelMove | null; on: (p: Pos) => boolean }[] = [
    { name: "the person", of: (p) => p.real, on: () => true },
    ...SOURCES.map((s) => ({ name: s.name, of: (p: Pos) => swapped(p, s.best(seenAt(p))), on: (p: Pos) => s.best(seenAt(p)) !== null })),
  ];
  const deep = SOURCES.find((s) => s.name.endsWith("deep"))!;
  for (const s of SOURCES.filter((x) => x.name.endsWith("phone"))) rows.push({ name: `${s.name}, where the deep search looked`, of: (p) => swapped(p, s.best(seenAt(p))), on: (p) => deep.best(seenAt(p)) !== null });
  for (const r of rows) {
    const v = at.filter((x) => r.on(x.p)).flatMap((x) => ((m, full) => (m && full ? [{ x, m, full }] : []))(r.of(x.p), swapped(x.p, x.p.j.other![0]!)));
    const pct = (f: (y: (typeof v)[number]) => boolean) => `${((100 * v.filter(f).length) / Math.max(1, v.length)).toFixed(0)}%`;
    const cells = NAMES.map((n) => {
      const d = v.map((y) => ({ who: y.x.who, e: ev(n, y.x, y.m), d: ev(n, y.x, y.m) - ev(n, y.x, y.full) }));
      return `${(d.reduce((t, y) => t + y.e, 0) / Math.max(1, d.length)).toFixed(3)} (${range(d)})`;
    });
    console.log(`| ${r.name} | ${v.length} | ${pct((y) => y.m.move === y.x.p.order[0]!.move)} | ${pct((y) => duelOutcome(y.m) === 0)} | ${pct((y) => duelOutcome(y.m) === 2)} | ${pct((y) => !y.x.p.order.some((o) => o.move === y.m.move))} | ${cells.join(" | ")} |`);
  }
}
const rowsOut: string[] = [];
const parity = [0, 0, 0];
// A person's moves should make an engine user no likelier on average: the mean ratio over real people's moves is 1 when the person is
// read right, and over 1 when they're read as more engine-like than they are.
for (const name of MODELS.filter((x) => !x.startsWith("own") && !x.endsWith("+time"))) {
  const mean = (f: (p: Pos) => boolean) => {
    const v = people.flatMap((pl) => pl.games.flat().filter(f).map((p) => ratioOf(name, M[pl.half], p, p.real).r));
    return (v.reduce((a, b) => a + b, 0) / Math.max(1, v.length)).toFixed(3);
  };
  const per = (pick: (p: Pos) => DuelMove) => {
    const v = people.flatMap((pl) => pl.games.flat().filter((p) => p.j.other?.length).map((p) => Math.log(ratioOf(name, M[pl.half], p, pick(p)).r)));
    return (v.reduce((a, b) => a + b, 0) / v.length).toFixed(3);
  };
  console.log(`${name}: mean ratio on people ${mean(() => true)} (level under 1500 ${mean((p) => p.s.level < 1500)}, 1900 and over ${mean((p) => p.s.level >= 1900)}, hard moments ${mean((p) => today(p, p.real).crit)}); evidence a move, people ${per((p) => p.real)}, another engine's best ${per((p) => replaced(p.s, p.j, p.j.other![0]!) ?? p.real)}`);
}
for (const name of MODELS)
  for (const add of ["run", "games"] as const) {
    if (add === "games" && name !== "today" && name !== "refit+move capped") continue;
    const clean = people.map((pl) => peaks(rowsOf(name, M[pl.half], pl, pl.games.map((g) => g.map((p) => p.real))), add));
    const top = (k: keyof Peak) => clean.map((c) => Math.max(0, ...c[k]));
    results.push({ name, add, one: top("one"), run: top("run"), clean });
  }
const base = results.find((r) => r.name === "today" && r.add === "run")!;
/**
 * Three ways to set a row's bars, each for one half of the players from the OTHER half's clean careers only:
 *   - `today's bars`: 8 and 14 as they are;
 *   - `equal tail`: where the tail fit leaves as many clean careers over as it leaves over today's bars on today's reading;
 *     (reading frozen models, both of these come from the players read themselves: `frozen bars` are the ones set beforehand)
 *   - `equal 1%`: the 99.5th percentile of each of the two (about 1 clean career in 100 over either), today's row too: nothing fitted.
 */
const HOW = ["today's bars", "today's bars, guard", "equal tail", "equal 1%", "frozen bars"] as const;
const pickHalf = (v: number[], half: 0 | 1) => v.filter((_, i) => people[i]!.half === half);
function barsFor(r: Res, how: (typeof HOW)[number], from: 0 | 1): { one: number; run: number } {
  if (how === "frozen bars") return frozen!.bars[r.name]!;
  if (how.startsWith("today's bars") || (how === "equal tail" && r === base)) return { one: r === base ? D.fast.one : Number(process.env.BAR_ONE ?? D.fast.one), run: D.levels.review };
  if (how === "equal 1%") return { one: quantile(pickHalf(r.one, from), 0.995), run: quantile(pickHalf(r.run, from), 0.995) };
  const t = (k: "one" | "run", bar: number) => tail(pickHalf(r[k], from)).bar(tail(pickHalf(base[k], from)).share(bar));
  return { one: t("one", D.fast.one), run: t("run", D.levels.review) };
}
const shares = ([0, 1] as const).filter((h) => pickHalf(base.one, h).length).map((h) => 1000 * (tail(pickHalf(base.one, h)).share(D.fast.one) + tail(pickHalf(base.run, h)).share(D.levels.review)));
console.log(`today's bars leave a fitted ${shares.map((x) => x.toFixed(2)).join(" and ")} clean careers per 1,000 over them (each half's)`);
if (process.env.FREEZE) {
  // (barsFor's half 0: today's bars for today's row, the equal tail for the rest. M[1] is the model fitted on half 0.)
  const bars = Object.fromEntries(results.filter((r) => r.add === "run").map((r) => [r.name, barsFor(r, "equal tail", 0)]));
  writeFileSync(process.env.FREEZE, JSON.stringify({ raw: M[1].raw, bars } satisfies Frozen));
}
const KEEP = new Set((process.env.ROWS ?? "").split(",").filter(Boolean));
const plantable = people.filter((pl) => pl.games.flat().every((p) => p.j.other?.length));
if (plantable.length < people.length) console.log(`engine users planted on ${plantable.length} of them (the rest have no second engine's moves)`);
const planted = KINDS.map((k) => plantable.flatMap((pl) => DRAWS.map((draw) => {
  const rnd = mulberry32(fnv1a(`${pl.key}|${k.name}|${draw}`));
  return { pl, draw, games: pl.games.map((g, gi) => {
    // (DEALT=1: a move the engine gave also takes a time that ignores the position. Without it, the person's own time stands.)
    const t = process.env.DEALT ? dealt(g, mulberry32(fnv1a(`${pl.key}|${gi}|${draw}|time`))) : null;
    let [lo, hi] = [Infinity, -Infinity];
    if (k.spike && g.length && rnd() < k.spike.share) {
      lo = g[Math.floor(rnd() * g.length)]!.real.ply;
      hi = lo + 2 * (k.spike.from + Math.floor(rnd() * (k.spike.to - k.spike.from + 1)) - 1);
    }
    return g.map((p, i) => {
      const m = k.when(p, gi, rnd) || (p.real.ply >= lo && p.real.ply <= hi) ? swapped(p, k.pick(p, rnd)) : null;
      return m ? (t ? { ...m, thinkMs: t[i]! } : m) : p.real;
    });
  }) };
})));
const honest = [
  { name: "clean", games: people.map((pl) => pl.games.map((g) => g.map((p) => p.real))) },
  ...PREPARED.map((n) => ({ name: `prepared ${n}`, games: people.map((pl) => pl.games.map((g) => g.map((p, i) => (i < n ? (replaced(p.s, p.j, p.order[0]!.move) ?? p.real) : p.real)))) })),
];
interface Read { pk: Peak; s2: number[]; later: (k: number) => number }
const laterOf = (rs: R[][], games: DuelMove[][], level: (g: number) => number) => {
  const a = rs.map((g) => g.slice(GUARD).map((x) => x.r));
  const b = games.map((g, i) => g.slice(GUARD).map((m) => duelSecondRatio(m, level(i))).filter((x): x is number => x !== null));
  return (k: number): number => {
    let most = 0;
    for (let n = 1; n <= Math.min(D.windowGames, k + 1); n++) for (const v of [a, b]) most = Math.max(most, mixtureFit(v.slice(k + 1 - n, k + 1).flat()).evidence);
    return most;
  };
};
for (const r of results) {
  if (KEEP.size && !KEEP.has(r.name)) continue;
  // (Each career's evidence once; the bars are then laid over it.)
  const read = (pl: Player, games: DuelMove[][]): Read => {
    const rs = rowsOf(r.name, M[pl.half], pl, games);
    const level = (g: number) => pl.games[g]![0]?.s.level ?? D.human.levelMin;
    return { pk: peaks(rs, r.add), s2: second(games, level), later: laterOf(rs, games, level) };
  };
  {
    const at = marked.map((pl) => peaks(rowsOf(r.name, M[pl.half], pl, pl.games.map((g) => g.map((p) => p.real))), r.add));
    const bars = barsFor(r, "equal 1%", frozen ? 1 : 0);
    console.log(`${r.name}, ${r.add}: marked players over the equal 1% bars ${at.filter((x) => Math.max(0, ...x.one) >= bars.one || Math.max(0, ...x.run) >= bars.run).length} of ${marked.length}`);
  }
  const own = honest.map((h) => people.map((pl, i) => read(pl, h.games[i]!)));
  const users = planted.map((v) => v.map((x) => ({ ...x, read: read(x.pl, x.games) })));
  if (process.env.DUMP) {
    // (Each career's reading after every game, in shares of today's bars: numbers only, for the equal-count comparison and its ranges.)
    const line = (x: Read) => x.pk.one.map((v, i) => +Math.max(v / D.fast.one, x.pk.run[i]! / D.levels.review).toFixed(3));
    appendFileSync(process.env.DUMP, JSON.stringify({ name: r.name, add: r.add, who: people.map((p) => ({ set: p.set, level: p.games.flat()[0]!.s.level, half: p.half })), honest: Object.fromEntries(honest.map((h, k) => [h.name, own[k]!.map(line)])), kinds: Object.fromEntries(KINDS.map((k, i) => [k.name, users[i]!.map((x) => ({ i: people.indexOf(x.pl), v: line(x.read), later: x.games.map((_, k) => +x.read.later(k).toFixed(3)) }))])) }) + "\n");
  }
  for (const how of HOW) {
    if (how === "frozen bars" && (r.add !== "run" || !frozen?.bars[r.name])) continue;
    const bars = ([0, 1] as const).map((h) => barsFor(r, how, frozen ? 1 : ((1 - h) as 0 | 1)));
    const at = (pl: Player, x: Read) => x.pk.one.findIndex((v, i) => (v >= bars[pl.half]!.one || x.pk.run[i]! >= bars[pl.half]!.run || x.s2[i]! >= D.second.review) && (!how.endsWith("guard") || x.later(i) >= GUARD_BAR));
    const over = (f: (p: Player) => boolean) => {
      const v = people.map((pl, i) => ({ pl, hit: at(pl, own[0]![i]!) >= 0 })).filter((x) => f(x.pl));
      return `${v.filter((x) => x.hit).length} of ${v.length}`;
    };
    const per1000 = (v: number[]) => Math.round((1000 * v.filter((x) => x >= 0).length) / v.length);
    const prepared = own.slice(1).map((v) => per1000(v.map((x, i) => at(people[i]!, x))));
    const cells = users.map((v) => {
      const hit = v.map((x) => at(x.pl, x.read));
      if (!MANY) return String(per1000(hit));
      // (Two careers a person aren't two people: the range draws people again.)
      const by = new Map<string, number[]>();
      v.forEach((x, i) => by.set(x.pl.key, [...(by.get(x.pl.key) ?? []), hit[i]! >= 0 ? 1 : 0]));
      const each = [...by.values()].map((h) => h.reduce((t, y) => t + y, 0) / h.length);
      const rnd = mulberry32(5);
      const means = Array.from({ length: 400 }, () => each.reduce((t) => t + each[Math.floor(rnd() * each.length)]!, 0) / each.length);
      return `${per1000(hit)} (${Math.round(1000 * quantile(means, 0.025))} to ${Math.round(1000 * quantile(means, 0.975))})`;
    });
    // (Today's row against the game's own code: does duelLevel say review at some game exactly when this reading does?)
    if (r === base && how === "today's bars")
      for (const x of users.flat().filter((y) => y.draw === 0 && fnv1a(y.pl.key) % Math.ceil(people.length / 60) === 0)) {
        const inputs = x.pl.games.map((g, gi) => (g[0] ? gameInput(g[0].s, x.games[gi]!) : null)).filter((y) => y !== null);
        const real = inputs.some((y, i) => duelLevel(inputs.slice(0, i + 1), y.rating ?? null, y.at + 1000).level === "review");
        parity[real === at(x.pl, x.read) >= 0 ? 0 : real ? 1 : 2]!++;
      }
    const bar = `${bars.map((x) => x.one.toFixed(1)).join(", ")} / ${bars.map((x) => x.run.toFixed(1)).join(", ")}`;
    rowsOut.push(`| ${r.name}, ${r.add}: ${how} | ${bar} | ${Math.max(...r.one).toFixed(1)} / ${Math.max(...r.run).toFixed(1)} | ${over((p) => p.set === "R")} | ${over((p) => p.set === "I")} | ${over((p) => p.games.flat()[0]!.s.level >= 2100)} | ${prepared.join(" / ")} | ${cells.join(" | ")} |`);
  }
}
console.log(`today's row against the game's own duelLevel over the planted careers: the same ${parity[0]}, only the game reviews ${parity[1]}, only this reading ${parity[2]}`);
console.log(`| Read | Bars: one game / run | Clean highest | At random over | Improvers over | Read at 2100+ over | Prepared ${PREPARED.join(" / ")} a game | ${KINDS.map((k) => k.name).join(" | ")} |`);
console.log(`|${" --- |".repeat(7 + KINDS.length)}`);
console.log(rowsOut.join("\n"));
