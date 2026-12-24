/**
 * The Stranger (BOSS_ROSTER "stranger"; Eric, Nov 27; docs/decisions/2026-11-27-stranger-rules.md). He plays from the game so far,
 * like most bosses. His art is the characters lane's (claude/stranger-art); his rules are here.
 *
 * His passive, the Frostfire strike (Eric: "he puts both of the tips of his swords like together, and he does like a dual fire and ice
 * move, like where it hits a square, freezes your piece, and then that ... tile also becomes like in 2 turns, it burns whatever's on
 * it"; timing, his answer: "Freeze 1 turn, then flee"):
 * - As crowd turn BOSS_POWERS.stranger.strikeFrom begins (it comes with his move: after it, never instead of it), then every
 *   strikeEvery crowd turns, on the crowd's most valuable piece that isn't the king (`chooseStrike`: ties the most central, then the
 *   seed's pick, so solo and online agree). Only a piece whose freeze leaves the crowd a move and whose burning would be legal now.
 *   None fits: it waits a turn. One strike at a time.
 * - Frozen for freezeTurns crowd turns (that turn: it can't move, nor castle with it: held on the board layer, as Ginger's freeze);
 *   then thawed for fleeTurns turns, the crowd's chance to move it off; then, as the last of those moves lands (the start of his
 *   turn, afterCrowdMove), the tile burns the crowd's piece on it: the one left there or one moved onto it. His own piece there is
 *   spared, as a king is (Eric, Nov 29: "No, his pieces should not burn"; the storm's fire marks the same), and so is a loss that leaves
 *   a position no game can have (`frostfireOutcome`: a king opened to attack, his king checked by the gap, a promotion handed to him,
 *   no move left for him). A base on the board.
 * - The judge counts what the burn takes on the flee turn: the crowd's piece left there as gone (its value at burnPawnLogit log-odds
 *   a pawn, the fire's way), his piece there as nothing; and it always scores the moves that save the piece. The frozen turn and
 *   the flee turn don't count for fair play (powerTurn), and the God King's Last Stand sits out on them.
 *
 * His ultimate (Eric, Nov 27): the Storm of Two Worlds, `strangerult`: three of your turns of ice and fire, below (`stormPick`,
 * `stormCheck`); its numbers in settings.ts.
 */
import { BATTLE_TOWER, BOSS_POWERS, floorPower, floorUltimates, mulberry32, type BalloonShape, type BladeResult, type BossPowerSettings, type BossPowerState, type BossState, type CycloneState, type PowerEvent, type StormKind, type StrangerState, type StrangerUlt, type WellResult } from "@chessroyale/core";
import { BOSS_OPENING, boardEnd, newBoard, type BoardState } from "../boards.ts";
import { heldIn, heldNow, movePaths } from "../board-layer.ts";
import { PIECE_VALUE, gridAttackers, gridHanging, gridKingAttacked, gridOf, isLight, placementOf, sideOf, type Grid } from "./grid.ts";
import { applyMove, deadDraw, fenAtPly, keptEnPassant, kingAttacked, legalMoves, pieceAt, positionOver, sideToMove, withoutPiece, type Base } from "../rules.ts";
import type { EngineLike } from "../runner-tools.ts";
import { stockfishRefuses, type MoveScore } from "../uci.ts";
import { VALUE, calmNow, eachOn, from, heldBy, logit, materialOf, meterFull, other, pickOf, powerRoll, ragePoints, testSwitch, to, topEach, turnOf, ultCapped, unleashed, type Battle, type BossRules, type JudgedEvaluation, type Side, type StepPick } from "./base.ts";
import { capturedSquare } from "./chandy.ts";

type StrangerSettings = BossPowerSettings["stranger"];

/**
 * His storm's opening scene (Eric, Nov 27: "he jumps onto the center of the board, takes both of his swords out, and slams them both into
 * the chessboard ... then he pulls them out ... and then when he jumps back, we can, like, restore the board"; "10 to 12 seconds"), ms
 * from his leap (the moment's own clock, after its banner's lead): off his place at `upAt`, down in the board's middle at `landAt` (the
 * pieces there nudged aside from `nudgeAt`, drawn only); his swords out by `drawnAt`; the fire sword driven in at `fireAt`, the ice
 * sword at `iceAt`, the board cracking round each and pulsing its color; the storm gathering round the board from `fireAt`; his grip on
 * both hilts at `gripAt` (his red and blue aura, the charge building), the full swirl at `fullAt`; the swords out at `pullAt`; off the
 * board at `leapAt`, home at `homeAt`; the pieces his swords threw fly back to their squares over `healAt` to `healAt + healMs`, from
 * his leap away (Eric, Nov 28: "reset when he jumps away"); the end, `ms`.
 * Its banner is up before all of it (boss-timing.ts POWER_BANNERS: the whole banner is the moment's lead), so nothing he does on the
 * board is behind it (Eric, Nov 27: "look at the banner and look at every frame"); `leapAt` is his swords home again (the whole of
 * `stormPull`, 840 ms after `pullAt`), so his leap back never cuts the sheathing short.
 */
export const STORM_SCENE = { upAt: 90, landAt: 480, nudgeAt: 400, nudgeMs: 240, drawnAt: 1240, fireAt: 1650, iceAt: 2450, gripAt: 4750, fullAt: 7350, pullAt: 7850, leapAt: 8690, homeAt: 9170, healAt: 8780, healMs: 700, ms: 10000 } as const;

/**
 * Gravity Well's scene (Eric, Dec 10: "he takes a tiny little glowing purple orb, and he lobs it ... into the center of the board ...
 * it forces its way inside of the board, and then it shoots a rippling effect ... these purple things are shooting out from different
 * directions, and then it starts forming this bubble ... he holds his hands outward ... brings them each in a little ... the pieces
 * start shifting in tempo ... the final squeeze ... it starts dissipating from the base of the board ... up until it reaches just the
 * tip"), ms from its start (the moment's own clock, after its banner's lead; he stays where he stands throughout): the orb leaves his
 * hand at `tossAt` and reaches the board's center at `sinkAt`, forcing its way in for `sinkMs`; a ripple out from there at each of
 * `ripples` (one, another, then a few building); the beams shoot up out of the board from `beamsAt` and the dome is whole over the
 * board at `domeAt`; his hands out wide at `handsAt`; he pushes them in at each of `pulses`, the dome's color pulsing and the pulled
 * pieces budging toward their new squares each time; the final squeeze at `squeezeAt`, the pieces on their new squares `landMs` later
 * (the board shows the position before the well until the first pulse, the scene draws the pulled pieces from then, and the board as
 * it is takes them back as they land); the dome fades from the board up to its tip from `fadeAt` for `fadeMs`; the end, `ms`. The
 * dome's drawing is played back from its sheet (components/Stranger.tsx WELL_ART): `domeAt - beamsAt` is its opening's length and
 * `fadeAt - domeAt` a whole number of its loops (a unit test keeps both). The server and solo wait `ms`, the clock too.
 */
export const WELL_SCENE = { tossAt: 450, sinkAt: 1050, sinkMs: 500, ripples: [1500, 2000, 2400, 2650, 2850], beamsAt: 3000, domeAt: 4167, handsAt: 4250, pulses: [4900, 5650, 6400], squeezeAt: 7150, landMs: 400, fadeAt: 8167, fadeMs: 833, ms: 9300 } as const;

/**
 * The Cyclone's scene (Eric, Dec 13: "he jumps behind the piece, starts spinning on the square where the piece was, turns into a green
 * lightning twister ... the pieces materialize from the twister and get put into the new spots ... debris while he's spinning ... the
 * game pauses for a second"), ms from its start (the moment's own clock, after its banner's lead): he leaps from his place at `leapAt`
 * and lands behind the piece at `landAt`; he spins from `spinAt` and is a whole green lightning twister on its square from `twisterAt`
 * (the piece taken into it: the board shows the position before it until then, the scene draws the piece from there); the three pieces
 * fly out of it at `splitAt`, each on its square `flyMs` later (the board as it is takes them back as they land); the twister winds down
 * from `windAt` and he leaps home from `backAt`, there at `homeAt`; the end, `ms`. The server and solo wait `ms`, the clock too. Its
 * twister plays from its sheet (components/Stranger.tsx CYCLONE_ART): from `spinAt`, its rise and then whole loops until `windAt` (an app
 * test keeps it), so its wind-down follows a loop's last frame; `landAt` is his hop's landing (STRANGER_HOP), `homeAt` his hop home's.
 */
export const CYCLONE_SCENE = { leapAt: 0, landAt: 480, spinAt: 700, twisterAt: 1250, splitAt: 2450, flyMs: 520, windAt: 3367, backAt: 3917, homeAt: 4397, ms: 4700 } as const;

/**
 * Soul Blade's scene (Eric, Dec 13: "he goes up to it and stabs it with his sword and it gets absorbed into his sword, and then his sword
 * is radiating with extra power, and then he jumps over to one of your rooks and does a multi-hit combo on it and kills it"; the brief's
 * second telling: one blade in, lifted, the other blade in, torn in two, each half absorbed into its blade), ms from its start (the
 * moment's own clock, after its banner's lead): he hops from his place to his own piece (STRANGER_HOP: down at `landAt`) and draws from
 * `drawAt`; his first blade goes into it at `stabAt`; he lifts it off its square into the air before him from `liftAt` for `liftMs` (the
 * board shows it on its square until then: soulBoard); his other blade goes in at `stab2At`; he pulls the two apart at `tearAt`, the
 * piece torn in two over `tearMs`, a half on each blade; each half dissolves into light along its blade from `absorbAt` for `absorbMs`;
 * both blades blaze from `chargeAt`; he leaps across the board from `leapAt` and lands by your rook at `leapAt + leapMs` (his combo from
 * 110 ms after, as he rises); its quick hits land at each of `hits`, its heavy two-blade strike at `heavyAt`, the rook shattering then (gone from the board from then);
 * he sheathes from `sheatheAt`, hops home from `backAt`, there at `homeAt`; the end, `ms`. The server and solo wait `ms`, the clock too.
 * His animations play to these beats (the app's characters/stranger.ts; an app test keeps them together).
 */
export const SOUL_SCENE = { landAt: 480, drawAt: 680, stabAt: 1380, liftAt: 1640, liftMs: 420, stab2At: 2340, tearAt: 2900, tearMs: 260, absorbAt: 3300, absorbMs: 950, chargeAt: 4300, leapAt: 5000, leapMs: 600, hits: [5850, 6110, 6370], heavyAt: 6800, sheatheAt: 7240, backAt: 7760, homeAt: 8240, ms: 8600 } as const;

/**
 * How long each of his moments holds the screen (ms; POWER_FX in boss-timing.ts): the strike (his banner, the swords' tips together,
 * the bolt onto the piece and its ice) as the crowd's turn after his move begins; the burn at the start of his turn. His art plays
 * within them (the characters lane's).
 */
export const STRANGER_FX = { frostfire: 2300, frostfireBurn: 1500, finisher: 4600, storm: STORM_SCENE.ms, stormIce: 1400, stormFire: 1400, stormBurn: 1500, gravity: WELL_SCENE.ms, soulblade: SOUL_SCENE.ms, cyclone: CYCLONE_SCENE.ms, cyclonePoof: 1900, cycloneGone: 1300 } as const;

/**
 * His finishers (Eric, Nov 27: "a flame strike ... or a literal strike with a sword ... one of them could be he cuts the piece in half
 * ... some ice or some fire, or cuts the piece, or ... a combination"): which one an event's `pick` plays (`pick` modulo their count).
 */
export const FINISHERS = ["flame", "ice", "cut", "frostfire"] as const;
export type Finisher = (typeof FINISHERS)[number];
/**
 * The test switch `?power=finisher` (and `finisher-<kind>`, that finisher every time; test links only): the battle starts where your
 * bishop can take his knight at once (by your side: your move first), and every move of his takes a piece of yours that isn't a pawn
 * when one can (the most valuable), so the e2e sees his block and then his finisher. Not a position the game reaches; nothing else changes.
 */
export const FINISHER_TEST = {
  w: "rnbqkb1r/pppp1ppp/5n2/4p1B1/3PP3/8/PPP2PPP/RN1QKBNR w KQkq - 0 4",
  b: "rn1qkbnr/ppp2ppp/8/3pp3/4P1b1/5N2/PPPP1PPP/RNBQKB1R b KQkq - 0 4",
} as const;
/**
 * His block before his finisher (ms): when the crowd's move that began his turn took a piece of his that isn't a pawn, his block plays where
 * he stands (the app's hurt beat: draw, the blow, sheathe) as his thinking begins, and he thinks at least this long (strangerTurnMs, in the
 * thinking minimum as Grex's burn is), so his finisher starts as his block ends, never after a wait. At least the block's animation (a unit
 * test in the app).
 */
export const FINISHER_BLOCK_MS = 1800;

/**
 * The material he lost (pawn 1 ... queen 9) since before the crowd's last move: a piece of his taken by it (his pieces never burn). 0
 * when the board has just gone back past it (Folio's Revision: a base that goes back, `from`), as bossBeat reads it.
 */
export function hisLoss(board: { fen: string; history: readonly string[]; bases?: readonly Base[] | null }, crowd: Side): number {
  const ply = board.history.length;
  if (!ply || board.bases?.some((x) => x.ply === ply && x.from !== undefined)) return 0;
  const his = other(crowd);
  const before = fenAtPly(board.history, ply - 1, board.bases);
  // (What the crowd's move took, never what a power took after it at that ply: his Soul Blade's own piece, Dec 14.)
  let after = board.fen;
  if (board.bases?.some((x) => x.ply === ply))
    try {
      after = applyMove(before, board.history[ply - 1]!);
    } catch {
      after = board.fen;
    }
  return materialOf(before, his) - materialOf(after, his);
}

/**
 * How long his thinking lasts at least for his block (ms; the server's thinkMinAt and solo's bossTurn add it, as each boss's turn moments):
 * FINISHER_BLOCK_MS when a piece of his that isn't a pawn was just lost (hisLoss 3 or more); a burn as the crowd's move landed (his
 * Frostfire's tile, a storm's fire turn), at least its moment (STRANGER_FX); else 0.
 */
export const strangerTurnMs = (boss: { id?: string; crowdSide: Side; board: { fen: string; history: readonly string[]; bases?: readonly Base[] | null }; powers?: { events?: readonly { kind: string }[] } | null } | null | undefined): number =>
  boss?.id !== "stranger"
    ? 0
    : Math.max(
        // (A fake of his Cyclone taken isn't a loss of his: its poof plays instead of his block.)
        hisLoss(boss.board, boss.crowdSide) >= 3 && !boss.powers?.events?.some((e) => e.kind === "cyclonePoof") ? FINISHER_BLOCK_MS : 0,
        boss.powers?.events?.some((e) => e.kind === "stormBurn") ? STRANGER_FX.stormBurn : 0,
        boss.powers?.events?.some((e) => e.kind === "frostfireBurn") ? STRANGER_FX.frostfireBurn : 0,
        boss.powers?.events?.some((e) => e.kind === "cyclonePoof") ? STRANGER_FX.cyclonePoof : 0,
        boss.powers?.events?.some((e) => e.kind === "cycloneGone") ? STRANGER_FX.cycloneGone : 0,
      );

const finisherTest = (test: string): { on: boolean; kind: number } => ({ on: test === "finisher" || test.startsWith("finisher-"), kind: test.startsWith("finisher-") ? FINISHERS.indexOf(test.slice(9) as Finisher) : -1 });
export const finisherOf = (pick: number | undefined): Finisher => FINISHERS[(((pick ?? 0) % FINISHERS.length) + FINISHERS.length) % FINISHERS.length]!;

const FILES = "abcdefgh";
/** How far a square is from the board's middle (0.5 on the four center squares, 3.5 in a corner): the strike's tie-break. */
const offCenter = (sq: string) => Math.max(Math.abs(FILES.indexOf(sq[0]!) - 3.5), Math.abs(Number(sq[1]) - 1 - 3.5));

/** The square one rank toward `side`'s own back rank from `square`, or null off the board. */
const towardHome = (square: string, side: Side): string | null => {
  const r = Number(square[1]) + (side === "w" ? -1 : 1);
  return r >= 1 && r <= 8 ? `${square[0]}${r}` : null;
};

/**
 * Burning the crowd's piece on `square` would be legal now (`fen`, the crowd to move): not the last shield of its king against one
 * of his pieces, and not on the square his pawn would promote on next (your back rank, his pawn right behind it). Birdie's
 * smashLegalNow's rule, for the pick: a strike on a piece the burn would spare anyway is a strike wasted.
 */
export function burnLegalNow(fen: string, square: string, crowd: Side): boolean {
  const piece = pieceAt(fen, square);
  if (!piece || piece.color !== crowd || piece.type === "k") return false;
  if (kingAttacked(withoutPiece(fen, square), crowd)) return false;
  const back = crowd === "w" ? "1" : "8";
  if (square[1] === back) {
    const behind = towardHome(square, other(crowd));
    const p = behind ? pieceAt(fen, behind) : null;
    if (p && p.type === "p" && p.color === other(crowd)) return false;
  }
  return true;
}

/**
 * The piece his Frostfire strikes as crowd turn `turn` begins (`fen`, the crowd to move; `moves`, the crowd's allowed moves this turn,
 * every legal move without): the crowd's most valuable piece but the king (P1 N3 B3 R5 Q9), then the most central, then the seed's
 * pick (powerRoll), the same on every device. Only one whose freeze leaves the crowd a move (heldIn) and whose burning would be legal
 * now (burnLegalNow). Null: none fits.
 */
export function chooseStrike(fen: string, crowd: Side, seed: number, turn: number, moves?: readonly string[]): { square: string; piece: string } | null {
  const legal = moves ?? legalMoves(fen);
  const options: { square: string; piece: string; score: number; mid: number; roll: number }[] = [];
  for (const f of FILES)
    for (let r = 1; r <= 8; r++) {
      const square = `${f}${r}`;
      const piece = pieceAt(fen, square);
      if (!piece || piece.color !== crowd || piece.type === "k") continue;
      if (!legal.some((m) => !heldIn(fen, m, [square])) || !burnLegalNow(fen, square, crowd)) continue;
      options.push({ square, piece: piece.type, score: VALUE[piece.type] ?? 0, mid: offCenter(square), roll: powerRoll(seed, "frostfire", turn, square) });
    }
  options.sort((a, b) => b.score - a.score || a.mid - b.mid || a.roll - b.roll || (a.square < b.square ? -1 : 1));
  const pick = options[0];
  return pick ? { square: pick.square, piece: pick.piece } : null;
}

/** What the burn does to its tile after the crowd's move (`fen`, him to move). */
export interface FrostfireOutcome {
  /** The position after it (the same when it spares the piece). */
  fen: string;
  /** The piece it reached: its kind and whose. */
  piece: string;
  side: Side;
  /** Not burnt: a king, a piece of his, or a loss that would leave a position no game can have. */
  spared?: true;
}

/**
 * The burn on `square` after the crowd's move (`fen`, him to move): null when nothing stands there. A king is spared (kings never
 * burn), and so is a piece of his, the side to move (Eric, Nov 29: "No, his pieces should not burn"). The crowd's piece is taken off
 * the board (the en passant square as the engine keeps it), unless that would leave a position no game can have: the crowd's king
 * attacked (the side not to move in check), his king checked by the gap, a promotion handed to him he didn't have, or no move left
 * for him; then `spared`. Never called once the game is over on the board.
 */
export function frostfireOutcome(fen: string, square: string): FrostfireOutcome | null {
  const piece = pieceAt(fen, square);
  if (!piece) return null;
  const side = piece.color as Side;
  const mover = sideToMove(fen);
  if (piece.type === "k" || side === mover) return { fen, piece: piece.type, side, spared: true };
  let after: string;
  try {
    after = keptEnPassant(withoutPiece(fen, square));
  } catch {
    return { fen, piece: piece.type, side, spared: true };
  }
  const moves = legalMoves(after);
  const promos = (ms: readonly string[]) => new Set(ms.filter((m) => m.length === 5).map((m) => m.slice(0, 4)));
  const now = promos(moves);
  const before = now.size ? promos(legalMoves(fen)) : now;
  const handed = [...now].some((m) => !before.has(m));
  const bad = !moves.length || handed || kingAttacked(after, other(mover)) || (!kingAttacked(fen, mover) && kingAttacked(after, mover)) || !!stockfishRefuses(after);
  return bad ? { fen, piece: piece.type, side, spared: true } : { fen: after, piece: piece.type, side };
}

/** One square's burn in a burn of several (burnAll): the piece it burnt (`piece`, `side`), or `spared`; neither: nothing there. */
export interface BurnResult {
  square: string;
  piece?: string;
  side?: Side;
  spared?: true;
}

/**
 * The burn of several squares at once after the crowd's move (`fen`, him to move): the storm's fire marks (and the Frostfire's tile, one
 * square). Each square in turn, by name, on the position the ones before it left: frostfireOutcome's rules for each (a king, a piece of
 * his, or a loss no game can have, spared). Returns the position after them all and each square's outcome.
 */
export function burnAll(fen: string, squares: readonly string[]): { fen: string; burnt: BurnResult[] } {
  let now = fen;
  const burnt: BurnResult[] = [];
  for (const square of [...new Set(squares)].sort()) {
    const out = frostfireOutcome(now, square);
    if (!out) {
      burnt.push({ square });
      continue;
    }
    if (!out.spared) now = out.fen;
    burnt.push({ square, piece: out.piece, side: out.side, ...(out.spared ? { spared: true as const } : {}) });
  }
  return { fen: now, burnt };
}

const squaresOf = (squares: string | readonly string[] | null | undefined): readonly string[] => (!squares ? [] : typeof squares === "string" ? [squares] : squares);

// ---------------- The judge ----------------

const lossMemo = new Map<string, number>();

/**
 * What a crowd move (`fen`, the crowd to move) leaves to the burn on `squares` (the Frostfire's tile, or the storm's fire marks): the value
 * of the crowd's pieces it would burn (pawn 1 ... queen 9); 0 when nothing of the crowd's burns (his pieces never do), it's spared, or the
 * game is over after the move.
 */
export function burnLoss(fen: string, move: string, squares: string | readonly string[], crowd: Side): number {
  const list = squaresOf(squares);
  if (!list.length) return 0;
  const key = `${fen}|${list.join(",")}|${move}`;
  const hit = lossMemo.get(key);
  if (hit !== undefined) return hit;
  let loss = 0;
  try {
    const after = applyMove(fen, move);
    if (!positionOver(after)) for (const b of burnAll(after, list).burnt) if (b.piece && !b.spared && b.side === crowd) loss += VALUE[b.piece] ?? 0;
  } catch {
    loss = 0;
  }
  lossMemo.set(key, loss);
  if (lossMemo.size > 2000) lossMemo.delete(lossMemo.keys().next().value!);
  return loss;
}

/** A move's expected score with what the burn takes off the crowd (burnPawnLogit log-odds a pawn of value; his pieces never burn). */
export function burnExpected(expected: number, lost: number, s: Pick<StrangerSettings, "burnPawnLogit"> = BOSS_POWERS.stranger): number {
  if (!lost) return expected;
  return 1 / (1 + Math.exp(-(logit(expected) - lost * s.burnPawnLogit)));
}

/** Top moves as the burn's judge ranks them (bots, hints): expected after the burn, best first; a tie to the move that loses less. */
export function burnRanked(top: readonly MoveScore[], fen: string, squares: string | readonly string[] | null | undefined, crowd: Side): MoveScore[] {
  const square = squaresOf(squares);
  if (!square.length) return [...top];
  return top
    .map((m) => ({ m, loss: burnLoss(fen, m.move, square, crowd) }))
    .map(({ m, loss }) => ({ m: { ...m, expected: burnExpected(m.expected, loss) }, loss }))
    .sort((a, b) => b.m.expected - a.m.expected || a.loss - b.loss || (a.m.move < b.m.move ? -1 : 1))
    .map(({ m }) => m);
}

/** A board's evaluation as the burn's judge sees it (the flee turn's tile): every move's expected after the burn, the best the best of those. */
export function burnJudged<E extends JudgedEvaluation>(evaluation: E, fen: string, squares: string | readonly string[] | null | undefined, crowd: Side): E {
  const square = squaresOf(squares);
  if (!square.length) return evaluation;
  const loss = (m: string) => burnLoss(fen, m, square, crowd);
  const expectedAfter = Object.fromEntries(Object.entries(evaluation.expectedAfter).map(([m, e]) => [m, burnExpected(e, loss(m))]));
  let bestMove = evaluation.bestMove;
  let bestExpected = expectedAfter[bestMove] ?? burnExpected(evaluation.bestExpected, loss(bestMove));
  let bestLoss = loss(bestMove);
  for (const [m, e] of Object.entries(expectedAfter).sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (e < bestExpected || (e === bestExpected && loss(m) >= bestLoss)) continue;
    [bestMove, bestExpected, bestLoss] = [m, e, loss(m)];
  }
  return { ...evaluation, bestMove, bestExpected, expectedAfter };
}

/** The moves that move the crowd's pieces off the tiles that burn after this move (the flee turn's, a fire turn's): the judge scores them all. */
export function burnEscapes(fen: string, squares: string | readonly string[] | null | undefined, crowd: Side): string[] {
  const mine = squaresOf(squares).filter((sq) => pieceAt(fen, sq)?.color === crowd);
  return mine.length ? legalMoves(fen).filter((m) => mine.includes(from(m))) : [];
}

// ---------------- His ultimate: the Storm of Two Worlds ----------------

/** The other kind of storm turn. */
export const otherKind = (k: StormKind): StormKind => (k === "fire" ? "ice" : "fire");
/** The kind his storm's turn `turn` is: its first kind on its 1st and 3rd turns, the other on its 2nd. */
export const stormKindOn = (storm: { at: number; first: StormKind }, turn: number): StormKind => ((turn - storm.at) % 2 === 0 ? storm.first : otherKind(storm.first));
/** The kind a storm begins with (Eric: "sometimes he starts with fire, sometimes he starts with ice"): from the seed and how many he has had. */
export const stormFirst = (seed: number, ults: number): StormKind => (powerRoll(seed, "storm-first", ults) < 0.5 ? "fire" : "ice");
/** His storm runs on crowd turn `turn`. */
export const stormOn = (st: Pick<StrangerState, "storm"> | null | undefined, turn: number, s: Pick<StrangerSettings, "stormTurns"> = BOSS_POWERS.stranger): boolean =>
  !!st?.storm && turn >= st.storm.at && turn < st.storm.at + Math.max(1, Math.round(s.stormTurns));

/** What the engine needs to pick a storm turn after his move (the boss request's `storm`): the turn's kind and the order ties break in. */
export interface StormAsk {
  kind: StormKind;
  order: number;
}
/** A storm turn's pick: the free pieces (ice: the king is free too) or the marked squares (fire); `mild`, the fairness check's milder one. */
export interface StormAnswer {
  squares: string[];
  mild?: true;
}

const FILE_SQ = [..."abcdefgh"].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}`));
const kingOf = (fen: string, side: Side): string | null => FILE_SQ.find((sq) => pieceAt(fen, sq)?.type === "k" && pieceAt(fen, sq)?.color === side) ?? null;
/** The crowd's pieces but its king (by square, a1 first). */
const crowdPieces = (fen: string, crowd: Side): string[] => FILE_SQ.filter((sq) => pieceAt(fen, sq)?.color === crowd && pieceAt(fen, sq)?.type !== "k");
/** The squares a move lands its pieces on (castling: the king's and the rook's). */
const landings = (fen: string, move: string): string[] => movePaths(move, fen).map((p) => p.to);
/** A seeded shuffle (the ask's `order`, then the try). */
const seeded = <T>(items: readonly T[], order: number, k: number): T[] => {
  const rng = mulberry32((order + Math.imul(k + 1, 0x9e3779b1)) >>> 0);
  return items
    .map((x) => ({ x, r: rng() }))
    .sort((a, b) => a.r - b.r)
    .map(({ x }) => x);
};

/** The engine's top moves, best first (the highest expected; ties by move), only legal ones. */
const ranked = (top: readonly MoveScore[], legal: readonly string[]): MoveScore[] =>
  top.filter((m) => legal.includes(m.move)).sort((a, b) => b.expected - a.expected || (a.move < b.move ? -1 : 1));

/**
 * The fairness promise (the director's reading of Eric's "you always have a good move, but you only have 1 or 2"): with the storm's pick,
 * the crowd's best move loses at most `fairPawns` against its best without the storm, and its next best at most `decentPawns` (or, where
 * the position itself has only one good move, no more than its own second best plus `fairPawns`). `top`: the engine's top moves without
 * the storm, best first (every legal move of the position when there are fewer than its lines); `under`: a move's expected score with the
 * storm, null when the storm takes it away (frozen). Only the moves the engine scored count, so a pick is never passed on a move it
 * didn't see. Pawns of log-odds at burnPawnLogit, the burn's own. `legal`: how many legal moves the position has.
 */
export function stormFair(top: readonly MoveScore[], under: (m: MoveScore) => number | null, legal: number, s: Pick<StrangerSettings, "fairPawns" | "decentPawns" | "burnPawnLogit"> = BOSS_POWERS.stranger): { fair: boolean; best: number; next: number | null } {
  const e0 = top[0]?.expected;
  if (e0 === undefined) return { fair: false, best: Infinity, next: null };
  const pawns = (e: number) => (logit(e0) - logit(e)) / s.burnPawnLogit;
  const open = top
    .map(under)
    .filter((v): v is number => v !== null)
    .sort((a, b) => b - a);
  const best = open.length ? pawns(open[0]!) : Infinity;
  const next = open.length > 1 ? pawns(open[1]!) : null;
  if (best > s.fairPawns + 1e-9) return { fair: false, best, next };
  if (legal < 2) return { fair: true, best, next };
  const bar = Math.max(s.decentPawns, top[1] ? pawns(top[1].expected) + s.fairPawns : s.decentPawns);
  return { fair: next !== null && next <= bar + 1e-9, best, next };
}

/**
 * The ice turn's pick (Eric: "every turn it toggles between scattering spots on the board where anything that's left there will freeze or
 * burn"; the director's design): the crowd's pieces left free, all its others frozen for the turn but the king (never frozen). `iceFree`
 * of them: the piece of the engine's best move that isn't the king's (so it's always there to play), and the others from the seed, kept
 * when the fairness check passes; up to `stormTries` picks, then the milder one: the pieces of the crowd's top three moves (and from the
 * seed, up to `iceFree`). `fen`: the crowd to move; `top`: the engine's top moves there.
 */
export function icePick(fen: string, top: readonly MoveScore[], order: number, s: StrangerSettings = BOSS_POWERS.stranger): StormAnswer {
  const crowd = sideToMove(fen);
  const legal = legalMoves(fen);
  const best = ranked(top, legal);
  const king = kingOf(fen, crowd);
  const pieces = crowdPieces(fen, crowd);
  const movers = pieces.filter((sq) => legal.some((m) => from(m) === sq));
  const lead = best.find((m) => from(m.move) !== king);
  const a = lead ? from(lead.move) : null;
  const want = Math.max(1, Math.round(s.iceFree));
  const fair = (free: readonly string[]) => {
    const frozen = pieces.filter((sq) => !free.includes(sq));
    const open = new Set(legal.filter((m) => !heldIn(fen, m, frozen)));
    return open.size > 0 && stormFair(best, (m) => (open.has(m.move) ? m.expected : null), legal.length, s).fair;
  };
  const rest = movers.filter((sq) => sq !== a);
  const base = a ? [a] : [];
  if (rest.length <= want - base.length) return { squares: [...base, ...rest] };
  for (let k = 0; k < Math.max(1, Math.round(s.stormTries)); k++) {
    const free = [...base, ...seeded(rest, order, k).slice(0, want - base.length)];
    if (fair(free)) return { squares: free };
  }
  const tops = [...new Set(best.slice(0, 3).map((m) => from(m.move)))].filter((sq) => sq !== king && pieces.includes(sq));
  const mild = [...tops, ...seeded(rest, order, 0).filter((sq) => !tops.includes(sq))].slice(0, Math.max(want, tops.length));
  return { squares: mild, mild: true };
}

/**
 * The fire turn's pick: `fireMarks` squares (3 or 4, from the seed) marked to burn the crowd's pieces on them after its move (his never
 * burn). Never on his pieces or the crowd's king; at most one of the crowd's pieces, the one the engine's best move moves (it has to find
 * that move, or a decent one, to save it), the rest on empty squares the crowd's moves could land on (never where its best move lands). Kept when
 * the fairness check passes (each move's score less what the burn takes, the judge's way: burnExpected); up to `stormTries` picks, with
 * and without that piece by turns; then the milder one: one mark fewer, all on empty squares where none of its top three moves land.
 */
export function firePick(fen: string, top: readonly MoveScore[], order: number, s: StrangerSettings = BOSS_POWERS.stranger): StormAnswer {
  const crowd = sideToMove(fen);
  const legal = legalMoves(fen);
  const best = ranked(top, legal);
  const sizes = s.fireMarks.length ? s.fireMarks : [3];
  const n = Math.max(1, Math.round(sizes[Math.floor(mulberry32(order >>> 0)() * sizes.length)]!));
  const empty = FILE_SQ.filter((sq) => !pieceAt(fen, sq));
  const first = best[0];
  const bestLands = first ? landings(fen, first.move) : [];
  const piece = first && pieceAt(fen, from(first.move))?.type !== "k" && burnLegalNow(fen, from(first.move), crowd) ? from(first.move) : null;
  const bite = [...new Set(legal.flatMap((m) => landings(fen, m)))].filter((sq) => !pieceAt(fen, sq) && !bestLands.includes(sq)).sort();
  const fair = (marks: readonly string[]) =>
    stormFair(best, (m) => burnExpected(m.expected, burnLoss(fen, m.move, marks, crowd), s), legal.length, s).fair;
  for (let k = 0; k < Math.max(1, Math.round(s.stormTries)); k++) {
    const withPiece = !!piece && k % 2 === 0;
    const need = n - (withPiece ? 1 : 0);
    const pool = [...seeded(bite, order, k), ...seeded(empty.filter((sq) => !bite.includes(sq) && !bestLands.includes(sq)), order, k)];
    const marks = [...(withPiece ? [piece!] : []), ...pool.slice(0, need)].sort();
    if (marks.length && fair(marks)) return { squares: marks };
  }
  const safe = best.slice(0, 3).flatMap((m) => landings(fen, m.move));
  const calm = empty.filter((sq) => !safe.includes(sq));
  return { squares: seeded(calm, order, 99).slice(0, Math.max(1, n - 1)).sort(), mild: true };
}

/**
 * A storm turn's pick after his move, on this device's engines (the host's online, solo's and the sims' own): one search of the crowd's
 * top `stormLines` moves at `stormNodes` on the position after his move (`fen`, the crowd to move), then the turn's pick (icePick,
 * firePick). Null: no engine answer or no move for the crowd (the turn is calm).
 */
export async function stormPick(engines: readonly EngineLike[], fen: string, ask: StormAsk, s: StrangerSettings = BOSS_POWERS.stranger): Promise<StormAnswer | null> {
  const engine = engines[0];
  if (!engine || !legalMoves(fen).length) return null;
  let top: readonly MoveScore[];
  try {
    top = await (engine.topMovesAt ? engine.topMovesAt(fen, s.stormLines, s.stormNodes) : engine.topMoves(fen, s.stormLines));
  } catch {
    return null;
  }
  if (!ranked(top, legalMoves(fen)).length) return null;
  return ask.kind === "ice" ? icePick(fen, top, ask.order, s) : firePick(fen, top, ask.order, s);
}

/** The pick as the host sends it (the boss move's `storm`): its squares by spaces, a mild one led by "!" ("" none). */
export const stormCode = (a: StormAnswer | null): string => (a ? `${a.mild ? "!" : ""}${a.squares.join(" ")}` : "");
/** The host's answer (stormPick's, as stormCode writes it). */
export async function stormAnswer(engines: readonly EngineLike[], fen: string, ask: StormAsk): Promise<string> {
  return stormCode(await stormPick(engines, fen, ask).catch(() => null));
}

/**
 * The server's check of the host's pick (online) or this device's (solo), on the position after his move (`fen`, the crowd to move), by
 * the rules alone: ice, 1 to `iceFree` + 1 of the crowd's pieces but its king, freeing at least one legal move, the frozen pieces all the
 * others; fire, 1 to the most `fireMarks` squares, none his piece or a king, at most one of the crowd's pieces worth more than a pawn (the
 * rest on pawns or empty). Null: not a pick (the turn is calm).
 */
export function stormCheck(fen: string, kind: StormKind, code: string | null | undefined, s: StrangerSettings = BOSS_POWERS.stranger): { squares: string[]; free?: string[]; mild?: true } | null {
  if (typeof code !== "string" || !code.trim()) return null;
  const mild = code.startsWith("!");
  const list = code.replace(/^!/, "").trim().split(/\s+/);
  if (list.some((sq) => !FILE_SQ.includes(sq)) || new Set(list).size !== list.length) return null;
  const crowd = sideToMove(fen);
  const legal = legalMoves(fen);
  if (!legal.length) return null;
  const more = mild ? { mild: true as const } : {};
  if (kind === "ice") {
    const pieces = crowdPieces(fen, crowd);
    if (list.length > Math.round(s.iceFree) + 1 || list.some((sq) => !pieces.includes(sq))) return null;
    const frozen = pieces.filter((sq) => !list.includes(sq));
    if (!legal.some((m) => !heldIn(fen, m, frozen))) return null;
    return { squares: frozen, free: [...list].sort(), ...more };
  }
  if (list.length > Math.max(...s.fireMarks, 1)) return null;
  const on = list.map((sq) => pieceAt(fen, sq));
  if (on.some((p) => p && (p.color !== crowd || p.type === "k"))) return null;
  if (on.filter((p) => p && p.type !== "p").length > 1) return null;
  return { squares: [...list].sort(), ...more };
}

/** His ultimates' own caps a battle (BOSS_POWERS.stranger), for a battle that brings one of them alone. */
type UltCaps = Pick<StrangerSettings, "stormMax" | "wellMax" | "bladeMax">;

/**
 * His ultimate in play this battle (Dec 14): with a Battle Tower floor's list (`ultOrder`), the one under way (`ultAt` set: the last to
 * come), else the next to come (the one at `ults`; the last, once all have come); else `ult` alone (a test switch, a floor of that one
 * alone), or his storm. The warning, the rage label and every step of his read it, so the next in the list waits for the one before.
 */
export function ultInPlay(p: Pick<BossPowerState, "stranger" | "ults" | "ultAt"> | null | undefined): StrangerUlt {
  const order = p?.stranger?.ultOrder;
  if (!order?.length) return p?.stranger?.ult ?? "storm";
  const i = (p!.ults ?? 0) - (p!.ultAt !== undefined ? 1 : 0);
  return order[Math.max(0, Math.min(order.length - 1, i))]!;
}

/**
 * Another ultimate may still come this battle: a floor's list not all come yet (`ultOrder`, each once), else his one's own cap; never
 * past the battle's (`ultMax`, ultCapped: a list's count, lowered when Soul Blade is skipped, bladeSkip).
 */
export function ultsLeft(p: Pick<BossPowerState, "stranger" | "ults" | "ultAt" | "ultMax"> | null | undefined, s: UltCaps = BOSS_POWERS.stranger): boolean {
  if (ultCapped(p)) return false;
  const ults = p?.ults ?? 0;
  const order = p?.stranger?.ultOrder;
  if (order?.length) return ults < order.length;
  const kind = ultInPlay(p);
  return ults < Math.round(kind === "gravity" ? s.wellMax : kind === "soulblade" ? s.bladeMax : s.stormMax);
}

/**
 * Which ultimates a battle brings, as it starts (Dec 14): a test switch's (`?power=storm`, `gravity`, `soulblade`) alone at its own cap;
 * else his Battle Tower floor's (BATTLE_TOWER.bossFloorUltimates, core floorUltimates): one alone at its own cap, or two or more each once
 * in order (`ultOrder`, with `ultMax` their count, so the dispatcher's cap holds after the last); else, a battle on the device off the
 * tower (Eric, Dec 17; `won`, Settings.strangerUlts), the ones your climbs have won (BATTLE_TOWER.soloUltimates' first `won`), each once
 * in an order drawn from the battle's `seed` (one: alone, once; none: `noUlt`, the meter empty and dimmed all battle); else his storm.
 * One alone carries its own cap as `ultMax` too (the storm's stormMax), since his rules' cap a battle (ultimateMax) is a list's longest.
 * What his state starts with.
 */
export function ultSetUp(floor: number | null | undefined, test: string | undefined, won?: number, seed = 0, s: UltCaps = BOSS_POWERS.stranger): { ult?: "gravity" | "soulblade"; ultOrder?: StrangerUlt[]; ultMax?: number; noUlt?: true } {
  const known = (x: string | undefined): x is StrangerUlt => x === "storm" || x === "gravity" || x === "soulblade";
  const cap = (u: StrangerUlt) => Math.round(u === "gravity" ? s.wellMax : u === "soulblade" ? s.bladeMax : s.stormMax);
  const alone = (u: StrangerUlt, max = cap(u)) => ({ ...(u === "storm" ? {} : { ult: u }), ultMax: max });
  if (known(test)) return alone(test);
  const list = (floorUltimates(floor, "stranger") ?? []).filter(known);
  if (list.length > 1) return { ultOrder: [...list], ultMax: list.length };
  if (list[0]) return alone(list[0]);
  if (won === undefined || floor) return alone("storm");
  const mine = (BATTLE_TOWER.soloUltimates.stranger ?? []).filter(known).slice(0, Math.max(0, Math.round(won)));
  if (!mine.length) return { noUlt: true };
  if (mine.length === 1) return alone(mine[0]!, 1);
  // (A shuffle from the battle's seed, so solo and a restored battle agree: each place drawn from what's left.)
  const order: StrangerUlt[] = [];
  const left = [...mine];
  while (left.length) order.push(left.splice(Math.floor(powerRoll(seed, "ult-order", order.length) * left.length), 1)[0]!);
  return { ultOrder: order, ultMax: order.length };
}

/**
 * The storm's ask with his move now (the boss request's `storm`; solo's own), or null: the crowd's next turn (`turnOf`) is one of his
 * storm's: its 2nd or 3rd turn under way, or its first, due (the warning given a turn before, or the admins' trigger taken). Never while
 * the Frostfire's strike is under way (the storm waits for its burn), once the battle is decided, or after his last (stormMax, ultCapped).
 */
export function stormWanted(boss: BossState, s: StrangerSettings = BOSS_POWERS.stranger): StormAsk | null {
  const p = boss.powers;
  if (boss.id !== "stranger" || !p || boss.result || ownUlt(p)) return null;
  const st = strangerOf(p);
  const turn = turnOf(boss);
  const order = (ults: number) => Math.floor(powerRoll(p.seed, "storm", ults, turn) * 2 ** 32);
  if (st.storm && stormOn(st, turn, s)) return turn > st.storm.at ? { kind: stormKindOn(st.storm, turn), order: order(p.ults ?? 0) } : null;
  const ults = p.ults ?? 0;
  if (p.ultAt !== undefined || ultCapped(p) || !ultsLeft(p, s) || st.strike) return null;
  const due = !!p.ultNext || (p.warnAt !== undefined && turn > p.warnAt);
  return due ? { kind: stormFirst(p.seed, ults), order: order(ults) } : null;
}

/** The pick for crowd turn `turn`, if his move made one for it. */
const pickFor = (st: StrangerState, turn: number) => (st.pick && st.pick.turn === turn ? st.pick : null);

/** The squares the storm freezes on crowd turn `turn` (an ice turn's, the crowd's pieces still on them in `fen`). */
export function stormIced(boss: Pick<BossState, "id" | "powers" | "crowdSide">, turn: number, fen: string): string[] {
  const st = boss.id === "stranger" ? boss.powers?.stranger : null;
  const pick = st && stormOn(st, turn) ? pickFor(st, turn) : null;
  if (!pick || pick.kind !== "ice") return [];
  return pick.squares.filter((sq) => pieceAt(fen, sq)?.color === boss.crowdSide && pieceAt(fen, sq)?.type !== "k");
}

/** The squares the storm's fire marks on crowd turn `turn` (they burn after its move). */
export function stormMarks(boss: Pick<BossState, "id" | "powers"> | null | undefined, turn: number): string[] {
  const st = boss?.id === "stranger" ? boss.powers?.stranger : null;
  const pick = st && stormOn(st, turn) ? pickFor(st, turn) : null;
  return pick && pick.kind === "fire" ? pick.squares : [];
}

// ---------------- His other ultimate: Gravity Well ----------------

/** One of Gravity Well's candidate positions (him to move) and the pieces it pulled, each from and to. */
export interface WellCandidate {
  fen: string;
  moves: WellResult["moves"];
}

/**
 * Where Gravity Well may pull a piece: an empty square up to `reach` away, nearer the board's middle (a ring further in), with
 * neither its file nor its rank further from it. A pawn never lands on the first or last rank (it can't: those are never nearer); a
 * bishop stays on its color (a position that could come up in a game, as the Big Bounce keeps it).
 */
function wellLandings(sq: string, type: string, g: Grid, reach: number): string[] {
  const f0 = FILES.indexOf(sq[0]!);
  const r0 = Number(sq[1]) - 1;
  const out: string[] = [];
  for (let df = -reach; df <= reach; df++)
    for (let dr = -reach; dr <= reach; dr++) {
      const f = f0 + df;
      const r = r0 + dr;
      if ((!df && !dr) || f < 0 || f > 7 || r < 0 || r > 7) continue;
      if (Math.abs(f - 3.5) > Math.abs(f0 - 3.5) || Math.abs(r - 3.5) > Math.abs(r0 - 3.5)) continue;
      const t = `${FILES[f]}${r + 1}`;
      if (offCenter(t) >= offCenter(sq) || g.has(t)) continue;
      if (type === "p" && (r === 0 || r === 7)) continue;
      if (type === "b" && isLight(t) !== isLight(sq)) continue;
      out.push(t);
    }
  return out;
}

const CORNERS: Readonly<Record<string, string>> = { a1: "Q", h1: "K", a8: "q", h8: "k" };

/** One seeded try at a pulled position, or null when it doesn't hold together. */
function wellTry(fen: string, crowd: Side, rnd: () => number, held: readonly string[], s: Pick<StrangerSettings, "wellPieces" | "wellMin" | "wellReach">): (WellCandidate & { grid: Grid }) | null {
  const [lo, hi] = s.wellPieces;
  const want = lo + Math.floor(rnd() * (hi - lo + 1));
  const g = gridOf(fen);
  // (The two outer rings, both sides; never a king, nor a piece the held pieces' rule keeps on its square.)
  const pieces = [...g]
    .filter(([sq, c]) => c.toLowerCase() !== "k" && offCenter(sq) >= 2.5 && !held.includes(sq))
    .map(([sq]) => sq)
    .sort();
  for (let i = pieces.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pieces[i], pieces[j]] = [pieces[j]!, pieces[i]!];
  }
  const moves: WellCandidate["moves"] = [];
  const landed = new Set<string>();
  const left = new Set<string>();
  for (const sq of pieces) {
    if (moves.length >= want) break;
    const c = g.get(sq);
    if (!c || landed.has(sq)) continue;
    // (Never onto a square another piece was just pulled off: every piece slides onto a square that was empty before the well.)
    const options = wellLandings(sq, c.toLowerCase(), g, s.wellReach).filter((t) => !left.has(t));
    if (!options.length) continue;
    const t = options[Math.floor(rnd() * options.length)]!;
    left.add(sq);
    g.delete(sq);
    g.set(t, c);
    landed.add(t);
    moves.push({ from: sq, to: t, piece: c.toLowerCase(), side: sideOf(c) });
  }
  if (moves.length < Math.max(1, s.wellMin)) return null;
  const parts = fen.split(" ");
  parts[0] = placementOf(g);
  // Castling rights go with a rook pulled off its corner (the kings never move); en passant is cleared.
  let castling = parts[2] ?? "-";
  for (const m of moves) if (m.piece === "r" && CORNERS[m.from]) castling = castling.replace(CORNERS[m.from]!, "");
  parts[2] = castling.replace(/-/g, "") || "-";
  parts[3] = "-";
  // It's his move next: the crowd's king can't be in check; and the well never leaves him in check (the Big Bounce's rule).
  if (gridKingAttacked(g, crowd) || gridKingAttacked(g, other(crowd))) return null;
  return { fen: parts.join(" "), moves, grid: g };
}

/**
 * Gravity Well's candidates, from the seed: up to `wellCandidates` positions with him to move (`fen`, after the crowd's move), each
 * pulling `wellPieces` pieces of both sides (at least `wellMin`; never a king, nor a piece on `held`) from the two outer rings up to
 * `wellReach` squares toward the middle onto empty squares: no captures, no pawn on the first or last rank, neither king in check,
 * castling rights gone with a pulled rook, en passant cleared. A try that leaves more of the crowd's material hanging than before
 * is dropped (he'd simply take it: far past the band), and so is one that leaves him no move, hands him a promotion he didn't have,
 * or that the engine would refuse. Pure: the server, the host and solo work out the same list.
 */
export function wellCandidates(fen: string, crowd: Side, seed: number, at: number, held: readonly string[] = [], s: Pick<StrangerSettings, "wellPieces" | "wellMin" | "wellReach" | "wellCandidates"> = BOSS_POWERS.stranger): WellCandidate[] {
  const out: WellCandidate[] = [];
  const seen = new Set<string>();
  const hanging = gridHanging(gridOf(fen), crowd);
  let promos = new Set<string>();
  try {
    promos = new Set(legalMoves(fen).filter((m) => m.length === 5));
  } catch {
    promos = new Set();
  }
  for (let a = 0; out.length < s.wellCandidates && a < s.wellCandidates * 30; a++) {
    const c = wellTry(fen, crowd, mulberry32(Math.floor(powerRoll(seed, "gravity", at, a) * 2 ** 32)), held, s);
    if (!c) continue;
    const key = c.fen.split(" ")[0]!;
    if (seen.has(key) || gridHanging(c.grid, crowd) > hanging) continue;
    seen.add(key);
    try {
      const replies = legalMoves(c.fen);
      if (!replies.length || replies.some((m) => m.length === 5 && !promos.has(m)) || stockfishRefuses(c.fen)) continue;
    } catch {
      continue;
    }
    out.push({ fen: c.fen, moves: c.moves });
  }
  return out;
}

/** How many pieces a candidate pulled, read off the two positions (the host has only the positions): half the squares that changed. */
export const wellMoved = (before: string, after: string): number => {
  const a = gridOf(before);
  const b = gridOf(after);
  let n = 0;
  for (const sq of FILE_SQ) if (a.get(sq) !== b.get(sq)) n++;
  return Math.ceil(n / 2);
};

/** How many pawns worse a position is for the crowd (its expected score `before`, then `after`), the Big Bounce's measure. */
const wellPawns = (before: number, after: number): number => (logit(before) - logit(after)) / BOSS_POWERS.bouncePawnLogit;

/** A candidate as the engine scored it: the crowd's expected score in it (him to move), how many pieces it pulled, a forced mate in its line. */
export interface WellScore {
  fen: string;
  crowd: number;
  moved: number;
  mate?: boolean;
}

/**
 * Gravity Well's pick (Eric: "it gives him basically a move or two advantage ... the more pieces we can pull away from the outside
 * of the board in a bit, the cooler effect"), from the crowd's expected score before it (`before`, him to move) and each candidate's:
 * inside `wellLoss` pawns, the one that pulled the most pieces, then nearest `wellTarget`; none inside, the nearest below the band
 * (never a position better for the crowd); never past the band's top, never a line with a forced mate either way. Null: nothing moves.
 */
export function pickWell(before: number, scored: readonly WellScore[], s: Pick<StrangerSettings, "wellLoss" | "wellTarget"> = BOSS_POWERS.stranger): { fen: string; loss: number } | null {
  const [lo, hi] = s.wellLoss;
  const ok = scored
    .filter((c) => !c.mate)
    .map((c) => ({ fen: c.fen, moved: c.moved, loss: wellPawns(before, c.crowd) }))
    .filter((c) => c.loss >= 0 && c.loss <= hi + 1e-9);
  const inBand = ok.filter((c) => c.loss >= lo - 1e-9);
  const pick = inBand.length
    ? [...inBand].sort((a, b) => b.moved - a.moved || Math.abs(a.loss - s.wellTarget) - Math.abs(b.loss - s.wellTarget) || (a.fen < b.fen ? -1 : 1))[0]
    : [...ok].sort((a, b) => b.loss - a.loss || b.moved - a.moved || (a.fen < b.fen ? -1 : 1))[0];
  return pick ? { fen: pick.fen, loss: Math.round(pick.loss * 100) / 100 } : null;
}

/**
 * Gravity Well on this device's engines (the host's online, solo's and the sims' own), the Big Bounce's path and budgets: a glance at
 * every candidate (bounceScreenNodes), then a proper look (bounceNodes) at the position before and the `wellConfirm` best of the
 * glance (inside the band first, then the most pieces pulled, then nearest the target), then pickWell on those; none of them inside
 * the band at the proper look: the next `wellConfirm` get the same look, and pickWell is made over them all. Null (nothing moves):
 * none under the cap, or no engine. About one of his moves' worth of searching, on a device: never the server's.
 */
export async function wellFrom(engines: readonly EngineLike[], fen: string, candidates: readonly string[], s: StrangerSettings = BOSS_POWERS.stranger): Promise<{ fen: string; loss: number } | null> {
  if (!candidates.length || !engines.length) return null;
  const crowdOf = (m: MoveScore | undefined) => (m ? 1 - m.expected : null);
  const glance = await topEach(engines, [fen, ...candidates], BOSS_POWERS.bounceScreenNodes);
  const b0 = crowdOf(glance[0]);
  if (b0 === null) return null;
  const [lo, hi] = s.wellLoss;
  const ranked = candidates
    .map((c, i) => ({ c, m: glance[i + 1] }))
    .filter((x) => x.m && x.m.mate === undefined)
    .map((x) => ({ c: x.c, moved: wellMoved(fen, x.c), loss: wellPawns(b0, crowdOf(x.m)!) }))
    .map((x) => ({ ...x, out: x.loss < lo ? lo - x.loss : x.loss > hi ? x.loss - hi : 0 }))
    .sort((a, b) => a.out - b.out || b.moved - a.moved || Math.abs(a.loss - s.wellTarget) - Math.abs(b.loss - s.wellTarget) || (a.c < b.c ? -1 : 1))
    .map((x) => x.c);
  if (!ranked.length) return null;
  const n = Math.max(1, Math.round(s.wellConfirm));
  const scored: WellScore[] = [];
  let before: number | null = null;
  // (The second pass, round 2: when the proper look finds none of the first `wellConfirm` inside the band, the next `wellConfirm`
  // get it too, and the pick is made over them all.)
  for (let pass = 0; pass < 2; pass++) {
    const near = ranked.slice(pass * n, (pass + 1) * n);
    if (!near.length) break;
    const look = await topEach(engines, pass ? near : [fen, ...near], BOSS_POWERS.bounceNodes);
    if (!pass) {
      before = crowdOf(look[0]);
      if (before === null) return null;
    }
    const scores = pass ? look : look.slice(1);
    near.forEach((c, i) => {
      const m = scores[i];
      if (m) scored.push({ fen: c, crowd: 1 - m.expected, moved: wellMoved(fen, c), ...(m.mate !== undefined ? { mate: true } : {}) });
    });
    const pick = pickWell(before!, scored, s);
    if (pick && pick.loss >= lo - 1e-9) return pick;
  }
  return before === null ? null : pickWell(before, scored, s);
}

/** His ultimate in play is Gravity Well (ultInPlay: a Battle Tower floor of his that brings it, or the test switch): no storm meanwhile. */
export const wellBattle = (p: Pick<BossPowerState, "stranger" | "ults" | "ultAt"> | null | undefined): boolean => ultInPlay(p) === "gravity";

/**
 * Gravity Well is due: the start of his turn (the crowd has just moved) from the turn the rage meter warned, or after the test
 * trigger; not come yet (`wellMax` a battle), and never while his Frostfire's strike is under way (it waits for its burn).
 */
export const wellDue = (boss: BossState | null | undefined, s: UltCaps = BOSS_POWERS.stranger): boolean => {
  const p = boss?.powers;
  if (!boss || !p || boss.id !== "stranger" || boss.result || !wellBattle(p)) return false;
  if (p.ultAt !== undefined || !ultsLeft(p, s) || p.stranger?.strike) return false;
  return !!p.ultNext || (p.warnAt !== undefined && p.warnAt <= boss.crowdMoves);
};

// ---------------- His third ultimate: Soul Blade (Eric, Dec 13) ----------------


/** One of Soul Blade's pairs: his piece (`piece`, a bishop or a knight) on `minor` and your rook on `rook`, and the position without both (him to move). */
export interface BladeCandidate {
  fen: string;
  minor: string;
  piece: "b" | "n";
  rook: string;
}

/**
 * The position Soul Blade leaves (`fen`: him to move) once his piece on `minor` and your rook on `rook` are gone, or null when it isn't
 * one a game can have: either king attacked (his exposed, or yours open to his capture on his move), no move for him, a dead draw, a
 * promotion handed to him he didn't have, or one the engine refuses. Castling rights go with a rook off its corner (withoutPiece), and en
 * passant as the engine keeps it.
 */
export function bladeFen(fen: string, minor: string, rook: string): string | null {
  let after: string;
  let moves: string[];
  try {
    after = keptEnPassant(withoutPiece(withoutPiece(fen, minor), rook));
    moves = legalMoves(after);
  } catch {
    return null;
  }
  const mover = sideToMove(fen);
  if (!moves.length || kingAttacked(after, mover) || kingAttacked(after, other(mover)) || deadDraw(after) || stockfishRefuses(after)) return null;
  const promos = (ms: readonly string[]) => new Set(ms.filter((m) => m.length === 5).map((m) => m.slice(0, 4)));
  const now = promos(moves);
  if (now.size) {
    const before = promos(legalMoves(fen));
    if ([...now].some((m) => !before.has(m))) return null;
  }
  return after;
}

/** How many squares a rook on `sq` reaches along its lines in `g` (empty squares, and the first piece on each line). */
function rookReach(g: Grid, sq: string): number {
  const f0 = FILES.indexOf(sq[0]!);
  const r0 = Number(sq[1]) - 1;
  let n = 0;
  for (const [df, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
    for (let f = f0 + df, r = r0 + dr; f >= 0 && f < 8 && r >= 0 && r < 8; f += df, r += dr) {
      n++;
      if (g.has(`${FILES[f]}${r + 1}`)) break;
    }
  return n;
}

/**
 * Soul Blade's pairs now (`fen`: him to move, after the crowd's move): his pieces of the first kind in `bladePieces` that has any pair
 * (a bishop before a knight: Eric's lean), each with each of your rooks, never a piece on `held` (the held pieces' rule, his Cyclone's
 * three), never while his king is in check, and only pairs bladeFen allows. Listed in the order the server falls back on with no engine
 * answer: his piece with the fewest moves first, your rook that reaches the most squares first, then by square. [] it waits. Pure: the
 * server, the host and solo work out the same list.
 */
export function bladeCandidates(fen: string, crowd: Side, held: readonly string[] = [], s: Pick<StrangerSettings, "bladePieces"> = BOSS_POWERS.stranger): BladeCandidate[] {
  const his = other(crowd);
  if (sideToMove(fen) !== his || kingAttacked(fen, his)) return [];
  const g = gridOf(fen);
  const own = (code: string) => [...g].filter(([sq, c]) => c === code && !held.includes(sq)).map(([sq]) => sq).sort();
  const rooks = own(crowd === "w" ? "R" : "r").sort((a, b) => rookReach(g, b) - rookReach(g, a) || (a < b ? -1 : 1));
  if (!rooks.length) return [];
  let legal: string[] = [];
  try {
    legal = legalMoves(fen);
  } catch {
    return [];
  }
  const moves = (sq: string) => legal.filter((m) => from(m) === sq).length;
  for (const piece of s.bladePieces) {
    const minors = own(his === "w" ? piece.toUpperCase() : piece).sort((a, b) => moves(a) - moves(b) || (a < b ? -1 : 1));
    const out: BladeCandidate[] = [];
    for (const minor of minors)
      for (const rook of rooks) {
        const after = bladeFen(fen, minor, rook);
        if (after) out.push({ fen: after, minor, piece, rook });
      }
    if (out.length) return out;
  }
  return [];
}

/**
 * Soul Blade's pick on this device's engines (the host's online, solo's own): each pair's position looked at properly (bounceNodes, him to
 * move), and the one best for him: his piece whose loss costs him least with your rook whose loss costs you most, in one score. A forced
 * mate for him first, one against him last; ties: the list's order. Null: no engine, or no answer.
 */
export async function bladeFrom(engines: readonly EngineLike[], candidates: readonly string[]): Promise<string | null> {
  if (!candidates.length || !engines.length) return null;
  const look = await topEach(engines, candidates, BOSS_POWERS.bounceNodes);
  let best: string | null = null;
  let top = -Infinity;
  candidates.forEach((c, i) => {
    const m = look[i];
    if (!m) return;
    const v = m.mate !== undefined ? (m.mate > 0 ? 2 - m.mate / 1000 : -1 - 1 / Math.max(1, -m.mate)) : m.expected;
    if (v > top + 1e-9) {
      best = c;
      top = v;
    }
  });
  return best;
}

/**
 * Soul Blade's test switch (`?power=soulblade`; test links only): the battle starts here, a quiet Italian Game both sides castled, his
 * bishops out on c5 and g4 (your move first; your side's colors as you play), so its scene shows the usual case, a bishop of his in the
 * middle of the board. It's warned on your 2nd turn and comes at the start of his turn after your move. Nothing else changes.
 */
export const SOUL_TEST = {
  w: "r2q1rk1/ppp2ppp/2np1n2/2b1p3/2B1P1b1/2PP1N2/PP3PPP/RNBQ1RK1 w - - 1 7",
  b: "rnbq1rk1/pp3ppp/2pp1n2/2b1p1B1/2B1P3/2NP1N2/PPP2PPP/R2Q1RK1 b - - 1 7",
} as const;

/** His ultimate in play is Soul Blade (ultInPlay: a Battle Tower floor of his that brings it, or the test switch): no storm meanwhile. */
export const bladeBattle = (p: Pick<BossPowerState, "stranger" | "ults" | "ultAt"> | null | undefined): boolean => ultInPlay(p) === "soulblade";

/** His ultimate in play isn't his storm (Gravity Well, Soul Blade): no storm meanwhile. */
const ownUlt = (p: Pick<BossPowerState, "stranger" | "ults" | "ultAt"> | null | undefined): boolean => ultInPlay(p) !== "storm";

/**
 * Soul Blade may come: the start of his turn (the crowd has just moved) from the turn the rage meter warned, or after the test trigger;
 * not come yet (`bladeMax` a battle), and never while his Frostfire's strike is under way (it waits for its burn). Whether a pair fits
 * is the runner's (strangerBattle.bladeDue); while none can with the material left (bladeFits), his ultimate's step skips it (bladeSkip).
 */
export const bladeDue = (boss: BossState | null | undefined, s: UltCaps = BOSS_POWERS.stranger): boolean => {
  const p = boss?.powers;
  if (!boss || !p || boss.id !== "stranger" || boss.result || !bladeBattle(p)) return false;
  if (p.ultAt !== undefined || !ultsLeft(p, s) || p.stranger?.strike) return false;
  return !!p.ultNext || (p.warnAt !== undefined && p.warnAt <= boss.crowdMoves);
};

/**
 * A Soul Blade pair can fit with the material in `fen` (the review of #1411, M1): he has a piece of a `bladePieces` kind and you a rook,
 * and taking one of each leaves more than a dead draw. Material alone, so it changes only with a capture or a promotion: while it holds,
 * a pair fits once the position allows one (his king out of check, neither king left attacked...), and Soul Blade waits for it; while it
 * fails, no pair ever can, so Soul Blade is skipped (bladeSkip). Pure: solo, the server and a restored battle agree.
 */
export function bladeFits(fen: string, crowd: Side, s: Pick<StrangerSettings, "bladePieces"> = BOSS_POWERS.stranger): boolean {
  const g = gridOf(fen);
  const rook = [...g].find(([, c]) => c === (crowd === "w" ? "R" : "r"))?.[0];
  if (!rook) return false;
  const kinds: readonly string[] = s.bladePieces;
  return [...g].some(([sq, c]) => sideOf(c) !== crowd && kinds.includes(c.toLowerCase()) && !deadDraw(withoutPiece(withoutPiece(fen, sq), rook)));
}

/**
 * Soul Blade is skipped for this battle (the review of #1411, M1; the director's call, Dec 14): its pair can never fit (bladeFits) as
 * his meter is full for it, or after its warning. Skipped means used: a floor's list drops it and moves on to its next (floor 30 and
 * after: the storm or Gravity Well, warned at once as his meter is full), its `ultMax` one fewer; with none left (floor 20, after Gravity
 * Well; Soul Blade alone) his meter goes empty and dimmed as after his last. Its warning, if out, is called off. Decided as a crowd turn
 * begins, from the position (his ultimate's step), and kept in his state, so solo, the server and a restored battle agree.
 */
function bladeSkip(next: BossPowerState, s: BossPowerSettings): void {
  const st = strangerOf(next);
  const ults = next.ults ?? 0;
  const order = st.ultOrder?.length ? st.ultOrder.filter((_, i) => i !== ults) : null;
  if (order) next.stranger = { ...st, ultOrder: order };
  next.ultMax = Math.min(next.ultMax ?? Infinity, order ? order.length : ults);
  delete next.warnAt;
  if (ultCapped(next)) {
    delete next.ultNext;
    next.rageUsed = ragePoints(next, s);
  }
}

// ---------------- His other passive: the Cyclone ----------------

/** This battle's passive is the Cyclone (a Battle Tower floor of his that brings it, or the test switch): his Frostfire never comes. */
export const cycloneBattle = (p: Pick<BossPowerState, "stranger"> | null | undefined): boolean => p?.stranger?.passive === "cyclone";

/**
 * The Cyclone's test switch (`?power=cyclone`; test links only): the battle starts here (your move first: 1.e4 e5 2.Nf3 d6 3.Nc3 Nd7
 * 4.Bc4 h6 5.d3 a6 6.Nd5 g6 with his a- and h-pawns off the board, so two copies of his queen are a position the engine takes; your
 * side's colors as you play), his Cyclone comes at the start of his first turn, and the real one always stays on its own square, so a
 * test knows the fakes: his queen's only squares (e7, f6, g5, h4 for Black) are all ones your knights can take. Nothing else changes.
 */
export const CYCLONE_TEST = {
  w: "r1bqkbnr/1ppn1p2/3p2p1/3Np3/2B1P3/3P1N2/PPP2PPP/R1BQK2R w KQkq - 0 7",
  b: "r1bqk2r/ppp2ppp/3p1n2/2b1p3/3nP3/3P2P1/1PPN1P2/R1BQKBNR b KQkq - 0 7",
} as const;

/** The squares the Cyclone's pieces stand on now (the real one, if you haven't taken it, and the fakes), a1 first: what every device sees. */
export const cycloneSquares = (c: Pick<CycloneState, "real" | "fakes"> | null | undefined): string[] => (c ? [...(c.real ? [c.real] : []), ...c.fakes].sort() : []);

/** `fen` with the pieces on `squares` taken off (the en passant square as the engine keeps it). */
const without = (fen: string, squares: readonly string[]): string => keptEnPassant(squares.reduce((f, sq) => withoutPiece(f, sq), fen));

/**
 * The empty squares the piece on `sq` may stand on in a Cyclone (`fen`: him to move): where a move of it lands now, taking nothing,
 * never the en passant square, and from where, its own square left, neither king is attacked (so none of its three gives check, and
 * nothing stood behind it on a line to your king).
 */
export function cycloneRoom(fen: string, sq: string): string[] {
  const his = sideToMove(fen);
  const ep = fen.split(" ")[3];
  const out: string[] = [];
  for (const m of legalMoves(fen)) {
    if (from(m) !== sq || m.length !== 4) continue;
    const t = m.slice(2, 4);
    if (t === ep || pieceAt(fen, t)) continue;
    const after = applyMove(fen, m);
    if (kingAttacked(after, other(his)) || kingAttacked(after, his)) continue;
    out.push(t);
  }
  return out.sort();
}

/** What his Cyclone takes now: the piece on `from` (its kind `piece`) and the squares it may stand on besides its own (`room`). */
export interface CycloneAsk {
  from: string;
  piece: string;
  room: string[];
}

/**
 * The piece his Cyclone takes now (`fen`: him to move; Eric, Dec 13: "preferably with one of his rooks, queen, bishop"): of the first
 * kind in `cyclonePieces` he has one of that's fit, the seed's pick; fit: not pinned to his king (his king safe with it gone), with
 * two squares of room at least (cycloneRoom), and two more of its kind a position the engine takes (cycloneFen: Stockfish refuses more
 * pieces than promotions could have made, so two copies of his queen need two of his pawns gone, and a rook's or a bishop's one of
 * that kind gone and a pawn, or two pawns). Null: none, his king in check, or not his move.
 */
export function cycloneOptions(fen: string, seed: number, at: number, s: Pick<StrangerSettings, "cyclonePieces"> = BOSS_POWERS.stranger): CycloneAsk | null {
  const his = sideToMove(fen);
  if (kingAttacked(fen, his)) return null;
  for (const type of s.cyclonePieces) {
    const fit = FILE_SQ.filter((sq) => pieceAt(fen, sq)?.color === his && pieceAt(fen, sq)?.type === type)
      .filter((sq) => !kingAttacked(withoutPiece(fen, sq), his))
      .map((sq) => ({ from: sq, piece: type, room: cycloneRoom(fen, sq) }))
      .filter((x) => x.room.length >= 2 && cycloneFen(fen, x.from, [x.from, x.room[0]!, x.room[1]!]) !== null)
      .map((x) => ({ x, roll: powerRoll(seed, "cyclone", at, x.from) }))
      .sort((a, b) => a.roll - b.roll || (a.x.from < b.x.from ? -1 : 1));
    if (fit.length) return fit[0]!.x;
  }
  return null;
}

/** The position with the piece on `from` standing on `sq` alone (him still to move): castling with a rook off its corner gone. */
export function cycloneAlone(fen: string, from: string, sq: string): string {
  if (sq === from) return fen;
  const g = gridOf(fen);
  const c = g.get(from)!;
  g.delete(from);
  g.set(sq, c);
  const parts = fen.split(" ");
  parts[0] = placementOf(g);
  parts[2] = cornerKept(parts[2], c, from);
  return parts.join(" ");
}

/** Castling rights `castling` with the right of a rook `c` taken off its own corner `from` gone (any other piece or square: as they are). */
const cornerKept = (castling: string | undefined, c: string, from: string): string => {
  const corner = CORNERS[from];
  if (c.toLowerCase() !== "r" || !corner || (c === "R") !== (corner === corner.toUpperCase())) return castling ?? "-";
  return (castling ?? "-").replace(corner, "").replace(/-/g, "") || "-";
};

/**
 * The host's answer (solo: this device's; Eric: "if it's already in a good position, we keep it there, but maybe it gets shifted to a
 * spot that's slightly better"): his expected score (0-1, him to move) with the piece alone on its own square and on each square of
 * its room, at `nodes` (bounceScreenNodes) with its own moves left out (searchmoves: he leaves it there), as "square:score" by spaces.
 * One engine's failure leaves its squares out. "": no engine.
 */
export async function cycloneScores(engines: readonly EngineLike[], fen: string, ask: CycloneAsk, nodes = BOSS_POWERS.bounceScreenNodes): Promise<string> {
  if (!engines.length) return "";
  const squares = [ask.from, ...ask.room];
  const scored = await eachOn(engines, squares, async (e, sq) => {
    try {
      const pos = cycloneAlone(fen, ask.from, sq);
      const others = legalMoves(pos).filter((m) => from(m) !== sq);
      const [m] = await (e.topMovesAt ? e.topMovesAt(pos, 1, nodes, others.length ? others : undefined) : e.topMoves(pos, 1));
      return m ? `${sq}:${m.expected.toFixed(4)}` : null;
    } catch {
      return null;
    }
  });
  return scored.filter((x): x is string => !!x).join(" ");
}

/** The host's scores, checked: each a square of the ask's (its own, or its room's) once, a number 0 to 1; its own square's among them. Null: not an answer. */
export function cycloneCheck(answer: string | null | undefined, ask: CycloneAsk): Map<string, number> | null {
  if (typeof answer !== "string" || !answer.trim()) return null;
  const scores = new Map<string, number>();
  for (const part of answer.trim().split(/\s+/)) {
    const [sq, e] = part.split(":");
    const v = Number(e);
    if (!sq || !(sq === ask.from || ask.room.includes(sq)) || scores.has(sq) || e === undefined || !Number.isFinite(v) || v < 0 || v > 1) return null;
    scores.set(sq, v);
  }
  return scores.has(ask.from) ? scores : null;
}

/**
 * The Cyclone's pick from the scores (cycloneCheck's; the piece on `from`): its two other squares, the best for him of those within
 * `cycloneGain` pawns of staying put either way (the Big Bounce's measure: Eric's "slightly better"), a1 first after its own; and the
 * real one on one of the three by `roll` (0 to 1: the server's draw from the battle's secret seed, so neither the host's own scores nor
 * the squares' order tell which; Eric: "the real one may or may not have moved"). `roll` null (the test switch): the real one stays
 * put, its two on any of its squares. Null: fewer than two squares fit (it may come next turn).
 */
export function pickCyclone(from: string, scores: ReadonlyMap<string, number>, s: Pick<StrangerSettings, "cycloneGain"> = BOSS_POWERS.stranger, roll: number | null = null): { squares: string[]; real: string } | null {
  const base = scores.get(from);
  if (base === undefined) return null;
  const gain = (e: number) => (logit(e) - logit(base)) / BOSS_POWERS.bouncePawnLogit;
  const room = [...scores]
    .filter(([sq, e]) => sq !== from && (roll === null || Math.abs(gain(e)) <= s.cycloneGain + 1e-9))
    .sort(([a, ea], [b, eb]) => eb - ea || (a < b ? -1 : 1));
  if (room.length < 2) return null;
  const squares = [from, ...room.slice(0, 2).map(([sq]) => sq).sort()];
  return { squares, real: roll === null ? from : squares[Math.min(2, Math.floor(roll * 3))]! };
}

/**
 * The position with the Cyclone landed (`fen`: him to move): the piece on `from` on each of `squares` too; castling with a rook taken
 * off its corner gone (whichever of the three is real). Null: a square taken, a king attacked, no move for him, or the engine refuses it.
 */
export function cycloneFen(fen: string, from: string, squares: readonly string[]): string | null {
  const g = gridOf(fen);
  const c = g.get(from);
  if (!c) return null;
  for (const sq of squares) {
    if (sq === from) continue;
    if (g.has(sq)) return null;
    g.set(sq, c);
  }
  const parts = fen.split(" ");
  parts[0] = placementOf(g);
  parts[2] = cornerKept(parts[2], c, from);
  const after = parts.join(" ");
  const his = sideToMove(fen);
  try {
    if (kingAttacked(after, other(his)) || (!kingAttacked(fen, his) && kingAttacked(after, his)) || !legalMoves(after).length || stockfishRefuses(after)) return null;
  } catch {
    return null;
  }
  return after;
}

/**
 * What taking the Cyclone's piece on `sq` would win you now, were it the real one (`fen`; pawns, P1 N3 B3 R5 Q9): nothing if none of
 * yours attacks it; its whole value if none of his defends it (the other two, `others`, never count: a fake never moves); else its
 * value less your cheapest attacker's. The other two still block lines, as on the board. His danger line: cycloneDanger.
 */
export function cycloneExposure(fen: string, sq: string, others: readonly string[]): number {
  const g = gridOf(fen);
  const c = g.get(sq);
  if (!c) return 0;
  const his = sideOf(c);
  const att = gridAttackers(g, sq, other(his));
  if (!att.length) return 0;
  const v = PIECE_VALUE[c.toLowerCase()] ?? 0;
  const def = gridAttackers(g, sq, his).filter((x) => !others.includes(x));
  if (!def.length) return v;
  return Math.max(0, v - Math.min(...att.map((sq) => PIECE_VALUE[g.get(sq)!.toLowerCase()] ?? 0)));
}

/**
 * The squares his moves may not start from now (`fen`: him to move; `at`: the crowd moves so far): the Cyclone's pieces standing
 * (cycloneSquares) until the fakes vanish, decided from public facts alone so the moves he's sent never tell them apart (the review of
 * #1401, B3). All three alike; from his turn after the one it landed on, any whose exchange would lose him `cycloneDanger` or more were
 * it the real one (cycloneExposure, the other two never defending) may move, real or fake. When they leave him no move, the limit lifts
 * for all three (bossAllowed). Empty: nothing held.
 */
export function cycloneHeld(c: CycloneState | null | undefined, fen: string, at: number, s: Pick<StrangerSettings, "cycloneDanger"> = BOSS_POWERS.stranger): string[] {
  const three = cycloneSquares(c).filter((sq) => pieceAt(fen, sq));
  if (!c || at <= c.at) return three;
  return three.filter((sq) => cycloneExposure(fen, sq, three.filter((x) => x !== sq)) < s.cycloneDanger);
}

/**
 * The fakes left vanish now (`fen`, either side to move), when that leaves a position a game can have: the side not to move not in
 * check, the side to move not put in check by the gap, a move left, the engine accepting it (frostfireOutcome's rules). Null: not now
 * (they wait for the next chance).
 */
export function cycloneVanish(fen: string, fakes: readonly string[]): string | null {
  const there = fakes.filter((sq) => pieceAt(fen, sq));
  if (!there.length) return fen;
  try {
    const after = without(fen, there);
    const mover = sideToMove(fen);
    if (kingAttacked(after, other(mover)) || (!kingAttacked(fen, mover) && kingAttacked(after, mover)) || !legalMoves(after).length || stockfishRefuses(after)) return null;
    return after;
  } catch {
    return null;
  }
}

/** His Cyclone's view for the screens: everything but which one is real (the server's alone; solo: never drawn). */
export interface CycloneView {
  at: number;
  piece: string;
  from: string;
  /** The three squares as it landed (its own first), and the squares its pieces stand on now (cycloneSquares). */
  landed: string[];
  squares: string[];
}

// ---------------- His state ----------------

const fresh = (s: Pick<StrangerSettings, "strikeFrom"> = BOSS_POWERS.stranger): StrangerState => ({ next: s.strikeFrom, strike: null });
const strangerOf = (p: Pick<BossPowerState, "stranger"> | null | undefined): StrangerState => p?.stranger ?? fresh();

/** The strike under way (or null). */
export const strikeOf = (p: Pick<BossPowerState, "stranger"> | null | undefined) => p?.stranger?.strike ?? null;

/** The square his strike holds frozen on crowd turn `turn` (with the crowd's piece still on it, `fen`), or null. */
export function frozenOn(boss: Pick<BossState, "id" | "powers" | "crowdSide">, turn: number, fen: string): string | null {
  const st = boss.id === "stranger" ? strikeOf(boss.powers) : null;
  return st && turn >= st.turn && turn <= st.frozenUntil && pieceAt(fen, st.square)?.color === boss.crowdSide ? st.square : null;
}

/**
 * The squares that burn after the crowd's move now, which the judge weighs: the Frostfire strike's tile on its flee turn's last (the one
 * whose move the burn follows), and the storm's fire marks on a fire turn. [] none.
 */
export const burnSquares = (boss: Pick<BossState, "id" | "powers" | "crowdMoves"> | null | undefined): string[] => {
  if (boss?.id !== "stranger") return [];
  const st = strikeOf(boss.powers);
  return [...(st && turnOf(boss) === st.burnAt ? [st.square] : []), ...stormMarks(boss, turnOf(boss))];
};

/** What the screens get of his state (NetBossPowers' `stranger`). */
export interface StrangerView {
  /** The strike under way: its tile, the piece it struck, the crowd turn it came, its last frozen turn and the crowd move it burns after. */
  strike: { turn: number; square: string; piece: string; frozenUntil: number; burnAt: number } | null;
  /** The last burn (after crowd move `at`): the piece burnt (`piece`, `side`), or spared; nothing there: neither. */
  burn: { at: number; square: string; piece?: string; side?: Side; spared?: true } | null;
  /** His storm: its first crowd turn and kind (its turns: stormOn); none yet: null. */
  storm?: { at: number; first: StormKind } | null;
  /** The storm's pick for crowd turn `turn` (its frozen pieces or marked squares; `free`, an ice turn's free pieces), or null. */
  pick?: { turn: number; kind: StormKind; squares: string[]; free?: string[]; mild?: true; calm?: true } | null;
  /** A fire turn's burn (after crowd move `at`): each mark's outcome. */
  scorch?: { at: number; burnt: BurnResult[] } | null;
  /**
   * His ultimate in play when it isn't his storm (ultInPlay): "gravity", Gravity Well; "soulblade", Soul Blade. The next to come, or the
   * one under way; on a Battle Tower floor with two (Dec 14) it moves on to the second once the first is over. What the warning names.
   */
  ult?: "gravity" | "soulblade";
  /** His Gravity Well, once it has come: after crowd move `at`, the position before it and the pieces it pulled. */
  well?: WellResult | null;
  /** His Soul Blade, once it has come: after crowd move `at`, the position before it, his piece and your rook it took. */
  blade?: BladeResult | null;
  /** This battle's passive when it isn't Frostfire: "cyclone", the Cyclone. */
  passive?: "cyclone";
  /** His Cyclone on the board now (never which one is real), or none. */
  cyclone?: CycloneView | null;
  /** The fakes that vanished (after crowd move `at`; shown as crowd turn `turn` began, after his move; `piece` their kind), or none. */
  gone?: { at: number; turn: number; squares: string[]; piece?: string } | null;
}

const boardOf = (b: Battle): BoardState => b.boards.get(b.state.boards[0]!)!;

/**
 * His Frostfire waits from the storm's warning until `stormRest` turns after the storm (no strike shares a turn with it). A warning holds
 * it only until its storm comes: after his last storm its warning is never cleared (ultimateRunning holds for the rest of the battle, so
 * his meter stays spent), and read alone it held his Frostfire for good (Dec 14, docs/decisions/2026-12-14-stranger-frostfire-after-storm.md).
 */
const stormHolds = (next: BossPowerState, t: { turn: number; s: BossPowerSettings }): boolean => {
  const st = next.stranger;
  const s = t.s.stranger;
  const rest = Math.round(s.stormRest);
  // (A Battle Tower floor's list (Dec 14): from each warning until its ultimate comes, then `stormRest` turns after each that has come,
  // the storm's after its turns. Each one's `ultAt` and warning clear once it's over, so the next can be warned.)
  if (st?.ultOrder?.length) {
    const warned = next.warnAt !== undefined && next.ultAt === undefined;
    const storm = !!st.storm && t.turn >= st.storm.at && t.turn < st.storm.at + Math.round(s.stormTurns) + rest;
    return warned || storm || (!!st.well && t.turn <= st.well.at + rest) || (!!st.blade && t.turn <= st.blade.at + rest);
  }
  // (Gravity Well: from its warning until it comes, then `stormRest` turns after it. Its `ultAt` and warning are never cleared.)
  if (st?.ult === "gravity") return st.well ? t.turn <= st.well.at + Math.round(s.stormRest) : next.warnAt !== undefined;
  // (Soul Blade: the same.)
  if (st?.ult === "soulblade") return st.blade ? t.turn <= st.blade.at + Math.round(s.stormRest) : next.warnAt !== undefined;
  const warned = next.warnAt !== undefined && next.ultAt === undefined;
  return warned || (!!st?.storm && t.turn >= st.storm.at && t.turn < st.storm.at + Math.round(s.stormTurns) + Math.round(s.stormRest));
};

/**
 * The Stranger: his Frostfire strike freezes your best piece for a turn, then its tile burns your piece left on it (never his); his Storm
 * of Two Worlds (the rage meter's, at most stormMax a battle) gives you three turns of ice and fire, the engine leaving you a good move each.
 */
export const STRANGER: BossRules = {
  id: "stranger",
  // (Gravity Well, at the start of his turn in a battle that brings it: the host's engines pick among the candidates; no answer,
  // nothing moves. The Big Bounce's kind of step.)
  steps: [
    {
      kind: "gravity",
      when: "hisTurn",
      ultimate: true,
      due: (b) => strangerBattle.wellDue(b),
      ask: (b): StepPick => ({ candidates: strangerBattle.wellCandidates(b) }),
      answer: async (engines, fen, ask: StepPick) => (await wellFrom(engines, fen, ask.candidates))?.fen ?? "",
      play: (b, engines) => strangerBattle.playWell(b, engines),
      apply: (b, answer) => strangerBattle.applyWell(b, pickOf(answer)),
      moment: () => "gravity",
      edits: true,
    },
    // (Soul Blade, at the start of his turn in a battle that brings it (Dec 14): the host's engines pick the pair; the server lands one on
    // its own list, else the first on it. It waits while no pair fits now; never one can with the material left: skipped, bladeSkip.)
    {
      kind: "soulblade",
      when: "hisTurn",
      ultimate: true,
      due: (b) => strangerBattle.bladeDue(b),
      ask: (b): StepPick => ({ candidates: strangerBattle.bladeCandidates(b) }),
      answer: async (engines, _fen, ask: StepPick) => (await bladeFrom(engines, ask.candidates)) ?? "",
      play: async (b, engines) => strangerBattle.applyBlade(b, await bladeFrom(engines, strangerBattle.bladeCandidates(b))),
      apply: (b, answer) => strangerBattle.applyBlade(b, pickOf(answer)),
      moment: (result) => (result ? "soulblade" : null),
      edits: true,
    },
    // (His Cyclone, at the start of his turn in a battle that brings it (Dec 13): the host's engines score the piece's squares, the
    // server picks and keeps which one is real; no answer, nothing. Not his ultimate: the quiet around one holds it.)
    {
      kind: "cyclone",
      when: "hisTurn",
      due: (b) => strangerBattle.cycloneDue(b),
      ask: (b): CycloneAsk | null => strangerBattle.cycloneAsk(b),
      answer: (engines, fen, ask) => cycloneScores(engines, fen, ask as CycloneAsk),
      play: async (b, engines) => {
        const ask = strangerBattle.cycloneAsk(b);
        return strangerBattle.applyCyclone(b, ask ? await cycloneScores(engines, boardOf(b).fen, ask) : null);
      },
      apply: (b, answer) => strangerBattle.applyCyclone(b, pickOf(answer)),
      moment: (result) => (result ? "cyclone" : null),
      edits: true,
    },
  ],
  // (What plays while he thinks, his thinking waiting for it: his block, his finisher. BossRules.turnHoldMs.)
  turnHoldMs: (view) => strangerTurnMs(view),
  // (The trigger waits for his move: each storm turn's pick comes with it.)
  triggerAtHisTurn: true,
  // At most stormMax storms a battle (Eric, Nov 27: "up to 2 times a game"): after the last his meter stays empty, shown dimmed. Each
  // battle carries its own cap as it starts (ultSetUp's `ultMax`: the storm's stormMax, a list's count), so this is the most any battle
  // brings: a Battle Tower floor's list or the three a Boss Battle off the tower may bring (BATTLE_TOWER.soloUltimates, Dec 17).
  get ultimateMax() {
    const lists = [...(BATTLE_TOWER.bossFloorUltimates.stranger ?? []), BATTLE_TOWER.soloUltimates.stranger ?? []];
    return Math.max(Math.round(BOSS_POWERS.stranger.stormMax), ...lists.map((l) => l.length));
  },
  spentMeterShown: true,
  // (A strike left from another turn, past its burn: gone. Only afterCrowdMove burns. A pick for a turn gone by: gone.)
  wearOff(next, t) {
    const st = next.stranger;
    if (st?.strike && t.turn > st.strike.burnAt) next.stranger = { ...st, strike: null };
    const now = next.stranger;
    if (now?.pick && now.pick.turn < t.turn) next.stranger = { ...now, pick: null };
    // (The fakes' vanishing, shown as its turn began: gone after it.)
    const gone = next.stranger?.gone;
    if (gone && gone.turn < t.turn) next.stranger = { ...next.stranger!, gone: null };
  },
  // The storm: the meter full (or the test switch), a warning as this turn begins; as the next begins, it comes, with its first turn's
  // pick made with his move (stormWanted, stormPick). No pick (his move went without the ask): it waits a turn, the warning kept. The
  // trigger: the next turn his move made a pick for. Never while the Frostfire's strike is under way (the warning waits for its burn).
  ultimate(next, t) {
    const busy = !!next.stranger?.strike && next.stranger.strike.burnAt >= t.turn;
    // (Which one is in play: a floor's list takes them in order, each once, the next waiting for the one before: ultInPlay.)
    let ult = ultInPlay(next);
    // (Soul Blade due to warn (the meter full, the test switch, the trigger) or warned, and no pair can ever fit with the material on the
    // board (bladeFits): skipped for this battle, so it never holds his meter full and his other powers in the quiet for good (the review
    // of #1411, M1). The next in a floor's list is in play at once: warned below, as the meter is full; none left, the meter is spent.)
    const bladeTest = t.test === "soulblade" && t.turn >= 2 && !next.ults;
    if (ult === "soulblade" && !busy && ultsLeft(next, t.s.stranger) && (next.warnAt !== undefined || t.ultNext || meterFull(next, t) || bladeTest) && !bladeFits(t.fen, t.crowd, t.s.stranger)) {
      bladeSkip(next, t.s);
      if (!ultsLeft(next, t.s.stranger)) return false;
      ult = ultInPlay(next);
    }
    const st = strangerOf(next);
    // Gravity Well (this battle's ultimate instead): the meter full (or the test switch `gravity`), its warning this turn; it comes at
    // the start of his turn, after the crowd's move (wellDue, his sheet's step). The trigger (`ultNext`, kept): his next turn's start.
    if (ult === "gravity") {
      const test = t.test === "gravity" && t.turn >= 2 && !next.ults;
      if (next.warnAt === undefined && !t.ultNext && !busy && ultsLeft(next, t.s.stranger) && (meterFull(next, t) || test)) {
        next.warnAt = t.turn;
        t.events.push({ kind: "warn", turn: t.turn });
      }
      return false;
    }
    // Soul Blade (Dec 14): the same (a pair can fit: else skipped, above). Warned, it waits at the start of each turn of his for a pair
    // the position allows (strangerBattle.bladeDue).
    if (ult === "soulblade") {
      if (next.warnAt === undefined && !t.ultNext && !busy && ultsLeft(next, t.s.stranger) && (meterFull(next, t) || bladeTest)) {
        next.warnAt = t.turn;
        t.events.push({ kind: "warn", turn: t.turn });
      }
      return false;
    }
    const ready = pickFor(st, t.turn);
    const land = (): boolean => {
      next.ultAt = t.turn;
      delete next.ultNext;
      next.stranger = { ...st, storm: { at: t.turn, first: ready!.kind } };
      t.events.push({ kind: "storm", turn: t.turn });
      return true;
    };
    if (t.ultNext) return ready && !busy ? land() : false;
    if (next.warnAt === undefined) {
      if (!busy && (meterFull(next, t) || testSwitch(t, next))) {
        next.warnAt = t.turn;
        t.events.push({ kind: "warn", turn: t.turn });
      }
      return false;
    }
    return t.turn > next.warnAt && ready && !busy ? land() : false;
  },
  // While its turns run, the meter stays empty; after his last, for the rest of the battle (none come).
  // (Gravity Well: after it, the same: `wellMax` a battle. Soul Blade: `bladeMax`. A Battle Tower floor's list (Dec 14): each runs its
  // own turn (the storm its turns), then the meter fills again for the next; after the last, ultMax holds it empty.)
  ultimateRunning: (p, turn, s) =>
    stormOn(p.stranger, turn, s.stranger) || (p.stranger?.ultOrder?.length ? turn <= (p.ultAt ?? -1) : !ultsLeft(p, s.stranger)),
  // (The quiet around it (Eric, Dec 13): the storm's turns; Gravity Well's and Soul Blade's own turn.)
  ultEffect: (p, turn, s) => !ownUlt(p) && stormOn(p.stranger, turn, s.stranger),
  // Each storm turn as it begins: its pick (made with his move before it; none, or the wrong kind: calm), its frozen pieces still there.
  everyTurn(next, t) {
    // (His Cyclone's fakes vanished after his move: as this turn begins, their poof. An ending, so the quiet around an ultimate never
    // holds it.)
    const gone = next.stranger?.gone;
    if (gone && gone.turn === t.turn && gone.squares.length) t.events.push({ kind: "cycloneGone", turn: t.turn, squares: [...gone.squares], ...(gone.piece ? { shape: gone.piece as BalloonShape } : {}) });
    // (The quiet around an ultimate (t.calm, BOSS_POWERS.ultQuiet; on a floor of several, another boss's too): the Frostfire strike's burn
    // due after this turn's move waits a turn, each quiet turn, as Grex's sparkler holds its stage, so it never burns inside it. Set as
    // the turn begins, so the judge weighs the burn only on the turn it comes (burnSquares). Review of #1396, item 4.)
    const held = next.stranger?.strike;
    if (t.calm && held && held.burnAt === t.turn) next.stranger = { ...next.stranger!, strike: { ...held, burnAt: t.turn + 1 } };
    const st = next.stranger;
    if (!st?.storm || !stormOn(st, t.turn, t.s.stranger)) return;
    const kind = stormKindOn(st.storm, t.turn);
    const got = pickFor(st, t.turn);
    const pick = got && got.kind === kind ? got : { turn: t.turn, kind, squares: [], calm: true as const };
    const squares = kind === "ice" ? pick.squares.filter((sq) => pieceAt(t.fen, sq)?.color === t.crowd && pieceAt(t.fen, sq)?.type !== "k") : pick.squares.filter((sq) => pieceAt(t.fen, sq)?.color !== other(t.crowd) && pieceAt(t.fen, sq)?.type !== "k");
    next.stranger = { ...st, pick: { ...pick, squares } };
    t.events.push({ kind: kind === "ice" ? "stormIce" : "stormFire", turn: t.turn, squares });
  },
  // The strike, as a crowd turn begins (after his move): when one is due (strikeFrom, then strikeEvery turns apart; the test switch
  // ?power=frostfire: from his first move, again as soon as the last has burnt), on the piece chooseStrike picks; none fits: next turn.
  passive(next, t) {
    const s = t.s.stranger;
    const st = next.stranger ?? fresh(s);
    // (A battle that brings his Cyclone instead (Dec 13): no Frostfire. The Cyclone is his turn's step.)
    if (cycloneBattle(next)) {
      if (!next.stranger) next.stranger = st;
      return;
    }
    const test = t.test === "frostfire";
    const from = test ? 2 : s.strikeFrom;
    if (st.strike || t.turn < from || (t.turn < st.next && !test) || stormHolds(next, t)) {
      if (!next.stranger) next.stranger = st;
      return;
    }
    const pick = chooseStrike(t.fen, t.crowd, t.seed, t.turn, t.crowdMoves?.());
    if (!pick) {
      next.stranger = { ...st, next: t.turn + 1 };
      return;
    }
    const frozenUntil = t.turn + Math.max(1, Math.round(s.freezeTurns)) - 1;
    const burnAt = frozenUntil + Math.max(1, Math.round(s.fleeTurns));
    const every = Math.max(burnAt - t.turn + 1, Math.round(s.strikeEvery));
    next.stranger = { ...st, strike: { turn: t.turn, ...pick, frozenUntil, burnAt }, next: test ? burnAt + 1 : t.turn + every };
    t.events.push({ kind: "frostfire", turn: t.turn, square: pick.square, ...(pick.piece !== "k" ? { shape: pick.piece as BalloonShape } : {}) });
  },
  // (A strike whose burn would come at or after the move cap, bossMaxMoves: no burn comes then, so no strike either, and the judge, the
  // dock and the board agree.)
  turnBegun(b) {
    const boss = b.state.boss!;
    const p = boss.powers;
    const st = p?.stranger?.strike;
    // (A fire turn at the move cap: no burn comes after it, so no marks either, and the judge, the dock and the board agree.)
    const pick = p?.stranger?.pick;
    if (p && pick?.kind === "fire" && pick.turn === turnOf(boss) && pick.squares.length && pick.turn >= b.settings.bossMaxMoves)
      b.state = { ...b.state, boss: { ...boss, powers: { ...p, stranger: { ...p.stranger!, pick: { ...pick, squares: [], calm: true } } } } };
    if (!p || !st || st.turn !== turnOf(boss) || st.burnAt < b.settings.bossMaxMoves) return;
    const now = b.state.boss!.powers!;
    const events = now.events.filter((e) => !(e.kind === "frostfire" && e.turn === st.turn));
    b.state = { ...b.state, boss: { ...b.state.boss!, powers: { ...now, stranger: { ...now.stranger!, strike: null }, events } } };
  },
  // The frozen piece can't move, nor castle with a frozen rook (held on the board layer); the storm's ice the same, for its turn; lifted
  // if it would leave no move.
  layer(boss, fen) {
    const sq = frozenOn(boss, turnOf(boss), fen);
    return heldBy(boss, "frozen", [...(sq ? [sq] : []), ...stormIced(boss, turnOf(boss), fen)]);
  },
  iced(boss, fen) {
    const sq = frozenOn(boss, turnOf(boss), fen);
    return [...(sq ? [sq] : []), ...stormIced(boss, turnOf(boss), fen)];
  },
  // The frozen turn and the flee turn, and the storm's turns: a power touches them (no fair-play signal; the Last Stand sits out).
  // (And every turn his Cyclone's fakes are on the board: the engine counts them as real pieces.)
  powerTurn: (boss) => {
    const st = strikeOf(boss.powers);
    return (!!st && turnOf(boss) >= st.turn && turnOf(boss) <= st.burnAt) || stormOn(boss.powers?.stranger, turnOf(boss)) || !!boss.powers?.stranger?.cyclone?.fakes.length;
  },
  // (His Cyclone: all three held alike until the fakes vanish, any in danger free after the turn it landed, real or fake: cycloneHeld.
  // The moves he's sent depend on public facts alone, so they never tell the host or a checking device which one is real.)
  bossStops(boss) {
    const c = boss.powers?.stranger?.cyclone;
    if (!c?.fakes.length) return null;
    const s = BOSS_POWERS.stranger;
    let memo: { fen: string; held: string[] } | null = null;
    return (move, fen) => {
      if (memo?.fen !== fen) memo = { fen, held: cycloneHeld(c, fen, boss.crowdMoves, s) };
      return memo.held.includes(from(move));
    };
  },
  judge: {
    mustScore: (boss, fen) => burnEscapes(fen, burnSquares(boss), boss.crowdSide),
    offer: (boss, fen) => burnEscapes(fen, burnSquares(boss), boss.crowdSide),
    rank: (boss, top, fen) => burnRanked(top, fen, burnSquares(boss), boss.crowdSide),
    evaluation: (boss, evaluation, fen) => burnJudged(evaluation, fen, burnSquares(boss), boss.crowdSide),
  },
  afterCrowdMove(b, move) {
    strangerBattle.cycloneTaken(b, move);
    strangerBattle.afterCrowdMove(b);
    strangerBattle.stormBurn(b);
  },
  // (His move made the storm's next turn's pick: kept for that turn, checked. His Cyclone's pieces followed.)
  afterBossMove(b, move, extras) {
    strangerBattle.cycloneAfterHis(b, move);
    strangerBattle.afterHisMove(b, extras?.storm ?? null);
  },
  // (The test switch ?power=finisher: the battle starts on FINISHER_TEST, your move first.)
  opening: {
    setUp(b, at) {
      // (Which ultimates this battle brings: his Battle Tower floor's (floorUltimates: Gravity Well then Soul Blade on 20, Soul Blade
      // then the storm or the well from 30, each once) or a test switch's alone (`?power=gravity`, `soulblade`, `storm`); kept in his state
      // from the start, a list's count as ultMax, so solo, the server and a restored battle agree. ultSetUp.)
      const test = b.settings.bossPowerTest;
      const { ultMax, noUlt, ...ult } = ultSetUp(b.settings.towerFloor, test, b.settings.strangerUlts, at.seed);
      // (Which passive: the Cyclone on the floors of his that take it, floorPower, or by the test switch `?power=cyclone`; the switch
      // `?power=frostfire` keeps Frostfire on them, for its tests.)
      const cyclone = test === "cyclone" || (test !== "frostfire" && floorPower(b.settings.towerFloor, "stranger") === "cyclone");
      const mine = ult.ult || ult.ultOrder || cyclone ? { stranger: { ...fresh(), ...ult, ...(cyclone ? { passive: "cyclone" as const } : {}) } } : {};
      const own = { ...mine, ...(ultMax !== undefined ? { ultMax } : {}), ...(noUlt ? { noUlt } : {}) };
      if (test === "cyclone" || test === "soulblade") {
        const fen = (test === "cyclone" ? CYCLONE_TEST : SOUL_TEST)[at.crowdSide];
        const board = newBoard(at.boardId, BOSS_OPENING, 0, at.generation);
        b.boards.set(at.boardId, { ...board, fen, bases: [{ ply: 0, fen }] });
        return own;
      }
      if (!finisherTest(test).on) return own;
      const fen = FINISHER_TEST[at.crowdSide];
      const board = newBoard(at.boardId, BOSS_OPENING, 0, at.generation);
      b.boards.set(at.boardId, { ...board, fen, bases: [{ ply: 0, fen }] });
      return {};
    },
  },
  view: (p) => {
    const st = strangerOf(p);
    return {
      stranger: {
        strike: st.strike ? { ...st.strike } : null,
        burn: st.burn ? { ...st.burn } : null,
        storm: st.storm ? { ...st.storm } : null,
        // (Only the turn's own pick: the next one, made with his move, shows as its turn begins.)
        pick: st.pick && st.pick.turn === p.turn ? { ...st.pick, squares: [...st.pick.squares] } : null,
        scorch: st.scorch ? { at: st.scorch.at, burnt: st.scorch.burnt.map((x) => ({ ...x })) } : null,
        // (The ultimate in play: the next to come, or the one under way; with a floor's list, it moves on as each comes.)
        ...(ultInPlay(p) !== "storm" ? { ult: ultInPlay(p) as "gravity" | "soulblade" } : {}),
        ...(st.well ? { well: { ...st.well, moves: st.well.moves.map((m) => ({ ...m })) } } : {}),
        ...(st.blade ? { blade: { ...st.blade } } : {}),
        // (His Cyclone: never which one is real.)
        ...(st.passive ? { passive: st.passive } : {}),
        ...(st.cyclone ? { cyclone: { at: st.cyclone.at, piece: st.cyclone.piece, from: st.cyclone.from, landed: [...st.cyclone.squares], squares: cycloneSquares(st.cyclone) } } : {}),
        ...(st.gone ? { gone: { ...st.gone, squares: [...st.gone.squares] } } : {}),
      },
    };
  },
};

// ---------------- His part in the match runner ----------------

/** Gravity Well's candidates, worked out once per position (the pick is checked against the same list). */
function wellList(b: Battle): WellCandidate[] {
  const boss = b.state.boss!;
  const fen = boardOf(b).fen;
  // (The held pieces' rule's squares (BossState.heldSafe): those pieces are never pulled.)
  // (And his Cyclone's three, real or fake: the well never pulls them.)
  const held = [...heldNow(boss, fen), ...cycloneSquares(boss.powers?.stranger?.cyclone)];
  const key = `${fen}|${boss.crowdMoves}|${boss.powers!.seed}|${held.join(",")}`;
  const memo = b.memo.get("gravity") as { key: string; list: WellCandidate[] } | undefined;
  if (memo?.key === key) return memo.list;
  const list = wellCandidates(fen, boss.crowdSide, boss.powers!.seed, boss.crowdMoves, held);
  b.memo.set("gravity", { key, list });
  return list;
}

/** Soul Blade's pairs, worked out once per position (the pick is checked against the same list). */
function bladeList(b: Battle): BladeCandidate[] {
  const boss = b.state.boss!;
  const fen = boardOf(b).fen;
  // (Never a piece the held pieces' rule keeps (BossState.heldSafe), nor any of his Cyclone's three, real or fake.)
  const held = [...heldNow(boss, fen), ...cycloneSquares(boss.powers?.stranger?.cyclone)];
  const key = `${fen}|${held.join(",")}`;
  const memo = b.memo.get("soulblade") as { key: string; list: BladeCandidate[] } | undefined;
  if (memo?.key === key) return memo.list;
  const list = bladeCandidates(fen, boss.crowdSide, held, (b.rageRates?.() ?? BOSS_POWERS).stranger);
  b.memo.set("soulblade", { key, list });
  return list;
}

export const strangerBattle = {
  /** The test switch's move (`?power=finisher`, solo): a capture of your most valuable piece that isn't a pawn (nor the king); else null. */
  testMove(b: Battle, allowed: readonly string[] | null): string | null {
    const boss = b.state.boss;
    if (!boss || boss.id !== "stranger" || !finisherTest(b.settings.bossPowerTest).on || !b.bossToMove()) return null;
    const fen = boardOf(b).fen;
    const takes = (allowed ?? legalMoves(fen))
      .map((m) => ({ m, sq: capturedSquare(fen, m) }))
      .map(({ m, sq }) => ({ m, v: sq ? pieceAt(fen, sq) : null }))
      .filter((x) => x.v && x.v.color === boss.crowdSide && x.v.type !== "p" && x.v.type !== "k")
      .sort((a, c) => (VALUE[c.v!.type] ?? 0) - (VALUE[a.v!.type] ?? 0) || (a.m < c.m ? -1 : 1));
    return takes[0]?.m ?? null;
  },

  /**
   * His finisher, as his move is about to show (`move`: the move he plays; him to move): a move that takes a piece of yours that isn't a
   * pawn (nor the king) is shown as his leap onto the board and a finisher on that piece (`finisher`: `square`, `shape`, `pick` from the
   * seed, the same on every device), then the move. The server holds the move for it, solo waits (STRANGER_FX.finisher; the runner's
   * bossMoveMoment). The move itself is an ordinary capture. Marked once a turn (the server asks again as it plays the held move); never
   * once the battle is over. The event carries the move (`move`): the board shows it from the finisher's `gone` beat, so when the held
   * move plays the board already matches it. Returns how long it holds his move (ms: STRANGER_FX.finisher; his block, if any, played in
   * his thinking: strangerTurnMs); 0: none.
   */
  finisher(b: Battle, move: string): number {
    const boss = b.state.boss;
    const p = boss?.powers;
    if (!boss || !p || boss.id !== "stranger" || boss.result || !b.bossToMove() || b.finalGameOver()) return 0;
    if (p.events.some((e) => e.kind === "finisher" && e.turn === p.turn)) return 0;
    // (Not through the quiet around an ultimate, his storm's or Gravity Well's (Eric, Dec 13: "no moves he does while it's still on the
    // board"), nor the turn before it: the capture is a plain move. BOSS_POWERS.ultQuiet.)
    if (calmNow(b, true)) return 0;
    const board = boardOf(b);
    const fen = board.fen;
    if (!legalMoves(fen).includes(move)) return 0;
    const sq = capturedSquare(fen, move);
    const piece = sq ? pieceAt(fen, sq) : null;
    if (!sq || !piece || piece.color !== boss.crowdSide || piece.type === "p" || piece.type === "k") return 0;
    const forced = finisherTest(b.settings.bossPowerTest).kind;
    const pick = forced >= 0 ? forced : Math.floor(powerRoll(p.seed, "finisher", p.turn, sq) * 4096);
    const event: PowerEvent = { kind: "finisher", turn: p.turn, square: sq, shape: piece.type as BalloonShape, pick, move };
    b.state = { ...b.state, boss: { ...boss, powers: { ...p, events: [...p.events, event] } } };
    return STRANGER_FX.finisher;
  },

  /**
   * After the crowd's move with him to move: the strike's tile burns as crowd move `burnAt` lands (frostfireOutcome: the crowd's piece
   * there; a king, his piece or a loss no game can have spared; nothing there, the tile burns empty). A base on the board where it
   * changes it. Nothing once the battle is decided, the game is over on the board, or at the move cap.
   */
  afterCrowdMove(b: Battle): void {
    const boss = b.state.boss;
    const p = boss?.powers;
    if (!boss || !p || boss.id !== "stranger") return;
    const st = strangerOf(p);
    const strike = st.strike;
    if (!strike || boss.crowdMoves !== strike.burnAt) return;
    const board = boardOf(b);
    const over = !!boss.result || b.finalGameOver() || boardEnd(board) !== null || boss.crowdMoves >= b.settings.bossMaxMoves;
    if (over) return;
    const out = frostfireOutcome(board.fen, strike.square);
    const events: PowerEvent[] = [
      {
        kind: "frostfireBurn",
        turn: p.turn,
        square: strike.square,
        ...(out && out.piece !== "k" ? { shape: out.piece as BalloonShape } : {}),
        ...(out?.spared ? { fizzled: [strike.square] } : {}),
      },
    ];
    if (out && !out.spared) {
      const ply = board.history.length;
      b.boards.set(board.id, { ...board, fen: out.fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== ply), { ply, fen: out.fen }] });
    }
    const burn: StrangerState["burn"] = { at: boss.crowdMoves, square: strike.square, ...(out ? { piece: out.piece, side: out.side } : {}), ...(out?.spared ? { spared: true as const } : {}) };
    b.state = { ...b.state, boss: { ...boss, powers: { ...p, stranger: { ...st, strike: null, burn }, events: [...p.events, ...events] } } };
  },

  /** Gravity Well is due: the start of his turn (the crowd has moved), from the warning or the test trigger. */
  wellDue(b: Battle): boolean {
    return wellDue(b.state.boss, (b.rageRates?.() ?? BOSS_POWERS).stranger) && b.bossToMove() && !b.finalGameOver();
  },

  /** Gravity Well's candidate positions (him to move), from the seed and the position now: the same list on the server, the host and in solo. */
  wellCandidates(b: Battle): string[] {
    return wellList(b).map((c) => c.fen);
  },

  /** Gravity Well, from this device's engines (wellFrom: the candidates scored, the pick within the band). */
  async playWell(b: Battle, engines: readonly EngineLike[]): Promise<WellResult> {
    const pick = await wellFrom(engines, boardOf(b).fen, strangerBattle.wellCandidates(b));
    return strangerBattle.applyWell(b, pick?.fen ?? null, pick?.loss ?? null);
  },

  /**
   * Gravity Well lands (from the host's engine online): the pieces where the picked candidate has them (a base on the board: the
   * position changes between moves), or, with no pick (none within the cap, no engine anywhere, or anything that isn't one of the
   * candidates), nothing moves; its scene plays either way. It isn't a move: nothing is scored, fair play never sees it, and he plays
   * his move after it. The meter is spent, for the rest of the battle (`wellMax`).
   */
  applyWell(b: Battle, pick: string | null, loss: number | null = null): WellResult {
    const boss = b.state.boss!;
    const { ultNext: _trigger, ...p } = boss.powers!;
    const board = boardOf(b);
    const picked = (pick && wellList(b).find((c) => c.fen === pick)) || null;
    const result: WellResult = { at: boss.crowdMoves, before: board.fen, moves: picked?.moves ?? [], loss: picked ? loss : null };
    if (picked) {
      const ply = board.history.length;
      // (The side to move's expected score: his, better by the loss (in pawns) when it's known.)
      const expected = loss === null ? board.expected : 1 / (1 + Math.exp(-(logit(Math.min(0.999, Math.max(0.001, board.expected))) + loss * BOSS_POWERS.bouncePawnLogit)));
      b.boards.set(board.id, { ...board, fen: picked.fen, expected, bases: [...(board.bases ?? []).filter((x) => x.ply !== ply), { ply, fen: picked.fen }] });
    }
    b.state = { ...b.state, boss: { ...boss, powers: unleashed({ ...p, ultAt: boss.crowdMoves, stranger: { ...strangerOf(p), well: result }, events: [...p.events, { kind: "gravity", turn: p.turn }] }) } };
    return result;
  },

  /** Soul Blade may come now: the start of his turn, from the warning or the test trigger, and a pair fits (it waits otherwise). */
  bladeDue(b: Battle): boolean {
    return bladeDue(b.state.boss, (b.rageRates?.() ?? BOSS_POWERS).stranger) && b.bossToMove() && !b.finalGameOver() && bladeList(b).length > 0;
  },

  /** Soul Blade's pairs' positions (him to move), from the position now: the same list on the server, the host and in solo. */
  bladeCandidates(b: Battle): string[] {
    return bladeList(b).map((c) => c.fen);
  },

  /**
   * Soul Blade lands (the host's pick online, this device's in solo): his piece and your rook leave the board (a base on the board: the
   * position changes between moves), the pair picked if it's on the list, else the first on it (no engine answer, an old tab, a cheat).
   * It isn't a move: nothing is scored, fair play never sees it, and he plays his move after it. His material no longer counts his piece,
   * so his meter never reads it as a loss; the meter is spent for the rest of the battle (`bladeMax`). Null: no pair fits now (it waits).
   */
  applyBlade(b: Battle, pick: string | null): BladeResult | null {
    const boss = b.state.boss!;
    const list = bladeList(b);
    const picked = (pick && list.find((c) => c.fen === pick)) || list[0];
    if (!picked) return null;
    const { ultNext: _trigger, ...p } = boss.powers!;
    const board = boardOf(b);
    const ply = board.history.length;
    b.boards.set(board.id, { ...board, fen: picked.fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== ply), { ply, fen: picked.fen }] });
    const result: BladeResult = { at: boss.crowdMoves, before: board.fen, minor: picked.minor, piece: picked.piece, rook: picked.rook };
    const event: PowerEvent = { kind: "soulblade", turn: p.turn, square: picked.minor, shape: picked.piece, squares: [picked.minor, picked.rook], pick: Math.floor(powerRoll(p.seed, "soulblade", boss.crowdMoves) * 4096) };
    const material = p.material - (PIECE_VALUE[picked.piece] ?? 0);
    b.state = { ...b.state, boss: { ...boss, powers: unleashed({ ...p, material, ultAt: boss.crowdMoves, stranger: { ...strangerOf(p), blade: result }, events: [...p.events, event] }) } };
    return result;
  },

  /**
   * The Cyclone's piece and squares now (cycloneOptions, from the seed and the position), worked out once per position: what the host's
   * engines are asked, and the list their answer is checked against. Null: no piece fit.
   */
  cycloneAsk(b: Battle): CycloneAsk | null {
    const boss = b.state.boss!;
    const fen = boardOf(b).fen;
    const key = `${fen}|${boss.crowdMoves}|${boss.powers!.seed}`;
    const memo = b.memo.get("cyclone") as { key: string; ask: CycloneAsk | null } | undefined;
    if (memo?.key === key) return memo.ask;
    const ask = cycloneOptions(fen, boss.powers!.seed, boss.crowdMoves, (b.rageRates?.() ?? BOSS_POWERS).stranger);
    b.memo.set("cyclone", { key, ask });
    return ask;
  },

  /**
   * His Cyclone is due: a battle that brings it, the start of his turn, after crowd move `cycloneFrom` or later (the test switch: his
   * first turn) and `cycloneEvery` after the last began, fewer than `cycloneMax` so far, no fakes of his on the board, a piece fit for
   * it, and room before the move cap for its hold (its fakes never stand as the battle ends). The quiet around an ultimate holds it
   * (the runner's dueStep: it isn't his ultimate).
   */
  cycloneDue(b: Battle): boolean {
    const boss = b.state.boss;
    const p = boss?.powers;
    if (!boss || !p || boss.id !== "stranger" || boss.result || !cycloneBattle(p) || !b.bossToMove() || b.finalGameOver()) return false;
    const st = strangerOf(p);
    const s = (b.rageRates?.() ?? BOSS_POWERS).stranger;
    const test = b.settings.bossPowerTest === "cyclone";
    if (st.cyclone || (st.cyclones ?? 0) >= Math.round(s.cycloneMax)) return false;
    if (boss.crowdMoves < Math.max(test ? 1 : s.cycloneFrom, st.cycloneNext ?? 0)) return false;
    if (boss.crowdMoves + Math.max(1, Math.round(s.cycloneHold)) > b.settings.bossMaxMoves) return false;
    return !!strangerBattle.cycloneAsk(b);
  },

  /**
   * His Cyclone lands (the host's scores online, checked against the ask: cycloneCheck; this device's in solo): the piece on its three
   * squares (pickCyclone; cycloneFen: a base on the board), which one is real kept in his state alone, never in the view. His material
   * counts the fakes for as long as they stand, so taking one costs him nothing on his meter. No answer, or one off the list: nothing
   * comes, and it may next turn. Returns what every device may see of it (its moment plays), or null.
   */
  applyCyclone(b: Battle, answer: string | null): CycloneView | null {
    const boss = b.state.boss!;
    const p = boss.powers!;
    const st = strangerOf(p);
    const s = (b.rageRates?.() ?? BOSS_POWERS).stranger;
    const board = boardOf(b);
    const test = b.settings.bossPowerTest === "cyclone";
    const ask = strangerBattle.cycloneAsk(b);
    const scores = ask ? cycloneCheck(answer, ask) : null;
    // (Which one is real: the server's draw from the battle's seed, which never leaves it; the test switch's stays put.)
    const pick = ask && scores ? pickCyclone(ask.from, scores, s, test ? null : powerRoll(p.seed, "cyclone-real", boss.crowdMoves)) : null;
    const fen = ask && pick ? cycloneFen(board.fen, ask.from, pick.squares) : null;
    if (!ask || !pick || !fen) {
      b.state = { ...b.state, boss: { ...boss, powers: { ...p, stranger: { ...st, cycloneNext: boss.crowdMoves + 1 } } } };
      return null;
    }
    const ply = board.history.length;
    b.boards.set(board.id, { ...board, fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== ply), { ply, fen }] });
    const cyclone: CycloneState = { at: boss.crowdMoves, piece: ask.piece, from: ask.from, squares: [...pick.squares], real: pick.real, fakes: pick.squares.filter((sq) => sq !== pick.real).sort() };
    const every = test ? Math.round(s.cycloneHold) + 1 : Math.round(s.cycloneEvery);
    const event: PowerEvent = { kind: "cyclone", turn: p.turn, square: ask.from, shape: ask.piece as BalloonShape, squares: [...pick.squares] };
    const material = p.material + cyclone.fakes.length * (PIECE_VALUE[ask.piece] ?? 0);
    b.state = { ...b.state, boss: { ...boss, powers: { ...p, material, stranger: { ...st, cyclone, cyclones: (st.cyclones ?? 0) + 1, cycloneNext: boss.crowdMoves + every, gone: null }, events: [...p.events, event] } } };
    return { at: cyclone.at, piece: cyclone.piece, from: cyclone.from, landed: [...cyclone.squares], squares: cycloneSquares(cyclone) };
  },

  /**
   * After the crowd's move (`move`): a fake of his Cyclone it took vanishes in a poof, his line said (`cyclonePoof`: its square, its kind,
   * the line's pick from the seed), and his material no longer counts it; the real one taken is an ordinary capture, and then the fakes
   * left vanish at once (`cycloneGone`, the start of his turn), when the position allows it (cycloneVanish), else after his move.
   */
  cycloneTaken(b: Battle, move: string | null): void {
    const boss = b.state.boss;
    const p = boss?.powers;
    const c = p?.stranger?.cyclone;
    if (!boss || !p || boss.id !== "stranger" || !c) return;
    const value = PIECE_VALUE[c.piece] ?? 0;
    const sq = move ? to(move) : null;
    let next: CycloneState = c;
    let material = p.material;
    const events: PowerEvent[] = [];
    if (sq && c.fakes.includes(sq)) {
      next = { ...c, fakes: c.fakes.filter((x) => x !== sq) };
      material -= value;
      events.push({ kind: "cyclonePoof", turn: p.turn, square: sq, shape: c.piece as BalloonShape, pick: Math.floor(powerRoll(p.seed, "cyclone-poof", boss.crowdMoves) * 4096) });
    } else if (sq && c.real === sq) next = { ...c, real: null };
    if (next === c) return;
    const board = boardOf(b);
    let kept: CycloneState | null = next.fakes.length ? next : null;
    if (kept && !kept.real && !b.finalGameOver() && boardEnd(board) === null) {
      const after = cycloneVanish(board.fen, kept.fakes);
      if (after) {
        const ply = board.history.length;
        if (after !== board.fen) b.boards.set(board.id, { ...board, fen: after, bases: [...(board.bases ?? []).filter((x) => x.ply !== ply), { ply, fen: after }] });
        material -= kept.fakes.length * value;
        events.push({ kind: "cycloneGone", turn: p.turn, squares: [...kept.fakes], shape: kept.piece as BalloonShape });
        kept = null;
      }
    }
    const st = strangerOf(p);
    b.state = { ...b.state, boss: { ...boss, powers: { ...p, material, stranger: { ...st, cyclone: kept }, events: [...p.events, ...events] } } };
  },

  /**
   * After his move (`move`): the Cyclone's pieces follow it (the real one moved: its hold is over; a fake moved, in danger or as his only
   * move, stays a fake on its new square). Once the hold is over (`cycloneHold` of his turns), the real one has moved or been taken, the fakes left vanish (cycloneVanish;
   * `gone`, its poof as the crowd's turn begins), or wait for the next chance when the position doesn't allow it yet.
   */
  cycloneAfterHis(b: Battle, move: string): void {
    const boss = b.state.boss;
    const p = boss?.powers;
    const c = p?.stranger?.cyclone;
    if (!boss || !p || boss.id !== "stranger" || !c) return;
    const s = (b.rageRates?.() ?? BOSS_POWERS).stranger;
    const f = from(move);
    const t = to(move);
    let next: CycloneState = c;
    if (c.real === f) next = { ...c, real: t, moved: true };
    else if (c.fakes.includes(f)) next = { ...c, fakes: c.fakes.map((x) => (x === f ? t : x)).sort() };
    const board = boardOf(b);
    const over = !!next.moved || !next.real || boss.crowdMoves >= c.at + Math.max(1, Math.round(s.cycloneHold)) - 1;
    const st = strangerOf(p);
    if (!over || !next.fakes.length || b.finalGameOver() || boardEnd(board) !== null) {
      if (next !== c) b.state = { ...b.state, boss: { ...boss, powers: { ...p, stranger: { ...st, cyclone: next.fakes.length ? next : null } } } };
      return;
    }
    const after = cycloneVanish(board.fen, next.fakes);
    if (!after) {
      b.state = { ...b.state, boss: { ...boss, powers: { ...p, stranger: { ...st, cyclone: next } } } };
      return;
    }
    const ply = board.history.length;
    if (after !== board.fen) b.boards.set(board.id, { ...board, fen: after, bases: [...(board.bases ?? []).filter((x) => x.ply !== ply), { ply, fen: after }] });
    const material = p.material - next.fakes.length * (PIECE_VALUE[c.piece] ?? 0);
    b.state = { ...b.state, boss: { ...boss, powers: { ...p, material, stranger: { ...st, cyclone: null, gone: { at: boss.crowdMoves, turn: turnOf(boss), squares: [...next.fakes], piece: c.piece } } } } };
  },

  /** The storm's ask with his move now (the boss request's `storm`; solo's own), or null: none wanted (stormWanted). */
  stormAsk(b: Battle): StormAsk | null {
    const boss = b.state.boss;
    if (!boss || !b.bossToMove() || b.finalGameOver()) return null;
    return stormWanted(boss, (b.rageRates?.() ?? BOSS_POWERS).stranger);
  },

  /**
   * After his move (`code`: the storm's pick for the crowd's next turn, the host's answer online, this device's solo: stormCode's): when
   * the next turn is one of his storm's (stormWanted), the pick kept for it, checked by the rules on the position now (stormCheck); none,
   * or refused: that turn is calm (its kind kept, nothing frozen or marked).
   */
  afterHisMove(b: Battle, code: string | null): void {
    const boss = b.state.boss;
    const p = boss?.powers;
    if (!boss || !p || boss.id !== "stranger") return;
    const s = (b.rageRates?.() ?? BOSS_POWERS).stranger;
    const ask = stormWanted(boss, s);
    if (!ask) return;
    const fen = boardOf(b).fen;
    const ok = sideToMove(fen) === boss.crowdSide ? stormCheck(fen, ask.kind, code, s) : null;
    const pick: NonNullable<StrangerState["pick"]> = ok ? { turn: turnOf(boss), kind: ask.kind, ...ok } : { turn: turnOf(boss), kind: ask.kind, squares: [], calm: true };
    b.state = { ...b.state, boss: { ...boss, powers: { ...p, stranger: { ...strangerOf(p), pick } } } };
  },

  /**
   * After the crowd's move on a fire turn of the storm (crowd move `pick.turn`): each marked square burns the crowd's piece on it (burnAll:
   * a king, his piece or a loss no game can have spared); `stormBurn` as his turn begins, a base on the board where it changed it.
   * Nothing once the battle is decided, the game is over on the board, or at the move cap.
   */
  stormBurn(b: Battle): void {
    const boss = b.state.boss;
    const p = boss?.powers;
    if (!boss || !p || boss.id !== "stranger") return;
    const st = strangerOf(p);
    const pick = st.pick;
    if (!pick || pick.kind !== "fire" || pick.turn !== boss.crowdMoves || !pick.squares.length || !stormOn(st, pick.turn)) return;
    const board = boardOf(b);
    if (boss.result || b.finalGameOver() || boardEnd(board) !== null || boss.crowdMoves >= b.settings.bossMaxMoves) return;
    const out = burnAll(board.fen, pick.squares);
    if (out.fen !== board.fen) {
      const ply = board.history.length;
      b.boards.set(board.id, { ...board, fen: out.fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== ply), { ply, fen: out.fen }] });
    }
    const spared = out.burnt.filter((x) => x.spared).map((x) => x.square);
    const event: PowerEvent = { kind: "stormBurn", turn: p.turn, squares: [...pick.squares], ...(spared.length ? { fizzled: spared } : {}) };
    b.state = { ...b.state, boss: { ...boss, powers: { ...p, stranger: { ...st, scorch: { at: boss.crowdMoves, burnt: out.burnt } }, events: [...p.events, event] } } };
  },
};

/** His events for a turn (the sims and tests read them). */
export const strangerEvents = (events: readonly PowerEvent[]) => events.filter((e) => ["frostfire", "frostfireBurn", "finisher", "storm", "stormIce", "stormFire", "stormBurn", "gravity", "soulblade", "cyclone", "cyclonePoof", "cycloneGone"].includes(e.kind));
