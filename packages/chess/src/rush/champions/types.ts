import type { PieceId, Side, StatusId, Unit } from "../types.ts";

/**
 * Rush's champions: who they are (`ChampionDef`, one small file of data each) and what the battle keeps of them. What they do is made only
 * of the parts below, which the rules know (parts.ts). How to add or change one: docs/areas/rush.md, "Champions".
 */

/** A boss's own id ("grex"), so his drawing and his sounds are found by it. */
export type ChampionId = string;

/** What happens to one piece. */
export type Effect =
  /** One of each status at most on a piece: the longer one stays. */
  | { do: "status"; status: Exclude<StatusId, "hopping" | "shoved" | "lifted">; steps: number; power?: number }
  | { do: "damage"; amount: number }
  /** Of a full wind, in percent. Below zero takes it. */
  | { do: "wind"; percent: number }
  | { do: "turn" }
  /** Back toward its own edge, never over it. */
  | { do: "shove"; squares: number }
  /** The same, carried through the air: nothing touches it on the way. */
  | { do: "lift"; squares: number }
  /** It changes sides, rid of everything that's on it. */
  | { do: "repaint" };

/** Which pieces. Only those it would do something to are ever picked: nobody freezes a stopped piece, or turns a rook. */
export interface Pick {
  who: "theirs" | "yours";
  /** Which first: the nearest your edge, the nearest him, the one worth the most, or any. Left out: the nearest your edge. */
  by?: "edge" | "him" | "worth" | "any";
  /** How many. Left out: one. */
  count?: number | "all";
  /** Only so many ranks from your edge (4: your half). */
  ranks?: number;
  /** Only the 3 files with the most of them. */
  files?: 3;
  /** Only so far from the edge of the room he takes, in thousandths of a square: one that touches him is about 400 away. */
  reach?: number;
}

/** Where a field, a wall or a piece goes. Ranks are counted from your edge, 1 to 8. */
export type Place =
  /** Squares nothing of his lies on yet and he doesn't stand on himself, any of these ranks, at most `near` files from him (left out: any file). */
  | { at: "squares"; ranks: readonly [number, number]; near?: number }
  /** The line at the far edge of a rank, over the whole board or the 3 files (or the one) with the most of theirs. */
  | { at: "rank"; rank: number; files: 1 | 3 | 8 }
  /** A piece, or so far in front of it (thousandths of a square, the way it walks). */
  | { at: "piece"; pick: Pick; ahead?: number }
  /** His own fields of this look, used up by it. With too few of them, squares near him. */
  | { at: "fields"; look: string }
  /** Where he stands, or where the field it comes from lies. */
  | { at: "here" };

export type Part =
  /** Happens to the pieces picked, at once. `chance`: how often it works, in percent. */
  | { do: "touch"; look?: string; pick: Pick; each: readonly Effect[]; chance?: number }
  /**
   * Flies up a file from your edge, on the files with the most of theirs. It bursts on the first piece or champion it meets: `each` for all of
   * theirs within `burst` (0: only what it met). `through`: it goes on to the far edge instead, and does it to everything it meets, once.
   */
  | { do: "shot"; look: string; count: number; speed: number; burst: number; through?: true; each: readonly Effect[] }
  /**
   * Lies on the ground for `steps`. `each` happens to a piece once, as it steps in, or every `every` steps while it's inside. After `uses`
   * pieces it's used up. `then` happens where it lies if it lasts its whole life. `roams`: it goes after their pieces, this fast.
   */
  | {
    do: "field"; look: string; place: Place; count?: number; /** Half its width and half its depth, in thousandths of a square. */ size: readonly [number, number]; steps: number;
    who?: "theirs" | "yours"; each?: readonly Effect[]; every?: number; uses?: number; then?: readonly Part[]; roams?: number;
  }
  /** Stops their pieces until it's broken or its time is up. One in front of a piece only goes where it's whole on the board, and never where one of his side's stands already. Left without `hp` it can't be broken. */
  | { do: "wall"; look: string; place: Extract<Place, { at: "rank" | "piece" }>; steps: number; hp?: number }
  /** Pieces of yours, one for each of `kinds`. */
  | { do: "send"; look?: string; place: Place; kinds: readonly (PieceId | "tiny")[] }
  /** One of these, by weight. null: nothing comes of it (a balloon that pops). */
  | { do: "oneOf"; of: readonly (readonly [weight: number, part: Part | null])[] };

/** A part of an ult, `at` steps after he starts it, `times` times, `every` steps apart. */
export type TimedPart = Part & { at?: number; times?: number; again?: number };

export interface ChampionDef {
  id: ChampionId;
  name: string;
  /** 1 to 8, from both bars. */
  cost: number;
  /** Left out: by his cost (`RUSH.champs.hp`). */
  hp?: number;
  /** Half the room he takes across the files, for one who's drawn broad. Left out: `RUSH.champs.wide`. */
  wide?: number;
  /** How far to a side of his feet he's ever drawn, in thousandths of a square: he stands at least this far in from the board's side, so nothing of him is cut off. Measured: packages/app/test/rush-champ-reach.test.ts. */
  drawn: number;
  /** Goes off by itself every `every` steps. Each part that has something to do is done. */
  passive: { name: string; text: string; every: number; parts: readonly Part[] };
  /** `fills`: the steps a whole bar takes. It goes off once it's full and has something to do. */
  ult: { name: string; text: string; fills: number; parts: readonly TimedPart[] };
}

/** A champion on the board. His ids are out of the same row as the pieces', so none is used twice. */
export interface Champ {
  id: number;
  side: Side;
  champ: ChampionId;
  x: number;
  y: number;
  /** Where he came in: he wanders around here. */
  homeX: number;
  /** Where he's walking to, and the steps he still stands around before that. */
  toX: number;
  toY: number;
  pause: number;
  hp: number;
  maxHp: number;
  on: Unit["on"];
  /** Steps until his passive goes off. */
  next: number;
  /** His ult's bar, in steps, up to the `fills` of his ult. */
  ult: number;
  /** What's still to come of the ult he has started, with the steps until then. */
  doing: { in: number; part: Part }[];
  /** Pieces of the other side are pressed against him, their number. */
  pressed?: number;
}

export interface Shot { id: number; side: Side; by: ChampionId; look: string; x: number; y: number; speed: number; burst: number; through?: true; met: number[]; each: readonly Effect[] }

export interface Field {
  id: number;
  side: Side;
  by: ChampionId;
  look: string;
  x: number;
  y: number;
  /** Half its width and half its depth. */
  w: number;
  h: number;
  left: number;
  steps: number;
  who?: "theirs" | "yours";
  each: readonly Effect[];
  every?: number;
  uses?: number;
  then?: readonly Part[];
  roams?: number;
  /** Who's been touched: by id, the steps until it may be again (null: never). */
  met: Record<number, number | null>;
}

/** A side's champion cards. */
export interface ChampionHand {
  /** The champion bar, in thousandths. */
  bar: number;
  /** The cards you see. A card that's played is replaced where it was (null: the deck is empty). */
  cards: (ChampionId | null)[];
  /** The rest of the deck, the next first. */
  deck: ChampionId[];
}

/** What the champions do, for the screen and the sounds. `by` is always a champion's id, `unit` a piece's or a champion's on the board. */
export type ChampionEvent =
  /** He drops in. `slot`: the card he came from. */
  | { e: "champIn"; id: number; side: Side; champ: ChampionId; slot: number }
  /** The next card came into a slot. */
  | { e: "champCard"; side: Side; slot: number; champ: ChampionId | null }
  /** `from`: the piece that hurt him; left out for a shot or a field, whose own event says it. */
  | { e: "champHurt"; id: number; amount: number; from?: number }
  | { e: "champGone"; id: number; side: Side; champ: ChampionId; x: number; y: number }
  /** His passive goes off, or his ult starts (its parts follow after `RUSH.champs.windup`). */
  | { e: "passive"; id: number; side: Side; champ: ChampionId }
  | { e: "ult"; id: number; side: Side; champ: ChampionId }
  /** A part happens, from x and y. `units`: the pieces and champions it reached or sent. Empty with `missed`: it didn't work this time. */
  | { e: "part"; side: Side; by: ChampionId; part: Part; look: string | null; x: number; y: number; units: number[]; missed?: true }
  /** A shot bursts or runs through something. */
  | { e: "shotHit"; id: number; side: Side; by: ChampionId; look: string; x: number; y: number; units: number[] }
  /** A field does its thing to a piece, and a field is gone: used up, or its time ran out. */
  | { e: "fieldHit"; id: number; side: Side; by: ChampionId; look: string; unit: number }
  | { e: "fieldGone"; id: number; side: Side; by: ChampionId; look: string; x: number; y: number; why: "used" | "time" }
  | { e: "wallGone"; id: number; side: Side; by: ChampionId; look: string; y: number; why: "broken" | "time" }
  | { e: "repainted"; unit: number; side: Side }
  /** Nothing was played, and nothing taken. bar: the meter. champBar: his own bar. out: two are out. same: he's out already. */
  | { e: "champRefused"; side: Side; slot: number; why: "bar" | "champBar" | "out" | "same" };
