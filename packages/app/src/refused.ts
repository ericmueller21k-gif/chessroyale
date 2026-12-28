/**
 * What the dock says when a power stops a move (Eric, Oct 17: his move across Sawyer's board saw went straight back
 * with nothing said, "like it glitched", and then the boss's queen crossed the saw: his only way out of check, which
 * every power lets through). docs/decisions/2026-10-17-power-limits-said-on-screen.md.
 * - A move of yours that a power refuses (legal in chess, not allowed this turn): why, in the dock in place of "Your
 *   move." for REFUSED_MS or until the position changes (refusedLine).
 * - The boss's last move went through a power (it stopped every move he had, so the limit lifted for the turn): said
 *   in the dock in place of "Your move." through your turn after it (throughLine).
 * Each is the dock's whole line: whole in its two lines at 320 px (its box is 112 px wide there; e2e/sawyer.spec.ts
 * measures every one), which "Your move." in front didn't leave room for.
 */
import type { StopReason } from "@chessroyale/core";
import { stopReason, heldIn, type StopFields } from "@chessroyale/chess";
import { dockSay, dockTold } from "./dock-lines.ts";
import { pieceWord } from "./boss-words.ts";
import { birdieClearLine } from "./characters/birdie-lines.ts";

// (The tables below are in English, their words in another language in i18n/boss, found by the English: `dockTold`. The internal handbook and
// the browser tests read them without the app's words.)

/** How long a refused move's reason stays in the dock (unless the position changes first). */
export const REFUSED_MS = 3000;

/** Why a move of yours was refused: a power that stops it, your frozen, folded or moonstruck piece, or the move the God King took back. */
export const REFUSED: Record<StopReason | "frozen" | "folded" | "stunned" | "dizzy" | "sealed" | "barred", string> = {
  boardsaw: "The board saw blocks that move.",
  cut: "The saw cut blocks that move.",
  pie: "A pie blocks that square.",
  block: "A toy block is in the way.",
  paint: "A painted piece stops that move.",
  plant: "A plant is in the way.",
  hoop: "A burning hoop is in the way.",
  // (Folio's crease stops only your pieces: its own cross it.)
  crease: "The crease stops your pieces.",
  gold: "Pawns can't take a gold piece.",
  // (Never said: dough only stops his pieces; yours squash it.)
  dough: "That square holds his dough.",
  frozen: "That piece is frozen.",
  folded: "That piece is folded.",
  stunned: "Moonlight holds that piece.",
  barred: "Your champion took that move back.",
  // (Chandy's: the beam (its walls, or one of your pieces in it), a scatter shot's square, a shield, a dizzy piece.)
  beam: "The beam blocks that move.",
  scatter: "Scatter shot blocks that square.",
  shield: "A shield guards that piece.",
  dizzy: "That piece is dizzy.",
  // (Bramble's honey: a piece his comb caught that he hasn't got to yet.)
  sealed: "It's stuck in the honey.",
  // (Never said: the Roadblock item only stops his pieces.)
  roadblock: "A roadblock is on that square.",
  // (Santa's nice pawn, while his naughty pawn is on the board.)
  nice: "Take the naughty pawn first.",
};

/** Refused for a reason none of the above names (Wrangler's duels: the dock already says to take one). */
export const REFUSED_OTHER = "That move isn't allowed this turn.";

/** The boss's only move, through a power that stops it (the limit lifted for the turn). */
export const THROUGH: Record<StopReason, string> = {
  boardsaw: "His only move: across the saw.",
  cut: "His only move: across the cut.",
  pie: "His only move: onto the pie.",
  block: "His only move: past the block.",
  // (Never said: "paint" is only ever a move of yours, refused for his hidden rook.)
  paint: "His only move: out of paint.",
  plant: "His only move: past the plant.",
  hoop: "His only move: through the hoop.",
  // (Never said: the crease never stops Folio's own pieces, so its move is never "through" it.)
  crease: "Its pieces cross the crease.",
  // (Never said: gold only ever stops a pawn of yours.)
  gold: "His pawn takes the gold.",
  dough: "His only move: onto his dough.",
  // (Never said: the beam and shields only stop your pieces.)
  beam: "His only move: through the beam.",
  scatter: "His only move: onto the sparks.",
  shield: "His only move: past the shield.",
  roadblock: "His only move: past the roadblock.",
  // (Never said: his nice pawn's hat only ever stops a capture of yours.)
  nice: "His nice pawn is safe.",
};

/** The boss as the screens see it, as far as these words need (on a floor of several, each boss's own part: `side`). */
type BossLike = { id?: string; barred?: string | null; powers?: (StopFields & { iced?: readonly string[]; folded?: readonly string[]; stunned?: readonly string[]; chandy?: { dizzy?: readonly string[] } | null; bramble?: { sealed?: string | null; comb?: { cells: readonly string[] } | null } | null }) | null; lastMove?: { through?: StopReason } | null; side?: { bosses: readonly BossLike[] } };

/**
 * Why `move` (legal in chess, not allowed now) was refused, in the dock's words. On a floor of several, every boss on the side is asked
 * (each his own marks), the first with a reason answering: the move may be stopped by a boss not in focus (audit 2, finding 1).
 */
export const refusedLine = (boss: BossLike, fen: string, move: string): string => dockTold(whyRefused(boss, fen, move));
function whyRefused(boss: BossLike, fen: string, move: string): string {
  for (const b of boss.side && boss.side.bosses.length > 1 ? [boss, ...boss.side.bosses] : []) {
    const line = whyRefused({ ...b, side: undefined }, fen, move);
    if (line !== REFUSED_OTHER) return line;
  }
  if (boss.barred && boss.barred === move) return REFUSED.barred;
  // (Ginger's ice: the frozen piece's own move, or castling with a frozen rook.)
  if (boss.powers?.iced?.length && heldIn(fen, move, boss.powers.iced)) return REFUSED.frozen;
  // (Folio's folded piece: its own move, or castling with a folded rook.)
  if (boss.powers?.folded?.length && heldIn(fen, move, boss.powers.folded)) return REFUSED.folded;
  // (Moo's moonbeam: the stunned piece's own move, or castling with a stunned rook.)
  if (boss.powers?.stunned?.length && heldIn(fen, move, boss.powers.stunned)) return REFUSED.stunned;
  // (Chandy's rapid fire: a dizzy piece's own move, or castling with a dizzy rook.)
  const dizzy = boss.powers?.chandy?.dizzy;
  if (dizzy?.length && heldIn(fen, move, dizzy)) return REFUSED.dizzy;
  // (Bramble's honey: the caught piece's own move.)
  const sealed = boss.powers?.bramble?.sealed;
  if (sealed && heldIn(fen, move, [sealed])) return REFUSED.sealed;
  const why = stopReason(boss, fen, move);
  return why ? REFUSED[why] : REFUSED_OTHER;
}

/**
 * Sawyer's Saw Swap came at the start of his last turn (Nov 20): the dock's words through your turn after it (its banner named it). Short
 * enough to be whole in the dock at 320 px (142 of its 159 px, measured; e2e/sawyer.spec.ts checks it).
 */
export const SAW_SWAP_LINE = "Swapped out of check.";

/** The dock's words for Sawyer's Saw Swap through your turn after it (it came as your check landed, before his move), or null. */
export const swapLine = (boss: { crowdMoves?: number; powers?: { sawSwap?: { at: number } | null } | null } | null | undefined): string | null =>
  boss?.powers?.sawSwap && boss.powers.sawSwap.at === boss.crowdMoves ? dockTold(SAW_SWAP_LINE) : null;

/**
 * Birdie's train warned a line this turn (Nov 23): the dock's words through your turn, in place of "Your move." (its crossing on the line
 * shows where), the piece on it named; a line with none of your pieces (Dec 13), his empty line's words (birdieClearLine). Short enough
 * to be whole in the dock at 320 px. Null: no warning now.
 */
export const trainLine = (boss: { id?: string; powers?: { turn?: number; birdie?: { warn: { turn: number; piece: string; empty?: true; pick?: number } | null } | null } | null } | null | undefined): string | null => {
  const w = boss?.powers?.birdie?.warn;
  if (!w || w.turn !== boss?.powers?.turn) return null;
  return w.empty ? birdieClearLine(w.pick) : dockSay("boss.moveYour", { piece: pieceWord(w.piece) });
};

/**
 * The Stranger's storm, a turn of it now (Nov 27): the dock's words through your turn, in place of "Your move." (`STORM_LINES`), and as the
 * turn begins, after his name (`STORM_SHORT`, the boss screen's: "Stranger: Ice: a few + king."). Each whole in the dock on a 360 px phone
 * (e2e/stranger.spec.ts measures them).
 */
// (No count in the ice words: the mild pick frees up to 3, a few movers can free 1; the review of #1009, S2.)
export const STORM_LINES = { ice: "Ice: few pieces + king move.", fire: "Fire: marked squares burn!" } as const;
export const STORM_SHORT = { ice: "Ice: a few + king.", fire: "Fire: marks burn!" } as const;
export const stormLine = (boss: { id?: string; powers?: { turn?: number; stranger?: { pick?: { turn: number; kind: "fire" | "ice"; squares: readonly string[] } | null } | null } | null } | null | undefined): string | null => {
  const pick = boss?.powers?.stranger?.pick;
  return pick && pick.turn === boss?.powers?.turn && pick.squares.length ? dockTold(STORM_LINES[pick.kind]) : null;
};

/** The boss's last move went through a power (his only move): the dock's words, or null. */
export const throughLine = (boss: BossLike | null | undefined): string | null => (boss?.lastMove?.through ? dockTold(THROUGH[boss.lastMove.through]) : null);

/** Bramble's honeycomb lies on the board (or holds a piece of yours): the dock's words through your turn, in place of "Your move.", or null. */
export const honeyLine = (boss: BossLike | null | undefined): string | null => {
  const v = boss?.powers?.bramble;
  return v?.comb?.cells.length ? dockSay("boss.offTheHoney") : null;
};
