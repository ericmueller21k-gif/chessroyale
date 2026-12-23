import type { ItemLook } from "@chessroyale/core";
import type { ChatBlock } from "../protocol.ts";
import type { GoldBreakdown, RoundResult } from "./economy.ts";
import type { AdjustAction } from "./adjust.ts";
import type { FightEnd } from "./fight.ts";
import type { Revealed } from "./reveal.ts";
import type { Army, Color, Held, Kind, Offer, StarCount } from "./types.ts";

/**
 * Auto Chess between two people: the messages between the app and the game's object (docs/areas/autochess.md, "Two players"). The server
 * decides everything; the app says what was tapped and draws the state it is sent. A player is only ever sent their own side of the game
 * (`you`) and what the reveals have shown of the other (`them`): never the other's gold, shop or hidden pieces. Nothing the server rolls
 * comes from a seed a player could work out: every roll is drawn fresh.
 * 1: the first.
 */
export const AC_PROTOCOL = 1;

/** The server's answer to an app on another protocol: it reloads (once) to get the new app. */
export const AC_UPDATE = "HunChess has been updated. Reloading…";

/** A player as both players see them. `flag`: their country's (two capital letters), when they show one. */
export interface AcPlayer {
  uid: string;
  name: string;
  look: ItemLook | null;
  flag?: string;
}

/** Waiting for both players, the meeting, buying, the starred pieces' moves, the fight, the round's result, the game over. */
export type AcPhase = "waiting" | "meet" | "buy" | "move" | "fight" | "result" | "over";

/**
 * Why a game ended: a side ran out of HP, pressed Leave, or stayed away past `goneSeconds` (or did nothing for `idleRounds`); the last
 * round was played (`maxRounds`: more HP wins, the same is a tie); or, with no winner, both stayed away, or one never opened it (or left
 * before both had).
 */
export type AcEndWhy = "hp" | "rounds" | "left" | "gone" | "both_gone" | "noshow";

export interface AcEnd {
  winner: "you" | "them" | null;
  why: AcEndWhy;
}

/** What both players see of a side all game. */
export interface AcSideView {
  hp: number;
  level: number;
  xp: number;
}

/** Your own side. */
export interface AcYouView extends AcSideView {
  gold: number;
  /** Your streaks as the round began (the income's lines name them). */
  wins: number;
  losses: number;
  /** Your army; in the move step as your moves have left it. */
  army: Army;
  /** The shop's offers, and how many rerolls this round (the next one's price); shut outside the buy step. */
  shop: { slots: Offer[]; rerolls: number };
  /** This round's income, line by line. */
  income: GoldBreakdown;
  /** While buying: your pieces they haven't seen yet, and the next of them to be revealed. */
  unseen?: string[];
  next?: string | null;
  /** In the move step: what you've moved so far, and your army and theirs as the buying ended (startStars plays them again). */
  moves?: AdjustAction[];
  start?: Army;
  /**
   * How many rounds in a row before this one you did nothing at all, while you've done nothing in this one either (missing: none, or you
   * have). At `idleRounds` - 1 this round is the last before you count as gone.
   */
  idle?: number;
}

/** The other side, as far as you may see it. */
export interface AcThemView extends AcSideView {
  king: string;
  bench: Held[];
  /** While buying: their pieces not revealed yet (squares only), and the revealed ones. */
  circles?: string[];
  revealed?: Revealed[];
  /** From the move step on: their army (as the buying ended; from the fight on, with their moves). */
  army?: Army;
}

/** The fight: its start, the stars on the board then, and the moves worked out so far (`done`: all of them). */
export interface AcFightView {
  fen: string;
  stars: Record<string, StarCount>;
  moves: string[];
  done: boolean;
}

/** A round's result as you see it ("bot" in `result` is the other player). */
export interface AcOutcomeView {
  result: RoundResult;
  end: FightEnd | "both_checked";
  winner: Color | null;
  gain?: number;
  /** Your next round's gold, line by line (null: the game is over). */
  next: GoldBreakdown | null;
}

/** The whole game as one player may see it: sent on every change. Times are the server's (each message carries its clock, `now`). */
export interface AcView {
  code: string;
  phase: AcPhase;
  /** When this step began and when it ends (null: not known yet, or the game is over). */
  phaseAt: number;
  endsAt: number | null;
  /** 0 before the first round. */
  round: number;
  /** Your color this round. */
  color: Color;
  players: { you: AcPlayer; them: AcPlayer };
  you: AcYouView | null;
  them: AcThemView | null;
  fight: AcFightView | null;
  outcome: AcOutcomeView | null;
  /** Who has pressed Next round. */
  ready: { you: boolean; them: boolean };
  /** The other player's connection is down: when they lose if they aren't back (null: they're here). */
  themGoneUntil: number | null;
  end: AcEnd | null;
  /** Short steps (a test's game). */
  quick?: true;
  /** One of the two invited the other: Play again invites them, never a stranger. */
  invited?: true;
}

/** What a tap asks for. Each names what it was made on (the offer, the piece), so one that comes late or twice never does something else. */
export type AcAction =
  | { t: "buy"; slot: number; kind: Kind; square: string }
  | { t: "hold"; slot: number; kind: Kind; square: string }
  | { t: "place"; index: number; kind: Kind; square: string }
  | { t: "sell"; square: string; kind: Kind }
  | { t: "sellHeld"; index: number; kind: Kind; square: string }
  /** `done`: the rerolls this round so far, as the app shows them. */
  | { t: "reroll"; done: number }
  /** `level`, `xp`: yours before it, as the app shows them. */
  | { t: "xp"; level: number; xp: number }
  | { t: "move"; from: string; to: string }
  | { t: "undo"; at: string }
  | { t: "next" }
  /** A tap anywhere on the game: you're there (it does nothing else; the app sends it at most once a round). */
  | { t: "here" };

export type AcClientMessage =
  | { t: "hello"; v?: number }
  /** An action, with the round it belongs to. */
  | (AcAction & { round: number })
  | { t: "leave" }
  /** A line of the meeting's quick chat (its place in QUICK_CHAT). */
  | { t: "say"; line: number };

export type AcServerMessage = (
  /** `no`: the action you just sent wasn't taken (it came too late, or the offer had changed), and this is the game as it is. */
  | { t: "state"; game: AcView; no?: true }
  | { t: "said"; from: "you" | "them"; line: number }
  | { t: "sayNo"; reason: "gap" | "burst" | "repeat" | "mod" | "signin"; retryAt: number; message?: string; block?: ChatBlock }
  | { t: "error"; message: string; reload?: boolean }
  | { t: "closed" }
) & { now?: number };
