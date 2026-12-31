/**
 * The learned case reader's input: one CasePlayer as numbers, the same code for learning and for reading a player. Each judged move past
 * the book is a row of MOVE_FEATURES numbers, each game a row of GAME_FEATURES. Results are left out: they are never evidence here.
 */
import { FAIRPLAY } from "@chessroyale/core";
import type { CaseGame, CaseMode, CaseMove as FormatMove, CasePlayer, CaseSpeed } from "../case-reader/format.ts";

/** (`alt`: the second engine's top 3 as places in `loss`, best first; joining the format with the lead's next version.) */
export type CaseMove = FormatMove & { alt?: number[] };

export const MOVE_FEATURES = 47;
export const GAME_FEATURES = 17;
/** The move features that come from the clock: hidden together when timing is left out. */
export const TIMING_FEATURES: readonly number[] = [2, 32, 33, 34, 35, 36, 37, 46];

const MODES: readonly CaseMode[] = ["1v1", "crowd", "raid", "squads"];
const SPEEDS: readonly CaseSpeed[] = ["bullet", "blitz", "rapid"];

export interface EncodedPlayer {
  /** Rows of MOVE_FEATURES, game after game. */
  moves: Float32Array;
  games: Float32Array;
  /** Each game's first row in `moves`, and one past the last game's end. */
  start: Int32Array;
  /** 1: the move counts as evidence; the rest are only context. */
  counted: Uint8Array;
  ply: Int16Array;
}

/** A move that can be evidence: priced by Maia and not theory (the format leaves `maia` out of every move duelSkip passes over). */
export const isCounted = (m: CaseMove): boolean => !m.book && m.maia !== undefined;

const lg = (x: number) => Math.log1p(Math.max(0, x)) / 3;
const logP = (p: number) => Math.log(Math.max(p, 1e-3)) / 5;

/** One of Maia's rows against the move played: her chances of doing better, about as well or worse, and what she'd lose on average. */
function read(row: readonly number[], loss: readonly number[], at: number) {
  const mine = loss[at]!;
  let near = 0;
  let sound = 0;
  let better = 0;
  let same = 0;
  let mean = 0;
  let entropy = 0;
  let known = 0;
  let worst = 0;
  for (let i = 0; i < loss.length; i++) {
    const p = (row[i] ?? 0) / 10_000;
    const l = loss[i]!;
    known += p;
    worst = Math.max(worst, l);
    if (l <= FAIRPLAY.deep.nearBestLoss) near += p;
    if (l <= FAIRPLAY.duel.goodLoss) sound += p;
    if (l < mine - 0.05) better += p;
    else if (l <= mine + 0.05) same += p;
    mean += p * l;
    if (p > 0) entropy -= p * Math.log(p);
  }
  // (A move nobody scored is taken to be as bad as the worst scored.)
  const rest = Math.max(0, 1 - known);
  mean += rest * worst;
  return { near, mistake: Math.max(0, 1 - sound), played: (row[at] ?? 0) / 10_000, best: (row[0] ?? 0) / 10_000, mean, mid: better + same / 2, entropy };
}

const median = (xs: number[]): number => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[s.length >> 1]!;
};

function moveRow(m: CaseMove, g: CaseGame, i: number, usual: number, out: Float32Array, o: number): void {
  const loss = m.loss;
  const mine = loss[m.at]!;
  const sorted = [...loss].sort((a, b) => a - b);
  const rank = sorted.indexOf(mine);
  const f = (k: number, v: number) => {
    out[o + k] = Number.isFinite(v) ? v : 0;
  };
  const counted = isCounted(m);
  f(0, counted ? 1 : 0);
  f(1, m.recapture ? 1 : 0);
  f(2, m.premove ? 1 : 0);
  f(3, m.ply / 60);
  f(4, i / 20);
  f(5, m.exp);
  f(6, 4 * m.exp * (1 - m.exp));
  f(7, Math.log2(Math.max(1, m.legal)) / 5);
  f(8, lg(mine));
  f(9 + Math.min(3, rank), 1);
  f(13, mine <= FAIRPLAY.deep.nearBestLoss ? 1 : 0);
  f(14, mine <= FAIRPLAY.duel.goodLoss ? 1 : 0);
  f(15, lg(sorted[1] ?? 0));
  f(16, lg(sorted[2] ?? sorted[1] ?? 0));
  f(17, loss.filter((l) => l <= FAIRPLAY.deep.nearBestLoss).length / 8);
  f(18, loss.filter((l) => l <= FAIRPLAY.duel.goodLoss).length / 8);
  if (counted) {
    const rows = m.maia!;
    const own = read(rows[g.own]!, loss, m.at);
    const low = read(rows[Math.max(0, g.own - 1)]!, loss, m.at);
    const high = read(rows[Math.min(rows.length - 1, g.own + 1)]!, loss, m.at);
    f(19, own.near);
    f(20, own.mistake);
    f(21, logP(own.played));
    f(22, logP(own.best));
    f(23, lg(own.mean));
    f(24, own.mid);
    f(25, low.mid);
    f(26, high.mid);
    f(27, (logP(high.played) - logP(low.played)) * 1.5);
    f(28, low.mistake);
    f(29, high.mistake);
    f(30, Math.tanh((own.mean - mine) / 10));
    f(31, own.entropy / 2);
    if (m.alt?.length) {
      f(38, 1);
      f(39, m.alt[0] === m.at ? 1 : 0);
      f(40, m.alt.indexOf(m.at) > 0 ? 1 : 0);
      f(41, m.alt[0] === 0 ? 1 : 0);
      f(42, logP((rows[g.own]![m.alt[0]!] ?? 0) / 10_000));
    }
  }
  // Whole seconds, as the learning games' clocks are.
  if (m.think !== undefined && !m.premove) {
    const s = Math.round(m.think / 1000);
    f(32, 1);
    f(33, Math.log1p(s) / 4);
    f(34, Math.log((s + 0.5) / (usual + 0.5)) / 2);
    if (m.clock !== undefined) f(35, Math.min(1, (s * 1000) / Math.max(1000, m.clock)));
  }
  if (m.clock !== undefined) {
    f(36, Math.log1p(m.clock / 1000) / 6);
    f(37, 1);
  }
  if (m.crowd && m.crowd[0] > 0) {
    f(43, 1);
    f(44, m.crowd[1] / m.crowd[0]);
    f(45, m.crowd[2] / m.crowd[0]);
  }
  f(46, Math.min(1, (m.away ?? 0) / 3));
}

function gameRow(g: CaseGame, prev: CaseGame | null, n: number, counted: number, out: Float32Array, o: number): void {
  const level = g.levels[g.own]!;
  const f = (k: number, v: number) => {
    out[o + k] = Number.isFinite(v) ? v : 0;
  };
  f(MODES.indexOf(g.mode), 1);
  f(4 + SPEEDS.indexOf(g.speed), 1);
  f(7, (level - 1700) / 400);
  f(8, ((g.rating ?? level) - level) / 400);
  f(9, (g.rd ?? 350) / 350);
  f(10, ((g.opp ?? level) - level) / 400);
  f(11, g.above ? 1 : 0);
  f(12, g.top !== undefined ? (g.levels[g.top]! - level) / 400 : 0);
  f(13, prev ? Math.log1p(Math.max(0, g.day - prev.day)) : 0);
  f(14, Math.log1p(n) / 4);
  f(15, Math.log1p(counted) / 3);
  f(16, g.before === null ? 0 : Math.log1p(g.before) / 6);
}

export function encodePlayer(p: CasePlayer): EncodedPlayer {
  const kept = p.games.map((g) => g.moves.filter((m) => !m.book));
  const total = kept.reduce((t, ms) => t + ms.length, 0);
  const e: EncodedPlayer = {
    moves: new Float32Array(total * MOVE_FEATURES),
    games: new Float32Array(p.games.length * GAME_FEATURES),
    start: new Int32Array(p.games.length + 1),
    counted: new Uint8Array(total),
    ply: new Int16Array(total),
  };
  let row = 0;
  p.games.forEach((g, k) => {
    e.start[k] = row;
    const ms = kept[k]!;
    const usual = median(ms.filter((m) => m.think !== undefined && !m.premove).map((m) => Math.round(m.think! / 1000)));
    ms.forEach((m, i) => {
      moveRow(m, g, i, usual, e.moves, row * MOVE_FEATURES);
      e.counted[row] = isCounted(m) ? 1 : 0;
      e.ply[row] = m.ply;
      row++;
    });
    gameRow(g, k ? p.games[k - 1]! : null, k, ms.filter(isCounted).length, e.games, k * GAME_FEATURES);
  });
  e.start[p.games.length] = row;
  return e;
}
