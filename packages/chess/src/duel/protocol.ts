import type { ChampionWorn, DuelZone, ItemLook, RankChange, RankView, WornEtching, XpGrant } from "@chessroyale/core";
import type { ChatBlock, ChatRefusal, NetChatLine } from "../protocol.ts";
import type { Color, DuelConduct, DuelEnd } from "./rules.ts";

/**
 * Ranked 1 v 1's messages between the app and a game's object (docs/areas/ranked.md, "The protocol"). Every message
 * from the server carries `now` (its clock), so the app can turn its times into local ones.
 * 1: the first.
 */
export const DUEL_PROTOCOL = 1;

/**
 * The app's heartbeat on a game's socket (Dec 18; `DUEL_LINK`): the app sends this plain text, and the game's object answers `DUEL_PONG`
 * through the runtime's own auto-response, so a ping never wakes the game or reaches its messages (no socket limit counts it). Not JSON,
 * so neither side can read it as a message.
 */
export const DUEL_PING = "ping";
export const DUEL_PONG = "pong";

/** A player as both players see them: the versus screen's and the board's strips. */
export interface DuelPlayerView {
  /** Their account (for their profile), and their account's name. */
  uid: string;
  name: string;
  look: ItemLook | null;
  /** Their 1 v 1 rank as the game began. */
  rank: RankView;
  /**
   * Their country's flag after their name (Dec 6; core's country-flag.ts): two capital letters, from their account as they joined.
   * Missing: none known, or they turned "Show my flag" off (then nothing of it is sent).
   */
  flag?: string;
  /**
   * Scoresheets (part 3, Dec 17; docs/areas/scoresheets.md): the crate etching on each copy they wear, with its counts as the game began.
   * Both players' screens pop a count by its player's clock as a move adds to it, and show it on a tap of their pawn. Missing: none, or
   * scoresheets aren't open to them (TRACKERS.enabled; an admin's while it's off), or a game that doesn't count (the test ladder's).
   */
  etchings?: WornEtching[];
  /**
   * The forged etchings on what they wear, the same way (Dec 30), in a field of their own: an app from before it reads `etchings` as one
   * etching an item, so it goes on showing the crate's alone. Missing: none, or an older server.
   */
  forged?: WornEtching[];
  /**
   * The champion they wear, in his color (Dec 28; docs/decisions/2026-12-28-finisher-1v1.md), from the server's own read of their account as
   * the game was made: he finishes the losing king on the final board if they win. Missing: the God King, or an older server.
   */
  champion?: ChampionWorn;
}

/** Where a game is: waiting for both players, the versus moment, the vote, the overlay, play, over. */
export type DuelGamePhase = "waiting" | "versus" | "vote" | "overlay" | "play" | "over";

/** A game as a player sees it (everything is public between the two). */
export interface DuelView {
  /** A Weekly Cup game (docs/areas/events.md): its event, round and board (the strip says "Weekly Cup · Round 4 · Board 18"). */
  event?: { id: string; name: string; round: number; rounds: number | null; board: number };
  code: string;
  phase: DuelGamePhase;
  players: Record<Color, DuelPlayerView>;
  /** When the versus moment began and the vote opens and closes (server times; null until known). */
  versusAt: number | null;
  voteAt: number | null;
  voteEndsAt: number | null;
  picks: Record<Color, DuelZone | null>;
  /** The control the vote gave (its id), the clock it plays (seconds, increment: a test's own), and when play began. */
  control: string | null;
  clock: { baseSeconds: number; incrementSeconds: number } | null;
  startsAt: number | null;
  fen: string;
  moves: string[];
  sans: string[];
  /** How long each move took (ms), for Focus mode's move list (Dec 30). Missing: an older server. */
  times?: number[];
  /** Each side's time left as of `turnAt`, and whether the side to move's clock is running. */
  clocks: Record<Color, number>;
  turnAt: number;
  running: boolean;
  /** The side to move's first move is due by then (null once both have made theirs). */
  firstMoveBy: number | null;
  drawOffer: Color | null;
  /** Each side may offer a draw now. */
  canOffer: Record<Color, boolean>;
  connected: Record<Color, boolean>;
  end: DuelEnd | null;
  /**
   * Who left early (ranked's leave rules, L1: the room's conductOf), decided as it ended: the result card's words follow it (the
   * one charged reads their own line, the other "No rank change."). Missing: not ended, or an older server.
   */
  left?: DuelConduct;
  /**
   * A test-ladder game (Dec 12; server test-ladder.ts): the tester's side. The other side is the server's own bot, and the tester's match
   * menu has Win and Lose (`testWin`, `testLose`). Missing in every other game.
   */
  testLadder?: Color;
}

/** What a finished game did for you: your rank's change and your coins (none for an aborted game). */
export interface DuelOutcome {
  /** Null when your rank didn't change (an aborted game, or fair play holding your rank). */
  change: RankChange | null;
  coins: number;
  /**
   * Ranked's leave rules (L1, Nov 9): this game was a dodge (you left before it started) or a leave (you abandoned it, or resigned
   * before your 3rd move), and the rank points it cost on top (0 in placements, or with fair play holding your rank). Missing: neither.
   */
  conduct?: { kind: "dodge" | "leave"; rp: number };
  /**
   * An unranked game: a test's clock on a server without test switches (nothing recorded), a Weekly Cup game (never rated), or since Dec 3
   * the same two players past their day's ranked games (RANKED_1V1.pair; kept, nothing of a rank moved).
   */
  unranked?: boolean;
  /** The game's XP (Nov 9; server/xp.ts), for the result screen's XP box. Missing: an older server, or none decided (no database). */
  xp?: XpGrant;
  /**
   * Fair play's check (Dec 1; server fairplay-duel.ts): this device scores these plies of the game (both sides', the judge's job: duel
   * judge.ts) and posts its numbers to POST /api/1v1/judge. Missing: nothing to score (an aborted or unranked game, or too short).
   */
  judge?: { game: string; plies: number[] };
}

/** The server's answer to an app on another protocol: it reloads (once) to get the new app. */
export const DUEL_UPDATE = "HunChess has been updated. Reloading…";

export type DuelClientMessage =
  | { t: "hello"; v?: number }
  | { t: "pick"; zone: DuelZone }
  /**
   * `ply`: the move's place (0 for White's first), so a resent move is never played twice. `away`: times the mover's page was switched
   * away from while it was their move (fair play's case page only, never scored: Dec 1; only a browser can see it).
   */
  | { t: "move"; uci: string; ply: number; away?: number }
  /** Resign; before both first moves, abort. */
  | { t: "resign" }
  /** Offer a draw, or accept the other side's offer. `accept`: only an accept (Dec 30): with no offer of theirs standing, nothing happens. */
  | { t: "draw"; accept?: true }
  | { t: "drawNo" }
  /** The test ladder's Win and Lose (its tester only, once both first moves are made): the bot resigns, or the tester does, with no leave mark. */
  | { t: "testWin" }
  | { t: "testLose" }
  | { t: "chat"; say: string; text?: string }
  | { t: "chatPrefs"; off?: boolean; muted?: string[]; typed?: boolean }
  | { t: "sync" };

export type DuelServerMessage = (
  /** `watch`: a watcher's (`/ws?watch=1`, the town's spectator view, Nov 27): `you` means nothing; it hears the game, never a chat or an outcome. */
  | { t: "welcome"; you: Color; game: DuelView; v: number; test?: boolean; watch?: true }
  /** The game in full (a phase change, a sync). */
  | { t: "game"; game: DuelView }
  | { t: "picks"; picks: Record<Color, DuelZone | null> }
  /** `took`: how long the move took (ms; missing: an older server). */
  | { t: "move"; uci: string; san: string; ply: number; took?: number; fen: string; clocks: Record<Color, number>; turnAt: number; running: boolean; firstMoveBy: number | null; drawOffer: Color | null; canOffer: Record<Color, boolean> }
  | { t: "moveNo"; ply: number; reason: string; game: DuelView }
  | { t: "draw"; drawOffer: Color | null; canOffer: Record<Color, boolean> }
  | { t: "presence"; connected: Record<Color, boolean> }
  | { t: "outcome"; outcome: DuelOutcome }
  /** `note`: to the one who typed it, when the other player doesn't see typed messages (their chat is off, or a quick-lines-only device). */
  | { t: "chat"; line: NetChatLine; note?: string }
  | { t: "chatLog"; lines: NetChatLine[]; packs: string[] }
  /** `block`: your chat ban (reason "mod", chat moderation). */
  | { t: "chatNo"; say: string; reason: ChatRefusal; retryAt: number; block?: ChatBlock; message?: string }
  /** `reload`: the app is out of date (DUEL_PROTOCOL): it reloads. */
  | { t: "error"; message: string; reload?: boolean }
  | { t: "closed"; reason: string }
) & { now?: number };
