/** The words a two-board match adds to a boss battle's own (two-boards.ts, screens/TwoBoards.tsx): written to docs/rules/writing.md. */

import { championWords } from "./champion-on.ts";

export const TWO_BOARD_LINES = {
  /** Under a won board, while you finish the other. */
  wonMark: "You won this board.",
  /** The champion's board pick, under the boards he or she can act on while they glow. */
  get pickMove() {
    return `Tap the board ${championWords().he} plays on.`;
  },
  get pickStrike() {
    return `Tap the board ${championWords().he} strikes.`;
  },
  /** Resign's confirm, the same words as a boss battle's (match-exit.ts exitNote). */
  resignNote: "The game ends here and counts as a loss.",
  /** The result's line. */
  resultWon: "You won both boards!",
  resultLost: (name: string) => `${name} beat you, so the match is lost.`,
  resultDraw: (name: string) => `Your game with ${name} was a draw, and a draw loses the match.`,
  resultTime: "Your clock ran out.",
  resultLeft: "It counts as a loss.",
  back: "Back",
} as const;
