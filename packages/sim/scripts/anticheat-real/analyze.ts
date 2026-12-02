/**
 * Step 4 of fair play on real games (common.ts): the judged real players read as the game reads them, and the new checks measured.
 *   - **Today's 1 v 1 level** (core duelLevel, unchanged): each player's games replayed one at a time, the level after each; clean players'
 *     reviews and watches over their 30 games, marked players' catch within 1, 3, 5, 10 and all their games.
 *   - **Timing** (timing.ts) on the judge's own numbers; **rank shape** (Fable's idea 3: good-but-not-best moves against those of clean
 *     players with the same share of mistakes; and a mixture against an engine's 2nd or 3rd choice, position by position); **the level a
 *     player's mistakes read at** (Fable's idea 2); **hard finds** (Eric's idea: past move 15, moves near the engine's best that a person at
 *     the level finds at most `human.findMax` of the time, against the number a person there would find).
 *   - **Engine users planted on real positions**: the held-out clean players' own positions with an engine's moves in place of theirs
 *     (every move, a share of them, the engine's 2nd or 3rd choice), read by the same level and checks.
 * Bars for a new check are set on the fit half's clean players and read on the held-out half. Writes `analysis.json` and `tables.md` in
 * the cache (counts and rates only).
 *
 *   npx tsx packages/sim/scripts/anticheat-real/analyze.ts
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { FAIRPLAY, duelHumanClasses, duelLevel, duelOutcome, duelSecondRatio, duelSkip, mixtureFit, mulberry32, type DuelGameInput, type DuelMove } from "@chessroyale/core";
import { duelPositions } from "@chessroyale/chess/duel";
import { CACHE, MONTH, groupOf, splitOf, type Group, type Speed } from "./common.ts";
import { BANDS, MISTAKE_LEVELS, bandOf, maiaChance, type Judged, type Side } from "./judge.ts";
import type { Label } from "./labels.ts";
import { auc, catchAt, mean, median, per1000, quantile, sd } from "./stats.ts";
import { TIMING_PARTS, timingFeatures, type TMove, type TimingFeatures } from "./timing.ts";

const D = FAIRPLAY.duel;
const RD = 60;
// (An experiment: DECIDED=0.01 counts positions up to 0.99 either way instead of the check's 0.97. The pre-search passed over 0.995.)
if (process.env.DECIDED) (FAIRPLAY.signals as { decided: number }).decided = Number(process.env.DECIDED);

export interface Player {
  key: string;
  group: Group;
  split: 0 | 1;
  title: string;
  band: number;
  speed: Speed;
  rating: number;
  /** Their rating's rise from their first judged game to their last; whether the account was made in the month. */
  rise: number;
  isNew: boolean;
  games: { side: Side; judged: Judged[] }[];
}

/** The judged sides by player, in game order (only players whose sides are all judged up to the first gap). */
export function loadPlayers(): Player[] {
  const labels = JSON.parse(readFileSync(CACHE + "labels.json", "utf8")) as Record<string, Label>;
  const judged = new Map<string, Judged[]>();
  for (const f of readdirSync(CACHE).filter((x) => /^judged-\d+\.jsonl$/.test(x)))
    for (const l of readFileSync(CACHE + f, "utf8").split("\n")) {
      if (!l) continue;
      try {
        const o = JSON.parse(l) as { key: string; g: string; plies: Judged[] };
        judged.set(o.key + ":" + o.g, o.plies);
      } catch {
        // (A line cut off by a stop.)
      }
    }
  // (The mistakes pass: each mistake's move at other levels, for the players it read.)
  for (const f of readdirSync(CACHE).filter((x) => /^mist-\d+\.jsonl$/.test(x)))
    for (const l of readFileSync(CACHE + f, "utf8").split("\n")) {
      if (!l) continue;
      const o = JSON.parse(l) as { key: string; g: string; lv: Record<string, number[]> };
      for (const j of judged.get(o.key + ":" + o.g) ?? []) if (o.lv[String(j.ply)]) j.lv = o.lv[String(j.ply)];
    }
  const by = new Map<string, Side[]>();
  for (const l of readFileSync(CACHE + "sides.jsonl", "utf8").split("\n")) {
    if (!l) continue;
    const s = JSON.parse(l) as Side;
    let a = by.get(s.key);
    if (!a) by.set(s.key, (a = []));
    if (!a.some((x) => x.g === s.g)) a.push(s);
  }
  const out: Player[] = [];
  for (const [key, sides] of by) {
    const group = groupOf(labels[key]);
    if (!group) continue;
    sides.sort((a, b) => a.n - b.n);
    const games: Player["games"] = [];
    for (const s of sides) {
      const j = judged.get(key + ":" + s.g);
      if (!j) break;
      games.push({ side: s, judged: j });
    }
    if (!games.length) continue;
    const s0 = sides[0]!;
    const created = labels[key]?.created ?? 0;
    const monthStart = Date.parse(`${MONTH}-01T00:00:00Z`);
    out.push({ key, group, split: splitOf(key), title: s0.title, band: bandOf(median(sides.map((s) => s.rating))), speed: speedName(s0.tc), rating: median(sides.map((s) => s.rating)), rise: games[games.length - 1]!.side.rating - games[0]!.side.rating, isNew: created >= monthStart, games });
  }
  return out;
}

const speedName = (tc: string): Speed => {
  const [b, i] = tc.split("+").map(Number) as [number, number];
  const est = b + 40 * i;
  return est < 180 ? "bullet" : est < 480 ? "blitz" : "rapid";
};

/** A judged ply as the check records it (the game's DuelMove), priced. */
export function duelMove(s: Side, j: Judged): DuelMove | null {
  if (!j.m || !j.human) return null;
  const { classes, ...m } = j.m;
  return { ...m, thinkMs: s.think[j.ply] ?? 0, sound: classes.near.length + classes.good.length, human: [j.human[0], j.human[1]], humanPlayed: j.human[2] };
}

export function gameInput(s: Side, moves: DuelMove[]): DuelGameInput {
  return { at: s.at * 1000, moves, source: "devices", score: s.score, rating: s.rating, opp: s.opp, rd: s.rd ?? RD, level: s.level, above: s.above, anchor: s.then, id: s.g };
}

/** The level after each game (duelLevel over the games so far), the first game index at watch and at review. */
export function replay(inputs: DuelGameInput[]): { levels: string[]; watch: number | null; review: number | null; fastMax: number; runMax: number; aboveMax: number | null } {
  const levels: string[] = [];
  let watch: number | null = null;
  let review: number | null = null;
  let fastMax = 0;
  let runMax = 0;
  // (Past Maia's range: the strongest run's evidence less its review bar, the highest over the games; null: no run there.)
  let aboveMax: number | null = null;
  for (let k = 0; k < inputs.length; k++) {
    const v = duelLevel(inputs.slice(0, k + 1), inputs[k]!.rating, inputs[k]!.at + 1000);
    levels.push(v.level);
    if (v.level !== "none" && watch === null) watch = k;
    if (v.level === "review" && review === null) review = k;
    fastMax = Math.max(fastMax, (v.signals.fast?.evidence ?? 0) - (v.signals.fast?.bar ?? D.fast.one) + D.fast.one);
    runMax = Math.max(runMax, v.signals.reviewEvidence);
    const a = v.signals.aboveRun;
    if (a) aboveMax = Math.max(aboveMax ?? -Infinity, a.evidence - a.bar);
  }
  return { levels, watch, review, fastMax, runMax, aboveMax };
}

/** The outcome of a scored move by the judge's numbers (0 near the best, 1 good, 2 a mistake). */
const outcomeOf = (best: number, exp: number, rank: number): 0 | 1 | 2 => duelOutcome({ rank, loss: Math.max(0, (best - exp) * 100) });

/** The judge's scored moves, best first, with their ranks as the check counts them. */
function ranked(j: Judged): { move: string; exp: number; rank: number }[] {
  const s = [...(j.scores ?? [])].sort((a, b) => b[1] - a[1]);
  return s.map(([move, exp]) => ({ move, exp, rank: 1 + s.filter((x) => x[1] > exp + 1e-9).length }));
}

/** A ply with the move played replaced (an engine user's), as the check would record it. */
function replaced(s: Side, j: Judged, move: string): DuelMove | null {
  const m = duelMove(s, j);
  if (!m || !j.scores) return null;
  const r = ranked(j).find((x) => x.move === move);
  if (!r) return null;
  const best = Math.max(...j.scores.map((x) => x[1]));
  const loss = Math.round(Math.max(0, (best - r.exp) * 100) * 100) / 100;
  // (The position is the same, so Maia's chances by class are; her chance of the new move from her 20 likeliest.)
  return { ...m, move, rank: r.rank, loss, humanPlayed: maiaChance((j.maia ?? []).map(([mv, p]) => ({ move: mv, p })), move, m.legal) };
}

export type Kind = { name: string; pick: (s: Side, j: Judged, rnd: () => number) => string | null; share: number };
/** Engine users planted on real positions. The judge's own best stands in for their engine (so these catch rates are upper bounds). */
/** Another engine than the judge's (the sim's engine users: near the judge's best about 76% of the time): its best 76%, its 2nd 15%, its 3rd 9%. */
const otherEngine = (j: Judged, rnd: () => number): string | null => {
  const x = rnd();
  return ranked(j)[x < 0.76 ? 0 : x < 0.91 ? 1 : 2]?.move ?? ranked(j)[0]?.move ?? null;
};
export const KINDS: Kind[] = [
  { name: "engine on every move", share: 1, pick: (_s, j) => ranked(j)[0]?.move ?? null },
  { name: "another engine on every move (the judge's best 76%)", share: 1, pick: (_s, j, rnd) => otherEngine(j, rnd) },
  { name: "another engine on 30% of moves", share: 0.3, pick: (_s, j, rnd) => otherEngine(j, rnd) },
  { name: "engine on 40% of moves", share: 0.4, pick: (_s, j) => ranked(j)[0]?.move ?? null },
  { name: "engine on 30% of moves", share: 0.3, pick: (_s, j) => ranked(j)[0]?.move ?? null },
  { name: "engine on 20% of moves", share: 0.2, pick: (_s, j) => ranked(j)[0]?.move ?? null },
  { name: "engine's 2nd or 3rd choice, every move", share: 1, pick: (_s, j, rnd) => ranked(j)[rnd() < 0.5 ? 1 : 2]?.move ?? null },
  { name: "engine's 2nd or 3rd choice on 50% of moves", share: 0.5, pick: (_s, j, rnd) => ranked(j)[rnd() < 0.5 ? 1 : 2]?.move ?? null },
  { name: "engine's top 3 at random, every move", share: 1, pick: (_s, j, rnd) => ranked(j)[Math.floor(rnd() * 3)]?.move ?? null },
];

/** A player's games with an engine user's moves planted (counted moves only: the share drawn per move). */
export function planted(p: Player, kind: Kind, seed: number): { side: Side; moves: DuelMove[] }[] {
  const rnd = mulberry32(seed);
  return p.games.map(({ side, judged }) => ({
    side,
    moves: judged
      .map((j) => {
        const m = duelMove(side, j);
        if (!m) return null;
        if (duelSkip(m) !== null || rnd() >= kind.share) return m;
        const mv = kind.pick(side, j, rnd);
        return (mv && replaced(side, j, mv)) ?? m;
      })
      .filter((m): m is DuelMove => !!m),
  }));
}

// ---------------- The new checks, per player ----------------

/** Whether a move captures (the square it lands on is taken, or en passant). */
function captures(fen: string, uci: string): boolean {
  const rows = fen.split(" ")[0]!.split("/");
  const file = uci.charCodeAt(2) - 97;
  const rank = Number(uci[3]);
  const row = rows[8 - rank]!;
  let f = 0;
  for (const ch of row) {
    if (/\d/.test(ch)) f += Number(ch);
    else {
      if (f === file) return true;
      f++;
    }
    if (f > file) break;
  }
  return fen.split(" ")[3] === uci.slice(2, 4) && /[pP]/.test(pieceAt(rows, uci.slice(0, 2)));
}
function pieceAt(rows: string[], sq: string): string {
  const file = sq.charCodeAt(0) - 97;
  const row = rows[8 - Number(sq[1])]!;
  let f = 0;
  for (const ch of row) {
    if (/\d/.test(ch)) f += Number(ch);
    else {
      if (f === file) return ch;
      f++;
    }
  }
  return "";
}

/** The timing features on the judge's numbers: every judged move (decided ones too, without a loss). */
export function judgeTiming(games: { side: Side; moves: DuelMove[]; judged?: Judged[] }[], speed: Speed): TimingFeatures {
  const tm: TMove[] = [];
  for (const g of games) {
    const fens = duelPositions(g.side.moves);
    const byPly = new Map(g.moves.map((m) => [m.ply, m]));
    const parity = g.side.side === "w" ? 0 : 1;
    for (let ply = 16; ply < g.side.moves.length; ply++) {
      if (ply % 2 !== parity) continue;
      const mv = g.side.moves[ply]!;
      const prev = g.side.moves[ply - 1]!;
      const recap = prev.slice(2, 4) === mv.slice(2, 4) && captures(fens[ply]!, mv) && captures(fens[ply - 1]!, prev);
      const m = byPly.get(ply);
      tm.push({ t: (g.side.think[ply] ?? 0) / 1000, clock: g.side.clock[ply] ?? 0, loss: m ? m.loss : null, recap });
    }
  }
  return timingFeatures(tm, speed);
}

/** Rank shape: counted, priced moves near the best, good and mistakes; and the mixture against an engine's 2nd or 3rd choice. */
export function rankShape(games: { side: Side; moves: DuelMove[]; judged: Judged[] }[]): { n: number; best: number; good: number; miss: number; e23: number; p23: number } {
  let n = 0;
  let b = 0;
  let g = 0;
  let x = 0;
  const ratios: number[] = [];
  for (const gm of games) {
    const byPly = new Map(gm.judged.map((j) => [j.ply, j]));
    for (const m of gm.moves) {
      if (duelSkip(m) !== null || !m.human) continue;
      const j = byPly.get(m.ply);
      if (!j?.scores) continue;
      const o = duelOutcome(m);
      n++;
      if (o === 0) b++;
      else if (o === 1) g++;
      else x++;
      // An engine's 2nd or 3rd choice here (core duelSecondRatio: the check's own counts, as the game would read it).
      const r2 = duelSecondRatio(m, gm.side.level);
      if (r2 !== null) ratios.push(r2);
    }
  }
  const fit = mixtureFit(ratios);
  return { n, best: b, good: g, miss: x, e23: fit.evidence, p23: fit.p };
}

/** The level a player's mistakes read at: Maia's likelihood of their mistakes at each level, its peak by a parabola (null: under 15). */
export function mistakeLevel(games: { side: Side; judged: Judged[] }[]): { level: number | null; mistakes: number } {
  const ll = new Array<number>(MISTAKE_LEVELS.length).fill(0);
  let k = 0;
  for (const g of games)
    for (const j of g.judged) {
      if (!j.lv || !j.m || j.ply < 16) continue;
      k++;
      j.lv.forEach((p, i) => (ll[i]! += Math.log(Math.max(1e-5, p))));
    }
  if (k < 15) return { level: null, mistakes: k };
  let i = ll.indexOf(Math.max(...ll));
  const L = MISTAKE_LEVELS;
  if (i === 0 || i === L.length - 1) return { level: L[i]!, mistakes: k };
  const [a, b, c] = [ll[i - 1]!, ll[i]!, ll[i + 1]!];
  const den = a - 2 * b + c;
  const off = den < 0 ? (0.5 * (a - c)) / den : 0;
  return { level: Math.round(L[i]! + off * (L[1]! - L[0]!)), mistakes: k };
}

/** Hard finds past move 15: moves near the engine's best where a person at the level finds that at most `findMax` of the time, against the number expected. */
export function hardFinds(games: { side: Side; moves: DuelMove[] }[]): { games: number; finds: number; expected: number; z: number } {
  let finds = 0;
  let expected = 0;
  let v = 0;
  for (const g of games)
    for (const m of g.moves) {
      if (m.ply < 30 || duelSkip(m) !== null || !m.human) continue;
      const h = duelHumanClasses(m, g.side.level);
      if (h[0] > D.human.findMax) continue;
      expected += h[0];
      v += h[0] * (1 - h[0]);
      if (duelOutcome(m) === 0) finds++;
    }
  return { games: games.length, finds, expected, z: v > 0 ? (finds - expected) / Math.sqrt(v) : 0 };
}

// ---------------- The study ----------------

interface Row {
  p: Player;
  replay: ReturnType<typeof replay>;
  timing: TimingFeatures;
  shape: ReturnType<typeof rankShape>;
  mist: ReturnType<typeof mistakeLevel>;
  finds: ReturnType<typeof hardFinds>;
}

function readPlayer(p: Player, games: { side: Side; moves: DuelMove[]; judged: Judged[] }[]): Omit<Row, "p"> {
  return {
    replay: replay(games.map((g) => gameInput(g.side, g.moves))),
    timing: judgeTiming(games, p.speed),
    shape: rankShape(games),
    mist: mistakeLevel(games),
    finds: hardFinds(games),
  };
}

function main(): void {
  const players = loadPlayers();
  const lines: string[] = [];
  const say = (s = "") => lines.push(s);
  const rows: Row[] = players.map((p) => {
    const games = p.games.map((g) => ({ side: g.side, judged: g.judged, moves: g.judged.map((j) => duelMove(g.side, j)).filter((m): m is DuelMove => !!m) }));
    return { p, ...readPlayer(p, games) };
  });
  const clean = rows.filter((r) => r.p.group === "clean");
  const full = clean.filter((r) => r.p.games.length >= 30);
  const marked = (g: Group) => rows.filter((r) => r.p.group === g);
  say(`players read: clean ${clean.length} (${full.length} with all 30 games judged), marked and gone ${marked("gone").length}, marked ${marked("marked").length}`);
  say();
  // What a game gives the check: the player's plies past the book and theory, those already decided, and those counted and priced.
  say("| Moves a game (the player's own) | Clean | Marked and gone | Marked, still seen |");
  say("| --- | --- | --- | --- |");
  const perGame = (R: Row[], f: (g: Player["games"][number]) => number) => {
    const x = R.flatMap((r) => r.p.games.map(f));
    return x.length ? mean(x).toFixed(1) : "–";
  };
  const pastTheory = (g: Player["games"][number]) => g.judged.length;
  const decided = (g: Player["games"][number]) => g.judged.filter((j) => j.decided || (j.m && (j.m.bestExp >= 1 - FAIRPLAY.signals.decided || j.m.bestExp <= FAIRPLAY.signals.decided))).length;
  const counted = (g: Player["games"][number]) => g.judged.map((j) => duelMove(g.side, j)).filter((m) => m && duelSkip(m) === null).length;
  for (const [label, f] of [
    ["Past the book and theory", pastTheory],
    ["Of them decided (the judge's 0.97 either way)", decided],
    ["Counted and priced", counted],
  ] as const)
    say(`| ${label} | ${perGame(clean, f)} | ${perGame(marked("gone"), f)} | ${perGame(marked("marked"), f)} |`);
  say();
  // Today's level: clean players' reviews and watches; by band.
  say("| Clean players (30 games) | Players | Reviewed per 1,000 (95% range) | At watch or review per 1,000 |");
  say("| --- | --- | --- | --- |");
  const cleanRow = (label: string, R: Row[]) => say(`| ${label} | ${R.length} | ${per1000(R.filter((r) => r.replay.review !== null).length, R.length)} | ${per1000(R.filter((r) => r.replay.watch !== null).length, R.length)} |`);
  cleanRow("All", full);
  for (let b = 0; b < BANDS.length - 1; b++) cleanRow(`${BANDS[b]}–${BANDS[b + 1]}`, full.filter((r) => r.p.band === b && !r.p.title));
  cleanRow("Titled", full.filter((r) => r.p.title));
  cleanRow("Improvers (150+ over their 30 games)", full.filter((r) => r.p.rise >= 150));
  cleanRow("New accounts (made in the month)", full.filter((r) => r.p.isNew));
  cleanRow("Past Maia's range (rating + 120 over 2500)", full.filter((r) => r.p.games.some((g) => g.side.above)));
  say();
  say("| Marked players | Players (10+ games) | Reviewed within 1 game | 3 | 5 | 10 | all their games (up to 30) | At watch or review within 10 |");
  say("| --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const g of ["gone", "marked"] as const) {
    const R = marked(g).filter((r) => r.p.games.length >= 10);
    const within = (k: number) => R.filter((r) => r.replay.review !== null && r.replay.review < k).length / Math.max(1, R.length);
    say(`| ${g === "gone" ? "Marked and gone" : "Marked, still seen"} | ${R.length} | ${(100 * within(1)).toFixed(0)}% | ${(100 * within(3)).toFixed(0)}% | ${(100 * within(5)).toFixed(0)}% | ${(100 * within(10)).toFixed(0)}% | ${(100 * within(99)).toFixed(0)}% | ${(100 * R.filter((r) => r.replay.watch !== null && r.replay.watch < 10).length / Math.max(1, R.length)).toFixed(0)}% |`);
  }
  say();
  // The evidence clean players reach: the strongest single game's (fast path) and the strongest run's, against the bars.
  say(`| Clean players' highest evidence | Median | 90th | 99th | 99.5th | Max | Bar |`);
  say("| --- | --- | --- | --- | --- | --- | --- |");
  for (const [label, x, bar] of [
    ["One game (the fast path)", full.map((r) => r.replay.fastMax), D.fast.one],
    ["The run over the games", full.map((r) => r.replay.runMax), D.levels.review],
    ["Past Maia's range: the run's evidence less its bar", full.map((r) => r.replay.aboveMax).filter((v): v is number => v !== null), 0],
  ] as const)
    if (x.length) say(`| ${label} (${x.length}) | ${quantile(x, 0.5).toFixed(1)} | ${quantile(x, 0.9).toFixed(1)} | ${quantile(x, 0.99).toFixed(1)} | ${quantile(x, 0.995).toFixed(1)} | ${Math.max(...x).toFixed(1)} | ${bar} |`);
  say();
  // The new checks: separation (held-out half) and the false-flag rate at bars set on the fit half.
  const feats: [string, (r: Row) => number][] = [
    ["accuracy (−average loss)", (r) => -r.timing.loss],
    ...TIMING_PARTS.map(([k, s]) => [`timing: ${k}`, (r: Row) => s * r.timing[k]] as [string, (r: Row) => number]),
    ["rank shape: 2nd/3rd-choice mixture", (r) => r.shape.e23],
    ["rank shape: good share minus clean players' at that mistake share", (r) => r.shape.good / Math.max(1, r.shape.n)],
    ["mistake level below rating", (r) => (r.mist.level === null ? NaN : r.p.rating - r.mist.level)],
    ["hard finds (z against a person at the level)", (r) => r.finds.z],
    ["today's evidence (one game)", (r) => r.replay.fastMax],
  ];
  say("| Check | AUC gone vs clean | AUC marked vs clean | Clean median | Gone median |");
  say("| --- | --- | --- | --- | --- |");
  for (const [name, fx] of feats) {
    const S = rows.filter((r) => r.p.group === "clean" || r.p.group === "gone");
    const T = rows.filter((r) => r.p.group === "clean" || r.p.group === "marked");
    const a = auc(S.map(fx), S.map((r) => r.p.group === "gone"));
    const b = auc(T.map(fx), T.map((r) => r.p.group === "marked"));
    say(`| ${name} | ${a.auc.toFixed(2)} (${a.n}) | ${b.auc.toFixed(2)} (${b.n}) | ${median(clean.map(fx)).toFixed(2)} | ${median(marked("gone").map(fx)).toFixed(2)} |`);
  }
  say();
  // Engine users planted on the held-out clean players' positions.
  const held = full.filter((r) => r.p.split === 1);
  say(`Engine users planted on ${held.length} held-out clean players' real positions (the judge's own best stands in for their engine):`);
  say();
  say("| Kind | Reviewed within 1 game | 3 | 5 | 10 | 2nd/3rd mixture median | Clean median |");
  say("| --- | --- | --- | --- | --- | --- | --- |");
  const plantedRows: Record<string, number[]> = {};
  KINDS.forEach((kind, ki) => {
    const rs = held.map((r, i) => {
      const games = planted(r.p, kind, 1000 * ki + i + 1).map((g, gi) => ({ ...g, judged: r.p.games[gi]!.judged }));
      return { rep: replay(games.slice(0, 10).map((g) => gameInput(g.side, g.moves))), e23: rankShape(games.slice(0, 10)).e23 };
    });
    plantedRows[kind.name] = rs.map((x) => x.e23);
    const within = (k: number) => rs.filter((x) => x.rep.review !== null && x.rep.review < k).length / Math.max(1, rs.length);
    say(`| ${kind.name} | ${(100 * within(1)).toFixed(0)}% | ${(100 * within(3)).toFixed(0)}% | ${(100 * within(5)).toFixed(0)}% | ${(100 * within(10)).toFixed(0)}% | ${median(rs.map((x) => x.e23)).toFixed(1)} | ${median(held.map((r) => rankShape(r.p.games.slice(0, 10).map((g) => ({ side: g.side, judged: g.judged, moves: g.judged.map((j) => duelMove(g.side, j)).filter((m): m is DuelMove => !!m) }))).e23)).toFixed(1)} |`);
  });
  writeFileSync(CACHE + "tables.md", lines.join("\n") + "\n");
  writeFileSync(
    CACHE + "analysis.json",
    JSON.stringify(
      rows.map((r) => ({ group: r.p.group, split: r.p.split, band: r.p.band, title: r.p.title, speed: r.p.speed, rating: r.p.rating, rise: r.p.rise, isNew: r.p.isNew, games: r.p.games.length, replay: { watch: r.replay.watch, review: r.replay.review, fastMax: r.replay.fastMax, runMax: r.replay.runMax, aboveMax: r.replay.aboveMax, levels: r.replay.levels }, timing: r.timing, shape: r.shape, mist: r.mist, finds: r.finds })),
    ),
  );
  console.log(lines.join("\n"));
  void mean;
  void sd;
  void catchAt;
}

if (process.argv[1]?.endsWith("analyze.ts")) main();
