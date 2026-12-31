/**
 * The case reader's data (notes/briefs/case-reader.md): the shared file has one JSON line a game side (`CaseLine`: anticheat-real's Side
 * and Judged, with a random player number); here a player's lines become the readers' input (anticheat case-reader/format.ts CasePlayer).
 * The lines hold moves, which can find a public game, so they only ever travel sealed (anticheat-real/seal.ts); what comes out holds none.
 */
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { createGunzip } from "node:zlib";
import type { DuelScored } from "@chessroyale/chess/duel";
import type { CaseGame, CaseMove, CasePlayer } from "../../../anticheat/src/case-reader/format.ts";

/** One of the player's judged moves, as judge.ts writes it, with Maia at each of the line's levels. */
export interface CasePly {
  ply: number;
  decided?: true;
  book?: boolean;
  m?: DuelScored;
  /** [move, the mover's expected score after it], any order. */
  scores?: [string, number][];
  /** Maia's 20 likeliest, one list for each of `lv` (or one list alone, at `level`). */
  maia?: [string, number][][] | [string, number][];
  /** Another engine's best moves, best first. */
  other?: (string | [string, number])[];
}

/** One side of one game. */
export interface CaseLine {
  p: string | number;
  n: number;
  day: number;
  tc: string;
  speed: CaseGame["speed"];
  side: "w" | "b";
  rating: number;
  opp: number;
  score: number;
  rd: number;
  level: number;
  above: boolean;
  top?: number;
  topAbove?: boolean;
  lv?: number[];
  moves: string[];
  /** Each ply's think time (ms) and the clock before it (s). */
  think?: number[];
  clock?: number[];
  plies: CasePly[];
}

const round = (x: number, k: number) => Math.round(x * k) / k;

/** Maia's chance of a move from her likeliest (past them, what's left shared out over the other legal moves): judge.ts maiaChance. */
function chance(list: readonly [string, number][], move: string, legal: number): number {
  const hit = list.find(([m]) => m === move);
  if (hit) return hit[1];
  const left = Math.max(0, 1 - list.reduce((t, [, p]) => t + p, 0));
  return Math.max(1e-5, left / Math.max(1, legal - list.length));
}

const byLevel = (maia: NonNullable<CasePly["maia"]>): [string, number][][] => (typeof maia[0]?.[0] === "string" ? [maia as [string, number][]] : (maia as [string, number][][]));

function caseMove(l: CaseLine, x: CasePly, levels: number): CaseMove | null {
  const { m, scores } = x;
  const played = l.moves[x.ply];
  if (!m || !scores?.length || !played) return null;
  const sorted = [...scores].sort((a, b) => b[1] - a[1]);
  const at = sorted.findIndex(([move]) => move === played);
  if (at < 0) return null;
  const maia = x.maia?.length ? byLevel(x.maia) : null;
  if (maia && maia.length !== levels) throw new Error(`player ${l.p}, game ${l.n}, ply ${x.ply}: ${maia.length} lists of Maia's for ${levels} levels`);
  const alt = (x.other ?? []).map((o) => sorted.findIndex(([move]) => move === (typeof o === "string" ? o : o[0]))).filter((i) => i >= 0);
  return {
    ply: x.ply,
    loss: sorted.map(([, e]) => round((sorted[0]![1] - e) * 100, 100)),
    at,
    exp: round(sorted[0]![1], 1000),
    legal: m.legal,
    ...(maia ? { maia: maia.map((list) => sorted.map(([move]) => Math.round(10_000 * chance(list, move, m.legal)))) } : {}),
    ...(l.think?.[x.ply] !== undefined ? { think: l.think[x.ply]! } : {}),
    ...(l.clock?.[x.ply] !== undefined ? { clock: Math.round(1000 * l.clock[x.ply]!) } : {}),
    ...(x.book ? { book: true as const } : {}),
    ...(m.recapture ? { recapture: true as const } : {}),
    ...(alt.length ? { alt } : {}),
  };
}

export function caseGame(l: CaseLine, before: number | null = null): CaseGame {
  const levels = l.lv ?? [l.level];
  const own = levels.indexOf(l.level);
  if (own < 0) throw new Error(`player ${l.p}, game ${l.n}: level ${l.level} isn't among ${levels.join(", ")}`);
  const top = l.top === undefined ? -1 : levels.indexOf(l.top);
  return {
    mode: "1v1",
    speed: l.speed,
    day: l.day,
    before,
    rating: l.rating,
    rd: l.rd,
    opp: l.opp,
    score: l.score,
    levels,
    own,
    ...(top >= 0 ? { top } : {}),
    ...(l.above ? { above: true as const } : {}),
    ...(l.topAbove ? { topAbove: true as const } : {}),
    moves: l.plies.flatMap((x) => caseMove(l, x, levels.length) ?? []),
  };
}

/** One player's lines (any order) as the readers' input. */
export function casePlayer(lines: readonly CaseLine[]): CasePlayer {
  const own = [...lines].sort((a, b) => a.n - b.n);
  return { v: 1, id: String(own[0]!.p), games: own.map((l) => caseGame(l)) };
}

/** Every player in a file of side lines (.jsonl or .jsonl.gz) or of CasePlayer lines, one at a time when a player's lines are together. */
export async function* playersIn(file: string): AsyncGenerator<CasePlayer> {
  const raw = createReadStream(file);
  const seen = new Set<string>();
  let now: CaseLine[] = [];
  const close = () => {
    const p = casePlayer(now);
    if (seen.has(p.id)) throw new Error(`player ${p.id}'s lines aren't together in ${file}: sort it by player first`);
    seen.add(p.id);
    now = [];
    return p;
  };
  for await (const l of createInterface({ input: file.endsWith(".gz") ? raw.pipe(createGunzip()) : raw, crlfDelay: Infinity })) {
    if (!l) continue;
    const x = JSON.parse(l) as CaseLine | CasePlayer;
    if ("games" in x) {
      yield x;
      continue;
    }
    if (now.length && now[0]!.p !== x.p) yield close();
    now.push(x);
  }
  if (now.length) yield close();
}
