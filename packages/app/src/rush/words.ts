import type { PieceId } from "@chessroyale/chess/rush";

/** Rush's words on the battle's screen, in English only for now (docs/areas/rush.md). */
export const PIECES: readonly PieceId[] = ["pawn", "passer", "knight", "bishop", "rook", "queen", "king", "jester", "clock", "hand", "fork", "broker"];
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
/** What a piece does, in one sentence (the computer's left column). */
export const PIECE_DOES: Record<PieceId, string> = {
  pawn: "Walks straight ahead, and pushes well in a line of pawns.",
  passer: "Runs very fast, but anything it touches beats it.",
  knight: "Hops over the first two pieces in its way.",
  bishop: "Walks diagonally and bounces off the sides.",
  rook: "Walks slowly and shoves everything back.",
  queen: "Walks slowly and breaks what she touches.",
  king: "Stops to stomp, which turns the pieces near him around.",
  jester: "Wanders about, and whatever it touches turns around.",
  clock: "Bursts when its wind runs out and hurts everything near it.",
  hand: "Winds up every friend it touches on its way.",
  fork: "Zaps what it touches, and every piece of the same kind beside it.",
  broker: "Walks slowly and leaves small pawns in front of it.",
};

export const WORDS = {
  back: "Back",
  you: "You",
  them: "Computer",
  level: (n: number) => `Level ${n}`,
  levelUp: (n: number) => `Level ${n}: stronger cards are open`,
  timeUp: "Next to cross wins",
  go: "Go!",
  paused: "Paused",
  resume: "Resume",
  win: (you: number, them: number) => `You win ${you} to ${them}`,
  lose: (you: number, them: number) => `You lose ${you} to ${them}`,
  draw: (you: number, them: number) => `A draw, ${you} to ${them}`,
  again: "Play again",
  points: (n: number) => (n === 1 ? "1 point" : `${n} points`),
  hintWind: "Hold a piece to wind it, then let go to send it.",
  hintAim: "Drag the arrow to choose where it goes.",
  hintAimMouse: "Move over the board to aim, and scroll to change the piece.",
  hintCard: "Tap a card to play it on your arrow's file.",
  tray: "Your pieces",
  hand: "Your cards",
  bar: "Your bar",
  aim: "Your arrow",
  needsLevel: (n: number) => `Level ${n}`,
} as const;
