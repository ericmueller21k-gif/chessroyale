import type { PieceId } from "@chessroyale/chess/rush";
import { RUSH } from "@chessroyale/core";

/** Rush's words on the battle's screen, in English only for now (docs/areas/rush.md). */
export const PIECE_NAME: Record<PieceId, string> = {
  pawn: "Pawn",
  passer: "Passed Pawn",
  knight: "Knight",
  bishop: "Bishop",
  rook: "Rook",
  queen: "Queen",
  king: "King",
  jester: "Jester",
  clock: "Clock",
  hand: "Hand",
  fork: "Fork",
  broker: "Pawnbroker",
};
/** The tray's shorter word for it, where its name is too long for a tile. */
export const PIECE_TILE: Partial<Record<PieceId, string>> = { passer: "Passer", broker: "Broker" };
/** What a piece does, in one sentence (the computer's left column). */
export const PIECE_DOES: Record<PieceId, string> = {
  pawn: "Walks straight ahead, and pushes harder with another pawn behind it.",
  passer: "Runs very fast, but anything it touches beats it.",
  knight: "Hops over up to two pieces in its way.",
  bishop: "Walks diagonally and bounces off the sides.",
  rook: "Shoves almost anything back, and can't be turned around.",
  queen: "Walks slowly and breaks what she touches. If she's turned around, she turns back sooner than the others.",
  king: "Stops to stomp, which turns most of the other side's pieces near him around.",
  jester: "Wanders around and turns what it touches around, which costs it wind.",
  clock: "Bursts when it runs out of wind or is turned around, and hurts the other side's pieces near it.",
  hand: "Winds up the pieces of yours it touches, even stopped ones, but not another Hand. It also turns a turned one forward again.",
  fork: "Zaps what it touches and the same kind beside it. It can't be turned around.",
  broker: "Walks slowly and leaves small pawns in front of it.",
};

export const WORDS = {
  back: "Back",
  loading: "Loading…",
  you: "You",
  them: "Computer",
  level: (n: number) => `Level ${n}`,
  scoresMore: (n: number) => `Every piece that crosses scores ${n} more.`,
  /** The same for the whole battle, on the Pieces page: `more` for each level. */
  scoresLater: (more: readonly number[]) => `With champions, a piece that crosses scores ${more.flatMap((n, i) => (n ? [`${n} more in level ${i + 1}`] : [])).join(" and ")}.`,
  timeUp: "Next to cross wins",
  go: "Go!",
  paused: "Paused",
  resume: "Resume",
  win: (you: number, them: number) => `You win ${you} to ${them}`,
  lose: (you: number, them: number) => `You lose ${you} to ${them}`,
  draw: (you: number, them: number) => `A draw, ${you} to ${them}`,
  again: "Play again",
  tile: (name: string, cost: string, points: number) => `${name}, costs ${cost}, worth ${points === 1 ? "1 point" : `${points} points`}`,
  points: (n: number) => (n === 1 ? "1 point" : `${n} points`),
  hintTap: "Tap a piece to send it.",
  hintTapMouse: "Click a piece to send it, or press its number.",
  hintCross: (name: string, points: number) => `A ${name} that gets across scores ${points === 1 ? "1 point" : `${points} points`}. The first side to ${RUSH.target} wins.`,
  hintAim: "Drag the arrow to choose where it goes.",
  hintAimMouse: "Move over the board to aim, and click there to send the lit piece. Scroll to light another.",
  hintHand: "Being blocked runs a piece's wind down. Send a Hand behind it to wind it up again.",
  hintCard: "Tap a card to play it on your arrow's file.",
  hintChamp: "Tap a champion when his card lights up. He drops in at your arrow.",
  tray: "Your pieces",
  hand: "Your cards",
  bar: "Your bar",
  aim: "Your arrow",
  goodAgainst: "Good against",
  stoppedBy: "Stopped by",
  turning: (seconds: number) => `A piece that gets turned around walks back for about ${seconds} seconds, then turns forward again by itself. It can only be turned once.`,
  needsLevel: (n: number) => `Level ${n}`,
} as const;
