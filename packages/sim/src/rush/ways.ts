import type { CardDef, PieceId } from "@chessroyale/chess/rush";

/**
 * Rush's small players, for its balance (reports/rush-balance.md). Every one is the same body (players.ts) with other habits, so what's
 * compared is the way of playing and never how well somebody wrote it. A way is only data: the search for an unbeatable one mixes them.
 */
export interface Hands {
  /** Steps before it notices a new piece, between two decisions, and to move the arrow (once, and more for each file). */
  react: number;
  think: number;
  aim: readonly [number, number];
  /** Winds up to this many notches too few or too many, answers with a wrong piece, and lands a file off (percent). */
  windOff: number;
  wrong: number;
  fileOff: number;
}

export interface Way {
  name: string;
  hands: Hands;
  /** What it attacks with, and how often each comes up. */
  attack: Readonly<Partial<Record<PieceId, number>>>;
  /** Where: the emptiest file, always one, each in turn, or any. */
  where: "open" | "one" | "spread" | "any";
  /** The bar it holds back before it attacks. */
  keep: number;
  /** How often (percent) it answers a piece on its way to its edge, and from how many points up. */
  answer: number;
  answerFrom: number;
  /** none: never. sense: when it does enough. all: whenever the bar has it. heroes: saves up for them, and sense for the rest. */
  cards: "none" | "sense" | "all" | "heroes";
  /** How often (percent) an attack is a pair that belongs together (a hand behind a rook, three pawns, a clock behind a pawn). */
  combos: number;
  /** Its deck: a ready-made one, or 20 of the cards that fit. */
  /** `do:turn`, `do:frozen` and the like: action cards with that effect, or that state on theirs. */
  deck?: "heroes" | "actions" | "upgrades" | "stop" | "low" | `do:${string}`;
  /** No habits at all: it plays every move ahead before it makes one (reader.ts). */
  reads?: true;
  /** A piece it never sends. */
  never?: PieceId;
}

export const GOOD: Hands = { react: 7, think: 6, aim: [3, 1], windOff: 0, wrong: 3, fileOff: 1 };
export const BEGINNER: Hands = { react: 16, think: 22, aim: [8, 2], windOff: 2, wrong: 40, fileOff: 12 };

const MIX = { pawn: 5, passer: 3, knight: 4, bishop: 4, rook: 2, queen: 2, king: 3, jester: 2, fork: 2, broker: 2, clock: 1 } as const;
export const ALL_PIECES: readonly PieceId[] = ["pawn", "passer", "knight", "bishop", "rook", "queen", "king", "jester", "clock", "hand", "fork", "broker"];

const good: Way = { name: "good", hands: GOOD, attack: MIX, where: "open", keep: 2000, answer: 95, answerFrom: 1, cards: "sense", combos: 40 };

/** The ways the brief names, each with a good player's hands but the beginner. */
export const WAYS: readonly Way[] = [
  good,
  { ...good, name: "one file", where: "one", attack: { rook: 8, clock: 5, pawn: 3, bishop: 1, jester: 1, hand: 1 }, answer: 30, answerFrom: 3, keep: 0, combos: 20 },
  { ...good, name: "spreads out", where: "spread", attack: { passer: 6, knight: 4, bishop: 3, pawn: 3 }, keep: 0, answer: 35, answerFrom: 3, combos: 0 },
  { ...good, name: "one, answers", where: "one", attack: { rook: 8, clock: 4, pawn: 3, knight: 2, king: 2 }, answer: 80, answerFrom: 1, keep: 1000, combos: 40 },
  { ...good, name: "spread, ans.", where: "spread", attack: { passer: 6, knight: 4, bishop: 3, pawn: 3 }, answer: 80, answerFrom: 1, keep: 1000, combos: 0 },
  { ...good, name: "defends", keep: 7500, answer: 100, attack: { rook: 3, pawn: 3, queen: 2, king: 2 } },
  { ...good, name: "attacks", keep: 0, answer: 20, answerFrom: 4 },
  { ...good, name: "heroes", cards: "heroes", deck: "heroes", keep: 1500 },
  { ...good, name: "many cards", cards: "all", deck: "actions", keep: 1000 },
  { ...good, name: "no cards", cards: "none" },
];
export const beginner: Way = { ...good, name: "beginner", hands: BEGINNER, keep: 500, answer: 60, answerFrom: 1, combos: 5, cards: "sense" };
export const reads: Way = { ...good, name: "reader", cards: "none", reads: true };
/** Nothing but one piece, never an answer and never a card. */
export const only = (piece: PieceId): Way => ({ ...good, name: `only ${piece}`, attack: { [piece]: 1 }, answer: 0, keep: 0, cards: "none", combos: 0 });
/** A good player whose attacks are mostly one piece: a hand goes behind what's stopped, so its own attack is with its friends. */
export const likes = (piece: PieceId): Way => ({ ...good, name: `likes ${piece}`, attack: { ...MIX, [piece]: 45 } });
/** A good player who never sends one piece (its own answers with it are left out too). */
export const without = (piece: PieceId): Way => ({ ...good, name: `without ${piece}`, attack: { ...MIX, [piece]: 0 }, never: piece });

/** Whether a card belongs in a kind of deck. */
export function fits(deck: NonNullable<Way["deck"]>, c: CardDef): boolean {
  switch (deck) {
    case "heroes": return c.type === "hero";
    case "actions": return c.type === "action";
    case "upgrades": return c.type === "passive";
    // Holding, turning and shoving: nothing of theirs gets anywhere.
    case "stop": return c.type === "action" && c.effects.some((e) => e.do === "turn" || e.do === "shove" || e.do === "wall" || e.do === "swap" || (e.do === "status" && e.who === "theirs"));
    case "low": return c.tier === 1;
    default: return c.type === "action" && c.effects.some((e) => e.do === deck.slice(3) || (e.do === "status" && e.who === "theirs" && e.status === deck.slice(3)));
  }
}
