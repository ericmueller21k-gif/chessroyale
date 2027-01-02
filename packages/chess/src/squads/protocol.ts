import type { BossDifficultyId, ItemLook, MercItem } from "@chessroyale/core";
import type { LobbyCloseReason } from "../protocol.ts";
import type { MoveScore } from "../uci.ts";
import type { BlockError, SquadsBlock } from "./blocks.ts";
import type { BoardResult, Colour, Side } from "./board.ts";
import type { SquadsFormat, SquadsRound } from "./lobby.ts";
import type { AssistError, AssistUse, ChipError, ChoiceError, MatchResult, PlacedChip, Role, SquadsEvent } from "./match.ts";
import type { CoinWhy, ShopError } from "./mercenary.ts";
import type { TokenUse } from "./tokens.ts";
import type { SquadsMode, SquadsRules, SquadsVoteId } from "./votes.ts";

/**
 * Squads' messages between the app and the server, sent as JSON over WebSockets (docs/areas/squads.md, "The
 * server"). Two kinds of socket:
 *   - a **party** (`/api/squads/party/CODE/ws`): up to 4 friends gather under an invite code or link; the leader queues
 *     them; the party is told which lobby to join and its pass.
 *   - a **lobby** (`/api/squads/lobby/CODE/ws`): the 32 seats, the votes, the bracket and every match in it.
 * Times are server milliseconds; each server message carries `now` so the app can correct for clock offset. Moves are
 * UCI. `hello` carries the app's protocol version (`v`); a server that doesn't speak it says so ("error").
 *
 * Version 1 (Oct 10, 2026): the first (team clocks: one bank per squad for the whole tournament).
 * Version 2 (Oct 12, 2026): Squads v2. Same-move tokens in Pairs (`tokens`, `tokenLog`, "token"), move blocks in every
 * round (`block` both ways, "blockNo", `blockBanks`, `blocks`, `placed`), the final a majority vote (one duty for the
 * whole squad; the "vote" event); bot work answers carry the engine line's reply.
 * Version 3 (Oct 12, 2026): modes. The Mode vote first (an option can be `disabled`: "Coming soon"); Mercenary's
 * wallets and shop (`wallets` in the lobby and as a message, `buy`/`unbuy`, "bought", "shopNo", "coins"), items in a
 * match (`mode`, `delays`, `kit`, `stockfish`, `shields`, `assists`, `coins`; `assist` both ways, "assistNo"), coins
 * as "coins" events in a half, shielded blocks, and brilliant moves ("coins" with why "brilliant").
 * Version 4 (Oct 13, 2026): Eric's first Mercenary changes. The Breather is gone from the items (and with it the
 * match's per-side free seconds, `delays`); a brilliant move past its squad's cap for the match comes as "coins" with
 * 0 coins and `capped`; the base for playing a match is a "coins" event (why "played").
 * Version 5 (Oct 13, 2026): the Time chip. The time coin becomes the item "chip", kept from round to round (the
 * wallet's and the match's `chips`); `chip` both ways and "chipNo"; a half's `chips`.
 * Version 6 (Oct 13, 2026): chess time controls. The Clock vote's options are Bullet, Blitz and Rapid; a clock (the
 * rules') has its cap on a move (`capSeconds`) and a match its own (`capMs`); every option has an increment that banks.
 * Version 7 (Oct 13, 2026): resigning. "left" says how you left and what went on your record (`how`, `result`: a
 * loss, at the worst place your squad could still finish); someone who comes back to a seat they left gets an
 * "error" with `left`. (Leaving is still "leave": an app that never sends it is covered by the lobby wrapping up once
 * nobody is left.)
 * Also in version 7 (Oct 14, 2026): who's watching. `view` (the board a screen shows full size, sent when it changes)
 * and "viewers" (who else shows that board, when it changes). Optional both ways, so no new version: an app that never
 * sends `view` just isn't shown watching (and is sent no "viewers"), and one that doesn't know "viewers" ignores it.
 */
export const SQUADS_PROTOCOL = 7;

/** A squad's placement: 1st, 2nd, 3rd-4th (out in round 2), 5th-8th (out in round 1). */
export type SquadsPlacement = 1 | 2 | 3 | 5;

// ---------------- The lobby ----------------

export interface NetSquadsPlayer {
  id: string;
  name: string;
  isBot: boolean;
  connected: boolean;
  /** The party they came with (people who came alone have one of their own); null for a bot. */
  partyId: string | null;
  /** A bot plays this seat now: a bot, or a person's seat a bot has taken over (`replaced`: repeat no-shows, or they left). */
  botPlays: boolean;
  replaced?: true;
  /** They left the lobby (knocked out and gone to queue again, or quit). */
  left?: true;
  /** Missed actions this lobby (every one is logged). */
  misses: number;
  /** A person's account (their public profile: /api/profile/UID). */
  uid?: string;
  /** What they wear (sent once per player: keep the last one seen). */
  look?: ItemLook;
  /** A signed-in person's badge (the turn order's): their 1 v 1 tier's emblem id (null: in placements) and rating (null: none yet). */
  badge?: PlayerBadge;
}

export interface PlayerBadge {
  emblem: string | null;
  rating: number | null;
}

/** A squad: its seats in order (seat 0 is the rules' "player 1"), and its placement once it's out or has won. */
export interface NetSquad {
  id: number;
  seats: string[];
  placement: SquadsPlacement | null;
}

/** One match of the bracket. Round 0 is Relay (4 matches), 1 Pairs (2), 2 the final. */
export interface NetBracketMatch {
  /** "r0m2": round 1, match 3 (the key of its NetSquadsMatch). */
  key: string;
  round: SquadsRound;
  index: number;
  format: SquadsFormat;
  /** The two squads (ids): null until the round before decides them. */
  squads: [number | null, number | null];
  winner: number | null;
  /** waiting: for its squads; break: both are in, it starts at `startsAt`; playing (Armageddon included); over. */
  state: "waiting" | "break" | "playing" | "over";
  startsAt?: number;
  /** Once over: the points, and how it was decided. */
  points?: [number, number];
  how?: MatchResult["how"];
}

/**
 * The lobby, for every screen. Phases: waiting (the queue screen: people join until `fillAt`), filled (the seats are
 * full, bots in the empty ones, squads formed: the queue screen's full grid for a moment), vote (the pre-game votes),
 * bracket (the matches), results (every placement decided; the lobby closes LOBBY_LIFE later).
 */
export interface NetSquadsLobby {
  code: string;
  phase: "waiting" | "filled" | "vote" | "bracket" | "results";
  /** Everyone in it: people in the order they joined, then the bots. */
  players: NetSquadsPlayer[];
  seats: number;
  /** When bots fill the empty seats (server time); null in a lobby that waits for its test start. */
  fillAt: number | null;
  filledAt: number | null;
  /** Empty until the lobby fills. */
  squads: NetSquad[];
  /** Empty until it's drawn (after the votes). */
  bracket: NetBracketMatch[];
  /** The votes' result, once decided. */
  rules: SquadsRules | null;
  /** Every squad's team clock (empty until the bracket is drawn). */
  clocks: NetTeamClock[];
  /** Mercenary: every squad's wallet and shop, for everyone (empty in Classic, and until the bracket is drawn). */
  wallets: NetWallet[];
  /** A test lobby (the test controls): where it started, and whether a test control has been used (no rewards then). */
  test?: { start: SquadsRound; used: boolean };
  /**
   * This lobby counts for the Squads rank, for the match menu's cost line (Dec 5): matchmade (server squads-lobby.ts squadsRankedLobby)
   * with two squads or more with a person (core squadsCounts, as its ranks are written; #1263's review, B1). Whether the rank is recorded
   * at all, and your leaves, come from /api/me. Optional: an older server doesn't send it.
   */
  ranked?: true;
}

/**
 * A squad's wallet (Mercenary): every squad's is public, for counterplay. Its coins, what it has earned by play (in all
 * and by round; catch-up apart), what it has bought this tournament (each raises that item's next price) and its cart
 * (bought for its next match). `shop`: its shop is open, for its next match (round), until that match starts (`until`,
 * server time; null while the other match feeding it is still going).
 */
export interface NetWallet {
  squadId: number;
  coins: number;
  earned: number;
  byRound: [number, number, number];
  catchUp: number;
  bought: Record<MercItem, number>;
  cart: Record<MercItem, number>;
  /** Time chips held between matches (in a match: the match's `chips`). */
  chips: number;
  shop: { round: SquadsRound; until: number | null } | null;
}

/** A pre-game vote (Mode, Start, then Clock): the whole lobby votes once, before round 1, on Crowd's machinery. */
export interface NetSquadsVote {
  key: string;
  id: SquadsVoteId;
  /** Which vote (index into the votes held: a test lobby whose mode is set has no Mode vote) and how many there are. */
  index: number;
  count: number;
  startsAt: number;
  until: number;
  /**
   * Everyone's votes, each shown from `at` (server time). Once counted, everyone who didn't vote joins the winner
   * (`joined`), as in Crowd.
   */
  votes: { playerId: string; option: number; at: number; squad: number; joined?: true }[];
  /** The winning option once counted (then shown until `nextAt`). */
  result: number | null;
  nextAt?: number;
}

// ---------------- A match ----------------

export interface NetSquadsBoard {
  id: number;
  /** Where the board started (the starting position or an opening's last position), and the opening's library id. */
  startFen: string;
  openingId: string | null;
  fen: string;
  /** Moves played in this match, from startFen (only in "match" messages: a "half" carries the new ones in its events). */
  moves?: string[];
  /** How many moves have been played (check it against your own list; ask "sync" if it differs). */
  ply: number;
  lastMove: string | null;
  /** The side of the match that plays White here. */
  white: Side;
  result: BoardResult | null;
}

/** Who acts in a half on a board: a Relay move (one player), a pair's picks, the final's vote (the whole squad). */
export interface NetDuty {
  board: number;
  side: Side;
  role: Role;
  players: string[];
  /** When their time is up (server time): the time control's cap on a move, or in sudden death the free seconds (Time chips count). */
  deadline: number;
  /**
   * The move's free time (ms from the half's start) before its squad's bank drains: the match's `delayMs`, and with
   * move replay (Eric, Nov 5) 0.5 s more for each move played on this board since its player last played it. Missing
   * (an older server): `delayMs`.
   */
  freeMs?: number;
  /** Each of `players`: the moves played on this board since they last played it (move replay: what replays on their screen). */
  replay?: number[];
}

/** The half being played: White's moves on every board, then Black's (the final: the White squad's move, then Black's). */
export interface NetSquadsHalf {
  /** Counts the match's halves from 0: "choose" and "lock" name it, so a late message never lands in the next half. */
  seq: number;
  turn: number;
  half: Colour;
  startedAt: number;
  duties: NetDuty[];
  /** Whoever's turn it would be on a finished board: they sit this half out (and scout). */
  scouts: NetDuty[];
  /** Boards whose side to move has one move it may play (a block counted): it plays itself. */
  forced: number[];
  /** Mercenary: the Time chips tapped this half (each duty's `deadline` already counts its own). */
  chips: PlacedChip[];
}

export interface NetSquadsMatch {
  key: string;
  round: SquadsRound;
  index: number;
  format: SquadsFormat;
  /** The Armageddon board after a drawn final (Black has draw odds, White more time). */
  armageddon: boolean;
  /** Side 0 and side 1: each squad's id and its seats in order. */
  sides: [{ squadId: number; seats: string[] }, { squadId: number; seats: string[] }];
  boards: NetSquadsBoard[];
  turn: number;
  half: Colour;
  /**
   * Each side's team bank (ms) as the current half began (Armageddon: its own fixed clocks). During a half it drains past
   * `delayMs` (the free seconds a move) once for each of that squad's moves still being thought about (blocks placed
   * are part of that thinking time; the final's vote is one move). On screen, a duty whose players haven't all locked
   * in is still being thought about; the exact bank (the rules count each player's last choice) comes with the "half".
   * At 0 the squad is in sudden death: each move within `delayMs`.
   */
  banks: [number, number];
  delayMs: number;
  /** Credited to a squad's bank after each move it made in time (it can lift a squad out of sudden death). */
  incrementMs: number;
  /** The time control's cap on one move while a squad's bank lasts (a duty's `deadline` already counts it). */
  capMs: number;
  /** Each side's same-move tokens left (Pairs; null elsewhere). */
  tokens: [number, number] | null;
  /** Each side's block bank as the current half began (blocks placed this half, `placed`, are paid from it at once). */
  blockBanks: [number, number];
  /** Blocks in effect this half (placed last half by the other side): those moves can't be played. */
  blocks: SquadsBlock[];
  /** Every same-move token burned this match and, once in, the judge's verdict: the post-match breakdown. */
  tokenLog: TokenUse[];
  /** Classic or Mercenary. */
  mode: SquadsMode;
  /** Mercenary: what each side brought from the shop (null in Classic, or until the first half). */
  kit: [Record<MercItem, number>, Record<MercItem, number>] | null;
  /** Mercenary: each side's Stockfish tokens and shields left (tokens used this half are paid at once: "assist"). */
  stockfish: [number, number];
  shields: [number, number];
  /** Mercenary: each side's Time chips in this match (as the current half began: taps this half come as "chip"). */
  chips: [number, number];
  /** Every Stockfish token used this match (the lines show only on `shownTo`'s screens, worked out there). */
  assists: AssistUse[];
  /** Mercenary: coins each side has earned in this match. */
  coins: [number, number];
  /**
   * break: about to start (the first half at `startsAt`); half: a half is being played (`current`); show: the half's
   * moves landing, the reveal and the coin (the next half at `startsAt`); armageddon: a drawn final, its Armageddon's
   * colors being chosen (`armageddonChoice`); over.
   */
  state: "break" | "half" | "show" | "armageddon" | "over";
  startsAt: number | null;
  current: NetSquadsHalf | null;
  result: MatchResult | null;
  /** After a drawn final: its points and each side's team bank left (which decided who picks Armageddon's colors). */
  drawnFinal?: { points: [number, number]; timeLeft: [number, number] };
  /** A drawn final: the side that picks Armageddon's colors (its squad's people; bots take Black), until when, and the pick so far. */
  armageddonChoice?: { chooser: Side; until: number; colour: Colour | null };
}

/**
 * A squad's team clock, for every player (each squad's clock beside its name and rank): its bank (ms) as of `since`,
 * and whether it's in sudden death. `key`: the match it's playing now (null between matches), whose current half began
 * at `since`; during that half the bank drains as `NetSquadsMatch.banks` says (the match's duties and who has locked
 * in, from "turn" and "choices").
 */
export interface NetTeamClock {
  squadId: number;
  bankMs: number;
  suddenDeath: boolean;
  key: string | null;
  since: number | null;
}

// ---------------- Messages: the lobby ----------------

export type SquadsClientMessage =
  /**
   * Joining or rejoining (`token`: your seat, from "welcome"). `party`: the pass your party was given ("placed"), so
   * you sit in your party's squad. `v`: SQUADS_PROTOCOL.
   */
  | { t: "hello"; v: number; token?: string; name?: string; device?: "phone" | "computer"; party?: string; look?: unknown }
  /** A pre-game vote: the option this player chose. */
  | { t: "vote"; key: string; option: number }
  /**
   * Your move (Relay: made once, final) or pick (Pairs, the final: can change until the half ends; in Pairs your
   * partner's only with a same-move token left). `key` is the match, `seq` the half. Refused: "choiceNo".
   */
  | { t: "choose"; key: string; seq: number; move: string }
  /** Locks in your pick (the half ends early once everyone with a duty has locked in). */
  | { t: "lock"; key: string; seq: number }
  /**
   * Blocks one move of the other squad on your board this half (from and to: "g8f6"; castling as the king's move),
   * before your squad's move there is settled. The first block on a board each turn stands. Refused: "blockNo".
   */
  | { t: "block"; key: string; seq: number; board: number; move: string }
  /**
   * Mercenary: use one of your squad's Stockfish tokens on your own decision this half (your move before it's made,
   * your pick or vote before you lock in): your own top moves show on your screen (the final: your whole squad's),
   * worked out on your device. Refused: "assistNo".
   */
  | { t: "assist"; key: string; seq: number }
  /**
   * Mercenary: tap one of your squad's Time chips on your board's move while it's being thought about (more time for
   * that move). `seen`: how many chips you saw on it already (a teammate's tap at the same moment wins). Refused: "chipNo".
   */
  | { t: "chip"; key: string; seq: number; seen: number }
  /** Mercenary: buy one of an item for your squad's next match, from its wallet, while its shop is open. Refused: "shopNo". */
  | { t: "buy"; item: MercItem }
  /** Mercenary: put one back while the shop is open (the last one bought, refunded at what it cost). */
  | { t: "unbuy"; item: MercItem }
  /** A drawn final: your squad picks Armageddon's color (the side that picks: see `armageddonChoice`; the last pick stands). */
  | { t: "armageddon"; key: string; colour: Colour }
  /** This device's engine speed (nodes per second), from its speed check on joining: it can take bot work. */
  | { t: "speed"; nps: number }
  /**
   * This device's answer to one bot-work job: the bot engine's top moves (topMovesAt(fen, n, nodes)), best first, each
   * with its line's reply when the engine gave one. (The same jobs judge same-move tokens.)
   */
  | { t: "botTop"; id: string; top: MoveScore[] }
  /** Take your seat back from the bot playing it (a repeat no-show's seat), from the next half. */
  | { t: "reclaim" }
  /**
   * Leave: before the lobby fills, your seat is free again; once your squad is out, you go (queue again); while your
   * squad is still playing, a bot takes your seat at once.
   */
  | { t: "leave" }
  /** Everything again (the lobby, the vote, every match): after a gap, or a board whose `ply` doesn't match yours. */
  | { t: "sync" }
  /**
   * The board this screen shows full size (`key`: the match, `board`: its number), sent only when it changes (a tap, a
   * jump, Back, a new half) and once more after reconnecting; `key` null: no board on screen. Who's watching (Oct 14).
   */
  | { t: "view"; key: string | null; board?: number }
  /**
   * Test control (admins, or anyone where SQUADS_TEST is on): "Next round". Every match still going in the earliest
   * unfinished round ends now (boards still going decided by material, a level match by time left, then a coin), and
   * the bracket moves on. In the votes: they close now.
   */
  | { t: "nextRound" };

export type SquadsServerMessage = { now: number } & (
  /** Your seat: keep `token` to rejoin. `test`: you may use the test controls. */
  | { t: "welcome"; v: number; playerId: string; token: string; code: string; test: boolean }
  | { t: "lobby"; lobby: NetSquadsLobby }
  | { t: "vote"; vote: NetSquadsVote }
  /** A person's vote in the open vote. */
  | { t: "voteCast"; key: string; playerId: string; option: number; at: number; squad: number }
  /**
   * A match in full, as you may see it: on (re)joining, when it starts, and when it changes state (Armageddon). `visible`:
   * the choices you may see so far this half (your own squad's), `locked` who has locked in, `placed` the blocks placed
   * this half (everyone sees them), `assisting` the Stockfish tokens used this half (the lines show on `shownTo`'s
   * screens).
   */
  | { t: "match"; match: NetSquadsMatch; visible: Record<string, string>; locked: string[]; placed: SquadsBlock[]; assisting: AssistUse[] }
  /** A new half has begun in a match (its duties and deadlines, and both squads' banks as it began). */
  | { t: "turn"; key: string; current: NetSquadsHalf; banks: [number, number] }
  /** Every squad's team clock: as the bracket starts, and whenever a half begins or ends anywhere or a match ends. */
  | { t: "clocks"; clocks: NetTeamClock[] }
  /** Choices you may see in the half being played, as they change. */
  | { t: "choices"; key: string; seq: number; visible: Record<string, string>; locked: string[] }
  /**
   * A half has been played: what happened (every move, pick, block, coin, clock, board end and the match's end: all
   * public now), who acted and who missed, seats a bot has just taken over, and the match after it (no move lists).
   */
  | { t: "half"; key: string; seq: number; events: SquadsEvent[]; acted: string[]; missed: string[]; replaced: string[]; match: NetSquadsMatch }
  /** Your choice was refused: the rules' reason, `late` (your time was up) or `stale` (not the half being played). */
  | { t: "choiceNo"; key: string; seq: number; move: string; reason: ChoiceError | "late" | "stale" }
  /** A block placed (to everyone, at once): its squad's block bank now. */
  | { t: "block"; key: string; seq: number; block: SquadsBlock; bank: number }
  /** Your block was refused: the rules' reason, `late` or `stale`. */
  | { t: "blockNo"; key: string; seq: number; move: string; reason: BlockError | "late" | "stale" }
  /**
   * The judge's verdict on a same-move token (`index` in the match's `tokenLog`), a few seconds after its move: `use`
   * with its verdict, and both squads' tokens now (a refund gives one back).
   */
  | { t: "token"; key: string; index: number; use: TokenUse; tokens: [number, number] | null }
  /**
   * Mercenary: a Stockfish token used (to everyone, at once: who used one is public), and both squads' tokens left now.
   * Only `use.shownTo` show its lines, each on their own device.
   */
  | { t: "assist"; key: string; seq: number; use: AssistUse; stockfish: [number, number] }
  /** Your Stockfish token wasn't used (nothing spent): the rules' reason, `late` or `stale`. */
  | { t: "assistNo"; key: string; seq: number; reason: AssistError | "late" | "stale" }
  /**
   * Mercenary: a Time chip tapped (to everyone, at once): where, by whom, when (ms into the half), both squads' chips
   * left now, and that move's new deadline (server time).
   */
  | { t: "chip"; key: string; seq: number; chip: PlacedChip & { side: Side }; chips: [number, number]; deadline: number }
  /** Your Time chip wasn't tapped (nothing spent): the rules' reason (stale: a teammate's went on first). */
  | { t: "chipNo"; key: string; seq: number; reason: ChipError }
  /** Mercenary: every squad's wallet and shop, whenever one changes (coins earned, a purchase, a shop opening or closing). */
  | { t: "wallets"; wallets: NetWallet[] }
  /** Mercenary: a purchase (or one put back) in a squad's shop, by whom: to that squad's people, live. */
  | { t: "bought"; squadId: number; by: string; item: MercItem; price: number; undo: boolean }
  /** Your purchase was refused: why (closed, cap, coins, none, unknown_item). */
  | { t: "shopNo"; item: string; reason: ShopError }
  /**
   * Mercenary: coins outside a half's events: catch-up as a match is set (`against`: the squad that had earned more), a
   * brilliant move once the judge has seen it (`key`, `board`, `move`, `by`: who found it; `capped`: past the squad's
   * cap for the match, so 0 coins), a test lobby's wallet.
   */
  | { t: "coins"; squadId: number; coins: number; why: CoinWhy; key?: string; board?: number; move?: string; by?: string[]; against?: number; capped?: boolean }
  /**
   * Your squad's placement is decided (it's out, or it won): your reward (crates), `recorded` if it went on your profile (signed in,
   * still playing your seat, not a test lobby). `why` a placement that pays crates had none (the outside review of Nov 10): "daily",
   * the day's paying lobbies are used (SQUADS_LOBBY.rewardsPerDay; sent again once the reward's write finds it). Missing: paid.
   * `underHalf`: it had none as you played fewer than half of your seat's turns (Dec 24; a field of its own: an app from before leaves it).
   * `coins`: 0 since Nov 25 (kept for apps from before): the lobby's coins (PLAY_COINS) come with its XP (GET /api/xp).
   */
  | { t: "placed"; squadId: number; placement: SquadsPlacement; coins: number; crates: number; recorded: boolean; why?: "daily"; underHalf?: true }
  /** Every placement is decided (by squad id). */
  | { t: "results"; placements: Record<number, SquadsPlacement> }
  /**
   * Who's watching (Oct 14): the people showing the board your screen shows ("r0m1/2": a match's key and the board),
   * whenever they change (people only, never bots; you among them). `full`: you've just moved to that board, so this
   * is in place of what you had. At most one every SQUADS_LOBBY.watching.coalesceMs.
   */
  | { t: "viewers"; boards: Record<string, string[]>; full?: true }
  /**
   * Bot work for this device: the bot engine's top `n` moves in each position, searched at `nodes` (topMovesAt; every
   * device the same, so two answers can be compared exactly). Answer each with "botTop".
   */
  | { t: "botWork"; jobs: { id: string; fen: string; n: number; nodes: number }[] }
  /** You left (the socket closes next). */
  | {
      t: "left";
      /**
       * How you left: before the bracket ("early": nothing recorded), with your squad still in ("resigned": a loss on
       * your record, `result`; a bot plays your seat), or with your squad already out or the bracket over ("out").
       */
      how?: "early" | "resigned" | "out";
      /** What went on your record: your squad's worst possible place from where it stood, of `players` squads. */
      result?: { placement: SquadsPlacement; players: number } | null;
    }
  /** Can't join or play on. `ended`: the lobby is over or gone. `banned`: banned for fair play. */
  | { t: "error"; message: string; ended?: true; banned?: true; left?: { how: "early" | "resigned" | "out"; result: { placement: SquadsPlacement; players: number } | null } }
  /** The lobby is closing (see LOBBY_LIFE); the socket closes next. */
  | { t: "closed"; reason: LobbyCloseReason }
);

// ---------------- Messages: a party ----------------

export interface NetPartyMember {
  id: string;
  name: string;
  connected: boolean;
  /** A Boss Battle party: their seat (0 to 2, their color in the battle), what they wear, whether they're ready, a bot. */
  seat?: number;
  look?: ItemLook;
  ready?: boolean;
  bot?: true;
  /** Their account (View profile; the party's friends sheet shows them "In party"). */
  uid?: string;
}

/**
 * A party: up to SQUADS.partyMax friends under one code (the invite link is /squads/party/CODE). The leader (the first
 * to join; the next one if they leave) queues; everyone connected goes to the lobby the matchmaker finds, into one
 * squad. open: gathering; queueing: in line (`busy`: the servers are busy, about how long); placed: in `lobby`, join it
 * with `pass`. After the lobby, the leader can queue again.
 */
export interface NetParty {
  code: string;
  leaderId: string | null;
  members: NetPartyMember[];
  max: number;
  state: "open" | "queueing" | "placed";
  placed?: { lobby: string; pass: string; at: number };
  busy?: { position: number; waitSeconds: number; message: string };
  /**
   * A Boss Battle party (docs/decisions/2026-10-30-boss-party.md): the leader's boss ("" random) and difficulty, which
   * everyone sees; any change un-readies everyone. `placed` is the battle (a lobby), joined with `pass` and your seat.
   */
  boss?: { id: string; difficulty: BossDifficultyId };
  /**
   * A 50 v 50 party (Nov 16, docs/decisions/2026-11-16-crowd-party.md): "crowd". Up to CROWD_PARTY_MAX friends, in only by an invite
   * from a member (`invited`: still open, each a seat showing "…" until they come or it lapses at `expiresAt`, server time). The
   * leader's Find match queues everyone connected into the public 50 v 50 matchmaking, on one team; `placed` is that lobby.
   */
  kind?: "crowd" | "tower";
  invited?: { uid: string; name: string; expiresAt: number }[];
  /**
   * A Battle Tower party (Nov 20, docs/decisions/2026-11-20-tower-party.md): "tower" (`kind`), seats and READY as a Boss Battle party's.
   * `plan`: what the leader's START does now, from everyone's copies (the server's: their climb on together from a floor, or a new
   * one from floor 1, naming each member whose own party climb it ends, or why it can't yet); `open`: its line stands in the town's
   * chat ("Open party"); `floor`: a floor of the party's is under way (its START to the room's end: Kick greyed then); `closed`: its
   * people are a run's own members climbing on, so it isn't opened to the town (nobody new is looked for). Any change of plan
   * un-readies everyone.
   */
  tower?: { plan: NetTowerPlan; open: boolean; floor?: true; closed?: true; at?: NetTowerFloorAt };
  /** A 50 v 50 party whose last search stopped because everyone was away (CROWD_PARTY.awayStopMs); gone at the next Find match. `stoppedAt`: when, so each shows once. */
  stopped?: "away";
  stoppedAt?: number;
}

/**
 * A Battle Tower party's plan (NetParty.tower): `ends` names members (their ids) whose open party climb (on `floor`) a new run ends;
 * `back`, members whose copy, played on alone, goes back from `floor` to the party's (each asked first, as for `ends`); `lives`, the
 * climb's lives left climbing on together (Nov 20). `host` (Dec 4): the party plays its leader's solo climb (`host`, their member id;
 * `name`, theirs), on `floor`; `turns`, this START makes it a squad climb (a floor after BATTLE_TOWER.soloFloors with others).
 */
/**
 * A Battle Tower party's floor as its last START began it (Dec 4): its match room, the floor, its bosses, the floors won and the lives
 * going in; `host`, the name of the leader whose solo climb it is, when it's one. What a member whose own climb it isn't shows of it.
 */
export interface NetTowerFloorAt {
  lobby: string;
  floor: number;
  bosses: string[];
  beaten: string[][];
  lives: number;
  host?: string;
}

export type NetTowerPlan =
  | { kind: "continue"; floor: number; back: { id: string; floor: number }[]; lives?: number }
  | { kind: "new"; ends: { id: string; floor: number }[] }
  | { kind: "host"; host: string; name: string; floor: number; lives?: number; turns?: true }
  | { kind: "wait"; message: string };

export type PartyClientMessage =
  | { t: "hello"; v: number; token?: string; name?: string; device?: "phone" | "computer"; look?: unknown }
  /** The leader queues the party (everyone connected). Again after a lobby: a new one. */
  | { t: "queue" }
  /** The leader stops looking (in line); a placed party's seats go to bots when its lobby fills. */
  | { t: "cancel" }
  /** Leave the party. */
  | { t: "leave" }
  /** A Boss Battle party: a member's READY (on or off). */
  | { t: "ready"; on: boolean }
  /** A Boss Battle party, the leader: Kick from party, Promote to party leader. */
  | { t: "kick"; id: string }
  | { t: "promote"; id: string }
  /** A Boss Battle party, the leader: the boss ("" random) and the difficulty (everyone un-readied). */
  | { t: "choose"; boss: string; difficulty: BossDifficultyId }
  /**
   * A Boss Battle party, the leader: START, once everyone is ready (the battle is made and everyone placed in it). A Battle Tower
   * party's leader whose own climb the plan ends sends `confirm` (asked first; a member's READY is theirs).
   */
  | { t: "start"; confirm?: boolean }
  /** A Battle Tower party, the leader: Open party (its line in the town's chat, with Join; it lapses when the party fills, starts or its leader leaves). */
  | { t: "open"; room?: string }
  /** A Boss Battle party, admins and tests only: a bot member in a free seat (`add`), or the last one out. */
  | { t: "bot"; add: boolean }
  /** A Boss Battle party: what you wear (your pawn on the others' stages). */
  | { t: "look"; look: unknown };

export type PartyServerMessage = { now: number } & (
  | { t: "welcome"; v: number; memberId: string; token: string; code: string }
  | { t: "party"; party: NetParty }
  | { t: "error"; message: string; ended?: true; banned?: true }
  | { t: "closed"; reason: LobbyCloseReason }
);
