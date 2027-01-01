import { sayWords } from "../../say-words.ts";
import { RANKED_1V1, botLook, chatSay, controlLabel, duelControl, ladderRating, newRankedRecord, rankView, rankedGame, type ItemLook, type RankedRecord } from "@chessroyale/core";
import { firstMoveBy, clocksRun, canOfferDraw, declineDraw, gameControl, move, newDuel, offerDraw, pick, tick, type Color, type DuelState } from "@chessroyale/chess/duel";
import { MatchChat } from "../../chat.ts";
import { account } from "../../account.ts";
import { ClimbDemo, QUIET, RUNS, type ClimbContext } from "./climb.ts";
import type { EndCue } from "../../components/EndScreen.tsx";
import type { TutorialContext } from "../types.ts";
import type { DuelSession, DuelSide, DuelSnapshot, DuelTalk, PawnLine } from "../../duel.ts";

/** A quick line's words in the language shown. */
const lineOf = (id: string): string => {
  const say = chatSay(id);
  return say ? sayWords(say) : "";
};

/**
 * The 1 v 1 tutorial's scripted match (docs/areas/ranked.md, "The tutorial's match"): a `DuelSession` like a real game's, so the real
 * screens draw it, on this device alone. Its moments are played ahead by the game's own rules (`@chessroyale/chess/duel`) on a clock of
 * its own, which stands still at each moment, so a slow reader never runs out of time; only the countdown runs. The one thing the
 * rules don't play is the impossible move: they refuse it (tutorial-duel.test.ts), so it's drawn over the position as it stood.
 */

export const THEM = "Knightowl";
/** You have White: 1. e4 e5 2. Bc4 Nc6 3. Qf3 (Ra8xf3, impossible, put back) d5 4. Bxd5 Bc5 5. Qxf7#. */
export const MOVES = { e4: "e2e4", e5: "e7e5", bc4: "f1c4", nc6: "b8c6", qf3: "d1f3", cheat: "a8f3", third: "f7f5", d5: "d7d5", bxd5: "c4d5", bc5: "f8c5", mate: "f3f7" } as const;
/** The rook's way to your queen: the square it leaves, those it slides over (three have a piece on them), and the one it lands on. */
export const CHEAT_PATH = ["a8", "b7", "c6", "d5", "e4", "f3"] as const;
/** What the countdown's first line is: the one you say, and theirs back. */
export const YOUR_LINE = "good-luck";
const THEIR_LINE = "have-fun";

/** Stockfish's first three choices for Black after 3. Qf3, best first (the test lobby's cheat lines, 300,000 positions searched). */
export const LINES = ["d8f6", "g8f6", MOVES.third] as const;

/** The match's moments, in order. Each is a whole position, so a step can open at any of them (`&at=`). */
export const POINTS = ["versus", "vote", "mine", "both", "result", "count", "play", "e4", "e5", "bc4", "nc6", "qf3", "cheat", "third", "d5", "bxd5", "bc5", "declined", "mate"] as const;
export type Point = (typeof POINTS)[number];

interface Moment {
  state: DuelState;
  /** The match's own time at this moment (ms from its start), where its clock stands. */
  now: number;
}

/** A moment stands this far into a second, so a clock shown in whole seconds never sits on the edge between two. */
const IN = 300;

function played(r: { ok: boolean; state: DuelState }): DuelState {
  if (!r.ok) throw new Error("The tutorial's match: the rules refused its script.");
  return r.state;
}

/** Every moment of the match, played through by the rules. */
export function moments(): Record<Point, Moment> {
  const voteAt = RANKED_1V1.versusMs;
  const at = {} as Record<Point, Moment>;
  const put = (p: Point, state: DuelState, now: number) => (at[p] = { state, now });
  let s = newDuel(voteAt);
  put("versus", s, voteAt - IN);
  put("vote", s, voteAt + IN);
  put("mine", (s = played(pick(s, "w", "rapid", voteAt + IN))), voteAt + IN);
  put("both", (s = played(pick(s, "b", "bullet", voteAt + 2 * IN))), voteAt + 2 * IN);
  const closed = s.voteEndsAt;
  put("result", (s = tick(s, closed + IN)), closed + IN);
  const counting = s.startsAt! - RANKED_1V1.countdownMs + IN;
  put("count", s, counting);
  let now = s.startsAt! + IN;
  put("play", (s = tick(s, now)), now);
  const go = (p: Point, c: Color, uci: string, thought: number) => put(p, (s = played(move(s, c, uci, (now += thought)))), now);
  go("e4", "w", MOVES.e4, 0);
  go("e5", "b", MOVES.e5, 2_000);
  // (Your clock as he explains it, a few seconds gone: your bishop's move then shows the added seconds.)
  now += 8_000 - IN;
  put("e5", s, now);
  go("bc4", "w", MOVES.bc4, 0);
  go("nc6", "b", MOVES.nc6, 3_000);
  go("qf3", "w", MOVES.qf3, 5_000);
  put("cheat", s, now + 4_000);
  put("third", played(move(s, "b", MOVES.third, now + 4_000)), now + 4_000);
  go("d5", "b", MOVES.d5, 4_000);
  go("bxd5", "w", MOVES.bxd5, 3_000);
  go("bc5", "b", MOVES.bc5, 4_000);
  put("bc5", (s = played(offerDraw(s, "b", now))), now);
  put("declined", (s = played(declineDraw(s, "w", now))), now);
  go("mate", "w", MOVES.mate, 5_000);
  return at;
}

/** The position after a move no rule allows: the piece on `from` put on `to`, whatever stands there or between. */
export function forced(fen: string, uci: string): string {
  const [rows, ...rest] = fen.split(" ") as [string, ...string[]];
  const grid = rows.split("/").map((r) => [...r.replace(/\d/g, (d) => ".".repeat(Number(d)))]);
  const at = (sq: string) => [8 - Number(sq[1]), sq.charCodeAt(0) - 97] as const;
  const [r0, c0] = at(uci.slice(0, 2));
  const [r1, c1] = at(uci.slice(2, 4));
  grid[r1]![c1] = grid[r0]![c0]!;
  grid[r0]![c0] = ".";
  return [grid.map((r) => r.join("").replace(/\.+/g, (d) => String(d.length))).join("/"), ...rest].join(" ");
}

/** The rank you borrow: Gold III, so the end page has points to show. Theirs is a little higher. */
const goldLadder = (points: number) => (RANKED_1V1.tiers.findIndex((t) => t.name === "Gold") * RANKED_1V1.divisions + 2) * RANKED_1V1.pointsPerDivision + points;
const borrowed = (points: number): RankedRecord => {
  const ladder = goldLadder(points);
  return { ...newRankedRecord(null), games: 40, ladder, rating: ladderRating(ladder), rd: RANKED_1V1.rating.minRd };
};
export const YOU_RANK = borrowed(45);
export const THEM_RANK = borrowed(52);

/** The numbers and names his lines are filled with (`{name}` in words/en.json), all from settings. */
export function duelVars(): Record<string, string | number> {
  const control = duelControl(moments().result.state.control);
  return {
    them: THEM,
    tier: rankView(YOU_RANK).tier,
    control: controlLabel(control),
    minutes: control.baseSeconds / 60,
    added: control.incrementSeconds,
    line: lineOf(YOUR_LINE),
    first: RANKED_1V1.firstMoveSeconds,
    low: RANKED_1V1.tiers[0]!.name,
    high: [...RANKED_1V1.topTiers].sort((a, b) => a.top - b.top)[0]!.name,
    divisions: RANKED_1V1.divisions,
    games: RANKED_1V1.placements.games,
    everyActed: RUNS.open.games.length,
    halfQuiet: QUIET,
    halfActed: RUNS.careful.games.length,
  };
}

export class DuelDemo implements DuelSession {
  private readonly at = moments();
  private point: Point = "versus";
  /** The tutorial clock's time when the match was stood at its moment. */
  private from = 0;
  private readonly listeners = new Set<() => void>();
  private spoken: PawnLine[] = [];
  readonly vars = duelVars();
  get moment(): Point {
    return this.point;
  }
  /** The pop-up over the game: the Ranks list, or the report's. */
  sheet: "ranks" | "report" | null = null;
  /** The engine's choices are drawn on the board. */
  lines = false;
  /** A page in the game's place: how a move is checked (the answers agree, then one differs), the example case, and whether its stamp has landed, or a cheater's climb. */
  page: "agree" | "differ" | "case" | "flagged" | "climb" | null = null;
  readonly climb: ClimbDemo;
  /** The end page's numbers and bars: still until he talks about them. */
  bars: EndCue = "wait";

  readonly chat = new MatchChat({ code: () => "TUTORIAL", me: () => "w", send: () => undefined, emit: () => this.emit(), local: (at) => at, teams: () => false, picks: () => null });
  readonly talk: DuelTalk = {
    lines: () => [YOUR_LINE, ...RANKED_LINES].flatMap((id) => chatSay(id) ?? []),
    canSay: (id) => id === YOUR_LINE && !this.spoken.length,
    say: () => undefined,
    lock: () => null,
    off: () => false,
    said: (since, now = this.ctx.clock.now()) => this.spoken.filter((l) => l.at >= since && l.at <= now),
  };

  constructor(private readonly ctx: Pick<TutorialContext, "you" | "clock" | "wait" | "ahead" | "redraw" | "onLeave"> & ClimbContext) {
    this.climb = new ClimbDemo(ctx);
    this.chat.onLog([], []);
    ctx.onLeave(() => this.dispose());
  }

  // ---------------- What the steps do ----------------

  /** Stands the match at a moment (its clock with it), any pop-up closed. */
  show(p: Point) {
    this.point = p;
    this.from = this.ctx.clock.now();
    // (The end page's own count of the points runs: nothing on it runs out.)
    if (p === "mate") this.ctx.clock.run();
    else this.ctx.clock.hold();
    this.sheet = null;
    this.lines = false;
    this.page = null;
    // (His line from the countdown never comes back with an earlier moment.)
    if (p !== "count") this.spoken = [];
    this.emit();
  }

  /** The end page, its bars waiting, filling (once, from where they waited) or at their end. Come ahead to (a return), they're at their end. */
  ended(bars: EndCue) {
    this.bars = this.ctx.ahead() || (bars === "play" && this.bars !== "wait") ? "end" : bars;
    this.show("mate");
  }

  /** The engine's choices for their next move. */
  helped() {
    this.show("qf3");
    this.lines = true;
    this.emit();
  }

  /** They play its third. */
  async third() {
    this.show("third");
    this.lines = true;
    this.emit();
    await this.ctx.wait(500);
  }

  /** A page of its own in the game's place. */
  file(page: DuelDemo["page"]) {
    this.show("qf3");
    this.page = page;
    this.emit();
  }

  open(sheet: DuelDemo["sheet"]) {
    this.sheet = sheet;
    this.emit();
  }

  /** Your move (or pick), a moment, then theirs. */
  async exchange(yours: Point, theirs: Point, ms = 1_100) {
    this.show(yours);
    await this.ctx.wait(ms);
    this.show(theirs);
    await this.ctx.wait(500);
  }

  /** You say your line, they answer, and the countdown runs out into the game. */
  async countdown() {
    this.show("count");
    this.speak("w", YOUR_LINE);
    this.ctx.clock.run();
    this.emit();
    const left = this.at.count.state.startsAt! - this.at.count.now;
    await this.ctx.wait(1_200);
    this.speak("b", THEIR_LINE);
    await this.ctx.wait(left - 1_200);
    this.show("play");
  }

  pause(ms: number): Promise<void> {
    return this.ctx.wait(ms);
  }

  private speak(from: Color, id: string) {
    this.spoken = [...this.spoken, { key: `${from}-${id}`, from, text: lineOf(id), at: this.ctx.clock.now() }];
    this.emit();
  }

  // ---------------- What the screens read ----------------

  snapshot(): DuelSnapshot {
    const { state, now: stood } = this.at[this.point];
    const now = stood + this.ctx.clock.now() - this.from;
    // (The match's times as the tutorial clock's.)
    const local = (t: number) => t - stood + this.from;
    const cheat = this.point === "cheat";
    const over = !!state.end;
    const ctl = state.control ? gameControl(state) : null;
    return {
      code: null,
      bot: false,
      you: "w",
      phase: over ? "over" : state.phase === "vote" && now < state.voteAt ? "versus" : state.phase,
      players: { w: yourSide(this.ctx.you.name), b: { uid: null, name: THEM, look: THEIR_LOOK, rank: rankView(THEM_RANK) } },
      versusAt: local(0),
      voteAt: local(state.voteAt),
      voteEndsAt: local(state.voteEndsAt),
      picks: state.picks,
      control: state.control,
      clock: ctl ? { baseSeconds: ctl.baseSeconds, incrementSeconds: ctl.incrementSeconds } : null,
      startsAt: state.startsAt === null ? null : local(state.startsAt),
      fen: cheat ? forced(state.fen, MOVES.cheat) : state.fen,
      moves: state.moves,
      sans: state.sans,
      lastMove: cheat ? MOVES.cheat : (state.moves.at(-1) ?? null),
      clocks: state.clocks,
      turnAt: local(state.turnAt),
      running: clocksRun(state),
      firstMoveBy: firstMoveBy(state) === null ? null : local(firstMoveBy(state)!),
      drawOffer: state.drawOffer,
      canOffer: { w: canOfferDraw(state, "w"), b: canOfferDraw(state, "b") },
      connected: { w: true, b: true },
      end: state.end ? { ...state.end, at: local(state.end.at) } : null,
      // (Nothing is paid: no XP, no coins. The points are what the ladder gives a win between these two.)
      outcome: over ? { change: WON, coins: 0 } : null,
      gone: null,
    };
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
    this.ctx.redraw();
  }

  // (The script moves the match on, never the screens' own buttons.)
  pick() {}
  move() {}
  resign() {}
  draw() {}
  drawNo() {}

  dispose() {
    this.bars = "end";
    this.chat.dispose();
    this.listeners.clear();
  }
}

/** The other lines on your buttons in the countdown (greyed: only the first is asked for). */
const RANKED_LINES = ["have-fun", "lets-go", "nice-move", "wow", "oops", "gg", "thanks"] as const;

const THEIR_LOOK: ItemLook | null = botLook("tutorial-knightowl").look;

/** A win's change to your borrowed rank, by the ladder's own math. */
const WON = rankedGame(YOU_RANK, THEM_RANK, 1, 0).change;

function yourSide(name: string): DuelSide {
  const p = account().profile;
  return { uid: p?.user.id ?? null, name, look: (p?.locker?.look as ItemLook | undefined) ?? null, rank: rankView(YOU_RANK) };
}
