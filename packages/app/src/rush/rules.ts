import { RUSH } from "@chessroyale/core";
import { newBattle, step, unitDef, cardDef as known, type Battle, type CardDef, type CardId, type PieceId, type Side, type UnitKind } from "@chessroyale/chess/rush";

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

/** The heroes these decks can drop, by id. */
export const heroesIn = (...decks: readonly (readonly CardId[])[]): string[] => [...new Set(decks.flat().flatMap((id) => cardDef(id).effects.flatMap((e) => (e.do === "hero" ? [e.hero] : []))))];
/** Whether a card freezes, for its sound. */
export const freezes = (id: CardId): boolean => cardDef(id).effects.some((e) => e.do === "status" && e.status === "frozen");

/** Whether a piece of yours could start to wind now: nothing else is winding (one let go that waits for room gives way to it), the bar has its first notch and the board has room. */
export const mayWind = (b: Battle, piece: PieceId): boolean =>
  (!b.sides[0].winding || b.sides[0].winding.waits !== undefined) && b.sides[0].bar >= unitDef(b, 0, piece).notchCost && b.units.reduce((n, u) => n + (u.side === 0 ? 1 : 0), 0) < RUSH.maxUnits;

const counted = new WeakMap<object, { count: number; by: Map<UnitKind, number> }>();
/** How many upgrades a side's pieces of a kind have: they wear steel for one, and gold for more. */
export function upgradesOf(b: Battle, side: Side, kind: UnitKind): number {
  const s = b.sides[side];
  if (!s.passives.length) return 0;
  let c = counted.get(s);
  if (c?.count !== s.passives.length) counted.set(s, (c = { count: s.passives.length, by: new Map() }));
  let n = c.by.get(kind);
  if (n === undefined) c.by.set(kind, (n = s.passives.filter((id) => cardDef(id).effects.some((e) => e.do === "upgrade" && (e.kinds === "all" || (e.kinds as readonly UnitKind[]).includes(kind)))).length));
  return n;
}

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
