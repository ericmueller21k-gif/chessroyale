import { EXTRA_CHECKS as E } from "@chessroyale/core";
import { START_FEN, applyMove, inCheck, legalMoves, openingNameFor, sanLineToUci, type Opening } from "@chessroyale/chess";
import { isTheory, type Color } from "@chessroyale/chess/duel";
import popular from "@chessroyale/chess/data/opening-check.json";

/**
 * The openings an extra check can ask (checks-run.ts, kind "open"; Eric, Jan 1, 2027). First the player's own: positions they've made the same
 * move in, in at least `EXTRA_CHECKS.openSeen` of their games. Then popular ones (packages/chess/data/opening-check.json, built by
 * packages/chess/scripts/build-opening-check.ts: what at least 10% of 2200+ players chose in each position, the most played first). Pure.
 */
export interface OpeningSpot {
  name: string;
  /** From the player's own games, and how often they've made their usual move there (0: a popular one). */
  own: boolean;
  seen: number;
  /** A made-up line, standing in for the player's own on the bench (the screen says so). */
  made?: boolean;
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
/** A position however it was reached: the board, the side to move, castling and en passant. */
const keyOf = (fen: string) => fen.split(" ").slice(0, 4).join(" ");
/** The popular set's moves for a position; a leading "=" says its move tests nothing. */
const KNOWN = popular.known as Record<string, string>;
const popularNext = (fen: string): string[] => KNOWN[keyOf(fen)]?.replace("=", "").split(" ") ?? [];
export const fenOf = (moves: readonly string[]) => moves.reduce(applyMove, START_FEN);

/** The next move tests nothing: out of a check, a take-back on the square just moved to, or the one move everybody plays. */
export function plain(line: readonly string[], fen: string, usual: string): boolean {
  return line.at(-1)?.slice(2, 4) === usual.slice(2, 4) || inCheck(fen) || !!KNOWN[keyOf(fen)]?.startsWith("=");
}

let made: readonly OpeningSpot[] | null = null;
/** Each popular opening, from `openFrom` half-moves on: a shallower one (the start is quick to copy) goes on by its most common moves, to one worth asking. */
export const popularSpots = (): readonly OpeningSpot[] =>
  (made ??= popular.openings.map((o) => {
    const moves = o.moves.split(" ");
    for (let fen = fenOf(moves), usual = popularNext(fen)[0]; usual && (moves.length < E.openFrom || plain(moves, fen, usual)); usual = popularNext(fen)[0]) {
      moves.push(usual);
      fen = applyMove(fen, usual);
    }
    return { name: o.name, own: false, seen: 0, moves, next: popularNext };
  }).filter((s) => asks(s, 1)));

/** Whether the usual moves go on for this many plies from a position. */
export function goesOn(spot: OpeningSpot, fen: string, plies: number): boolean {
  for (let i = 0; i < plies; i++) {
    const [usual] = spot.next(fen);
    if (!usual) return false;
    fen = applyMove(fen, usual);
  }
  return true;
}
/** The usual moves go on for `plies` from here, and the first isn't plain to anybody. */
function asks(spot: OpeningSpot, plies: number): boolean {
  const fen = fenOf(spot.moves);
  return goesOn(spot, fen, plies) && !plain(spot.moves, fen, spot.next(fen)[0]!);
}

/**
 * The player's own: the deepest position of each line they know. What counts as known there is any move played in their games, a move of the
 * popular set, and a move into opening theory, so somebody who has learned a better move isn't wrong.
 */
export function ownSpots(games: readonly PastGame[], library: readonly Opening[], plies: number = E.openMoves, seenAtLeast: number = E.openSeen): OpeningSpot[] {
  const played = new Map<string, Map<string, number>>();
  const mine = new Map<string, { line: readonly string[]; counts: Map<string, number> }>();
  for (const g of games) {
    let fen = START_FEN;
    for (const [ply, move] of g.moves.slice(0, E.openTo + plies).entries()) {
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
    return [...new Set([...counted, ...popularNext(fen), ...legalMoves(fen).filter((m) => isTheory(applyMove(fen, m)))])];
  };
  const found: OpeningSpot[] = [];
  for (const { line, counts } of [...mine.values()].sort((a, b) => b.line.length - a.line.length)) {
    const seen = Math.max(...counts.values());
    if (seen < seenAtLeast || found.some((f) => line.every((m, i) => f.moves[i] === m))) continue;
    const spot = { name: openingNameFor(line, library) ?? "An opening you play", own: true, seen, moves: line, next };
    if (!found.some((f) => f.name === spot.name) && asks(spot, plies)) found.push(spot);
  }
  return found;
}

/**
 * `n` openings to ask: the player's own first (then the made-up ones), today's color before the other; then popular ones of either
 * color, no two of one family. Never a position of this game.
 */
export function pickSpots(n: number, plies: number, own: readonly OpeningSpot[], game: PastGame, used: ReadonlySet<string> = new Set()): OpeningSpot[] {
  const here = new Set([START_FEN]);
  game.moves.reduce((fen, m) => (here.add(keyOf(applyMove(fen, m))), applyMove(fen, m)), START_FEN);
  const mix = <T,>(list: readonly T[]) => list.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  const side = (s: OpeningSpot) => Number((s.moves.length % 2 ? "b" : "w") !== game.you);
  const family = (s: OpeningSpot) => s.name.split(/[:,]/)[0];
  const picked: OpeningSpot[] = [];
  for (const s of [...mix(own).sort((a, b) => Number(!!a.made) - Number(!!b.made) || side(a) - side(b)), ...mix(popularSpots())]) {
    if (picked.length === n) break;
    if (!used.has(s.name) && !picked.some((p) => p.name === s.name || (!s.own && family(p) === family(s))) && !here.has(keyOf(fenOf(s.moves))) && asks(s, plies)) picked.push(s);
  }
  return picked;
}

/** Lines for the bench, where nobody has a history yet: as if the tester had played each six times. */
const MADE_UP: readonly (readonly [string, Color, string])[] = [
  ["London System", "w", "d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O Bd3"],
  ["Queen's Gambit Declined", "w", "d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 Be7 e3 O-O Bd3"],
  ["Italian Game", "w", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O"],
  ["Sicilian Defense, Najdorf", "w", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3"],
  ["King's Indian Defense", "b", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7"],
  ["Ruy Lopez, Closed", "b", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O"],
  ["Caro-Kann, Advance", "b", "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5"],
  ["Scandinavian Defense", "b", "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6"],
];
export const madeUpSpots = (plies: number = E.openMoves): OpeningSpot[] =>
  MADE_UP.flatMap(([name, you, san]) => ownSpots(Array.from({ length: 6 }, () => ({ you, moves: sanLineToUci(san.split(" ")) })), [], plies).slice(0, 1).map((s) => ({ ...s, name, made: true })));

/** One answer in an opening: in a line of the player's own or a popular one, on the side they play in it or the other, a known move or not. */
export interface OpeningAnswer {
  own: boolean;
  mine: boolean;
  known: boolean;
  /** No answer in time, or a move that tests nothing: neither counts. */
  out: boolean;
  plain: boolean;
}
export type OpeningGroup = keyof typeof E.openKnown;
export const groupOf = (a: Pick<OpeningAnswer, "own" | "mine">): OpeningGroup => (!a.own ? "popular" : a.mine ? "own" : "other");
/**
 * How many known of how many counted in each group, and the sum against somebody who never learned the lines (`never`: how often they'd play a
 * known move): the natural log of how much likelier these answers are from them than from a 2200 who did (3: 20 to 1; below 0: it speaks for
 * the player). Shown on the bench; it judges nobody.
 */
export function openingSum(answers: readonly OpeningAnswer[], never: number): { hits: Record<OpeningGroup, readonly [number, number]>; sum: number } {
  const hits: Record<OpeningGroup, [number, number]> = { own: [0, 0], other: [0, 0], popular: [0, 0] };
  for (const a of answers) {
    if (a.out || a.plain) continue;
    const h = hits[groupOf(a)];
    h[1]++;
    if (a.known) h[0]++;
  }
  const part = (g: OpeningGroup) => hits[g][0] * Math.log(never / E.openKnown[g]) + (hits[g][1] - hits[g][0]) * Math.log((1 - never) / (1 - E.openKnown[g]));
  return { hits, sum: part("own") + Math.min(E.softMost, part("other") + part("popular")) };
}
