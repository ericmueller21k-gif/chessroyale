/**
 * The case reader's exam (notes/briefs/case-reader.md on the director's notes): the shared file's lines, one side of one judged game each
 * (anticheat-people/score.ts writes them, always sealed), made ready for a reader, and an engine user planted in an honest player's games.
 *
 * Every player a reader sees, honest or planted, goes through `ready`, so how a player was made never tells them apart: no second engine's
 * moves (`other`: the engine planted), no opponent's moves (the positions no longer follow from a planted one), only the fields listed.
 */
import { FAIRPLAY, RANKED_1V1, glickoUpdate } from "@chessroyale/core";
import { duelAnchor, duelGameAnchored, duelSkip, type DuelGameInput, type DuelMove } from "@chessroyale/anticheat";
import { duelMoveFromScores, duelPositions, type DuelScored } from "@chessroyale/chess/duel";

const D = FAIRPLAY.duel;
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const A = D.human.anchor;
const RD = RANKED_1V1.rating.minRd;
/** The strength an engine's moves are worth in the results. */
const ENGINE = 2900;

export type Row = [move: string, p: number][];
export interface Ply {
  ply: number;
  decided?: true;
  m?: DuelScored;
  /** The mover's expected score after each: the judge's top 8, then the pick when it's outside them. */
  scores?: [string, number][];
  /** Maia's chances at `level` (and at `top`): near the best, good, the move played. */
  human?: [number, number, number];
  humanTop?: [number, number, number];
  /** Moves scored on their own: Maia's likely ones, and the second engine's. */
  more?: [string, number][];
  other?: string[];
  /** Maia's 20 likeliest at each of `lv`. */
  maia?: Row[];
}
export interface Line {
  p: number;
  n: number;
  day: number;
  tc: string;
  speed: "bullet" | "blitz" | "rapid";
  side: "w" | "b";
  rating: number;
  opp: number;
  score: number;
  rd: number;
  then: number | null;
  level: number;
  above: boolean;
  top?: number;
  topAbove?: boolean;
  lv: number[];
  term: string;
  moves: string[];
  think: number[];
  clock: number[];
  plies: Ply[];
}

const r4 = (x: number) => Math.round(x * 10_000) / 10_000;
export const counts = (j: Ply): boolean => !!j.m && !!j.human && duelSkip({ ...j.m, thinkMs: 0 }) === null;

/** Maia's chances at `level`, read between the levels asked (in log space); past them, the nearest. */
export function rowAt(rows: readonly Row[], lv: readonly number[], level: number): Row {
  const hi = lv.findIndex((x) => x >= level);
  if (hi < 0) return rows.at(-1)!;
  if (hi === 0 || lv[hi] === level) return rows[hi]!;
  const [a, b, t] = [new Map(rows[hi - 1]), new Map(rows[hi]), (level - lv[hi - 1]!) / (lv[hi]! - lv[hi - 1]!)];
  const at = (m: Map<string, number>, k: string) => Math.max(1e-4, m.get(k) ?? 0);
  const mixed = [...new Set([...a.keys(), ...b.keys()])].map((k): [string, number] => [k, Math.exp((1 - t) * Math.log(at(a, k)) + t * Math.log(at(b, k)))]);
  const total = Math.max(1, mixed.reduce((s, [, p]) => s + p, 0));
  return mixed.map(([k, p]): [string, number] => [k, r4(p / total)]).sort((x, y) => y[1] - x[1]).slice(0, 20);
}

/** The judge's top moves are all sound, in a position with more: the residents' program scores Maia's other likely moves itself (`more`). */
const full = (m: DuelScored) => m.classes.near.length + m.classes.good.length >= D.human.fullTop && m.legal > D.human.fullTop;

/** A judged move's prices from Maia's row, as the residents' program works them out (scripts/residents/human-price.ts priceSide). */
export function price(m: DuelScored, row: Row, more: readonly [string, number][] = []): [number, number, number] {
  const [near, good] = [new Set(m.classes.near), new Set(m.classes.good)];
  if (full(m))
    for (const [k, e] of more) {
      if (k === m.move || near.has(k) || good.has(k) || (row.find(([x]) => x === k)?.[1] ?? 0) < D.human.scoreChance) continue;
      const loss = (m.bestExp - e) * 100;
      if (loss <= FAIRPLAY.deep.nearBestLoss) near.add(k);
      else if (loss <= D.goodLoss) good.add(k);
    }
  const sum = (s: Set<string>) => row.reduce((t, [k, p]) => (s.has(k) ? t + p : t), 0);
  const n = Math.min(1, sum(near));
  return [r4(n), r4(Math.min(1 - n, sum(good))), r4(row.find(([k]) => k === m.move)?.[1] ?? 0)];
}

/** The scores a ply holds once `move` is played there: the judge's top 8, and the move when it's outside them. Null: never scored. */
export function scoresWith(j: Ply, move: string): [string, number][] | null {
  const top = j.scores!.slice(0, 8);
  if (top.some(([k]) => k === move)) return top;
  const e = j.scores!.find(([k]) => k === move) ?? j.more?.find(([k]) => k === move);
  return e ? [...top, e] : null;
}

/**
 * A judged move's numbers worked out again from the scores shown, for everybody: a field the judge records only since a part was scored
 * (`place` and `ties`, Jan 1) would otherwise be on planted moves alone, and give every one of them away.
 */
function again(m: DuelScored, scores: readonly [string, number][]): DuelScored {
  // (The scores are in the judge's own order. The position only gives the legal moves, kept from the judge with what's a recapture.)
  const order = scores.map(([move, expected]) => ({ move, expected }));
  const { recapture: _, ...x } = duelMoveFromScores(START, m.move, m.ply, null, order)!;
  return { ...x, legal: m.legal, ...(m.recapture ? { recapture: true } : {}) };
}

/** A ply with another move played, as the judge and Maia would have recorded it. Null: the move was never scored. */
function replaced(l: Line, fen: string, j: Ply, move: string): Ply | null {
  const scores = scoresWith(j, move);
  if (!scores) return null;
  const m = duelMoveFromScores(fen, move, j.ply, l.moves[j.ply - 1] ?? null, scores.map(([k, expected]) => ({ move: k, expected })));
  return m && { ...j, m, scores };
}

/**
 * The first part was judged before the clocks allowed for a player who gives up their increment for half the clock (common.ts clocksOf):
 * their clock starts at half and the increment comes off their times. A line already right is left alone.
 */
export function clocked(l: Line): Line {
  const [base, inc] = l.tc.split("+").map(Number) as [number, number];
  const [think, clock] = [[...l.think], [...l.clock]];
  for (const o of [0, 1]) {
    if (clock[o] !== base || clock[o + 2] === undefined || clock[o + 2]! > 0.55 * base) continue;
    clock[o] = base / 2;
    think[o] = Math.max(0, Math.round((base / 2 - clock[o + 2]!) * 1000));
    for (let i = o + 2; i < think.length; i += 2) think[i] = Math.max(0, think[i]! - inc * 1000);
  }
  return { ...l, think, clock };
}

/**
 * A line as a reader sees it, their `n`-th: only these fields, prices worked out one way for everybody, Maia at the review's level when
 * there is one. Everybody plays three games a day: engine users are planted in the most active players' games, which must not show.
 */
export function ready(l: Line, p: number, n: number): Line {
  const lv = [...new Set([...l.lv, l.level, ...(l.top !== undefined ? [l.top] : [])])].sort((a, b) => a - b);
  const mine = l.side === "w" ? 0 : 1;
  return {
    p, n, day: Math.round((100 * n) / 3) / 100, tc: l.tc, speed: l.speed, side: l.side, rating: Math.round(l.rating), opp: Math.round(l.opp), score: l.score, rd: Math.round(l.rd),
    then: l.then === null ? null : Math.round(l.then), level: l.level, above: l.above,
    ...(l.top !== undefined ? { top: l.top, topAbove: !!l.topAbove } : {}),
    lv, term: l.term, moves: l.moves.map((m, i) => (i % 2 === mine ? m : "")), think: l.think, clock: l.clock,
    plies: l.plies.map((j): Ply => {
      if (!j.m || !j.scores) return { ply: j.ply, ...(j.decided ? { decided: true as const } : {}) };
      const m = again(j.m, j.scores);
      const base = { ply: j.ply, m, scores: j.scores };
      if (!j.maia?.length) return base;
      const maia = lv.map((x) => rowAt(j.maia!, l.lv, x));
      // (Only what the game's own pricing scores: a move scored for the second engine alone would name it.)
      const more = full(m) ? j.more?.filter(([k]) => !j.scores!.some(([x]) => x === k) && maia.some((row) => (row.find(([x]) => x === k)?.[1] ?? 0) >= D.human.scoreChance)) : [];
      return {
        ...base,
        human: price(m, maia[lv.indexOf(l.level)]!, more),
        ...(l.top !== undefined ? { humanTop: price(m, maia[lv.indexOf(l.top)]!, more) } : {}),
        ...(more?.length ? { more } : {}),
        maia,
      };
    }),
  };
}

// ---------------- An engine user, planted ----------------

/** What a kind of engine user knows when it picks. */
export interface Spot {
  ply: number;
  /** The player's games so far, and this game's counted moves so far. */
  game: number;
  k: number;
  /** The game as it was, and their games before it as played. */
  line: Line;
  past: readonly Line[];
  /** The mover's expected score at best, what their own move gives away, and the chance a person at their level goes wrong here. */
  exp: number;
  loss: number;
  miss: number;
  /** Their engine's choices, best first; every move scored here with what it gives away; Maia's row at their level. */
  engine: string[];
  scored: { move: string; loss: number }[];
  maia: Row;
  rnd: () => number;
}
/** One kind of engine user: `start` makes a player's own picker (its memory within and across games). Null: they play their own move. */
export interface Kind {
  name: string;
  story: "every" | "some" | "spikes" | "hard" | "hidden";
  /** Planted only in games of players rated from and to here (their first game's rating). */
  rated?: readonly [from: number, to: number];
  /** Its row is always shown, but it counts neither way toward the marks (the director, before the exam was locked). */
  light?: true;
  start(rnd: () => number): (s: Spot) => string | null;
}

const elo = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));

/** The real result moved toward what their strength in this game expects: a loss turned, or a win lost, with the chance that takes. */
export function result(score: number, was: number, now: number, x: number): number {
  if (now >= was) return score < 1 && x < (now - was) / (1 - was) ? 1 : score;
  return score > 0 && x < (was - now) / was ? 0 : score;
}

export interface Planted {
  lines: Line[];
  /** The plies an engine chose, game by game. */
  engine: number[][];
}

/**
 * `kind` planted in an honest player's games (oldest first): their counted moves swapped for the engine's where the kind says so; results
 * moved to the strength those moves play at; the rating is the real one plus the drift the changed results make (the opponent's too: they
 * are paired near it), and the levels follow from it as the game's own code sets them. Half of them relay (`relay`): the engine's moves
 * take a few seconds whatever the position; the others keep the honest times.
 */
export function plant(lines: readonly Line[], kind: Kind, rnd: () => number): Planted {
  const pick = kind.start(rnd);
  const relay = rnd() < 0.5;
  // (Their engine: mostly the second engine, some the judge's own kind; its first choice 85% of the time, as in the 1 v 1 sim.)
  const ours = rnd() < 0.25;
  const drift = new Map<string, number[]>();
  const now = new Map<string, number>();
  const engine: number[][] = [];
  const past: Line[] = [];
  lines.forEach((l, game) => {
    const fens = duelPositions(l.moves);
    const moves = [...l.moves];
    const chosen: number[] = [];
    let [k, lost, kept] = [0, 0, 0];
    const plies = l.plies.map((j): Ply => {
      if (!counts(j) || !j.maia?.length) return j;
      const row = rowAt(j.maia, l.lv, l.level);
      const best = Math.max(...j.scores!.map(([, e]) => e));
      const all = [...j.scores!, ...(j.more ?? [])];
      const own = [...j.scores!].sort((a, b) => b[1] - a[1]).map(([m]) => m);
      const theirs = ours || !j.other?.length ? own.slice(0, 3) : j.other;
      const first = theirs.length > 1 && rnd() >= 0.85 ? [theirs[1]!, theirs[0]!, ...theirs.slice(2)] : theirs;
      const [near, good] = price(j.m!, row, j.more);
      const move = pick({
        ply: j.ply, game, k: k++, line: l, past, exp: best, loss: j.m!.loss, miss: Math.max(0, 1 - near - good), engine: first,
        scored: all.map(([m, e]) => ({ move: m, loss: Math.max(0, (best - e) * 100) })), maia: row, rnd,
      });
      const next = move === null ? null : replaced(l, fens[j.ply]!, j, move);
      lost += Math.min(20, j.m!.loss);
      kept += Math.min(20, (next ?? j).m!.loss);
      if (!next) return j;
      chosen.push(j.ply);
      moves[j.ply] = move!;
      return next;
    });
    engine.push(chosen);
    const [d, before] = [now.get(l.speed) ?? 0, drift.get(l.speed) ?? []];
    const share = lost > 0 ? Math.max(-0.5, (lost - kept) / lost) : 0;
    const score = result(l.score, elo(l.rating, l.opp), elo(l.rating + share * (ENGINE - l.rating), l.opp + d), rnd());
    const then = l.then === null ? null : l.then + (before.length >= A.games ? before[before.length - A.games]! : 0);
    const step = (r: number, o: number, s: number) => glickoUpdate({ rating: r, rd: l.rd }, { rating: o, rd: RD }, s).rating - r;
    drift.set(l.speed, [...before, d]);
    now.set(l.speed, d + step(l.rating + d, l.opp + d, score) - step(l.rating, l.opp, l.score));
    const moved: Line = { ...l, moves, plies, score, ...(relay && chosen.length ? relayed(l, chosen, rnd) : {}) };
    past.push(d === 0 && then === l.then ? moved : { ...moved, rating: l.rating + d, opp: l.opp + d, then, ...levelsOf(l.rating + d, l.rd, then) });
  });
  return { lines: past, engine };
}

/** The level a game is read at, whether that's past Maia's range, and an anchored game's review level: the game's own rules. */
export function levelsOf(rating: number, rd: number, then: number | null): Pick<Line, "level" | "above" | "top" | "topAbove"> {
  const a = duelAnchor({ r: rating, rd }, then === null ? null : { r: then, rd: RD });
  const top = then !== null && !a.above && duelGameAnchored({ level: a.level, rating, rd }) ? duelAnchor({ r: rating, rd: Math.min(rd, RD) }, null) : null;
  return { level: a.level, above: a.above, top: top?.level, topAbove: top?.above };
}

/** Times of a player relaying an engine's moves: 3 to 12 s, never more than an eighth of the clock; their clock follows. */
function relayed(l: Line, chosen: readonly number[], rnd: () => number): Pick<Line, "think" | "clock"> {
  const inc = Number(l.tc.split("+")[1]);
  const [think, clock, set] = [[...l.think], [...l.clock], new Set(chosen)];
  for (let i = l.side === "w" ? 0 : 1; i < think.length; i += 2) {
    if (i >= 2) clock[i] = Math.max(1, Math.round((clock[i - 2]! - think[i - 2]! / 1000 + inc) * 100) / 100);
    think[i] = Math.round(set.has(i) ? Math.min(3000 + 9000 * rnd(), clock[i]! * 125) : Math.min(think[i]!, clock[i]! * 900));
  }
  return { think, clock };
}

// ---------------- Today's rules ----------------

/** A line as today's rules read it (the real-games pipeline's gameInput). */
export function duelInput(l: Line): DuelGameInput {
  return {
    id: `g${l.n}`, at: Math.round(l.day * 86_400_000) + l.n, source: "devices", score: l.score, rating: l.rating, opp: l.opp, rd: l.rd, level: l.level, above: l.above, anchor: l.then, speed: l.speed,
    ...(l.top !== undefined ? { top: l.top, topAbove: !!l.topAbove } : {}),
    moves: l.plies.flatMap((j): DuelMove[] => {
      if (!j.m || !j.human) return [];
      const { classes, ...m } = j.m;
      return [{
        ...m, thinkMs: l.think[j.ply] ?? 0, clockMs: (l.clock[j.ply] ?? 0) * 1000, sound: classes.near.length + classes.good.length,
        human: [j.human[0], j.human[1]], humanPlayed: j.human[2], ...(j.humanTop ? { humanTop: [j.humanTop[0], j.humanTop[1]] as const } : {}),
      }];
    }),
  };
}
