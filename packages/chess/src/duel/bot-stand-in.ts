import { BOT_STAND_IN, type Rng } from "@chessroyale/core";
import { easyDrawT, looseDraw } from "../runner-tools.ts";
import type { MoveScore } from "../uci.ts";

/**
 * A bot's move without Maia (the 1 v 1 queue's and the town's: BOT_STAND_IN): one of Stockfish's scored moves (`top`, in the engine's
 * order), drawn as loosely as its rating asks; in a won position, one of the engine's first few. The bosses' stand-in (easyDraw) has
 * rules and numbers of its own (BOSS_STAND_IN), and none of them reach the bots.
 */
export function botStandIn(fen: string, top: readonly MoveScore[], rating: number, rng: Rng, s: typeof BOT_STAND_IN = BOT_STAND_IN): string {
  const won = rating > s.won.above && top[0]!.expected >= s.won.from;
  return looseDraw(fen, won ? top.slice(0, s.won.first) : top, easyDrawT(rating, s), rng, s.maxLoss, s.captures);
}
