/**
 * Santa, the holiday dungeon's boss (BOSS_ROSTER "santa"; Eric's brief, Dec 17: docs/briefs/holiday-dungeon.md): his rules.
 *
 * **His opening, the missing piece.** The battle starts from the starting position with one of his own pawns gone (any of
 * the eight, by the battle's seed). Before move 1 he pulls a knight or a bishop (even odds) out of his bag and throws it onto an empty
 * square picked at random, his missing pawn's square included (Eric: "Just make it randomly, it'll be funnier that way"). Many squares
 * lose him the piece at once, and that is the joke. The square only has to pass the guards every drop passes (tiger.ts `hoopsGuard`,
 * the engine's own limits: `landRefused`): the new piece never gives check, neither side is left with a mate in one, and the engine
 * plays the position. He adds no other limit: where a balloon never lands on a square you attack (`landCheck`), his piece may.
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
 * His ultimate, the Sleigh Ride, comes in its own change: until then his battles start with none (`noUlt`: the meter shows empty and
 * dimmed, and `ultimate` is never asked). His art and the intro's scene are the app's (characters/santa.ts,
 * dungeon/holiday/SantaMissing.tsx); the hats are drawn on the pieces by dungeon/holiday/SantaHats.tsx.
 */
import { BOSS_POWERS, type BossPowerSettings, type SantaHats } from "@chessroyale/core";
import { marksStop, takenSquare, type LayerMarks } from "../board-layer.ts";
import { BOSS_OPENING, newBoard } from "../boards.ts";
import { applyMove, attackedSquares, fenAtPly, legalMoves, pieceAt, sideToMove, withPiece, withoutPiece } from "../rules.ts";
import type { MoveScore } from "../uci.ts";
import { from, logit, other, powerRoll, to, type Battle, type BossRules, type Side } from "./base.ts";
import { hoopsGuard, landRefused } from "./tiger.ts";

/**
 * His missing piece in the intro (after his card, before "START!"), beat by beat in ms from its start (the app's MissingPiece draws
 * it; his `missingKnight` and `missingBishop` animations are cut to the same beats):
 *   askAt      he looks about and asks where his piece went.
 *   bagAt      he swings his bag round to his front.
 *   reachAt    his arm goes into the bag, and he rummages.
 *   pullAt     he pulls a knight or a bishop out and holds it up.
 *   throwAt    he throws it; it flies for `flyMs`.
 *   landAt     it lands on its square (the board shows it from then).
 *   verdictAt  he looks it over and says it will do.
 *   ms         the scene's whole length: the intro is that much longer for him (bossIntroTimeline).
 */
export const SANTA_MISSING = { askAt: 150, bagAt: 900, reachAt: 1300, pullAt: 2300, throwAt: 2900, flyMs: 520, landAt: 3420, verdictAt: 3600, ms: 4400 } as const;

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
 * knight or a bishop on the first empty square, in the seed's order, that passes the guards. Null: he has no pawn, or no square passes
 * (no starting position: the battle then starts as any other).
 */
export function missingPiece(fen: string, his: Side, seed: number): MissingPiece | null {
  const pawns = SQUARES.filter((sq) => {
    const p = pieceAt(fen, sq);
    return p?.type === "p" && p.color === his;
  });
  if (!pawns.length) return null;
  const pawn = pawns[Math.floor(powerRoll(seed, "missing", "pawn") * pawns.length)]!;
  const piece = powerRoll(seed, "missing", "piece") < 0.5 ? "n" : "b";
  const bare = withoutPiece(fen, pawn);
  if (landRefused(bare, piece, his)) return null;
  // (Every empty square, his pawn's own among them, in the seed's order.)
  const order = SQUARES.filter((sq) => !pieceAt(bare, sq))
    .map((sq) => [powerRoll(seed, "missing", "square", sq), sq] as const)
    .sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
  for (const [, square] of order) {
    const after = withPiece(bare, square, { color: his, type: piece });
    if (hoopsGuard(after, [])) return { pawn, piece, square, fen: after };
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

const boardOf = (b: Battle) => b.boards.get(b.state.boards[0]!)!;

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
  // (His ultimate, the Sleigh Ride, comes in its own change: his opening says `noUlt`, so this is never asked until then.)
  ultimate: () => false,
  // (Naughty and nice has no moment of its own each turn: the hats and their rule are his state from the opening on.)
  passive: () => {},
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
      // (No ultimate yet: the Sleigh Ride's own change takes this line out.)
      if (!made) return { santa: hatPick(board.fen, his, at.seed), noUlt: true };
      const { fen, ...missing } = made;
      b.boards.set(at.boardId, { ...board, fen, bases: [{ ply: 0, fen }] });
      return { missing, santa: hatPick(fen, his, at.seed), noUlt: true };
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
  view: (p) => ({ santa: p.santa ? { ...p.santa } : null }),
};
