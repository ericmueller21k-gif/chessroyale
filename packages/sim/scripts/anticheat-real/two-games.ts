/**
 * Eric's two-game rule (Jan 1): a run of about ten moves like an engine's puts a player at watch from then on, and every move then counts,
 * in won and lost positions too, for the rest of that game and all of the next; enough of them an engine's over the two games, and the
 * account is in the silent pool before its third game. Measured here on every engine J5 asked and on honest people, a pair of games in a
 * row at a time. Two ways to add up a move: how many are an engine's (the judge's first choice, or a top 3 losing almost nothing), and
 * the odds (an engine's chance of a move of this rank here, over this person's chance of this very move: Maia).
 *   DATA=<dir with games.jsonl, won.jsonl, lost.jsonl> [EDGE=<dir>] npx tsx packages/sim/scripts/anticheat-real/two-games.ts
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";

export type Why = "counted" | "only" | "recapture" | "won" | "open" | "lost";
type Score = [move: string, expected: number, cp?: number | null, mate?: number | null];
/** One own move of a game, as somebody played it: the kind of position, its rank and loss by our judge, and a person's chance of it. */
export interface Move {
  ply: number;
  why: Why;
  /** 0: the judge's first choice. */
  rank: number;
  /** Lost against the best: points of winning chance, and centipawns (null: not kept). */
  points: number;
  cp: number | null;
  /** The best's lead over the next, in points (in a won or lost position, in centipawns / 10). */
  lead: number;
  person: number | null;
  /** Moves tied with it (itself among them): an engine's chance of its rank is shared out between them. */
  ties: number;
}
const MATE = 100_000;
/** GAME: won and lost positions ranked by what the game has today, not by centipawns: `chance` (the winning chance, ties together) or `order` (the judge's own list, best first). */
const OURS = process.env.GAME || null;
const cpOf = (s: Score): number | null => (s[3] != null ? (s[3] > 0 ? MATE - s[3] : -MATE - s[3]) : (s[2] ?? null));
/** A move read among its position's scored ones. In a won or lost position the winning chance is flat, so the centipawns (or mate) rank it. */
export function read(ply: number, why: Why, scores: readonly Score[], maia: readonly [string, number][] | null, played: string | null): Move {
  const flat = !OURS && (why === "won" || why === "lost" || why === "open");
  const v = (s: Score) => (flat ? (cpOf(s) ?? s[1] * 1000) : s[1] * 1000);
  const listed = OURS === "order" && why !== "counted" && why !== "only" && why !== "recapture";
  // (The list: the judge's top 8 in its order; a move asked about apart goes by its chance below them.)
  const o = listed ? [...scores.slice(0, 8), ...scores.slice(8).sort((a, b) => b[1] - a[1])] : [...scores].sort((a, b) => v(b) - v(a) || b[1] - a[1]);
  // (No move named: the judge's first choice.)
  const move = played ?? o[0]![0];
  const at = o.findIndex((s) => s[0] === move);
  const best = o[0]!;
  const mine = at < 0 ? null : o[at]!;
  const [a, b] = [cpOf(best), mine && cpOf(mine)];
  // (A mate found a move later, or a mate against a big win: no loss to speak of.)
  const cp = a === null || b === null ? null : a > MATE / 2 && b > MATE / 2 ? 5 * (a - b) : Math.min(1500, Math.min(a, 2000) - Math.min(b, 2000));
  const lead = o.length < 2 ? 99 : flat ? Math.min(99, (Math.min(a ?? 0, 3000) - Math.min(cpOf(o[1]!) ?? 0, 3000)) / 10) : 100 * (best[1] - o[1]![1]);
  const rest = maia ? Math.max(0.005, 1 - maia.reduce((t, x) => t + x[1], 0)) : 0;
  const near = (x: Score) => Math.abs(v(x) - v(mine!)) < 1e-6;
  const ties = mine && !listed ? o.filter(near).length : 1;
  return { ply, why, ties, rank: !mine ? 20 : listed ? at : o.findIndex(near), points: mine ? 100 * (best[1] - mine[1]) : 100, cp, lead, person: maia ? (maia.find((x) => x[0] === move)?.[1] ?? rest / 2) : null };
}
export interface Game {
  who: string;
  p: number;
  n: number;
  level: number;
  rating: number;
  /** What they played (`own`), and each engine's move in its place. */
  by: Record<string, Move[]>;
  full: boolean;
}
const SF19 = "Stockfish 19, full network";
interface J5 {
  p: number;
  n: number;
  level: number;
  rating: number;
  moves: string[];
  plies: { ply: number; decided?: boolean; m?: { move: string; bestExp: number; gap: number; legal: number }; scores?: Score[]; maia?: [string, number][]; other?: string[]; at?: Record<string, string[]>; more?: Score[]; skip?: string }[];
}
interface J5Won {
  p: number;
  n: number;
  plies: { ply: number; why: Why; played: string; legal: number; scores: Score[]; maia?: [string, number][]; at: Record<string, string> }[];
}
const lines = <T>(f: string): T[] => (existsSync(f) ? readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as T) : []);
export function engineGames(dir: string): Game[] {
  const extra = new Map<string, J5Won["plies"]>();
  const won = new Set<string>();
  for (const [f, lost] of [["won.jsonl", false], ["lost.jsonl", true], ["own.jsonl", false]] as const)
    for (const x of lines<J5Won>(`${dir}/${f}`)) {
      const k = `${x.p}|${x.n}`;
      extra.set(k, [...(extra.get(k) ?? []), ...x.plies]);
      if (!lost) won.add(k);
    }
  return lines<J5>(`${dir}/games.jsonl`).map((g) => {
    const by: Record<string, Move[]> = { own: [] };
    const k = `${g.p}|${g.n}`;
    const more = new Map((extra.get(k) ?? []).map((x) => [x.ply, x]));
    const put = (who: string, m: Move) => (by[who] ??= []).push(m);
    for (const x of g.plies) {
      if (!x.at || !x.m || !x.scores || more.has(x.ply)) continue;
      const s = [...x.scores, ...(x.more ?? []).filter((y) => !x.scores!.some((z) => z[0] === y[0]))];
      const r = (mv: string) => read(x.ply, "counted", s, x.maia ?? null, mv);
      put("own", r(x.m.move));
      put("our judge", r([...x.scores].sort((a, b) => b[1] - a[1])[0]![0]));
      if (x.other) put(SF19, r(x.other[0]!));
      for (const [e, mv] of Object.entries(x.at)) put(e, r(mv[0]!));
    }
    for (const x of more.values()) {
      if (x.legal <= 1) continue;
      const r = (mv: string) => read(x.ply, x.why, x.scores, x.maia ?? null, mv);
      put("own", r(x.played));
      for (const [e, mv] of Object.entries(x.at ?? {})) put(e, r(mv));
      if (Object.keys(x.at ?? {}).length) put("our judge", r(x.scores[0]![0]));
    }
    for (const v of Object.values(by)) v.sort((a, b) => a.ply - b.ply);
    return { who: `j5:${g.p}`, p: g.p, n: g.n, level: g.level, rating: g.rating, by, full: won.has(k) };
  });
}

/** Where a move stands for the fit: the position's kind and the best's lead, and the move's rank among the scored ones. */
const flat = (m: Move) => m.why === "won" || m.why === "lost" || m.why === "open";
export const cell = (m: Move): number => (flat(m) ? 4 : 0) + (m.lead < 1 ? 0 : m.lead < 3 ? 1 : m.lead < 8 ? 2 : 3);
const CUTS = [1, 2, 3, 5];
const placeOf = (rank: number): number => { const k = CUTS.findIndex((c) => rank < c); return k < 0 ? 4 : k; };
/** The ranks a move shares with those tied with it (at most the first 12). */
const places = (m: Move): number[] => Array.from({ length: Math.min(12, m.ties) }, (_, i) => placeOf(m.rank + i));
const WIDTH = [1, 1, 1, 2, 6];
export type Fit = number[][];
/** An engine's chance of a move of each rank, by position: every engine in `engines` the same weight, a pseudo-count of 4. */
export function fitOf(games: readonly Game[], engines: readonly string[]): Fit {
  const c = Array.from({ length: 8 }, () => [1.5, 1, 0.6, 0.5, 0.4]);
  for (const e of engines) for (const g of games) for (const m of g.by[e] ?? []) for (const k of places(m)) c[cell(m)]![k]! += 1 / engines.length / Math.min(12, m.ties);
  return c.map((r) => { const t = r.reduce((a, b) => a + b, 0); return r.map((x, i) => x / t / WIDTH[i]!); });
}
export const odds = (m: Move, f: Fit, floor = 0.05, slip = 0.05): number => (m.person === null ? 0 : Math.log(slip + (1 - slip) * (places(m).reduce((t, k) => t + f[cell(m)]![k]!, 0) / Math.min(12, m.ties) / Math.max(floor, m.person))));
export const COUNTS = new Set<Why>(["counted", "only", "recapture", "won", "open"]);

/** J4's hard honest people (the even half: DATA's `older.jsonl` and `won-even.jsonl`), at the level our game would read them. */
interface J4 {
  p: number;
  n: number;
  kind: string;
  above: boolean;
  lv: number[];
  rating: number;
  plies: { ply: number; decided?: boolean; m?: { move: string; legal: number; bestExp: number; gap: number }; scores?: Score[]; maia?: [string, number][][] }[];
}
export type Honest = Game & { kind: string };
/** `other`: only the people with two levels, at the other one (one-speed people at their weaker speed's rating; back after a break, as if never away). */
export function edgeGames(dir: string, other = false): Honest[] {
  const won = new Map(lines<J4>(`${dir}/won-even.jsonl`).map((x) => [`${x.p}|${x.n}`, x]));
  return lines<J4>(`${dir}/older.jsonl`).filter((g) => !g.above && (!other || g.lv.length > 1)).map((g) => {
    const at = other ? 0 : g.lv.length - 1;
    const w = won.get(`${g.p}|${g.n}`);
    const more = new Map((w?.plies ?? []).map((x) => [x.ply, x]));
    const own: Move[] = [];
    const best: Move[] = [];
    for (const x of g.plies) {
      const y = more.get(x.ply) ?? x;
      if (!y.m || !y.scores || !y.maia || y.m.legal <= 1) continue;
      if (y.m.bestExp <= 0.03) continue;
      const why: Why = y.m.bestExp >= 0.97 ? "won" : more.has(x.ply) ? (y.m.gap >= 20 ? "only" : "recapture") : "counted";
      own.push(read(x.ply, why, y.scores, y.maia[at] ?? y.maia[0]!, y.m.move));
      best.push(read(x.ply, why, y.scores, y.maia[at] ?? y.maia[0]!, null));
    }
    return { who: `j4:${g.p}`, p: g.p, n: g.n, level: g.lv[at]!, rating: g.rating, by: { own, best }, full: won.size > 0, kind: other ? `${g.kind}, at the other level` : g.kind };
  });
}

export interface Rule {
  /** The trigger: `of` of `run` moves in a row like an engine's (`top`: among the judge's first 1, 2 or 3, losing under `slack` points and `slackCp`). */
  run: number;
  of: number;
  top: number;
  /** The second step, over the trigger's run and every move after it, in both games: this many moves at least. */
  least: number;
}
export const SLACK = { points: 2, cp: 60 };
export const like = (m: Move, top: number): boolean => m.rank < top && (m.rank === 0 || (flat(m) ? m.cp !== null && m.cp <= SLACK.cp : m.points <= SLACK.points));
/** The first run that fires: where it begins, and the move after it. */
export function fires(g: readonly Move[], r: Rule): [from: number, after: number] | null {
  const at = g.flatMap((m, i) => (COUNTS.has(m.why) ? [i] : []));
  for (let k = r.run; k <= at.length; k++) if (at.slice(k - r.run, k).filter((i) => like(g[i]!, r.top)).length >= r.of) return [at[k - r.run]!, at[k - 1]! + 1];
  return null;
}
/** What the second step reads over two games: the moves from the trigger's run on, lost positions too. Null: no trigger in the first. */
export function later(a: readonly Move[], b: readonly Move[], r: Rule): Move[] | null {
  const f = fires(a, r);
  return f && [...a.slice(f[0]), ...b];
}
/** An honest game whose first `n` read moves were the judge's own best, as if learned at home. */
export const prepared = (g: Game, n: number): Move[] => g.by.own!.map((m, i) => (i < n ? (g.by.best ?? g.by["our judge"])![i]! : m));
