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
  /** Resign's confirm. */
  resignNote: "Both games end here, and the match counts as a loss.",
  /** The result's line, on one line of a phone; a lost board's as a fight of one board says it. */
  resultWon: "You won both boards!",
  resultLost: (name: string) => `${name} wins`,
  resultDraw: "A draw loses the match.",
  resultTime: "Your clock ran out.",
  resultLeft: "It counts as a loss.",
  back: "Back",
} as const;
