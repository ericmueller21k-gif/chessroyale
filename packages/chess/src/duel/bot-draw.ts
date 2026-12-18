import { RANKED_1V1 } from "@chessroyale/core";
import { materialOf } from "../bosses/base.ts";
import { other, type Color } from "./rules.ts";

export type BotDrawSettings = (typeof RANKED_1V1)["bot"]["draw"];

/** Pieces on the board besides kings and pawns, both sides. */
const piecesBesidesPawns = (fen: string) => [...fen.split(" ")[0]!].filter((ch) => "nbrqNBRQ".includes(ch)).length;

/**
 * Whether the bot takes the draw you offered (RANKED_1V1.bot.draw; docs/decisions/2026-12-02-bot-draw-offer.md). `expected`: the bot's
 * expected score from its Stockfish's quick look (0 to 1, 0.5 level), or null when the look wasn't back in time (then the material
 * decides). `ply`: plies played. It takes a draw when clearly worse, when level or worse past the opening, or when about level with
 * few pieces left; otherwise it declines.
 */
export function botTakesDraw(a: { fen: string; bot: Color; ply: number; expected: number | null }, s: BotDrawSettings = RANKED_1V1.bot.draw): boolean {
  const few = piecesBesidesPawns(a.fen) <= s.fewPieces;
  if (a.expected !== null && Number.isFinite(a.expected)) {
    const edge = a.expected - 0.5;
    if (edge < -s.behind) return true;
    if (edge <= s.level && a.ply >= s.fromPly) return true;
    return few && edge <= s.fewLevel;
  }
  const edge = materialOf(a.fen, a.bot) - materialOf(a.fen, other(a.bot));
  if (edge <= -s.behindMaterial) return true;
  return few && edge <= 1 && a.ply >= s.fromPly;
}
