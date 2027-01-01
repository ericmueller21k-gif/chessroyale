/**
 * 1 v 1's rule over games in a row (Eric, Jan 1, 2027: an engine on every move, two games running, goes to the silent pool before the
 * third; docs/decisions/2027-01-01-two-game-rule.md). Each move of a game adds the odds that an engine chose it over this person: an
 * engine's chance of a move standing where this one stands among the judge's (`odds.fit`), over Maia's chance that a person at the game's
 * level plays this very move. Every move after the book counts, in won positions too; only lost ones, and those with one legal reply, don't.
 * Two to `bars` games in a row past their bar: the pool. One game past `notice`: our program reads their next games first, nothing else.
 * The same moves are read a second time as somebody's who mixes in the engine's 2nd and 3rd choices (`odds.mix`, its own fit and bars).
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelGameAbove, duelGameAnchored, duelReviewTop, type DuelGameInput, type DuelMove, type DuelSettings } from "./duel-fairplay.ts";

/** A move's odds (natural log), or null for one the rule doesn't read: lost, forced, not priced, or from before its place was kept. `person`: Maia's chance of it. */
export function duelMoveOdds(m: Pick<DuelMove, "rank" | "bestExp" | "gap" | "legal" | "place" | "ties">, person: number | undefined, d: DuelSettings = FAIRPLAY.duel): number | null {
  const o = d.odds;
  const decided = FAIRPLAY.signals.decided;
  if (person === undefined || m.place === undefined || m.ties === undefined || m.legal <= 1 || m.bestExp <= decided) return null;
  // (In a won position the winning chance hardly moves, so the judge's own order says more than the chance: nearly every move ties there.)
  const won = m.bestExp >= 1 - decided;
  const lead = m.gap ?? 99;
  const row = o.fit[(won ? 4 : 0) + o.leads.filter((x) => lead >= x).length]!;
  const from = won ? m.place : m.rank - 1;
  const ties = won ? 1 : Math.max(1, Math.min(12, m.ties));
  // (Moves tied with it share their places' chances between them.)
  let engine = 0;
  for (let i = 0; i < ties; i++) engine += row[o.places.filter((x) => from + i >= x).length]!;
  return Math.log(o.slip + (1 - o.slip) * (engine / ties / Math.max(o.floor, person)));
}

/** One game's read moves' odds, in order. Null for a game the rule doesn't read (past Maia's range, or under `minMoves` read moves). */
export function duelGameMoveOdds(g: DuelGameInput, d: DuelSettings = FAIRPLAY.duel): number[] | null {
  if (g.kept || duelGameAbove(g, d)) return null;
  // (An anchored game is read at the top of their rating, as a review reads it: duelReviewTop.)
  const anchored = duelGameAnchored(g, d);
  if (anchored && duelReviewTop(g, d)?.above) return null;
  const all = [...g.moves].sort((a, b) => a.ply - b.ply).flatMap((m) => duelMoveOdds(m, anchored ? m.humanTopPlayed : m.humanPlayed, d) ?? []);
  return all.length < d.odds.minMoves ? null : all;
}

/** A game's moves the rule would read but for a missing number: Maia's price (our program failed on it), or its place (from before Jan 1, 2027). */
export function duelGameUnread(g: DuelGameInput, d: DuelSettings = FAIRPLAY.duel): number {
  if (g.kept || duelGameAbove(g, d)) return 0;
  const anchored = duelGameAnchored(g, d);
  return g.moves.filter((m) => m.legal > 1 && m.bestExp > FAIRPLAY.signals.decided && duelMoveOdds(m, anchored ? m.humanTopPlayed : m.humanPlayed, d) === null).length;
}

/** One game's odds: all its read moves', and those past its first `late.after` (null as above). */
export interface DuelOddsGame {
  evidence: number;
  late: number;
  moves: number;
  lateMoves: number;
}
export function duelGameOdds(g: DuelGameInput, d: DuelSettings = FAIRPLAY.duel): DuelOddsGame | null {
  const all = duelGameMoveOdds(g, d);
  if (!all) return null;
  const late = all.slice(d.odds.late.after);
  const sum = (v: readonly number[]) => v.reduce((t, x) => t + x, 0);
  return { evidence: sum(all), late: sum(late), moves: all.length, lateMoves: late.length };
}

/** How far their results lift the bar: each point won past what their rating expects over the `results.games` games before the run, past `free`, up to `most`. */
export function duelOddsLift(before: readonly DuelResult[], d: DuelSettings = FAIRPLAY.duel): number {
  const r = d.odds.results;
  let over = 0;
  for (const g of before.slice(0, r.games)) if (g.score !== null && g.rating !== null && g.opp !== null) over += g.score - 1 / (1 + 10 ** ((g.opp - g.rating) / 400));
  return Math.min(r.most, r.step * Math.max(0, over - r.free));
}

/** What the rule says of a player's newest games. */
export interface DuelOdds {
  /** The run furthest past its bar, or the nearest to it (null: no run to read): its odds, those of its later moves, its bar, games and moves. `mix`: the second reading's. */
  run: { evidence: number; late: number; bar: number; games: number; moves: number; mix?: true } | null;
  /** That run is past its bar and its later moves agree: the pool. */
  cross: boolean;
  /** One of the newest `notice.games` read games is past `notice.bar`: our program reads their next games first. */
  noticed: boolean;
}

const round2 = (x: number) => Math.round(x * 100) / 100;

/** A game's result, as the lift reads it. */
export type DuelResult = Pick<DuelGameInput, "score" | "rating" | "opp">;

/**
 * `games`: newest first, those in the window; `older`: the ones before them, newest first (their results only). `waiting`: when games of
 * theirs not read yet ended (not settled, or not priced): one breaks a row it stands in, as it may be a person's, until it's read.
 */
export function duelOdds(games: readonly DuelGameInput[], older: readonly DuelResult[] = [], d: DuelSettings = FAIRPLAY.duel, waiting: readonly number[] = []): DuelOdds {
  const best = oddsRead(games, older, d, d.odds.bars, d.odds.notice.bar, waiting);
  const { fit, bars, notice } = d.odds.mix;
  const mix = oddsRead(games, older, { ...d, odds: { ...d.odds, fit } } as DuelSettings, bars, notice, waiting);
  // (The run shown: one that crosses before one that doesn't, then the one further past its own bar, or nearer to it.)
  const past = (x: DuelOdds) => (x.run ? x.run.evidence - x.run.bar : -Infinity);
  const shown = mix.run && (mix.cross !== best.cross ? mix.cross : past(mix) > past(best)) ? { ...mix.run, mix: true as const } : best.run;
  return { run: shown, cross: best.cross || mix.cross, noticed: best.noticed || mix.noticed };
}

/** One reading of the games (duelOdds): `d.odds.fit`'s, with its own bars for 2 games in a row and more (null: no row of that length), and its own notice. */
function oddsRead(games: readonly DuelGameInput[], older: readonly DuelResult[], d: DuelSettings, bars: readonly (number | null)[], notice: number, waiting: readonly number[]): DuelOdds {
  const o = d.odds;
  const all = [...games, ...older];
  // (A game it doesn't read, a short one or one past the range, is passed over: it never breaks a row.)
  const unread = new Set(waiting);
  const read = games.flatMap((g, at) => {
    if (unread.has(g.at)) return [];
    const x = duelGameOdds(g, d);
    return x ? [{ ...x, at }] : [];
  });
  let run: DuelOdds["run"] = null;
  let cross = false;
  for (let i = 0; i < read.length; i++) {
    let [evidence, late, moves, lateMoves] = [0, 0, 0, 0];
    for (let n = 1; n <= bars.length + 1 && i + n <= read.length; n++) {
      const g = read[i + n - 1]!;
      if (waiting.some((t) => t > games[g.at]!.at && t < games[read[i]!.at]!.at)) break;
      evidence += g.evidence;
      late += g.late;
      moves += g.moves;
      lateMoves += g.lateMoves;
      const base = bars[n - 2];
      if (base === undefined || base === null) continue;
      const bar = base + duelOddsLift(all.slice(g.at + 1), d);
      const hit = evidence >= bar && lateMoves > 0 && late >= o.late.least;
      if ((hit && !cross) || (hit === cross && (!run || evidence - bar > run.evidence - run.bar))) run = { evidence: round2(evidence), late: round2(late), bar: round2(bar), games: n, moves };
      cross ||= hit;
    }
  }
  return { run, cross, noticed: read.slice(0, o.notice.games).some((g) => g.evidence >= notice) };
}
