/**
 * The Dice Block (Eric, Dec 6; docs/decisions/2026-12-06-dice-block.md; numbers: TOWER_SHOP.dice; the roll: core tower-dice.ts).
 *
 * You roll it from the God King's menu on your turn (never in check, once a floor). The roll is drawn as you tap (rollDice: core
 * diceDraw from the floor's dice seed, the server's, over what can land now) and kept in the match's state (MatchState.towerItems'
 * `roll`). Your turn as dealt is set aside and the roll lands as a step of the battle as your turn begins again (the runner's own step,
 * after any boss's and the piece items': MatchRunner.dueStep), so it runs as every step does: solo on this device's engines, a party
 * floor's room asking its host (answerStep by the kind `towerDice`; the server lands only one of its own candidates, anything else the
 * first). Then your turn is dealt again, with its full clock: the roll doesn't use your move.
 *
 * What it can do (Eric's rule: "the player never places anything"; every square and target is the engine's):
 * - **A piece face** (pawn, knight, bishop, rook, queen): the piece lands as a base on the board, on your ranks 2 to 4 (a pawn) or your
 *   half (the rest), on a square that passes the piece items' guards (pieceCandidates). The engine takes the gain in
 *   TOWER_SHOP.pieces.swing nearest its target (a whole piece reads as more than that, so it takes the square worth least).
 * - **A boss move cast for you** (TOWER_SHOP.dice.moves): a hold (Freeze, Moonbeam, Rapid Fire, Super Freeze, Moonbeam Flurry): his
 *   pieces can't move for that many of his moves (the board layer's held marks, binding the bosses), the engine choosing the pieces his
 *   best move needs; and, as the held pieces' rule does for yours (Eric, Dec 4: "you can't just freeze your queen and then take it for
 *   free"), a held piece of his that isn't a pawn can't be taken by your moves while it's held (a shield binding you). Or a board edit
 *   (Tusks, Gnaw, Leapfrog, Lasso Drag), landing as a base, the engine aiming for its gain band.
 */
import {
  BOSS_POWERS,
  DICE_ITEM,
  DICE_PIECE,
  DICE_FACES,
  DICE_MOVES,
  TOWER_SHOP,
  diceDraw,
  diceMove,
  isDiceFace,
  isDiceMove,
  type DiceCan,
  type DiceFace,
  type DiceMoveId,
  type DiceRoll,
  type MatchState,
  type TowerItemPlay,
} from "@chessroyale/core";
import { gameEnd, inCheck, legalMoves, mateInOne, pieceAt, sideToMove } from "./rules.ts";
import { stockfishRefuses } from "./uci.ts";
import { editedFen } from "./bosses/alfil.ts";
import { PIECE_VALUE, gridAttackers, gridHanging, gridOf, type Grid } from "./bosses/grid.ts";
import { other, pickOf, powerRoll, type Battle, type BossStep, type Side, type StepPick } from "./bosses/base.ts";
import type { BoardLayer, LayerMarks, PieceMark, SquareMark } from "./board-layer.ts";
import { ITEM_BEATS, NO_MARKS, itemScores, marksKey, marksOf, offLimits, pickItem, type ItemEnv, type ItemMarks } from "./tower-items.ts";
import type { EngineLike } from "./runner.ts";

/** The step's kind (BossStep.kind; the request's `step.kind` online: answerStep finds it by this). */
export const DICE_STEP = "towerDice";

/**
 * The roll's moment, beat by beat (ms into it; nobody's clock runs; the mockup's motion, TOWER_SHOP.dice.beats): the cube pops in
 * (`popMs`) and tumbles until `landAt`, lands with a squash, its face lights and its ribbon shows. A piece face: at `dropAt` the cube
 * goes and the piece falls onto its square (`fallMs`, the item landing's drop), the board holding until `piece`. A boss move: at
 * `reelAt` the cube goes and the reel opens in the middle of the screen, shuffles every move in the pool and stops on the one drawn at
 * `stopAt`; its line shows, and at `castAt` the reel goes and the move shows on the board, holding until `cast`.
 */
export const DICE_BEATS = (() => {
  const { popMs, tumbleMs, landMs, reelMs } = TOWER_SHOP.dice.beats;
  const landAt = popMs + tumbleMs;
  const dropAt = landAt + landMs;
  const reelAt = dropAt;
  const stopAt = reelAt + reelMs;
  const castAt = stopAt + 1200;
  return { popMs, tumbleMs, landAt, dropAt, fallMs: ITEM_BEATS.fallMs, piece: dropAt + ITEM_BEATS.fallMs + 800, reelAt, stopAt, castAt, cast: castAt + 1400 } as const;
})();
/** How long each of its moments holds the screen (POWER_FX in boss-timing.ts). */
export const DICE_FX = { dice: DICE_BEATS.piece, diceCast: DICE_BEATS.cast } as const;

const FILES = "abcdefgh";
const fileOf = (sq: string) => sq.charCodeAt(0) - 97;
const rankOf = (sq: string) => Number(sq[1]);
const square = (f: number, r: number) => `${FILES[f]}${r}`;
const onBoard = (f: number, r: number) => f >= 0 && f < 8 && r >= 1 && r <= 8;
const letter = (side: Side, type: string) => (side === "w" ? type.toUpperCase() : type);
/** Your rank (1 your back rank) of a board rank, for `side`. */
const mine = (side: Side, r: number) => (side === "w" ? r : 9 - r);
/** One square forward for `side`. */
const ahead = (side: Side) => (side === "w" ? 1 : -1);

/** The roll's own random numbers: the same on every device (powerRoll on the floor's seed). */
const roll = (seed: number, ...parts: (string | number)[]) => powerRoll(seed, "dice", ...parts);

/** A piece on `sq` hangs: attacked by a cheaper piece, or attacked and undefended (the piece items' rule). */
function hangs(g: Grid, sq: string): boolean {
  const c = g.get(sq);
  if (!c) return false;
  const side: Side = c === c.toUpperCase() ? "w" : "b";
  const att = gridAttackers(g, sq, other(side));
  if (!att.length) return false;
  const v = PIECE_VALUE[c.toLowerCase()]!;
  return att.some((a) => PIECE_VALUE[g.get(a)!.toLowerCase()]! < v) || !gridAttackers(g, sq, side).length;
}

/** The side to move has a legal move. */
function hasMove(fen: string): boolean {
  try {
    return legalMoves(fen).length > 0;
  } catch {
    return false;
  }
}

/**
 * A position after a board edit for you (`before`, `after`: you to move in both) is one the roll may land: the engine reads it, your
 * pieces in the air counted (`aloft`: no check on his king, never more pieces than promotions could make once they land), you're not in
 * check and have a move, the game goes on (no dead draw), no more of your material hangs than before, the pieces it put down (`placed`)
 * don't hang, and it leaves no mate in one that wasn't there.
 */
function editOk(before: string, after: string, crowd: Side, placed: readonly string[], aloft: readonly string[]): boolean {
  if (stockfishRefuses(after, aloft)) return false;
  try {
    if (inCheck(after) || !hasMove(after) || gameEnd(after, [])) return false;
  } catch {
    return false;
  }
  const g0 = gridOf(before);
  const g = gridOf(after);
  if (gridHanging(g, crowd) > gridHanging(g0, crowd)) return false;
  if (placed.some((sq) => hangs(g, sq))) return false;
  // (The position before is the same for every candidate: its own mate in one is looked at only when the edit leaves one.)
  return !mateInOne(after) || !!mateInOne(before);
}

/** `limit` of `items` in a seeded order (each its own roll), as the piece items take their looks. */
function seeded<T>(items: readonly T[], key: (t: T) => string, seed: number, at: number, what: string, limit = Infinity): T[] {
  return items
    .map((t) => ({ t, r: roll(seed, what, at, key(t)) }))
    .sort((a, b) => a.r - b.r)
    .slice(0, limit)
    .map((x) => x.t);
}

// ---------------- The piece faces ----------------

/** The empty squares a piece face may land on: a pawn on your ranks 2 to 4, a knight, bishop, rook or queen on your half (ranks 1 to 4). */
function pieceSquares(piece: string, g: Grid, crowd: Side): string[] {
  const out: string[] = [];
  for (const f of FILES)
    for (let r = 1; r <= 8; r++) {
      const sq = `${f}${r}`;
      const m = mine(crowd, r);
      if (!g.has(sq) && m <= 4 && (piece !== "p" || m >= 2)) out.push(sq);
    }
  return out;
}

/**
 * The positions a piece face may land as (you to move in each), up to `limit` (the looks; 1: is there any), in a seeded order: its
 * squares nothing holds (`marks`: no boss's mark, nothing hidden or tracked) that pass the edit guards (editOk: the piece not left
 * hanging, never a ninth pawn or a third knight the engine would refuse, your pieces in the air counted, ...).
 */
export function pieceCandidates(face: DiceFace, fen: string, crowd: Side, seed: number, at: number, marks: ItemMarks = NO_MARKS, limit: number = TOWER_SHOP.dice.looks): string[] {
  const piece = DICE_PIECE[face];
  if (!piece) return [];
  const g0 = gridOf(fen);
  const out: string[] = [];
  for (const sq of seeded(pieceSquares(piece, g0, crowd), (s) => s, seed, at, face)) {
    if (offLimits(marks, sq)) continue;
    const g = new Map(g0);
    g.set(sq, letter(crowd, piece));
    const after = editedFen(fen, g);
    if (!editOk(fen, after, crowd, [sq], marks.aloft)) continue;
    out.push(after);
    if (out.length >= limit) break;
  }
  return out;
}

// ---------------- The boss moves: board edits ----------------

/** Tusks (Alfil's, cast for you): two of your pawns (none hidden) fuse into a bishop on either one's square. */
function tusksEdits(fen: string, g0: Grid, crowd: Side, hidden: ReadonlySet<string>): { fen: string; placed: string[] }[] {
  const pawns = [...g0].filter(([sq, c]) => c === letter(crowd, "p") && !hidden.has(sq)).map(([sq]) => sq).sort();
  const out: { fen: string; placed: string[] }[] = [];
  for (let i = 0; i < pawns.length; i++)
    for (let j = i + 1; j < pawns.length; j++)
      for (const at of [pawns[i]!, pawns[j]!]) {
        const g = new Map(g0);
        g.delete(pawns[i]!);
        g.delete(pawns[j]!);
        g.set(at, letter(crowd, "b"));
        out.push({ fen: editedFen(fen, g), placed: [at] });
      }
  return out;
}

/**
 * Gnaw (Timber's, cast for you): one of his pawns (none hidden or tracked) is eaten (never one whose going opens a line onto his king: the
 * engine refuses that).
 */
function gnawEdits(fen: string, g0: Grid, crowd: Side, hidden: ReadonlySet<string>): { fen: string; placed: string[] }[] {
  return [...g0]
    .filter(([sq, c]) => c === letter(other(crowd), "p") && !hidden.has(sq))
    .map(([sq]) => {
      const g = new Map(g0);
      g.delete(sq);
      return { fen: editedFen(fen, g), placed: [] };
    });
}

/**
 * Leapfrog (Chub & Chirp's, cast for you): a pawn of yours nose to nose with one of his hops over it to the empty square beyond (never onto
 * the last rank; none of the three squares hidden or tracked, nor the one beyond marked).
 */
function leapfrogEdits(fen: string, g0: Grid, crowd: Side, marks: ItemMarks): { fen: string; placed: string[] }[] {
  const out: { fen: string; placed: string[] }[] = [];
  const d = ahead(crowd);
  for (const [sq, c] of g0) {
    if (c !== letter(crowd, "p") || marks.hidden.has(sq)) continue;
    const f = fileOf(sq);
    const r = rankOf(sq);
    if (!onBoard(f, r + 2 * d) || mine(crowd, r + 2 * d) >= 8) continue;
    if (g0.get(square(f, r + d)) !== letter(other(crowd), "p") || marks.hidden.has(square(f, r + d))) continue;
    const to = square(f, r + 2 * d);
    if (g0.has(to) || offLimits(marks, to)) continue;
    const g = new Map(g0);
    g.delete(sq);
    g.set(to, c);
    out.push({ fen: editedFen(fen, g), placed: [to] });
  }
  return out;
}

/**
 * Lasso Drag (Wrangler's, cast for you): one of his pieces (not his king or a pawn; none hidden or tracked) dragged one square to an empty
 * square beside it (not marked, hidden or tracked).
 */
function dragEdits(fen: string, g0: Grid, crowd: Side, marks: ItemMarks): { fen: string; placed: string[] }[] {
  const out: { fen: string; placed: string[] }[] = [];
  for (const [sq, c] of g0) {
    if ((c === c.toUpperCase()) !== (other(crowd) === "w") || "kp".includes(c.toLowerCase()) || marks.hidden.has(sq)) continue;
    for (let df = -1; df <= 1; df++)
      for (let dr = -1; dr <= 1; dr++) {
        const f = fileOf(sq) + df;
        const r = rankOf(sq) + dr;
        if ((!df && !dr) || !onBoard(f, r)) continue;
        const to = square(f, r);
        if (g0.has(to) || offLimits(marks, to)) continue;
        const g = new Map(g0);
        g.delete(sq);
        g.set(to, c);
        out.push({ fen: editedFen(fen, g), placed: [] });
      }
  }
  return out;
}

/**
 * A board edit's candidates (you to move in each), up to `limit`, in a seeded order, each leaving be what the side's powers hold (`marks`)
 * and passing the edit guards (editOk). Empty: it can't land now.
 */
export function editCandidates(move: DiceMoveId, fen: string, crowd: Side, seed: number, at: number, marks: ItemMarks = NO_MARKS, limit: number = TOWER_SHOP.dice.looks): string[] {
  const g0 = gridOf(fen);
  const all =
    move === "tusks"
      ? tusksEdits(fen, g0, crowd, marks.hidden)
      : move === "gnaw"
        ? gnawEdits(fen, g0, crowd, marks.hidden)
        : move === "leapfrog"
          ? leapfrogEdits(fen, g0, crowd, marks)
          : move === "drag"
            ? dragEdits(fen, g0, crowd, marks)
            : [];
  const out: string[] = [];
  for (const e of seeded(all, (x) => x.fen, seed, at, move)) {
    if (out.includes(e.fen) || !editOk(fen, e.fen, crowd, e.placed, marks.aloft)) continue;
    out.push(e.fen);
    if (out.length >= limit) break;
  }
  return out;
}

// ---------------- The boss moves: holds ----------------

/** The position as if he were to move now (the side to move flipped, no en passant), for his best move's look; null: not one a game can have. */
export function hisTurnFen(fen: string): string | null {
  const parts = fen.split(" ");
  parts[1] = parts[1] === "w" ? "b" : "w";
  parts[3] = "-";
  const out = parts.join(" ");
  return stockfishRefuses(out) ? null : out;
}

/**
 * His pieces a hold may take (not his king; none a boss hides or tracks: `hidden`), that have a move to make if it were his turn (a held
 * piece with none holds nothing), most valuable first, seeded among equals.
 */
function holdable(fen: string, crowd: Side, seed: number, at: number, hidden: ReadonlySet<string>): string[] {
  const his = hisTurnFen(fen);
  if (!his) return [];
  let moves: string[];
  try {
    moves = legalMoves(his);
  } catch {
    return [];
  }
  const movers = new Set(moves.map((m) => m.slice(0, 2)));
  const g = gridOf(fen);
  return [...g]
    .filter(([sq, c]) => movers.has(sq) && !hidden.has(sq) && c.toLowerCase() !== "k" && (c === c.toUpperCase()) === (other(crowd) === "w"))
    .map(([sq, c]) => ({ sq, v: PIECE_VALUE[c.toLowerCase()]!, r: roll(seed, "hold", at, sq) }))
    .sort((a, b) => b.v - a.v || a.r - b.r)
    .map((x) => x.sq);
}

/** The 3 x 3 block around `center` (its squares on the board). */
const block = (center: string): string[] => {
  const out: string[] = [];
  for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) if (onBoard(fileOf(center) + df, rankOf(center) + dr)) out.push(square(fileOf(center) + df, rankOf(center) + dr));
  return out;
};

/**
 * A hold's candidates, each the squares of the pieces it would hold, joined by commas: Freeze one of his `of` most valuable pieces that
 * can move, Moonbeam any one, Rapid Fire and the Flurry his `count` most valuable (one candidate), Super Freeze every piece of his in a
 * 3 x 3 block holding two or more (most first); never a piece a boss hides or tracks (`marks.hidden`). Empty: it can't land now.
 */
export function holdCandidates(move: DiceMoveId, fen: string, crowd: Side, seed: number, at: number, marks: ItemMarks = NO_MARKS): string[] {
  const h = diceMove(move).hold;
  if (!h) return [];
  const pieces = holdable(fen, crowd, seed, at, marks.hidden);
  if (!pieces.length) return [];
  if (h.block) {
    const sets = new Map<string, number>();
    for (let f = 1; f <= 6; f++)
      for (let r = 2; r <= 7; r++) {
        const inBlock = block(square(f, r));
        const held = pieces.filter((sq) => inBlock.includes(sq)).sort();
        if (held.length >= 2) sets.set(held.join(","), held.length);
      }
    return [...sets].sort((a, b) => b[1] - a[1] || roll(seed, "block", at, a[0]) - roll(seed, "block", at, b[0])).map(([k]) => k);
  }
  const top = pieces.slice(0, h.of);
  if (h.count === 1) return top;
  return [top.slice(0, h.count).sort().join(",")];
}

// ---------------- What can land now ----------------

/** What a step reads of the battle: what the side's powers hold (ItemMarks: their square marks, what they hide or track, your pieces in the air). */
export type DiceEnv = ItemEnv;

/** A move's candidates now (an edit's positions, a hold's piece sets), up to `limit`. */
export function moveCandidates(move: DiceMoveId, fen: string, crowd: Side, seed: number, at: number, marks: ItemMarks = NO_MARKS, limit?: number): string[] {
  return diceMove(move).hold ? holdCandidates(move, fen, crowd, seed, at, marks) : editCandidates(move, fen, crowd, seed, at, marks, limit);
}

/** The faces and boss moves that can land now (you to move in `fen`): each with a candidate. The boss face, with any move that can. */
export function diceCan(fen: string, crowd: Side, seed: number, at: number, marks: ItemMarks = NO_MARKS): DiceCan {
  const moves = DICE_MOVES.filter((m) => moveCandidates(m, fen, crowd, seed, at, marks, 1).length > 0);
  const faces = DICE_FACES.filter((f) => (f === "boss" ? moves.length > 0 : pieceCandidates(f, fen, crowd, seed, at, marks, 1).length > 0));
  return { faces, moves };
}

// ---------------- The holds on the board (the board layer's marks) ----------------

/** The squares a hold caught, with the codes of the pieces there (color then role, "bq"): a mark binds only while that piece stands there. */
const caught = (r: DiceRoll): { square: string; code: string }[] => (r.done?.squares ?? []).map((square, i) => ({ square, code: r.done?.pieces?.[i] ?? "" }));

/**
 * A caught piece still stands where the hold caught it (`fen`: the position; `history`: the board's moves): its piece there, and no move
 * since the hold landed (the roll's `done.ply`) has left that square or landed on it. A hold lets go for good once its piece is gone (as
 * Ginger's freeze does): another piece of the same kind that comes there is never held (the review of #1305, m1: his other knight
 * retaking on the held knight's square).
 */
function stillCaught(r: DiceRoll, c: { square: string; code: string }, fen: string, history: readonly string[]): boolean {
  const p = pieceAt(fen, c.square);
  if (!p || `${p.color}${p.type}` !== c.code) return false;
  const since = r.done?.ply;
  return since === undefined || !history.slice(since).some((m) => m.slice(0, 2) === c.square || m.slice(2, 4) === c.square);
}

/**
 * The holds' marks now (`crowdMoves`: your moves made; `fen`: the position; `history`: its board's moves): for every roll that landed a
 * hold, rolled on your turn `at` and lasting `moves` of his moves, each piece it caught (still on its square: stillCaught): held (binding
 * the bosses) through his moves after your moves at+1 to at+moves, and, a piece that isn't a pawn, shielded from your captures (binding
 * you) on your turns after them (the held pieces' rule, as it stands for yours). Null: none.
 */
export function diceMarks(items: readonly HoldItem[] | undefined, crowdMoves: number, fen: string, history: readonly string[] = []): LayerMarks | null {
  const pieces: PieceMark[] = [];
  const squares: SquareMark[] = [];
  for (const it of items ?? []) {
    // (Roadblock (v2, Dec 7; chess tower-uses.ts): his best move's square barred to the bosses for TOWER_SHOP.roadblockMoves of their moves.)
    const block = roadblockOf(it, crowdMoves);
    if (block) squares.push({ square: block, kind: "roadblock", noLand: true, binds: "bosses", by: "tower" });
    const r = rollOf(it);
    if (!r?.done || !isDiceMove(r.move)) continue;
    const def = diceMove(r.move);
    const h = def.hold;
    if (!h || crowdMoves < r.at || crowdMoves > r.at + h.moves) continue;
    for (const c of caught(r)) {
      if (!stillCaught(r, c, fen, history)) continue;
      pieces.push({ square: c.square, kind: h.kind, held: true, binds: "bosses", by: def.boss });
      if (c.code[1] !== "p" && crowdMoves > r.at) pieces.push({ square: c.square, kind: h.kind, shieldFrom: "all", binds: "crowd", by: def.boss });
    }
  }
  return pieces.length || squares.length ? { ...(pieces.length ? { pieces } : {}), ...(squares.length ? { squares } : {}) } : null;
}

/** A floor's item as the holds read it: a Dice Block's roll, or (v2) a Freeze or Roadblock used and landed (chess tower-uses.ts). */
export type HoldItem = Pick<TowerItemPlay, "roll"> & Partial<Pick<TowerItemPlay, "item" | "used" | "hold">>;

/**
 * An item's hold as a Dice Block's roll reads (v2, Dec 7): its roll, or a Freeze item's hold as the Dice Block's Freeze would have landed it
 * (the same look, length and shield: TOWER_SHOP.dice.moves.freeze), so every reader of the holds reads both.
 */
function rollOf(it: HoldItem): DiceRoll | undefined {
  if (it.roll) return it.roll;
  if (it.item !== "freeze" || !it.used || !it.hold?.squares.length) return undefined;
  return { at: it.used.at, can: { faces: [], moves: [] }, face: "boss", move: "freeze", done: { squares: it.hold.squares, pieces: it.hold.pieces ?? [], ply: it.hold.ply } };
}

/** Roadblock's barred square while it lasts (your moves made `crowdMoves`), or null. */
function roadblockOf(it: HoldItem, crowdMoves: number): string | null {
  if (it.item !== "roadblock" || !it.used || !it.hold?.squares.length) return null;
  return crowdMoves >= it.used.at && crowdMoves <= it.used.at + TOWER_SHOP.roadblockMoves ? it.hold.squares[0]! : null;
}

/**
 * Roadblock's square for the screens (its barrier), or null: from its landing until the bosses' move it bars is made (`hisTurn`: the bosses
 * to move now), never on your turn after it (the mark still stands then, binding nobody).
 */
export function roadblockSquare(items: readonly HoldItem[] | undefined, crowdMoves: number, hisTurn: boolean): string | null {
  for (const it of items ?? []) {
    const sq = roadblockOf(it, crowdMoves);
    if (sq && (crowdMoves < it.used!.at + TOWER_SHOP.roadblockMoves || hisTurn)) return sq;
  }
  return null;
}

/**
 * The squares the holds draw on now, and each one's look (`kind`), for the screens: every piece a hold has now (diceMarks), but on a
 * square a boss hides now (`hidden`: Hollow's dark, Smudgy's hidden rook), where the ice would show what's hidden.
 */
export function diceHeldSquares(
  items: readonly HoldItem[] | undefined,
  crowdMoves: number,
  fen: string,
  history: readonly string[] = [],
  hidden: ReadonlySet<string> = new Set(),
): { square: string; kind: string; move: string }[] {
  const out: { square: string; kind: string; move: string }[] = [];
  for (const it of items ?? []) {
    const r = rollOf(it);
    const h = isDiceMove(r?.move) ? diceMove(r.move).hold : undefined;
    if (!r?.done || !h || crowdMoves < r.at || crowdMoves > r.at + h.moves) continue;
    for (const c of caught(r)) if (!hidden.has(c.square) && stillCaught(r, c, fen, history) && !out.some((o) => o.square === c.square)) out.push({ square: c.square, kind: h.kind, move: r.move! });
  }
  return out;
}

/** `layer` with the holds' marks (diceMarks) added: the runner's rules for both sides' moves. */
export const withDiceMarks = (layer: BoardLayer, marks: LayerMarks | null): BoardLayer => (marks ? { ...layer, pieces: [...layer.pieces, ...(marks.pieces ?? [])] } : layer);

/**
 * A roll touches this turn of yours (fair play's power turn: `powerTurn`, as every boss's power does): the turn it was rolled on, and
 * every turn a hold of it still shields one of his pieces.
 */
export function diceTurn(items: readonly HoldItem[] | undefined, crowdMoves: number, fen: string, history: readonly string[] = []): boolean {
  if ((items ?? []).some((it) => it.roll && it.roll.at === crowdMoves)) return true;
  return !!diceMarks(items, crowdMoves, fen, history)?.pieces?.some((m) => m.binds === "crowd");
}

/**
 * An item's hold changes this turn of yours (`crowdMoves`: your moves made) or the bosses' reply to it, so the champion's Last Stand sits
 * out, as it does for a boss's power (boss-powers.ts boardAltered): a piece of his you can't take now, or a piece or square of his held
 * as he answers (your moves made, one more).
 */
export function itemsAlter(items: readonly HoldItem[] | undefined, crowdMoves: number, fen: string, history: readonly string[] = []): boolean {
  const reply = diceMarks(items, crowdMoves + 1, fen, history);
  return (
    !!diceMarks(items, crowdMoves, fen, history)?.pieces?.some((m) => m.binds === "crowd") ||
    !!reply?.squares?.length ||
    !!reply?.pieces?.some((m) => m.binds === "bosses")
  );
}

// ---------------- In the match ----------------

/** The battle's one board. */
const boardOf = (b: Battle) => b.boards.get(b.state.boards[0]!)!;

/** The floor's items (settings.towerItems) with their plays so far (MatchState.towerItems): what the view and the steps read. */
function plays(b: Pick<Battle, "settings" | "state">): TowerItemPlay[] {
  const kept = b.state.towerItems ?? [];
  return (b.settings.towerItems ?? []).map((c, i) => ({ ...(kept[i] ?? {}), item: c.item, holder: c.holder }));
}

/** Why a roll can't be made now (the menu's greyed reason), or null: it can. `holder`: whose Dice Block. */
export type DiceRefusal = "none" | "used" | "turn" | "check" | "nothing";
export function diceRefusal(b: Battle, holder: string): DiceRefusal | null {
  const listed = b.settings.towerItems ?? [];
  const i = listed.findIndex((c) => c.item === DICE_ITEM && c.holder === holder);
  if (i < 0) return "none";
  const kept = b.state.towerItems?.[i];
  if (kept?.gone) return "none";
  const boss = b.state.boss;
  // (The refilling test switch: Roll live again once the last roll has landed, on a later turn of yours (Eric, Dec 9: three rolls on one
  // turn "bugged the game"; docs/decisions/2026-12-10-dice-one-held.md).)
  if (kept?.roll && !(b.settings.towerUnlimitedTest && kept.roll.done && kept.roll.at < (boss?.crowdMoves ?? 0))) return "used";
  if (!boss?.powers || boss.result || b.finalGameOver() || b.bossToMove()) return "turn";
  const fen = boardOf(b).fen;
  if (sideToMove(fen) !== boss.crowdSide) return "turn";
  if (inCheck(fen)) return "check";
  return null;
}

/**
 * Rolls `holder`'s Dice Block now (their tap on Roll; the room on a party member's): drawn from the floor's dice seed (its
 * settings.towerItems' `seed`, the server's; none: the battle's) and your moves made, over what can land now (diceCan), and kept in the
 * match's state; it lands as your turn begins again (the step below). Null: it can't be rolled (diceRefusal says why; "nothing": no
 * face can land now).
 */
export function rollDice(b: Battle, holder: string, env: DiceEnv): DiceRoll | null {
  if (diceRefusal(b, holder)) return null;
  const listed = b.settings.towerItems!;
  const i = listed.findIndex((c) => c.item === DICE_ITEM && c.holder === holder);
  const boss = b.state.boss!;
  const fen = boardOf(b).fen;
  const seed = listed[i]!.seed ?? boss.powers!.seed;
  const at = boss.crowdMoves;
  const can = diceCan(fen, boss.crowdSide, seed, at, marksOf(env, b, fen));
  // (The refilling test switch: each roll after the first drawn from the seed moved on by its count, so a second roll on one turn isn't
  // the first again.)
  const prev = b.state.towerItems?.[i]?.roll;
  const n = b.settings.towerUnlimitedTest && prev ? (prev.n ?? 0) + 1 : 0;
  const draw = diceDraw(n ? (seed + n * 1_000_003) >>> 0 : seed, at, can, b.settings.towerDiceTest);
  if (!draw) return null;
  const r: DiceRoll = { at, can: { faces: [...can.faces], moves: [...can.moves] }, face: draw.face, ...(draw.tier ? { tier: draw.tier } : {}), ...(draw.move ? { move: draw.move } : {}), ...(n ? { n } : {}) };
  const kept = plays(b);
  kept[i] = { ...kept[i]!, roll: r };
  b.state = { ...b.state, towerItems: kept };
  return r;
}

/**
 * Whether anything on the cube can land now (diceCan has a face): the same answer, but it stops at the first move or face that can,
 * the holds first (one look at his moves each), so the menu can ask on every turn.
 */
export function diceAny(fen: string, crowd: Side, seed: number, at: number, marks: ItemMarks = NO_MARKS): boolean {
  const moves = [...DICE_MOVES].sort((a, b) => Number(!diceMove(a).hold) - Number(!diceMove(b).hold));
  return moves.some((m) => moveCandidates(m, fen, crowd, seed, at, marks, 1).length > 0) || DICE_FACES.some((f) => f !== "boss" && pieceCandidates(f, fen, crowd, seed, at, marks, 1).length > 0);
}

/** Whether a roll can be made now, for the menu (diceRefusal, and "nothing": nothing can land, diceAny: worked out only on your turn). */
export function diceRollable(b: Battle, holder: string, env: DiceEnv): DiceRefusal | null {
  const why = diceRefusal(b, holder);
  if (why) return why;
  const boss = b.state.boss!;
  const fen = boardOf(b).fen;
  const i = b.settings.towerItems!.findIndex((c) => c.item === DICE_ITEM && c.holder === holder);
  const seed = b.settings.towerItems![i]!.seed ?? boss.powers!.seed;
  return diceAny(fen, boss.crowdSide, seed, boss.crowdMoves, marksOf(env, b, fen)) ? null : "nothing";
}

/** What the step asks: whose roll (its place in settings.towerItems), what came up, and where or what it may land as. */
export interface DiceAsk extends StepPick {
  index: number;
  face: DiceFace;
  move?: DiceMoveId;
  /** A hold: the candidates are piece sets ("e7,f8"), and the pick is his best move's piece's. */
  hold?: true;
}

/**
 * The roll due to land now and its candidates, or null: none (none rolled, all landed, the bosses to move, the battle over). Worked out
 * once a position. A roll whose every candidate has gone (it can't, the position being the one it was rolled in) lands nothing.
 */
function dueDice(b: Battle, env: DiceEnv): DiceAsk | null {
  const boss = b.state.boss;
  if (!boss?.powers || boss.result || b.finalGameOver() || b.bossToMove()) return null;
  const kept = b.state.towerItems ?? [];
  const index = kept.findIndex((k, i) => !!k?.roll && !k.roll.done && !k.gone && b.settings.towerItems?.[i]?.item === DICE_ITEM);
  if (index < 0) return null;
  const fen = boardOf(b).fen;
  const r = kept[index]!.roll!;
  // (The roll itself is in the key: a hold leaves the board as it was, so under the refilling test switch the next roll at the same place
  // read the last one's ask, and a Tusks landed as the Moonbeam before it (docs/decisions/2026-12-10-dice-one-held.md).)
  const key = `${fen}|${boss.crowdMoves}|${index}|${r.at}:${r.n ?? 0}:${r.face}:${r.move ?? ""}|${marksKey(env, b, fen)}`;
  const memo = b.memo.get(DICE_STEP) as { key: string; ask: DiceAsk | null } | undefined;
  if (memo?.key === key) return memo.ask;
  const seed = b.settings.towerItems![index]!.seed ?? boss.powers.seed;
  const face = isDiceFace(r.face) ? r.face : "pawn";
  const move = face === "boss" && isDiceMove(r.move) ? r.move : undefined;
  const marks = marksOf(env, b, fen);
  const candidates = move ? moveCandidates(move, fen, boss.crowdSide, seed, r.at, marks) : pieceCandidates(face, fen, boss.crowdSide, seed, r.at, marks);
  const ask: DiceAsk = { index, face, ...(move ? { move } : {}), ...(move && diceMove(move).hold ? { hold: true as const } : {}), candidates };
  b.memo.set(DICE_STEP, { key, ask });
  return ask;
}

/** The squares that differ between two positions: those emptied, and those filled or changed. */
function diff(before: string, after: string): { gone: string[]; came: string[] } {
  const a = gridOf(before);
  const c = gridOf(after);
  return { gone: [...a.keys()].filter((sq) => !c.has(sq)).sort(), came: [...c.keys()].filter((sq) => c.get(sq) !== a.get(sq)).sort() };
}

/** What came of a roll's landing (the step's result): its place, and the roll with what it did. */
export interface DiceLanded {
  index: number;
  roll: DiceRoll;
}

/**
 * Lands the roll due as `pick` (one of its candidates; anything else, the first: the fallback with no engine): a piece or an edit as a
 * base on the board (the position changes outside a move, as the piece items land), a hold as its pieces in the roll's `done` (the
 * board layer's marks from then: diceMarks); the roll kept with what it did, and its moment in the boss in focus's queue.
 */
function land(b: Battle, ask: DiceAsk, pick: string | null, gain?: number): DiceLanded | null {
  const fen = boardOf(b).fen;
  const chosen = pick !== null && ask.candidates.includes(pick) ? pick : ask.candidates[0];
  const boss = b.state.boss!;
  const kept = plays(b);
  const r = kept[ask.index]!.roll!;
  let done: NonNullable<DiceRoll["done"]>;
  if (!chosen) done = {};
  else if (ask.hold) {
    const squares = chosen.split(",").filter(Boolean);
    // (The board's ply as it lands: a caught square lets go once a move since then has left it or landed on it, stillCaught.)
    done = { squares, pieces: squares.map((sq) => { const p = pieceAt(fen, sq); return p ? `${p.color}${p.type}` : ""; }), ply: boardOf(b).history.length };
  } else {
    const id = b.state.boards[0]!;
    const board = b.boards.get(id)!;
    const ply = board.history.length;
    b.boards.set(id, { ...board, fen: chosen, bases: [...(board.bases ?? []).filter((x) => x.ply !== ply), { ply, fen: chosen }] });
    const d = diff(fen, chosen);
    // (A piece: its square. Tusks: the bishop's square and the two pawns. Gnaw: the pawn eaten. The hop and the drag: from and to.)
    done =
      ask.move === "tusks"
        ? { square: d.came[0]!, squares: [...new Set([...d.gone, ...d.came])].sort() }
        : ask.move === "gnaw"
          ? { square: d.gone[0]! }
          : ask.move === "leapfrog" || ask.move === "drag"
            ? { from: d.gone[0]!, square: d.came[0]! }
            : { square: d.came[0]! };
    if (gain !== undefined) done.gain = gain;
  }
  const landed: DiceRoll = { ...r, done };
  kept[ask.index] = { ...kept[ask.index]!, roll: landed };
  const p = boss.powers!;
  const piece = DICE_PIECE[ask.face];
  const event = {
    kind: ask.move ? ("diceCast" as const) : ("dice" as const),
    turn: p.turn,
    item: DICE_ITEM,
    dice: landed,
    ...(done.square ? { square: done.square } : {}),
    ...(done.squares ? { squares: done.squares } : {}),
    ...(piece ? { shape: piece } : {}),
  };
  b.state = { ...b.state, towerItems: kept, boss: { ...boss, powers: { ...p, events: [...p.events, event] } } } as MatchState;
  return { index: ask.index, roll: landed };
}

/** The pick for a hold on these engines: his best move now (as if it were his turn), and the candidate holding its piece; "": none. */
async function holdFrom(engines: readonly EngineLike[], fen: string, candidates: readonly string[]): Promise<string> {
  const his = hisTurnFen(fen);
  const e = engines[0];
  if (!his || !e || !candidates.length) return "";
  const top = (await (e.topMovesAt ? e.topMovesAt(his, 1, TOWER_SHOP.pieces.nodes) : e.topMoves(his, 1)))[0];
  const sq = top?.move.slice(0, 2);
  return (sq && candidates.find((c) => c.split(",").includes(sq))) || candidates[0]!;
}

/** The engine's pick (the host's answer online; solo's own): a candidate, and its gain when weighed; null: none weighed (the fallback). */
async function diceFrom(engines: readonly EngineLike[], fen: string, ask: Pick<DiceAsk, "face" | "move" | "hold" | "candidates">): Promise<{ pick: string; gain?: number } | null> {
  if (!ask.candidates.length || !engines.length) return null;
  if (ask.hold) {
    const pick = await holdFrom(engines, fen, ask.candidates);
    return pick ? { pick } : null;
  }
  const scored = await itemScores(engines, fen, ask.candidates);
  if (!scored) return null;
  const band = ask.move ? diceMove(ask.move).band : undefined;
  const s = band ? { swing: band, target: (band[0] + band[1]) / 2, pawnLogit: BOSS_POWERS.bouncePawnLogit } : { ...TOWER_SHOP.pieces, pawnLogit: BOSS_POWERS.bouncePawnLogit };
  const got = pickItem(scored.before, scored.outs, s);
  return got ? { pick: got.fen, gain: got.gain } : null;
}

/** The Dice Block's step (the runner's own, as the piece items' is: MatchRunner.dueStep offers it as your turn begins). */
export function diceStep(env: DiceEnv): BossStep {
  return {
    kind: DICE_STEP,
    when: "crowdTurn",
    due: (b) => !!dueDice(b, env),
    ask: (b) => dueDice(b, env),
    answer: answerDice,
    // (Solo and the sims: this device's engines pick, and the landing keeps the gain.)
    play: async (b, engines) => {
      const ask = dueDice(b, env);
      if (!ask) return null;
      const r = await diceFrom(engines, boardOf(b).fen, ask).catch(() => null);
      return land(b, ask, r?.pick ?? null, r?.gain);
    },
    apply: (b, answer) => {
      const ask = dueDice(b, env);
      return ask ? land(b, ask, pickOf(answer) || null) : null;
    },
    moment: (r) => ((r as DiceLanded | null)?.roll ? ((r as DiceLanded).roll.move ? "diceCast" : "dice") : null),
    edits: true,
  };
}

/** The host's answer to the step's ask (answerStep): the candidate its engines pick, or "" (none weighed: the server's fallback). */
export async function answerDice(engines: readonly EngineLike[], fen: string, ask: unknown): Promise<string> {
  const a = ask as Partial<DiceAsk> | null;
  if (!a || !Array.isArray(a.candidates) || !a.candidates.every((c) => typeof c === "string") || !isDiceFace(a.face)) return "";
  const move = isDiceMove(a.move) ? a.move : undefined;
  return (await diceFrom(engines, fen, { face: a.face, ...(move ? { move } : {}), ...(a.hold === true ? { hold: true as const } : {}), candidates: a.candidates }).catch(() => null))?.pick ?? "";
}
