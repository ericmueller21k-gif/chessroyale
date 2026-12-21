/**
 * The words a two-board match shows (two-boards.ts, screens/TwoBoards.tsx): written to docs/rules/writing.md. The boards are stacked on
 * every screen, so "top" and "bottom" name them.
 */

import { championName, championWords } from "./champion-on.ts";

const BOARD_WORD = ["top", "bottom"] as const;

/** A board's name in a sentence ("the top board"). */
export const boardWord = (i: number): string => `the ${BOARD_WORD[i] ?? `number ${i + 1}`} board`;

export const TWO_BOARD_LINES = {
  /** The screen's title, in its top line. */
  title: "Two boards",
  /** Beside a board: your move there, its boss thinking, how it ended. */
  yourMove: "Your move",
  thinking: "Thinking…",
  won: "Won",
  lost: "Lost",
  draw: "Draw",
  /** On a won board, while you finish the other. */
  wonMark: "You won this board.",
  /** The dock's line. */
  bothBoards: "Your move on both boards.",
  oneBoard: (i: number) => `Your move on ${boardWord(i)}.`,
  bothThinking: "Both bosses are thinking…",
  oneThinking: (name: string) => `${name} is thinking…`,
  starting: "The boards are getting ready…",
  /** The champion's board pick, while the boards he or she can act on glow (short enough for a 360 px phone's dock beside the clock). */
  get pickMove() {
    return `Tap the board ${championWords().he} plays on.`;
  },
  get pickStrike() {
    return `Tap the board ${championWords().he} strikes.`;
  },
  /** A board where he plays, or takes your move back. */
  kingPlays: (san: string) => `The ${championName()} plays ${san}.`,
  kingSaves: () => `The ${championName()} took your move back.`,
  /** The leave button in the top line, and its second tap. */
  leave: "Leave",
  leaveSure: "Leave? Tap again",
  /** A computer's side menu, mid-match: its confirm before it leaves. */
  leaveAsk: "Leave this match?",
  leaveNote: "It counts as a loss.",
  /** The result. */
  resultWon: "You won both boards!",
  resultLost: (name: string) => `${name} beat you, so the match is lost.`,
  resultDraw: (name: string) => `Your game with ${name} was a draw, and a draw loses the match.`,
  resultTime: "Your clock ran out.",
  resultLeft: "You left the match.",
  again: "Try again",
  back: "Back",
} as const;
