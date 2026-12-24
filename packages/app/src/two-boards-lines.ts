/** The words a two-board match adds to a boss battle's own (two-boards.ts, screens/TwoBoards.tsx): written to docs/rules/writing.md. */

import { championWho } from "./champion-on.ts";
import { dockSay } from "./dock-lines.ts";
import { t } from "./i18n/index.ts";

export const TWO_BOARD_LINES = {
  /** Under a won board, while you finish the other. */
  get wonMark() {
    return t("boss.two.wonMark");
  },
  /** The champion's board pick, under the boards he or she can act on while they glow. */
  get pickMove() {
    return dockSay("boss.two.pickMove", { champion: championWho() });
  },
  get pickStrike() {
    return dockSay("boss.two.pickStrike", { champion: championWho() });
  },
  /** Resign's confirm. */
  get resignNote() {
    return t("boss.two.resignNote");
  },
  /** The result's line, on one line of a phone; a lost board's as a fight of one board says it. */
  get resultWon() {
    return t("boss.two.won");
  },
  resultLost: (boss: string) => t("results.bossWins", { boss }),
  get resultDraw() {
    return t("boss.two.draw");
  },
  get resultTime() {
    return t("boss.two.time");
  },
  get resultLeft() {
    return t("boss.two.left");
  },
} as const;
