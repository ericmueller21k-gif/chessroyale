import { EXTRA_CHECKS as E } from "@chessroyale/core";
import { START_FEN, applyMove, type MoveScore } from "@chessroyale/chess";
import { other, type Color } from "@chessroyale/chess/duel";
import type { DuelCheckView } from "./checks.ts";
import { fenOf, goesOn, plain, type OpeningSpot } from "./checks-openings.ts";
import type { BotDuel } from "./duel.ts";

/**
 * A 1 v 1's extra check, run for real in a bot game on this device (the admins' bench; Eric, Jan 1, 2027): when it comes, its steps, what the
 * board shows (checks.ts draws it), and what you played and how long each took. It records, and judges nothing. The scenes run it too, over a
 * game that answers by itself. The screen never says which move number it is: that would tell somebody where to look it up.
 */
export interface CheckSettings {
  kind: "jump" | "back" | "open";
  back: number;
  spots: number;
  spotSeconds: number;
  openings: number;
  openMoves: number;
  /** An opening's moves are all asked; else only your side's, the other's played for you. */
  both: boolean;
  openFirstSeconds: number;
  openSeconds: number;
  /** The opening's name is shown with the position, else once you've answered. */
  named: boolean;
  fast: number;
  fastSeconds: number;
  /** It comes by itself from a random one of these moves of yours (null: only when asked for), so many times in the game. */
  from: readonly [number, number] | null;
  times: number;
  startMs: readonly [number, number];
}
export const CHECK_TRY: CheckSettings = { kind: "jump", back: E.back, spots: E.spots, spotSeconds: E.spotSeconds, openings: E.openings, openMoves: E.openMoves, both: true, openFirstSeconds: E.openFirstSeconds, openSeconds: E.openSeconds, named: true, fast: E.fast, fastSeconds: E.fastSeconds, from: E.tryMoves, times: 1, startMs: E.startMs };

/** How many plies a question needs: both sides' moves, or yours and the other side's between them. */
export const openPlies = (set: Pick<CheckSettings, "openMoves" | "both">, moves = set.openMoves) => (set.both ? moves : 2 * moves - 1);

/** What a check needs of a game: the bot game's (duel.ts). */
export type CheckGame = Pick<BotDuel, "snapshot" | "subscribe" | "move" | "hold" | "release">;
export type CheckEvent = (kind: string, data: Record<string, number | string | boolean>) => void;
/** The openings to ask in this game (checks-openings.ts `pickSpots`), none of them one of `used`. */
export type CheckOpenings = (used: ReadonlySet<string>) => readonly OpeningSpot[];
/** The engine's best moves in a position, best first. */
export type CheckLook = (fen: string) => Promise<MoveScore[]>;

const ownLook: CheckLook = async (fen) => (await (await import("./engine.ts")).ownEngine()).topMovesAt(fen, E.looks, E.nodes);
const WORD = ["no", "one", "two", "three", "four", "five"];
const rnd = ([lo, hi]: readonly [number, number]) => lo + Math.random() * (hi - lo);

export class DuelChecks {
  private step: DuelCheckView["step"] | null = null;
  /** When the step, or its next move, began. */
  private since = 0;
  /** The position shown, by how many of the game's moves lead there. */
  private ply = 0;
  private result: ("done" | "missed")[] = [];
  /** Playing back, or an opening: a different move just made, the right one is played for you in a moment. */
  private wrong = false;
  /** An opening: the move just made is known too, but nothing after it is, so the usual one is played; and the time ran out. */
  private aside = false;
  private late = false;
  /** The openings asked, which one is on, and the moves and the position on its board. */
  private lines: readonly OpeningSpot[] = [];
  private lineNo = 0;
  private line: string[] = [];
  private lineFen = START_FEN;
  private readonly asked = new Set<string>();
  /** The jump's spots (the ply of your move in each), and how far the one on now is: the position, their move, yours played. */
  private at: number[] = [];
  private spotAt: "still" | "asked" | "played" = "still";
  private answered: { fen: string; move: string } | null = null;
  private fastDone = 0;
  /** One beat at a time, and the time limit beside it. */
  private beat: ReturnType<typeof setTimeout> | undefined;
  private limit: ReturnType<typeof setTimeout> | undefined;
  /** Asked for (or its random move has come): it begins on your turn. `armed`: the turn whose start is counted in. */
  private due = false;
  private armed = -1;
  /** Your turns that ended before it could begin: each makes the next wait a third, so somebody who always moves at once gets one too. */
  private missed = 0;
  private from = Infinity;
  private done = 0;
  /** Spots already asked in this game. */
  private readonly used = new Set<number>();
  /** The game so far: each position, and the best moves in yours. */
  private readonly fens = [START_FEN];
  private readonly seen = new Map<number, MoveScore[]>();
  private readonly you: Color;
  private readonly leave: () => void;
  private listeners = new Set<() => void>();

  /** `spots`: these, instead of the game's own (a scene's). */
  constructor(
    private readonly game: CheckGame,
    private readonly set: CheckSettings = CHECK_TRY,
    private readonly event: CheckEvent = () => undefined,
    private readonly look: CheckLook = ownLook,
    private readonly spots: readonly number[] | null = null,
    private readonly openings: CheckOpenings = () => [],
  ) {
    this.you = game.snapshot().you!;
    if (set.from) this.from = Math.round(rnd(set.from));
    this.leave = game.subscribe(() => this.changed());
    this.changed();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  dispose() {
    clearTimeout(this.beat);
    clearTimeout(this.limit);
    this.step = null;
    this.armed = -1;
    this.leave();
  }

  private tell() {
    for (const fn of this.listeners) fn();
  }

  private go(step: DuelCheckView["step"] | null) {
    this.step = step;
    this.since = Date.now();
    this.tell();
  }

  private next(ms: number, f: () => void) {
    clearTimeout(this.beat);
    this.beat = setTimeout(f, ms);
  }

  private within(seconds: number, f: () => void) {
    clearTimeout(this.limit);
    this.limit = setTimeout(f, seconds * 1000 + E.slackMs);
  }

  // ---------------- When it comes ----------------

  /** The moves of yours the board could jump to: not an opening move, not a recapture, several good moves to choose from. */
  private choices(): number[] {
    const { moves } = this.game.snapshot();
    const good = (p: number) => this.good(p).length;
    const all = [...this.seen.keys()].filter((p) => !this.used.has(p) && p <= moves.length - 2 * E.spotAgo - 1 && p > 0 && moves[p]!.slice(2, 4) !== moves[p - 1]!.slice(2, 4) && good(p) >= 2);
    const best = all.filter((p) => good(p) >= E.choices);
    return best.length >= this.set.spots ? best : all;
  }

  private good(ply: number): string[] {
    const seen = this.seen.get(ply) ?? [];
    return seen.filter((m) => m.expected >= seen[0]!.expected - E.within).map((m) => m.move);
  }

  /** Whether a check could begin in this game now (on your next turn). */
  ready(): boolean {
    const s = this.game.snapshot();
    if (this.step || this.due || s.end || s.phase !== "play") return false;
    if (Math.min(s.clocks.w, s.clocks.b) < E.minClockMs) return false;
    return this.set.kind !== "jump" ? s.moves.length >= 2 * E.spotFrom : (this.spots ?? this.choices()).length >= this.set.spots;
  }

  /** Asks for a check: it begins a moment into your turn. False: not possible yet. */
  start(): boolean {
    if (!this.ready()) return false;
    this.due = true;
    this.armed = -1;
    this.changed();
    return true;
  }

  /** The game moved on. */
  private changed() {
    const s = this.game.snapshot();
    while (this.fens.length <= s.moves.length) this.fens.push(applyMove(this.fens.at(-1)!, s.moves[this.fens.length - 1]!));
    if (s.end) {
      clearTimeout(this.beat);
      clearTimeout(this.limit);
      if (this.step) this.go(null);
      return;
    }
    const ply = s.moves.length;
    if (s.phase !== "play" || (ply % 2 ? "b" : "w") !== this.you) return;
    if (this.step === "fast" && ply > this.ply) return this.fastTurn(ply);
    if (this.step && this.step !== "done") return;
    if (!this.spots && this.set.kind === "jump" && ply >= 2 * (E.spotFrom - 1) && !this.seen.has(ply)) {
      this.seen.set(ply, []);
      void this.look(s.fen).then((best) => void this.seen.set(ply, best), () => undefined);
    }
    if (ply / 2 + 1 >= this.from && this.ready()) [this.due, this.from] = [true, Infinity];
    if (!this.due || this.armed === ply) return;
    this.armed = ply;
    setTimeout(() => this.armed === ply && this.begin(ply), rnd(this.set.startMs) / 3 ** this.missed++);
  }

  private begin(ply: number) {
    const s = this.game.snapshot();
    // (Moved already, or a draw offer stands: on a later turn.)
    if (s.end || s.moves.length !== ply || s.drawOffer || !this.due) return;
    this.due = false;
    this.missed = 0;
    clearTimeout(this.beat);
    [this.result, this.fastDone, this.wrong, this.aside, this.late, this.answered] = [[], 0, false, false, false, null];
    this.lines = this.set.kind === "open" ? this.openings(this.asked) : [];
    for (const l of this.lines) this.asked.add(l.name);
    this.at = this.set.kind !== "jump" ? [] : this.spots ? [...this.spots] : this.choices().sort(() => Math.random() - 0.5).slice(0, this.set.spots);
    for (const p of this.at) this.used.add(p);
    this.ply = ply;
    this.game.hold();
    this.event("check", { check: this.set.kind, ply, spotSeconds: this.set.spotSeconds, back: this.set.back, openMoves: this.set.openMoves, both: this.set.both, openFirstSeconds: this.set.openFirstSeconds, openSeconds: this.set.openSeconds, named: this.set.named, fast: this.set.fast, fastSeconds: this.set.fastSeconds });
    this.go("notice");
    this.next(E.noticeMs, () => (this.set.kind === "jump" ? this.jump(0) : this.set.kind === "open" ? this.opening(0) : this.playBack()));
  }

  // ---------------- Jump around ----------------

  private jump(i: number) {
    if (i >= this.at.length) return this.allBack();
    this.spotAt = "still";
    this.answered = null;
    this.ply = this.at[i]! - 1;
    this.go("jump");
    this.next(E.stillMs, () => {
      this.spotAt = "asked";
      this.ply++;
      this.go("jump");
      this.within(this.set.spotSeconds, () => this.spotOver(i, null));
    });
  }

  private spotOver(i: number, move: string | null) {
    clearTimeout(this.limit);
    const ply = this.at[i]!;
    const { moves } = this.game.snapshot();
    const good = this.good(ply);
    this.event("spot", {
      n: i + 1, ply, was: moves[ply]!, played: move ?? "", out: !move, same: move === moves[ply], good: !!move && good.includes(move), best: !!move && move === this.seen.get(ply)?.[0]?.move,
      choices: good.length, ago: (moves.length - ply) / 2, ms: Date.now() - this.since,
    });
    if (move) this.answered = { fen: applyMove(this.fens[ply]!, move), move };
    this.spotAt = "played";
    this.result = [...this.result, move ? "done" : "missed"];
    this.tell();
    this.next(E.landMs, () => this.jump(i + 1));
  }

  // ---------------- Play it back ----------------

  private get backSeconds() {
    return this.set.back * E.backSecondsEach + E.backSecondsMore;
  }

  private moveAt = 0;

  private playBack() {
    this.ply = this.fens.length - 1 - this.set.back;
    this.moveAt = Date.now();
    this.go("back");
    this.within(this.backSeconds, () => this.outOfTime());
  }

  private replay(how: "done" | "missed") {
    this.result = [...this.result, how];
    this.wrong = false;
    this.ply++;
    this.moveAt = Date.now();
    this.tell();
    if (this.ply < this.fens.length - 1) return;
    clearTimeout(this.limit);
    this.next(500, () => this.allBack());
  }

  private backEvent(move: string | null) {
    const was = this.game.snapshot().moves[this.ply]!;
    this.event("back", { n: this.result.length + 1, ply: this.ply, was, played: move ?? "", out: !move, same: move === was, mine: (this.ply % 2 ? "b" : "w") === this.you, ms: Date.now() - this.moveAt });
  }

  /** The rest play themselves. */
  private outOfTime() {
    if (this.step !== "back" || this.ply >= this.fens.length - 1) return;
    if (!this.wrong) this.backEvent(null);
    this.replay("missed");
    if (this.ply < this.fens.length - 1) this.next(E.outMs, () => this.outOfTime());
  }

  // ---------------- Openings ----------------

  private opening(i: number) {
    const spot = this.lines[i];
    if (!spot) return this.allBack();
    this.lineNo = i;
    this.line = spot.moves.slice(0, -1);
    this.lineFen = fenOf(this.line);
    this.spotAt = "still";
    this.go("open");
    this.next(E.stillMs, () => this.openingAsk(spot.moves.at(-1)!));
  }

  /** The next move is asked, after one that's played for you (`first`). */
  private openingAsk(first: string | null) {
    if (first) {
      this.line.push(first);
      this.lineFen = applyMove(this.lineFen, first);
    }
    this.spotAt = "asked";
    this.go("open");
    this.within(this.openSecs, () => this.openingMove(null));
  }

  private get openSecs() {
    return this.openLeft === this.set.openMoves ? this.set.openFirstSeconds : this.set.openSeconds;
  }

  /** How many moves are still to ask in this opening. */
  private get openLeft() {
    return this.set.openMoves * (this.lineNo + 1) - this.result.length;
  }

  private openingMove(move: string | null) {
    clearTimeout(this.limit);
    this.spotAt = "played";
    const spot = this.lines[this.lineNo]!;
    const moves = spot.next(this.lineFen);
    const usual = moves[0]!;
    const known = !!move && moves.includes(move);
    this.event("open", {
      n: this.lineNo + 1, step: this.set.openMoves - this.openLeft + 1, name: spot.name, own: spot.own, made: !!spot.made, seen: spot.seen, ply: this.line.length, mine: (this.line.length - spot.moves.length) % 2 === 0, was: usual, played: move ?? "", out: !move, same: move === usual, known,
      choices: moves.length, plain: plain(this.line, this.lineFen, usual), ms: Date.now() - this.since,
    });
    // (Known, and the rest of the question can go on from it.)
    if (move && known && goesOn(spot, applyMove(this.lineFen, move), openPlies(this.set) - openPlies(this.set, this.set.openMoves - this.openLeft + 1))) return this.openingOn(move, "done");
    [this.wrong, this.aside, this.late] = [!known, known, !move];
    this.tell();
    this.next(E.wrongMs, () => this.openingOn(usual, known ? "done" : "missed"));
  }

  /** The move is on the opening's board: on to the next one. */
  private openingOn(move: string, how: "done" | "missed") {
    this.result = [...this.result, how];
    this.wrong = this.aside = this.late = false;
    this.line.push(move);
    this.lineFen = applyMove(this.lineFen, move);
    const more = this.openLeft;
    if (more && this.set.both) return this.openingAsk(null);
    this.tell();
    this.next(more ? E.landMs : E.openLandMs, () => (more ? this.openingAsk(this.lines[this.lineNo]!.next(this.lineFen)[0]!) : this.opening(this.lineNo + 1)));
  }

  // ---------------- Back in the real game: the fast moves ----------------

  private allBack() {
    this.go("wait");
    this.next(E.otherMs, () => {
      this.ply = this.fens.length - 1;
      this.go("fastNotice");
      this.next(E.fastNoticeMs, () => {
        this.game.hold(E.botFastMs);
        this.fastTurn(this.fens.length - 1);
      });
    });
  }

  private fastTurn(ply: number) {
    this.ply = ply;
    if (this.fastDone === this.set.fast) return this.finish(0);
    this.go("fast");
    this.within(this.set.fastSeconds, () => {
      this.event("fast", { n: this.fastDone + 1, ply, played: "", out: true, ms: Date.now() - this.since });
      const clock = this.game.snapshot().clock;
      this.finish((clock?.baseSeconds ?? 0) * 1000 * E.costShare);
    });
  }

  private finish(cost: number) {
    clearTimeout(this.limit);
    this.event("checkOver", { cost });
    this.step = "done";
    if (++this.done < this.set.times && this.set.from) this.from = this.fens.length / 2 + E.tryAgain;
    this.game.release(cost, E.costFloorMs);
    this.go("done");
    this.next(E.doneMs, () => this.go(null));
  }

  // ---------------- What the screen asks ----------------

  /** A move on the board. True: the check used it (or it isn't a moment for one), so the game doesn't get it. */
  move(uci: string): boolean {
    if (!this.step || this.step === "done") return false;
    if (this.step === "jump" && this.spotAt === "asked") {
      this.spotOver(this.result.length, uci);
    } else if (this.step === "back" && !this.wrong && this.ply < this.fens.length - 1) {
      this.backEvent(uci);
      if (uci === this.game.snapshot().moves[this.ply]) this.replay("done");
      else {
        this.wrong = true;
        this.tell();
        this.next(E.wrongMs, () => this.replay("missed"));
      }
    } else if (this.step === "open" && this.spotAt === "asked") {
      this.openingMove(uci);
    } else if (this.step === "fast" && this.fens.length - 1 === this.ply) {
      const ms = Date.now() - this.since;
      const n = this.fastDone + 1;
      const ply = this.ply;
      // (Counted before it's played: a game that ends with it is over at once.)
      this.fastDone = n;
      this.since = Date.now();
      this.game.move(uci);
      if (this.game.snapshot().moves.length === ply) {
        [this.fastDone, this.since] = [n - 1, this.since - ms];
        return true;
      }
      clearTimeout(this.limit);
      this.event("fast", { n, ply, played: uci, out: false, ms });
      this.tell();
    }
    return true;
  }

  /** Just over: the line says the clocks are running. */
  over(): boolean {
    return this.step === "done";
  }

  private get openWords() {
    const { openMoves: n, both } = this.set;
    const moves = n > 1 ? `${WORD[n]} moves` : "move";
    return both && n > 1 ? `Play ${moves}, for both sides.` : `Play ${both ? "the" : "your"} next ${moves}.`;
  }

  view(now: number): DuelCheckView | undefined {
    const { step, set, you, result } = this;
    if (!step || step === "done") return undefined;
    const s = this.game.snapshot();
    const last = this.fens.length - 1;
    const open = step === "open" ? this.lines[this.lineNo]! : null;
    const ply = step === "fast" ? last : open ? this.line.length : this.ply;
    const toMove: Color = ply % 2 ? "b" : "w";
    const left = (seconds: number) => Math.max(0, seconds - (now - this.since) / 1000);
    const asked = step === "jump" && this.spotAt === "asked";
    const live = step === "fastNotice" || step === "fast";
    const replaying = (step === "back" && !this.wrong && ply < last) || (!!open && this.spotAt === "asked");
    const mine = step === "fast" && toMove === you;
    const secs = open ? (this.spotAt === "asked" ? left(this.openSecs) : null) : asked ? left(set.spotSeconds) : step === "back" ? left(this.backSeconds) : step === "fast" ? left(set.fastSeconds) : null;
    const seconds = { w: null, b: null } as DuelCheckView["seconds"];
    if (asked || step === "back" || open || mine) seconds[you] = secs;
    else if (step === "fast") seconds[other(you)] = secs;
    const answered = step === "jump" ? this.answered : null;
    const fast = WORD[set.fast]!;
    return {
      step,
      count: step === "notice" ? Math.max(1, Math.ceil(left(E.noticeMs / 1000))) : null,
      earlier: step === "back" || step === "jump" || !!open,
      ...(open ? { moves: [...this.line] } : {}),
      fen: open ? this.lineFen : answered?.fen ?? (step === "wait" ? this.fens[last]! : this.fens[ply]!),
      lastMove: open ? this.line.at(-1)! : answered?.move ?? (asked ? s.moves[ply - 1]! : step === "fast" && ply > 0 && (this.fastDone || !mine) ? s.moves.at(-1)! : null),
      ply,
      yours: asked || replaying || mine,
      seconds,
      line: step === "jump" ? "An earlier position" : this.aside ? "That works too" : this.late ? "Time's up" : step === "back" || open ? (this.wrong ? "Not that one" : open || ply < last ? `${toMove === "w" ? "White" : "Black"}'s move` : "All done") : step === "fast" ? (mine ? "Your move" : "Their move") : "Clocks stopped",
      title: live ? "Fast moves" : open ? (set.named || this.spotAt === "played" ? open.name : "An opening") : set.kind === "open" ? "Openings" : set.kind === "jump" ? "Jump around" : "Play it back",
      words: live
        ? `${fast[0]!.toUpperCase()}${fast.slice(1)} fast moves each, with ${WORD[set.fastSeconds]} seconds for each.`
        : step === "wait"
          ? `Waiting for ${s.players[other(you)].name}…`
          : step === "jump"
            ? "Play the move you played here."
            : open
              ? this.aside || this.wrong
                ? "We'll play the usual move for you."
                : `${!open.own ? "A popular opening." : open.made ? `Pretend you've played this ${open.seen} times.` : `You've played this ${open.seen} times.`} ${this.openWords}`
            : set.kind === "open"
              ? `You'll see ${WORD[set.openings]} openings. ${this.openWords}`
            : set.kind === "jump"
              ? `The board jumps to ${WORD[set.spots]} earlier positions. Play your own moves again.`
              : this.wrong
                ? "We'll play the right move for you."
                : `Play the last ${WORD[set.back]} moves again, for both sides.`,
      steps: live
        ? Array.from({ length: set.fast }, (_, i) => (i < this.fastDone ? "done" : mine && i === this.fastDone ? "now" : "next"))
        : Array.from({ length: set.kind === "jump" ? set.spots : set.kind === "open" ? set.openings * set.openMoves : set.back }, (_, i) => result[i] ?? (this.step !== "notice" && i === result.length ? "now" : "next")),
    };
  }
}
