import {
  CRYSTAL_BALL,
  DICE_ITEM,
  alivePlayers,
  isTeamMatch,
  openingPlies,
  CROWD_MIDGAME,
  CROWD_START,
  type MidgameVoteId,
  allowedMs,
  applyRound,
  startBanks,
  assignColours,
  assignTeams,
  assignGroups,
  botChoose,
  botLeanFor,
  botThinkMs,
  createMatch,
  drawRuleFor,
  endStage,
  finalComplete,
  finalMover,
  finishFinal,
  isFinal,
  keepBoards,
  outcomesFromGroup,
  scoreGroup,
  crowdBrilliant,
  streakCounts,
  type ScoreContext,
  bestOf,
  openingAllowance,
  OPENING_ALLOWANCE,
  type Allowance,
  type MaterialSlip,
  stageComplete,
  stagePlan,
  type GroupEvaluation,
  type GroupResult,
  type BossState,
  type BossOwn,
  BOSS_OWN_FIELDS,
  BOSS_ROSTER,
  type MatchState,
  type TowerItemPlay,
  type PlayerState,
  type RetireReason,
  type BotLean,
  type Rng,
  hashPick,
  type Settings,
  type Side,
  CROWD_MISSES,
  timeoutRandom,
  estimateRating,
  standingPoints,
  standings,
  cutCount,
  cutPlan,
  bossElo,
  bossStrength,
  bossThreat,
  chooseBoss,
  crowdFinalBoss,
  rosterWithout,
  BOSS_POWERS,
  bossStumbleChance,
  bossStartPly,
  kingCharges,
  raidBossElo,
  bossKill,
  bossKillDue,
  finishBoss,
  finishGame,
  crowdLimitReached,
  crowdLimitVerdict,
  crowdPodium,
  matchLoss,
  teamFinalCutIn,
  teamFinalStep,
  finalToTheEnd,
  interleave,
  lastStandBar,
  lastStandDue,
  moveClockAt,
} from "@chessroyale/core";
import type { BoardSlot, NetBoard, NetBoss, NetFinal, NetStanding } from "./protocol.ts";
import { BOSS_OPENING, FREESTYLE_OPENING, boardEnd, boardStatus, freestyleBoard, newBoard, playOnBoard, recentMoves, type BoardState } from "./boards.ts";
import { freestyleStart } from "./chess960.ts";
import { pickOpenings, startsInCheck, type Opening } from "./openings.ts";
import { START_FEN, applyMove, baseAt, fenAtPly, gameEnd, legalMoves, materialSlips, moveNumber, sideToMove, toSan, type GameEnd } from "./rules.ts";
import { timeoutChoices, timeoutMove, type ScoredMove } from "./timeout-move.ts";
import type { MoveScore } from "./uci.ts";
import { BATTLE_TOWER, BOSS_BRAIN, BOSS_LEVEL, BOSS_STAND_IN, ENGINE_MAX_ELO, RECLUSE_CHILD, TOWER_SHOP, bossBrainFor, bossLevelBase, bossLevelNow, bossRatingShown, childRating, childStep, difficultyDraw, floorDraw, floorStrength, levelForMaia, sideRefusal, type BossBrain, type BossBrainPlan, type BossForm, type FloorStrength, type MaiaDraw } from "@chessroyale/core";
import { humanBrainMove, within, type BrainNote, type HumanEngineLike } from "./boss-brain.ts";
import {
  allowedSearch,
  boardAltered,
  bossAllowed,
  keptPieces,
  heldPawns,
  bossStopped,
  boardFlipped,
  crowdAllowed,
  icedSquares,
  initPowers,
  judgeCandidates,
  powerTurn,
  prepareTurn,
  sideBoardAltered,
  sideBossAllowed,
  sideBossStopped,
  othersLayer,
  sideCrowdAllowed,
  ultimateNow,
  sideEvaluation,
  swapIn,
  swapJudged,
  swapMap,
  swapScores,
  sideIcedSquares,
  sideMustScore,
  sideOffers,
  sidePowerTurn,
  sideRanked,
  sideRates,
  sideMoveName,
  sideStopReason,
  rageOf,
  ragePaused,
  strikeRage,
  bossPowers,
  fireBurns,
  bossRules,
  trackedPieces,
  type BrainNow,
  fireShadows,
  fireStage,
  judgeEvaluation,
  judgeMustScore,
  judgeOffers,
  judgeRanked,
  triggerUltimate,
  type LightsTally,
  darkSquares,
  shownAngle,
  hollowBattle,
  blackedOut,
  chandyBattle,
  CHANDY_FX,
  strangerBattle,
  stormAnswer,
  type StormAsk,
  dodgeWon,
  mateHeld,
  trainSquare,
  brambleBattle,
  combNow,
  trainWon,
  type DarkTryResult,
  moveLoss,
  pigBattle,
  pigTurn,
  bulletClock,
  dashMoveClock,
  dashBattle,
  stallPlan,
  type StallPlan,
  bulletIncrement,
  stopReason,
  alfilBattle,
  hopperBattle,
  fuseClock,
  fuseIncrement,
  carrotBattle,
  smudgyBattle,
  mooBattle,
  type WaterAsk,
  tigerBattle,
  hoopsAnswer,
  folioBattle,
  creasePick,
  type CreaseAsk,
  type JudgedMove,
  type BalloonAsk,
  type HoopsAsk,
  beamLines,
  bossRace,
  crowdRace,
  pullsOf,
  raceAfter,
  raceAdjust,
  raceWorth,
  landsAfterHisMove,
  slamAhead,
  topEach,
  type Battle,
  type BossAsks,
  type BossLastMove,
  type BossMoveExtras,
  type ShowdownScout,
  type CarrotRace,
  type BossStep,
  type DueStep,
  type StepAnswer,
  type StepDone,
  type StepPick,
  type StepWhen,
  stepIs,
  sideQuiet,
  ultimateSpent,
} from "./boss-powers.ts";
import { POWER_FX, bossTurnShowMs, powerMomentMs } from "./boss-timing.ts";
import { dropItems, itemStep, itemsOf, type ItemEnv } from "./tower-items.ts";
import { DICE_STEP, diceMarks, diceRefusal, diceRollable, diceStep, diceTurn, itemsAlter, rollDice, type DiceRefusal } from "./tower-dice.ts";
import { carries, helpedTurn, markUsed, startItems, usable, useRefusal, usedOn, useStep, type UseRefusal } from "./tower-uses.ts";
import { bestMoveFound } from "./tower-best.ts";
import { layerStop, mergeLayers, type BoardLayer } from "./board-layer.ts";
import type { BossPowerSettings, BossPowerState, SantaHats } from "@chessroyale/core";
import { quietOf, ragePoints, ultCapped, turnOf as crowdTurnOf, type BossRules } from "./bosses/base.ts";
import { ITEM_TEST_MOVES, MATE_TEST_MOVES, ScoreCache, TopMovesCache, WIN_TEST_MOVES, bossGuardFrom, bossMoveFrom, netBoard, raceGuard, botsUnderBest, recheckCloseCalls, repliesFrom, type BossAhead, type BossMoveKind, type BossRace, type EngineLike, type LandingCheck, type RaceCheck } from "./runner-tools.ts";
// (The judge's re-check, the boss's guards and move, the boards' wire form: their own file, runner-tools.ts, so a page that
// needs only those, home, doesn't load the runner. Nov 10, phone load.)
export * from "./runner-tools.ts";

export interface Entrant {
  id: string;
  name: string;
  isBot: boolean;
  skill?: number | null;
  practice?: boolean;
}

export interface HumanPick {
  move: string | null;
  thinkMs: number;
  usedPowerUp?: boolean;
}

export interface BoardRound {
  /** Boss battle: the King played the move (the crowd called him), and how many called. */
  king?: boolean;
  /** Boss battle: nobody picked in time and the boss's rules played this move for the crowd (Dash's flag: BossRules.outOfTime). */
  flag?: boolean;
  /**
   * The timeout limit (TIMEOUT_MOVE.safeAllowed; Eric, Dec 3): nobody picked in time on a turn that counts toward it (50 v 50's team
   * turn; Dash's flag on a time bank), and this is the side's how-manyth in the game (from 1): past safeAllowed, a random move.
   */
  timeoutNo?: number;
  kingCalls?: number;
  boardId: number;
  fenBefore: string;
  playerIds: string[];
  result: GroupResult;
  /** All moves scored this round, best first, with loss in points. */
  scored: { move: string; expected: number; loss: number }[];
  bestMove: string;
  /**
   * Boss battle: the God King's Last Stand. The crowd's move (`move`, the played move) gave away `loss` points,
   * over the bar of `bar`: he takes the blow, the move is taken back and the crowd picks again without it.
   * The round's scores stand.
   */
  lastStand?: LastStandRound;
  /**
   * Boss battle: a boss power touched this turn (a frozen piece, a pie, the blizzard, a flipped board), or the boss's
   * judge changed the engine's best move's score (Chub & Chirp's race): no fair-play signal.
   */
  power?: boolean;
  /**
   * Boss battle, a turn that counts where the boss's judge changed the numbers (Chub & Chirp's race, the engine's best
   * also the race's): the engine's own numbers, as `scored`, for fair play to record instead of the round's.
   */
  fairScored?: { move: string; expected: number; loss: number }[];
}

/**
 * The God King's Last Stand on a crowd move: the move he took back, what it gave away (`loss`, points of expected
 * score against the best move) over the bar it crossed, and, for the warning and the results card, the crowd's
 * chances (expected score, 0-1) after the best move (`before`) and after the blunder (`after`), the boss's best
 * reply to it (from the judge's own search) and a forced mate it allowed (`mateIn`, the boss's moves to mate).
 */
export interface LastStandRound {
  move: string;
  loss: number;
  bar: number;
  before?: number;
  after?: number;
  reply?: string;
  mateIn?: number;
}

/**
 * A board's numbers from the judge (as scoring takes them), plus, from the same searches, each move's best reply
 * and any forced mate in its line (moves, from the mover's side: negative when the mover gets mated).
 */
export type BoardEvaluation = GroupEvaluation & {
  replies?: Readonly<Record<string, string>>;
  mates?: Readonly<Record<string, number>>;
  /**
   * Boss battle, Sawyer's Saw Swap: the scorer's look past the moves that set it off (judgeAfter), the crowd's expected score after each
   * and the swap (swapScores). resolveBoard scores those moves on them, the ones it finds set it off itself only (swapsFor).
   */
  swapped?: Readonly<Record<string, number>>;
};

export interface RoundReport {
  stage: number;
  round: number;
  boards: BoardRound[];
  /** Boards replaced before this round was dealt, and why. */
  retired: { boardId: number; reason: RetireReason }[];
  /** Crowd 50 v 50: people this round's miss took past CrowdMisses.allowed (awayOut): the lobby or SoloMatch removes them. */
  away?: string[];
}

export interface RunnerSnapshot {
  state: MatchState;
  boards: (Omit<BoardState, "opening"> & { opening: string })[];
  groups: [number, string[]][];
  usedFamilies: string[];
  retired: { boardId: number; reason: RetireReason }[];
  /** Bots' thinking times for the round dealt (drawn at the deal, so screens can show bots finishing). */
  botThink?: [string, number][];
}

/**
 * Runs a match round by round: deal, collect picks, score with the engine, draw,
 * rotate. Used by the simulation (all bots) and the solo build (one human).
 * The engine is any object with `topMoves` and `scoreMoves`; several engines
 * can be passed to search boards in parallel.
 */
/**
 * The piece items' step for a runner (tower-items.ts), made once each (kept off the runner's own fields: a restored runner has the same as a
 * new one), reading what every boss on its side holds (ItemMarks): their square marks (a pie, a plant, fire), the squares they hide or
 * track (Hollow's dark; trackedPieces: Smudgy's hidden rook, split halves, Tusks pawns, elephants, gold) and the crowd's pieces in the air
 * (Alfil's Mammoth Slam).
 */
const ITEM_STEPS = new WeakMap<MatchRunner, { item: BossStep; dice: BossStep; use: BossStep; env: ItemEnv }>();
function towerSteps(r: MatchRunner): { item: BossStep; dice: BossStep; use: BossStep; env: ItemEnv } {
  let steps = ITEM_STEPS.get(r);
  if (!steps) {
    const env: ItemEnv = {
      marked: (_b, fen) => {
        const side = r.sideBosses().filter((x) => x.powers);
        if (!side.length) return new Set();
        return new Set(mergeLayers(side[0]!.crowdSide, side.map((x) => bossRules(x)?.layer?.(x, fen))).squares.map((m) => m.square));
      },
      hidden: () => new Set([...r.darkSquares(), ...r.sideBosses().flatMap((x) => trackedPieces(x).map(([, sq]) => sq))]),
      aloft: () => r.sideBosses().flatMap((x) => (x.powers?.airborne ?? []).map((p) => (x.crowdSide === "w" ? p.piece.toUpperCase() : p.piece.toLowerCase()))),
    };
    // (The Dice Block's step, chess tower-dice.ts: the same marks as the piece items read.)
    // (Freeze's and Roadblock's holds, chess tower-uses.ts (v2, Dec 7): their targets picked as the turn begins again, after the roll's.)
    steps = { item: itemStep(env), dice: diceStep(env), use: useStep(env), env };
    ITEM_STEPS.set(r, steps);
  }
  return steps;
}
const towerItemStep = (r: MatchRunner): BossStep => towerSteps(r).item;

/** A boss in full on a side of several: the battle's shared fields from `b` (the boss in focus), his own part from `own`. */
function withOwn(b: BossState, own: BossOwn): BossState {
  const shared: Partial<BossState> = { ...b };
  for (const k of BOSS_OWN_FIELDS) delete shared[k];
  return { ...shared, ...own } as BossState;
}

/** A boss's own part (BossOwn): his id, strength and powers. */
function ownOf(b: BossState): BossOwn {
  const own: Partial<Record<keyof BossOwn, unknown>> = {};
  for (const k of BOSS_OWN_FIELDS) if (b[k] !== undefined) own[k] = b[k];
  return own as BossOwn;
}

/** The boss view's `swap` (NetBoss powers): the judge's look past the crowd's moves, when it has one. */
const swapView = (look: Record<string, string>): { swap?: Record<string, string> } => (Object.keys(look).length ? { swap: look } : {});

export class MatchRunner {
  state: MatchState;
  boards = new Map<number, BoardState>();
  /** Groups for the round currently dealt. */
  groups = new Map<number, string[]>();
  private retiredThisRound: { boardId: number; reason: RetireReason }[] = [];
  private usedFamilies = new Set<string>();
  private top: TopMovesCache;
  /** This round's searches over chosen moves (`ahead`). */
  private scored = new ScoreCache();

  constructor(
    private readonly opts: {
      settings: Settings;
      rng: Rng;
      engines: readonly EngineLike[];
      library: readonly Opening[];
      entrants: readonly Entrant[];
      /** Boss raid: the side the crowd plays (White unless "b": a test switch, so the God King can be seen in black). */
      raidSide?: Side;
      /** A scripted battle (the tutorials' demos): the engine given plays the script, so the easy stand-in never draws his moves. */
      scripted?: boolean;
      /**
       * The clock for powers that run in real time (the hippo gardener's seeds), in ms: the lobby's (the server's time)
       * online, the page's visible time solo. Without one, a stand-in (Battle.now).
       */
      clock?: () => number;
      /** A 50 v 50's parties (each the entrant ids of one): each plays the match on one team (core's assignTeams). */
      together?: readonly (readonly string[])[];
    },
    /** restore's own: the match as its snapshot left it (restore puts in the rest), nothing of a new match set up. */
    restoring?: Pick<RunnerSnapshot, "state">,
  ) {
    this.top = new TopMovesCache(opts.settings.botCandidateMoves);
    if (restoring) {
      this.state = restoring.state;
      return;
    }
    const plan = stagePlan(opts.settings);
    const boardCount = plan[0]?.boards ?? 1;
    const plies = openingPlies(opts.settings);
    // With colors per stage, half the boards have White to move and half Black (the opening one ply longer).
    const raidBlack = !!opts.settings.raid && opts.raidSide === "b";
    const blackBoards = raidBlack ? boardCount : opts.settings.colourPerStage && boardCount >= 2 ? Math.floor(boardCount / 2) : 0;
    const unusual = boardCount - blackBoards > 2 ? 1 : 0;
    const whiteOpenings = pickOpenings(opts.rng, opts.library, { classic: boardCount - blackBoards - unusual, unusual }, plies, opts.settings.openingBalance);
    const blackOpenings = pickOpenings(
      opts.rng,
      opts.library,
      { classic: blackBoards, unusual: 0 },
      plies + 1,
      opts.settings.openingBalance,
      new Set(whiteOpenings.map((o) => o.family)),
    );
    const openings = [...whiteOpenings.map((o) => [o, plies] as const), ...blackOpenings.map((o) => [o, plies + 1] as const)];
    if (openings.length < boardCount) throw new Error("Not enough openings in the library");
    openings.forEach(([o, n], i) => {
      this.boards.set(i, newBoard(i, o, n));
      this.usedFamilies.add(o.family);
    });
    this.state = createMatch(opts.entrants, openings.map((_, i) => i), opts.settings);
    // Crowd 50 v 50: a random half play White all match, the rest Black (each party whole on one side).
    const teams = isTeamMatch(this.settings);
    this.state =
      teams && opts.together?.length
        ? assignTeams(this.state, opts.rng, Math.floor(this.alive().length / 2), opts.together)
        : assignColours(this.state, opts.rng, teams ? Math.floor(this.alive().length / 2) : this.whiteSeats());
    if (this.settings.raid) this.startRaid();
    // (A start set before the match, the ?start= test switch: Random opening is the openings above; Freestyle here.)
    else this.setUpStart();
  }

  /**
   * Crowd 50 v 50's start (the pre-game vote "How does it start?"; docs/decisions/2026-10-24-opening-vote.md), set up
   * before move 1 on every board still at its start (the 50 v 50 has one, so everyone shares it). Normal: the starting
   * position; Random opening: a balanced named line from the library, `openingMoves` moves a side in, as Classic's boards
   * are drawn; Freestyle: a Chess960 start drawn from the match's own random source (never the usual one), in a base at
   * ply 0. A board already as asked is left alone (so Normal draws nothing), and once a move is played nothing changes.
   */
  private setUpStart() {
    if (!isTeamMatch(this.settings) || this.settings.raid || this.state.round > 0) return;
    const want = this.settings.crowdStart ?? "normal";
    const plies = openingPlies(this.settings);
    for (const id of this.state.boards) {
      const b = this.boards.get(id)!;
      if (b.history.length !== b.openingPlies) continue;
      const now = b.opening.id === FREESTYLE_OPENING.id ? "freestyle" : b.openingPlies > 0 ? "random" : "normal";
      if (now === want && (want === "freestyle" || b.openingPlies === plies)) continue;
      this.freshStart(id, b.generation);
    }
  }

  /** A board slot's fresh game from this match's start: Freestyle's own Chess960 start, else an opening from the library. */
  private freshStart(id: number, generation: number) {
    if (this.settings.crowdStart === "freestyle") {
      this.boards.set(id, freestyleBoard(id, freestyleStart(this.opts.rng).fen, generation));
      return;
    }
    const plies = openingPlies(this.settings);
    const [opening] = pickOpenings(this.opts.rng, this.opts.library, { classic: 1, unusual: 0 }, plies, this.settings.openingBalance, this.usedFamilies);
    const chosen = opening ?? this.opts.library.find((o) => o.expected[plies] !== undefined && !startsInCheck(o, plies)) ?? this.opts.library[0]!;
    this.usedFamilies.add(chosen.family);
    this.boards.set(id, newBoard(id, chosen, plies, generation));
  }

  /** Boss raid: the boss is there from the start, from the starting position; strikes stop at half the group; the King has every charge. */
  private startRaid() {
    if ((this.settings.bossIds?.length ?? 0) > 1) return this.startSide();
    const id = this.state.boards[0]!;
    const board = this.boards.get(id)!;
    const n = this.alive().length;
    this.bossLast = null;
    // Which boss: the one picked, else a random playable one (not the one to avoid). One draw from the match's random
    // source, which also seeds its powers.
    const seed = Math.floor(this.opts.rng() * 2 ** 32);
    // (Never a boss that's resting: a kill switch, rosterWithout.)
    const def = chooseBoss(seed / 2 ** 32, this.settings.bossId, this.settings.bossAvoid, rosterWithout(this.settings.bossesOff), this.settings.bossUnfinished, !!this.settings.bossHidden);
    let crowdSide = sideToMove(board.fen);
    // Every raid starts from the starting position, no opening moves (Eric, Oct 21: "Everything starts from the starting
    // position... the more I play it, the more it's a must"), but with `raidOpening` (tests that need a book position) only
    // a boss marked `fromStart`. The crowd keeps the side the usual pick gave it, so against a crowd that's Black the boss
    // moves first. A boss who always plays Black (Hollow): if the usual pick made the crowd Black, he claims the dark side
    // before move 1.
    const opening = bossRules(def)?.opening;
    const claimed = !!opening?.crowdWhite && crowdSide === "b" && !this.settings.bossMateTest && !this.settings.bossWinTest && !this.settings.towerItemTest;
    if (!this.settings.raidOpening || opening?.fromStart) this.boards.set(id, newBoard(id, BOSS_OPENING, 0, board.generation));
    if (opening?.crowdWhite) crowdSide = "w";
    // Anything else the boss does to the board before move 1 (Big Boy eats one of the crowd's center pawns).
    let setUp = opening?.setUp?.(this.battle, { boardId: id, seed, crowdSide, generation: board.generation }) ?? null;
    // (Test switch: the crowd White, mated in one, the boss to move. Instead of any other set-up.)
    if (this.settings.bossMateTest) {
      this.boards.set(id, newBoard(id, { ...BOSS_OPENING, moves: [...MATE_TEST_MOVES] }, MATE_TEST_MOVES.length, board.generation));
      crowdSide = "w";
      setUp = null;
    }
    // (Test switch: the crowd White to move, mating in one. Instead of any other set-up.)
    if (this.settings.bossWinTest) {
      this.boards.set(id, newBoard(id, { ...BOSS_OPENING, moves: [...WIN_TEST_MOVES] }, WIN_TEST_MOVES.length, board.generation));
      crowdSide = "w";
      setUp = null;
    }
    // (Test switch: a tower piece item's landing at once, the crowd White a pawn gone. Instead of any other set-up.)
    if (this.settings.towerItemTest) {
      this.boards.set(id, newBoard(id, { ...BOSS_OPENING, moves: [...ITEM_TEST_MOVES] }, ITEM_TEST_MOVES.length, board.generation));
      crowdSide = "w";
      setUp = null;
    }
    const fen = this.boards.get(id)!.fen;
    this.state = {
      ...this.state,
      players: this.state.players.map((p) => ({ ...p, colour: null, powerUps: 0 })),
      boss: {
        id: def.id,
        ...this.firstForm(def.id),
        powers: { ...initPowers(seed, fen, crowdSide), ...(claimed ? { claimed: true } : {}), ...(setUp ?? {}), ...(this.settings.bossNoUltTest ? { noUlt: true as const } : {}) },
        tier: this.settings.bossFixedElo || raidBossElo([]),
        // (A tower floor: the floor's strength, no offset or difficulty.)
        elo: this.towerStrength()?.rating ?? bossStrength(this.settings.bossFixedElo || raidBossElo([]), def, this.settings.bossDifficulty),
        crowdSide,
        startPly: this.boards.get(id)!.history.length,
        crowdMoves: 0,
        sinceKill: 0,
        kills: [],
        kingCharges: this.settings.kingChargesMax,
        kingMoves: [],
        kingStrikes: [],
        minSurvivors: Math.ceil(n / 2),
      },
    };
    this.preparePowers();
  }

  /**
   * Boss battle: the powers for the crowd turn about to begin (once per turn; see prepareTurn). None once the board's
   * game is over, but for his fifth carrot's moments (the pull and his win) when the same move stalemates or mates: they
   * play before the result, as after any fifth carrot. His move ended it otherwise (a mate, or a draw: stalemate,
   * repetition, fifty moves, too little material): the turn's events are cleared, as a new turn would. They have all
   * played (as the turn began, and while he thought: Moo's Full Moon, Folio's fold and Revision, Don Dough's dough,
   * Chandy's shot, Ginger's Super Freeze), so the last show neither waits for them again nor plays them again (review
   * of #787, finding 4).
   */
  private preparePowers() {
    this.setUpPowers();
    this.clearComb();
  }

  /** Bramble's honeycomb never leaves the crowd without a move off it, whatever else is on the board (brambleBattle.clear). */
  private clearComb() {
    if (this.combJob()) this.forEachBoss(() => brambleBattle.clear(this.battle, () => this.crowdAllowed() ?? legalMoves(this.boards.get(this.state.boards[0]!)!.fen)));
  }

  private setUpPowers() {
    const b = this.state.boss;
    if (!b?.powers) return;
    if (this.several()) return this.prepareSide();
    const board = this.boards.get(this.state.boards[0]!)!;
    const hisMoved = sideToMove(board.fen) === b.crowdSide;
    if (this.finalGameOver() && !carrotBattle.won(b)) {
      if (hisMoved && b.powers.events.length) this.state = { ...this.state, boss: { ...b, powers: { ...b.powers, events: [] } } };
      return;
    }
    if (!hisMoved) return;
    // (The boss's move just played: Hollow covers its piece's square after his first.)
    const next = this.prepareItems(b, (x, item) => prepareTurn(x, board.fen, this.settings.bossPowerTest, BOSS_POWERS, board.lastMove, false, undefined, item));
    this.state = { ...this.state, boss: next };
    // (A new turn set up: the boss's own match effect, once a turn: the Hidden Boss's bullet clock sets every bank.)
    if (next.powers?.turn !== b.powers.turn) bossRules(next)?.turnBegun?.(this.battle);
  }

  /**
   * A boss's turn set up (`prep`: prepareTurn, quiet or not) with the floor's items (v2, Dec 7; chess tower-uses.ts): the start items used
   * as the first turn is set up; Slow Start's turn changes before BOSS_POWERS.firstPassive + TOWER_SHOP.slowTurns quiet, nothing gathering
   * from time; and a Hush used (on an earlier turn of yours) quiets the first turn change at which a power would come (a passive's, an
   * ultimate or its warning, or a warning of his own: Dash's Rush), for every boss on the side at that change: his timing goes on as if it
   * had come (the passive's next turn; an ultimate due empties his meter and calls off his own warning, BossRules.calm), and the Hush is
   * spent then (`used.quiet`). A quiet turn change still shows what his move did (prepareTurn's everyTurn), so the Hush is never spent on
   * that (the review of #1318, M1). It waits while an ultimate of his is under way, unless that ultimate is his last for good (ultimateSpent:
   * the Stranger's after his last storm, Chub & Chirp's after the cast; ultCapped: a floor of three's): then his passive is all that's left.
   */
  private prepareItems(b: BossState, prep: (boss: BossState, item: { quiet?: boolean; still?: boolean }) => BossState): BossState {
    const items = this.settings.towerItems;
    const p = b.powers;
    if (!items?.length || !p) return prep(b, {});
    startItems(this.battle);
    const turn = crowdTurnOf(b);
    if (p.turn === turn) return b;
    if (carries(this.battle, "slow-start") && turn < BOSS_POWERS.firstPassive + TOWER_SHOP.slowTurns) return prep(b, { quiet: true, still: true });
    const kept = this.state.towerItems ?? [];
    const hush = items.findIndex((c, i) => c.item === "hush" && kept[i]?.used && (kept[i]!.used!.quiet ?? turn) === turn && turn > kept[i]!.used!.at + 1);
    if (hush < 0 || (p.ultAt !== undefined && !ultimateSpent(b) && !ultCapped(p))) return prep(b, {});
    const spent = kept[hush]!.used!.quiet === turn;
    // (Both on copies (a rule may change his state in place): the turn as it would come, and quiet. What wore off and what everyTurn shows
    // are in both, so a power came when the loud one has an event the quiet one lacks (the passive's or the ultimate's), an ultimate or a
    // warning the quiet one lacks, or his own warning started or come (BossRules.warned: Dash's Rush).)
    const loud = prep(structuredClone(b), {});
    const still = prep(structuredClone(b), { quiet: true });
    const rules = bossRules(b);
    const own = (x: BossState) => !!rules?.warned?.(x.powers!);
    const ult = (loud.powers!.ultAt !== undefined && loud.powers!.ultAt !== still.powers!.ultAt) || (loud.powers!.warnAt !== undefined && still.powers!.warnAt === undefined) || own(loud) !== own(still);
    if (!ult && loud.powers!.events.length <= still.powers!.events.length && !spent) return loud;
    let q: BossPowerState = { ...still.powers!, nextPassive: Math.max(still.powers!.nextPassive, loud.powers!.nextPassive) };
    if (ult) {
      delete q.warnAt;
      q.rageUsed = ragePoints(q, this.battle.rageRates?.() ?? BOSS_POWERS);
      q = rules?.calm?.(q, turn) ?? q;
    }
    if (!spent) {
      const list = itemsOf(this.battle);
      list[hush] = { ...list[hush]!, used: { ...kept[hush]!.used!, quiet: turn } };
      this.state = { ...this.state, towerItems: list };
    }
    return { ...still, powers: q };
  }

  /** Boss battle, Hollow's dark: the squares covered this turn (their pieces hidden; a move touching one goes unchecked). */
  darkSquares(): string[] {
    if (this.several()) return [...new Set(this.sideBosses().flatMap((b) => darkSquares(b)))];
    return darkSquares(this.state.boss);
  }

  /** Hollow's dark: a move attempt that touches a dark square, sent unchecked (see hollowBattle.darkTry). */
  darkTry(playerId: string, move: string): DarkTryResult {
    return this.asBoss(this.bossIndex("hollow"), () => hollowBattle.darkTry(this.battle, playerId, move));
  }

  /** The battle was Hollow's by his last bulb (Boss alone): for the result screen (the results' `blackout`). */
  get bossBlackout(): boolean {
    return this.sideBosses().some((b) => blackedOut(b));
  }

  /** Hollow's dark: each player's wrong attempts into the dark this round. */
  darkTries(): Record<string, number> {
    return this.asBoss(this.bossIndex("hollow"), () => hollowBattle.darkTries(this.battle));
  }

  /**
   * Boss battle, Grex's fire: the tiles ablaze this crowd turn where a crowd piece left after the move burns (a piece his
   * Roman candle only chars isn't counted: fireBurns).
   */
  fireBurn(): string[] {
    if (this.several()) return [...new Set(this.sideBosses().flatMap((b) => fireBurns(b)))];
    return this.state.boss ? fireBurns(this.state.boss) : [];
  }

  /**
   * Boss battle, the crowd's turn: the judge's look past its moves (BossRules.judgeAfter: Sawyer's Saw Swap, Eric, Nov 21): the moves
   * this turn that set off a power as they land, each with the board after it (the boss to move), on which the judge scores the move.
   * The lobby sends them in the scoring job (`swap`) and the devices prefetch their boards with the turn's own. None on another board,
   * on the boss's turn, or with several bosses on the side (judgeSwaps).
   */
  judgeAfter(boardId = this.state.boards[0]!): Record<string, string> {
    const b = this.state.boss;
    const board = this.boards.get(boardId);
    if (!b?.powers || this.several() || boardId !== this.state.boards[0] || !board || sideToMove(board.fen) !== b.crowdSide) return {};
    const look = bossRules(b)?.judgeAfter;
    return look ? look(this.battle, this.crowdAllowed(boardId) ?? legalMoves(board.fen)) : {};
  }

  /**
   * The scorer's Saw Swap scores (BoardEvaluation.swapped) this runner takes: for the moves it finds set off the swap itself
   * (judgeAfter), each a chance. Any other (a host's word on another move, junk) is left out: that move is scored as it stands.
   */
  private swapsFor(boardId: number, swapped: unknown): Record<string, number> {
    if (!swapped || typeof swapped !== "object") return {};
    const want = this.judgeAfter(boardId);
    return Object.fromEntries(
      Object.entries(swapped as Record<string, unknown>).filter((e): e is [string, number] => Object.hasOwn(want, e[0]) && typeof e[1] === "number" && Number.isFinite(e[1]) && e[1] >= 0 && e[1] <= 1),
    );
  }

  /** Boss battle: the moves the crowd may play this turn (a power's limits, the Last Stand's barred move); null: any. */
  crowdAllowed(boardId = this.state.boards[0]!): string[] | null {
    const b = this.state.boss;
    if (!b) return null;
    const fen = this.boards.get(boardId)!.fen;
    // (Several bosses: every boss's marks and limits at once: sideCrowdAllowed. One: crowdAllowed, as ever.)
    const allowed = this.several() ? sideCrowdAllowed(this.sideBosses(), fen) : crowdAllowed(b, fen);
    // (The Dice Block's holds: a held piece of his isn't taken while it's held: chess tower-dice.ts diceMarks.)
    return this.withDice(allowed, fen);
  }

  /**
   * `allowed` (the side to move's moves under the bosses' rules; null: every legal move) with the Dice Block's holds on top (chess
   * tower-dice.ts diceMarks: his held pieces don't move, and a held piece of his that isn't a pawn isn't taken). A hold that would leave
   * no move lifts, as every mark does.
   */
  private withDice(allowed: string[] | null, fen: string): string[] | null {
    const b = this.state.boss;
    const marks = b && this.state.towerItems?.length ? diceMarks(this.state.towerItems, b.crowdMoves, fen, this.boards.get(this.state.boards[0]!)!.history) : null;
    if (!b || !marks) return allowed;
    const layer = mergeLayers(b.crowdSide, [marks]);
    const legal = legalMoves(fen);
    const base = allowed ?? legal;
    const left = base.filter((m) => !layerStop(layer, fen, m));
    if (!left.length || left.length === base.length) return allowed;
    return left;
  }

  /**
   * Rolls `holder`'s Dice Block now (their tap on Roll; chess tower-dice.ts rollDice): drawn from the floor's dice seed over what can land
   * now, kept in the state, and due to land as the crowd's turn begins again (the drivers set this turn aside and begin it again). Null:
   * it can't be rolled now (diceRefusal says why).
   */
  rollDice(holder: string) {
    return rollDice(this.battle, holder, towerSteps(this).env);
  }

  /** Why `holder`'s Dice Block can't be rolled now, or null: it can (the God King's menu greys it with the reason; "nothing" reads the board). */
  diceRefusal(holder: string, full = false): DiceRefusal | null {
    return full ? diceRollable(this.battle, holder, towerSteps(this).env) : diceRefusal(this.battle, holder);
  }

  /**
   * Why `holder`'s item can't be used from the God King's menu now (v2, Dec 7; chess tower-uses.ts useRefusal), or null: it can. `full`:
   * Freeze and Roadblock read the board for something to hold. `by`: the player using it (a Crystal Ball's cap, TOWER_SHOP.helpedMax).
   */
  useRefusal(holder: string, item: string, full = false, by?: string): UseRefusal | null {
    if (!usable(item)) return "none";
    const side = this.sideBosses();
    // (Lullaby: every meter empty and no ultimate warned. Extra Strike: he has struck this move already, or his help doesn't work here.)
    // (His own warning counts too: Dash's Rush, Folio's crease line; BossRules.warned.)
    const calm = side.every((x) => !x.powers || ((rageOf(x) ?? 0) <= 0 && (x.powers.warnAt === undefined || x.powers.ultAt !== undefined) && !bossRules(x)?.warned?.(x.powers)));
    const b = this.state.boss;
    const struck = !b || !!b.staggerNext || side.some((x) => bossRules(x)?.blocksKing);
    return useRefusal(this.battle, holder, item, towerSteps(this).env, { calm, struck }, full, by);
  }

  /**
   * `holder` uses their item from the God King's menu now (v2, Dec 7; docs/decisions/2026-12-07-tower-shop-v2-items.md), and it's kept as
   * used: Extra Time adds TOWER_SHOP.extraTimeSeconds to the clock's bank (everyone still in: solo's one, a party's team clock); Lullaby
   * empties every boss's meter, a warned ultimate called off, and what he keeps of his own toward one (BossRules.calm: Dash's warned Rush,
   * Folio's crease line, Chandy's Dodge meter, a lone Wrangler's, Birdie's fall; the review of #1318, m5); Hush quiets the next turn change at which a power would come (preparePowers);
   * Extra Strike is the God King's Strike without a charge (callStrike, `free`); Freeze and Roadblock land as their step once the turn begins
   * again (chess tower-uses.ts). The drivers then set the turn aside and begin it again, as for a Dice Block's roll (Extra Strike excepted:
   * it plays as the Strike does, the move going on). The Crystal Ball (phase C) is only kept as used, helping `playerId`'s move this turn
   * (tower-uses.ts helpedOn): the drivers show that player the engine's lines, the turn goes on, and the clock doesn't stop. `at` (solo: a
   * Crystal Ball the server spent on your move `at`, whose answer came after that move went in): kept used on that move, no lines.
   * False: it can't be used now (useRefusal says why).
   */
  useTowerItem(holder: string, item: string, playerId?: string, at?: number): boolean {
    if (item === CRYSTAL_BALL) {
      const by = playerId ?? [...this.groups.values()][0]?.[0];
      if (by === undefined) return false;
      const why = this.useRefusal(holder, item, false, by);
      if (why && !(at !== undefined && why === "turn")) return false;
      return markUsed(this.battle, holder, item, by, at);
    }
    // (`full`: Freeze and Roadblock never spent with nothing of theirs to hold; the review of #1318, a nit.)
    if (this.useRefusal(holder, item, true)) return false;
    if (item === "extra-strike") {
      // (The Strike itself, free: as a call of his that came, by whoever used it.)
      const id = playerId ?? [...this.groups.values()][0]?.[0];
      if (!id || !this.callStrike(id, true).struck) return false;
    }
    if (!markUsed(this.battle, holder, item)) return false;
    if (item === "extra-time") {
      const ms = TOWER_SHOP.extraTimeSeconds * 1000;
      this.state = { ...this.state, players: this.state.players.map((p) => (p.alive ? { ...p, bankMs: p.bankMs + ms } : p)) };
    }
    if (item === "lullaby")
      this.eachBoss((p, rules) => {
        if (p.ultAt !== undefined) return p;
        const { warnAt: _w, ...rest } = p;
        const q = { ...rest, rageUsed: ragePoints(p, this.battle.rageRates?.() ?? BOSS_POWERS) };
        return rules?.calm?.(q, p.turn) ?? q;
      });
    return true;
  }

  /** Every boss on the side's powers through `fn` (each in focus in turn, with his rules; one boss: him). */
  private eachBoss(fn: (p: BossPowerState, rules: BossRules | null) => BossPowerState) {
    const n = this.several() ? this.state.bosses!.length : 1;
    for (let i = 0; i < n; i++)
      this.asBoss(this.several() ? i : -1, () => {
        const b = this.state.boss;
        if (b?.powers) this.state = { ...this.state, boss: { ...b, powers: fn(b.powers, bossRules(b)) } };
      });
  }

  /** Side to move on each board in play. */
  boardSides(): Map<number, Side> {
    return new Map(this.state.boards.map((id) => [id, sideToMove(this.boards.get(id)!.fen)]));
  }

  /** How many players play White this stage: half (null when colors aren't fixed: one board left, or the final). */
  private whiteSeats(): number | null {
    if (!this.settings.colourPerStage || this.state.boards.length < 2 || this.state.final) return null;
    return Math.floor(this.alive().length / 2);
  }

  get settings() {
    return this.opts.settings;
  }

  /** Crowd augments: the move clock for the rounds from now on (a fixed one: it replaces a rising schedule). */
  setMoveClock(seconds: number): void {
    this.opts.settings = { ...this.opts.settings, moveClockSeconds: seconds, moveClockSteps: [] };
  }

  /**
   * The move number this round's clock goes by: the top bar's "Move N" on the board in play (the team final and the
   * duel play on the same board, so they carry on counting). A boss battle rewinds the board to an earlier position
   * of the game, but not the clock: its moves count on from the move the game had reached.
   */
  clockMove(boardId?: number): number {
    const b = this.state.boss;
    if (b?.clockFromMove !== undefined) return b.clockFromMove + b.crowdMoves;
    const board = this.boards.get(boardId ?? this.state.boards[0]!);
    return board ? moveNumber(board.fen) : 1;
  }

  /** This round's move clock in seconds (see moveClockAt): the same everywhere a clock is set. */
  moveClock(boardId?: number): number {
    // (Dash's clock: a scrambled move's seconds, a slapped move's shorter clock on a raid's timer: dashMoveClock.)
    // (Chub & Chirp's Short fuse, Turf's second hold: a third off. Never on a tower floor: no Turf there.)
    return fuseClock(this.state.boss, dashMoveClock(this.several() ? this.sideBosses().find((b) => b.id === "dash") : this.state.boss, moveClockAt(this.settings, this.clockMove(boardId))));
  }

  /** The time control's increment for this round's clock on screen (seconds), less Chub & Chirp's Short fuse cut (Turf). */
  incrementNow(): number {
    return fuseIncrement(this.state.boss, this.settings.timeIncrementSeconds);
  }

  /**
   * How long a player may think this round: their bank plus the increment, capped by this move's clock. On the bullet
   * clock (the Hidden Boss's ultimate), no per-move cap: the bank, plus its increment once he has added one.
   */
  allowedMsFor(playerId: string): number {
    const board = [...this.groups].find(([, ids]) => ids.includes(playerId))?.[0];
    return allowedMs(this.player(playerId), this.roundSettings(board), this.clockMove(board));
  }

  /**
   * The settings with this round's clock fixed in moveClockSeconds (for the bots' timing and capping think times). On the
   * bullet clock: its own increment (none for its first moves, then BOSS_POWERS.bulletIncrementSeconds: bulletIncrement),
   * and a cap no bank can reach (the bullet bank plus the increment on every move a battle can have), so the bank decides.
   */
  private roundSettings(boardId?: number): Settings {
    if (!bulletClock(this.state.boss)) return { ...this.settings, moveClockSeconds: this.moveClock(boardId), moveClockSteps: [], timeIncrementSeconds: fuseIncrement(this.state.boss, this.settings.timeIncrementSeconds) };
    return {
      ...this.settings,
      moveClockSeconds: BOSS_POWERS.bulletBankSeconds + BOSS_POWERS.bulletIncrementSeconds * this.settings.bossMaxMoves,
      moveClockSteps: [],
      timeIncrementSeconds: bulletIncrement(this.state.boss),
    };
  }

  /**
   * A Boss Battle party's one team clock (BOSS_CLOCK): every member's bank set to the team's, so each one's allowed time
   * and bossOutOfTime read the team's. The lobby works it out from the turn's length (the time until it resolved).
   */
  setTeamBank(ms: number): void {
    this.state = { ...this.state, players: this.state.players.map((p) => (p.alive ? { ...p, bankMs: Math.max(0, Math.round(ms)) } : p)) };
  }

  /**
   * The time already spent on this turn (`ms`), charged to the bank of everyone still in (solo's one, a party's team clock) as the turn is
   * set aside to be dealt again (a Battle Tower item used, a Dice Block rolled; the review of #1318, m4): the turn dealt again starts from
   * the bank as it is, so a used item never gives that time back. No increment: no move was made.
   */
  chargeTurn(ms: number): void {
    const spent = Math.max(0, Math.round(ms));
    if (!spent) return;
    this.state = { ...this.state, players: this.state.players.map((p) => (p.alive ? { ...p, bankMs: Math.max(0, p.bankMs - spent) } : p)) };
  }

  /** The team's bank now (a party): the first member still in's. */
  teamBankMs(): number {
    return this.alive()[0]?.bankMs ?? 0;
  }

  /**
   * The battle's one clock (Settings.bossMatchClockSeconds; Eric, Dec 21, the Abominable Snowman: "You have to beat the snowman in 3
   * minutes, it's a timer that never stops running, there are no turn timers"): started at `now` (the host's clock: the server's online,
   * the device's alone) as the battle's first turn begins, once; kept in the boss's state (`clockEndsAt`), so a rejoin or a restored lobby
   * carries it on. It runs through both sides' turns and never stops. The bank is only its mirror: syncMatchClock sets it to what's left,
   * so the bank's own rules (a turn's deadline, bossOutOfTime, the battle lost on time) are the clock's. Returns when it runs out (null:
   * no such clock here).
   */
  startMatchClock(now: number): number | null {
    const b = this.state.boss;
    const s = this.settings.bossMatchClockSeconds;
    if (!b || !s || b.result) return b?.clockEndsAt ?? null;
    if (b.clockEndsAt === undefined) this.state = { ...this.state, boss: { ...b, clockEndsAt: now + s * 1000 } };
    return this.state.boss!.clockEndsAt!;
  }

  /** The battle's one clock is on (started): its end, else null. */
  matchClockEndsAt(): number | null {
    return this.state.boss?.clockEndsAt ?? null;
  }

  /** The bank set to what's left of the battle's one clock at `now` (none left: 0, so the battle is lost on time). No clock: nothing. */
  syncMatchClock(now: number): void {
    const end = this.matchClockEndsAt();
    if (end !== null) this.setTeamBank(Math.max(0, end - now));
  }

  /**
   * A turn on the battle's one clock that ended at `at` (its pick, or its deadline): the time to take off the bank so that it leaves
   * exactly what the clock has left then (finishRound's `teamMs`), whatever stood still in it meanwhile (the God King's strike stops no
   * clock here).
   */
  matchClockSpent(at: number): number {
    const end = this.matchClockEndsAt();
    return end === null ? 0 : Math.max(0, this.teamBankMs() - Math.max(0, end - at));
  }

  /**
   * The battle's bank has run out: under the Hidden Boss's bullet clock (his ultimate), or on Boss Battle's own clock
   * (`bossClock`, BOSS_CLOCK: 10 + 10), nobody still in the battle has any time left in their bank. The battle is lost on
   * time (finishBossBattle).
   */
  bossOutOfTime(): boolean {
    const alive = this.alive();
    return this.bankLoses() && alive.length > 0 && alive.every((p) => p.bankMs <= 0);
  }

  /** An empty bank loses this battle. */
  private bankLoses(): boolean {
    if (!this.state.boss || (!bulletClock(this.state.boss) && !this.settings.bossClock)) return false;
    // (Against a boss with noTimeLoss, Dash, an empty bank isn't a loss: a move nobody picked in time is played for the crowd.)
    return !(bossRules(this.state.boss)?.noTimeLoss || (this.several() && this.sideBosses().some((b) => bossRules(b)?.noTimeLoss)));
  }

  /**
   * This turn ran out with nobody's move in: does that empty the bank of everyone still in, so the battle is lost on time whatever the
   * scores say? Then the banks are emptied and it's true: the caller ends the battle now and asks for no scores (Dec 24; the Snowman's 20
   * seconds of nothing, Dec 22, in every boss battle). Not a turn cut shorter than the bank (Turf's Short fuse), nor one a bot with a bank
   * of its own is in. `team`: the bank is the team's one (a party, online or solo's with bots).
   */
  loseOnTime(team = false): boolean {
    const alive = this.alive();
    if (!this.bankLoses() || !alive.length) return false;
    if (!team && alive.some((p) => p.isBot)) return false;
    const inc = this.roundSettings().timeIncrementSeconds * 1000;
    if (alive.some((p) => p.bankMs + inc > this.allowedMsFor(p.id))) return false;
    this.setTeamBank(0);
    return true;
  }

  /**
   * Pre-game votes: settings from the winning options (how it ends, the clock) for the rest of the match. A time
   * control (the clock vote) also sets the bank everyone starts with, as long as no move has been played.
   */
  patchSettings(patch: Partial<Settings>): void {
    this.opts.settings = { ...this.opts.settings, ...patch };
    if (patch.timeBankSeconds !== undefined) this.state = startBanks(this.state, this.settings);
    // (The start vote: the board set up afresh from the start that won, before move 1.)
    if (patch.crowdStart !== undefined) this.setUpStart();
  }

  /**
   * The 50 v 50's votes during the game (CROWD_MIDGAME; their words: midgameVote in votes.ts): the winning option's change, made now,
   * and the settings it changed (the lobby keeps them and sends them with the vote's result, so every app agrees). Continue and
   * Same time change nothing.
   */
  applyMidgame(vote: MidgameVoteId, option: string): Partial<Settings> {
    if (vote === "restart") return option === "random" || option === "restart" ? this.restartGame(option) : {};
    if (option === "double") return this.doubleClock();
    if (option === "extra") return this.grantExtraTime();
    return {};
  }

  /**
   * "Play on or start over?": a new game on the board (a new generation, so every device replays it from its start). Restart: this
   * game's own start (the usual position, the same Freestyle shuffle or the same opening, played out again). Random opening: a new
   * balanced named opening, `CROWD_START.randomOpeningMoves` a side in, never one this match has had (a Freestyle game: a new
   * shuffle). The cuts stay at their move numbers on the new board (crowdStageFrom: this stage counts from its start), so the
   * opening allowance applies again by itself; scores, streaks, power-ups and misses stay; every bank refills, as at move 1.
   */
  private restartGame(kind: "random" | "restart"): Partial<Settings> {
    const id = this.state.boards[0]!;
    const old = this.boards.get(id)!;
    const generation = old.generation + 1;
    const freestyle = old.opening.id === FREESTYLE_OPENING.id;
    if (kind === "restart") {
      const start = baseAt(0, old.bases).fen;
      this.boards.set(id, freestyle ? freestyleBoard(id, start, generation) : newBoard(id, old.opening, old.openingPlies, generation));
    } else if (freestyle) {
      // (Another shuffle than this one: a second draw in the rare case the first is the same.)
      const first = freestyleStart(this.opts.rng).fen;
      this.boards.set(id, freestyleBoard(id, first === baseAt(0, old.bases).fen ? freestyleStart(this.opts.rng).fen : first, generation));
    } else {
      const plies = 2 * CROWD_START.randomOpeningMoves;
      const [opening] = pickOpenings(this.opts.rng, this.opts.library, { classic: 1, unusual: 0 }, plies, this.settings.openingBalance, this.usedFamilies);
      const chosen = opening ?? this.opts.library.find((o) => o.id !== old.opening.id && o.expected[plies] !== undefined && !startsInCheck(o, plies)) ?? this.opts.library[0]!;
      this.usedFamilies.add(chosen.family);
      this.boards.set(id, newBoard(id, chosen, plies, generation));
    }
    const patch: Partial<Settings> = { crowdStageFrom: { stage: this.state.stage, move: Math.floor(this.boards.get(id)!.openingPlies / 2) } };
    this.opts.settings = { ...this.opts.settings, ...patch };
    const bank = this.settings.timeBankSeconds * 1000;
    this.state = { ...this.state, players: this.state.players.map((p) => (p.alive ? { ...p, bankMs: bank } : p)) };
    return patch;
  }

  /** Double time: from here on every clock is doubled (the move's limit, the seconds added each move, every bank), never less. */
  private doubleClock(): Partial<Settings> {
    const by = (this.settings.crowdMidgame ?? CROWD_MIDGAME).doubleBy;
    const patch: Partial<Settings> = { moveClockSeconds: this.settings.moveClockSeconds * by, timeIncrementSeconds: this.settings.timeIncrementSeconds * by, moveClockSteps: [] };
    this.opts.settings = { ...this.opts.settings, ...patch };
    this.state = { ...this.state, players: this.state.players.map((p) => (p.alive ? { ...p, bankMs: p.bankMs * by } : p)) };
    return patch;
  }

  /** Extra time: each player still in gets their extra 30 s (CROWD_MIDGAME.extraTimes; extraTimeAt says when one starts). */
  private grantExtraTime(): Partial<Settings> {
    const n = (this.settings.crowdMidgame ?? CROWD_MIDGAME).extraTimes;
    const patch: Partial<Settings> = { crowdExtraTime: true };
    this.opts.settings = { ...this.opts.settings, ...patch };
    this.state = { ...this.state, players: this.state.players.map((p) => (p.alive ? { ...p, extraTimes: n } : p)) };
    return patch;
  }

  /** A player's extra 30 s left (none unless the time vote's Extra time won). */
  extraTimesLeft(id: string): number {
    return this.settings.crowdExtraTime ? (this.state.players.find((p) => p.id === id)?.extraTimes ?? 0) : 0;
  }

  /** The extra time each player started on this move (the lobby's round, solo's), spent. */
  spendExtraTimes(used: Readonly<Record<string, number>>): void {
    if (!Object.keys(used).length) return;
    this.state = { ...this.state, players: this.state.players.map((p) => (used[p.id] ? { ...p, extraTimes: Math.max(0, (p.extraTimes ?? 0) - used[p.id]!) } : p)) };
  }

  private replaceBoard(id: number): void {
    const old = this.boards.get(id)!;
    // (Freestyle: a new game from another Chess960 start.)
    if (this.settings.crowdStart === "freestyle" && isTeamMatch(this.settings)) return this.freshStart(id, old.generation + 1);
    const side = sideToMove(old.fen);
    const plies = side === "w" ? openingPlies(this.settings) : openingPlies(this.settings) + 1;
    const [opening] = pickOpenings(
      this.opts.rng,
      this.opts.library,
      { classic: 1, unusual: 0 },
      plies,
      this.settings.openingBalance,
      this.usedFamilies,
    );
    const fallback = this.opts.library.find((o) => o.expected[plies] !== undefined && !startsInCheck(o, plies) && !this.usedFamilies.has(o.family));
    const chosen = opening ?? fallback ?? this.opts.library[0]!;
    this.usedFamilies.add(chosen.family);
    this.boards.set(id, newBoard(id, chosen, plies, old.generation + 1));
  }

  /**
   * Groups the players for the next round. Boards are never swapped: a board
   * whose game has ended leaves play (its players spread over the others until
   * the cut), unless it's the last board, which then gets a fresh opening.
   * In the final, the "group" is the finalist whose turn it is.
   */
  /** Boss battle: humans who called the King this move (set by the screens or the lobby server before scoring). */
  kingCallers = new Set<string>();
  /** Boss battle: humans who called for the King's strike this move. */
  kingStrikers = new Set<string>();
  /** Boss battle: how many bots back a strike this move (drawn when a human first calls for one). */
  private strikeBots: number | null = null;

  deal(): Map<number, string[]> {
    this.retiredThisRound = [];
    this.kingCallers = new Set();
    this.kingStrikers = new Set();
    this.strikeBots = null;
    this.planned = new Map();
    this.planning = null;
    this.scored.clear();
    // (The 50 v 50 rework plays one game to its end: a game over ends the match, endGameIfOver, before anything is dealt.)
    const over = this.reworked ? [] : this.state.boards.filter((id) => boardStatus(this.boards.get(id)!).gameOver);
    if (over.length) {
      const live = this.state.boards.filter((id) => !over.includes(id));
      for (const id of over) this.retiredThisRound.push({ boardId: id, reason: "game_over" });
      if (live.length) this.state = { ...this.state, boards: live };
      else {
        this.replaceBoard(over[0]!);
        this.state = { ...this.state, boards: [over[0]!] };
        this.retiredThisRound = [{ boardId: over[0]!, reason: "replaced" }];
      }
    }
    if (this.state.boss) {
      // (A step of the crowd's turn may have changed the board since it was set up.)
      this.clearComb();
      // Boss battle: everyone left picks the crowd's move together (call playBoss first when it's the boss's turn).
      this.groups = new Map([[this.state.boards[0]!, this.alive().map((p) => p.id)]]);
    } else if (this.state.final) {
      this.groups = new Map([[this.state.boards[0]!, [finalMover(this.state.final)]]]);
    } else if (isTeamMatch(this.settings)) {
      // Crowd 50 v 50: the team whose side is to move picks; the other team watches.
      const board = this.state.boards[0]!;
      const side = sideToMove(this.boards.get(board)!.fen);
      this.groups = new Map([[board, this.alive().filter((p) => p.colour === side).map((p) => p.id)]]);
    } else {
      this.groups = assignGroups(this.opts.rng, this.state, this.settings, undefined, this.boardSides());
    }
    // Bots' thinking times are drawn now, so a screen can show each bot finishing at its moment.
    const picking = new Set([...this.groups.values()].flat());
    const round = this.roundSettings();
    this.botThink = new Map(
      this.alive()
        .filter((p) => p.isBot && picking.has(p.id))
        .map((p) => [p.id, Math.min(botThinkMs(this.opts.rng, round), allowedMs(p, round))]),
    );
    return this.groups;
  }

  /** Each bot's thinking time this round (ms after the round starts). */
  botThinkTimes(): Record<string, number> {
    return Object.fromEntries(this.botThink);
  }

  /** Starts this round's top-move searches now, so scoring after the picks lock is quick. */
  prefetch(): void {
    // (With the boards after Sawyer's Saw Swap the judge looks at: judgeAfter.)
    this.top.prefetch(this.opts.engines, [...[...this.groups.keys()].map((id) => this.boards.get(id)!.fen), ...Object.values(this.judgeAfter())]);
  }

  /** The engine's own top moves in a position (the same cached search as topMovesFor's), no boss rule applied. */
  engineTop(fen: string): Promise<MoveScore[]> {
    return this.top.get(this.opts.engines[0]!, fen);
  }

  /**
   * The engine's top moves in a position (shared with scoring, so a prefetched search is reused). Boss battle, the
   * crowd's turn: only the moves allowed this turn (a power's limits; the Last Stand's barred move), as the judge
   * sees them, so a power-up's hints and the eval bar follow the crowd's rules too (but for Chub & Chirp's race, where
   * solo's bar reads engineTop).
   */
  async topMovesFor(fen: string): Promise<MoveScore[]> {
    const engine = this.opts.engines[0]!;
    const all = await this.engineTop(fen);
    const id = this.state.boards[0];
    const crowdTurn = !!this.state.boss && id !== undefined && this.boards.get(id)?.fen === fen;
    const allowed = crowdTurn ? (this.crowdAllowed(id) ?? undefined) : undefined;
    // (The boss's rules for the judge, e.g. Grex's fire: a piece left on a tile ablaze counts as gone, and the moves
    // that save it are always looked at.)
    const side = crowdTurn ? this.sideBosses() : [];
    const escapes = sideMustScore(side, fen).filter((m) => !all.some((x) => x.move === m) && (!allowed || allowed.includes(m)));
    const withEscapes = escapes.length ? [...all, ...(await engine.scoreMoves(fen, escapes))] : all;
    // (Sawyer's Saw Swap: a move that sets it off as the judge scores it, on the board after the swap.)
    const swap = crowdTurn ? await swapScores((f) => this.top.get(engine, f), this.judgeAfter(id)) : [];
    if (!allowed) return sideRanked(side, swapIn(withEscapes, swap), fen).slice(0, Math.max(all.length, 1));
    const top = judgeCandidates({ allowed }, withEscapes, (await allowedSearch(engine, { fen, allowed }, withEscapes)) ?? []);
    return sideRanked(side, swapIn(top.length ? top : all, swap), fen);
  }

  /**
   * Stockfish's own best move at full strength (the admins' Engine move, Eric, Nov 2): one search of one line with no strength
   * limit, at `nodes`, over the moves the crowd may play this turn (a power's limits, as the judge sees them). The judge's
   * engine, so it waits for Stockfish while it's paused or busy; never Maia (the boss's brain), never a boss's re-ranking.
   * Null: no move.
   */
  async engineBest(fen: string, nodes: number): Promise<string | null> {
    const engine = this.opts.engines[0]!;
    const id = this.state.boards[0];
    const crowdTurn = !!this.state.boss && id !== undefined && this.boards.get(id)?.fen === fen;
    const allowed = crowdTurn ? (this.crowdAllowed(id) ?? undefined) : undefined;
    if (allowed && !allowed.length) return null;
    const top = engine.topMovesAt ? await engine.topMovesAt(fen, 1, nodes, allowed) : allowed ? await engine.scoreMoves(fen, allowed) : await engine.topMoves(fen, 1);
    const best = [...top].sort((a, b) => b.expected - a.expected)[0]?.move;
    return best && (!allowed || allowed.includes(best)) ? best : null;
  }

  boardOf(playerId: string): BoardState | null {
    for (const [b, ids] of this.groups) if (ids.includes(playerId)) return this.boards.get(b)!;
    return null;
  }

  player(id: string): PlayerState {
    return this.state.players.find((p) => p.id === id)!;
  }

  /**
   * Scores the round once every human pick is locked: one engine search per
   * board, bot picks from that search, then the draw. Boards are searched in
   * parallel across the engines.
   */
  async score(humanPicks: ReadonlyMap<string, HumanPick>): Promise<RoundReport> {
    const scored = await this.evaluate(humanPicks);
    return this.finishRound(scored.results, scored.thinkMs, scored.powerUps);
  }

  /**
   * The engine work of `score` without applying it: every board scored and its
   * move drawn, but scores and boards unchanged until `finishRound` (so a
   * screen can wait for everyone to finish before showing results).
   */
  async evaluate(
    humanPicks: ReadonlyMap<string, HumanPick>,
  ): Promise<{ results: BoardRound[]; thinkMs: Record<string, number>; powerUps: Set<string> }> {
    const { rng } = this.opts;
    if (this.planning) await this.planning;
    const entries = [...this.groups.entries()];
    const results: BoardRound[] = new Array(entries.length);
    let next = 0;
    await Promise.all(
      this.opts.engines.map(async (engine) => {
        while (next < entries.length) {
          const i = next++;
          const [boardId, playerIds] = entries[i]!;
          results[i] = await this.scoreBoard(this.scoresAhead ? this.scored.over(engine) : engine, boardId, playerIds, humanPicks, rng);
        }
      }),
    );
    const thinkMs: Record<string, number> = {};
    const powerUps = new Set<string>();
    for (const [id, p] of humanPicks) {
      thinkMs[id] = p.thinkMs;
      if (p.usedPowerUp) powerUps.add(id);
    }
    return { results, thinkMs, powerUps };
  }

  private botThink = new Map<string, number>();
  private botPowerUps = new Set<string>();
  /** Bot picks decided early this round (so a screen can show them live as each bot finishes). */
  private planned = new Map<string, string>();
  /** Crowd 50 v 50: this turn's lean for the team's bots (botLean), by stage, round, board and position. */
  private lean: { key: string; lean: BotLean } | null = null;
  private planning: Promise<unknown> | null = null;

  /**
   * Decides every bot's pick for this round now, from the engine's top moves,
   * instead of at scoring time. Scoring then uses these picks.
   */
  planBotPicks(): Promise<ReadonlyMap<string, string>> {
    const groups = [...this.groups.entries()];
    const run = (async () => {
      for (const [boardId, ids] of groups) {
        const fen = this.boards.get(boardId)!.fen;
        const all = await this.topMovesFor(fen);
        // Boss battle: a power left none of the top moves open: the bots pick from a search over the allowed ones.
        const allowed = this.crowdAllowed(boardId) ?? undefined;
        const open = await allowedSearch(this.opts.engines[0]!, { fen, allowed }, all);
        const top = judgeCandidates({ allowed }, all, open ?? []);
        if (this.groups.get(boardId) !== ids) return this.planned; // a new round has been dealt meanwhile
        for (const [id, move] of Object.entries(this.botPicksFor(boardId, ids, top))) this.planned.set(id, move);
        this.ahead(boardId, ids);
      }
      return this.planned;
    })();
    this.planning = run;
    return run;
  }

  /** Whether this match's searches over chosen moves are made ahead and kept (a 50 v 50; every other match scores as it always did). */
  private get scoresAhead() {
    return !this.state.boss && isTeamMatch(this.settings);
  }

  /**
   * A 50 v 50's bots have picked: the searches the turn's score takes, made now with their picks alone, so they're done by the time you
   * pick (online: NetMatch.ahead). On the device's second engine, so a pick that needs another search never waits for these.
   */
  private ahead(boardId: number, ids: string[]) {
    const engine = this.opts.engines[1];
    if (!engine || !this.scoresAhead) return;
    void this.searchBoard(this.scored.over(engine), boardId, ids, new Map(), ids.some((id) => !this.player(id).isBot)).catch(() => undefined);
  }

  /**
   * This round's bot picks planned so far (planBotPicks), and the bots whose planned pick used a power-up: kept on the device with a solo
   * boss battle's move as it's accepted (app solo.ts score), so a reload while it's scored plays the crowd already on screen, never a
   * fresh draw (the delta review of #885, D1).
   */
  plannedPicks(): { picks: [string, string][]; powerUps: string[] } {
    return { picks: [...this.planned], powerUps: [...this.botPowerUps].filter((id) => this.planned.has(id)) };
  }
  /** Picks kept (plannedPicks) put back after deal(): this round's plan and scoring play them (a legal pick of a bot picking this round). */
  restorePlannedPicks(kept: { picks: readonly (readonly [string, string])[]; powerUps?: readonly string[] }): void {
    for (const [boardId, ids] of this.groups) {
      const legal = this.crowdAllowed(boardId) ?? legalMoves(this.boards.get(boardId)!.fen);
      for (const [id, move] of kept.picks) if (ids.includes(id) && this.player(id).isBot && legal.includes(move)) this.planned.set(id, move);
    }
    for (const id of kept.powerUps ?? []) if (this.planned.has(id)) this.botPowerUps.add(id);
  }

  /** Picks for every player on a board: humans as given, bots from the engine's top moves. */
  botPicksFor(boardId: number, playerIds: readonly string[], top: readonly MoveScore[]): Record<string, string> {
    const board = this.boards.get(boardId)!;
    // Boss battle: only the moves allowed this turn (a power's limits; the move the God King took back is off the table).
    const allowed = this.crowdAllowed(boardId);
    const legal = allowed ?? legalMoves(board.fen);
    // (The boss's rules for the judge, e.g. Grex's fire: the bots see a piece left on a tile ablaze as gone.)
    const open = sideRanked(this.sideBosses(), allowed ? judgeCandidates({ allowed }, top) : [...top], board.fen);
    const best = open[0]?.expected ?? top[0]!.expected;
    const candidates = open.map((m) => ({ move: m.move, loss: Math.max(0, (best - m.expected) * 100) }));
    // Crowd 50 v 50: the team's lean this turn, drawn once (the plan and the scoring share it).
    const leanKey = `${this.state.stage}:${this.state.round}:${boardId}:${board.fen}`;
    if (this.lean?.key !== leanKey) {
      const lean = botLeanFor(this.opts.rng, candidates, this.settings);
      this.lean = lean ? { key: leanKey, lean } : null;
    }
    const lean = this.lean?.lean;
    const out: Record<string, string> = {};
    for (const id of playerIds) {
      const p = this.player(id);
      if (!p.isBot) continue;
      const plannedMove = this.planned.get(id);
      if (plannedMove) {
        out[id] = plannedMove;
        continue;
      }
      if (!this.botThink.has(id)) this.botThink.set(id, botThinkMs(this.opts.rng, this.roundSettings()));
      const choice = botChoose(this.opts.rng, candidates, p, legal, this.settings, lean);
      if (choice.usedPowerUp) this.botPowerUps.add(id);
      out[id] = choice.move;
    }
    return out;
  }

  private async scoreBoard(
    engine: EngineLike,
    boardId: number,
    playerIds: string[],
    humanPicks: ReadonlyMap<string, HumanPick>,
    rng: Rng,
  ): Promise<BoardRound> {
    void rng;
    // Close calls are re-checked where a person is playing (a group of bots affects nobody real).
    const people = playerIds.some((id) => !this.player(id).isBot && humanPicks.get(id)?.move);
    const { picks, evaluation } = await this.searchBoard(engine, boardId, playerIds, humanPicks, people);
    return this.resolveBoard(boardId, playerIds, picks, evaluation);
  }

  /** The searches one board's score takes, and what they say: nothing is drawn or changed. `recheck`: its close calls searched again. */
  private async searchBoard(
    engine: EngineLike,
    boardId: number,
    playerIds: readonly string[],
    humanPicks: ReadonlyMap<string, HumanPick>,
    recheck: boolean,
  ): Promise<{ picks: Record<string, string | null>; evaluation: BoardEvaluation }> {
    const board = this.boards.get(boardId)!;
    // Boss battle: the judge plays by the crowd's rules. Only the moves allowed this turn count (a power's limits; the
    // move the God King took back), so the best is the best of those; with none of them among the top moves, one
    // search covers them all.
    const allowed = this.crowdAllowed(boardId) ?? undefined;
    const all = await this.top.get(engine, board.fen);
    const humans = playerIds.flatMap((id) => (this.player(id).isBot ? [] : [humanPicks.get(id)?.move ?? null])).filter((m): m is string => !!m && (!allowed || allowed.includes(m)));
    const open = await allowedSearch(engine, { fen: board.fen, allowed, picks: humans }, all);
    const top = judgeCandidates({ allowed }, all, open ?? []);
    // (The boss's rules may offer the bots more moves, scored first: Chub & Chirp's race, the moves that pull a carrot.)
    const offers = sideOffers(this.sideBosses(), board.fen).filter((m) => (!allowed || allowed.includes(m)) && !top.some((t) => t.move === m));
    const offered = offers.length ? await engine.scoreMoves(board.fen, offers) : [];
    // (Sawyer's Saw Swap: each move that sets it off is scored on the board after it, the bots' picks too: judgeAfter.)
    const swap = await swapScores((f) => this.top.get(engine, f), this.judgeAfter(boardId));
    const botPicks = this.botPicksFor(boardId, playerIds, swapIn([...top, ...offered], swap));
    const picks: Record<string, string | null> = {};
    for (const id of playerIds) picks[id] = this.player(id).isBot ? botPicks[id]! : (humanPicks.get(id)?.move ?? null);
    const known = new Map(top.map((m) => [m.move, m.expected]));
    for (const m of open ?? []) known.set(m.move, m.expected);
    for (const m of offered) known.set(m.move, m.expected);
    // (The boss's rules for the judge, e.g. Grex's fire: every move that takes a piece off a tile ablaze is scored too.)
    const escapes = sideMustScore(this.sideBosses(), board.fen).filter((m) => !allowed || allowed.includes(m));
    const missing = [...new Set([...Object.values(picks), ...escapes].flatMap((m) => (m && !known.has(m) ? [m] : [])))];
    const extra = [...(open ?? []), ...offered, ...(missing.length ? await engine.scoreMoves(board.fen, missing) : [])];
    for (const m of extra) known.set(m.move, m.expected);
    const evaluation = { bestMove: top[0]!.move, bestExpected: top[0]!.expected, expectedAfter: Object.fromEntries(known) };
    // (Solo's party, its bots on this device (SOLO_PARTY): only the person's picks are re-checked, so a bot's close call never reaches
    // the engine server (Eric's computing priorities, Oct 8), and a move only a bot picked never scores above the best (botsUnderBest).
    // Online modes re-check every pick, as before.)
    const party = this.settings.soloParty ? playerIds.filter((id) => !this.player(id).isBot).map((id) => picks[id] ?? null) : null;
    const botOnly = party ? playerIds.flatMap((id) => (this.player(id).isBot && picks[id] && !party.includes(picks[id]) ? [picks[id]!] : [])) : [];
    // (Sawyer's Saw Swap: on the final numbers, the moves that set it off never searched again: recheckView.)
    const rechecked = recheck ? await recheckCloseCalls(engine, board.fen, evaluation, party ?? Object.values(picks), this.settings, [], swapMap(swap)) : evaluation;
    const checked = botsUnderBest(rechecked, botOnly);
    return {
      picks,
      evaluation: {
        bestMove: checked.bestMove,
        bestExpected: checked.bestExpected,
        expectedAfter: checked.expectedAfter,
        // (Kept from the same searches, for the God King's Last Stand: what a blunder loses. No extra engine time.)
        ...repliesFrom([top, extra]),
        ...(swap.length ? { swapped: swapMap(swap) } : {}),
      },
    };
  }

  /**
   * Scores one board from evaluations and picks (bots included), and draws the
   * move to play. The lobby server calls this with evaluations from the host.
   */
  resolveBoard(
    boardId: number,
    playerIds: readonly string[],
    rawPicks: Readonly<Record<string, string | null>>,
    rawEvaluation: BoardEvaluation,
  ): BoardRound {
    const board = this.boards.get(boardId)!;
    const limited = this.withoutBarred(rawPicks, rawEvaluation, boardId);
    const picks = limited.picks;
    // The boss's rules for the judge, e.g. Grex's fire: a piece left on a tile ablaze counts as already gone (every
    // path's numbers come in raw). Then the best move is the highest-scored of the judge's best and the picks (bestOf:
    // after any re-check, which weighed a pick above the first line against it like for like), on every path.
    const pickList = playerIds.map((id) => picks[id] ?? null);
    // (Sawyer's Saw Swap, Eric, Nov 21: a move that sets it off is scored on the board after the swap, from the scorer's look past it,
    // for the moves this runner finds set it off itself. Its reply on the board without the swap goes: the Last Stand names none.)
    const looked = swapJudged(limited.evaluation, this.swapsFor(boardId, rawEvaluation.swapped));
    const judged = sideEvaluation(this.sideBosses(), looked, board.fen);
    const evaluation = bestOf(judged, pickList);
    // Boss battle: humans who called the King instead of picking abstain: no score, not a miss.
    const abstained = new Set(this.state.boss ? playerIds.filter((id) => !picks[id] && !this.player(id).isBot && this.kingCallers.has(id)) : []);
    const result = scoreGroup(
      playerIds.filter((id) => !abstained.has(id)).map((id) => ({ playerId: id, move: picks[id] ?? null })),
      evaluation,
      this.opts.rng,
      // (A boss battle keeps the most popular pick: crowdPlayedFromTop is 50 v 50's.)
      this.state.boss ? { ...this.settings, crowdPlayedFromTop: 1 } : this.settings,
      drawRuleFor(this.state.stage, this.settings),
      this.allowanceFor(board.fen, evaluation.bestMove, pickList),
      this.scoreContext(board),
    );
    // Every scored move, best first, with its loss in points from the highest of the best and the picks (as moveLosses).
    const scoredFrom = (e: BoardEvaluation) => {
      const high = Math.max(e.bestExpected, ...pickList.flatMap((m) => (m && e.expectedAfter[m] !== undefined ? [e.expectedAfter[m]!] : [])));
      const list = Object.entries(e.expectedAfter)
        .map(([move, expected]) => ({ move, expected, loss: Math.max(0, (high - expected) * 100) }))
        .sort((a, b) => b.expected - a.expected);
      return { high, list };
    };
    const { high: best, list: scored } = scoredFrom(evaluation);
    this.missesOn(board.fen, result, scored);
    for (const id of abstained) result.players.push({ playerId: id, move: null, loss: null, roundScore: 0, abstained: true });
    // The boss's own costs on the round (Hollow's wrong attempts into the dark).
    if (this.state.boss) this.forEachBoss(() => bossRules(this.state.boss)?.scoreRound?.(this.battle, result.players));
    const king = this.kingDecision(playerIds, result);
    // (Never a move a boss's trap would catch, Bramble's honeycomb: the best of the rest.)
    const caught = (m: string) => this.sideBosses().some((b) => bossRules(b)?.kingAvoids?.(b, board.fen, m));
    if (king.plays) result.playedMove = (caught(evaluation.bestMove) ? scored.find((x) => !caught(x.move))?.move : null) ?? evaluation.bestMove;
    // Nobody picked in time (the God King not playing it): the timeout move, safe and never the engine's best (TIMEOUT_MOVE; Eric,
    // Dec 2), in every mode. Dash's rules draw it with his flag's seed and jab (BossRules.outOfTime); 50 v 50's team turn from the
    // match's random source, as before; any other turn (a raid, a final's mover, a boss battle, Classic) by the position, drawing
    // nothing. The lobby resolves its rounds here too, so solo and online agree. Never a Last Stand on it (outside the test
    // switch): doing nothing mustn't get the King's save. (Someone called the King, who didn't come: still the timeout move, as no
    // move was picked, but no boss's flag: not everyone ran out of time.)
    const timedOut = !king.plays && !pickList.some((m) => m);
    const allowed = timedOut ? this.crowdAllowed(boardId) : null;
    const teamTurn = !!this.settings.crowdMisses && !this.state.boss && !this.state.final;
    // The limit (Eric, Dec 3: "it can't be abused"): a turn that counts is the side's how-manyth timeout in the game; past
    // TIMEOUT_MOVE.safeAllowed its move is a random one, drawn by the same single draw. Counted: 50 v 50's team turn, and Dash's flag
    // on a time bank (Boss alone, a party, the tower: the battle's own time). Not a raid's crowd on a move timer, a final's mover or
    // Classic, nor a turn where someone called the King who didn't come.
    const timeoutNo = timedOut && (teamTurn || (this.timeLimitBattle() && !abstained.size)) ? (this.state.timeouts?.[sideToMove(board.fen)] ?? 0) + 1 : undefined;
    const random = timeoutNo !== undefined && timeoutRandom(timeoutNo);
    const flag = timedOut && this.state.boss && !abstained.size ? this.sideBosses().reduce<string | null>((f, b) => f ?? bossRules(b)?.outOfTime?.(b, board.fen, allowed ?? legalMoves(board.fen), scored, random) ?? null, null) : null;
    if (flag) result.playedMove = flag;
    else if (timedOut) {
      result.playedMove = timeoutMove(board.fen, allowed, scored, (n) => (teamTurn ? Math.floor(this.opts.rng() * n) : hashPick(`${board.fen}|timeout`, n)), undefined, { random }) ?? result.playedMove;
    }
    const lastStand = king.plays || (timedOut && !this.forceLastStand) ? undefined : this.lastStandFor(board.fen, result.playedMove, best, scored, looked);
    // Fair play where the boss's judge changed the numbers (Chub & Chirp's race; Sawyer's Saw Swap, its moves scored after the swap):
    // the turn counts only when the engine's best keeps its own score in the game's numbers. For the race that means it is the
    // race's best too (the race keeps only the race's best's score, and raises none above 0.1%: below that the logit's clamp can
    // lift one, by under 0.001), so fair play's record, the engine's own numbers (`fairScored`, as on a turn without the race),
    // charges each move at most the round's loss, or within 0.1 point of it for a move already lost (expected under 0.1%). For the
    // Saw Swap it means the engine's best isn't a move that sets it off; fair play then records the engine's own numbers too, but
    // those can differ from the game's for the moves that do (a check the swap breaks reads as good as plain chess has it; one the
    // swap helps, even the game's best, reads as plain chess's loss, which can be more than the round's). Any other such turn
    // doesn't count (`power`): there the engine's numbers can charge a carrot move more than the game does, and the race's read
    // differently from any engine's (another best, other finds, only moves, decided).
    // (The Dice Block's roll and its holds touch the turn too, as a boss's power does: chess tower-dice.ts diceTurn; and an item used from
    // the God King's menu on this turn (v2, Dec 7: chess tower-uses.ts usedOn), its turn dealt again.)
    const power =
      ((this.several() ? sidePowerTurn(this.sideBosses(), board.fen) : powerTurn(this.state.boss, board.fen)) && !this.heldTurnCounts(boardId, rawEvaluation, board.fen)) ||
      (!!this.state.towerItems?.length &&
        (diceTurn(this.state.towerItems, this.state.boss?.crowdMoves ?? 0, board.fen, board.history) || usedOn(this.state.towerItems, this.state.boss?.crowdMoves ?? 0)));
    let fairScored: BoardRound["fairScored"];
    let raceOff = false;
    if (!power && judged !== limited.evaluation) {
      const raw = scoredFrom(bestOf(limited.evaluation, pickList)).list;
      if (raw[0] && evaluation.expectedAfter[raw[0].move] === raw[0].expected) fairScored = raw;
      else raceOff = true;
    }
    return {
      boardId,
      fenBefore: board.fen,
      playerIds: [...playerIds],
      result,
      scored,
      bestMove: evaluation.bestMove,
      ...(this.state.boss ? { king: king.plays, kingCalls: king.calls } : {}),
      ...(lastStand ? { lastStand } : {}),
      ...(power || raceOff ? { power: true } : {}),
      ...(fairScored ? { fairScored } : {}),
      ...(flag ? { flag: true } : {}),
      ...(timeoutNo !== undefined ? { timeoutNo } : {}),
    };
  }

  /**
   * A battle where the timeout limit counts the crowd's own timeouts (Eric, Dec 3): against a boss whose rules play a move when
   * the time runs out (`noTimeLoss`: Dash's flag), on a time bank (`bossClock`: Boss alone, a party, the tower), where running
   * out is the battle's own time. A raid's move timer (a crowd of up to 50) stays as it was.
   */
  private timeLimitBattle(): boolean {
    return !!this.state.boss && !!this.settings.bossClock && this.sideBosses().some((b) => bossRules(b)?.noTimeLoss);
  }

  /**
   * Crowd 50 v 50's misses (CrowdMisses): each miss gets a pick made for it, the timeout move (TIMEOUT_MOVE: safe, never the
   * engine's best; Dec 2) drawn by the position and the player, not the match's random source, so a miss moves nothing drawn
   * after it; shown to them only (`move` stays null: never in the tally). Its number in the game too (`missNo`): past
   * TIMEOUT_MOVE.safeAllowed, the pick is a legal move at random (the limit, Dec 3). (Nobody picked: the team's move is
   * resolveBoard's, the same rule, counted for the team.)
   */
  private missesOn(fen: string, result: GroupResult, scored: readonly ScoredMove[]) {
    if (!this.settings.crowdMisses) return;
    const missed = result.players.filter((p) => p.move === null && !p.abstained);
    if (!missed.length) return;
    const lists: Partial<Record<"safe" | "random", string[]>> = {};
    for (const p of missed) {
      const missNo = (this.player(p.playerId).misses ?? 0) + 1;
      const stage = timeoutRandom(missNo) ? "random" : "safe";
      const from = (lists[stage] ??= timeoutChoices(fen, null, scored, undefined, { random: stage === "random" }));
      if (!from.length) return;
      p.defaultMove = from[hashPick(`${fen}|${p.playerId}`, from.length)]!;
      p.missNo = missNo;
    }
  }

  /**
   * Crowd 50 v 50: the people with more misses in the game than CrowdMisses allows (the 4th), still in: removed for being
   * away (the lobby and SoloMatch take them out as "left the match", LeftHow "afk"). Bots never: they always pick.
   * Dash's flag on a time bank (timeLimitBattle; Eric, Dec 3): past CROWD_MISSES.allowed of the battle's flags, everyone still in
   * (each of them missed every one: a flag is a turn nobody picked), so the battle is lost.
   */
  awayOut(): string[] {
    const people = (out: (p: PlayerState) => boolean) => this.state.players.filter((p) => p.alive && !p.isBot && out(p)).map((p) => p.id);
    const cm = this.settings.crowdMisses;
    if (cm) return people((p) => (p.misses ?? 0) > cm.allowed);
    if (this.timeLimitBattle() && (this.state.timeouts?.[this.state.boss!.crowdSide] ?? 0) > CROWD_MISSES.allowed) return people(() => true);
    return [];
  }

  /**
   * The opening allowance on a board's position, for each picked move (OPENING_ALLOWANCE, on the game's own move number:
   * the position's fullmove number). A pick that gives up material against the best move by the exchange check gets
   * none (`materialSlips`, run on the distinct picks only, and only while there's an allowance). Crowd 50 v 50 also
   * marks, all game, a pick that gives up a piece (`uncap`: CrowdScoring.uncapPawns), which the cap doesn't cover.
   * Undefined once it's nothing.
   */
  private allowanceFor(fen: string, best: string, picks: readonly (string | null)[]): ((move: string) => Allowance) | undefined {
    const points = openingAllowance(moveNumber(fen));
    // (Crowd 50 v 50's scoring needs the exchange check all game: a pick that gives up material isn't capped.)
    if (points <= 0 && !this.settings.crowdScoring) return undefined;
    const moves = picks.flatMap((m) => (m ? [m] : []));
    const slips = points > 0 ? materialSlips(fen, best, moves, OPENING_ALLOWANCE.materialPawns) : new Map<string, MaterialSlip>();
    const cs = this.settings.crowdScoring;
    const pieces = cs ? materialSlips(fen, best, moves, cs.uncapPawns) : new Map<string, MaterialSlip>();
    return (m) => {
      const material = slips.get(m);
      const uncap = pieces.get(m);
      return { points: material ? 0 : points, ...(material ? { material } : {}), ...(uncap ? { uncap } : {}) };
    };
  }

  /**
   * Crowd 50 v 50's and a raid's scoring on a board's move (settings.crowdScoring): the stage (its cap; a boss battle's
   * crowd move too, by which a raid's cap widens), whether streaks count (from
   * the first picked move: the game's move number less the opening the board was dealt, so Random opening's move 5 is
   * the first) and each player's streak so far. Undefined in every other mode.
   */
  private scoreContext(board: BoardState): ScoreContext | undefined {
    const cs = this.settings.crowdScoring;
    if (!cs) return undefined;
    const picked = moveNumber(board.fen) - Math.floor(board.openingPlies / 2);
    // (A raid's cap widens by the crowd's move, this one 1 up: RAID_SCORING's capFromMove.)
    const move = this.state.boss ? this.state.boss.crowdMoves + 1 : undefined;
    return { stage: this.state.stage, ...(move !== undefined ? { move } : {}), streaks: streakCounts(cs, this.settings.crowdStart, picked, this.state.stage), streakOf: (id) => this.player(id).streak ?? 0 };
  }

  /** Test switch (?shoutout=1 in solo): the next round's people who picked get a brilliant find's bonus and shoutout. */
  forceShoutout = false;

  /**
   * Test switch (?streaks=1 in solo): every player starts on a streak, 3 to 9 in a row by seat (the first seat 3), so
   * the scoreboard shows every tier of the fire. Streaks don't count until the streak rule's first move, so they hold.
   */
  testStreaks(): void {
    this.state = { ...this.state, players: this.state.players.map((p, i) => ({ ...p, streak: 3 + (i % 7) })) };
  }

  /**
   * Boss battle: a pick of a move not allowed this turn (a boss power's limits, or the move the God King took back,
   * which the screens and the server don't allow) counts as no move, and such a move isn't the best on offer either.
   */
  private withoutBarred(picks: Readonly<Record<string, string | null>>, evaluation: BoardEvaluation, boardId: number) {
    const allowed = this.crowdAllowed(boardId);
    if (!allowed) return { picks, evaluation };
    const ok = new Set(allowed);
    const clean = Object.fromEntries(Object.entries(picks).map(([id, m]) => [id, m && !ok.has(m) ? null : m]));
    const expectedAfter = Object.fromEntries(Object.entries(evaluation.expectedAfter).filter(([m]) => ok.has(m)));
    let { bestMove, bestExpected } = evaluation;
    if (!ok.has(bestMove)) {
      const next = Object.entries(expectedAfter).sort((a, b) => b[1] - a[1])[0];
      if (next) [bestMove, bestExpected] = next;
    }
    return { picks: clean, evaluation: { ...evaluation, bestMove, bestExpected, expectedAfter } };
  }

  /**
   * A power turn of a boss whose powers only hold pieces (BossRules.heldOnly: the Abominable Snowman's) that is still plain chess to
   * judge, so it counts for fair play (the review of #1587, S1): one boss, no tower items, every legal move scored (`raw`, before the
   * held moves come out: a refereed turn's every move), the best of them all a move the crowd may play, and more than one it may play
   * (fair play's forced skip reads every legal move, so a turn left with one is kept out here). The moves left are then scored as plain
   * chess has them. A frozen piece that held the best, or numbers that don't cover every move: still a power turn, left out.
   */
  private heldTurnCounts(boardId: number, raw: BoardEvaluation, fen: string): boolean {
    const boss = this.state.boss;
    if (this.several() || !boss || !bossRules(boss)?.heldOnly || this.state.towerItems?.length) return false;
    const allowed = this.crowdAllowed(boardId);
    if (!allowed || allowed.length < 2) return false;
    const after = raw.expectedAfter;
    const legal = legalMoves(fen);
    if (!legal.every((m) => after[m] !== undefined)) return false;
    const top = Math.max(...legal.map((m) => after[m]!));
    return allowed.some((m) => after[m] === top);
  }

  /**
   * Boss battle: the test switch (?laststand=1 in solo) makes the next crowd move call for the God King's Last
   * Stand, whatever it gives away.
   */
  forceLastStand = false;

  /**
   * Boss battle: whether the God King makes his Last Stand on the crowd's played move. Once per game, whether or
   * not he has charges left: the move gave away at least the bar (lastStandBar: it falls the longer the battle
   * goes without one, and in a weak position it's a share of the chances left), and the crowd wasn't already lost
   * (lastStandFrom). The judge's numbers decide, as given. Never while a boss's power has changed the board
   * (boardAltered), nor on the crowd's first lastStandFromMove moves of the battle (Eric, Nov 2; lastStandDue: here
   * `b.crowdMoves` is the crowd's moves already played in this battle, the one being judged not yet counted).
   */
  private lastStandFor(
    fen: string,
    played: string,
    best: number,
    scored: readonly { move: string; expected: number; loss: number }[],
    evaluation: BoardEvaluation,
  ): LastStandRound | undefined {
    const b = this.state.boss;
    // (Never when only one move was open: his re-pick has to leave the crowd another, a power's limits included. Never
    // against a boss his help doesn't work against: the Hidden Boss. On a Battle Tower floor too since Dec 23, once a floor: Eric, "We
    // need to turn back on the God King saving in Battle Tower".)
    if (!b || b.lastStand || b.barred || bossRules(b)?.blocksKing || ((this.several() ? sideCrowdAllowed(this.sideBosses(), fen) : crowdAllowed(b, fen)) ?? legalMoves(fen)).length < 2) return undefined;
    const mine = scored.find((m) => m.move === played);
    const loss = mine?.loss ?? 0;
    const charges = b.kingCharges ?? 0;
    const bar = Math.round(lastStandBar(best, b.crowdMoves, charges, this.settings) * 10) / 10;
    if (!this.forceLastStand && !lastStandDue(loss, best, b.crowdMoves, charges, this.settings)) return undefined;
    // What it loses: the boss's best reply (only if it's a legal move there) and a mate it allows (the crowd mated).
    const reply = evaluation.replies?.[played];
    // (Never while a boss's power has changed the board: the judge's numbers are plain chess's, and the reply they fear
    // may be one the board doesn't allow (Eric, Oct 24: Babur's hoop). The move stands and nothing is spent. Big Boy's toy
    // blocks count only where they take that reply away (Eric's (b), Nov 18: `stand`). The test switch, ?laststand=1,
    // still calls him on any board.)
    if (!this.forceLastStand && (this.several() ? sideBoardAltered(this.sideBosses(), fen, { played, reply }) : boardAltered(b, fen, bossRules(b), { played, reply }))) return undefined;
    // (The same for a tower item's hold: a Freeze, a Roadblock or the Dice Block's.)
    if (!this.forceLastStand && itemsAlter(this.state.towerItems, b.crowdMoves, fen, this.boards.get(this.state.boards[0]!)!.history)) return undefined;
    const mate = evaluation.mates?.[played];
    const legalReply = !!reply && legalMoves(applyMove(fen, played)).includes(reply);
    const round3 = (x: number) => Math.round(x * 1000) / 1000;
    return {
      move: played,
      loss: Math.round(loss * 10) / 10,
      bar,
      before: round3(best),
      after: round3(mine?.expected ?? best),
      ...(legalReply ? { reply } : {}),
      ...(mate !== undefined && mate < 0 ? { mateIn: -mate } : {}),
    };
  }

  /**
   * Boss battle: the King plays (the judge's best move: stronger than the boss) when more than
   * half the crowd calls him and he has a charge left. Bots call him when the crowd's popular move would lose
   * kingBotLoss points or more, and back a human's call with kingBotFollow chance.
   */
  private kingDecision(playerIds: readonly string[], result: GroupResult): { plays: boolean; calls: number } {
    const b = this.state.boss;
    // (A boss the God King's help doesn't work against, the Hidden Boss: he never plays, and nothing is spent.)
    if (!b || !(b.kingCharges ?? 0) || bossRules(b)?.blocksKing) return { plays: false, calls: 0 };
    const humans = playerIds.filter((id) => this.kingCallers.has(id)).length;
    const popularLoss = result.players.find((p) => p.move === result.playedMove)?.loss ?? 0;
    let calls = humans;
    for (const id of playerIds) {
      if (!this.player(id).isBot) continue;
      if (popularLoss >= this.settings.kingBotLoss || (humans > 0 && this.opts.rng() < this.settings.kingBotFollow)) calls++;
    }
    // (A Boss Battle party: any one member's call acts for the team, its charges being the team's.)
    return { plays: this.settings.kingAnyCall ? humans > 0 : calls * 2 > playerIds.length, calls };
  }

  /**
   * Boss battle: `playerId` calls for the King's strike, in the middle of the crowd's move. He strikes at once
   * when more than half the crowd has called (bots never start one, but back a human's call with kingBotFollow
   * chance): a charge is spent, the boss's next move is a weaker one, and the boss's rage meter gains a chunk
   * (strikeRage). The move itself goes on: everyone still picks. One strike per move. Returns whether he struck, and
   * how many have called. `free` (the Battle Tower's Extra Strike, v2: useTowerItem): it comes at once, and spends no charge.
   */
  callStrike(playerId: string, free = false): { struck: boolean; calls: number } {
    const b = this.state.boss;
    const ids = [...this.groups.values()][0] ?? [];
    if (!b || (!free && !(b.kingCharges ?? 0)) || b.staggerNext || !ids.includes(playerId) || bossRules(b)?.blocksKing) return { struck: false, calls: 0 };
    if (free) {
      this.state = { ...this.state, boss: strikeRage({ ...b, kingStrikes: [...(b.kingStrikes ?? []), b.crowdMoves + 1], staggerNext: true }) };
      return { struck: true, calls: 1 };
    }
    this.kingStrikers.add(playerId);
    this.strikeBots ??= ids.filter((id) => this.player(id).isBot && this.opts.rng() < this.settings.kingBotFollow).length;
    const calls = ids.filter((id) => this.kingStrikers.has(id)).length + this.strikeBots;
    if (this.settings.kingAnyCall ? calls < 1 : calls * 2 <= ids.length) return { struck: false, calls };
    this.state = {
      ...this.state,
      boss: strikeRage({ ...b, kingCharges: Math.max(0, (b.kingCharges ?? 0) - 1), kingStrikes: [...(b.kingStrikes ?? []), b.crowdMoves + 1], staggerNext: true }),
    };
    return { struck: true, calls };
  }

  /**
   * Boss battle: the God King's move or strike tried against a boss his help doesn't work against (the Hidden Boss,
   * BossRules.blocksKing). He doesn't come, but the try spends a charge as if it had worked (Eric, Oct 14: "using the
   * king's move doesn't draw down on the usage vs him like it should"); nothing else changes (no move, no strike, the
   * clock runs on). Each try spends one, until none is left. Returns whether one was spent.
   */
  kingTried(): boolean {
    const b = this.state.boss;
    if (!b || !(b.kingCharges ?? 0) || !bossRules(b)?.blocksKing) return false;
    this.state = { ...this.state, boss: { ...b, kingCharges: b.kingCharges! - 1 } };
    return true;
  }

  /** Applies scored boards: updates scores and plays the drawn moves. */
  finishRound(
    results: readonly BoardRound[],
    thinkMs: Readonly<Record<string, number>>,
    usedPowerUp: ReadonlySet<string> = new Set(),
    /** A Boss Battle party, solo's with bots too: the turn's length, which comes out of the team's one bank (each pick's own time doesn't). */
    teamMs?: number,
  ): RoundReport {
    const think: Record<string, number> = { ...thinkMs };
    const team = teamMs === undefined ? null : { before: this.teamBankMs(), inc: this.roundSettings().timeIncrementSeconds * 1000 };
    for (const r of results) for (const p of r.playerIds) think[p] ??= this.botThink.get(p) ?? 0;
    const used = new Set([...usedPowerUp, ...this.botPowerUps]);
    this.botPowerUps = new Set();
    // Marked on the results (sent to every screen): a pick made with a power-up is never brilliant.
    for (const r of results) for (const p of r.result.players) if (used.has(p.playerId)) p.usedPowerUp = true;
    // Crowd 50 v 50: a rare brilliant find's bonus and shoutout, once power-ups are known (a pick made with one never is).
    if (this.settings.crowdScoring) {
      for (const r of results) {
        const force = this.forceShoutout ? r.result.players.filter((p) => p.move && !this.player(p.playerId).isBot && !p.usedPowerUp).map((p) => p.playerId) : undefined;
        crowdBrilliant(r.result, this.settings, force);
        if (r.result.brilliant) this.forceShoutout = false;
      }
    }
    const outcomes = results.flatMap((r) => outcomesFromGroup(r.result, think, used));
    // (A Battle Tower floor's best moves (v2, Dec 7, phase C): found as the turn finishes, before its move lands; counted once it has landed.)
    const best = this.settings.towerFloor && this.state.boss ? this.bestMovesNow(results) : null;
    const kingPlayed = results.some((r) => r.king);
    const stand = results.find((r) => r.lastStand)?.lastStand;
    // (The held pieces' rule: the crowd's pieces held this turn, before the move counts; safe from the bosses' next move once it lands.)
    const kept = this.keptNow();
    // (With this round's clock, worked out before the move count moves on.)
    this.state = applyRound(this.state, this.groups, outcomes, this.roundSettings());
    if (team) this.setTeamBank(team.before + team.inc - Math.min(teamMs!, team.before + team.inc));
    if (kingPlayed && this.state.boss) {
      const b = this.state.boss;
      this.state = {
        ...this.state,
        boss: {
          ...b,
          kingCharges: Math.max(0, (b.kingCharges ?? 0) - 1),
          kingMoves: [...(b.kingMoves ?? []), b.crowdMoves],
        },
      };
    }
    if (this.state.boss) {
      const { barred: _done, ...b } = this.state.boss;
      // The God King's Last Stand: the scores stand, but the move is taken back (it isn't a move on the board, so
      // the move count goes back one, and so does the count to the boss's next strike, which waits for the re-pick). He falls, and leaves his charges to
      // the crowd: every player still in gets lastStandPowerUps power-ups for each (the engine's top 3 moves, as in
      // Crowd). Otherwise a re-pick that's been played clears the bar on the move he took back.
      // On a Battle Tower floor he gets up again (`back`; Eric, Dec 7: "he dies and then he can't use any of his moves"): his charges stay
      // his, nothing goes to the crowd, and your items keep working from his menu. Only the save is spent.
      const back = !!this.settings.towerFloor;
      const r = stand ? results.find((x) => x.lastStand)! : null;
      const charges = b.kingCharges ?? 0;
      const gift = back ? 0 : charges * this.settings.lastStandPowerUps;
      this.state = {
        ...this.state,
        ...(stand && gift > 0 ? { players: this.state.players.map((p) => (p.alive ? { ...p, powerUps: p.powerUps + gift } : p)) } : {}),
        boss: stand
          ? { ...b, crowdMoves: b.crowdMoves - 1, sinceKill: Math.max(0, b.sinceKill - 1), kingCharges: back ? charges : 0, lastStand: { atMove: b.crowdMoves, charges, ...stand, fen: r!.fenBefore, bestMove: r!.bestMove, ...(back ? { back } : {}) }, barred: stand.move }
          : b,
      };
      if (stand) this.forceLastStand = false;
    }
    // (The bank ran out on this move, the bullet clock's or Boss Battle's: the battle is lost on time, and no move is played.)
    const outOfTime = this.bossOutOfTime();
    // (Rounds whose move a power crossed out after it was played (Folio's Revision): fair play skips them.)
    const crossed = new Set<number>();
    for (const r of results) {
      if (r.lastStand || outOfTime) continue;
      const board = this.boards.get(r.boardId)!;
      const moverExpected = r.scored.find((s) => s.move === r.result.playedMove)?.expected ?? board.expected;
      this.boards.set(r.boardId, playOnBoard(board, r.result.playedMove, moverExpected));
      // Boss battle: the judged eval feeds the ultimate's meter, and the boss's own after-move effect (Grex's fire
      // burns what was left on its tiles; Folio's Revision reads the judge's numbers).
      if (this.state.boss?.powers) {
        // (Several bosses: every boss's meter reads the judged eval, set as his own hook runs: afterCrowdMove, so a move Revision
        // crosses out never reaches the others' numbers.)
        if (!this.several()) this.state = { ...this.state, boss: { ...this.state.boss, powers: { ...this.state.boss.powers, judged: moverExpected } } };
        this.afterCrowdMove(r.result.playedMove, { best: Math.max(moverExpected, r.scored[0]?.expected ?? moverExpected), played: moverExpected, ...(r.king ? { king: true } : {}), ...(r.flag ? { flag: true, ...(r.timeoutNo !== undefined ? { timeoutNo: r.timeoutNo } : {}) } : {}) });
        if (this.several() ? this.sideBosses().some((b) => bossRules(b)?.crossedOut?.(b)) : bossRules(this.state.boss)?.crossedOut?.(this.state.boss!)) crossed.add(r.boardId);
      }
      // (A move a power crossed out is no best move: the board went back (the review of #1319, m1).)
      const found = best?.get(r.boardId);
      if (found && !crossed.has(r.boardId)) this.countBestMoves(found);
    }
    // (None when the move didn't land: the Last Stand took it back, or time ran out.)
    this.heldAfter(kept, !stand && !outOfTime && results.some((r) => r.boardId === this.state.boards[0]));
    // The timeout limit's count (Eric, Dec 3): each side's turns nobody picked that count, as their moves stand.
    for (const r of results) {
      if (r.timeoutNo === undefined || r.lastStand || outOfTime) continue;
      this.state = { ...this.state, timeouts: { ...this.state.timeouts, [sideToMove(r.fenBefore)]: r.timeoutNo } };
    }
    const away = this.awayOut();
    return { stage: this.state.stage, round: this.state.round - 1, boards: results.map((r) => (crossed.has(r.boardId) ? { ...r, power: true } : r)), retired: this.retiredThisRound, ...(away.length ? { away } : {}) };
  }

  /**
   * A Battle Tower floor's best moves this turn (v2, Dec 7, phase C; tower-best.ts; MatchState.bestMoves), found before its move lands
   * (the square the bosses' last move took a piece on, from the board's captures): on each board, the people whose own pick was one, on a
   * turn fair play counts (no boss power or item on it (`power`), not the God King's move, nobody's flag, no Last Stand). None at all on a
   * turn whose move the Crystal Ball showed anyone (helpedTurn): a party sees each other's picks, so a teammate could copy it (the review
   * of #1319, m2). finishRound counts them once the move has landed and no power crossed it out (countBestMoves).
   */
  private bestMovesNow(results: readonly BoardRound[]): Map<number, string[]> {
    const crowdMoves = this.state.boss!.crowdMoves;
    const found = new Map<number, string[]>();
    if (helpedTurn(this.state.towerItems, crowdMoves)) return found;
    for (const r of results) {
      const board = this.boards.get(r.boardId);
      if (!board || r.power || r.king || r.lastStand || r.flag) continue;
      const lastCapture = board.captures?.find((c) => c.ply === board.history.length)?.to ?? null;
      const ids = r.result.players.filter((p) => this.state.players.some((x) => x.id === p.playerId && !x.isBot) && bestMoveFound({ fenBefore: r.fenBefore, scored: r.scored, move: p.move, crowdMoves, lastCapture }));
      if (ids.length) found.set(r.boardId, ids.map((p) => p.playerId));
    }
    return found;
  }

  /** Counts a best move for each of `ids` (bestMovesNow's, for one board), up to TOWER_SHOP.bestMove.perFloor each. */
  private countBestMoves(ids: readonly string[]) {
    let found = this.state.bestMoves;
    for (const id of ids) if ((found?.[id] ?? 0) < TOWER_SHOP.bestMove.perFloor) found = { ...found, [id]: (found?.[id] ?? 0) + 1 };
    if (found !== this.state.bestMoves) this.state = { ...this.state, bestMoves: found };
  }

  /**
   * The held pieces' rule (Eric, Dec 4): the crowd's pieces a boss's power keeps from moving this turn (keptPieces), asked before
   * the crowd's move lands (finishRound; a step that's the crowd's move, the funhouse's: landStep).
   */
  private keptNow(): string[] {
    return this.state.boss ? keptPieces(this.sideBosses(), this.boards.get(this.state.boards[0]!)!.fen, () => this.crowdAllowed()) : [];
  }

  /**
   * A step about to play: one that's the crowd's move (BossStep.crowdMove, the funhouse's) gets the held pieces' rule as any crowd move,
   * its kept pieces counted now and set once it has played (call what this returns), none if no move landed. Null: any other step.
   */
  private heldBefore(step: BossStep): (() => void) | null {
    if (!step.crowdMove) return null;
    const kept = this.keptNow();
    const moves = this.state.boss?.crowdMoves ?? 0;
    return () => this.heldAfter(kept, (this.state.boss?.crowdMoves ?? 0) === moves + 1);
  }

  /** After a crowd move: `kept` (keptNow's) safe from the bosses' next move (BossState.heldSafe), set anew; none when it didn't land. */
  private heldAfter(kept: readonly string[], landed: boolean) {
    if (!this.state.boss) return;
    const { heldSafe: _was, ...b } = this.state.boss;
    // (With Bramble's piece still sealed, from the turn it was caught.)
    const squares = [...new Set([...kept, ...this.sideBosses().flatMap(brambleBattle.sealedNow)])];
    this.state = { ...this.state, boss: landed && squares.length ? { ...b, heldSafe: { at: b.crowdMoves, squares } } : b };
  }

  /** Records a bot's thinking time (when bot picks come from outside, e.g. the lobby host). */
  setBotThink(id: string, ms: number) {
    this.botThink.set(id, ms);
  }

  /** Records that a bot used a power-up this round (when bot picks come from outside). */
  setBotPowerUp(id: string) {
    this.botPowerUps.add(id);
  }

  /** Everything needed to rebuild the runner later (the lobby server stores this between messages). */
  snapshot(): RunnerSnapshot {
    return {
      state: this.state,
      boards: [...this.boards.values()].map((b) => ({ ...b, opening: b.opening.id })),
      groups: [...this.groups.entries()],
      usedFamilies: [...this.usedFamilies],
      retired: this.retiredThisRound,
      botThink: [...this.botThink],
    };
  }

  static restore(
    snapshot: RunnerSnapshot,
    opts: { settings: Settings; rng: Rng; engines: readonly EngineLike[]; library: readonly Opening[]; clock?: () => number },
  ): MatchRunner {
    // (A Freestyle board's opening isn't in the library either.)
    const byId = new Map([...opts.library, FREESTYLE_OPENING].map((o) => [o.id, o]));
    // (Built as every runner is, so each field the class starts a runner with is there at its start value, then the match from the
    // snapshot. Built with Object.create and a list kept by hand, a restored runner lacked the bosses' store (Big Boy's Big Bounce
    // crashed online: every event of a lobby restores), then four more fields, whose turnOf the Battle Tower's audit 1 found.)
    const runner = new MatchRunner({ ...opts, entrants: [] }, snapshot);
    Object.assign(runner, {
      boards: new Map(snapshot.boards.map((b) => [b.id, { ...b, opening: byId.get(b.opening)! }])),
      groups: new Map(snapshot.groups),
      usedFamilies: new Set(snapshot.usedFamilies),
      retiredThisRound: snapshot.retired,
      botThink: new Map(snapshot.botThink ?? []),
    });
    // The boss battle's board isn't in the opening library.
    for (const [id, b] of runner.boards) if (!b.opening) runner.boards.set(id, { ...b, opening: BOSS_OPENING });
    return runner;
  }

  stageComplete(): boolean {
    // (Your mate held for Chandy's Dodge, from it: not decided until it's over, Eric, Nov 26: mateHeld.)
    if (this.state.boss) return !this.sideBosses().some((b) => mateHeld(b)) && (this.finalGameOver() || this.state.boss.crowdMoves >= this.settings.bossMaxMoves || this.bossOutOfTime() || this.sideBosses().some((b) => carrotBattle.won(b) || blackedOut(b) || dodgeWon(b) || trainWon(b)) || ((this.bossForceWin || this.bossForceEnd !== null) && this.bossToMove()));
    if (this.state.final) return finalComplete(this.state, this.settings) || this.finalGameOver();
    return stageComplete(this.state, this.settings);
  }

  // ---------------- Boss battle ----------------

  /** The boss battle, once on. */
  get boss() {
    return this.state.boss ?? null;
  }

  /** The boss is to move (and the game isn't over). */
  bossToMove(): boolean {
    const b = this.state.boss;
    if (!b || this.finalGameOver()) return false;
    return sideToMove(this.boards.get(this.state.boards[0]!)!.fen) !== b.crowdSide;
  }

  /**
   * The bosses' move now is one of Sleepy Bosses' (a Battle Tower item carried into the floor, v2, Dec 7): his 1st, 3rd, ... of the side's
   * first TOWER_SHOP.sleepyMoves (the crowd's moves made, as his move follows yours), every sleepyEvery-th.
   */
  sleepyMove(): boolean {
    const n = this.state.boss?.crowdMoves ?? 0;
    return !!this.settings.towerItems?.length && n >= 1 && n <= TOWER_SHOP.sleepyMoves && (n - 1) % TOWER_SHOP.sleepyEvery === 0 && carries(this.battle, "sleepy-bosses");
  }

  /** Whether the boss slips this move (a small inaccuracy from its top moves): only a weak boss does, now and then. */
  bossStumbles(): boolean {
    return this.opts.rng() < bossStumbleChance(this.state.boss!.elo, this.settings);
  }

  /**
   * How the boss plays its next move: staggered by the King's strike, the engine's best (a power's follow-up its search
   * scored: Wrangler's reply to the showdown's duel), stumbling (a weak boss), or at its strength.
   */
  bossMoveKind(): BossMoveKind {
    if (this.state.boss?.staggerNext) return "stagger";
    // (The stumble's draw comes first, as ever: a best reply moves nothing else the match's random source draws.)
    const stumbles = this.bossStumbles();
    if (this.bossBestReply()) return "best";
    // (Sleepy Bosses (a Battle Tower item, v2, Dec 7): every TOWER_SHOP.sleepyEvery-th of the bosses' first sleepyMoves moves is the
    // Strike's weaker move, whatever plays them.)
    if (this.sleepyMove()) return "stagger";
    if (this.towerStrength()?.full) return "best";
    // (Test switch ?carrots=N only: in the race he takes a carrot whenever a move of his pulls one, a slip's turn too. A slip skips
    // his race brain, and at the e2e's level a quarter of his moves slip, so his fifth came within the race's moves only by chance:
    // main's run on d68874aa, Nov 26. The draw above stays, so the match's random source draws as ever.)
    if (stumbles && this.settings.bossCarrotTest !== undefined && this.bossRace("elo")) return "elo";
    return stumbles ? "stumble" : "elo";
  }

  /**
   * How strong the boss plays his next move, for his bar's level: "weak" after the King's strike (until his move lands),
   * "full" for the Full Moon's whole stretch (BossRules.fullStretch) and for a power's engine-best follow-up when he's to
   * move (bestReply: Wrangler's reply to the showdown), else "usual". A slip (bossStumbles) isn't here: it's drawn as his
   * move begins, so it can't be shown before (docs/decisions/2026-10-23-boss-bar.md).
   */
  bossStrengthNow(b: BossState | null | undefined = this.state.boss): "usual" | "weak" | "full" {
    if (!b) return "usual";
    if (b.staggerNext) return "weak";
    const rules = bossRules(b);
    if (rules?.fullStretch?.(b)) return "full";
    return rules?.bestReply && this.bossToMove() && rules.bestReply(b, this.boards.get(this.state.boards[0]!)!) ? "full" : "usual";
  }

  /**
   * The Maia rating a full-strength stretch (BossRules.fullStretch: Moo's Full Moon) plays at instead of the engine's best, on Very easy
   * and the tower's first floors (BOSS_POWERS.fullMoonEasy). Null: none on, or the engine's best as ever.
   */
  private easyFull(b: BossState): number | null {
    if (!bossRules(b)?.fullStretch?.(b)) return null;
    const floor = this.settings.towerFloor;
    return (floor ? floor <= BOSS_POWERS.fullMoonEasy.floors : difficultyDraw(this.settings)) ? BOSS_POWERS.fullMoonEasy.maia : null;
  }

  /** The boss's move now is a power's follow-up its engine search scored (BossRules.bestReply): the engine's best. */
  bossBestReply(): boolean {
    const b = this.state.boss;
    if (!b?.powers || !this.bossToMove() || this.easyFull(b) !== null) return false;
    return bossRules(b)?.bestReply?.(b, this.boards.get(this.state.boards[0]!)!) ?? false;
  }

  /**
   * The boss's move from an engine (at its strength), played on the board. Wrangler's turn also works out his long pull,
   * drag or showdown on this device's engines (pigTurn), as the host does online.
   */
  async playBoss(engine: EngineLike = this.opts.engines[0]!, beforeShow?: (ms: number) => Promise<void>): Promise<string> {
    const fen = this.boards.get(this.state.boards[0]!)!.fen;
    const kind = this.bossMoveKind();
    // (Test switch: a mate in one whenever there is one.)
    const mate = this.settings.bossMateTest ? (this.bossAllowed() ?? legalMoves(fen)).find((m) => gameEnd(applyMove(fen, m), []) === "checkmate") : undefined;
    // (Test switch ?paint=1: Smudgy's hidden rook steps like a pawn, whose name the e2e reads.)
    const paint = this.settings.bossPaintTest ? smudgyBattle.paintStep(this.battle, this.bossAllowed() ?? legalMoves(fen)) : undefined;
    // (Test switch ?power=lockon: Chandy takes a piece as soon as he can, so his first lock comes early.)
    // (Test switch ?power=finisher: the Stranger takes a piece of yours that isn't a pawn whenever he can.)
    const grab = chandyBattle.testMove(this.battle, this.bossAllowed()) ?? strangerBattle.testMove(this.battle, this.bossAllowed()) ?? undefined;
    // (His brain for this move (brainNow): the Hidden Boss's child's rating now, Armored Birdie's stronger one, or Stockfish.)
    const now = this.brainNow(this.humanBrain?.rating ?? null);
    const brain = this.humanBrain && now.rating !== null ? { ...this.humanBrain, rating: now.rating, ...(now.steady ? { draw: undefined } : {}) } : null;
    const elo = now.elo;
    // (Alfil's Slam's pieces land as the crowd's turn after this move begins: his move is judged with them down.)
    const look = this.bossAhead();
    this.landingCheck = null;
    const ahead = look && { ...look, onCheck: (c: LandingCheck) => (this.landingCheck = c) };
    // (Chub & Chirp's Carrot Patch: his race brain, on his ordinary moves in the race.)
    const raceLook = this.bossRace(kind);
    this.raceCheck = null;
    const race = raceLook && { ...raceLook, onCheck: (c: RaceCheck) => (this.raceCheck = c) };
    // (Test switch ?paint=1 or 2 on a shared floor: the other bosses leave Smudgy's hidden rook where it is, so it stays his to move.)
    const allowed = this.spared(fen, this.paintHeld(fen));
    const ordinary = async () =>
      mate ??
      paint ??
      grab ??
      (await bossMoveFrom(engine, fen, elo, this.settings.bossNodes, kind, this.opts.rng, this.settings.kingStrikeLoss, bossGuardFrom(this.settings, this.standInRating()), allowed, brain ? { ...brain, onNote: (n) => (this.brainNote = n) } : undefined, ahead, race, false, this.bossLocks(), this.bossHeldPawns(), this.bossHats()));
    const asks = this.bossAsks();
    if (asks) {
      // (His long pull, drag or showdown on every engine of this device; his ordinary move on `engine`, as ever.)
      const answer = await pigTurn(this.opts.engines.length ? this.opts.engines : [engine], fen, asks, ordinary, this.showdownScout);
      this.applyBossMove(answer.move, undefined, { drag: answer.drag ?? null, showdown: answer.showdown ?? null, edge: answer.edge ?? null, outside: answer.outside ?? null });
      return answer.move;
    }
    // (Moo's Moonbeam lands after this move: the crowd's top moves after it, on this device's engine, as the host does online.)
    const beam = this.bossBeam();
    // (The circus tiger's balloon, if it's due at the end of this turn: decided as his turn's work begins, as online; and his
    // hoops, if they're due after this move.)
    const balloon = this.balloonAsk();
    const hoops = this.hoopsAsk();
    // (Folio's Crease, wanted with this move: its line on the position after it, on this device's engines, as the host's.)
    const crease = this.creaseAsk();
    // (The Stranger's storm: its next turn's pick on the position after this move, on this device's engines, as the host's.)
    const storm = this.stormAsk();
    const move = await ordinary();
    const end = balloon || hoops ? await this.tigerTurnEnd(fen, move, hoops, balloon, engine) : {};
    const line = crease ? await creasePick(this.opts.engines.length ? this.opts.engines : [engine], applyMove(fen, move), crease).catch(() => null) : null;
    const gust = storm ? await stormAnswer(this.opts.engines.length ? this.opts.engines : [engine], applyMove(fen, move), storm).catch(() => "") : null;
    // (A moment that plays with his move known, before it shows: a taught capture's lock, Chandy's. Solo shows it and waits; the sims don't.)
    // (A kept battle resumed in Bramble's sweep: his comb is laid already, and it plays again, so his move waits for it again.)
    const holdMs = this.bossMoveMoment(move, end.hoops) || (brambleBattle.sweeping(this.battle) ? powerMomentMs([{ kind: "comb" }]) : 0);
    if (holdMs && beforeShow) await beforeShow(holdMs);
    // (Staggered only by a real Strike (staggerNext): Sleepy Bosses' weaker moves are no Strike of his, so the God King never claims one;
    // the review of #1318, m3.)
    this.applyBossMove(move, undefined, { ...(beam ? { beam: await beamLines(engine, fen, move, beam) } : {}), ...end, ...(crease ? { crease: line?.line ?? null, creaseLoss: line?.loss ?? null } : {}), ...(storm ? { storm: gust } : {}) });
    return move;
  }

  /**
   * Moo's Moonbeam (or the Full Moon's flurry) lands after the boss's move now: how many of the crowd's top lines it
   * weighs after it (the boss request's `beam`), or null: none.
   */
  bossBeam(): number | null {
    return mooBattle.beamAsk(this.battle);
  }

  /**
   * What the boss's turn must work out besides its move, with the engine (Wrangler's long pull, drag or showdown), or
   * null: the server sends it to the host with the request for the move; solo works it out in playBoss.
   */
  bossAsks(): BossAsks | null {
    return pigBattle.asks(this.battle) ?? hopperBattle.asks(this.battle);
  }

  /** Wrangler's showdown scout on this device (solo's), searching line-ups while the crowd thinks; null: none. */
  showdownScout: ShowdownScout | null = null;

  /**
   * The boss's brain when it isn't plain Stockfish (solo's Boss alone sets it as the battle begins: Maia-3 at a
   * rating, with its engine; see BOSS_BRAIN). Null: Stockfish, as everywhere else.
   */
  humanBrain: { brain: BossBrain; rating: number; stockfishShare?: number; draw?: MaiaDraw; engine: HumanEngineLike } | null = null;
  /** What the brain did with the boss's last move (the admins' debug line). */
  brainNote: BrainNote | null = null;
  /** What the landing guard did with the boss's last move (null: it didn't look); the sims count it. */
  landingCheck: LandingCheck | null = null;
  /** What his race brain did with his last move (null: it didn't look); the sims count it. */
  raceCheck: RaceCheck | null = null;

  /**
   * The landing guard's look ahead for the boss's move now, or null: Alfil's Slam's pieces land as the crowd's turn
   * after his move begins (landsAfterHisMove), so it's judged with them down as the rules will put them (slamAhead).
   * Moves still come from the board as it is.
   */
  bossAhead(): BossAhead | null {
    const pieces = landsAfterHisMove(this.state.boss);
    return pieces ? slamAhead(pieces) : null;
  }

  /**
   * How the boss plays this battle (bossBrainFor): an admin's pick (`picked`, "" for the boss's own), and whether Maia
   * may play here at all; a crowd's margin when more than one picks the crowd's moves (not Boss alone). A tower floor: the
   * floor's (floorStrength), alone or a party alike: Maia at its rating, as Boss alone's; Stockfish (at the floor's UCI_Elo, the
   * boss's elo) from BATTLE_TOWER.stockfishFrom. On Maia the floor's own draw (floorDraw: looser on the first floors, never a gift),
   * carried with the plan to the device that plays it, solo or online.
   */
  bossBrainPlan(picked: BossBrain | "", maia: boolean): BossBrainPlan | null {
    const b = this.state.boss;
    if (!b) return null;
    const floor = this.towerStrength();
    if (floor) {
      if (floor.brain !== "maia") return { brain: "stockfish", rating: null, stockfishShare: 0 };
      const plan = bossBrainFor(b.id ?? "", b.elo, picked, maia, { alone: floor.rating });
      return plan.brain === "stockfish" ? plan : { ...plan, draw: floorDraw(this.settings.towerFloor!) };
    }
    const plan = bossBrainFor(b.id ?? "", b.elo, picked, maia, { crowd: this.alive().length > 1, alone: this.settings.bossAloneMaia || undefined });
    // (Very easy draws looser, alone or a party alike; never the Hidden Boss, whose brain is fixed.)
    const draw = plan.brain === "stockfish" || BOSS_BRAIN.fixed[b.id ?? ""] ? undefined : difficultyDraw(this.settings);
    return draw ? { ...plan, draw } : plan;
  }

  /**
   * The Maia rating his move now is meant for, up to BOSS_STAND_IN.upTo (a boss's own limit: `own`; never in a raid's bridge band): if
   * Maia isn't there, the easy stand-in plays (easyDraw). Null: Stockfish at the boss's strength, as ever.
   */
  standInRating(): number | null {
    if (this.opts.scripted) return null;
    const brain = this.humanBrain ?? this.bossBrainPlan("", true);
    // (A raid's bridge band: some of his moves are Stockfish's by design, so all of them are without Maia.)
    if (brain?.stockfishShare) return null;
    const rating = this.brainNow(brain?.rating ?? null).rating;
    const upTo = Math.min(BOSS_STAND_IN.upTo, BOSS_STAND_IN.own[this.state.boss?.id ?? ""] ?? Infinity);
    return rating !== null && (rating <= upTo || this.easyFull(this.state.boss!) !== null) ? rating : null;
  }

  /** The moves the boss may play now (a pie stops it too), or null: any legal move. */
  bossAllowed(): string[] | null {
    const fen = this.boards.get(this.state.boards[0]!)!.fen;
    // (Several bosses: every mark that binds the bosses and the side's guards: sideBossAllowed. One: bossAllowed, as ever.)
    const allowed = this.several() ? sideBossAllowed(this.sideBosses(), fen) : bossAllowed(this.state.boss, fen);
    // (The Dice Block's holds on his pieces: chess tower-dice.ts diceMarks.)
    return this.withDice(allowed, fen);
  }

  /**
   * Plays the boss's move (from the host's engine online). The last check, whoever picked it: an illegal move, or one a
   * power stops (onto a pie, across Sawyer's saw), never lands; the first allowed one is played instead and the error
   * is logged (every brain picks from the allowed moves and bossMoveFrom checks its own pick, so only a host that's out
   * of date or tampered with gets here). Then the crowd's next turn begins: its powers are set (a freeze, a pie, the
   * ultimate).
   */
  applyBossMove(move: string, staggered = !!this.state.boss?.staggerNext, given: BossMoveExtras = {}): string {
    // (The battle already lost on time (its one clock ran out while he thought, solo's matchClockOut): his move comes too late to play.)
    if (this.bossTimedOut && this.state.boss?.result) return move;
    const id = this.state.boards[0]!;
    const board = this.boards.get(id)!;
    const legal = this.bossAllowed() ?? legalMoves(board.fen);
    // (A move its rules play as something else: Wrangler's long pull, played as its double step.)
    const boss = this.state.boss;
    const special = boss?.powers ? (bossRules(boss)?.specialMove?.(boss, board.fen, move) ?? null) : null;
    const m = special && legal.includes(special.play) ? special.play : legal.includes(move) ? move : legal[0]!;
    const refused = m !== move && !(special && m === special.play);
    // (Another move in its place: what came with it (a bubble's square, a comb's answer) was worked out on a position that never comes.)
    const extras = refused ? {} : given;
    if (refused) console.error(`boss move refused: ${move} isn't one he may play in ${board.fen}; ${m} instead`);
    const shown = special && m === special.play ? move : m;
    const played = playOnBoard(board, m, 1 - board.expected);
    this.boards.set(id, played);
    // (What it took: the record playOnBoard wrote for it.)
    const taken = played.captures?.at(-1);
    const captured = taken && taken.ply === played.history.length ? taken.piece : undefined;
    // (A power stops it: it stopped every move he had, so the limit lifted for the turn. The screens say which power.)
    const side = this.several() ? this.sideBosses() : null;
    const through = side ? (sideBossStopped(side, board.fen, m) ? sideStopReason(side, board.fen, m) : null) : bossStopped(boss, board.fen, m) ? stopReason(boss, board.fen, m) : null;
    // (Its name: as his rules name it, else as another boss on the side masks it (Smudgy's hidden rook stepped as a pawn: "d6",
    // not "Rd6"), else as it is.)
    const named = special && m === special.play ? special.san : side ? sideMoveName(side.slice(1), board.fen, m) : null;
    this.bossLast = { move: shown, san: named ?? toSan(board.fen, m), ...(staggered ? { staggered: true } : {}), ...(captured ? { captured } : {}), ...(through ? { through } : {}) };
    if (this.state.boss?.staggerNext) this.state = { ...this.state, boss: { ...this.state.boss, staggerNext: false } };
    // (The boss's own after-move effect: Sawyer's split pawn after his first move; Wrangler's pull, drag or showdown.)
    if (this.state.boss?.powers) bossRules(this.state.boss)?.afterBossMove?.(this.battle, m, { ...extras, ...(shown !== m ? { special: shown } : {}) });
    // (Several bosses: then the move reaches every other boss's trackers, on the board the crowd will face (a check his rook
    // discovers counts after the mover's own effects): followOthers.)
    this.followOthers(m, board.fen);
    this.bossTurnOver();
    return m;
  }

  /**
   * After the crowd's move: the boss's own effect, if it has one (Grex's fire: what was left on a tile ablaze burns).
   * `judged`: the judge's numbers for it, when a scored round played it.
   */
  private afterCrowdMove(move: string | null, judged: JudgedMove | null = null) {
    const b = this.state.boss;
    if (!b) return;
    if (!this.several()) {
      bossRules(b)?.afterCrowdMove?.(this.battle, move, judged);
      return;
    }
    // (Several bosses: every boss's own effect, each with the judge's numbers (`judged`) as his own hook runs, from the boss who made
    // the side's last move, then in turn order: his move came first, and Folio's Revision may cross it out with the crowd's reply;
    // then the others never see the reply, nor take its numbers. Each hook's "the bosses are to move" means "he is to move next"
    // (turnOf, worked out before any hook runs: focusNow). Then the boss to move comes into focus.)
    const n = this.state.bosses!.length;
    const moved = this.state.moved ?? n - 1;
    const outer = this.turnOf;
    this.turnOf = this.bossToMove() ? this.focusNow() : null;
    try {
      for (let k = 0; k < n; k++) {
        const crossed = this.asBoss((moved + k) % n, () => {
          const me = this.state.boss!;
          if (judged && me.powers) this.state = { ...this.state, boss: { ...me, powers: { ...me.powers, judged: judged.played } } };
          bossRules(this.state.boss)?.afterCrowdMove?.(this.battle, move, judged);
          return !!bossRules(this.state.boss)?.crossedOut?.(this.state.boss!);
        });
        if (crossed) break;
      }
    } finally {
      this.turnOf = outer;
    }
    this.followBoard();
    this.refocus();
  }

  /** Folio's Crease is wanted with the boss's move now: what the host's engines need to pick its line after it, or null. */
  creaseAsk(): CreaseAsk | null {
    return folioBattle.creaseAsk(this.battle);
  }

  /** The Stranger's storm turn comes next: what the host's engines need to pick it after his move now (stormPick), or null. */
  stormAsk(): StormAsk | null {
    return strangerBattle.stormAsk(this.battle);
  }

  /**
   * The test trigger (an admin's): the boss's ultimate comes as the next crowd turn begins, without the warning. Does
   * nothing (false) when it can't: no ultimate, spent, the battle over. Never touches a turn in progress.
   */
  triggerUltimate(): boolean {
    if (!this.state.boss || this.finalGameOver() || this.isOver()) return false;
    // (Several bosses: every boss's, each coming on his own turn change, one a turn change.)
    if (this.several()) return this.forEachBoss(() => this.triggerOne()).some((ok) => ok);
    return this.triggerOne();
  }

  private triggerOne(): boolean {
    const t = triggerUltimate(this.state.boss);
    if (t.ok && t.boss) this.state = { ...this.state, boss: t.boss };
    return t.ok;
  }

  // ---------------- The boss's steps (BossRules.steps; the boss architecture's 2 a, Nov 29) ----------------

  /**
   * The step due now, or null: his move (his turn), or the crowd's (its turn). `when`: where the battle is: at the start of his turn
   * (him to move), as the crowd's turn begins (the crowd to move, not yet dealt), or as the crowd picks (`crowdPick`: dealt, asked for
   * by name). The boss in focus's steps in his sheet's order, the first due; a crowd-pick step, any boss's on the side. A driver
   * playing his turn's steps asks for "hisTurn": after one that was his whole turn, the battle is at the crowd's turn.
   */
  nextStep(when?: StepWhen): DueStep | null {
    const due = this.dueStep(when);
    return due ? { kind: due.kind, when: due.step.when, step: due.step, boss: due.boss } : null;
  }

  /**
   * Plays the step due now on this device's engines (solo, the sims, the test kit): a timed one with nobody at the screen (each
   * person's stand-in input, the bots' from the seed); any other by its own play, or its answer on these engines; the engines
   * failing, or none: its fallback with no engine (`apply` with no answer). Null: none was due. A timed step begun at a screen
   * (startStep) is no longer due: its verdict lands with applyStep, the one way for every driver that starts one (solo, the lobby;
   * begunStep finds it again after a reload); the kit and the sims start and judge it here in one call.
   */
  async playStep(engines: readonly EngineLike[] = this.opts.engines, when?: StepWhen): Promise<StepDone | null> {
    const due = this.dueStep(when);
    if (!due) return null;
    // (A step that's the crowd's move (the funhouse's): the held pieces' rule as for any crowd move, finishRound's; landStep's too.)
    const held = this.heldBefore(due.step);
    const done = await this.runStep(due, engines);
    held?.();
    return done;
  }

  /** Plays a step due now (playStep's) on these engines. */
  private async runStep(due: { step: BossStep; kind: string; owner: number }, engines: readonly EngineLike[]): Promise<StepDone> {
    const { step, kind, owner } = due;
    const fen = this.boards.get(this.state.boards[0]!)!.fen;
    const timed = step.timed;
    if (timed) return this.stepDone(due, this.asBoss(owner, () => (timed.start?.(this.battle), step.apply(this.battle, timed.standIn(this.battle), kind))), fen);
    // (Another boss's on the side (the dark's move): him in focus only while his rules are asked, never across the engines' wait.)
    if (step.play && owner === (this.state.focus ?? 0)) return this.stepDone(due, await step.play(this.battle, engines, kind).catch(() => step.apply(this.battle, null, kind)), fen);
    const ask = this.asBoss(owner, () => step.ask?.(this.battle, kind) ?? null);
    const answer = ask !== null && step.answer && engines.length ? await step.answer(engines, fen, ask, kind).catch(() => null) : null;
    return this.stepDone(due, this.asBoss(owner, () => step.apply(this.battle, answer, kind)), fen);
  }

  /**
   * Lands the step due now with an answer (the host's online, checked by the step; null: its fallback with no engine), or a timed
   * step's verdict on everyone's inputs (one begun, startStep, too). `kind`: the one the answer was asked for: one not due now is
   * dropped (a step of several kinds drops it itself: Alfil's). `only`: solo's verdict, only this person judged (BossStep.apply's).
   * Null: none was due.
   */
  applyStep(answer: StepAnswer | null, kind?: string, when?: StepWhen, only?: string): StepDone | null {
    // (A timed step begun, startStep, its verdict now: Lights out is no longer due from its start.)
    const due = this.dueStep(when, "verdict");
    if (!due || (kind !== undefined && kind !== due.kind && due.step.kind === due.kind)) return null;
    return this.landStep(due, answer, kind ?? due.kind, only);
  }

  /** Lands a step due now with an answer (applyStep's), checked by the step. */
  private landStep(due: { step: BossStep; kind: string; owner: number }, answer: StepAnswer | null, kind: string, only?: string): StepDone {
    const fen = this.boards.get(this.state.boards[0]!)!.fen;
    // (A step that's the crowd's move (the funhouse's): the held pieces' rule as for any crowd move, finishRound's; playStep's too.)
    const held = this.heldBefore(due.step);
    const done = this.stepDone(due, this.asBoss(due.owner, () => due.step.apply(this.battle, answer, kind, only)), fen);
    held?.();
    return done;
  }

  /**
   * A timed step begun (startStep) whose verdict hasn't landed (applyStep), or null: a driver back mid-step (solo's kept game, after a
   * reload) carries it on from the time kept, never starting it again. nextStep never offers it, nor playStep plays it.
   */
  begunStep(): DueStep | null {
    const due = this.dueStep(undefined, "begun");
    return due ? { kind: due.kind, when: due.step.when, step: due.step, boss: due.boss } : null;
  }

  /** What the step due now asks of the host's engines (BossStep.ask: worked out once and kept), or null: it lands at once, or none is due. */
  stepAsk(when?: StepWhen): unknown {
    const due = this.dueStep(when);
    return due ? this.asBoss(due.owner, () => due.step.ask?.(this.battle, due.kind) ?? null) : null;
  }

  /** A timed step due now begins (the clocks stop): what it sets up (Lights out's rounds), or null. */
  startStep(): unknown {
    const due = this.dueStep();
    const start = due?.step.timed?.start;
    return start ? this.asBoss(due.owner, () => start(this.battle)) : null;
  }

  /**
   * How long a step just played shows (ms) before the battle goes on: one that was his whole turn, his turn's show (the crowd's turn's
   * moments: bossTurnShowMs); else its moment (powerMomentMs); none: 0.
   */
  stepShowMs(done: StepDone, alone = false): number {
    if (stepIs(done.step.wholeTurn, done.kind) && done.when === "hisTurn" && !this.bossToMove()) return bossTurnShowMs(this.bossView(), alone);
    const moment = done.step.moment?.(done.result, done.kind);
    return moment ? powerMomentMs([{ kind: moment as keyof typeof POWER_FX }]) : 0;
  }

  /**
   * The step due now and whose it is (`owner`: his place on the side, the order dealt; one boss: 0). `which`: "due", one due; "verdict",
   * one due or a timed one begun, its verdict to come (applyStep); "begun", only a timed one begun (begunStep).
   */
  private dueStep(when: StepWhen = this.bossToMove() ? "hisTurn" : "crowdTurn", which: "due" | "verdict" | "begun" = "due"): { step: BossStep; kind: string; owner: number; boss: string } | null {
    const b = this.state.boss;
    if (!b?.powers || (when === "hisTurn") !== this.bossToMove()) return null;
    const f = this.state.focus ?? 0;
    const n = this.several() ? this.state.bosses!.length : 1;
    // (A crowd-pick step is any boss's on the side, him in focus first; every other, the boss in focus's: whose turn it is.)
    // (The quiet around an ultimate (BOSS_POWERS.ultQuiet): a step that isn't his ultimate's waits while it holds, at his turn from the
    // turn before it (what his turn sets off shows as the next turn begins); one begun goes on, and so does one owed (the turn can't go
    // on without it: Hollow's dark playing your move). Each boss's own (with floorWide, the side's), worked out once, only when asked.)
    for (const i of when === "crowdPick" ? Array.from({ length: n }, (_, k) => (f + k) % n) : [f]) {
      const hit = this.asBoss(i, () => {
        let calm: boolean | null = null;
        const quiet = () => (calm ??= this.calm(when === "hisTurn"));
        for (const step of bossRules(this.state.boss)?.steps ?? []) {
          if (step.when !== when) continue;
          const begun = which !== "due" && !!step.timed?.begun?.(this.battle);
          const due = which === "begun" ? begun : step.due(this.battle) || begun;
          if (!due) continue;
          const kind = typeof due === "string" ? due : step.kind;
          if (!begun && !step.owed && !stepIs(step.ultimate, kind) && quiet()) continue;
          return { step, kind, boss: this.state.boss!.id ?? "" };
        }
        return null;
      });
      if (hit) return { ...hit, owner: i };
    }
    // (The Battle Tower's piece items (settings.towerItems; chess tower-items.ts): the runner's own step as the crowd's turn begins, after
    // every boss's, never a timed one's to begin. Its owner is the boss in focus: its moment rides in his queue.)
    if (when === "crowdTurn" && which !== "begun" && this.settings.towerItems?.length) {
      const step = towerItemStep(this);
      if (step.due(this.battle)) return { step, kind: step.kind, owner: f, boss: this.state.boss!.id ?? "" };
      // (The Dice Block's roll (chess tower-dice.ts), once rolled: it lands as the turn begins again, after the piece items'.)
      const dice = towerSteps(this).dice;
      if (dice.due(this.battle)) return { step: dice, kind: dice.kind, owner: f, boss: this.state.boss!.id ?? "" };
      const use = towerSteps(this).use;
      if (use.due(this.battle)) return { step: use, kind: use.kind, owner: f, boss: this.state.boss!.id ?? "" };
    }
    return null;
  }

  /**
   * A step was played (`fen`: the position before it). Several bosses: a move of the side's it made reaches every other boss's
   * trackers (the hop), and his extra move is named and followed as the side's move, the order going on after him.
   */
  private stepDone(due: { step: BossStep; kind: string; owner: number }, result: unknown, fen: string): StepDone {
    // (Whose it was, before his extra move's refocus: the boss at his place on the side.)
    const boss = this.asBoss(due.owner, () => this.state.boss?.id ?? "");
    const moved = due.step.moved?.(result);
    if (moved) this.followOthers(moved, fen);
    // (A Dice Block's roll changed the board outside a move: on a floor of several, every boss lets go of a tracked piece no longer there.
    // Its candidates leave every tracked piece be (ItemMarks.hidden), so this only keeps the rule where every change passes.)
    if (due.step.kind === DICE_STEP || due.step.edits) this.followBoard();
    if (due.step.extraMove) this.extraMoveOver(typeof result === "string" ? result : null);
    // (A step that held the focus is over (Dash's Rush, held: no extra move): the focus goes back where the order has it.)
    else if (due.step.holdsFocus) this.refocus();
    return { kind: due.kind, when: due.step.when, step: due.step, boss, result };
  }

  /** Lights out's crowd count so far (see hollowBattle.lightsTally). */
  lightsTally(people: Readonly<Record<string, readonly { found: readonly unknown[]; used?: number }[]>>, ended: number): LightsTally {
    return hollowBattle.lightsTally(this.battle, people, ended);
  }

  /**
   * Several bosses: his extra move is over (played, or skipped: null), on solo's path and the host's alike: the move reaches every
   * other boss's trackers, and the order goes on after him (Hollow's second move came, his turn again before the next boss's).
   */
  private extraMoveOver(played: string | null) {
    if (!this.several()) return;
    const board = this.boards.get(this.state.boards[0]!)!;
    if (played) {
      const before = fenAtPly(board.history, board.history.length - 1, board.bases);
      // (Named as another boss on the side masks it, as a move of the side's is: applyBossMove.)
      const named = sideMoveName(this.sideBosses().slice(1), before, played);
      if (named && this.bossLast) this.bossLast = { ...this.bossLast, san: named };
      this.followOthers(played, before);
    }
    this.refocus();
  }

  /**
   * Dash's stall skit on the crowd move about to be picked (stallPlan: once a battle, null when not on this move): when its slam and
   * its fake move come on the move's clock (`playerId`'s; the crowd's first by default), and the move he takes back. The round's
   * timer (solo.ts, the lobby) plays the beats, stops the clock for them and calls `slammed` and `stalled` as each comes.
   */
  stallPlan(playerId?: string): StallPlan | null {
    const boss = this.several() ? this.sideBosses().find((b) => b.id === "dash") : this.state.boss;
    if (!boss || boss.id !== "dash" || this.bossToMove()) return null;
    const id = playerId ?? this.alive()[0]?.id;
    const board = this.boards.get(this.state.boards[0]!);
    if (!id || !board) return null;
    return stallPlan(boss, board.fen, this.allowedMsFor(id), !!this.settings.bossClock, this.settings.bossPowerTest ?? "");
  }

  /** Dash's clock tap has come on this crowd move (dashBattle.tapped): once a battle; nothing more of his on this move. */
  tapped(): void {
    this.asBoss(this.bossIndex("dash"), () => dashBattle.tapped(this.battle));
  }

  /** Dash's stall skit's slam has come on this crowd move (dashBattle.slammed): once a battle, spent as it starts. */
  slammed(): void {
    this.asBoss(this.bossIndex("dash"), () => dashBattle.slammed(this.battle));
  }

  /** Dash's stall skit's fake move has come on this crowd move (dashBattle.stalled): once a battle, spent as it lands. */
  stalled(move: string): void {
    this.asBoss(this.bossIndex("dash"), () => dashBattle.stalled(this.battle, move));
  }

  /**
   * Test switch (settings.bossSpareTest, ?spare): of the moves he may play (`allowed`, null: every legal one), those that leave the game
   * going, when one would end it (mate, stalemate, a draw on the board) and another wouldn't; else `allowed` as it was (so his search
   * and brain run exactly as without the switch whenever no move of his ends the game).
   */
  private spared(fen: string, allowed: string[] | null): string[] | null {
    if (!this.settings.bossSpareTest) return allowed;
    const all = allowed ?? legalMoves(fen);
    const goesOn = all.filter((m) => {
      try {
        return gameEnd(applyMove(fen, m), []) === null;
      } catch {
        return false;
      }
    });
    return goesOn.length && goesOn.length < all.length ? goesOn : allowed;
  }

  /**
   * The moves the boss to move may make (bossAllowed), but with the test switch ?paint=1 or 2 on a shared floor, for every boss
   * but Smudgy, none of his hidden rook's: the e2e's hidden square then stays his to the end (Nov 27: Grex's engine slid it on
   * main's run of #1006, revealing it, as any boss's rook move does). Off the switch: bossAllowed, as ever.
   */
  private paintHeld(fen: string): string[] | null {
    const allowed = this.bossAllowed();
    if (!this.settings.bossPaintTest || !this.several() || this.state.boss?.id === "smudgy") return allowed;
    const sq = this.sideBosses().find((b) => b.id === "smudgy")?.powers?.camo?.square;
    const held = sq ? (allowed ?? legalMoves(fen)).filter((m) => !m.startsWith(sq)) : [];
    return held.length ? held : allowed;
  }

  /**
   * The held pawns the boss to move may take now (the held pieces' rule, heldPawns: the boss request's `held`, his move's swing check),
   * or null: none.
   */
  bossHeldPawns(): string[] | null {
    const held = heldPawns(this.state.boss, this.boards.get(this.state.boards[0]!)!.fen);
    return held.length ? held : null;
  }

  /** Santa's hatted pawns for his move now (bossMoveFrom's `hats`: his engine steered by them), or null: not his, or either is gone. */
  bossHats(): SantaHats | null {
    const b = this.state.boss;
    const hats = b?.id === "santa" ? b.powers?.santa : null;
    return hats?.naughty && hats.nice && this.bossToMove() ? hats : null;
  }

  /** Chandy's locked squares for his move now (the boss request's `lock`: his engine steered toward them), or null. */
  bossLocks(): string[] | null {
    return chandyBattle.steer(this.battle);
  }

  /**
   * A moment of the boss's that plays with his move known, before it shows (Chandy's first captures, chandy.teachCaptures: the
   * crosshair locks onto the piece he's about to take, chandyBattle.firstLock; the Stranger's capture of a piece of yours that isn't a pawn: his
   * finisher, strangerBattle.finisher): marks it and returns how long it holds the screen (ms) before the move may show; 0:
   * none. Bramble lays his honeycomb here, in the color the engines picked (`hoops`: his move's extras). The server holds the host's move
   * that long; solo's playBoss waits (its `beforeShow`).
   */
  bossMoveMoment(move: string, hoops: string | null = null): number {
    const fen = this.boards.get(this.state.boards[0]!)!.fen;
    if (!(this.bossAllowed() ?? legalMoves(fen)).includes(move)) return 0;
    if (chandyBattle.firstLock(this.battle, move)) return CHANDY_FX.lockOn;
    // (The Stranger's finisher on a piece of yours that isn't a pawn: his leap, the strike, then the move.)
    // (Bramble's comb: his sweep, with its banner's time before it.)
    return strangerBattle.finisher(this.battle, move) || (brambleBattle.lay(this.battle, move, hoops, this.othersMarks()) && powerMomentMs([{ kind: "comb" }]));
  }

  /** His fusion's look ahead: its squares weighed with the Slam's pieces down when they land right after it (alfilBattle.fusionAhead); null: none. */
  alfilFusionAhead(): ((fen: string) => string) | null {
    return alfilBattle.fusionAhead(this.battle);
  }

  /** Birdie's train: the square it warned this crowd turn, whose piece left there is smashed (the score jobs' `train`), or null. */
  trainJob(): string | null {
    return this.sideBosses().reduce<string | null>((sq, x) => sq ?? trainSquare(x), null);
  }

  /** Bramble's honeycomb: the cells that catch the crowd's piece this turn (the score jobs' `comb`), or null: none lies there. */
  combJob(): string[] | null {
    const cells = this.sideBosses().flatMap(combNow);
    return cells.length ? cells : null;
  }

  /** The Carrot Patch's race as the crowd's judge weighs its move now (the score jobs' `race`), or null. */
  raceJob(): CarrotRace | null {
    const b = this.state.boss;
    if (this.several()) return this.sideBosses().reduce<CarrotRace | null>((r, x) => r ?? crowdRace(x, this.boards.get(this.state.boards[0]!)!.fen), null);
    return b ? crowdRace(b, this.boards.get(this.state.boards[0]!)!.fen) : null;
  }

  /**
   * His race brain's look for his move now (the boss request's `race`), or null: in the Carrot Patch's race, on his
   * ordinary moves (not a slip, not the King's strike: he races as he plays), as raceGuard weighs it.
   */
  bossRace(kind: BossMoveKind = this.state.boss?.staggerNext ? "stagger" : "elo"): BossRace | null {
    if (kind !== "elo") return null;
    // (Several bosses: in the Carrot Patch's race every boss's move goes through the race brain, not only Chub & Chirp's.)
    const fen = this.boards.get(this.state.boards[0]!)!.fen;
    const race = this.several() ? this.sideBosses().reduce<ReturnType<typeof bossRace>>((r, b) => r ?? bossRace(b, fen), null) : bossRace(this.state.boss, fen);
    return race ? { race, looks: BOSS_POWERS.carrotLooks, nodes: BOSS_POWERS.carrotNodes, ...(this.settings.bossCarrotTest !== undefined ? { eager: true } : {}) } : null;
  }

  /**
   * The battle was his by his last carrot (the Carrot Patch): for the result screen (the results' `carrots`). It wins
   * over a draw the same move makes on the board (a stalemate, the fifty-move rule, a repetition: Eric's sheet, "he wins
   * on the spot"); a mate is his anyway, with the mate's own line.
   */
  get bossCarrotWin(): boolean {
    return this.sideBosses().some((b) => carrotBattle.won(b)) && boardEnd(this.boards.get(this.state.boards[0]!)!) !== "checkmate";
  }

  /**
   * The match's clock for powers that run in real time (Battle.now): the runner's `clock` (the server's time online, the
   * page's visible time solo); without one (tests, the sims), each crowd move counts as BOSS_POWERS.seedEverySec.
   */
  clockNow(): number {
    return this.opts.clock ? this.opts.clock() : (this.state.boss?.crowdMoves ?? 0) * BOSS_POWERS.seedEverySec * 1000;
  }

  /**
   * What the circus tiger's hoops need placed after his move now (the boss request's `hoops`: the order their blocks are
   * tried in), or null when none is due: from the turn after their warning (or the admins' trigger), none standing.
   * Thrown at the end of his turn, after his move (tigerBattle.cast, from afterBossMove): he keeps his turn. Bramble's honeycomb asks
   * the same way (`comb`), for its color.
   */
  hoopsAsk(): HoopsAsk | null {
    return tigerBattle.hoopsAsk(this.battle) ?? brambleBattle.combAsk(this.battle, this.othersMarks());
  }

  /** A floor of several, the bosses to move: what the others than the one moving will have on the board on the crowd's next turn. */
  private othersMarks(): BoardLayer | null {
    const boss = this.state.boss;
    return boss && this.several() ? othersLayer(this.sideBosses(), this.boards.get(this.state.boards[0]!)!.fen, boss.crowdMoves + 1) : null;
  }

  /**
   * The circus tiger's balloon is due at the end of the boss's turn now (decided once a turn, as its work is asked for:
   * the request for his move or his cast; tigerBattle.balloonAsk): what the engines need to land it (the boss request's
   * `balloon`), or null: none due. Asked the same whether it will pop or not. Bramble's honey bubbles ask the same way.
   */
  balloonAsk(): BalloonAsk | null {
    return tigerBattle.balloonAsk(this.battle) ?? brambleBattle.honeyAsk(this.battle);
  }

  /**
   * The end of the circus tiger's turn after his `move` from `fen`, on this device's engines (hoopsAnswer, as the host's
   * online): the hoops when they're due (`hoops`), then a due balloon's landing outside them (`balloon`), as his move's
   * extras. Nothing: none fits, no square, or no answer.
   */
  async tigerTurnEnd(fen: string, move: string, hoops: HoopsAsk | null, balloon: BalloonAsk | null, engine?: EngineLike): Promise<Pick<BossMoveExtras, "hoops" | "hoopsGain" | "balloon" | "balloonGain">> {
    let after: string;
    try {
      after = applyMove(fen, move);
    } catch {
      return {};
    }
    const engines = this.opts.engines.length ? this.opts.engines : engine ? [engine] : [];
    const { answer, pick, land } = await hoopsAnswer(engines, after, hoops, balloon).catch(() => ({ answer: "", pick: null, land: null }));
    return { ...(answer ? { hoops: answer, hoopsGain: pick?.gain ?? null } : {}), ...(land ? { balloon: land.square, balloonGain: land.gain } : {}) };
  }

  /** The boss's last move, and the piece it took (if any). */
  private bossLast: BossLastMove | null = null;
  /** The bosses' battle code's own store (Battle's memo). */
  private bossMemo = new Map<string, unknown>();

  /** What a boss's battle code (bosses/<boss>.ts) may use of this runner. */
  private get battle(): Battle {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const runner = this;
    return {
      get state() {
        return runner.state;
      },
      set state(v) {
        runner.state = v;
      },
      boards: runner.boards,
      get settings() {
        return runner.settings;
      },
      get bossLast() {
        return runner.bossLast;
      },
      set bossLast(v) {
        runner.bossLast = v;
      },
      engines: runner.opts.engines,
      alive: () => runner.alive(),
      finalGameOver: () => runner.finalGameOver(),
      // (Several bosses: only for the boss whose turn it is: hisTurn.)
      bossToMove: () => runner.bossToMove() && runner.hisTurn(),
      hisTurn: () => runner.hisTurn(),
      crowdAllowed: (boardId) => runner.crowdAllowed(boardId),
      boardOf: (playerId) => runner.boardOf(playerId),
      afterCrowdMove: (move) => runner.afterCrowdMove(move),
      bossPassed: () => runner.bossTurnOver(),
      memo: runner.bossMemo,
      now: () => runner.clockNow(),
      random: () => runner.opts.rng(),
      library: runner.opts.library,
      rageRates: () => runner.rageRates(),
      calm: (ahead = false) => runner.calm(ahead),
    };
  }

  /**
   * The boss strikes now (every bossKillEvery crowd moves; never a boss that doesn't strike, BossRules.noStrikes, nor in
   * Boss Battle, settings.bossNoStrikes).
   */
  bossKillDue(): boolean {
    return bossKillDue(this.state, this.settings) && !this.finalGameOver() && !bossRules(this.state.boss)?.noStrikes && !this.settings.bossNoStrikes;
  }

  /** The boss strikes down the player with the worst recent moves; returns who. */
  bossKill(): string | null {
    const k = bossKill(this.state, this.opts.rng, this.settings);
    this.state = k.state;
    return k.victim;
  }

  /**
   * Ends the boss battle: the result from the board (mate, a draw, or the engine's verdict at the move cap), or the boss
   * on time when the bullet clock ran out (bossOutOfTime), or the boss by his last carrot (Chub & Chirp's Carrot Patch:
   * bossCarrotWin).
   */
  finishBossBattle(): "crowd" | "boss" | "draw" {
    const b = this.state.boss!;
    const timeout = !this.bossForceEnd && this.bossOutOfTime() && !this.finalGameOver();
    const winner = this.gameWinner();
    // (Hollow's last bulb out, Boss alone, a Dodge hit and Birdie's train on your king: his, whatever the board says.)
    const result = this.bossForceWin ? "crowd" : this.bossForceEnd ? this.bossForceEnd : timeout || this.bossCarrotWin || this.sideBosses().some((x) => blackedOut(x) || dodgeWon(x) || trainWon(x)) ? "boss" : winner === null ? "draw" : winner === b.crowdSide ? "crowd" : "boss";
    // (The Hidden Boss's child beaten: the fight goes on, a new match against his adult form (nextBossForm). Nobody is placed.)
    if (b.form === "child" && result === "crowd") {
      this.state = { ...this.state, boss: { ...b, result } };
      this.bossForceWin = false;
      return result;
    }
    this.state = finishBoss(this.state, this.opts.rng, result, this.settings);
    this.bossTimedOut = timeout;
    return result;
  }

  /**
   * Testing (admins, solo: "Win this form", the Hidden Boss): the boss is beaten as the crowd's next move lands, by the same end a
   * mate takes (stageComplete, then finishBossBattle's "crowd"). Kept on the runner, never in the match state; online, only an admin's
   * press in his room's fight from the town sets it (LobbyCore.winFormTrigger, which keeps it in the lobby's record).
   */
  bossForceWin = false;

  /**
   * Testing (e2e only: SoloMatch.forceEnd, helpers.ts' endBattle, behind the 🏆's guard; no button): the battle ends as the crowd's next
   * move lands, as bossForceWin's does, but lost ("boss") or drawn. Kept on the runner, never in the match state; the server never sets it.
   */
  bossForceEnd: "boss" | "draw" | null = null;

  /**
   * The form a boss battle against `id` starts in: the Hidden Boss's child (RECLUSE_CHILD), where the settings ask for it
   * (`recluseChild`, from RECLUSE_FORMS: solo, his room's fight and the Crowd's boss final online), else his usual form (nothing set).
   */
  private firstForm(id: string): { form?: BossForm } {
    return id === "recluse" && this.settings.recluseChild ? { form: "child" } : {};
  }

  /** Moves played on the board in this form (both sides'): the child's ramp counts them (RECLUSE_CHILD.everyPlies). */
  private formPlies(b: BossState): number {
    return Math.max(0, this.boards.get(this.state.boards[0]!)!.history.length - (b.startPly ?? 0));
  }

  /** The step of the child's ramp now (core childStep), or 0 in any other form. */
  childStepNow(b: BossState | null | undefined = this.state.boss): number {
    return b?.form === "child" ? childStep(this.formPlies(b)) : 0;
  }

  /** The Hidden Boss's child: the Maia rating he plays his next move at (core childRating); null in any other form. */
  childRatingNow(b: BossState | null | undefined = this.state.boss): number | null {
    return b?.form === "child" ? childRating(this.formPlies(b)) : null;
  }

  /**
   * The strength the boss's next move is played at on Stockfish: the battle's, or the Hidden Boss's child's (the level his Maia
   * rating now stands for: Stockfish's stand-in while Maia isn't there). Solo's playBoss and the lobby's request (the host's engine).
   */
  bossEloNow(): number {
    const child = this.childRatingNow();
    return child !== null ? levelForMaia(child) : this.state.boss!.elo;
  }

  /**
   * The brain for the boss's move now, from the battle's Maia rating (`rating`; null: none, Stockfish): the Hidden Boss's child at his
   * rating now (Stockfish at the strength it stands for: bossEloNow), then his own rules' (BossRules.brainNow: Armored Birdie's, much
   * stronger after his fall). `rating` null in the answer: Stockfish at `elo` for this move. Solo's playBoss and the lobby's request
   * (the host's, a checker's) ask it alike, so every device plays the same brain.
   */
  brainNow(rating: number | null): BrainNow {
    const b = this.state.boss;
    if (!b) return { rating, elo: 0 };
    const full = this.easyFull(b);
    if (full !== null) return { rating: rating !== null ? full : null, elo: levelForMaia(full), steady: true };
    const child = this.childRatingNow(b);
    const plan: BrainNow = { rating: rating !== null && child !== null ? child : rating, elo: this.bossEloNow() };
    return bossRules(b)?.brainNow?.(b, plan, BOSS_POWERS) ?? plan;
  }

  /**
   * The Hidden Boss's child beaten (finishBossBattle left him "crowd" and placed nobody): a new match against his adult form
   * (Eric, Nov 12: "after beating the child, a new match starts (reset)"), from the starting position (a mate in one again under
   * the ?win=1 test switch), the same sides and the same seed; his powers from scratch (his bullet meter from empty), fresh
   * clocks, the crowd's move count, strikes and the God King's record of this match cleared (his charges carry on: the crowd's
   * for the whole fight; and he's back if he fell in a Last Stand). False when there's no next form.
   */
  nextBossForm(): boolean {
    const b = this.state.boss;
    if (!b || b.form !== "child" || b.result !== "crowd") return false;
    const id = this.state.boards[0]!;
    const old = this.boards.get(id)!;
    const generation = old.generation + 1;
    const win = !!this.settings.bossWinTest;
    this.boards.set(id, win ? newBoard(id, { ...BOSS_OPENING, moves: [...WIN_TEST_MOVES] }, WIN_TEST_MOVES.length, generation) : { ...newBoard(id, BOSS_OPENING, 0, generation), opening: BOSS_OPENING });
    const fen = this.boards.get(id)!.fen;
    const { form: _form, result: _result, lastStand: _stand, barred: _barred, staggerNext: _stagger, heldSafe: _held, ...rest } = b;
    const next: BossState = { ...rest, startPly: this.boards.get(id)!.history.length, crowdMoves: 0, sinceKill: 0, kills: [], kingMoves: [], kingStrikes: [], powers: initPowers(b.powers?.seed ?? 0, fen, b.crowdSide) };
    this.state = { ...startBanks(this.state, this.settings), boss: next };
    this.bossLast = null;
    this.bossForceWin = false;
    this.bossForceEnd = null;
    this.bossTimedOut = false;
    this.brainNote = null;
    this.preparePowers();
    return true;
  }

  /**
   * The boss battle was lost on time (the bullet clock ran out): for the result screen. Kept on the runner, not in the
   * match state, so nothing stored changes: solo reads it at the end, and online the lobby reads it as it sends the
   * results (finishBossBattle and finishMatch run in the same event), as the results' `timeout`.
   */
  bossTimedOut = false;

  /**
   * The boss battle as sent to the screens. Built once per change: a solo battle's screens ask for it many times on
   * every redraw (several a second), and building it (the board's view, the moves the powers allow) on every ask was
   * the lag that grew with the match (.claude/LESSONS.md: "Lag that grows with the match"). The key is everything the
   * view is made from, so a cached view is always the one a fresh build would give.
   *
   * Asking again when nothing has changed costs no more than comparing a few values (Oct 14, 2026: a boss screen asks
   * many times a frame, and serializing the battle's state and its whole history for the key grew with the match): the
   * runner replaces the boss's state, a board and its last move rather than changing them in place, so the same
   * objects, with the same position and history, are the same view. Anything else goes on to the full key.
   */
  bossView(justKilled: string | null = null): NetBoss | null {
    const b = this.state.boss;
    if (!b) return null;
    const board = this.boards.get(this.state.boards[0]!)!;
    const s = this.settings;
    const same = [b, board, board.fen, board.lastMove, board.history, board.history.length, board.bases, this.alive().length, this.bossLast, justKilled, s.bossMinSurvivors, s.bossMaxMoves, s.bossKillEvery, !!s.raid, !!s.bossNoStrikes, this.state.bosses, this.state.movers, this.state.towerItems];
    const m = this.bossViewMemo;
    if (m && m.same.length === same.length && m.same.every((x, i) => x === same[i])) return m.view;
    const key = JSON.stringify([b, board.id, board.generation, board.fen, board.lastMove, board.history.join(" "), this.alive().length, this.bossLast, justKilled, s.bossMinSurvivors, s.bossMaxMoves, s.bossKillEvery, !!s.raid, !!s.bossNoStrikes, ...(this.state.bosses ? [this.state.bosses, this.state.focus, this.state.moved, this.state.movers] : []), ...(this.state.towerItems ? [this.state.towerItems] : [])]);
    this.bossViewMemo = { key, same, view: m?.key === key ? m.view : this.buildBossView(b, justKilled) };
    return this.bossViewMemo.view;
  }
  private bossViewMemo: { key: string; same: unknown[]; view: NetBoss } | null = null;

  private buildBossView(b: BossState, justKilled: string | null): NetBoss {
    const one = this.oneBossView(b, justKilled);
    // (The Battle Tower's items on this floor and their landings (tower-items.ts): the side's, at the view's top level. A Dice Block not
    // rolled, on your turn, with nothing on it that can land: `nothing`, so every screen's menu greys Roll with why (diceRollable, worked
    // out once a view; the review of #1305, m4). The same for a Freeze or Roadblock not used with nothing of theirs to hold (useRefusal's
    // full check; the review of #1318, a nit).)
    const nothing = (p: TowerItemPlay) =>
      p.gone ? false : p.item === DICE_ITEM ? (!p.roll || (!!this.settings.towerUnlimitedTest && !!p.roll.done)) && diceRollable(this.battle, p.holder, towerSteps(this).env) === "nothing" : (p.item === "freeze" || p.item === "roadblock") && !p.used && this.useRefusal(p.holder, p.item, true) === "nothing";
    const items = this.settings.towerItems?.length ? itemsOf(this.battle).map((p) => (nothing(p) ? { ...p, nothing: true as const } : p)) : null;
    // (A tower floor's best moves so far: a party's result screen says each member's own.)
    const best = this.state.bestMoves;
    const view = { ...one, ...(items ? { towerItems: items } : {}), ...(best ? { bestMoves: best } : {}) };
    const own = this.state.bosses;
    if (!this.several() || !own) return view;
    // (Several bosses: each one's own part, in the order dealt (his bar, his marks, his own ice: the screens draw each boss from his own,
    // audit 2, finding 1); the side's shared fields from the boss in focus.)
    const f = this.state.focus ?? 0;
    const bosses = own.map((o, i) => {
      const { board: _board, ...one } = this.oneBossView(i === f ? b : withOwn(b, o), justKilled, true);
      return one;
    });
    return { ...view, side: { bosses, toMove: f, moved: this.state.moved ?? own.length - 1, movers: this.state.movers ?? [] } };
  }

  /** One boss's view; `part`: his own part of a side's (his own ice, not the side's: the view's top level has the side's). */
  private oneBossView(b: BossState, justKilled: string | null, part = false): NetBoss {
    const def = chooseBoss(0, b.id, null, undefined, true, true);
    const info = { name: def.name, icon: def.icon, threat: bossThreat(b.elo) };
    // (His bar's level: the battle's own, and what his strength now makes of it; "???" for the Hidden Boss.)
    // (The Hidden Boss's child: his level from his Maia rating, rising a step at a time from his first: RECLUSE_CHILD.)
    const child = b.form === "child" ? this.childRatingNow(b) : null;
    const rating = child !== null ? RECLUSE_CHILD.startRating : bossRatingShown(b.elo, this.settings);
    const levelBase = def.levelUnknown && child === null ? null : bossLevelBase(rating, b.powers?.seed ?? 0);
    const strength = this.bossStrengthNow(b);
    const nowRating = child ?? rating;
    const levelNow = levelBase === null ? null : bossLevelNow(levelBase, rating, strength === "full" ? (this.easyFull(b) ?? ENGINE_MAX_ELO) : strength === "weak" ? nowRating - BOSS_LEVEL.weakDrop : nowRating);
    const fen = this.boards.get(this.state.boards[0]!)!.fen;
    const powers = bossPowers(b);
    const p = b.powers;
    const strikes = this.alive().length > (b.minSurvivors ?? this.settings.bossMinSurvivors) && !b.result && !bossRules(b)?.noStrikes && !this.settings.bossNoStrikes;
    return {
      board: netBoard(this.boards.get(this.state.boards[0]!)!),
      name: info.name,
      icon: info.icon,
      threat: info.threat,
      level: levelNow,
      ...(levelBase !== null ? { levelBase } : {}),
      crowdSide: b.crowdSide,
      crowdMoves: b.crowdMoves,
      maxMoves: this.settings.bossMaxMoves,
      strikeIn: strikes ? Math.max(0, this.settings.bossKillEvery - b.sinceKill) : null,
      kills: b.kills,
      startMove: Math.floor((b.startPly ?? 0) / 2) + 1,
      ...(b.clockEndsAt !== undefined ? { clockEndsAt: b.clockEndsAt } : {}),
      kingCharges: b.kingCharges ?? 0,
      kingMoves: b.kingMoves ?? [],
      kingStrikes: b.kingStrikes ?? [],
      staggerNext: !!b.staggerNext,
      raid: !!this.settings.raid,
      // (Hollow starts from the starting position: no opening to name.)
      openingName: this.settings.raid && (b.startPly ?? 0) > 0 ? netBoard(this.boards.get(this.state.boards[0]!)!).openingName : null,
      lastMove: this.bossLast,
      justKilled,
      lastStand: b.lastStand ?? null,
      barred: b.barred ?? null,
      ...(b.result ? { result: b.result } : {}),
      id: def.id,
      ...(b.form ? { form: b.form, formStep: this.childStepNow(b) } : {}),
      // (Santa's missing piece: his opening, for the intro's scene.)
      ...(b.powers?.missing ? { missing: { ...b.powers.missing } } : {}),
      ...(powers && p
        ? {
            powers: {
              passive: powers.passive,
              ultimate: powers.ultimate,
              turn: p.turn,
              rage: rageOf(b, this.rageRates()),
              paused: ragePaused(b),
              warned: p.warnAt !== undefined && p.ultAt === undefined,
              ultAt: p.ultAt ?? null,
              ults: p.ults ?? 0,
              frozen: p.frozen ? { square: p.frozen.square, until: p.frozen.until } : null,
              pie: p.pies?.length ? { ...p.pies[p.pies.length - 1]! } : null,
              pies: (p.pies ?? []).map((x) => ({ ...x })),
              // (Through the boss's turn too: the frozen piece, the blizzard's ice until it thaws.)
              iced: this.several() && !part ? sideIcedSquares(this.sideBosses(), fen) : icedSquares(b, fen),
              // (The funhouse's angle as this crowd turn was set up: it turns as the next begins, with its moment.)
              angle: shownAngle(p.funhouse, p.turn),
              flipped: shownAngle(p.funhouse, p.turn) === 180,
              funhouse: p.funhouse ? { ...p.funhouse } : null,
              // (Several bosses: the moments queue, every boss's this turn change, the one in focus first, then the rest in turn order;
              // each names its boss, for its banner's caster and his words: audit 2, finding 1.)
              events: this.several() ? this.sideBosses().flatMap((x) => (x.powers?.events ?? []).map((e) => ({ ...e, boss: x.id }))) : p.events,
              allowed: sideToMove(fen) === b.crowdSide ? (this.several() ? sideCrowdAllowed(this.sideBosses(), fen) : crowdAllowed(b, fen)) : null,
              // (Sawyer's Saw Swap: the moves the judge scores after it, with their boards, for the online hints and eval bar.)
              ...(part ? {} : swapView(this.judgeAfter())),
              fire: (p.fire ?? []).map((t) => ({ square: t.square, lit: t.lit, stage: fireStage(t, p.turn) })),
              burnt: p.burnt ?? [],
              candle: p.candle ? { at: p.candle.at, left: p.candle.left } : null,
              shadows: fireShadows(p),
              stepped: p.stepped ?? null,
              ultNext: !!p.ultNext,
              ...(p.noUlt ? { noUlt: true } : {}),
              ...(p.ultMax !== undefined ? { ultMax: p.ultMax } : {}),
              ...(p.noAdd ? { noAdd: true } : {}),
              ...(bossRules(b)?.view?.(p) ?? {}),
            },
          }
        : {}),
    };
  }

  /** Sets up the boss battle after the last cut: a fresh board, the crowd as White, the boss's strength from the crowd's ratings. */
  private startBoss() {
    const id = this.state.boards[0] ?? 0;
    const old = this.boards.get(id)!;
    // From the game just played: a roughly even position between moves 5 and 12, White (the crowd) to move.
    let startPly = bossStartPly(old.evals ?? [], old.history.length);
    const alive = this.alive();
    // Which boss: always the Hidden Boss (Eric, Oct 14: crowdFinalBoss, for everyone, though he's hidden from players
    // everywhere else), whatever was picked or met last; with none marked, a random playable one, as in a raid. Its
    // strength: the crowd's plus its own offset (his is fixed). One draw from the match's random source either way, which
    // also seeds its powers.
    const seed = Math.floor(this.opts.rng() * 2 ** 32);
    // (He or a random boss only while not resting: a kill switch, rosterWithout.)
    const roster = rosterWithout(this.settings.bossesOff);
    const def = crowdFinalBoss(roster) ?? chooseBoss(seed / 2 ** 32, this.settings.bossId, this.settings.bossAvoid, roster, this.settings.bossUnfinished);
    // (A boss who plays from the starting position: Hollow, the Hidden Boss; Big Boy too, less the pawn he eats.)
    const start = bossRules(def)?.opening;
    // (After a Freestyle game, from the usual starting position too: his powers and Maia, his phase 1's brain, know only
    // normal chess; docs/decisions/2026-10-24-opening-vote.md.)
    if (start?.fromStart || baseAt(0, old.bases).fen !== START_FEN) startPly = 0;
    const opening = { ...BOSS_OPENING, moves: old.history.slice(0, startPly), expected: { [startPly]: old.evals?.[startPly] ?? 0.5 } };
    this.boards.set(id, { ...newBoard(id, opening, startPly, old.generation + 1), opening: BOSS_OPENING });
    let setUp = start?.setUp?.(this.battle, { boardId: id, seed, crowdSide: "w", generation: old.generation + 1 }) ?? null;
    // (Test switch, solo: the crowd White to move, mating in one, as in a raid; to see the final's boss beaten.)
    if (this.settings.bossWinTest) {
      startPly = WIN_TEST_MOVES.length;
      this.boards.set(id, { ...newBoard(id, { ...BOSS_OPENING, moves: [...WIN_TEST_MOVES] }, startPly, old.generation + 1), opening: BOSS_OPENING });
      setUp = null;
    }
    // From the people's ratings (Eric, Oct 12: "the crowd's ratings, people only"); all bots left: theirs.
    const people = alive.filter((p) => !p.isBot);
    const tier = bossElo((people.length ? people : alive).map((p) => estimateRating(p.lossesByStage.flat())), this.settings);
    const elo = bossStrength(tier, def, this.settings.bossDifficulty);
    this.bossLast = null;
    this.state = {
      ...this.state,
      boards: [id],
      // One crowd now: no teams.
      // Their leftover power-ups become the King's charges.
      players: this.state.players.map((p) => (p.alive ? { ...p, colour: null, finalLosses: [], powerUps: 0 } : p)),
      boss: {
        id: def.id,
        ...this.firstForm(def.id),
        powers: { ...initPowers(seed, this.boards.get(id)!.fen, "w"), ...(setUp ?? {}) },
        tier,
        elo,
        crowdSide: "w",
        startPly,
        clockFromMove: moveNumber(old.fen),
        crowdMoves: 0,
        sinceKill: 0,
        kills: [],
        kingCharges: kingCharges(alive.reduce((n, p) => n + p.powerUps, 0), this.settings),
        kingMoves: [],
      },
    };
    this.preparePowers();
  }

  // ---------------- Several bosses on one side (the Battle Tower) ----------------
  //
  // `state.boss` is always one boss in full: the one in focus (`state.focus`), so every boss's own code (bosses/<boss>.ts,
  // reading `state.boss`) runs as it does alone. The focus is the boss to move while the bosses are to move, and the boss whose
  // turn change it is while the crowd is (the boss after the one who moved). Whatever reads the whole side (the crowd's moves,
  // the bosses' guards, the judge, the moments queue) reads sideBosses. docs/decisions/2026-11-18-several-bosses.md.

  /** Several bosses on one side (2 or 3: settings.bossIds). */
  several(): boolean {
    return (this.state.bosses?.length ?? 0) > 1 && !!this.state.boss;
  }

  /**
   * The quiet around an ultimate holds now (BOSS_POWERS.ultQuiet; Eric, Dec 13): the boss in focus's window, or on a floor of several
   * any boss's on the side (floorWide). `ahead`: or as the crowd's next turn begins (asked at his turn: what it sets off shows then).
   * Battle.calm, for every boss's hooks; the runner's dueStep.
   */
  calm(ahead = false): boolean {
    const b = this.state.boss;
    if (!b?.powers) return false;
    const fen = this.boards.get(this.state.boards[0]!)!.fen;
    // (Ahead only between the crowd's move and the next crowd turn's set-up (his turn, his move just played): his powers still set for
    // the turn the crowd just played.)
    const lag = b.powers.turn < crowdTurnOf(b);
    return sideQuiet(this.sideBosses(), this.rageRates(), ahead && lag ? { fen, test: this.settings.bossPowerTest ?? "" } : undefined);
  }

  /**
   * The bosses on the side, each in full (his own part and the battle's shared fields), the one in focus first, then the rest
   * in turn order. One boss: [the boss]; none: [].
   */
  sideBosses(): BossState[] {
    const b = this.state.boss;
    if (!b) return [];
    const own = this.state.bosses;
    if (!own || own.length < 2) return [b];
    const f = this.state.focus ?? 0;
    return own.map((_, k) => (f + k) % own.length).map((i) => (i === f ? b : withOwn(b, own[i]!)));
  }

  /** Several bosses: the index (in the order dealt) of the boss with this id on the side; -1: none (or one boss). */
  private bossIndex(id: string): number {
    const own = this.state.bosses;
    if (!this.several() || !own) return -1;
    return this.state.boss?.id === id ? (this.state.focus ?? 0) : own.findIndex((o) => o.id === id);
  }

  /** Several bosses: boss `i` (in the order dealt) comes into focus; the one in focus till now keeps his own part in the list. */
  private setFocus(i: number) {
    const own = this.state.bosses;
    const b = this.state.boss;
    const f = this.state.focus ?? 0;
    if (!own || !b || i === f || i < 0 || i >= own.length) return;
    const list = own.map((o, k) => (k === f ? ownOf(b) : o));
    this.state = { ...this.state, bosses: list, boss: withOwn(b, list[i]!), focus: i };
  }

  /**
   * `fn` (synchronous, never across an engine's wait) with boss `i` in focus, then the focus back as it was; when `fn` changed
   * nothing, the very same state. One boss, `i` already in focus, or -1 (none such): just `fn`.
   */
  private asBoss<T>(i: number, fn: () => T): T {
    const f = this.state.focus ?? 0;
    if (!this.several() || i < 0 || i === f) return fn();
    const saved = this.state;
    // (Whose turn it is doesn't move with the focus: the boss in focus till now, unless it was already set: hisTurn.)
    const outer = this.turnOf;
    this.turnOf = outer ?? f;
    this.setFocus(i);
    const mid = this.state;
    try {
      return fn();
    } finally {
      this.turnOf = outer;
      if (this.state === mid) this.state = saved;
      else this.setFocus(f);
    }
  }

  /**
   * Several bosses: whose turn it is, while another boss is in focus for a moment (asBoss) or while the hooks after the crowd's
   * move run (the boss to move next, worked out before them). Null: the boss in focus. Never kept in the match's state.
   */
  private turnOf: number | null = null;

  /**
   * The boss in focus is the one whose turn it is (several bosses: the boss to move, or whose turn change it is; turnOf), so a boss's
   * hook keyed on "the bosses are to move" (Battle.bossToMove) answers for him alone: Smudgy's forced move, Ginger's Super Freeze,
   * Babur's balloon, Moo's Full Moon, Don Dough's Gold Plate, Chandy's queen shot. One boss: always.
   */
  hisTurn(): boolean {
    if (!this.several()) return true;
    const f = this.state.focus ?? 0;
    return (this.turnOf ?? f) === f;
  }

  /**
   * Several bosses: the board may have changed outside a move (a boss's power, his turn or the crowd's move just over): every boss
   * lets go of a piece of the side he tracks that no longer stands where he tracks it (BossRules.followBoard).
   */
  private followBoard() {
    if (!this.several()) return;
    this.forEachBoss(() => {
      const me = this.state.boss!;
      if (me.powers) bossRules(me)?.followBoard?.(this.battle);
    });
  }

  /**
   * Several bosses: a move the boss in focus just played (`fenBefore`: the position before it) reaches every other boss's trackers
   * (BossRules.followMove); when it changed what one follows, the mover is told (BossRules.followedBy: Folio's Revision then never
   * crosses it out).
   */
  private followOthers(move: string, fenBefore: string) {
    if (!this.several()) return;
    const n = this.state.bosses!.length;
    const f = this.state.focus ?? 0;
    const told = bossRules(this.state.boss)?.followedBy;
    // (What a boss follows, as text: his powers, an empty list the same as none, as a tracker may write either.)
    const follows = (b: BossState) => (told ? JSON.stringify(b.powers, (_k, v: unknown) => (Array.isArray(v) && !v.length ? undefined : v)) : "");
    let reached = false;
    for (let k = 1; k < n; k++)
      this.asBoss((f + k) % n, () => {
        const me = this.state.boss!;
        if (!me.powers) return;
        const was = follows(me);
        bossRules(me)?.followMove?.(this.battle, move, fenBefore);
        if (follows(this.state.boss!) !== was) reached = true;
      });
    if (reached && this.state.boss?.powers) told?.(this.battle);
  }

  /** `fn` for every boss on the side, each in focus in turn, the one in focus first; one boss: once. */
  private forEachBoss<T>(fn: () => T): T[] {
    if (!this.several()) return [fn()];
    const n = this.state.bosses!.length;
    const f = this.state.focus ?? 0;
    return Array.from({ length: n }, (_, k) => this.asBoss((f + k) % n, fn));
  }

  /** `fn` on every boss on the side (a change to each one's own part: his powers). */
  private updateSide(fn: (b: BossState) => BossState) {
    const b = this.state.boss;
    if (!b) return;
    const nb = fn(b);
    const own = this.state.bosses;
    if (!this.several() || !own) {
      this.state = { ...this.state, boss: nb };
      return;
    }
    const f = this.state.focus ?? 0;
    this.state = { ...this.state, boss: nb, bosses: own.map((o, i) => (i === f ? ownOf(nb) : ownOf(fn(withOwn(nb, o))))) };
  }

  /**
   * Several bosses: who comes into focus now, from the battle as it stands. The bosses to move: one whose move comes out of turn
   * (BossRules.outOfTurn: Wrangler's reply to the showdown's duel, Folio's move again after Revision), else the boss after the one
   * who moved last. The crowd to move: the boss after the one who moved (his turn change), or a boss while a step of his that holds
   * the focus is due (BossStep.holdsFocus: Hollow's second move, Lights out failed, his turn again before the next boss's; Dash's
   * Scramble Rush and his extra move after it, at any boss's turn change), or the boss whose ultimate couldn't wait and came as
   * this crowd turn began (BossRules.ultimateNow, read from him as at his own turn change; no boss uses it since Nov 26). The
   * order goes on from the boss after whoever moved.
   */
  private focusNow(): number {
    const n = this.state.bosses!.length;
    const moved = (((this.state.moved ?? n - 1) % n) + n) % n;
    const next = (moved + 1) % n;
    if (this.bossToMove()) {
      const board = this.boards.get(this.state.boards[0]!)!;
      const f = this.state.focus ?? 0;
      const k = this.sideBosses().findIndex((b) => !!b.powers && !!bossRules(b)?.outOfTurn?.(b, board));
      return k < 0 ? next : (f + k) % n;
    }
    // (A boss with a step due that holds the focus, the one who moved first: Hollow's second move, Dash's Rush whoever's turn change it is.)
    for (let k = 0; k < n; k++) {
      const i = (moved + k) % n;
      if (this.asBoss(i, () => !!this.state.boss?.powers && !!bossRules(this.state.boss)?.steps?.some((x) => x.holdsFocus && x.when === "crowdTurn" && x.due(this.battle)))) return i;
    }
    const f = this.state.focus ?? 0;
    const k = this.sideBosses().findIndex((b) => !!b.powers && !!bossRules(b)?.ultimateNow && b.powers.ultAt === b.powers.turn);
    return k < 0 ? next : (f + k) % n;
  }

  /** Several bosses: the boss focusNow names comes into focus. */
  private refocus() {
    if (this.several()) this.setFocus(this.focusNow());
  }

  /**
   * The boss's turn is over (his move played, or a power that spends his whole turn: Battle.bossPassed). Several bosses: he made
   * the side's last move, and the next boss comes into focus. Then the crowd's turn is set up (preparePowers).
   */
  private bossTurnOver() {
    if (this.several()) {
      this.followBoard();
      // (He made the side's plies since the last boss's turn ended: noted by ply for the move list's faces, MatchState.movers.)
      const f = this.state.focus ?? 0;
      const plies = this.boards.get(this.state.boards[0]!)!.history.length;
      const movers = this.state.movers ?? [];
      this.state = { ...this.state, moved: f, movers: movers.length < plies ? [...movers, ...Array<number>(plies - movers.length).fill(f)] : movers };
      this.refocus();
    }
    this.preparePowers();
  }

  /**
   * Several bosses: the crowd's turn set up (preparePowers' rules), every boss's turn steps (prepareTurn): each boss's passive and
   * meter on every crowd turn, his meter at BATTLE_TOWER.rageScale of its speed. His ultimate's step only at his own turn change:
   * the one after his own move for an ultimate his move prepares (`triggerAtHisTurn`: Wrangler's line-up, Folio's crease), the
   * one before it for every other (in focus); and one ultimate a turn change, that first one first (its line-up is ready), the
   * other waiting, its warning kept. The move just played is passed only to the boss who played it. An ultimate that can't wait
   * (BossRules.ultimateNow, asked with the side's allowed moves; Chandy's last chance until Nov 26, no boss now) runs its step first at any turn change, the
   * others' waiting but a prepared one (its line-up is already on the board), and its boss holds the crowd's turn (focusNow).
   */
  private prepareSide() {
    const board = this.boards.get(this.state.boards[0]!)!;
    const hisMoved = sideToMove(board.fen) === this.state.boss!.crowdSide;
    if (this.finalGameOver() && !this.sideBosses().some((b) => carrotBattle.won(b))) {
      if (hisMoved) this.updateSide((b) => (b.powers?.events.length ? { ...b, powers: { ...b.powers, events: [] } } : b));
      return;
    }
    if (!hisMoved) return;
    const s = this.rageRates();
    const n = this.state.bosses!.length;
    const f = this.state.focus ?? 0;
    const moved = this.state.moved ?? n - 1;
    const ids = this.state.bosses!.map((o, i) => (i === f ? this.state.boss!.id : o.id));
    const afterHis = (i: number) => !!bossRules({ id: ids[i] })?.triggerAtHisTurn;
    const cantWait = (i: number) => !!bossRules({ id: ids[i] })?.ultimateNow;
    // (The boss whose turn change it is: the next in the order, even while Hollow's second move holds the focus on him.)
    const nextUp = (moved + 1) % n;
    const mine = (i: number) => (afterHis(i) ? i === moved : i === nextUp);
    const order = [moved, ...Array.from({ length: n }, (_, k) => (f + k) % n).filter((i) => i !== moved)];
    // (The crowd's allowed moves this turn on the side, as every boss's steps leave them, a can't-wait ultimate's own held: worked
    // out on a copy, once, and only when asked: by an ultimate that can't wait.)
    const start = this.state;
    let limits: readonly string[] | null = null;
    const crowdMoves = () => (limits ??= this.sideLimits(start, () => this.sideSteps(board, s, order, (i, came) => cantWait(i) || !mine(i) || came, undefined, false)));
    const first = order.find((i) => this.asBoss(i, () => ultimateNow(this.state.boss!, board.fen, crowdMoves, this.settings.bossPowerTest, s)));
    // (His first, then the rest waiting, but the ultimate the boss who just moved prepared: its line-up is on the board already.)
    const prepared = (i: number) => afterHis(i) && i === moved;
    const steps = first === undefined ? order : [first, ...order.filter((i) => i !== first)];
    const held = first === undefined ? (i: number, came: boolean) => !mine(i) || came : (i: number, came: boolean) => i !== first && (!mine(i) || (came && !prepared(i)));
    // (The quiet around an ultimate on the whole floor (BOSS_POWERS.ultQuiet.floorWide): whether any boss's window holds once every
    // boss's ultimate step has run at this turn change, worked out on a copy (sideLimits' way); then every boss's passive waits.)
    const calm = s.ultQuiet?.on && s.ultQuiet.floorWide ? this.sideCalm(start, () => this.sideSteps(board, s, steps, held, crowdMoves, false), s) : false;
    this.sideSteps(board, s, steps, held, crowdMoves, true, calm);
    // (Who holds the crowd's turn, from what came as it began: a can't-wait ultimate, Dash's Rush.)
    this.refocus();
  }

  /**
   * Several bosses: every boss's steps for the crowd's turn (prepareTurn), in `order`, each one's ultimate step held where `held`
   * says so (`came`: an ultimate came at this turn change already); `began`: each boss's own match effect once a turn (turnBegun).
   */
  private sideSteps(board: BoardState, s: BossPowerSettings, order: readonly number[], held: (i: number, came: boolean) => boolean, crowdMoves?: () => readonly string[], began = true, calm = false) {
    const n = this.state.bosses!.length;
    const moved = this.state.moved ?? n - 1;
    let came = false;
    for (const i of order) {
      this.asBoss(i, () => {
        const b = this.state.boss!;
        if (!b.powers) return;
        // (The quiet around an ultimate on the whole floor (BOSS_POWERS.ultQuiet.floorWide): another boss's window holds now, as the steps
        // before his left it (theirs at this turn change, the rest as their last turn left them): no ultimate of his starts. Review of #1396, item 3.)
        const floor = !!s.ultQuiet?.on && !!s.ultQuiet.floorWide && this.sideBosses().some((o, k) => k > 0 && quietOf(o.powers, bossRules(o), s, crowdTurnOf(o)));
        const next = this.prepareItems(b, (x, item) => prepareTurn(x, board.fen, this.settings.bossPowerTest, s, i === moved ? board.lastMove : null, held(i, came), crowdMoves, { ...item, ...(calm ? { calm } : {}), ...(floor ? { floor } : {}) }));
        if (next.powers?.ultAt !== undefined && b.powers.ultAt === undefined) came = true;
        this.state = { ...this.state, boss: next };
        if (began && next.powers?.turn !== b.powers.turn) bossRules(next)?.turnBegun?.(this.battle);
      });
    }
  }

  /**
   * Several bosses: the quiet around an ultimate holds on the side at this turn change (BOSS_POWERS.ultQuiet, floorWide): any boss's
   * window, once `steps` (every boss's turn steps) have run on a copy of the match's state `start`; the match's state (and whose turn
   * it is) as it was after.
   */
  private sideCalm(start: MatchState, steps: () => void, s: BossPowerSettings): boolean {
    const keep = this.state;
    const outer = this.turnOf;
    this.state = structuredClone(start);
    this.turnOf = null;
    try {
      steps();
      return sideQuiet(this.sideBosses(), s);
    } finally {
      this.state = keep;
      this.turnOf = outer;
    }
  }

  /**
   * Several bosses: the crowd's allowed moves on the side (every limit, the lift) after `steps` run on a copy of the match's state
   * `start`; the match's state (and whose turn it is) as it was after.
   */
  private sideLimits(start: MatchState, steps: () => void): string[] {
    const keep = this.state;
    const outer = this.turnOf;
    this.state = structuredClone(start);
    this.turnOf = null;
    try {
      steps();
      const fen = this.boards.get(this.state.boards[0]!)!.fen;
      return sideCrowdAllowed(this.sideBosses(), fen) ?? legalMoves(fen);
    } finally {
      this.state = keep;
      this.turnOf = outer;
    }
  }

  /** The rage rates on this side: several bosses, each meter at BATTLE_TOWER.rageScale of its speed (sideRates); one, BOSS_POWERS. */
  private rageRates(): BossPowerSettings {
    return this.several() ? sideRates(BOSS_POWERS, this.state.bosses!.map((o) => o.id)) : BOSS_POWERS;
  }

  /**
   * A Battle Tower floor of several (settings.towerFloor, startSide) and a boss whose ultimate is off there (BATTLE_TOWER.noUltimate:
   * Wrangler, Eric, Nov 20): his powers say so from the start (noUlt), the same solo and online. Alone on a floor, or off the tower: nothing.
   */
  private towerNoUlt(id: string): { noUlt?: true } {
    return this.settings.towerFloor && BATTLE_TOWER.noUltimate.includes(id) ? { noUlt: true } : {};
  }

  /**
   * A Battle Tower floor of several (settings.towerFloor, startSide) of a size BATTLE_TOWER.ultsOnFloorOf caps (three: one each, Eric,
   * Nov 22): every boss's powers carry the cap from the start (ultMax; the dispatcher's ultCapped gates it), the same solo and online, a
   * restored battle too. Another size, or off the tower: nothing (each boss's own cap).
   */
  private towerUltMax(n: number): { ultMax?: number } {
    const max = this.settings.towerFloor ? BATTLE_TOWER.ultsOnFloorOf[n] : undefined;
    return max === undefined ? {} : { ultMax: max };
  }

  /**
   * A Battle Tower floor of several (settings.towerFloor, startSide): of its bosses whose power adds pieces (BATTLE_TOWER.addsPieces),
   * only the first in the floor's turn order (`ids`, the order dealt) keeps it; the others' is off all floor (noAdd; Eric, Nov 20: "Only
   * one is active during the battle tower"). Set as the floor starts, the same solo and online; one such boss, or off the tower: nothing.
   */
  private towerNoAdd(ids: readonly string[], id: string): { noAdd?: true } {
    if (!this.settings.towerFloor || !BATTLE_TOWER.addsPieces.includes(id)) return {};
    return ids.find((x) => BATTLE_TOWER.addsPieces.includes(x)) === id ? {} : { noAdd: true };
  }

  /** A Battle Tower floor's strength (settings.towerFloor; core floorStrength), with as many bosses as it deals; null off the tower. */
  private towerStrength(): FloorStrength | null {
    const f = this.settings.towerFloor;
    return f ? floorStrength(f, Math.max(1, this.settings.bossIds?.length ?? 1)) : null;
  }

  /**
   * Several bosses on one side (settings.bossIds, the Battle Tower): every one dealt, in the order given, from the starting
   * position. The crowd keeps the side the usual pick gave it (White; Black only by the raid's test switch), but a boss who
   * always plays Black (Hollow) claims the dark side first. Each boss has his own seed (one draw each from the match's random
   * source), strength and powers, and does what he does before move 1 (Big Boy's snack), in the order dealt; the battle's own
   * fields (the crowd's moves, the God King) are shared. The first boss dealt makes the side's first move. A tower floor
   * (settings.towerFloor): every boss at the floor's strength, no offset or difficulty.
   *
   * Never a side core's sideRefusal refuses (an unknown boss, one twice, more than BATTLE_TOWER.maxBosses, a pair
   * BATTLE_TOWER.apart keeps apart): thrown, for the test switch and tests. A room never gets here with one: the tower's only
   * way in is core's startFloor, which deals again by the same rule (and the kill switches) instead.
   */
  private startSide() {
    const ids = [...this.settings.bossIds!];
    const refused = sideRefusal(ids);
    if (refused) throw new Error(`several bosses: ${refused}`);
    const defs = ids.map((id) => BOSS_ROSTER.find((d) => d.id === id)!);
    const id = this.state.boards[0]!;
    const board = this.boards.get(id)!;
    const n = this.alive().length;
    this.bossLast = null;
    const seeds = defs.map(() => Math.floor(this.opts.rng() * 2 ** 32));
    let crowdSide = sideToMove(board.fen);
    const claimer = crowdSide === "b" ? defs.findIndex((d) => bossRules(d)?.opening?.crowdWhite) : -1;
    if (claimer >= 0) crowdSide = "w";
    this.boards.set(id, newBoard(id, BOSS_OPENING, 0, board.generation));
    const setUps = defs.map((d, i) => bossRules(d)?.opening?.setUp?.(this.battle, { boardId: id, seed: seeds[i]!, crowdSide, generation: board.generation }) ?? null);
    const fen = this.boards.get(id)!.fen;
    const tier = this.settings.bossFixedElo || raidBossElo([]);
    const floor = this.towerStrength();
    const own: BossOwn[] = defs.map((d, i) => ({
      id: d.id,
      ...this.firstForm(d.id),
      powers: { ...initPowers(seeds[i]!, fen, crowdSide), ...(i === claimer ? { claimed: true } : {}), ...(setUps[i] ?? {}), ...this.towerNoUlt(d.id), ...this.towerNoAdd(ids, d.id), ...this.towerUltMax(ids.length) },
      tier,
      elo: floor?.rating ?? bossStrength(tier, d, this.settings.bossDifficulty),
    }));
    this.state = {
      ...this.state,
      players: this.state.players.map((p) => ({ ...p, colour: null, powerUps: 0 })),
      boss: {
        ...own[0]!,
        crowdSide,
        startPly: this.boards.get(id)!.history.length,
        crowdMoves: 0,
        sinceKill: 0,
        kills: [],
        kingCharges: this.settings.kingChargesMax,
        kingMoves: [],
        kingStrikes: [],
        minSurvivors: Math.ceil(n / 2),
      },
      bosses: own,
      focus: 0,
      moved: own.length - 1,
    };
    this.preparePowers();
  }

  // ---------------- Team final ----------------

  /** Team final: after a turn, the weakest on each side go out when a step ends. Returns who went out. */
  afterFinalTurn(): string[] {
    if (!this.state.final || this.finalGameOver()) return [];
    const step = teamFinalStep(this.state, this.opts.rng, this.settings);
    this.state = step.state;
    return step.out;
  }

  /** The final board's game has ended. */
  private finalGameOver(): boolean {
    const id = this.state.boards[0];
    return id !== undefined && boardStatus(this.boards.get(id)!).gameOver;
  }

  /** Ends the final: finalists placed 1st to 4th by move quality (a tie goes to the team that won the game). */
  finishFinal() {
    const f = this.state.final!;
    const board = this.boards.get(this.state.boards[0]!)!;
    let winningTeam: 0 | 1 | null = null;
    if (finalToTheEnd(f)) {
      // Played to the end (or the cap): the winner of the game, by mate or the engine's verdict.
      const winner = this.gameWinner();
      const side0 = this.player(f.teams[0][0]!).colour;
      if (winner && side0) winningTeam = winner === side0 ? 0 : 1;
    } else if (boardEnd(board) === "checkmate") {
      // The side that just moved delivered mate. teams[0] started as the side to move at the final's start.
      const matedSide = sideToMove(board.fen);
      const startSide = f.turn % 2 === 0 ? matedSide : matedSide === "w" ? "b" : "w";
      winningTeam = matedSide === startSide ? 1 : 0;
    }
    this.state = finishFinal(this.state, this.opts.rng, winningTeam, this.settings);
  }

  /** The final's teams and turn, for the screens. */
  get final() {
    return this.state.final ?? null;
  }

  /** The final as sent to the screens; `last` is the move just played (if any). */
  finalView(last: NetFinal["last"] = null, justOut: string[] = []): NetFinal | null {
    const f = this.state.final;
    if (!f) return null;
    const board = this.boards.get(this.state.boards[0]!)!;
    const done = this.stageComplete();
    const scores: NetFinal["scores"] = {};
    for (const id of [...f.order, ...(f.out ?? []).map((o) => o.id)]) {
      const p = this.player(id);
      const l = p.finalLosses;
      const ml = matchLoss(p, this.settings);
      scores[id] = {
        avg: l.length ? Math.round((l.reduce((s, x) => s + x, 0) / l.length) * 10) / 10 : null,
        moves: l.length,
        matchLoss: Number.isFinite(ml) ? Math.round(ml * 10) / 10 : null,
        rating: estimateRating(p.lossesByStage.flat()),
      };
    }
    return {
      board: netBoard(board),
      teams: f.teams,
      order: f.order,
      turn: f.turn,
      totalTurns: finalToTheEnd(f) ? this.settings.finalMaxTurns : f.order.length * this.settings.finalMovesPerPlayer,
      mover: done ? null : finalMover(f),
      scores,
      last,
      format: f.format ?? "classic",
      cutIn: teamFinalCutIn(f, this.settings),
      out: f.out ?? [],
      justOut,
    };
  }

  /** Ends the stage: knockouts, then shrink to the most balanced boards. */
  endStage() {
    const plan = stagePlan(this.settings);
    // The plan's boards for the next stage, or more when ties at the cut line kept more players in (cutPlan): never more
    // than groupSize a board on average, so groups keep their size (one board fewer each cut, as long as the numbers allow).
    const survivors = this.alive().length - cutCount(this.state, this.settings);
    const nextBoards = Math.max(plan[this.state.stage + 1]?.boards ?? 1, Math.ceil(survivors / this.settings.groupSize));
    // One board fewer each cut (finished games first, then the most lopsided); boards are never swapped.
    // Keep both sides to move as even as possible, so each color still has boards to play on.
    const status = this.state.boards.map((id) => boardStatus(this.boards.get(id)!));
    const count = Math.min(nextBoards, this.state.boards.length);
    const sides = this.boardSides();
    const white = status.filter((b) => sides.get(b.id) === "w");
    const black = status.filter((b) => sides.get(b.id) === "b");
    let keepWhite = Math.min(white.length, Math.ceil(count / 2));
    const keepBlack = Math.min(black.length, count - keepWhite);
    keepWhite = Math.min(white.length, count - keepBlack);
    const keep =
      this.settings.colourPerStage && count >= 2
        ? [...keepBoards(white, keepWhite), ...keepBoards(black, keepBlack)]
        : keepBoards(status, count);
    const end = endStage(this.state, this.opts.rng, keep, this.settings);
    this.state = end.state;
    if (!isTeamMatch(this.settings)) this.state = assignColours(this.state, this.opts.rng, this.whiteSeats());
    if (isTeamMatch(this.settings) && this.settings.finalFormat === "boss" && this.isFinal() && !this.state.boss) this.startBoss();
    const f = this.state.final;
    if (f && isTeamMatch(this.settings)) {
      // teams[0] must be the side to move when the final starts.
      const side = sideToMove(this.boards.get(this.state.boards[0]!)!.fen);
      if (this.player(f.teams[0][0]!).colour !== side) {
        const [a, b] = f.teams;
        this.state = { ...this.state, final: { ...f, teams: [b, a], order: interleave(b, a) } };
      }
    }
    return { ...end, state: this.state };
  }

  /** The live leaderboard: alive players best first, then knocked-out players by placement. */
  leaderboard(): NetStanding[] {
    const dp = this.settings.crowdScoring ? 100 : 10;
    const streakFrom = this.settings.crowdScoring?.streakFrom;
    const row = (p: PlayerState): NetStanding => ({
      id: p.id,
      name: p.name,
      // (Crowd 50 v 50's scores are kept to 2 decimals: CrowdScoring.)
      points: Math.round(standingPoints(p, this.settings) * dp) / dp,
      stageScore: Math.round(p.stageScore * dp) / dp,
      // (This stage's moves alone: the score kept from earlier stages isn't theirs.)
      avg: p.stageRounds ? Math.round(((p.stageScore - (p.stageKept ?? 0)) / p.stageRounds) * dp) / dp : 0,
      bankMs: p.bankMs,
      avgThinkMs: p.movesTimed ? Math.round(p.thinkMsTotal / p.movesTimed) : 0,
      rating: estimateRating(p.lossesByStage.flat()),
      powerUps: p.powerUps,
      powerUpsUsed: p.powerUpsUsed,
      practice: p.practice,
      isBot: p.isBot,
      out: !p.alive,
      placement: p.placement,
      team: isTeamMatch(this.settings) ? p.colour : null,
      // (The scoreboard's fire from streakFrom in a row: CrowdScoring.)
      ...(streakFrom !== undefined && p.alive && (p.streak ?? 0) >= streakFrom ? { streak: p.streak } : {}),
    });
    const alive = standings(this.state, () => 0.5, this.settings);
    const out = this.state.players.filter((p) => !p.alive).sort((a, b) => (a.placement ?? 99) - (b.placement ?? 99));
    // Who the stage's cut would take now (ties at the line go through), so every screen draws the same line.
    const cut = new Set(this.state.final || this.state.boss ? [] : cutPlan(this.state, alive, this.settings).out);
    return [...alive, ...out].map((p) => (cut.has(p.id) ? { ...row(p), cut: true } : row(p)));
  }

  /** How many of those still in would go through if the stage's cut came now (ties at the line go through: cutPlan). */
  cutoff(): number {
    return this.alive().length - (this.state.final || this.state.boss ? 0 : cutCount(this.state, this.settings));
  }

  /**
   * Who won the game on the board when the match ended: the side that mated,
   * or the side the engine rates clearly ahead (60%+) if it's unfinished;
   * otherwise a draw (null). The 50 v 50 rework: an unfinished game (the move limit) is the judge's verdict instead,
   * a side at `crowdLimitWin` (75%) or more (crowdLimitVerdict), from the agreed numbers the board keeps.
   */
  gameWinner(): Side | null {
    const id = this.state.boards[0];
    if (id === undefined) return null;
    const board = this.boards.get(id)!;
    const end = boardEnd(board);
    const toMove = sideToMove(board.fen);
    const other: Side = toMove === "w" ? "b" : "w";
    if (end === "checkmate") return other;
    if (end) return null;
    if (this.reworked) return crowdLimitVerdict(board.expected, toMove, this.settings);
    return board.expected >= 0.6 ? toMove : board.expected <= 0.4 ? other : null;
  }

  // ---- The 50 v 50 rework's end (Settings.crowdCuts; docs/decisions/2026-11-16-crowd-rework-runner.md) ----

  /** A Crowd 50 v 50 on the rework (crowdCuts): one game played to its end, cuts down to a 1 v 1, no endings. */
  get reworked(): boolean {
    return isTeamMatch(this.settings) && !!this.settings.crowdCuts?.length;
  }

  /**
   * How the rework's game is over, or null while it plays on: by the board's rules (mate, stalemate, threefold repetition,
   * the fifty-move rule, insufficient material) or at the move limit (after Black's move `crowdMoveLimit`, crowdLimitReached).
   * Not while anyone is still to be placed in another way (a boss battle never comes in the rework).
   */
  crowdGameEnd(): GameEnd | "limit" | null {
    if (!this.reworked || this.state.boss || this.isOver()) return null;
    const id = this.state.boards[0];
    const board = id === undefined ? undefined : this.boards.get(id);
    if (!board) return null;
    const end = boardEnd(board);
    if (end) return end;
    return crowdLimitReached(this.settings, moveNumber(board.fen)) ? "limit" : null;
  }

  /**
   * The rework's game is over (crowdGameEnd): everyone still in is placed now (finishGame: the winning side's first, each by
   * score; a draw, both together), and the match is over. Checked after each move's reveal and before each deal, ahead of
   * any cut: a game over on a cut's move cuts nobody. True when it ended the match here.
   */
  endGameIfOver(): boolean {
    if (!this.crowdGameEnd()) return false;
    this.state = finishGame(this.state, this.opts.rng, this.gameWinner(), this.settings);
    return true;
  }

  /** The rework: the game's move whose cut took this player, while it plays on too (null: still in, placed at the end, or not the rework). */
  cutAt(id: string): number | null {
    // (Placed at the end (finishGame) is at the last stage, or 1st; a cut's stage is before it.)
    const out = this.player(id).outInStage;
    return out !== null && out < this.state.stage ? (this.settings.crowdCuts?.[out]?.after ?? null) : null;
  }

  /**
   * The rework's results, once the match is over (null otherwise, or not the rework): the podium's titles (crowdPodium: the
   * winner, 1st of a won game; the best player, never a seat a person left: PlayerState.leftAt) and, for every player, the
   * move they went out after (a cut's, or the one they left at; null: still in at the end) and the counted points they gave
   * away a move over the match (matchLoss, 2 decimals; null: no move).
   */
  crowdResults(): { podium: { winner?: string; best: string | null }; players: Record<string, { outAtMove: number | null; perMove: number | null }> } | null {
    if (!this.reworked || !this.isOver()) return null;
    const left = new Set(this.state.players.filter((p) => p.leftAt !== undefined).map((p) => p.id));
    const podium = crowdPodium(this.state, this.gameWinner(), this.settings, left);
    const players: Record<string, { outAtMove: number | null; perMove: number | null }> = {};
    for (const p of this.state.players) {
      const ml = matchLoss(p, this.settings);
      players[p.id] = { outAtMove: !p.isBot && p.leftAt !== undefined ? p.leftAt : this.cutAt(p.id), perMove: Number.isFinite(ml) ? Math.round(ml * 100) / 100 : null };
    }
    return { podium, players };
  }

  isFinal(): boolean {
    return isFinal(this.state, this.settings);
  }

  /** The match is over: everyone placed. */
  isOver(): boolean {
    return this.state.players.every((p) => p.placement !== null);
  }

  alive(): PlayerState[] {
    return alivePlayers(this.state);
  }

  // ---- Leaving the match (settings.ts, LEAVING) ----

  /**
   * Someone leaves for good and `bot` takes their seat from now on, under a new id: the seat's score, bank, power-ups,
   * team, losses and turns in a final carry on as the bot's (the person's own result is taken before this). In the
   * middle of a round the seat simply has no pick of its own this time.
   */
  handOver(id: string, bot: { id: string; name: string; skill: number }): void {
    const rename = (x: string) => (x === id ? bot.id : x);
    const s = this.state;
    const f = s.final;
    // (The rework: once a move has been played, the seat a person left is never the best player: PlayerState.leftAt.)
    const leftAt = this.reworked && (s.stage > 0 || s.round > 0) ? { leftAt: this.clockMove() } : {};
    this.state = {
      ...s,
      players: s.players.map((p) =>
        p.id === id
          ? { ...p, id: bot.id, name: bot.name, isBot: true, skill: bot.skill, practice: false, lastGroupmates: p.lastGroupmates.map(rename), ...leftAt }
          : p.lastGroupmates.includes(id)
            ? { ...p, lastGroupmates: p.lastGroupmates.map(rename) }
            : p,
      ),
      ...(f ? { final: { ...f, order: f.order.map(rename), teams: [f.teams[0].map(rename), f.teams[1].map(rename)] as [string[], string[]] } } : {}),
    };
    this.groups = new Map([...this.groups].map(([b, ids]) => [b, ids.map(rename)]));
    // (A runner the lobby server restored has these only once a move has been dealt.)
    this.kingCallers?.delete(id);
    this.kingStrikers?.delete(id);
  }

  /**
   * Someone leaves for good and nobody takes their seat: they're out now, in the last place still open (where a cut
   * would put them; the later cuts place below it). Returns their placement (already out: the one they had).
   */
  retire(id: string): number {
    const p = this.state.players.find((x) => x.id === id);
    if (!p) return this.state.players.length;
    if (!p.alive) return p.placement ?? this.alive().length + 1;
    const place = this.alive().length;
    // (The rework: the move they left at, for the results' "out at move", and never the best player: PlayerState.leftAt.)
    const leftAt = this.reworked ? { leftAt: this.clockMove() } : {};
    this.state = { ...this.state, players: this.state.players.map((x) => (x.id === id ? { ...x, alive: false, outInStage: this.state.stage, placement: place, ...leftAt } : x)) };
    this.groups = new Map([...this.groups].map(([b, ids]) => [b, ids.filter((x) => x !== id)]));
    this.kingCallers?.delete(id);
    this.kingStrikers?.delete(id);
    return place;
  }

  /** Before move 1: someone who leaves and whose seat nobody takes is simply gone (no place, no result). */
  withdraw(id: string): void {
    this.state = { ...this.state, players: this.state.players.filter((p) => p.id !== id) };
    this.groups = new Map([...this.groups].map(([b, ids]) => [b, ids.filter((x) => x !== id)]));
  }

  /**
   * A Battle Tower party floor's piece items whose holders are gone from the room (`here`: the accounts still in it; the lobby's
   * LobbyCore asks as the battle begins and as anyone leaves): each not landed yet is dropped (MatchState.towerItems' `gone`), so it never
   * lands, is never used and stays its holder's (the review of #1283). Landed ones stay landed. Returns how many were dropped now.
   */
  dropTowerItems(here: ReadonlySet<string>): number {
    if (!this.settings.towerItems?.length) return 0;
    const { items, dropped } = dropItems(this.battle, here);
    if (dropped) this.state = { ...this.state, towerItems: items };
    return dropped;
  }
}
