/**
 * Rush (a working name; Eric, Dec 30-31, 2026): two sides send wind-up chess pieces across one board in real time, and the first to 21
 * points wins. The whole game's shapes, shared by the rules (this folder), the cards (cards/) and the screen (packages/app/src/rush/).
 * The rules are pure: no clock, no randomness but the battle's own seed, no drawing. One `step` is `TICK_MS`, so the same seed and the same
 * commands always play out the same battle (a server can run it later). The design: notes/rush/design.md on claude/director-notes.
 */
import type { Champ, ChampionEvent, ChampionHand, ChampionId, Field, Shot } from "./champions/types.ts";

/** A step of the rules. The screen draws in between, from the step before to this one. */
export const TICK_MS = 50;
/** The board: 8 files (x) by 8 ranks (y), in thousandths of a square, whole numbers only. Side 0 starts at y 0 and walks up. */
export const SQUARE = 1000;
export const FILES = 8;
export const RANKS = 8;

/** 0: you, from the bottom. 1: them, from the top. */
export type Side = 0 | 1;
/** Both sides' level, 1 to 3: it rises for both at the same moment. */
export type Level = 1 | 2 | 3;

/** The pieces in the tray. */
export type PieceId = "pawn" | "passer" | "knight" | "bishop" | "rook" | "queen" | "king" | "jester" | "clock" | "hand" | "fork" | "broker";
/** What a piece on the board is: one from the tray, a pawn a broker made, or a hero a card dropped. */
export type UnitKind = PieceId | "tiny" | `hero:${string}`;

/** How a piece gets across. */
export type Walk = "straight" | "diagonal" | "hop" | "wander";

export interface UnitDef {
  kind: UnitKind;
  /** Points for getting across. */
  points: number;
  walk: Walk;
  /** Thousandths of a square a step. */
  speed: number;
  /** What it pushes with; pieces of a side in a row add theirs up. */
  push: number;
  hp: number;
  /** Damage a step to what it's touching. */
  hit: number;
  /** Half the room it takes along its file, in thousandths of a square: two touching pieces stand both their radiuses apart. */
  radius: number;
  /** The steps it walks before its wind is out, and what sending it takes from the bar. */
  wind: number;
  cost: number;
}

export interface Unit {
  /** Its own for the whole battle; the screen keys on it. */
  id: number;
  side: Side;
  kind: UnitKind;
  x: number;
  y: number;
  /** The way it's going: 1 up the board, -1 down (a turned piece walks home, and scores for the other side if it gets there). */
  dir: 1 | -1;
  /** Sideways: -1, 0 or 1 (a bishop's, a wanderer's). */
  dx: -1 | 0 | 1;
  hp: number;
  maxHp: number;
  /** Steps of wind left. 0: it stands still where it is, until it's wound up, beaten or pushed home. */
  wind: number;
  maxWind: number;
  /** What's on it now, each with the steps left. `by`: the champion it's from, for its look. */
  on: { effect: StatusId; left: number; power?: number; by?: ChampionId }[];
  /** A piece's own memory: steps to a king's next stomp, a broker's next pawn, a fork's next zap, a wanderer's next change of way. */
  next?: number;
  /** Turned around: the steps until it comes back to face the other side by itself, 0 once it has. A piece is never turned twice. */
  back?: number;
  /** A knight's hops left. While it's in the air it has the status "hopping" and nothing touches it. */
  hops?: number;
  /** The friends a hand has wound already. */
  wound?: number[];
  /** The piece of the other side it's pressed against now, if any (the screen can show it pushing). */
  against?: number;
  /** A king standing still between two walks. */
  resting?: true;
}

/**
 * frozen: can't walk, push or hit, and its wind waits. stuck: can't walk, but still pushes and hits. hidden: the other side can't see it (the
 * computer may not use it either). strong: `power` percent more push and hit. slowed, hasted: `power` percent. burning: `power` damage a step.
 * shielded: takes no damage and can't be turned. marked: every damage counts double. lifted: in the air, out of everyone's reach. hopping and shoved are the rules' own (a knight in the air; a piece being knocked back).
 */
export type StatusId = "frozen" | "slowed" | "hasted" | "shielded" | "stuck" | "hidden" | "strong" | "burning" | "marked" | "lifted" | "hopping" | "shoved";

export type CardId = string;
export type Rarity = "common" | "uncommon" | "rare" | "legendary";
/** action: happens now. passive: stays on for the battle. hero: a boss or a champion who drops onto the board. */
export type CardType = "action" | "passive" | "hero";

export interface CardDef {
  id: CardId;
  /** The three strengths of one card share a family ("frost"). */
  family: string;
  name: string;
  type: CardType;
  rarity: Rarity;
  /** The level you need to play it. */
  tier: Level;
  /** What it takes from the bar. */
  cost: number;
  /** One plain sentence. */
  text: string;
  /** Where it lands: on the arrow's file, on everything, or nowhere on the board. */
  aim: "file" | "board" | "self";
  /** Gone for the battle once played. */
  once?: true;
  effects: readonly CardEffect[];
  /** Whose picture and moment it borrows (a boss's or a champion's id), if any. */
  from?: string;
}

/** What a card does, in parts the rules know. The cards are made only of these; a new part is added here and in rules/effects.ts. */
export type CardEffect =
  | { do: "status"; who: "theirs" | "yours" | "all"; where: "file" | "wide" | "board"; status: StatusId; steps: number; power?: number }
  | { do: "damage"; who: "theirs" | "all"; where: "file" | "wide" | "board"; amount: number }
  | { do: "turn"; who: "theirs" | "all"; where: "file" | "wide" | "board"; /** Only so many, nearest your edge first. */ count?: number }
  | { do: "shove"; who: "theirs" | "all"; where: "file" | "wide" | "board"; squares: number }
  | { do: "pull"; steps: number }
  | { do: "wind"; who: "yours"; where: "file" | "wide" | "board"; /** Of a full wind. */ percent: number }
  | { do: "unwind"; who: "theirs"; where: "file" | "wide" | "board"; percent: number }
  | { do: "send"; kind: UnitKind; count: number; where: "file" | "wide" | "spread" }
  | { do: "swap"; who: "theirs"; where: "file" | "wide" | "board"; count: number; /** The ones worth the most instead of the nearest your edge. Never a hero, either way. */ best?: true }
  | { do: "wall"; ranks: 1 | 2; steps: number; hp: number }
  | { do: "zapSame"; where: "file" | "board"; amount: number }
  | { do: "bar"; amount: number }
  | { do: "draw"; count: number }
  | { do: "upgrade"; kinds: readonly PieceId[] | "all"; stat: "hp" | "push" | "speed" | "hit" | "wind" | "points" | "cost"; percent: number }
  | { do: "hero"; hero: string };

export interface SideState {
  /** The file its arrow is on, 0 to 7. */
  aim: number;
  /** The bar, in thousandths. */
  bar: number;
  /** Pieces sent and paid for that stand in the strip until their home square on that file (0 to 7) is clear, the first sent first (at most `RUSH.waits`). */
  waiting: { piece: PieceId; file: number }[];
  points: number;
  hand: CardId[];
  deck: CardId[];
  discard: CardId[];
  /** Passive cards played, in order. */
  passives: CardId[];
  /** Steps until the next card is drawn. */
  drawIn: number;
  /** Its champion bar and cards. */
  champs: ChampionHand;
}

/** Over the whole board, or from one file to another (0 to 7, both counted). `solid`: it can't be broken. `by` and `look`: a champion's. */
export interface Wall { id: number; side: Side; y: number; left: number; hp: number; from?: number; to?: number; solid?: true; by?: ChampionId; look?: string }

export interface Battle {
  tick: number;
  seed: number;
  /** The generator's own state. */
  rng: number;
  level: Level;
  sides: [SideState, SideState];
  units: Unit[];
  walls: Wall[];
  /** Someone brought champions. */
  champions: boolean;
  champs: Champ[];
  shots: Shot[];
  fields: Field[];
  nextId: number;
  /** Steps left of everything being drawn to the middle (the "pull" part), 0 when nothing is. */
  pull: number;
  over: { winner: Side | null; why: "points" | "time" } | null;
}

export type Command =
  | { side: Side; do: "aim"; file: number }
  /** A tap on a piece: it goes out on the arrow's file at once and its cost leaves the bar. With too little in the bar nothing happens and nothing is taken. */
  | { side: Side; do: "send"; piece: PieceId }
  | { side: Side; do: "card"; card: CardId }
  /** A tap on a champion's card. `champ` is who the player saw there, so a second tap never plays the card that took its place. */
  | { side: Side; do: "champ"; slot: number; champ: ChampionId };

/** What happened in a step, for the screen and the sounds. The rules never read them. */
export type RushEvent =
  | ChampionEvent
  | { e: "sent"; unit: number; side: Side; kind: UnitKind }
  | { e: "crossed"; unit: number; side: Side; kind: UnitKind; points: number; x: number }
  | { e: "bumped"; a: number; b: number; x: number; y: number }
  | { e: "hurt"; unit: number; amount: number }
  | { e: "gone"; unit: number; kind: UnitKind; side: Side; x: number; y: number; why: "beaten" | "burst" | "zapped" }
  | { e: "turned"; unit: number }
  | { e: "hopped"; unit: number }
  | { e: "stomped"; unit: number; x: number; y: number }
  | { e: "burst"; unit: number; x: number; y: number }
  /**
   * A fork's zap (`by`) or a card's (`by` null), for the whole chain, in the order it jumps: each piece where it stands, and the one it jumped
   * from. Each also gives its "hurt", and one it kills "gone" with why "zapped".
   */
  | { e: "zapped"; side: Side; by: number | null; units: { id: number; x: number; y: number; from: number | null }[] }
  /**
   * A hero does its trick (heroes.ts), on the file it's on. `units`: the pieces it reached or sent, in no order that matters; none for a wall
   * or more in the bar. What it sets off tells its own story too, right after (`turned`, `wound`, `sent`, `zapped`).
   */
  | { e: "acted"; unit: number; side: Side; hero: string; file: number; trick: readonly CardEffect[]; units: number[] }
  | { e: "wound"; unit: number; by: number }
  | { e: "stopped"; unit: number }
  | { e: "card"; side: Side; card: CardId; file: number }
  | { e: "drew"; side: Side; card: CardId }
  | { e: "level"; level: Level }
  /** Nothing was sent or played, and nothing taken. full: no room on the board, or too many waiting already. */
  | { e: "refused"; side: Side; why: "bar" | "level" | "full" }
  | { e: "over"; winner: Side | null };

/**
 * The rules' front door (index.ts):
 *   newBattle(seed, decks: [CardId[], CardId[]], champions?: [ChampionId[], ChampionId[]]): Battle
 *   step(b: Battle, commands: readonly Command[]): RushEvent[]      changes `b` in place
 *   botCommands(b: Battle, side: Side, skill: "easy" | "normal" | "hard", memory: BotMemory): Command[]
 *   unitDef(b: Battle, side: Side, kind: UnitKind): UnitDef          with the side's passive cards counted in
 */
