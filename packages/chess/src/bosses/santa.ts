/**
 * Santa, the holiday dungeon's boss (BOSS_ROSTER "santa"; Eric's brief, Dec 17: docs/briefs/holiday-dungeon.md): his rules.
 *
 * **His opening, the missing piece.** The battle starts from the starting position with one of his own pawns gone (any of
 * the eight, by the battle's seed). Before move 1 he pulls a knight or a bishop (even odds) out of his bag and throws it onto the missing
 * pawn's own square (Eric, Dec 20, replacing his Dec 17 random square). The square has to pass the guards every drop passes (tiger.ts
 * `hoopsGuard`, the engine's own limits: `landRefused`): the new piece never gives check, neither side is left with a mate in one, and
 * the engine plays the position. Where a pawn's square fails them, the seed picks another of his pawns.
 *
 * **His passive, naughty and nice.** Two of his pawns wear hats from the start, picked by the battle's seed from the pawns he has left
 * (so never the missing one): his naughty pawn a black cap, his nice pawn a red hat (`santa`: each one's square now). While his naughty
 * pawn is on the board as a pawn, nothing of the crowd's takes his nice pawn, en passant included. It is one mark on the board layer
 * (`hatMarks`: the crowd's allowed moves, the judge's and the hints'), worked out from his state each time it is asked, and it lifts for
 * a turn it would leave the crowd no move, as every mark does. The screens say why for a refused capture (stopReason: "nice"). A hat
 * follows its pawn (`hatsAfter`) and goes with it: a hatted pawn taken is gone, and one that promotes loses its hat (a promoted nice
 * pawn can be taken; a promoted naughty pawn counts as gone, so the rule ends). His brain plays them (`hatSteer`: bossMoveFrom's
 * `hats`): he keeps his naughty pawn safe when his pick would leave it hanging, and otherwise pushes his nice pawn, each only within
 * BOSS_POWERS.santa's margins of his engine's best move, never into a mate.
 *
 * **His ultimate, the Ultimate Sleigh Ride** (Eric's brief, Dec 17; the reindeer and the reins are his, Dec 18). From the rage meter,
 * with its warning a turn ahead, at the start of his turn (after the crowd's move, before his own): his sleigh crosses the board, he
 * jumps on, two of his pawns and one other piece of his hop on (by the seed: never his king, and never his naughty or his nice pawn,
 * which would leave the hats' rule riding on where the sleigh drops them), and he drops them on empty squares in the crowd's half. Then he plays his
 * move as usual. The squares are the engine's pick among a seeded sample of rides (`rideCandidates`, the same list on every device):
 * the one whose gain for him is nearest BOSS_POWERS.santa's `rideTarget` inside `rideBand`; with none inside, the nearest below it,
 * down to a ride that costs him `rideWorst`; never past the cap, never with a forced mate either way (`pickRide`, `rideFrom`). Each
 * rider lands on a quiet square (`rideQuiet`): a square where it isn't simply taken, and from which it attacks nothing it would simply
 * take, so no rider gives check or wins material on landing. A pawn lands on his fifth rank, or at times his sixth (`ridePawnDeep`:
 * never a first or last rank, never a step from a promotion), a bishop keeps its square color, and nobody is set down where it stood.
 * Every candidate also passes the guards a made position passes (`rideHolds`): his own king isn't left in check, he gets no promotion
 * he didn't have, neither side has more material hanging than before, and the engine plays the position. The search throws out a
 * ride that leaves him no move or anyone a mate, and the ride played is checked for both once more (`rideSound`). The riders each
 * hopping one rank forward (`rideHop`) is the list's last candidate, looked at like the rest. The search looked and no ride is small
 * enough: nobody rides, and the sleigh crosses empty (`RIDE_STAY`). Nothing searched (no engine, no answer, an answer that isn't a
 * candidate): the hop, where it holds together, and otherwise nobody rides; the sleigh crosses either way. The ride isn't
 * a move: nothing is scored for it. A hat rides with its pawn. The match's part is the `sleigh` step (his sheet below).
 *
 * His art and the intro's scene are the app's (characters/santa.ts, dungeon/holiday/SantaMissing.tsx); the hats are drawn on the pieces
 * by dungeon/holiday/SantaHats.tsx, and the ride by dungeon/holiday/SantaSleigh.tsx.
 */
import { BOSS_POWERS, cpFromExpected, expectedFromCp, mulberry32, type BossPowerSettings, type BossState, type RideResult, type SantaHats } from "@chessroyale/core";
import { marksStop, takenSquare, type LayerMarks } from "../board-layer.ts";
import { BOSS_OPENING, newBoard } from "../boards.ts";
import { applyMove, attackedSquares, fenAtPly, legalMoves, matingMoves, pieceAt, sideToMove, withPiece, withoutPiece } from "../rules.ts";
import type { EngineLike } from "../runner.ts";
import { stockfishRefuses, type MoveScore } from "../uci.ts";
import { bossPowers, crowdHalf, eachOn, from, logit, meterFull, other, pickOf, powerRoll, testSwitch, to, unleashed, type Battle, type BossRules, type Side, type StepPick } from "./base.ts";
import { gridAttackers, gridHanging, gridKingAttacked, gridOf, isLight, placementOf, PIECE_VALUE, sideOf, type Grid } from "./grid.ts";
import { hoopsGuard, landRefused } from "./tiger.ts";

/**
 * His missing piece in the intro (after his card, before "START!"), beat by beat in ms from its start (the app's MissingPiece draws
 * it; his `missingKnight` and `missingBishop` animations are cut to the same beats):
 *   (from 0)   the missing pawn's square is empty and marked on the board, until the piece lands on it.
 *   askAt      he looks about and asks where his piece went. Nothing else happens until `bagAt` (Eric, Dec 20: "it should take like
 *              more of a second to be like, oh, where's my ... it looks like I'm missing a piece").
 *   bagAt      he swings his bag round to his front.
 *   reachAt    his arm goes into the bag, and he rummages.
 *   pullAt     he pulls a knight or a bishop out and holds it up.
 *   throwAt    he throws it; it flies for `flyMs`.
 *   landAt     it lands on its square (the board shows it from then).
 *   verdictAt  he looks it over and says it will do.
 *   ms         the scene's whole length: the intro is that much longer for him (bossIntroTimeline).
 */
export const SANTA_MISSING = { askAt: 150, bagAt: 2000, reachAt: 2400, pullAt: 3400, throwAt: 4000, flyMs: 520, landAt: 4520, verdictAt: 4700, ms: 5500 } as const;

/** What his opening did: the pawn of his that's gone, the piece he threw and its square, and the position after. */
export interface MissingPiece {
  pawn: string;
  piece: "n" | "b";
  square: string;
  fen: string;
}

const FILES = "abcdefgh";
const SQUARES: readonly string[] = [...FILES].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}`));

/**
 * His opening on `fen` (a starting position, either side to move), for the battle's `seed`, `his` side: one of his pawns gone, and a
 * knight or a bishop on that pawn's own square (Eric, Dec 20: "He's supposed to replace the pawn with it"). The pawn is the first of
 * his pawns, in the seed's order, whose square passes the guards with the piece on it. Null: he has no pawn, or no pawn's square
 * passes (no starting position: the battle then starts as any other).
 */
export function missingPiece(fen: string, his: Side, seed: number): MissingPiece | null {
  const piece = powerRoll(seed, "missing", "piece") < 0.5 ? "n" : "b";
  // (His pawns in the seed's order. The first is the pawn the seed picked before Dec 20, so a battle that kept its pawn keeps it.)
  const pawns = SQUARES.filter((sq) => {
    const p = pieceAt(fen, sq);
    return p?.type === "p" && p.color === his;
  });
  if (!pawns.length) return null;
  const first = Math.floor(powerRoll(seed, "missing", "pawn") * pawns.length);
  const order = [pawns[first]!, ...pawns.filter((_, i) => i !== first).map((sq) => [powerRoll(seed, "missing", "pawn", sq), sq] as const)
    .sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).map(([, sq]) => sq)];
  // (The count of his pieces is the same whichever pawn goes, so whether he can have the piece is asked once.)
  if (landRefused(withoutPiece(fen, order[0]!), piece, his)) return null;
  for (const pawn of order) {
    const bare = withoutPiece(fen, pawn);
    const after = withPiece(bare, pawn, { color: his, type: piece });
    if (hoopsGuard(after, [])) return { pawn, piece, square: pawn, fen: after };
  }
  return null;
}

// ---------------- Naughty and nice ----------------

/**
 * His two hatted pawns on `fen` (his opening's position), for the battle's `seed`: two of the pawns `his` side has, the naughty one
 * first, each as likely as any other. Fewer than two pawns: no hats at all (the rule needs both).
 */
export function hatPick(fen: string, his: Side, seed: number): SantaHats {
  const pawns = SQUARES.filter((sq) => {
    const p = pieceAt(fen, sq);
    return p?.type === "p" && p.color === his;
  })
    .map((sq) => [powerRoll(seed, "hats", sq), sq] as const)
    .sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
  return pawns.length < 2 ? { naughty: null, nice: null } : { naughty: pawns[0]![1], nice: pawns[1]![1] };
}

/**
 * The hats after `move` (`fen`: before it), either side's: a hatted pawn that moves takes its hat along, one that promotes loses it,
 * and one that is taken (en passant too) is gone.
 */
export function hatsAfter(fen: string, move: string, hats: SantaHats): SantaHats {
  const taken = takenSquare(fen, move);
  const next = (sq: string | null): string | null => {
    if (!sq || sq === taken) return null;
    if (sq !== from(move)) return sq;
    return move.length > 4 ? null : to(move);
  };
  const out = { naughty: next(hats.naughty), nice: next(hats.nice) };
  return out.naughty === hats.naughty && out.nice === hats.nice ? hats : out;
}

/**
 * His mark on the board layer (`hats`: the match's state or the screens' view): his nice pawn, which nothing of the crowd's takes
 * while his naughty pawn is on the board. Null: no rule now (either pawn gone).
 */
export function hatMarks(hats: SantaHats | null | undefined): LayerMarks | null {
  return hats?.naughty && hats.nice ? { pieces: [{ square: hats.nice, kind: "nice", shieldFrom: "all", binds: "crowd", by: "santa" }] } : null;
}

/** His naughty pawn stands safe on `fen` (whoever is to move): the crowd doesn't attack it, or a piece of his defends it. */
export function naughtySafe(fen: string, his: Side, naughty: string): boolean {
  return !attackedSquares(fen, other(his)).has(naughty) || attackedSquares(fen, his).has(naughty);
}

type HatSettings = Pick<BossPowerSettings, "santa" | "bouncePawnLogit">;

/**
 * His move steered by his hats (`fen`: him to move; `pick`: the move his brain chose; `top`: the engine's top moves, scored for him;
 * `hats`: both pawns on the board, else his pick stands). Of his best santa.lines allowed moves, never one walking into a mate:
 * - the guard: his pick would leave his naughty pawn hanging (taken by it, or attacked and not defended after it): the best move
 *   within guardMargin pawns of his best that leaves it safe;
 * - else the push: his pick isn't his nice pawn's: the best move of his nice pawn within pushMargin that leaves the naughty pawn
 *   as safe as his pick does.
 * Else his pick. Pawns as log-odds (bouncePawnLogit), as Chandy's steering counts them (steerPick).
 */
export function hatSteer(fen: string, pick: string, top: readonly MoveScore[], hats: SantaHats | null | undefined, allowed: readonly string[] | null = null, s: HatSettings = BOSS_POWERS): string {
  if (!hats?.naughty || !hats.nice || !top.length) return pick;
  const his = sideToMove(fen) as Side;
  const ok = new Set(allowed ?? legalMoves(fen));
  const lines = [...top]
    .filter((m) => ok.has(m.move) && !(m.mate !== undefined && m.mate < 0))
    .sort((a, b) => b.expected - a.expected || (a.move < b.move ? -1 : 1))
    .slice(0, Math.max(1, s.santa.lines));
  const best = lines[0];
  if (!best) return pick;
  const pawns = (m: MoveScore) => (logit(best.expected) - logit(m.expected)) / s.bouncePawnLogit;
  const safeAfter = (m: string): boolean => {
    try {
      const after = hatsAfter(fen, m, hats);
      return !!after.naughty && naughtySafe(applyMove(fen, m), his, after.naughty);
    } catch {
      return false;
    }
  };
  const pickSafe = safeAfter(pick);
  if (!pickSafe) {
    const guard = lines.find((m) => pawns(m) <= s.santa.guardMargin + 1e-9 && safeAfter(m.move));
    if (guard) return guard.move;
  }
  if (from(pick) === hats.nice) return pick;
  const push = lines.find((m) => from(m.move) === hats.nice && pawns(m) <= s.santa.pushMargin + 1e-9 && (!pickSafe || safeAfter(m.move)));
  return push?.move ?? pick;
}

// ---------------- The Ultimate Sleigh Ride ----------------

/**
 * His Ultimate Sleigh Ride, beat by beat in ms from its start (the app's SleighRide draws it, dungeon/holiday/SantaSleigh.tsx):
 *   inAt     the banner is over: the reindeer pull the empty sleigh in from the left, along his side of the board.
 *   stopAt   it has stopped in front of him.
 *   boardAt  he jumps into the seat (`boardMs`) and takes the reins.
 *   hopAt    each rider hops on in turn (`hopMs` each): its square is empty from its beat.
 *   offAt    the reindeer gallop off; the sleigh is past the right edge by `goneAt`.
 *   backAt   it comes back in from the left, a row lower, toward the crowd's half.
 *   glideAt  it is over the board and glides on slowly, never stopping, until `leaveAt`.
 *   dropAt   each rider drops off in turn as it glides (`dropMs` each): it stands on its new square from the end of its drop.
 *   leaveAt  the reindeer gallop off again; the sleigh is past the right edge by `outAt`.
 *   homeAt   he is back in his spot, and says his line.
 *   total    the whole moment (POWER_FX.sleigh): his move comes after it.
 * A ride with fewer riders keeps the same beats (the later ones go unused).
 */
export const SLEIGH_RIDE = {
  inAt: 1300,
  stopAt: 1950,
  boardAt: 2000,
  boardMs: 320,
  hopAt: [2400, 2650, 2900],
  hopMs: 320,
  offAt: 3300,
  goneAt: 3950,
  backAt: 4100,
  glideAt: 4500,
  dropAt: [4550, 4900, 5250],
  dropMs: 380,
  leaveAt: 5300,
  outAt: 6000,
  homeAt: 6100,
  total: 6700,
} as const;

/** His moments' lengths (boss-timing.ts POWER_FX). */
export const SANTA_FX = { sleigh: SLEIGH_RIDE.total, hats: 0 } as const;

/** One ride he could take: the position after it (him to move) and who rode where, in the order they hop on. */
export interface RideCandidate {
  fen: string;
  moves: RideResult["moves"];
}

type RideSettings = Pick<BossPowerSettings, "santa">;

const rideRnd = (seed: number, at: number, a: number) => mulberry32(Math.floor(powerRoll(seed, "sleigh", at, a) * 2 ** 32));

/**
 * The squares of his pawns that never ride: his naughty pawn and his nice one (the director's review, Dec 19: the engine scores
 * plain chess, so a shielded nice pawn set down deep in your half is an edge the search can't see). One square (his naughty pawn's,
 * as before the nice pawn stayed off) or a list; null, or a null in the list: none there.
 */
export type RideStay = string | readonly (string | null | undefined)[] | null;
const stayOf = (stay: RideStay): readonly (string | null | undefined)[] => (stay == null ? [] : typeof stay === "string" ? [stay] : stay);
/** His hats' two squares, as the ride's list of pawns that stay off. */
export const rideStay = (hats: { naughty?: string | null; nice?: string | null } | null | undefined): RideStay => [hats?.naughty, hats?.nice];

/** His pieces that may ride, on a grid, each list in the squares' order: his pawns (never his naughty or his nice pawn: `stay`) and his other pieces (never his king). */
interface RidePool {
  pawns: readonly string[];
  pieces: readonly string[];
}
function ridePool(g: Grid, his: Side, stay: RideStay): RidePool {
  const off = stayOf(stay);
  const mine = [...g].filter(([, c]) => sideOf(c) === his).map(([sq, c]) => [sq, c.toLowerCase()] as const).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return { pawns: mine.filter(([sq, t]) => t === "p" && !off.includes(sq)).map(([sq]) => sq), pieces: mine.filter(([, t]) => t !== "p" && t !== "k").map(([sq]) => sq) };
}

/** Who rides, in the order they hop on: ridePawns of his pawns, then ridePieces of his other pieces, each drawn from the pool by a seeded random source; fewer when he has fewer. */
function ridersOf(pool: RidePool, rnd: () => number, s: RideSettings): string[] {
  const drawn = (from: readonly string[], n: number): string[] => {
    const xs = [...from];
    const out: string[] = [];
    while (out.length < n && xs.length) out.push(xs.splice(Math.floor(rnd() * xs.length), 1)[0]!);
    return out;
  };
  return [...drawn(pool.pawns, Math.max(0, s.santa.ridePawns)), ...drawn(pool.pieces, Math.max(0, s.santa.ridePieces))];
}

/** The squares of each side's own half, worked out once (base.ts crowdHalf). */
const RIDE_HALF: Record<Side, readonly string[]> = { w: crowdHalf("w"), b: crowdHalf("b") };

/**
 * Where a rider (`type`, from `sq`) may be dropped on a grid: an empty square in the crowd's half; a pawn on his fifth or sixth rank
 * only (never a first or last rank, nor his seventh, a step from a promotion he didn't have); a bishop on its own square color.
 */
function rideLandings(sq: string, type: string, g: Grid, his: Side): string[] {
  return RIDE_HALF[other(his)].filter((t) => {
    if (g.has(t)) return false;
    const r = Number(t[1]);
    if (type === "p") return his === "w" ? r === 5 || r === 6 : r === 4 || r === 3;
    return type !== "b" || isLight(t) === isLight(sq);
  });
}

/**
 * The position after a ride (`g`: the grid after it), him still to move: his castling right gone with a rook that rode off its
 * corner, en passant cleared. Null: a king is attacked (a rider gives check, or his own king lost its cover).
 */
function rideFen(fen: string, g: Grid, his: Side, moves: RideCandidate["moves"]): string | null {
  if (gridKingAttacked(g, his) || gridKingAttacked(g, other(his))) return null;
  const parts = fen.split(" ");
  parts[0] = placementOf(g);
  const corners: Record<string, string> = his === "w" ? { a1: "Q", h1: "K" } : { a8: "q", h8: "k" };
  let castling = parts[2] ?? "-";
  for (const m of moves) if (m.piece === "r" && corners[m.from]) castling = castling.replace(corners[m.from]!, "");
  parts[2] = castling.replace(/-/g, "") || "-";
  parts[3] = "-";
  return parts.join(" ");
}

/** What a ride is held against: the material each side has hanging before it, and, when a pawn of his stands a step from his last rank, his promotions already there (null: no such pawn, so a ride can't add one). */
interface RideGuard {
  his: number;
  crowd: number;
  promos: ReadonlySet<string> | null;
}
function rideGuard(fen: string, g: Grid, his: Side): RideGuard {
  const seventh = his === "w" ? "7" : "2";
  const pawn = his === "w" ? "P" : "p";
  let promos: Set<string> | null = null;
  if ([...g].some(([sq, c]) => c === pawn && sq[1] === seventh)) {
    try {
      promos = new Set(legalMoves(fen).filter((m) => m.length === 5));
    } catch {
      promos = new Set();
    }
  }
  return { promos, his: gridHanging(g, his), crowd: gridHanging(g, other(his)) };
}

/**
 * A ride's position holds together: neither side has more material hanging than before it (his riders aren't simply taken, and they
 * don't land with a piece of the crowd's for the taking: either is far past a small edge), the engine plays the position
 * (stockfishRefuses), and no promotion he didn't have (the boss kit's invariant 5: a piece that rode off his last rank may have
 * stood in his own pawn's way; looked at only when he has a pawn there, as no rider lands near a last rank). That he has a move,
 * and no mate in one, are the search's to throw out (no top move; a forced mate) and rideSound's, once, on the ride that is played:
 * rules.ts legalMoves and matingMoves cost more than the rest of this together, so they aren't run on every candidate.
 */
function rideHolds(fen: string, g: Grid, his: Side, guard: RideGuard): boolean {
  if (gridHanging(g, his) > guard.his || gridHanging(g, other(his)) > guard.crowd) return false;
  if (stockfishRefuses(fen)) return false;
  if (!guard.promos) return true;
  try {
    return !legalMoves(fen).some((m) => m.length === 5 && !guard.promos!.has(m));
  } catch {
    return false;
  }
}

/** A ride's position can be played on: he has a move, and none of them mates on the spot. (The server's own pick checks it too: santa-ride.ts.) */
export function rideSound(fen: string): boolean {
  try {
    return legalMoves(fen).length > 0 && !matingMoves(fen).length;
  } catch {
    return false;
  }
}

/** The squares a piece (`c`) attacks from `sq` on a grid: a pawn's two diagonals, a knight's and a king's steps, a slider's lines up to and with the first piece in the way. */
function rideReach(g: Grid, sq: string, c: string): string[] {
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]);
  const at = (ff: number, rr: number) => (ff >= 0 && ff < 8 && rr >= 1 && rr <= 8 ? `${String.fromCharCode(97 + ff)}${rr}` : null);
  const type = c.toLowerCase();
  const out: string[] = [];
  const step = (df: number, dr: number) => {
    const t = at(f + df, r + dr);
    if (t) out.push(t);
  };
  if (type === "p") for (const df of [-1, 1]) step(df, sideOf(c) === "w" ? 1 : -1);
  else if (type === "n") for (const [df, dr] of RIDE_KNIGHT) step(df, dr);
  else
    for (const [df, dr] of RIDE_LINES) {
      if (type === "k") step(df, dr);
      else if (type === "q" || (type === "b") === (df !== 0 && dr !== 0))
        for (let k = 1; k < 8; k++) {
          const t = at(f + df * k, r + dr * k);
          if (!t) break;
          out.push(t);
          if (g.has(t)) break;
        }
    }
  return out;
}
const RIDE_KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]] as const;
const RIDE_LINES = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;

/**
 * A rider (`c`) may be dropped on `t` (the grid without it): it isn't simply taken there (attacked by something cheaper, or
 * attacked and unguarded), and it attacks nothing it would simply take (a dearer piece of the crowd's, the king with them: no rider
 * gives check; or an unguarded one). The same measure as rideHolds' hanging material, for this one piece, so a try rarely builds a
 * whole position only to throw it out.
 */
function rideQuiet(g: Grid, t: string, c: string, his: Side): boolean {
  const v = PIECE_VALUE[c.toLowerCase()]!;
  const crowd = other(his);
  const aimed: string[] = [];
  for (const sq of rideReach(g, t, c)) {
    const x = g.get(sq);
    if (!x || sideOf(x) === his) continue;
    if (PIECE_VALUE[x.toLowerCase()]! > v) return false;
    aimed.push(sq);
  }
  const takers = gridAttackers(g, t, crowd);
  if (takers.some((a) => PIECE_VALUE[g.get(a)!.toLowerCase()]! < v)) return false;
  if (takers.length && !gridAttackers(g, t, his).length) return false;
  return aimed.every((sq) => gridAttackers(g, sq, crowd).length > 0);
}

/**
 * Each rider's quiet landings (rideLandings, rideQuiet), looked up once per position, on the board with that rider alone lifted off:
 * a try draws from these lists, so it costs a few random draws (the whole position is still checked after, rideHolds, as the other
 * riders change it a little).
 */
function quietLandings(base: Grid, his: Side): (sq: string) => readonly string[] {
  const memo = new Map<string, readonly string[]>();
  return (sq) => {
    let quiet = memo.get(sq);
    if (!quiet) {
      const c = base.get(sq)!;
      const g: Grid = new Map(base);
      g.delete(sq);
      // (Never its own square: a rider who boards is set down somewhere else.)
      quiet = rideLandings(sq, c.toLowerCase(), g, his).filter((t) => t !== sq && rideQuiet(g, t, c, his));
      memo.set(sq, quiet);
    }
    return quiet;
  };
}

/**
 * One random try at a ride (a seeded random source): every rider on the sleigh first, then each dropped in turn on one of its quiet
 * squares (`quiet`: quietLandings) still empty. A pawn lands on his fifth rank, or, with santa.ridePawnDeep's chance, on his sixth
 * (measured, Dec 18: a pawn on his sixth is a crushing edge four times in five), and on the other rank when the one it wanted has
 * no square for it. Null: someone has nowhere to land, or a king is attacked.
 */
function rideTry(fen: string, base: Grid, pool: RidePool, quiet: (sq: string) => readonly string[], his: Side, rnd: () => number, s: RideSettings): (RideCandidate & { grid: Grid }) | null {
  const g: Grid = new Map(base);
  const riders = ridersOf(pool, rnd, s).map((sq) => ({ sq, c: g.get(sq)! }));
  if (!riders.length) return null;
  for (const r of riders) g.delete(r.sq);
  const sixth = his === "w" ? "6" : "3";
  const moves: RideCandidate["moves"] = [];
  for (const r of riders) {
    const type = r.c.toLowerCase();
    let options = quiet(r.sq).filter((t) => !g.has(t));
    if (type === "p") {
      const deep = rnd() < s.santa.ridePawnDeep;
      const wanted = options.filter((t) => (t[1] === sixth) === deep);
      if (wanted.length) options = wanted;
    }
    if (!options.length) return null;
    const t = options[Math.floor(rnd() * options.length)]!;
    g.set(t, r.c);
    moves.push({ from: r.sq, to: t, piece: type });
  }
  const after = rideFen(fen, g, his, moves);
  return after ? { fen: after, moves, grid: g } : null;
}

/**
 * The Sleigh Ride's candidates, from the seed: up to santa.rideCandidates positions with him to move (`fen`: him to move; `at`: the
 * crowd's moves so far; `stay`: his naughty and nice pawns' squares, which never ride), each a ride that holds together (rideTry,
 * rideHolds), from at most eight tries for each one wanted; then the hop (rideHop), when it isn't one of them already, so the search
 * looks at it like any other. Pure: the server, the host and solo work out the same list.
 */
export function rideCandidates(fen: string, his: Side, seed: number, at: number, stay: RideStay = null, s: RideSettings = BOSS_POWERS): RideCandidate[] {
  const out: RideCandidate[] = [];
  const seen = new Set<string>();
  const base = gridOf(fen);
  const pool = ridePool(base, his, stay);
  const guard = rideGuard(fen, base, his);
  const quiet = quietLandings(base, his);
  const want = Math.max(0, s.santa.rideCandidates);
  for (let a = 0; out.length < want && a < want * 8; a++) {
    const c = rideTry(fen, base, pool, quiet, his, rideRnd(seed, at, a), s);
    if (!c) continue;
    const key = c.fen.split(" ")[0]!;
    if (seen.has(key)) continue;
    seen.add(key);
    if (rideHolds(c.fen, c.grid, his, guard)) out.push({ fen: c.fen, moves: c.moves });
  }
  const hop = rideHop(fen, his, seed, at, stay, s);
  if (hop && !seen.has(hop.fen.split(" ")[0]!)) out.push(hop);
  return out;
}

/**
 * The ride when nothing was searched (no engine, no answer): the first try's riders each hop one rank forward, in turn, where the
 * square is empty and the position still holds together with it (rideHolds, rideSound; a pawn never onto his seventh rank or past
 * it; a bishop stays, as a step forward changes its square color). Null: nobody can. Measured with the real engine (Dec 18), a hop
 * can still be a big edge, so it is also the last of the candidates the search looks at, and it is played unsearched only when
 * there was no search at all.
 */
export function rideHop(fen: string, his: Side, seed: number, at: number, stay: RideStay = null, s: RideSettings = BOSS_POWERS): RideCandidate | null {
  const g = gridOf(fen);
  const guard = rideGuard(fen, g, his);
  const moves: RideCandidate["moves"] = [];
  let now = fen;
  for (const sq of ridersOf(ridePool(g, his, stay), rideRnd(seed, at, 0), s)) {
    const c = g.get(sq)!;
    const type = c.toLowerCase();
    const r = Number(sq[1]) + (his === "w" ? 1 : -1);
    const t = `${sq[0]}${r}`;
    if (type === "b" || r < 1 || r > 8 || g.has(t)) continue;
    if (type === "p" && (his === "w" ? r > 6 : r < 3)) continue;
    const next: Grid = new Map(g);
    next.delete(sq);
    next.set(t, c);
    const hop = { from: sq, to: t, piece: type };
    const after = rideFen(fen, next, his, [...moves, hop]);
    if (!after || !rideHolds(after, next, his, guard) || !rideSound(after)) continue;
    g.delete(sq);
    g.set(t, c);
    moves.push(hop);
    now = after;
  }
  return moves.length ? { fen: now, moves } : null;
}

/** A candidate as the engine scored it: his expected score in it (him to move), and whether its line has a forced mate. */
export interface RideScore {
  fen: string;
  his: number;
  mate?: boolean;
}

/** How much better a position is for him, in centipawns (his expected score `before`, then `after`; cpFromExpected). */
export const rideGain = (before: number, after: number): number => cpFromExpected(after) - cpFromExpected(before);

/**
 * The Sleigh Ride's pick (Eric: "a small edge over where he was, never a crushing one"), from his expected score before it
 * (`before`, him to move) and each candidate's: the gain (rideGain) nearest santa.rideTarget inside santa.rideBand; none inside, the
 * nearest below it, down to a ride that costs him santa.rideWorst (a ride that changes little still beats none); never past the cap
 * (his edge after it at most santa.rideCap, or, when he was already ahead, his edge before plus the band's low end), never a line
 * with a forced mate either way. Null: no ride is small enough.
 */
export function pickRide(before: number, scored: readonly RideScore[], s: RideSettings = BOSS_POWERS): { fen: string; gain: number } | null {
  const [lo, hi] = s.santa.rideBand;
  const cap = Math.max(s.santa.rideCap, cpFromExpected(before) + lo);
  const ok = scored
    .filter((c) => !c.mate)
    .map((c) => ({ fen: c.fen, gain: rideGain(before, c.his), edge: cpFromExpected(c.his) }))
    .filter((c) => c.gain >= -s.santa.rideWorst - 1e-9 && c.gain <= hi + 1e-9 && c.edge <= cap + 1e-9);
  const inBand = ok.filter((c) => c.gain >= lo - 1e-9);
  const pool = inBand.length ? inBand : ok;
  const d = (c: { gain: number }) => Math.abs(c.gain - s.santa.rideTarget);
  const pick = [...pool].sort((a, b) => d(a) - d(b) || (a.fen < b.fen ? -1 : 1))[0];
  return pick ? { fen: pick.fen, gain: Math.round(pick.gain) } : null;
}

/** The answer that says the search looked and no ride was small enough: nobody rides (an empty answer says nothing was searched: rideHop). */
export const RIDE_STAY = "stay";

/** What a search came to: the ride it picked and its gain for him, or, with `fen` null, that it looked and no ride was small enough. */
export interface RidePick {
  fen: string | null;
  gain: number | null;
}

/** `work`, or `late` once `ms` have passed (a real timer: the work goes on unheard, and nothing waits for it). */
function within<T>(work: Promise<T>, ms: number, late: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([work, new Promise<T>((done) => (timer = setTimeout(() => done(late), Math.max(0, ms))))]).finally(() => clearTimeout(timer));
}

/**
 * His Sleigh Ride from this device's engines: the candidates (positions with him to move) scored by the path his moves use (each
 * position's top move), shared out over the engines. A glance at every candidate (santa.rideScreenNodes), the position before
 * first; then a proper look (santa.rideNodes) at the position before and the santa.rideConfirm nearest the target; then pickRide on
 * those. **The whole search has one deadline, santa.rideTimeMs from its start** (its own clock, `now`; the director's review, Dec
 * 19: the proper look had none), so the ride never stalls the match: a candidate not yet glanced at by then is dropped, a position
 * not yet looked at properly is left, and a look still running at the deadline is not waited for. With any of the proper look
 * missing, the pick is made from the glance. A forced mate in the position before, either way: no ride (the match is decided, and
 * a ride could only undo that). Null: nothing was searched (no engine, no candidates, or no score for the position before).
 */
export async function rideFrom(engines: readonly EngineLike[], fen: string, candidates: readonly string[], s: RideSettings = BOSS_POWERS, now: () => number = () => Date.now()): Promise<RidePick | null> {
  if (!candidates.length || !engines.length) return null;
  const none: RidePick = { fen: null, gain: null };
  const end = now() + s.santa.rideTimeMs;
  const top = async (e: EngineLike, f: string, nodes: number) => (await (e.topMovesAt ? e.topMovesAt(f, 1, nodes) : e.topMoves(f, 1)))[0];
  const scoreOf = (c: string, m: MoveScore): RideScore => ({ fen: c, his: m.expected, ...(m.mate !== undefined ? { mate: true } : {}) });
  const glance = await eachOn(engines, [fen, ...candidates], async (e, f) => (f !== fen && now() >= end ? undefined : top(e, f, s.santa.rideScreenNodes)));
  const b0 = glance[0];
  if (!b0) return null;
  if (b0.mate !== undefined) return none;
  const seen = candidates.flatMap((c, i) => {
    const m = glance[i + 1];
    return m ? [scoreOf(c, m)] : [];
  });
  const fromGlance = () => pickRide(b0.expected, seen, s) ?? none;
  if (now() >= end) return fromGlance();
  const d = (c: RideScore) => Math.abs(rideGain(b0.expected, c.his) - s.santa.rideTarget);
  const near = seen
    .filter((c) => !c.mate)
    .sort((a, b) => d(a) - d(b) || (a.fen < b.fen ? -1 : 1))
    .slice(0, Math.max(1, s.santa.rideConfirm))
    .map((c) => c.fen);
  if (!near.length) return none;
  // (The proper look, inside what's left of the time: nothing new is started past the deadline, and nothing running is waited for.)
  const look = await within(
    eachOn(engines, [fen, ...near], async (e, f) => (now() >= end ? undefined : top(e, f, s.santa.rideNodes))),
    end - now(),
    null,
  );
  const before = look?.[0];
  if (!look || !before || near.some((_, i) => !look[i + 1])) return fromGlance();
  if (before.mate !== undefined) return none;
  return (
    pickRide(
      before.expected,
      near.map((c, i) => scoreOf(c, look[i + 1]!)),
      s,
    ) ?? none
  );
}

/** The Sleigh Ride is due on a boss's state: his, not yet played this turn, from the warning or the test trigger. */
export function rideDue(boss: BossState | null | undefined): boolean {
  const p = boss?.powers;
  return !!boss && !!p && !boss.result && bossPowers(boss)?.ultimate === "sleighride" && p.ultAt === undefined && (!!p.ultNext || (p.warnAt !== undefined && p.warnAt <= boss.crowdMoves));
}

const boardOf = (b: Battle) => b.boards.get(b.state.boards[0]!)!;

/** The Sleigh Ride's candidates, worked out once per position (the pick is checked against the same list). */
function rideList(b: Battle): RideCandidate[] {
  const boss = b.state.boss!;
  const fen = boardOf(b).fen;
  const hats = boss.powers!.santa;
  const key = `${fen}|${boss.crowdMoves}|${boss.powers!.seed}|${hats?.naughty ?? ""}|${hats?.nice ?? ""}`;
  const memo = b.memo.get("ride") as { key: string; list: RideCandidate[] } | undefined;
  if (memo?.key === key) return memo.list;
  const list = rideCandidates(fen, other(boss.crowdSide), boss.powers!.seed, boss.crowdMoves, rideStay(hats));
  b.memo.set("ride", { key, list });
  return list;
}

/** His part in the match runner (his sheet's sleigh step: the runner's nextStep, playStep and applyStep hand it over). */
export const santaBattle = {
  /** The Sleigh Ride is due: the start of his turn (the crowd has moved), from the warning or the test trigger. */
  rideDue(b: Battle): boolean {
    return rideDue(b.state.boss) && b.bossToMove() && !b.finalGameOver();
  },

  /** The ride's candidate positions (him to move), from the seed and the position now: the same list on the server, the host and in solo. */
  rideCandidates(b: Battle): string[] {
    return rideList(b).map((c) => c.fen);
  },

  /** The ride, from this device's engines (rideFrom: the candidates scored, the pick within the band). */
  async playRide(b: Battle, engines: readonly EngineLike[]): Promise<RideResult> {
    const pick = await rideFrom(engines, boardOf(b).fen, santaBattle.rideCandidates(b));
    return santaBattle.applyRide(b, pick ? (pick.fen ?? RIDE_STAY) : null, pick?.gain ?? null);
  },

  /**
   * The ride lands (from the host's engine online): his riders where the picked candidate has them. RIDE_STAY (the search looked
   * and no ride was small enough): nobody rides. Anything else (no answer: no engine searched; or something that isn't one of the
   * candidates, or one he couldn't play on from: rideSound): each rider a rank forward where that holds together (rideHop), else
   * nobody rides. The sleigh crosses either way (its event `empty` when nobody rode). The board gets a base (the position changes between moves), a hat rides with its
   * pawn, and the meter is spent (it fills again from the next turn). It isn't a move: nothing is scored, fair play never sees it,
   * and he plays his move after it.
   */
  applyRide(b: Battle, pick: string | null, gain: number | null = null): RideResult {
    const boss = b.state.boss!;
    const { ultNext: _trigger, ...p } = boss.powers!;
    const id = b.state.boards[0]!;
    const board = b.boards.get(id)!;
    const his = other(boss.crowdSide);
    const stay = pick === RIDE_STAY;
    const picked = (!stay && pick && rideList(b).find((c) => c.fen === pick && rideSound(c.fen))) || null;
    const rode = stay ? null : (picked ?? rideHop(board.fen, his, p.seed, boss.crowdMoves, rideStay(p.santa)));
    const known = picked ? gain : null;
    const result: RideResult = { at: boss.crowdMoves, before: board.fen, moves: rode?.moves ?? [], gain: known };
    let santa = p.santa;
    if (rode) {
      const ply = board.history.length;
      // (The side to move's expected score: his, better by the gain when it's known.)
      const expected = known === null ? board.expected : expectedFromCp(cpFromExpected(board.expected) + known);
      b.boards.set(id, { ...board, fen: rode.fen, expected, bases: [...(board.bases ?? []).filter((x) => x.ply !== ply), { ply, fen: rode.fen }] });
      if (santa) {
        const ridden = (sq: string | null) => rode.moves.find((m) => m.from === sq)?.to ?? sq;
        santa = { naughty: ridden(santa.naughty), nice: ridden(santa.nice) };
      }
    }
    b.state = { ...b.state, boss: { ...boss, powers: unleashed({ ...p, ...(santa !== undefined ? { santa } : {}), ultAt: boss.crowdMoves, ride: result, events: [...p.events, { kind: "sleigh", turn: p.turn, ...(result.moves.length ? {} : { empty: true as const }) }] }) } };
    return result;
  },
};

/** The hats in his state, his alone (null: none). */
const hatsOf = (b: Battle): SantaHats | null => {
  const boss = b.state.boss;
  return boss?.id === "santa" ? (boss.powers?.santa ?? null) : null;
};
const setHats = (b: Battle, santa: SantaHats) => {
  const boss = b.state.boss!;
  b.state = { ...b.state, boss: { ...boss, powers: { ...boss.powers!, santa } } };
};
/** The hats follow the board's newest move (`move`: it; the position before it from the board's own record). */
const followNewest = (b: Battle, move: string | null) => {
  const hats = hatsOf(b);
  if (!move || !hats || (!hats.naughty && !hats.nice)) return;
  const board = boardOf(b);
  if (!board.history.length) return;
  const next = hatsAfter(fenAtPly(board.history, board.history.length - 1, board.bases), move, hats);
  if (next !== hats) setHats(b, next);
};

/** Which of his powers stops `move` now (the screens' words): a capture of his nice pawn while his naughty pawn is on the board. */
export function santaStop(hats: SantaHats | null | undefined, fen: string, move: string): "nice" | null {
  return marksStop(hatMarks(hats), fen, move) ? "nice" : null;
}

export const SANTA: BossRules = {
  id: "santa",
  // (His Sleigh Ride, at the start of his turn: the host's engines pick among the candidates, or find none small enough, and nobody
  // rides; no answer, the riders hop a rank.)
  steps: [
    {
      kind: "sleigh",
      when: "hisTurn",
      due: (b) => santaBattle.rideDue(b),
      ask: (b): StepPick => ({ candidates: santaBattle.rideCandidates(b) }),
      answer: async (engines, fen, ask: StepPick) => {
        const pick = await rideFrom(engines, fen, ask.candidates);
        return pick ? (pick.fen ?? RIDE_STAY) : "";
      },
      play: (b, engines) => santaBattle.playRide(b, engines),
      apply: (b, answer) => santaBattle.applyRide(b, pickOf(answer)),
      moment: () => "sleigh",
      ultimate: true,
      // (The board changes outside a move: the runner tells every boss on the floor, and the kit's checks look at the position after.)
      edits: true,
    },
  ],
  ultimateOnHisTurn: true,
  // The Sleigh Ride: the meter full as a turn begins, its warning ("RAGE!") that turn; it comes at the start of his turn, after the
  // crowd's move (rideDue). The test switch: warned as the second turn begins. The trigger (`ultNext`, kept): at the start of his
  // next turn, without the warning.
  ultimate(next, t) {
    if (next.warnAt === undefined && !t.ultNext && (meterFull(next, t) || testSwitch(t, next))) {
      next.warnAt = t.turn;
      t.events.push({ kind: "warn", turn: t.turn });
    }
    return false;
  },
  // (Naughty and nice has no moment of its own each turn: the hats and their rule are his state from the opening on.)
  passive: () => {},
  // (Its one event, `hats`, as the first turn begins, once the opening gave him two: a record that the passive is on, which shows nothing
  // new and takes no time (SANTA_FX), since the hats are on from his intro's first frame. Dec 21: boss-smoke's PASSIVE_EVENTS reads it.)
  everyTurn(next, t) {
    if (t.turn === 1 && next.santa?.naughty && next.santa.nice) t.events.push({ kind: "hats", turn: t.turn });
  },
  layer: (boss) => hatMarks(boss.powers?.santa),
  stopReason: (boss, fen, m) => santaStop(boss.powers?.santa, fen, m),
  // (A turn the rule takes a capture away from the crowd doesn't count for fair play. With no position given: as if it did.)
  powerTurn: (boss, fen) => {
    const marks = hatMarks(boss.powers?.santa);
    if (!marks) return false;
    return fen ? legalMoves(fen).some((m) => marksStop(marks, fen, m, boss.crowdSide)) : true;
  },
  opening: {
    fromStart: true,
    setUp(b, at) {
      const board = newBoard(at.boardId, BOSS_OPENING, 0, at.generation);
      const his = other(at.crowdSide);
      const made = missingPiece(board.fen, his, at.seed);
      if (!made) return { santa: hatPick(board.fen, his, at.seed) };
      const { fen, ...missing } = made;
      b.boards.set(at.boardId, { ...board, fen, bases: [{ ply: 0, fen }] });
      return { missing, santa: hatPick(fen, his, at.seed) };
    },
  },
  afterCrowdMove(b, move) {
    followNewest(b, move);
  },
  afterBossMove(b, move) {
    followNewest(b, move);
  },
  // (Several bosses, which his dungeon never has: another boss's move, and a board another power changed.)
  followMove(b, move, fenBefore) {
    const hats = hatsOf(b);
    if (!hats) return;
    const next = hatsAfter(fenBefore, move, hats);
    if (next !== hats) setHats(b, next);
  },
  followBoard(b) {
    const hats = hatsOf(b);
    if (!hats) return;
    const fen = boardOf(b).fen;
    const his = other(b.state.boss!.crowdSide);
    const still = (sq: string | null) => {
      const p = sq ? pieceAt(fen, sq) : null;
      return p?.type === "p" && p.color === his ? sq : null;
    };
    const next = { naughty: still(hats.naughty), nice: still(hats.nice) };
    if (next.naughty !== hats.naughty || next.nice !== hats.nice) setHats(b, next);
  },
  view: (p) => ({ santa: p.santa ? { ...p.santa } : null, ride: p.ride ?? null }),
};
