import { RUSH } from "@chessroyale/core";
import { PIECES, TICK_MS, cardDef as known, type Battle, type CardDef, type CardId, type PieceId, type Side, type UnitKind } from "@chessroyale/chess/rush";

/** Rush: the screen's one door to the rules and the cards. */
export { championDef, whyNot, botCommands, newBattle, newBotMemory, deckFor, PIECES, step, unitDef, type BotMemory } from "@chessroyale/chess/rush";

/** How long a step lasts on the screen, ms: the rules' own 50, at `RUSH.pace`. Everything the screen times by steps goes by this. */
export const STEP_MS = (TICK_MS * 100) / RUSH.pace;
export const BAR_MAX = RUSH.bar.max;
export const TO_WIN = RUSH.target;
export const TIME_STEPS = RUSH.endStep;
export const DRAW_STEPS = RUSH.cards.drawSteps;
export const HAND = RUSH.cards.max;
/** How long a turned piece walks back before it turns forward by itself, steps: 0 while only a queen does (the rules' next round has it). */
export const TURNED_FOR = (RUSH as { turnedFor?: number }).turnedFor ?? 0;
/** Cards in the battle, and packs and a deck on the start page. Off: pieces only (Eric, Dec 31), till champions take their place. */
export const CARDS = (RUSH.cards as { on?: boolean }).on === true;
/** Champions in the battle, and the page for your ten on the start page. Off till the pieces have been played alone (Eric, Dec 31); the scenes have them anyway. */
export const CHAMPS = (RUSH.champs as { on: boolean }).on;
export const CHAMP_BAR = RUSH.champs.bar.max;
/** What each crossing scores on top of its piece's points now: with champions, more in the later levels. */
export const extraPoints = (b: Battle): number => (b.champions ? RUSH.champs.extraPoints[b.level - 1]! : 0);

/** The tray, from the least a piece costs to the most, so it lights up in order as the bar fills. Of those that cost the same the pawn is first and the hand beside it. */
const EASY_TO_FIND: readonly PieceId[] = ["pawn", "hand", ...PIECES.filter((p) => p !== "pawn" && p !== "hand")];
export const TRAY: readonly PieceId[] = [...PIECES].sort((p, q) => RUSH.pieces[p].cost - RUSH.pieces[q].cost || EASY_TO_FIND.indexOf(p) - EASY_TO_FIND.indexOf(q));
/** Every piece scores just what it costs: one number says both. */
export const ONE_NUMBER = PIECES.every((p) => RUSH.pieces[p].cost === RUSH.pieces[p].points * 1000);
/** What something costs, as it's shown: 1, 1.5, 2. */
export const units = (cost: number): string => String(Math.round(cost / 100) / 10);

/** A card in a hand: always one the rules know, since they drew it. */
export const cardDef = (id: CardId): CardDef => known(id)!;

/** The heroes these decks can drop, by id. */
export const heroesIn = (...decks: readonly (readonly CardId[])[]): string[] => [...new Set(decks.flat().flatMap((id) => cardDef(id).effects.flatMap((e) => (e.do === "hero" ? [e.hero] : []))))];
/** Whether a card freezes, for its sound. */
export const freezes = (id: CardId): boolean => cardDef(id).effects.some((e) => e.do === "status" && e.status === "frozen");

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
