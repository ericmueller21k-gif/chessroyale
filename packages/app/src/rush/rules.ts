import { RUSH } from "@chessroyale/core";
import { newBattle, step, cardDef as known, type Battle, type CardDef, type CardId, type PieceId } from "@chessroyale/chess/rush";

/** Rush: the screen's one door to the rules and the cards. */
export { botCommands, newBattle, newBotMemory, deckFor, PIECES, step, unitDef, type BotMemory } from "@chessroyale/chess/rush";

export const BAR_MAX = RUSH.bar.max;
export const IDLE_STEPS = RUSH.fadeSteps;
export const TO_WIN = RUSH.target;
export const TIME_STEPS = RUSH.endStep;
export const DRAW_STEPS = RUSH.cards.drawSteps;
export const HAND = RUSH.cards.max;

/** A card in a hand: always one the rules know, since they drew it. */
export const cardDef = (id: CardId): CardDef => known(id)!;

const reaches = new Map<string, number>();
/**
 * How far up the board a piece gets on so many notches with nothing in its way, in squares: played out by the rules themselves on an empty
 * board, so it's true of every piece and every upgrade. Worked out once for each.
 */
export function reachOf(b: Battle, piece: PieceId, notches: number): number {
  const passives = b.sides[0].passives;
  const key = `${piece} ${notches} ${passives.join()}`;
  const had = reaches.get(key);
  if (had !== undefined) return had;
  const alone = newBattle(1, [[], []]);
  const s = alone.sides[0];
  s.passives = [...passives];
  s.aim = 3;
  s.bar = RUSH.bar.max * 9;
  step(alone, [{ side: 0, do: "wind", piece }]);
  s.winding!.notches = notches;
  step(alone, [{ side: 0, do: "send" }]);
  const id = alone.units[0]?.id;
  let far = 0;
  for (let i = 0; i < 1200; i++) {
    const u = alone.units.find((v) => v.id === id);
    if (!u) {
      far = 8;
      break;
    }
    far = Math.max(far, u.y / 1000);
    if (u.wind <= 0) break;
    step(alone, []);
  }
  reaches.set(key, far);
  return far;
}
