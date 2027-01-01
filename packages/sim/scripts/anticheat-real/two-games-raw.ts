/**
 * The raw records as the game itself keeps them (two-games-live.ts, two-games-runs.ts): every move of a side as a DuelMove, so the live
 * rule (anticheat duel-odds.ts) reads them. J5's people with each engine's move put in, J4's hard honest people, and July's.
 */
import { existsSync, readFileSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { duelGameOdds, duelOdds, type DuelGameInput, type DuelMove, type DuelSettings } from "@chessroyale/anticheat";
import { julyGames } from "./two-games-read.ts";

export type Score = [string, number, ...unknown[]];
export const lines = <T>(f: string): T[] => (existsSync(f) ? readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as T) : []);
/** A move as the game keeps it: the judge's list (its top 8, and the move if it's outside them) and Maia's chance of it (0 outside her 20 likeliest). */
export function kept(ply: number, move: string, scores: readonly Score[], maia: readonly [string, number][], legal: number): DuelMove | null {
  const top = scores.slice(0, 8);
  const own = scores.find((s) => s[0] === move);
  const list = own && !top.includes(own) ? [...top, own] : top;
  const e = list.map((s) => s[1]).sort((a, b) => b - a);
  const mine = own?.[1] ?? 0;
  return { ply, move, best: top[0]![0], loss: 100 * (e[0]! - mine), rank: 1 + e.filter((x) => x > mine + 1e-9).length, bestExp: e[0]!, gap: e.length > 1 ? 100 * (e[0]! - e[1]!) : null, near: 1, legal, place: own ? list.indexOf(own) : 8, ties: own ? e.filter((x) => Math.abs(x - mine) < 1e-9).length : 1, thinkMs: 0, humanPlayed: maia.find((x) => x[0] === move)?.[1] ?? 0 };
}
/** The rule's first reading alone, as it shipped on Jan 1 (#2018), before the one for people who mix (`odds.mix`) was beside it. */
export const ALONE = { ...FAIRPLAY.duel, odds: { ...FAIRPLAY.duel.odds, mix: { ...FAIRPLAY.duel.odds.mix, bars: [], notice: 999 } } } as unknown as DuelSettings;
export type Side = { who: string; n: number; kind: string; level?: number; moves: DuelMove[] };
export const input = (s: Side): DuelGameInput => ({ at: s.n + 1, moves: s.moves, source: "devices", score: null, rating: null, opp: null, level: 1500, above: false });
/** Honest people's runs of 2 to 6 games in a row, as the rule adds them up; `v`: what it compares with the bar (a run whose later moves don't agree is that much further from it). */
export type Run = { who: string; kind: string; n: number; v: number };
export function runs(v: readonly Side[], bars: readonly number[]): Run[] {
  const by = new Map<string, Side[]>();
  for (const g of v) (by.get(g.who) ?? by.set(g.who, []).get(g.who)!).push(g);
  return [...by.values()].flatMap((x) => {
    const read = x.sort((a, b) => a.n - b.n).flatMap((g) => duelGameOdds(input(g)) ?? []);
    return read.flatMap((_, i): Run[] => [2, 3, 4, 5, 6].filter((n) => i + n <= read.length).map((n) => {
      const r = read.slice(i, i + n);
      const [all, late] = [r.reduce((t, y) => t + y.evidence, 0), r.reduce((t, y) => t + y.late, 0)];
      return { who: x[0]!.who, kind: x[0]!.kind, n, v: Math.min(all, late - FAIRPLAY.duel.odds.late.least + (bars[n - 2] ?? 9.6)) };
    }));
  });
}
/** A tail past the top 1 in 100 (at least 5), carried on as an exponential: the value 1 in `per` passes, and the share past a bar. */
export function tail(v: readonly number[]) {
  const s = [...v].sort((a, b) => b - a);
  const k = Math.max(5, Math.round(s.length / 100));
  const q = s[k]!;
  const beta = s.slice(0, k).reduce((t, x) => t + x - q, 0) / k;
  return { top: s.slice(0, 3), at: (per: number) => q + beta * Math.log((k / s.length) * per), past: (bar: number) => (bar > q ? (k / s.length) * Math.exp(-(bar - q) / beta) : s.filter((x) => x > bar).length / s.length) };
}
export const pairs = (v: readonly Side[]) => {
  const by = new Map<string, Side[]>();
  for (const g of v) (by.get(g.who) ?? by.set(g.who, []).get(g.who)!).push(g);
  return [...by.values()].flatMap((x) => x.sort((a, b) => a.n - b.n).flatMap((g, i): [Side, Side][] => (i && x[i - 1]!.n === g.n - 1 ? [[x[i - 1]!, g]] : [])));
};
export const read = ([a, b]: [Side, Side]) => duelOdds([input(b), input(a)], [], ALONE);

// J5: 118 people's first two games, as they played them and with each engine's move in every place.
export type Ply = { ply: number; why?: string; played?: string; legal?: number; m?: { move: string; legal: number }; scores?: Score[]; more?: Score[]; maia?: [string, number][]; other?: string[]; at?: Record<string, string | string[]> };
export const won = new Map(["won", "won-3-6", "own-7-on"].flatMap((f) => lines<{ p: number; n: number; plies: Ply[] }>(`${process.env.DATA}/${f}.jsonl`)).map((x) => [`${x.p}|${x.n}`, x.plies]));
/** By who made the moves: J5's people as they played, and each engine, in their first six games (as they played, every game). */
export const users = new Map<string, Side[]>();
for (const g of lines<{ p: number; n: number; plies: Ply[] }>(`${process.env.DATA}/games.jsonl`)) {
  const more = won.get(`${g.p}|${g.n}`);
  if (!more) continue;
  const at = new Map(more.map((x) => [x.ply, x]));
  const by = new Map<string, DuelMove[]>();
  const put = (who: string, m: DuelMove | null) => m && (by.get(who) ?? by.set(who, []).get(who)!).push(m);
  for (const x of [...g.plies.filter((y) => !at.has(y.ply)), ...more]) {
    if (!x.scores || !x.maia || x.why === "lost" || (!x.at && g.n < 6)) continue;
    const scores = [...x.scores, ...(x.more ?? []).filter((y) => !x.scores!.some((z) => z[0] === y[0]))];
    const r = (mv: string) => kept(x.ply, mv, x.m ? [...x.scores!].sort((a, b) => b[1] - a[1]).concat(scores.slice(x.scores!.length)) : scores, x.maia!, x.m?.legal ?? x.legal ?? 2);
    put("as they played", r(x.played ?? x.m!.move));
    if (g.n > 5) continue;
    put("our judge", r([...x.scores].sort((a, b) => (x.m ? b[1] - a[1] : 0))[0]![0]));
    if (x.other) put("Stockfish 19, full network", r(x.other[0]!));
    for (const [e, mv] of Object.entries(x.at!)) put(e, r(typeof mv === "string" ? mv : mv[0]!));
  }
  for (const [e, moves] of by) (users.get(e) ?? users.set(e, []).get(e)!).push({ who: `j5:${g.p}`, n: g.n, kind: "September", moves });
}
// J4's hard honest people, at the level our game reads them.
export type Edge = { p: number; n: number; kind: string; above: boolean; lv: number[]; plies: { ply: number; m?: { move: string; legal: number }; scores?: Score[]; maia?: [string, number][][] }[] };
/** J4's people from their two files (the counted moves, and the passed-over ones): at the level our game reads them, or (`other`) those with two ratings at the lower one. `past`: games past Maia's range too. */
export function hardOf(older: readonly Edge[], won: readonly Edge[], other: boolean, past = false): Side[] {
  const extra = new Map(won.map((x) => [`${x.p}|${x.n}`, x]));
  return older.filter((g) => (past || !g.above) && (!other || g.lv.length > 1)).map((g) => {
    const more = new Map((extra.get(`${g.p}|${g.n}`)?.plies ?? []).map((x) => [x.ply, x]));
    return { who: `j4:${g.p}`, n: g.n, kind: g.kind, level: g.lv[other ? 0 : g.lv.length - 1]!, moves: g.plies.flatMap((x) => { const y = more.get(x.ply) ?? x; return y.m && y.scores && y.maia ? (kept(x.ply, y.m.move, y.scores, y.maia[other ? 0 : g.lv.length - 1] ?? y.maia[0]!, y.m.legal) ?? []) : []; }) };
  });
}
/** J4's even half, unsealed (EDGE). */
export const hardAt = (other: boolean): Side[] => hardOf(lines<Edge>(`${process.env.EDGE}/older.jsonl`), lines<Edge>(`${process.env.EDGE}/won-even.jsonl`), other);
/** July's honest people (ANTICHEAT_MONTH), from the measuring copy's moves. */
export const july = (): Side[] => julyGames().map((g) => ({ who: g.who, n: g.n, kind: g.kind, moves: g.by.own!.map((m) => ({ ply: m.ply, move: "", best: "", loss: 0, rank: m.rank + 1, place: m.rank, ties: m.ties, gap: m.lead, bestExp: m.why === "won" ? 0.99 : 0.5, near: 1, legal: 2, thinkMs: 0, humanPlayed: m.person ?? 0 })) }));
