import type { SoloLog } from "@chessroyale/chess";
import { madeUpGame } from "../../chess/test/solo-games.ts";

/**
 * A solo game's record as the app sends it (SoloMatch.soloLog; chess's checkSoloLog, SOLO_CHECK, Dec 3), for tests that post a
 * solo result or finish a solo boss battle: `turns` of yours as White in a made-up game with no position twice (chess's
 * solo-games.ts), Black answering each. A 50 v 50 or a boss battle carries its board; with `mate`, it ends in White's mate (a win
 * the board shows: the Scholar's mate, its 4 turns among the `turns`). Classic sends its turns alone.
 */
export function soloLog(turns: number, mode: "classic" | "crowd" | "boss" = "boss", mate = false): SoloLog {
  const { history, mine } = madeUpGame(turns, mate);
  return mode === "classic" ? { turns: mine } : { turns: mine, boards: [{ history }], side: "w" };
}
