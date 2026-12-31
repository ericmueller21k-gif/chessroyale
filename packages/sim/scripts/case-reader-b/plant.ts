/**
 * Learning cases for the learned case reader: an honest player's judged games with some moves replaced. Who replaces them, when and how is
 * drawn at random from a wide family rather than from a list of kinds, so the model learns what outside help looks like in general.
 *
 * Every kind of edit has an honest twin (`sham`): the same machinery, with moves a person would play. Otherwise a model could learn to
 * spot the editing itself.
 */
import type { CaseGame, CasePlayer, CaseStory } from "../../../anticheat/src/case-reader/format.ts";
import { isCounted, type CaseMove } from "../../../anticheat/src/case-reader-b/encode.ts";
import { gauss, type Rng } from "./bank-players.ts";

export interface Case {
  player: CasePlayer;
  story: CaseStory;
  /** The kept moves (past the book) an engine chose, in the encoder's order. */
  engine: Uint8Array;
}

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const draw = (w: readonly number[], r: Rng): number => {
  let x = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) if ((x -= w[i]!) < 0) return i;
  return w.length - 1;
};
const kept = (g: CaseGame): CaseMove[] => g.moves.filter((m) => !m.book);
const copy = (p: CasePlayer): CasePlayer => ({ ...p, games: p.games.map((g) => ({ ...g, moves: g.moves.map((m) => ({ ...m })) })) });
const engineSize = (p: CasePlayer) => p.games.reduce((t, g) => t + kept(g).length, 0);

/** Maia's chances `shift` points above (or below) the game's level, read between the priced levels in log space. */
function shifted(m: CaseMove, g: CaseGame, shift: number): number[] {
  const want = g.levels[g.own]! + shift;
  let hi = g.levels.findIndex((l) => l >= want);
  if (hi < 0) hi = g.levels.length - 1;
  const lo = Math.max(0, hi - 1);
  const span = g.levels[hi]! - g.levels[lo]!;
  // (Past the priced levels the step goes on a little: a player far stronger than their rating.)
  const t = span ? Math.min(1.5, (want - g.levels[lo]!) / span) : 0;
  const a = m.maia![lo]!;
  const b = m.maia![hi]!;
  return a.map((x, i) => Math.exp((1 - t) * Math.log(x + 3) + t * Math.log(b[i]! + 3)) - 2.9);
}

/** What a position looks like to someone deciding whether to ask: each roughly centered with spread one. */
function look(m: CaseMove, g: CaseGame, i: number, prev: CaseMove | null, k: number): number[] {
  const row = m.maia![g.own]!;
  const mean = row.reduce((t, p, j) => t + (p / 10_000) * m.loss[j]!, 0);
  return [
    (Math.min(20, m.loss[1] ?? 0) - 4) / 5,
    (mean - 5) / 4,
    (0.5 - m.exp) * 4,
    (i - 8) / 6,
    prev ? (Math.min(20, prev.loss[prev.at]!) - 4) / 6 : 0,
    m.clock === undefined ? 0 : (Math.log(m.clock / 1000 + 1) - 4.3) / 0.8,
    m.think === undefined ? 0 : (Math.log(m.think / 1000 + 1) - 1.5) / 0.8,
    ((g.opp ?? g.levels[g.own]!) - (g.rating ?? g.levels[g.own]!)) / 150,
    (k - 15) / 10,
  ];
}

/** Honest play from the same player: as it was, at another strength, or with openings prepared. */
export function sham(base: CasePlayer, r: Rng): Case {
  const p = copy(base);
  const none = new Uint8Array(engineSize(p));
  const kind = r();
  if (kind < 0.45) return { player: p, story: "honest", engine: none };
  if (kind < 0.8) {
    const top = -200 + 700 * r();
    const from = r() < 0.5 ? top : Math.min(top, 150 * r());
    const some = 0.3 + 0.7 * r();
    const n = p.games.length;
    p.games.forEach((g, k) => {
      const shift = from + ((top - from) * k) / Math.max(1, n - 1);
      for (const m of kept(g)) if (isCounted(m) && r() < some) m.at = draw(shifted(m, g, shift), r);
    });
    return { player: p, story: top * some > 150 ? "improver" : "honest", engine: none };
  }
  const share = 0.2 + 0.8 * r();
  const deep = 1 + Math.floor(8 * r());
  const quick = r() < 0.8;
  const exact = 0.6 + 0.4 * r();
  let any = false;
  for (const g of p.games) {
    if (r() > share) continue;
    kept(g)
      .slice(0, 1 + Math.floor(deep * (0.5 + r())))
      .forEach((m) => {
        if (r() > exact) return;
        m.at = m.alt?.length && r() < 0.5 ? m.alt[0]! : 0;
        any = true;
        if (quick && m.think !== undefined) m.think = 500 + 2500 * r();
      });
  }
  return { player: p, story: any ? "prepared" : "honest", engine: none };
}

/** A family of ways to use an engine, drawn at random; `hold` leaves out part of the family, to test on what was never learned. */
export function plant(base: CasePlayer, r: Rng, hold?: (d: Design) => boolean): Case {
  let d = design(r);
  while (hold?.(d)) d = design(r);
  return apply(base, d, r);
}

export interface Design {
  share: number;
  /** How much each thing in `look` draws them to the engine. */
  weights: number[];
  /** The share of games they use it in, and the first one (a share of the history). */
  games: number;
  from: number;
  /** How far down the engine's list they go: the weight of each place, and the most a chosen move may lose. */
  ranks: number[];
  most: number;
  second: boolean;
  clock: "as it was" | "even" | "slower" | "mixed";
  pause: number;
}

export function design(r: Rng): Design {
  const pull = [0, 0, 1, 2.5][Math.floor(4 * r())]!;
  const picky = Math.exp(1.6 * gauss(r) - 1);
  const skipFirst = r() < 0.25 ? 0.05 + 0.4 * r() : 1;
  return {
    share: r() < 0.25 ? 0.85 + 0.15 * r() : 0.08 + 0.77 * r() * r(),
    weights: Array.from({ length: 9 }, () => (r() < 0.5 ? pull * gauss(r) : 0)),
    games: r() < 0.6 ? 1 : 0.25 + 0.75 * r(),
    from: r() < 0.7 ? 0 : 0.7 * r(),
    ranks: [skipFirst, picky, picky * Math.exp(0.5 * gauss(r) - 0.3), picky * 0.3 * r()],
    most: 1 + 14 * r(),
    second: r() < 0.6,
    clock: (["as it was", "even", "slower", "mixed"] as const)[Math.floor(4 * r())]!,
    pause: 2 + 8 * r(),
  };
}

function apply(base: CasePlayer, d: Design, r: Rng): Case {
  const p = copy(base);
  const engine = new Uint8Array(engineSize(p));
  const shift = r() < 0.7 ? 0 : -200 + 400 * r();
  // The usual pull over this player's own moves, so `share` is met whatever the weights.
  const all: number[] = [];
  const seen = p.games.map((g, k) => {
    const ms = kept(g);
    return ms.map((m, i) => {
      if (!isCounted(m)) return null;
      const s = look(m, g, i, i ? ms[i - 1]! : null, k).reduce((t, x, j) => t + x * d.weights[j]!, 0);
      all.push(s);
      return s;
    });
  });
  let lo = -30;
  let hi = 30;
  for (let it = 0; it < 30; it++) {
    const mid = (lo + hi) / 2;
    if (all.reduce((t, s) => t + sigmoid(mid + s), 0) / Math.max(1, all.length) < d.share) lo = mid;
    else hi = mid;
  }
  let row = 0;
  let used = 0;
  let counted = 0;
  let down = 0;
  let hard = 0;
  let hardAll = 0;
  p.games.forEach((g, k) => {
    const on = k >= d.from * p.games.length && r() < d.games;
    kept(g).forEach((m, i) => {
      const s = seen[k]![i]!;
      const at = row++;
      if (s === null) return;
      counted++;
      const crit = m.maia![g.own]!.reduce((t, q, j) => (m.loss[j]! > 5 ? t + q / 10_000 : t), 0) >= 0.4;
      if (crit) hardAll++;
      if (!on || r() >= sigmoid(lo + s)) {
        if (shift) m.at = draw(shifted(m, g, shift), r);
        return;
      }
      const list = d.second && m.alt?.length ? m.alt : [...m.loss.keys()].slice(0, 4);
      m.at = list[draw(list.map((x, j) => (m.loss[x]! <= d.most || j === 0 ? (d.ranks[j] ?? 0) : 0)), r)]!;
      engine[at] = 1;
      used++;
      if (m.at !== list[0]) down++;
      if (crit) hard++;
      if (m.think === undefined || d.clock === "as it was" || (d.clock === "mixed" && r() < 0.5)) return;
      m.think = d.clock === "slower" ? m.think + 1000 * d.pause * r() : 1000 * d.pause * Math.exp(0.25 * gauss(r));
      if (m.clock !== undefined) m.think = Math.min(m.think, 0.6 * m.clock);
    });
  });
  const share = used / Math.max(1, counted);
  const story: CaseStory = !used ? "honest" : down / used > 0.6 ? "hidden" : share >= 0.75 ? "every" : hardAll && (hard / used) > 1.7 * (hardAll / counted) ? "hard" : "some";
  return { player: p, story, engine };
}
