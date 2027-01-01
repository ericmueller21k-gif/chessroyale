import { t } from "./i18n/index.ts";
import { fromServer } from "./i18n/server-line.ts";
import { duelJudgeVersion } from "@chessroyale/chess/duel";
import { deviceNow } from "./device-time.ts";
import type { TowerStripInfo } from "./tower.ts";
import { LookAways } from "./lookaway.ts";
import { engineSpeed, ownEngine } from "./engine.ts";
import { lastBoss } from "./boss-history.ts";
import { steadyBots } from "./first-games.ts";
import { showBanNotice } from "./components/FairPlay.tsx";
import { forgetHiddenFight } from "./town/hidden-fight.ts";
import { BOSS_BRAIN, BOSS_POWERS, CRYSTAL_BALL, DEFAULT_SETTINGS, LEAVING, SERVER_LINES, WAKE, stackEndMs, stackSliding, stackTapMs, heldVotes, isMidgameVote, mulberry32, type MatchmakingType, botChoose, botLeanFor, botThinkMs as thinkMs, castPregameVote, type Augment, type ItemLook, type SantaHats, type Settings, type SlamPiece } from "@chessroyale/core";
import {
  EngineGone,
  legalMoves,
  toSan,
  type BoardScore,
  type ClientMessage,
  type LobbyPlayer,
  type BoardSlot,
  type NetBoard,
  type NetStanding,
  type LivePick,
  type ScoreJob,
  type ServerMessage,
  type UciEngine,
  type LobbyCloseReason,
  type LeftHow,
  type NetLeft,
  TopMovesCache,
  bossGuardFrom,
  recheckCloseCalls,
  repliesFrom,
  bossMoveFrom,
  answerStep,
  slamAhead,
  hoopsAnswer,
  creaseAnswer,
  stormAnswer,
  type CreaseAsk,
  type StormAsk,
  type HoopsAsk,
  applyMove,
  type BalloonAsk,
  allowedSearch,
  jobRanked,
  jobOffers,
  swapIn,
  swapMap,
  swapScores,
  trainEscapes,
  combRanked,
  combSafeMoves,
  trainRanked,
  jobEscapes,
  sideToMove,
  judgeCandidates,
  judgeBotPicks,
  runQuickJob,
  deepCheck,
  type JudgeJob,
  type JudgeReport,
  type MoveScore,
  judgeTaps,
  lightsDeadline,
  lightsOutTimeline,
  rushKeep,
  rushMovesLeft,
  dodgeArena,
  dodgeOver,
  dodgeTimeline,
  rushSquares,
  rushTimeline,
  stallPausedMs,
  brainLine as brainWords,
  GUARD_WORDS,
  type BrainNote,
  type HumanUciEngine,
  type NetBossBrain,
  type NetBoss,
  type BossAsks,
  type BossMoveKind,
  type CarrotRace,
  pigTurn,
  beamLines,
  ShowdownScout,
  kingHelpBlocked,
  phase2Standings,
  helpedOn,
} from "@chessroyale/chess";
import type { BossView, BoardView, DarkNote, ExitKind, FinalView, GameView, Hint, LightsView, MoveRecord, Phase, RushView, DodgeRun, SimulView, Standing, StackView, VoteView } from "./game.ts";
import { hintsFrom, whiteExpected } from "./hints.ts";
import { account } from "./account.ts";
import { openSignUp } from "./signup-prompt.ts";
import { MatchLink, ServerClock, partingWord } from "./link.ts";
import { crumb } from "./problems.ts";
import { trackCamo } from "./camo.ts";
import { evalBarOn } from "./prefs.ts";
import { RoundProgress } from "./progress.ts";
import { moveRecordFrom, oneSeat, type GroupReveal } from "./game.ts";
import { MatchChat } from "./chat.ts";
import { maiaAllowed } from "./boss-brain.ts";
import { adminTools } from "./admin-tools.ts";
import { fastTablet, thisTablet } from "./device-class.ts";
import { kingSay, resetKingSpeech } from "./godKing.ts";
import { sayMove } from "./champion-reacts.ts";
import { resetBeats } from "./components/boss-figure.ts";
import { noteRejoin } from "./characters/moo-state.ts";
import { resetBattleBanners } from "./battle-banners.ts";
import { bossVoice } from "./speech.tsx";
import { maiaSaved, prefetchMaia, startMaia } from "./maia.ts";
import { setGardenSource } from "./garden-clock.ts";
import { timingOnDevice } from "./test-switches.ts";
import { clearPremoves, gameKey, onYours, yours } from "./board/yours.ts";
import { premoveUci } from "./board/logic.ts";
import { OnlinePhase2 } from "./recluse-online.ts";

/** Your result in a lobby's match (once it's over), from the server: for "See your result". */
export interface LobbyResult {
  mode: string;
  placement: number;
  players: number;
  /** When it was recorded (the profile's recent match). */
  playedAt: number;
}

/** Whether a lobby is still open (`over`: its results are up), and your result in it once it's over. */
export interface LobbyStatus {
  open: boolean;
  phase?: "waiting" | "playing" | "over";
  result?: LobbyResult;
}

/** GET /api/lobby/CODE. Null when it can't tell (offline, no server): carry on as if it's open. */
export async function lobbyStatus(code: string, timeoutMs = 5000): Promise<LobbyStatus | null> {
  try {
    const res = await fetch(`/api/lobby/${encodeURIComponent(code)}`, { signal: AbortSignal.timeout(timeoutMs) });
    if (res.status !== 200 && res.status !== 404) return null;
    const body = (await res.json()) as LobbyStatus;
    return typeof body.open === "boolean" ? body : null;
  } catch {
    return null;
  }
}

/** This device's class as the lobby is told it at hello: a touch screen is a phone. */
const deviceKind = (): "phone" | "computer" => (typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches ? "phone" : "computer");

/** This device's seat in a lobby (and its queue mode): kept to rejoin it, forgotten once you're done with it. */
export const seatKey = (code: string) => `brc.lobby.${code.toUpperCase()}`;
export function hasSeat(code: string): boolean {
  try {
    return !!localStorage.getItem(seatKey(code));
  } catch {
    return false;
  }
}
export function forgetSeat(code: string) {
  forgetHiddenFight(code);
  try {
    localStorage.removeItem(seatKey(code));
    localStorage.removeItem(`brc.queue.${code.toUpperCase()}`);
  } catch {
    // No storage.
  }
}

/** The board as it was before its last move, from the board after it: for a page that never saw the round it was played in. */
export function boardBefore(after: NetBoard, fenBefore: string): NetBoard {
  // (A move taken back, his Last Stand, isn't on the board after it.)
  if (after.fen === fenBefore) return after;
  const history = after.history.slice(0, -1);
  return {
    ...after,
    fen: fenBefore,
    ply: after.ply - 1,
    history,
    lastMove: history.at(-1) ?? null,
    recent: after.recent.slice(0, -1),
    ...(after.captures ? { captures: after.captures.filter((c) => c.ply < after.ply) } : {}),
  };
}

/**
 * Why a lobby is gone: it closed (its results had been up long enough, it never started, or it was abandoned), or
 * the server has no lobby under that code (closed a while ago, or never was), or you left its match ("left": you
 * resigned, or were gone longer than LEAVING.awayMs; `leftHow` says which).
 */
export type LobbyGone = LobbyCloseReason | "unknown" | "left";

/**
 * A multiplayer match: the lobby server runs the clock and the draw; this
 * browser shows the screens. When this player is the host, it also scores
 * every group and picks the bots' moves (the server can't run an engine on
 * the free plan). Every player cross-checks their own group's scores.
 */
export class NetMatch implements GameView {
  phase: Phase = { kind: "loading" };
  settings: Settings = DEFAULT_SETTINGS;
  moves: MoveRecord[] = [];
  scoringMs: number[] = [];
  lossesByStage: number[][] = [];
  placement: number | null = null;
  players: LobbyPlayer[] = [];
  hostId: string | null = null;
  myId: string | null = null;
  started = false;
  error: string | null = null;
  /** `error` says the lobby filled or started before we got in (read from the server's own line: `error` is in the language shown). */
  tooLate = false;
  /**
   * The lobby is gone (closed, or no such lobby): the app goes home with a note. For a code typed into Join, it's an
   * error ("Can't join") instead.
   */
  gone: LobbyGone | null = null;
  /** Once gone: your result in it, if the server was asked already (null: none), so the note shows complete at once. */
  goneResult?: LobbyResult | null;
  /** Joined by typing a code (not a link, a reload or PLAY). */
  typed = false;
  /**
   * A Boss Battle party's battle (docs/decisions/2026-10-30-boss-party.md): the party's pass and your seat, sent with
   * your first hello; then, from the lobby, every member's seat (their color) and the leader now.
   */
  partyPass: string | null = null;
  partySeat = 0;
  /**
   * The Hidden Boss's fight from his room in the town (Nov 13; town/hidden-net.ts): its party battle of four. (An admin's "Win this
   * form", as in any boss battle since Nov 20: winFormShown; LobbyCore.winFormTrigger checks the admin.)
   */
  hiddenRoom = false;
  /** A Battle Tower party's floor (Nov 20): the run's strip, and the way back into the tower after it. */
  towerParty: TowerStripInfo | null = null;
  private winFormSent = false;
  /**
   * The Hidden Boss's phase 2 online (Nov 13; recluse-online.ts): his phase change and the four boards, run by the server, after his
   * adult form beaten in his room's fight or the Crowd's boss final.
   */
  readonly phase2 = new OnlinePhase2({
    myId: () => this.myId,
    local: (t) => this.local(t),
    phase: () => this.phase,
    setPhase: (p) => this.setPhase(p),
    emit: () => this.emit(),
    send: (m) => this.send(m),
    turnBegins: () => this.lookAways.start(),
    turnEnds: () => this.lookAways.stop(),
  });
  /** His fall's word on who takes his four boards (player ids): leaving is resigning a board for them from the fall on. */
  private phase2Boards: readonly string[] = [];
  /** You take (or play) a board of his phase 2: leaving is resigning it (a loss), and a bot plays it on. */
  private get phase2Seat(): boolean {
    if (this.phase2.onBoard) return true;
    return this.phase.kind === "boss" && !!this.phase.toPhase2 && !!this.myId && this.phase2Boards.includes(this.myId);
  }
  /** His phase 2 can follow here (his room's fight, a Crowd final): its themes are fetched as his fight starts. */
  get phase2Ahead(): boolean {
    return this.hiddenRoom || (this.settings.mode === "crowd" && !this.settings.raid);
  }
  /** His cutscene's hold, as the server said (`recluseCutscene`), while his fall is up. */
  get cutscene(): { at: number; until: number } | null {
    return this.phase2.cutscene;
  }
  get simul(): SimulView | null {
    const k = this.phase.kind;
    return k === "phaseChange" || k === "simul" ? this.phase2.view() : null;
  }
  simulMove(boardId: number, move: string) {
    this.phase2.move(boardId, move);
  }
  get bossNote(): string | null {
    return this.simul ? this.phase2.note() : null;
  }
  party: { seats: Record<string, number>; leader: string | null } | null = null;
  /** Back into a match that's already being played (the app opened from scratch): the splash until it shows. */
  resuming = false;
  stage = 0;
  roundsPlayed = 0;
  cutoff = 0;
  /** The 2v2 final once it has started. */
  final: FinalView | null = null;
  /** The boss battle once it has started. */
  // (The boss view, and what its screens draw of a hidden rook: camo.ts is told each time it changes.)
  private bossNow: BossView | null = null;
  get boss(): BossView | null {
    return this.bossNow;
  }
  set boss(v: BossView | null) {
    this.bossNow = v;
    trackCamo(v);
  }
  /** Matchmade lobby ("Play now"): starts by itself at fillAt (local time). */
  auto = false;
  fillAt: number | null = null;
  /** Matchmade: when the seats were filled (bots in the empty ones; local time), just before the match begins. */
  filledAt: number | null = null;
  /** Matchmade with Bots off: no bots; it waits until it's full. */
  botsOff = false;
  /** A matchmade 50 v 50 that counts for the mode's rank (the lobby says so): the queue's words, the end page's rank, Resign's cost. */
  modeRanked = false;
  /** It counted for your ranking (from the results; null until then). */
  ranked: boolean | null = null;
  /** Something in it stood on one device's word alone: it pays as a solo game (from the results). */
  unvouched = false;
  /** With `unvouched`: no device could score some of its moves (from the results). */
  unscored = false;
  unaudited = false;
  /** You played in a 50 v 50 party of 2 or more friends: yours isn't ranked (from the results). */
  partied = false;
  /** How you were matched (the queue screen's wording). */
  get queueType(): MatchmakingType {
    return this.botsOff ? "botsoff" : "default";
  }
  /** This device's seat (for Bots off → Default, which hands it back). */
  get seat(): string | null {
    try {
      return localStorage.getItem(this.tokenKey());
    } catch {
      return null;
    }
  }
  /** What each person in the lobby wears (sent once each, so kept here). */
  readonly looks = new Map<string, ItemLook>();
  readonly serverPaced = true;
  private voteState: VoteView | null = null;
  /** Quick chat (online Crowd matches and boss raids; on once the server opens it). */
  readonly chat = new MatchChat({
    code: () => this.code,
    me: () => this.myId,
    send: (m) => this.send(m),
    emit: () => this.emit(),
    local: (t) => this.local(t),
    teams: () => !this.boss && this.standingsList.some((s) => !!s.team),
    // (The profile's picks, from the account: they follow the player like the rest of the profile.)
    picks: () => account().profile?.shop?.chat,
    // (A seat's account, for mutes by account: the lobby's players, then the match's standings.)
    uidOf: (id) => this.players.find((p) => p.id === id)?.uid ?? this.standingsList.find((s) => s.id === id)?.uid,
    seats: () => [...this.players.map((p) => p.id), ...this.standingsList.map((s) => s.id)],
  });

  /** The socket to the lobby: reconnected when it drops, the token bringing us back to the same seat (link.ts). */
  private readonly link = new MatchLink({
    label: "match",
    url: () => this.url,
    opened: () => {
      this.clock.fresh();
      this.hello();
    },
    message: (data) => this.onMessage(JSON.parse(data) as ServerMessage),
    // (A lobby that's gone, closed or never was, refuses every connection.)
    refused: async () => {
      const s = await lobbyStatus(this.code);
      if (!s || s.open || this.closed) return false;
      this.goneNow("unknown", s);
      return true;
    },
    changed: () => {
      this.droppedIn = this.key;
      this.emit();
    },
    // (Back on the page: the turn as it stands, on a fresh socket, so its clock is right. A live match only.)
    woke: () => {
      if (!this.started || this.phase.kind === "results" || this.phase.kind === "loading" || this.resigning) return false;
      this.droppedIn = this.key;
      return { ...this.helloNow(), awake: true };
    },
  });
  /** The round this page's connection dropped in, till it's back: a party's pick changed meanwhile is the newer one ("round"). */
  private droppedIn: string | null = null;
  /** The server has shown this page's own latest pick back (a party's tally): one it has heard is never the newer one. */
  private pickHeard = false;
  private get closed(): boolean {
    return this.link.closed;
  }
  /** The connection dropped mid-match and is being made again: the screens say "Reconnecting…". */
  get reconnecting(): boolean {
    return this.link.downShown;
  }
  private listeners = new Set<() => void>();
  private readonly clock = new ServerClock();
  private get url(): string {
    return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/lobby/${this.code}/ws`;
  }
  private key: string | null = null;
  /** Fair play: look-aways during each move's clock, sent with the pick. */
  private lookAways = new LookAways();
  myPick: string | null = null;
  myPickAt: number | null = null;
  private currentBoard: NetBoard | null = null;
  private standingsList: NetStanding[] = [];
  private slotList: BoardSlot[] = [];
  /** Top-move searches started while players think (the host's for every board, others' for their own). */
  private top = new TopMovesCache(DEFAULT_SETTINGS.botCandidateMoves);
  hint: Hint[] | null = null;
  /** Crowd 50 v 50's Extra time on this move: each player of the side to move (not you) on it, until they move or the turn locks. */
  private extraWaits = new Map<string, { playerId: string; name: string; until: number; key: string }>();
  /** The one whose Extra time runs latest (the review of #1186, S2: gone once they've moved). */
  get extraWait(): { playerId: string; name: string; until: number; key: string } | null {
    let w: { playerId: string; name: string; until: number; key: string } | null = null;
    for (const x of this.extraWaits.values()) if (x.key === this.key && (!w || x.until >= w.until)) w = x;
    return w;
  }
  readonly seen = new Map<string, number>();
  private progress = new RoundProgress(() => this.emit());
  get done(): ReadonlySet<string> {
    return this.progress.done;
  }

  constructor(
    readonly code: string,
    readonly playerName: string,
    private readonly engines: () => Promise<UciEngine[]>,
    readonly practice = false,
  ) {
    // (The hippo gardener's seeds count by the server's clock: his meter and tosses read it through the garden's source.)
    setGardenSource(() => Date.now() + this.clock.offset);
    // (Online the server's times rule: the banners' default extra, whatever a tester's ?bannerplus= says.)
    timingOnDevice(false);
    this.unPremoves = onYours((key) => this.tellPremove(key));
  }

  /**
   * Your first premove on this match's boards, as the server was last told it (null: none). Fair play leaves a premove's
   * think time out of its timing only when the server had it before your turn opened, so the server hears each change
   * of it ahead (`premove`), and a pick that plays it says so (`pick`'s `premove`). Nothing else of it is sent.
   */
  private premoveTold: string | null = null;
  private unPremoves: () => void;

  private tellPremove(key: string) {
    if (!key.startsWith(`${gameKey(this)}:`)) return;
    const head = yours(key).queue[0];
    const move = head ? premoveUci(head) : null;
    if (move === this.premoveTold) return;
    this.premoveTold = move;
    this.send({ t: "premove", move });
  }

  /**
   * How many the places are out of: everyone the match began with, who keep their row and place after leaving. The lobby's list loses them:
   * "1st of 99" over a table of all 100 (Dec 24, finding 125). Before the match, that list.
   */
  get totalPlayers() {
    return this.leftPlayers ?? (this.standingsList.length || this.players.length || this.settings.lobbySize);
  }

  // ---------------- Resigning (LEAVING in settings.ts) ----------------

  /** Move 1 has come (a move's clock, a reveal, a cut, the boss's move): leaving from here is resigning. */
  private begun = false;
  /** A resign sent, its answer not yet back. */
  resigning = false;
  /** Leaving went home (before move 1, once out, or no answer): the app goes home. */
  exited = false;
  /** How you left a match, when the server said so on your coming back (the note on the home screen). */
  leftHow: LeftHow | null = null;
  private leftPlayers: number | null = null;
  private resignTimer: ReturnType<typeof setTimeout> | null = null;

  get exit(): ExitKind | null {
    const k = this.phase.kind;
    if (this.closed || this.resigning || k === "results" || k === "loading" || (k === "lobby" && !this.started)) return null;
    if (!this.begun) return "leave";
    // (His phase 2: you play a board, so leaving is resigning: a loss, and a bot plays it on. From his fall on, as his fall says who
    // takes the boards: his room's fight and a Crowd final's top 4 alike, a reload included.)
    if (this.phase2Seat) return "resign";
    const me = this.standingsList.find((s) => s.id === this.myId);
    return me && !me.out ? "resign" : "leave";
  }

  /** Online, leaving before move 1 or once you're out goes straight home (the match goes on without you). */
  get exitHome(): boolean {
    return this.exit === "leave";
  }

  /** The lobby fills seats with bots (Default, and private Crowd lobbies; not Bots off, nor a private raid), or it's a final. */
  get seatToBot(): boolean {
    return (!this.botsOff && !(this.settings.raid && !this.auto)) || (!!this.final && this.final.order.includes(this.myId ?? "")) || this.phase2Seat;
  }

  /** (Its seat's pass is the maze's: App.tsx `santaFight`, and `joinLobby` after a reload.) */
  get fromMaze(): boolean {
    return oneSeat(this) && !!this.partyPass;
  }

  /**
   * Resign (or leave). The server takes you out of the match and answers "resigned" (then closes the socket): mid-match,
   * the results screen with your place; before move 1 or once out, home. This device forgets its seat (with the answer),
   * so opening the app again never puts you back. With no answer in LEAVING.confirmWaitMs (a dead connection), home
   * anyway: the server's away rule does the rest.
   */
  resign() {
    const exit = this.exit;
    if (!exit) return;
    this.send({ t: "resign" });
    if (this.exitHome) {
      this.sayLater("resign");
      forgetSeat(this.code);
      return void (this.exited = true);
    }
    // (The seat's token stays until the answer: if the connection is between tries, the resign goes again, as this
    // seat, the moment it's back; see "welcome".)
    this.resigning = true;
    this.lookAways.stop();
    this.emit();
    this.resignTimer = setTimeout(() => {
      if (!this.resigning) return;
      this.resigning = false;
      this.sayLater("resign");
      forgetSeat(this.code);
      this.exited = true;
      this.emit();
    }, LEAVING.confirmWaitMs);
  }

  /** Gone with no connection: this seat's last word goes once there is one (link.ts). */
  private sayLater(t: "resign" | "leave") {
    if (this.link.open || this.closed) return;
    const hello = this.helloNow();
    if (hello.t === "hello" && hello.token) partingWord(this.url, hello, { t });
  }

  /** The server's answer: how you left, and your result if one went on your record. */
  private onResigned(m: NetLeft) {
    // (A Boss Battle party's AFK kick: home, with "You were removed from the party.")
    if (m.how === "kicked") {
      this.leftHow = "kicked";
      this.goneResult = null;
      forgetSeat(this.code);
      this.link.closed = false;
      return this.goneNow("left");
    }
    this.resigning = false;
    if (this.resignTimer) clearTimeout(this.resignTimer);
    this.link.end();
    forgetSeat(this.code);
    this.freeBrain();
    this.scout?.reset();
    this.progress.reset();
    resetKingSpeech();
    bossVoice.reset();
    if (!m.result) {
      this.exited = true;
      return this.emit();
    }
    this.ranked = m.result.ranked;
    this.partied = !!m.result.partied;
    this.placement = m.result.placement;
    this.leftPlayers = m.result.players;
    // (Crowd 50 v 50's removal for being away is a resign of the server's: the same results, its own words.)
    const afk = m.how === "afk" ? { how: "afk" as const, misses: (this.settings.crowdMisses?.allowed ?? 3) + 1 } : { how: "resigned" as const };
    // (Alone against a boss, Santa's match: he won it, as in a solo battle you resign.)
    const lost = this.boss && m.result.players === 1 ? { bossResult: "boss" as const } : {};
    this.setPhase({ kind: "results", placement: m.result.placement, winner: "", youWon: false, left: { ...afk, bot: this.seatToBot }, ...lost });
  }
  get isHost() {
    return this.myId !== null && this.myId === this.hostId;
  }
  nameOf(id: string) {
    return this.players.find((p) => p.id === id)?.name ?? this.names.get(id) ?? id;
  }
  /** Everyone seen in the lobby, kept after they leave (a line they said in the queue keeps its name). */
  private readonly names = new Map<string, string>();
  isYou(id: string) {
    return id === this.myId;
  }
  standings(): Standing[] {
    return this.shownStandings().map((s) => ({ ...s, isYou: s.id === this.myId }));
  }
  /**
   * The server's standings, with the Hidden Boss's phase 2 players still in from his fall until the results (phase2Standings: the
   * server places everyone as phase 1 ends, and that stays the truth for the results). Who's on his boards: the phase 2 view's, or,
   * before it comes, his fall's word (`phase2Boards`).
   */
  private shownStandings() {
    const p = this.phase;
    const k = p.kind;
    if (k !== "phaseChange" && k !== "simul" && !(k === "boss" && p.toPhase2)) return this.standingsList;
    return phase2Standings(this.standingsList, this.phase2.p?.boards ?? this.phase2Boards.map((player) => ({ player })));
  }
  slots(): BoardSlot[] {
    return this.slotList;
  }
  powerUpsLeft(): number {
    if (this.practice) return Infinity;
    if (this.hint) return 0;
    return this.standingsList.find((s) => s.id === this.myId)?.powerUps ?? 0;
  }
  usePowerUp() {
    if (this.phase.kind !== "play" || !this.key || this.hint || this.powerUpsLeft() <= 0) return;
    this.send({ t: "powerUp", key: this.key });
    this.showHints();
  }
  /** The engine's top moves for this turn, shown as they come (a power-up's, or a Crystal Ball's once the room has spent it). */
  private showHints() {
    if (this.phase.kind !== "play") return;
    const fen = this.phase.board.fen;
    this.hint = [];
    this.emit();
    // (A boss power limits the moves: the hints are the best of the allowed ones. Sawyer's Saw Swap: its moves as the judge scores them.)
    void this.topHere(fen)
      .then((top) => {
        if (this.phase.kind === "play" && this.phase.board.fen === fen) {
          this.hint = hintsFrom(fen, top);
          this.emit();
        }
      })
      .catch(() => undefined);
  }
  /** The best moves of this turn's position, of those a boss power allows. */
  private async topHere(fen: string): Promise<MoveScore[]> {
    const allowed = this.boss?.powers?.allowed ?? undefined;
    const engines = await this.engines();
    const all = await this.top.get(engines[0]!, fen);
    const top = allowed ? judgeCandidates({ allowed }, all, (await allowedSearch(engines[0]!, { fen, allowed }, all)) ?? []) : all;
    return this.withSwap(engines[0]!, fen, top);
  }
  /** The turn missed as the battle was lost on time was never scored: this device finds its best move, for the result's review. */
  private bestOfMissed() {
    const missed = this.moves.at(-1);
    if (!missed || missed.move !== null || missed.bestMove) return;
    void this.topHere(missed.fen)
      .then(([best]) => {
        if (!best) return;
        this.moves = this.moves.map((m) => (m === missed ? { ...missed, bestMove: best.move } : m));
        this.emit();
      })
      .catch(() => undefined);
  }
  async evaluate(fen: string): Promise<number | null> {
    const engines = await this.engines();
    return whiteExpected(fen, await this.withSwap(engines[0]!, fen, await this.top.get(engines[0]!, fen)));
  }
  /**
   * Sawyer's Saw Swap still to come on the crowd's turn: the moves that set it off scored on the board after it, as the judge scores
   * them (the boss view's `swap`; each board's search prefetched alike), so the hints and the eval bar agree with the judge (the review
   * of #863, finding 2). Any other position, or no look: the top moves as they are.
   */
  private async withSwap(engine: UciEngine, fen: string, top: MoveScore[]): Promise<MoveScore[]> {
    const here = this.boss?.board.fen === fen;
    const look = here ? this.boss!.powers?.swap : undefined;
    const swapped = look ? swapIn(top, await swapScores((f) => this.top.get(engine, f), look)) : top;
    // (Birdie's train warned this turn: a piece left on its square counts as gone, as the judge has it, so a hint never leaves it. An
    // empty line's warning has no piece of yours: nothing to weigh.)
    const warn = here ? this.boss!.powers?.birdie?.warn : undefined;
    const train = warn && !warn.empty ? warn.square : undefined;
    // (Bramble's honeycomb: a piece moved onto it counts as gone, and the best moves off it are looked at too.)
    const comb = here ? this.boss!.powers?.bramble?.comb?.cells : undefined;
    if (!train && !comb) return swapped;
    const escapes = [...trainEscapes(fen, train), ...combSafeMoves(fen, comb)].filter((m) => !swapped.some((x) => x.move === m));
    const all = escapes.length ? [...swapped, ...(await engine.scoreMoves(fen, escapes))] : swapped;
    return combRanked(trainRanked(all, fen, train, sideToMove(fen)), fen, comb);
  }
  get inviteUrl() {
    return `${location.origin}/lobby/${this.code}`;
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
  private emit() {
    if (this.settling) return;
    this.listeners.forEach((l) => l());
  }
  /** Back on the page and the match told again (`woke`): its messages come one after another, and are drawn as one. */
  private settling: ReturnType<typeof setTimeout> | null = null;
  private settle() {
    if (this.settling) clearTimeout(this.settling);
    this.settling = setTimeout(() => {
      this.settling = null;
      this.emit();
    }, WAKE.settleMs);
  }
  private setPhase(p: Phase) {
    this.phase = p;
    this.emit();
  }

  private local(serverTime: number) {
    return serverTime - this.clock.offset;
  }

  private tokenKey() {
    return seatKey(this.code);
  }

  /** The lobby has gone (closed, or never was): no more reconnecting. */
  private goneNow(why: LobbyGone, status?: LobbyStatus) {
    if (this.closed && (this.gone || this.error)) return;
    if (status) this.goneResult = status.result ?? null;
    this.link.end();
    if (this.typed) this.error = t(why === "unknown" ? "notices.noLobbyCode" : "notices.matchEnded");
    else this.gone = why;
    this.emit();
  }

  connect() {
    this.link.connect();
  }

  private hello() {
    this.send(this.helloNow());
  }
  private helloNow(): ClientMessage {
    let token: string | undefined;
    try {
      token = localStorage.getItem(this.tokenKey()) ?? undefined;
    } catch {
      // No storage: join as a new player.
    }
    // (`seeded`: this app plays a boss request's seed, so it may check the boss's moves: BOSS_CHECK. `steps`: it answers a request's step.)
    return { t: "hello", token, name: this.playerName, device: deviceKind(), practice: this.practice, look: account().profile?.locker?.look ?? {}, lastBoss: lastBoss(), evalBar: evalBarOn(), seeded: true, steps: true, ...(steadyBots() ? { firstGames: true as const } : {}), ...(this.partyPass && !token ? { party: this.partyPass, seat: this.partySeat } : {}) };
  }

  /** Leaves before the match starts (Cancel in the queue): the seat is freed, and this device forgets it. */
  leave() {
    this.send({ t: "leave" });
    this.sayLater("leave");
    forgetSeat(this.code);
    this.dispose();
  }

  dispose() {
    this.link.dispose();
    if (this.settling) clearTimeout(this.settling);
    this.stackStop();
    this.phase2.dispose();
    this.unPremoves();
    setGardenSource(null);
    if (this.resignTimer) clearTimeout(this.resignTimer);
    this.freeBrain();
    this.chat.dispose();
    this.progress.reset();
    this.listeners.clear();
  }

  /**
   * Testing, an admin in any boss battle (a raid, a party's, a Battle Tower party floor, the Hidden Boss's room's fight; Nov 20): the
   * 🏆 shows, "Win this match" ("Win this form" against the Hidden Boss). Never for a player: the server checks again (winFormTrigger).
   */
  get winFormShown(): boolean {
    return adminTools() && !!this.boss;
  }
  get winFormArmed(): boolean {
    const p2 = this.phase2.p;
    if (p2) return (this.winFormSent || !!p2.winNext) && !p2.done;
    return this.winFormSent && !this.boss?.result;
  }
  /** "Win this match" / "Win this form" (Eric's test kit, Nov 13 and 20): the team's next move beats the boss (his form), by the same end a mate takes, on the server. */
  winForm() {
    // (His phase 2: the team's next move wins every board still on. Before it, his adult form.)
    const p2 = this.phase2.p;
    if (!this.winFormShown || this.winFormSent || (p2 ? !!p2.done || !!p2.winNext : !!this.boss?.result)) return;
    this.winFormSent = true;
    this.send({ t: "winForm" });
    this.emit();
  }

  /**
   * The boss battle as the server says it now: every message that brings it (`boss`, `round`, `lights`, `phase2`, a reveal) comes
   * here. The Hidden Boss's form changed (his child beaten and grown up: a new match against the man from the start): the boss screen
   * stays up through it, so it doesn't forget the child's beats, words and banners itself. They're forgotten here, as in solo's
   * nextForm, whichever message brings the new form first: a device that was away through the man's intro hears `round` first (the
   * review of the child form online, m1, Nov 13). A "Win this form" pressed on the child is spent (the man's own may be pressed), and
   * your premoves on the child's last position are dropped: they'd play themselves on the man's first move (m2).
   */
  private setBoss(next: NetBoss): BossView {
    if (this.boss && this.boss.form !== next.form) {
      this.winFormSent = false;
      resetKingSpeech();
      bossVoice.reset();
      resetBeats();
      resetBattleBanners();
      clearPremoves(this);
    }
    // (Birdie's moments' start, on the lobby's clock: onto this device's, BirdieView.turnAt.)
    const bd = next.powers?.birdie;
    if (bd?.turnAt) next = { ...next, powers: { ...next.powers!, birdie: { ...bd, turnAt: { turn: bd.turnAt.turn, at: this.local(bd.turnAt.at), ...(bd.turnAt.dropAt !== undefined ? { dropAt: this.local(bd.turnAt.dropAt) } : {}) } } } };
    // (Dash's pop-off's hold's start, the same: DashView popOff.since.)
    const pop = next.powers?.dash?.popOff;
    if (pop?.since !== undefined) next = { ...next, powers: { ...next.powers!, dash: { ...next.powers!.dash!, popOff: { ...pop, since: this.local(pop.since) } } } };
    // (The battle's one clock's end (the Abominable Snowman's), the same: NetBoss.clockEndsAt.)
    if (next.clockEndsAt !== undefined) next = { ...next, clockEndsAt: this.local(next.clockEndsAt) };
    return (this.boss = { ...next, board: this.toView(next.board) });
  }

  private send(msg: ClientMessage) {
    this.link.send(msg);
  }

  private toView(b: NetBoard): BoardView {
    return b;
  }

  /** The engine work under way here, by what asked for it, and when it began. */
  private readonly working = new Map<string, number>();
  /** Engine work the server asked for: the same thing asked again while it's under way (anyone back in the match has it sent again) isn't begun twice. */
  private work(m: ServerMessage, run: () => Promise<unknown>) {
    const what = JSON.stringify({ ...m, now: 0 });
    const at = performance.now();
    const began = this.working.get(what);
    if (began !== undefined && at - began < WAKE.sameWorkMs) return;
    this.working.set(what, at);
    void run()
      // (Refused by an engine given up, uci.ts `gone`: nothing is sent, and the lobby asks another device.)
      .catch((e: unknown) => {
        if (!(e instanceof EngineGone)) throw e;
      })
      .finally(() => this.working.get(what) === at && this.working.delete(what));
  }

  private onMessage(m: ServerMessage) {
    const asked = m.t === "welcome" ? this.link.asked : null;
    if (asked !== null) {
      this.clock.woke(m.now, deviceNow(), asked);
      this.settle();
    } else this.clock.heard(m.now, deviceNow(), this.link.late);
    if ("slots" in m && m.slots) this.slotList = m.slots;
    switch (m.t) {
      case "welcome":
        this.link.welcomed();
        this.myId = m.playerId;
        try {
          localStorage.setItem(this.tokenKey(), m.token);
        } catch {
          // Reconnecting from this device won't keep the seat.
        }
        if (this.phase.kind === "loading") this.setPhase({ kind: "lobby" });
        // (A resign sent while the connection was down: again, now it's back.)
        if (this.resigning) this.send({ t: "resign" });
        // (A premove the server may have missed while the connection was down: again. And a move on his phase 2 board.)
        if (this.premoveTold) this.send({ t: "premove", move: this.premoveTold });
        this.phase2.onWelcome();
        this.chat.onWelcome();
        // (A Full Moon resent now is already under way: Moo's cinematic skips it.)
        noteRejoin();
        // This device's engine speed, so the lobby can share out the judging (once per page; sent again on reconnect).
        void this.reportSpeed();
        // (Back after a dropped connection with Maia still loaded: the lobby forgot it as it took the seat back.)
        if (this.maia?.ready()) this.send({ t: "maiaReady" });
        return;
      case "error":
        // (You left this match: resigned, or gone too long. Home, with a note of its own.)
        if (m.left) {
          this.leftHow = m.left.how;
          forgetSeat(this.code);
          return this.goneNow("left");
        }
        // (The match is over: results gone, or a seat from an older lobby that had this code.)
        if (m.ended) return this.goneNow("ended");
        // Banned for fair play: the ban notice, with its appeal.
        if (m.banned) showBanNotice();
        // (A refusal that asks a guest to sign up: the sign-up prompt.)
        if (m.signUp) openSignUp();
        this.error = fromServer(m.message);
        this.tooLate = m.message === SERVER_LINES.lobbyFull || m.message === SERVER_LINES.matchStarted;
        this.link.end();
        return this.emit();
      case "closed":
        return this.goneNow(m.reason);
      case "resigned":
        return this.onResigned(m);
      case "lobby":
        this.players = m.players;
        for (const p of m.players) {
          if (p.look) this.looks.set(p.id, p.look);
          this.names.set(p.id, p.name);
        }
        this.hostId = m.hostId;
        this.started = m.started;
        this.auto = !!m.auto;
        this.fillAt = m.fillAt ? this.local(m.fillAt) : null;
        this.filledAt = m.filledAt ? this.local(m.filledAt) : null;
        this.botsOff = !!m.botsOff;
        this.modeRanked = !!m.ranked;
        this.party = m.party ?? null;
        // (Back in a match: the votes it had without this page, for the cuts' countdown and the end page's words.)
        if (m.voted) this.settings = { ...this.settings, ...m.voted };
        if (!m.started && this.phase.kind !== "lobby") this.phase = { kind: "lobby" };
        // A raid's lobby: Maia's files ahead on a device that may play the boss with it.
        if (this.settings.raid) this.maiaAhead();
        return this.emit();
      case "opening":
        return this.setPhase({ kind: "opening", boards: m.boards.map((b) => this.toView(b)) });
      case "round":
        this.begun = true;
        const same = m.key === this.key;
        // (The round this page is already on, sent again: what the page has of it stays, a power-up's moves and his strike with it.)
        const on = same && (this.phase.kind === "play" || this.phase.kind === "scoring" || this.phase.kind === "watching") ? this.phase : null;
        const strike = on && on.kind !== "watching" ? on.strike : undefined;
        if (!same) this.extraWaits.clear();
        // (Back in a round: your pick as the server has it, else the one made here as the connection dropped, which goes again below.)
        const kept = same ? this.myPick : null;
        // (A party's pick can change: one changed here while the connection was down is kept over the server's older one. Only on the page
        // that dropped, and only a pick the server never showed back: an older one of this page's never replaces another tab's. The round can come once before the welcome and once after.)
        const newer = !!this.party && kept !== null && this.droppedIn === m.key && !this.pickHeard;
        if (!this.link.down && !this.link.renewing) this.droppedIn = null;
        const mine = m.back?.pick !== undefined && !newer ? m.back.pick : kept;
        this.key = m.key;
        this.kingCalled = !!m.back?.king;
        if (!same) this.darkNote = null;
        // Boss battle: the battle as it stands (his charges; after his Last Stand, the move he took back).
        if (m.boss) this.setBoss(m.boss);
        // (Wrangler's showdown may follow this turn: the host scouts line-ups while the crowd thinks.)
        if (m.boss) this.scoutShowdown(m.boss);
        if (!same) this.tally = null;
        this.myPick = mine;
        this.myPickAt = same && mine === kept ? this.myPickAt : mine ? Date.now() : null;
        if (!same) this.hint = null;
        if (!on) this.progress.start(m.botsDoneIn ?? {}, this.local(m.startsAt ?? m.now) - Date.now());
        // (Its timers stood still while a phone slept: those due are marked now.)
        else this.progress.postpone(0);
        for (const id of m.back?.moved ?? []) this.progress.mark(id);
        this.stage = m.stage;
        this.roundsPlayed = m.round;
        this.standingsList = m.standings;
        this.cutoff = m.cutoff;
        // This move's clock (the server works it out move by move) and the time control's increment, which the bank
        // on screen adds as your move starts (the clock vote sets both: they're sent with every round, so a reload
        // mid-match has them too).
        if (m.moveClock) this.settings = { ...this.settings, moveClockSeconds: m.moveClock, moveClockSteps: [] };
        if (m.increment !== undefined) this.settings = { ...this.settings, timeIncrementSeconds: m.increment };
        if (m.board && m.watching) {
          // Crowd 50 v 50: the other team is choosing.
          this.currentBoard = m.board;
          return this.setPhase({ kind: "watching", board: this.toView(m.board), startsAt: this.local(m.startsAt ?? m.now), deadline: this.local(m.deadline) });
        }
        if (m.board) {
          this.prefetch([m.board.fen]);
          this.currentBoard = m.board;
          const startsAt = this.local(m.startsAt ?? m.now);
          this.playStartedAt = startsAt;
          const deadline = this.local(m.deadline);
          // (A reconnect mid Dash's stall skit: its beat, and the clock's pauses for it left out of the move's own time.)
          const stall = m.stall ? { ...m.stall, at: this.local(m.stall.at), until: this.local(m.stall.until) } : undefined;
          const paused = m.stall ? stallPausedMs(m.stall) : 0;
          // (Your turn went in already, or goes in now: the board waits for the others with your move on it, as it did.)
          const unsent = mine !== null && (m.back?.pick === undefined || (newer && m.back.pick !== mine));
          if (unsent) {
            this.send({ t: "pick", key: m.key, move: mine });
            if (this.myId) this.progress.mark(this.myId);
          }
          if (!this.party && (mine !== null || m.back?.pick !== undefined)) {
            return this.setPhase({ kind: "scoring", board: this.toView(m.board), move: mine, ...(strike ? { strike } : {}), ...(stall ? { stall } : {}), movedAt: (on?.kind === "scoring" ? on.movedAt : undefined) ?? Date.now() });
          }
          // (Fair play's count for this turn goes on: looking away is what brought it here again.)
          if (on?.kind !== "play") this.lookAways.start();
          this.setPhase({ kind: "play", board: this.toView(m.board), startsAt, deadline, allowedMs: Math.max(0, deadline - startsAt - paused), ...(m.moveClock ? { clock: m.moveClock } : {}), ...(strike ? { strike } : {}), ...(stall ? { stall } : {}), ...(m.extras !== undefined ? { extras: m.extras } : {}) });
          // (Back on a turn your Crystal Ball helped (a reload or reconnect; v2, Dec 7, phase C): its lines again, until your move goes in.)
          if (this.myId && !this.hint && this.boss && helpedOn(this.boss.towerItems, this.myId, this.boss.crowdMoves)) this.showHints();
          return;
        }
        return this.emit();
      // (Back in the match: your own judged moves so far, for the breakdown, the result page and the miss warning.)
      // (Fewer than this page has, from a match that began before the server kept them: this page's stay.)
      case "myMoves":
        if (m.moves.length < this.moves.length) return;
        this.moves = m.moves;
        this.judgedKey = m.upTo;
        this.bestOfMissed();
        return this.emit();
      case "moved":
        if (m.key !== this.key) return;
        this.progress.mark(m.playerId);
        // (Their move is in: no longer "on extra time".)
        if (this.extraWaits.delete(m.playerId)) this.emit();
        return;
      case "extraTime": {
        // (Extra time: someone of the side to move went on past their move's time. Yours: your own clock shows it already.)
        if (m.key !== this.key) return;
        const until = this.local(m.until);
        if (m.playerId !== this.myId) {
          const name = this.standingsList.find((s) => s.id === m.playerId)?.name ?? "a player";
          this.extraWaits.set(m.playerId, { playerId: m.playerId, name, until, key: m.key });
        }
        // (The board waits longer: the timer of anyone watching runs to the latest.)
        if (this.phase.kind === "watching" && until > this.phase.deadline) return this.setPhase({ ...this.phase, deadline: until });
        return this.emit();
      }
      case "locked":
        if (m.key !== this.key) return;
        this.extraWaits.clear();
        // Everyone's in: anyone still shown as thinking (bots) finishes quickly while the host scores.
        void this.progress.finishAll(this.standingsList.filter((s) => !s.out).map((s) => s.id), 900);
        if (this.phase.kind === "play") this.setPhase({ kind: "scoring", board: this.phase.board, move: this.myPick, strike: this.phase.strike });
        else if (this.phase.kind === "watching") this.setPhase({ kind: "scoring", board: this.phase.board, move: null, watched: true });
        return;
      case "prefetch":
        this.prefetch(m.fens);
        if (m.plan) void this.planBots(m.plan);
        return;
      case "strike": {
        // Players who already picked see him strike too.
        if (m.key !== this.key || (this.phase.kind !== "play" && (this.phase.kind !== "scoring" || this.phase.watched))) return;
        // (His crowns drop as he strikes, as in a solo battle: Dec 24.)
        if (m.charges !== undefined && this.boss) this.boss = { ...this.boss, kingCharges: m.charges };
        const prev = this.phase.strike;
        const strike = { calls: m.calls, needed: m.needed, mine: !!prev?.mine, ...(m.at !== undefined ? { at: this.local(m.at), until: this.local(m.until!) } : {}) };
        // He struck: the clock stood still meanwhile, for the bots still thinking too.
        if (m.at !== undefined && m.until !== undefined && prev?.at === undefined) this.progress.postpone(m.until - m.at);
        if (this.phase.kind === "scoring") return this.setPhase({ ...this.phase, strike });
        return this.setPhase({ ...this.phase, ...(m.deadline !== undefined ? { deadline: this.local(m.deadline) } : {}), strike });
      }
      case "crystal": {
        // (A Battle Tower party floor's Crystal Ball, spent by the room for your move now (v2, Dec 7, phase C): its lines, yours alone, and
        // your menu's row and chip show it used until the next view says so.)
        if (m.key !== this.key) return;
        // (Refused by the room (Dec 7): he says it can't be used now, as solo does, so a tap never does nothing.)
        if (m.used === false) return void kingSay("ballNo", `ball-no:${m.key}:${Date.now()}`);
        if (this.phase.kind !== "play" || this.hint) return;
        const me = account().profile?.user.id;
        const items = this.boss?.towerItems;
        if (this.boss && items && me) {
          const at = this.boss.crowdMoves;
          this.boss = { ...this.boss, towerItems: items.map((i) => (i.item === CRYSTAL_BALL && i.holder === me && !i.used ? { ...i, used: { at, ...(this.myId ? { by: this.myId } : {}) } } : i)) };
        }
        return this.showHints();
      }
      case "stall": {
        // Dash's stall skit (DashStall.tsx): a beat begins; the clock stands still for it, for those who picked too.
        if (m.key !== this.key || (this.phase.kind !== "play" && (this.phase.kind !== "scoring" || this.phase.watched))) return;
        const stall = { beat: m.beat, at: this.local(m.at), until: this.local(m.until), ...(m.move ? { move: m.move } : {}) };
        this.progress.postpone(m.until - m.at);
        if (this.phase.kind === "scoring") return this.setPhase({ ...this.phase, stall });
        return this.setPhase({ ...this.phase, deadline: this.local(m.deadline), stall });
      }
      case "tally":
        if (m.key !== this.key) return;
        if (m.picks.some((p) => p.playerId === this.myId && p.move === this.myPick)) this.pickHeard = true;
        this.tally = m.picks.map((p) => ({ ...p, at: this.local(p.at) }));
        return this.emit();
      case "scoreRequest":
        return this.work(m, () => this.hostScore(m.key, m.jobs, !!m.serverRecheck));
      case "judge":
        return this.work(m, () => this.judge(m.key, m.jobs));
      case "reveal":
        return this.onReveal(m);
      case "stageBreak": {
        this.begun = true;
        this.standingsList = m.standings;
        this.augmentVote = null;
        const youOut = !!this.myId && m.knockedOut.includes(this.myId);
        if (this.myId && m.placements[this.myId]) this.placement = m.placements[this.myId]!;
        return this.setPhase({
          kind: "stageBreak",
          stage: m.stage,
          standings: this.standings(),
          knockedOut: this.standings().filter((s) => m.knockedOut.includes(s.id)),
          cutoff: m.cutoff,
          youOut,
          nextBoards: m.nextBoards.map((b) => this.toView(b)),
          until: this.local(m.until),
          augments: m.augments,
          moveClock: m.moveClock,
        });
      }
      case "spectate":
        this.begun = true;
        this.standingsList = m.standings;
        this.stage = m.stage;
        if (this.phase.kind !== "stageBreak") this.setPhase({ kind: "spectating", boards: m.boards.map((b) => this.toView(b)) });
        return;
      case "final":
        this.begun = true;
        this.final = { ...m.final, board: this.toView(m.final.board) };
        this.standingsList = m.standings;
        // During your own turn the play screen stays up; otherwise watch the final.
        if (this.phase.kind === "play" && m.final.mover === this.myId) return this.emit();
        return this.setPhase({ kind: "final", final: this.final });
      // (A vote during the game comes as its own message, so an app from before those votes ignores it: protocol.ts.)
      case "midVote":
      case "vote": {
        this.standingsList = m.standings;
        const v = m.vote;
        // The vote's result sets the rest of the match, as on the server (how it ends: what the last cut leads to, the
        // leaderboard's cut line; the clock). The crowd voted for the boss final: Maia's files ahead, on a device that may
        // play him with it.
        const won = v.result !== null ? heldVotes(v, this.settings)[v.index]?.options[v.result] : undefined;
        // (A vote during the game sends what its winner changed: CROWD_MIDGAME, MatchRunner.applyMidgame.)
        if (won) this.settings = { ...this.settings, ...won.patch, ...(v.patch ?? {}) };
        if (won?.patch.finalFormat === "boss") this.maiaAhead();
        this.voteState = { ...v, startsAt: this.local(v.startsAt), until: this.local(v.until), votes: v.votes.map((x) => ({ ...x, at: this.local(x.at) })), ...(v.nextAt ? { nextAt: this.local(v.nextAt) } : {}) };
        // Keep your own vote if the server's copy hasn't caught up yet.
        if (this.myVoteLocal && this.myVoteLocal.key === v.key && !this.voteState.votes.some((x) => x.playerId === this.myId)) {
          this.voteState.votes.push(this.myVoteLocal.entry);
          // (Cast as the connection dropped: again.)
          if (v.result === null) this.send({ t: "vote", key: v.key, option: this.myVoteLocal.entry.option });
        }
        return this.setPhase({ kind: "vote", vote: this.voteState });
      }
      case "voteCast": {
        const v = this.voteState;
        if (!v || v.key !== m.key) return;
        // (One vote each: a second one only replaces the first when changing is allowed.)
        const votes = castPregameVote(v.votes, { playerId: m.playerId, option: m.option, at: this.local(m.at), side: m.side }, !!v.changeAllowed);
        if (!votes) return;
        this.voteState = { ...v, votes };
        return this.setPhase({ kind: "vote", vote: this.voteState });
      }
      case "boss":
        // (The boss's first move, when it moves first, is move 1 too; its intro isn't.)
        if (!m.intro && m.boss.lastMove) this.begun = true;
        const boss = this.setBoss(m.boss);
        this.standingsList = m.standings;
        this.currentBoard = m.boss.board;
        this.lights = null;
        // (Dash's Scramble Rush: its beats on this device's clock, your placements kept through the server's verdict.)
        this.rush = m.rush ? { key: m.rush.key, at: this.local(m.rush.at), ...(this.rush?.key === m.rush.key ? { places: this.rush.places, moved: this.rush.moved } : { places: {}, moved: {} }) } : null;
        // (Chandy's Dodge: its beats on this device's clock; your vote kept for the round it was made in.)
        this.dodge = m.dodge ? { key: m.dodge.key, at: this.local(m.dodge.at), round: m.dodge.round, votes: { ...m.dodge.votes }, ...(this.dodge?.key === m.dodge.key && this.dodge.round === m.dodge.round && this.dodge.mine ? { mine: this.dodge.mine } : {}) } : null;
        // (Boingo's tower: its rows on this device's clock, your taps kept through the verdict.)
        this.stackHeard(m.stack);
        // (`fall`: beaten, the Hidden Boss collapses on the board until the results come, or (`toPhase2`) his phase change: his words are
        // cleared as he falls, so his mumbling carries on into it, as solo's.)
        if (m.fall && m.toPhase2) {
          bossVoice.reset();
          this.phase2Boards = m.phase2Boards ?? [];
        }
        return this.setPhase({ kind: "boss", boss, until: m.until ? this.local(m.until) : 0, thinking: m.thinking, intro: m.intro, ...(m.fall ? { fall: true } : {}), ...(m.timeUp ? { timeUp: true } : {}), ...(m.fall && m.toPhase2 ? { toPhase2: true } : {}), ...(this.rush ? { rush: { ...this.rush, places: { ...this.rush.places }, moved: { ...this.rush.moved } } } : {}), ...(this.dodge ? { dodge: { ...this.dodge, votes: { ...this.dodge.votes } } } : {}), ...(this.stack ? { stack: { ...this.stack, taps: [...this.stack.taps] } } : {}) });
      case "dodgeVotes":
        // Dodge: the round's counts moved (anyone's vote).
        if (!this.dodge || this.dodge.key !== m.key || this.dodge.round !== m.round || this.phase.kind !== "boss" || !this.boss) return;
        this.dodge = { ...this.dodge, votes: { ...m.votes } };
        return this.setPhase({ ...this.phase, dodge: { ...this.dodge, votes: { ...this.dodge.votes } } });
      case "darkTry": {
        if (m.key !== this.key || this.phase.kind !== "play") return;
        if (m.ok) {
          // Legal: it's your pick.
          this.darkNote = null;
          this.myPick = m.move;
          this.lookAways.stop();
          if (this.myId) this.progress.mark(this.myId);
          return this.setPhase({ kind: "scoring", board: this.phase.board, move: m.move, strike: this.phase.strike, movedAt: Date.now() });
        }
        if (m.refused) {
          this.darkNote = null;
          return this.emit();
        }
        this.darkNote = { move: m.move, at: Date.now(), tries: m.tries ?? 1, out: !!m.out };
        if (m.out) {
          // Out of tries: your turn is over, as a miss.
          if (this.myId) this.progress.mark(this.myId);
          return this.setPhase({ kind: "scoring", board: this.phase.board, move: null, strike: this.phase.strike });
        }
        return this.emit();
      }
      case "lights": {
        this.setBoss(m.boss);
        this.standingsList = m.standings;
        this.currentBoard = m.boss.board;
        const local: LightsView = { ...m.lights, at: this.local(m.lights.at) };
        // (Your taps since, not yet in the server's answer, stay.)
        const kept = this.lights?.key === local.key ? this.lights.taps : local.rounds.map(() => [] as string[]);
        this.lights = { key: local.key, view: local, taps: kept.map((t, i) => [...new Set([...(local.mine[i] ? [...local.mine[i]!.found, ...local.mine[i]!.wrong] : []), ...t])]) };
        return this.showLights();
      }
      case "lightsCrowd":
        // Lights out: the crowd's count moved (someone else's tap).
        if (!this.lights || this.lights.key !== m.key) return;
        this.lights = { ...this.lights, view: { ...this.lights.view, crowd: m.crowd } };
        return this.showLights();
      case "bossRequest": {
        // (A step of his battle that isn't his move: his sheet's own answer, whichever step it is.)
        const step = m.step;
        if (step) return this.work(m, () => this.hostPick(m.key, (engines) => answerStep(step, engines, m.fen)));
        return this.work(m, () => this.hostBoss(m.key, m.fen, m.elo, m.nodes, m.best ? "best" : m.stumble ? "stumble" : m.stagger ? "stagger" : "elo", m.allowed ?? null, m.brain, m.seed !== undefined ? { seed: m.seed, ...(m.pull ? { pull: m.pull } : {}), ...(m.legs ? { legs: m.legs } : {}), ...(m.drag ? { drag: true as const } : {}), ...(m.showdown ? { showdown: m.showdown } : {}) } : null, m.land ?? null, m.race ?? null, m.beam ?? null, m.balloon ?? null, m.hoops ?? null, m.crease ?? null, typeof m.draw === "number" ? m.draw : null, !!m.check, !!m.share, m.lock ?? null, m.storm ?? null, m.held ?? null, m.hats ?? null, m.easy ?? null));
      }
      case "recluseCutscene":
        return this.phase2.onCutscene(m.at, m.until);
      case "phase2":
        // (His phase 2 is the whole battle from here: Maia, phase 1's brain, is freed; a "Win this form" pressed before it is spent.)
        if (this.phase2.p?.key !== m.p2.key) {
          this.freeBrain();
          this.winFormSent = false;
          this.begun = true;
        }
        // (Back in the middle of it, a reload: the battle and the standings come with it.)
        if (m.boss) this.setBoss(m.boss);
        if (m.standings) this.standingsList = m.standings;
        // (Back during his cutscene's hold, a reload (review of #679, M1): his fall's screen, so the scene draws over it from its
        // moment and the beaten theme plays, never "Connecting…" until his phase change. Who takes the boards: the view's.)
        if (this.boss && Date.now() < this.local(m.p2.at) && !(this.phase.kind === "boss" && this.phase.fall && this.phase.toPhase2)) {
          this.phase2Boards = m.p2.boards.map((b) => b.player);
          this.phase = { kind: "boss", boss: this.boss, until: this.local(m.p2.cutAt), fall: true, toPhase2: true };
        }
        return this.phase2.onMessage(m.p2, !!m.refused);
      case "phase2Ask":
        return this.work(m, () => this.hostPhase2(m.id, m.fen, m.elo, m.nodes, m.moveMs));
      case "bossBrain":
        // The battle is on the Maia brain and this device plays the boss (Maia loads during the intro), or (`check`) it was drawn
        // to check his moves (BOSS_CHECK): a computer or a fast tablet loads it, a phone only if its files are saved here already.
        return void this.useBrain(m.brain, !!m.check);
      case "chat":
        return this.chat.onLine(m.line);
      case "chatLog":
        return this.chat.onLog(m.lines, m.packs);
      case "chatNo":
        return this.chat.onRefused(m.say, m.reason, m.retryAt, m.block, m.message);
      case "results":
        this.freeBrain();
        this.scout?.reset();
        if (this.myId) {
          this.placement = m.placements[this.myId] ?? this.placement;
          this.lossesByStage = m.lossesByStage[this.myId] ?? [];
        }
        if (m.standings) this.standingsList = m.standings;
        if (m.ranked !== undefined) this.ranked = m.ranked;
        this.unvouched = !!m.unvouched;
        this.unscored = !!m.unscored;
        this.unaudited = !!m.unaudited;
        this.partied = !!m.partied;
        // (A page loaded after the end: nothing else tells it who the boss was, so it couldn't say who won, or how. Dec 31.)
        if (m.boss && !this.boss) this.setBoss(m.boss);
        return this.showResults(m);
    }
  }

  private playStartedAt = 0;

  private showResults(m: Extract<ServerMessage, { t: "results" }>) {
    const placement = (this.myId && m.placements[this.myId]) || this.placement || this.totalPlayers;
    // (His phase 2: the board you played, as it ended, for the result's review. None if you watched, or left it.)
    const simulBoard = m.simul ? this.phase2.view()?.boards.find((b) => b.you) : undefined;
    this.setPhase({
      kind: "results",
      placement,
      winner: m.winner,
      youWon: placement === 1,
      gameWinner: m.gameWinner,
      // (The 50 v 50 rework: the podium's titles; the standings' rows carry each player's out at move and points a move.)
      ...(m.podium ? { podium: m.podium } : {}),
      ...(m.bossResult ? { bossResult: m.bossResult } : {}),
      // (Kept as it was at the end: a friend who goes home from the end page doesn't change yours.)
      ...(this.players.length === 1 ? { lastOne: true as const } : {}),
      // (The Hidden Boss's bullet clock ran out: he won on time.)
      ...(m.timeout ? { timeout: true } : {}),
      ...(m.carrots ? { carrots: true } : {}),
      // (His phase 2: how many of its boards were won; or no result, his move never came.)
      ...(m.simul ? { simul: m.simul } : {}),
      ...(m.noResult ? { noResult: m.noResult } : {}),
      ...(simulBoard ? { simulBoard } : {}),
    });
  }

  /** The key of the last judged round among `moves`. */
  private judgedKey: string | null = null;
  private onReveal(m: Extract<ServerMessage, { t: "reveal" }>) {
    this.begun = true;
    this.stage = m.stage;
    this.roundsPlayed = m.roundsPlayed;
    this.standingsList = m.standings;
    this.cutoff = m.cutoff;
    if (m.boss) this.setBoss(m.boss);
    if (!m.fenBefore) return this.emit();
    // (Back in the match during a reveal, or after rounds this page slept through: the board it was played on, from the one after it.)
    if (this.currentBoard?.fen !== m.fenBefore && m.board) this.currentBoard = boardBefore(m.board, m.fenBefore);
    if (!this.currentBoard) return this.emit();
    const mine: GroupReveal = {
      fenBefore: m.fenBefore,
      bestMove: m.bestMove!,
      playerIds: m.picks.map((p) => p.playerId),
      result: { players: m.picks, playedMove: m.playedMove!, drawRule: m.drawRule ?? "random", ...(m.brilliant ? { brilliant: m.brilliant } : {}) },
      ...(m.king !== undefined ? { king: m.king, kingCalls: m.kingCalls } : {}),
      ...(m.lastStand ? { lastStand: m.lastStand } : {}),
    };
    const record = moveRecordFrom(m.stage, m.roundsPlayed - 1, m.decided === undefined ? mine : { ...mine, decided: m.decided }, (id) => id === this.myId);
    // (A reveal sent again to someone back in it is already among their moves.)
    if (record && m.key !== this.judgedKey) this.moves.push(record);
    this.judgedKey = m.key;
    if (m.flow) {
      // (A battle that flows as solo's alone, the Abominable Snowman's one seat on his one clock: your move is already on your board, so
      // no reveal screen; the God King's word on it, as solo's alone says it, and his reply comes next.)
      const played = mine.result.playedMove;
      sayMove(mine.fenBefore, played, mine.result.players.find((p) => p.move === played)?.loss ?? null);
      this.emit();
      return void this.crossCheck(m);
    }
    this.progress.rest();
    this.setPhase({ kind: "reveal", until: this.local(m.until), board: this.toView(this.currentBoard), mine });
    void this.crossCheck(m);
  }

  /** Re-scores this player's group and tells the server if it disagrees with the host. */
  private async crossCheck(m: Extract<ServerMessage, { t: "reveal" }>) {
    // (Scored by two judges, checked against each other: nothing to cross-check.)
    if (this.isHost || !m.fenBefore || m.judged) return;
    try {
      const [engine] = await this.engines();
      const moves = [...new Set(m.picks.flatMap((p) => (p.move ? [p.move] : [])))];
      // Same searches as the host (hostScore): the top moves, then one search over the picks outside them.
      const top = await this.top.get(engine!, m.fenBefore);
      const mine: Record<string, number> = Object.fromEntries(top.map((x) => [x.move, x.expected]));
      const missing = moves.filter((mv) => mine[mv] === undefined);
      if (missing.length) for (const s of await engine!.scoreMoves(m.fenBefore, missing)) mine[s.move] = s.expected;
      const bad = moves.filter((mv) => m.expectedAfter[mv] !== undefined && Math.abs((mine[mv] ?? -1) - m.expectedAfter[mv]!) > 0.002);
      const detail = bad.map((mv) => `${mv} host ${m.expectedAfter[mv]!.toFixed(3)} mine ${(mine[mv] ?? -1).toFixed(3)}`).join(", ");
      this.send({ t: "crossCheck", key: m.key, boardId: this.currentBoard?.id ?? -1, ok: bad.length === 0, detail: detail ? `${detail} @ ${m.fenBefore}` : "" });
    } catch {
      // No engine on this device; skip the check.
    }
  }

  // ---------------- Host work ----------------

  /**
   * Boss battle, host only: play the boss's move with this device's engine at the boss's strength, or on the Maia
   * brain (`brain`, the lobby's plan for the battle) with Maia, never waiting for it (Stockfish's move meanwhile).
   * "best" (Wrangler's reply to the showdown's duel): the engine's best at full strength, sent without a brain.
   * `land`: Alfil's Slam's pieces land as the crowd's turn after this move begins, so it's judged with them down too
   * (the landing guard; the move still comes from `fen`). `beam` (Moo's Moonbeam lands after this move): the crowd's top
   * that-many moves after it go with the move (beamLines). `hoops` (the circus tiger's hoops are due after this move): his
   * move, then the cast on the position after it (hoopsAnswer: its blocks go with the move as `hoops`). `balloon` (his
   * balloon is due at the end of this turn): where it lands after the move and the cast goes with it (landFrom, outside
   * the hoops), the same whether it will pop or not. `crease` (Folio's Crease is wanted with this move): its line on the
   * position after the move goes with it (creaseAnswer). `storm` (a turn of the Stranger's storm comes after this move): its pick on the
   * position after the move goes with it (stormAnswer). `check` (BOSS_CHECK): this device checks the host's move, so a phone
   * doesn't download Maia for it. `share`: the bridge band's share, drawn by the lobby (Stockfish's move, no brain). `easy`: the easy
   * stand-in's rating, if Maia doesn't play it (BOSS_STAND_IN).
   */
  private async hostBoss(key: string, fen: string, elo: number, nodes: number, kind: BossMoveKind, allowed: string[] | null = null, brain?: NetBossBrain, asks: BossAsks | null = null, land: SlamPiece[] | null = null, race: CarrotRace | null = null, beam: number | null = null, balloon: BalloonAsk | null = null, hoops: HoopsAsk | null = null, crease: CreaseAsk | null = null, draw: number | null = null, check = false, share = false, lock: string[] | null = null, storm: StormAsk | null = null, held: string[] | null = null, hats: SantaHats | null = null, easy: number | null = null) {
    try {
      const engines = await this.engines();
      const [engine] = engines;
      if (brain) this.useBrain(brain, check, true);
      // (The server's seed for this move (BOSS_CHECK): the random source and Maia's draw, so the second device asked plays the
      // same move. This request may come to this device as that second device: it plays it the same way.)
      const rng = draw ? mulberry32(draw) : Math.random;
      // (Which brain played it, from its last note: sent with it, so two devices' different moves are settled fairly.)
      let by: "maia" | "stockfish" = "stockfish";
      const maia = brain && this.maia ? { brain: brain.brain, rating: brain.rating, ...(brain.stockfishShare ? { stockfishShare: brain.stockfishShare } : {}), ...(brain.draw ? { draw: brain.draw } : {}), ...(draw ? { seed: draw } : {}), engine: this.maia, onNote: (n: BrainNote) => ((this.brainNote = n), (by = n.by)) } : undefined;
      // (The admins' debug line: the battle is on Maia, but this move is the engine's.)
      if ((kind === "best" || share) && this.bossPlan) this.brainNote = { brain: this.bossPlan.brain, rating: this.bossPlan.rating, ...(this.bossPlan.stockfishShare ? { share: this.bossPlan.stockfishShare } : {}), by: "stockfish", why: share ? "share" : "power" };
      const ahead = land?.length ? slamAhead(land) : null;
      // (Chub & Chirp's Carrot Patch: his race brain on this device's engine, with the race the server sent.)
      const look = race ? { race, looks: BOSS_POWERS.carrotLooks, nodes: BOSS_POWERS.carrotNodes } : null;
      // (Chandy's locks: his ordinary move steered toward them, as the server asked.)
      // (The held pieces' rule: his move's swing check on the held pawns he may take, as the server asked.)
      // (Santa's hats: his ordinary move steered by his two pawns, as the server asked.)
      const ordinary = () => bossMoveFrom(engine!, fen, elo, nodes, kind, rng, this.settings.kingStrikeLoss, bossGuardFrom(this.settings, easy), allowed, maia, ahead, look, !!draw, lock, held, hats);
      if (asks) {
        // Wrangler's turn: his long pull (his first move) or his move, then his drag or his showdown's line-up after it,
        // on this device's engines (the scout's line-ups first). The server checks them against his rules.
        const answer = await pigTurn(engines, fen, asks, ordinary, this.scout);
        this.send({ t: "bossMove", key, move: answer.move, ...(answer.drag !== undefined ? { drag: answer.drag } : {}), ...(answer.showdown !== undefined ? { showdown: answer.showdown } : {}), ...(brain ? { by } : {}) });
        return this.emit();
      }
      // His own move (a pie stops it too). The server sends the one move to everyone.
      const move = await ordinary();
      const lines = beam ? await beamLines(engine!, fen, move, beam) : null;
      const end = balloon || hoops ? await (async () => hoopsAnswer(engines, applyMove(fen, move), hoops, balloon))().catch(() => null) : null;
      const line = crease ? await (async () => creaseAnswer(engines, applyMove(fen, move), crease))().catch(() => "") : "";
      // (The Stranger's storm: its next turn's pick on the position after his move, on this device's engines.)
      const gust = storm ? await (async () => stormAnswer(engines, applyMove(fen, move), storm))().catch(() => "") : "";
      this.send({ t: "bossMove", key, move, ...(lines ? { beam: lines } : {}), ...(end?.land ? { balloon: end.land.square } : {}), ...(end?.answer ? { hoops: end.answer } : {}), ...(line ? { crease: line } : {}), ...(gust ? { storm: gust } : {}), ...(brain ? { by } : {}) });
      this.emit();
    } catch {
      // No engine here: the server asks someone else, or plays a random move.
    }
  }

  /** Wrangler's showdown scout, on the host's device: line-ups searched while the crowd thinks (its own engine). */
  private scout: ShowdownScout | null = null;

  /**
   * As a crowd turn begins: if this device is the host and Wrangler's showdown may follow before long (the rules'
   * `scout`: from his move showdownFrom while he has one left; or the test trigger), its scout searches line-ups of
   * three pairs and two on this position until his turn; else it stops.
   */
  private scoutShowdown(boss: NetBoss) {
    const p = boss.powers;
    const soon = !!p && (!!p.scout || !!p.ultNext);
    if (!this.isHost || boss.id !== "pig" || !p || boss.result || p.ultAt !== null || !soon) return void this.scout?.stop();
    this.scout ??= new ShowdownScout(() => ownEngine());
    this.scout.scout(boss.board.fen, [3, 2]);
  }

  // ---------------- The boss's brain (host only) ----------------

  /** Maia's worker, on the device that plays the boss with it; closed when the match ends. */
  private maia: HumanUciEngine | null = null;
  /** The battle's brain, as the lobby sent it. */
  private bossPlan: NetBossBrain | null = null;
  /** What the brain did with the boss's last move here (the admins' debug line). */
  private brainNote: BrainNote | null = null;

  /**
   * The lobby's plan for the battle (on the Maia brain): start loading Maia, once, if this device may run it at all
   * (an admin, or everyone once forPlayers is on). A device that may not plays Stockfish's move, as before. `check` (drawn to
   * check the boss's moves, BOSS_CHECK): a phone loads it only if its files are saved here already (no download for this), but
   * a tablet whose speed check reached BOSS_CHECK.tabletNps loads it as a computer does. `request`:
   * a boss request's brain, which has no share: the bossBrain message's plan stays (the admins' line keeps its share; N5).
   */
  private useBrain(plan: NetBossBrain, check = false, request = false) {
    if (!maiaAllowed()) return;
    if (request) this.bossPlan ??= plan;
    else this.bossPlan = plan;
    if (this.maia) return;
    // (A tablet whose speed check reached the bar checks like a computer: BOSS_CHECK.tabletNps.)
    if (check && deviceKind() === "phone") return void Promise.all([maiaSaved(), this.fastTablet()]).then(([saved, fast]) => (saved || fast) && !this.maia && this.loadMaia());
    this.loadMaia();
  }

  /** This device is a tablet whose speed check reached BOSS_CHECK.tabletNps (fastTablet): it checks his Maia moves like a computer. */
  private fastTablet(): Promise<boolean> {
    if (!thisTablet()) return Promise.resolve(false);
    return engineSpeed()
      .then((nps) => fastTablet(true, nps))
      .catch(() => false);
  }

  /**
   * Starts Maia; once it's loaded the lobby is told (`maiaReady`: this device may check the boss's Maia moves, and as the host play
   * them), and again if it fails (`off`: the boss's moves are then the seeded Stockfish ones, N1).
   */
  private loadMaia() {
    const maia = (this.maia = startMaia(BOSS_BRAIN.loadTimeoutMs));
    void maia?.loaded().then((ok) => ok && this.maia === maia && this.send({ t: "maiaReady" }));
    if (maia) maia.onFail = () => void (this.maia === maia && this.send({ t: "maiaReady", off: true }));
  }

  /**
   * The host plays a move of the Hidden Boss's phase 2 the engine server couldn't (his, or a bot's): its engine at the strength asked.
   * No answer (an engine error): none sent, and the server plays its own quick move.
   */
  private async hostPhase2(id: string, fen: string, elo: number, nodes: number, moveMs: number) {
    try {
      const engines = await this.engines();
      const move = await engines[0]!.playAtElo(fen, elo, nodes, moveMs);
      this.send({ t: "phase2Answer", id, move });
    } catch (e) {
      crumb(`phase 2 move failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** Frees Maia (its model holds a few hundred MB). */
  private freeBrain() {
    this.maia?.close();
    this.maia = null;
  }

  /** Maia's files fetched ahead (a raid's lobby, the Crowd's vote for a boss battle): admins' devices, or the host's once it's on for players. */
  private maiaAhead() {
    if (adminTools() || (BOSS_BRAIN.forPlayers && this.isHost)) prefetchMaia();
  }

  /** Testing, admins: what the boss's brain did with its last move, on the device that plays the boss. */
  get brainLine(): string | null {
    if (!adminTools() || !this.bossPlan || !this.boss) return null;
    // (Maia failed to load: why, for the admin reading it.)
    if (this.brainNote) return `${brainWords(this.brainNote)}${this.maia?.status === "failed" ? ` · ${this.maia.error ?? "no reason"}` : ""}`;
    const p = this.bossPlan;
    const share = p.stockfishShare ? ` · ${Math.round(p.stockfishShare * 100)}% Stockfish` : "";
    return `Maia ${p.rating} · ${GUARD_WORDS[p.brain]}${share} · ${this.maia?.status === "ready" ? "ready" : this.maia?.status === "failed" ? `failed: Stockfish (${this.maia.error ?? "no reason"})` : "loading"}`;
  }

  /**
   * A step of the boss's battle that isn't his move (the request's `step`), host only: his sheet's answer on this device's engines (a
   * position, a move, PASS_WAIT), or "" (none: the step's fallback with no engine).
   */
  private async hostPick(key: string, pick: (engines: UciEngine[]) => Promise<string | null>) {
    try {
      const engines = await this.engines();
      this.send({ t: "bossMove", key, move: (await pick(engines)) ?? "" });
    } catch {
      // No engine here: the server asks someone else, or decides without one.
    }
  }

  private prefetch(fens: string[]) {
    void this.engines()
      .then((engines) => this.top.prefetch(engines, fens))
      .catch(() => undefined);
  }

  /** Many judges: this device's speed check, then the lobby is told (nodes per second). */
  private async reportSpeed() {
    try {
      await this.engines();
      const nps = await engineSpeed();
      // (Maia's files saved here already: a phone may be drawn to check the boss's Maia moves, BOSS_CHECK. A tablet: fast enough, it
      // checks and hosts like a computer, BOSS_CHECK.tabletNps.)
      this.send({ t: "speed", nps, build: duelJudgeVersion(), ...(maiaAllowed() && (await maiaSaved()) ? { maiaSaved: true as const } : {}), ...(thisTablet() ? { tablet: true as const } : {}) });
    } catch {
      // No engine here: this device doesn't judge.
    }
  }

  /**
   * Many judges: score the lobby's jobs (each board's position and picks, no names) and send each answer back. The
   * quick part of every job first; then any job's re-check of its close calls (this device is one of two re-checking
   * them: the engine server couldn't, or deep checks are on), sent on its own. A knocked-out player's page judges too, as long as it's open.
   */
  private async judge(key: string, jobs: JudgeJob[]) {
    const engines = await this.engines().catch(() => [] as UciEngine[]);
    const quick = new Map<string, JudgeReport>();
    // (Its answers go out one by one, the rest still under way: any of them may be lost with the link, so asked again, it's done again: `work`.)
    const say = (msg: ClientMessage) => {
      this.send(msg);
      this.working.clear();
    };
    const each = async (list: JudgeJob[], work: (engine: UciEngine, job: JudgeJob) => Promise<void>) => {
      let next = 0;
      await Promise.all(
        engines.map(async (engine) => {
          // (An engine given up, uci.ts `gone`, takes no more: it would refuse the rest at once.)
          while (next < list.length && !engine.gone) {
            const job = list[next++]!;
            // (No answer: the lobby gives the job to someone else, or has the engine server do it.)
            await work(engine, job).catch(() => undefined);
          }
        }),
      );
    };
    // (A job that asks only for a re-check, `again`: no quick part, just its search below.)
    await each(jobs.filter((j) => !j.again), async (engine, job) => {
      // The top moves were searched while players thought (the prefetch), so usually only the picks are left.
      // (Sawyer's Saw Swap's boards too: prefetched alike.)
      const report = await runQuickJob(engine, job, this.top.get(engine, job.fen), (f) => this.top.get(engine, f));
      quick.set(job.id, report);
      say({ t: "judged", key, id: job.id, report });
    });
    await each(
      jobs.filter((j) => j.again || (j.recheck && quick.has(j.id))),
      async (engine, job) => {
        const deep = await deepCheck(engine, job, quick.get(job.id));
        if (deep) say({ t: "judgedDeep", key, id: job.id, deep });
      },
    );
  }

  /** Crowd, host only: decide the bots' picks now (from the round's search) so everyone can watch them come in. */
  private async planBots(plan: NonNullable<Extract<ServerMessage, { t: "prefetch" }>["plan"]>) {
    try {
      const engines = await this.engines();
      if (plan.seed !== undefined && plan.rules) {
        // Many judges: the bots pick from the lobby's seed, exactly as the scoring job will (it checks this plan).
        const top = await this.top.get(engines[0]!, plan.fen);
        const bots = plan.bots.map((b) => ({ skill: b.skill, powerUps: b.powerUps ?? 0 }));
        const job = { fen: plan.fen, picks: [], bots, seed: plan.seed, rules: plan.rules, ...(plan.barred ? { barred: plan.barred } : {}), ...(plan.allowed ? { allowed: plan.allowed } : {}), ...(plan.burn ? { burn: plan.burn } : {}), ...(plan.race ? { race: plan.race } : {}), ...(plan.swap ? { swap: plan.swap } : {}), ...(plan.train ? { train: plan.train } : {}), ...(plan.comb ? { comb: plan.comb } : {}) } as unknown as JudgeJob;
        // (A boss power left none of the top moves open: the bots pick from a search over the allowed ones, as the job will.
        // The Carrot Patch's pulls: scored first, the bots' to pick too, as the job's. Sawyer's Saw Swap: its moves scored after it.)
        const open = await allowedSearch(engines[0]!, job, top);
        const offers = open ? [] : jobOffers(job).filter((mv) => !top.some((t) => t.move === mv));
        const swap = await swapScores((f) => this.top.get(engines[0]!, f), plan.swap);
        const chosen = judgeBotPicks(job, top, open ?? (offers.length ? await engines[0]!.scoreMoves(plan.fen, offers) : []), swap);
        const picks = Object.fromEntries(plan.bots.map((b, i) => [b.id, chosen.picks[i]!]));
        if (this.key === plan.key) this.send({ t: "botPlan", key: plan.key, picks, powerUps: chosen.powerUps.map((i) => plan.bots[i]!.id) });
        return;
      }
      // (Boss battle: only the moves allowed this turn; the move the God King took back is off the table.)
      const all = await this.top.get(engines[0]!, plan.fen);
      const limits = { ...(plan.barred ? { barred: plan.barred } : {}), ...(plan.allowed ? { allowed: plan.allowed } : {}) };
      // (Grex's fire: the bots count a piece left on a tile ablaze as gone. The Carrot Patch: the race counted.)
      const base = judgeCandidates(limits, all, (await allowedSearch(engines[0]!, { ...limits, fen: plan.fen }, all)) ?? []);
      const offers = jobOffers({ fen: plan.fen, race: plan.race, train: plan.train, comb: plan.comb, ...limits }).filter((mv) => !base.some((t) => t.move === mv));
      const swap = await swapScores((f) => this.top.get(engines[0]!, f), plan.swap);
      const top = jobRanked({ fen: plan.fen, burn: plan.burn, race: plan.race, train: plan.train, comb: plan.comb }, [...base, ...(offers.length ? await engines[0]!.scoreMoves(plan.fen, offers) : [])], swap);
      const best = top[0]?.expected ?? 0.5;
      const candidates = top.map((mv) => ({ move: mv.move, loss: Math.max(0, (best - mv.expected) * 100) }));
      const legal = plan.allowed ?? legalMoves(plan.fen).filter((mv) => mv !== plan.barred);
      const picks: Record<string, string> = {};
      const powerUps: string[] = [];
      // (Crowd 50 v 50: the team's lean this turn, one for all its bots.)
      const lean = botLeanFor(Math.random, candidates, this.settings);
      for (const b of plan.bots) {
        const choice = botChoose(Math.random, candidates, { skill: b.skill, powerUps: b.powerUps ?? 0 }, legal, this.settings, lean);
        picks[b.id] = choice.move;
        if (choice.usedPowerUp) powerUps.push(b.id);
      }
      if (this.key === plan.key) this.send({ t: "botPlan", key: plan.key, picks, powerUps });
    } catch {
      // No engine: the bots pick at scoring time instead.
    }
  }

  private async hostScore(key: string, jobs: ScoreJob[], serverRecheck = false) {
    const engines = await this.engines();
    const t = performance.now();
    const out: BoardScore[] = new Array(jobs.length);
    let next = 0;
    await Promise.all(
      engines.map(async (engine) => {
        while (next < jobs.length && !engine.gone) {
          const i = next++;
          const job = jobs[i]!;
          // Boss battle: the judge plays by the crowd's rules: only the moves allowed this turn (a power's limits; the
          // move the God King took back), so the best is the best of those (one search over them if the top has none).
          const all = await this.top.get(engine, job.fen);
          const limits = { ...(job.barred ? { barred: job.barred } : {}), ...(job.allowed ? { allowed: job.allowed } : {}) };
          const humanMoves = Object.values(job.humanPicks).filter((mv): mv is string => !!mv);
          const open = (await allowedSearch(engine, { ...limits, fen: job.fen, picks: humanMoves }, all)) ?? [];
          const top = judgeCandidates(limits, all, open);
          const best = top[0]!.expected;
          // (The Carrot Patch's pulls: scored first, the bots' to pick too.)
          const offers = jobOffers({ fen: job.fen, race: job.race, train: job.train, comb: job.comb, ...limits }).filter((mv) => !top.some((t) => t.move === mv));
          const offered = offers.length ? await engine.scoreMoves(job.fen, offers) : [];
          // (Sawyer's Saw Swap: each board after it searched (prefetched), the moves that set it off scored there.)
          const swap = await swapScores((f) => this.top.get(engine, f), job.swap);
          // (Grex's fire: the bots count a piece left on a tile ablaze as gone; the Carrot Patch: the race counted; the Saw Swap's moves
          // after it. The scores stay the engine's: the lobby's runner applies them all, once.)
          const ranked = jobRanked(job, [...top, ...offered], swap);
          const candidates = ranked.map((mv) => ({ move: mv.move, loss: Math.max(0, (ranked[0]!.expected - mv.expected) * 100) }));
          const legal = job.allowed ?? legalMoves(job.fen).filter((mv) => mv !== job.barred);
          const botPicks: Record<string, string> = {};
          const botThinkMs: Record<string, number> = {};
          const botPowerUps: string[] = [];
          const lean = botLeanFor(Math.random, candidates, this.settings);
          for (const b of job.bots) {
            // Crowd: picks decided at the start of the round (and already shown live) stand.
            const planned = job.botPlan?.[b.id];
            if (planned) {
              botPicks[b.id] = planned;
              if (job.botPlanPowerUps?.includes(b.id)) botPowerUps.push(b.id);
              botThinkMs[b.id] = thinkMs(Math.random, this.settings);
              continue;
            }
            const choice = botChoose(Math.random, candidates, { skill: b.skill, powerUps: b.powerUps ?? 0 }, legal, this.settings, lean);
            botPicks[b.id] = choice.move;
            if (choice.usedPowerUp) botPowerUps.push(b.id);
            botThinkMs[b.id] = thinkMs(Math.random, this.settings);
          }
          const expectedAfter: Record<string, number> = Object.fromEntries(top.map((mv) => [mv.move, mv.expected]));
          for (const mv of open) expectedAfter[mv.move] = mv.expected;
          for (const mv of offered) expectedAfter[mv.move] = mv.expected;
          // (Grex's fire: every move that saves a piece from a tile ablaze is scored too; the Carrot Patch: every move
          // that pulls a carrot.)
          const escapes = jobEscapes({ fen: job.fen, burn: job.burn, race: job.race, train: job.train, comb: job.comb, allowed: job.allowed, barred: job.barred });
          const missing = [...new Set([...Object.values(job.humanPicks), ...Object.values(botPicks), ...escapes])].filter(
            (mv): mv is string => !!mv && expectedAfter[mv] === undefined,
          );
          const extra = [...open, ...offered, ...(missing.length ? await engine.scoreMoves(job.fen, missing) : [])];
          for (const s of extra) expectedAfter[s.move] = s.expected;
          // Each move's best reply and mate score from the same searches (what a blunder loses, for the Last Stand).
          const { replies, mates } = repliesFrom([top, extra]);
          const people = Object.values(job.humanPicks).some((m) => !!m);
          const checked = serverRecheck || !people
            ? { bestMove: top[0]!.move, bestExpected: best, expectedAfter }
            : await recheckCloseCalls(engine, job.fen, { bestMove: top[0]!.move, bestExpected: best, expectedAfter }, [...Object.values(job.humanPicks), ...Object.values(botPicks)], this.settings, job.priority, swapMap(swap));
          const swapped = swapMap(swap);
          out[i] = { boardId: job.boardId, bestMove: checked.bestMove, bestExpected: checked.bestExpected, expectedAfter: checked.expectedAfter, botPicks, botThinkMs, botPowerUps, replies, mates, ...(swapped ? { swapped } : {}) };
        }
      }),
    );
    if (next < jobs.length) throw new EngineGone("no engine left to score with");
    this.scoringMs.push(performance.now() - t);
    this.send({ t: "scores", key, boards: out });
  }

  // ---------------- Player actions ----------------

  startMatch() {
    this.send({ t: "start" });
  }

  /** Testing (admins: the server checks too): the boss's ultimate as the next crowd turn begins. */
  triggerUltimate() {
    if (!BOSS_POWERS.ultimateTestButton || !adminTools() || !this.boss) return;
    this.send({ t: "ultimate" });
  }

  /** Hollow's dark: how your last attempt into the dark went this turn. */
  darkNote: DarkNote | null = null;
  darkTry(move: string) {
    if (this.phase.kind !== "play" || !this.key || this.darkNote?.pending) return;
    if (Date.now() < this.phase.startsAt - 300) return; // Before the clock starts.
    if (this.phase.strike?.until && Date.now() < this.phase.strike.until) return; // While the King strikes.
    // (Sent unchecked: the server says whether it was legal. Until then the board waits.)
    this.darkNote = { move, at: Date.now(), pending: true, tries: this.darkNote?.tries ?? 0, out: false };
    const away = this.lookAways.peek();
    this.send({ t: "darkTry", key: this.key, move, ...(away ? { away } : {}) });
    this.emit();
  }

  /** Hollow's Lights out: the server's test as last heard, and your taps round by round (judged here at once too). */
  private lights: { key: string; view: LightsView; taps: string[][] } | null = null;
  private showLights() {
    const l = this.lights;
    if (!l || !this.boss) return;
    // Your taps judged here at once (the server's answer, a moment later, says the same).
    const fen = this.boss.board.fen;
    const side = this.boss.crowdSide === "w" ? "b" : "w";
    const mine = l.view.rounds.map((r, i) => {
      const j = judgeTaps(r, fen, side, l.taps[i] ?? []);
      return { found: j.found, wrong: j.wrong, used: j.used };
    });
    this.setPhase({ kind: "boss", boss: this.boss, until: 0, lights: { ...l.view, mine } });
  }
  lightsTap(square: string) {
    const l = this.lights;
    if (!l || this.phase.kind !== "boss" || !this.phase.lights || !this.boss) return;
    // The round on (the first not over), while it's open for you: your own deadline (a second more for each tap) and
    // a try left (one per piece). The server checks the same.
    const t = Date.now() - l.view.at;
    const tl = lightsOutTimeline(l.view.rounds, this.settings.lateGraceMs);
    const i = tl.rounds.findIndex((r) => !r.over);
    const r = tl.rounds[i];
    const taps = l.taps[i];
    if (!r || !taps || taps.includes(square) || taps.length >= l.view.rounds[i]!.pieces.length) return;
    if (t < r.at - 300 || t > lightsDeadline(r, taps.length) + this.settings.lateGraceMs) return;
    taps.push(square);
    this.send({ t: "lightsTap", key: l.key, round: i, square });
    this.showLights();
  }

  /** Dash's Scramble Rush: the server's as last heard, and your placements (sent whole as each is made; the server judges them). */
  private rush: RushView | null = null;
  rushPlace(from: string, to: string) {
    const r = this.rush;
    const rush = this.boss?.powers?.dash?.rush;
    if (!r || !rush || rush.correct !== undefined || this.phase.kind !== "boss" || !this.phase.rush || !this.boss) return;
    // (Your ten seconds, as the server counts them: it checks the same.)
    const t = Date.now() - r.at;
    const tl = rushTimeline();
    if (t < tl.placeAt - 300 || t > tl.placeUntil || rushMovesLeft(r.moved, from) <= 0) return;
    const places = { ...r.places, [from]: to };
    if (rushSquares(this.boss.board.fen, rush, places).get(from) !== to) return;
    // (Each piece at most movesPerPiece times: the server keeps the same, rushKeep.)
    const kept = rushKeep(rush, r.places, r.moved, places);
    r.places = kept.places;
    r.moved = kept.moved;
    this.send({ t: "rushPlace", key: r.key, places: kept.places });
    this.setPhase({ kind: "boss", boss: this.boss, until: 0, rush: { ...r, places: { ...kept.places }, moved: { ...kept.moved } } });
  }

  /** Boingo's tower: the server's as last heard (on this device's clock), your taps, and the run's end timer (its last row's time out). */
  private stack: StackView | null = null;
  private stackTimer: ReturnType<typeof setTimeout> | null = null;
  /**
   * The tower as the server says it: a new one is played here when it's heard during its intro (a device that hears of it later, after a
   * reload or a late join, watches: a run begun again would be a second try); one already on keeps your taps, and takes its verdict's time.
   * A device that watches says so at once (a run with no taps, which the verdict leaves out), so the tower doesn't wait for it; a run sent
   * and heard of again before its verdict (a reconnect: a send while the socket was closed was lost) is sent again, the server taking one
   * run a person (the review of #1413, M1).
   */
  private stackHeard(st: { key: string; at: number; doneAt?: number } | undefined) {
    if (!st) {
      this.stackStop();
      this.stack = null;
      return;
    }
    const at = this.local(st.at);
    const same = this.stack?.key === st.key ? this.stack : null;
    const doneAt = st.doneAt !== undefined ? { doneAt: this.local(st.doneAt) } : {};
    this.stack = same ? { ...same, ...doneAt } : { key: st.key, at, taps: [], play: Date.now() - at < BOSS_POWERS.boingoStack.introMs, ...doneAt };
    if (this.stack.doneAt !== undefined) this.stackStop();
    else if (!same && this.stack.play) this.stackArm();
    else if (!this.stack.play || this.stackSent === st.key) this.stackPost(this.stack);
  }
  private stackStop() {
    if (this.stackTimer) clearTimeout(this.stackTimer);
    this.stackTimer = null;
  }
  /** The run's end by its row's time out (a tap that ends it sends it at once): then it's sent. */
  private stackArm() {
    this.stackStop();
    const s = this.stack;
    if (!s || !s.play || s.doneAt !== undefined || !stackSliding(s.taps)) return;
    this.stackTimer = setTimeout(() => this.stackSend(), Math.max(0, s.at + stackEndMs(s.taps) - Date.now()));
  }
  /** Your run, once it has ended (a miss, the top, or a row's time out), to the server: once. */
  private stackSent = "";
  private stackSend() {
    const s = this.stack;
    if (!s || !s.play || this.stackSent === s.key || s.doneAt !== undefined) return;
    if (stackSliding(s.taps) && Date.now() < s.at + stackEndMs(s.taps)) return this.stackArm();
    this.stackPost(s);
  }
  /** A run to the server (a watcher's: no taps), marked sent for its tower. */
  private stackPost(s: StackView) {
    this.stackSent = s.key;
    this.send({ t: "stackRun", key: s.key, taps: [...s.taps] });
  }
  /** Boingo's tower: your tap stops the row sliding now (`at`: the tap's own time), while it slides; a run that ends goes to the server. */
  stackTap(at: number = Date.now()) {
    const s = this.stack;
    if (!s || !s.play || s.doneAt !== undefined || this.phase.kind !== "boss" || !this.phase.stack || !this.boss) return;
    const t = stackTapMs(s.taps, at - s.at);
    if (t === null) return;
    s.taps = [...s.taps, t];
    if (stackSliding(s.taps)) this.stackArm();
    else {
      this.stackStop();
      this.stackSend();
    }
    this.setPhase({ ...this.phase, stack: { ...s, taps: [...s.taps] } });
  }

  /** Chandy's Dodge: the server's as last heard, and your vote in the round on (the server counts it; a later tap replaces it). */
  private dodge: DodgeRun | null = null;
  dodgeVote(square: string) {
    const d = this.dodge;
    const full = this.boss?.powers?.chandy?.dodge;
    if (!d || !full || dodgeOver(full) || this.phase.kind !== "boss" || !this.phase.dodge || d.mine === square || !dodgeArena(full.center).includes(square)) return;
    const r = dodgeTimeline().rounds[d.round];
    const t = Date.now() - d.at;
    if (!r || t < r.voteAt - 300 || t > r.voteEnd) return;
    // (Your vote shows at once; the server's counts follow.)
    const votes = { ...d.votes };
    if (d.mine) votes[d.mine] = Math.max(0, (votes[d.mine] ?? 1) - 1);
    votes[square] = (votes[square] ?? 0) + 1;
    this.dodge = { ...d, votes, mine: square };
    this.send({ t: "dodgeVote", key: d.key, round: d.round, square });
    this.setPhase({ ...this.phase, dodge: { ...this.dodge, votes: { ...votes } } });
  }

  submit(move: string | null, premove = false) {
    if (this.phase.kind !== "play" || !this.key || !move) return;
    // Boss battle: only a move allowed this turn (a power's limits; the move the God King took back).
    if (move === this.boss?.barred || (this.boss?.powers?.allowed && !this.boss.powers.allowed.includes(move))) return;
    if (Date.now() < this.phase.startsAt - 300) return; // Before the clock starts.
    if (this.phase.strike?.until && Date.now() < this.phase.strike.until) return; // While the King strikes.
    // (While Dash's fake move is on the board: the board takes no move then.)
    if (this.phase.stall?.beat === "fake" && Date.now() >= this.phase.stall.at && Date.now() < this.phase.stall.until) return;
    // A Boss Battle party: your pick shows as your arrow and can change until the last pick resolves the turn (the server
    // says "locked" then), so the turn stays open here.
    if (this.party) {
      if (move === this.myPick) return;
      const first = this.myPick === null;
      this.myPick = move;
      this.pickHeard = false;
      if (first) this.myPickAt = Date.now();
      this.send({ t: "pick", key: this.key, move, ...(premove ? { premove: true as const } : {}) });
      crumb(`pick ${move}`);
      if (first && this.myId) this.progress.mark(this.myId);
      return this.emit();
    }
    this.myPick = move;
    const away = this.lookAways.stop();
    this.send({ t: "pick", key: this.key, move, ...(away ? { away } : {}), ...(premove ? { premove: true as const } : {}) });
    crumb(`move ${move}`);
    if (this.myId) this.progress.mark(this.myId);
    // (The crowd's turn goes on for the rest: a stall beat under way plays on for you too.)
    this.setPhase({ kind: "scoring", board: this.phase.board, move, strike: this.phase.strike, ...(this.phase.stall ? { stall: this.phase.stall } : {}), movedAt: Date.now() });
  }

  /** A Boss Battle party: kick a member who hasn't picked a minute after the turn's first pick (the server checks). */
  partyKick(playerId: string) {
    if (this.party && this.phase.kind === "play") this.send({ t: "kick", playerId });
  }

  /** Crowd: the picks visible to you so far this round (null while you still have to pick). */
  private tally: LivePick[] | null = null;
  livePicks(): LivePick[] | null {
    return this.tally;
  }

  kingCalled = false;
  callKing(strike = false) {
    if (this.phase.kind !== "play" || !this.key || !this.boss?.kingCharges || this.kingCalled) return;
    // (Not during Dash's stall beats: the server refuses a strike then, and the board takes no move in his fake move's hold.)
    const st = this.phase.stall;
    if (st && Date.now() >= st.at && Date.now() < st.until && (strike || st.beat === "fake")) return;
    if (kingHelpBlocked(this.boss)) {
      // The Hidden Boss (the Crowd's boss final): the God King doesn't come, but the try spends a charge as if he had
      // (Eric, Oct 14), as solo's does: the server spends it; it's gone here at once, and the next boss view says what
      // the server holds. Your move goes on, its clock too; the dock has him mock it.
      this.send({ t: "king", key: this.key, ...(strike ? { strike: true } : {}) });
      this.boss = { ...this.boss, kingCharges: this.boss.kingCharges - 1 };
      return this.emit();
    }
    if (strike) {
      // A strike isn't your turn: you still pick once he's done (the server says when he strikes).
      if (this.phase.strike?.mine) return;
      this.send({ t: "king", key: this.key, strike: true });
      const crowd = this.standingsList.filter((x) => !x.out).length;
      const prev = this.phase.strike;
      return this.setPhase({ ...this.phase, strike: { calls: (prev?.calls ?? 0) + 1, needed: prev?.needed ?? Math.floor(crowd / 2) + 1, mine: true } });
    }
    this.kingCalled = true;
    this.send({ t: "king", key: this.key });
    // Calling him to play is your turn: wait for the others like after a move.
    if (this.myId) this.progress.mark(this.myId);
    this.setPhase({ kind: "scoring", board: this.phase.board, move: null, strike: this.phase.strike });
  }

  /**
   * Rolls your Dice Block (a Battle Tower party floor, Dec 6): sent to the room, which draws the roll, sets the turn aside, lands it and
   * deals the turn again (lobby.ts rollDice). Your pick this turn, if any, goes with the turn set aside.
   */
  rollDice() {
    if (this.phase.kind !== "play" || !this.key || this.kingCalled) return;
    const st = this.phase.stall;
    if (st && Date.now() >= st.at && Date.now() < st.until) return;
    this.send({ t: "dice", key: this.key });
  }

  /**
   * Uses an item of yours from the God King's menu (a Battle Tower party floor, v2, Dec 7): sent to the room, which uses it (lobby.ts useItem).
   * The Crystal Ball (phase C): only before your pick, and its lines show once the room says it's spent (`crystal`), to you alone.
   */
  useItem(item: string) {
    if (this.phase.kind !== "play" || !this.key || this.kingCalled) return;
    if (item === CRYSTAL_BALL && (this.hint || this.myPick !== null)) return;
    const st = this.phase.stall;
    if (st && Date.now() >= st.at && Date.now() < st.until) return;
    this.send({ t: "item", key: this.key, item });
  }

  private myVoteLocal: { key: string; entry: VoteView["votes"][number] } | null = null;
  castVote(option: number) {
    const v = this.voteState;
    if (this.phase.kind !== "vote" || !v || v.result !== null || !this.myId || Date.now() > v.until) return;
    // (A vote during the game is the players still in: someone cut only watches it, as the server refuses their vote. The review of
    // #1186, S1.)
    if (isMidgameVote(v.id) && !this.standingsList.some((s) => s.id === this.myId && !s.out)) return;
    const side = this.standingsList.find((s) => s.id === this.myId)?.team ?? "w";
    const entry = { playerId: this.myId, option, at: Date.now(), side };
    // One vote each (a later one replaces it only when changing is allowed).
    const votes = castPregameVote(v.votes, entry, !!v.changeAllowed);
    if (!votes) return;
    this.myVoteLocal = { key: v.key, entry };
    this.send({ t: "vote", key: v.key, option });
    this.voteState = { ...v, votes };
    this.setPhase({ kind: "vote", vote: this.voteState });
  }

  augmentVote: Augment | null = null;
  voteAugment(choice: Augment) {
    if (this.phase.kind !== "stageBreak" || !this.phase.augments) return;
    this.augmentVote = choice;
    this.send({ t: "augment", choice });
    this.emit();
  }

  skipReveal() {}
  continueFromBreak() {}
  /** (The 50 v 50 rework's Spectate, out: the server sends the watching rounds from the next move anyway; the tap is shown.) */
  spectateAsked = false;
  spectate() {
    this.spectateAsked = true;
    this.emit();
  }
}
