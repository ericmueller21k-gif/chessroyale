import type { Key } from "./i18n/index.ts";
import { TWO_BOARDS, matchChallengeList, type ChallengeId, type ChallengeResult, type MatchChallengesOption } from "@chessroyale/core";
import type { GameView, Phase } from "./game.ts";
import type { ChallengeTracker } from "./match-challenges.ts";
import type { Results, SoloMatch } from "./solo.ts";
import type { KeptGame } from "./tower.ts";
import type { KeptFight } from "./solo-kept.ts";
import { loadKeptPair, saveKeptPair, type KeptBoard, type PairServer } from "./two-boards-kept.ts";

/**
 * The two-board match (Eric, Dec 17; docs/areas/two-boards.md): you play several opponents at once, each on its own board (two for now).
 * The Holiday Dungeon's rounds 3 and 6, and later other dungeons'. A kit anything starts with one call (startTwoBoardMatch), not part
 * of the dungeon.
 *
 * Each board is a solo boss battle of its own (SoloMatch, Boss alone's), with its own boss, Maia rating and clock for the boss. This
 * coordinator adds what the boards share:
 * - **your one clock** (TWO_BOARDS.clock): it runs whenever at least one board waits for your move, at normal speed even when both wait,
 *   and each move you're given adds the increment once. Each board's own move clock is set past any bank (boardSettings), so this one
 *   decides; out of time loses the match.
 * - **the God King's charges**, one pool for the match: a charge spent on one board is gone from every board.
 * - **the God King's board pick**: his command is picked from his menu as usual, then the boards he can act on glow and you tap one
 *   (pickBoard); a tap anywhere else cancels it, the charge kept (cancelPick).
 * - **the joint result**: win every board to win. The match ends the moment one board is lost or drawn (a draw is a loss:
 *   TWO_BOARDS.drawLoses) or your clock runs out. A board you've won stays on screen, marked won, while you finish the other.
 * - **the match's challenges** (matchChallenges, as startSolo's; docs/areas/match-challenges.md): one tracker for the match, each board
 *   reading its moves into it, the three counted over both boards; their result told once at the match's end (onChallenges).
 * - **one Maia worker** for every board, answering them in turn (its requests queue: HumanUciEngine), never two at once (a phone's
 *   memory): the app passes it to each board (SoloMatch.maiaFrom) and closes it at the end.
 * A reload restarts the match (nothing is kept on the device); Try again (again) restarts every board.
 */

/** One opponent: a boss from the roster, the Maia rating it plays at, and whether its powers are on (off by default). */
export interface TwoBoardOpponent {
  bossId: string;
  maia: number;
  /**
   * The boss's powers (default off). Off, its ultimate never comes (the runner's `bossNoUltTest`); a boss without rules of its own (a
   * dungeon's minion) has no powers at all. docs/decisions/2026-12-17-two-boards.md, call 4.
   */
  powers?: boolean;
  /** The name its board shows (a dungeon's minion: its own, as "Cocoa"); none, the boss's roster name. */
  name?: string;
}

/** How a board ended, from your side. */
export type BoardOutcome = "won" | "lost" | "draw";

/** How the match ended: every board won; a board lost or drawn (`board` says which); your clock ran out; or you left it. */
export interface TwoBoardResult {
  won: boolean;
  end: "won" | "lost" | "draw" | "time" | "left";
  /** The board that ended it (a loss or a draw), else null. */
  board: number | null;
  /** Each board's outcome when the match ended (null: still being played). */
  boards: (BoardOutcome | null)[];
}

/** What a caller passes to start a match (startTwoBoardMatch). */
export interface TwoBoardOptions {
  /** The opponents, one board each, top to bottom. Two: the only count the layout holds (TWO_BOARDS.boards). */
  opponents: readonly TwoBoardOpponent[];
  /** Your clock (default TWO_BOARDS.clock). */
  clock?: { bankSeconds: number; incrementSeconds: number };
  /** The match is over (once a match: Try again starts a new one, which calls it again at its own end). */
  onResult?: (r: TwoBoardResult) => void;
  /** Leaving the result (its Back button), for the caller to take the player where it wants (default: home). */
  onLeave?: () => void;
  /**
   * Try again on the result (default on). Off, the result's one button is Back, as a dungeon fight's result has no Play again (Eric,
   * Dec 19): the next try is the dungeon's.
   */
  again?: boolean;
  /** The result's Back button's words (default "Back"; the dungeon's "Back to the dungeon"). */
  backText?: Key;
  /**
   * Match challenges, as startSolo's (docs/areas/match-challenges.md): three by a seed or by ids (the first required), counted over both
   * boards. The seed's pick is made once, so Try again keeps the same three.
   */
  matchChallenges?: MatchChallengesOption;
  /** Told the challenges' result once at the match's end, before onResult (each round's: Try again's too). */
  onChallenges?: (r: ChallengeResult) => void;
  /**
   * Keeps the match on this device as it's played, under this name (the maze's: the run and the minion): the same fight started again
   * picks it up where it stood (two-boards-kept.ts). Unset: a reload starts it again.
   */
  keep?: string;
  /** The dungeon minion's fight this is (its game on the server is kept as that fight's: a Forfeit costs its life). */
  fight?: KeptFight;
}

/** What the app gives the match for its challenges: their tracker (with the game's code, so not loaded with the page) and their sound. */
export interface TwoBoardChallengeKit {
  tracker: (ids: readonly ChallengeId[]) => ChallengeTracker;
  questDone?: () => void;
}

/**
 * One board's game as the coordinator drives it: a solo boss battle (SoloMatch, through boardGame in App.tsx), or a stand-in in the
 * unit tests.
 */
export interface BoardGame {
  /** The game itself, for the screen (its boss, its moves); none in the unit tests. */
  readonly view?: GameView;
  readonly phase: Phase;
  /** Its result from the moment it's decided (SoloMatch.decided); its `bossResult` says who won. */
  readonly decided: { bossResult?: "crowd" | "boss" | "draw" } | null;
  readonly kingCalled: boolean;
  subscribe(fn: () => void): () => void;
  start(): void;
  callKing(strike?: boolean): void;
  /** His command (`strike`: his Strike) would be taken here now (SoloMatch.kingCan: the same tests the board and its runner make). */
  kingCan(strike: boolean, now: number): boolean;
  dispose(): void;
  /** The God King's charges on this board (null before its boss is there). */
  kingCharges(): number | null;
  /** Sets them (the match's pool). */
  setKingCharges(n: number): void;
  /** Its next move of yours wins it (SoloMatch.winForm, the admins' 🏆). */
  winForm?(): void;
  /** Reads its moves into the match's challenges (`t`, every board's) in slot `i` (SoloMatch.shareChallenges). */
  shareChallenges?(t: ChallengeTracker, i: number): void;
  /** Told its game as it stands, before each of its updates shows (SoloMatch.kept). */
  keepTo?(fn: (g: KeptBoard) => void): void;
  /** Starts it from a kept game; rejects when that can't be played on. */
  resume?(g: KeptGame): Promise<void>;
}

/** Your clock as the dock draws it (BossDock's DockClockRun): running from `startsAt` to `deadline`; undefined while it stands still. */
export interface BankRun {
  startsAt: number;
  deadline: number;
}

/** The God King's command picked from his menu, waiting for a board (`at`: when). */
export interface KingPick {
  strike: boolean;
  at: number;
}

/** How long before now a run that resumes without an increment says it started, so the dock's "+10" (BossDock DOCK_PLUS_MS) never shows for it. */
const NO_PLUS_MS = 60_000;

export class TwoBoardMatch {
  /** The app's screens tell a two-board match apart by this (App.tsx). */
  readonly twoBoards = true;
  boards: BoardGame[] = [];
  /** Each board's outcome so far (null: being played). */
  outcomes: (BoardOutcome | null)[] = [];
  result: TwoBoardResult | null = null;
  /** The result page is due: the match has ended and the board that ended it has shown its last moment, as a fight of one board does. */
  over = false;
  /** The board whose end ended the match (the last one won; the first after a loss on time or a leave): the result page's. */
  last = 0;
  /** The God King's command waiting for a board, while you pick one. */
  pick: KingPick | null = null;
  /** How many times the match has started (Try again adds one): the screen's boards start afresh with each. */
  round = 0;
  /** The admins' 🏆 is pressed: your next move on either board wins both (winAll). */
  winArmed = false;
  /** This round's challenges and their progress over both boards (null: a match without them). */
  challenges: ChallengeTracker | null = null;
  /** The match's three (the start's option, a seed's pick made once). */
  private readonly challengeIds: readonly ChallengeId[] | null;
  /** His charges, the match's pool (null until a board's boss is there). */
  private charges: number | null = null;
  /** The board decided last. */
  private newest = 0;
  /** Your bank while it stands still (ms). */
  private bank = 0;
  /** Your bank while it runs: from `startsAt` to `deadline`. */
  private run: BankRun | null = null;
  /** The turn each board last added the increment for (its position's ply), so each move adds it once. */
  private turns: (string | null)[] = [];
  private listeners = new Set<() => void>();
  private unsubs: (() => void)[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly clock: { bankSeconds: number; incrementSeconds: number };
  /** Each board's game as last kept (`options.keep`). */
  private kept: (KeptBoard | null)[] = [];
  /** The page is hidden: your clock stands still, as in a fight of one board (solo.ts goneAway). */
  private away = false;
  private unwatch: (() => void) | null = null;
  /** This round's one game on the server, as xp.ts knows it (a boss battle's, one for both boards: two-boards-xp.ts). */
  soloGame: object = {};
  /** Told as each round begins, with the server's game it goes on with (null: a new one). The app sets it (two-boards-xp.ts notePair). */
  onRound: ((kept: PairServer | null) => void) | null = null;
  /** The round's game on the server once it's known, kept with the match (keepServer). */
  private server: (() => PairServer) | null = null;

  constructor(
    readonly options: TwoBoardOptions,
    /** Makes board `i`'s game against its opponent (a solo boss battle in the app). */
    private readonly make: (opponent: TwoBoardOpponent, i: number, kept?: KeptBoard) => BoardGame,
    /** Called once the match is over or left, after the boards are stopped: the app closes the shared Maia here. */
    private readonly onStop: () => void = () => {},
    /** The challenges' tracker and sound (only with `options.matchChallenges`). */
    private readonly kit: TwoBoardChallengeKit | null = null,
  ) {
    if (options.opponents.length !== TWO_BOARDS.boards) throw new Error(`A two-board match takes ${TWO_BOARDS.boards} opponents`);
    this.clock = options.clock ?? TWO_BOARDS.clock;
    this.challengeIds = options.matchChallenges && kit ? matchChallengeList(options.matchChallenges).map((c) => c.id) : null;
  }

  /** Starts every board at once, your clock full, the God King's charges the first board's; or from where this fight was kept. */
  start(): void {
    const kept = this.options.keep ? loadKeptPair(this.options.keep) : null;
    const from = kept?.boards.length === this.options.opponents.length ? kept : null;
    this.round++;
    this.result = null;
    this.over = false;
    this.last = 0;
    this.pick = null;
    this.winArmed = false;
    this.bank = from?.bank ?? this.clock.bankSeconds * 1000;
    this.run = null;
    this.watchAway();
    this.boards = this.options.opponents.map((o, i) => this.make(o, i, from?.boards[i]));
    this.kept = this.boards.map((_, i) => from?.boards[i] ?? null);
    if (this.options.keep) this.boards.forEach((b, i) => b.keepTo?.((g) => this.keep(i, g)));
    // (A fresh tracker each round, so Try again shows the three again from nothing.)
    const t = (this.challenges = this.challengeIds && this.kit ? this.kit.tracker(this.challengeIds) : null);
    if (t) this.boards.forEach((b, i) => b.shareChallenges?.(t, i));
    this.outcomes = this.boards.map((_, i) => from?.outcomes[i] ?? null);
    this.turns = this.boards.map((_, i) => from?.turns[i] ?? null);
    this.unsubs = this.boards.map((b) => b.subscribe(() => this.update()));
    this.charges = from?.charges ?? null;
    this.server = null;
    this.soloGame = { settings: { raid: true } };
    this.onRound?.(from?.server ?? null);
    const round = this.round;
    this.boards.forEach((b, i) => {
      if (!from || !b.resume) return b.start();
      // (A kept game this version can't play on: dropped, and the match starts again.)
      void b.resume(from.boards[i]!.game).catch(() => {
        if (this.round !== round || this.result) return;
        saveKeptPair(null);
        this.again();
      });
    });
    this.update();
  }

  /** Board `i`'s game as it stands: the match is kept with it once every board has one. */
  private keep(i: number, g: KeptBoard): void {
    if (this.result) return;
    // (A copy as it stands now: the board goes on adding to its own list of moves, and a save the other board asks for would write a move
    // both as played and as still being scored, so every reload played it once more.)
    this.kept[i] = JSON.parse(JSON.stringify(g)) as KeptBoard;
    this.save();
  }

  /** The round's game on the server is known: kept with the match from now. */
  keepServer(server: () => PairServer): void {
    this.server = server;
    if (!this.result) this.save();
  }

  private save(): void {
    const boards = this.kept;
    if (this.options.keep && boards.length && boards.every((b): b is KeptBoard => !!b)) saveKeptPair({ v: 1, key: this.options.keep, bank: this.bankLeft(), charges: this.charges, outcomes: this.outcomes, turns: this.turns, boards, ...(this.server ? { server: this.server() } : {}) });
  }

  /** While the page is hidden your clock stands still. */
  private watchAway(): void {
    if (this.unwatch || typeof document === "undefined") return;
    const changed = () => {
      const hidden = document.visibilityState === "hidden";
      if (hidden === this.away || this.result) return;
      this.away = hidden;
      this.update();
    };
    document.addEventListener("visibilitychange", changed);
    this.unwatch = () => document.removeEventListener("visibilitychange", changed);
  }

  /** Board `i`'s opponent's name: its own (`TwoBoardOpponent.name`), else its boss's. */
  nameOf(i: number): string {
    return this.options.opponents[i]?.name ?? this.boards[i]?.view?.boss?.name ?? "The boss";
  }

  /** Try again: every board from the start, your clock full again. */
  again(): void {
    this.stopBoards();
    this.start();
  }

  /** The first move has come on a board: leaving is resigning from here (SoloMatch.exitHome). */
  get begun(): boolean {
    return this.boards.some((b) => !b.view?.exitHome);
  }

  /**
   * You left (the gear, or a computer's side menu): a loss, every board stopped. Nothing once it's over. Before the first move there's nothing
   * to record, as in a fight of one board: no result, and nothing kept (the app closes the screen).
   */
  leave(): void {
    if (this.result) return;
    if (!this.begun) {
      this.kept = [];
      if (this.options.keep) saveKeptPair(null);
      return this.dispose();
    }
    this.finish({ won: false, end: "left", board: null, boards: [...this.outcomes] });
  }

  /** Done with it (the screen closed): every board stopped, no result sent. (Left during its last moment: over now, so its result goes.) */
  dispose(): void {
    if (this.result && !this.over) {
      this.over = true;
      this.emit();
    }
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.stopBoards();
    this.listeners.clear();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  // ---------------- Your clock ----------------

  /** Your clock's time left at `now` (ms). */
  bankLeft(now = Date.now()): number {
    return this.run ? Math.max(0, this.run.deadline - now) : this.bank;
  }

  /** Your clock as the dock draws it: its run while it runs; undefined while it stands still (the dock holds what it showed). */
  clockRun(): BankRun | undefined {
    return this.run ?? undefined;
  }

  /** Your clock's time at the start (seconds). */
  get bankSeconds(): number {
    return this.clock.bankSeconds;
  }

  /** The increment your clock adds as each move of yours begins (seconds). */
  get incrementSeconds(): number {
    return this.clock.incrementSeconds;
  }

  /**
   * Board `i` waits for your move at `now`: your turn there, its clock started, not while the God King strikes there (nothing he does
   * costs you time) nor during Dash's stall beat there (his skit holds a board's move clock), and the match not over.
   */
  waiting(i: number, now = Date.now()): boolean {
    const p = this.boards[i]?.phase;
    if (!p || p.kind !== "play" || this.result || this.outcomes[i]) return false;
    if (now < p.startsAt) return false;
    return ![p.strike, p.stall].some((w) => w?.at !== undefined && w.until !== undefined && now >= w.at && now < w.until);
  }

  // ---------------- The God King ----------------

  /** His charges left, the match's one pool. */
  get kingCharges(): number {
    return this.charges ?? 0;
  }

  /**
   * His command (`strike`: his Strike) would be taken on board `i` now: your move there, a charge left, and the board's own tests
   * (BoardGame.kingCan: none called there already; a strike: its boss not struck already), so a board glows only where it holds.
   */
  canTakeKing(i: number, strike = false, now = Date.now()): boolean {
    const b = this.boards[i];
    return !!b && (this.charges ?? 0) > 0 && !b.kingCalled && this.waiting(i, now) && b.kingCan(strike, now);
  }

  /** A board his command (`strike`: his Strike) can go to now (his menu opens while his move can; its Strike row is live while a strike can). */
  kingReady(strike = false, now = Date.now()): boolean {
    return this.boards.some((_, i) => this.canTakeKing(i, strike, now));
  }

  /** His command picked from his menu: the boards he can act on glow until you tap one (pickBoard) or anywhere else (cancelPick). */
  callKing(strike = false): void {
    if (!this.kingReady(strike)) return;
    this.pick = { strike, at: Date.now() };
    this.emit();
  }

  /** Board `i` tapped while you pick one: his command goes there (a board he can't act on now: nothing, the pick stays). */
  pickBoard(i: number): void {
    const p = this.pick;
    if (!p || !this.canTakeKing(i, p.strike)) return;
    this.pick = null;
    this.boards[i]!.callKing(p.strike);
    this.update();
  }

  /** A tap anywhere but a glowing board: the pick is dropped, the charge kept. */
  cancelPick(): void {
    if (!this.pick) return;
    this.pick = null;
    this.emit();
  }

  /**
   * Testing, admins: the 🏆 ("Win this match", as in a fight of one board): your next move, on either board, wins every board, and the
   * match ends as a win does (the maze has it beaten).
   */
  winAll(): void {
    if (this.result) return;
    this.winArmed = true;
    this.boards.forEach((b, i) => !this.outcomes[i] && b.winForm?.());
    this.emit();
  }

  // ---------------- Each board's news ----------------

  /** Any board changed (and the clock's own timer): the pool, the outcomes, the clock and the pick brought up to date. */
  private update(): void {
    if (this.result) {
      // (Its last moment shown: every board stopped, and the result page.)
      if (!this.over && this.boards[this.last]?.phase.kind === "results") this.stopBoards(), (this.over = true);
      return this.emit();
    }
    const now = Date.now();
    // (Your clock ran out before this news came (a late timer, a woken phone): a loss on time, whatever came after it.)
    if (this.run && now >= this.run.deadline) return this.finish({ won: false, end: "time", board: null, boards: [...this.outcomes] });
    // (His charges: a charge spent on one board is spent on every board.)
    const known = this.boards.map((b) => b.kingCharges()).filter((n): n is number => n !== null);
    if (known.length) {
      const least = Math.min(this.charges ?? Infinity, ...known);
      this.charges = least;
      for (const b of this.boards) {
        const n = b.kingCharges();
        if (n !== null && n !== least) b.setKingCharges(least);
      }
    }
    // (Each board's result, as it's decided.)
    this.boards.forEach((b, i) => {
      const d = b.decided;
      if (!d || this.outcomes[i]) return;
      this.newest = i;
      this.outcomes[i] = d.bossResult === "crowd" ? "won" : d.bossResult === "draw" ? "draw" : "lost";
      // (The admins' 🏆: one board won is the match.)
      if (this.winArmed && this.outcomes[i] === "won") this.outcomes.fill("won");
    });
    const ended = this.outcomes.findIndex((o) => o === "lost" || (o === "draw" && TWO_BOARDS.drawLoses));
    if (ended >= 0) return this.finish({ won: false, end: this.outcomes[ended] as "lost" | "draw", board: ended, boards: [...this.outcomes] });
    if (this.outcomes.every((o) => o !== null)) return this.finish({ won: true, end: "won", board: null, boards: [...this.outcomes] });
    this.tick(now);
    // (The pick ends by itself once no board can take him: its move went in, its clock ran out.)
    if (this.pick && !this.kingReady(this.pick.strike, now)) this.pick = null;
    this.emit();
  }

  /**
   * Your clock brought up to `now`: the increment for each move of yours that began since (once a move; not a board's first move, so
   * the match starts at the bank it shows), then it runs while any board waits for you and stands still otherwise. Its timer is set for
   * when it runs out or when a God King's strike or Dash's stall beat ends (a board waiting again).
   */
  private tick(now: number): void {
    const inc = this.clock.incrementSeconds * 1000;
    let left = this.bankLeft(now);
    let added = false;
    this.boards.forEach((b, i) => {
      const p = b.phase;
      if (p.kind !== "play") return;
      const turn = `${p.board.id}:${p.board.ply}`;
      if (this.turns[i] === turn) return;
      const first = this.turns[i] === null;
      this.turns[i] = turn;
      if (first) return;
      left += inc;
      added = inc > 0;
    });
    const runs = !this.away && this.boards.some((_, i) => this.waiting(i, now));
    if (!runs) {
      this.bank = left;
      this.run = null;
    } else if (!this.run || added) this.run = { startsAt: added ? now : now - NO_PLUS_MS, deadline: now + left };
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const next = Math.min(this.run ? this.run.deadline : Infinity, ...this.boards.map((b) => this.holdEnd(b, now)), ...this.boards.map((b) => this.clockStart(b, now)));
    if (Number.isFinite(next)) this.timer = setTimeout(() => this.timeUp(), Math.max(0, next - now));
  }

  /** When a God King's strike or Dash's stall beat on board `b` ends (Infinity: none running). */
  private holdEnd(b: BoardGame, now: number): number {
    const p = b.phase;
    if (p.kind !== "play") return Infinity;
    return Math.min(...[p.strike?.until, p.stall?.until].map((u) => (u !== undefined && u > now ? u : Infinity)));
  }

  /** When board `b`'s turn's clock starts, if later (Infinity: none to come). */
  private clockStart(b: BoardGame, now: number): number {
    const p = b.phase;
    return p.kind === "play" && p.startsAt > now ? p.startsAt : Infinity;
  }

  /** The clock's timer: out of time ends the match; else (a strike over, a turn's clock started) it's brought up to date. */
  private timeUp(): void {
    this.timer = null;
    if (this.result) return;
    if (this.run && this.bankLeft() <= 0) return this.finish({ won: false, end: "time", board: null, boards: [...this.outcomes] });
    this.update();
  }

  private finish(r: TwoBoardResult): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    // (The clock stops where it stood.)
    this.bank = this.bankLeft();
    this.run = null;
    this.pick = null;
    this.result = r;
    if (this.options.keep) saveKeptPair(null);
    // (The challenges' verdict: a win-only one comes now. Every board's moves are read already: each board reads its own before it tells
    // the match its news.)
    const t = this.challenges;
    const done = t?.doneAt.size ?? 0;
    const cr = t && !t.result ? t.finish(r.won) : null;
    if (t && t.doneAt.size > done) this.kit?.questDone?.();
    // (The board that ended it plays its last moment out (the mate on it, its boss's line); the others stop now. A loss on time or a
    // leave goes to the result at once, as in a fight of one board.)
    const last = r.end === "time" || r.end === "left" ? -1 : (r.board ?? this.newest);
    this.last = Math.max(0, last);
    this.over = last < 0 || this.boards[last]!.phase.kind === "results";
    if (this.over) this.stopBoards();
    else this.boards.forEach((b, i) => i !== last && b.dispose());
    this.emit();
    if (cr) this.options.onChallenges?.(cr);
    this.options.onResult?.(r);
  }

  /** Every board stopped (its timers, its engine answers); the shared Maia closed (onStop). */
  private stopBoards(): void {
    this.unwatch?.();
    this.unwatch = null;
    this.away = false;
    for (const u of this.unsubs) u();
    this.unsubs = [];
    for (const b of this.boards) b.dispose();
    this.onStop();
  }

  private emit(): void {
    this.listeners.forEach((l) => l());
  }
}

/** A solo boss battle as one board of the match (App.tsx makes each; its God King's charges read and set on its runner). */
export function soloBoard(m: SoloMatch): BoardGame {
  return {
    view: m,
    get phase() {
      return m.phase;
    },
    get decided() {
      return m.decided;
    },
    get kingCalled() {
      return m.kingCalled;
    },
    subscribe: (fn) => m.subscribe(fn),
    start: () => m.start(),
    callKing: (strike) => m.callKing(strike),
    kingCan: (strike, now) => m.kingCan(strike, now),
    winForm: () => m.winForm(),
    dispose: () => m.dispose(),
    kingCharges: () => {
      const b = m.runner?.state.boss;
      return b ? (b.kingCharges ?? 0) : null;
    },
    setKingCharges: (n) => {
      const b = m.runner?.state.boss;
      if (b) m.runner.state = { ...m.runner.state, boss: { ...b, kingCharges: n } };
    },
    shareChallenges: (t, i) => m.shareChallenges(t, i),
    // (Once it's decided too, as it ended: until Dec 23 a won board stayed kept as your last move still being scored, so every reload scored
    // that move again, its count and the match's record one move short meanwhile.)
    keepTo: (fn) => void (m.kept = { keep: (game) => fn({ settings: m.settings, game }), end: () => fn({ settings: m.settings, game: { snapshot: m.runner.snapshot(), moves: m.moves, intro: true } }) }),
    resume: (g) => m.resume(g),
  };
}

/** The match's result as a boss battle's result phase: won, lost, drawn, on time or resigned, whichever board or clock ended it. */
export function pairPhase(r: TwoBoardResult): Results {
  return { kind: "results", placement: 1, winner: "", youWon: r.won, bossResult: r.won ? "crowd" : r.end === "draw" ? "draw" : "boss", ...(r.end === "left" ? { left: { how: "resigned" } } : {}), ...(r.end === "time" ? { timeout: true } : {}) } as Results;
}

/** Whether a match is a two-board match (App.tsx tells them apart without loading this module's users). */
export const isTwoBoards = (m: unknown): m is TwoBoardMatch => !!(m as { twoBoards?: boolean } | null)?.twoBoards;

// ---------------- The start call ----------------

let starter: ((o: TwoBoardOptions) => void) | null = null;

/** The app's way in (App.tsx registers it once, as the tower's floors: tower.ts onEnterFloor). */
export function onTwoBoards(fn: (o: TwoBoardOptions) => void): () => void {
  starter = fn;
  return () => {
    if (starter === fn) starter = null;
  };
}

/**
 * Starts a two-board match: the one call a dungeon (or anything else) makes. The app takes the screen to it at once and calls
 * `onResult` when it's over; `onLeave` when the player leaves its result (default: home).
 *
 *   startTwoBoardMatch({ opponents: [{ bossId: "gingerbread", maia: 900 }, { bossId: "grex", maia: 900 }], onResult: (r) => … })
 */
export function startTwoBoardMatch(options: TwoBoardOptions): void {
  starter?.(options);
}

/**
 * The test address's opponents (/?twoboards=1): two bosses from the roster at TWO_BOARDS.testMaia, powers off. Switches: `tb1` and
 * `tb2` pick each board's boss (an id), `tbmaia` their rating, `tbpowers=1` turns their powers on (and App.tsx's `tbclock`, `tbinc`: your
 * clock's bank and increment, in seconds).
 */
export function testOpponents(params: URLSearchParams): TwoBoardOpponent[] {
  const maia = Number(params.get("tbmaia")) || TWO_BOARDS.testMaia;
  const powers = params.get("tbpowers") === "1";
  return [params.get("tb1") || "gingerbread", params.get("tb2") || "grex"].map((bossId) => ({ bossId, maia, powers }));
}
