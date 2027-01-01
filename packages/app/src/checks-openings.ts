import { EXTRA_CHECKS as E } from "@chessroyale/core";
import { START_FEN, applyMove, inCheck, legalMoves, openingNameFor, sanLineToUci, type Opening } from "@chessroyale/chess";
import { isTheory, type Color } from "@chessroyale/chess/duel";
import popular from "@chessroyale/chess/data/opening-check.json";

/**
 * The openings an extra check can ask (checks-run.ts, kind "open"; Eric, Jan 1, 2027). First the player's own: positions they've made the same
 * move in, in at least `EXTRA_CHECKS.openSeen` of their games. Then popular ones (packages/chess/data/opening-check.json, each position with
 * the moves that count as known, the most played first). Pure.
 */
export interface OpeningSpot {
  name: string;
  /** From the player's own games, and how often they've made their usual move there (0: a popular one). */
  own: boolean;
  seen: number;
  /** The moves from the start to the position shown. */
  moves: readonly string[];
  /** The moves that count as known in a position after it, the usual one first (none: nothing is known from there on). */
  next: (fen: string) => readonly string[];
}
/** One of the player's games: their side, and its moves from the start. */
export interface PastGame {
  you: Color;
  moves: readonly string[];
}
interface PopularOpening {
  name: string;
  moves: string;
  next: Record<string, readonly string[]>;
}

/** A position however it was reached: the board, the side to move, castling and en passant. */
const keyOf = (fen: string) => fen.split(" ").slice(0, 4).join(" ");
const words = (s: string) => (s ? s.split(" ") : []);
export const fenOf = (moves: readonly string[]) => moves.reduce(applyMove, START_FEN);
/** Takes back on the square just moved to: anybody finds it. */
export const plain = (line: readonly string[], move: string) => line.at(-1)?.slice(2, 4) === move.slice(2, 4);

function popularSpot({ name, moves, next }: PopularOpening): OpeningSpot {
  const known = new Map<string, string[]>();
  for (const [path, sans] of Object.entries(next)) {
    const to = [...words(moves), ...words(path)];
    known.set(keyOf(fenOf(sanLineToUci(to))), sans.map((san) => sanLineToUci([...to, san]).at(-1)!));
  }
  return { name, own: false, seen: 0, moves: sanLineToUci(words(moves)), next: (fen) => known.get(keyOf(fen)) ?? [] };
}
let made: readonly OpeningSpot[] | null = null;
export const popularSpots = (): readonly OpeningSpot[] => (made ??= (popular as unknown as PopularOpening[]).map(popularSpot));

/** Whether the usual moves go on for a whole question from this position, and the first isn't plain to anybody. */
function asks(spot: OpeningSpot, moves: number): boolean {
  let fen = fenOf(spot.moves);
  if (inCheck(fen) || plain(spot.moves, spot.next(fen)[0] ?? "")) return false;
  for (let i = 0; i < moves; i++) {
    const [usual] = spot.next(fen);
    if (!usual) return false;
    fen = applyMove(fen, usual);
  }
  return true;
}

/**
 * The player's own: the deepest position of each line they know. What counts as known there is any move played in their games, a move of the
 * popular set, and a move into opening theory, so somebody who has learned a better move isn't wrong.
 */
export function ownSpots(games: readonly PastGame[], library: readonly Opening[], moves: number = E.openMoves, seenAtLeast: number = E.openSeen): OpeningSpot[] {
  const played = new Map<string, Map<string, number>>();
  const mine = new Map<string, { line: readonly string[]; counts: Map<string, number> }>();
  for (const g of games) {
    let fen = START_FEN;
    for (const [ply, move] of g.moves.slice(0, E.openTo + moves).entries()) {
      const key = keyOf(fen);
      const all = played.get(key) ?? played.set(key, new Map()).get(key)!;
      all.set(move, (all.get(move) ?? 0) + 1);
      if ((ply % 2 ? "b" : "w") === g.you && ply >= E.openFrom && ply <= E.openTo) {
        const at = mine.get(key) ?? mine.set(key, { line: g.moves.slice(0, ply), counts: new Map() }).get(key)!;
        at.counts.set(move, (at.counts.get(move) ?? 0) + 1);
      }
      fen = applyMove(fen, move);
    }
  }
  const next = (fen: string) => {
    const counted = [...(played.get(keyOf(fen)) ?? [])].sort((a, b) => b[1] - a[1]).map(([m]) => m);
    return [...new Set([...counted, ...popularSpots().flatMap((p) => p.next(fen)), ...legalMoves(fen).filter((m) => isTheory(applyMove(fen, m)))])];
  };
  const found: OpeningSpot[] = [];
  for (const { line, counts } of [...mine.values()].sort((a, b) => b.line.length - a.line.length)) {
    const seen = Math.max(...counts.values());
    if (seen < seenAtLeast || found.some((f) => line.every((m, i) => f.moves[i] === m))) continue;
    const spot = { name: openingNameFor(line, library) ?? "An opening you play", own: true, seen, moves: line, next };
    if (!found.some((f) => f.name === spot.name) && asks(spot, moves)) found.push(spot);
  }
  return found;
}

/** `n` openings to ask: the player's own first, those they see from today's side before the others, then popular ones. Never a position of this game. */
export function pickSpots(n: number, moves: number, own: readonly OpeningSpot[], game: PastGame, used: ReadonlySet<string> = new Set()): OpeningSpot[] {
  const here = new Set([START_FEN]);
  game.moves.reduce((fen, m) => (here.add(keyOf(applyMove(fen, m))), applyMove(fen, m)), START_FEN);
  const mix = <T,>(list: readonly T[]) => list.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  const side = (s: OpeningSpot) => Number((s.moves.length % 2 ? "b" : "w") !== game.you);
  const picked: OpeningSpot[] = [];
  for (const s of [...mix(own).sort((a, b) => side(a) - side(b)), ...mix(popularSpots())]) {
    if (picked.length === n) break;
    if (!used.has(s.name) && !picked.some((p) => p.name === s.name) && !here.has(keyOf(fenOf(s.moves))) && asks(s, moves)) picked.push(s);
  }
  return picked;
}
