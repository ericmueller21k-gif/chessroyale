import { hollowLobby } from "./bosses/hollow.ts";
import { dashLobby } from "./bosses/dash.ts";
import { boingoLobby } from "./bosses/boingo.ts";
import { chandyLobby } from "./bosses/chandy.ts";
import { SERVER_LOST_MS, lost, phase2Unvouched, quickMove, recluseLobby, mateFirst, recluseNoResult, recluseNoResultFor, retryDelay, type Phase2Lobby, type Phase2SearchRequest, type Recluse1Ask, type Recluse2Record } from "./bosses/recluse.ts";
import type { BossLobby } from "./bosses/base.ts";
import { rideAnswer, rideAsks, rideHeard, rideStart, type RefRide } from "./bosses/santa-ride.ts";
import { TIMED_STEPS } from "./bosses/index.ts";
import { hearsTyped, holdTyped, typedReads, typedSay, typedSeat, type TypedHeld, type TypedSeats } from "./typed-chat.ts";
import { QUICK_CHAT, botChatLines, canSay, canSayToAll, chatCheck, chatSay, chatSent, mulberry32, noChatSent, ownedChatPacks, type BotChatMoment, type ChatSent, SERVER_LINES } from "@chessroyale/core";
import { CROWD_PARTY, CRYSTAL_BALL, FAIRPLAY, PLAY_COINS, botStrength, crowdCounts, leaverBotSkill, packParties, type CrowdEntrant, type GameStats, type ModeRecord, type XpFacts, XP } from "@chessroyale/core";
import { crowdPicks, type CrowdBoard, type FairMove } from "@chessroyale/anticheat";
import { PARTY_LEAD, SNOWMAN_MATCH, BOSS_BRAIN, BOSS_CHECK, BOSS_STAND_IN, BOSS_PARTY, BOSS_POWERS, SANTA_MATCH, levelForMaia, drawLooser, HIDDEN_ROOM, RECLUSE_ONLINE, RECLUSE_PHASE2, finishBoss, recluseFormsAt, recluseNextForm, DEFAULT_SETTINGS, ENGINE_SERVER, JUDGES, isTeamMatch, type JudgeConfig, FRONT_DOOR, LEAVING, LOBBY_LIFE, MATCHMAKING, isRankedMatch, type PlayerState, brilliance, cleanLook, matchFeats, type ItemLook, type MatchFeats, botVotes, steadyVoteOption, castPregameVote, closePregameVote, extraTimeAt, midgameVote, midgameVoteAfter, type MidgameVoteId, raidBossElo, bossDef, clockAfterVote, cutSeconds, pregameVotes, voteResultMs, VOTE_CLOSE_MS, type Augment, type DrawRule, type Settings } from "@chessroyale/core";
import {
  MatchRunner,
  helpedOn,
  BOT_NAMES,
  bossGuardFrom,
  bossMoveFromScores,
  easyDraw,
  hatSteer,
  looseDraw,
  bossRules,
  botRoster,
  bossIntroTimeline,
  openingSceneMs,
  bossTurnShowMs,
  bossThinkMs,
  fireShows,
  bossTurnHoldMs,
  turnHoldKey,
  dodgeSeen,
  dodgeOver,
  popOffMs,
  popOffPending,
  birdieTurnMs,
  birdieImpactMs,
  powerWinShowMs,
  landsAfterHisMove,
  stepIs,
  ITEM_STEP,
  lastStandMs,
  queenSlain,
  legalMoves,
  matingMoves,
  START_FEN,
  baseAt,
  netBoard,
  boardSlots,
  maskedFen,
  toSan,
  loggedMoves,
  noteMissed,
  noteMoves,
  roundDecided,
  type MovesLog,
  type RoundBack,
  type BoardRound,
  type DueStep,
  type NetBossStep,
  type HoopsAsk,
  type CreaseAsk,
  type StormAsk,
  type BoardScore,
  type ClientMessage,
  type NetFinal,
  type NetStanding,
  type NetRush,
  type NetDodge,
  type NetStack,
  type Opening,
  type RoundReport,
  type RunnerSnapshot,
  type LivePick,
  type ChatBlock,
  type ChatRefusal,
  type NetChatLine,
  type NetVote,
  type ScoreJob,
  type ServerMessage,
  type LobbyCloseReason,
  type LeftHow,
  type NetLeft,
  againScores,
  applyRecheck,
  nextBeat,
  blameJudge,
  deepTargets,
  quickPart,
  boardsAgree,
  sharedReplies,
  agreedBoard,
  lookTrusted,
  plainOf,
  distanceFrom,
  judgedBoard,
  recheckAnchor,
  recheckTargets,
  kingMoveMs,
  kingStrikeMs,
  type StallPlan,
  verdictBoard,
  verdictBots,
  verdictMoves,
  type JudgedBoard,
  type JudgeJob,
  type JudgeReport,
  type MoveScore,
  type NetBossBrain,
  type NetBoss,
  swingBarred,
  helpsBy,
  RIDE_STAY,
} from "@chessroyale/chess";
import { duelJudgeVersion } from "@chessroyale/chess/duel";
import { seatName } from "./text-filter.ts";
import { seatIsFor, type SeatAccounts } from "./party-seats.ts";
import { noteCrowdRound } from "./scoresheets-count.ts";
import { fightRow, fightStrength, type FightKind, type FightRow, type FightStart } from "./recluse-stats.ts";

/**
 * A Battle Tower party floor's end for one member's copy, as its match room counted it (server tower.ts partyFloorWrite): the party's
 * result, or their leave after `moves` of the party's moves. (Here, not in tower.ts: that one's types reach accounts.ts, which the sim's
 * scripts that read this file don't load.)
 */
/**
 * A party floor's end for one member's copy; a win's `best`: the best moves they found on it (MatchState.bestMoves; v2, Dec 7, phase C);
 * `stack`: Boingo's towers on it, each one's height as the room's runner counted it (Dec 14: tickets on any end but a leave).
 */
export type PartyFloorEnd = { uid: string; outcome: "won" | "lost" | "drawn"; best?: number; stack?: number[] } | { uid: string; outcome: "left"; moves: number };
import { CHECK_ID, assignJudges, cutBubble, drawJudges, emptyStats, extraMoves, measuredNps, missedWindows, scoresBoard, seedFor, serveNodes, utcDay, type DeviceCheck, type JudgeCandidate, type JudgeDevice, type JudgeHow, type JudgeReplay, type JudgeStats, type JudgeTask, type ServerKind } from "./judges.ts";

/**
 * One lobby's logic, independent of Cloudflare: players and tokens, the round
 * clock, picks, scoring via the host's browser, the draw, stage breaks and the
 * 2v2 final. The Durable Object stores `record` between messages and calls `alarm()`
 * at `nextAlarm`.
 */

export type Outgoing = ServerMessage extends infer M ? (M extends { now: number } ? Omit<M, "now"> : never) : never;

/**
 * The text of a message as it's sent, with the time: written out once when the same message goes to one person after another (a
 * broadcast), and only then. It keeps the last message's text alone, and writes it again once the clock has moved, so nobody is sent an
 * old `now`. One for each core (lobby-do.ts), so a text never outlives the event it was written in; a message isn't changed after it's sent.
 */
export function messageTexts(): (msg: Outgoing, now: number) => string {
  let last: { msg: Outgoing; now: number; text: string } | null = null;
  return (msg, now) => {
    if (last?.msg !== msg || last.now !== now) last = { msg, now, text: JSON.stringify({ ...msg, now }) };
    return last.text;
  };
}

export interface LobbyIO {
  send(playerId: string, msg: Outgoing): void;
  now(): number;
  /** The engine server re-checks the host's close calls (so the host needn't). */
  serverEngine?: boolean;
  /**
   * The engine server is set up here (engine.ts engineOn: not local runs, the e2e suite or ENGINE_OFF), whether or not it answered as the
   * match began: a public match's audits are due, and one it can't make fails closed (LobbyRecord.unaudited). Missing: as serverEngine.
   */
  serverSetUp?: boolean;
  /** Quick chat: a person's pixel icon (kept outside the record: icons are up to 16 KB each). */
  icon?(playerId: string): string | undefined;
  /** Many judges: the settings (default JUDGES), and the random source for drawing judges and spot checks. */
  judges?: JudgeConfig;
  judgeRng?: () => number;
  /**
   * Many judges: a deep search on the engine server (`boards`: how many boards share its time this round). The
   * answer comes back through serverScored(id, …), null if the server couldn't answer (down, out of budget, slow).
   */
  serverScore?(req: ServerScoreRequest): void;
  /**
   * Verify after (Dec 4; judge-replays.ts): a judges' check the engine server can't make because the day's checks are spent (an audit,
   * one answer alone) goes on the residents' host's queue, replayed there later on the engine server's own build; a failed replay strikes
   * the accounts on their fair-play record then. Missing: such a check fails closed, as before (unaudit).
   */
  replay?(r: JudgeReplay): void;
  /** Many judges: how each of the round's jobs was settled, as the round's scores go in (the harness measures with it). */
  settled?(jobs: { id: string; boardId: number; how: JudgeHow; judges: string[]; board: JudgedBoard }[]): void;
  /** Someone has left the match (resigned): close their sockets. */
  close?(playerId: string): void;
  /**
   * The Hidden Boss (bosses/recluse.ts): every legal move of a position scored on the engine server (Phase2SearchRequest: his move in
   * phase 2, or in phase 1 when no device answered it (`boss`, an id "p1-…": Recluse1Ask); a bot's in phase 2; or a person's fair-play
   * numbers there); the answer comes back through phase2Searched(id, …), null if the server couldn't answer. Missing (no engine server
   * set up: local runs, the e2e suite, staging, tests): phase 2's bots' moves from the host's device, his the quick move (phase 1's too).
   */
  phase2Search?(req: Phase2SearchRequest): void;
  /** Wakes the engine server (the Hidden Boss's phase 2 is coming: his fall and phase change are its time to boot). */
  warmEngine?(): void;
  /**
   * Whether a phase2Search is still waiting for its answer here (asked, not yet handled): false for one asked before this lobby's object
   * restarted (a deploy), so a try of his lost that way is tried again at once (bosses/recluse.ts lost). Missing: unknown.
   */
  phase2Searching?(id: string): boolean;
  /** The Hidden Boss's fight ended with no result (his move never came from the engine server, phase 1 or 2): counted for the health view. */
  phase2NoResult?(): void;
}

/** A deep search the lobby asks of the engine server (a verdict, a re-check of close calls, an audit, a check after the fact). */
export interface ServerScoreRequest {
  id: string;
  fen: string;
  moves: string[];
  boards: number;
  /** Moves no device listed, searched apart (judges.ts extraMoves, extraSearch). */
  extra?: string[];
  /** A judges' check (an audit of an agreed job, or one judge's answer alone): on the checks' own slice of the day's searches (engine.ts checksCap). */
  audit?: true;
}

/** How long the lobby waits for the engine server before going on without it (its own timeout is 12 s). */
const SERVER_WAIT_MS = 14_000;
/** With no engine server, how long a dispute waits for a third device's second opinion. */
const REFEREE_WAIT_MS = 5_000;
/** How long a third device's second opinion is still heard, for blame alone (nothing waits for it). */
const REFEREE_KEPT_MS = 60_000;
const waitFor = (kind: ServerKind, referee = REFEREE_WAIT_MS) => (kind === "referee" ? referee : SERVER_WAIT_MS);
/**
 * A judges' request's moves with its anchor first (the board's best): over ENGINE_SERVER.movesMax moves, the request is searched in groups
 * that each carry it, and their numbers put on one scale through it (judges.ts judgeGroups; the delta review 3 of #1194, M1).
 */
/** Why a check failed closed when the day's checks were spent: only with nowhere to replay it (no LobbyIO.replay: tests, local runs). */
const SPENT = "the day's checks on the engine server are spent";
const anchored = (moves: readonly string[], anchor: string | undefined): string[] =>
  anchor !== undefined && moves.includes(anchor) ? [anchor, ...moves.filter((m) => m !== anchor)] : [...moves];

/** Quick chat's state in a lobby. */
interface ChatRecord {
  /** Lines said so far (the last QUICK_CHAT.logSize, both teams), to send a player who (re)joins. */
  n: number;
  lines: NetChatLine[];
  /**
   * What each person has sent lately (the limits): by account, so leaving the queue and taking a new seat in it
   * doesn't start them afresh (by seat without one).
   */
  sent: Record<string, ChatSent>;
  /** The shop items each person's account owns (their chat packs), read when they join. */
  owned: Record<string, string[]>;
  /** Whose icons each player has been sent (an icon goes with a sender's first line to each player). */
  iconTo: Record<string, string[]>;
  /** Players with chat off (nothing is sent to them), and who each player has muted for the match. */
  off: Record<string, true>;
  muted: Record<string, string[]>;
  /** When the bots' lines are said (to keep them to a few a minute). */
  bots: number[];
  /** Chat moderation: accounts with a chat ban in force (they can't send), as the Durable Object last read them. */
  blocked?: Record<string, ChatBlock>;
  /** Typed chat (Nov 7, typed-chat.ts): who may type, who reads typed lines, and when each last typed. */
  typed?: TypedSeats;
  /**
   * Typed lines held for chat reports (Dec 3, typed-chat.ts holdTyped), apart from `lines` so quick lines never push them out: by
   * account (a seat that left the queue loses its place in `accounts`), with who each went to. Server-side only; gone with the lobby.
   */
  held?: TypedHeld[];
}

export interface Human {
  id: string;
  name: string;
  token: string;
  connected: boolean;
  device: "phone" | "computer";
  practice?: boolean;
  /**
   * The rating stored on their account (`users.rating`, which the Durable Object reads as they join; never a number
   * their app sends), for a boss raid's strength. Null: none yet, or no account (the prior).
   */
  rating?: number | null;
  /** The boss they met last (a BOSS_ROSTER id): the next raid avoids the one most of the lobby met. */
  lastBoss?: string | null;
  /** The crate items they wear. */
  look?: ItemLook;
  /** When they took their seat (the queue's wait). */
  joinedAt?: number;
  /** They had the eval bar on (Settings), as their app said on joining: kept with their result. */
  evalBar?: boolean;
  /** When they dropped (not connected since). */
  goneAt?: number;
  /** Plays as an admin (ADMIN_EMAILS, and not as a player: admin.ts playsAsAdmin, as they took the seat): a lobby of them only meets the Maia boss. */
  admin?: boolean;
  /** Its app plays a boss request's seed (hello's `seeded`): it may check the boss's moves, and have its own compared (BOSS_CHECK). */
  seeded?: true;
  /** Its app answers a boss request's `step` (hello's `steps`): only such a device is asked one (never a tab left open across a deploy). */
  steps?: true;
  /** In its first games (hello's `firstGames`, FIRST_HOUR.steadyBotGames): a lobby of only such people has its bots vote Strong, Normal and Rapid. */
  firstGames?: true;
  /**
   * Its Maia is loaded (`maiaReady`; forgotten on a reconnect, which the app answers again, and when it says its Maia failed): it may
   * check his Maia moves, and as the host play them (N1).
   */
  maiaReady?: true;
  /** Maia's files are saved on it (its speed report): a phone may then be told to load Maia to check his moves (BOSS_CHECK.loaders). */
  maiaSaved?: true;
  /** A touchscreen with a tablet-size screen (its speed report): fast enough, it checks and hosts like a computer (`computerLike`). */
  tablet?: true;
  /**
   * A resident's seat (users.resident, as the Durable Object found on its hello; residents.ts): the host rule passes over it while a
   * real person is connected (pickHost), and a lobby of residents alone never asks the engine server (residentsOnly).
   */
  resident?: true;
}

/**
 * The lobby's people are residents alone (residents.ts): it has a resident's seat and no real person's. Then the engine server is never
 * asked (LobbyCore.serverOn, the host's re-check in lobby-do.ts, the Hidden Boss's searches): close calls stand on the judges' quick
 * numbers, or on a lone host's own re-check, as with no engine server (ENGINE_OFF). A real person's seat counts while it's in the match, connected or away (a phone
 * locked as judging runs, the review's M1): it leaves `humans` only when they leave the match (a resign, or away past LEAVING.awayMs).
 * A lobby with no resident is never this.
 */
export const residentsOnly = (r: Pick<LobbyRecord, "humans">): boolean => r.humans.some((h) => h.resident) && !r.humans.some((h) => !h.resident);

/**
 * A person's result in a match, for their profile (humanResults; a resign's is taken as they leave). `noResult`: the match ended with
 * no result (the Hidden Boss's phase 2: his move never came from the engine server): only its fair play (from before phase 2) is
 * written, nothing else (lobby-do.ts writeResult).
 */
export type HumanResult = {
  playerId: string;
  noResult?: true;
  placement: number;
  players: number;
  team: "w" | "b" | null;
  teamWon: boolean | null;
  avgScore: number | null;
  rating: number | null;
  brilliant: number;
  bestMove: string | null;
  /** It counts for their ranking: enough real players (isRankedMatch), and they weren't practicing (unlimited hints). */
  ranked: boolean;
  /** They had the eval bar on, as their app said (null: an app from before the setting). */
  evalBar: boolean | null;
  /** A fight against the Hidden Boss: how many of his forms it beat (formsBeaten below; results.forms_beaten). */
  formsBeaten?: number;
} & MatchFeats;

/**
 * A signed-in player's result waiting to be written (server/lobby-do.ts; MATCH_SAVE in settings.ts): queued as they leave mid-match,
 * or with everyone's at the end, with what the room counted for it then; taken out of the record only once written.
 */
export interface PendingResult {
  playerId: string;
  userId: string;
  result: HumanResult & { abandoned?: true };
  /** When it was queued: the result's time, and its XP's day. */
  at: number;
  /** XP's facts (xpSpan), the people against them (xpOpponents: a friends' lobby's win cap; none when matchmade), a boss battle's span. */
  span: XpSpan;
  opponents: string[];
  /** Play coins' 50 v 50 bonus (Nov 25): one of the first rows of their team's scoreboard at the end (LobbyCore.crowdTeamTop). */
  crowdTop?: true;
  battle: { moves: number; ms: number; items?: string[]; helps?: number } | null;
  /** When a try first failed (MATCH_SAVE.strictMinutes counts from it). */
  failedAt?: number;
}

/** What a match room counted for a person's XP (LobbyCore.xpSpan; core XpFacts says what `cutTurns` and `pastMin` decide). */
export type XpSpan = { moves: number; ms: number } & Pick<XpFacts, "cutTurns" | "pastMin">;

/**
 * Someone who left the match (LEAVING in settings.ts): resigned, gone longer than LEAVING.awayMs, left before move 1
 * or after they were out. Their seat is a bot's now, or out (or, before move 1, gone).
 */
export interface LeftHuman {
  id: string;
  name: string;
  /** Their seat's token: coming back with it, they're told they left (and how). */
  token: string;
  how: LeftHow;
  at: number;
  /** Their result as recorded when they left (a loss). Null: nothing to record (before move 1), or not yet (`deferred`). */
  result: HumanResult | null;
  /** Already out when they left: their result is recorded with everyone's when the match ends (their team may yet win). */
  deferred?: true;
  /** On their profile already (the Durable Object wrote it). */
  saved?: true;
  practice?: boolean;
  evalBar?: boolean;
}

/** What someone coming back to a seat they left is told (their app goes home with a note of its own). */
export const LEFT_MATCH = "You left that match.";
/** What someone coming back to a seat on a different account is told (the seat keeps the account it was taken on). */
export const OTHER_ACCOUNT = "That seat belongs to another account.";

export type Timer =
  | "bossPlay"
  | "startRound"
  | "lock"
  | "afterReveal"
  | "nextRound"
  | "scoreTimeout"
  | "voteEnd"
  | "voteNext"
  | "midVote"
  | "bossTimeout"
  | "autoStart"
  | "autoGo"
  | "judgeTick"
  | "lights"
  | "rush"
  | "stall"
  | "dodge"
  | "stack"
  | "partyStart"
  | "phase2";

/**
 * A running match's board, for the home page's live window (Crowd and boss raids; the live hub keeps it): the
 * position, the move just played, the crowd's top votes on it ([SAN, count], most first; a final's one player:
 * [SAN, 1]; none for a boss's move), and the moves played so far. No names.
 */
export interface LiveMatchBoard {
  fen: string;
  lastMove: string | null;
  votes: [string, number][];
  ply: number;
}

/**
 * A person's 50 v 50 record as the lobby keeps it for the mode ranks (LobbyRecord.modes; mode-ranks.ts modeSeatOf): what the other
 * players' expected results need, as read when they took their seat.
 */
export interface ModeSeat {
  rating: number;
  rd: number;
  lastAt: number | null;
  /** 50 v 50: the accounts that played from a device of theirs lately (mode-ranks.ts sharedDeviceAccounts); left out: none. */
  shares?: string[];
}

export interface LobbyRecord {
  code: string;
  createdAt: number;
  /**
   * A matchmade 50 v 50's parties (Nov 16, docs/decisions/2026-11-16-crowd-party.md), by their pass: the seats held for them
   * (`size`, until `until`: then any not taken go back to everyone), whose they are (`accounts`: party-seats.ts seatIsFor), and who of them has
   * joined. Each plays on one team.
   */
  crowdParties?: Record<string, { size: number; ids: string[]; until: number; accounts?: SeatAccounts }>;
  /** (`phase2`: the Hidden Boss's phase change and four boards online, from the cutscene's hold on: `recluse2`.) */
  phase: "lobby" | "opening" | "vote" | "play" | "scoring" | "reveal" | "stageBreak" | "final" | "boss" | "phase2" | "results";
  humans: Human[];
  hostId: string | null;
  /** (A private lobby, Dec 30) Who made it: its first seat. Start is theirs again whenever they're back before the match (`connect`). */
  maker?: string;
  runner: RunnerSnapshot | null;
  bots: { id: string; name: string; skill: number }[];
  round: null | {
    key: string;
    /** The latest personal deadline (the round locks then at the latest). */
    deadline: number;
    deadlines: Record<string, number>;
    startedAt: number;
    /**
     * `away`: look-aways during the clock before the pick, as the app counted them (fair play's one device signal).
     * `premove`: a premove the server had before any browser could know this position (`premoved`), played at once (see
     * premoveAhead).
     */
    picks: Record<string, { move: string; thinkMs: number; away?: number; premove?: true }>;
    /** Premoves told ahead by those picking this round, in time to count (premoveAhead), taken as it opened: player → move. */
    premoved?: Record<string, string>;
    powerUps: Record<string, true>;
    /** A party: when the turn's first pick came (the AFK kick counts from it), and how long the turn took (the team's clock). */
    firstPickAt?: number;
    teamMs?: number;
    /** Boss battle: players who called the King this move, and who called for his strike. */
    kingCalls?: Record<string, true>;
    kingStrikes?: Record<string, true>;
    /** Boss battle: the King's strike on screen (the move clock stands still from `at` to `until`), and the calls it was shown with. */
    strike?: { at: number; until: number; calls?: number; needed?: number };
    /**
     * Dash's beats on this move (bosses/dash.ts on this server; his rules' stallPlan): its plan, the beat still to come (`next`; none:
     * no more on this move), and each beat once it came (his clock tap: no pause; the skit's: the move clock stands still from `at`
     * to `until`).
     */
    stall?: { plan: StallPlan; next?: "tap" | "slam" | "fake"; tap?: { at: number; until: number }; slam?: { at: number; until: number }; fake?: { at: number; until: number } };
    /** Crowd: the host's (or a judge's) early bot picks, and when each bot finishes (ms after the clock starts). */
    botPlan?: { picks: Record<string, string>; powerUps: string[]; by?: string };
    botsDoneIn?: Record<string, number>;
    /** Hollow's dark: players whose last wrong attempt into the dark ended their turn (a miss), with their time used. */
    darkOut?: Record<string, number>;
    /** Crowd 50 v 50's Extra time: how many extra 30 s each player has started on this move (deadlines[id] includes them). */
    extra?: Record<string, number>;
  };
  timer: null | { at: number; kind: Timer };
  /** Last phase message per human, re-sent on reconnect. */
  last: Record<string, Outgoing>;
  /** The round's jobs to score. `serverRecheck`: the host was told the engine server re-checks its close calls (hostScoreRequest). */
  scoreRequest: null | { key: string; jobs: ScoreJob[]; serverRecheck?: true };
  placements: Record<string, number>;
  mismatches: number;
  counter: number;
  /** What this match's votes have changed (each winner's patch, in the overrides too), for anyone who comes back: resendTo. */
  voted?: Partial<Settings>;
  /** Per-lobby settings: the mode and its options, opening length, plus playtest overrides (rounds, clock, pace, draw rule). */
  overrides?: Partial<Settings> & {
    drawRuleByStage?: DrawRule[];
    /** Boss raid: the creator picked this boss (a BOSS_ROSTER id), else a random one. */
    bossPicked?: string;
    /** Boss raid: a fixed strength (a test link's ?boss=<tier>), so it isn't matched to the group. */
    bossFixed?: number;
    /** A test switch made this lobby (lobby-options.ts; index.ts sets it): no XP for anyone in it (server/xp.ts). */
    tested?: boolean;
    /** The test switch `?xpgame=MINUTES`: XP counts this game as that long, with enough moves, test switches or not. */
    xpGame?: number;
  };
  /** Signed-in players' account ids (by player id), so results go on their profiles. */
  accounts?: Record<string, string>;
  /**
   * The mode ranks (PR 3, Nov 30; mode-ranks.ts): in a public 50 v 50 while they're recorded, each person's 50 v 50 record as read when
   * they took their seat (by player id; never a practice seat's, never an app's word): the other players' ratings as this match saw
   * them, and the level a bot plays at in their seat if they leave (giveSeat).
   */
  modes?: Record<string, ModeSeat>;
  /**
   * A Battle Tower party's floor's ends for its members' copies, waiting to be written (lobby-do.ts writeTowerEnds; server tower.ts
   * partyFloorWrite), one a member; `failedAt`: its first failed try (a crate's grant stops holding it up MATCH_SAVE.strictMinutes on).
   */
  towerQueue?: ({ fight: string; end: PartyFloorEnd; failedAt?: number } | { fight: string; use: { uid: string; item: string }; failedAt?: number })[];
  /** The match's end has been queued for profiles (saveQueue): everyone's results, once. */
  resultsSaved?: boolean;
  /** Results waiting to be written (lobby-do.ts), oldest first; each leaves only once written. */
  saveQueue?: PendingResult[];
  /**
   * A fight against the Hidden Boss (recluse-stats.ts; Eric, Dec 13: his measuring stick): kept from his first intro (its start, the
   * people then with their ratings, his settings) for its row as the match ends (recluseFight).
   */
  recluseFight?: FightStart;
  /**
   * The battle was lost on time and a boss's scene for it holds the board before the results (the Abominable Snowman's blizzard,
   * BossRules.timeUpMs): kept here, as the runner's `bossTimedOut` isn't stored and a lobby restored during the hold would lose it.
   */
  bossTimedOut?: true;
  /** That fight's row, waiting to be written (lobby-do.ts writeResults, beside the results); `failedAt`: its first failed try. */
  recluseRow?: FightRow & { failedAt?: number };
  /** Crowd augments: the move clock as voted (seconds), and this cut's votes. */
  moveClock?: number;
  augmentVotes?: Record<string, Augment>;
  /** The pre-game vote in progress: humans' votes as they come, the bots' (decided when it opens), and its result. */
  vote?: {
    index: number;
    key: string;
    startsAt: number;
    until: number;
    /** People's votes, and (once counted) everyone who didn't vote, joined to the winner (`joined`). */
    votes: Record<string, { option: number; at: number; joined?: true }>;
    /** The bots' votes (a few bots don't vote: settings.voteBotSkip). */
    bots: { id: string; option: number; at: number }[];
    result: number | null;
    nextAt?: number;
    /**
     * A vote during a 50 v 50 (CROWD_MIDGAME), not a pre-game one: which, the position it's held over, and once counted the settings
     * the winner changed (applyMidgame). Only the people still in vote; bots don't.
     */
    mid?: MidgameVoteId;
    fen?: string;
    patch?: Partial<Settings>;
  };
  /** Boss battle: the boss move the host owes the server. */
  bossKey?: string;
  bossStumble?: boolean;
  /**
   * How the boss's own move is played (the runner's bossMoveKind: "best" is a power's follow-up its engine search scored, Wrangler's
   * reply to the showdown's duel); none while a step of his battle is asked (`step`). (The circus tiger's hoops come with his move:
   * asked with it, the request's `hoops`.)
   */
  bossKind?: ReturnType<MatchRunner["bossMoveKind"]>;
  /**
   * A step of his battle that isn't his move, asked of the host (the runner's nextStep; BossRules.steps): the request's `step` as sent
   * (its ask worked out once), and `crowdMove` (BossStep.crowdMove: Boingo's funhouse, asked as his own move is). Its answer lands
   * through the step's own checks (applyStep) and shows for the step's own time (stepShowMs).
   */
  step?: NetBossStep & { crowdMove?: true };
  /** The boss's move, held until it has "thought" long enough (your queen banner plays first), and when that is. */
  bossPending?: string;
  /** What came with that move (Wrangler's drag or showdown line-up), held with it. */
  bossPendingExtras?: BossExtras;
  /**
   * The boss's own move (and Boingo's funhouse move) asked of two devices (the outside review of Nov 10, finding 2): the seed both
   * play it with (`draw`: the app's random source, Maia's draw and limited-strength Stockfish's; 0 with no checker), so two honest
   * devices give the same move; whether it's Maia's (`maia`: its checker must have Maia loaded, and only then is a device's "Maia
   * played it" heard) or the bridge band's share (`share`, drawn here); the devices asked (`asked`: the host first; more after a host
   * change or a missed window, `second`: one more asked once; `missed`: those counted as missing it; `at`: when each was first
   * asked; `hosts`: those given the host's whole window); each one's answer, by device; and the engine server's id while it's asked
   * which of two different moves stands. checkBoss and settleBoss; docs/areas/bosses.md.
   */
  bossCheck?: { draw: number; maia: boolean; share?: true; asked: string[]; at?: Record<string, number>; hosts?: string[]; answers: Record<string, BossAnswer>; missed?: string[]; second?: true; server?: string; reask?: BossAnswer };
  /** The device that checks the boss's moves this battle (kept while it can and doesn't miss, so its Maia stays loaded). */
  bossChecker?: string;
  /** On the Maia brain: the devices told to load Maia to check his moves (BOSS_CHECK.loaders), this battle. */
  bossLoaders?: string[];
  /** Times each device missed its window for a checked boss move this battle (BOSS_CHECK.missStrikes of them: a strike). */
  bossMisses?: Record<string, number>;
  bossMinAt?: number;
  /** When Birdie's moments at the start of his turn began (his thinking's start, server time), for that crowd turn (BirdieView.turnAt). */
  birdieAt?: { turn: number; at: number };
  /** When Dash's pop-off or "Hang on" hold began (his thinking's start, server time), for that battle and crowd turn (DashView popOff.since). */
  popOffAt?: { key: string; at: number };
  /** When his turn's first thinking began (a step's or his move's, server time), for that turn (turnHoldKey): his turn holds once from it. */
  holdAt?: { key: string; at: number };
  bossIntroDone?: boolean;
  /**
   * The boss's brain for this battle, decided as it begins (bossBrainFor; BOSS_BRAIN): Maia (with its rating, and the
   * bridge band's share of Stockfish's moves) for the host to play with, or null for Stockfish as before.
   */
  bossBrain?: NetBossBrain | null;
  /**
   * Hollow's Lights out in progress (the boss's turn, before his move; the phase stays "boss"): when it began, how many
   * rounds have ended (their answers shown), and each player's taps, round by round.
   */
  /**
   * Hollow's Lights out: when it began, how many rounds are over and when each ended (ms from `at`), and each person's
   * taps round by round, with their times (ms from `at`: each gives its player a second more, lightsDeadline).
   */
  lights?: { key: string; at: number; ended: number; endedAt?: number[]; taps: Record<string, string[][]>; tapAt?: Record<string, number[][]> };
  /** Dash's Scramble Rush in progress (the crowd's turn waits; the phase "boss"): when it began, each person's placements, and once judged, its verdict's end. */
  rush?: { key: string; at: number; places: Record<string, Record<string, string>>; moved?: Record<string, Record<string, number>>; judged?: boolean };
  /** Chandy's Dodge on (bosses/chandy.ts): its key, start, the round being voted on and each person's vote in it. */
  dodge?: { key: string; at: number; round: number; votes: Record<string, string> };
  /**
   * Boingo's tower on (bosses/boingo.ts): its key, start, each person's run as it came (their taps; "impossible": a miss on row 1; "watch": a device that only watched),
   * whether everyone still in had sent theirs (`allIn`: its verdict after a short hold), and when its verdict came.
   */
  stack?: { key: string; at: number; runs: Record<string, unknown>; allIn?: boolean; doneAt?: number };
  /**
   * Matchmade ("Play now"): starts by itself when full or at `fillAt`, bots filling the rest. `filledAt`: the seats
   * were filled then (bots pop in on the queue screen) and the match begins FRONT_DOOR.fillShowMs later; `waitMs`:
   * how long its people had waited on average, and how many (for the typical wait under PLAY).
   */
  /**
   * A Boss Battle party's battle (boss-party.ts; docs/decisions/2026-10-30-boss-party.md): only its members get in (the
   * party's `pass`), it begins once all `size` are here (or at `startBy`, with those who came), with `bots` bot members
   * (admins' tests). `seats`: each person's seat in the party (their color, by seat); `leaderSeat`: the leader's.
   */
  party?: PartyLobby;
  /**
   * Testing (an admin's 🏆 in any boss battle, Nov 20; the Hidden Boss's "Win this form", Nov 13): the team's next move beats the boss
   * (the runner's bossForceWin, which lives on the runner, not in its state: kept here so a restored lobby still has it).
   */
  winForm?: true;
  /**
   * A power won the battle at the start of his turn (Birdie's train on your king): its ride has been shown (powerWinShowMs, as he
   * "thinks"), so the next round's step finishes the battle.
   */
  winShown?: true;
  /**
   * The Hidden Boss's phase 2 online (Nov 13: his room's fight and the Crowd's boss final; bosses/recluse.ts): from his adult form's
   * fall to the results, everything the server runs of it (the four boards, their clocks, his moves and the bots').
   */
  recluse2?: Recluse2Record;
  /**
   * The Hidden Boss's phase 1 move (the child's or the man's) that no device answered, asked of the engine server (bossTimeout; Eric,
   * Nov 13, option 1; bosses/recluse.ts Recluse1Ask): while it's out, his turn waits for it alone. Once he's fought to no result, it
   * stays, `none` naming who was fighting him.
   */
  recluse1?: Recluse1Ask;
  /**
   * A refereed match's turn out to the engine server for its scores (PartyLobby.referee; refereeAsk): the position, asked as the turn
   * begins so the answer is usually in by the time the pick locks; this try's start, number and search id, the next try's time once
   * one came back empty (`retryAt`), the answer once it's in (`scores`), and when the pick locked (`lockedAt`: from then the round waits
   * for the answer alone, RECLUSE_ONLINE.serverWaitMs at most).
   */
  refScore?: { fen: string; at: number; tries: number; ask: string; retryAt?: number; scores?: MoveScore[]; lockedAt?: number };
  /**
   * A refereed match's Sleigh Ride out to the engine server for its pick (requestStep, rideAsk; bosses/santa-ride.ts): the step it
   * is for, the position before, and each position's score as it comes in. Gone once the ride has landed.
   */
  refRide?: RefRide;
  /**
   * Matchmade by the engine pool's queue (fair play's pooled accounts: docs/decisions/2026-11-10-engine-pool.md): it seats only pooled
   * accounts, and a lobby without it none, whoever has the code (lobby-do.ts). The #618 review, m4.
   */
  engine?: true;
  auto?: {
    /** When bots fill the empty seats (null: Bots off in a 50 v 50, which waits until it's full). */
    fillAt: number | null;
    /**
     * Bots off: no bots, ever. A 50 v 50 waits until it's full; a raid also starts once `fillAt` has passed with
     * MATCHMAKING.raidBotsOffMinPlayers people in it.
     */
    botsOff?: boolean;
    filledAt?: number;
    waitMs?: number;
    waiters?: number;
    waitSaved?: boolean;
  };
  /** Each person's brilliant moves and their moves (SAN and round score) for the best one, for their profile. */
  feats?: Record<string, { brilliant: number; best: { san: string; score: number } | null }>;
  /** When the match began (after any pre-start show). */
  startedAt?: number;
  /**
   * Boss tokens and XP: each person's own moves, by player id (`bossBattleSpan`, `xpSpan`): the turns they took, a pick that went
   * in or a God King call among them (since Nov 21; lock).
   */
  picked?: Record<string, number>;
  /** XP (Nov 9): when each person's last turn went in (the turn's lock), by player id: their time in the match ends there (`xpSpan`). */
  pickedAt?: Record<string, number>;
  /** Quick chat (Crowd matches and boss raids, from the lobby before the match: the queue, a private lobby). */
  chat?: ChatRecord;
  /**
   * The last time a person did anything here (joined, left, connected, dropped, sent anything but quick chat): when it
   * closes.
   */
  activeAt?: number;
  /** When the match ended (its results came up). */
  endedAt?: number;
  /**
   * The home page's live window: the crowd's top votes on the move just played ([SAN, count], most first; a final's
   * one player: [SAN, 1]), and how many moves the game had after it (so a later position doesn't show old votes).
   */
  liveVotes?: { ply: number; votes: [string, number][] };
  /** How long the results stay up, if not LOBBY_LIFE's (playtests: ?keep=SECONDS on a lobby you create). */
  keepMs?: number;
  /** Bots off: the tokens of seats freed while their people were gone (they get a new seat if they come back). */
  freed?: string[];
  /** Many judges (see judges.ts and DECISIONS.md): each device's speed and strikes, the scoring in progress, counts. */
  judges?: JudgesRecord;
  /**
   * Fair play: each person's picks with what the judged numbers say about them (core/fairplay.ts), by player id, and
   * a count that goes up with each round's additions (the Durable Object stores them apart, only when it changes).
   */
  fair?: Record<string, FairMove[]>;
  fairV?: number;
  /**
   * Fair play: each person's first premove, told ahead of their next turn (premoveAhead), with the seal it was told under
   * (`premoveSeal` then): player → move.
   */
  premoves?: Record<string, { move: string; seal: number }>;
  /**
   * Fair play's premove seal: goes up each time the next position starts to be knowable to a browser (a round opening, its
   * picks showing live to the watching team; a boss step asked of the host or played). A premove counts only if it was
   * told under an older seal than the round it's played in opens with (takePremoves).
   */
  premoveSeal?: number;
  /** People who left the match (resigned, gone too long, before move 1 or once out): see LeftHuman and LEAVING. */
  left?: LeftHuman[];
  /** A private lobby nobody had started: when the last person in it pressed Leave (it closes then; LOBBY_LIFE). */
  emptiedAt?: number;
  /** The match ended early because everyone had left it (it closes at once). */
  wrapped?: true;
  /**
   * What in this match stood on one device's word alone, the first time it did (the outside review of Nov 10, finding 5): a
   * round the host scored (under two judging devices), a board settled on one of two disagreeing judges with no verdict, or the
   * boss's move with no second device to check it. Set: its results pay as a solo game's do (lobby-do.ts lobbyXpGame: the win
   * and the minutes under solo's daily caps) and it isn't ranked. docs/decisions/2026-11-10-boss-and-lone-devices.md.
   */
  unvouched?: string;
  /**
   * Rounds whose host's scores didn't hold together (hostBoardOk), by its seat, one note each (at most 5): at JUDGES.hostFaultRounds it's
   * passed over as host while another device can host (hostOut), and the notes go on its account's fair-play record (lobby-do.ts
   * writeResult). Docs: docs/decisions/2026-12-17-host-faults.md.
   */
  hostFaults?: Record<string, string[]>;
  /**
   * Seats whose device was asked to score a round as the host and didn't answer in its window (scoreTimeout), until it answers one
   * (scores): another device is asked to score while one can (hostOut). Never on anyone's fair-play record: an honest device can be
   * slow, asleep or without an engine. Docs: docs/decisions/2026-12-17-host-faults.md, "Neon round 1".
   */
  hostMissed?: string[];
  /**
   * The devices whose window for the boss's turn asked now is over with no answer (bossTimeout): each is asked once, then the battle goes on
   * without them. `bossLate`: the first answer one of them gave after its window, played then rather than a random move.
   */
  bossTried?: string[];
  bossLate?: { move: string; extras: BossExtras };
  /** How many devices the open score request has been asked of, each with a window of its own (scoreTimeout; JUDGES.hostAsks at most). */
  scoreAsks?: number;
  /**
   * The open score request: the device asked last; those given a full window as they took it over (`took`: the first host isn't one);
   * and those told the engine server re-checks their close calls (`told`: askHost). A device that takes over from one that left gets a
   * window only while it isn't in `took` and fewer than JUDGES.hostAsks are (resendHostWork); scoreTimeout gives one each time it hands
   * the request on, so a device can have two. One that hosts only for a moment has had its window.
   */
  scoreAsked?: { host: string; took: string[]; told: string[] };
  /**
   * Scoresheets (Dec 17; scoresheets-count.ts noteCrowdRound): each person's stats from their picks the crowd played, as each round is
   * played, by player id; their result's write adds their win and boss beaten and counts it on their worn etchings (lobby-do.ts). Kept only
   * in a lobby that may count (`etchLobby`). `etchV` goes up with each round that adds to it: the Durable Object stores `etch` apart, under
   * its own key, only when it changes (as `fair`; the review of #1441, L1).
   */
  etch?: Record<string, GameStats>;
  etchV?: number;
  /**
   * Everyone's own judged moves (chess my-moves.ts), sent to each as they come back (`myMoves`: their own alone), and the last judged
   * round's key. `movesV` goes up with each round that adds to it: the Durable Object stores `moves` apart, under its own key, as `etch`.
   */
  moves?: MovesLog & { upTo: string };
  movesV?: number;
  /**
   * In a public match, the judges whose job the engine server couldn't check, each with the first reason (player id → why): the pair of
   * an audit it couldn't make (failing or resting after a failure), and the devices of a job settled on one answer it couldn't check
   * (useAlone). Not for the day's checks being spent: those jobs are replayed after the fact (LobbyCore.verifyAfter, Dec 4). Their job fails closed (the review of #1194, S3 and M1): their own results pay as a solo game's
   * and aren't ranked (unauditedFor), and everyone else's stand (its delta review, S1: one blip cost all 100 players their pay, and
   * colluders draining the day's checks made every match pay as solo). Fair-play evidence is kept.
   */
  unaudited?: Record<string, string>;
}

/**
 * Why `playerId`'s result in this match pays as a solo game's and isn't ranked, if a job they judged went unchecked (LobbyRecord.unaudited):
 * theirs, or that of another seat their account held in the match (a seat freed and taken again).
 */
export function unauditedFor(rec: Pick<LobbyRecord, "unaudited" | "accounts">, playerId: string): string | undefined {
  const marks = rec.unaudited ?? {};
  if (marks[playerId] !== undefined) return marks[playerId];
  const account = rec.accounts?.[playerId];
  return account ? Object.entries(marks).find(([id]) => rec.accounts?.[id] === account)?.[1] : undefined;
}

export interface JudgesRecord {
  devices: Record<string, JudgeDevice>;
  /** Who judges each board this round (drawn as the round starts, so they can search while players think). */
  plan?: { key: string; byBoard: Record<string, string[]> };
  /** Rounds judged so far this match (JUDGES.quietTryRounds). */
  rounds?: number;
  /** This round's scoring jobs (by job id) while they're being judged. */
  tasks?: Record<string, JudgeTask>;
  /** Second opinions after a disagreement (a third device; blame only, nothing waits for them), by job id. */
  referees?: Record<
    string,
    {
      job: JudgeJob;
      by: string;
      boards: Record<string, JudgedBoard | null>;
      at: number;
      /** Who the engine server's verdict would blame by distance, and why: struck only if this device never says who was off (refereesOver). */
      blame?: { id: string; why: string }[];
    }
  >;
  /** Checks on the engine server afterwards, by request id: a late second answer that disagreed with the one used (two boards). */
  spots?: Record<string, { job: JudgeJob; boards: Record<string, JudgedBoard>; refereed?: boolean }>;
  /** Each device's partners on its jobs last round: not drawn beside it again while others can judge (drawJudges' `apart`). */
  partners?: Record<string, string[]>;
  /** Each pair of accounts' jobs settled together this match (agreed, or two of three), by "a|b": JUDGES.pairAudits. */
  pairs?: Record<string, number>;
  /** The engine server gave no answer (not a refusal): asked nothing more until then (JUDGES.serverRestMs). */
  restUntil?: number;
  /**
   * The day's checks are spent (a refusal for the budget): no more audits or lone checks this match. Those due from then on are replayed
   * after the fact on the residents' host (LobbyCore.verifyAfter), never failed closed (Dec 4).
   */
  checksSpent?: true;
  /**
   * The UTC day (utcDay) the engine server refused a re-check or a verdict, that day's searches for matches spent: it's asked for no more
   * re-checks till the day is over (rechecksOn, deviceCheck).
   */
  rechecksSpent?: number;
  /**
   * Each account's jobs this match the engine server hasn't checked where audits are due: failed closed (unaudit) or owed. At
   * JUDGES.uncheckedJobs it's given no more jobs; an owed audit made takes it off again (the delta review 2 of #1194, M1).
   */
  unchecked?: Record<string, number>;
  /**
   * Audits owed, by job id: drawn while the engine server rested after a failure, or the one that failed. Each is made once it can be asked
   * again (`at`: asked then), for blame only, as the job's numbers have already scored. One still unmade at the match's end fails closed
   * for its pair (the delta review 2 of #1194, S1: a blip the server recovers from marks nobody), and so does one asked JUDGES.owedTries
   * times with no answer (`tries`), or refused (the delta review 3 of #1194, M1).
   */
  owed?: Record<string, { job: JudgeJob; pair: string[]; board: JudgedBoard; /** The pair's own numbers, as sent (distant). */ sent?: JudgedBoard; moves: string[]; at?: number; tries?: number }>;
  /** Jobs settled on one answer while another judge was still searching: its answer is compared when it comes. */
  late?: Record<string, { job: JudgeJob; judge: string; board: JudgedBoard; pending: string[]; at: number; /** That answer failed the check made in place of the pair's audit: how far off. */ failed?: number }>;
  stats: JudgeStats;
}

/** What someone is told when they open a match that's over (results still up, or long gone). */
export const MATCH_ENDED = SERVER_LINES.matchEnded;
/** A lobby that no longer takes new players (or, matchmade, not this one: the engine pool's apart, lobby-do.ts). */
export const MATCH_STARTED = SERVER_LINES.matchStarted;

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isChance = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;

/**
 * The lobby Durable Object's door: a message is an object with a type; the host's scores, a list of at most 64 boards,
 * each an object (the lobby checks each field it uses).
 */
export function atTheDoor(msg: unknown): msg is ClientMessage {
  if (!msg || typeof msg !== "object" || typeof (msg as { t?: unknown }).t !== "string") return false;
  if ((msg as { t: string }).t !== "scores") return true;
  const boards = (msg as { boards?: unknown }).boards;
  return Array.isArray(boards) && boards.length <= 64 && boards.every(isRecord);
}

/**
 * Whether a host's scores for a board hold together, as a judge's must (judgedBoard in @chessroyale/chess): a legal best
 * move, every number a chance from 0 to 1, a legal pick for every bot, and every pick scored. A board that doesn't is
 * scored as when nobody could score it: every pick the same (2026-11-10-device-trust.md).
 */
export function hostBoardOk(job: ScoreJob, b: unknown): b is BoardScore {
  if (!isRecord(b) || !isRecord(b.expectedAfter) || !isRecord(b.botPicks)) return false;
  const legal = new Set(job.allowed ?? legalMoves(job.fen).filter((m) => m !== job.barred));
  const after = b.expectedAfter;
  if (typeof b.bestMove !== "string" || !legal.has(b.bestMove) || !isChance(b.bestExpected)) return false;
  const scores = Object.values(after);
  if (scores.length > 256 || !scores.every(isChance)) return false;
  const scored = (m: unknown) => typeof m === "string" && Object.hasOwn(after, m);
  const bots = job.bots.map((x) => (b.botPicks as Record<string, unknown>)[x.id]);
  if (!bots.every((m) => typeof m === "string" && legal.has(m) && scored(m))) return false;
  if (b.botPowerUps !== undefined && !(Array.isArray(b.botPowerUps) && b.botPowerUps.every((x) => typeof x === "string"))) return false;
  return Object.values(job.humanPicks).every((m) => m === null || scored(m));
}

/**
 * A refereed turn's board (PartyLobby.referee) from the engine server's scores of every legal move (MoveScore: the mover's chance
 * after each): the best is a mate in one if there is one (in a won position every move scores 1, so the numbers alone can't name it:
 * mateFirst), else the top score, among the moves the job allows; every move's score, so the player's pick and the God King's call
 * are both in it, and fair play reads how many moves were close to the best from all of them.
 */
export function refereeBoard(job: ScoreJob, scores: readonly MoveScore[]): BoardScore {
  const may = job.allowed ?? legalMoves(job.fen).filter((m) => m !== job.barred);
  const mate = mateFirst(job.fen, scores, may);
  const ranked = [...scores].sort((a, b) => b.expected - a.expected || (a.move < b.move ? -1 : 1));
  const best = ranked.find((x) => x.move === mate) ?? ranked.find((x) => may.includes(x.move)) ?? ranked[0]!;
  const replies = Object.fromEntries(scores.flatMap((x) => (x.reply ? [[x.move, x.reply]] : [])));
  const mates = Object.fromEntries(scores.flatMap((x) => (x.mate !== undefined ? [[x.move, x.mate]] : [])));
  return {
    boardId: job.boardId,
    bestMove: best.move,
    bestExpected: best.expected,
    expectedAfter: Object.fromEntries(scores.map((x) => [x.move, x.expected])),
    botPicks: {},
    botThinkMs: {},
    ...(Object.keys(replies).length ? { replies } : {}),
    ...(mate ? { mates: { ...mates, [mate]: 1 } } : Object.keys(mates).length ? { mates } : {}),
  };
}
/** Someone not in the party at a party's battle (a guessed code). */
export const PARTY_ONLY = SERVER_LINES.partyBattle;

/**
 * Since when an account is out of a match under way, as the match counts it: they left it (resigned, taken out for missed moves, or
 * gone LEAVING.awayMs: their closed tab counts the same once they're cut), or never came in (its start). Null: still in it.
 */
export function outOfMatchSince(rec: Pick<LobbyRecord, "accounts" | "humans" | "left" | "startedAt">, userId: string, now: number): number | null {
  const theirs = (x: { id: string }) => rec.accounts?.[x.id] === userId;
  const h = rec.humans.find(theirs);
  if (!h) return rec.left?.filter(theirs).at(-1)?.at ?? rec.startedAt ?? now;
  const out = h.connected || h.goneAt === undefined ? null : h.goneAt + LEAVING.awayMs;
  return out !== null && out <= now ? out : null;
}

/**
 * When a lobby closes and why (null: not while a match is on with someone connected). Then its Durable Object
 * deletes everything it stored, and its code is free again.
 *   - The match is over: `lobbyResultsKeepMinutes` after it ended (a lobby that ended before this rule existed: now;
 *     one everyone had left, wrapped up early: now, `keepMs` 0).
 *   - A private lobby nobody started whose last person pressed Leave: now.
 *   - It never started (a private lobby nobody started, a queue everyone left): `lobbyIdleMinutes` after anyone last
 *     did anything in it.
 *   - A match in progress: never while anyone is connected; with nobody connected, `lobbyAbandonedMinutes` after anyone
 *     was last heard from (a safety cap: a match left to itself reaches its results long before; see LOBBY_LIFE).
 * `connected`: anyone is connected right now (the Durable Object counts its open sockets).
 */
export function lobbyClosing(r: LobbyRecord, connected: boolean, life = LOBBY_LIFE): { at: number; reason: LobbyCloseReason } | null {
  const min = 60_000;
  if (r.phase === "results") return { at: (r.endedAt ?? 0) + (r.keepMs ?? life.lobbyResultsKeepMinutes * min), reason: "ended" };
  // (A private lobby whose last person pressed Leave: empty, so it closes now and its code stops working.)
  if (r.phase === "lobby" && !r.auto && r.emptiedAt !== undefined && !r.humans.length) return { at: r.emptiedAt, reason: "idle" };
  // (A refereed match nobody came to (santa-match.ts: a lost answer, an app closed before the join, a join that failed): it closes at
  // its `startBy`, so its account isn't held "in a match" for the idle rule's hour. The delta review of #1542, Dec 19.)
  if (r.phase === "lobby" && r.party?.referee && !r.humans.length) return { at: r.party.startBy, reason: "idle" };
  // (A Boss Battle or Battle Tower party's room nobody is in, its members' time to arrive over: it never starts, so it closes.
  // It held its party's floor, and the lead, for the idle rule's hour: Dec 30.)
  if (r.phase === "lobby" && r.party?.partyCode && !connected)
    return { at: Math.max(r.party.startBy, r.activeAt === undefined ? r.createdAt + PARTY_LEAD.noShowMs : r.activeAt + PARTY_LEAD.leadHoldMs), reason: "idle" };
  if (r.phase === "lobby" && !r.auto?.filledAt) return { at: (r.activeAt ?? r.createdAt) + life.lobbyIdleMinutes * min, reason: "idle" };
  if (connected) return null;
  return { at: (r.activeAt ?? r.startedAt ?? r.createdAt) + life.lobbyAbandonedMinutes * min, reason: "abandoned" };
}

/** A Boss Battle party's battle (LobbyRecord.party). */
export interface PartyLobby {
  /**
   * Who may come in: each member's own pass (from START) → their seat, their party member id and their account. Only that
   * pass takes that seat, and only from that account; a member kicked meanwhile has theirs revoked (revokePartyMember: `revoked`, the
   * pass no longer gets in). The admit stays, so a Battle Tower floor still tells a kicked member who never came how it ended for them
   * (takeTowerEnds: a free leave, its items given back and their copy's fight cleared; phase B's leftover, Dec 7).
   */
  admits: Record<string, { seat: number; member: string; userId?: string; revoked?: true }>;
  size: number;
  bots: number;
  /** A Battle Tower party's bots' names, in seat order (Dec 4): its bots sit under the names their seats showed, at those names' strength. */
  botNames?: string[];
  leaderSeat: number;
  startBy: number;
  /** Each person's seat in the party (player id → seat), and each bot member's. */
  seats: Record<string, number>;
  /** Each person in the battle's party member id (player id → member id): an AFK kick is told back by it. */
  members?: Record<string, string>;
  /** The party's code (its AFK kicks are told to it: kickedMembers, which the Durable Object passes on). */
  partyCode: string;
  /** The party's START this battle is from: a revoke for another START (a reused code) is ignored. */
  startId: number;
  kickedMembers?: string[];
  /** The party has been told this battle is over (takePartyOver). */
  overTold?: true;
  /**
   * The Hidden Boss's fight from his room in the town (hidden-room.ts, Nov 13): no party Durable Object behind it (`partyCode` empty),
   * so nothing to tell one; and the admin's "Win this form" may be pressed in it (winFormTrigger).
   */
  room?: true;
  /**
   * A Battle Tower party's floor (Nov 20; server tower.ts): its id on every member's copy of the climb (`fight`), and the accounts whose
   * copies have been told how it ended for them (`told`: takeTowerEnds), each once; and the items that have landed and been sent to be
   * used (`used`: their places in settings.towerItems; takeItemUses), each once.
   */
  tower?: { fight: string; told?: string[]; used?: number[] };
  /**
   * A match the server referees (Santa's at the end of the Holiday Dungeon, Dec 18; santa-match.ts, docs/areas/santa-match.md): one
   * account against the boss, no party Durable Object behind it (`partyCode` empty). The boss's moves and the scores of the player's
   * turns come from the engine server alone, never from a device (refereed()), so its result can be trusted with a prize.
   */
  referee?: true;
  /** Santa's (Dec 21). Absent: another boss's match, or one from before. */
  santaRun?: SantaRun;
}

/** What the account's saved run through the maze said as its match against Santa was asked for (santa-run.ts, which reads it). */
export interface SantaRun {
  /** The lives this match is played on (0: the last): the saved run had got to him with them left. Null: no run that gives the right. */
  lives: number | null;
  /** The saved run's stamp then (null: none saved, or not read): a finished run proves a win only when it was saved since. */
  at: number | null;
  /** The saved run's own number (dungeon.ts `DungeonRun.id`): a loss spends a life of that run alone. Absent: none read, or a run without one. */
  id?: number;
}

/**
 * A lobby whose games may count toward etchings (Dec 17; the proposal's "What counts as your capture"; core gameCounts): matchmade (not a
 * private lobby: two friends could feed each other captures), not a Boss Battle party's, a tower party floor's or the Hidden Boss's room
 * (`party`), not one a test switch made. Whether the match then rested on one device's word, or had one person alone, is the result's
 * write's to read (lobby-do.ts lobbyEtch).
 */
export const etchLobby = (rec: Pick<LobbyRecord, "auto" | "party" | "overrides">): boolean => !!rec.auto && !rec.party && !rec.overrides?.tested;

/**
 * A lobby whose 50 v 50 counts for the mode rank: matchmade (not a private lobby), a 50 v 50 (not a raid), not a Boss Battle party's,
 * not one a test switch made. (Here, beside the lobby, so its message can say so: the
 * match menu's cost line, Dec 5. Its people's records are read in lobby-do.ts; a match resting on one device's word is left out at the end.)
 */
export const crowdRankedLobby = (rec: Pick<LobbyRecord, "auto" | "party" | "overrides">): boolean =>
  !!rec.auto && !rec.party && rec.overrides?.mode === "crowd" && !rec.overrides.raid && !rec.overrides.tested;

/** The 50 v 50 party held in a lobby under this pass (its own key only: a pass is the app's word), when its seats are this account's (party-seats.ts). */
export function crowdPartyFor(rec: Pick<LobbyRecord, "crowdParties">, pass: unknown, userId: string | undefined): NonNullable<LobbyRecord["crowdParties"]>[string] | undefined {
  const all = rec.crowdParties;
  const p = typeof pass === "string" && all && Object.hasOwn(all, pass) ? all[pass] : undefined;
  return p && seatIsFor(p.accounts, userId) ? p : undefined;
}

/** How a person who left the match is placed for the rank: mid-match (a result was taken: the last place still open), or not at all. */
const LEFT_MID_MATCH = new Set(["resigned", "away", "kicked", "afk"]);

/**
 * The entrants of a public 50 v 50 for the mode ranks, from the lobby's own record (core CrowdEntrant): every person whose record was
 * read as they took their seat (LobbyRecord.modes; bots never), with
 *   - their place: as placed (a leaver's: the last place still open when they left, their result's); a person not placed yet (a leaver's
 *     write comes mid-match) is 0, ahead of every place there is, as they will be of the leaver's;
 *   - their windows (the runner's PlayerState.perMoveAt; a leaver's don't count);
 *   - their party (a matchmade party of 2 or more: its members aren't in each other's field);
 *   - who of them shares a device with them (ModeSeat.shares: not in each other's field);
 *   - whether they left mid-match. A person who left before move 1 was never in it, and isn't here; one who left once out keeps their place.
 * Their records carry only what the others' expected results need (each person's own is read fresh when their result is written).
 * Before the match (no runner yet) they're the people in their seats, so the queue can say whether it will count.
 * (Here, beside the lobby, so its message can tell each person whether the match counts for them: crowdCounts. The results' writes use it too: lobby-do.ts.)
 */
export function crowdEntrantsOf(
  rec: Pick<LobbyRecord, "modes" | "left" | "placements" | "crowdParties" | "accounts"> & { humans?: readonly { id: string }[]; runner: { state: { players: readonly PlayerState[] } } | null },
): CrowdEntrant[] {
  const out: CrowdEntrant[] = [];
  const players = new Map((rec.runner?.state.players ?? []).map((p) => [p.id, p]));
  const parties = Object.entries(rec.crowdParties ?? {}).filter(([, p]) => p.ids.length >= 2);
  for (const [id, seat] of Object.entries(rec.modes ?? {})) {
    const record: ModeRecord = { rating: seat.rating, rd: seat.rd, games: 0, wins: 0, ladder: null, peak: null, lastAt: seat.lastAt };
    const party = parties.find(([, p]) => p.ids.includes(id))?.[0] ?? null;
    const near = seat.shares && Object.keys(rec.modes ?? {}).filter((o) => o !== id && seat.shares!.includes(rec.accounts?.[o] ?? ""));
    const shares = near?.length ? { shares: near } : {};
    const left = rec.left?.find((l) => l.id === id);
    if (left?.how === "early") continue;
    if (left?.result && LEFT_MID_MATCH.has(left.how)) {
      // (Half a place behind their result's: behind anyone who stayed and was placed the same at a later cut, equal with another leaver
      // there. The review of #1111, S2: a stayer cut last at the next cut would otherwise tie the one who quit.)
      out.push({ id, record, party, ...shares, place: left.result.placement + 0.5, perMoveAt: [], left: true });
      continue;
    }
    if (!rec.runner) {
      if (rec.humans?.some((h) => h.id === id)) out.push({ id, record, party, ...shares, place: 0, perMoveAt: [], left: false });
      continue;
    }
    const p = players.get(id);
    if (!p || p.isBot) continue;
    out.push({ id, record, party, ...shares, place: rec.placements?.[id] ?? p.placement ?? 0, perMoveAt: p.perMoveAt ?? [], left: false });
  }
  return out;
}

export function newLobbyRecord(code: string, now: number, overrides?: LobbyRecord["overrides"], party?: PartyLobby): LobbyRecord {
  return {
    ...(party ? { party } : {}),
    overrides,
    code,
    createdAt: now,
    phase: "lobby",
    humans: [],
    hostId: null,
    runner: null,
    bots: [],
    round: null,
    timer: party ? { kind: "partyStart", at: party.startBy } : null,
    last: {},
    scoreRequest: null,
    placements: {},
    mismatches: 0,
    counter: 0,
  };
}

const SCORE_TIMEOUT_MS = 15_000;
/** Why a match is unvouched (LobbyRecord.unvouched) or a device unaudited when no device scored a round or a job (every pick the same). */
export const NOBODY_ROUND = "nobody scored a round: every pick scored the same";
export const NOBODY_JOB = "nobody could score a job: every pick scored the same";
/** In the final, how long each move is shown before the next turn (longer when players go out). */
const FINAL_SHOW_MS = 3200;
const FINAL_CUT_MS = 1800;
/** Boss battle: how long the boss's move shows, how long a strike shows, and how long the host has to play the boss. */
const BOSS_KILL_MS = 3800;
const BOSS_TIMEOUT_MS = 15_000;
/** What may come with the boss's move (Wrangler's drag or showdown line-up, Moo's lines, the tiger's balloon and hoops, Folio's Crease). */
type BossExtras = { drag?: string; showdown?: string; outside?: boolean; beam?: string[]; balloon?: string; hoops?: string; crease?: string; storm?: string };
/** A device's answer to a checked boss move: the move, what came with it, and `by` "maia" when Maia played it (else a fallback). */
type BossAnswer = { move: string; extras: BossExtras; by?: "maia" };
/** His own move's kinds (the runner's bossMoveKind): a record's `bossKind` that's none of these is a step an older server asked (upgradeStep). */
const OWN_MOVE_KINDS: ReadonlySet<string> = new Set(["elo", "stumble", "stagger", "best"]);

/**
 * Longer when the host also works out Wrangler's showdown (a few seconds of line-ups on its engines, more on a phone:
 * three pairs and two, and a drag; the admins' test trigger up to showdownTestMs) or his drag (about one of his moves'
 * searching), so a slow phone isn't cut off.
 */
const bossTimeoutMs = (asks: { showdown?: string; drag?: true } | null): number => BOSS_TIMEOUT_MS + (asks?.showdown === "test" ? 25_000 : asks?.showdown ? 15_000 : asks?.drag ? 8_000 : 0);

/** The Hidden Boss's phase 2 boards won so far (its results, when it ends before every board is decided). */
const phase2Won = (p: Recluse2Record): number => p.state.boards.filter((b) => b.result?.winner === "crowd").length;

/**
 * The circus tiger's cast for the host to place after his move (the boss request's `hoops`), or nothing; and how much
 * longer the host gets for it (its search's own limit, hoopsTimeMs: his move comes first).
 */
const hoopsAsk = (runner: MatchRunner): { hoops?: HoopsAsk } => {
  const hoops = runner.hoopsAsk();
  return hoops ? { hoops } : {};
};
/**
 * The time a step's own search may take on the host, on top of the boss timeout, as `hoopsMs` is for a move's extras: Santa's Sleigh
 * Ride searches for up to `santa.rideTimeMs` (its whole search's deadline), so a slow host's answer never comes near the timeout.
 */
const stepSearchMs = (kind: string): number => (kind === "sleigh" ? BOSS_POWERS.santa.rideTimeMs : 0);
const hoopsMs = (runner: MatchRunner | null): number => (runner?.hoopsAsk() ? BOSS_POWERS.hoopsTimeMs : 0) + (runner?.creaseAsk() ? BOSS_POWERS.creaseTimeMs : 0) + (runner?.stormAsk() ? BOSS_POWERS.stranger.stormTimeMs : 0);

/** Folio's Crease for the host to pick after its move (the boss request's `crease`), or nothing (hoopsMs gives the host its time too). */
const creaseAsk = (runner: MatchRunner): { crease?: CreaseAsk } => {
  const crease = runner.creaseAsk();
  return crease ? { crease } : {};
};

/** The Stranger's storm turn for the host to pick after his move (the boss request's `storm`), or nothing (hoopsMs gives it its time). */
const stormAsk = (runner: MatchRunner): { storm?: StormAsk } => {
  const storm = runner.stormAsk();
  return storm ? { storm } : {};
};

export class LobbyCore {
  private runner: MatchRunner | null = null;

  constructor(
    public record: LobbyRecord,
    private readonly io: LobbyIO,
    private readonly library: readonly Opening[],
    private readonly rng: () => number = Math.random,
    private settings: Settings = DEFAULT_SETTINGS,
  ) {
    this.settings = { ...settings, ...(record.overrides ?? {}) };
    // The bosses resting now (kill switches: the Durable Object passes them in each time): never met, whatever the
    // lobby was made with (one made before a boss was rested, by code, picked for a raid, or a queue's filling lobby).
    // (Not a refereed match, which was made for one boss and checked his switch as it was made, santa-match.ts: resting him later
    // stops new ones, and this one plays him still, never someone else in his place. The review of #1542, B1.)
    if (record.party?.referee) this.settings = { ...this.settings, bossesOff: [] };
    else if (settings.bossesOff) this.settings = { ...this.settings, bossesOff: settings.bossesOff };
    if (record.moveClock) this.settings = { ...this.settings, moveClockSeconds: record.moveClock, moveClockSteps: [] };
    // (The Hidden Boss's phase 2 stored by an older server, a deploy mid-fight: what it didn't store filled in. The review of #744, M2.)
    if (record.recluse2) recluseLobby.upgrade(record.recluse2);
    if (record.runner) {
      // (The clock for powers that run in real time, the hippo gardener's seeds: the server's.)
      this.runner = MatchRunner.restore(record.runner, { settings: this.settings, rng, engines: [], library, clock: () => this.io.now() });
      if (record.winForm) this.runner.bossForceWin = true;
    }
    this.upgradeStep();
  }

  /**
   * A record stored by an older server (a deploy mid-battle) asked a step with its kind in `bossKind` (none of his own move's) and its
   * candidates in `bounceCandidates`: it becomes the step the runner has due (`step`), its answer landing and its requests going out as
   * a step's. Asked still (`bossKey`), or its answer held for the thinking minimum (`bossPending`: your queen banner, a burn): the step is
   * still due, so the held answer lands as the step's, never as his move (the review's S1). Nothing else of the turn changes.
   */
  private upgradeStep() {
    const old = this.record as LobbyRecord & { bossKind?: string; bounceCandidates?: unknown };
    delete old.bounceCandidates;
    if (!old.bossKind || OWN_MOVE_KINDS.has(old.bossKind)) return;
    old.bossKind = undefined;
    const due = this.record.phase === "boss" && (this.record.bossKey || this.record.bossPending !== undefined) ? this.runner?.nextStep() : null;
    if (due) this.record.step = this.stepRequest(due);
  }

  /** Call after every event so the record can be stored. */
  save(): LobbyRecord {
    if (this.runner) this.record.runner = this.runner.snapshot();
    return this.record;
  }

  get nextAlarm(): number | null {
    const times = [this.record.timer?.at, this.awayAt(), this.matchClockAlarm()].filter((t): t is number => typeof t === "number");
    return times.length ? Math.min(...times) : null;
  }

  // ---------------- Helpers ----------------

  private get r() {
    return this.record;
  }

  private human(id: string) {
    return this.r.humans.find((h) => h.id === id);
  }

  private send(id: string, msg: Outgoing, remember = true) {
    if (remember) this.r.last[id] = msg;
    this.io.send(id, msg);
  }

  private broadcast(msg: Outgoing, remember = true) {
    for (const h of this.r.humans) this.send(h.id, msg, remember);
  }

  private setTimer(kind: Timer, at: number) {
    this.r.timer = { kind, at };
  }

  /** What a boss's lobby code (bosses/<boss>.ts) may use of this lobby. */
  private get bossLobby(): BossLobby {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const lobby = this;
    return {
      get r() {
        return lobby.r;
      },
      get runner() {
        return lobby.runner;
      },
      get settings() {
        return lobby.settings;
      },
      now: () => lobby.io.now(),
      send: (id, msg, remember) => lobby.send(id, msg, remember),
      setTimer: (kind, at) => lobby.setTimer(kind, at),
      standings: () => lobby.standings(),
      requestBoss: () => lobby.requestBoss(),
      nextRound: () => lobby.nextRound(),
      broadcastBoss: (until, opts) => lobby.broadcast(lobby.bossMessage(until, opts)),
      doneThisRound: (playerId) => lobby.doneThisRound(playerId),
      thinkTime: (round, upTo) => lobby.thinkTime(round, upTo),
      pick: (playerId, key, move, away) => lobby.pick(playerId, key, move, away),
      sendTally: () => lobby.sendTally(),
      roundHumans: () => lobby.roundHumans(),
      armRound: () => lobby.armRound(),
      roundDone: () => lobby.roundDone(),
      lock: () => lobby.lock(),
    };
  }

  /**
   * The Hidden Boss's searches on the engine server (io.phase2Search: his move in phase 1 or 2, a bot's, a person's fair play), and its
   * wake-up: none for a lobby of residents alone (residentsOnly), which takes the path of no engine server set up (the server's quick
   * move, the result unvouched), as ENGINE_OFF does. The review's m3.
   */
  private get phase2Search(): LobbyIO["phase2Search"] {
    return residentsOnly(this.r) ? undefined : this.io.phase2Search;
  }

  private get warmEngine(): LobbyIO["warmEngine"] {
    return residentsOnly(this.r) ? undefined : this.io.warmEngine;
  }

  /** What the Hidden Boss's phase 2 (bosses/recluse.ts) may use of this lobby. */
  private get phase2Lobby(): Phase2Lobby {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const lobby = this;
    const search = lobby.phase2Search;
    const warm = lobby.warmEngine;
    const none = lobby.io.phase2NoResult;
    const searching = lobby.io.phase2Searching;
    return {
      get r() {
        return lobby.r;
      },
      now: () => lobby.io.now(),
      rng: () => lobby.rng(),
      broadcast: (msg) => {
        if (msg.t !== "phase2") return lobby.broadcast(msg);
        // (Everyone's told phase 2 lean, on every move: in a Crowd final the standings alone are about 22 KB, unchanged all phase 2.
        // What a device back in the middle of it gets (`last`: a reload) carries the battle and the standings too, one copy shared by
        // everyone's, so it's stored once. The review of #677, m1.)
        const full = { ...msg, ...lobby.phase2Extras() } as Outgoing;
        for (const h of lobby.r.humans) {
          lobby.r.last[h.id] = full;
          lobby.io.send(h.id, msg);
        }
      },
      send: (id, msg, remember) => lobby.send(id, msg, remember),
      setTimer: (kind, at) => lobby.setTimer(kind, at),
      host: () => lobby.hostNow(),
      fairPlayer: (id) => {
        const h = lobby.human(id);
        return !!h && !h.practice;
      },
      person: (id) => !!lobby.human(id),
      anyoneHere: (except) => lobby.r.humans.some((h) => h.id !== except && lobby.present(h)),
      ...(search ? { search: (req: Phase2SearchRequest) => search(req) } : {}),
      ...(warm ? { warm: () => warm() } : {}),
      ...(searching ? { searching: (id: string) => searching(id) } : {}),
      ...(none ? { noResult: () => none() } : {}),
      finish: () => lobby.finishMatch(),
    };
  }

  /** What phase 2's view carries for a device back in its middle: the battle as it ended, and the standings. */
  private phase2Extras(): { boss?: NetBoss; standings: NetStanding[] } {
    const boss = this.runner?.bossView() ?? null;
    return { ...(boss ? { boss } : {}), standings: this.standings() };
  }

  /** The engine server's answer to a search of the Hidden Boss's (io.phase2Search): null when it couldn't answer. Phase 1's: "p1-…". */
  phase2Searched(id: string, scores: MoveScore[] | null) {
    if (id.startsWith("p1-")) return this.hisSearched(id, scores);
    // (A refereed match's turn's scores: "rs-…", refereeAsk.)
    if (id.startsWith("rs-")) return this.refereeScored(id, scores);
    // (A refereed match's Sleigh Ride: "rr-…", rideAsk.)
    if (id.startsWith("rr-")) return this.rideSearched(id, scores);
    recluseLobby.searched(this.phase2Lobby, id, scores);
  }

  /**
   * The Hidden Boss's phase 2 follows his adult form beaten here (Nov 13): his room's fight, or the Crowd's boss final (its top 4),
   * where his forms (RECLUSE_FORMS) have the four boards after the adult form.
   */
  private phase2Online(): boolean {
    const boss = this.runner?.boss;
    if (!boss || boss.id !== HIDDEN_ROOM.boss || boss.result !== "crowd" || this.r.recluse2 || RECLUSE_PHASE2.boards < 1) return false;
    // (The form beaten: his child's brings his adult form, a new match (nextRound), not the boards.)
    if (recluseNextForm(boss.form ?? "adult") !== "four") return false;
    return !!this.r.party?.room || (this.settings.mode === "crowd" && !this.settings.raid);
  }

  private nameOf(id: string): string {
    return this.human(id)?.name ?? this.r.bots.find((b) => b.id === id)?.name ?? id;
  }

  /**
   * The lobby: everyone in it, in the order they took their seats. Looks are big, so they go out only with `looks`:
   * everyone's to a player who (re)joins, only the newcomer's to the others.
   */
  private lobbyMessage(looks: "all" | string | null = null): Outgoing {
    const uid = (id: string) => this.r.accounts?.[id];
    return {
      t: "lobby",
      players: [
        ...this.r.humans.map((h) => {
          const withLook = (looks === "all" || looks === h.id) && h.look && Object.keys(h.look).length;
          return { id: h.id, name: h.name, isBot: false, connected: h.connected, ...(uid(h.id) ? { uid: uid(h.id) } : {}), ...(withLook ? { look: h.look } : {}) };
        }),
        ...this.r.bots.map((b) => ({ id: b.id, name: b.name, isBot: true, connected: true })),
      ],
      hostId: this.r.hostId,
      started: this.r.phase !== "lobby" || !!this.r.auto?.filledAt,
      lobbySize: this.settings.lobbySize,
      ...(this.r.auto
        ? { auto: true, fillAt: this.r.auto.fillAt, ...(this.r.auto.botsOff ? { botsOff: true } : {}), ...(this.r.auto.filledAt ? { filledAt: this.r.auto.filledAt } : {}) }
        : {}),
      ...(this.r.party ? { party: { seats: { ...this.r.party.seats }, leader: this.partyLeader() } } : {}),
    };
  }

  /**
   * The lobby's message to everyone in it, or only to `to`, each with their own word on whether the match counts for their rank. (Those it
   * counts for first, then the others: two messages, each written out once. messageTexts.)
   */
  private tellLobby(looks: "all" | string | null = null, to: readonly string[] = this.r.humans.map((h) => h.id)) {
    const msg = this.lobbyMessage(looks);
    const counts = this.countsForRanks();
    const ranked = { ...msg, ranked: true as const } as Outgoing;
    for (const id of to) if (counts.has(id)) this.send(id, ranked, false);
    for (const id of to) if (!counts.has(id)) this.send(id, msg, false);
  }

  /**
   * The people this match counts for in the 50 v 50 rank (their message's `ranked`: the queue's and the end page's words, the match menu's
   * cost line): in a ranked lobby not resting on one device's word, each person with a record kept and someone to compare with (core
   * crowdCounts over the entrants its results are written with, lobby-do.ts writeResult). So nobody in a match of bots, of their own
   * party, of accounts on their own device or of guests is promised a fee or a mark the server won't write (#1263's review, B1; Jan 1: each
   * person's own answer). The lobby's message goes out again as it fills, begins and loses a player, and to those whose answer a seat's
   * record changes (keepModeSeat).
   */
  private countsForRanks(): Set<string> {
    if (!crowdRankedLobby(this.r) || this.r.unvouched) return new Set();
    const all = crowdEntrantsOf({ ...this.r, runner: this.runner });
    return new Set(all.filter((me) => crowdCounts(me, all)).map((e) => e.id));
  }

  /** Matchmaking: this lobby still takes players (open, not full, and, unless Bots off, a few seconds left before bots fill it). */
  joinable(): boolean {
    const a = this.r.auto;
    if (this.r.phase !== "lobby" || !a || a.filledAt || this.r.humans.length >= this.settings.lobbySize) return false;
    return !!a.botsOff || (a.fillAt !== null && this.io.now() < a.fillAt - 2000);
  }

  /**
   * Bots off, still waiting: frees the seats of people gone longer than MATCHMAKING.botsOffSeatHoldMs (`keep`: one who's
   * just come back), so the count is real and a full lobby never starts with people who left.
   */
  private freeGoneSeats(keep?: string) {
    const a = this.r.auto;
    if (!a?.botsOff || a.filledAt || this.r.phase !== "lobby") return;
    const now = this.io.now();
    const gone = this.r.humans.filter((h) => h.id !== keep && !h.connected && h.goneAt !== undefined && now - h.goneAt >= MATCHMAKING.botsOffSeatHoldMs);
    if (!gone.length) return;
    for (const h of gone) {
      this.leave(h.id);
      this.r.freed = [...(this.r.freed ?? []), h.token].slice(-100);
    }
  }

  /** Bots off: enough people to begin (full; or a raid that has waited its minute with enough for a crowd). */
  private botsOffReady(): boolean {
    const a = this.r.auto;
    const people = this.r.humans.length;
    if (people >= this.settings.lobbySize) return true;
    return !!this.settings.raid && a?.fillAt != null && this.io.now() >= a.fillAt && people >= MATCHMAKING.raidBotsOffMinPlayers;
  }

  /** Matchmade and still waiting, and its time has come: Default once the fill time has passed; Bots off once ready. */
  private dueToStart(): boolean {
    // (A party's battle: everyone's here, or its wait is over and someone is.)
    const pl = this.r.party;
    if (pl) return this.r.phase === "lobby" && !this.runner && (this.r.humans.length >= pl.size || this.io.now() >= pl.startBy) && this.r.humans.some((h) => h.connected);
    const a = this.r.auto;
    if (!a || a.filledAt || this.r.phase !== "lobby") return false;
    if (a.botsOff) return this.botsOffReady();
    return a.fillAt !== null && this.io.now() >= a.fillAt;
  }

  /**
   * Bots off → Default ("let bots fill"): this person leaves this Bots off lobby for a Default one, keeping their wait
   * (when they joined here). Null if they can't any more (it started meanwhile).
   */
  release(token: string): { joinedAt: number } | null {
    const h = this.r.humans.find((x) => x.token === token);
    if (!h || !this.r.auto?.botsOff || this.r.auto.filledAt || this.r.phase !== "lobby") return null;
    const joinedAt = h.joinedAt ?? this.io.now();
    this.leave(h.id);
    return { joinedAt };
  }

  /**
   * Someone arrived from Bots off having already waited: bots fill no later than `at` (a minute after they first
   * joined), but not sooner than MATCHMAKING.switchMinWaitMs from now.
   */
  hurry(at: number) {
    const a = this.r.auto;
    if (!a || a.botsOff || a.filledAt || a.fillAt === null || this.r.phase !== "lobby") return;
    // (Never before a 50 v 50 party's members on their way have had their hold: H2.)
    const fillAt = Math.max(this.io.now() + MATCHMAKING.switchMinWaitMs, Math.min(a.fillAt, at), this.partyHoldEnd());
    if (fillAt >= a.fillAt) return;
    a.fillAt = fillAt;
    this.setTimer("autoStart", fillAt);
    this.tellLobby();
  }

  /** Matchmaking: seats still free for new players (0 once it no longer takes players), less those held for parties on their way. */
  seatsLeft(): number {
    return this.joinable() ? Math.max(0, this.settings.lobbySize - this.r.humans.length - this.partyHeld()) : 0;
  }

  /** Seats held for 50 v 50 parties' members still on their way (until their hold runs out). */
  private partyHeld(): number {
    const now = this.io.now();
    return Object.values(this.r.crowdParties ?? {}).reduce((n, p) => n + (p.until > now ? Math.max(0, p.size - p.ids.length) : 0), 0);
  }

  /**
   * Matchmaking: a 50 v 50 party's seats, all `size` of them, held `ms` under its `pass` (its members join with it), or none.
   * `singles` seats are held for players on their way already. Every party here must still fit whole on one team (packParties,
   * half the seats a side), each counted at its full size: a member arriving after the hold still joins its group (the fix round
   * of #747, L1). A lobby already filling (not `fresh`) takes a party only while its hold ends before the fill (H2: else bots take
   * the seats of members still on their way); a `fresh` lobby, made for this party, holds them until its fill at most. True: held
   * (asked again for the same pass: as it was).
   */
  reserveParty(size: number, pass: string, ms: number, singles = 0, fresh = false, accounts?: SeatAccounts): boolean {
    if (!pass || !(size >= 1) || this.r.party || !isTeamMatch(this.settings)) return false;
    if (Object.hasOwn(this.r.crowdParties ?? {}, pass)) return true;
    if (size > this.seatsLeft() - singles) return false;
    const now = this.io.now();
    const fillAt = this.r.auto?.fillAt ?? null;
    if (fillAt !== null && !fresh && fillAt - now < ms) return false;
    const sizes = [...Object.values(this.r.crowdParties ?? {}).map((p) => p.size), size];
    const half = Math.floor(this.settings.lobbySize / 2);
    if (!packParties(sizes, half, this.settings.lobbySize - half, () => 0.5)) return false;
    const hold = fillAt !== null && fresh ? Math.max(0, Math.min(ms, fillAt - now)) : ms;
    this.r.crowdParties = { ...(this.r.crowdParties ?? {}), [pass]: { size, ids: [], until: now + hold, ...(accounts ? { accounts } : {}) } };
    return true;
  }

  /**
   * A 50 v 50 party's pass held here with a seat still free in its group, while its hold lasts: the matchmaker sent its members here,
   * so a member on the other side of fair play's engine pool (one pooled member takes the whole party to the pool's queue) is let in
   * (H1). Once the hold ends the door is shut (N4: a pooled friend who joined the party after its Find match can't take a late
   * member's seat in a clean lobby).
   */
  crowdPassOpen(pass: unknown, userId?: string): boolean {
    const p = crowdPartyFor(this.r, pass, userId);
    return !!p && p.ids.length < p.size && p.until > this.io.now();
  }

  /** When the last hold for a 50 v 50 party's members on their way ends (0: none): the fill never comes before it. */
  private partyHoldEnd(): number {
    return Math.max(0, ...Object.values(this.r.crowdParties ?? {}).map((p) => (p.ids.length < p.size ? p.until : 0)));
  }

  /** Whether this player came in as a 50 v 50 party's member (their seat was held, not one of the anonymous ones). */
  inCrowdParty(playerId: string): boolean {
    return Object.values(this.r.crowdParties ?? {}).some((p) => p.ids.includes(playerId));
  }

  private standings(): NetStanding[] {
    const looks = new Map(this.r.humans.flatMap((h) => (h.look && Object.keys(h.look).length ? [[h.id, h.look] as const] : [])));
    // A person's account, so a tap on their name opens their profile.
    const uid = (id: string) => this.r.accounts?.[id];
    return (this.runner?.leaderboard() ?? []).map((s) => ({ ...s, ...(looks.has(s.id) ? { look: looks.get(s.id)! } : {}), ...(uid(s.id) ? { uid: uid(s.id) } : {}) }));
  }

  /** How many would go through if the stage's cut came now (ties at the line go through). */
  private cutoff(): number {
    return this.runner!.cutoff();
  }

  private aliveHumans(): Human[] {
    const alive = new Set(this.runner?.alive().map((p) => p.id) ?? []);
    return this.r.humans.filter((h) => alive.has(h.id));
  }

  /**
   * The host scores rounds; prefer a connected computer. Not a device benched for wrong scores, while there's anyone else; and a
   * resident (residents.ts) only while no real person's trusted device is connected: a real person's device hosts whenever one is here
   * (residents still judge).
   */
  private pickHost(...exclude: readonly (string | null)[]): string | null {
    const here = this.r.humans.filter((h) => h.connected && !exclude.includes(h.id) && this.canAnswer(h.id));
    const trusted = (h: Human) => !this.benched(h.id) && !this.hostOut(h.id);
    // (Trusted people first, then trusted residents, then anyone whose scores held together, then anyone: with no resident here, as
    // ever, the trusted, else anyone. A host passed over (hostOut: its scores, or a score request it didn't answer) hosts only when
    // no other device can.)
    const tiers = [here.filter((h) => trusted(h) && !h.resident), here.filter((h) => trusted(h) && h.resident), here.filter((h) => !h.resident && !this.hostOut(h.id)), here];
    const candidates = tiers.find((t) => t.length) ?? [];
    // (Computers first, then tablets fast enough (computerLike), then phones.)
    const computer = candidates.find((h) => h.device === "computer") ?? candidates.find((h) => this.computerLike(h.id));
    return (computer ?? candidates[0])?.id ?? null;
  }

  /**
   * A computer, or a tablet whose speed check reached BOSS_CHECK.tabletNps (a touchscreen says "phone" at hello; its speed report
   * says `tablet`): it hosts before a phone and may be told to load Maia to check his moves (moreLoaders). Eric, Nov 30.
   */
  private computerLike(id: string): boolean {
    const h = this.human(id);
    if (h?.device === "computer") return true;
    return !!h?.tablet && (this.r.judges?.devices[id]?.nps ?? 0) >= BOSS_CHECK.tabletNps;
  }

  /**
   * The host for the engine work now: the current one, unless it's gone, was benched for wrong scores, is a resident while a real
   * person's trusted device is connected, or can't answer what's asked now (canAnswer); else pickHost's (none: null).
   */
  private hostNow(): string | null {
    const h = this.r.hostId;
    const passedOver = !!this.human(h ?? "")?.resident && this.r.humans.some((p) => p.connected && !p.resident && !this.benched(p.id));
    if (h && this.human(h)?.connected && !this.benched(h) && !this.hostOut(h) && !passedOver && this.canAnswer(h)) return h;
    return this.pickHost();
  }

  /**
   * A host whose scores didn't hold together JUDGES.hostFaultRounds rounds (LobbyRecord.hostFaults): another device hosts while one
   * can. Or, for a round's scores only (while its request is open), one that didn't answer the last score request asked of it
   * (LobbyRecord.hostMissed): the boss's moves and the host's other work are chosen as ever, so a slow device isn't swapped there for
   * ones that may not answer at all.
   */
  private hostOut(id: string): boolean {
    if ((this.r.hostFaults?.[id]?.length ?? 0) >= this.jcfg.hostFaultRounds) return true;
    return !!this.r.scoreRequest && !!this.r.hostMissed?.includes(id);
  }

  /**
   * Another device hosts from now: everyone is told (the lobby's message), because each app works by its hostId (app net.ts isHost:
   * the host doesn't cross-check its own scores, scouts Wrangler's showdown and fetches Maia ahead). For every change of host a
   * lobby message doesn't already follow: a host passed over as a round locks or the boss's turn begins, or out of time.
   */
  private setHost(id: string | null) {
    if (id === this.r.hostId) return;
    this.r.hostId = id;
    this.tellLobby();
  }

  /**
   * Whether a device can answer what's asked of the host now: while a step of his battle is asked (requestStep), only an app that answers
   * steps (hello's `steps`; never a tab left open across a deploy, whose answer would be a move of his); anything else, any device. The
   * one rule for every choice of host or checker (pickHost, hostNow, bossCheckers) and every request sent (sendBossRequest).
   */
  private canAnswer(id: string): boolean {
    return !(this.r.phase === "boss" && this.r.bossKey && this.r.step) || !!this.human(id)?.steps;
  }

  // ---------------- Connections ----------------

  connect(
    token: string | undefined,
    name: string | undefined,
    device: "phone" | "computer" = "computer",
    practice = false,
    rating: number | null = null,
    // (What they wear: their locker's, read on the server (locker.ts wornLook), never the hello's `look`, so the type refuses a device's.
    // Undefined: unread; a new seat wears nothing, a held one keeps its look. The review of audit D, m3.)
    look: ItemLook | undefined = undefined,
    userId?: string,
    lastBoss: string | null = null,
    evalBar: boolean | null = null,
    admin = false,
    party: { pass?: unknown; seat?: unknown } = {},
    seeded = false,
    resident = false,
    // (Its app answers steps, hello's `steps`: the Durable Object passes what the app said. Unsaid, it doesn't: a step is never sent to a
    // device that might answer it with a move of his; a test of steps says it. The review's N4.)
    steps = false,
    // (A new player's first games, hello's `firstGames`: Dec 3, the first-hour review.)
    firstGames = false,
    // (The same page on a second socket, hello's `awake`: Dec 30.)
    awake = false,
    // (An admin's account, whether or not they play as a player: staff's names stay theirs.)
    staff = admin,
  ) {
    // (`activeAt` moves only for someone who gets in, below: a connect that's refused never keeps a lobby nobody starts open. The delta
    // review of #1542, Dec 19: anyone with a party's code could push its closing back.)
    const byToken = token ? this.r.humans.find((h) => h.token === token) : undefined;
    // A seat keeps the account it was taken on: its rating set the raid's boss, and its result goes to that account.
    // Back on another one (or on one when it had none), they're refused (docs/decisions/2026-10-16-server-side-rating.md).
    if (byToken && userId && userId !== this.r.accounts?.[byToken.id]) return { ok: false as const, message: OTHER_ACCOUNT };
    // One seat per account (a guest's too: its guest account): a second tab or device of an account that already sits
    // here takes over that seat, as a reconnect does, never a seat of its own (docs/decisions/2026-11-10-device-trust.md).
    const existing = byToken ?? (userId ? this.r.humans.find((h) => this.r.accounts?.[h.id] === userId) : undefined);
    // (Bots off: seats of people long gone are freed first, so the count and "full" are real. Not the arriving one's.)
    this.freeGoneSeats(existing?.id);
    if (existing) {
      this.r.activeAt = this.io.now();
      // (A page back from a phone's sleep whose seat never dropped: nothing changes here, its Maia is still loaded, and nobody's work is
      // asked for again. `resendTo` tells it where the match stands. A seat that did drop comes back as ever.)
      if (awake && byToken && existing.connected) return { ok: true as const, playerId: existing.id };
      // (A board player of the Hidden Boss's phase 2 back: logged with how long their connection was closed, so a stall on their screen
      // can be told from a slow move of his (Dec 7, Eric's 20 s). Not when the socket closing went unseen: then the gap is unknown.)
      if (this.r.phase === "phase2" && recluseLobby.onBoard(this.r, existing.id)) console.log(`lobby ${this.r.code}: ${existing.id} is back in phase 2${existing.goneAt !== undefined ? ` after ${this.io.now() - existing.goneAt} ms away` : ", with no close seen"}`);
      existing.connected = true;
      delete existing.goneAt;
      if (admin) existing.admin = true;
      else delete existing.admin;
      if (look !== undefined) existing.look = cleanLook(look);
      if (bossDef(lastBoss)) existing.lastBoss = lastBoss;
      if (evalBar !== null) existing.evalBar = evalBar;
      // (Its app may have changed with a reload; its Maia went with the page: an app that still has it says so again.)
      if (seeded) existing.seeded = true;
      else delete existing.seeded;
      if (steps) existing.steps = true;
      else delete existing.steps;
      if (firstGames) existing.firstGames = true;
      else delete existing.firstGames;
      if (resident) existing.resident = true;
      else delete existing.resident;
      delete existing.maiaReady;
      // (No host here, or one that can't answer what's asked now (its seat taken over by a tab left open across a deploy, mid-step):
      // chosen now, as hostNow chooses (this device, as a rule; never an old tab while a step is asked: the review's S2; the delta's d1);
      // nobody can: as it was.)
      if (!this.r.hostId || !this.human(this.r.hostId)?.connected || !this.canAnswer(this.r.hostId)) this.r.hostId = this.hostNow() ?? this.r.hostId;
      // (A private lobby's maker back before the match: theirs again, Start and the device that will score, as if they'd never dropped:
      // nothing is being scored yet. Dec 30: a reload gave Start to a friend for good.)
      else if (this.r.phase === "lobby" && this.r.maker === existing.id) this.r.hostId = existing.id;
      // (A real person back while a resident hosts: the host is chosen again now, so the work in flight goes to the person's device
      // below, and the resident's late answer isn't heard: scores and bossMove come from the host alone. The review's m1.)
      else if (!existing.resident && this.human(this.r.hostId)?.resident) {
        this.r.hostId = this.hostNow();
        // (The phase's timer from now, for the device that hosts now: the old one would hand the work back to the resident when it
        // fires, a person back late in the window losing hosting again. The delta review's d-m2.)
        if (this.r.hostId === existing.id) {
          // (A round's scores: resendHostWork gives it its window.)
          if (this.r.phase === "boss" && this.r.bossKey && !this.r.bossCheck && this.r.recluse1?.key !== this.r.bossKey && this.r.timer?.kind === "bossTimeout") {
            this.setTimer("bossTimeout", this.io.now() + bossTimeoutMs(this.bossAsks()) + hoopsMs(this.runner));
          }
        }
      }
      this.send(existing.id, { t: "welcome", playerId: existing.id, token: existing.token, code: this.r.code }, false);
      this.tellLobby(existing.id);
      this.resendPhase(existing.id);
      this.resendExtraTime(existing.id);
      this.resendHostWork();
      this.resendJudgeWork(existing.id);
      // (Told to load Maia to check the boss's moves: told again, in case the reload lost it; not once his moves are over.)
      if (this.r.bossBrain && this.r.bossIntroDone && !this.bossMovesOver() && this.r.bossLoaders?.includes(existing.id) && existing.id !== this.r.hostId) this.io.send(existing.id, { t: "bossBrain", brain: this.r.bossBrain, check: true });
      // Matchmade, and its time came while nobody was here (nothing started it): start now (bots fill the rest unless Bots off).
      if ((!this.r.timer || this.r.party) && this.dueToStart()) this.startMatch();
      return { ok: true as const, playerId: existing.id };
    }
    // Someone who left this match (resigned, or gone too long): they're told so, and how (their app goes home).
    const gone = token ? this.r.left?.find((l) => l.token === token) : undefined;
    if (gone) return { ok: false as const, message: LEFT_MATCH, ended: true as const, left: this.netLeft(gone) };
    // Bots off: someone whose seat was freed while they were gone, back while it still waits: a new seat, same token.
    const reseat = !!token && !!this.r.freed?.includes(token) && this.joinable();
    if (reseat) this.r.freed = this.r.freed!.filter((t) => t !== token);
    // A seat this lobby never gave out: from an older lobby that had this code (it has closed since), so that match is over.
    else if (token) return { ok: false as const, message: MATCH_ENDED, ended: true as const };
    if (this.r.phase === "results") return { ok: false as const, message: MATCH_ENDED, ended: true as const };
    if (this.r.phase !== "lobby" || this.r.auto?.filledAt) return { ok: false as const, message: MATCH_STARTED };
    if (this.r.humans.length >= this.settings.lobbySize) return { ok: false as const, message: SERVER_LINES.lobbyFull };
    // A party's battle: only its members, each by their own pass into their own seat, from their own account.
    const pl = this.r.party;
    const admit = pl && typeof party.pass === "string" && Object.hasOwn(pl.admits, party.pass) ? pl.admits[party.pass]! : null;
    const seat = admit?.seat ?? -1;
    if (pl && (!admit || admit.revoked || Object.values(pl.seats).includes(seat) || (admit.userId !== undefined && admit.userId !== userId))) return { ok: false as const, message: PARTY_ONLY };
    this.r.activeAt = this.io.now();
    // (A name the filter refuses becomes "Player N", like an empty one: text-filter.ts.)
    // ("HunChess" in a name is staff's only, Nov 27: a non-admin's seat gets "Player N" for it.)
    const clean = seatName(name, `Player ${this.r.humans.length + 1}`, admin || staff);
    const id = `p${++this.r.counter}`;
    const newToken = reseat ? token! : Array.from({ length: 24 }, () => Math.floor(this.rng() * 16).toString(16)).join("");
    this.r.humans.push({
      id,
      name: clean,
      token: newToken,
      connected: true,
      device,
      // (A refereed match pays a prize: never a practice seat's unlimited hints.)
      practice: practice && !pl?.referee,
      rating: typeof rating === "number" && Number.isFinite(rating) ? Math.max(400, Math.min(3400, rating)) : null,
      look: cleanLook(look),
      joinedAt: this.io.now(),
      ...(bossDef(lastBoss) ? { lastBoss } : {}),
      ...(evalBar !== null ? { evalBar } : {}),
      ...(admin ? { admin: true } : {}),
      ...(seeded ? { seeded: true as const } : {}),
      ...(resident ? { resident: true as const } : {}),
      ...(steps ? { steps: true as const } : {}),
      ...(firstGames ? { firstGames: true as const } : {}),
    });
    if (userId) this.r.accounts = { ...(this.r.accounts ?? {}), [id]: userId };
    if (pl && admit) {
      pl.seats[id] = seat;
      pl.members = { ...(pl.members ?? {}), [id]: admit.member };
    }
    // A 50 v 50 party's member: in its group (they'll play on one team), while it has room for them.
    const crowd = !pl ? crowdPartyFor(this.r, party.pass, userId) : undefined;
    if (crowd && crowd.ids.length < crowd.size) crowd.ids.push(id);
    if (!this.r.hostId) {
      this.r.hostId = id;
      if (!this.r.auto && !pl) this.r.maker = id;
    }
    delete this.r.emptiedAt;
    this.send(id, { t: "welcome", playerId: id, token: newToken, code: this.r.code }, false);
    this.tellLobby(id);
    // Matchmade and full (or, Bots off, ready): start now. A party's battle: once every member is here.
    if (this.r.auto && (this.r.humans.length >= this.settings.lobbySize || (this.r.auto.botsOff && this.botsOffReady()))) this.startMatch();
    else if (pl && this.dueToStart()) this.startMatch();
    return { ok: true as const, playerId: id };
  }

  /**
   * The current phase again to someone back. A round still on says what they missed (`back`: their own pick and who has moved), then that
   * it's locked if it is, and the picks they may see (Dec 21: a reload forgot your pick, and the board took taps that did nothing).
   */
  private resendPhase(id: string) {
    const last = this.r.last[id];
    if (!last) return;
    this.resendLast(id, last);
    // (Out, no board of their own: the boards to watch, as they first came after it. Without them a page loaded again said "Connecting…"
    // until the next message, up to a whole move: Dec 31.)
    if ((last.t === "round" || last.t === "reveal") && !last.board) this.sendSpectate(id);
  }

  private resendLast(id: string, last: Outgoing) {
    const round = this.r.round;
    if (last.t !== "round" || !round || round.key !== last.key || (this.r.phase !== "play" && this.r.phase !== "scoring")) return this.send(id, last, false);
    const back: RoundBack = {
      moved: this.r.humans.filter((h) => this.doneThisRound(h.id)).map((h) => h.id),
      ...(this.doneThisRound(id) ? { pick: round.picks[id]?.move ?? null } : {}),
      ...(this.called(id) ? { king: true as const } : {}),
    };
    this.send(id, { ...last, back }, false);
    // (What came during the turn, after it: his strike, which moved the clock, and your Crystal Ball. Never in the turn's place, which left
    // a reloaded page with no board: the crash hunt, Dec 23.)
    if (round.strike) this.send(id, this.strikeMessage(round, id), false);
    if (helpedOn(this.runner?.state.towerItems, id, this.runner?.boss?.crowdMoves ?? -1)) this.send(id, { t: "crystal", key: round.key }, false);
    if (this.r.phase === "scoring") this.send(id, { t: "locked", key: round.key }, false);
    this.sendTally(id);
  }

  /** A player's own judged moves so far (a device keeps them from the reveals: back in the match, or after a turn with none). */
  private sendMoves(playerId: string) {
    const mine = loggedMoves(this.r.moves, playerId);
    if (mine.length) this.send(playerId, { t: "myMoves", moves: mine, upTo: this.r.moves!.upTo }, false);
  }

  /** Lost on time with nobody's move in: the turn is in everyone's own moves, for the result's review only (nothing counts or scores it). */
  private missedAsLost() {
    const { stage, round } = this.runner!.state;
    const log = (this.r.moves ??= { boards: [], by: {}, upTo: this.r.round!.key });
    for (const [boardId, ids] of this.runner!.groups) {
      const people = ids.filter((id) => !!this.human(id) && !this.human(id)!.resident);
      if (noteMissed(log, stage, round, this.runner!.boards.get(boardId)!.fen, people, this.settings.missedMoveScore)) this.r.movesV = (this.r.movesV ?? 0) + 1;
    }
    log.upTo = this.r.round!.key;
    for (const h of this.r.humans) this.sendMoves(h.id);
  }

  /** Sends a (re)connected player everything they need: welcome, lobby, their moves so far, the current phase, any host work. */
  resendTo(playerId: string) {
    const h = this.human(playerId);
    if (!h) return;
    this.io.send(playerId, { t: "welcome", playerId, token: h.token, code: this.r.code });
    this.io.send(playerId, { ...this.lobbyMessage("all"), ...(this.countsForRanks().has(playerId) ? { ranked: true } : {}), ...(this.r.voted ? { voted: this.r.voted } : {}) } as Outgoing);
    this.sendMoves(playerId);
    this.resendPhase(playerId);
    this.resendExtraTime(playerId);
    if (playerId === this.r.hostId) this.resendHostWork();
    else this.resendCheck(playerId);
    // (The Hidden Boss's phase 2: a host back from a reload is asked again what it was asked: bosses/recluse.ts resend.)
    recluseLobby.resend(this.phase2Lobby, playerId);
    this.resendJudgeWork(playerId);
    this.sendChatLog(playerId);
  }

  /**
   * Someone back who checks the boss's moves (not the host): the check they haven't answered, and the order to load Maia for it (not once his
   * moves are over). `connect` says it too, but only to the sockets known before this one.
   */
  private resendCheck(id: string) {
    const c = this.r.phase === "boss" && this.r.bossKey ? this.r.bossCheck : null;
    if (c && !c.server && !c.reask && c.asked.includes(id) && !c.answers[id]) this.sendBossRequest(id, true);
    if (this.r.bossBrain && this.r.bossIntroDone && !this.bossMovesOver() && this.r.bossLoaders?.includes(id)) this.io.send(id, { t: "bossBrain", brain: this.r.bossBrain, check: true });
  }

  disconnect(playerId: string) {
    const h = this.human(playerId);
    if (!h) return;
    h.connected = false;
    h.goneAt = this.io.now();
    this.r.activeAt = this.io.now();
    if (this.r.hostId === playerId) {
      this.r.hostId = this.pickHost(playerId) ?? playerId;
      this.resendHostWork();
    }
    // (The Hidden Boss's phase 2: a move asked of this device goes to the host now: bosses/recluse.ts resend. A board player's
    // connection closing is logged, as its coming back is: connect.)
    if (this.r.phase === "phase2" && recluseLobby.onBoard(this.r, playerId)) console.log(`lobby ${this.r.code}: ${playerId}'s connection closed in phase 2`);
    recluseLobby.resend(this.phase2Lobby);
    this.judgeGone(playerId);
    this.tellLobby();
    // (A person away doesn't hold the round up: if everyone here has moved, it locks now.)
    if (this.r.phase === "play" && this.r.round && this.roundDone()) this.lock();
    // (Nor Boingo's tower: if everyone here has sent their run, its verdict comes now, not at its longest. The review of #1413, M1.)
    if (this.r.phase === "boss" && this.r.stack) boingoLobby.stackStep(this.bossLobby, true);
  }

  /** Leaving before the match starts (Cancel in the queue, Leave in a lobby): the seat is free again. */
  leave(playerId: string) {
    if (this.r.phase !== "lobby" || this.r.auto?.filledAt || !this.human(playerId)) return;
    this.r.activeAt = this.io.now();
    this.r.humans = this.r.humans.filter((h) => h.id !== playerId);
    delete this.r.last[playerId];
    this.chatGone(playerId);
    if (this.r.accounts?.[playerId]) {
      const { [playerId]: _gone, ...rest } = this.r.accounts;
      this.r.accounts = rest;
    }
    // (Their 50 v 50 record as read: read again if they come back, to a new seat.)
    if (this.r.modes?.[playerId]) delete this.r.modes[playerId];
    if (this.r.hostId === playerId) this.r.hostId = this.pickHost(playerId);
    // A 50 v 50 party's member who leaves before the fill is out of its group: a friend left alone plays as a single (ranked,
    // no party line), and the seat in the group is open again for a return with the pass (held while its hold lasts).
    for (const p of Object.values(this.r.crowdParties ?? {})) p.ids = p.ids.filter((id) => id !== playerId);
    // A private lobby's last person has gone: it closes now (lobbyClosing), and its code stops working. (Not a party's
    // battle: the others may still be on their way; it starts with whoever comes, or closes when nothing happens.)
    if (!this.r.auto && !this.r.party && !this.r.humans.length) this.r.emptiedAt = this.io.now();
    this.tellLobby();
  }

  // ---------------- Leaving the match (LEAVING in settings.ts) ----------------

  /** A match is on (its seats filled, not over): someone who goes now leaves the match, not a lobby. */
  private inMatch(): boolean {
    return !!this.runner && this.r.phase !== "results" && (this.r.phase !== "lobby" || !!this.r.auto?.filledAt);
  }

  /** Move 1 has come (a round has been dealt, or the boss has moved): from here, leaving is resigning. */
  private begun(): boolean {
    if (!this.runner || this.r.phase === "lobby") return false;
    if (this.r.round) return true;
    const b = this.runner.state.boss;
    const board = this.runner.boards.get(this.runner.state.boards[0]!);
    return !!b && !!board && board.history.length > (b.startPly ?? 0);
  }

  /** Still here: connected, or gone less than LEAVING.awayMs (a reload, a quick look at another app). */
  private present(h: Human, now = this.io.now()): boolean {
    return h.connected || h.goneAt === undefined || now - h.goneAt < LEAVING.awayMs;
  }

  /**
   * When the next person gone from the match runs out of LEAVING.awayMs (null: nobody to wait for). Someone still in
   * the match whose time is up is due now (they leave it at the next alarm); someone already out only matters while
   * their time is still to come (then the lobby checks whether anyone is left).
   */
  private awayAt(): number | null {
    if (!this.inMatch()) return null;
    const now = this.io.now();
    const at = this.r.humans.flatMap((h) => {
      if (h.connected || h.goneAt === undefined) return [];
      const t = h.goneAt + LEAVING.awayMs;
      const inPlay = this.runner!.state.players.find((p) => p.id === h.id)?.alive !== false || recluseLobby.onBoard(this.r, h.id);
      return t > now || inPlay ? [t] : [];
    });
    return at.length ? Math.min(...at) : null;
  }

  /** Bots take empty seats here: Default and private Crowd lobbies (not Bots off, not a private raid: people only). */
  private botsFill(): boolean {
    return !(this.r.auto?.botsOff || (this.settings.raid && !this.r.auto));
  }

  /**
   * Whether a bot takes the seat someone leaves: where bots fill seats; and, even with none, a seat in a final (a game
   * needs both sides) or the last one on its side (a team, or the crowd against a boss: never a side with nobody).
   */
  private botTakes(id: string): boolean {
    const runner = this.runner!;
    if (this.botsFill() || runner.final?.order.includes(id)) return true;
    const p = runner.player(id);
    const teams = isTeamMatch(this.settings) && !runner.boss;
    return !runner.alive().some((q) => q.id !== id && (!teams || q.colour === p.colour));
  }

  /**
   * A bot takes this seat from now on (a new id, and a bot's name nobody in the match has). A person whose 50 v 50 record the lobby read
   * (a ranked 50 v 50: LobbyRecord.modes) leaves a bot at their level (Eric, Nov 9: core leaverBotSkill), not LEAVING.botSkill.
   */
  private giveSeat(id: string) {
    const seat = this.r.modes?.[id];
    const bot = { ...this.freshBot(), ...(seat ? { skill: leaverBotSkill(seat.rating) } : {}) };
    this.runner!.handOver(id, bot);
    this.r.bots.push(bot);
  }

  /** A new bot: a new id, and a bot's name nobody in the match has. */
  private freshBot(): { id: string; name: string; skill: number } {
    const runner = this.runner!;
    const taken = new Set([...runner.state.players.map((p) => p.name), ...this.r.bots.map((b) => b.name), ...Object.values(this.r.recluse2?.names ?? {})]);
    const n = BOT_NAMES.length;
    let name = "";
    for (let i = 0; i < n * 4 && !name; i++) {
      const base = BOT_NAMES[(this.r.counter * 7 + i) % n]!;
      const lap = Math.floor(i / n);
      const candidate = lap ? `${base} ${lap + 1}` : base;
      if (!taken.has(candidate)) name = candidate;
    }
    return { id: `rb${++this.r.counter}`, name: name || `Bot ${this.r.counter}`, skill: LEAVING.botSkill };
  }

  /** A person's result as they leave mid-match: out in `placement`, a loss (their team, or the crowd against a boss). */
  private resultOf(h: Human, p: PlayerState, placement: number): HumanResult {
    const runner = this.runner!;
    const row = this.standings().find((s) => s.id === h.id);
    const stages = this.settings.knockoutsPerStage.length;
    const boss = runner.boss;
    const feats = matchFeats({ id: p.id, outInStage: runner.state.stage }, stages, boss, !!this.settings.raid);
    const f = this.r.feats?.[h.id];
    const team = row?.team ?? null;
    return {
      playerId: h.id,
      placement,
      players: runner.state.players.length,
      team,
      teamWon: team || boss ? false : null,
      avgScore: row?.avg ?? null,
      rating: row?.rating ?? null,
      brilliant: f?.brilliant ?? 0,
      bestMove: f?.best?.san ?? null,
      ranked: this.rankedFor(h),
      evalBar: h.evalBar ?? null,
      ...feats,
      // (A Boss Battle party plays at its own difficulty: never an online tier win; partyFeats.)
      ...(this.r.party ? { bossElo: null } : {}),
      // (In a boss battle they didn't see it through.)
      ...(feats.strikes !== null ? { survived: false } : {}),
      ...this.formsBeaten(false),
    };
  }

  private netLeft(l: LeftHuman): NetLeft {
    return { how: l.how, result: l.result ? { placement: l.result.placement, players: l.result.players, ranked: l.result.ranked, ...(!l.result.ranked && this.partied(l.id) ? { partied: true as const } : {}) } : null };
  }

  /**
   * Someone leaves the match for good: they resigned, or (`away`) they've been gone longer than LEAVING.awayMs. Before
   * move 1 it's just Leave (nothing recorded); mid-match it's a loss, out in the last place still open; already out,
   * they go with their result as it stands (recorded with everyone's at the end). A bot takes the seat (botTakes), or
   * it goes out (before move 1: it's gone). They're told how ("resigned") and let go; the match goes on without them,
   * and wraps up at once if nobody is left.
   */
  resign(playerId: string, why: "resigned" | "away" = "resigned") {
    const h = this.human(playerId);
    if (!h) return;
    if (!this.inMatch()) {
      // Still waiting (the queue, a private lobby): the seat is simply free again. (The results: nothing to leave.)
      if (this.r.phase !== "lobby") return;
      this.leave(playerId);
      this.io.send(playerId, { t: "resigned", how: "early", result: null });
      this.io.close?.(playerId);
      return;
    }
    this.leaveMatch(h, why);
    if (this.wrapUpIfEmpty()) return;
    this.nobodyToWaitFor();
  }

  /**
   * A party's leader in its battle: the person in the leader's seat, or, gone, the next seat's. (A leader who has only
   * dropped stays the leader; the members who have picked can then kick: partyKickable.)
   */
  partyLeader(): string | null {
    const pl = this.r.party;
    if (!pl) return null;
    const people = Object.entries(pl.seats).filter(([id]) => this.human(id)).sort((a, b) => a[1] - b[1]);
    return (people.find(([, seat]) => seat === pl.leaderSeat) ?? people[0])?.[0] ?? null;
  }

  /**
   * Whether `by` may kick `target` from a party's battle now (Eric, Oct 30: "an option to kick if they don't move for 1
   * min… If it's deliberate you simply don't kick them"): `target` is in the turn and hasn't picked, BOSS_PARTY.afkKickSec
   * have passed since the turn's first pick, and `by` is the leader, or has picked while the leader hasn't (the director's
   * call: the leader may be the one who's away).
   */
  partyKickable(by: string, target: string): boolean {
    const pl = this.r.party;
    const round = this.r.round;
    if (!pl || this.r.phase !== "play" || !round || round.firstPickAt === undefined || by === target) return false;
    if (this.io.now() < round.firstPickAt + BOSS_PARTY.afkKickSec * 1000) return false;
    if (!this.roundHumans().some((h) => h.id === target) || this.doneThisRound(target) || !this.human(by)) return false;
    const leader = this.partyLeader();
    return by === leader || (!!leader && leader !== target && !this.doneThisRound(leader) && this.doneThisRound(by)) || (leader === target && this.doneThisRound(by));
  }

  /** A party's AFK kick (partyKickable): they leave the battle, told so; the turn then resolves on the picks it has. */
  private partyKick(by: string, target: unknown) {
    if (typeof target !== "string" || !this.partyKickable(by, target)) return;
    console.log(`lobby ${this.r.code}: ${by} kicked ${target} (party, no pick)`);
    const pl = this.r.party!;
    const member = pl.members?.[target];
    if (member) pl.kickedMembers = [...(pl.kickedMembers ?? []), member];
    this.leaveMatch(this.human(target)!, "kicked");
    if (this.wrapUpIfEmpty()) return;
    this.nobodyToWaitFor();
  }

  /**
   * A Battle Tower party's floor (party.tower): how it ended for each member's copy, once each (Nov 20). Someone who left (resigned,
   * gone too long, kicked, or before move 1) as they left, with the party's moves by then (their leave: free before the 2nd, else a
   * loss: tower.ts partyFloorWrite); everyone still in it, the party's result as the match ends; and anyone admitted who never came, a
   * free leave. Called after every event (so a leave is told with the moves as it happened).
   */
  takeTowerEnds(): PartyFloorEnd[] {
    const t = this.r.party?.tower;
    if (!t) return [];
    const told = new Set(t.told ?? []);
    const out: PartyFloorEnd[] = [];
    const add = (uid: string | undefined, end: (uid: string) => PartyFloorEnd) => {
      if (!uid || told.has(uid)) return;
      told.add(uid);
      out.push(end(uid));
    };
    const moves = this.runner?.boss?.crowdMoves ?? 0;
    for (const l of this.r.left ?? []) add(this.r.accounts?.[l.id], (uid) => ({ uid, outcome: "left", moves }));
    if (this.r.phase === "results") {
      const result = this.runner?.boss?.result;
      const outcome = result === "crowd" ? "won" : result === "draw" ? "drawn" : "lost";
      // (A win pays each member's own best moves with its tickets: v2, Dec 7, phase C.)
      const best = (id: string) => (outcome === "won" && this.runner?.state.bestMoves?.[id] ? { best: this.runner.state.bestMoves[id] } : {});
      // (Boingo's towers on the floor (Dec 14): each one's height, the room's own count (the crowd's median), the same for every member.)
      const heights = (this.runner?.sideBosses() ?? []).flatMap((b) => (b.powers?.stacks ?? []).map((x) => x.height));
      const stack = heights.length ? { stack: heights } : {};
      for (const h of this.r.humans) add(this.r.accounts?.[h.id], (uid) => ({ uid, outcome, ...best(h.id), ...stack }));
      for (const a of Object.values(this.r.party!.admits)) add(a.userId, (uid) => ({ uid, outcome: "left", moves: 0 }));
    }
    if (out.length) t.told = [...told];
    return out;
  }

  /**
   * A Battle Tower party's floor (the review of #1283): the carried items of members no longer in the room (they left, were kicked, or
   * never came before the battle began) that haven't landed are dropped (MatchRunner.dropTowerItems), so they never land and are never
   * used: each stays in its holder's `tower_items`. Called as the battle begins and as anyone leaves it. A step asked of the host about an
   * item no longer due (dropped, the next item's asked now) is ended and the battle goes on (nextRound: the item due now asked afresh,
   * under a new key, or the crowd's turn), so the host's late answer about the dropped item is ignored, never landed as the next item's
   * no-engine fallback (the delta review of #1283, finding 4).
   */
  private dropGoneItems() {
    if (!this.r.party || !this.runner) return;
    const here = new Set(this.r.humans.flatMap((h) => this.r.accounts?.[h.id] ?? []));
    if (!this.runner.dropTowerItems(here)) return;
    const asked = this.r.step;
    if (this.r.phase !== "boss" || !this.r.bossKey || asked?.kind !== ITEM_STEP || JSON.stringify(this.runner.stepAsk()) === JSON.stringify(asked.ask)) return;
    this.r.bossKey = undefined;
    this.r.bossCheck = undefined;
    this.r.step = undefined;
    this.setTimer("nextRound", this.io.now());
  }

  /**
   * A Battle Tower party's floor: each member's carried item that has landed since last asked (Dec 5, the seal's shop, step 2; chess
   * tower-items.ts), once each, for its Durable Object to use it from their `tower_items` (tower-shop.ts useTowerItem): as it lands,
   * whatever the floor's end ("a floor lost or left after the item landed still uses it"). `uid`: its holder's account.
   */
  takeItemUses(): { uid: string; item: string }[] {
    const t = this.r.party?.tower;
    const plays = this.runner?.state.towerItems;
    if (!t || !plays?.length) return [];
    const used = new Set(t.used ?? []);
    const out: { uid: string; item: string }[] = [];
    plays.forEach((p, i) => {
      // (A piece item as it lands; the Dice Block as it's rolled; an item used from the God King's menu or as the floor began (v2).)
      if (!(p.landed || p.roll || p.used) || used.has(i)) return;
      used.add(i);
      out.push({ uid: p.holder, item: p.item });
    });
    if (out.length) t.used = [...used];
    return out;
  }

  /** A party's battle is over: once, for its Durable Object to tell the party (its passes then go). */
  takePartyOver(): { party: string; start: number } | null {
    const pl = this.r.party;
    if (!pl || pl.room || pl.referee || pl.overTold || this.r.phase !== "results") return null;
    pl.overTold = true;
    return { party: pl.partyCode, start: pl.startId };
  }

  /** A party's AFK kicks since last asked (by seat), for its Durable Object to tell the party. */
  takePartyKicks(): { party: string; members: string[] } | null {
    const pl = this.r.party;
    if (!pl?.kickedMembers?.length) return null;
    // (The Hidden Boss's room's fight: no party to tell. A kicked member is out of the fight, as ever.)
    if (pl.room || pl.referee) {
      delete pl.kickedMembers;
      return null;
    }
    const members = pl.kickedMembers;
    delete pl.kickedMembers;
    return { party: pl.partyCode, members };
  }

  /**
   * The party kicked `member` at its stage after START: their pass no longer gets in, and if they're in the battle
   * already, they're out of it as from the AFK kick (home, told so).
   */
  revokePartyMember(member: string, party?: { code: string; start: number }) {
    const pl = this.r.party;
    // (Another party's or another START's battle under a reused code, or one that's over: nothing to revoke here.)
    if (!pl || (party && (party.code !== pl.partyCode || party.start !== pl.startId)) || this.r.phase === "results") return;
    // (Revoked, never deleted: a tower floor's end for a member who never came reads their admit; takeTowerEnds.)
    for (const a of Object.values(pl.admits)) if (a.member === member) a.revoked = true;
    if (this.r.phase === "lobby") pl.size = Math.max(1, Object.values(pl.admits).filter((a) => !a.revoked).length);
    const id = Object.entries(pl.members ?? {}).find(([, m]) => m === member)?.[0];
    const h = id ? this.human(id) : undefined;
    if (!h) return;
    console.log(`lobby ${this.r.code}: ${id} revoked (kicked from the party)`);
    if (!this.inMatch()) {
      this.leave(h.id);
      delete pl.seats[h.id];
      this.io.send(h.id, { t: "resigned", how: "kicked", result: null });
      this.io.close?.(h.id);
      if (this.dueToStart()) this.startMatch();
      return;
    }
    this.leaveMatch(h, "kicked");
    if (this.wrapUpIfEmpty()) return;
    this.nobodyToWaitFor();
  }

  /** The work of leaving (see resign), without wrapping the match up. */
  private leaveMatch(h: Human, why: "resigned" | "away" | "kicked" | "afk") {
    const runner = this.runner!;
    const id = h.id;
    const now = this.io.now();
    const p = runner.state.players.find((x) => x.id === id);
    this.r.activeAt = now;
    let how: LeftHow;
    let result: HumanResult | null = null;
    if (!p || !this.begun()) {
      how = "early";
      if (p) {
        if (this.botTakes(id)) this.giveSeat(id);
        else runner.withdraw(id);
      }
      // (Their pre-game vote goes with them; the seat's new bot joins the winner, as anyone who didn't vote does.)
      const v = this.r.vote;
      if (v?.votes[id] && v.result === null) {
        delete v.votes[id];
        this.r.humans = this.r.humans.filter((x) => x.id !== id);
        this.broadcast(this.voteMessage());
      }
    } else if (recluseLobby.onBoard(this.r, id)) {
      // (The Hidden Boss's phase 2: everyone's battle is over on the runner, but their board plays on. A loss for them; a bot plays it.)
      how = why;
      result = this.resultOf(h, p, p.placement ?? runner.state.players.length);
      const bot = this.freshBot();
      this.r.bots.push(bot);
      recluseLobby.handOver(this.phase2Lobby, id, bot);
      // (His measuring stick: the board keeps its person's seat and hearts in the fight's row. The review of #1414, M1.)
      if (this.r.recluseFight) (this.r.recluseFight.handed ??= {})[bot.id] = id;
    } else if (p.alive) {
      how = why;
      const placement = runner.alive().length;
      result = this.resultOf(h, p, placement);
      if (this.botTakes(id)) this.giveSeat(id);
      else this.r.placements[id] = runner.retire(id);
    } else how = "out";
    this.r.humans = this.r.humans.filter((x) => x.id !== id);
    // (A Battle Tower party's floor: their item, if it hasn't landed, is dropped now and stays theirs: never used for a floor they left.)
    this.dropGoneItems();
    delete this.r.last[id];
    this.r.left = [
      ...(this.r.left ?? []),
      { id, name: h.name, token: h.token, how, at: now, result, ...(how === "out" ? { deferred: true as const } : {}), ...(h.practice ? { practice: true } : {}), ...(h.evalBar !== undefined ? { evalBar: h.evalBar } : {}) },
    ];
    this.chatGone(id);
    // Hollow's Lights out: they're no longer in the test (a round may now be over sooner).
    const l = this.r.lights;
    if (l) {
      delete l.taps[id];
      delete l.tapAt?.[id];
    }
    if (this.r.hostId === id) {
      this.r.hostId = this.pickHost(id);
      this.resendHostWork();
    }
    recluseLobby.resend(this.phase2Lobby);
    this.judgeGone(id);
    console.log(`lobby ${this.r.code}: ${id} left the match (${how}${result ? `, ${result.placement} of ${result.players}` : ""})`);
    // Them: how they left and what was recorded, then their sockets close. (Gone already, they hear it if they come back.)
    this.io.send(id, { t: "resigned", ...this.netLeft(this.r.left.at(-1)!) });
    this.io.close?.(id);
    // Everyone else: the seat's new name (a bot), or the player gone.
    this.tellLobby();
  }

  /** Someone left mid-round: if everyone the round still waits for has moved, it locks now; Lights out may end sooner. */
  private nobodyToWaitFor() {
    if (this.r.phase === "play" && this.r.round && this.roundDone()) return this.lock();
    if (this.r.phase === "boss" && this.r.lights) hollowLobby.lightsStep(this.bossLobby);
    this.voteDone();
    // (Boingo's tower: the one who left was the last it waited for.)
    if (this.r.phase === "boss" && this.r.stack) boingoLobby.stackStep(this.bossLobby, true);
  }

  /**
   * Everyone this round waits for has moved: the people here (someone away doesn't hold the others up). With nobody
   * here, everyone in the round (so a reload doesn't cost the move).
   */
  private roundDone(): boolean {
    const playing = this.roundHumans();
    const here = playing.filter((h) => h.connected);
    return (here.length ? here : playing).every((h) => this.doneThisRound(h.id) || this.pastExtraTime(h.id));
  }

  /**
   * Crowd 50 v 50's Extra time: this player's own time and every extra 30 s of theirs are over, so they can't pick any more and the
   * turn doesn't wait for them (the review of #1186, M1: the last pick on Extra time, or that player leaving, locks at once). An
   * extra that's due but not started yet (a late alarm) still counts as time left. Only with Extra time on.
   */
  private pastExtraTime(playerId: string): boolean {
    const round = this.r.round;
    const own = round?.deadlines[playerId];
    if (!this.settings.crowdExtraTime || !this.runner || own === undefined) return false;
    return this.io.now() > own + this.settings.lateGraceMs && this.runner.extraTimesLeft(playerId) - (round!.extra?.[playerId] ?? 0) <= 0;
  }

  /** People gone from the match longer than LEAVING.awayMs have left it, as if they'd resigned (those already out just wait). */
  private sweepAway() {
    if (!this.inMatch()) return;
    const now = this.io.now();
    for (const h of [...this.r.humans]) {
      if (this.present(h, now)) continue;
      const p = this.runner!.state.players.find((x) => x.id === h.id);
      // (The Hidden Boss's phase 2: everyone's out on the runner, but a board is still theirs.)
      if (!p || p.alive || recluseLobby.onBoard(this.r, h.id)) this.leaveMatch(h, "away");
    }
  }

  /**
   * Nobody is left in the match (everyone resigned, or has been gone longer than LEAVING.awayMs): it ends now rather
   * than playing on for no one, and the lobby closes at once (its code free). Everyone's result is recorded first: as
   * they left it, or as they were placed when they went out.
   */
  private wrapUpIfEmpty(): boolean {
    if (!this.inMatch()) return false;
    const now = this.io.now();
    if (this.r.humans.some((h) => this.present(h, now))) return false;
    // (Anyone still in the match has been gone too long: they leave it first.)
    for (const h of [...this.r.humans]) if (this.runner!.player(h.id)?.alive || recluseLobby.onBoard(this.r, h.id)) this.leaveMatch(h, "away");
    const runner = this.runner!;
    this.owedAtEnd();
    this.phase2Result();
    for (const p of runner.state.players) if (p.placement !== null) this.r.placements[p.id] = p.placement;
    this.r.phase = "results";
    this.r.timer = null;
    this.r.endedAt = now;
    this.r.keepMs = 0;
    this.r.wrapped = true;
    console.log(`lobby ${this.r.code}: everyone has left the match: it ends now`);
    return true;
  }

  /** Results of people who left mid-match (a loss), not yet on their profiles: the Durable Object writes them now. */
  takeLeftResults(): (HumanResult & { abandoned?: true })[] {
    const out: (HumanResult & { abandoned?: true })[] = [];
    for (const l of this.r.left ?? []) {
      if (l.saved || !l.result) continue;
      l.saved = true;
      // (Gone too long, idle or removed mid-match: an abandoned match, which the Welcome Crate doesn't count; a resignation is a
      // result, a loss, and does. Nov 6, server/welcome.ts.)
      out.push(l.how === "away" || l.how === "afk" || l.how === "kicked" ? { ...l.result, abandoned: true } : l.result);
    }
    return out;
  }

  /** If the host owes the server work (scores, a bot's duel move), (re)send it to the current host. */
  private resendHostWork() {
    const host = this.r.hostId;
    if (!host || !this.human(host)?.connected) return;
    // (A refereed match's turn out to the engine server: nothing asked of a device.)
    if (this.r.phase === "scoring" && this.r.scoreRequest && !this.r.judges?.tasks && !this.r.refScore?.lockedAt) {
      // (A device that takes over the scoring gets its full time, JUDGES.hostAsks devices a round at most, so a round's length doesn't grow
      // with the people in it: LobbyRecord.scoreAsked. After that, the time left.)
      const took = this.r.scoreAsked?.took ?? [];
      if (this.r.scoreAsked?.host !== host && !took.includes(host) && took.length < this.jcfg.hostAsks && this.r.timer?.kind === "scoreTimeout") {
        this.setTimer("scoreTimeout", this.io.now() + SCORE_TIMEOUT_MS);
        this.askHost(host, true);
      } else this.askHost(host);
    }
    // (A checked move: re-asked around the host as it is now, the answers in kept: reaskBoss. The Hidden Boss's out to the engine
    // server: nothing asked of a device.)
    if (this.r.phase === "boss" && this.r.bossKey && this.r.recluse1?.key !== this.r.bossKey) {
      if (this.r.bossCheck) this.reaskBoss(host);
      else this.sendBossRequest(host);
    }
    // (A new host, or the host back after a reload: the battle's brain, so it loads Maia now.)
    // (Not once his moves are over: his fall into phase 2 and phase 2 would load Maia again for nothing; the delta review of #1087, SF1.)
    // (Nor in a refereed match: the server plays his moves, so no device loads Maia for them.)
    if (this.r.bossBrain && this.r.bossIntroDone && this.r.phase !== "results" && !this.bossMovesOver() && !this.refereedNow()) this.io.send(host, { t: "bossBrain", brain: this.r.bossBrain });
  }

  /**
   * The test trigger: an admin (the Durable Object checks ADMIN_EMAILS and passes `admin`) brings the boss's ultimate
   * as the next crowd turn begins, without the warning. Anyone else, no boss battle, or the trigger switched off
   * (BOSS_POWERS.ultimateTestButton): nothing. Never touches a turn or a moment in progress (see triggerUltimate).
   */
  ultimateTrigger(playerId: string, admin: boolean): boolean {
    if (!admin || !BOSS_POWERS.ultimateTestButton || !this.human(playerId) || !this.runner?.boss || this.r.phase === "results") return false;
    // (The Hidden Boss's phase 2: a heart of the admin's own board cut now, as solo's trigger does.)
    const ok = this.r.recluse2 ? recluseLobby.ult(this.phase2Lobby, playerId) : this.runner.triggerUltimate();
    if (ok) console.log(`test trigger: ${playerId} brings the ultimate in ${this.r.code}`);
    // (A test control touched the battle: no XP for anyone in it, "No XP: test game." Review m3, Nov 9.)
    if (ok) this.r.overrides = { ...this.r.overrides, tested: true };
    return ok;
  }

  /**
   * Testing: an admin's 🏆 (the Durable Object checks ADMIN_EMAILS and passes `admin`), in any boss battle (Eric, Nov 20: "end the
   * current match as like a victory, so I can test going up each floor": a raid, a party's, a Battle Tower party floor; Nov 13 the
   * Hidden Boss's room's fight only): the team's next move beats the boss by the same end a mate takes (the runner's bossForceWin:
   * stageComplete, then finishBossBattle's "crowd"; a tower floor's ends follow, takeTowerEnds). Against the Hidden Boss that's his
   * form, then his phase change and the four boards, where the team's next move wins every board still on (bosses/recluse.ts). Anyone
   * else (a player, a bot, a spectator), no boss battle, a battle over: nothing. The battle is a test game then (no XP), as the
   * ultimate's trigger makes it. docs/decisions/2026-11-20-admin-win-match.md.
   */
  winFormTrigger(playerId: string, admin: boolean): boolean {
    const runner = this.runner;
    if (!admin || !this.human(playerId) || this.r.phase === "results") return false;
    // (His phase 2 on: the team's next move wins every board still on, bosses/recluse.ts.)
    if (this.r.recluse2) {
      if (!recluseLobby.winForm(this.phase2Lobby)) return false;
      this.r.overrides = { ...this.r.overrides, tested: true };
      console.log(`test trigger: ${playerId} wins the Hidden Boss's four boards in ${this.r.code}`);
      return true;
    }
    if (!runner?.boss || runner.boss.result) return false;
    runner.bossForceWin = true;
    this.r.winForm = true;
    this.r.overrides = { ...this.r.overrides, tested: true };
    console.log(`test trigger: ${playerId} wins the boss battle (${runner.boss.id}) in ${this.r.code}`);
    return true;
  }

  // ---------------- Messages ----------------

  message(playerId: string, msg: ClientMessage) {
    // (Quick chat isn't activity: chatting never keeps a lobby nobody starts open. See lobbyClosing.)
    if (this.human(playerId) && msg.t !== "chat" && msg.t !== "chatPrefs") this.r.activeAt = this.io.now();
    switch (msg.t) {
      case "start":
        return this.start(playerId);
      case "pick":
        return this.pick(playerId, msg.key, msg.move, msg.away, msg.premove);
      case "premove":
        return this.premoveAhead(playerId, msg.move);
      case "powerUp":
        return this.powerUp(playerId, msg.key);
      case "scores":
        return this.scores(playerId, msg.key, msg.boards);
      case "crossCheck":
        // (Anyone can send one: counted, and only the first few logged, short, so nobody can fill the log.)
        if (msg.ok !== true && this.r.mismatches++ < 20) {
          console.log(`cross-check mismatch in ${this.r.code} (${String(msg.key).slice(0, 40)}, board ${Number(msg.boardId)}): ${String(msg.detail ?? "").slice(0, 200)}`);
        }
        return;
      case "botPlan":
        if (this.planner(playerId, msg.key) && this.r.round?.key === msg.key && this.r.phase === "play" && !this.r.round.botPlan) {
          this.r.round.botPlan = { ...this.cleanBotPlan(msg.picks, msg.powerUps), ...(this.r.judges?.plan?.key === msg.key ? { by: playerId } : {}) };
          this.sendTally();
        }
        return;
      case "augment":
        if (["more", "same", "less"].includes(msg.choice) && this.r.phase === "stageBreak" && this.settings.cutClockVote && this.runner?.player(playerId)?.alive) {
          this.r.augmentVotes = { ...(this.r.augmentVotes ?? {}), [playerId]: msg.choice };
        }
        return;
      case "vote":
        return this.castVote(playerId, msg.key, msg.option);
      case "king": {
        const round = this.r.round;
        if (this.r.phase !== "play" || round?.key !== msg.key || !this.runner?.boss?.kingCharges || !this.runner.player(playerId)?.alive) return;
        // (A call to play the move is this player's turn: on their own clock, as a pick is (late, or before the clock starts:
        // refused, nothing spent; the review of #865). His strike keeps its own check, callStrike's.)
        if (!msg.strike) {
          const now = this.io.now();
          if (now > (round.deadlines?.[playerId] ?? round.deadline) + this.settings.lateGraceMs || now < round.startedAt - 500) return;
        }
        // (A boss the God King's help doesn't work against, the Hidden Boss: a call is never a turn, a strike or a tally,
        // but each try spends a charge as if it had worked (runner.kingTried; Eric, Oct 14), as solo's does. The caller's
        // own app has him mock it and shows the charge gone; everyone else sees it with the move's reveal.)
        if (bossRules(this.runner.boss)?.blocksKing) return void this.runner.kingTried();
        if (msg.strike) return this.callStrike(playerId);
        // Calling the King to play the move is this player's whole turn: no move of their own. (A party: picks change until
        // the turn resolves, so a call replaces your pick.)
        if (this.r.party && round.picks[playerId] && !this.called(playerId)) delete round.picks[playerId];
        if (this.doneThisRound(playerId)) return;
        (round.kingCalls ??= {})[playerId] = true;
        this.broadcast({ t: "moved", key: round.key, playerId }, false);
        this.sendTally();
        // (A party: one member's call is the team's move.)
        if (this.roundDone() || this.settings.kingAnyCall) this.lock();
        return;
      }
      case "dice":
        return this.rollDice(playerId, msg.key);
      case "item":
        return this.useItem(playerId, msg.key, msg.item);
      case "bossMove": {
        if (this.r.phase !== "boss" || this.r.bossKey !== msg.key || typeof msg.move !== "string" || msg.move.length > 128) return;
        const extras: BossExtras = { ...(typeof msg.drag === "string" ? { drag: msg.drag } : {}), ...(typeof msg.showdown === "string" ? { showdown: msg.showdown } : {}), ...(msg.outside === true ? { outside: true } : {}), ...(Array.isArray(msg.beam) ? { beam: msg.beam.filter((x): x is string => typeof x === "string").slice(0, 32) } : {}), ...(typeof msg.balloon === "string" ? { balloon: msg.balloon.slice(0, 2) } : {}), ...(typeof msg.hoops === "string" ? { hoops: msg.hoops.slice(0, 32) } : {}), ...(typeof msg.crease === "string" ? { crease: msg.crease.slice(0, 8) } : {}), ...(typeof msg.storm === "string" ? { storm: msg.storm.slice(0, 48) } : {}) };
        // (A device's answer after its window, the last one's too, while the engine server looks for the move: kept, serverMissed.)
        if ((playerId !== this.r.hostId || (this.r.recluse1?.once && this.r.recluse1.key === msg.key)) && this.r.bossTried?.includes(playerId) && ((this.r.step && !this.r.step.crowdMove) || this.bossMoveOk(msg.move))) this.r.bossLate ??= { move: msg.move, extras };
        // (The Hidden Boss's move out to the engine server, no device having answered in time: the server's alone now.)
        if (this.r.recluse1?.key === msg.key) return;
        // (A refereed match's Sleigh Ride out to the engine server: the server's alone, so a device's answer for it isn't heard.)
        if (this.r.refRide?.key === msg.key) return;
        // (His own move and the funhouse's: the host's and a second device's, compared. His powers' picks: the host's, checked by their rules.)
        // ("Maia played it" is heard only where Maia could have: a Maia move, not the share, the strike or a power's: D1.)
        if (this.r.bossCheck) return this.bossAnswer(playerId, msg.move, extras, msg.by === "maia" && this.r.bossCheck.maia);
        if (playerId === this.r.hostId) this.playBoss(msg.move, extras);
        return;
      }
      case "leave":
        // (Cancel on the queue screen once its seats have filled is leaving the match: before move 1, a bot sits in.)
        return this.inMatch() ? this.resign(playerId) : this.leave(playerId);
      case "resign":
        return this.resign(playerId);
      case "chat":
        return this.chatSay(playerId, msg.say, msg.to, msg.text);
      case "chatPrefs":
        return this.chatPrefs(playerId, msg.off, msg.muted, msg.typed);
      case "speed":
        return this.speed(playerId, msg.nps, msg.maiaSaved === true, msg.tablet === true, msg.build);
      case "maiaReady": {
        // (Its Maia is loaded: it may check the boss's Maia moves, and as the host play them, BOSS_CHECK. `off`: it failed since, N1.)
        const h = this.human(playerId);
        if (h && msg.off === true) delete h.maiaReady;
        else if (h) h.maiaReady = true;
        return;
      }
      case "judged":
        return this.judged(playerId, msg.key, msg.id, msg.report);
      case "judgedDeep":
        return this.judgedDeep(playerId, msg.key, msg.id, msg.deep);
      case "darkTry":
        return hollowLobby.darkTry(this.bossLobby, playerId, msg.key, msg.move, msg.away);
      case "lightsTap":
        return hollowLobby.lightsTap(this.bossLobby, playerId, msg.key, msg.round, msg.square);
      case "rushPlace":
        return dashLobby.rushPlace(this.bossLobby, playerId, msg.key, msg.places);
      case "dodgeVote":
        return chandyLobby.dodgeVote(this.bossLobby, playerId, msg.key, msg.round, msg.square);
      case "stackRun":
        return boingoLobby.stackTaps(this.bossLobby, playerId, msg.key, msg.taps);
      case "kick":
        return this.partyKick(playerId, msg.playerId);
      case "phase2Move":
        return recluseLobby.move(this.phase2Lobby, playerId, msg.key, msg.board, msg.move, msg.away, msg.ply);
      case "phase2Answer":
        return recluseLobby.answer(this.phase2Lobby, playerId, msg.id, msg.move);
      case "hello":
      // (The test triggers go through ultimateTrigger and winFormTrigger, from the Durable Object, which knows who's an admin.)
      case "ultimate":
      case "winForm":
        return;
    }
  }

  // ---------------- Match flow ----------------

  private start(playerId: string) {
    if (this.r.phase !== "lobby" || playerId !== this.r.hostId || this.r.auto || this.r.party) return;
    this.startMatch();
  }

  /**
   * Fills the empty seats with bots and starts: the pre-game votes (Crowd 50 v 50) or the opening. A matchmade
   * lobby first shows the full lobby for FRONT_DOOR.fillShowMs (the bots popping into their seats on the queue
   * screen), then begins.
   */
  private startMatch() {
    if (this.r.phase !== "lobby" || this.r.auto?.filledAt) return;
    if (this.settings.raid && !this.r.overrides?.bossFixed) {
      // Boss raid: no bots; the boss plays a step above the group's average rating (the weakest tier stronger than it),
      // plus its own offset (the runner adds that once it knows which boss it is).
      const patch = { bossFixedElo: raidBossElo(this.r.humans.map((h) => h.rating ?? null)) };
      this.r.overrides = { ...(this.r.overrides ?? {}), ...patch } as LobbyRecord["overrides"];
      this.settings = { ...this.settings, ...patch };
    }
    if (!this.settings.bossId) {
      // Which boss (a raid, or a Crowd match that ends in one): random, but not the one most of the lobby met last.
      const avoid = this.lobbyLastBoss();
      if (avoid) this.settings = { ...this.settings, bossAvoid: avoid };
    }
    // Bots fill the empty seats, except with Bots off, and in a private raid (people only, as before). A matchmade
    // raid's bots join the crowd.
    // (A party's battle: its bot members, admins' tests, in the seats nobody took.)
    const empty = this.r.party ? this.r.party.bots : this.r.auto?.botsOff || (this.settings.raid && !this.r.auto) ? 0 : this.settings.lobbySize - this.r.humans.length;
    const bots = botRoster(this.rng, empty, this.settings);
    // (A tower party's bots keep the names their seats showed: Dec 4.)
    this.r.party?.botNames?.forEach((name, i) => {
      const b = bots[i];
      if (b) Object.assign(b, { name, skill: botStrength(name, this.settings).skill });
    });
    if (this.r.party) {
      // (Seats 0 to 2 in a party; 0 to 3 in the Hidden Boss's room's fight of four.)
      const seats = Math.max(BOSS_PARTY.max, this.settings.lobbySize);
      const free = Array.from({ length: seats }, (_, i) => i).filter((i) => !Object.values(this.r.party!.seats).includes(i));
      bots.forEach((b, i) => (this.r.party!.seats[b.id] = free[i] ?? seats + i));
    }
    this.r.bots = bots.map((b) => ({ id: b.id, name: b.name, skill: b.skill ?? 5 }));
    this.runner = new MatchRunner({
      settings: this.settings,
      rng: this.rng,
      engines: [],
      library: this.library,
      entrants: [...this.r.humans.map((h) => ({ id: h.id, name: h.name, isBot: false, practice: !!h.practice })), ...bots],
      clock: () => this.io.now(),
      // (A 50 v 50's parties: each on one team, those still here.)
      ...(this.r.crowdParties ? { together: Object.values(this.r.crowdParties).map((p) => p.ids.filter((id) => this.human(id))) } : {}),
    });
    // (A Battle Tower party's floor: the items of members who never came are dropped as it begins, so they stay theirs.)
    this.dropGoneItems();
    const now = this.io.now();
    if (this.r.auto) {
      const waiting = this.r.humans.filter((h) => h.connected && h.joinedAt !== undefined);
      this.r.auto.filledAt = now;
      this.r.auto.waiters = waiting.length;
      this.r.auto.waitMs = waiting.length ? waiting.reduce((a, h) => a + (now - h.joinedAt!), 0) / waiting.length : 0;
      this.tellLobby();
      // The bots just sat down: one or two say hello in the lobby chat (within the full grid's moment).
      if (bots.length) this.botChat({ kind: "lobby" });
      this.setTimer("autoGo", now + FRONT_DOOR.fillShowMs);
      return;
    }
    this.begin();
  }

  /** The boss most of the lobby met last (more than any other; ties: none), so a random boss avoids it. */
  private lobbyLastBoss(): string | null {
    const count = new Map<string, number>();
    for (const h of this.r.humans) if (h.lastBoss) count.set(h.lastBoss, (count.get(h.lastBoss) ?? 0) + 1);
    const ranked = [...count.entries()].sort((a, b) => b[1] - a[1]);
    return ranked.length && (ranked.length === 1 || ranked[0]![1] > ranked[1]![1]) ? ranked[0]![0] : null;
  }

  /** The match begins: the pre-game votes, the boss's intro (a raid) or the opening. */
  private begin() {
    const runner = this.runner!;
    const now = this.io.now();
    const voting = pregameVotes(this.settings).length > 0;
    this.r.phase = voting ? "vote" : "opening";
    this.r.startedAt = now;
    this.tellLobby();
    // Quick chat carries on from the lobby into the match, now with teams (and a bot or two wishes everyone luck).
    // (Icons already sent in the lobby aren't sent again.)
    for (const h of this.r.humans) this.sendChatLog(h.id, false);
    this.botChat({ kind: "start" });
    if (voting) return this.startVote(0);
    // Boss raid: straight to the boss's intro, which replays the opening from the starting position itself.
    if (this.settings.raid) return this.setTimer("startRound", now + 300);
    this.broadcast({
      t: "opening",
      boards: [...runner.boards.values()].map((b) => netBoard(b, true)),
      until: now + this.settings.openingShowSeconds * 1000,
    });
    this.setTimer("startRound", now + this.settings.openingShowSeconds * 1000);
  }

  alarm() {
    this.freeGoneSeats();
    // Someone gone from the match too long has left it; nobody left at all: it ends now.
    const before = this.r.left?.length ?? 0;
    this.sweepAway();
    if (this.wrapUpIfEmpty()) return;
    if ((this.r.left?.length ?? 0) > before) this.nobodyToWaitFor();
    // (The battle's one clock run out while it's not a turn of yours: the battle ends now, lost on time.)
    if (this.matchClockOut()) return this.matchClockEnd();
    const timer = this.r.timer;
    if (!timer || timer.at > this.io.now() + 50) return;
    this.r.timer = null;
    switch (timer.kind) {
      case "startRound":
      case "nextRound":
        return this.nextRound();
      case "lock":
        return this.lock();
      case "afterReveal":
        return this.afterReveal();
      case "scoreTimeout":
        return this.scoreTimeout();
      case "voteEnd":
        return this.endVote();
      case "voteNext":
        return this.r.vote && !this.r.vote.mid && this.r.vote.index + 1 < pregameVotes(this.settings).length ? this.startVote(this.r.vote.index + 1) : this.nextRound();
      case "midVote": {
        // (Its cut's break over: the vote, unless nobody still in can vote by now.)
        const id = this.r.phase === "stageBreak" ? this.midVoteAfter(this.runner?.state.stage ?? 0) : null;
        return id ? this.startMidVote(id) : this.nextRound();
      }
      case "bossTimeout":
        return this.bossTimeout();
      case "bossPlay":
        this.r.bossMinAt = undefined;
        // (A held bounce may be "": nothing within the cap, the bounces still play.)
        return this.r.bossPending !== undefined ? this.playBoss(this.r.bossPending, this.r.bossPendingExtras ?? {}) : undefined;
      case "autoStart":
        // Matchmade: time's up, bots fill the rest (if anyone is still here). Bots off: a raid with enough people begins.
        if (this.r.humans.some((h) => h.connected) && this.dueToStart()) this.startMatch();
        return;
      case "autoGo":
        if (this.r.phase === "lobby" && this.runner) this.begin();
        return;
      case "judgeTick":
        return this.judgeTick();
      case "lights":
        return hollowLobby.lightsStep(this.bossLobby);
      case "rush":
        return dashLobby.rushStep(this.bossLobby);
      case "stall":
        return dashLobby.stallBeat(this.bossLobby);
      case "dodge":
        return chandyLobby.dodgeStep(this.bossLobby);
      case "stack":
        return boingoLobby.stackStep(this.bossLobby);
      case "phase2":
        return recluseLobby.step(this.phase2Lobby);
      case "partyStart":
        // A party's battle: the members who came by now begin it. Nobody here just now: it waits again, and the first to
        // (re)connect begins it (connect's dueToStart), so it never strands.
        if (this.dueToStart()) this.startMatch();
        else if (this.r.phase === "lobby") this.setTimer("partyStart", this.io.now() + BOSS_PARTY.joinWaitSec * 1000);
        return;
    }
  }

  /**
   * Arms the matchmaking timer (called once when the lobby is made for PLAY). `fillAt`: when bots fill the empty seats;
   * Bots off: when a raid may begin with fewer than 50 (null: a 50 v 50, which waits until it's full).
   */
  setAuto(fillAt: number | null, botsOff = false) {
    this.r.auto = { fillAt, ...(botsOff ? { botsOff: true } : {}) };
    if (fillAt !== null) this.setTimer("autoStart", fillAt);
  }

  // ---------------- Pre-game votes ----------------

  /**
   * The vote's message. A vote during the game is its own message, `midVote` (the same fields), so an app from before those votes
   * ignores it rather than showing one of its pre-game votes and taking that vote's settings (the review of #1186, S3).
   */
  private voteMessage(): Outgoing {
    const msg = { vote: this.voteView(), standings: this.standings() };
    return this.r.vote?.mid ? { t: "midVote", ...msg } : { t: "vote", ...msg };
  }

  private voteView(): NetVote {
    const v = this.r.vote!;
    const side = (id: string) => this.runner?.player(id)?.colour ?? "w";
    const votes = v.mid ? [midgameVote(v.mid, this.settings)] : pregameVotes(this.settings);
    return {
      key: v.key,
      index: v.index,
      // (Which vote, by its id: the rework's "pick" holds the first place "format" had, so an app looks it up by id, not place.)
      ...(votes[v.index] ? { id: votes[v.index]!.id } : {}),
      count: votes.length,
      ...(v.fen ? { fen: v.fen } : {}),
      ...(v.patch ? { patch: v.patch } : {}),
      startsAt: v.startsAt,
      until: v.until,
      votes: [
        ...v.bots.map((b) => ({ playerId: b.id, option: b.option, at: b.at, side: side(b.id) })),
        ...Object.entries(v.votes).map(([playerId, x]) => ({ playerId, option: x.option, at: x.at, side: side(playerId), ...(x.joined ? { joined: true as const } : {}) })),
      ],
      result: v.result,
      ...(v.nextAt ? { nextAt: v.nextAt } : {}),
      ...(this.settings.voteChangeAllowed ? { changeAllowed: true } : {}),
      ...(() => {
        // (The start vote's Freestyle: the pieces that drop in after the last vote are its own.)
        const board = this.runner?.boards.get(this.runner.state.boards[0] ?? 0);
        const start = board ? baseAt(0, board.bases).fen : START_FEN;
        return start !== START_FEN ? { start } : {};
      })(),
    };
  }

  private startVote(index: number) {
    const runner = this.runner!;
    const def = pregameVotes(this.settings)[index]!;
    const now = this.io.now();
    const ms = this.settings.voteSeconds * 1000;
    const bots = runner.state.players.filter((p) => p.isBot).map((p) => p.id);
    // (Every person here is in their first games: the bots all vote Strong, Normal and Rapid, so it's ordinary chess. Dec 3, the first-hour review.)
    const steady = this.r.humans.length > 0 && this.r.humans.every((h) => h.firstGames);
    this.r.vote = {
      index,
      key: `v${index}-${++this.r.counter}`,
      startsAt: now,
      until: now + ms,
      votes: {},
      bots: botVotes(this.rng, bots, def.options.length, ms, this.settings.voteBotSkip, steady ? steadyVoteOption(def) : undefined).map((b) => ({ id: b.id, option: b.option, at: now + b.atMs })),
      result: null,
    };
    this.r.phase = "vote";
    this.broadcast(this.voteMessage());
    this.setTimer("voteEnd", now + ms);
  }

  /**
   * A vote during a 50 v 50 (CROWD_MIDGAME), after its cut's break: "Play on or start over?" or "How much time from here?". Only the
   * people still in vote, both sides together; the bots don't (nobody votes: the left option), and their pawns join the winner with
   * everyone else who didn't vote. Held over the game's position.
   */
  private startMidVote(id: MidgameVoteId) {
    const runner = this.runner!;
    const now = this.io.now();
    const ms = (this.settings.crowdMidgame?.voteSeconds ?? this.settings.voteSeconds) * 1000;
    const board = runner.boards.get(runner.state.boards[0]!)!;
    this.r.vote = { index: 0, key: `mv-${id}-${++this.r.counter}`, startsAt: now, until: now + ms, votes: {}, bots: [], result: null, mid: id, fen: board.fen };
    this.r.phase = "vote";
    this.broadcast(this.voteMessage());
    this.setTimer("voteEnd", now + ms);
  }

  /** The vote that follows the `cut`th cut, if one does and a person still in is here to vote (else nothing changes: no vote). */
  private midVoteAfter(cut: number): MidgameVoteId | null {
    const id = midgameVoteAfter(this.settings, cut);
    return id && this.r.humans.some((h) => h.connected && this.runner?.player(h.id)?.alive) ? id : null;
  }

  private castVote(playerId: string, key: string, option: number) {
    const v = this.r.vote;
    if (this.r.phase !== "vote" || !v || v.key !== key || v.result !== null) return;
    const now = this.io.now();
    if (now > v.until + this.settings.lateGraceMs || !Number.isInteger(option) || option < 0 || option > 2 || !this.runner?.player(playerId)) return;
    // (A vote during the game: only the people still in.)
    if (v.mid && !this.runner.player(playerId).alive) return;
    // One vote each (a later one replaces it only with voteChangeAllowed on).
    const had = v.votes[playerId];
    if (!castPregameVote(had ? [{ playerId, option: had.option }] : [], { playerId, option }, this.settings.voteChangeAllowed)) return;
    v.votes[playerId] = { option, at: now };
    const side = this.runner.player(playerId).colour ?? "w";
    this.broadcast({ t: "voteCast", key, playerId, option, at: now, side }, false);
    // Re-sent on reconnect with everyone's votes so far: one message for everyone, so it's stored once (100 copies were 2.3 MB a vote).
    const soFar = this.voteMessage();
    for (const h of this.r.humans) this.r.last[h.id] = soFar;
    this.voteDone();
  }

  /**
   * A vote closes once everyone who can vote has, nobody waiting out its time: during a 50 v 50 at once, the people still in (Dec 21); a
   * pre-game vote VOTE_CLOSE_MS after the last vote, the bots' too, each at its own moment (Dec 22), never later than its time.
   */
  private voteDone() {
    const v = this.r.vote;
    if (this.r.phase !== "vote" || !v || v.result !== null || this.settings.voteChangeAllowed) return;
    // (Someone whose connection dropped is waited for too: a second's drop never costs a vote. Leaving takes you out of `humans`.)
    const voters = this.r.humans.filter((h) => this.runner!.player(h.id)?.alive);
    if (!voters.length || !voters.every((h) => v.votes[h.id])) return;
    const now = this.io.now();
    if (v.mid) {
      v.until = Math.min(v.until, now);
      return this.endMidVote(v);
    }
    const at = Math.max(now, ...v.bots.map((b) => b.at)) + VOTE_CLOSE_MS;
    if (at >= v.until) return;
    v.until = at;
    this.setTimer("voteEnd", at);
    // (Told again with its new close, so every bar runs to that moment, and a reload in between shows it too.)
    this.broadcast(this.voteMessage());
  }

  private endVote() {
    const v = this.r.vote;
    if (this.r.phase !== "vote" || !v || v.result !== null) return;
    if (v.mid) return this.endMidVote(v);
    const def = pregameVotes(this.settings)[v.index]!;
    // The winner, then everyone who didn't vote (people and bots) joins it: they walk there now.
    const cast = [...v.bots.map((b) => ({ playerId: b.id, option: b.option })), ...Object.entries(v.votes).map(([playerId, x]) => ({ playerId, option: x.option }))];
    const everyone = this.runner!.state.players.map((p) => p.id);
    const { result, joined } = closePregameVote(cast, everyone, def, this.rng, (playerId, option) => ({ playerId, option }));
    v.result = result;
    const now = this.io.now();
    for (const id of joined) v.votes[id] = { option: result, at: now, joined: true };
    const patch = def.options[v.result]!.patch;
    // Kept in the overrides, so the settings survive the Durable Object sleeping.
    this.r.overrides = { ...(this.r.overrides ?? {}), ...patch } as LobbyRecord["overrides"];
    this.settings = { ...this.settings, ...patch };
    this.r.voted = { ...this.r.voted, ...patch };
    this.runner!.patchSettings(patch);
    v.nextAt = this.io.now() + voteResultMs(this.settings);
    this.broadcast(this.voteMessage());
    this.setTimer("voteNext", v.nextAt);
  }

  /**
   * A vote during a 50 v 50 counted: the winner (a tie drawn), everyone still in who didn't vote joins it, and its change is made on
   * the runner (applyMidgame: a restart's new board, the doubled clock, Extra time), kept in the overrides and sent with the result.
   */
  private endMidVote(v: NonNullable<LobbyRecord["vote"]>) {
    const runner = this.runner!;
    const def = midgameVote(v.mid!, this.settings);
    const cast = Object.entries(v.votes).map(([playerId, x]) => ({ playerId, option: x.option }));
    const everyone = runner.alive().map((p) => p.id);
    const { result, joined } = closePregameVote(cast, everyone, def, this.rng, (playerId, option) => ({ playerId, option }));
    v.result = result;
    const now = this.io.now();
    for (const id of joined) v.votes[id] = { option: result, at: now, joined: true };
    const patch = runner.applyMidgame(v.mid!, def.options[result]!.id);
    this.r.overrides = { ...(this.r.overrides ?? {}), ...patch } as LobbyRecord["overrides"];
    this.settings = { ...this.settings, ...patch };
    this.r.voted = { ...this.r.voted, ...patch };
    v.patch = patch;
    v.nextAt = now + voteResultMs(this.settings);
    this.broadcast(this.voteMessage());
    this.setTimer("voteNext", v.nextAt);
  }

  // ---------------- Boss battle ----------------

  private bossMessage(until: number, opts: { thinking?: boolean; justKilled?: string | null; fall?: boolean; timeUp?: boolean; rush?: NetRush; dodge?: NetDodge; stack?: NetStack } = {}): Outgoing {
    return { t: "boss", boss: this.bossViewSent(opts.justKilled ?? null), standings: this.standings(), until, ...(opts.thinking ? { thinking: true } : {}), ...(opts.fall ? { fall: true } : {}), ...(opts.timeUp ? { timeUp: true } : {}), ...(opts.rush ? { rush: opts.rush } : {}), ...(opts.dodge ? { dodge: opts.dodge } : {}), ...(opts.stack ? { stack: opts.stack } : {}) };
  }

  /**
   * The boss's view as every message sends it (the boss's, a round's, a reveal's): Chandy's Dodge, until it's over, only as far as it
   * has been seen (dodgeSeen: no safe square before its vote closes, each teleport in its time). Dodge is set up as his move applies
   * (or as your mating move does) and plays from the next round on (startDodge): until then nothing of it has been seen. (Each message is stored as sent, so a
   * device back from a reload, `last`, gets no more than everyone had then.)
   */
  private bossViewSent(justKilled: string | null = null): NetBoss {
    const view = this.withPopOffAt(this.withBirdieAt(this.runner!.bossView(justKilled)!));
    const d = view.powers?.chandy?.dodge;
    if (!d || dodgeOver(d)) return view;
    const l = this.r.dodge;
    return { ...view, powers: { ...view.powers!, chandy: { ...view.powers!.chandy!, dodge: dodgeSeen(d, l ? this.io.now() - l.at : -1) } } };
  }

  /** Birdie's view with when his moments at the start of this turn began (BirdieView.turnAt), while it's that turn. */
  private withBirdieAt(view: NetBoss): NetBoss {
    const at = this.r.birdieAt;
    const bd = view.powers?.birdie;
    if (!at || !bd || view.powers!.turn !== at.turn) return view;
    const impact = birdieImpactMs(view);
    return { ...view, powers: { ...view.powers!, birdie: { ...bd, turnAt: { ...at, ...(impact !== null ? { dropAt: at.at + impact } : {}) } } } };
  }

  /** Dash's view with when his pop-off's (or "Hang on"'s) hold began (popOff.since), while it plays. */
  private withPopOffAt(view: NetBoss): NetBoss {
    const at = this.r.popOffAt;
    const d = view.powers?.dash;
    if (!at || !d?.popOff || !popOffPending(view) || at.key !== `${view.startMove}:${view.powers!.turn}`) return view;
    return { ...view, powers: { ...view.powers!, dash: { ...d, popOff: { ...d.popOff, since: at.at } } } };
  }

  /** The boss's turn: everyone sees it thinking while the host's engine plays its move. */
  private requestBoss() {
    this.sealPremoves();
    this.r.phase = "boss";
    this.r.bossKey = `b-${++this.r.counter}`;
    this.r.bossTried = this.r.bossLate = undefined;
    this.r.bossKind = this.runner!.bossMoveKind();
    this.r.bossMinAt = this.thinkMinAt();
    this.broadcast(this.bossMessage(0, { thinking: true }));
    // (A refereed match: his move is the engine server's from the start, never a device's; refereed().)
    if (this.refereed()) return this.askHis();
    const host = this.hostNow();
    this.setHost(host);
    this.askBoss(host);
    this.setTimer("bossTimeout", this.io.now() + bossTimeoutMs(this.bossAsks()) + hoopsMs(this.runner));
  }

  /**
   * Sends the boss request to the host; his own move and a step that's the crowd's move (the funhouse) also to a checker, with one seed
   * for both (checkBoss). The checker's request has only what the move needs (his powers' extras are the host's alone).
   */
  private askBoss(host: string | null) {
    this.checkBoss(host);
    if (host) this.sendBossRequest(host);
    for (const id of this.r.bossCheck?.asked ?? []) if (id !== host) this.sendBossRequest(id, true);
  }

  /**
   * The boss's own move (or a step that's the crowd's move: Boingo's funhouse) is about to be asked for: a seed for it, and a checker to play it too (BOSS_CHECK;
   * the outside review of Nov 10, finding 2, and its review). Two honest devices with one seed give the same move, so a host can't
   * throw the battle. With nobody to ask (the host's app from before the seed, a party's battle, nobody else up to it), the host's
   * move plays alone and the match is unvouched (it pays as a solo game). His move is Maia's only with the host's Maia loaded (N1).
   */
  private checkBoss(host: string | null) {
    const kind = this.r.bossKind;
    // (His own move, or a step that's the crowd's move (BossStep.crowdMove); no other step.)
    if (this.r.step ? !this.r.step.crowdMove : !kind) return void (this.r.bossCheck = undefined);
    const b = this.r.bossBrain;
    // (A battle's Maia that plays this move on Stockfish (runner.brainNow: Armored Birdie at Maia's top): no Maia move to check.)
    const brain = !!b && b.brain !== "stockfish" && (kind === "elo" || kind === "stumble") && this.runner!.brainNow(b.rating).rating !== null;
    // (The bridge band's share of his moves, drawn here, not on the devices (D1): Stockfish's, with no brain sent to anyone.)
    const share = brain && (b!.stockfishShare ?? 0) > 0 && this.jrng() < b!.stockfishShare!;
    // (Maia's move only with the host's Maia loaded: else no brain to anyone, and both play the seeded Stockfish move the host would
    // have fallen back to, so nobody's "Maia played it" is heard (delta review 2, N1).)
    const maia = brain && !share && !!host && !!this.human(host)?.maiaReady;
    // (Its Maia not loaded yet (a new host, say): told the battle's brain, so it loads it for his moves to come, as a request's did.)
    if (brain && !share && host && !maia) this.io.send(host, { t: "bossBrain", brain: b! });
    const checker = host && this.human(host)?.seeded ? this.bossCheckerFor(host, [host], maia) : null;
    // (No checker: no seed either; the host plays as it always has.)
    this.r.bossCheck = { draw: checker ? 1 + Math.floor(this.jrng() * 2_147_483_646) : 0, maia, ...(share ? { share: true as const } : {}), asked: host ? [host, ...(checker ? [checker] : [])] : [], ...(host ? { hosts: [host] } : {}), answers: {} };
    if (checker) this.r.bossChecker = checker;
    // (His Maia move with nobody's Maia ready to check it: one more device told to load it, for the moves to come.)
    else if (maia && host) this.moreLoaders(host, 1);
  }

  /**
   * Devices that may check the boss's moves beside `host`: up to judging (connected, speed known, not benched), an app that plays the
   * seed (m2), outside the host's account and party (a Boss Battle party's battle is all one party: none), not `asked` already; for
   * Maia's moves, with Maia loaded (`maiaReady`); for a step, an app that answers steps (hello's `steps`).
   */
  private bossCheckers(host: string, asked: readonly string[], maia: boolean): JudgeCandidate[] {
    if (this.r.party) return [];
    const owner = this.r.accounts?.[host] ?? host;
    return this.judgeDevices().filter((d) => !asked.includes(d.id) && d.owner !== owner && !!this.human(d.id)?.seeded && (!maia || !!this.human(d.id)?.maiaReady) && this.canAnswer(d.id));
  }

  /**
   * The checker beside `host`: this battle's again while it may and hasn't missed (its Maia stays loaded); else one drawn at random
   * among those that missed least (a checker that missed is replaced). None: null.
   */
  private bossCheckerFor(host: string, asked: readonly string[], maia: boolean): string | null {
    const pool = this.bossCheckers(host, asked, maia);
    const misses = (id: string) => this.r.bossMisses?.[id] ?? 0;
    const kept = this.r.bossChecker;
    if (kept && !misses(kept) && pool.some((d) => d.id === kept)) return kept;
    const least = Math.min(...pool.map((d) => misses(d.id)));
    const fewest = pool.filter((d) => misses(d.id) === least);
    return fewest.length ? fewest[Math.floor(this.jrng() * fewest.length)]!.id : null;
  }

  /**
   * On the Maia brain: `n` more devices told to load Maia to check his moves (BOSS_CHECK.loaders), drawn at random among those that
   * may check and weren't told yet: computers and tablets fast enough (computerLike), and phones whose Maia is saved already (no phone
   * downloads it for this; E1).
   */
  private moreLoaders(host: string, n: number) {
    const brain = this.r.bossBrain;
    if (!brain || brain.brain === "stockfish") return;
    const told = (this.r.bossLoaders ??= []);
    const pool = this.bossCheckers(host, [host], false).filter((d) => !told.includes(d.id) && !this.human(d.id)?.maiaReady && (this.computerLike(d.id) || !!this.human(d.id)?.maiaSaved));
    for (let i = 0; i < n && pool.length; i++) {
      const [d] = pool.splice(Math.floor(this.jrng() * pool.length), 1);
      told.push(d!.id);
      this.io.send(d!.id, { t: "bossBrain", brain, check: true });
    }
  }

  /**
   * A checked move while the host changes (gone, back after a reload, or a new one: M1): the host asked (the whole request) unless it
   * answered; a checker back is asked again; and with fewer than two devices left that answered or still can (the new host was the
   * checker, or the one that answered is gone without it), a fresh checker beside it, with the same seed. The answers already in are
   * kept by device, so one device never counts twice and a dropped host's answer is still compared.
   */
  private reaskBoss(host: string) {
    const c = this.r.bossCheck!;
    // (The move settled, its extras asked of the host (playChecked): asked of the host as it is now, in the time left.)
    if (c.reask) return void this.sendBossRequest(host, false, c.reask.move);
    if (c.server) return;
    // (Asked only once it was sent the request: a device it can't go to (an old tab, a step) never counts as missing it. The review's S2.)
    if (!c.answers[host] && this.sendBossRequest(host)) {
      if (!c.asked.includes(host)) c.asked.push(host);
      // (A new host and no answer in yet: the host's whole window from now (D3), once a move for each device.)
      if (!(c.hosts ??= []).includes(host) && !Object.keys(c.answers).length) {
        c.hosts.push(host);
        this.setTimer("bossTimeout", this.io.now() + bossTimeoutMs(this.bossAsks()) + hoopsMs(this.runner));
      }
    }
    for (const id of c.asked) if (id !== host && !c.answers[id] && this.human(id)?.connected) this.sendBossRequest(id, true);
    if (!c.draw || c.asked.filter((id) => c.answers[id] || this.human(id)?.connected).length >= 2) return;
    const next = this.bossCheckerFor(host, c.asked, c.maia);
    if (!next) return;
    c.asked.push(next);
    this.r.bossChecker = next;
    this.sendBossRequest(next, true);
    // (Answers in already: the fresh one has the checker's window from now.)
    if (Object.keys(c.answers).length && this.r.timer?.kind === "bossTimeout") this.setTimer("bossTimeout", Math.max(this.r.timer.at, this.io.now() + this.checkMs()));
  }

  /** The position the boss's turn is played in. */
  private bossFen(): string {
    const runner = this.runner!;
    return runner.boards.get(runner.state.boards[0]!)!.fen;
  }

  /** The moves the turn may play now (null: any legal one): the crowd's, for a step that's its move (the funhouse); else his. */
  private movesNow(): string[] | null {
    return this.r.step?.crowdMove ? this.runner!.crowdAllowed() : this.runner!.bossAllowed();
  }

  /** A move the boss's turn may play: one the turn allows (a step that's the crowd's move: the crowd's), or one his rules play as another (Wrangler's long pull). */
  private bossMoveOk(move: string): boolean {
    const runner = this.runner!;
    const fen = this.bossFen();
    if (this.r.step?.crowdMove) return (this.movesNow() ?? legalMoves(fen)).includes(move);
    const legal = runner.bossAllowed() ?? legalMoves(fen);
    if (legal.includes(move)) return true;
    const boss = runner.state.boss;
    const special = boss?.powers ? (bossRules(boss)?.specialMove?.(boss, fen, move) ?? null) : null;
    return !!special && legal.includes(special.play);
  }

  /**
   * A device's answer to a checked boss move: from a device asked (anyone else's is ignored), once each. One the turn can't play is
   * junk: its device gets a strike and is dropped from this move. `maia`: the app says Maia played it (heard on a Maia move only).
   */
  private bossAnswer(playerId: string, move: string, extras: BossExtras, maia: boolean) {
    const c = this.r.bossCheck!;
    // (The move that plays is settled; the host was asked for its extras (playChecked): its answer for that move, its extras.)
    if (c.reask) return void (playerId === this.r.hostId && move === c.reask.move && this.playBoss(move, extras));
    if (!c.asked.includes(playerId) || c.answers[playerId] || c.server) return;
    // (With nobody to compare it with, it goes to the runner as ever: its first allowed move in place of one it can't play.)
    if (c.asked.length > 1 && !this.bossMoveOk(move)) {
      this.strike(playerId, `a boss move the turn can't play (${move.slice(0, 12)})`);
      c.asked = c.asked.filter((id) => id !== playerId);
      return this.settleBoss(false);
    }
    c.answers[playerId] = { move, extras, ...(maia ? { by: "maia" as const } : {}) };
    // (The host's in: the checker has a little longer, both searching at once, its request lighter. The checker's in first: the host
    // keeps its own time, for his powers' extras.)
    const by = this.io.now() + this.checkMs();
    if (playerId === this.r.hostId && this.r.timer?.kind === "bossTimeout" && this.r.timer.at > by) this.setTimer("bossTimeout", by);
    this.settleBoss(false);
  }

  /**
   * Plays a checked boss move once it can. Two answers (the first two in, from two devices): the same move plays (as two honest
   * devices give); two different ones go to the engine server (bossServerScored; no server: bossDefault's, unvouched). One answer and
   * nobody left to wait for (the others gone, or `late`: out of time): those that didn't answer missed it; one more device is asked
   * once (the same seed); then it stands alone, unvouched.
   */
  private settleBoss(late: boolean) {
    const c = this.r.bossCheck;
    if (!c || c.server || c.reask || this.r.phase !== "boss" || !this.r.bossKey) return;
    const ids = Object.keys(c.answers);
    // (No seed (nobody to check it): two devices' answers would differ honestly. The first stands, as the host's alone. Its reason
    // says which, for fair play's record of the battle (fairplay-bosses.ts): a party's, no device with Maia loaded, or nobody else.)
    if (!c.draw && ids.length) {
      this.unvouch(this.r.party ? "a party's battle: no second device to check the boss" : c.maia ? "no second device with Maia loaded to check the boss's move" : "the boss's move with no second device to check it");
      const one = c.answers[ids[0]!]!;
      return this.playBoss(one.move, one.extras);
    }
    if (ids.length >= 2) {
      const [a, b] = [c.answers[ids[0]!]!, c.answers[ids[1]!]!];
      // (His powers' extras: the host's (playChecked), else, the host not answering, the fuller of the two.)
      if (a.move === b.move) return this.playChecked(Object.keys(b.extras).length > Object.keys(a.extras).length ? ids[1]! : ids[0]!);
      console.log(`boss move in ${this.r.code}: ${ids[0]} played ${a.move}${a.by ? " (Maia)" : ""}, ${ids[1]} ${b.move}${b.by ? " (Maia)" : ""}`);
      if (this.serverOn) {
        c.server = `boss:${this.r.bossKey}`;
        this.askServer(c.server, this.bossFen(), [a.move, b.move]);
        return this.setTimer("bossTimeout", this.io.now() + SERVER_WAIT_MS);
      }
      this.unvouch("two devices played the boss differently, with no engine server to settle it");
      return this.playChecked(this.bossDefault(ids[0]!, ids[1]!));
    }
    const waiting = c.asked.some((id) => !c.answers[id] && !!this.human(id)?.connected);
    if ((waiting && !late) || !ids.length) return;
    this.bossMissedAll(c);
    // (Before it stands alone: one more device, once, with the same seed: M2.)
    const next = c.draw && !c.second ? this.bossCheckerFor(this.r.hostId ?? ids[0]!, c.asked, c.maia) : null;
    if (next) {
      c.second = true;
      c.asked.push(next);
      this.r.bossChecker = next;
      this.sendBossRequest(next, true);
      return this.setTimer("bossTimeout", this.io.now() + this.checkMs());
    }
    this.unvouch("the checker didn't answer: the boss's move with no second device to check it");
    const one = c.answers[ids[0]!]!;
    this.playBoss(one.move, one.extras);
  }

  /**
   * How long a checker has once another device's answer is in: BOSS_CHECK.waitMs, plus the time the host is given for his powers'
   * extras on a turn that has them (the checker's request is whole then, D2: so it isn't routinely late on a heavy turn, M2).
   */
  private checkMs(): number {
    return BOSS_CHECK.waitMs + bossTimeoutMs(this.bossAsks()) - BOSS_TIMEOUT_MS + hoopsMs(this.runner);
  }

  /**
   * Each device asked that didn't answer missed it (once a move), but not one asked less than BOSS_CHECK.waitMs ago (D3), nor one that
   * can't answer what's asked now (canAnswer: an old tab back in its seat mid-step, which the server no longer sends to; the delta's d1).
   */
  private bossMissedAll(c: NonNullable<LobbyRecord["bossCheck"]>) {
    const now = this.io.now();
    for (const id of c.asked) if (this.canAnswer(id) && !c.answers[id] && !c.missed?.includes(id) && now - (c.at?.[id] ?? 0) >= BOSS_CHECK.waitMs) this.bossMissed(id);
  }

  /** A device asked for a checked boss move missed its window: replaced as checker next move; BOSS_CHECK.missStrikes misses, a strike. */
  private bossMissed(id: string) {
    const c = this.r.bossCheck;
    if (c) (c.missed ??= []).push(id);
    const m = (this.r.bossMisses ??= {});
    m[id] = (m[id] ?? 0) + 1;
    console.log(`boss move in ${this.r.code}: ${id} missed its window (${m[id]} this battle)`);
    if (m[id] % BOSS_CHECK.missStrikes === 0) this.strike(id, `missed its window for the boss's move ${m[id]} times`);
  }

  /** Of two different answers with no verdict: the host's, as before the check (D1), else the first in. */
  private bossDefault(a: string, b: string): string {
    return b === this.r.hostId ? b : a;
  }

  /**
   * Plays the checked move two answers settled on: `id`'s. His powers' extras are the host's for that move (its word, checked by their
   * rules, as before the check): its own answer's when it played that move; else, on a turn with extras and the host up, the host is
   * asked for that move's (the whole request, that move alone, the same seed: delta review 2, N2), and `id`'s play only if it doesn't
   * answer in its time (bossTimeout). So a checker can't choose the turn's power by getting its own move played.
   */
  private playChecked(id: string) {
    const c = this.r.bossCheck!;
    const a = c.answers[id]!;
    const host = this.r.hostId;
    const own = host ? c.answers[host] : undefined;
    if (own?.move === a.move) return this.playBoss(a.move, own.extras);
    // (Not Wrangler's long pull, which has no extras: a move the turn plays as it is.)
    if (host && this.human(host)?.connected && this.bossExtrasAsked() && (this.runner!.bossAllowed() ?? legalMoves(this.bossFen())).includes(a.move)) {
      c.reask = a;
      this.sendBossRequest(host, false, a.move);
      return this.setTimer("bossTimeout", this.io.now() + this.checkMs());
    }
    this.playBoss(a.move, a.extras);
  }

  /**
   * The engine server's search of two devices' different boss moves (his own move: his chances after it; a step's that's the crowd's
   * move, the funhouse's, played for the crowd: the lower of the crowd's). The better for him plays, but for Maia's move against a fallback to Stockfish (a Maia
   * move, one device's Maia late, not ready or failed: honest devices differ so): it plays, the battle's own brain, if it's within
   * BOSS_CHECK.maiaGap of the other (as four honest Maia moves in five; D1). A move BOSS_CHECK.throwLoss or more worse than the other
   * is a throw: its device gets a strike (not on a battle drawn looser: drawLooser). But a held pawn's capture that the held pieces'
   * rule's swing bars against the other (swingBarred: his own move only) never plays: the other does, and nobody is struck. No answer:
   * bossDefault's, unvouched.
   */
  private bossServerScored(moves: MoveScore[] | null) {
    const c = this.r.bossCheck!;
    c.server = undefined;
    const [ia, ib] = Object.keys(c.answers) as [string, string];
    const [a, b] = [c.answers[ia]!, c.answers[ib]!];
    const score = (m: string) => moves?.find((x) => x.move === m)?.expected;
    const [sa, sb] = [score(a.move), score(b.move)];
    if (typeof sa !== "number" || typeof sb !== "number") {
      this.unvouch("two devices played the boss differently, and the engine server couldn't settle it");
      return this.playChecked(this.bossDefault(ia, ib));
    }
    const sign = this.r.step?.crowdMove ? -1 : 1;
    const better = sign * sa >= sign * sb ? ia : ib;
    const worse = better === ia ? ib : ia;
    const gap = Math.abs(sa - sb);
    // (The held pieces' rule's swing (Eric, Dec 4; the review of #1241, finding 1): the better a capture of a held pawn that gains him
    // BOSS_POWERS.heldPawnSwing or more over the other, as the devices' pickers weigh it (swingBarred), the other plays, and nobody is
    // struck: its device followed the rule, and the capture's may be an older app, which doesn't know the held pawns. These two
    // scores alone, no engine call more. His own move only: a step has no held pawns, as its request (sendBossRequest).)
    const held = this.r.step ? null : this.runner!.bossHeldPawns();
    const barred = held ? swingBarred(this.bossFen(), [{ move: a.move, expected: sa }, { move: b.move, expected: sb }], held) : [];
    if (barred.includes(c.answers[better]!.move)) {
      console.log(`boss move in ${this.r.code}: the engine server's scores ${ia} ${sa.toFixed(3)}, ${ib} ${sb.toFixed(3)}: ${worse}'s plays (${better}'s takes a held pawn for too big a swing)`);
      return this.playChecked(worse);
    }
    // (Not on a battle drawn looser than BOSS_BRAIN (a tower floor's first floors, drawLooser) when a Maia answer is one of the two:
    // throwLoss was set above an honest Maia's worst at BOSS_BRAIN's draw, and an older app draws that way, not the floor's. The better
    // still plays; only the strike goes. Two fallbacks (no Maia) are struck as ever. Today an online floor is a party room, which has
    // no checker (its host's move alone, unvouched), so this guards a checked floor for later: the second review of #991.)
    const thrown = gap >= BOSS_CHECK.throwLoss && !(drawLooser(this.r.bossBrain?.draw) && (a.by || b.by)) ? worse : null;
    const maiaOf = !!a.by !== !!b.by ? (a.by ? ia : ib) : null;
    const pick = maiaOf && (maiaOf === better || gap <= BOSS_CHECK.maiaGap) ? maiaOf : better;
    console.log(`boss move in ${this.r.code}: the engine server's scores ${ia} ${sa.toFixed(3)}, ${ib} ${sb.toFixed(3)}: ${pick}'s plays${maiaOf ? " (Maia's against a fallback)" : ""}`);
    if (thrown) this.strike(thrown, `its boss move was ${(gap * 100).toFixed(0)} points worse than the other device's`);
    this.playChecked(pick);
  }

  /**
   * The soonest the boss's thinking may end (undefined: as soon as the host answers). You just took his queen: your
   * banner plays first (queenSlain: in the thinking straight after your move only, so Big Boy's bounce waits for it and
   * his move after the bounce doesn't). Grex's fire has just burnt something: that plays first too. His turn holds once (Nov 30): from
   * its first thinking (holdAt), so his move after a step waits only what's left of it, as solo.
   */
  private thinkMinAt(): number | undefined {
    const view = this.runner!.bossView()!;
    const b = this.runner!.state.boss;
    const key = turnHoldKey(view);
    const later = this.r.holdAt?.key === key;
    if (!later) this.r.holdAt = { key, at: this.io.now() };
    const since = this.io.now() - this.r.holdAt!.at;
    const burnt = !later && fireShows(b);
    // (Alfil's pieces came down early after your move: their landing plays first too; so does Moo's Full Moon, his
    // transformation at the start of his turn, Ginger's Super Freeze and Sawyer's Saw Swap; the Stranger's block, a piece of his just taken.)
    // (Every boss's own hold, summed in one place: bossTurnHoldMs, as solo asks it; a later thinking of the turn, what's left of it.)
    const own = bossTurnHoldMs(view, b, since);
    // (Birdie's moments begin with this thinking: when, kept for every message of it, so a device rejoining carries them on. A second
    // thinking of the same turn, if any, keeps the first's.)
    const turn = view.powers?.turn ?? -1;
    if (birdieTurnMs(view) && this.r.birdieAt?.turn !== turn) this.r.birdieAt = { turn, at: this.io.now() };
    // (Dash's pop-off and "Hang on" too: a device that first sees them late plays them from here, with this hold. Nov 27.)
    if (popOffMs(b) && this.r.popOffAt?.key !== `${view.startMove}:${turn}`) this.r.popOffAt = { key: `${view.startMove}:${turn}`, at: this.io.now() };
    return queenSlain(view) || burnt || own ? this.io.now() + bossThinkMs(view, burnt, own) : undefined;
  }

  /** The boss's own turn asks for his powers' extras after his move (the drag, the showdown, Moo's lines, the balloon, the hoops, the Crease). */
  private bossExtrasAsked(): boolean {
    const runner = this.runner!;
    const kind = this.r.bossKind;
    const asks = this.bossAsks();
    return (kind === "elo" || kind === "stumble" || kind === "stagger" || kind === "best") && !!(runner.bossBeam() || runner.balloonAsk() || runner.hoopsAsk() || runner.creaseAsk() || runner.stormAsk() || asks?.drag || asks?.showdown);
  }

  /** What the boss's own turn asks the host for besides its move (Wrangler's long pull, drag or showdown), or null. */
  private bossAsks() {
    const kind = this.r.bossKind;
    return kind === "elo" || kind === "stumble" || kind === "stagger" || kind === "best" ? (this.runner?.bossAsks() ?? null) : null;
  }

  /**
   * `checker` (BOSS_CHECK; the review's M2 and D2): a checker's request has only what the move needs (the long pull, the landing guard,
   * the race brain), unless the turn has his powers' extras (the drag, the showdown, Moo's lines, the balloon, the hoops, the Crease):
   * then the whole request, so whichever device's move plays brings its own. Its brain only for a Maia move (D6). False: not sent.
   */
  private sendBossRequest(host: string, checker = false, only?: string): boolean {
    const runner = this.runner!;
    const c = this.r.bossCheck;
    const step = this.r.step;
    // (A step only to an app that answers one (canAnswer): never a tab left open across a deploy, whose answer would be a move of his.
    // Hosting picks such an app (pickHost, hostNow), else the step lands with its fallback with no engine.)
    if (!this.canAnswer(host)) return false;
    // (When each device was first asked: one asked late isn't counted as missing it, D3.)
    if (c) (c.at ??= {})[host] ??= this.io.now();
    const fen = runner.boards.get(runner.state.boards[0]!)!.fen;
    const kind = this.r.bossKind;
    // A power limits his moves (a pie). (A step's own limits are its ask's: the funhouse's, the crowd's moves.)
    const allowed = step ? null : runner.bossAllowed();
    // (Wrangler's turn: his long pulls, a drag or the showdown to work out too, ordered by a seed of the turn's own.)
    const asks = this.bossAsks();
    // (Alfil's Slam's pieces land as the crowd's turn after his move begins: the host judges it with them down, the landing guard.
    // His fusion's are in its step's ask.)
    const land = kind === "elo" || kind === "stumble" || kind === "stagger" ? landsAfterHisMove(runner.state.boss) : null;
    // (Chub & Chirp's Carrot Patch: his ordinary move in the race goes through his race brain, on the host's engine.)
    const race = kind === "elo" ? (runner.bossRace("elo")?.race ?? null) : null;
    // (Chandy's locks: his ordinary move steered toward them, the same on the host and a checker, as it decides the move.)
    const lock = kind === "elo" ? runner.bossLocks() : null;
    // (The held pieces' rule: the held pawns he may take, for his move's swing check, the same on the host and a checker.)
    const held = step ? null : runner.bossHeldPawns();
    // (Santa's hats: his ordinary move steered by his two pawns, the same on the host and a checker, as it decides the move.)
    const hats = kind === "elo" && !step ? runner.bossHats() : null;
    const own = kind === "elo" || kind === "stumble" || kind === "stagger" || kind === "best";
    const bare = checker && !this.bossExtrasAsked();
    // (Moo's Moonbeam lands after this move: the host lists the crowd's top moves after it.)
    const beam = !bare && own ? runner.bossBeam() : null;
    // (The circus tiger's balloon, due at the end of this turn: the host lands it after his move (and his hoops, when they
    // come with it). Decided once a turn, the same for a balloon that will pop.)
    const move = !bare && own;
    const balloon = move ? runner.balloonAsk() : null;
    // (Only the boss's own moves are Maia's: a step (the funhouse's move for the crowd, Hollow's extra move, Big Boy's bounce) keeps its
    // own engine pick, and so does Wrangler's reply to the showdown's duel: the engine's best. His own move carries it only as a Maia
    // move (checkBoss): not the share, the server's draw (D1), nor with the host's Maia not loaded (N1); to the host and a checker
    // alike (D6). The strike's goes to the host alone, for its note.)
    const mine = c && (kind === "elo" || kind === "stumble") ? c.maia : !checker;
    const b = this.r.bossBrain && !step && kind !== "best" && mine && !only ? this.r.bossBrain : null;
    // (His brain for this move, the same as solo's (runner.brainNow): the Hidden Boss's child's rating now and the strength it stands
    // for; Armored Birdie's much stronger one, Stockfish at Maia's top.)
    const now = runner.brainNow(this.r.bossBrain?.rating ?? null);
    // (A Battle Tower floor's own draw goes with it (NetBossBrain.draw): the host and the checker draw alike.)
    const brain = b && now.rating !== null ? { brain: b.brain, rating: now.rating, ...(b.draw && !now.steady ? { draw: b.draw } : {}) } : null;
    const easy = this.standInNow();
    this.io.send(host, {
      t: "bossRequest",
      key: this.r.bossKey!,
      fen,
      elo: now.elo,
      nodes: this.settings.bossNodes,
      ...(kind === "stumble" ? { stumble: true } : kind === "stagger" ? { stagger: true } : kind === "best" ? { best: true } : {}),
      // (A step of his battle: whose, the kind due, his sheet's ask, the pass guard. The server never searches.)
      ...(step ? { step: { boss: step.boss, kind: step.kind, ask: step.ask, ...(step.pass ? { pass: true as const } : {}) } } : {}),
      // (The circus tiger's hoops, due after this move: the host places them on the position after it; Folio's Crease line too.)
      ...(move ? hoopsAsk(runner) : {}),
      ...(move ? creaseAsk(runner) : {}),
      ...(move ? stormAsk(runner) : {}),
      // (`only`: the move that plays, its extras asked of the host (playChecked, N2): that move alone, no long pull, no brain.)
      ...(only ? { allowed: [only] } : allowed ? { allowed } : {}),
      ...(brain ? { brain } : {}),
      // (Should Maia not play it, with or without a brain sent: the easy stand-in's rating, the same for the host and a checker.)
      ...(easy !== null ? { easy } : {}),
      ...(c?.share ? { share: true as const } : {}),
      ...(checker ? { check: true as const } : {}),
      // (His own move and a step that's the crowd's move: the seed the host and the checker both play it with.)
      ...(c?.draw ? { draw: c.draw } : {}),
      ...(asks ? { ...(asks.pull && !only ? { pull: asks.pull } : {}), ...(asks.legs && !only ? { legs: asks.legs } : {}), ...(asks.drag && !bare ? { drag: true as const } : {}), ...(asks.showdown && !bare ? { showdown: asks.showdown } : {}), seed: asks.seed } : {}),
      ...(land ? { land: land.map((x) => ({ ...x })) } : {}),
      ...(race ? { race } : {}),
      ...(lock ? { lock } : {}),
      ...(held ? { held } : {}),
      ...(hats ? { hats: { ...hats } } : {}),
      ...(beam ? { beam } : {}),
      ...(balloon ? { balloon } : {}),
    });
    return true;
  }

  /** The easy stand-in's rating for his move now if Maia doesn't play it (runner.standInRating), for a device and the engine server alike; null: none. */
  private standInNow(): number | null {
    const kind = this.r.bossKind;
    return this.r.bossBrain && !this.r.step && (kind === "elo" || kind === "stumble") ? this.runner!.standInRating() : null;
  }

  /**
   * The boss's brain for the battle about to begin (BOSS_BRAIN, bossBrainFor): Maia for a lobby of admins only (Eric
   * tests it), and for everyone once it's on for players (forPlayers); null for Stockfish. The host's device plays
   * it, and the server sends its one move to everyone.
   */
  private bossBrainNow(): NetBossBrain | null {
    const people = this.r.humans;
    const maia = BOSS_BRAIN.forPlayers || (people.length > 0 && people.every((h) => h.admin));
    const plan = this.runner?.bossBrainPlan("", maia);
    if (!plan || plan.rating === null || plan.brain === "stockfish") return null;
    return { brain: plan.brain, rating: plan.rating, ...(plan.stockfishShare ? { stockfishShare: plan.stockfishShare } : {}), ...(plan.draw ? { draw: plan.draw } : {}) };
  }

  /**
   * A step of his battle that isn't his move (the runner's nextStep; BossRules.steps: Big Boy's bounce, Alfil's Slam, Chandy's queen
   * lock, Hollow's extra move, Boingo's funhouse...), at the start of his turn or as the crowd's turn begins. Everyone sees him get ready
   * (thinking; at his turn's start your queen banner first, if it's up), but not over a step that's the crowd's move, while the host's
   * engines answer the sheet's ask (worked out here, once); a step with nothing to ask lands at once. Its answer lands through the step's
   * checks, then it shows (playBoss), then the next step or his move, or the crowd's turn. No host engine anywhere: its fallback.
   */
  private requestStep(due: DueStep) {
    this.sealPremoves();
    this.r.phase = "boss";
    // (`x-`: a step's key, as his extra move's was: e2e/hollow.spec.ts, a guard of Eric's rules, reads the host's answer by it.)
    this.r.bossKey = `x-${++this.r.counter}`;
    this.r.bossTried = this.r.bossLate = undefined;
    this.r.bossKind = undefined;
    this.r.bossMinAt = due.when === "hisTurn" ? this.thinkMinAt() : undefined;
    this.r.step = this.stepRequest(due);
    if (!due.step.crowdMove) this.broadcast(this.bossMessage(0, { thinking: true }));
    if (this.r.step.ask === null) return this.playBoss("");
    // (A refereed match asks no device: a device's answer would be that device's word, and the match would no longer be the
    // server's alone. Before Dec 19 such a step took the match off the server's word, so no refereed win that saw a Sleigh Ride
    // could reach the Claus Crate.)
    if (this.refereedNow()) {
      // (Santa's Ultimate Sleigh Ride, the one such step today: the engine server's pick among the step's candidates (rideAsk).)
      // (Nobody to ride, so nothing to search: nobody rides, never the unsearched hop. The review of #1567, N2.)
      if (due.kind === "sleigh") return this.rideAsk() ? undefined : this.playBoss(RIDE_STAY);
      // (Any other step that isn't the crowd's move lands by its own fallback, as with no engine anywhere, and the match stays
      // refereed. None is in a refereed match today: a boss that brings one needs its own search here first, as the ride has.)
      if (!due.step.crowdMove) return this.noEngine();
      // (A step that is the crowd's move would be played at random for the player by that fallback: it is a device's after all.)
      this.unvouch("a step that is the player's move, which only a device can answer, in a refereed match");
    }
    // (The host, or, when it's a tab left open across a deploy, another that answers steps: hostNow's canAnswer.)
    const host = this.hostNow();
    // (Nobody here answers steps, only tabs left open across a deploy: its fallback now, as with no engine anywhere.)
    if (!host && this.r.humans.some((h) => h.connected)) return this.noEngine();
    this.setHost(host);
    this.askBoss(host);
    this.setTimer("bossTimeout", this.io.now() + BOSS_TIMEOUT_MS + stepSearchMs(due.kind));
  }

  /** The request's step for the step due: whose, its kind, his sheet's ask (worked out now, the same in every request of it), the pass guard. */
  private stepRequest(due: DueStep): NonNullable<LobbyRecord["step"]> {
    return { boss: due.boss, kind: due.kind, ask: this.runner!.stepAsk() ?? null, ...(stepIs(due.step.passGuard, due.kind) ? { pass: true as const } : {}), ...(due.step.crowdMove ? { crowdMove: true as const } : {}) };
  }

  private playBoss(move: string, extras: BossExtras = {}) {
    // (The battle's one clock already out, the alarm not yet in: his late move, from the engine server or a device, is never played. The
    // review of #1587, S2: before this, such a move was played, and one that stalemated you made the time-out a draw.)
    if (this.matchClockOut()) return this.matchClockEnd();
    this.r.bossKey = undefined;
    this.r.bossCheck = undefined;
    this.r.recluse1 = undefined;
    // Too soon (your queen banner is still up): hold the move (or Big Boy's bounce) until then.
    if (this.r.bossMinAt && this.io.now() < this.r.bossMinAt - 50) {
      this.r.bossPending = move;
      this.r.bossPendingExtras = extras;
      return this.setTimer("bossPlay", this.r.bossMinAt);
    }
    this.r.bossPending = undefined;
    this.r.bossPendingExtras = undefined;
    const step = this.r.step;
    if (step) {
      // A step of his battle (not his move): the answer lands through the step's own checks (the candidates, the roll, the pass guard's
      // PASS_WAIT; anything else, or "", its fallback with no engine; one no longer due is dropped). It shows for its own time
      // (stepShowMs: his whole turn's show when it was his whole turn, its moment after that), then the next step or his move, or the
      // crowd's turn. One after his move that came to nothing (his extra move skipped) shows nothing new: the crowd's turn follows.
      this.r.step = undefined;
      const runner = this.runner!;
      const done = runner.applyStep(move, step.kind);
      const until = this.io.now() + (done ? runner.stepShowMs(done) : 0);
      if (!(done?.when === "crowdTurn" && done.result == null)) this.broadcast(this.bossMessage(until));
      return this.setTimer("nextRound", until);
    }
    // Chandy's first captures (chandy.teachCaptures): the crosshair locks onto the piece before his move shows (his point, while he
    // still thinks), then the move, held for the moment as your queen banner holds it (bossMinAt, from now: after any queen shot's
    // hold this turn, thinkMinAt; the same on solo: playBoss's beforeShow). The Stranger's finisher and Bramble's honeycomb the same way.
    const holdMs = this.runner!.bossMoveMoment(move, extras.hoops ?? null);
    if (holdMs) {
      this.r.bossMinAt = this.io.now() + holdMs;
      this.r.bossPending = move;
      this.r.bossPendingExtras = extras;
      this.broadcast(this.bossMessage(0, { thinking: true }));
      return this.setTimer("bossPlay", this.r.bossMinAt);
    }
    // (Wrangler's drag or showdown line-up, Moo's lines for his Moonbeam, the circus tiger's hoops and balloon square,
    // Folio's Crease line: the runner checks each against the rules before it's used.)
    this.runner!.applyBossMove(move, undefined, { drag: extras.drag ?? null, showdown: extras.showdown ?? null, outside: extras.outside ?? null, beam: extras.beam ?? null, balloon: extras.balloon ?? null, hoops: extras.hoops ?? null, crease: extras.crease ?? null, storm: extras.storm ?? null });
    // As the turn passes to the crowd, any power that comes with it (a freeze, a pie, the warning, the blizzard)
    // plays out before the crowd's clock starts.
    // (At a mate, the boss's attack on the crowd's king, if it has one: the result waits for it.)
    const view = this.runner!.bossView();
    // (A battle that flows as solo's alone: his move shows as briefly as there, unless it took your queen. flowsAlone.)
    const until = this.io.now() + bossTurnShowMs(view, this.flowsAlone());
    this.broadcast(this.bossMessage(until));
    this.setTimer("nextRound", until);
  }

  private bossTimeout() {
    if (this.r.phase !== "boss" || !this.r.bossKey) return;
    // (A refereed match's Sleigh Ride still out to the engine server at its deadline: the pick from what is in.)
    if (this.r.refRide?.key === this.r.bossKey) return this.rideEnd();
    // (The Hidden Boss's move out to the engine server, no device having answered it: in yet, tried again, or no result.)
    if (this.r.recluse1?.key === this.r.bossKey) return this.hisStep();
    const c = this.r.bossCheck;
    // (The host didn't give the extras of the move that plays in its time: that move's own answer's, N2.)
    if (c?.reask) return this.playBoss(c.reask.move, c.reask.extras);
    // (The engine server didn't answer in time about two different moves: as if it couldn't.)
    if (c?.server) return this.bossServerScored(null);
    // (A checked move with an answer in: the other device is out of time.)
    if (c && Object.keys(c.answers).length) return this.settleBoss(true);
    // (Nobody answered a checked move: each device asked missed it.)
    if (c) this.bossMissedAll(c);
    // (A step: only a device that answers steps, as every host is chosen: canAnswer.)
    // (Each device once: two slow or silent ones were asked in turn forever, and a third never. The crash hunt, Dec 23.)
    const tried = (this.r.bossTried ??= []);
    if (this.r.hostId && !tried.includes(this.r.hostId)) tried.push(this.r.hostId);
    // (At most JUDGES.hostAsks of them, as a round's scores: 49 silent people held a raid's turn 12 minutes. Dec 24.)
    const next = tried.length < this.jcfg.hostAsks ? this.pickHost(...tried) : null;
    // The Hidden Boss's own move (his room's fight, the Crowd's final), no device having answered it: never a random move, nor
    // another device's window on top (another 15 s for everyone, and two silent devices took turns forever): the engine server's, at
    // his strength, while his turn waits for it (Eric, Nov 13, option 1). Another device hosts his moves to come, as below.
    if (this.hisOwnMove() && this.phase2Search) {
      if (next) this.setHost(next);
      return this.askHis();
    }
    // (Residents alone: no engine server, and their devices can't play his move, so another resident's window would only bounce
    // between them forever: his quick move now, the match unvouched, as with no engine server set up. The delta review's d-m1.)
    if (this.hisOwnMove() && residentsOnly(this.r)) return this.hisQuick();
    // (An answer in already, a little late: never one more window. A move two devices were asked for goes to the engine server, so one late
    // answer never costs the match its vouched turn; it plays if the server can't, and at once where nobody could have checked it.)
    if (this.r.bossLate && !this.hisOwnMove()) return c?.draw && !this.r.step && this.phase2Search ? this.askHis(true) : this.serverMissed();
    if (next && next !== this.r.hostId) {
      this.setHost(next);
      if (c) {
        // (A checked move: a fresh seed and checker beside the new host.)
        this.askBoss(next);
        this.setTimer("bossTimeout", this.io.now() + bossTimeoutMs(this.bossAsks()) + hoopsMs(this.runner));
        return;
      }
      this.sendBossRequest(next);
      // (A step asked again of the next host: its own search time too, as the first host had: requestStep.)
      this.setTimer("bossTimeout", this.io.now() + bossTimeoutMs(this.bossAsks()) + hoopsMs(this.runner) + (this.r.step ? stepSearchMs(this.r.step.kind) : 0));
      return;
    }
    // (The Hidden Boss with no engine server set up (local runs, the e2e suite, staging): the server's quick move, never a random one,
    // and the match unvouched, as his phase 2's quick move is.)
    if (this.hisOwnMove()) return this.hisQuick();
    // (Nobody in time, a late answer neither: the engine server plays his move, at his strength. A step has its own fallback.)
    if (!this.r.step && this.phase2Search) return this.askHis(true);
    this.serverMissed();
  }

  /**
   * No device in time, nor the engine server: the first late answer plays, else as with no engine. The match is unvouched when that's a
   * move (his own, or a step's that's the crowd's), never for a power's step, whose pick was the host's alone anyway.
   */
  private serverMissed() {
    this.r.recluse1 = undefined;
    const late = this.r.bossLate;
    if (!this.r.step || this.r.step.crowdMove) this.unvouch(late ? "the boss's move came late, with no second device to check it" : "no device answered the boss's turn in time");
    if (late) return this.playBoss(late.move, late.extras);
    this.noEngine();
  }

  /**
   * Nobody can run the engine: the match goes on. A step lands with its fallback with no engine (the first pawn that can hops, nothing
   * lifts, his extra move skipped: no answer); a move (his own, or a step's that's the crowd's move: the funhouse's) is a random allowed one.
   */
  private noEngine() {
    if (this.r.step && !this.r.step.crowdMove) return this.playBoss("");
    const legal = this.movesNow() ?? legalMoves(this.bossFen());
    this.playBoss(legal[Math.floor(this.rng() * legal.length)]!);
  }

  // ---------------- The battle's one clock (the Abominable Snowman's, Dec 21) ----------------
  //
  // Settings.bossMatchClockSeconds (Eric, Dec 21: "You have to beat the snowman in 3 minutes, it's a timer that never stops running,
  // there are no turn timers"): one clock for the whole battle, started as its first turn begins (nextRound: the runner's startMatchClock,
  // kept in the boss's state, so a restored lobby carries it on). The server's clock decides: each turn the bank is set to what it has
  // left (syncMatchClock), so your turn's deadline is the clock's end and a turn run out is lost on time by the bank's own rules (lock,
  // finishRound). The King's strike stops nothing (struckNow). Run out while it isn't a turn of yours (his move, his powers' moments, a
  // move's reveal), the lobby wakes at the clock's end and ends the battle then (matchClockEnd). Run out on a turn of yours with no move
  // in, it ends as the turn locks: there is nothing to score, so nothing is waited for (Eric, Dec 22: 0:00, then 20 seconds of nothing. The
  // lock asked for the scores of a move nobody made, and a lost answer is asked for again only after SERVER_LOST_MS). A move of yours in
  // by then, its scores still coming, is played first if they come within SNOWMAN_MATCH.lateScoreMs: the next round, with nothing left on
  // the clock, ends it. Only a move that may be mate is waited for longer: it wins.

  /** When the lobby must wake for the battle's one clock: its end, while the battle runs (null: no clock, or nothing to wake for). */
  private matchClockAlarm(): number | null {
    const end = this.runner?.matchClockEndsAt() ?? null;
    if (end === null || this.r.phase === "results" || this.runner?.boss?.result) return null;
    const at = this.r.phase === "scoring" ? end + SNOWMAN_MATCH.lateScoreMs : end;
    // (Past its end on a turn of yours: the turn's own timer ends it, at its deadline (the clock's end) or as its scores come.)
    return at > this.io.now() || this.matchClockOut() ? at : null;
  }

  /** The turn being scored may win at once: a move in that mates, or the God King called with a mate there. */
  private mayMate(): boolean {
    const job = this.r.scoreRequest?.jobs[0];
    const mates = job ? matingMoves(job.fen) : [];
    return mates.length > 0 && this.r.humans.some((h) => this.called(h.id) || mates.includes(this.r.round?.picks[h.id]?.move ?? ""));
  }

  /**
   * A battle that flows as solo's Boss alone (the review of #1587, S1): one seat on the battle's one clock, which never stops, so every
   * hold is the player's own time. Your move is already on your board: no reveal and no drawn-move hold (the reveal's `flow`), and his
   * move shows as briefly as alone (bossShowMs' BOSS_MOVE_ALONE_MS, unless it took your queen). The God King's move for you and his Last
   * Stand still show; so do his powers' moments. Santa's match (a bank that stops on his turn) keeps its reveal.
   */
  private flowsAlone(): boolean {
    return !!this.settings.bossMatchClockSeconds && this.settings.lobbySize === 1;
  }

  /**
   * The battle's one clock has run out and nothing can change the result: it isn't a turn of yours (his turn, a moment, a reveal), or your
   * move's scores are later than SNOWMAN_MATCH.lateScoreMs and it can't be mate. The battle ends now.
   */
  private matchClockOut(): boolean {
    const end = this.runner?.matchClockEndsAt() ?? null;
    if (end === null || this.io.now() < end || this.runner!.boss?.result) return false;
    if (this.r.phase === "scoring") return this.io.now() >= end + SNOWMAN_MATCH.lateScoreMs && !this.mayMate();
    return this.r.phase === "boss" || this.r.phase === "reveal";
  }

  /**
   * The battle lost on time at its one clock's end, wherever the battle was (his move asked of the engine server or a device, a step, a
   * moment): nothing that was waiting is heard any more (as hisNoResult), the bank is emptied, and the battle finishes as lost on time
   * (nextRound: his blizzard's scene on every screen, then the results with `timeout`). Unless the engine server had owed his move, or
   * your move's scores, for over SNOWMAN_MATCH.owedMs at 0:00: that wait ran the clock out, not you, so there's no result (Dec 31).
   */
  private matchClockEnd() {
    const owed = this.runner!.matchClockEndsAt()! - SNOWMAN_MATCH.owedMs;
    const { phase, refScore, recluse1 } = this.r;
    if (phase === "scoring" && refScore?.lockedAt !== undefined && refScore.lockedAt < owed) return this.refereeNoResult();
    if (phase === "boss" && recluse1 && !recluse1.once && recluse1.since < owed) return this.hisNoResult();
    // (The bank emptied: nextRound finds the battle over on time and finishes it, his scene first if he has one.)
    this.runner!.syncMatchClock(this.io.now());
    this.lostOnTime();
  }

  /** The bank is empty, so the battle is lost: whatever was waiting is dropped, and it finishes now. */
  private lostOnTime() {
    this.r.bossKey = undefined;
    this.r.bossCheck = undefined;
    this.r.bossPending = undefined;
    this.r.bossPendingExtras = undefined;
    this.r.bossMinAt = undefined;
    this.r.step = undefined;
    this.r.scoreRequest = null;
    this.r.refScore = undefined;
    this.r.timer = null;
    this.nextRound();
  }

  // ---------------- A refereed match (Santa's, Dec 18) ----------------
  // (Eric: "make sure that those matches should probably get run on our server ... just so we can verify no cheating". The boss's
  // moves and the scores of the player's turns come from the engine server alone, so no device's word is in the result, and fair play
  // reads the server's own numbers. docs/areas/santa-match.md; docs/decisions/2026-12-18-santa-server-match.md.)

  /** This lobby's match is still the server's alone to referee (PartyLobby.referee, nothing in it on a device's word, an engine server here). */
  private refereedNow(): boolean {
    return !!this.r.party?.referee && !this.r.unvouched && !!this.phase2Search;
  }

  /**
   * As refereedNow, and where there's no engine server to referee with (local runs, the e2e suite, staging; or gone in a deploy), the
   * match says so now: it goes on as a party battle of one on the player's device, unvouched, and wins no prize (santa-match.ts).
   */
  private refereed(): boolean {
    if (!this.r.party?.referee || this.r.unvouched || !this.runner) return false;
    if (this.phase2Search) return true;
    this.unvouch("no engine server here to referee the match");
    return false;
  }

  /** The one board of a refereed match and its position now. Null: not one board, so not the server's to referee. */
  private refereeFen(): string | null {
    const ids = [...(this.runner?.groups.keys() ?? [])];
    return ids.length === 1 ? (this.runner!.boards.get(ids[0]!)?.fen ?? null) : null;
  }

  /** This turn's position to the engine server (every legal move scored), as the turn begins or once the pick locked: a try. */
  private refereeAsk() {
    const search = this.phase2Search;
    const fen = this.refereeFen();
    if (!search || !fen) return;
    const now = this.io.now();
    const last = this.r.refScore?.fen === fen ? this.r.refScore : undefined;
    if (last?.scores) return;
    const tries = (last?.tries ?? 0) + 1;
    const ask = `rs-${this.r.round?.key ?? ""}.${tries}`;
    this.r.refScore = { fen, at: now, tries, ask, ...(last?.lockedAt ? { lockedAt: last.lockedAt } : {}) };
    search({ id: ask, fen, referee: true, ...(tries > 1 ? { again: true as const } : {}) });
  }

  /**
   * The pick locked in a refereed match: its scores from the engine server's answer, in already or waited for (the round's timer
   * tries again as his move's does: refereeStep). False: a turn the server can't score alone (bots, more than one board, or a power's
   * own judging: none in Santa's match today), which is a device's after all, the match unvouched.
   */
  private refereeLock(): boolean {
    const jobs = this.r.scoreRequest!.jobs;
    const j = jobs[0];
    if (jobs.length !== 1 || !j || j.bots.length || j.burn || j.race || j.swap || j.train || j.comb) {
      this.unvouch("a turn only a device can score, in a refereed match");
      return false;
    }
    if (this.r.refScore?.fen !== j.fen) this.r.refScore = undefined;
    if (!this.r.refScore) this.refereeAsk();
    const a = this.r.refScore;
    if (!a) return false;
    a.lockedAt = this.io.now();
    if (a.scores) this.refereeApply();
    else this.refereeArm();
    return true;
  }

  /** The round's timer while its scores are out: the next try (one come back empty, or lost), or no result. */
  private refereeArm() {
    const a = this.r.refScore!;
    this.setTimer("scoreTimeout", Math.max(this.io.now(), Math.min(a.retryAt ?? a.at + SERVER_LOST_MS, a.lockedAt! + RECLUSE_ONLINE.serverWaitMs)));
  }

  /** The scores still out at the round's timer: never in after RECLUSE_ONLINE.serverWaitMs, no result; a try's wait over, the next. */
  private refereeStep() {
    const a = this.r.refScore!;
    const now = this.io.now();
    if (now >= a.lockedAt! + RECLUSE_ONLINE.serverWaitMs) return this.refereeNoResult();
    if (a.retryAt !== undefined ? now >= a.retryAt : lost({ now: () => now, searching: this.io.phase2Searching }, a.ask, a.at)) this.refereeAsk();
    this.refereeArm();
  }

  /**
   * The engine server's answer for a refereed turn's position: kept; the round is scored from it at once if the pick has locked.
   * Empty (it couldn't): before the lock, one more try at once (then the lock's own tries); after it, the next after retryDelay.
   */
  private refereeScored(id: string, scores: MoveScore[] | null) {
    const a = this.r.refScore;
    if (!a || a.scores || !id.startsWith("rs-") || (this.r.phase !== "play" && this.r.phase !== "scoring")) return;
    if (this.refereeFen() !== a.fen) return;
    const legal = new Set(legalMoves(a.fen));
    const ok = (scores ?? []).filter((x) => legal.has(x.move) && Number.isFinite(x.expected));
    if (!ok.length) {
      if (id !== a.ask) return;
      if (a.lockedAt) {
        a.retryAt = this.io.now() + retryDelay(a.tries);
        return this.refereeArm();
      }
      if (a.tries < 2) this.refereeAsk();
      return;
    }
    a.scores = ok;
    if (a.lockedAt && this.r.phase === "scoring" && this.r.scoreRequest) this.refereeApply();
  }

  /** The locked turn scored from the engine server's answer: the board as two agreeing judges would have given it (applyScores, judged). */
  private refereeApply() {
    const a = this.r.refScore!;
    const job = this.r.scoreRequest!.jobs[0]!;
    this.r.refScore = undefined;
    this.applyScores([refereeBoard(job, a.scores!)], true);
  }

  /**
   * A refereed turn's scores never came from the engine server (RECLUSE_ONLINE.serverWaitMs): the match ends with no result, as the
   * Hidden Boss's does when his move never comes. Nothing counts for or against the player, and no prize is won or lost.
   */
  private refereeNoResult() {
    const runner = this.runner!;
    const a = this.r.refScore!;
    this.r.refScore = undefined;
    this.r.scoreRequest = null;
    this.r.recluse1 = { key: "", fen: a.fen, kind: "elo", elo: 0, since: a.lockedAt ?? a.at, at: a.at, tries: a.tries, ask: a.ask, none: runner.alive().map((p) => p.id) };
    runner.state = finishBoss(runner.state, () => this.rng(), "draw", this.settings);
    console.log(`lobby ${this.r.code}: a refereed turn's scores never came from the engine server: no result`);
    this.finishMatch();
  }

  // ---------------- A refereed match's Sleigh Ride from the engine server (Dec 19) ----------------
  // (bosses/santa-ride.ts has the search's bookkeeping and why it is shaped as it is; docs/areas/santa-match.md.)

  /** The candidates of the Sleigh Ride step that is asked now (his sheet's ask, worked out once: stepRequest). */
  private rideList(): string[] {
    const ask = this.r.step?.kind === "sleigh" ? (this.r.step.ask as { candidates?: unknown } | null) : null;
    return Array.isArray(ask?.candidates) ? ask.candidates.filter((c): c is string => typeof c === "string") : [];
  }

  /**
   * His Sleigh Ride to the engine server: the position before and every candidate, a few at a time (rideSend), with the whole
   * search's deadline on the turn's timer (santa.rideServerMs: bossTimeout, rideEnd). Nobody's clock runs meanwhile, and every
   * screen says he is thinking, as for any step. False: he has nobody to ride (no candidates), so there is nothing to search.
   */
  private rideAsk(): boolean {
    if (!this.rideList().length) return false;
    const now = this.io.now();
    this.r.refRide = rideStart(this.r.bossKey!, this.bossFen(), now);
    this.setTimer("bossTimeout", now + BOSS_POWERS.santa.rideServerMs);
    this.rideSend();
    return true;
  }

  /** The ride's next searches (rideAsks: at most santa.rideServerAtOnce out at once), on the refereed matches' own row of the day. No engine server any more (a deploy without it): the pick from what is in. */
  private rideSend() {
    const search = this.phase2Search;
    if (!search) return this.rideEnd();
    const a = this.r.refRide!;
    // (Each search may take only the ride's time left: one still running at the deadline would search for nobody, ahead of
    // other matches' searches on the one queue. The review of #1567, N1.)
    const withinMs = Math.max(1_000, a.since + BOSS_POWERS.santa.rideServerMs - this.io.now());
    for (const req of rideAsks(a, this.rideList())) search({ ...req, withinMs });
  }

  /** The engine server's answer to one of the ride's searches: kept; then the next searches, or, with the last one in, the ride. */
  private rideSearched(id: string, scores: MoveScore[] | null) {
    const a = this.r.refRide;
    if (!a || this.r.phase !== "boss" || a.key !== this.r.bossKey) return;
    if (rideHeard(a, this.rideList(), id, scores)) return this.rideEnd();
    // (Past the deadline, the alarm not yet run: the pick now, never more searches for nobody. The delta review of #1567, nit 4.)
    if (this.io.now() >= a.since + BOSS_POWERS.santa.rideServerMs) return this.rideEnd();
    this.rideSend();
  }

  /**
   * The ride lands: the search's pick from what is in (rideAnswer), or nobody rides (no ride small enough, or the engine server
   * said nothing in time). Never an unsearched hop, and never a device's word, so the match is still the server's alone.
   */
  private rideEnd() {
    const a = this.r.refRide!;
    this.r.refRide = undefined;
    const pick = rideAnswer(a, this.rideList());
    // (A deploy in the middle of the search can change the candidates: a pick that isn't one of this runner's own would land as
    // the unsearched hop, so nobody rides instead. The review of #1567, N2.)
    const now = (this.runner!.stepAsk() as { candidates?: unknown } | null)?.candidates;
    if (pick.answer !== RIDE_STAY && !(Array.isArray(now) && now.includes(pick.answer))) Object.assign(pick, { answer: RIDE_STAY, gain: null });
    console.log(`lobby ${this.r.code}: the Sleigh Ride from the engine server after ${this.io.now() - a.since} ms (${Object.keys(a.seen).length} glanced at, ${Object.keys(a.looked ?? {}).length} looked at, from the ${pick.from === "none" ? "position before alone" : pick.from}): ${pick.gain === null ? "nobody rides" : `a gain of ${pick.gain}`}`);
    this.playBoss(pick.answer);
  }

  // ---------------- The Hidden Boss's phase 1 move from the engine server ----------------
  // (Eric, Nov 13, option 1: "Keep Maia on the devices, but replace the random-move fallback with the same pause plus a server move";
  // docs/decisions/2026-11-13-recluse-phase1-pause.md. His turn is the pause: nobody's clock runs on it, nothing flags or times out,
  // and every screen says the boss is thinking, from his move's ask to his move.)

  /** This boss turn is the Hidden Boss's own move (not another boss's, nor a power's step): his phase 1 online, child or man. */
  private hisOwnMove(): boolean {
    const kind = this.r.bossKind;
    return this.runner?.boss?.id === HIDDEN_ROOM.boss && (kind === "elo" || kind === "stumble" || kind === "stagger" || kind === "best");
  }

  /**
   * His move to the engine server (no device answered it): every legal move scored, he plays one at his strength now (the runner's
   * bossEloNow: the child's Maia rating's Stockfish stand-in, or the man's fixed level; another boss's, `once`: what the devices were
   * asked for, runner.brainNow, and the easy stand-in as they'd play it, hisSearched), as the turn drew it (`kind`). From now the turn
   * is the server's alone: a device's late answer isn't heard, nor is the host asked again (his next move goes to the devices again).
   */
  private askHis(once = false) {
    const runner = this.runner!;
    const now = this.io.now();
    const kind = this.r.bossKind as Recluse1Ask["kind"];
    const referee = !!this.r.party?.referee;
    // (A refereed match's boss at the Stockfish stand-in of his Maia rating, core's levelForMaia: the engine server has no Maia.)
    const elo = referee && this.settings.bossAloneMaia ? levelForMaia(this.settings.bossAloneMaia) : once ? runner.brainNow(this.r.bossBrain?.rating ?? null).elo : runner.bossEloNow();
    this.r.recluse1 = { key: this.r.bossKey!, fen: this.bossFen(), kind, elo, since: now, at: now, tries: 0, ask: "", ...(once ? { once: true as const } : {}) };
    if (!referee) console.log(`lobby ${this.r.code}: no device answered ${once ? "the boss's" : "the Hidden Boss's"} move: the engine server's, his turn held`);
    this.searchHis();
  }

  /** A try at his move on the engine server (on his own row of the day: counted once, `again` after the first); none set up any more (a deploy without it): the quick move. */
  private searchHis() {
    const a = this.r.recluse1!;
    const search = this.phase2Search;
    if (!search) return a.once ? this.serverMissed() : this.hisQuick();
    a.tries++;
    a.at = this.io.now();
    a.retryAt = undefined;
    a.ask = `p1-${a.key}.${a.tries}`;
    // (Whose search: his own row of the day, a refereed match's, or (another boss's, `once`) the matches' budget: engine.ts EnginePool.)
    search({ id: a.ask, fen: a.fen, ...(a.once ? {} : this.r.party?.referee ? { referee: true as const } : { boss: true as const }), ...(a.tries > 1 ? { again: true as const } : {}) });
    this.armHis();
  }

  /**
   * The turn's timer while his move is out: the next try (one come back empty: `retryAt`; none back: lost, past SERVER_LOST_MS, or at
   * once on a restarted object: lobby-do's wake, recluse.ts hisTryOut), or no result.
   */
  private armHis() {
    const a = this.r.recluse1!;
    this.setTimer("bossTimeout", Math.max(this.io.now(), Math.min(a.retryAt ?? a.at + SERVER_LOST_MS, a.since + RECLUSE_ONLINE.serverWaitMs)));
  }

  /** His move still out at the turn's timer: never in after RECLUSE_ONLINE.serverWaitMs, no result; a try's wait over, the next. */
  private hisStep() {
    const a = this.r.recluse1!;
    const now = this.io.now();
    if (!a.once && now >= a.since + RECLUSE_ONLINE.serverWaitMs) return this.hisNoResult();
    if (a.retryAt !== undefined ? now >= a.retryAt : lost({ now: () => now, searching: this.io.phase2Searching }, a.ask, a.at)) return a.once ? this.serverMissed() : this.searchHis();
    this.armHis();
  }

  /**
   * The engine server's answer for his phase 1 move: played at once (as the turn drew it, at the strength asked: bossMoveFromScores)
   * if it has a move he may play; any try's answer (the same position). Empty, the latest try's: the next after retryDelay.
   */
  private hisSearched(id: string, scores: MoveScore[] | null) {
    const a = this.r.recluse1;
    if (!a || a.none || this.r.phase !== "boss" || a.key !== this.r.bossKey || !id.startsWith(`p1-${a.key}.`)) return;
    const runner = this.runner!;
    const legal = new Set(legalMoves(a.fen));
    const ok = (scores ?? []).filter((x) => legal.has(x.move));
    // (A mate in one is played first: the engine server never says `mate`, and in a won position every move scores 1, so the sort alone
    // would keep the first legal moves, not the mate. The review of #686, m1; as phase 2's pick.)
    let allowed = runner.bossAllowed();
    // (The held pieces' rule, as a device's own move keeps it: bossMoveFrom's swingBarred.)
    const barred = a.once ? swingBarred(a.fen, ok.filter((x) => !allowed || allowed.includes(x.move)), runner.bossHeldPawns()) : [];
    if (barred.length) allowed = (allowed ?? [...legal]).filter((x) => !barred.includes(x));
    // (A weak boss with no Maia to play him: the easy stand-in's draw, as a device's, a mate missed now and then too. In a decided game the
    // scores tie and the server searched in groups, so the first few (BOSS_STAND_IN.decided) are any sound moves, not the engine's best: one turn.)
    const easy = a.once ? this.standInNow() : null;
    const mate = ok.length && easy === null ? mateFirst(a.fen, ok, allowed) : undefined;
    // (Santa's refereed match: his own looser draw, SANTA_MATCH.serverDraw. The Abominable Snowman's plays at his strength.)
    const mine = ok.filter((x) => !allowed || allowed.includes(x.move));
    const loose = !!this.r.party?.referee && runner.boss?.id === SANTA_MATCH.boss && a.kind === "elo" && mine.length > 0;
    const few = [...mine].sort((x, y) => y.expected - x.expected).slice(0, BOSS_STAND_IN.looks);
    let move = mate ?? (easy !== null && mine.length ? easyDraw(a.fen, few, easy, () => this.rng()) : loose ? looseDraw(a.fen, mine, SANTA_MATCH.serverDraw, () => this.rng()) : ok.length ? bossMoveFromScores(ok, a.kind, a.elo, () => this.rng(), this.settings.kingStrikeLoss, bossGuardFrom(this.settings), allowed) : null);
    // (Santa's hats steer his ordinary move here as they do on a device (runner-tools.ts bossMoveFrom): hatSteer, from the same scores.)
    if (move && !mate && a.kind === "elo") move = hatSteer(a.fen, move, ok, runner.bossHats(), allowed);
    if (!move) {
      if (a.once) return this.serverMissed();
      if (id === a.ask) {
        a.retryAt = this.io.now() + retryDelay(a.tries);
        this.armHis();
      }
      return;
    }
    if (!this.r.party?.referee) console.log(`lobby ${this.r.code}: ${a.once ? "the boss's" : "the Hidden Boss's"} move from the engine server after ${this.io.now() - a.since} ms (${a.tries} ${a.tries === 1 ? "try" : "tries"})`);
    this.playBoss(move);
  }

  /** No engine server set up (or gone mid-fight): his move is the server's quick move (one he may play), and the match unvouched. */
  private hisQuick() {
    const runner = this.runner!;
    const fen = this.bossFen();
    const allowed = runner.bossAllowed() ?? legalMoves(fen);
    const quick = quickMove(fen);
    this.unvouch(this.r.party?.referee ? "the boss's move was the server's quick move (the engine server went away)" : "the Hidden Boss's move was the server's quick move (no engine server here)");
    this.playBoss(allowed.includes(quick) ? quick : allowed[0]!);
  }

  /**
   * His move never came from the engine server (RECLUSE_ONLINE.serverWaitMs): the fight ends with no result, "the Hidden Boss couldn't
   * connect", as his phase 2's does. Nothing counts for or against those fighting him now (`none`: their results say so, and only
   * their fair play is written, every move of it really played); everyone else's result stands at their placement (a Crowd final's
   * others). The battle ends as a draw (the duo on the results stand as a draw's). Counted for the health view.
   */
  private hisNoResult() {
    const runner = this.runner!;
    this.r.recluse1!.none = runner.alive().map((p) => p.id);
    this.r.bossKey = undefined;
    this.r.bossCheck = undefined;
    runner.state = finishBoss(runner.state, () => this.rng(), "draw", this.settings);
    console.log(`lobby ${this.r.code}: ${this.r.party?.referee ? "the boss's move in a refereed match" : "the Hidden Boss's move"} never came from the engine server: no result`);
    // (The health view's count is the Hidden Boss's fights' alone.)
    if (!this.r.party?.referee) this.io.phase2NoResult?.();
    this.finishMatch();
  }

  /** Humans playing this round (everyone alive in the knockout stages; just the mover in a final turn). */
  private roundHumans(): Human[] {
    const playing = new Set([...(this.runner?.groups.values() ?? [])].flat());
    return this.r.humans.filter((h) => playing.has(h.id));
  }

  private nextRound() {
    const runner = this.runner;
    if (!runner) return;
    if (runner.isOver()) return this.finishMatch();
    // (The 50 v 50 rework: its one game over (by the rules or the move limit) ends the match for everyone still in.)
    if (runner.endGameIfOver()) return this.finishMatch();
    if (runner.boss) {
      // (The Hidden Boss's child beaten, his fall over (he grew up: the fall path below, his rules' fallMs): a new match against his
      // adult form, the next of his forms (RECLUSE_FORMS), from the starting position, with its own intro, as solo's nextForm.)
      if (runner.boss.form === "child" && runner.boss.result === "crowd") {
        // (His measuring stick: the moves his child form lasted, for the fight's row: recluse-stats.ts.)
        if (this.r.recluseFight) this.r.recluseFight.childPlies = this.formPlies();
        runner.nextBossForm();
        this.r.winForm = undefined;
        this.r.bossIntroDone = false;
      }
      if (!this.r.bossIntroDone) {
        // The boss arrives: it takes over from an even position of the game just played.
        this.r.bossIntroDone = true;
        this.noteRecluseFight();
        this.r.phase = "boss";
        // Its brain for the battle: on Maia, the host starts loading it during the intro.
        this.r.bossBrain = this.bossBrainNow();
        const host = this.hostNow();
        // (A refereed match: the server plays his moves, so no device loads it. With no engine server here it's a device's after all.)
        if (this.r.bossBrain && host && !this.refereed()) this.io.send(host, { t: "bossBrain", brain: this.r.bossBrain });
        // (Devices drawn to check his moves load it too: BOSS_CHECK.loaders. Once a battle: the Hidden Boss's adult form, after his
        // child's, keeps the devices told at the child's intro; more only when a speed check comes in later while fewer than that
        // are here (speed()), and as his moves need them (checkBoss).)
        if (host && !this.r.bossLoaders) this.moreLoaders(host, BOSS_CHECK.loaders);
        const until = this.io.now() + bossIntroTimeline(runner.boards.get(runner.state.boards[0]!)!.history.length, !!runner.boss.powers?.claimed, !!runner.boss.powers?.snack, openingSceneMs(runner.boss.powers)).total;
        this.broadcast({ ...this.bossMessage(until), intro: true } as Outgoing);
        return this.setTimer("nextRound", until);
      }
      // (The battle's one clock, if it has one (the Abominable Snowman's): it starts as the first turn after his entrance begins, and
      // the bank is set to what it has left, so a clock run out ends the battle here, lost on time.)
      runner.startMatchClock(this.io.now());
      runner.syncMatchClock(this.io.now());
      if (runner.stageComplete()) {
        // (A power won it at the start of his turn, Birdie's train on your king: its ride plays as he "thinks", then the results, as solo.)
        const winView = runner.bossView()!;
        const winMs = this.r.winShown ? 0 : powerWinShowMs(winView);
        if (winMs > 0) {
          this.r.winShown = true;
          this.r.phase = "boss";
          // (When the ride began, sent with it (BirdieView.turnAt), as thinkMinAt does: a device rejoining in the hold carries it on.)
          if (winView.powers?.birdie) this.r.birdieAt = { turn: winView.powers.turn, at: this.io.now() };
          this.broadcast(this.bossMessage(0, { thinking: true }));
          return this.setTimer("nextRound", this.io.now() + winMs);
        }
        // (Who fought him: the Hidden Boss's phase 2 boards, if it follows. Everyone's out once the battle's finished.)
        const mates = runner.alive().map((p) => ({ id: p.id, name: this.nameOf(p.id) }));
        runner.finishBossBattle();
        // The Hidden Boss beaten here (his room's fight, the Crowd's final): his fall, the cutscene's hold, his phase change and
        // the four boards (bosses/recluse.ts), the results after them.
        if (this.phase2Online()) return this.startPhase2(mates);
        // Beaten, a boss with a fall (the Hidden Boss, BossRules.fallMs): the board holds while he collapses and mumbles,
        // as solo's does, then the results (this again, the match over).
        const fallMs = runner.boss.result === "crowd" ? bossRules(runner.boss)?.fallMs : undefined;
        // (The Hidden Boss's child: the 🏆 that beat him is spent, so a lobby restored in his fall doesn't arm it again.)
        if (runner.boss.form === "child") this.r.winForm = undefined;
        if (fallMs) {
          this.r.phase = "boss";
          const until = this.io.now() + fallMs;
          this.broadcast(this.bossMessage(until, { fall: true }));
          return this.setTimer("nextRound", until);
        }
        // (Lost on time against a boss with a scene for it, the Abominable Snowman's blizzard: the board holds while it plays, then the
        // results, as for a fall.)
        const timeUpMs = runner.bossTimedOut ? bossRules(runner.boss)?.timeUpMs : undefined;
        if (timeUpMs) {
          this.r.bossTimedOut = true;
          this.r.phase = "boss";
          const until = this.io.now() + timeUpMs;
          this.broadcast(this.bossMessage(until, { timeUp: true }));
          return this.setTimer("nextRound", until);
        }
        return this.finishMatch();
      }
      // (His battle's steps that aren't his move (BossRules.steps, the runner's nextStep), the first due: at the start of his turn, before
      // his move, or as the crowd's turn begins, before it's dealt. A timed one is the server's to time (bosses/index.ts); any other is
      // asked of the host. Then his move, or the crowd's turn. The circus tiger's hoops come after his move, with it: requestBoss.)
      const due = runner.nextStep();
      if (due) return due.step.timed ? TIMED_STEPS[due.kind]!(this.bossLobby) : this.requestStep(due);
      if (runner.bossToMove()) return this.requestBoss();
    }
    if (this.r.augmentVotes) {
      // Crowd augments: the cut's vote sets the move clock from now on.
      const clock = clockAfterVote(runner.moveClock(), Object.values(this.r.augmentVotes), this.settings);
      this.r.augmentVotes = undefined;
      this.r.moveClock = clock;
      this.settings = { ...this.settings, moveClockSeconds: clock, moveClockSteps: [] };
      runner.setMoveClock(clock);
    }
    runner.deal();
    const final = !!runner.final;
    // The move clock starts after a short settling-in countdown on a new board (not in the final: it's one board).
    const now = this.io.now() + (final ? 0 : this.settings.boardIntroSeconds * 1000);
    const key = `${runner.state.stage}-${runner.state.round}-${++this.r.counter}`;
    // Each human's deadline comes from their own time bank.
    const deadlines: Record<string, number> = {};
    const playing = this.roundHumans();
    for (const h of playing) deadlines[h.id] = now + runner.allowedMsFor(h.id);
    // (Only bots this turn in a 50 v 50: they show their picks coming in for a few seconds, so its time is theirs: Dec 21, it said "0 s".)
    const botsOnly = !playing.length && !final && this.settings.mode === "crowd";
    const deadline = botsOnly ? now + Math.min(runner.moveClock() * 1000, 5000) : Math.max(now, ...Object.values(deadlines));
    const premoved = this.takePremoves(playing.map((h) => h.id));
    // (From here this round's position is out, and the watching team sees its picks live: a seal.)
    this.sealPremoves();
    this.r.round = { key, deadline, deadlines, startedAt: now, picks: {}, powerUps: {}, ...(final ? {} : { botsDoneIn: runner.botThinkTimes() }), ...(premoved ? { premoved } : {}) };
    this.r.phase = "play";
    const st = this.standings();
    const cutoff = this.cutoff();
    const alive = new Set(runner.alive().map((p) => p.id));
    const inRound = new Set(playing.map((h) => h.id));
    const crowd = this.settings.mode === "crowd";
    const bossNow = runner.boss ? this.bossViewSent() : undefined;
    // (The 50 v 50 rework, C3: a player cut watches to the podium, the live board as the team not picking sees it: Spectate.)
    const spectators = this.spectatorsWatch();
    for (const h of this.r.humans) {
      // Crowd 50 v 50: the team not picking still gets the board, to watch the vote come in.
      const watching = crowd && !final && (alive.has(h.id) || spectators) && !inRound.has(h.id);
      const board = inRound.has(h.id) ? runner.boardOf(h.id) : watching ? runner.boards.get(runner.state.boards[0]!)! : null;
      this.send(h.id, {
        t: "round",
        key,
        stage: runner.state.stage,
        round: runner.state.round,
        startsAt: now,
        deadline: deadlines[h.id] ?? deadline,
        board: board ? netBoard(board) : null,
        standings: st,
        cutoff,
        alive: alive.has(h.id),
        botsDoneIn: final ? {} : runner.botThinkTimes(),
        slots: this.slots(),
        ...(watching ? { watching: true } : {}),
        // This move's clock and the time control's increment (the clock vote sets both), for the clock on screen.
        moveClock: runner.moveClock(),
        increment: runner.incrementNow(),
        // (Extra time, once it won: this player's extra 30 s left.)
        ...(this.settings.crowdExtraTime && inRound.has(h.id) ? { extras: runner.extraTimesLeft(h.id) } : {}),
        ...(bossNow ? { boss: bossNow } : {}),
      });
      if (final) this.send(h.id, { t: "final", final: runner.finalView()!, standings: st, slots: this.slots() }, !inRound.has(h.id));
      else if (!alive.has(h.id) && !watching) this.sendSpectate(h.id);
    }
    // (A refereed match: this turn's scores asked of the engine server now, while the player thinks; refereeAsk.)
    if (this.refereed()) this.refereeAsk();
    if (this.judging()) this.planJudges(key, crowd && !final);
    // (Not in a refereed match: the device scores nothing there, so it's asked to search nothing ahead.)
    else if (this.r.hostId && !this.refereedNow()) {
      // (With the boards after Sawyer's Saw Swap the judge looks at: the scoring job's `swap`.)
      const swap = runner.judgeAfter();
      const fens = [...[...runner.groups.keys()].map((id) => runner.boards.get(id)!.fen), ...Object.values(swap)];
      const skills = new Map(this.r.bots.map((b) => [b.id, b.skill]));
      const ids = [...runner.groups.values()][0] ?? [];
      // Crowd: the host decides the bots' picks now, so everyone who has picked can watch them come in.
      const barred = runner.boss?.barred;
      const plan =
        crowd && !final
          ? {
              key,
              fen: fens[0]!,
              bots: ids.filter((id) => skills.has(id)).map((id) => ({ id, skill: skills.get(id)!, powerUps: runner.player(id).powerUps })),
              ...(barred ? { barred } : {}),
              ...(runner.boss && runner.crowdAllowed() ? { allowed: runner.crowdAllowed()! } : {}),
              ...(runner.fireBurn().length ? { burn: runner.fireBurn() } : {}),
              ...(runner.raceJob() ? { race: runner.raceJob()! } : {}),
              ...(Object.keys(swap).length ? { swap } : {}),
              ...(runner.trainJob() ? { train: runner.trainJob()! } : {}),
              ...(runner.combJob() ? { comb: runner.combJob()! } : {}),
            }
          : undefined;
      this.send(this.r.hostId, { t: "prefetch", fens, ...(plan ? { plan } : {}) }, false);
    }
    if (!playing.length) {
      // Only bots this round: in the final a bot "thinks" for its recorded time first; in Crowd the watching team sees
      // the vote come in for a few seconds.
      if (botsOnly) return this.setTimer("lock", deadline);
      if (!final) return this.lock();
      const mover = [...runner.groups.values()][0]![0]!;
      return this.setTimer("lock", this.io.now() + Math.min(6000, Math.max(1500, runner.botThinkTimes()[mover] ?? 2500)));
    }
    // (Dash's clock tap or stall skit, each once a battle: his beats timed here on this move's clock, if one comes on this move.)
    const stall = runner.boss ? runner.stallPlan(playing[0]!.id) : null;
    if (stall) this.r.round.stall = { plan: stall, next: nextBeat(stall, {})?.beat };
    this.armRound();
  }

  /** The round's timer: its stall beat still to come (Dash's), when the move's clock reaches it; else its lock at the deadline. */
  private armRound() {
    const round = this.r.round!;
    const st = round.stall;
    const nb = st?.next ? nextBeat(st.plan, st) : null;
    if (nb) {
      let at = round.startedAt + nb.at;
      for (const w of this.frozenWindows(round)) if (w.at < at) at += w.until - w.at;
      if (at < round.deadline) return this.setTimer("stall", at);
    }
    this.setTimer("lock", round.deadline + this.settings.lateGraceMs);
  }

  /** The windows the move clock stood still this round: the King's strike and Dash's stall beats, in order. */
  private frozenWindows(round: NonNullable<LobbyRecord["round"]>): { at: number; until: number }[] {
    return [round.strike, round.stall?.slam, round.stall?.fake].filter((w): w is { at: number; until: number } => !!w).sort((a, b) => a.at - b.at);
  }

  /**
   * The Hidden Boss's phase 2 online: his fall (with `toPhase2`: his phase change next, not the results), then bosses/recluse.ts
   * runs the rest. The boards: those who fought him (his room's four in seat order; the Crowd final's top 4), fresh bots for any
   * board still empty.
   */
  private startPhase2(mates: { id: string; name: string }[]) {
    const runner = this.runner!;
    const seats = this.r.party?.seats;
    const order = seats ? [...mates].sort((a, b) => (seats[a.id] ?? 99) - (seats[b.id] ?? 99)) : mates;
    const players = order.slice(0, RECLUSE_PHASE2.boards);
    while (players.length < RECLUSE_PHASE2.boards) {
      const bot = this.freshBot();
      this.r.bots.push(bot);
      players.push({ id: bot.id, name: bot.name });
    }
    this.r.winForm = undefined;
    runner.bossForceWin = false;
    this.r.phase = "boss";
    const p2 = recluseLobby.begin(this.phase2Lobby, {
      players,
      from: runner.boards.get(runner.state.boards[0]!)!.fen,
      seed: runner.state.boss?.powers?.seed ?? Math.floor(this.rng() * 2 ** 32),
      win: !!this.settings.bossWinTest,
      ...(this.settings.cutsceneHoldMs ? { holdMs: this.settings.cutsceneHoldMs } : {}),
    });
    // (Who takes the boards, so their leave confirm says it's a loss from his fall on: the review of #677, m3.)
    this.broadcast({ ...this.bossMessage(p2.cutAt, { fall: true }), toPhase2: true, phase2Boards: players.map((x) => x.id) } as Outgoing);
  }

  /** Every board slot, for the strip of tiny boards. */
  private slots() {
    return boardSlots(this.runner!.boards, this.runner!.state.boards);
  }

  /**
   * The 50 v 50 rework (C3; the design's rule 8, Eric, Nov 16: "make sure there's a spectate option"): a player cut watches the
   * game to its end as the team not picking does, the live board, the picks coming in and each reveal, until they leave. Before
   * it (and in every other mode) a player out got the boards and standings only (sendSpectate).
   */
  private spectatorsWatch(): boolean {
    return this.settings.mode === "crowd" && !this.settings.raid && !!this.settings.crowdCuts?.length;
  }

  private sendSpectate(id: string) {
    if (!this.runner) return;
    this.send(
      id,
      {
        t: "spectate",
        boards: this.runner.state.boards.map((b) => netBoard(this.runner!.boards.get(b)!)),
        standings: this.standings(),
        stage: this.runner.state.stage,
        round: this.runner.state.round,
        slots: this.slots(),
      },
      false,
    );
  }

  /** Boss battle: this player called the King to play this move instead of picking. */
  private called(playerId: string): boolean {
    return !!this.r.round?.kingCalls?.[playerId];
  }

  /** This player's turn is over this round: they picked, called the King, or ran out of tries in Hollow's dark. */
  private doneThisRound(playerId: string): boolean {
    const round = this.r.round;
    return !!round && (!!round.picks[playerId] || this.called(playerId) || round.darkOut?.[playerId] !== undefined);
  }

  /**
   * Boss battle: a call for the King's strike. When enough have called he strikes now: everyone sees it, the
   * move clock stands still while he does (every deadline, and every bot still thinking, moves back by that
   * long), and then the move goes on.
   */
  private callStrike(playerId: string) {
    const round = this.r.round!;
    const runner = this.runner!;
    const now = this.io.now();
    if (round.kingStrikes?.[playerId] || round.strike || now < round.startedAt - 500 || now > round.deadline) return;
    // (Not during Dash's stall beat: his skit has the clock stopped.)
    if ([round.stall?.slam, round.stall?.fake].some((w) => w && now >= w.at && now < w.until)) return;
    (round.kingStrikes ??= {})[playerId] = true;
    runner.kingStrikers = new Set(Object.keys(round.kingStrikes));
    const { struck, calls } = runner.callStrike(playerId);
    const crowd = ([...runner.groups.values()][0] ?? []).length;
    const needed = Math.floor(crowd / 2) + 1;
    if (!struck) {
      for (const h of this.roundHumans()) this.send(h.id, { t: "strike", key: round.key, calls, needed }, false);
      return;
    }
    this.struckNow(calls, needed);
  }

  /** The strike on this turn as `id` sees it: also sent again after the turn to someone back in it (resendPhase). */
  private strikeMessage(round: NonNullable<LobbyRecord["round"]>, id: string): Outgoing {
    const { at, until, calls = 1, needed = 1 } = round.strike!;
    return { t: "strike", key: round.key, calls, needed, at, until, deadline: round.deadlines[id] ?? round.deadline, charges: this.runner?.boss?.kingCharges };
  }

  /** The God King strikes now (a Strike called by enough of the crowd, or an Extra Strike used): the move's clocks wait for it, and everyone sees it. */
  private struckNow(calls: number, needed: number) {
    const round = this.r.round!;
    const now = this.io.now();
    const ms = kingStrikeMs(this.settings);
    round.strike = { at: now, until: now + ms, calls, needed };
    // (Dash's stall beats still to come wait for a later move: never after the King's strike on the same move.)
    if (round.stall) round.stall.next = undefined;
    // (The battle's one clock never stops, not even for his strike (Eric, Dec 21: "a timer that never stops running").)
    const paused = this.runner?.matchClockEndsAt() === null ? ms : 0;
    round.deadline += paused;
    for (const id of Object.keys(round.deadlines)) round.deadlines[id]! += paused;
    for (const [id, at] of Object.entries(round.botsDoneIn ?? {})) if (round.startedAt + at > now) round.botsDoneIn![id] = at + ms;
    // (Only those in the round see the move's clock: nobody watches a boss battle from outside it (`deal()` puts everyone left in
    // the round; a cut player watches only in the 50 v 50 rework, which meets no boss). Should that change, they need the moved
    // deadline too: docs/decisions/2026-11-17-dash-pause-watchers.md.)
    for (const h of this.roundHumans()) {
      this.send(h.id, this.strikeMessage(round, h.id), false);
    }
    this.sendTally();
    this.setTimer("lock", round.deadline + this.settings.lateGraceMs);
  }

  /**
   * A Battle Tower floor's Dice Block rolled by a member on their turn (Dec 6; chess tower-dice.ts): on their own clock, as a call of the
   * God King is (not during the King's strike or Dash's stall beats); their account's Dice Block, once a floor, never in check (the
   * runner's rollDice draws it from the floor's dice seed and keeps it). The turn as dealt is set aside at once (nobody's pick stands:
   * the board is about to change; the room leaves "play" now, so no pick can lock it meanwhile), and the round begins again: the roll
   * lands as the runner's step (asked of the host, nextRound's requestStep), then the turn is dealt afresh with its full clock. The roll
   * is used as it's drawn (takeItemUses).
   */
  private rollDice(playerId: string, key: string) {
    const round = this.r.round;
    const runner = this.runner;
    if (this.r.phase !== "play" || !round || round.key !== key || !runner?.boss || !runner.player(playerId)?.alive || !this.settings.towerItems?.length) return;
    const now = this.io.now();
    if (now > (round.deadlines?.[playerId] ?? round.deadline) + this.settings.lateGraceMs || now < round.startedAt - 500) return;
    if ([round.strike, round.stall?.slam, round.stall?.fake].some((w) => w && now >= w.at && now < w.until)) return;
    const uid = this.r.accounts?.[playerId];
    if (!uid || !runner.rollDice(uid)) return;
    this.chargeTurn(round, now);
    this.nextRound();
  }

  /**
   * A Battle Tower floor's item used from the God King's menu by a member on their turn (v2, Dec 7; chess tower-uses.ts): as a roll of the
   * Dice Block is (their own clock, not during the King's strike or Dash's stall beats; their account's item, once a floor). Extra Strike
   * plays as the Strike does (callStrike, free: the move goes on); every other one sets the turn as dealt aside and begins it again with
   * the item in (nextRound: Freeze's and Roadblock's holds land as its step). Used as it's used (takeItemUses).
   */
  private useItem(playerId: string, key: string, item: unknown) {
    const round = this.r.round;
    const runner = this.runner;
    if (typeof item !== "string" || this.r.phase !== "play" || !round || round.key !== key || !runner?.boss || !runner.player(playerId)?.alive || !this.settings.towerItems?.length) return;
    const now = this.io.now();
    if (now > (round.deadlines?.[playerId] ?? round.deadline) + this.settings.lateGraceMs || now < round.startedAt - 500) return;
    if ([round.strike, round.stall?.slam, round.stall?.fake].some((w) => w && now >= w.at && now < w.until)) return;
    const uid = this.r.accounts?.[playerId];
    if (!uid) return;
    if (item === "extra-strike") {
      // (The Strike, free: everyone sees him strike, and the move's clocks wait for it, as a called Strike's do.)
      if (round.strike || now > round.deadline || !runner.useTowerItem(uid, item, playerId)) return;
      return this.struckNow(1, Math.floor(([...runner.groups.values()][0] ?? []).length / 2) + 1);
    }
    if (item === CRYSTAL_BALL) {
      // (The Crystal Ball (v2, Dec 7, phase C): kept used for this member's move now (helped: no best-move ticket that turn for anyone,
      // the runner's helpedTurn; at most TOWER_SHOP.helpedMax a floor, whatever is sent), and only they're told, so only their device
      // shows the lines. Not once their pick is in. The turn goes on as it is, its clock too.)
      // (Refused, they alone are told (`used: false`, Dec 7): their device then says it can't be used now, as solo does, so a tap never
      // does nothing; e.g. after a reconnect in the same turn their menu shows the ball live though their pick is in.)
      if (this.doneThisRound(playerId) || !runner.useTowerItem(uid, item, playerId)) return this.send(playerId, { t: "crystal", key: round.key, used: false }, false);
      this.send(playerId, { t: "crystal", key: round.key }, false);
      return;
    }
    if (!runner.useTowerItem(uid, item, playerId)) return;
    this.chargeTurn(round, now);
    this.nextRound();
  }

  /**
   * The turn set aside for an item or a roll: the time spent on it so far (thinkTime, to its deadline) comes off the bank first (the team's
   * one bank in a party; the runner's chargeTurn), as solo's dealAgain does, so a used item never gives it back (the review of #1318, m4).
   */
  private chargeTurn(round: NonNullable<LobbyRecord["round"]>, now: number) {
    this.runner?.chargeTurn(this.thinkTime(round, Math.min(now, round.deadline)));
  }

  /** Time spent on this move so far (or up to `upTo`), leaving out the King's strike and Dash's stall beats. */
  private thinkTime(round: NonNullable<LobbyRecord["round"]>, upTo: number): number {
    const frozen = this.frozenWindows(round).reduce((t, w) => t + Math.max(0, Math.min(upTo, w.until) - w.at), 0);
    return Math.max(0, upTo - round.startedAt - frozen);
  }

  /**
   * A player's first premove (chess.com's: a move made ahead on their board while it isn't their turn), told ahead of
   * their next turn so fair play can tell a premove from a fast move without trusting the app. Fair play's rule: a pick is
   * marked a premove only if the server had that move before any browser could know the position it's played in. So
   * it's kept only while they can't pick (no round open in which they still have to), under the seal of the moment
   * (`premoveSeal`); the round they next pick in takes it as it opens only if a seal has come since (`takePremoves`): told
   * before the step that decided the last of that position (the boss's step asked of the host, the other team's or
   * mover's round opening, its picks live to watchers). Then a pick that plays it, says so, and comes within
   * FAIRPLAY.signals.premoveMs of the clock's start is marked, and fair play leaves only its time out of timing. One that
   * misses any of that is timed as any pick, never held against anyone. Null: no premove now.
   */
  private premoveAhead(playerId: string, move: unknown) {
    if (!this.human(playerId) || this.r.phase === "results") return;
    if (move !== null && (typeof move !== "string" || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move))) return;
    const round = this.r.round;
    if (this.r.phase === "play" && round && round.deadlines[playerId] !== undefined && !this.doneThisRound(playerId)) return;
    const kept = { ...this.r.premoves };
    if (move === null) delete kept[playerId];
    else kept[playerId] = { move, seal: this.r.premoveSeal ?? 0 };
    this.r.premoves = Object.keys(kept).length ? kept : undefined;
  }

  /**
   * Fair play's premove seal goes up: the next position starts to be knowable to a browser from now (a round opening, a
   * boss step asked of the host or played). A premove told from now on can't count for that position (takePremoves).
   */
  private sealPremoves() {
    this.r.premoveSeal = (this.r.premoveSeal ?? 0) + 1;
  }

  /**
   * The premoves told ahead by those picking in the round now opening: each counts if it was told under an older seal
   * than now, before the last of this position was knowable (premoveAhead); the rest are dropped. The others' wait for
   * their own turn.
   */
  private takePremoves(ids: readonly string[]): Record<string, string> | null {
    const kept = { ...this.r.premoves };
    const seal = this.r.premoveSeal ?? 0;
    const taken: Record<string, string> = {};
    for (const id of ids) {
      const p = kept[id];
      if (p === undefined) continue;
      if (p.seal < seal) taken[id] = p.move;
      delete kept[id];
    }
    this.r.premoves = Object.keys(kept).length ? kept : undefined;
    return Object.keys(taken).length ? taken : null;
  }

  private pick(playerId: string, key: string, move: string, away?: unknown, premove?: unknown) {
    const round = this.r.round;
    // (A party: a member may change their pick until the turn resolves, the last pick ending it.)
    const again = !!this.r.party && !!round?.picks[playerId] && !this.called(playerId);
    if (this.r.phase !== "play" || !round || round.key !== key || (this.doneThisRound(playerId) && !again)) return;
    const now = this.io.now();
    // (Extra time: a pick after the move's time ran out counts while their next extra 30 s runs: extraStarted.)
    const deadline = now > (round.deadlines?.[playerId] ?? round.deadline) + this.settings.lateGraceMs ? this.extraStarted(playerId, now) : (round.deadlines?.[playerId] ?? round.deadline);
    if (now > deadline + this.settings.lateGraceMs) return; // Late picks count as a miss.
    if (now < round.startedAt - 500) return; // Before the clock starts.
    const board = this.runner?.boardOf(playerId);
    if (!board || !legalMoves(board.fen).includes(move)) return;
    // Boss battle: only a move allowed this turn (a power's limits; the move the God King took back can't be picked).
    const allowed = this.runner?.boss ? this.runner.crowdAllowed() : null;
    if (allowed && !allowed.includes(move)) return;
    const thinkMs = Math.min(this.thinkTime(round, now), this.thinkTime(round, deadline));
    // (A premove: told before any browser could know this position, this very move, and made at once. See premoveAhead.)
    const premoved = premove === true && round.premoved?.[playerId] === move && thinkMs <= FAIRPLAY.signals.premoveMs;
    if (this.r.party && round.firstPickAt === undefined) round.firstPickAt = now;
    round.picks[playerId] = {
      move,
      thinkMs,
      ...(typeof away === "number" && away > 0 ? { away: Math.min(50, Math.round(away)) } : {}),
      ...(premoved ? { premove: true as const } : {}),
    };
    this.broadcast({ t: "moved", key, playerId }, false);
    this.sendTally();
    if (this.roundDone()) this.lock();
  }

  /**
   * The Crowd bots' early picks as sent (everyone sees them as the bots' live votes): only this round's picking bots, each
   * a move allowed on the board; anything else is dropped (that bot picks with the scoring, as without a plan).
   */
  private cleanBotPlan(picks: unknown, powerUps: unknown): { picks: Record<string, string>; powerUps: string[] } {
    const runner = this.runner!;
    const [boardId, ids] = [...runner.groups.entries()][0] ?? [0, []];
    const bots = new Set(ids.filter((id) => this.r.bots.some((b) => b.id === id)));
    const fen = runner.boards.get(boardId)?.fen;
    const barred = runner.boss?.barred;
    const legal = new Set(fen ? ((runner.boss && runner.crowdAllowed(boardId)) || legalMoves(fen).filter((m) => m !== barred)) : []);
    const clean = Object.entries(isRecord(picks) ? picks : {}).filter((e): e is [string, string] => bots.has(e[0]) && typeof e[1] === "string" && legal.has(e[1]));
    const used = Array.isArray(powerUps) ? powerUps.filter((id): id is string => typeof id === "string" && bots.has(id)) : [];
    return { picks: Object.fromEntries(clean), powerUps: [...new Set(used)] };
  }

  /** The picks so far this round, to everyone who may see them (`only`: to them alone, if they may). */
  private sendTally(only?: string) {
    const round = this.r.round;
    const runner = this.runner;
    if (!round || !runner || this.settings.mode !== "crowd" || runner.final) return;
    const picks: LivePick[] = [
      ...Object.entries(round.picks).map(([playerId, p]) => ({ playerId, move: p.move, at: round.startedAt + p.thinkMs })),
      ...Object.entries(round.botPlan?.picks ?? {}).map(([playerId, move]) => ({ playerId, move, at: round.startedAt + (round.botsDoneIn?.[playerId] ?? 0) })),
    ];
    const playing = new Set(this.roundHumans().map((h) => h.id));
    const tally: Outgoing = { t: "tally", key: round.key, picks };
    for (const h of this.r.humans) {
      if (only && h.id !== only) continue;
      const alive = runner.player(h.id)?.alive;
      // (A party sees its teammates' picks as they happen, before picking too: Eric, Oct 30.)
      if ((!alive && !this.spectatorsWatch()) || (playing.has(h.id) && !this.doneThisRound(h.id) && !this.r.party)) continue;
      this.send(h.id, tally, false);
    }
  }

  /** A power-up: the player's browser shows the engine's top moves; the server just counts it. */
  private powerUp(playerId: string, key: string) {
    const round = this.r.round;
    if (this.r.phase !== "play" || !round || round.key !== key || this.doneThisRound(playerId) || !this.runner) return;
    if (this.io.now() < round.startedAt - 500) return;
    const p = this.runner.state.players.find((x) => x.id === playerId);
    if (!p?.alive || !(p.practice || p.powerUps > 0)) return;
    (round.powerUps ??= {})[playerId] = true;
  }

  /**
   * Crowd 50 v 50's Extra time (CROWD_MIDGAME): the deadline `playerId` has by `now`, their extra 30 s that started since the move's
   * time ran out (extraTimeAt; both may go on one move) recorded on the round. Only someone here, who hasn't picked, with extras left.
   * Counted from the moment a late pick would be refused (their deadline and the grace), as everywhere else.
   */
  private extraStarted(playerId: string, now: number): number {
    const round = this.r.round!;
    const runner = this.runner!;
    const own = round.deadlines[playerId];
    // (Only a player of this turn who's still in: a pick from anyone else (the side not moving, someone cut) never starts one, even
    // when it comes in before a late lock: the review of #1186, S4.)
    if (own === undefined || !runner.player(playerId)?.alive) return own ?? round.deadline;
    const had = round.extra?.[playerId] ?? 0;
    const extraMs = (this.settings.crowdMidgame?.extraSeconds ?? 30) * 1000;
    const base = own - had * extraMs;
    const left = runner.extraTimesLeft(playerId);
    if (!left || this.doneThisRound(playerId) || !this.r.humans.find((h) => h.id === playerId)?.connected) return base + had * extraMs;
    const { used, until } = extraTimeAt(base, left, now - this.settings.lateGraceMs, extraMs);
    if (used <= had) return base + had * extraMs;
    round.extra = { ...(round.extra ?? {}), [playerId]: used };
    round.deadlines[playerId] = until;
    round.deadline = Math.max(round.deadline, until);
    this.broadcast({ t: "extraTime", key: round.key, playerId, until, left: left - used }, false);
    return until;
  }

  /**
   * Back mid-turn: the Extra time already running on it, told again after the round's own message (which has the move's first
   * deadline), so the board's timer and "Knightowl is on extra time" come back (the review of #1186, N7).
   */
  private resendExtraTime(playerId: string) {
    const round = this.r.round;
    if (this.r.phase !== "play" || !round?.extra || !this.runner) return;
    for (const [id, used] of Object.entries(round.extra)) {
      if (!this.doneThisRound(id)) this.send(playerId, { t: "extraTime", key: round.key, playerId: id, until: round.deadlines[id]!, left: this.runner.extraTimesLeft(id) - used }, false);
    }
  }

  /** The round's lock came with someone still on (or starting) Extra time: the lock moves to the latest deadline. True if it did. */
  private extendForExtraTime(): boolean {
    const round = this.r.round!;
    if (!this.settings.crowdExtraTime) return false;
    const now = this.io.now();
    for (const h of this.roundHumans()) this.extraStarted(h.id, now);
    const latest = Math.max(...Object.values(round.deadlines));
    if (latest + this.settings.lateGraceMs <= now) return false;
    round.deadline = latest;
    this.armRound();
    return true;
  }

  /**
   * Picks are locked: ask the host's browser to score every board. Not during Dash's fake move (his stall skit's last beat): a
   * round done in its hold (its last pick landing then, or the last person it waits for leaving) locks as it ends, so the reveal
   * never cuts "Nahh, jk bro" short (the review of #770, 5). The deadline is always after it (moved back by its length).
   */
  private lock() {
    if (!this.runner || !this.r.round || this.r.phase !== "play") return;
    const fake = this.r.round.stall?.fake;
    if (fake && this.io.now() < fake.until) return this.setTimer("lock", fake.until);
    // (Extra time: someone here who hasn't picked goes on with their next extra 30 s; the board waits for them alone.)
    if (!this.roundDone() && this.extendForExtraTime()) return;
    // (The battle's one clock out and no move in: lost on time now, with nothing to score.)
    const clockEnd = this.runner.matchClockEndsAt();
    if (clockEnd !== null && this.io.now() >= clockEnd && !this.r.humans.some((h) => this.doneThisRound(h.id))) {
      this.missedAsLost();
      return this.matchClockEnd();
    }
    // (As much for the bank of any boss battle: a party's, Santa's match. Dec 24.)
    if (this.runner.boss && this.io.now() >= this.r.round.deadline && !this.r.humans.some((h) => this.doneThisRound(h.id)) && this.runner.loseOnTime(!!this.r.party)) {
      this.missedAsLost();
      return this.lostOnTime();
    }
    if (this.r.round.extra) this.runner.spendExtraTimes(this.r.round.extra);
    this.r.phase = "scoring";
    // (Each person's own moves (XP's minimum and the daily reward's, boss tokens, the Welcome Crate): every turn they took, a pick
    // that went in, a call for the God King to play it, or Hollow's dark ended at their last wrong try; never a missed turn. Eric,
    // Nov 21: a turn the God King played for you is yours. Core's ownMoves counts the same on a device.)
    for (const h of this.r.humans) {
      if (!this.r.round.picks[h.id]?.move && !this.called(h.id) && this.r.round.darkOut?.[h.id] === undefined) continue;
      (this.r.picked ??= {})[h.id] = (this.r.picked?.[h.id] ?? 0) + 1;
      // (XP: their time in the match runs to their last move that went in; watching after it adds nothing.)
      (this.r.pickedAt ??= {})[h.id] = this.io.now();
    }
    // (A party: the turn's length comes out of the team's one bank, up to the clock's end. On the battle's one clock, whatever the clock
    // has run, the King's strike too: the runner's matchClockSpent.)
    if (this.r.party) {
      const upTo = Math.min(this.io.now(), this.r.round.deadline);
      this.r.round.teamMs = this.runner.matchClockEndsAt() !== null ? this.runner.matchClockSpent(upTo) : this.thinkTime(this.r.round, upTo);
    }
    const skills = new Map(this.r.bots.map((b) => [b.id, b.skill]));
    const jobs: ScoreJob[] = [...this.runner.groups.entries()].map(([boardId, ids]) => ({
      boardId,
      fen: this.runner!.boards.get(boardId)!.fen,
      humanPicks: Object.fromEntries(ids.filter((id) => !skills.has(id)).map((id) => [id, this.r.round!.picks[id]?.move ?? null])),
      bots: ids
        .filter((id) => skills.has(id))
        .map((id) => ({ id, skill: skills.get(id)!, powerUps: this.runner!.player(id).powerUps })),
      ...(this.r.round!.botPlan ? { botPlan: this.r.round!.botPlan.picks, botPlanPowerUps: this.r.round!.botPlan.powerUps } : {}),
      ...(this.runner!.boss?.barred ? { barred: this.runner!.boss.barred } : {}),
      ...(this.runner!.boss && this.runner!.crowdAllowed(boardId) ? { allowed: this.runner!.crowdAllowed(boardId)! } : {}),
      ...(this.runner!.fireBurn().length ? { burn: this.runner!.fireBurn() } : {}),
      ...(this.runner!.raceJob() ? { race: this.runner!.raceJob()! } : {}),
      ...(Object.keys(this.runner!.judgeAfter(boardId)).length ? { swap: this.runner!.judgeAfter(boardId) } : {}),
      ...(this.runner!.trainJob() ? { train: this.runner!.trainJob()! } : {}),
      ...(this.runner!.combJob() ? { comb: this.runner!.combJob()! } : {}),
    }));
    // Close calls that can decide the cut are re-checked first.
    const bubble = this.cutPriority();
    for (const j of jobs) {
      const priority = [...new Set(Object.entries(j.humanPicks).flatMap(([id, m]) => (m && bubble.has(id) ? [m] : [])))].sort();
      if (priority.length) j.priority = priority;
    }
    this.r.scoreRequest = { key: this.r.round.key, jobs };
    this.broadcast({ t: "locked", key: this.r.round.key }, false);
    // Many judges: two devices score each board, and the lobby compares their answers.
    // (Old second opinions nobody gave, before the round's judges are drawn: a strike can bench one.)
    this.refereesOver(REFEREE_KEPT_MS);
    if (this.judging()) return this.startJudging();
    // (A refereed match: the turn's scores are the engine server's, never a device's; refereeLock.)
    if (this.refereed() && this.refereeLock()) return;
    const host = this.hostNow();
    this.setHost(host);
    if (host) this.askHost(host);
    this.setTimer("scoreTimeout", this.io.now() + SCORE_TIMEOUT_MS);
  }

  /**
   * The host didn't answer the round's score request in its window: the request goes to another device, with a window of its own. The
   * miss is kept (LobbyRecord.hostMissed) until that device answers a request: pickHost asks devices that haven't missed first, now
   * and in the rounds to come. So a device that never answers costs everyone one window, once, and can't stay the host. The request
   * is asked JUDGES.hostAsks times at most (scoreAsks); then, or with nobody else to ask, the round is scored as nobody could. Before,
   * two devices that never answer handed it back and forth forever and the round never ended. A miss is never a fair-play note.
   */
  private scoreTimeout() {
    if (this.r.phase !== "scoring" || !this.r.scoreRequest) return;
    // (A refereed match's turn out to the engine server: in yet, tried again, or no result.)
    if (this.r.refScore?.lockedAt) return this.refereeStep();
    const silent = this.r.hostId;
    // (A device gone isn't noted: its going moved hosting already, where anyone else could host.)
    if (silent && this.human(silent)?.connected && !this.r.hostMissed?.includes(silent)) (this.r.hostMissed ??= []).push(silent);
    const asks = this.r.scoreAsks ?? 1;
    const next = asks < this.jcfg.hostAsks ? this.pickHost(silent) : null;
    if (silent) console.log(`lobby ${this.r.code}: host ${silent} (${this.nameOf(silent)}) didn't answer round ${this.r.scoreRequest.key}'s score request in its window (ask ${asks} of ${this.jcfg.hostAsks})`);
    if (next && next !== silent) {
      this.r.scoreAsks = asks + 1;
      this.setHost(next);
      this.askHost(next, true);
      this.setTimer("scoreTimeout", this.io.now() + SCORE_TIMEOUT_MS);
      return;
    }
    // Nobody can score: treat every pick as equal so the match can go on.
    console.log(`lobby ${this.r.code}: nobody scored round ${this.r.scoreRequest.key}: every pick scored the same`);
    // (No device's numbers stand behind the round: the match pays as a solo game, as when the host scores one alone (scores). Before, a
    // lone device that never answered had every round scored the same, its bots picking at random, and the match paid as checked: the
    // follow-ups of #1453, Dec 17.)
    this.unvouch(NOBODY_ROUND);
    const boards: BoardScore[] = this.r.scoreRequest.jobs.map((j) => {
      const legal = legalMoves(j.fen);
      const botPicks = Object.fromEntries(j.bots.map((b) => [b.id, legal[Math.floor(this.rng() * legal.length)]!]));
      const moves = [...Object.values(j.humanPicks).filter((m): m is string => !!m), ...Object.values(botPicks)];
      return {
        boardId: j.boardId,
        bestMove: moves[0] ?? legal[0]!,
        bestExpected: 0.5,
        expectedAfter: Object.fromEntries([...moves, legal[0]!].map((m) => [m, 0.5])),
        botPicks,
        botThinkMs: Object.fromEntries(j.bots.map((b) => [b.id, 5000])),
      };
    });
    this.applyScores(boards);
  }

  /**
   * The round's score request to a host, told whether the engine server re-checks its close calls (kept on the request: lobby-do.ts).
   * Told so once, it stays so for the round: its first answer, without a re-check of its own, may be the one that comes in. `took`: it
   * takes the scoring over, with a window of its own.
   */
  private askHost(host: string, took = false) {
    const asked = this.r.scoreAsked ?? { host, took: [], told: [] };
    const add = (ids: string[], on: boolean) => (on && !ids.includes(host) ? [...ids, host] : ids);
    const server = asked.told.includes(host) || this.serverRechecks(host);
    this.r.scoreAsked = { host, took: add(asked.took, took), told: add(asked.told, server) };
    const req = this.r.scoreRequest!;
    if (server) req.serverRecheck = true;
    else delete req.serverRecheck;
    this.io.send(host, { t: "scoreRequest", ...req });
  }

  /**
   * The engine server couldn't re-check the host's close calls (lobby-do.ts): the round stands on its numbers in hand, and a host fast
   * enough does its own from the next round (serverRechecks), till the day's searches start again (`refused`) or the rest is over.
   */
  hostUnchecked(refused: boolean) {
    if (refused) this.jr.rechecksSpent = utcDay(this.io.now());
    else this.rest("recheck");
  }

  private scores(playerId: string, key: string, boards: BoardScore[]) {
    if (this.r.phase !== "scoring" || playerId !== this.r.hostId || this.r.scoreRequest?.key !== key || this.r.judges?.tasks) return;
    // (A refereed match's turn out to the engine server: a device's scores aren't heard.)
    if (this.r.refScore?.lockedAt) return;
    // (One device scored the round, its bots' picks too: the match pays as a solo game does.)
    this.unvouch("the host scored a round alone");
    // (It answered: a request it didn't answer before is forgotten, hostMissed.)
    if (this.r.hostMissed) this.r.hostMissed = this.r.hostMissed.filter((id) => id !== playerId);
    this.noteHostFaults(playerId, boards);
    this.applyScores(boards);
  }

  /**
   * The host's boards that don't hold together (hostBoardOk; one left out counts too), each scored as nobody could (applyScores): the
   * round is noted against the host (LobbyRecord.hostFaults). At JUDGES.hostFaultRounds the next round goes to another device (hostNow),
   * and the notes reach its account's fair-play record with its result (lobby-do.ts writeResult): a watch case, a person looks.
   */
  private noteHostFaults(host: string, boards: readonly BoardScore[]) {
    const byBoard = new Map(boards.map((b) => [b.boardId, b]));
    const bad = this.r.scoreRequest!.jobs.filter((job) => !hostBoardOk(job, byBoard.get(job.boardId))).map((job) => job.boardId);
    if (!bad.length) return;
    const notes = ((this.r.hostFaults ??= {})[host] ??= []);
    if (notes.length < 5) notes.push(`round ${this.r.scoreRequest!.key}: the host's scores for board${bad.length > 1 ? "s" : ""} ${bad.join(", ")} didn't hold together`);
    if (notes.length === this.jcfg.hostFaultRounds) console.log(`lobby ${this.r.code}: host ${host} (${this.nameOf(host)}) passed over: ${notes.length} rounds of scores that don't hold together`);
  }

  /** Something in this match stood on one device's word alone (LobbyRecord.unvouched): noted once, with the first reason. */
  private unvouch(why: string) {
    if (this.r.unvouched || !this.runner) return;
    this.r.unvouched = why;
    console.log(`lobby ${this.r.code}: one device's word alone (${why}): results pay as a solo game's`);
    // (The match no longer counts for ranks: the lobby says so now, so Resign's cost line goes at once. Review of #1274, M1.)
    this.tellLobby();
  }

  /** `alone`: boards scored on one judge's answer alone this round (no fair-play evidence from them: noteFair). */
  private applyScores(boards: BoardScore[], judged = false, alone: ReadonlySet<number> = new Set()) {
    const runner = this.runner!;
    const round = this.r.round!;
    runner.kingCallers = new Set(Object.keys(round.kingCalls ?? {}));
    const byBoard = new Map(boards.map((b) => [b.boardId, b]));
    // (Fair play: the move before each position, for recaptures; the boards move on in finishRound.)
    const lastMoves = new Map(this.r.scoreRequest!.jobs.map((j) => [j.boardId, runner.boards.get(j.boardId)?.lastMove ?? null]));
    const results = this.r.scoreRequest!.jobs.map((job) => {
      // (The host's: checked as a judge's are. A board that doesn't hold together is scored as nobody could: all the same.)
      const sent = byBoard.get(job.boardId);
      const s = judged || hostBoardOk(job, sent) ? sent : undefined;
      if (sent && !s) console.log(`host scores for board ${job.boardId} in ${this.r.code} don't hold together: every pick scored the same`);
      const ids = runner.groups.get(job.boardId)!;
      const picks: Record<string, string | null> = { ...job.humanPicks };
      // (Boss battle: no bot plays a move that isn't allowed, nor the move the God King took back.)
      const legal = job.allowed ?? legalMoves(job.fen).filter((m) => m !== job.barred);
      for (const b of job.bots) {
        const m = s?.botPicks[b.id];
        picks[b.id] = m && legal.includes(m) ? m : legal[0]!;
        if (s?.botPowerUps?.includes(b.id)) runner.setBotPowerUp(b.id);
      }
      const bestExpected = s?.bestExpected ?? 0.5;
      const expectedAfter: Record<string, number> = { ...(s?.expectedAfter ?? {}) };
      // (No scores for the board, the host's not holding together: every pick counts the same.)
      for (const m of Object.values(picks)) if (m && expectedAfter[m] === undefined) expectedAfter[m] = bestExpected;
      const bestMove = s?.bestMove && legal.includes(s.bestMove) ? s.bestMove : legal[0]!;
      if (expectedAfter[bestMove] === undefined) expectedAfter[bestMove] = bestExpected;
      // (The host's replies and mates from the same searches: what a blunder loses, for the God King's Last Stand.)
      // (Sawyer's Saw Swap: the moves that set it off, scored after it; the runner takes only the ones it finds set it off.)
      return runner.resolveBoard(job.boardId, ids, picks, {
        bestMove,
        bestExpected,
        expectedAfter,
        ...(isRecord(s?.replies) ? { replies: s.replies } : {}),
        ...(isRecord(s?.mates) ? { mates: s.mates } : {}),
        ...(isRecord(s?.swapped) ? { swapped: s.swapped } : {}),
      });
    });
    const think = Object.fromEntries(Object.entries(round.picks).map(([id, p]) => [id, p.thinkMs]));
    // A miss uses the whole of the player's time for the move (out of tries in Hollow's dark: the time until then).
    for (const h of this.roundHumans()) think[h.id] ??= round.darkOut?.[h.id] ?? this.thinkTime(round, round.deadlines?.[h.id] ?? round.deadline);
    const report = runner.finishRound(results, think, new Set(Object.keys(round.powerUps ?? {})), this.r.party ? (round.teamMs ?? 0) : undefined);
    this.noteFeats(report);
    this.noteFair(report, lastMoves, alone);
    // Everyone's own judged moves, for when they come back (resendTo).
    const moves = (this.r.moves ??= { boards: [], by: {}, upTo: round.key });
    if (noteMoves(moves, runner.state.stage, runner.state.round - 1, report.boards, (id) => !!this.human(id) && !this.human(id)!.resident)) {
      moves.upTo = round.key;
      this.r.movesV = (this.r.movesV ?? 0) + 1;
    }
    // Scoresheets (Dec 17): each person whose pick the crowd played has it counted, in a lobby whose games may count.
    if (etchLobby(this.r) && noteCrowdRound((this.r.etch ??= {}), report.boards, (id) => !!this.human(id))) this.r.etchV = (this.r.etchV ?? 0) + 1;
    this.r.scoreRequest = null;
    delete this.r.scoreAsks;
    delete this.r.scoreAsked;
    // (Audits owed from a rest, once the engine server can be asked again: their answers can let their pairs judge again. Asked once the
    // round's scores are in, so one never queues on the container ahead of the round's own audit: payOwed.)
    this.payOwed();
    // Crowd 50 v 50: a miss past CrowdMisses.allowed (the 4th in the game) is removed for being away, as leaving the match
    // ("afk": a loss, out in the last place still open, a bot in the seat where one takes it). Nobody left: it ends now.
    for (const id of report.away ?? []) {
      const h = this.human(id);
      if (h) this.leaveMatch(h, "afk");
    }
    if (report.away?.length && this.wrapUpIfEmpty()) return;
    if (runner.final) {
      // The final: everyone sees the move just played and its loss, then the next turn.
      const b = report.boards[0]!;
      const p = b.result.players[0]!;
      const last: NetFinal["last"] = { playerId: p.playerId, move: b.result.playedMove, san: toSan(b.fenBefore, b.result.playedMove), loss: p.loss, ...(p.missNo ? { missNo: p.missNo } : {}) };
      this.noteLiveVotes(b);
      // Team final: when a step ends, the weakest on each side go out.
      const out = runner.afterFinalTurn();
      for (const id of out) this.r.placements[id] = runner.player(id).placement!;
      this.r.phase = "final";
      const st = this.standings();
      this.broadcast({ t: "final", final: runner.finalView(last, out)!, standings: st, slots: this.slots() });
      this.setTimer("afterReveal", this.io.now() + FINAL_SHOW_MS + (out.length ? FINAL_CUT_MS : 0));
      return;
    }
    // (The bank ran out on this turn with someone's move in: it isn't played, so there is no reveal of it to wait for. Dec 24.)
    if (runner.bossOutOfTime()) {
      for (const h of this.r.humans) this.sendMoves(h.id);
      return this.lostOnTime();
    }
    this.r.phase = "reveal";
    if (this.settings.mode === "crowd" && report.boards[0]) this.noteLiveVotes(report.boards[0]);
    // Crowd: a bot on the team that made a great move may say so.
    const crowdBoard = this.settings.mode === "crowd" ? report.boards[0] : undefined;
    const playedLoss = crowdBoard?.result.players.find((p) => p.move === crowdBoard.result.playedMove)?.loss;
    if (crowdBoard && playedLoss != null) {
      const bots = new Set(this.r.bots.map((b) => b.id));
      this.botChat({ kind: "greatMove", loss: playedLoss }, crowdBoard.playerIds.filter((id) => bots.has(id) && runner.player(id).alive));
    }
    const kingActs = report.boards.some((b) => b.king);
    // The God King's Last Stand plays out in the reveal (the next move's clock starts after it: nobody loses time).
    const stand = report.boards.some((b) => b.lastStand);
    // (A battle that flows as solo's alone, the God King's move and Last Stand aside: no reveal, his reply next. flowsAlone.)
    const flow = this.flowsAlone() && !kingActs && !stand;
    const until = this.io.now() + (flow ? 0 : (this.settings.revealSeconds + this.settings.drawnMoveSeconds) * 1000 + (kingActs ? kingMoveMs(this.settings) : 0) + (stand ? lastStandMs() : 0));
    const bossNow = runner.boss ? this.bossViewSent() : undefined;
    const st = this.standings();
    const cutoff = this.cutoff();
    const slots = this.slots();
    for (const h of this.r.humans) {
      // Crowd: everyone still in sees the one board's vote, whether or not their team picked this turn.
      // (The 50 v 50 rework: those cut too, watching to the podium: spectatorsWatch.)
      const mine = report.boards.find((b) => b.playerIds.includes(h.id)) ?? (this.settings.mode === "crowd" && (runner.player(h.id).alive || this.spectatorsWatch()) ? report.boards[0] : undefined);
      const score = mine ? byBoard.get(mine.boardId) : undefined;
      const decided = mine ? roundDecided(mine) : undefined;
      this.send(h.id, {
        t: "reveal",
        key: round.key,
        stage: runner.state.stage,
        roundsPlayed: runner.state.round,
        board: mine ? netBoard(runner.boards.get(mine.boardId)!) : null,
        fenBefore: mine?.fenBefore ?? null,
        bestMove: mine?.bestMove ?? null,
        ...(decided !== undefined ? { decided } : {}),
        playedMove: mine?.result.playedMove ?? null,
        picks: mine?.result.players.map((p) => ({ playerId: p.playerId, move: p.move, loss: p.loss, ...(p.counted !== undefined ? { counted: p.counted } : {}), ...(p.material ? { material: p.material } : {}), roundScore: p.roundScore, ...(p.usedPowerUp ? { usedPowerUp: true } : {}), ...(p.uncapped ? { uncapped: p.uncapped } : {}), ...(p.streakBonus ? { streak: p.streak, streakBonus: p.streakBonus } : {}), ...(p.brilliantBonus ? { brilliantBonus: p.brilliantBonus } : {}), ...(p.defaultMove ? { defaultMove: p.defaultMove, missNo: p.missNo } : {}) })) ?? [],
        drawRule: mine?.result.drawRule ?? "random",
        ...(mine?.result.brilliant ? { brilliant: mine.result.brilliant } : {}),
        ...(mine?.king !== undefined ? { king: mine.king, kingCalls: mine.kingCalls } : {}),
        ...(mine?.lastStand ? { lastStand: mine.lastStand } : {}),
        ...(bossNow ? { boss: bossNow } : {}),
        ...(judged ? { judged: true as const } : {}),
        ...(flow ? { flow: true as const } : {}),
        expectedAfter: score?.expectedAfter ?? {},
        bestExpected: score?.bestExpected ?? null,
        standings: st,
        cutoff,
        until,
        slots,
      });
      if (!mine) this.sendSpectate(h.id);
    }
    this.setTimer("afterReveal", until);
  }

  private afterReveal() {
    const runner = this.runner!;
    if (runner.boss) {
      // The boss strikes when it's due: the crowd's worst recent mover goes.
      if (runner.bossKillDue()) {
        const victim = runner.bossKill()!;
        this.r.placements[victim] = runner.player(victim).placement!;
        this.r.phase = "boss";
        const until = this.io.now() + BOSS_KILL_MS;
        this.broadcast(this.bossMessage(until, { justKilled: victim }));
        this.setTimer("nextRound", until);
        return;
      }
      return this.nextRound();
    }
    // (The 50 v 50 rework: a game over on any move ends the match, before a cut due on that move: it cuts nobody.)
    if (runner.endGameIfOver()) return this.finishMatch();
    if (!runner.stageComplete()) return this.nextRound();
    if (runner.isFinal()) {
      runner.finishFinal();
      return this.finishMatch();
    }
    const stage = runner.state.stage;
    const before = this.standings();
    const cutoff = this.cutoff();
    const end = runner.endStage();
    for (const p of end.knockedOut) this.r.placements[p.id] = p.placement!;
    this.r.phase = "stageBreak";
    const crowd = this.settings.mode === "crowd";
    const augments = crowd && this.settings.cutClockVote;
    if (augments) this.r.augmentVotes = {};
    const until = this.io.now() + (crowd ? cutSeconds(this.settings) : this.settings.stageBreakSeconds) * 1000;
    this.broadcast({
      t: "stageBreak",
      stage,
      standings: before,
      knockedOut: end.knockedOut.map((p) => p.id),
      cutoff,
      nextBoards: runner.state.boards.map((b) => netBoard(runner.boards.get(b)!)),
      until,
      placements: { ...this.r.placements },
      slots: this.slots(),
      ...(augments ? { augments: true, moveClock: runner.moveClock() } : {}),
    });
    // (The 50 v 50's votes during the game follow their cut's break: CROWD_MIDGAME.)
    this.setTimer(this.midVoteAfter(stage + 1) ? "midVote" : "nextRound", until);
  }

  // ---------------- Many judges ----------------
  //
  // Each board's scoring job goes to two devices drawn at random (faster ones more often, by the lobby's own measure; never last
  // round's pair again while others can judge). Agreement: used, and in a public match a share of agreed jobs is audited on the engine
  // server, whose numbers then score it. Disagreement: the engine server's deep search decides, and a device that was off gets a strike
  // (a third device's second opinion says which, exactly; without one, distance from the verdict does). Two strikes: no more jobs this
  // match, and every strike goes on the account's fair-play record. One judge late or gone: the other's answer goes to the engine
  // server (the late one can still settle it first); with no server it stands alone and the match pays as a solo game. With fewer than
  // two devices that can judge, the host scores as before. See DECISIONS.md, "Many judges", and docs/decisions/2026-12-03-judges-audit.md.
  // Deep checks: with two capable devices (computers fast enough) judging a board, they also re-check its close
  // calls, and the server is asked only when they disagree or are late (DECISIONS.md, "Deep checks on players'
  // computers"). A knocked-out player's device judges as long as its page is open.

  private get jcfg(): JudgeConfig {
    return this.io.judges ?? JUDGES;
  }

  private get jr(): JudgesRecord {
    return (this.r.judges ??= { devices: {}, stats: emptyStats() });
  }

  private jrng(): number {
    return (this.io.judgeRng ?? Math.random)();
  }

  private benched(id: string): boolean {
    return (this.r.judges?.devices[id]?.strikes ?? 0) >= this.jcfg.strikes;
  }

  /** A device may be given a job: not benched, and its account not at JUDGES.uncheckedJobs jobs unchecked this match (JudgesRecord.unchecked). */
  private mayJudge(id: string): boolean {
    return !this.benched(id) && (this.r.judges?.unchecked?.[this.r.accounts?.[id] ?? id] ?? 0) < this.jcfg.uncheckedJobs;
  }

  /**
   * The host's scores will be re-checked on the engine server (lobby-do.ts, as they come in), so it's told to skip its own re-check
   * (`serverRecheck`): never for a lobby of residents alone, whose scores the server never re-checks (residentsOnly), nor while the
   * server can't (the day's searches spent, or resting after no answer) and the host is fast enough to re-check a round's boards itself.
   */
  private serverRechecks(host: string): boolean {
    if (!this.io.serverEngine || residentsOnly(this.r)) return false;
    if (!this.resting && !this.recheckBudgetGone) return true;
    return this.deepFit([host]) < this.settings.recheckNodes * (this.r.scoreRequest?.jobs.length || 1);
  }

  /** The nodes the slowest of these devices searches in JUDGES.deepWindowMs, by its slower speed: as the lobby measured it, or as it said (an answer prefetched reads as far faster). A device that never said: none. */
  private deepFit(ids: readonly string[]): number {
    const cfg = this.jcfg;
    const nps = ids.map((id) => {
      const d = this.r.judges?.devices[id];
      return d ? Math.min(d.ms?.length ? measuredNps(d, cfg) : Infinity, d.nps) : 0;
    });
    return (cfg.deepHeadroom * cfg.deepWindowMs * Math.min(...nps)) / 1000;
  }

  /** The day's searches for matches were refused today (JudgesRecord.rechecksSpent). */
  private get recheckBudgetGone(): boolean {
    return this.r.judges?.rechecksSpent === utcDay(this.io.now());
  }

  /** The engine server can re-check the judges' close calls now; else players' devices do (deviceCheck). */
  private get rechecksOn(): boolean {
    return this.judgeServerOn && !this.recheckBudgetGone;
  }

  /** The engine server can be asked now: it's there, and the lobby isn't residents alone (residentsOnly). */
  private get serverOn(): boolean {
    return !!this.io.serverEngine && !!this.io.serverScore && !residentsOnly(this.r);
  }

  /**
   * The judges may ask the engine server now: it's on (serverOn), and not resting after it gave no answer (JUDGES.serverRestMs: a hung
   * engine container costs one wait in that long, not one every audited round; the review of #1194, S3). Resting, it's as if there's none.
   */
  private get judgeServerOn(): boolean {
    return this.serverOn && !this.resting;
  }

  private get resting(): boolean {
    return (this.r.judges?.restUntil ?? 0) > this.io.now();
  }

  /** The engine server is set up here (LobbyIO.serverSetUp, whether or not it answered as the match began), and it isn't residents alone. */
  private get serverSetUp(): boolean {
    return (this.io.serverSetUp ?? !!this.io.serverEngine) && !!this.io.serverScore && !residentsOnly(this.r);
  }

  /**
   * The judges' checks (an audit, one answer alone) can go to the engine server now: it's set up, not resting, and the day's checks
   * aren't spent. (Not only once the lobby woke it, serverEngine: a lobby that lost that in memory still asks, and a failure rests it.)
   */
  private get checksOn(): boolean {
    return this.serverSetUp && !this.resting && !this.r.judges?.checksSpent;
  }

  /** A public match's agreed jobs are audited: the engine server is set up here. */
  private get auditsDue(): boolean {
    return !!this.r.auto && this.serverSetUp;
  }

  /**
   * Devices that can judge now: connected, a speed check reported (an up-to-date app), not benched, and not at JUDGES.uncheckedJobs jobs
   * unchecked this match (JudgesRecord.unchecked). Each drawn by the speed the lobby measured from its answers (measuredNps), never the one
   * it reported.
   */
  private judgeDevices(): JudgeCandidate[] {
    const devices = this.r.judges?.devices ?? {};
    // (`owner`: the account, so no two judges of a job are one person's; one seat per account makes it so already.)
    return this.r.humans
      .filter((h) => h.connected && devices[h.id] && this.mayJudge(h.id))
      .map((h) => ({ id: h.id, nps: measuredNps(devices[h.id], this.jcfg), owner: this.r.accounts?.[h.id] ?? h.id, kind: h.device, ...(this.quiet(h.id) || (devices[h.id]!.misses ?? 0) >= this.jcfg.quietMisses ? { quiet: true as const } : {}) }));
  }

  /**
   * A device that let a job's whole window pass, until it answers one in time: it judges only when fewer than two others can (drawJudges;
   * after JUDGES.quietMisses windows, for the rest of the match), and while the engine server can check its partner's answer, nobody
   * waits a grace for it (settleTask). Never a strike or a fair-play note: an honest phone can be asleep or without an engine.
   * docs/decisions/2026-12-31-quiet-judges.md.
   */
  private quiet(id: string): boolean {
    const d = this.r.judges?.devices[id];
    if (d) missedWindows(d, this.io.now(), SCORE_TIMEOUT_MS);
    return !!d?.quiet;
  }

  /** A device was sent a job (`at`: when its window began). */
  private owes(id: string, job: string, at = this.io.now()) {
    const d = this.r.judges?.devices[id];
    if (!d) return;
    (d.open ??= {})[job] = at;
    d.round = this.r.judges!.rounds ?? 0;
  }

  /** Its connection closed or began again: jobs still in their window went with it, so they don't mark it. A window already over does. */
  private forgetOpen(id: string) {
    this.quiet(id);
    delete this.r.judges?.devices[id]?.open;
  }

  /**
   * A device answered a job, whether or not the job still needs it: in its window, it's quiet no more. (A copy it was sent to try it,
   * tryQuiet, scores nothing, so an answer to one that doesn't hold together counts as none.)
   */
  private heard(playerId: string, id: string, report: JudgeReport) {
    this.quiet(playerId);
    const d = this.r.judges?.devices[playerId];
    if (!d?.open || !Object.hasOwn(d.open, id)) return;
    const t = this.r.judges?.tasks?.[id];
    if (t && !t.tried.includes(playerId) && !judgedBoard(quickPart(t.job), report ?? ({} as JudgeReport))) return;
    delete d.open[id];
    delete d.quiet;
  }

  /**
   * Each quiet device that has gone JUDGES.quietTryRounds rounds without a job gets a copy of one of this round's, on top of its judges.
   * Nobody waits for the answer and it scores nothing. (Never a judge's place: with the engine server unable to check, a silent one there
   * leaves its honest partner's answer standing alone, which costs the partner its pay: useAlone.)
   */
  private tryQuiet() {
    const jobs = Object.values(this.r.judges?.tasks ?? {});
    for (const { id } of this.judgeDevices()) {
      const job = jobs.find((t) => !t.tried.includes(id))?.job;
      if (!this.quiet(id) || !job || jobs.some((t) => t.judges.includes(id)) || (this.jr.rounds ?? 0) - (this.jr.devices[id]!.round ?? 0) <= this.jcfg.quietTryRounds) continue;
      this.owes(id, job.id);
      this.io.send(id, { t: "judge", key: this.r.round?.key ?? "", jobs: [quickPart(job)] });
    }
  }

  /** A device's partners on its jobs last round (kept apart from it while others can judge). */
  private readonly apart = (id: string): readonly string[] => this.r.judges?.partners?.[id] ?? [];

  /** A device's class (computer or phone, its own word at hello), for drawing a judge beside it; none for no device. */
  private kindOf(id: string | undefined): JudgeCandidate["kind"] {
    return id === undefined ? undefined : this.human(id)?.device;
  }

  /** Two judges per job when two devices can judge (else the host, as before). */
  private judging(): boolean {
    const cfg = this.jcfg;
    return cfg.on && cfg.perJob >= 2 && this.judgeDevices().length >= 2;
  }

  /** A device that can re-check close calls itself: a computer fast enough to do deepMinNodes in the deep window. */
  private capable(id: string): boolean {
    const cfg = this.jcfg;
    const d = this.r.judges?.devices[id];
    return this.human(id)?.device === "computer" && !!d && (d.nps * cfg.deepHeadroom * cfg.deepWindowMs) / 1000 >= cfg.deepMinNodes;
  }

  /** Deep checks on devices this round: two capable devices can judge. */
  private deepMode(): boolean {
    return this.jcfg.deepOnDevices && this.judgeDevices().filter((d) => this.capable(d.id)).length >= 2;
  }

  /** The devices a round's judges are drawn from: the capable ones in deep mode, else all that can judge. */
  private judgePool(): JudgeCandidate[] {
    const all = this.judgeDevices();
    return this.deepMode() ? all.filter((d) => this.capable(d.id)) : all;
  }

  /**
   * The re-check's node count for a job its two capable judges share: what the slower does in the deep window (with
   * headroom, shared by its jobs this round), at most the server's (shared by the round's boards, as the server's).
   */
  private deepNodesFor(judges: readonly string[], boards: number, load: number): number {
    const cfg = this.jcfg;
    const nps = Math.min(...judges.map((j) => this.r.judges?.devices[j]?.nps ?? 0));
    const cap = Math.max(400_000, cfg.deepNodes / Math.max(1, boards));
    const fit = (cfg.deepHeadroom * cfg.deepWindowMs * nps) / 1000 / Math.max(1, load);
    return Math.max(100_000, Math.floor(Math.min(cap, fit) / 100_000) * 100_000);
  }

  /** A device's speed check (nodes per second), and the judge's build its page runs. */
  private speed(playerId: string, nps: unknown, maiaSaved = false, tablet = false, build?: unknown) {
    const h = this.human(playerId);
    if (!h || typeof nps !== "number" || !Number.isFinite(nps) || nps <= 0) return;
    if (maiaSaved) h.maiaSaved = true;
    // (Its own word with each speed report, so a seat taken back on another device is what that device says.)
    if (tablet) h.tablet = true;
    else delete h.tablet;
    const named = typeof build === "string" && build.length <= 100 ? build : "";
    const d = (this.jr.devices[playerId] ??= { nps: 0, strikes: 0, jobs: 0, answered: 0, build: named });
    if (d.build !== named) d.build = "";
    d.nps = Math.round(Math.max(10_000, Math.min(this.jcfg.maxNps ?? JUDGES.maxNps, nps)));
    // (On the Maia brain, a speed check in after his battle began (a device that joined just before the start) missed the start's
    // draw of loaders: drawn now while fewer than BOSS_CHECK.loaders of those told are still here to check (at a time: told devices
    // gone, or one that hosts now, don't count), so his first moves can be checked, not unvouched. None once his moves are over.)
    const told = this.r.bossLoaders;
    const host = this.r.hostId;
    if (!told || !host || this.bossMovesOver()) return;
    const here = told.filter((id) => id !== host && !!this.human(id)?.connected).length;
    if (here < BOSS_CHECK.loaders) this.moreLoaders(host, BOSS_CHECK.loaders - here);
  }

  /**
   * His moves are over, so no device is told to load Maia to check them: from the Hidden Boss's fall into phase 2 (its record,
   * `recluse2`, set as the fall begins) through phase 2 (the engine server's moves, never a device's), a battle ended for good (a
   * boss beaten, his fall's hold; Birdie's train ride to his win) and the results. Not the Hidden Boss's child beaten: his adult
   * form's moves follow, checked by the same devices.
   */
  private bossMovesOver(): boolean {
    if (this.r.phase === "results" || this.r.recluse2 || this.r.winShown) return true;
    const b = this.runner?.boss;
    return !!b?.result && !(b.form === "child" && b.result === "crowd");
  }

  /** Who may send the Crowd bots' early picks this round: the host, or (many judges) a judge of the board. */
  private planner(playerId: string, key: string): boolean {
    const plan = this.r.judges?.plan;
    if (plan && plan.key === key) return Object.values(plan.byBoard)[0]?.includes(playerId) ?? false;
    return playerId === this.r.hostId;
  }

  /** The rules the bots' picks follow, for a job. */
  private judgeRules() {
    const crowdBots = this.settings.crowdBots;
    return { botCandidateMoves: DEFAULT_SETTINGS.botCandidateMoves, botRandomMoveChance: this.settings.botRandomMoveChance, botPowerUpLoss: this.settings.botPowerUpLoss, ...(crowdBots ? { crowdBots } : {}) };
  }

  /** People whose picks can decide this stage's cut (near the cut line). */
  private cutPriority(): Set<string> {
    const runner = this.runner;
    const k = runner ? (this.settings.knockoutsPerStage[runner.state.stage] ?? 0) : 0;
    if (!runner || runner.final || runner.boss || !k) return new Set();
    const rows = runner.leaderboard();
    if (!isTeamMatch(this.settings)) return cutBubble(rows, this.cutoff(), this.settings.recheckCutPoints);
    // Crowd 50 v 50: each team's bottom goes (half the knockouts each), so each team has its own cut line.
    const out = new Set<string>();
    for (const side of ["w", "b"] as const) {
      const team = rows.filter((r) => r.team === side && !r.out);
      for (const id of cutBubble(team, team.filter((r) => !r.cut).length, this.settings.recheckCutPoints)) out.add(id);
    }
    return out;
  }

  /**
   * A round starts: draw each board's judges now, so they search its position while players think (and in Crowd,
   * plan the bots' picks from the job's seed, which the scoring job then checks).
   */
  private planJudges(key: string, plan: boolean) {
    const runner = this.runner!;
    const cfg = this.jcfg;
    const devices = this.judgePool();
    const boards = [...runner.groups.entries()].map(([boardId, ids]) => ({ boardId, cost: ids.length }));
    const byBoard = assignJudges(() => this.jrng(), boards, devices, Math.min(cfg.perJob, devices.length), cfg, this.apart);
    this.jr.plan = { key, byBoard: Object.fromEntries([...byBoard].map(([b, j]) => [String(b), j])) };
    const fens = new Map<string, string[]>();
    // (Each board with the boards after Sawyer's Saw Swap its judges look at: the job's `swap`.)
    for (const [boardId, judges] of byBoard) for (const j of judges) fens.set(j, [...(fens.get(j) ?? []), runner.boards.get(boardId)!.fen, ...Object.values(runner.judgeAfter(boardId))]);
    const skills = new Map(this.r.bots.map((b) => [b.id, b.skill]));
    const [firstBoard, firstIds] = [...runner.groups.entries()][0] ?? [0, []];
    const barred = runner.boss?.barred;
    const botPlan = plan
      ? {
          key,
          fen: runner.boards.get(firstBoard)!.fen,
          bots: firstIds.filter((id) => skills.has(id)).map((id) => ({ id, skill: skills.get(id)!, powerUps: runner.player(id).powerUps })),
          ...(barred ? { barred } : {}),
          ...(runner.boss && runner.crowdAllowed(firstBoard) ? { allowed: runner.crowdAllowed(firstBoard)! } : {}),
          ...(runner.fireBurn().length ? { burn: runner.fireBurn() } : {}),
          ...(runner.raceJob() ? { race: runner.raceJob()! } : {}),
          ...(Object.keys(runner.judgeAfter(firstBoard)).length ? { swap: runner.judgeAfter(firstBoard) } : {}),
          ...(runner.trainJob() ? { train: runner.trainJob()! } : {}),
          ...(runner.combJob() ? { comb: runner.combJob()! } : {}),
          seed: seedFor(key, firstBoard),
          rules: this.judgeRules(),
        }
      : undefined;
    const planners = byBoard.get(firstBoard) ?? [];
    for (const [id, list] of fens) this.send(id, { t: "prefetch", fens: list, ...(botPlan && planners.includes(id) ? { plan: botPlan } : {}) }, false);
  }

  /** Picks are locked: every board's job to its judges. */
  private startJudging() {
    const runner = this.runner!;
    const round = this.r.round!;
    const cfg = this.jcfg;
    const now = this.io.now();
    const devices = this.judgePool();
    const perJob = Math.min(cfg.perJob, devices.length);
    const planned = this.r.judges?.plan?.key === round.key ? this.r.judges.plan.byBoard : {};
    const load = new Map<string, number>();
    const tasks: Record<string, JudgeTask> = {};
    for (const [id, l] of Object.entries(this.jr.late ?? {})) if (now - l.at > 60_000) this.lateGone(id);
    for (const sj of this.r.scoreRequest!.jobs) {
      const job: JudgeJob = {
        id: `${round.key}/${sj.boardId}`,
        fen: sj.fen,
        picks: Object.values(sj.humanPicks).filter((m): m is string => !!m).sort(),
        bots: sj.bots.map((b) => ({ skill: b.skill, powerUps: b.powerUps })),
        seed: seedFor(round.key, sj.boardId),
        rules: this.judgeRules(),
        ...(sj.barred ? { barred: sj.barred } : {}),
        ...(sj.allowed ? { allowed: sj.allowed } : {}),
        ...(sj.burn ? { burn: sj.burn } : {}),
        ...(sj.race ? { race: sj.race } : {}),
        ...(sj.swap ? { swap: sj.swap } : {}),
        ...(sj.train ? { train: sj.train } : {}),
        ...(sj.comb ? { comb: sj.comb } : {}),
        ...(sj.priority ? { priority: sj.priority } : {}),
      };
      // (Not one gone quiet since the round began: drawn again below only if no other can judge.)
      const judges = (planned[String(sj.boardId)] ?? []).filter((id) => devices.some((d) => d.id === id && !d.quiet)).slice(0, perJob);
      // (A refill beside a remaining judge comes from its class, as a planned pair does.)
      if (judges.length < perJob) judges.push(...drawJudges(() => this.jrng(), devices, perJob - judges.length, cfg, load, new Set(judges), this.kindOf(judges[0]), this.apart));
      for (const j of judges) load.set(j, (load.get(j) ?? 0) + 1);
      tasks[job.id] = { boardId: sj.boardId, job, botIds: sj.bots.map((b) => b.id), judges, tried: [...judges], want: perJob, sentAt: now, sent: {}, reports: {}, boards: {} };
      this.jr.stats.jobs++;
    }
    // Deep checks on: two capable judges re-check the close calls (where a person picked: a group of bots affects nobody real) with the
    // job, at the depth both fit in the deep window. Any other job's are re-checked once it's settled (settleBoard).
    const boards = Object.keys(tasks).length;
    for (const t of Object.values(tasks)) {
      if (!t.job.picks.length) continue;
      if (!cfg.deepOnDevices || t.judges.length < 2 || !t.judges.every((j) => this.capable(j))) continue;
      const nodes = this.deepNodesFor(t.judges, boards, Math.max(...t.judges.map((j) => load.get(j) ?? 1)));
      t.job.recheck = { recheckLoss: this.settings.recheckLoss, recheckMax: this.settings.recheckMax, recheckNodes: nodes, recheckCutLoss: this.settings.recheckCutLoss, recheckCutMax: this.settings.recheckCutMax };
      t.deep = true;
      this.jr.stats.deepJobs++;
    }
    this.jr.tasks = tasks;
    // (Who judged beside whom this round: kept apart next round while others can judge.)
    const partners: Record<string, string[]> = {};
    for (const t of Object.values(tasks)) for (const j of t.judges) partners[j] = [...new Set([...(partners[j] ?? []), ...t.judges.filter((x) => x !== j)])];
    this.jr.partners = partners;
    const byJudge = new Map<string, JudgeJob[]>();
    for (const t of Object.values(tasks)) for (const j of t.judges) byJudge.set(j, [...(byJudge.get(j) ?? []), t.job]);
    this.jr.rounds = (this.jr.rounds ?? 0) + 1;
    for (const [id, jobs] of byJudge) this.sendJobs(id, jobs);
    this.tryQuiet();
    this.armJudgeTimer();
  }

  private sendJobs(id: string, jobs: JudgeJob[]) {
    const tasks = this.r.judges?.tasks ?? {};
    const d = this.jr.devices[id];
    for (const job of jobs) {
      const t = tasks[job.id];
      if (t) t.sent[id] = this.io.now();
      if (d) d.jobs++;
      this.owes(id, job.id);
    }
    this.io.send(id, { t: "judge", key: this.r.round?.key ?? "", jobs });
  }

  /** A judge reconnected while it owed answers: send its jobs again. */
  private resendJudgeWork(playerId: string) {
    this.forgetOpen(playerId);
    if (this.r.phase !== "scoring") return;
    const tasks = Object.values(this.r.judges?.tasks ?? {});
    // (A job it dropped by disconnecting waited for it (mayReturn): it's on it again, with what's left of its window, while the job is short
    // of judges. One whose place a replacement took stays off it: else each drop and return drew one more device, so a device could cycle
    // until its partner was drawn beside it, and in a mass close every device back recomputed the job. The review of #1508, 1; round 2, S1.)
    for (const t of tasks) if (!t.done && (!t.server || t.server.kind === "lone") && t.judges.length < t.want && this.mayReturn(t).includes(playerId)) t.judges.push(playerId);
    const jobs = tasks.filter((t) => !t.done && t.judges.includes(playerId) && !t.reports[playerId]).map((t) => t.job);
    // (Its time to answer is counted from now: it has the job again only now.)
    for (const job of jobs) this.owes(playerId, job.id);
    if (jobs.length) this.io.send(playerId, { t: "judge", key: this.r.round?.key ?? "", jobs });
  }

  /**
   * A judge disconnected: anything it owed goes to another device (or the other judge's answer stands). With nobody else to ask, the job
   * waits out its window for it to come back (mayReturn), never settled as nobody could here.
   */
  private judgeGone(playerId: string) {
    this.forgetOpen(playerId);
    for (const [id, l] of Object.entries(this.r.judges?.late ?? {})) if (l.pending.includes(playerId)) this.lateGone(id, playerId);
    const tasks = this.r.judges?.tasks;
    if (this.r.phase !== "scoring" || !tasks) return;
    for (const t of Object.values(tasks)) {
      if (t.check?.waiting.includes(playerId)) {
        t.check.waiting = t.check.waiting.filter((j) => j !== playerId);
        this.weighCheck(t);
      }
      // (While the engine server checks the other's answer alone, a gone judge is off the job too: it can't settle it.)
      if (t.done || (t.server && t.server.kind !== "lone") || !t.judges.includes(playerId) || t.reports[playerId]) continue;
      t.judges = t.judges.filter((j) => j !== playerId);
      console.log(`judge gone: ${this.r.code} ${playerId} dropped job ${t.job.id}`);
      // Nobody has answered yet: a replacement. (Someone has: theirs stands, as when a judge is late.)
      if (!Object.values(t.boards).some((b) => b)) this.replaceJudge(t);
      this.settleTask(t);
    }
    this.afterJudging();
  }

  /** Gives a job to one more device, if there's one not yet tried. */
  private replaceJudge(t: JudgeTask): boolean {
    // (A job with a deep re-check goes to another capable device, if there is one.)
    const capable = t.deep ? this.judgeDevices().filter((d) => this.capable(d.id)) : [];
    const pool = capable.some((d) => !t.tried.includes(d.id)) ? capable : this.judgeDevices();
    // (From the remaining judge's class, if one is still on it, so the two finish together.)
    const [next] = drawJudges(() => this.jrng(), pool, 1, this.jcfg, new Map(), new Set(t.tried), this.kindOf(t.judges[0]), this.apart);
    if (!next) return false;
    t.judges.push(next);
    t.tried.push(next);
    t.waitUntil = undefined;
    this.jr.stats.replaced++;
    this.sendJobs(next, [t.job]);
    return true;
  }

  /**
   * Devices given a job that dropped it by disconnecting and can still answer it: in the match, with time left in their window (`sent` +
   * SCORE_TIMEOUT_MS), and still allowed jobs (mayJudge). The job isn't settled as nobody could while one is (settleTask; armJudgeTimer).
   * One back is on it again whenever the job is short of judges: as it comes back (resendJudgeWork), or once the job is short later
   * (settleTask's topUp). Before, both judges of a two-device ring blipping for a second failed it closed for both at once, and a mass
   * close did so for nearly everyone (the review of #1508, 1). (Not a benched device, nor one at its unchecked jobs' limit: none is ever
   * drawn for a job, so neither is put back on one, where it could be its only judge. Round 2's delta review, N-3.)
   */
  private mayReturn(t: JudgeTask, now = this.io.now()): string[] {
    return [...new Set(t.tried)].filter((j) => j !== t.refereeBy && !t.judges.includes(j) && !(j in t.reports) && !!this.human(j) && this.mayJudge(j) && now < (t.sent[j] ?? t.sentAt) + SCORE_TIMEOUT_MS);
  }

  /**
   * A job short of judges goes to the devices back that dropped it (mayReturn, connected), up to `want`, the latest window's end first, each
   * in the window it had (`sent` stands). settleTask calls it where a drop draws nobody: replaceJudge has been tried first (judgeGone,
   * judgeTick, an answer that doesn't hold together) or isn't by design (someone has answered), so it never brings back the cycle of
   * round 2's S1. (Before, one back while the job was full stayed idle once it was short but not empty: its partner's answer was used
   * alone, and during the engine server's rest that failed it closed for every device given the job, the honest one back included.
   * Round 2's delta review, S-a.)
   */
  private topUp(t: JudgeTask, now: number) {
    const back = this.mayReturn(t, now).filter((j) => this.human(j)?.connected);
    back.sort((x, y) => (t.sent[y] ?? t.sentAt) - (t.sent[x] ?? t.sentAt));
    for (const j of back.slice(0, Math.max(0, t.want - t.judges.length))) {
      t.judges.push(j);
      this.owes(j, t.job.id);
      this.io.send(j, { t: "judge", key: this.r.round?.key ?? "", jobs: [t.job] });
    }
  }

  /**
   * A strike: benched at JUDGES.strikes, and each goes on the account's fair-play record with the match's results (`why`). `held`: only
   * the match counts it (distant).
   */
  private strike(id: string, why: string, held = false) {
    const d = this.jr.devices[id];
    if (!d) return;
    d.strikes++;
    this.jr.stats.strikes++;
    if (!held && (d.why ??= []).length < 5) d.why.push(why);
    console.log(`judge strike: ${this.r.code} ${id} (${this.nameOf(id)}) ${d.strikes}/${this.jcfg.strikes}: ${why}${held ? " (on no record unless our host's own run differs)" : ""}`);
    if (d.strikes === this.jcfg.strikes) {
      this.jr.stats.benched++;
      console.log(`judge benched: ${this.r.code} ${id} (${this.nameOf(id)}) gets no more jobs this match`);
    }
  }

  /**
   * Numbers far from the engine server's, or that two other devices contradict (`board`: as these judges sent them for `job`, never re-checked or trimmed since). Distance alone accuses nobody: an honest short
   * search can be that far off in a sharp position. So it counts for the match's bench only, which no player sees, and our host runs the
   * job again on the devices' own build (kind `own`, judge-replays.ts): numbers it gives too go on no record, others on these accounts'.
   * With no queue, no such numbers kept, or a page on another build (accountsOf), on none. docs/decisions/2027-01-01-own-build-before-a-strike.md.
   */
  private distant(judges: readonly string[], why: string, job: JudgeJob, board: JudgedBoard | null | undefined) {
    for (const j of judges) this.strike(j, why, true);
    const accounts = this.accountsOf(judges);
    if (!accounts.length || !board) return;
    const match = `${this.r.code}:${this.r.createdAt}`;
    this.io.replay?.({ id: `${match}:${job.id}~own:${judges.join("+")}`, kind: "own", match, accounts, fen: job.fen, moves: [], nodes: 0, job, board, why });
  }

  /** Whether a device's page runs the judge's build our host would run its job on: another's honest numbers can differ from it. */
  private ourBuild(id: string): boolean {
    return this.r.judges?.devices[id]?.build === duelJudgeVersion();
  }

  /** The accounts of these judges our host's run can speak of, each once: none for a judge with no account, or on another build (ourBuild). */
  private accountsOf(judges: readonly string[]): string[] {
    return [...new Set(judges.flatMap((j) => (this.ourBuild(j) ? (this.r.accounts?.[j] ?? []) : [])))];
  }

  /** A device's answer to a job. */
  private judged(playerId: string, key: string, id: string, report: JudgeReport) {
    if (typeof id !== "string") return;
    this.heard(playerId, id, report);
    const ref = this.r.judges?.referees?.[id];
    if (ref) return this.refereeAnswer(playerId, id, report);
    const late = this.r.judges?.late?.[id];
    if (late?.pending.includes(playerId)) return this.lateAnswer(playerId, id, report);
    const t = this.r.judges?.tasks?.[id];
    // (A judge past its window (judgeTick) is still heard while the job is open and short of judges, back on it: an honest answer a moment
    // late counts. Never the third device of a dispute, whose answer is a second opinion, nor one whose place a replacement took
    // (resendJudgeWork), nor one benched or at its unchecked jobs' limit since (mayJudge: round 2's delta review, N-3). The review of #1508,
    // 1; round 2, S1.)
    const back = !!t && !t.judges.includes(playerId) && t.tried.includes(playerId) && playerId !== t.refereeBy && t.judges.length < t.want && this.mayJudge(playerId);
    // (While the engine server checks the other judge's answer alone, this one's can still settle the job: settleTask.)
    if (this.r.phase !== "scoring" || this.r.round?.key !== key || !t || t.done || (t.server && t.server.kind !== "lone") || !(t.judges.includes(playerId) || back) || playerId in t.reports) return;
    if (back) t.judges.push(playerId);
    // (The quick part; an app from before deep checks sends its re-check in the same report.)
    const { deep, ...quick } = (report ?? {}) as JudgeReport;
    t.reports[playerId] = quick as JudgeReport;
    if (Array.isArray(deep) && t.job.recheck) (t.deepReports ??= {})[playerId] = deep;
    const d = this.jr.devices[playerId];
    if (d) d.answered++;
    const board = judgedBoard(quickPart(t.job), quick as JudgeReport);
    t.boards[playerId] = board;
    // (Its time on the job: the lobby's own measure of its speed, measuredNps.)
    if (board && d) d.ms = [...(d.ms ?? []), Math.max(0, this.io.now() - (t.sent[playerId] ?? t.sentAt))].slice(-this.jcfg.speedSamples);
    if (!board) {
      // An answer that doesn't hold together is wrong whatever the position: a strike, and it's as if unanswered.
      this.jr.stats.invalid++;
      this.strike(playerId, `report for ${id} doesn't hold together`);
      t.judges = t.judges.filter((j) => j !== playerId);
      if (!Object.values(t.boards).some((b) => b)) this.replaceJudge(t);
    }
    this.settleTask(t);
    this.afterJudging();
  }

  /** Decides a job when its answers allow: agreement, a dispute, one answer alone, or nobody left to ask. */
  private settleTask(t: JudgeTask) {
    if (t.done) return;
    const now = this.io.now();
    const valid = t.judges.filter((j) => t.boards[j]);
    // (The engine server checking one answer alone: the other's, come meanwhile, settles it as two answers do. Its answer is then ignored.)
    if (t.server && (t.server.kind !== "lone" || valid.length < 2)) return;
    const flying = t.server;
    t.server = undefined;
    if (valid.length >= 2) {
      const [a, b] = valid as [string, string];
      // (The two compared are the job's judges from here (a dispute's too): any other on it is off it.)
      t.judges = [a, b];
      const { agree, diff } = boardsAgree(t.boards[a]!, t.boards[b]!, this.jcfg.tolerance);
      if (agree) {
        this.jr.stats.agreed++;
        // (Their replies aren't compared: only those both name alike count. Big Boy's Last Stand turns on the reply. Sawyer's Saw Swap:
        // the look past it counts when both looked alike; beside an older app's board, that one, without it: agreedBoard.)
        return this.accept(t, { ...agreedBoard(t.boards[a]!, t.boards[b]!), replies: sharedReplies([t.boards[a]!, t.boards[b]!]) }, "agreed", flying);
      }
      this.jr.stats.disagreed++;
      console.log(`judges disagree: ${this.r.code} job ${t.job.id} (${a} v ${b}), worst difference ${(diff * 100).toFixed(1)} points`);
      return this.dispute(t, a, b);
    }
    // (Short of judges where a drop draws nobody: the devices back that dropped it are on it again before anything is decided. Round 2's
    // delta review, S-a.)
    if (t.judges.length < t.want) this.topUp(t, now);
    const pending = t.judges.filter((j) => !(j in t.reports));
    // (A device with a strike is never trusted alone while its partner is still searching: the job waits for both,
    // up to the usual deadline.)
    const trusted = valid.length === 1 && !(this.jr.devices[valid[0]!]?.strikes ?? 0);
    // (Can the engine server check one answer alone now? Not with none, nor once it couldn't for this job (noLone): the partner then keeps
    // its whole window, SCORE_TIMEOUT_MS, as a struck judge's does, and an honest answer a second late still settles the job by matching.)
    const lone = t.want >= 2 && this.checksOn && !t.noLone;
    // (Every partner still out let a whole window pass before (quiet): no grace for it. Its answer can still settle the job by matching.)
    const waited = (t.waitUntil !== undefined && now >= t.waitUntil) || pending.every((j) => this.quiet(j));
    // (This pair's agreed job is audited every time (auditCertain): the engine server is asked at the first answer, not once both are in.
    // The partner agreeing while it searches, that search is their audit (accept).)
    const early = pending.length === 1 && lone && trusted && this.auditCertain([valid[0]!, pending[0]!]);
    if (valid.length === 1 && (!pending.length || (lone && trusted && (waited || early)))) {
      const [a] = valid as [string];
      // One judge's answer, its partner late or gone, never stands on its own (the outside review of Dec 3, issue 3: a modified app
      // answering at once, unsearched, had its numbers used every time its partner took longer than the grace): the engine server scores
      // the job from it, while the late answer can still settle it first by matching (settleTask).
      if (lone) {
        if (pending.length && !early) console.log(`judge late: ${this.r.code} job ${t.job.id}: ${pending.join(", ")} (${a}'s answer to the engine server)`);
        this.jr.stats.serverLone++;
        this.askCheck(t, "lone", anchored(verdictMoves(t.job, [t.reports[a]!], [t.boards[a]!]), t.boards[a]!.bestMove), early);
        return;
      }
      // Its partner gone, or never answering in its window, and no engine server to check it: used alone (that board's round is one
      // device's word: useAlone).
      this.useAlone(t, a);
      // (Sawyer's Saw Swap: with no engine server nothing checks a lone judge's numbers at all, the look's no less than the rest, and its
      // own re-check is of the board with the look: it stands: the review of #863, finding 1.)
      return this.accept(t, this.judgeServerOn ? plainOf(t.boards[a]!) : t.boards[a]!, "single");
    }
    if (valid.length === 1) {
      // The first answer is in: the second has a little longer (graceMs, or graceFactor of the first's time), then the engine server
      // checks the first alone. (No lone check, or the first's judge struck since: no grace, the second's whole window. A grace left
      // set past its end would arm the judges' timer in the past, firing again at once until the second's window ended: Dec 18.)
      if (!lone || !trusted) t.waitUntil = undefined;
      else if (t.waitUntil === undefined) {
        const took = now - (t.sent[valid[0]!] ?? t.sentAt);
        t.waitUntil = now + Math.max(this.jcfg.graceMs, this.jcfg.graceFactor * took);
      }
      return;
    }
    if (!valid.length && !pending.length && !this.replaceJudge(t)) {
      // (A device that dropped it by disconnecting can still come back in its window: the job waits (mayReturn). Those back are on it
      // already (topUp, above). The review of #1508, 1; round 2, S1.)
      if (this.mayReturn(t, now).length) return;
      // Nobody left who can score it: every pick counts the same, as when no host could.
      console.log(`judges: nobody could score job ${t.job.id} in ${this.r.code}`);
      this.jr.stats.fallback++;
      t.done = { board: this.equalBoard(t), how: "none" };
      // (No device's numbers stand behind it. Where audits are due it fails closed for the devices given the job, as an answer used
      // alone does (useAlone), and for the board's own people (its job's humanPicks), whose picks it scored: else one who never judges
      // (a client that never sends `speed`) was paid as checked while its board's judges stayed silent (the review of #1508, 2). Else the
      // match is unvouched, as a round nobody hosted is (scoreTimeout). Before, two accounts that never answered had every job scored the
      // same and the match paid as checked: the follow-ups of #1453, Dec 17.)
      const given = [...new Set(t.tried)];
      // (Those who picked: one with no pick (null) had nothing scored. Round 2 of the review of #1508, N2.)
      const picks = this.r.scoreRequest?.jobs.find((j) => j.boardId === t.boardId)?.humanPicks ?? {};
      const people = Object.keys(picks).filter((p) => picks[p] !== null && !given.includes(p));
      if (this.auditsDue && (given.length || people.length)) {
        this.unaudit(given, "nobody could score a job it was given");
        // (Marked as its judges are, though not counted as judges whose job went unchecked: JudgesRecord.unchecked.)
        const marks = (this.r.unaudited ??= {});
        for (const p of people) marks[p] ??= "nobody could score their board's job";
        if (people.length) console.log(`lobby ${this.r.code}: nobody scored board ${t.boardId}: ${people.join(", ")} paid as a solo game's, not ranked`);
      } else this.unvouch(NOBODY_JOB);
    }
  }

  /** Every pick scored the same (nobody could score the job), the bots picking at random. */
  private equalBoard(t: JudgeTask): JudgedBoard {
    const legal = t.job.allowed ?? legalMoves(t.job.fen).filter((m) => m !== t.job.barred);
    const botPicks = t.job.bots.map(() => legal[Math.floor(this.rng() * legal.length)]!);
    const moves = [...t.job.picks, ...botPicks, legal[0]!];
    return { bestMove: moves[0]!, bestExpected: 0.5, expectedAfter: Object.fromEntries(moves.map((m) => [m, 0.5])), botPicks, botPowerUps: [], replies: {}, mates: {}, rechecked: [] };
  }

  /**
   * A job's quick numbers are settled; then its close calls are re-checked: by the engine server, or where it can't, by players' devices
   * (settleBoard). `flying`: the engine server's check of the first answer, asked at once for this pair (settleTask) and still out.
   */
  private accept(t: JudgeTask, board: JudgedBoard, how: JudgeHow, flying?: JudgeTask["server"]) {
    t.waitUntil = undefined;
    // The audit (the outside review of Dec 3, issue 2): in a public match, a share of the jobs two devices settled together, and every
    // job of a pair already seen together (auditDrawn), goes to the engine server too, and its numbers score the job (two accounts on one
    // modified app always agree). The round waits for it. One the engine server can't make while it rests is owed (owe); once the day's
    // checks are spent, it's replayed after the fact on the residents' host (verifyAfter), the job's numbers scoring it now.
    if ((how === "agreed" || how === "majority") && this.auditsDue) {
      const pair = how === "agreed" ? t.judges : (t.majorityPair ?? t.judges);
      if (this.auditDrawn(pair)) {
        if (this.checksOn) {
          t.done = { board, how };
          this.jr.stats.serverAudit++;
          const moves = this.auditMoves(t, pair, board);
          // (Asked already, at the first answer, for the very moves an audit of the two asks: it's the audit. Any other list: asked anew.)
          if (flying?.early?.join() === moves.join()) {
            this.jr.stats.serverLone--;
            t.server = { ...flying, kind: "audit" };
          } else this.askCheck(t, "audit", moves, false, !!flying?.early);
          return;
        }
        if (!this.r.judges?.checksSpent) this.owe(t, pair, board);
        else if (!this.verifyAfter("audit", t.job, pair, board, this.auditMoves(t, pair, board), t.boards[pair[0]!])) this.unaudit(pair, SPENT);
      }
    }
    this.settleBoard(t, board, how);
  }

  /**
   * Whether a job two devices settled together is audited: its pair of accounts' JUDGES.pairAudits-th job together this match or later
   * (two accounts that always agree are a pair job after job, the lobby's only devices or drawn together often: the review of #1194, S1),
   * else JUDGES.auditShare of the time. Counts the pair's job.
   */
  private auditDrawn(pair: readonly string[]): boolean {
    const key = this.pairKey(pair);
    const n = ((this.jr.pairs ??= {})[key] ?? 0) + 1;
    this.jr.pairs[key] = n;
    // (The draw is always made, so the judges' random source runs as it did before the pair rule.)
    return this.jrng() < this.jcfg.auditShare || n >= this.jcfg.pairAudits;
  }

  /** A pair of judges' accounts, in one order (JudgesRecord.pairs). */
  private pairKey(pair: readonly string[]): string {
    return pair.map((j) => this.r.accounts?.[j] ?? j).sort().join("|");
  }

  /** Whether these two's next agreed job is audited whatever the draw (auditDrawn's pair rule). It counts and draws nothing. */
  private auditCertain(pair: readonly string[]): boolean {
    return this.auditsDue && (this.r.judges?.pairs?.[this.pairKey(pair)] ?? 0) + 1 >= this.jcfg.pairAudits;
  }

  /**
   * A job the engine server couldn't check (an audit it couldn't make, or one answer it couldn't check alone): it fails closed for the
   * judges on it (LobbyRecord.unaudited, each with the first reason), whose results pay as a solo game's and aren't ranked. Nobody
   * else's: one blip, or the day's checks drained on purpose, costs those few players, never the whole match (the delta review of #1194,
   * S1).
   */
  private unaudit(judges: readonly string[], why: string, owed = false) {
    this.jr.stats.auditMissed++;
    if (!this.runner) return;
    if (!owed) this.uncheck(judges, 1);
    const marks = (this.r.unaudited ??= {});
    const fresh = judges.filter((j) => marks[j] === undefined);
    for (const j of fresh) marks[j] = why;
    if (fresh.length) console.log(`lobby ${this.r.code}: a job of ${fresh.join(", ")} couldn't be checked (${why}): their results pay as a solo game's, not ranked`);
  }

  /** A job of these judges' accounts unchecked (1), or an owed audit made (-1): JudgesRecord.unchecked. */
  private uncheck(judges: readonly string[], by: 1 | -1) {
    const counts = (this.jr.unchecked ??= {});
    for (const account of new Set(judges.map((j) => this.r.accounts?.[j] ?? j))) counts[account] = (counts[account] ?? 0) + by;
  }

  /** An audit's moves for the engine server: every move the pair's boards carry (verdictMoves), the agreed best first. */
  private auditMoves(t: JudgeTask, pair: readonly string[], board: JudgedBoard): string[] {
    return anchored(verdictMoves(t.job, pair.map((j) => t.reports[j] ?? null), pair.map((j) => t.boards[j] ?? null)), board.bestMove);
  }

  /** An audit the engine server can't make while it rests after a failure: owed (JudgesRecord.owed), till then unchecked. */
  private owe(t: JudgeTask, pair: readonly string[], board: JudgedBoard) {
    (this.jr.owed ??= {})[t.job.id] = { job: t.job, pair: [...pair], board, sent: t.boards[pair[0]!] ?? undefined, moves: this.auditMoves(t, pair, board) };
    this.uncheck(pair, 1);
  }

  /**
   * Verify after (Dec 4; docs/decisions/2026-12-04-judge-verify-after.md): a check the engine server can't make because the day's checks
   * are spent (an audit drawn, refused or owed; one answer used alone) goes on the residents' host's queue (LobbyIO.replay), replayed there
   * minutes later with the engine server's own Stockfish and node count; agreed numbers JUDGES.soloBlame or more off its numbers, and
   * off our own run on the devices' build, strike `judges`' accounts on their fair-play record then (judge-replays.ts), and nothing else. The job's numbers score it now, as an unaudited
   * job's do, and nobody is marked unaudited, benched or unvouched for it: the day's budget running out is ours, never the players'. A
   * judge with no account, or whose page runs another build, can't be struck, so it isn't queued for them. False with no queue (no hook), or when
   * nobody could be struck (the review of #1249, V4): the caller fails it closed as before.
   */
  private verifyAfter(kind: JudgeReplay["kind"], job: JudgeJob, judges: readonly string[], board: JudgedBoard, moves: string[], sent?: JudgedBoard | null): boolean {
    if (!this.io.replay) return false;
    const accounts = this.accountsOf(judges);
    const match = `${this.r.code}:${this.r.createdAt}`;
    const nodes = serveNodes(Object.keys(this.r.judges?.tasks ?? {}).length || 1);
    if (!accounts.length) return false;
    this.jr.stats.replayQueued++;
    this.io.replay({ id: `${match}:${job.id}`, kind, match, accounts, fen: job.fen, moves, nodes, job, board, ...(sent ? { sent } : {}) });
    return true;
  }

  /**
   * The day's checks are spent (the engine server refused one for the day's budget): no more audits or lone checks this match, and the
   * audits owed from a rest that aren't being asked now go on the replay queue (verifyAfter), their judges no longer unchecked for them.
   */
  private spend() {
    const jr = this.r.judges;
    if (!jr || jr.checksSpent) return;
    jr.checksSpent = true;
    for (const [id, o] of Object.entries(jr.owed ?? {})) {
      if (o.at !== undefined || !this.verifyAfter("audit", o.job, o.pair, o.board, o.moves, o.sent)) continue;
      delete jr.owed![id];
      this.uncheck(o.pair, -1);
    }
  }

  /**
   * The audits owed, one at a time, once the engine server can be asked again, and only between rounds: a round being scored waits for its
   * own audits, and the container is one queue for every lobby, so an owed audit asked as the round locks (or as the one before it is
   * answered) went ahead of them, and both could run out of time (the delta review 4 of #1194, M1). The next goes once the round's scores
   * are in (applyScores). One asked over a minute ago with no answer is taken as lost: a try (owedMissed), asked again while it has tries
   * left.
   */
  private payOwed() {
    const now = this.io.now();
    if (!this.checksOn) return;
    for (const [id, o] of Object.entries(this.r.judges?.owed ?? {})) if (o.at !== undefined && now - o.at >= 60_000) this.owedMissed(id);
    if (this.r.scoreRequest) return;
    const owed = Object.entries(this.r.judges?.owed ?? {});
    if (owed.some(([, o]) => o.at !== undefined)) return;
    const [id, o] = owed[0] ?? [];
    if (!id || !o) return;
    o.at = now;
    this.jr.stats.serverAudit++;
    this.askServer(`owed:${id}`, o.job.fen, o.moves, true);
  }

  /**
   * An owed audit asked with no answer (none in time, or lost): one of its JUDGES.owedTries, then it fails closed, so one the server never
   * answers can't hold up those behind it (the delta review 3 of #1194, M1).
   */
  private owedMissed(id: string) {
    const o = this.r.judges?.owed?.[id];
    if (!o) return;
    o.at = undefined;
    o.tries = (o.tries ?? 0) + 1;
    if (o.tries < this.jcfg.owedTries) return;
    delete this.jr.owed![id];
    this.unaudit(o.pair, `the engine server didn't answer an owed audit (${o.tries} tries)`, true);
  }

  /**
   * An owed audit's answer: blame only, as audited's (a strike on each of the pair JUDGES.soloBlame or more off), and the job is checked.
   * No answer: a try (owedMissed), asked again after the rest while it has tries left. Refused, rejected (the container will never search
   * it), or no verdict from it: it fails closed.
   */
  private owedScored(id: string, moves: MoveScore[] | null, refused: boolean, rejected: boolean) {
    const o = this.jr.owed![id]!;
    if (!moves && !refused && !rejected) {
      this.owedMissed(id);
      return this.payOwed();
    }
    delete this.jr.owed![id];
    const verdict = moves ? verdictBoard(o.job, moves, o.board) : null;
    // (Refused for the day's budget: replayed after the fact instead, its judges no longer unchecked for it: verifyAfter.)
    if (!verdict && refused && this.verifyAfter("audit", o.job, o.pair, o.board, o.moves, o.sent)) this.uncheck(o.pair, -1);
    else if (!verdict) this.unaudit(o.pair, refused ? SPENT : rejected ? "the engine server can't search their job" : "the engine server didn't answer an audit", true);
    else {
      this.uncheck(o.pair, -1);
      const off = distanceFrom(verdict, o.board);
      console.log(`judges: owed audit of ${id} in ${this.r.code}: the agreed numbers ${off.toFixed(1)} points off the engine server's`);
      if (off >= this.jcfg.soloBlame) {
        this.jr.stats.auditFailed++;
        this.distant(o.pair, `failed audit on ${id} (made after a rest): the agreed numbers ${off.toFixed(1)} points off the engine server's`, quickPart(o.job), o.sent);
      }
    }
    this.payOwed();
  }

  /**
   * The match is over: the second opinions never given (refereesOver); an audit still owed fails closed for its pair; with the day's checks spent (one out when they ran out, then
   * unanswered: spend left it to its answer), it's replayed after the fact instead (verifyAfter).
   */
  private owedAtEnd() {
    this.refereesOver(SCORE_TIMEOUT_MS);
    for (const o of Object.values(this.r.judges?.owed ?? {})) {
      if (this.r.judges?.checksSpent && this.verifyAfter("audit", o.job, o.pair, o.board, o.moves, o.sent)) this.uncheck(o.pair, -1);
      else this.unaudit(o.pair, "the engine server couldn't audit their job before the match ended", true);
    }
    if (this.r.judges?.owed) this.r.judges.owed = undefined;
  }

  /**
   * One judge's answer used alone: its partner gone or never answering in its window, and no engine server to check it (none, or it
   * couldn't). That board's round rests on one device's word, so it builds no fair-play case (afterJudging, noteFair); the rest of the
   * match is as vouched as before (the review of #1194, M1: unvouching the whole match let one late answer cost every player their pay
   * and everyone, a cheater too, their fair-play evidence). Where audits are due (an engine server set up, a public match), it fails
   * closed as an audit it couldn't make does, for every device given the job (`tried`): else one account lying while its partner stayed
   * silent had its lie score every round while the checks were resting (the delta review of #1194, M1). The silent one too, as the lie
   * can be for its pick. With the day's checks spent, the answer is replayed after the fact instead (verifyAfter, Dec 4): a strike on its
   * own account if it lied, as the lone check would have struck it, and nobody marked.
   */
  private useAlone(t: JudgeTask, a: string) {
    t.judges = [a];
    this.jr.stats.single++;
    // (A partner past its window that's still here may yet answer: its answer is compared then, for blame (lateAnswer). The delta
    // review of #1194, N3.)
    const pending = t.tried.filter((j) => j !== a && !(j in t.reports) && this.human(j)?.connected);
    if (pending.length) (this.jr.late ??= {})[t.job.id] = { job: t.job, judge: a, board: t.boards[a]!, pending, at: this.io.now() };
    if (t.want < 2) return;
    console.log(`judges: ${a}'s answer alone on ${t.job.id} in ${this.r.code}, with no engine server to check it: no fair-play evidence from that board this round`);
    if (!this.auditsDue) return;
    // (The day's checks spent: the answer is replayed after the fact, a strike on its own account if it's soloBlame or more off, as a lone
    // check's (loneScored); nobody is marked for it: verifyAfter.)
    if (this.r.judges?.checksSpent && this.verifyAfter("lone", t.job, [a], lookTrusted(t.boards[a]!, []), anchored(verdictMoves(t.job, [t.reports[a]!], [t.boards[a]!]), t.boards[a]!.bestMove), t.boards[a])) return;
    this.unaudit([...new Set([a, ...t.tried])], this.r.judges?.checksSpent ? SPENT : "a judge's answer stood alone, the engine server unable to check it");
  }

  /** The picks of a settled job to search again, the anchor first (recheckTargets: where a person picked); none: no close calls. */
  private closeCalls(t: JudgeTask, board: JudgedBoard): string[] {
    if (!t.job.picks.length) return [];
    // (Sawyer's Saw Swap: on the final numbers; its moves are never searched again: recheckView.)
    const flagged = recheckTargets(board, [...t.job.picks, ...board.botPicks], this.settings, t.job.priority ?? [], board.swapped);
    return flagged.length ? [recheckAnchor(board, board.swapped), ...flagged] : [];
  }

  /** A re-check's numbers go into the job's board (`moves`: as closeCalls gave them). */
  private deepen(t: JudgeTask, moves: readonly string[], deep: readonly MoveScore[]) {
    const b = t.done!.board;
    const checked = applyRecheck(b, moves.slice(1), deep, b.swapped);
    t.done = { ...t.done!, board: { ...b, bestMove: checked.bestMove, bestExpected: checked.bestExpected, expectedAfter: checked.expectedAfter, rechecked: checked.rechecked } };
  }

  /** A job's board is settled (agreed, two of three, one judge alone): its close calls re-checked, as below. */
  private settleBoard(t: JudgeTask, board: JudgedBoard, how: JudgeHow) {
    t.done = { board, how };
    if (t.deep && t.job.recheck && (how === "agreed" || how === "majority")) {
      if (!this.closeCalls(t, board).length) return;
      t.awaitDeep = { from: how === "agreed" ? [...t.judges] : [...(t.majorityPair ?? [])], until: this.io.now() + this.jcfg.deepWaitMs };
      return this.tryDeep(t);
    }
    this.recheck(t);
  }

  /** A settled job's close calls, if it has any, to the engine server; to players' devices when it can't (its budget spent, or resting). */
  private recheck(t: JudgeTask) {
    const now = this.io.now();
    if (!this.rechecksOn) return this.deviceCheck(t);
    const moves = this.closeCalls(t, t.done!.board);
    if (!moves.length) return;
    t.server = { kind: "recheck", id: `recheck:${t.job.id}`, at: now };
    this.jr.stats.serverRecheck++;
    this.askServer(t.server.id, t.job.fen, moves);
  }

  /**
   * The close calls' re-check on players' devices, when the engine server can't make it (the day's searches spent, resting, or silent on
   * this one: judgeTick): before, they stood on the quick numbers, and a player really in the top quarter was cut about 2.7 times as often
   * as with the server (docs/decisions/2026-12-21-host-recheck.md). Two devices (drawCheckers), and only numbers they give alike are used
   * (weighCheck). Five rules, each closing a way to cheat (the reviews of #1612):
   * - Nobody re-checks a move he has a stake in: never a device whose own pick is among them.
   * - Every re-check used is replayed after (replayCheck), so only in a public match with a replay queue, by devices with an account.
   * - A re-check strikes nobody by itself: only its replay does.
   * - Two devices, never a third: one that differs, is late, leaves or answers junk ends it, so one liar can't call in a friend.
   * - No round waits for one past SCORE_TIMEOUT_MS from its start, nor is one judge's answer alone re-checked: it had that whole time.
   * Where one can't be made, the quick numbers stand.
   */
  private deviceCheck(t: JudgeTask) {
    if (t.check || !t.done) return;
    const now = this.io.now();
    const again = this.closeCalls(t, t.done.board);
    const until = now + this.jcfg.deepWaitMs;
    const check: DeviceCheck = (t.check = { job: { ...t.job, id: `${t.job.id}${CHECK_ID}`, again }, waiting: [], answers: {}, until });
    const pair = again.length && until <= t.sentAt + SCORE_TIMEOUT_MS && t.done.how !== "single" && this.auditsDue && this.io.replay ? this.drawCheckers(t, again) : [];
    if (pair.length < 2) return void (check.found = null);
    const { recheckLoss, recheckMax, recheckCutLoss, recheckCutMax } = this.settings;
    check.job.recheck = { recheckLoss, recheckMax, recheckCutLoss, recheckCutMax, recheckNodes: this.checkNodes(pair) };
    this.jr.stats.deepJobs++;
    check.waiting = pair;
    for (const id of pair) this.io.send(id, { t: "judge", key: this.r.round?.key ?? "", jobs: [check.job] });
  }

  /**
   * The two devices for a re-check of these moves (fewer: too few can), drawn as judges are (drawJudges: never two of one account, not this round's pair while others can), but no
   * speed counts over the median's and no class goes first: a claimed one, or answers that come at once, buys no better chance of being
   * drawn (the second review of #1612). Never one whose own pick is re-checked, one with no account to strike or on another build, or
   * one that had the job and hasn't answered it, or let a whole window pass before (`quiet`): it would hold this up too.
   */
  private drawCheckers(t: JudgeTask, moves: readonly string[]): string[] {
    const load = new Map<string, number>();
    for (const x of Object.values(this.r.judges?.tasks ?? {})) for (const j of x.check?.waiting ?? []) load.set(j, (load.get(j) ?? 0) + 1);
    const picks = this.r.scoreRequest?.jobs.find((j) => j.boardId === t.boardId)?.humanPicks ?? {};
    const free = (id: string) => !!this.r.accounts?.[id] && this.ourBuild(id) && !this.quiet(id) && !moves.includes(picks[id] ?? "") && (!t.tried.includes(id) || id in t.reports);
    return drawJudges(() => this.jrng(), this.judgeDevices().filter((d) => free(d.id)), 2, { ...this.jcfg, medianCap: 1 }, load, new Set(), undefined, this.apart);
  }

  /**
   * Two devices' re-check that scored a job, on the replay queue under its own id: every one, whether the day's searches are spent or the
   * engine server is only silent. What's kept is what the two said of the moves they searched, nothing of the quick judges' numbers, so
   * JUDGES.soloBlame or more off strikes those two, for their own numbers alone. (Never `owe`d: that would hold honest judges back.)
   */
  private replayCheck(c: DeviceCheck) {
    this.verifyAfter("recheck", c.job, Object.keys(c.answers), scoresBoard(c.found!), c.found!.map((m) => m.move));
  }

  /**
   * A device check's node count: what the slower device does in JUDGES.deepWindowMs (deepFit), at most the engine
   * server's for two computers and the game's own re-check (recheckNodes) with a phone; at least deepFloorNodes.
   */
  private checkNodes(pair: readonly string[]): number {
    const cfg = this.jcfg;
    const computers = pair.every((id) => this.human(id)?.device === "computer");
    const boards = Object.keys(this.r.judges?.tasks ?? {}).length || 1;
    return Math.max(cfg.deepFloorNodes, Math.floor(Math.min((computers ? cfg.deepNodes : this.settings.recheckNodes) / boards, this.deepFit(pair)) / 100_000) * 100_000);
  }

  /** A device's answer to a re-check (deviceCheck). */
  private checkAnswer(playerId: string, t: JudgeTask, deep: MoveScore[]) {
    const c = t.check;
    if (!c || c.found !== undefined || !c.waiting.includes(playerId)) return;
    c.waiting = c.waiting.filter((j) => j !== playerId);
    const scores = againScores(t.job.fen, c.job.again!, deep);
    if (scores) c.answers[playerId] = scores;
    else if (scores === null) this.jr.stats.invalid++;
    this.weighCheck(t);
    this.afterJudging();
  }

  /** A device check so far: over once both have answered, or one can't any more. Alike, their numbers are used; else the quick ones stand. */
  private weighCheck(t: JudgeTask) {
    const c = t.check;
    if (!c || c.found !== undefined) return;
    const [a, b] = Object.values(c.answers);
    if (!b && c.waiting.length + (a ? 1 : 0) === 2) return;
    c.found = a && b && a.every((m, i) => Math.abs(m.expected - b[i]!.expected) <= this.jcfg.tolerance) ? a : null;
    if (c.found) this.jr.stats.deepAgreed++;
    else if (b) this.jr.stats.deepDisagreed++;
    if (!c.found) console.log(`judges: two devices' re-checks of ${t.job.id} in ${this.r.code} ${b ? "differ" : "can't both come"}: the quick numbers stand`);
  }

  /** A device check that's over goes into the job's board, unless the engine server may still answer (its numbers come first). */
  private closeCheck(t: JudgeTask) {
    const c = t.check;
    if (!c || c.found === undefined || t.server || !t.done) return;
    t.check = undefined;
    if (!c.found) return;
    this.deepen(t, c.job.again!, c.found);
    this.replayCheck(c);
  }

  /** A device's re-check of a job's close calls (deviceCheck, or deep checks). */
  private judgedDeep(playerId: string, key: string, id: string, deep: MoveScore[]) {
    if (typeof id !== "string" || !Array.isArray(deep) || deep.length > 256) return;
    if (id.endsWith(CHECK_ID)) {
      const of = this.r.phase === "scoring" && this.r.round?.key === key ? this.r.judges?.tasks?.[id.slice(0, -CHECK_ID.length)] : undefined;
      return of && this.checkAnswer(playerId, of, deep);
    }
    const t = this.r.judges?.tasks?.[id.replace(/~ref$/, "")];
    if (this.r.phase !== "scoring" || this.r.round?.key !== key || !t?.job.recheck) return;
    if (!t.judges.includes(playerId) && t.refereeBy !== playerId) return;
    if (t.deepReports?.[playerId]) return;
    (t.deepReports ??= {})[playerId] = deep;
    this.tryDeep(t);
    this.afterJudging();
  }

  /** Deep checks: the re-checks are in from the devices that agreed: identical, used; else the engine server re-checks. */
  private tryDeep(t: JudgeTask) {
    const w = t.awaitDeep;
    if (!w || !t.done || !w.from.every((j) => t.deepReports?.[j] && t.reports[j])) return;
    const boards = w.from.map((j) => judgedBoard(t.job, { ...t.reports[j]!, deep: t.deepReports![j]! }));
    w.from.forEach((j, i) => {
      if (boards[i]) return;
      this.jr.stats.invalid++;
      this.strike(j, `re-check for ${t.job.id} doesn't hold together`);
    });
    if (boards.every((b) => b) && boardsAgree(boards[0]!, boards[1]!, this.jcfg.tolerance).agree) {
      this.jr.stats.deepAgreed++;
      t.awaitDeep = undefined;
      // (A re-check changes only numbers: the replies settled with the quick part stand. The look past the Saw Swap as with the quick
      // part: agreedBoard.)
      t.done = { ...t.done, board: { ...agreedBoard(boards[0]!, boards[1]!), replies: t.done.board.replies } };
      return;
    }
    this.jr.stats.deepDisagreed++;
    console.log(`judges' re-checks disagree: ${this.r.code} job ${t.job.id} (${w.from.join(" v ")})`);
    t.deepBoards = Object.fromEntries(w.from.map((j, i) => [j, boards[i] ?? null]));
    this.deepFallback(t, "the devices' re-checks disagree");
  }

  /** Deep checks that disagreed or came too late: re-checked as any other job's (the engine server, or two devices afresh). */
  private deepFallback(t: JudgeTask, why: string) {
    t.awaitDeep = undefined;
    if (!t.done) return;
    console.log(`judges: ${why} on ${t.job.id} in ${this.r.code}: re-checked again`);
    this.recheck(t);
  }

  private askServer(id: string, fen: string, moves: string[], audit = false, extra: string[] = []) {
    this.io.serverScore!({ id, fen, moves, ...(extra.length ? { extra } : {}), boards: Object.keys(this.r.judges?.tasks ?? {}).length || 1, ...(audit ? { audit: true as const } : {}) });
  }

  /**
   * A check whose answer scores its job (an audit, one judge's answer alone, a dispute's verdict): the engine server scores the listed
   * moves, and a few of its own quick look that no device listed (JUDGES.checkExtra, extraMoves), kept on the job so they never blame
   * (blameMoves). A check for blame alone (an owed audit, a replay, a late answer's) asks the listed moves only.
   */
  private askCheck(t: JudgeTask, kind: "audit" | "lone" | "verdict", moves: string[], early = false, again = false) {
    const extra = extraMoves(t.job, moves, this.jcfg.checkExtra);
    // (Asked early, it's named as the audit it stands in for. An audit asked anew beside one still out has its own id.)
    const id = early ? `audit:${t.job.id}` : `${kind}:${t.job.id}${again ? "~again" : ""}`;
    t.server = { kind, id, at: this.io.now(), ...(extra.length ? { extra } : {}), ...(early ? { early: moves } : {}) };
    this.askServer(t.server.id, t.job.fen, moves, kind !== "verdict", extra);
  }

  /** The numbers blame reads from a check's answer: the listed moves' alone, never those the server added. */
  private blameMoves(moves: MoveScore[], extra: readonly string[] | undefined): MoveScore[] {
    return extra?.length ? moves.filter((m) => !extra.includes(m.move)) : moves;
  }

  /**
   * Two judges disagree. A third device that can do the job (a capable one when the job carries a deep re-check) gets
   * it, and the engine server is asked for its verdict at the same moment: whichever settles it first stands (two of
   * three devices exactly alike, or the server's verdict), so a dispute is never slower than the server alone. With no
   * engine server, the third device settles it (or the more trusted judge, if it can't).
   */
  private dispute(t: JudgeTask, a: string, b: string) {
    t.judges = [a, b];
    t.waitUntil = undefined;
    const pool = t.deep ? this.judgeDevices().filter((d) => this.capable(d.id)) : this.judgeDevices();
    // (From the two's class when they share one: the referee races the server's verdict.)
    const kind = this.kindOf(a) === this.kindOf(b) ? this.kindOf(a) : undefined;
    const [ref] = drawJudges(() => this.jrng(), pool, 1, this.jcfg, new Map(), new Set(t.tried), kind);
    if (ref) {
      t.refereed = true;
      t.refereeBy = ref;
      t.tried.push(ref);
      const id = `${t.job.id}~ref`;
      (this.jr.referees ??= {})[id] = { job: { ...t.job, id }, by: ref, boards: { [a]: t.boards[a]!, [b]: t.boards[b]! }, at: this.io.now() };
      this.owes(ref, id);
      this.io.send(ref, { t: "judge", key: this.r.round?.key ?? "", jobs: [{ ...t.job, id }] });
    }
    // (Resting after a failure, the engine server is still asked when there's no third device: else an honest disagreement unvouches the
    // match, as with no server at all. The delta review of #1194, S1.)
    if (this.judgeServerOn || (this.serverOn && !ref)) return this.askVerdict(t);
    if (ref) {
      t.server = { kind: "referee", id: `${t.job.id}~ref`, at: this.io.now() };
      return;
    }
    this.fallback(t, "no engine server, and no third device");
  }

  /** The engine server's verdict on a dispute: it scores every move either judge scored. */
  private askVerdict(t: JudgeTask) {
    const [a, b] = t.judges as [string, string];
    this.jr.stats.serverVerdict++;
    this.askCheck(t, "verdict", anchored(verdictMoves(t.job, [t.reports[a]!, t.reports[b]!], [t.boards[a]!, t.boards[b]!]), t.boards[a]!.bestMove));
  }

  /**
   * A dispute's verdict didn't come (no answer, refused, rejected, or empty). A third device still out on it settles it in its window, as
   * a dispute during a rest does (two of three: refereeAnswer); only if it doesn't, the fallback. Before, the fallback came at once, before
   * the third device had searched, and picked the device reporting the higher speed: a modified app's lie won, scored everyone's paid result
   * and marked the two honest devices (the delta review 3 of #1194, M2).
   */
  private noVerdict(t: JudgeTask, why: string) {
    const id = `${t.job.id}~ref`;
    const ref = this.r.judges?.referees?.[id];
    if (ref && this.io.now() < ref.at + this.jcfg.refereeWaitMs) {
      console.log(`judges: ${why} on ${t.job.id} in ${this.r.code}; the third device settles it`);
      t.server = { kind: "referee", id, at: ref.at };
      return;
    }
    this.fallback(t, why);
  }

  /**
   * A dispute with no verdict: the judge with fewer strikes stands, as the host's did; between two alike, the judges' random draw (never the
   * speed a device reports, which a modified app sets to the top: the delta review 3 of #1194, M2). Where audits are due it fails closed
   * for the job's devices (unaudit); else the match is unvouched.
   */
  private fallback(t: JudgeTask, why: string) {
    const strikes = (j: string) => this.jr.devices[j]?.strikes ?? 0;
    const valid = t.judges.filter((j) => t.boards[j]);
    const fewest = valid.filter((j) => strikes(j) === Math.min(...valid.map(strikes)));
    const pick = fewest.length > 1 ? fewest[Math.min(fewest.length - 1, Math.floor(this.jrng() * fewest.length))]! : fewest[0]!;
    console.log(`judges: ${why}; using ${pick}'s answer for job ${t.job.id} in ${this.r.code}`);
    this.jr.stats.fallback++;
    t.server = undefined;
    // (Sawyer's Saw Swap: its look only if the other judge looked exactly alike; else those moves as they stand: lookTrusted.)
    t.done = { board: lookTrusted(t.boards[pick]!, valid.filter((j) => j !== pick).map((j) => t.boards[j])), how: "fallback" };
    // (Where audits are due, it fails closed for the job's devices, the referee too, as an answer used alone does (useAlone): a silent
    // referee during a rest cost every player their pay (the delta review 2 of #1194, S2). A friends' lobby, or none set up: unvouched.)
    if (this.auditsDue) this.unaudit([...new Set([...t.judges, ...(t.refereeBy ? [t.refereeBy] : [])])], "two judges disagreed with no verdict");
    else this.unvouch("two judges disagreed with no verdict");
  }

  /** The engine server gave the judges no answer: nothing more asked of it for JUDGES.serverRestMs (judgeServerOn). */
  private rest(id: string) {
    const until = this.io.now() + this.jcfg.serverRestMs;
    if ((this.jr.restUntil ?? 0) < until) console.log(`judges: no answer from the engine server (${id.split(":")[0]}) in ${this.r.code}: asked nothing more for ${this.jcfg.serverRestMs / 1000} s`);
    this.jr.restUntil = until;
  }

  /** A late judge that will never answer (gone, or too long): nothing more to compare. */
  private lateGone(id: string, judge?: string) {
    const late = this.r.judges?.late?.[id];
    if (!late) return;
    late.pending = judge ? late.pending.filter((j) => j !== judge) : [];
    if (!late.pending.length) delete this.r.judges!.late![id];
  }

  /**
   * The engine server's answer (null: it couldn't). `refused`: it was never asked, the day's budget for it spent (engine.ts takeBudget).
   * `rejected`: the container will never search it (its 400, or a position Stockfish refuses: engine.ts containerScore), so that job fails
   * closed now, with no rest and nothing owed (the delta review 3 of #1194, M1: read as no answer, one request over 8 moves rested the
   * lobby, and owed, again after every rest). Any other null to the judges (no answer in time, an error) rests the engine server for them
   * (JUDGES.serverRestMs); a refused check (an audit, a lone answer: the day's checks spent) stops the checks for the match. The review of
   * #1194, S3.
   */
  serverScored(id: string, moves: MoveScore[] | null, refused = false, rejected = false) {
    // (Two devices' different boss moves: the better for him plays.)
    if (this.r.bossCheck?.server === id && this.r.phase === "boss") return this.bossServerScored(moves);
    if (!moves && this.r.judges) {
      if (refused) {
        if (/^(audit|lone|owed):/.test(id)) this.spend();
        else this.jr.rechecksSpent = utcDay(this.io.now());
      } else if (!rejected) this.rest(id);
    }
    if (id.startsWith("owed:") && this.r.judges?.owed?.[id.slice(5)]) return this.owedScored(id.slice(5), moves, refused, rejected);
    const spot = this.r.judges?.spots?.[id];
    if (spot) {
      delete this.r.judges!.spots![id];
      if (!moves) return void this.jr.stats.serverFailed++;
      const judges = Object.keys(spot.boards);
      const boards = judges.map((j) => spot.boards[j]!);
      const verdict = verdictBoard(spot.job, moves, boards[0]!);
      if (!verdict) return;
      // (A late answer's dispute that went to a third device too: its second opinion decides the blame instead.)
      if (spot.refereed) return;
      const { blamed, distances } = blameJudge(verdict, boards, this.jcfg.blameMargin, this.jcfg.soloBlame);
      for (const i of blamed) {
        this.jr.stats.spotCaught++;
        this.distant([judges[i]!], `${judges.length === 1 ? "spot check" : "late answer's dispute"} on ${spot.job.id}: ${distances[i]!.toFixed(1)} points off the engine server`, quickPart(spot.job), boards[i]!);
      }
      return;
    }
    const t = Object.values(this.r.judges?.tasks ?? {}).find((x) => x.server?.id === id);
    if (!t || this.r.phase !== "scoring") return;
    const { kind, at, extra, early } = t.server!;
    t.server = undefined;
    if (!moves) this.jr.stats.serverFailed++;
    if (kind === "audit") {
      this.audited(t, moves, this.io.now() - at >= SERVER_WAIT_MS, rejected, extra);
      return this.afterJudging();
    }
    if (kind === "lone") {
      this.loneScored(t, moves, extra, !!early);
      return this.afterJudging();
    }
    if (kind === "recheck") {
      // Close calls: the deep numbers go in (if the server couldn't answer, players' devices re-check them, or have by now).
      if (moves && t.done) {
        t.check = undefined;
        const b = t.done.board;
        const asked = this.closeCalls(t, b);
        this.deepen(t, asked, moves);
        // Two devices' re-checks disagreed: the one further from the server's (by blameMargin) is struck. An app from before
        // Oct 16 leaves out the picks scored above the first line, and only those: a re-check missing nothing else isn't
        // compared, so an honest older device isn't struck (docs/decisions/2026-10-16-the-best-move-is-the-highest-scored.md).
        if (t.deepBoards) {
          const older = (j: string) => {
            const missing = asked.filter((m) => !t.deepReports?.[j]?.some((x) => x?.move === m));
            return missing.length > 0 && missing.every((m) => (b.expectedAfter[m] ?? -1) > b.bestExpected);
          };
          const ids = Object.keys(t.deepBoards).filter((j) => t.deepBoards![j] && !older(j));
          if (ids.length === 2) {
            const { blamed, distances } = blameJudge(t.done.board, ids.map((j) => t.deepBoards![j]!), this.jcfg.blameMargin, this.jcfg.soloBlame);
            for (const i of blamed) this.distant([ids[i]!], `re-check on ${t.job.id} ${distances[i]!.toFixed(1)} points off the engine server's`, t.job, t.deepBoards![ids[i]!]!);
          }
        }
      } else if (!moves) {
        console.log(`judges: engine server ${refused ? "refused (the day's budget spent)" : "didn't answer"} a re-check in ${this.r.code}: players' devices re-check, or the judges' numbers stand`);
        if (!rejected) this.deviceCheck(t);
      }
      return this.afterJudging();
    }
    if (!moves) {
      this.noVerdict(t, "engine server unavailable (down, out of budget or slow)");
      return this.afterJudging();
    }
    // The verdict: the server's numbers. The bots' picks follow the judge closer to it when the other is struck, else the verdict's own.
    const [a, b] = t.judges as [string, string];
    // (Blame on the listed moves alone: an added one can only score the job. blameMoves.)
    const first = verdictBoard(t.job, this.blameMoves(moves, extra), t.boards[a]!);
    if (!first) {
      this.noVerdict(t, "engine server's verdict was empty");
      return this.afterJudging();
    }
    const { blamed, distances } = blameJudge(first, [t.boards[a]!, t.boards[b]!], this.jcfg.blameMargin, this.jcfg.soloBlame);
    // (A tie: the judge with fewer strikes.)
    const strikesOf = (j: string) => this.jr.devices[j]?.strikes ?? 0;
    const closer = distances[0]! < distances[1]! || (distances[0] === distances[1] && strikesOf(a) <= strikesOf(b)) ? a : b;
    // (The server names no replies: only those both judges name alike count, as when they agree. Nor does it look past Sawyer's Saw
    // Swap: the closer judge's look counts only when the other's is exactly alike; else those moves are scored as they stand, the bots
    // picking as plain chess has them: lookTrusted.)
    const look = lookTrusted(t.boards[closer]!, [t.boards[closer === a ? b : a]]);
    const scored = verdictBoard(t.job, moves, look)!;
    // (A verdict that strikes nobody: the bots pick from its own numbers, never from either device's list of top moves (verdictBots; the
    // delta review 4 of #1194, m1). One struck: the other's, the closer by blameMargin or more.)
    const verdict = blamed.length ? scored : { ...scored, ...verdictBots(t.job, scored, look.swapped) };
    t.done = { board: { ...verdict, replies: sharedReplies([verdict, t.boards[a]!, t.boards[b]!]), ...(look.swapped ? { swapped: look.swapped } : {}) }, how: "verdict" };
    const refereed = !!t.refereed;
    console.log(`judges: verdict for ${t.job.id} in ${this.r.code}: ${a} ${distances[0]!.toFixed(1)} and ${b} ${distances[1]!.toFixed(1)} points off${refereed ? " (a third device decides who's to blame)" : ""}`);
    // A third device will say exactly who was off; without one, blame goes by distance from the verdict.
    // (Kept meanwhile, in case the third device never answers: refereesOver. Its word was asked for and is missing then, so a strike needs
    // JUDGES.soloBlame, the same margin with two answers as with one.)
    const blame = blamed.filter((i) => !t.refereeBy || distances[i]! >= this.jcfg.soloBlame).map((i) => ({ id: i === 0 ? a : b, why: `${distances[i]!.toFixed(1)} points off the engine server's verdict on ${t.job.id}` }));
    const ref = refereed ? this.r.judges?.referees?.[`${t.job.id}~ref`] : undefined;
    if (!refereed) for (const x of blame) this.distant([x.id], x.why, quickPart(t.job), t.boards[x.id]!);
    else if (ref && blame.length) ref.blame = blame;
    this.afterJudging();
  }

  /**
   * An audit's answer (the outside review of Dec 3, issue 2): the engine server's numbers score the job, as a verdict's do, and the
   * judges' agreed numbers JUDGES.soloBlame or more off them on any move
   * are a failed audit: a strike on each of the two, on their accounts' record once our own run differs too (distant). No
   * answer: the agreed numbers stand, their close calls re-checked as any agreed job's (by the devices asked while the server was silent,
   * if they were: judgeTick; not after a whole wait for the server already).
   * `rejected`: the container will never search it, so it fails closed now, never owed (the delta review 3 of #1194, M1). Refused for the
   * day's budget (checksSpent): replayed after the fact (verifyAfter, Dec 4).
   */
  private audited(t: JudgeTask, moves: MoveScore[] | null, waited: boolean, rejected = false, extra?: readonly string[]) {
    const { board: agreed, how } = t.done!;
    const pair = how === "majority" ? (t.majorityPair ?? t.judges) : t.judges;
    // (`listed`: what blame compares, without the moves the server added: blameMoves.)
    const listed = moves ? verdictBoard(t.job, this.blameMoves(moves, extra), agreed) : null;
    const verdict = listed && verdictBoard(t.job, moves!, agreed);
    if (!listed || !verdict) {
      // (The agreed numbers score the round. No answer (the server now rests): the audit is owed, made after the rest (owe). Refused,
      // rejected, or an answer no verdict can be built from: it fails closed for the pair, their results paying as a solo game's, unranked:
      // unaudit.)
      console.log(`judges: no audit of ${t.job.id} in ${this.r.code} (the engine server didn't answer): the agreed numbers stand`);
      const spent = !moves && !rejected && this.r.judges?.checksSpent;
      if (!moves && !rejected && !spent) this.owe(t, pair, agreed);
      else if (!spent || !this.verifyAfter("audit", t.job, pair, agreed, this.auditMoves(t, pair, agreed), t.boards[pair[0]!])) {
        this.unaudit(pair, spent ? SPENT : rejected ? "the engine server can't search their job" : "the engine server didn't answer an audit");
      }
      if (!waited && !t.check) this.settleBoard(t, agreed, how);
      return;
    }
    t.check = undefined;
    const off = distanceFrom(listed, agreed);
    const failed = off >= this.jcfg.soloBlame;
    console.log(`judges: audit of ${t.job.id} in ${this.r.code}: the agreed numbers ${off.toFixed(1)} points off the engine server's${failed ? ": failed" : ""}`);
    // (The server names no replies: only those the agreed board names alike count. The look past Sawyer's Saw Swap as agreed: agreedBoard.)
    t.done = { board: { ...verdict, replies: sharedReplies([verdict, agreed]), ...(agreed.swapped ? { swapped: agreed.swapped } : {}) }, how: "audit" };
    if (!failed) return;
    this.jr.stats.auditFailed++;
    this.distant(pair, `failed audit on ${t.job.id}: the agreed numbers ${off.toFixed(1)} points off the engine server's`, quickPart(t.job), t.boards[pair[0]!]);
  }

  /**
   * The engine server's answer on one judge's answer alone (its partner late or gone; the outside review of Dec 3, issue 3): its numbers
   * score the job, as a verdict's do, and the judge JUDGES.soloBlame or more off them is struck. A late partner's answer is still compared
   * when it comes (lateAnswer). No answer: that judge's numbers are used alone, and the match rests on one device's word (unvouched).
   */
  private loneScored(t: JudgeTask, moves: MoveScore[] | null, extra?: readonly string[], early = false) {
    const a = t.judges.find((j) => t.boards[j]);
    if (!a) return;
    const pending = t.judges.filter((j) => !(j in t.reports));
    // (Its look past Sawyer's Saw Swap is one device's word: as plain chess, lookTrusted.)
    const lone = lookTrusted(t.boards[a]!, []);
    const listed = moves ? verdictBoard(t.job, this.blameMoves(moves, extra), lone) : null;
    const verdict = listed && verdictBoard(t.job, moves!, lone);
    if (!listed || !verdict) {
      // (The server couldn't (the day's checks spent, failing, timed out): the partner keeps the rest of its window to answer and match;
      // only if it never does is the answer used alone. The review of #1194, M1. `noLone`: after a null the checks are off already (a
      // rest, or checksSpent), but the server can also answer with numbers no verdict can be built from; then it stops the lobby asking
      // again every grace (its delta review, N1).)
      t.noLone = true;
      t.waitUntil = undefined;
      return this.settleTask(t);
    }
    const { blamed, distances } = blameJudge(listed, [lone], this.jcfg.blameMargin, this.jcfg.soloBlame);
    // (`failed`: asked at once in place of the pair's audit, and it failed: the partner's answer agreeing later is struck as that audit
    // would have struck both. lateAnswer.)
    if (pending.length) (this.jr.late ??= {})[t.job.id] = { job: t.job, judge: a, board: t.boards[a]!, pending, at: this.io.now(), ...(early && blamed.length ? { failed: distances[0]! } : {}) };
    t.judges = [a];
    if (blamed.length) {
      this.jr.stats.spotCaught++;
      this.distant([a], `its answer alone on ${t.job.id}: ${distances[0]!.toFixed(1)} points off the engine server's`, quickPart(t.job), t.boards[a]!);
    }
    t.done = { board: { ...verdict, replies: sharedReplies([verdict, lone]) }, how: "verdict" };
  }

  /**
   * A judge's answer that came after the job was settled on the other's: compared now. Agreement: nothing to do.
   * Disagreement: a dispute after the fact (blame only; the round's scores stand): a third device's second opinion,
   * and the engine server.
   */
  private lateAnswer(playerId: string, id: string, report: JudgeReport) {
    const late = this.r.judges!.late![id]!;
    late.pending = late.pending.filter((j) => j !== playerId);
    if (!late.pending.length) delete this.r.judges!.late![id];
    const mine = judgedBoard(quickPart(late.job), report);
    if (!mine) {
      this.jr.stats.invalid++;
      return this.strike(playerId, `late report for ${id} doesn't hold together`);
    }
    if (boardsAgree(late.board, mine, this.jcfg.tolerance).agree) {
      this.jr.stats.lateAgreed++;
      if (late.failed !== undefined) {
        this.jr.stats.auditFailed++;
        this.distant([playerId], `failed audit on ${id}: the agreed numbers ${late.failed.toFixed(1)} points off the engine server's`, quickPart(late.job), mine);
      }
      return;
    }
    this.jr.stats.lateDisagreed++;
    console.log(`judges disagree (late): ${this.r.code} job ${id} (${late.judge} v ${playerId}); the scores used stand`);
    const [ref] = drawJudges(() => this.jrng(), this.judgeDevices(), 1, this.jcfg, new Map(), new Set([late.judge, playerId]));
    if (ref) {
      const rid = `${id}~ref`;
      (this.jr.referees ??= {})[rid] = { job: { ...late.job, id: rid }, by: ref, boards: { [late.judge]: late.board, [playerId]: mine }, at: this.io.now() };
      this.owes(ref, rid);
      this.io.send(ref, { t: "judge", key: this.r.round?.key ?? "", jobs: [{ ...late.job, id: rid }] });
    }
    // (A third device's exact second opinion settles the blame; the engine server only when there's none.)
    if (this.judgeServerOn && !ref) {
      const sid = `late:${id}`;
      (this.jr.spots ??= {})[sid] = { job: late.job, boards: { [late.judge]: late.board, [playerId]: mine }, ...(ref ? { refereed: true } : {}) };
      this.jr.stats.serverSpot++;
      this.askServer(sid, late.job.fen, anchored(verdictMoves(late.job, [], [late.board, mine]), late.board.bestMove));
    }
  }

  /**
   * Second opinions asked over `ms` ago and never given: no longer waited for, and the engine server's verdict on the dispute, if one came,
   * blames a judge JUDGES.soloBlame points or more off it (serverScored). Called as a round's scoring starts, a minute on (an answer is
   * heard till then), and at the match's end for those past their window.
   */
  private refereesOver(ms: number) {
    const now = this.io.now();
    for (const [id, ref] of Object.entries(this.r.judges?.referees ?? {})) {
      if (now - ref.at <= ms) continue;
      delete this.jr.referees![id];
      for (const x of ref.blame ?? []) this.distant([x.id], `${x.why} (the third device never answered)`, quickPart(ref.job), ref.boards[x.id]!);
    }
  }

  /**
   * A third device's second opinion on a dispute: whichever judge it doesn't match is the odd one out. Two others alike prove nothing on
   * an account by themselves either: our own run decides that, as for a distance (distant; Jan 1, the second review's A).
   */
  private refereeAnswer(playerId: string, id: string, report: JudgeReport) {
    const ref = this.r.judges!.referees![id]!;
    if (ref.by !== playerId) return;
    delete this.r.judges!.referees![id];
    const mine = judgedBoard(quickPart(ref.job), report);
    if (!mine) {
      this.jr.stats.invalid++;
      this.strike(playerId, `second opinion on ${id} doesn't hold together`);
      // (As if it never answered: the verdict's distance blames, now if it's in, else once it comes.)
      for (const x of ref.blame ?? []) this.distant([x.id], x.why, quickPart(ref.job), ref.boards[x.id]!);
      const open = Object.values(this.r.judges?.tasks ?? {}).find((x) => x.server?.kind === "verdict" && `${x.job.id}~ref` === id);
      if (open) open.refereed = undefined;
      return;
    }
    const matches = Object.entries(ref.boards).filter(([, b]) => b && boardsAgree(mine, b, this.jcfg.tolerance).agree).map(([j]) => j);
    this.jr.stats.refereed++;
    // A dispute waiting on this: two of three decide the scores (and the re-check goes to those two).
    const t = Object.values(this.r.judges?.tasks ?? {}).find((x) => (x.server?.kind === "referee" && x.server.id === id) || (x.server?.kind === "verdict" && `${x.job.id}~ref` === id));
    if (t && this.r.phase === "scoring" && (matches.length === 1 || t.server?.kind === "referee")) {
      // (Settled two of three before the server's verdict came: its answer, when it comes, is ignored.)
      t.server = undefined;
      if (matches.length === 1) {
        this.jr.stats.majority++;
        const { deep, ...quick } = report;
        t.reports[playerId] = quick as JudgeReport;
        if (Array.isArray(deep) && t.job.recheck) (t.deepReports ??= {})[playerId] = deep;
        t.judges = [matches[0]!];
        t.majorityPair = [matches[0]!, playerId];
        this.accept(t, { ...agreedBoard(ref.boards[matches[0]!]!, mine), replies: sharedReplies([ref.boards[matches[0]!]!, mine]) }, "majority");
      } else this.fallback(t, "the second opinion matched neither judge");
      this.afterJudging();
    }
    if (matches.length !== 1) return void console.log(`judges: second opinion on ${id} in ${this.r.code} matched ${matches.length ? "both" : "neither"}: no blame`);
    for (const j of Object.keys(ref.boards)) if (j !== matches[0]) this.distant([j], `differed from two others on ${ref.job.id.replace(/~ref$/, "")}`, quickPart(ref.job), ref.boards[j]!);
  }

  /** The judges' timers: a late second judge, a judge that never answered, an engine server that never did. */
  private judgeTick() {
    const tasks = this.r.judges?.tasks;
    if (this.r.phase !== "scoring" || !tasks) return;
    const now = this.io.now();
    for (const t of Object.values(tasks)) {
      const check = t.check;
      if (check && check.found === undefined && now >= check.until) {
        this.jr.stats.deepLate++;
        check.found = null;
        console.log(`judges: re-checks of ${t.job.id} in ${this.r.code} late (${check.waiting.join(", ")}): the quick numbers stand`);
      }
      if (t.server && now >= t.server.at + waitFor(t.server.kind, this.jcfg.refereeWaitMs)) {
        if (t.server.kind === "referee") this.fallback(t, "no second opinion in time");
        else this.serverScored(t.server.id, null);
        continue;
      }
      // (Silent on a close call, or on an audit whose job has one: players' devices re-check it meanwhile, so the round never waits past
      // the server's own time. Its answer still comes first if it comes.)
      if (!t.check && this.besideAt(t) <= now) this.deviceCheck(t);
      if (t.awaitDeep && now >= t.awaitDeep.until) {
        this.jr.stats.deepLate++;
        this.deepFallback(t, `re-checks late (${t.awaitDeep.from.filter((j) => !t.deepReports?.[j]).join(", ")})`);
        continue;
      }
      if (t.done || t.server) continue;
      for (const j of t.judges.filter((x) => !(x in t.reports) && now >= (t.sent[x] ?? t.sentAt) + SCORE_TIMEOUT_MS)) {
        console.log(`judge timed out: ${this.r.code} ${j} on job ${t.job.id}`);
        t.judges = t.judges.filter((x) => x !== j);
        if (!Object.values(t.boards).some((b) => b)) this.replaceJudge(t);
      }
      this.settleTask(t);
    }
    this.afterJudging();
  }

  /**
   * When devices re-check a job's close calls beside a silent engine server: as late as leaves them their time before its
   * request gives up, or the round's 15 s are over (500 ms to spare, for a late alarm). Never: Infinity.
   */
  private besideAt(t: JudgeTask): number {
    if (t.server?.kind !== "recheck" && t.server?.kind !== "audit") return Infinity;
    return Math.min(t.server.at + ENGINE_SERVER.requestMs, t.sentAt + SCORE_TIMEOUT_MS - 500) - this.jcfg.deepWaitMs;
  }

  /** The next judges' deadline, as the lobby's timer. Every open job has one, so the lobby's timer is never gone while a job is open. */
  private armJudgeTimer() {
    const now = this.io.now();
    const times: number[] = [];
    for (const t of Object.values(this.r.judges?.tasks ?? {})) {
      if (t.server) times.push(t.server.at + waitFor(t.server.kind, this.jcfg.refereeWaitMs));
      if (t.awaitDeep) times.push(t.awaitDeep.until);
      if (t.check && t.check.found === undefined) times.push(t.check.until);
      if (!t.check && this.besideAt(t) < Infinity) times.push(this.besideAt(t));
      if (t.done || t.server) continue;
      const before = times.length;
      if (t.waitUntil !== undefined) times.push(t.waitUntil);
      for (const j of t.judges) if (!(j in t.reports)) times.push((t.sent[j] ?? t.sentAt) + SCORE_TIMEOUT_MS);
      // (A device that dropped it by disconnecting: the job waits for it till then, mayReturn.)
      for (const j of this.mayReturn(t, now)) times.push((t.sent[j] ?? t.sentAt) + SCORE_TIMEOUT_MS);
      // (An open job with nothing left to wait for is settled now (judgeTick → settleTask): what it waited for changed after its own
      // settleTask, a device it waited on benched or put at its unchecked jobs' limit (mayJudge) by another job's outcome in the same
      // tick (an unaudit, an owed audit; strikes come outside the tick, where the timer stands). Before, nothing timed it, alarm() had cleared the lobby's timer, and the match stayed
      // in scoring for good. The top-up's review, B1.)
      if (times.length === before) times.push(now);
    }
    if (times.length) this.setTimer("judgeTick", Math.min(...times));
  }

  /** Every job settled: the round's scores, as the host's used to be. */
  private afterJudging() {
    const tasks = this.r.judges?.tasks;
    if (this.r.phase !== "scoring" || !tasks) return;
    for (const t of Object.values(tasks)) this.closeCheck(t);
    if (!Object.values(tasks).every((t) => t.done && !t.server && !t.awaitDeep && !t.check)) return this.armJudgeTimer();
    const round = this.r.round!;
    const boards: BoardScore[] = Object.values(tasks).map((t) => {
      const b = t.done!.board;
      return {
        boardId: t.boardId,
        bestMove: b.bestMove,
        bestExpected: b.bestExpected,
        expectedAfter: b.expectedAfter,
        botPicks: Object.fromEntries(t.botIds.map((id, i) => [id, b.botPicks[i]!])),
        botThinkMs: {},
        botPowerUps: b.botPowerUps.map((i) => t.botIds[i]!),
        replies: b.replies,
        mates: b.mates,
        ...(b.swapped ? { swapped: b.swapped } : {}),
      };
    });
    // Crowd: the early bot picks someone sent must be what two agreeing judges worked out (from the same seed). (Sawyer's Saw Swap: with
    // the look past it or as plain chess has them, from either judge's board, so an older app's plan, or a newer one's beside an older
    // judge, is never struck for it: the review of #863, finding 3.)
    const plan = round.botPlan;
    const first = boards[0];
    const task = Object.values(tasks)[0];
    if (plan?.by && first && (task?.done?.how === "agreed" || task?.done?.how === "audit")) {
      const ways = [task.botIds.map((id) => first.botPicks[id]), ...task.judges.flatMap((j) => { const x = task.boards[j]; return x ? [x.botPicks, ...(x.plainBots ? [x.plainBots.picks] : [])] : []; })];
      const follows = (picks: readonly (string | undefined)[]) => Object.entries(plan.picks).every(([id, m]) => { const i = task.botIds.indexOf(id); return i < 0 || picks[i] === undefined || picks[i] === m; });
      if (!ways.some(follows)) this.strike(plan.by, `bot picks it planned for ${round.key} don't follow from the position`);
    }
    this.io.settled?.(Object.values(tasks).map((t) => ({ id: t.job.id, boardId: t.boardId, how: t.done!.how, judges: [...t.judges], board: t.done!.board })));
    // (A board scored on one judge's answer alone (useAlone) builds no fair-play case this round: its numbers are one device's. Nor one
    // nobody could score, every pick the same (the review of #1508, 4).)
    const alone = new Set(Object.values(tasks).filter((t) => (t.done!.how === "single" && t.want >= 2) || t.done!.how === "none").map((t) => t.boardId));
    this.jr.tasks = undefined;
    this.r.timer = null;
    this.applyScores(boards, true, alone);
  }

  // ---------------- Results ----------------

  /** After each round: people's brilliant moves and best picks, for their profiles. */
  private noteFeats(report: RoundReport) {
    const humans = new Set(this.r.humans.map((h) => h.id));
    for (const b of report.boards) {
      const bril = brilliance(b.result.players);
      for (const p of b.result.players) {
        if (!humans.has(p.playerId) || !p.move) continue;
        const f = ((this.r.feats ??= {})[p.playerId] ??= { brilliant: 0, best: null });
        const brilliant = !!bril?.players.includes(p.playerId);
        if (brilliant) f.brilliant++;
        // The best: a brilliant move, else the pick that beat the field by most (the later of equals; see bestMoveOf).
        const score = p.roundScore + (brilliant ? 1e6 : 0);
        if (!f.best || score >= f.best.score) f.best = { san: toSan(b.fenBefore, p.move), score };
      }
    }
  }

  /**
   * Fair play: each person's pick this round, with what the round's judged numbers say about it (core/fairplay.ts):
   * its loss, the share of the other people in that position who found the best move, how many moves were close to
   * the best, think time, look-aways. Practice players (unlimited hints) aren't recorded, and neither they nor anyone
   * who used a power-up counts in anyone's crowd. On a counted turn where a boss's judge changed the numbers (Chub &
   * Chirp's race), the engine's own numbers instead (the runner's `fairScored`).
   */
  private noteFair(report: RoundReport, lastMoves: Map<number, string | null>, alone: ReadonlySet<number> = new Set()) {
    const round = this.r.round;
    // (A Boss Battle party sees its teammates' picks live, so copying a strong one would read as an engine's accuracy:
    // no fair-play signals from a party's battle. A tower floor's Crystal Ball shows its user the engine's lines, so anyone who
    // records parties later leaves its helped picks out too: chess tower-uses.ts helpedOn.)
    // (A refereed match is one account alone, its turns scored by the engine server: recorded, so its prize can wait on fair play.)
    if (!round || (this.r.party && !this.refereedNow())) return;
    const people = new Set(this.r.humans.filter((h) => !h.practice).map((h) => h.id));
    // (Residents' picks (residents.ts) are in a resident's own crowd, never in a real person's: a real player's hard finds are measured
    // against real people alone. The review's m4, the director's call.)
    const residents = new Set(this.r.humans.filter((h) => h.resident).map((h) => h.id));
    // (HunChess AntiCheat's crowd adapter builds each person's pick, Dec 2: @chessroyale/anticheat crowdPicks. A board's legal moves only
    // where a person picked, as before the adapter: a board nobody picked can't fail the round. The #1139 review's n2.)
    // (A board scored on one judge's answer alone: none of its picks are recorded, as a match resting on one device's word records none.)
    const boards: CrowdBoard[] = report.boards.filter((b) => !alone.has(b.boardId)).map((b) => ({
      fenBefore: b.fenBefore,
      legal: b.result.players.some((p) => people.has(p.playerId) && p.move) ? legalMoves(b.fenBefore).length : 0,
      scored: b.scored,
      ...(b.fairScored ? { fairScored: b.fairScored } : {}),
      ...(b.power ? { power: true } : {}),
      last: lastMoves.get(b.boardId) ?? null,
      players: b.result.players,
    }));
    let added = false;
    for (const [id, moves] of crowdPicks(boards, people, residents, round.picks, Object.fromEntries(this.r.humans.map((h) => [h.id, h.rating])))) {
      ((this.r.fair ??= {})[id] ??= []).push(...moves);
      added = true;
    }
    if (added) this.r.fairV = (this.r.fairV ?? 0) + 1;
  }

  /**
   * Boss tokens (core's battleCounts; server/boss-tokens.ts): a person's own moves in a boss battle (the turns they took, xpSpan's)
   * and how long they played it, from the match's start to its end, or to when they left. Null: not a boss battle (a raid).
   */
  bossBattleSpan(playerId: string): { moves: number; ms: number; items?: string[]; helps?: number } | null {
    if (!this.settings.raid || !this.r.startedAt) return null;
    const left = this.r.left?.find((l) => l.id === playerId);
    const end = left?.at ?? this.r.endedAt ?? this.io.now();
    // (A tower party floor's items of theirs it used, and the moves a Crystal Ball helped them on (Dec 7, phase C): the review page's.)
    const uid = this.r.accounts?.[playerId];
    const plays = this.runner?.state.towerItems ?? [];
    const items = [...new Set(plays.filter((p) => uid && p.holder === uid && (p.landed || p.roll || p.used)).map((p) => p.item))];
    const helps = helpsBy(plays, playerId);
    return { moves: this.r.picked?.[playerId] ?? 0, ms: Math.max(0, end - this.r.startedAt), ...(items.length ? { items } : {}), ...(helps ? { helps } : {}) };
  }

  /**
   * XP (Nov 9; server/xp.ts): a person's own moves in the match (the turns they took: their picks that went in, their calls for
   * the God King to play one, since Nov 21) and their time in it as this room measured it, from the match's start to their last
   * move that went in (knocked out at 8 minutes: 8 minutes; watching after adds nothing). Null: the match never started.
   * `cutTurns`: the turns someone cut from a 50 v 50 had until then (Dec 30: being cut is finishing it, if you answered half of them;
   * never someone who left). `pastMin`: the board's game reached move XP.minMoves (always so once started over, after a cut), so no line says it ended before.
   */
  xpSpan(playerId: string): XpSpan | null {
    if (!this.r.startedAt) return null;
    const last = this.r.pickedAt?.[playerId];
    const p = this.runner?.state.players.find((x) => x.id === playerId);
    const cut = p && p.leftAt === undefined && this.runner!.cutAt(playerId) !== null;
    return {
      moves: this.r.picked?.[playerId] ?? 0,
      ms: last === undefined ? 0 : Math.max(0, last - this.r.startedAt),
      ...(cut ? { cutTurns: p.movesTimed } : {}),
      ...(this.settings.mode === "crowd" && this.runner && (this.settings.crowdStageFrom || this.runner.clockMove() >= XP.minMoves) ? { pastMin: true } : {}),
    };
  }

  /**
   * XP's win cap in a friends' lobby: the people against this person (player ids; bots and people alike, the caller keeps the
   * accounts). A raid or a Boss Battle party: none (the boss is the opponent). Crowd: the other team. Classic: everyone else.
   */
  xpOpponents(playerId: string): string[] {
    if (this.settings.raid || this.r.party || !this.runner) return [];
    const rows = this.runner.leaderboard();
    const team = rows.find((s) => s.id === playerId)?.team ?? null;
    const ids = new Set([...rows.map((s) => ({ id: s.id, team: s.team ?? null })), ...(this.r.left ?? []).map((l) => ({ id: l.id, team: l.result?.team ?? null }))].filter((s) => s.id !== playerId && (!team || (s.team && s.team !== team))).map((s) => s.id));
    return [...ids];
  }

  /**
   * Play coins' 50 v 50 bonus (PLAY_COINS.bonus.crowdTop3, Nov 25): this person's row is one of the first PLAY_COINS.crowdTopPlaces of
   * their team's on the scoreboard at the end (the leaderboard's own order, bots' seats included). Only a 50 v 50 (no boss), once over.
   */
  crowdTeamTop(playerId: string): boolean {
    if (this.settings.mode !== "crowd" || this.settings.raid || this.r.phase !== "results" || !this.runner || this.runner.boss) return false;
    const rows = this.runner.leaderboard();
    const team = rows.find((s) => s.id === playerId)?.team;
    if (!team) return false;
    return rows
      .filter((s) => s.team === team)
      .slice(0, PLAY_COINS.crowdTopPlaces)
      .some((s) => s.id === playerId);
  }

  /** Fair play: a person's recorded picks this match (for their fair-play summary once it's over). */
  fairMoves(playerId: string): FairMove[] {
    return this.r.fair?.[playerId] ?? [];
  }

  /**
   * Each human's result once the match is over (for their profiles). No result (the Hidden Boss's phase 2 couldn't go on): its board
   * players' marked so, and not ranked, only fair play written for them (Eric, Nov 13: nothing counts for or against them); everyone
   * else's stands at their placement, the boss's part none (`teamWon` null), a Crowd final's watchers too (the review of #683, M3).
   */
  humanResults(): HumanResult[] {
    const runner = this.runner;
    if (!runner || this.r.phase !== "results") return [];
    const none = recluseNoResult(this.r);
    const st = this.standings();
    const winner = this.settings.mode === "crowd" ? runner.gameWinner() : null;
    const boss = runner.boss;
    const stages = this.settings.knockoutsPerStage.length;
    // Everyone still here, and anyone who left once they were out (their place stood; recorded now, with everyone's).
    const people: { id: string; practice?: boolean; evalBar?: boolean }[] = [...this.r.humans, ...(this.r.left ?? []).filter((l) => l.deferred)];
    return people.flatMap((h) => {
      const row = st.find((s) => s.id === h.id);
      const placement = this.r.placements[h.id];
      if (!row || !placement) return [];
      const team = row.team ?? null;
      // Boss battle: those still standing at the end share the result.
      const p = runner.player(h.id);
      const reachedBoss = p.outInStage === null || p.outInStage >= stages;
      const survived = !!boss && reachedBoss && !boss.kills.some((k) => k.id === h.id);
      // (No result: the boss's part is nobody's (his result stands at his adult form's defeat, never phase 2's).)
      const teamWon = none ? null : boss?.result ? (survived && boss.result !== "draw" ? boss.result === "crowd" : null) : team && winner ? team === winner : null;
      const mine = recluseNoResultFor(this.r, h.id);
      const f = this.r.feats?.[h.id];
      return [
        {
          playerId: h.id,
          placement,
          players: runner.state.players.length,
          team,
          teamWon,
          avgScore: row.avg ?? null,
          rating: row.rating ?? null,
          brilliant: f?.brilliant ?? 0,
          bestMove: f?.best?.san ?? null,
          ranked: !mine && this.rankedFor(h),
          ...(mine ? { noResult: true as const } : {}),
          evalBar: h.evalBar ?? null,
          ...matchFeats(p, stages, boss, !!this.settings.raid),
          // (A Boss Battle party's boss plays at the party's difficulty, Very easy to Very hard, not a tier: recorded, but
          // never as an online tier beaten, the profile's "bosses beaten online".)
          ...(this.r.party ? { bossElo: null } : {}),
          ...this.formsBeaten(teamWon === true),
        },
      ];
    });
  }

  /**
   * His measuring stick (recluse-stats.ts; Eric, Dec 13): a fight against the Hidden Boss begins (his first intro): its start, the
   * people in it now (as they joined) with their accounts and the ratings stored on them, the bots beside them, and his settings in
   * force. Once a fight (his adult form's intro, after the child's, adds nothing).
   */
  private noteRecluseFight() {
    const runner = this.runner;
    const boss = runner?.boss;
    if (!runner || !boss || boss.id !== HIDDEN_ROOM.boss || this.r.recluseFight) return;
    const ids = new Set(runner.alive().map((p) => p.id));
    const people = this.r.humans
      .filter((h) => ids.has(h.id))
      .map((h) => ({ player: h.id, account: this.r.accounts?.[h.id] ?? null, rating: typeof h.rating === "number" && Number.isFinite(h.rating) ? h.rating : null }));
    this.r.recluseFight = { at: this.io.now(), people, bots: Math.max(0, ids.size - people.length), strength: fightStrength(boss.elo, boss.form === "child") };
  }

  /** Moves on the boss's board (both sides') in the form he's in now. */
  private formPlies(): number {
    const runner = this.runner;
    const board = runner ? runner.boards.get(runner.state.boards[0]!) : undefined;
    return board && runner?.boss ? Math.max(0, board.history.length - (runner.boss.startPly ?? 0)) : 0;
  }

  /**
   * The Hidden Boss's fight's row (recluse-stats.ts), once the match is over: null for any other match, or one whose fight never began
   * (his intro never came). From what the fight kept at its start, how phase 1 ended (the form, its result, how) and phase 2's boards.
   * A test fight is marked (a test switch made the lobby, an admin's 🏆 or ultimate trigger, a practice seat, or his room filled by an
   * admin's test bots: the room's only bots), and the admins' totals leave it out.
   */
  recluseFight(): FightRow | null {
    const start = this.r.recluseFight;
    const runner = this.runner;
    const boss = runner?.boss;
    if (!start || !runner || !boss || this.r.phase !== "results") return null;
    const p2 = this.r.recluse2;
    const party = this.r.party;
    const kind: FightKind = party?.room ? "room" : party?.tower ? "tower" : !this.settings.raid ? "final" : party ? "party" : "raid";
    const practice = this.r.humans.some((h) => h.practice) || (this.r.left ?? []).some((l) => l.practice);
    return fightRow({
      code: this.r.code,
      start,
      endedAt: this.r.endedAt ?? this.io.now(),
      kind,
      test: !!this.r.overrides?.tested || practice || !!(party?.room && party.bots > 0),
      form: p2 || boss.form !== "child" ? "adult" : "child",
      result: boss.result ?? null,
      timedOut: !!start.timedOut || runner.bossTimedOut,
      movesOut: boss.crowdMoves >= this.settings.bossMaxMoves,
      noResult: this.r.recluse1?.none !== undefined,
      // (Everyone gone before phase 2 was decided; one who leaves in his end hold after it, `done`, leaves it as the boards decided it.
      // The delta review of #1414.)
      left: !!this.r.wrapped && !p2?.done,
      plies: this.formPlies(),
      phase2: p2 ? { boards: p2.state.boards.map((b) => ({ player: b.player, result: b.result, hearts: b.hearts, plies: b.board.history.length })), noResult: !!p2.done?.noResult, beaten: !!p2.done?.beaten } : null,
    });
  }

  /**
   * A fight against the Hidden Boss (a raid against him: his room's): how many of his forms it beat, for the profile's match history
   * (core's recluseFormsAt): won, all three; else the forms that fell (the four boards once his phase 2 began here, `recluse2`; else
   * the form he's in, counted once it fell: a leaver in the child's fall beat one). Nothing for any other match.
   */
  private formsBeaten(won: boolean): { formsBeaten?: number } {
    const n = recluseFormsAt(!!this.settings.raid, this.runner?.boss, won, !!this.r.recluse2);
    return n === null ? {} : { formsBeaten: n };
  }

  /**
   * The match counts for ranking: real players fill at least RANKING.rankedMinHumanShare of the mode's seats (30 of a
   * 50 v 50's 100, 15 of a raid's 50). A match that started short (a raid with Bots off) counts its empty seats too.
   * Everyone who played counts, whoever left since (a bot playing their seat now): leaving never makes a match
   * unranked for those who stay, nor for the one who left. Only someone who left before move 1 doesn't count.
   */
  /**
   * Whether `h`'s result counts for ranking: the match's (ranked), not practicing, not resting on a Hidden Boss's phase 2 whose
   * moves of his stood on one device's word (phase2Unvouched: the players of its boards only), not a judge whose job went unchecked
   * (unauditedFor), and not a 50 v 50 party's member.
   */
  private rankedFor(h: { id: string; practice?: boolean }): boolean {
    return this.ranked() && !h.practice && !phase2Unvouched(this.r, h.id) && !unauditedFor(this.r, h.id) && !this.partied(h.id);
  }

  /**
   * `id` played in a 50 v 50 party of 2 or more friends: their own result isn't ranked unless CROWD_PARTY.ranked (the fix rounds of
   * #747, M3 and N2: the director's call until Eric decides). The singles beside them stay ranked: a single's rating comes from their
   * own moves, and the risk (friends relaying one player's moves) is in the party's own ratings.
   */
  private partied(id: string): boolean {
    return !CROWD_PARTY.ranked && Object.values(this.r.crowdParties ?? {}).some((p) => p.ids.length >= 2 && p.ids.includes(id));
  }

  /**
   * The mode ranks (PR 3): a person's 50 v 50 record as the Durable Object read it when they took their seat (lobby-do.ts; only in a
   * public 50 v 50 while the ranks are recorded). Kept once, from their first seat; never a practice seat's (a tester's power-ups).
   * Checked again here, after the Durable Object's read (#1111's review, N2): only while the match hasn't begun (a seat taken as it
   * starts keeps none), and one record per account (two first hellos of one account at once, two tabs, keep the first).
   */
  keepModeSeat(playerId: string, seat: ModeSeat | null): void {
    const h = this.human(playerId);
    if (!seat || !h || h.practice || this.r.phase !== "lobby" || this.r.modes?.[playerId]) return;
    const account = this.r.accounts?.[playerId];
    if (account && Object.entries(this.r.accounts ?? {}).some(([pid, uid]) => uid === account && this.r.modes?.[pid])) return;
    const counted = this.countsForRanks();
    (this.r.modes ??= {})[playerId] = seat;
    // (The seat's record is read just after they took it: everyone whose own answer it changes hears, as a rule its player and, when they're
    // the first to compare with, the others.)
    const now = this.countsForRanks();
    const changed = this.r.humans.map((p) => p.id).filter((id) => now.has(id) !== counted.has(id));
    if (changed.length) this.tellLobby(null, changed);
  }

  ranked(): boolean {
    // (A Boss Battle party is a private team: never ranked. Nor a match where one device's word stood alone: unvouched. A judge whose job
    // went unchecked, theirs alone: rankedFor.)
    if (this.r.party || this.r.unvouched) return false;
    const players = this.runner?.state.players ?? [];
    const played = this.r.humans.length + (this.r.left ?? []).filter((l) => l.how !== "early").length;
    return isRankedMatch(played, Math.max(this.settings.lobbySize, players.length));
  }

  /** The home page's live window: the crowd's top votes on the move just played (Crowd and boss raids; no names). */
  private noteLiveVotes(b: BoardRound) {
    const counts = new Map<string, number>();
    for (const p of b.result.players) if (p.move) counts.set(p.move, (counts.get(p.move) ?? 0) + 1);
    const played = b.result.playedMove;
    // (The move played first, then the most voted: in 50 v 50 it's drawn from the top 3, so not always the most voted.)
    const top = [...counts.entries()].sort((x, y) => Number(y[0] === played) - Number(x[0] === played) || y[1] - x[1]).slice(0, 3);
    const board = this.runner?.boards.get(b.boardId);
    // (Named on the board the crowd sees: Smudgy's hidden rook a pawn, as the home page shows it too.)
    const fen = maskedFen(b.fenBefore, this.hiddenRook(played));
    this.r.liveVotes = { ply: board?.history.length ?? 0, votes: top.map(([m, n]) => [toSan(fen, m), n]) };
  }

  /**
   * Where Smudgy's rook hides now (null: nowhere), for what the home page shows of a running battle: anyone may look at it
   * (the live window), so its board is the one the crowd sees, the rook a pawn. `taken`: the crowd's move just played, which
   * may be the one that took it (the votes on it are named on the board as it was). A floor of several bosses: Smudgy's own
   * part, whoever is in focus (Nov 21, docs/decisions/2026-11-21-smudgy-shared-mask.md).
   */
  private hiddenRook(taken?: string): string | null {
    const boss = this.runner?.sideBosses().find((b) => b.powers?.camo);
    const camo = boss?.powers?.camo;
    if (!boss || boss.result || !camo) return null;
    if (camo.square) return camo.square;
    return taken && camo.reveal?.how === "taken" && camo.reveal.square === taken.slice(2, 4) ? camo.reveal.square : null;
  }

  /** What the live line and the "playing now" list need to know about this lobby (and, for Crowd and raids, its board). */
  liveSummary(): {
    phase: "waiting" | "playing" | "over";
    humans: number;
    alive: number | null;
    total: number | null;
    bossElo: number | null;
    startedAt: number | null;
    board: LiveMatchBoard | null;
  } {
    const runner = this.runner;
    const phase = this.r.phase === "results" ? "over" : this.r.phase === "lobby" && !this.r.auto?.filledAt ? "waiting" : "playing";
    const id = runner?.state.boards[0];
    const b = runner && phase === "playing" && this.settings.mode === "crowd" && id !== undefined ? runner.boards.get(id) : undefined;
    const votes = this.r.liveVotes;
    return {
      phase,
      humans: this.r.humans.filter((h) => h.connected).length,
      alive: runner && phase === "playing" ? runner.alive().length : null,
      total: runner ? runner.state.players.length : null,
      bossElo: this.settings.raid ? (this.settings.bossFixedElo ?? null) : null,
      startedAt: this.r.startedAt ?? this.r.auto?.filledAt ?? null,
      board: b ? { fen: maskedFen(b.fen, this.hiddenRook()), lastMove: b.lastMove, votes: votes && votes.ply === b.history.length ? votes.votes : [], ply: b.history.length } : null,
    };
  }

  /**
   * The Hidden Boss's phase 2 decides his battle (all four boards won beats him; anything less, or nobody left to finish it, he
   * wins): the runner's result says so from here, for the results, profiles and feats.
   */
  private phase2Result() {
    const p = this.r.recluse2;
    const runner = this.runner;
    // (No result (his move never came): nobody's; the results say so, and nothing is written but fair play: humanResults.)
    if (!p || !runner?.state.boss || p.done?.noResult) return;
    p.work = {};
    runner.state = { ...runner.state, boss: { ...runner.state.boss, result: p.done?.beaten ? "crowd" : "boss" } };
  }

  private finishMatch() {
    const runner = this.runner!;
    // (Lost on time before a scene's hold: the results say so, whichever runner finishes it.)
    if (this.r.bossTimedOut) runner.bossTimedOut = true;
    // (A ride's search the match ended in the middle of: nothing is waiting for it. The review of #1567, N4.)
    this.r.refRide = undefined;
    this.owedAtEnd();
    this.phase2Result();
    // (The Hidden Boss's bullet clock ran out: the runner keeps it for this event only; his fight's row reads it later: recluseFight.)
    if (this.r.recluseFight && runner.bossTimedOut) this.r.recluseFight.timedOut = true;
    const p2 = this.r.recluse2;
    for (const p of runner.state.players) this.r.placements[p.id] = p.placement!;
    this.r.phase = "results";
    this.r.timer = null;
    this.r.endedAt = this.io.now();
    const winner = runner.state.players.find((p) => p.placement === 1);
    // (The 50 v 50 rework: the podium's titles and each player's "out at move" and points a move, in the standings' rows.)
    const rework = runner.crowdResults();
    const st = this.standings();
    const msg: Outgoing = {
      t: "results",
      placements: { ...this.r.placements },
      winner: winner ? this.nameOf(winner.id) : "",
      lossesByStage: Object.fromEntries(this.r.humans.map((h) => [h.id, runner.player(h.id).lossesByStage])),
      standings: rework ? st.map((row) => ({ ...row, ...(rework.players[row.id] ?? {}) })) : st,
      // (With the last position: the headline's "by checkmate" and move number, for a page that comes back at the end.)
      ...(rework ? { podium: rework.podium, slots: this.slots() } : {}),
      ...(this.settings.mode === "crowd" ? { gameWinner: runner.gameWinner() } : {}),
      ...(runner.boss?.result ? { bossResult: runner.boss.result, boss: this.bossViewSent() } : {}),
      // (The Hidden Boss's bullet clock ran out: he won on time. Read in the same event as the battle ended.)
      ...(runner.bossTimedOut ? { timeout: true } : {}),
      ...(runner.bossCarrotWin ? { carrots: true } : {}),
      // (The Hidden Boss's phase 2: how many of its boards were won.)
      ...(p2 ? { simul: { won: p2.done?.won ?? phase2Won(p2), of: p2.state.boards.length } } : {}),
      // Whether it counted for ranking (the results say so in words).
      ranked: this.ranked(),
      // (One device's word stood alone somewhere in it, or no device's did (`unscored`): it pays as a solo game, and the results say why.)
      ...(this.r.unvouched ? { unvouched: true as const, ...(this.r.unvouched === NOBODY_ROUND || this.r.unvouched === NOBODY_JOB ? { unscored: true as const } : {}) } : {}),
      // (No result: his phase 2 couldn't go on. Nobody beat him or lost to him: the results say so, the duo standing as a draw's.
      // For those who watched it, a Crowd final's others, only that: their place stands (the review of #683, M3).)
      ...(recluseNoResult(this.r) ? { noResult: "watched" as const, bossResult: "draw" as const } : {}),
    };
    // (A Hidden Boss's phase 2 his moves of which stood on one device's word: its players' results say so, nobody else's. No result:
    // its players', nothing counts for or against them.)
    const lone = { ...msg, ranked: false, unvouched: true as const };
    const board = { ...msg, ranked: false, noResult: "board" as const };
    // (A 50 v 50 party's members: theirs isn't ranked, and their results say it's for the party: N2.)
    const partied = { ...msg, ranked: false, partied: true as const };
    // (A judge whose job the engine server couldn't check: theirs pays as a solo game and isn't ranked, and their results say so. In a
    // match that's unvouched, everyone's already does.)
    const unaudited = { ...msg, ranked: false, unaudited: true as const };
    for (const h of this.r.humans)
      this.send(h.id, recluseNoResultFor(this.r, h.id) ? board : phase2Unvouched(this.r, h.id) ? lone : unauditedFor(this.r, h.id) && !this.r.unvouched ? unaudited : this.partied(h.id) ? partied : msg);
    this.botChat({ kind: "end" });
    const js = this.r.judges;
    if (js?.stats.jobs) console.log(`judges in ${this.r.code}: ${JSON.stringify(js.stats)}`);
  }

  // ---------------- Quick chat ----------------

  private get chat(): ChatRecord {
    return (this.r.chat ??= { n: 0, lines: [], sent: {}, owned: {}, iconTo: {}, off: {}, muted: {}, bots: [] });
  }

  /**
   * Chat is on in Crowd matches (50 v 50, everyone moves) and boss raids, from the lobby before the match (the queue,
   * a private lobby) to the results. Not in Classic.
   */
  chatOpen(): boolean {
    return this.settings.mode === "crowd";
  }

  /**
   * Before the match (the queue, a private lobby, the full grid's moment before the votes): there are no teams yet,
   * so there's one channel, everyone in the lobby. Every line you own may go to it (there's no other team to keep a
   * plan from), and its lines stay in the match's feed, marked as the lobby's.
   */
  private chatInLobby(): boolean {
    return this.r.phase === "lobby";
  }

  /** Whose limits a line counts against: the account's (a new seat in the same lobby doesn't reset them), else the seat's. */
  private chatKey(id: string): string {
    const uid = this.r.accounts?.[id];
    return uid ? `u:${uid}` : id;
  }

  /** Someone left the lobby before the match: their chat choices go (their lines stay with those who saw them). */
  private chatGone(id: string) {
    const c = this.r.chat;
    if (!c) return;
    delete c.owned[id];
    delete c.iconTo[id];
    delete c.off[id];
    delete c.muted[id];
  }

  /** A player's side in a 50 v 50 (null when there are no teams). */
  private chatSide(id: string): "w" | "b" | null {
    if (!this.runner || !this.settings.crowdTeams) return null;
    return this.runner.state.players.find((p) => p.id === id)?.colour ?? null;
  }

  /** The team a line goes to: the sender's side, or null (everyone) when everyone is one team, as in a boss battle. */
  private chatTeam(id: string): "w" | "b" | null {
    return this.runner?.boss ? null : this.chatSide(id);
  }

  /** Whether a player is sent a line: chat on, sender not muted, a typed line only if they read them, and the line to everyone or to their team. */
  private chatHears(id: string, line: NetChatLine): boolean {
    const c = this.chat;
    if (c.off[id]) return false;
    if (line.from === id) return true;
    if (!hearsTyped(c.typed ?? {}, id, line)) return false;
    if (c.muted[id]?.includes(line.from)) return false;
    return line.to === "all" || line.team === null || this.chatSide(id) === line.team;
  }

  /** The line with its sender's icon, if this player hasn't been sent that icon yet. */
  private withIcon(to: string, line: NetChatLine): NetChatLine {
    const icon = this.io.icon?.(line.from);
    if (!icon) return line;
    const has = (this.chat.iconTo[to] ??= []);
    if (has.includes(line.from)) return line;
    has.push(line.from);
    return { ...line, icon };
  }

  /** Quick chat: what this person's account owns (shop item ids), so the packs they bought work. */
  chatOwned(playerId: string, owned: readonly string[]) {
    this.chat.owned[playerId] = owned.filter((x) => typeof x === "string").slice(0, 200);
  }

  /**
   * The recent lines this player can see, and their packs (they joined, they're back, or the match began). Only lines
   * from people still here: someone who left the queue took their seat and their name with them, so a newcomer
   * never sees a line from nobody. `fresh`: the device has nothing yet (it joined or reconnected), so every sender's
   * icon goes again.
   */
  private sendChatLog(id: string, fresh = true) {
    if (!this.chatOpen() || !this.human(id)) return;
    const c = this.chat;
    if (fresh) c.iconTo[id] = [];
    const here = new Set([...this.r.humans.map((h) => h.id), ...this.r.bots.map((b) => b.id)]);
    const lines = c.lines.filter((l) => here.has(l.from) && this.chatHears(id, l)).slice(-QUICK_CHAT.feedSize);
    this.io.send(id, { t: "chatLog", lines: lines.map((l) => this.withIcon(id, l)), packs: ownedChatPacks(c.owned[id]) });
  }

  private chatPost(line: Omit<NetChatLine, "n">) {
    const c = this.chat;
    const full: NetChatLine = { n: ++c.n, ...line };
    c.lines = [...c.lines, full].slice(-QUICK_CHAT.logSize);
    for (const h of this.r.humans) {
      // (Someone away gets the recent lines when they're back.)
      if (h.connected && this.chatHears(h.id, full)) this.io.send(h.id, { t: "chat", line: this.withIcon(h.id, full) });
    }
  }

  /**
   * A person says a line. Only known lines they own, Hello and Sporting lines and emoji alone to everyone, within the
   * limits (one every 3 s, 5 in 30 s, no repeats): anything else is dropped and the sender told why. (Which of their
   * lines show as buttons is their profile's picks: the app's business. Any line they own may go.) In the lobby
   * before the match, every line goes to everyone there (no teams yet), with the same checks.
   */
  private chatSay(playerId: string, say: unknown, to: unknown, text?: unknown) {
    const now = this.io.now();
    const c = this.chat;
    const refuse = (reason: ChatRefusal, retryAt = now, block?: ChatBlock, message?: string) =>
      this.io.send(playerId, { t: "chatNo", say: String(say ?? "").slice(0, 40), reason, retryAt, ...(block ? { block } : {}), ...(message ? { message } : {}) });
    if (!this.chatOpen() || !this.human(playerId)) return refuse("closed");
    if (c.off[playerId]) return refuse("off");
    const block = this.chatBlockOf(playerId, now);
    if (block) return refuse("mod", block.until ?? now, block);
    // (A guest's socket never gets here: the lobby's object refuses its line first, per socket: socketRefusal.)
    // Typed (CHAT_TYPED, typed-chat.ts): is their chat on, the filter, the length, one every 5 s. To their team, or everyone with the
    // switch on All (no teams before the match).
    if (typeof text === "string") {
      const t = typedSay((c.typed ??= {}), playerId, this.chatKey(playerId), text, now);
      if (!t.ok) return refuse(t.reason, t.retryAt, undefined, t.message);
      const toAll = !this.chatInLobby() && to === "all";
      const line = { ...this.chatLine(playerId, "", toAll ? "all" : "team", now), text: t.text };
      const uid = this.r.accounts?.[playerId];
      if (uid) c.held = holdTyped(c.held, { by: uid, at: now, text: t.text, ch: line.lobby || line.to === "all" || line.team === null ? "all" : line.team }, now);
      return this.chatPost(line);
    }
    const line = chatSay(say);
    if (!line) return refuse("unknown");
    if (!canSay(line.id, c.owned[playerId])) return refuse("locked");
    const lobby = this.chatInLobby();
    const toAll = !lobby && to === "all";
    if (toAll && !canSayToAll(line.id)) return refuse("team");
    const key = this.chatKey(playerId);
    const sent = c.sent[key] ?? noChatSent();
    const check = chatCheck(sent, line.id, now);
    if (!check.ok) return refuse(check.limit, check.retryAt);
    c.sent[key] = chatSent(sent, line.id, now);
    this.chatPost(this.chatLine(playerId, line.id, toAll ? "all" : "team", now));
  }

  /**
   * A chat report's lines from this match (Dec 3, chat-report.ts): the typed lines account `target` sent here since `since` (the room's
   * hold, `chat.held`) that went to account `reporter`'s channel (the lobby's, everyone's, or the reporter's team's). Nothing when the
   * reporter has no seat here: only someone in the match can attach its words. The server's copy, never the reporter's.
   */
  typedLinesFor(target: string, reporter: string, since: number): { at: number; text: string }[] {
    const c = this.r.chat;
    if (!c || target === reporter) return [];
    const seat = Object.entries(this.r.accounts ?? {}).find(([, uid]) => uid === reporter)?.[0];
    if (!seat) return [];
    const side = this.chatSide(seat);
    return (c.held ?? []).filter((l) => l.by === target && l.at >= since && (l.ch === undefined || l.ch === "all" || l.ch === side)).map((l) => ({ at: l.at, text: l.text }));
  }

  /** A player's chat ban in force now (chat moderation: chatStanding), if any. */
  private chatBlockOf(playerId: string, now: number): ChatBlock | null {
    const uid = this.r.accounts?.[playerId];
    const block = uid ? this.r.chat?.blocked?.[uid] : undefined;
    return block && (block.until === null || block.until > now) ? block : null;
  }

  /**
   * Chat moderation: an account's chat ban as the Durable Object read it (when they join, and again at most every
   * CHAT_MOD.recheckMs as they chat). Null: none.
   */
  chatStanding(userId: string, block: ChatBlock | null) {
    const c = this.chat;
    if (block) c.blocked = { ...c.blocked, [userId]: block };
    else if (c.blocked?.[userId]) {
      const { [userId]: _gone, ...rest } = c.blocked;
      c.blocked = rest;
    }
  }

  /** A line to post: in the lobby, to everyone there; in the match, to the sender's team (or everyone). */
  private chatLine(from: string, say: string, to: "team" | "all", at: number): Omit<NetChatLine, "n"> {
    if (this.chatInLobby()) return { from, say, to: "all", team: null, at, lobby: true };
    return { from, say, to, team: this.chatTeam(from), at };
  }

  /**
   * Typed chat for a player as one of their `typer` sockets joins (or turns chat on): is their account's chat on, as the Durable
   * Object read it. Whether a socket may send at all is the socket's own (typed-chat.ts `socketRefusal`), asked before a line gets here.
   */
  chatTyping(playerId: string, may: boolean) {
    typedSeat((this.chat.typed ??= {}), playerId, may);
  }

  /** This device's chat choices: chat off, who it muted for the match (their lines aren't sent to it), and typed lines on or off. */
  private chatPrefs(playerId: string, off: unknown, muted: unknown, typed?: unknown) {
    if (!this.human(playerId)) return;
    const c = this.chat;
    if (typeof typed === "boolean" && typedReads((c.typed ??= {}), playerId, typed) && !c.off[playerId] && off !== true) this.sendChatLog(playerId, false);
    const wasOff = !!c.off[playerId];
    const wasMuted = c.muted[playerId] ?? [];
    if (off === true) c.off[playerId] = true;
    else if (off === false) delete c.off[playerId];
    if (Array.isArray(muted)) {
      const ids = new Set([...this.r.humans.map((h) => h.id), ...this.r.bots.map((b) => b.id)]);
      c.muted[playerId] = [...new Set(muted.filter((m): m is string => typeof m === "string" && m !== playerId && ids.has(m)))].slice(0, 100);
    }
    // Back on: the lines missed meanwhile. Someone unmuted: their recent lines (never sent meanwhile, even to a device
    // reloaded since).
    if (wasOff && !c.off[playerId]) this.sendChatLog(playerId);
    else if (!c.off[playerId] && wasMuted.some((m) => !c.muted[playerId]?.includes(m))) this.sendChatLog(playerId, false);
  }

  /** Bots chat a little (see botChatLines): their lines are sent now, shown a moment later (`at`). */
  private botChat(moment: BotChatMoment, from?: string[]) {
    if (!this.chatOpen() || !this.r.bots.length) return;
    const c = this.chat;
    const now = this.io.now();
    // Their own randomness, so chat never changes how the match plays out.
    let seed = 0;
    for (const ch of this.r.code) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
    const rng = mulberry32((seed ^ Math.imul(this.r.counter + 1, 2654435761) ^ Math.imul(c.n + c.bots.length + 1, 40503)) >>> 0);
    const lines = botChatLines(rng, moment, from ?? this.r.bots.map((b) => b.id), c.bots, now);
    for (const l of lines) {
      const at = now + l.delayMs;
      c.bots = [...c.bots.filter((t) => t > now - 120_000), at];
      this.chatPost(this.chatLine(l.from, l.say, l.to, at));
    }
  }
}
