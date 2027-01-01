/**
 * The Control Room's player tools as its page and the server both read them (Dec 31; server control-players.ts): types only, so nothing of
 * it ships to players. Every time is in milliseconds. Every text is plain text: a player's own words are never HTML.
 *
 *   GET  /api/control/players?q=            ControlSearch     (nothing typed: who was here last)
 *   GET  /api/control/players/:id           ControlPlayer
 *   GET  /api/control/players/:id/story     ControlStory      (?before= its `more`, for the next page)
 *   GET  /api/control/things?q=&kind=       ControlThings     (kind: a ControlGroup, or none for all; a group with nothing typed: all of it)
 *   POST /api/control/preview               ControlAsk        -> ControlPreview
 *   POST /api/control/do                    ControlDoIt       -> ControlDone | ControlHeld
 *   GET  /api/control/acts                  ControlActs       (?before= its `more`)
 *   GET  /api/control/waiting               ControlWaitingList
 *   POST /api/control/waiting/yes           { id, look, over? } -> ControlDone
 *   POST /api/control/waiting/no            { id }              -> { no: true }
 *
 * A refusal is ControlRefusal, with its status: 404 when there's no such player, 409 for anything else said in words.
 */
import type { ItemLook } from "./crates.ts";
import type { RankView } from "./ranked.ts";

/** An account's standing. `closed`: by us or by its player; `banned`: by fair play. */
export type ControlStanding = "open" | "closed" | "banned";
/** A player in a list: what they wear is `look`. `email`: never for Claude. */
export interface ControlPlayerRow {
  id: string;
  name: string;
  icon: string;
  look: ItemLook;
  level: number;
  joinedAt: number;
  standing: ControlStanding;
  email?: string | null;
}
/** Found by part of a name, or a whole email or account id. At most 20. */
export interface ControlSearch {
  players: ControlPlayerRow[];
}

/** A copy of a crate item, ready to draw. `name`: "Red Santa Hat". `words`: with its purity. */
export interface ControlCopy {
  id: string;
  def: string;
  color: string;
  color2?: string;
  blemish: number;
  seed: number;
  name: string;
  words: string;
  /** When they got it, and where it came from ("Winter Crate", "A gift from us"). */
  at: number;
  from: string;
  worn: boolean;
  /** How many etchings it has. */
  etched: number;
  /** It can never be traded. */
  locked: boolean;
}
/** An amount of something, and the `thing` a take sends. `given`: how many of them we gave (their items can't be traded). */
export interface ControlHolding {
  thing: ControlCounted;
  name: string;
  n: number;
  given: number;
}
export interface ControlPlayer {
  player: ControlPlayerRow;
  lastSeen: number;
  /** `bought` and `earned`: null for Claude. */
  coins: { all: number; bought: number | null; earned: number | null };
  /** Crates, crate keys and boss tokens. */
  holds: ControlHolding[];
  copies: ControlCopy[];
  champions: { id: string; chroma: string; name: string; worn: boolean }[];
  /** Coin-shop things: boards, God King looks and chat packs. */
  shop: { id: string; kind: "board" | "king" | "chat"; name: string }[];
  /** Each ladder they've played. */
  ranks: { mode: string; rank: RankView; games: number; wins: number }[];
  /** The last 20, newest first. `says`: "Won a 50 v 50". */
  matches: { at: number; mode: string; says: string }[];
  /** Coin purchases, newest first. null for Claude. */
  purchases: { order: string; coins: number; cents: number; status: string; at: number | null }[] | null;
  /** The pages about them that exist already. `case`: null when fair play has none. Each null for Claude. */
  links: { payments: string | null; case: string | null };
  /** Each thing whose count isn't what its history adds up to (always empty, unless something is wrong). */
  wrong: string[];
}

/** A piece of a sentence. `copy`: an item to draw or open; `player`: another player's account id. */
export interface ControlPart {
  text: string;
  copy?: Pick<ControlCopy, "def" | "color" | "color2" | "blemish" | "seed">;
  player?: string;
}
/** What a row's one button does: send this act, or open this page. `no`: greyed, with why. */
export type ControlButton = { label: string; act: ControlAct } | { label: string; href: string } | { label: string; no: string };
export interface ControlStoryRow {
  id: string;
  at: number;
  says: ControlPart[];
  /** Who did it, when we did: "You", "Claude, for you" or "Another admin" (to Claude: "Claude" or "An admin"), and why. */
  by?: string;
  why?: string;
  button: ControlButton | null;
}
export interface ControlStory {
  rows: ControlStoryRow[];
  /** For the next page's `before`; null: that's all. */
  more: string | null;
  /** What hasn't changed, on the first page only: "Nothing has left this account since December 12." */
  still: string[];
}

/** Something to give, found by what was typed. */
export interface ControlThing {
  kind: "item" | "board" | "king" | "chat" | "crate" | "champion" | "tokens" | "keys" | "coins";
  /** An item's def, a coin-shop thing's, crate's, champion's or boss's id. */
  id: string;
  name: string;
  /** "Rare · Head". */
  about: string;
  /** The crates it comes from, by name. */
  crates?: string[];
  /** The colors to pick from, and a second one for an item with two. */
  colors?: { id: string; name: string; hex: string }[];
  colors2?: { id: string; name: string; hex: string }[];
  /** The Smiley Face's expressions. */
  faces?: { id: string; name: string }[];
  /** The color the words typed picked ("red hat"). */
  color?: string;
  /** It never trades, so "can be traded" stays greyed. */
  neverTrades?: true;
}
/** The filters over what can be given. crates: crates, keys and tokens. boards: boards, God King looks and chat packs. */
export type ControlGroup = "items" | "coins" | "crates" | "champions" | "boards";
export interface ControlThings {
  things: ControlThing[];
}

export type ControlCounted = { kind: "crate"; id: string; n: number } | { kind: "tokens"; id: string; n: number } | { kind: "keys" | "coins"; n: number };
/** What a give sends. An item's `color` left out: its first; `purity` 0 to 100, left out: 100. A board, king or chat is "shop". */
export type ControlGiven =
  | { kind: "item"; id: string; color?: string; color2?: string; purity?: number; face?: string }
  | { kind: "shop"; id: string }
  | { kind: "champion"; id: string; chroma: string }
  | ControlCounted;
/** What a take sends: a copy by its own id, a champion in one color, or an amount. */
export type ControlTaken = { kind: "item"; id: string } | { kind: "champion"; id: string; chroma: string } | ControlCounted;
/** `tradeable`: items and crates only. `putBack`: a story row's loss. `undo`: one of our acts. */
export type ControlAct = { do: "give"; thing: ControlGiven; tradeable?: true } | { do: "take"; thing: ControlTaken } | { do: "putBack"; op: string } | { do: "undo"; id: string };

/** `player`: their account id (an undo from "Done lately" may leave it out: the act knows whose it was). */
export interface ControlAsk {
  player?: string;
  act: ControlAct;
}
/** What would happen, a sentence each. `look` goes back with the confirm, so only what was read is done. */
export interface ControlPreview {
  says: string[];
  look: string;
  /** tap: Confirm does it. over: it's past a day's limit (`limit` says which): send `over: true`. yes: Claude's, it will wait for Eric. */
  asks: "tap" | "over" | "yes";
  limit?: string;
  /** What's been given in the last 24 hours and the most there is, before this. */
  today: { gifts: ControlCount; coins: ControlCount; things: ControlCount; counts: ControlCount };
}
export interface ControlCount {
  done: number;
  max: number;
}
/** `request`: 8 to 64 letters, digits, - or _, made once per confirm screen and sent again by a retry: a second tap does nothing more. */
export interface ControlDoIt extends ControlAsk {
  request: string;
  why: string;
  look: string;
  over?: boolean;
}
/** Done. `says`: "Gave Red Santa Hat (100% purity)." `id`: to undo it. `again`: this tap was a second one. */
export interface ControlDone {
  id: string;
  says: string;
  again?: true;
}
/** Claude's, waiting for Eric's yes. */
export interface ControlHeld {
  waiting: string;
  says: string[];
}
/** `over`: send it again with `over: true`. `now`: what would happen now, when it changed since the look. */
export interface ControlRefusal {
  message: string;
  over?: true;
  now?: ControlPreview;
}

/** Done lately. `player`: null once the account is deleted. */
export interface ControlActRow {
  id: string;
  at: number;
  by: string;
  says: string;
  why: string | null;
  player: { id: string; name: string } | null;
  /** It went past a day's limit, with a passkey. */
  over: boolean;
  button: ControlButton;
}
export interface ControlActs {
  acts: ControlActRow[];
  more: string | null;
}

/** One thing waiting for Eric's yes: part of "Needs you". `preview`: what a yes would do now, or why it can't be done anymore. */
export interface ControlWaiting {
  id: string;
  at: number;
  by: "Claude";
  player: { id: string; name: string };
  why: string;
  preview: ControlPreview | { no: string };
}
export interface ControlWaitingList {
  waiting: ControlWaiting[];
}
