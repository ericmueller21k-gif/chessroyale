import { RUSH } from "@chessroyale/core";
import { newBattle, step, cardDef as known, registerCards, type Battle, type CardDef, type CardId, type PieceId } from "@chessroyale/chess/rush";

/** Rush: the screen's one door to the rules and the cards. */
export { botCommands, newBattle, newBotMemory, PIECES, step, unitDef, type BotMemory } from "@chessroyale/chess/rush";

export const BAR_MAX = RUSH.bar.max;
/** The bar's units: a card's cost is shown in them, and the bar is marked in as many parts. */
export const BAR_UNIT = 1000;
export const IDLE_STEPS = RUSH.fadeSteps;
export const TO_WIN = RUSH.target;
export const TIME_STEPS = RUSH.endStep;
export const DRAW_STEPS = RUSH.cards.drawSteps;
export const HAND = RUSH.cards.max;

// (A few cards until the real ones land.)
const card = (id: string, name: string, cost: number, text: string, effects: CardDef["effects"], tier: 1 | 2 | 3 = 1): CardDef => ({ id, family: id, name, type: "action", rarity: "common", tier, cost: cost * BAR_UNIT, text, aim: "file", effects });
const PLAIN = [
  card("frost", "Frost", 3, "Freezes their pieces on your arrow's file for 3 seconds.", [{ do: "status", who: "theirs", where: "file", status: "frozen", steps: 60 }]),
  card("gust", "Gust", 2, "Shoves their pieces on your arrow's file back 2 squares.", [{ do: "shove", who: "theirs", where: "file", squares: 2 }]),
  card("oil", "Oil Can", 2, "Winds your pieces on your arrow's file by 3 notches.", [{ do: "wind", who: "yours", where: "file", notches: 3 }]),
  card("turnabout", "Turnabout", 4, "Turns their pieces on your arrow's file around.", [{ do: "turn", who: "theirs", where: "file" }], 2),
];
registerCards(PLAIN);
export const cardDef = (id: CardId): CardDef => known(id) ?? PLAIN[0]!;
export const deckFor = (_seed: number): CardId[] => Array.from({ length: 20 }, (_, i) => PLAIN[i % PLAIN.length]!.id);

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
