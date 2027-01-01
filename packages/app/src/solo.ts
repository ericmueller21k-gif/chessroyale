import { mulberry32, CRYSTAL_BALL, BIRDIE_ULT, DASH_STALL, stackBeats, stackEndMs, stackRun, stackSliding, stackTapMs, stackTapsFor, RECLUSE_CHILD, RECLUSE_CUTSCENE, RECLUSE_PHASE2, BOSS_ALONE_SCORING, bossClockSettings, matchClockSettings, botSkillForRating, BOSS_BRAIN, BOSS_POWERS, DEFAULT_SETTINGS, MATCHMAKING, tookTurn, type ItemLook, type MatchmakingType, botVotes, steadyVoteOption, castPregameVote, clockAfterVote, closePregameVote, cutSeconds, extraTimeAt, midgameVote, midgameVoteAfter, pregameVotes, voteResultMs, type MidgameVoteId, type Augment, type BossBrain, type PlayerState, type Settings, type ChallengeResult } from "@chessroyale/core";
import { GUARD_WORDS, roundDecided, MatchRunner, START_FEN, baseAt, fenAtPly, ShowdownScout, brainLine as brainWords, boardSlots, type HumanUciEngine, netBoard, type LobbyPlayer, type LivePick, toSan, type BoardSlot, type BoardState, type NetFinal, type Opening, type RoundReport, type SoloLog, type UciEngine } from "@chessroyale/chess";
import { DICE_STEP, helpedOn, type Phase2Board, bulletClock, crowdRace, phase2Numbers, phase2Standings, phase2ToMove, botRoster, bossIntroTimeline, openingSceneMs, bossThinkMs, fireShows, bossTurnHoldMs, turnHoldKey, birdieTurnMs, birdieTurnBeats, birdieImpactMs, powerWinShowMs, dodgeTimeline, dodgeArena, dodgeEndAt, dodgeLeadMs, dodgeOver, bossTurnShowMs, judgeTaps, bossRules, kingHelpBlocked, kingMoveMs, kingStrikeMs, lightsDeadline, lightsOutTimeline, lightsRoundEnd, lastStandMs, KIT_TURN_STEPS, rushBeats, rushKeep, rushMovesLeft, rushSquares, rushTimeline, stallTimeline, nextBeat, type DueStep, type StallPlan, type TimedStep } from "@chessroyale/chess";
import type { BossView, BoardView, DarkNote, ExitKind, FinalView, GameView, Hint, LightsView, MoveRecord, RushView, Phase, ShownPick, SimulView, Standing, StackView, VoteView } from "./game.ts";
import { PHASE_CHANGE, Phase2Game, cueSlash, phase2Follows, phase2Mates, phaseChangeRun } from "./recluse-phase2.ts";
import { RECLUSE_LINES } from "./characters/recluse-lines.ts";
import { playInPlace, resetBeats, setSuitAt, setFigureRun } from "./components/BossCharacter.tsx";
import { resetBattleBanners } from "./battle-banners.ts";
import { clearPremoves } from "./board/yours.ts";
import { BLACKOUT, DARK_FORCED } from "./components/Hollow.tsx";
import { play, warmQuestSounds, warmSounds } from "./sound.ts";
import { trackCamo } from "./camo.ts";
import { hintsFrom, whiteExpected } from "./hints.ts";
import { RoundProgress } from "./progress.ts";
import { SEARCHES, ownEngine, pauseEngines, warmEngineServer, withServerRecheck, withSpares } from "./engine.ts";
import { bossOnScreen, isCrowdFifty, moveRecordFrom, type GroupReveal } from "./game.ts";
import { kingSay, resetKingSpeech } from "./godKing.ts";
import { sayMove } from "./champion-reacts.ts";
import { CRITICAL, LOW, NORMAL, bossVoice } from "./speech.tsx";
import { SoloLobbyChat } from "./chat.ts";
import { account } from "./account.ts";
import { steadyBots } from "./first-games.ts";
import { crash, crumb } from "./problems.ts";
import { engineMoveAllowed, maiaAllowed, soloBrain, winFormAllowed } from "./boss-brain.ts";
import { adminTools } from "./admin-tools.ts";
import { prefetchMaia, startMaia } from "./maia.ts";
import { MaiaGate, sharedMaia as shareOne, type GateEnd, type MaiaSource } from "./maia-gate.ts";
import { testParams, timingOnDevice } from "./test-switches.ts";
import { DEMO_LIBRARY, DEMO_STILL_MS, demoScript, type DemoNext, type SoloDemo } from "./solo-demo.ts";
import { gardenClock, setGardenSource } from "./garden-clock.ts";
import { chunk } from "./stale.ts";
import { type FloorPlay, type KeptGame, floorOutcome, leaveIsFree } from "./tower.ts";
import type { SoloKeep } from "./solo-kept.ts";
import { ChallengeTracker } from "./match-challenges.ts";
import { t } from "./i18n/index.ts";
// (The two-board match makes its one tracker with the game's code: App.tsx, startTwoBoards.)
export { ChallengeTracker };

export const HUMAN = "you";
/** A solo match's result, as its result screen shows it (and SoloMatch.decided, from the moment it's known). */
export type Results = Extract<Phase, { kind: "results" }>;
/** In the final, how long each move is shown before the next turn. */
const FINAL_SHOW_MS = 3200;
/** Boss battle: how long the boss's move shows, how long it thinks at least, and how long a strike shows. */
const BOSS_KILL_MS = 3800;
/**
 * How far ahead of a timed moment's reveal it's kept (ms; keep): a tab whose game another tab took over finds out at that keep and stops
 * before its screen draws the reveal, even with its timer a few frames late.
 */
const REVEAL_LEAD_MS = 100;
/** What a kept game holds beside the snapshot, your moves and the intro (KeptGame). */
type Extras = Pick<KeptGame, "turnMs" | "powerUp" | "pending" | "planned" | "moment">;
/**
 * The opening library (packages/chess/data/openings.json: 350 kB of the first load's main chunk until Nov 6): its own chunk now,
 * loaded on first use. Home asks for it once the page is idle (App.tsx), and a solo match waits for it before it starts
 * (`startSolo`), so nothing on screen changes; a test awaits it before `start()`.
 */
let library: readonly Opening[] | null = null;
let libraryLoad: Promise<readonly Opening[]> | null = null;
export function loadOpenings(): Promise<readonly Opening[]> {
  // (Asked again at once if it fails: one dropped connection (stale.ts: no deploy, so no reload) never fails a start that joined this
  // load, the Boss Battle screen's own in the background (main's run 45559755980, Nov 25). An older browser fails the try again without asking (it keeps the failure):
  // stale.ts then loads the page again, back on Boss Battle: #942.)
  const load = () => chunk(import("@chessroyale/chess/data/openings.json"));
  libraryLoad ??= load().catch(load).then(
    (m) => (library = m.default as unknown as Opening[]),
    (e) => {
      // (A failed fetch is tried again next time.)
      libraryLoad = null;
      throw e;
    },
  );
  return libraryLoad;
}
function openings(): readonly Opening[] {
  if (!library) throw new Error("The opening library isn't loaded yet: await loadOpenings() first");
  return library;
}

export function boardView(b: BoardState): BoardView {
  return netBoard(b, true);
}

/** One Maia for a two-board match's boards (two-boards.ts, Dec 17; maia-gate.ts sharedMaia): each board takes it with shareMaia. */
export const sharedMaia = () => shareOne((after) => startMaia(BOSS_BRAIN.loadTimeoutMs, after));

/**
 * You against bots, entirely in the browser (Solo; and Boss alone, you against the boss). Drives the shared
 * MatchRunner round by round. Solo starts on the queue screen: you in seat 1, then the bots who'll play pop into their
 * seats (`fill`), then the match.
 */
export class SoloMatch implements GameView {
  phase: Phase = { kind: "loading" };
  /** Solo games never count for your ranking (all bots, and no server sees them). */
  readonly ranked = false;
  /** A solo match (App.tsx tells it apart by this, without loading this chunk). */
  readonly isSolo = true;
  /** This game's id, kept with it on the device (KeptGame.id), so a resumed one is the same game ("?", board/played.ts). */
  gameId = Math.random().toString(36).slice(2);
  /** The queue screen (Solo): who has a seat so far, and when they're all in. */
  readonly queueType: MatchmakingType = "solo";
  auto = false;
  readonly myId = HUMAN;
  /**
   * Solo's party (SOLO_PARTY, Eric, Dec 17): you in seat 0, its bots behind you in theirs, so the battle shows them as a Boss Battle
   * party's (their pawns behind yours, their picks in their colors). Bots always pick, so there's no kick (no `partyKick`).
   */
  get party(): { seats: Record<string, number>; leader: string | null } | null {
    const bots = this.settings.soloParty;
    if (!bots?.length || !this.runner) return null;
    if (!this.partySeats) this.partySeats = { seats: { [HUMAN]: 0, ...Object.fromEntries(bots.map((_, i) => [`bot${i}`, i + 1])) }, leader: HUMAN };
    return this.partySeats;
  }
  private partySeats: { seats: Record<string, number>; leader: string | null } | null = null;
  players: LobbyPlayer[] = [];
  readonly looks = new Map<string, ItemLook>();
  readonly fillAt: number | null = null;
  filledAt: number | null = null;
  /**
   * Quick chat in the queue (Crowd and raids) while your bots sit down. A 50 v 50 keeps it through the match, the bots
   * chatting as online (never on the cut screen: Eric, Nov 1); a raid's closes as the match begins.
   */
  private lobbyChat = new SoloLobbyChat(
    HUMAN,
    () => this.emit(),
    () => account().profile?.shop?.owned,
    () => account().profile?.shop?.chat,
    () => this.phase.kind === "stageBreak",
  );
  get chat() {
    return this.lobbyChat.chat;
  }
  runner!: MatchRunner;
  moves: MoveRecord[] = [];
  scoringMs: number[] = [];
  private listeners = new Set<() => void>();
  private stepTimer: ReturnType<typeof setTimeout> | null = null;
  /** The match's next step on a timer. One set once the match has stopped (by the step that found the stop) is cleared at once (DN2). */
  private get timer(): ReturnType<typeof setTimeout> | null {
    return this.stepTimer;
  }
  private set timer(t: ReturnType<typeof setTimeout> | null) {
    if (t !== null && this.stopped) clearTimeout(t);
    else this.stepTimer = t;
  }
  private rng: () => number = Math.random;
  private playStartedAt = 0;
  /** When your last move went in (alone, the boss's thinking time counts from there). */
  private movedAt = 0;
  hint: Hint[] | null = null;
  readonly seen = new Map<string, number>();
  private progress = new RoundProgress(() => this.emit());
  /** Test switch (?laststand=1): the boss battle's first crowd move calls for the God King's Last Stand, whatever it is. */
  forceLastStand = testParams().get("laststand") === "1";
  /** Test switch (?side=b): a boss raid alone, playing Black (to see the God King in black). */
  private raidSide: "w" | "b" | undefined = testParams().get("side") === "b" ? "b" : undefined;

  /**
   * This match's engines: a search asked once the match has stopped is never sent, nor answered, so a step that found the stop (a keep:
   * another tab took the game over) goes no further than the update that found it, wherever that is (the delta review of #885, DN2).
   */
  private readonly engines: UciEngine[];
  /** A demo's scripted moves (solo-demo.ts). */
  private readonly script: ReturnType<typeof demoScript> | null;

  constructor(
    engines: UciEngine[],
    readonly playerName: string,
    private readonly baseSettings: Settings = DEFAULT_SETTINGS,
    readonly practice = false,
    /** A boss raid with bots in the crowd (Solo); without, it's you against the boss (Boss alone). Other modes always have bots. */
    private readonly raidBots = false,
    /** A tutorial's scripted boss battle (solo-demo.ts): its moves are known ahead, and no engine, Maia or server is asked for anything. */
    private readonly demo: SoloDemo | null = null,
  ) {
    // Boss alone (a raid without bots) keeps the old scoring; a Solo raid scores as every raid (RAID_SCORING). Boss alone
    // plays on Boss Battle's clock, 10 + 10 (BOSS_CLOCK; Eric, Oct 30), with no boss strikes (Eric, Oct 31); a Solo raid
    // keeps the raid's clock and strikes.
    // Against Hollow, Boss alone plays his ten bulbs instead of points (Eric, Nov 5: `hollowBulbs`, solo only).
    this.script = demo && demoScript(demo);
    if (demo) {
      this.rng = mulberry32(demo.seed);
      this.raidSide = "w";
      this.forceLastStand = false;
    }
    // (An engine given up mid-battle (uci.ts): the next does its work. None left: the page to reload, and a kept battle goes on from there.)
    this.engines = (this.script ? [this.script.engine] : withSpares(engines, (e) => this.stuck(e))).map((e) => whileOn(e, () => this.stopped));
    if (baseSettings.raid && !raidBots) this.baseSettings = { ...baseSettings, ...BOSS_ALONE_SCORING, bossNoStrikes: true, hollowBulbs: true, ...(baseSettings.bossMatchClockSeconds ? matchClockSettings(baseSettings.bossMatchClockSeconds) : baseSettings.bossAloneClock ? bossClockSettings(baseSettings) : {}) };
    // (Match challenges, Dec 18: a boss battle's three, named by its settings so a resumed battle keeps them.)
    if (baseSettings.raid && baseSettings.matchChallenges?.length) {
      this.challenges = new ChallengeTracker(baseSettings.matchChallenges);
      // (Its sound loaded now, before a challenge is done: it plays on the move that does it.)
      warmQuestSounds();
    }
    // (The hippo gardener's seeds count by this page's visible time, not an earlier online match's server.)
    setGardenSource(null);
    // (A game on this device: a tester's ?bannerplus= counts.)
    timingOnDevice(true);
  }

  /**
   * Every board this game was played on, the latest of each (`boardsSeen`, by id), and the ones a new form or phase replaced, kept as
   * they were (`boardsDone`): the server's check of the game (soloLog). Noted after each of your turns and at the end.
   */
  private boardsSeen = new Map<number, BoardState>();
  private boardsDone: BoardState[] = [];
  private noteBoards(): void {
    for (const [id, b] of this.runner?.boards ?? []) {
      const was = this.boardsSeen.get(id);
      // (A board that carries on from the one noted is the same game; any other replaced it.)
      if (was && was !== b && !(b.history.length >= was.history.length && was.history.every((m, i) => b.history[i] === m))) this.boardsDone.push(was);
      this.boardsSeen.set(id, b);
    }
  }

  /**
   * The game, sent with its result and its boss battle's finish so the server can replay it before it pays (Dec 3, the money review's
   * issue 1; chess's checkSoloLog, SOLO_CHECK): each turn you took (its position and your move) and, for a 50 v 50 or a boss battle,
   * every board it was played on (the Hidden Boss's phase 2 boards too) and the side you played.
   */
  soloLog(): SoloLog {
    const turns = this.moves.filter(tookTurn).map((m): [string, string | null] => [m.fen, m.move]);
    if (!this.settings.raid && this.settings.mode !== "crowd") return { turns };
    this.noteBoards();
    const boards = [...this.boardsDone, ...this.boardsSeen.values(), ...(this.phase2?.state.boards.map((b) => b.board) ?? [])];
    const side = this.settings.raid ? this.runner?.boss?.crowdSide : this.standings().find((s) => s.isYou)?.team;
    return { turns, boards: boards.map((b) => ({ history: b.history, ...(b.bases?.length ? { bases: b.bases } : {}) })), ...(side ? { side } : {}) };
  }

  /** The match's settings (the move clock can change with Crowd augment votes). */
  get settings(): Settings {
    const s = this.runner?.settings ?? this.baseSettings;
    // (Chub & Chirp's Short fuse cuts the time your move adds to the bank: the clock on screen counts with it, as online.)
    const inc = this.runner?.incrementNow();
    return inc === undefined || inc === s.timeIncrementSeconds ? s : { ...s, timeIncrementSeconds: inc };
  }
  /** Crowd: this round's live picks (bots decided at the start, shown as each finishes thinking). */
  private live: { startsAt: number; times: Record<string, number>; picks: ReadonlyMap<string, string> | null; mine: LivePick | null; rushFrom: number | null } | null = null;

  private startLive(startsAt: number, times: Record<string, number>) {
    if (this.settings.mode !== "crowd") return void (this.live = null);
    const live = { startsAt, times: { ...times }, picks: null as ReadonlyMap<string, string> | null, mine: null, rushFrom: null };
    this.live = live;
    void this.runner.planBotPicks().then((picks) => {
      if (this.live === live) {
        live.picks = picks;
        // (Your move already in and being scored, the bots' plan landing only now: this update keeps them with it before they show (D1).)
        this.emit();
      }
    });
  }

  livePicks(): ShownPick[] | null {
    const live = this.live;
    // Hidden until you've picked; the watching team sees them all along, and so do you beside your own party's bots (Eric, Oct 30: "You
    // see your teammates' picks as they happen"): their arrows, and a check over each one's pawn, as in a party of people. (But a pick
    // made with a power-up is the engine's best move: its check alone until you've picked.)
    if (!live?.picks || (this.phase.kind === "play" && !this.settings.soloParty)) return null;
    const secret = this.phase.kind === "play" ? this.runner.plannedPicks().powerUps : [];
    const out: ShownPick[] = [];
    let k = 0;
    for (const [playerId, move] of live.picks) {
      let at = live.startsAt + (live.times[playerId] ?? 0);
      if (live.rushFrom !== null && at > live.rushFrom) at = live.rushFrom + 15 * k++;
      out.push({ playerId, move: secret.includes(playerId) ? null : move, at });
    }
    if (live.mine) out.push(live.mine);
    return out;
  }

  augmentVote: Augment | null = null;
  voteAugment(choice: Augment) {
    if (this.phase.kind !== "stageBreak" || !this.phase.augments) return;
    this.augmentVote = choice;
    this.emit();
  }

  // ---- GameView ----

  get stage() {
    return this.runner.state.stage;
  }
  get roundsPlayed() {
    return this.runner.state.round;
  }
  get totalPlayers() {
    return this.runner.state.players.length;
  }
  get placement() {
    return this.you.placement;
  }
  get done(): ReadonlySet<string> {
    return this.progress.done;
  }
  get lossesByStage() {
    return this.you.lossesByStage;
  }
  nameOf(id: string) {
    return this.runner.player(id).name;
  }
  isYou(id: string) {
    return id === HUMAN;
  }
  standings(): Standing[] {
    const rows = this.runner.leaderboard();
    // (The Hidden Boss's phase 2 players still in from his fall until the results: phase2Standings. Phase 1's end placed everyone,
    // and that stays the truth for the result.)
    const k = this.phase.kind;
    const boards = k === "phaseChange" || k === "simul" ? this.phase2?.state.boards : k === "boss" && this.phase.toPhase2 ? this.phase2Seats.map((player) => ({ player })) : null;
    const extra = this.crowdRows;
    return (boards ? phase2Standings(rows, boards) : rows).map((s) => ({ ...s, ...(extra?.[s.id] ?? {}), isYou: s.id === HUMAN }));
  }
  /** The 50 v 50 rework's results rows (MatchRunner.crowdResults), once it's over: out at move, points a move. */
  private crowdRows: Record<string, { outAtMove: number | null; perMove: number | null }> | null = null;
  slots(): BoardSlot[] {
    return this.runner ? boardSlots(this.runner.boards, this.runner.state.boards) : [];
  }
  powerUpsLeft(): number {
    if (this.practice) return Infinity;
    return this.hint ? 0 : this.you.powerUps;
  }
  usePowerUp() {
    if (this.phase.kind !== "play" || this.hint || this.powerUpsLeft() <= 0) return;
    // (Kept as it's used, by the update that shows it, before its hints: a reload can't give it back (KeptGame.powerUp: the delta review
    // of #885, D4). It's spent as your move is scored, as ever.)
    this.showHints();
  }
  /** This turn's power-up used (`hint` set): the engine's top moves, shown as they come. */
  private showHints() {
    if (this.phase.kind !== "play") return;
    const fen = this.phase.board.fen;
    this.hint = [];
    this.emit();
    void this.runner.topMovesFor(fen).then((top) => {
      if (this.phase.kind === "play" && this.phase.board.fen === fen) {
        this.hint = hintsFrom(fen, top);
        this.emit();
      }
    });
  }
  async evaluate(fen: string): Promise<number | null> {
    // (Chub & Chirp's race: the judge weighs moves by what the carrots are worth, not by the position, so the bar reads
    // the engine's own numbers then, carrots ignored, as online always does.)
    const raw = !!crowdRace(this.runner.boss, fen);
    return whiteExpected(fen, await (raw ? this.runner.engineTop(fen) : this.runner.topMovesFor(fen)));
  }
  get cutoff(): number {
    return this.runner.cutoff();
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private set(phase: Phase) {
    // (Stopped: an engine answer or a timer on its way changes nothing.)
    if (this.stopped) return;
    this.phase = phase;
    this.show();
  }

  private emit() {
    this.show();
  }

  /**
   * Every update on its way to the screen (set, emit). A kept battle keeps first (keep before show: keepShown), so it never shows
   * what a reload or another tab would resume from before; another tab found holding the game at that keep stops this one, and the
   * update goes no further.
   */
  private show() {
    const was = this.stopped;
    this.keepShown();
    if (this.stopped && !was) return;
    this.noteEnded();
    this.readChallenges();
    this.listeners.forEach((l) => l());
  }

  /**
   * The game's result from the moment it's decided, not only on the result screen (`phase`): through any end moment that plays first
   * (a beaten boss's fall, the final's last move held, the Hidden Boss's reaction to phase 2's end). The app keeps it on the device
   * then, so a page closed or reloaded meanwhile still sends it and a won game is never recorded as left (xp.ts, SOLO_ABANDON).
   */
  get decided(): Results | null {
    return this.phase.kind === "results" ? this.phase : this.ended;
  }
  private ended: Results | null = null;
  /**
   * Worked out at every update (before its listeners hear of it) from the game's own state, not from the paths that end it: once the
   * runner has placed everyone (with no form or phase 2 still to come), or phase 2's boards are all decided, the result is as finish
   * (or finishPhase2) will show it. So any end moment, now or added later, comes after the result is known. (Classic, once you're out:
   * your own result as it will be, your place fixed; who wins isn't known yet: placedInClassic.)
   */
  private noteEnded() {
    if (!this.ended && this.runner && this.phase.kind !== "results") {
      const g = this.phase2;
      if (g ? g.outcome.decided : (this.runner.isOver() && !this.phase2Due()) || this.placedInClassic()) this.ended = g ? this.phase2Results() : this.results();
    }
    // (A solo boss battle kept on the device (step 2): decided, resigned or played to its end, it's no longer a game to resume. Here,
    // where every update passes (set and emit), not only a resign's: a battle that ended on its own stayed kept, and the next start
    // asked to forfeit the game just finished (the review of #885, I4). Its result, if real, is kept by account.ts until sent.)
    if (this.decided) this.kept?.end();
  }

  /**
   * Classic: your own place is fixed once you're out (a cut, a team final's step), whoever goes on to win, so your result is decided
   * then: a page closed on "You're out" or while the rest plays out keeps that place (the second delta review). Not Crowd: out, your
   * team can still win the game.
   */
  private placedInClassic(): boolean {
    return this.settings.mode === "classic" && !this.runner.boss && this.you?.placement != null;
  }

  /** The timer on its way when it's the next round's (nextRoundIn: a step shown, then the next round), until it fires. */
  private roundTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * The page is going (pagehide: closed or reloaded) once the game is over but not yet ended: the runner decides as the step on screen
   * ends (as online), so it ends now, and its result is known (`decided`) before the page goes. A boss battle over (`stageComplete`:
   * a mate, the move cap, the clock, his last carrot, a blackout, a Dodge hit): the crowd's last move's reveal ends as a tap would
   * (skipReveal), a strike due after it plays (afterBossRound), and the step shown then (that strike, his last move or power) ends with
   * the next round, which ends the battle (finishBossBattle). A 50 v 50's game over: its last reveal. Anything else plays on (skipping it
   * would start the next turn's clock in a page kept for Back).
   */
  endOnHide(): void {
    if (this.stopped || this.decided || !this.runner) return;
    if (!this.runner.boss) {
      if (this.phase.kind === "reveal" && this.runner.crowdGameEnd()) this.skipReveal();
      return;
    }
    if (!this.runner.stageComplete()) return;
    // (Chandy's Dodge won (his second hit): its kill plays on its own timer (armDodge, about 7.5 s), never the round's: its end now, which
    // ends the battle (the review of #881, N4). Only once Dodge is over: a round is never closed early.)
    if (this.dodge && dodgeOver(this.runner.state.boss?.powers?.chandy?.dodge)) {
      if (this.timer) clearTimeout(this.timer);
      this.timer = null;
      return this.dodgeStep();
    }
    if (this.phase.kind === "reveal") this.skipReveal();
    if (this.stopped || this.decided || this.roundTimer === null || this.timer !== this.roundTimer) return;
    clearTimeout(this.roundTimer);
    this.timer = this.roundTimer = null;
    this.nextRound();
  }

  dispose() {
    this.halt();
    this.listeners.clear();
  }

  /** Set by a two-board match: no engine left stops both its boards (TwoBoardMatch.freeze). */
  onStuck: (() => void) | null = null;
  /** No engine left to play it on (withSpares): stopped, then the page to reload, so nothing goes on behind that page. */
  private stuck(e: unknown) {
    if (this.stopped) return;
    if (this.onStuck) this.onStuck();
    else this.freeze();
    crash(e);
  }
  /** Kept as it stands, the time used on your turn with it, and stopped: a resume goes on from here. */
  freeze() {
    this.keep(true);
    this.halt();
  }

  // ---------------- Resigning (LEAVING in settings.ts) ----------------

  /**
   * Stopped (resigned, left, or done with): no timer runs, no engine answer still on its way changes anything (every
   * step after an engine search checks this), Maia's worker and the showdown scout are closed. The engine pool's
   * workers stay up for the next match, idle.
   */
  private stopped = false;
  /** Move 1 has come (your first move's clock, or the boss's first move): leaving from here is resigning. */
  private begun = false;

  private halt() {
    this.stopped = true;
    this.awayWatch?.();
    this.awayWatch = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.matchClock) clearTimeout(this.matchClock);
    this.matchClock = null;
    if (this.revealTimer) clearTimeout(this.revealTimer);
    this.revealTimer = null;
    if (this.stackAuto) clearTimeout(this.stackAuto);
    this.stackAuto = null;
    this.clearStall();
    this.freeBrain();
    this.runner?.showdownScout?.stop();
    this.progress.reset();
    this.live = null;
    this.lights = null;
    this.lobbyChat.close();
    this.phase2?.stop();
  }

  get exit(): ExitKind | null {
    const k = this.phase.kind;
    // (The Hidden Boss's phase change plays through; in phase 2, resigning is your board's, and once it's decided,
    // leaving ends the battle where it stands. Nothing once every board is decided: the result is on its way.)
    if (k === "phaseChange") return null;
    if (k === "simul") {
      const g = this.phase2;
      if (this.stopped || !g || !this.phase2Playing || g.outcome.decided) return null;
      return g.board(0)?.result ? "leave" : "resign";
    }
    // (Nor while a beaten boss falls: the battle is over, its result on its way.)
    if (this.stopped || k === "results" || k === "loading" || (k === "boss" && this.phase.kind === "boss" && this.phase.fall)) return null;
    // (A tower floor: free before your 2nd move, core's leaveFloor; a loss after.)
    if (this.tower && this.runner?.boss) return leaveIsFree(this.runner.boss.crowdMoves) ? "leave" : "resign";
    if (!this.begun) return "leave";
    return this.you.alive ? "resign" : "leave";
  }

  /** A token dungeon's fight: leaving goes back to its maze, as a loss (App.tsx sets it; match-exit.ts says it). */
  fromMaze = false;

  get exitHome(): boolean {
    // (A tower floor: leaving before your 2nd move is free, and goes back to the tower: no result.)
    if (this.tower && this.runner?.boss) return leaveIsFree(this.runner.boss.crowdMoves);
    return !this.begun;
  }

  // ---------------- The Battle Tower (tower.ts) ----------------

  /** A Battle Tower floor: its run (the strip, the result's buttons) and the floor kept on this device after every step. */
  tower: FloorPlay | null = null;
  /**
   * A solo boss battle kept on this device after every step, as a floor is (step 2, Resume / Forfeit: solo-kept.ts; App.tsx sets it for
   * Boss alone and a Solo raid, never a test game or the Hidden Boss).
   */
  kept: Pick<SoloKeep, "keep" | "end"> | null = null;
  /** What keeps this game on the device as it's played: a tower floor's, or a solo boss battle's. */
  private get keeper(): Pick<SoloKeep, "keep"> | null {
    return this.tower ?? this.kept;
  }

  /**
   * The rule (the third review of #885: every finding of the first two was this one bug, patched power by power): **a kept battle never
   * shows what it hasn't kept**. So it keeps in the one place its updates reach the screen (show: set and emit), before they do, whenever
   * the kept game would change (`keptKey`: the times alone changing don't write), and at each beat a timed moment's screen shows by the
   * clock alone (its `reveals`, its timeline's beats: a Dodge's teleports, each piece of the Rush's sweep and its end, a Lights out round's
   * targets), a little ahead of it (armReveal). A reload, a crash or another tab then resumes at or after everything this page has shown
   * (inside a sweep or a drop, at or after its last beat shown: the motion since then plays again, never a piece), never before it (audit
   * 2's finding 2 and every finding since). `force`: written even if nothing but the times changed (a reveal, the page going, a resign's tab check).
   */
  private keep(force = false) {
    const keeper = this.keeper;
    if (!keeper || this.stopped || !this.runner?.boss || this.runner.boss.result) return;
    this.watchAway();
    // (Until a rejoin's first round is under way, what it was kept with: its first keeps, the brain's loading among them, lose nothing.)
    const { turnMs, moment, ...rest } = this.resumed ?? this.extras();
    const game = { snapshot: this.runner.snapshot(), moves: this.moves, intro: this.bossIntroDone, id: this.gameId, ...rest };
    const key = JSON.stringify(moment ? { ...game, moment: { mine: moment.mine } } : game);
    if (!force && key === this.keptKey) return;
    this.keptKey = key;
    keeper.keep({ ...game, ...(turnMs ? { turnMs } : {}), ...(moment ? { moment } : {}) });
  }
  /** The last kept game, its times left out: an update that changes nothing else writes nothing. */
  private keptKey = "";
  /** An update about to show: kept first (keep), then the timed moment's next reveal armed. */
  private keepShown(force = false) {
    this.keep(force);
    this.armReveal();
  }
  /** A timed moment's next reveal: kept REVEAL_LEAD_MS ahead of it, as at it (momentNow), so a tab taken over stops before drawing it. */
  private revealTimer: ReturnType<typeof setTimeout> | null = null;
  private armReveal() {
    if (this.revealTimer) clearTimeout(this.revealTimer);
    this.revealTimer = null;
    const m = this.keeper && !this.stopped ? this.moment() : null;
    if (!m) return;
    const into = Date.now() - m.at;
    const next = m.reveals.find((t) => t - REVEAL_LEAD_MS > into);
    if (next !== undefined) this.revealTimer = setTimeout(() => this.keepShown(true), next - REVEAL_LEAD_MS - into);
  }

  /** What's kept beside the snapshot, live: the time used on your turn, its power-up used, your move being scored, the timed moment. */
  private extras(): Extras {
    const turnMs = this.turnUsedMs();
    // (Your move as it's accepted, before it's scored (I2), the King's call with it (D5), the bots' picks planned by then (D1).)
    const pending = this.scored ? { ...this.scored, ...this.plannedPicks() } : null;
    // (This turn's power-up used, its hints seen (D4).)
    const powerUp = !pending && this.phase.kind === "play" && this.hint !== null && !this.ballHint;
    // (Beside your party's bots, their picks show before yours (livePicks): kept through your turn.)
    const plan = !pending && this.phase.kind === "play" && this.settings.soloParty ? this.plannedPicks() : {};
    const moment = this.momentNow();
    return { ...(turnMs > 0 ? { turnMs } : {}), ...(powerUp ? { powerUp: true as const } : {}), ...(pending ? { pending } : {}), ...(plan.picks ? { planned: { ...plan, picks: plan.picks } } : {}), ...(moment ? { moment } : {}) };
  }
  /**
   * A Solo raid's bot picks planned this round, kept with your move (KeptGame.pending): from your pick on they're on screen (livePicks), so
   * a rejoin plays them, never a fresh draw of the crowd's move (the delta review of #885, D1). None planned yet: kept as they land.
   */
  private plannedPicks(): Pick<NonNullable<KeptGame["pending"]>, "picks" | "botPowerUps"> {
    const { picks, powerUps } = this.runner.plannedPicks();
    return picks.length ? { picks, ...(powerUps.length ? { botPowerUps: powerUps } : {}) } : {};
  }
  /** Your move as it was accepted, while it's scored (score), until its round is finished. */
  private scored: KeptGame["pending"] | null = null;

  /**
   * The timed moment on (Chandy's Dodge, Dash's Scramble Rush, Hollow's Lights out: nobody's clock runs, it plays on while hidden): when it
   * began, your inputs in it (`mine`: the Dodge's vote, the Rush's placements, Lights out's rounds over and taps), and the beats its screen
   * shows by the clock alone, with no update (ms from its start, in order): its timeline's own list, the one its screen draws by
   * (dodgeTimeline's `beats`, rushBeats, lightsOutTimeline's `beats`), never a copy written here. A new timed power exports its beats
   * beside its timeline and adds itself here, or a reload replays it seen.
   */
  private moment(): { at: number; mine?: unknown; reveals: readonly number[] } | null {
    if (this.dodge) return { at: this.dodge.at, ...(this.dodge.mine ? { mine: this.dodge.mine } : {}), reveals: dodgeTimeline().beats };
    // (Boingo's tower until its verdict: your taps, and its beats so far, each row's start, the run's end and its hold's: stackBeats.)
    if (this.stack && this.stack.doneAt === undefined) return { at: this.stack.at, mine: { taps: this.stack.taps }, reveals: stackBeats(this.stack.taps) };
    if (this.rush) {
      const swept = this.runner.state.boss?.powers?.dash?.rush;
      return { at: this.rush.at, mine: { places: this.rush.places, moved: this.rush.moved }, reveals: swept ? rushBeats(swept) : [] };
    }
    if (this.lights) {
      const l = this.lights;
      return { at: l.at, mine: { endedAt: l.endedAt, taps: l.taps, tapAt: l.tapAt }, reveals: this.lightsTimeline().beats };
    }
    // (Birdie's moments while he thinks: his train's ride, his fall's wait, its cutscene; birdieTurnBeats, the beats his screen shows.)
    const b = this.birdieAt;
    if (b && this.phase.kind === "boss" && this.phase.thinking && this.phase.boss.powers?.turn === b.turn) return { at: b.at, reveals: birdieTurnBeats(this.phase.boss) };
    return null;
  }
  /**
   * The moment as kept now: the time into it (as at the last beat due within REVEAL_LEAD_MS, once one is: two beats closer than that, as
   * the Rush's sweep's can be, both kept), your inputs in it.
   */
  private momentNow(): KeptGame["moment"] {
    const m = this.moment();
    if (!m) return undefined;
    const into = Math.max(0, Date.now() - m.at);
    const due = m.reveals.filter((t) => t > into && t - into <= REVEAL_LEAD_MS).at(-1);
    return { ms: due ?? into, ...(m.mine !== undefined ? { mine: m.mine } : {}) };
  }

  /** The step just played shows for `ms`, then the next round (that step's update kept it: show). */
  private nextRoundIn(ms: number) {
    const t = setTimeout(() => {
      if (this.roundTimer === t) this.roundTimer = null;
      this.nextRound();
    }, ms);
    this.timer = this.roundTimer = t;
  }

  /**
   * A tower floor's clock while you're away (the director's call on audit 2's finding 2): no time passes. The time you've used on this
   * turn is kept with the game as the page is hidden or closed, and given back as used on a rejoin (`resumed`, its `turnMs`); while the page is
   * hidden your turn's clock stands still (`awayAt`), as a locked phone left overnight would otherwise come back lost on time.
   */
  private awayAt = 0;
  private awayWatch: (() => void) | null = null;
  /** The time you've used on this turn of yours (ms): its clock's, less its pauses; 0 when it isn't your turn. */
  private turnUsedMs(now = Date.now()): number {
    if (this.phase.kind !== "play") return 0;
    return Math.max(0, (this.awayAt || now) - this.playStartedAt - this.frozenMs(this.awayAt || now));
  }
  private watchAway() {
    if (this.awayWatch || typeof document === "undefined") return;
    const changed = () => (document.visibilityState === "hidden" ? this.goneAway() : this.cameBack());
    const gone = () => this.goneAway();
    document.addEventListener("visibilitychange", changed);
    globalThis.addEventListener?.("pagehide", gone);
    this.awayWatch = () => {
      document.removeEventListener("visibilitychange", changed);
      globalThis.removeEventListener?.("pagehide", gone);
    };
  }
  /**
   * The page hidden (or closed) on your turn: its clock stops, and the time used so far is kept with the floor. During a timed moment
   * (nobody's clock runs; it plays on while hidden): the time into it is kept, so a rejoin carries it on from here (D2).
   */
  private goneAway() {
    const keeper = this.keeper;
    if (keeper && !this.stopped && this.moment()) return this.keep(true);
    // (The battle's one clock never stops, away or not (the Abominable Snowman's): kept as it stands, your turn's clock left running.)
    if (keeper && !this.stopped && this.phase.kind === "play" && this.runner?.matchClockEndsAt() != null) return this.keep(true);
    if (!keeper || this.stopped || this.phase.kind !== "play" || this.awayAt) return;
    this.awayAt = Date.now();
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.cancelStall();
    this.keep(true);
  }
  /** Back on the page: your turn's clock goes on from where it stood (its start and deadline moved on by the time away). */
  private cameBack() {
    const phase = this.phase;
    if (!this.awayAt) return;
    const now = Date.now();
    const away = now - this.awayAt;
    this.awayAt = 0;
    if (this.stopped || phase.kind !== "play") return;
    this.playStartedAt += away;
    const deadline = phase.deadline + away;
    this.timer = setTimeout(() => this.timeUp(), deadline - now + this.settings.lateGraceMs);
    this.set({ ...phase, startsAt: phase.startsAt + away, deadline });
    this.armStall();
  }

  /**
   * A tower floor rejoined after a reload (or a reopened app): the match as it was kept at its last step, played on from there (the
   * boss's brain loaded again; his entrance not played again once it has). The position is the same, so a reload can't dodge a loss.
   * Settles once its first round is through (his turn, or your kept move scored; at once if it's yours to play): it rejects if the game
   * can't be played on from what was kept, its brain's load included (the review of #885, N3: each caller then drops what was kept, never
   * a screen stuck on every reload; Dec 23: the round's own work too, which had failed unheard). Never once the match is closed.
   */
  async resume(game: KeptGame): Promise<void> {
    warmEngineServer();
    this.runner = MatchRunner.restore(game.snapshot, {
      settings: this.baseSettings,
      rng: this.rng,
      engines: this.engines.map((e) => whileOn(withServerRecheck(e, () => this.runner?.state.boards.length ?? 1), () => this.stopped)),
      library: openings(),
      clock: gardenClock,
    });
    this.gameId = game.id ?? this.gameId;
    this.moves = [...game.moves];
    // (Kept from before the bots beside you shared your clock (Dec 24): yours is the team's. One that had run out meanwhile, which lost
    // nothing then, gets a move's increment, so the battle isn't lost as it opens.)
    const mine = this.runner.player(HUMAN).bankMs;
    if (this.settings.soloParty && this.runner.alive().some((p) => p.bankMs !== mine)) this.runner.setTeamBank(mine || this.settings.timeIncrementSeconds * 1000);
    // (A Solo raid resumed: its bots in their seats, so its "again" is a Solo raid's.)
    if (this.raidBots) this.players = [{ id: HUMAN, name: this.playerName, isBot: false, connected: true }, ...this.runner.state.players.filter((p) => p.isBot).map((p): LobbyPlayer => ({ id: p.id, name: p.name, isBot: true, connected: true }))];
    // (What it was kept with, played by its first round (nextRound), and kept as it was until then: the time you'd used on your turn,
    // given back as used, nothing for the time away; a power-up used on it; your move as it was accepted, still being scored then, played
    // as that turn's move at its own time (I2); the timed moment on, from the time into it.)
    const { snapshot: _snapshot, moves: _moves, intro: _intro, ...extras } = game;
    this.resumed = extras;
    this.begun = this.runner.boss ? this.runner.boss.crowdMoves > 0 || game.intro : false;
    this.bossIntroDone = game.intro;
    // (Decided already, a two-board match's board won first (two-boards.ts soloBoard): nothing to load, play or score again. It stands as it
    // did when it was won, your winning move on the board you made it on: that screen turns the board to whoever is to move there.)
    if (this.runner.isOver()) {
      this.resumed = null;
      const b = this.runner.boards.get(this.runner.state.boards[0]!)!;
      const history = b.history.slice(0, -1);
      return this.set({ kind: "scoring", board: boardView({ ...b, history, fen: fenAtPly(b.history, history.length, b.bases), lastMove: history.at(-1) ?? null }), move: b.history.at(-1) ?? null });
    }
    await new Promise<void>((done, fail) => {
      const go = () => {
        try {
          Promise.resolve(this.nextRound()).then(done, (e) => !this.stopped && fail(e));
        } catch (e) {
          fail(e);
        }
      };
      if (game.intro) this.startBrain(go);
      else go();
    });
  }

  /**
   * Resign: the match stops here, at once, a loss: you're out in the last place still open (Boss alone: the boss won).
   * Already out (a cut, the boss's strike): the rest isn't played out; your place stands. Before move 1: nothing to
   * record (the app goes home).
   */
  resign() {
    const exit = this.exit;
    if (!exit) return;
    // (A kept battle: kept first, its tab checked: a tab whose game another took over stops here ("Played in another tab.") and records
    // nothing, rather than a loss for a game played on elsewhere (the third review of #885, EN2).)
    this.keep(true);
    if (this.stopped) return;
    // (Phase 2: your board is lost and the others play on; already decided, the battle ends here.)
    if (this.phase.kind === "simul" && this.phase2) {
      if (exit === "resign") return this.phase2.resign(0);
      return this.finishPhase2();
    }
    const home = this.exitHome;
    // (A tower floor: the leave to send, kept here until the server takes it; it decides free or a loss, by your moves.)
    if (this.tower && this.runner?.boss) this.tower.done("left", this.runner.boss.crowdMoves);
    const alive = this.you.alive;
    const alone = this.alone;
    const boss = !!this.runner.boss;
    this.halt();
    // (Nothing more for him or the boss to say.)
    resetKingSpeech();
    bossVoice.reset();
    if (home) return this.emit();
    const placement = alive ? this.runner.retire(HUMAN) : (this.you.placement ?? this.runner.alive().length + 1);
    this.phase = {
      kind: "results",
      placement,
      winner: "",
      youWon: false,
      left: alive ? { how: "resigned" } : { how: "out", outAt: this.runner.cutAt(HUMAN) ?? undefined },
      ...(boss && alive && alone ? { bossResult: "boss" as const } : {}),
    };
    this.emit();
  }

  /**
   * Removed for being away (the runner's awayOut): Crowd 50 v 50, more misses in the game than CrowdMisses allows; a battle
   * against Dash on a time bank, more of his flags than that (the timeout limit, Eric, Dec 3). As resigning, the match stops
   * here, a loss, out in the last place still open (Boss alone: the boss won; a tower floor: left, as a resign); the results say
   * why ("Removed for being away").
   */
  private removeAway() {
    if (this.tower && this.runner?.boss) this.tower.done("left", this.runner.boss.crowdMoves);
    const boss = !!this.runner.boss;
    const alone = this.alone;
    this.halt();
    resetKingSpeech();
    bossVoice.reset();
    const placement = this.runner.retire(HUMAN);
    this.phase = { kind: "results", placement, winner: "", youWon: false, left: { how: "afk", misses: this.you.misses ?? 0 }, ...(boss && alone ? { bossResult: "boss" as const } : {}) };
    this.emit();
  }

  get you(): PlayerState {
    return this.runner.player(HUMAN);
  }

  /** Starts at once (Boss alone; and tests). */
  start() {
    // (A demo skipped ahead has its runner already: skipTo.)
    if (!this.demo || !this.runner) this.createRunner();
    this.begin();
  }

  /**
   * Solo: the queue screen first. You're in seat 1, then the bots who'll play pop into their seats over
   * MATCHMAKING.soloFillMs, the full lobby shows for a moment, and the match begins.
   */
  fill(fillMs: number = MATCHMAKING.soloFillMs, holdMs: number = MATCHMAKING.soloHoldMs) {
    this.createRunner();
    // A boss battle is coming (a Solo raid, or a Crowd match set to end in one): Maia's files ahead, if it may play.
    if ((this.settings.raid || this.settings.finalFormat === "boss") && maiaAllowed()) prefetchMaia();
    const bots = this.runner.state.players.filter((p) => p.isBot).map((p): LobbyPlayer => ({ id: p.id, name: p.name, isBot: true, connected: true }));
    const me: LobbyPlayer = { id: HUMAN, name: this.playerName, isBot: false, connected: true };
    this.auto = true;
    this.players = [me];
    // Lobby chat (Crowd and raids, as online; Classic has none): your lines, and a hello or two from the bots.
    if (this.settings.mode === "crowd") this.lobbyChat.open();
    this.set({ kind: "lobby" });
    const t0 = Date.now();
    let greeted = false;
    const tick = () => {
      // Easing in and out: a few, a rush, the last few.
      const t = Math.min(1, (Date.now() - t0) / fillMs);
      const n = Math.round(bots.length * (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2));
      if (n > this.players.length - 1) {
        this.players = [me, ...bots.slice(0, n)];
        this.emit();
      }
      // Halfway in, those already seated say hello (so their lines land while the queue is still up).
      if (!greeted && n >= bots.length / 2 && n > 0) {
        greeted = true;
        this.lobbyChat.botsArrived(bots.slice(0, n).map((b) => b.id));
      }
      if (n < bots.length) return void (this.timer = setTimeout(tick, 40));
      this.filledAt = Date.now();
      this.emit();
      this.timer = setTimeout(() => {
        this.auto = false;
        // (A 50 v 50's chat carries on into the match, with teams; a raid has none.)
        if (this.settings.mode === "crowd" && !this.settings.raid) {
          const seats = this.runner.state.players;
          this.lobbyChat.startMatch(
            (id) => (this.runner.boss ? null : (seats.find((p) => p.id === id)?.colour ?? null)),
            seats.filter((p) => p.isBot).map((p) => p.id),
          );
        } else this.lobbyChat.close();
        this.begin();
      }, holdMs);
    };
    tick();
  }

  private createRunner() {
    if (!this.demo) warmEngineServer();
    this.runner = new MatchRunner({
      settings: this.settings,
      rng: this.rng,
      // Re-checks go to the engine server first (see withServerRecheck); none once the match has stopped (whileOn).
      engines: this.demo ? this.engines : this.engines.map((e) => whileOn(withServerRecheck(e, () => this.runner?.state.boards.length ?? 1), () => this.stopped)),
      library: this.demo ? DEMO_LIBRARY : openings(),
      scripted: !!this.demo,
      raidSide: this.raidSide,
      // (The hippo gardener's seeds: this device's time while the page is in view.)
      clock: gardenClock,
      // Boss alone is just you against the boss; a Solo raid has bots in the crowd; solo's party, the bots you brought, each at the
      // rating its slider set (SOLO_PARTY).
      entrants: [
        { id: HUMAN, name: this.playerName, isBot: false, practice: this.practice },
        ...(this.settings.soloParty
          ? this.settings.soloParty.map((b, i) => ({ id: `bot${i}`, name: b.name, isBot: true, skill: botSkillForRating(b.rating) }))
          : this.settings.raid && !this.raidBots
            ? []
            : botRoster(this.rng, this.settings.lobbySize - 1, this.settings)),
      ],
    });
    this.runner.forceLastStand = this.forceLastStand;
    // Test switches (50 v 50's scoring): ?streaks=1, everyone on a streak (every tier of the scoreboard's fire);
    // ?shoutout=1, the first move you pick gets a brilliant find's shoutout.
    if (this.settings.crowdScoring && testParams().get("streaks") === "1") this.runner.testStreaks();
    if (this.settings.crowdScoring && testParams().get("shoutout") === "1") this.runner.forceShoutout = true;
  }

  /** The match begins: the pre-game votes, the boss's intro (a raid) or the opening. */
  private begin() {
    if (pregameVotes(this.settings).length) return this.startVote(0);
    // Boss raid: straight to the boss's intro, which replays the opening from the starting position itself.
    if (this.settings.raid) return this.nextRound();
    this.set({ kind: "opening", boards: [...this.runner.boards.values()].map(boardView) });
    this.timer = setTimeout(() => this.nextRound(), this.settings.openingShowSeconds * 1000);
  }

  // ---------------- Pre-game votes ----------------

  private voteState: VoteView | null = null;
  get myVote(): number | null {
    return this.voteState?.votes.find((v) => v.playerId === HUMAN)?.option ?? null;
  }

  /** A pre-game vote: everyone pushes a pawn into a zone; the bots' votes come in over the window. */
  private startVote(index: number) {
    const votes = pregameVotes(this.settings);
    const ms = this.settings.voteSeconds * 1000;
    const now = Date.now();
    const bots = this.runner.state.players.filter((p) => p.isBot);
    const side = new Map(this.runner.state.players.map((p) => [p.id, p.colour ?? "w"]));
    this.voteState = {
      key: `vote-${index}`,
      index,
      id: votes[index]!.id,
      count: votes.length,
      startsAt: now,
      until: now + ms,
      // (A new player's first games: the bots all vote Strong, Normal and Rapid, so the game is ordinary chess. first-games.ts, Dec 3.)
      votes: botVotes(this.rng, bots.map((b) => b.id), votes[index]!.options.length, ms, this.settings.voteBotSkip, steadyBots() ? steadyVoteOption(votes[index]!) : undefined).map((v) => ({ playerId: v.id, option: v.option, at: now + v.atMs, side: side.get(v.id)! })),
      result: null,
      ...(this.settings.voteChangeAllowed ? { changeAllowed: true } : {}),
      ...this.voteStart(),
    };
    this.set({ kind: "vote", vote: this.voteState });
    this.timer = setTimeout(() => this.endVote(), ms);
  }

  /**
   * A vote during a 50 v 50 (CROWD_MIDGAME), held over the game's position: only you vote (the bots don't; nobody votes: the left
   * option), and everyone still in who didn't vote joins the winner as it's counted.
   */
  private startMidVote(id: MidgameVoteId) {
    const ms = (this.settings.crowdMidgame?.voteSeconds ?? this.settings.voteSeconds) * 1000;
    const now = Date.now();
    const board = this.runner.boards.get(this.runner.state.boards[0]!)!;
    this.voteState = { key: `mv-${id}-${this.runner.state.stage}`, index: 0, id, count: 1, startsAt: now, until: now + ms, votes: [], result: null, fen: board.fen, ...this.voteStart() };
    this.set({ kind: "vote", vote: this.voteState });
    this.timer = setTimeout(() => this.endVote(), ms);
  }

  /** The position the game starts from once the start vote made it another (Freestyle's), for the pieces that drop in. */
  private voteStart(): { start?: string } {
    const board = this.runner.boards.get(this.runner.state.boards[0] ?? 0);
    const start = board ? baseAt(0, board.bases).fen : START_FEN;
    return start !== START_FEN ? { start } : {};
  }

  castVote(option: number) {
    const v = this.voteState;
    if (this.phase.kind !== "vote" || !v || v.result !== null || Date.now() > v.until) return;
    // One vote each (a later one replaces it only with voteChangeAllowed on).
    const votes = castPregameVote(v.votes, { playerId: HUMAN, option, at: Date.now(), side: this.you.colour ?? "w" }, this.settings.voteChangeAllowed);
    if (!votes) return;
    v.votes = votes;
    this.set({ kind: "vote", vote: { ...v } });
    // (A vote during the game closes once everyone who can vote has, as online: you're the only one here, Dec 21.)
    if ((v.id === "restart" || v.id === "time") && !this.settings.voteChangeAllowed) {
      if (this.timer) clearTimeout(this.timer);
      this.endVote();
    }
  }

  private endVote() {
    const v = this.voteState!;
    if (v.id === "restart" || v.id === "time") return this.endMidVote(v, v.id);
    const def = pregameVotes(this.settings)[v.index]!;
    // The winner, then everyone who didn't vote (you, and the bots that didn't) joins it: they walk there now.
    const at = Date.now();
    const side = new Map(this.runner.state.players.map((p) => [p.id, p.colour ?? "w"]));
    const everyone = this.runner.state.players.map((p) => p.id);
    const { result, votes } = closePregameVote(v.votes, everyone, def, this.rng, (playerId, option) => ({ playerId, option, at, side: side.get(playerId)!, joined: true as const }));
    this.runner.patchSettings(def.options[result]!.patch);
    // (The crowd voted for a boss battle at the end: Maia's files ahead, if it may play.)
    if (def.options[result]!.patch.finalFormat === "boss" && maiaAllowed()) prefetchMaia();
    const nextAt = at + voteResultMs(this.settings);
    this.voteState = { ...v, votes, result, nextAt, ...this.voteStart() };
    this.set({ kind: "vote", vote: this.voteState });
    this.timer = setTimeout(() => (v.index + 1 < v.count ? this.startVote(v.index + 1) : this.nextRound()), nextAt - Date.now());
  }

  /** A vote during a 50 v 50 counted: its change made on the runner (applyMidgame), as the lobby does, then the game goes on. */
  private endMidVote(v: VoteView, id: MidgameVoteId) {
    const def = midgameVote(id, this.settings);
    const at = Date.now();
    const side = new Map(this.runner.state.players.map((p) => [p.id, p.colour ?? "w"]));
    const everyone = this.runner.alive().map((p) => p.id);
    const { result, votes } = closePregameVote(v.votes, everyone, def, this.rng, (playerId, option) => ({ playerId, option, at, side: side.get(playerId)!, joined: true as const }));
    const patch = this.runner.applyMidgame(id, def.options[result]!.id);
    const nextAt = at + voteResultMs(this.settings);
    this.voteState = { ...v, votes, result, nextAt, patch, ...this.voteStart() };
    this.set({ kind: "vote", vote: this.voteState });
    this.timer = setTimeout(() => this.nextRound(), nextAt - Date.now());
  }

  // ---------------- Boss battle ----------------

  /** Maia's worker, when the boss plays with the Maia brain (BOSS_BRAIN); closed after the battle. */
  private maia: HumanUciEngine | null = null;
  /**
   * A two-board match's one Maia (two-boards.ts, Dec 17; maia-gate.ts sharedMaia): set (shareMaia), this board's boss plays on the
   * worker it gives (one for every board, so a phone never holds two), and the board releases it rather than closing it. Unset (every
   * other battle), its own worker.
   */
  private maiaFrom: MaiaSource | null = null;
  /** The admins' debug line is on. */
  private brainShown = false;
  /** The battle's Maia brain, when it has one (the admins' line, while Maia's worker isn't started yet). */
  private brainPlan: { brain: BossBrain; rating: number; stockfishShare?: number } | null = null;
  /** The loading step under way, before the intro (maia-gate.ts). */
  private gate: MaiaGate | null = null;
  /** How the loading step ended, and why Maia's first try failed if it was tried again (the admins' line). */
  private gateEnd: GateEnd | null = null;
  private maiaFirstError: string | null = null;
  /** Maia was closed because this device's Stockfish didn't answer again beside it (the admins' line). */
  private brainDropped = false;

  /**
   * Any boss battle, as it begins (Boss alone, a Solo raid, the Crowd's boss battle): the boss's brain, then `next` (the
   * intro). On the Maia brain (every boss's own; in Boss alone an admin may pick another), the loading step first
   * (DECISIONS.md, "Maia's loading step", Oct 14): this device's Stockfish paused, Maia loaded alone, at most
   * BOSS_BRAIN.loadGateMs, with its screen (BossScreen's `loading`). Not ready by then: the boss plays Stockfish until
   * it is, as before.
   */
  private startBrain(next: (afterLoading?: boolean) => void) {
    if (!this.runner.state.boss || this.maia || this.demo) return next();
    const { picked, maia } = soloBrain(this.settings.raid && !this.raidBots);
    const plan = this.runner.bossBrainPlan(picked, maia)!;
    this.brainShown = adminTools();
    if (plan.brain === "stockfish" || plan.rating === null || typeof Worker === "undefined") return next();
    const brain = { brain: plan.brain, rating: plan.rating, ...(plan.stockfishShare ? { stockfishShare: plan.stockfishShare } : {}), ...(plan.draw ? { draw: plan.draw } : {}) };
    this.brainPlan = brain;
    // (Its files: already here, or under way since the boss menu; else from now, so the bar can show them coming.)
    prefetchMaia();
    const gate = new MaiaGate({
      start: (after) => {
        const engine = this.maiaFrom ? this.maiaFrom.from(after) : startMaia(BOSS_BRAIN.loadTimeoutMs, after);
        this.maia = engine;
        this.runner.humanBrain = engine ? { ...brain, engine } : null;
        return engine;
      },
      pause: (until) => pauseEngines(until, () => this.dropBrain(), BOSS_BRAIN.stockfishBackMs),
      gateMs: BOSS_BRAIN.loadGateMs,
    });
    this.gate = gate;
    this.set({ kind: "boss", boss: this.bossSnapshot(), until: 0, intro: true, loading: true });
    void gate.done.then((end) => {
      if (this.gate !== gate) return;
      this.gate = null;
      this.gateEnd = end;
      this.maiaFirstError = gate.firstError;
      if (!this.stopped) next(true);
    });
  }

  /**
   * The Hidden Boss's child beaten and grown up: a new match against his adult form (the runner's nextBossForm: the board from the
   * start, his powers, the clocks), his entrance again as a new battle's (his beats, lines and banners forgotten: the boss screen
   * stays up through it, so it doesn't reset them itself), then play. His brain carries on (Maia, at his adult form's rating). Your
   * premoves on the child's last position are dropped: the same board starts again, and they'd play themselves on the man's first move.
   */
  private nextForm() {
    if (this.stopped) return;
    if (!this.runner.nextBossForm()) return this.finish();
    resetKingSpeech();
    bossVoice.reset();
    resetBeats();
    resetBattleBanners();
    clearPremoves(this);
    this.kingCalled = false;
    this.frozen = null;
    this.clearStall();
    this.bossIntro();
  }

  /** The boss's intro (bossIntroTimeline), then the battle. `afterLoading`: the loading step was on screen. */
  private bossIntro(afterLoading = false) {
    const powers = this.runner.state.boss?.powers;
    const introMs = bossIntroTimeline(this.runner.boards.get(this.runner.state.boards[0]!)!.history.length, !!powers?.claimed, !!powers?.snack, openingSceneMs(powers)).total;
    this.set({ kind: "boss", boss: this.bossSnapshot(), until: Date.now() + introMs, intro: true, ...(afterLoading ? { afterLoading } : {}) });
    this.timer = setTimeout(() => this.nextRound(), introMs);
  }

  /** Frees Maia (its model holds a few hundred MB) once the battle is over. */
  private freeBrain() {
    this.gate?.stop();
    this.gate = null;
    // (A two-board match's shared Maia: released, closed once no board uses it.)
    if (this.maiaFrom) this.maiaFrom.release();
    else this.maia?.close();
    this.maia = null;
    this.brainPlan = null;
    if (this.runner) this.runner.humanBrain = null;
  }

  /** This device's Stockfish didn't answer again beside Maia (short of memory): Maia goes, the battle plays on Stockfish. */
  private dropBrain() {
    if (!this.maia) return;
    // (A shared Maia closes for every board, so its memory is freed: the others play on Stockfish too, sharedMaia.)
    this.maiaFrom?.drop();
    this.freeBrain();
    this.brainDropped = true;
    this.emit();
  }
  /** A two-board match's boards share one Maia (maia-gate.ts sharedMaia): this board's boss plays on it. Set before start. */
  shareMaia(shared: { board: (onDrop: () => void) => MaiaSource }): void {
    this.maiaFrom = shared.board(() => this.sharedDropped());
  }

  /**
   * Another board dropped the shared Maia (its dropBrain): this board's boss plays on Stockfish from now. A loading step still under way
   * isn't stopped: its worker closed, it ends by itself and the battle begins.
   */
  private sharedDropped() {
    if (!this.maia) return;
    this.maia = null;
    if (this.runner) this.runner.humanBrain = null;
    this.brainDropped = true;
    this.emit();
  }


  /** Testing, admins: what the boss's brain did with its last move ("Maia 1450 · no guard · Maia's #1 · 120 ms"). */
  get brainLine(): string | null {
    if (!this.brainShown || !this.runner) return null;
    // (Phase 2: Stockfish only, at his fixed strength, within his time a move.)
    if (this.phase2) {
      const ms = this.phase2.lastMs;
      return `Stockfish ${RECLUSE_PHASE2.elo} · at most ${RECLUSE_PHASE2.moveMs} ms${ms !== null ? ` · last ${Math.round(ms)} ms` : ""}`;
    }
    const note = this.runner.brainNote;
    // (Maia failed to load: why, for the admin reading it, e.g. "load timed out" or the worker's error.)
    if (note) return `${brainWords(note)}${this.maia?.status === "failed" ? ` · ${this.maia.error ?? "no reason"}` : ""}`;
    const plan = this.runner.humanBrain ?? this.brainPlan;
    // (The rating his next move is played at (runner.brainNow): the Hidden Boss's child's, rising with the game; Armored Birdie's.)
    const now = this.runner.brainNow(plan?.rating ?? null);
    const hb = plan && now.rating !== null ? { ...plan, rating: now.rating } : null;
    if (plan && !hb) return `Stockfish ${now.elo} (past Maia's top: his rules')`;
    if (!hb) return this.brainDropped ? "Stockfish (Maia closed: Stockfish didn't start again beside it)" : "Stockfish";
    const share = hb.stockfishShare ? ` · ${Math.round(hb.stockfishShare * 100)}% Stockfish` : "";
    const status = this.maia?.status === "ready" ? "ready" : this.maia?.status === "failed" ? `failed: Stockfish (${this.maia.error ?? "no reason"})` : this.gateEnd === "timeout" ? `loading (waited ${Math.round(BOSS_BRAIN.loadGateMs / 1000)} s)` : "loading";
    // (Ready, or failed, on a second try: why the first failed.)
    return `Maia ${hb.rating} · ${GUARD_WORDS[hb.brain]}${share} · ${status}${this.maiaFirstError ? ` (2nd try; the 1st: ${this.maiaFirstError})` : ""}`;
  }

  private bossIntroDone = false;
  kingCalled = false;
  /** This move's strike on screen, if the King struck (the clock stood still from `at` to `until`). */
  private frozen: { at: number; until: number } | null = null;
  /**
   * Calling the God King. To play the move: your whole turn, no move of your own. To strike the boss: he comes
   * now if enough of the crowd has called, the clock stands still while he strikes, and then you pick as usual.
   * Against the Hidden Boss neither comes, but the try spends its charge as if it had (Eric, Oct 14), on your move in
   * phase 1; the dock has him mock it, and your move goes on (its clock too). In phase 2 the God King can't be called: he stays
   * in his place, greyed (Eric, Nov 14).
   */
  /**
   * The God King's command (`strike`: his Strike) would be taken on this board now: the tests callKing, callStrike and the runner's
   * callStrike make (a charge, not called already, his help not blocked, not while Dash's fake move or stall beat holds the board; a
   * strike: the boss not struck already, none called this turn). A two-board match's board pick glows only where it holds.
   */
  kingCan(strike = false, now = Date.now()): boolean {
    const p = this.phase;
    const b = this.runner?.boss;
    if (p.kind !== "play" || !b?.kingCharges || this.kingCalled || this.darkPlays || kingHelpBlocked(b) || bossRules(b)?.blocksKing) return false;
    if (!strike) return !this.stallHolding(now);
    return !p.strike?.mine && !b.staggerNext && now >= this.playStartedAt - 300 && !this.stallBeatOn(now);
  }
  callKing(strike = false) {
    if (kingHelpBlocked(this.runner?.boss)) {
      if (this.phase.kind === "play" && this.runner.kingTried()) this.emit();
      return;
    }
    if (this.phase.kind !== "play" || !this.runner.boss?.kingCharges || this.kingCalled || this.darkPlays) return;
    // (Not while Dash's fake move is on the board: the board takes no move then, the King's neither.)
    if (this.stallHolding(Date.now())) return;
    if (strike) return this.callStrike();
    this.kingCalled = true;
    this.runner.kingCallers.add(HUMAN);
    void this.score(null);
  }
  /**
   * Rolls your Dice Block (a Battle Tower floor, Dec 6; chess tower-dice.ts): on your turn once its clock runs, not while the King strikes or
   * Dash's beats hold the clock, once a floor, never in check (the runner's rollDice draws it from the floor's dice seed, the server's, and
   * keeps it). Your turn as dealt is set aside (its clock, the bots' progress, the hints), the game is kept with the roll in it (a reload
   * lands it, never rolls again), and the round begins again: the roll lands as its step (stepTurn), then your turn is dealt afresh.
   */
  rollDice() {
    if (!this.itemNow() || !this.runner.rollDice(HUMAN)) return;
    this.dealAgain();
  }
  /**
   * Uses an item of yours from the God King's menu (a Battle Tower floor, v2, Dec 7; chess tower-uses.ts), when a roll could be made: Extra
   * Strike strikes as he does (callStrike, free); any other is kept used and the turn begins again with it in, as after a roll.
   */
  useItem(item: string) {
    if (!this.itemNow()) return;
    if (item === "extra-strike") return this.callStrike(true);
    if (item === CRYSTAL_BALL) return this.useCrystalBall();
    if (!this.runner.useTowerItem(HUMAN, item, HUMAN)) return;
    this.dealAgain();
  }
  /**
   * The Crystal Ball (a Battle Tower floor, v2, Dec 7, phase C): the server is asked first, with the board's ply (the floor's tower.ts
   * FloorPlay.askBall: it spends it once a floor), and only on its yes is it kept used for your move (the runner's useTowerItem: helped, so
   * no best-move ticket) and the engine's 3 best moves shown, as a power-up's (`ballHint`: never a power-up spent). Its yes after your move
   * went in keeps it used on that move, nothing shown. A no, or no answer: nothing shown and nothing kept, and the God King says it can't
   * be used now (`ballNo`), so a tap never does nothing. The clock never stops.
   */
  private useCrystalBall() {
    const board = this.runner.boardOf(HUMAN);
    const at = this.runner.boss?.crowdMoves;
    if (this.phase.kind !== "play" || this.hint || this.ballAsking || !board || at === undefined) return;
    const no = () => kingSay("ballNo", `ball-no:${at}:${Date.now()}`);
    if (!this.tower || this.runner.useRefusal(HUMAN, CRYSTAL_BALL, false, HUMAN)) return void no();
    const fen = board.fen;
    this.ballAsking = true;
    void this.tower.askBall(board.history.length).catch(() => false).then((yes) => {
      this.ballAsking = false;
      if (this.stopped) return;
      if (!yes) return void no();
      const now = this.phase.kind === "play" && this.phase.board.fen === fen && !this.scored && this.runner.boss?.crowdMoves === at;
      if (!this.runner.useTowerItem(HUMAN, CRYSTAL_BALL, HUMAN, now ? undefined : at)) return;
      if (now) {
        this.ballHint = true;
        this.showHints();
      }
      this.keep();
      this.emit();
    });
  }
  /** A Crystal Ball's ask on its way to the server (useCrystalBall): one at a time. */
  private ballAsking = false;
  /** This turn's hints are the Crystal Ball's (useCrystalBall), never a power-up's: no power-up is spent with your move. */
  private ballHint = false;
  /** Your turn on its clock, with nothing holding it (the King's strike, Dash's beats): an item can be used or rolled now. */
  private itemNow(): boolean {
    const now = Date.now();
    if (this.phase.kind !== "play" || !this.runner?.boss || this.kingCalled || this.darkPlays || this.stopped || now < this.playStartedAt - 300) return false;
    return !((this.frozen && now < this.frozen.until) || this.stallHolding(now) || this.stallBeatOn(now));
  }
  /**
   * Your turn as dealt set aside (its clock, the bots' progress, the hints), and the round begun again: an item's or roll's step, then your
   * turn. The time you'd spent on it comes off your bank first (the runner's chargeTurn), so a used item never gives it back.
   */
  private dealAgain() {
    // (A demo's clock stands still, so there's nothing to charge.)
    if (this.phase.kind === "play" && !this.demo) {
      const now = Date.now();
      this.runner.chargeTurn(Math.min(Math.max(0, now - this.playStartedAt - this.frozenMs(now)), this.phase.allowedMs));
    }
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.frozen = null;
    this.clearStall();
    this.hint = null;
    this.ballHint = false;
    this.live = null;
    this.darkNote = null;
    this.progress.reset();
    this.nextRound();
  }
  private callStrike(free = false) {
    const phase = this.phase;
    if (phase.kind !== "play" || (phase.strike?.mine && (!free || phase.strike.at)) || Date.now() < this.playStartedAt - 300) return;
    // (Not during Dash's stall beat: his skit has the clock stopped. One still to come waits for a later move: StallPlan.)
    if (this.stallBeatOn(Date.now())) return;
    // (`free`: the Battle Tower's Extra Strike (v2), his Strike with no charge, used up as it strikes.)
    const { struck, calls } = free ? { struck: this.runner.useTowerItem(HUMAN, "extra-strike", HUMAN), calls: 1 } : this.runner.callStrike(HUMAN);
    if (free && !struck) return;
    const needed = Math.floor((this.runner.groups.values().next().value?.length ?? 1) / 2) + 1;
    if (!struck) return this.set({ ...phase, strike: { calls, needed, mine: true } });
    const ms = kingStrikeMs(this.settings);
    const at = Date.now();
    this.frozen = { at, until: at + ms };
    this.cancelStall();
    this.progress.postpone(ms);
    if (this.live) for (const [id, t] of Object.entries(this.live.times)) if (this.live.startsAt + t > at) this.live.times[id] = t + ms;
    const deadline = phase.deadline + (this.demo ? 0 : ms);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.timeUp(), deadline - at + this.settings.lateGraceMs);
    this.set({ ...phase, deadline, strike: { calls, needed, mine: true, at, until: at + ms } });
  }
  /** Hollow's dark: how your last attempt into the dark went this turn. */
  darkNote: DarkNote | null = null;
  /** The dark is playing your move (pickTurn), or your last bulb is out: nothing of yours is taken, or its move would come a turn late. */
  private get darkPlays(): boolean {
    return !!this.darkNote?.forced || !!this.darkNote?.blackout;
  }
  /**
   * Hollow's dark: a move attempt touching a dark square, judged here as the server would: a legal move is your pick;
   * an illegal one costs points and you pick again, until your last try ends the turn as a miss.
   */
  darkTry(move: string) {
    if (this.phase.kind !== "play" || !this.runner.boss || Date.now() < this.playStartedAt - 300) return;
    if (this.frozen && Date.now() < this.frozen.until) return; // While the King strikes.
    if (this.stallHolding(Date.now())) return; // While Dash's fake move is on the board.
    if (this.darkPlays) return;
    if (this.offScript(move) && !this.demo?.tries?.includes(move)) return;
    const out = this.runner.darkTry(HUMAN, move);
    if (out.kind === "move") {
      this.darkNote = null;
      return this.submit(out.move);
    }
    if (out.kind === "refused") return;
    this.darkNote = { move, at: Date.now(), tries: out.tries, out: out.out, ...(out.bulbs !== undefined ? { bulbs: out.bulbs } : {}), ...(out.forced ? { forced: true } : {}), ...(out.blackout ? { blackout: true } : {}) };
    // Boss alone, his bulbs (Nov 5): the 3rd and 7th out, the dark plays your move (his step as the crowd picks); the last, the battle is his.
    if (out.forced) return void this.pickTurn();
    if (out.blackout) return this.blackoutTurn();
    // (Your turn, though no move went in: XP's minimum counts it, as the match room does online. Nov 21.)
    if (out.out) return void this.score(null, true);
    // (Kept as it shows, so a reload mid-turn has the same bulbs out (Nov 20); the dark's move due and the blackout too: a rejoin plays
    // them, playRound and stageComplete.)
    this.emit();
  }

  /**
   * A step picks your move (BossRules.steps, as the crowd picks: the dark's, Boss alone, the 3rd or 7th bulb out): your clock stops, the
   * dark flashes over the board and he says so (DARK_FORCED), the rules pick a bad move (playStep: darkForcedMoveFrom, on this device's
   * engine; no engine answer, its fallback), and it's played as your move. Nothing else is taken meanwhile (the turn's only move is its).
   * `rejoined`: a kept game back as it flashed: its note shows again.
   */
  private async pickTurn(rejoined = false) {
    if (rejoined) this.darkNote = { move: "", at: Date.now(), tries: this.runner.darkTries()[HUMAN] ?? 0, out: true, forced: true };
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const started = Date.now();
    this.emit();
    const move = ((await this.runner.playStep(this.engines, "crowdPick"))?.result as string | undefined) ?? "";
    const wait = DARK_FORCED.ms - (Date.now() - started);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (this.stopped || this.phase.kind !== "play") return;
    void this.score(move);
  }

  /** The last bulb went out (Boss alone): the screen goes black (BLACKOUT), then the battle ends as his. */
  private blackoutTurn() {
    if (this.timer) clearTimeout(this.timer);
    this.emit();
    this.nextRoundIn(BLACKOUT.ms);
  }

  // ---------------- His battle's steps (BossRules.steps: the runner's nextStep, playStep, applyStep and stepShowMs) ----------------

  /**
   * A step of his battle that isn't timed (a bounce, Alfil's, the Carrot Patch's cast, a Repaint, a watering, a hop, the queen lock, his
   * extra move, the funhouse...): he gets ready (thinking: your queen banner first, if your move took his queen; at his turn's start,
   * his turn's hold, once: turnThinkMs, as online) while this device's engines answer it
   * (playStep; no engine answer: its fallback, as online), then it plays out (nobody's clock runs) for as long as it shows (stepShowMs:
   * its moment, or his turn's show when it was his whole turn, your turn's moments before your clock starts), then the battle goes on:
   * his next step or his move, or your turn. One that's the crowd's move (the funhouse, BossStep.crowdMove) has no thinking: nobody sees
   * him think over it. One as your turn begins that came to nothing (his extra move skipped) goes straight on to your turn. `kept`:
   * resumed in its thinking (Birdie's moments at his turn's start: KeptGame.moment), on from the time kept.
   */
  private async stepTurn(due: DueStep, kept?: KeptGame["moment"]) {
    const hisTurn = due.when === "hisTurn" && !due.step.crowdMove;
    const held = hisTurn ? this.turnThinkMs(kept) : 0;
    const snap = this.bossSnapshot();
    if (!due.step.crowdMove) this.set({ kind: "boss", boss: snap, until: 0, thinking: true });
    // (The Dice Block's roll lands with no thinking of his: only its engines' time, the cube hovering meanwhile.)
    const think = due.step.crowdMove || due.kind === DICE_STEP ? 0 : hisTurn ? held : bossThinkMs(snap);
    const play = this.runner.playStep(this.engines, due.when);
    const [done] = think ? await Promise.all([play, new Promise((r) => setTimeout(r, think))]) : [await play];
    if (this.stopped) return;
    if (!done || (done.result == null && done.when !== "hisTurn")) return this.nextRound();
    const showMs = this.runner.stepShowMs(done, this.alone);
    this.set({ kind: "boss", boss: this.bossSnapshot(), until: Date.now() + showMs });
    this.nextRoundIn(showMs);
  }

  /** The timed step on (its verdict to come): the one its screen's verdicts land on (applyStep), and whether it's still due. */
  private timed: DueStep | null = null;

  /**
   * A timed step (BossStep.timed: nobody's clock runs, each person answers on its clock; its verdict through applyStep): begun here
   * (startStep: what it sets up as it starts, Lights out's rounds), unless carried on from a kept game (`kept`: the time into it, your
   * inputs), then played on its screen, by the input each person gives: your taps (Lights out), your placements (the Rush), your vote
   * (the Dodge).
   */
  private timedTurn(due: DueStep, kept?: KeptGame["moment"]) {
    this.timed = due;
    if (!kept) this.runner.startStep();
    const screens: Record<TimedStep["inputs"], (kept?: KeptGame["moment"]) => void> = {
      misses: (k) => this.lightsOutTurn(k),
      placements: (k) => this.rushTurn(k),
      square: (k) => this.dodgeTurn(k),
      taps: (k) => this.stackTurn(k),
    };
    screens[due.step.timed!.inputs](kept);
  }

  /** The timed step on is still due: its verdict hasn't landed yet (each round's, the Dodge's). */
  private timedDue(): boolean {
    return !!this.timed && this.runner.nextStep()?.step === this.timed.step;
  }

  /**
   * Lands the timed step's verdict on your inputs, while you're in (applyStep; out, nobody's: the bots' from the seed, as online). Solo's
   * `only`, you: a verdict that counts only the person at the screen in solo reads it (the Rush's: no bots and no mean; Eric, Nov 8).
   */
  private timedVerdict(mine: Readonly<Record<string, unknown>>) {
    this.runner.applyStep(this.you.alive ? mine : {}, this.timed?.kind, undefined, this.you.alive ? HUMAN : undefined);
  }

  // ---------------- Hollow's Lights out ----------------

  /** Lights out in progress: when it began, how many rounds are over, your taps round by round. */
  private lights: { key: string; at: number; ended: number; endedAt: number[]; taps: string[][]; tapAt: number[][] } | null = null;

  /** The test's beats, with the rounds over so far (when each ended). */
  private lightsTimeline() {
    const test = this.runner.state.boss!.powers!.lightsOut!;
    return lightsOutTimeline(test.rounds.map((r, i) => ({ ms: r.ms, endedAt: this.lights?.endedAt[i] })), this.settings.lateGraceMs);
  }
  /** When the round on is over (ms from the test's start): you're done, by your tries or your own time (as online). */
  private lightsRoundEnd(): number {
    const l = this.lights!;
    const k = l.ended;
    const pieces = this.runner.state.boss!.powers!.lightsOut!.rounds[k]!.pieces.length;
    return lightsRoundEnd(this.lightsTimeline().rounds[k]!, pieces, this.you.alive ? [l.tapAt[k] ?? []] : [], this.settings.lateGraceMs);
  }

  /**
   * At the start of his turn (the clocks stopped; its test in the state from its start, timedTurn's startStep): the rounds, timed here
   * as the server times them online. `kept`: resumed during it (KeptGame.moment): on from the time kept, its rounds over and your taps as
   * they were, never started again with its answers seen.
   */
  private lightsOutTurn(kept?: KeptGame["moment"]) {
    const test = this.runner.state.boss!.powers!.lightsOut!;
    const at = Date.now() - (kept?.ms ?? 0);
    const mine = (kept?.mine ?? {}) as { endedAt?: unknown; taps?: unknown; tapAt?: unknown };
    const list = <T>(v: unknown, ok: (x: unknown) => x is T): T[] => (Array.isArray(v) ? v.filter(ok) : []);
    const endedAt = list(mine.endedAt, (x): x is number => typeof x === "number" && Number.isFinite(x)).slice(0, test.rounds.length);
    const taps = test.rounds.map((_, i) => list(Array.isArray(mine.taps) ? mine.taps[i] : null, (x): x is string => typeof x === "string"));
    const tapAt = test.rounds.map((_, i) => list(Array.isArray(mine.tapAt) ? mine.tapAt[i] : null, (x): x is number => typeof x === "number" && Number.isFinite(x)));
    this.lights = { key: `l-${at}`, at, ended: endedAt.length, endedAt, taps, tapAt };
    this.showLights();
    this.armLights();
  }
  private armLights() {
    const l = this.lights!;
    if (this.timer) clearTimeout(this.timer);
    const tl = this.lightsTimeline();
    this.timer = setTimeout(() => this.lightsStep(), l.at + (l.ended < tl.rounds.length ? this.lightsRoundEnd() : tl.total) - Date.now());
  }
  /** A round is over (its answers show), or the lights are back: each piece you missed costs; then his move. */
  private lightsStep() {
    const l = this.lights;
    if (!l) return;
    const test = this.runner.state.boss!.powers!.lightsOut!;
    if (l.ended < test.rounds.length) {
      const end = this.lightsRoundEnd();
      if (Date.now() < l.at + end) return this.armLights();
      l.endedAt.push(Math.max(end, Date.now() - l.at));
      l.ended++;
      this.showLights();
      return this.armLights();
    }
    const missed = this.lightsMine().reduce((n, r, i) => n + test.rounds[i]!.pieces.length - r.found.length, 0);
    this.timedVerdict({ [HUMAN]: missed });
    this.lights = null;
    this.timed = null;
    this.nextRound();
  }

  /** Your taps in Lights out, judged round by round. */
  private lightsMine(): { found: string[]; wrong: string[]; used: number }[] {
    const test = this.runner.boss?.powers ? this.runner.state.boss?.powers?.lightsOut : null;
    if (!test || !this.lights) return [];
    const fen = this.runner.boards.get(this.runner.state.boards[0]!)!.fen;
    const side = this.runner.state.boss!.crowdSide === "w" ? "b" : "w";
    return test.rounds.map((r, i) => {
      const j = judgeTaps(r, fen, side, this.lights!.taps[i] ?? []);
      return { found: j.found, wrong: j.wrong, used: j.used };
    });
  }

  private showLights() {
    const l = this.lights!;
    const test = this.runner.state.boss!.powers!.lightsOut!;
    const mine = this.lightsMine();
    const lights: LightsView = {
      key: l.key,
      at: l.at,
      rounds: test.rounds.map((r, i) => ({ pieces: r.pieces, targets: r.targets, ms: r.ms, ...(i < l.ended ? { answers: r.answers, endedAt: l.endedAt[i] } : {}) })),
      mine,
      // The crowd's count (you, and any bots as each round ends), worked out here as the server does online.
      crowd: this.runner.lightsTally(this.you.alive ? { [HUMAN]: mine } : {}, l.ended),
    };
    this.set({ kind: "boss", boss: this.bossSnapshot(), until: 0, lights });
  }

  // ---------------- Chandy's Dodge ----------------

  /** Dodge on (your turn waits for it): its key, when it began, the round on and your vote in it. */
  private dodge: { key: string; at: number; round: number; mine?: string } | null = null;

  /**
   * As your turn begins: the scope-in, the warning volley, then three rounds of the vote, each closed here as the server closes them online.
   * `kept`: resumed mid-Dodge (KeptGame.moment): on from the time kept, the rounds closed by then kept too (dodgeStep), so the round on
   * goes on where it was (its teleports shown so far, its vote with only its own time left, your vote in it kept), never reopened with
   * its answers known (the review of #885, I3; the delta review, D2; every teleport kept as it shows: the third review, E1). Mid-Dodge with
   * no time kept (it hadn't shown yet): the round due, as it opens. From your mate (Eric, Nov 26): its start after his opening
   * (dodgeLeadMs); kept in the opening (its time kept as 0: momentNow), on from the Dodge's own start.
   */
  private dodgeTurn(kept?: KeptGame["moment"]) {
    if (this.timer) clearTimeout(this.timer);
    const full = this.runner.state.boss?.powers?.chandy?.dodge;
    const done = full?.results.length ?? 0;
    const at = Date.now() - (kept ? kept.ms : done ? (dodgeTimeline().rounds[done]?.openAt ?? 0) : -dodgeLeadMs(full));
    const mine = typeof kept?.mine === "string" && full && dodgeArena(full.center).includes(kept.mine) ? kept.mine : undefined;
    this.dodge = { key: `d-${at}`, at, round: done, ...(mine ? { mine } : {}) };
    this.showDodge();
    this.armDodge();
  }
  private showDodge() {
    const d = this.dodge!;
    this.set({ kind: "boss", boss: this.bossSnapshot(), until: 0, dodge: { key: d.key, at: d.at, round: d.round, votes: d.mine ? { [d.mine]: 1 } : {}, ...(d.mine ? { mine: d.mine } : {}) } });
  }
  private armDodge() {
    const d = this.dodge!;
    const full = this.runner.state.boss?.powers?.chandy?.dodge;
    const tl = dodgeTimeline();
    if (this.timer) clearTimeout(this.timer);
    const due = !full || dodgeOver(full) ? d.at + (full ? dodgeEndAt(full) : tl.rounds[0]!.end) : d.at + tl.rounds[full.results.length]!.closeAt;
    this.timer = setTimeout(() => this.dodgeStep(), Math.max(0, due - Date.now()));
  }
  /** A round closes (your vote, or a square from the seed; in a Solo raid the bots' too), or (over) on with the battle. */
  private dodgeStep() {
    const d = this.dodge;
    const full = this.runner.state.boss?.powers?.chandy?.dodge;
    if (!d || !full || this.stopped) return;
    if (!dodgeOver(full)) {
      this.timedVerdict(d.mine ? { [HUMAN]: d.mine } : {});
      d.round++;
      d.mine = undefined;
      // (Each round kept as it closes, by the update that shows it, with the time into the Dodge (D2), so a reload plays on from here
      // (I3). The losing hit too: the battle's result comes only after his kill (finishBossBattle), so a rejoin goes to that loss.)
      this.showDodge();
      return this.armDodge();
    }
    this.dodge = null;
    this.timed = null;
    this.nextRound();
  }
  /** Dodge: your vote in the round on, while its vote is open (as the server counts it online). */
  dodgeVote(square: string) {
    const d = this.dodge;
    const full = this.runner.state.boss?.powers?.chandy?.dodge;
    if (!d || !full || dodgeOver(full) || this.phase.kind !== "boss" || !this.phase.dodge || !this.you.alive || !dodgeArena(full.center).includes(square)) return;
    const r = dodgeTimeline().rounds[d.round]!;
    const t = Date.now() - d.at;
    if (t < r.voteAt - 300 || t > r.voteEnd) return;
    d.mine = square;
    this.showDodge();
  }

  // ---------------- Boingo's tower ----------------

  /** His tower on (your turn waits for it): its key, when it began, your taps so far, and once judged, when. */
  private stack: StackView | null = null;
  /** The test switch's taps still to come (?stack=N: your run played for you). */
  private stackAuto: ReturnType<typeof setTimeout> | null = null;

  /**
   * As your turn begins: the pieces fade off, the rows slide one by one and each tap stops one (stackTap), until a miss, the top or a
   * row's time out; the tower holds a beat, then the verdict on your run (applyStep: yours alone), the pieces back and his moment, then
   * your turn. `kept`: resumed during it (KeptGame.moment): on from the time kept, your taps as they were, never from its start again.
   * Out of the battle, you watch: no run of yours, and nobody's (as online with nobody tapping): nothing happens.
   */
  private stackTurn(kept?: KeptGame["moment"]) {
    if (this.timer) clearTimeout(this.timer);
    const at = Date.now() - (kept?.ms ?? 0);
    const mine = (kept?.mine ?? {}) as { taps?: unknown };
    const taps = Array.isArray(mine.taps) && stackRun(mine.taps).ok ? (mine.taps as number[]) : [];
    this.stack = { key: `s-${at}`, at, taps, play: this.you.alive };
    this.showStack();
    this.armStack();
    this.autoStack();
  }
  private showStack() {
    const s = this.stack!;
    this.set({ kind: "boss", boss: this.bossSnapshot(), until: s.doneAt === undefined ? 0 : s.doneAt + this.stackShowMs(), stack: { ...s, taps: [...s.taps] } });
  }
  /** After the verdict: the pieces back, then his moment (none when nobody played). */
  private stackShowMs(): number {
    const done = this.runner.state.boss?.powers?.stack?.done;
    return BOSS_POWERS.boingoStack.outroMs + (done && done.outcome !== "none" ? BOSS_POWERS.boingoStack.resultMs : 0);
  }
  /** The next beat: the verdict a hold after your run ends (it ends sooner with a tap that misses), or (judged) on with the battle. */
  private armStack() {
    const s = this.stack!;
    if (this.timer) clearTimeout(this.timer);
    const due = s.doneAt !== undefined ? s.doneAt + this.stackShowMs() : s.at + stackEndMs(s.taps) + BOSS_POWERS.boingoStack.holdMs;
    this.timer = setTimeout(() => this.stackStep(), Math.max(0, due - Date.now()));
  }
  private stackStep() {
    const s = this.stack;
    if (!s || this.stopped) return;
    if (s.doneAt === undefined) {
      if (Date.now() < s.at + stackEndMs(s.taps) + BOSS_POWERS.boingoStack.holdMs) return this.armStack();
      // (Solo: your run alone; out of the battle, nobody's.)
      if (this.timedDue()) this.timedVerdict(s.play ? { [HUMAN]: s.taps } : {});
      s.doneAt = Date.now();
      this.showStack();
      return this.armStack();
    }
    this.stack = null;
    this.timed = null;
    this.nextRound();
  }
  /** Boingo's tower: your tap stops the row sliding now (`at`: the tap's own time), while it slides. */
  stackTap(at: number = Date.now()) {
    const s = this.stack;
    if (!s || !s.play || s.doneAt !== undefined || this.phase.kind !== "boss" || !this.phase.stack) return;
    const t = stackTapMs(s.taps, at - s.at);
    if (t === null) return;
    s.taps = [...s.taps, t];
    // (Kept as it's shown, so a reload goes on from this tap.)
    this.showStack();
    this.armStack();
  }
  /** The test switch (?stack=N): each of the run's taps as its row reaches its column. */
  private autoStack() {
    if (this.stackAuto) clearTimeout(this.stackAuto);
    this.stackAuto = null;
    const s = this.stack;
    const n = this.settings.bossStackTest;
    if (!s || n === undefined || !s.play || !stackSliding(s.taps)) return;
    const k = s.taps.length;
    const want = stackTapsFor(n)[k];
    if (want === undefined) return;
    const start = s.at + stackEndMs(s.taps) - BOSS_POWERS.boingoStack.rowMs;
    this.stackAuto = setTimeout(() => {
      this.stackAuto = null;
      if (this.stack !== s) return;
      this.stackTap(start + want);
      this.autoStack();
    }, Math.max(0, start + want - Date.now()));
  }

  // ---------------- Dash's Scramble Rush ----------------

  /** The Rush on (your turn waits for it): its key, when it began, your placements so far. */
  private rush: RushView | null = null;

  /**
   * As your turn begins: the countdown and his sweep, his line and the God King's, your ten seconds; timed here as online. `kept`: resumed
   * during it (KeptGame.moment): on from the time kept, your placements as they were, never from its countdown again with his sweep seen.
   */
  private rushTurn(kept?: KeptGame["moment"]) {
    if (this.timer) clearTimeout(this.timer);
    const at = Date.now() - (kept?.ms ?? 0);
    const mine = (kept?.mine ?? {}) as { places?: unknown; moved?: unknown };
    this.rush = { key: `r-${at}`, at, places: record(mine.places, (v): v is string => typeof v === "string"), moved: record(mine.moved, (v): v is number => Number.isInteger(v)) };
    this.showRush();
    this.timer = setTimeout(() => this.rushStep(), Math.max(0, at + rushTimeline().placeUntil - Date.now()));
  }
  private showRush() {
    const r = this.rush!;
    this.set({ kind: "boss", boss: this.bossSnapshot(), until: 0, rush: { ...r, places: { ...r.places }, moved: { ...r.moved } } });
  }
  /** Time's up: your placements judged (rushJudge), the board as it was and the verdict; then his extra move, or your turn. */
  private rushStep() {
    const r = this.rush;
    if (!r || this.stopped) return;
    if (this.timedDue()) {
      // (Solo: only your own put-back counts, no bots and no mean; Eric, Nov 8. Out of the battle: the bots' as online.)
      this.timedVerdict({ [HUMAN]: r.places });
      this.showRush();
      this.timer = setTimeout(() => this.rushStep(), Math.max(0, r.at + rushTimeline().total - Date.now()));
      return;
    }
    this.rush = null;
    this.timed = null;
    this.nextRound();
  }
  /** The Rush: you put the swept piece from `from` on `to` (a free square), while your ten seconds are on, each at most movesPerPiece times. */
  rushPlace(from: string, to: string) {
    const r = this.rush;
    const rush = this.runner.state.boss?.powers?.dash?.rush;
    if (!r || !rush || rush.correct !== undefined || this.phase.kind !== "boss" || !this.phase.rush || !this.you.alive) return;
    const t = Date.now() - r.at;
    const tl = rushTimeline();
    if (t < tl.placeAt - 300 || t > tl.placeUntil || rushMovesLeft(r.moved, from) <= 0) return;
    const places = { ...r.places, [from]: to };
    if (rushSquares(this.runner.boards.get(this.runner.state.boards[0]!)!.fen, rush, places).get(from) !== to) return;
    const kept = rushKeep(rush, r.places, r.moved, places);
    r.places = kept.places;
    r.moved = kept.moved;
    this.showRush();
  }

  /** Lights out: a tap in the round on, while it's open for you (each tap gives you a second more; one try a piece). */
  lightsTap(square: string) {
    const l = this.lights;
    const test = this.runner.state.boss?.powers?.lightsOut;
    if (!l || !test || this.phase.kind !== "boss" || !this.phase.lights || !this.you.alive) return;
    const k = l.ended;
    const r = this.lightsTimeline().rounds[k];
    const taps = l.taps[k];
    if (!r || !taps || taps.includes(square) || taps.length >= test.rounds[k]!.pieces.length) return;
    const t = Date.now() - l.at;
    if (t < r.at - 300 || t > lightsDeadline(r, taps.length) + this.settings.lateGraceMs) return;
    taps.push(square);
    l.tapAt[k]!.push(t);
    this.showLights();
    // Your last try ends the round at once (as online, once everyone's done); otherwise it now ends later.
    if (this.lightsRoundEnd() <= t) return this.lightsStep();
    this.armLights();
  }

  /** Testing, admins in any boss battle (Boss alone, a Battle Tower floor): the 🏆 shows, "Win this match" ("Win this form" against the Hidden Boss; winFormAllowed). */
  get winFormShown(): boolean {
    return !this.demo && winFormAllowed(!!this.runner?.boss);
  }
  get winFormArmed(): boolean {
    return this.phase.kind === "simul" ? !!this.phase2?.winNext : !!this.runner?.bossForceWin;
  }
  /**
   * "Win this match" (Nov 20, Eric's tower test; the Hidden Boss's "Win this form", Nov 13): your next move beats the boss (or the
   * floor's bosses), the same end a mate takes (the runner's bossForceWin: the result, its XP, a tower floor's write and the elevator
   * up follow as for real; against the Hidden Boss his fall, the phase change and its music); in his phase 2, your next move wins
   * every board and the result plays.
   */
  winForm() {
    if (!this.winFormShown || this.stopped) return;
    if (this.phase.kind === "simul") {
      if (!this.phase2 || !this.phase2Playing || this.phase2.outcome.decided) return;
      this.phase2.winNext = true;
    } else {
      if (this.phase.kind === "phaseChange" || this.runner.boss?.result) return;
      this.runner.bossForceWin = true;
    }
    this.emit();
  }

  /**
   * Testing, e2e only (helpers.ts' endBattle; no button, nothing a player can reach): your next move ends the battle with `result`, the
   * same end a mate takes. "crowd" is the 🏆's win (winForm); "boss" (a loss) and "draw" set the runner's bossForceEnd. Behind the 🏆's
   * guard (winFormShown: an admin in a boss battle); not in the Hidden Boss's phase 2 or his phase change.
   */
  forceEnd(result: "crowd" | "boss" | "draw") {
    if (result === "crowd") return this.winForm();
    if (!this.winFormShown || this.stopped || this.phase.kind === "simul" || this.phase.kind === "phaseChange" || this.runner.boss?.result) return;
    this.runner.bossForceEnd = result;
    this.emit();
  }

  /** A demo (solo-demo.ts): no testing button shows. */
  get scripted(): boolean {
    return !!this.demo;
  }
  /** Testing, admins in Boss alone: the "Engine move" button shows (see engineMoveAllowed). */
  get engineMoveShown(): boolean {
    return !this.demo && !!this.runner?.boss && engineMoveAllowed(this.settings.raid && !this.raidBots);
  }
  /** The engine's move is being searched (the button waits, so a double tap sends one move). */
  engineThinking = false;
  /**
   * Testing, admins in Boss alone: Stockfish's best move played as your own, through the normal move path (clocks,
   * the boss's reply and powers as usual). Its own search (Nov 2): Stockfish at full strength, one line, engineMoveNodes, over the
   * moves this turn allows (runner.engineBest); before, the power-up hints' search.
   */
  engineMove() {
    // (The Hidden Boss's phase 2: your board, its Chess960 position, on this device's engine; then your move as usual.)
    if (this.phase.kind === "simul") return this.engineMove960();
    if (!this.engineMoveShown || this.engineThinking || this.phase.kind !== "play") return;
    if (Date.now() < this.playStartedAt - 300) return;
    const fen = this.phase.board.fen;
    this.engineThinking = true;
    this.emit();
    // (Stockfish at full strength, its own search: never Maia's move, never the boss's brain. Eric, Nov 2.)
    void this.runner
      .engineBest(fen, BOSS_POWERS.engineMoveNodes)
      .catch(() => null)
      .then((best) => {
        this.engineThinking = false;
        if (best && !this.stopped && this.phase.kind === "play" && this.phase.board.fen === fen) this.submit(best);
        else this.emit();
      });
  }

  /** Engine move on your phase 2 board: Stockfish's best (UCI_Chess960 on for the position), played as your move. */
  private engineMove960() {
    const b = this.phase2?.board(0);
    if (!this.engineMoveShown || this.engineThinking || !this.phase2Playing || !b || b.result || b.turnAt === null) return;
    const fen = b.board.fen;
    this.engineThinking = true;
    this.emit();
    void this.engines[this.engines.length - 1]!
      .topMoves(fen, 1)
      .catch(() => [])
      .then((top) => {
        this.engineThinking = false;
        const best = top[0]?.move;
        if (best && !this.stopped && this.phase2?.board(0)?.board.fen === fen) this.simulMove(0, best);
        this.emit();
      });
  }

  /** Testing (admins): the boss's ultimate as the next crowd turn begins. */
  triggerUltimate() {
    if (this.demo) return;
    if (!BOSS_POWERS.ultimateTestButton || !adminTools()) return;
    // (The Hidden Boss's phase 2 has no ultimate since Nov 16: the trigger cuts one of your hearts now, the slash on demand.)
    if (this.phase.kind === "simul") return void (this.phase2Playing && this.phase2?.slash());
    if (!this.runner.triggerUltimate()) return;
    if (this.phase.kind === "boss" && this.phase.thinking) this.triggered = this.phase.boss.powers?.turn ?? null;
    this.emit();
  }
  /** The turn the trigger was last pressed in while he thought (bossOnScreen). */
  private triggered: number | null = null;
  get boss(): BossView | null {
    const v = this.runner?.bossView();
    const live = v ? { ...v, board: v.board } : null;
    // (While he thinks his move is often in the game already, held back until his moments have played, and the move list, his mood and the
    // dock gave it away. Online the server holds it. Dec 28, 2026-12-28-held-move.md.)
    const boss = bossOnScreen(this.phase, live, this.triggered);
    // (What its screens draw of a hidden rook, Smudgy's: camo.ts is told each time the view is made; his screen's own view told it already.)
    if (boss === live) trackCamo(boss);
    return boss;
  }
  private bossSnapshot(justKilled: string | null = null): BossView {
    const v = this.runner.bossView(justKilled)!;
    const boss = this.withBirdieAt({ ...v, board: v.board });
    trackCamo(boss);
    return boss;
  }

  /**
   * A boss raid alone: you against the boss, so the game flows like any chess site. Your move is simply played (no
   * reveal), the boss replies, and your clock starts as its move lands. Only the God King interrupts: his Last Stand,
   * or a move he plays for you.
   */
  private get alone(): boolean {
    return !!this.runner.boss && this.runner.alive().length === 1;
  }

  /**
   * Birdie's moments at the start of his turn (his train's ride, his fall timed to his music): when they began here, for crowd turn `turn`,
   * kept with the game while he thinks (`moment`) and shown in his view (BirdieView.turnAt), so a reload carries them on (as online).
   */
  private birdieAt: { turn: number; at: number } | null = null;
  /** When his turn's first thinking began (a step's or his move's), for that turn (turnHoldKey): his turn holds once from it. */
  private holdAt: { key: string; at: number } | null = null;

  /**
   * His thinking at his turn's start (a step's or his move's): how long it lasts at least (ms). His turn holds once (Nov 30, as the
   * server's thinkMinAt): its first thinking anchors it (Birdie's moments from there: birdieAt; `kept`, resumed that far into it) and
   * waits for every hold (bossTurnHoldMs, Grex's burn, your queen banner: bossThinkMs); a later one of the same turn (his move after a
   * bounce, a hop, Alfil's cast) waits only what's left of it. `move`: his move's (alone, with nothing to show, it has been thinking since
   * your move went in: scoring your move counts toward it).
   */
  private turnThinkMs(kept?: KeptGame["moment"], move = false): number {
    const v0 = this.runner.bossView()!;
    const key = turnHoldKey(v0);
    const later = this.holdAt?.key === key;
    if (!later) {
      const birdieMs = birdieTurnMs(v0);
      const into = birdieMs ? Math.max(0, Math.min(birdieMs, kept?.ms ?? 0)) : 0;
      this.holdAt = { key, at: Date.now() - into };
      this.birdieAt = birdieMs ? { turn: v0.powers?.turn ?? -1, at: this.holdAt.at } : null;
    }
    const since = Date.now() - this.holdAt!.at;
    const snap = this.bossSnapshot();
    // (Grex's fire has just burnt something, or Alfil's pieces came down early, or Moo's Full Moon came, or Folio folded a piece or
    // wrote its Revision: it plays out before the boss's move, or his step's.)
    const burnt = !later && fireShows(snap);
    const landed = bossTurnHoldMs(snap, snap, later ? since : 0);
    return bossThinkMs(snap, burnt, landed) - (move && this.alone && !burnt && !landed ? Date.now() - this.movedAt : 0) - (later ? 0 : since);
  }
  private withBirdieAt(boss: BossView): BossView {
    const at = this.birdieAt;
    const bd = boss.powers?.birdie;
    if (!at || !bd || boss.powers!.turn !== at.turn) return boss;
    const impact = birdieImpactMs(boss);
    return { ...boss, powers: { ...boss.powers!, birdie: { ...bd, turnAt: { ...at, ...(impact !== null ? { dropAt: at.at + impact } : {}) } } } };
  }

  /**
   * The boss's turn: it thinks (for a moment at least), then its move shows before the crowd picks again. `kept`: resumed while Birdie's
   * moments at its start played (KeptGame.moment): on from the time kept, his thinking that much shorter, never from their start again.
   */
  private async bossTurn(kept?: KeptGame["moment"]) {
    this.begun = true;
    // (His turn's hold, once: turnThinkMs.)
    const minThink = this.turnThinkMs(kept, true);
    this.set({ kind: "boss", boss: this.bossSnapshot(), until: 0, thinking: true });
    const thinkEnd = Date.now() + Math.max(0, minThink);
    // (Chandy's first capture: once the thinking's moments are done, the crosshair locks onto the piece he's about to take, then his
    // move shows; as the server holds the host's move.)
    const beforeShow = async (ms: number) => {
      await new Promise((r) => setTimeout(r, Math.max(0, thinkEnd - Date.now())));
      if (this.stopped || this.clockOut) return;
      this.set({ kind: "boss", boss: this.bossSnapshot(), until: 0, thinking: true });
      await new Promise((r) => setTimeout(r, ms));
    };
    // (Birdie's moments while he thinks: his reply asked for only near the hold's end, as a kept game holds it once played: a reload in his
    // fall's wait or cutscene carries them on, never skips to his move. BIRDIE_ULT.soloMoveLeadMs.)
    if (this.birdieAt) {
      await new Promise((r) => setTimeout(r, Math.max(0, thinkEnd - BIRDIE_ULT.soloMoveLeadMs - Date.now())));
      if (this.stopped) return;
    }
    await Promise.all([this.runner.playBoss(this.engines[0], beforeShow), new Promise((r) => setTimeout(r, Math.max(0, thinkEnd - Date.now())))]);
    // (His clock ran out while he thought: the battle ended there, matchClockOut.)
    if (this.stopped || this.clockOut) return;
    // As the turn passes to you, any power that comes with it (a freeze, a pie, the warning, the blizzard) plays out
    // before your clock starts.
    // (At a mate, the boss's attack on your king, if it has one: the result waits for it.)
    const view = this.runner.bossView();
    const showMs = bossTurnShowMs(view, this.alone);
    const until = Date.now() + showMs;
    this.set({ kind: "boss", boss: this.bossSnapshot(), until });
    this.nextRoundIn(showMs);
  }

  /**
   * As your turn begins: if Wrangler's showdown may follow before long (the rules' `scout`: from his move showdownFrom
   * while he has one left; or the test trigger), his scout searches line-ups of three pairs and two on this position (an
   * engine of its own) until his turn; else it stops.
   */
  private scoutShowdown() {
    if (this.demo) return;
    const v = this.runner.bossView();
    const p = v?.powers;
    const soon = !!p && (!!p.scout || !!p.ultNext);
    if (!v || v.id !== "pig" || !p || v.result || p.ultAt !== null || !soon) return void this.runner.showdownScout?.stop();
    this.runner.showdownScout ??= new ShowdownScout(() => ownEngine());
    this.runner.showdownScout.scout(v.board.fen, [3, 2]);
  }

  /**
   * The battle's one clock (Settings.bossMatchClockSeconds; the Abominable Snowman's fight on the device, Eric, Dec 21: "a timer that
   * never stops running"): started as the battle's first turn after his entrance begins (the runner's startMatchClock: kept with the
   * battle, so a kept battle's rejoin carries it on), the bank set to what it has left as each turn begins, and woken at its end.
   */
  private matchClock: ReturnType<typeof setTimeout> | null = null;
  /** The battle was lost on time at its one clock's end during his turn: his move still to come is never shown (bossTurn). */
  private clockOut = false;
  private armMatchClock() {
    const now = Date.now();
    const end = this.runner.startMatchClock(now);
    this.runner.syncMatchClock(now);
    if (end === null || this.matchClock || this.runner.boss?.result) return;
    this.matchClock = setTimeout(() => this.matchClockOut(), Math.max(0, end - now));
  }
  /**
   * The battle's one clock has run out. On your turn its own timer ends it (the turn's deadline is the clock's end; timeUp, with nothing
   * scored), and a move of yours being scored is played first; during his turn (his thinking, his move, a moment of his: phase `boss`) the battle ends now, his move
   * still to come never played (the runner's applyBossMove), and his scene plays (playRound).
   */
  private matchClockOut() {
    this.matchClock = null;
    if (this.stopped || !this.runner?.boss || this.runner.boss.result || this.phase.kind !== "boss") return;
    const end = this.runner.matchClockEndsAt();
    if (end !== null && Date.now() < end) return void (this.matchClock = setTimeout(() => this.matchClockOut(), end - Date.now()));
    this.matchClockEnd();
  }
  /** Lost on time at the battle's one clock's end: whatever was waiting is dropped, and his scene plays (playRound). */
  private matchClockEnd() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.clockOut = true;
    this.runner.syncMatchClock(Date.now());
    this.nextRound();
  }

  /** After a crowd move in the boss battle: the boss strikes when it's due. */
  private afterBossRound() {
    if (this.runner.bossKillDue()) {
      const victim = this.runner.bossKill();
      const until = Date.now() + BOSS_KILL_MS;
      this.set({ kind: "boss", boss: this.bossSnapshot(victim), until });
      this.nextRoundIn(BOSS_KILL_MS);
      return;
    }
    this.nextRound();
  }

  // ---------------- The Hidden Boss's phase 2 ----------------

  /** Testing (?phase=2): an admin's Hidden Boss starts at his phase change, skipping phase 1. */
  private phase2Jump = testParams().get("phase") === "2";
  /** Phase 2's boards (from the phase change on), and whether its clocks have started. */
  private phase2: Phase2Game | null = null;
  private phase2Playing = false;
  private phase2From = "";
  private simulCache: { state: unknown; playing: boolean; view: SimulView } | null = null;

  /**
   * Phase 1 won against the Hidden Boss: his phase 2 follows, alone (Boss alone) or in a solo Crowd's boss final you
   * fought in (Oct 14: the bots who reached it with you take the other boards). Never a Solo raid (49 bots, no boards for
   * them). (Out before the final, you never get here: the battle plays out without you.)
   */
  private phase2Due(): boolean {
    return phase2Follows({ bossId: this.runner.boss?.id, result: this.runner.boss?.result, raid: !!this.settings.raid, raidBots: this.raidBots, crowdFinal: !this.settings.raid && this.settings.mode === "crowd" });
  }

  /**
   * His phase change (PHASE_CHANGE, about 23 s; not skippable, like a boss's intro): his transformation by the book's light,
   * carrying on from his cutscene (the white-out, his final form, his first line), his leap and the split on the music's drop,
   * the book back in his hands, the shuffle, his leap back. The God King stays in his place, greyed (he says nothing in phase 2,
   * and can't be called). Phase 2's boards are set up now (each its own Chess960 start, from the battle's seed), so the
   * shuffle shows where they go; their clocks start after it, and a countdown on them (startSimul). `fromFall`: after phase 1's fall, whose mumbling carries
   * on into it.
   * `mates`: who fought phase 1 beside you (a solo Crowd's finalists), on the other boards; fresh bots for the rest.
   */
  private startPhaseChange(fromFall = false, mates: readonly { id: string; name: string }[] = []) {
    if (this.timer) clearTimeout(this.timer);
    this.begun = true;
    this.freeBrain();
    this.brainShown = adminTools();
    // (Phase 1's words are over: neither voice carries a line into the phase change. His were cleared as he fell, so his
    // mumbling goes on until his chant cuts in.)
    if (!fromFall) bossVoice.reset();
    resetKingSpeech();
    // (After his fall, at its planned moment, his cutscene's end, however late its timer fired: his music's switch was scheduled
    // ahead from it (music.ts, `then`), so the split and the drop keep one clock, as online's `at`. Dec 11.)
    const now = Date.now();
    const at = fromFall && this.cutsceneAt ? Math.min(now, this.cutsceneAt.until) : now;
    const seed = this.runner.state.boss?.powers?.seed ?? Math.floor(this.rng() * 2 ** 32);
    this.phase2From = this.runner.boards.get(this.runner.state.boards[0]!)!.fen;
    const bots = phase2Mates(mates, RECLUSE_PHASE2.boards, (n) => botRoster(this.rng, n, this.settings));
    this.phase2Names = new Map(bots.map((b) => [b.id, b.name]));
    const engines = this.engines;
    this.phase2 = new Phase2Game({
      players: [HUMAN, ...bots.map((b) => b.id)],
      numbers: phase2Numbers(seed),
      human: HUMAN,
      boss: engines[0]!,
      bots: engines[engines.length - 1]!,
      win: !!this.settings.bossWinTest,
      rng: this.rng,
      onChange: () => this.emit(),
      onResult: (b) => this.phase2Result(b.result!.winner),
      onSlash: (b) => this.phase2Slash(b),
      onDone: () => this.phase2Done(),
    });
    // (The slash's sound made ahead, off the page, before play begins.)
    warmSounds(["recluseSlash", "recluseSpark", "recluseArc"]);
    // Where he stands: empty while the board draws him (from the start, as in his cutscene), and once he's back he rests in
    // phase 2's idle. His final form from the white-out on, for the rest of the fight.
    setFigureRun(phaseChangeRun(at));
    setSuitAt(at + PHASE_CHANGE.whiteFull);
    // (The board cracks into four at `splitAt`: his music's drop is put there, music.ts.)
    this.set({ kind: "phaseChange", at, splitAt: at + PHASE_CHANGE.crackAt });
    this.timer = setTimeout(() => this.startSimul(), at + PHASE_CHANGE.total - now);
  }
  private phase2Names = new Map<string, string>();
  /** His fall, phase 2 to follow: who takes his boards (the scoreboard's, until the boards are set up: `standings`). */
  private phase2Seats: string[] = [];

  /**
   * Phase 2's boards, set: a countdown on every one first (PHASE_CHANGE.countdownMs; Eric, Oct 17: "you're going to be so
   * confused what's going on"), nothing running, nobody moving; then play.
   */
  private startSimul() {
    if (!this.phase2 || this.stopped) return;
    this.set({ kind: "simul", at: Date.now() + PHASE_CHANGE.countdownMs });
    // The countdown counts from the boards' first frame on screen: the four boards' first draw is one long frame (50 to
    // 120 ms on a busy computer), and counted from before it the 5 was up short of its second (889 to 974 ms measured).
    // docs/decisions/2026-10-28-two-flaky-tests.md.
    afterFirstFrame(() => {
      if (!this.phase2 || this.stopped || this.phase.kind !== "simul" || this.phase2Playing) return;
      this.set({ kind: "simul", at: Date.now() + PHASE_CHANGE.countdownMs });
      this.timer = setTimeout(() => this.startClocks(), PHASE_CHANGE.countdownMs);
    });
  }

  /** Phase 2's play: every clock starts. His line (the God King stays greyed in his place: he can't be called in phase 2). */
  private startClocks() {
    if (!this.phase2 || this.stopped) return;
    this.phase2Playing = true;
    this.set({ kind: "simul", at: Date.now() });
    this.phase2.start();
    const lines = RECLUSE_LINES.phase2;
    // (NORMAL: his ultimate's line, if it comes this soon, cuts in.)
    bossVoice.say(lines[Math.floor(this.rng() * lines.length)]!, "recluse:phase2", NORMAL);
  }

  private phase2Lines = { won: 0, lost: 0 };

  /** A heart cut (Eric, Nov 16): yours, the slash's sound and his line; a bot's, the slash on its board alone (Recluse2.tsx). */
  private phase2Slash(b: Phase2Board) {
    // (Which last line from the moment it came, not the match's random source: drawing from it would move everything drawn after.)
    if (b.player === HUMAN) cueSlash(b.hearts, `solo:${b.slashAt}`, b.slashAt ?? 0);
  }
  /** A board decided: his word on it (a draw: nothing). The board's own tag says won or lost; the God King says nothing. */
  private phase2Result(winner: "crowd" | "boss" | "draw") {
    if (winner === "draw" || this.phase2?.outcome.decided) return;
    const key = `recluse:p2:${winner}:${this.phase2Lines.won + this.phase2Lines.lost}`;
    if (winner === "boss") bossVoice.say(RECLUSE_LINES.boardWon[this.phase2Lines.lost++ % RECLUSE_LINES.boardWon.length]!, key, CRITICAL);
    else bossVoice.say(RECLUSE_LINES.boardLost[this.phase2Lines.won++ % RECLUSE_LINES.boardLost.length]!, key, CRITICAL);
  }

  /**
   * Every board decided: his reaction holds the boards (RECLUSE_PHASE2.endMs), then the result. Beaten: a placeholder
   * for his "super saiyan" transformation (the spellbook's glow and wind, from his phase 2 frames); he won: his laugh.
   */
  private phase2Done() {
    const o = this.phase2!.outcome;
    const now = Date.now();
    if (o.beaten) {
      setFigureRun({ since: now, anims: ["spellbook2"], loop: "spellLoop2" });
      bossVoice.say(RECLUSE_LINES.beaten2[Math.floor(this.rng() * RECLUSE_LINES.beaten2.length)]!, "recluse:p2:beaten", CRITICAL);
    } else {
      setFigureRun({ since: now, anims: ["laugh2"], loop: "idle2" });
      bossVoice.say(RECLUSE_LINES.victory[Math.floor(this.rng() * RECLUSE_LINES.victory.length)]!, "recluse:p2:victory", CRITICAL);
    }
    this.emit();
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.finishPhase2(), RECLUSE_PHASE2.endMs);
  }

  /**
   * The result: Victory only with every board won; else a defeat that says how many of the four were won. Your place
   * is the match's (alone, first of one; a solo Crowd's, your place in the crowd, from phase 1's end).
   */
  private finishPhase2() {
    // (Read while the phase is still phase 2's: your board as it ended, for the result's review.)
    const results = this.phase2Results();
    this.halt();
    this.phase = results;
    this.emit();
  }
  /** Phase 2's result as it stands: its boards' outcome, your board as it ended; your place phase 1's end's. */
  private phase2Results(): Results {
    const o = this.phase2?.outcome ?? { won: 0, of: RECLUSE_PHASE2.boards, beaten: false };
    const simulBoard = this.simul?.boards.find((b) => b.you);
    const top = this.runner.state.players.find((p) => p.placement === 1);
    return { kind: "results", placement: this.you.placement ?? 1, winner: top?.name ?? "", youWon: o.beaten, bossResult: o.beaten ? "crowd" : "boss", simul: { won: o.won, of: o.of }, ...(simulBoard ? { simulBoard } : {}) };
  }

  /** Your move on your board. */
  simulMove(boardId: number, move: string) {
    if (this.phase.kind !== "simul" || !this.phase2Playing) return;
    this.phase2?.move(boardId, move);
  }

  /** The Hidden Boss's cutscene, after his fall (its times, this device's). */
  private cutsceneAt: { at: number; until: number } | null = null;
  get cutscene(): { at: number; until: number } | null {
    return this.cutsceneAt;
  }

  get simul(): SimulView | null {
    const g = this.phase2;
    if (!g || (this.phase.kind !== "phaseChange" && this.phase.kind !== "simul")) return null;
    // (Built again only when the boards change: the screens read this every frame.)
    if (this.simulCache?.state === g.state && this.simulCache.playing === this.phase2Playing) return this.simulCache.view;
    const o = g.outcome;
    const view: SimulView = {
      from: this.phase2From,
      playing: this.phase2Playing,
      ...o,
      boards: g.state.boards.map((b) => ({
        id: b.id,
        you: b.player === HUMAN,
        name: b.player === HUMAN ? "You" : (this.phase2Names.get(b.player) ?? "Bot"),
        number: b.number,
        fen: b.board.fen,
        lastMove: b.board.lastMove,
        history: b.board.history,
        bases: b.board.bases,
        bankMs: b.bankMs,
        turnAt: this.phase2Playing ? b.turnAt : null,
        toMove: this.phase2Playing ? phase2ToMove(b) : null,
        result: b.result,
        hearts: b.hearts,
        slashAt: b.slashAt,
      })),
    };
    this.simulCache = { state: g.state, playing: this.phase2Playing, view };
    return view;
  }

  get bossNote(): string | null {
    const v = this.simul;
    if (!v) return null;
    // (Only what the title, "BOSS · phase 2", doesn't say: nothing in the phase change, then how many are won.)
    return v.playing ? t("boss.wonOf", { n: v.won, of: v.of }) : "";
  }

  /**
   * A resumed game's extras as kept (resume), until its first round is under way: that round plays them (your move still being scored,
   * the turn's time and power-up, the timed moment on), and every keep until then keeps them as they were (EN1).
   */
  private resumed: Extras | null = null;
  /** When a power's win at the start of his turn began to show (powerWinShowMs: Birdie's train on your king); null: not yet. */
  private winShownAt: number | null = null;

  /** A demo's scripted move on your turn, the only one it takes (null: not your turn, or no demo). */
  get scriptedMove(): string | null {
    return (this.phase.kind === "play" && this.script?.best(this.phase.board.fen)) || null;
  }
  private offScript(move: string): boolean {
    return !!this.demo && move !== this.scriptedMove && move !== this.demoBlunder;
  }
  /** A demo's bad move, on its turn until the champion has taken it back. */
  private get demoBlunder(): string | null {
    const bad = this.demo?.blunder;
    return bad && !this.runner.state.boss?.lastStand && this.runner.boardOf(HUMAN)?.history.length === bad.ply ? bad.move : null;
  }
  /** A demo turns Hollow's dark off: every square shows, and a champion can save you (chess hollow.ts `altersBoard`). */
  demoLight(): void {
    const { state } = this.runner;
    if (!this.demo || !state.boss?.powers) return;
    state.boss = { ...state.boss, powers: { ...state.boss.powers, dark: [] } };
    this.emit();
  }

  /** What the battle does next, for a demo's `wait`. */
  private demoNext(): DemoNext {
    if (!this.bossIntroDone) return "intro";
    if (this.runner.isOver() || this.runner.stageComplete()) return "end";
    return (this.runner.begunStep() ?? this.runner.nextStep())?.kind ?? (this.runner.bossToMove() ? "his" : "yours");
  }

  /**
   * A demo played on to `ply` half moves at once, nothing shown: before `start` (it then begins there, with no intro), or from its `wait`
   * (the battle goes on from there once it settles). To go back, start a new match at the earlier ply: it's the same battle. Each move of
   * yours takes the time its increment gives back, so your clock reads what it did, and a memory test of his (Lights Out) is passed.
   * `still`: the moves (by half moves in) that took no time, as ones played on a demo's still clock. `roll`: the turn a Dice Block was rolled on, landed too.
   * `saved`: the demo's bad move is played and taken back too (it is anyway on the way to a later ply).
   * `missed`: how many pieces you missed in a memory test.
   */
  async skipTo(ply: number, { still = () => false, roll, saved = false, missed = 0 }: { still?: (ply: number) => boolean; roll?: number; saved?: boolean; missed?: number } = {}): Promise<void> {
    if (!this.demo) return;
    if (!this.runner) this.createRunner();
    const r = this.runner;
    this.bossIntroDone = true;
    const at = () => r.boards.get(r.state.boards[0]!)!.history.length;
    while (!this.stopped && !r.stageComplete() && (at() < ply || (roll !== undefined && at() <= roll) || (saved && !r.state.boss?.lastStand))) {
      const due = r.nextStep();
      // (Lights Out: every piece found unless `missed`, so the scripted moves stay in step, with no extra move of his.)
      if (due?.step.timed?.inputs === "misses") {
        r.startStep();
        r.applyStep({ [HUMAN]: missed }, due.kind, undefined, HUMAN);
      } else if (due) await r.playStep(this.engines);
      else if (r.bossToMove()) await r.playBoss(this.engines[0]);
      else {
        r.deal();
        if (at() === roll) {
          roll = undefined;
          if (r.rollDice(HUMAN)) await r.playStep(this.engines);
          continue;
        }
        const tried = this.demo.tried?.[r.boardOf(HUMAN)!.history.length];
        if (tried) r.darkTry(HUMAN, tried);
        const bad = this.demoBlunder;
        if (bad) this.demoLight();
        const king = this.demo.king === at();
        if (king) r.kingCallers.add(HUMAN);
        const move = king ? null : (bad ?? this.script!.best(r.boardOf(HUMAN)!.fen) ?? null);
        await r.score(new Map([[HUMAN, { move, thinkMs: still(at()) ? 0 : this.settings.timeIncrementSeconds * 1000, usedPowerUp: false }]]));
      }
    }
  }

  /** The next round begun; what it returns is its work under way (his turn, a kept move's scoring), which a rejoin's `resume` waits for. */
  private nextRound(): void | Promise<void> {
    // (A demo's script lets each thing begin when it's ready for it.)
    const hold = this.demo?.wait && !this.stopped ? this.demo.wait(this.demoNext()) : undefined;
    if (hold) return void hold.then(() => this.goOn());
    return this.goOn();
  }
  private goOn(): void | Promise<void> {
    try {
      return this.playRound(this.resumed);
    } finally {
      this.resumed = null;
    }
  }

  /** The next round, from the game as it stands. `r`: a rejoin's first, with what it was kept with (only that turn's, as kept). */
  private playRound(r: Extras | null): void | Promise<void> {
    if (this.stopped) return;
    const pending = r?.pending ?? null;
    if (this.runner.isOver()) return this.finish();
    // (The 50 v 50 rework: its one game over (by the rules or the move limit) ends the match for everyone still in.)
    if (this.runner.endGameIfOver()) return this.finish();
    // (Out: the rest played out at once, your result straight after; in the 50 v 50 rework, once you tap Spectate, you watch it to
    // the podium instead (C3). Not by default: the bots' game at watch pace can run to move 60, and nothing then needs you.)
    if (!this.you.alive && !this.watchesToEnd()) return void this.simulateRest();
    if (this.runner.boss) {
      // (Testing, ?phase=2: the Hidden Boss's phase 2 at once, from the phase change.)
      if (!this.bossIntroDone && this.phase2Jump && this.runner.state.boss?.id === "recluse") {
        this.bossIntroDone = true;
        return this.startPhaseChange(false, this.runner.alive().filter((p) => p.id !== HUMAN));
      }
      if (!this.bossIntroDone) {
        // The boss arrives: it takes over from an even position of the game just played (on Maia, its loading step
        // first).
        this.bossIntroDone = true;
        return this.startBrain((afterLoading) => this.bossIntro(afterLoading));
      }
      // (The battle's one clock, if it has one (the Abominable Snowman's): started as the first turn after his entrance begins, the bank
      // set to what it has left, so a clock run out ends the battle here, lost on time.)
      this.armMatchClock();
      if (this.runner.stageComplete()) {
        // (A power won it at the start of his turn, Birdie's train on your king: its ride plays as he "thinks", then the result. Once.
        // When it began is kept with the game (birdieAt, as bossTurn's: `moment`), so a reload in the hold carries the ride on from there
        // and waits only what's left of it, never the whole hold again on a still board.)
        const winMs = this.winShownAt === null ? powerWinShowMs(this.runner.bossView()!) : 0;
        if (winMs > 0) {
          const into = Math.max(0, Math.min(winMs, r?.moment?.ms ?? 0));
          const turn = this.runner.bossView()!.powers?.turn ?? -1;
          this.winShownAt = Date.now() - into;
          this.birdieAt = { turn, at: this.winShownAt };
          this.set({ kind: "boss", boss: this.bossSnapshot(), until: 0, thinking: true });
          this.nextRoundIn(winMs - into);
          return;
        }
        // (Who fought it beside you: a solo Crowd's finalists, phase 2's other players if it follows.)
        const mates = this.runner.alive().filter((p) => p.id !== HUMAN);
        this.runner.finishBossBattle();
        // (The Hidden Boss's child beaten: the board holds while he says so and grows up into the man (RecluseChild.ts), then a new
        // match against his adult form.)
        if (this.runner.boss?.form === "child" && this.runner.boss.result === "crowd") {
          this.set({ kind: "boss", boss: this.bossSnapshot(), until: Date.now() + RECLUSE_CHILD.fallMs, fall: true });
          this.timer = setTimeout(() => this.nextForm(), RECLUSE_CHILD.fallMs);
          return;
        }
        // (A boss with a fall beaten, the Hidden Boss: the board holds while he collapses and starts to mumble; then his
        // phase change and phase 2 (Boss alone, a solo Crowd's final), or the result screen, where he goes on mumbling.
        // Before his phase change the fall is short, and his words are cleared as he falls, so his mumbling carries on.)
        const phase2 = this.phase2Due();
        // (Who takes his boards, for the scoreboard through his fall and cutscene: you, then those phase2Mates keeps.)
        this.phase2Seats = phase2 ? [HUMAN, ...mates.slice(0, RECLUSE_PHASE2.boards - 1).map((m) => m.id)] : [];
        const fallMs = this.runner.boss?.result !== "crowd" ? undefined : phase2 ? PHASE_CHANGE.fallMs : bossRules(this.runner.boss)?.fallMs;
        if (fallMs) {
          if (phase2) bossVoice.reset();
          // (Then, before his phase change, his cutscene (Eric, Nov 12): from the fall's end, its hold long; the fall's screen stays up
          // under it, and the phase change starts as it ends, as online.)
          const now = Date.now();
          const hold = this.settings.cutsceneHoldMs ?? RECLUSE_CUTSCENE.holdMs;
          if (phase2) this.cutsceneAt = { at: now + fallMs, until: now + fallMs + hold };
          const next = phase2 ? () => this.startPhaseChange(true, mates) : () => this.finish();
          this.set({ kind: "boss", boss: this.bossSnapshot(), until: now + fallMs, fall: true, ...(phase2 ? { toPhase2: true } : {}) });
          this.timer = setTimeout(next, phase2 ? fallMs + hold : fallMs);
          return;
        }
        // (Lost on time against a boss with a scene for it, the Abominable Snowman's blizzard: the board holds while it plays, then the
        // result, as online.)
        const timeUpMs = this.runner.bossTimedOut ? bossRules(this.runner.boss)?.timeUpMs : undefined;
        if (timeUpMs) {
          this.set({ kind: "boss", boss: this.bossSnapshot(), until: Date.now() + timeUpMs, timeUp: true });
          this.timer = setTimeout(() => this.finish(), timeUpMs);
          return;
        }
        return this.finish();
      }
      // (A rejoin kept on the crowd's move, its reveal shown: the boss's strike due after it comes first, as it would have.)
      if (r && this.runner.bossToMove() && this.runner.bossKillDue()) return this.afterBossRound();
      // (His battle's steps (BossRules.steps), the first due: at the start of his turn, before his move; as your turn begins, before it's
      // dealt. A timed one begun (rejoined during it: its start is in the state) goes on from the time kept, never started again; one not
      // begun that sets itself up as it starts starts afresh; one that set itself up as it came goes on from the time kept, if any.)
      const begun = this.runner.begunStep();
      const due = begun ?? this.runner.nextStep();
      if (due?.step.timed) return this.timedTurn(due, begun ? (r?.moment ?? { ms: 0 }) : due.step.timed.start ? undefined : r?.moment);
      if (due) return this.stepTurn(due, r?.moment);
      if (this.runner.bossToMove()) return this.bossTurn(r?.moment);
    } else if (this.runner.isFinal()) return void this.finalTurn();
    this.begun = true;
    this.runner.deal();
    this.kingCalled = false;
    // (A move kept as it was accepted (I2): the crowd's picks planned by then, as they were shown (D1); the God King called to play it, so
    // it's scored as his move, a charge spent, not as no move in time (D5).)
    // (Your party's bots' picks, shown before yours, the same: `planned`.)
    const botPlan = pending ?? r?.planned;
    if (botPlan?.picks) this.runner.restorePlannedPicks({ picks: botPlan.picks, ...(botPlan.botPowerUps ? { powerUps: botPlan.botPowerUps } : {}) });
    if (pending?.king) {
      this.kingCalled = true;
      this.runner.kingCallers.add(HUMAN);
    }
    this.frozen = null;
    this.clearStall();
    this.darkNote = null;
    this.runner.prefetch();
    // (Wrangler's showdown may follow your move: this device scouts line-ups while you think.)
    this.scoutShowdown();
    if (!this.runner.boardOf(HUMAN)) return this.watchTurn();
    // The move clock starts after a short settling-in countdown on the new board (alone, at once: nothing to settle; nor for a move kept
    // as it was accepted, played at once: I2).
    const intro = this.alone || pending ? 0 : this.settings.boardIntroSeconds * 1000;
    this.progress.start(this.runner.botThinkTimes(), intro);
    this.startLive(Date.now() + intro, this.runner.botThinkTimes());
    const board = this.runner.boardOf(HUMAN)!;
    // (Rejoined on your turn: the time you'd used on it, as used; your move kept as it was accepted, at its own time (I2).)
    // (On the battle's one clock, none: the bank is already what the clock has left, away time and all.)
    const used = r ? (r.pending ? r.pending.thinkMs : this.runner.matchClockEndsAt() !== null ? 0 : (r.turnMs ?? 0)) : 0;
    const spent = !!r && !r.pending && !!r.powerUp;
    this.playStartedAt = Date.now() + intro - used;
    this.hint = null;
    this.ballHint = false;
    const allowed = this.runner.allowedMsFor(HUMAN);
    const extras = this.settings.crowdExtraTime ? { extras: this.runner.extraTimesLeft(HUMAN) } : {};
    const still = this.demo ? { at: this.playStartedAt, until: this.playStartedAt + DEMO_STILL_MS } : null;
    const play: Phase = { kind: "play", board: boardView(board), startsAt: this.playStartedAt, deadline: (still?.until ?? this.playStartedAt) + allowed, allowedMs: allowed, clock: this.runner.moveClock(), ...extras, ...(still ? { still } : {}) };
    // (Resumed with your move kept as it was accepted (I2): it's this turn's move, scored at once; the turn never shows open for another.)
    if (pending) {
      this.phase = play;
      if (pending.powerUp) this.hint = [];
      return this.score(pending.move, pending.darkOut);
    }
    this.set(play);
    // (Rejoined as a step was to pick your move (BossRules.steps, as the crowd picks: kept as it flashed): it picks it now, as it would have.)
    if (r && this.runner.nextStep("crowdPick")) return this.pickTurn(true);
    if (!still) this.timer = setTimeout(() => this.timeUp(), intro + allowed - used + this.settings.lateGraceMs);
    // (Rejoined on a turn whose power-up was used (D4): spent, as it was, its hints fetched again. A Crystal Ball's, kept only once the
    // server spent it (useCrystalBall), the same.)
    if (spent) this.showHints();
    else if (helpedOn(this.runner.state.towerItems, HUMAN, this.runner.boss?.crowdMoves ?? -1)) {
      this.ballHint = true;
      this.showHints();
    }
    // (Dash's clock tap or stall skit, each once a battle: his beats on this move's clock, if one comes on this move.)
    const plan = still ? null : this.runner.stallPlan(HUMAN);
    if (plan) {
      this.stall = { plan, timer: null };
      this.armStall();
    }
    // (A tower floor's turn (or a kept solo battle's) that begins while you're away (his reply came with the page hidden): its clock waits for you.)
    if (this.keeper && typeof document !== "undefined" && document.visibilityState === "hidden") this.goneAway();
  }

  /**
   * Dash's beats on this move (his rules' stallPlan and nextBeat): his clock tap (no pause: your clock runs; nothing more of his on
   * this move after it; docs/decisions/2026-11-17-dash-tap-when-slow.md), or his stall skit (docs/decisions/2026-11-17-dash-stall.md): the slam and the fake move,
   * each when the move's clock reaches it (its pauses left out: the King's strike, the slam), each stopping the clock for its
   * length as the King's strike does (the deadline moved back, the bots still thinking too). Each is recorded as it comes, each
   * once a battle apart (runner.slammed, runner.stalled): a move of yours between them leaves the fake move for a later move,
   * where it comes alone (the plan's `slamAt` null).
   */
  private stall: { plan: StallPlan; tap?: { at: number; until: number }; slam?: { at: number; until: number }; fake?: { at: number; until: number }; timer: ReturnType<typeof setTimeout> | null } | null = null;
  private clearStall() {
    if (this.stall?.timer) clearTimeout(this.stall.timer);
    this.stall = null;
  }
  /** The beats still to come won't (you moved, or the King struck): each not yet come waits for a later move. */
  private cancelStall() {
    if (this.stall?.timer) clearTimeout(this.stall.timer);
    if (this.stall) this.stall.timer = null;
  }
  /** The windows the clock stood still this move: the King's strike and the stall's beats. */
  private frozenWindows(): { at: number; until: number }[] {
    return [this.frozen, this.stall?.slam, this.stall?.fake].filter((w): w is { at: number; until: number } => !!w).sort((a, b) => a.at - b.at);
  }
  /** Time the clock stood still this move, up to `now`. */
  private frozenMs(now: number): number {
    return this.frozenWindows().reduce((t, w) => t + Math.max(0, Math.min(now, w.until) - w.at), 0);
  }
  private stallBeatOn(now: number): boolean {
    return [this.stall?.slam, this.stall?.fake].some((w) => !!w && now >= w.at && now < w.until);
  }
  private stallHolding(now: number): boolean {
    const f = this.stall?.fake;
    return !!f && now >= f.at && now < f.until;
  }
  /** The next beat, set for when the move's clock reaches it. */
  private armStall() {
    const st = this.stall;
    if (!st) return;
    const nb = nextBeat(st.plan, st);
    if (!nb) return;
    let at = this.playStartedAt + nb.at;
    for (const w of this.frozenWindows()) if (w.at < at) at += w.until - w.at;
    st.timer = setTimeout(() => this.stallBeat(nb.beat), Math.max(0, at - Date.now()));
  }
  private stallBeat(beat: "tap" | "slam" | "fake") {
    const phase = this.phase;
    const st = this.stall;
    if (this.stopped || phase.kind !== "play" || !st) return;
    st.timer = null;
    const now = Date.now();
    if (beat === "tap") {
      // (His clock tap: no pause, your clock runs; nothing more of his on this move.)
      st.tap = { at: now, until: now };
      this.runner.tapped();
      return this.set({ ...phase, stall: { beat, at: now, until: now } });
    }
    const ms = beat === "slam" ? DASH_STALL.slamMs : stallTimeline().total;
    st[beat] = { at: now, until: now + ms };
    this.progress.postpone(ms);
    if (this.live) for (const [id, t] of Object.entries(this.live.times)) if (this.live.startsAt + t > now) this.live.times[id] = t + ms;
    const deadline = phase.deadline + ms;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.timeUp(), deadline - now + this.settings.lateGraceMs);
    if (beat === "slam") this.runner.slammed();
    else this.runner.stalled(st.plan.move!);
    this.set({ ...phase, deadline, stall: { beat, at: now, until: now + ms, ...(beat === "fake" ? { move: st.plan.move!, ...(st.slam ? {} : { alone: true }) } : {}) } });
    this.armStall();
  }

  /** The human's pick; final once made. */
  submit(move: string | null) {
    if (this.darkPlays) return;
    void this.score(move);
  }

  /**
   * Your move's time ran out with no pick: with Extra time (CROWD_MIDGAME) your next extra 30 s runs on (extraTimeAt, as the lobby
   * counts it: both may go on one move); without any left, no move in time.
   */
  private timeUp() {
    if (this.demo) return;
    const until = this.extraUntil(Date.now());
    if (this.phase.kind === "play" && until !== null && until + this.settings.lateGraceMs > Date.now()) {
      this.timer = setTimeout(() => this.timeUp(), until + this.settings.lateGraceMs - Date.now());
      return;
    }
    // (On the battle's one clock there is no move to score: lost on time now, never after a wait for the engine (Eric, Dec 22).)
    const clockEnd = this.runner.matchClockEndsAt();
    if (this.phase.kind === "play" && clockEnd !== null && Date.now() >= clockEnd) {
      this.noteMissed();
      return this.matchClockEnd();
    }
    // (As much for the bank of any boss battle: before, up to the engine's answer and then the reveal of a move that wasn't played. Dec 24.)
    if (this.phase.kind === "play" && this.runner.boss && this.runner.loseOnTime(!!this.settings.soloParty)) {
      this.noteMissed();
      return void this.nextRound();
    }
    this.submit(null);
  }

  /**
   * The turn you missed as the battle was lost on time, kept in your moves as a scored one is (the result's review shows it), though
   * nothing scored it: the engine's best move joins it when its search, begun as the turn did, is in. Nothing waits for that.
   */
  private noteMissed() {
    if (this.phase.kind !== "play") return;
    const { stage, round } = this.runner.state;
    const missed: MoveRecord = { stage, round, fen: this.phase.board.fen, move: null, san: "—", loss: null, roundScore: this.settings.missedMoveScore };
    this.moves.push(missed);
    void this.runner.topMovesFor(missed.fen).then(
      ([best]) => {
        if (!best) return;
        this.moves = this.moves.map((m) => (m === missed ? { ...missed, bestMove: best.move } : m));
        this.emit();
      },
      () => undefined,
    );
  }

  /** This move's Extra time by `now`: the deadline your extras give (null: none on this move) and how many have started. */
  private extraUntil(now: number): number | null {
    return this.phase.kind === "play" && this.phase.extras ? extraTimeAt(this.phase.deadline, this.phase.extras, now - this.settings.lateGraceMs, (this.settings.crowdMidgame?.extraSeconds ?? 30) * 1000).until : null;
  }

  /** `darkOut`: Hollow's dark ended your turn at your last wrong try (no move: still your turn, MoveRecord.darkOut). */
  private async score(move: string | null, darkOut = false) {
    if (this.phase.kind !== "play") return;
    const { board, allowedMs: allowed } = this.phase;
    if (move !== null && Date.now() < this.playStartedAt - 300) return; // Before the clock starts.
    // (Extra time you started on this move is spent, whether you then picked or not.)
    if (this.phase.extras) {
      const { used } = extraTimeAt(this.phase.deadline, this.phase.extras, Date.now() - this.settings.lateGraceMs, (this.settings.crowdMidgame?.extraSeconds ?? 30) * 1000);
      if (used) this.runner.spendExtraTimes({ [HUMAN]: used });
    }
    // Boss battle: only a move allowed this turn (a power's limits; the move the God King took back).
    if (move !== null && this.runner.boss && !(this.runner.crowdAllowed() ?? [move]).includes(move)) return;
    if (move !== null && this.offScript(move)) return;
    const now = Date.now();
    if (move !== null && this.frozen && now < this.frozen.until) return; // While the King strikes.
    if (move !== null && this.stallHolding(now)) return; // While Dash's fake move is on the board.
    // (Only now, the move accepted: a refused one leaves the turn's timeout running, so the turn still ends.)
    if (this.timer) clearTimeout(this.timer);
    const frozen = this.frozenMs(now);
    this.cancelStall();
    const thinkMs = this.demo ? 0 : Math.max(0, Math.min(now - this.playStartedAt - frozen, allowed));
    // (A Crystal Ball's hints are no power-up: none spent, and the runner knows the move was helped.)
    const usedPowerUp = this.hint !== null && !this.ballHint;
    const inFinal = !!this.runner.final;
    this.movedAt = now;
    this.progress.mark(HUMAN);
    crumb(move ? `move ${move}` : "no move in time");
    if (this.live) {
      // Your pick shows straight away; the bots still thinking finish quickly (as they do on the leaderboard).
      const now = Date.now();
      if (move) this.live.mine = { playerId: HUMAN, move, at: now };
      this.live.rushFrom = now;
    }
    // (A boss battle kept on the device (a floor, a solo battle): kept with your move as it's accepted, by the update that shows it, before
    // the judge's answer, so a reload while it's scored never takes it back; the rejoin scores it again (the review of #885, I2). In a Solo
    // raid with the bots' picks, there or as they land (D1).)
    this.scored = { move, thinkMs, ...(usedPowerUp ? { powerUp: true } : {}), ...(darkOut ? { darkOut: true } : {}), ...(move === null && this.runner.kingCallers.has(HUMAN) ? { king: true } : {}) };
    this.set({ kind: "scoring", board, move, movedAt: now });
    const t = performance.now();
    // Score while the bots still thinking finish (they light up the leaderboard), then reveal.
    // Scores and the leaderboard only change once everyone has finished. (A 50 v 50 reveals as soon as the move is scored, as online.)
    const [scored] = await Promise.all([
      this.runner.evaluate(new Map([[HUMAN, { move, thinkMs, usedPowerUp }]])).then((r) => {
        this.scoringMs.push(performance.now() - t);
        return r;
      }),
      inFinal ? Promise.resolve() : this.lightUp(),
    ]);
    if (this.stopped) return;
    this.scored = null;
    // (Bots beside you: one team clock, as a party's (soloPartySettings). A turn costs it your time alone: the bots pick while you think,
    // and those still at it as you move finish at once. Dec 24.)
    const report = this.runner.finishRound(scored.results, scored.thinkMs, scored.powerUps, this.settings.soloParty ? thinkMs : undefined);
    const mine = report.boards.find((b) => b.playerIds.includes(HUMAN))!;
    const record = moveRecordFrom(report.stage, report.round, { ...mine, decided: roundDecided(mine) }, (id) => id === HUMAN);
    if (record) this.moves.push(darkOut && record.move === null && !record.abstained ? { ...record, darkOut: true } : record);
    this.noteBoards();
    // Crowd 50 v 50: your miss past CrowdMisses.allowed (the 4th in the game) removes you for being away, as resigning.
    if (report.away?.includes(HUMAN)) return this.removeAway();
    // (A boss battle kept on the device: kept with your move in by the next update (its reveal, or his thinking), so a reload before his
    // reply never takes it back; his reply is then played on the rejoin, at its round's start.)
    if (inFinal) return this.showFinalMove(report);
    // (The clock run out on this turn: your move isn't played, so there is none to show. Straight to the end, as online.)
    if (this.runner.bossOutOfTime()) return this.afterReveal();
    if (this.alone && !mine.king && move !== null) {
      // Alone, your move is already on the board: no reveal, straight to the boss's reply. Only a Last Stand stops
      // the game (and the clock): it plays out, then you pick again. (Out of time, the reveal shows the move made.)
      if (!mine.lastStand) {
        const played = mine.result.playedMove;
        sayMove(mine.fenBefore, played, mine.result.players.find((p) => p.move === played)?.loss ?? null);
        return this.afterReveal();
      }
      const standMs = lastStandMs() + 400;
      this.set({ kind: "reveal", mine, board, until: Date.now() + standMs });
      this.timer = setTimeout(() => this.afterReveal(), standMs);
      return;
    }
    // The God King's Last Stand plays out in the reveal; the next move's clock starts after it (nobody loses time).
    const revealMs = this.demo?.unseen?.() ? 0 : (this.settings.revealSeconds + this.settings.drawnMoveSeconds) * 1000 + (mine.king ? kingMoveMs(this.settings) : 0) + (mine.lastStand ? lastStandMs() : 0);
    this.moveChat(mine);
    this.progress.rest();
    this.set({ kind: "reveal", mine, board, until: Date.now() + revealMs });
    this.timer = setTimeout(() => this.afterReveal(), revealMs);
  }

  /** The bots still thinking finish, their marks lighting up over `ms`. A 50 v 50 doesn't wait for them (Dec 31: it cost every turn 0.66 to
   * 1.26 s, the move scored long before): the reveal takes the marks away and brings the picks not yet seen in one by one. */
  private lightUp(ms?: number): Promise<void> {
    const lit = this.progress.finishAll(this.runner.alive().map((p) => p.id), ms);
    return isCrowdFifty(this) ? Promise.resolve() : lit;
  }

  /** Crowd 50 v 50: the other team's turn. You watch their vote come in, then see it. */
  private watchTurn() {
    const board = this.runner.boards.get(this.runner.state.boards[0]!)!;
    const think = Math.min(this.runner.moveClock() * 1000, 5000);
    // The bots' thinking is squeezed into the few seconds you watch.
    const scale = think / (this.settings.botThinkSeconds[1] * 1000);
    const times = Object.fromEntries(Object.entries(this.runner.botThinkTimes()).map(([id, ms]) => [id, ms * scale]));
    this.progress.start(times, 0);
    const now = Date.now();
    this.startLive(now, times);
    this.set({ kind: "watching", board: boardView(board), startsAt: now, deadline: now + think });
    this.timer = setTimeout(() => void this.scoreWatched(), think);
  }

  private async scoreWatched() {
    if (this.phase.kind !== "watching") return;
    const { board } = this.phase;
    this.set({ kind: "scoring", board, move: null, watched: true });
    const [scored] = await Promise.all([this.runner.evaluate(new Map()), this.lightUp(600)]);
    if (this.stopped) return;
    const report = this.runner.finishRound(scored.results, scored.thinkMs, scored.powerUps);
    const revealMs = (this.settings.revealSeconds + this.settings.drawnMoveSeconds) * 1000;
    this.moveChat(report.boards[0]!);
    this.progress.rest();
    this.set({ kind: "reveal", mine: report.boards[0]!, board, until: Date.now() + revealMs });
    this.timer = setTimeout(() => this.afterReveal(), revealMs);
  }

  /** A crowd move just played (a 50 v 50 with chat): a bot on the team that picked it may say it was a great one, as online. */
  private moveChat(b: RoundReport["boards"][number]) {
    const loss = b.result.players.find((p) => p.move === b.result.playedMove)?.loss;
    if (loss == null) return;
    const bots = b.playerIds.filter((id) => this.runner.player(id).isBot && this.runner.player(id).alive);
    this.lobbyChat.botsSay({ kind: "greatMove", loss }, bots);
    // (And now and then, after your team's move, a teammate's everyday line.)
    if (b.playerIds.includes(HUMAN)) this.lobbyChat.chatter(bots);
  }

  skipReveal() {
    if (this.phase.kind !== "reveal" && this.phase.kind !== "final") return;
    if (this.timer) clearTimeout(this.timer);
    if (this.phase.kind === "final") {
      if (this.finalState?.last) this.afterFinalMove();
      return;
    }
    this.afterReveal();
  }

  private afterReveal() {
    if (this.runner.boss) return this.afterBossRound();
    // (The 50 v 50 rework: a game over on any move ends the match, before a cut due on that move: it cuts nobody.)
    if (this.runner.endGameIfOver()) return this.finish();
    if (!this.runner.stageComplete()) return this.nextRound();
    const stage = this.runner.state.stage;
    const before = this.standings();
    const cutoff = this.cutoff;
    const end = this.runner.endStage();
    const outIds = new Set(end.knockedOut.map((p) => p.id));
    const crowd = this.settings.mode === "crowd";
    const breakMs = cutSeconds(this.settings) * 1000;
    this.augmentVote = null;
    if (crowd) this.timer = setTimeout(() => this.continueFromBreak(), breakMs);
    this.set({
      kind: "stageBreak",
      stage,
      standings: before,
      knockedOut: before.filter((s) => outIds.has(s.id)),
      cutoff,
      youOut: outIds.has(HUMAN),
      nextBoards: this.runner.state.boards.map((id) => boardView(this.runner.boards.get(id)!)),
      ...(crowd ? { until: Date.now() + breakMs, augments: this.settings.cutClockVote && !outIds.has(HUMAN), moveClock: this.runner.moveClock() } : {}),
    });
  }

  /** The 50 v 50 rework (C3): out, you watch the game to its end once you've tapped the cut screen's Spectate. */
  private watchesToEnd(): boolean {
    return this.spectateAsked && this.settings.mode === "crowd" && !this.settings.raid && !!this.settings.crowdCuts?.length;
  }

  spectateAsked = false;
  /** The cut screen's Spectate, out: the break ends now and the game plays on before you. */
  spectate() {
    this.spectateAsked = true;
    this.continueFromBreak();
  }

  continueFromBreak() {
    if (this.phase.kind !== "stageBreak") return;
    if (this.timer) clearTimeout(this.timer);
    if (this.phase.augments) {
      // Your vote is the lobby's (the bots don't vote).
      this.runner.setMoveClock(clockAfterVote(this.runner.moveClock(), this.augmentVote ? [this.augmentVote] : [], this.settings));
    }
    this.augmentVote = null;
    // (The 50 v 50's votes during the game follow their cut's break, while you're still in to vote: CROWD_MIDGAME.)
    const mid = this.you.alive ? midgameVoteAfter(this.settings, this.runner.state.stage) : null;
    if (mid) return this.startMidVote(mid);
    this.nextRound();
  }

  // ---------------- The 2v2 final ----------------

  private finalState: FinalView | null = null;

  get final(): FinalView | null {
    return this.finalState;
  }

  private setFinal(last: NetFinal["last"] = null, justOut: string[] = []) {
    const v = this.runner.finalView(last, justOut);
    this.finalState = v && { ...v, board: v.board };
  }

  /** One turn of the final: yours to play, or a bot's (shown thinking, then its move). */
  private async finalTurn() {
    this.runner.deal();
    this.runner.prefetch();
    const mover = [...this.runner.groups.values()][0]![0]!;
    this.setFinal();
    if (mover === HUMAN) {
      this.hint = null;
      this.ballHint = false;
      const board = this.runner.boardOf(HUMAN)!;
      this.playStartedAt = Date.now();
      const allowed = this.runner.allowedMsFor(HUMAN);
      this.set({ kind: "play", board: boardView(board), startsAt: this.playStartedAt, deadline: this.playStartedAt + allowed, allowedMs: allowed, clock: this.runner.moveClock() });
      this.timer = setTimeout(() => this.submit(null), allowed + this.settings.lateGraceMs);
      return;
    }
    this.set({ kind: "final", final: this.finalState! });
    const think = Math.min(4000, Math.max(1500, this.runner.botThinkTimes()[mover] ?? 2500));
    const [report] = await Promise.all([this.runner.score(new Map()), new Promise((r) => setTimeout(r, think))]);
    if (this.stopped || this.phase.kind !== "final") return;
    this.showFinalMove(report);
  }

  private showFinalMove(report: RoundReport) {
    const b = report.boards[0]!;
    const p = b.result.players[0]!;
    // Team final: when a step ends, the weakest on each side go out.
    const out = this.runner.afterFinalTurn();
    this.setFinal({ playerId: p.playerId, move: b.result.playedMove, san: toSan(b.fenBefore, b.result.playedMove), loss: p.loss, ...(p.missNo ? { missNo: p.missNo } : {}) }, out);
    // (The final's last move: the finalists are placed as it's played, its view already taken, so the result is known (`decided`)
    // while the move is shown.)
    if (this.runner.stageComplete()) this.runner.finishFinal();
    this.set({ kind: "final", final: this.finalState! });
    this.timer = setTimeout(() => this.afterFinalMove(), out.length ? FINAL_SHOW_MS + 1800 : FINAL_SHOW_MS);
  }

  private afterFinalMove() {
    if (!this.runner.isOver() && this.runner.stageComplete()) this.runner.finishFinal();
    if (this.runner.isOver()) return this.finish();
    if (!this.you.alive) return void this.simulateRest();
    void this.finalTurn();
  }

  /** After a knockout, the rest of the match (the final too) is played quickly with no UI. */
  private async simulateRest() {
    while (!this.runner.isOver()) {
      // (You left: the rest isn't played out.)
      if (this.stopped) return;
      this.set({ kind: "simulating", stage: this.runner.state.stage, round: this.runner.state.round });
      if (this.runner.boss) {
        if (this.runner.stageComplete()) {
          this.runner.finishBossBattle();
          // (The Hidden Boss's child beaten: the bots play his adult form out too.)
          if (this.runner.nextBossForm()) continue;
          break;
        }
        if (this.runner.bossToMove()) {
          // (His turn's steps (BossRules.steps), one after another: a timed one with nobody watching (the bots' from the seed), any other
          // on this device's engines (no engine answer: its fallback); then his move, if they left it his.)
          for (let s = 0; s < KIT_TURN_STEPS && this.runner.nextStep("hisTurn"); s++) await this.runner.playStep(this.engines, "hisTurn");
          if (this.runner.bossToMove()) await this.runner.playBoss(this.engines[0]);
          continue;
        }
        // (As the crowd's turn begins: the timed steps with nobody watching (the bots' from the seed; they never change the board), one
        // after another; then any other (his extra move, the funhouse), and the battle goes on from there.)
        for (let s = 0; s < KIT_TURN_STEPS && this.runner.nextStep()?.step.timed; s++) await this.runner.playStep(this.engines);
        if (this.runner.stageComplete()) continue;
        if (this.runner.nextStep()) {
          await this.runner.playStep(this.engines);
          continue;
        }
        this.runner.deal();
        await this.runner.score(new Map());
        if (this.stopped) return;
        if (this.runner.bossKillDue()) this.runner.bossKill();
        continue;
      }
      // (The 50 v 50 rework: its game over ends the match, ahead of any cut.)
      if (this.runner.endGameIfOver()) break;
      this.runner.deal();
      await this.runner.score(new Map());
      if (this.stopped) return;
      if (this.runner.endGameIfOver()) break;
      if (this.runner.final) this.runner.afterFinalTurn();
      if (this.runner.stageComplete()) {
        if (this.runner.isFinal() && this.runner.final) this.runner.finishFinal();
        else if (!this.runner.isFinal()) this.runner.endStage();
      }
    }
    if (this.stopped) return;
    this.finish();
  }

  // ---------------- Match challenges (match-challenges.ts; Eric, Dec 18) ----------------

  /** This battle's three challenges and their progress (null: a battle without them). */
  challenges: ChallengeTracker | null = null;
  /** Told the challenges' result once, at the battle's end (the start's `onChallenges`: the dungeon's tokens). */
  onChallenges: ((r: ChallengeResult) => void) | null = null;
  /** A two-board match's board (shareChallenges): its slot in the match's one tracker, which the match ends, not the board. */
  private challengeSlot: number | null = null;

  /** One board of a two-board match: its moves count toward the match's challenges (`t`, shared by every board) in slot `i`. */
  shareChallenges(t: ChallengeTracker, i: number) {
    this.challenges = t;
    this.challengeSlot = i;
    warmQuestSounds();
  }

  /** The boss battle's board, as the challenges read it, and the side you play. */
  private challengeBoard(): { board: BoardState; you: "w" | "b"; from: number } | null {
    const boss = this.runner?.boss;
    const id = this.runner?.state.boards[0];
    const board = id === undefined ? undefined : this.runner.boards.get(id);
    return boss && board ? { board, you: boss.crowdSide, from: boss.startPly ?? 0 } : null;
  }

  /** At every update: the moves played since the last, and a short sound for each challenge they complete. */
  private readChallenges() {
    const t = this.challenges;
    const at = t && !t.result ? this.challengeBoard() : null;
    if (!t || !at) return;
    if (t.update(at.board.history, at.board.bases, at.from, at.you, Date.now(), this.challengeSlot ?? 0).length) play("questDone");
  }

  /** The battle's end: the challenges' verdict (a win-only one comes now) and what they earned, told once. */
  private finishChallenges() {
    const t = this.challenges;
    const at = this.challengeBoard();
    // (A two-board match's board: the match ends its challenges, once every board is done: TwoBoardMatch.)
    if (!t || t.result || !at || this.challengeSlot !== null) return;
    const had = t.doneAt.size;
    t.update(at.board.history, at.board.bases, at.from, at.you);
    const r = t.finish(this.runner.boss?.result === "crowd");
    if (t.doneAt.size > had) play("questDone");
    this.onChallenges?.(r);
  }

  private finish() {
    this.finishChallenges();
    // (A tower floor: its result, kept until the server takes it.)
    // (Boingo's towers on the floor, Dec 14: your taps for each, from his part of the side.)
    const stacks = this.runner.boss ? this.runner.sideBosses().flatMap((b) => (b.powers?.stacks ?? []).map((x) => x.taps ?? [])) : [];
    if (this.tower) this.tower.done(floorOutcome(this.runner.boss?.result ?? "boss"), this.runner.boss?.crowdMoves ?? 0, this.runner.state.bestMoves?.[HUMAN] ?? 0, stacks);
    this.lobbyChat.botsSay({ kind: "end" }, this.runner.state.players.filter((p) => p.isBot).map((p) => p.id));
    this.freeBrain();
    this.runner.showdownScout?.reset();
    // (The 50 v 50 rework, as online: each row's out at move and points a move: standings().)
    this.crowdRows = this.runner.crowdResults()?.players ?? null;
    this.set(this.results());
  }

  /** The result as the runner has it, once it has placed everyone (finish; `decided` before that, through any end moment). */
  private results(): Results {
    const winner = this.runner.state.players.find((p) => p.placement === 1);
    // (The 50 v 50 rework, as online: the podium's titles.)
    const rework = this.runner.crowdResults();
    return {
      kind: "results",
      placement: this.you.placement!,
      winner: winner?.name ?? "",
      youWon: this.you.placement === 1,
      ...(this.settings.mode === "crowd" ? { gameWinner: this.runner.gameWinner() } : {}),
      ...(rework ? { podium: rework.podium } : {}),
      ...(this.runner.boss?.result ? { bossResult: this.runner.boss.result } : {}),
      // (The bullet clock ran out: the Hidden Boss won on time.)
      ...(this.runner.bossTimedOut ? { timeout: true } : {}),
      ...(this.runner.bossCarrotWin ? { carrots: true } : {}),
      ...(this.runner.bossBlackout ? { blackout: true } : {}),
    };
  }
}

/**
 * Calls `fn` once, after the frame that draws what was just set is on screen (two animation frames on), or after `maxMs`
 * when no frames come (a hidden tab, or no page at all: the unit tests).
 */
function afterFirstFrame(fn: () => void, maxMs = 250) {
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    fn();
  };
  const raf = typeof requestAnimationFrame === "function" ? requestAnimationFrame : null;
  if (raf) raf(() => raf(go));
  setTimeout(go, raf ? maxMs : 0);
}

/** `v`'s entries that pass `ok`, as a fresh record (a kept game read back: anything else is dropped). */
function record<T>(v: unknown, ok: (x: unknown) => x is T): Record<string, T> {
  return v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter((e): e is [string, T] => ok(e[1]))) : {};
}

/**
 * `e` while `stopped()` is false; after, its searches wait forever (never sent to its worker; one under way, its answer dropped), so
 * whatever awaits one ends there.
 */
function whileOn<E extends object>(e: E, stopped: () => boolean): E {
  return new Proxy(e, {
    get(t, k, r) {
      const v: unknown = Reflect.get(t, k, r);
      if (typeof v !== "function" || !SEARCHES.has(k)) return v;
      const never = new Promise(() => undefined);
      return async (...a: unknown[]) => {
        if (stopped()) return never;
        const answer = await (v as (...a: unknown[]) => unknown).apply(t, a);
        return stopped() ? never : answer;
      };
    },
  });
}
