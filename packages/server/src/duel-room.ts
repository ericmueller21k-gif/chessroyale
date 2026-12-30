import { hearsTyped, holdTyped, typedReads, typedSay, typedSeat, typedUnseen, type TypedHeld, type TypedSeats } from "./typed-chat.ts";
import { GLOBAL_CHAT, LEAVES, QUICK_CHAT, RANKED_1V1, SERVER_LINES, TEST_LADDER, WEEKLY_CUP, canSay, chatCheck, chatSay, chatSent, noChatSent, ownedChatPacks, type ChatSent } from "@chessroyale/core";
import { START_FEN, type ChatBlock, type ChatRefusal, type NetChatLine } from "@chessroyale/chess";
import {
  DUEL_PROTOCOL,
  callOff,
  canOfferDraw,
  clocksRun,
  conductOf,
  declineDraw,
  firstMoveBy,
  gameControl,
  move,
  newDuel,
  nextDeadline,
  offerDraw,
  other,
  pick,
  resign,
  sideToMoveOf,
  tick,
  type Color,
  type DuelClientMessage,
  type DuelConduct,
  type DuelEnd,
  type DuelGamePhase,
  type DuelOutcome,
  type DuelPlayerView,
  type DuelServerMessage,
  type DuelState,
  type DuelView,
} from "@chessroyale/chess/duel";
import type { FinishedDuel } from "./ranked.ts";
import { between, botChance, testBotMove, type TestLadderMark } from "./test-ladder.ts";

/**
 * One ranked 1 v 1 game's room, as pure logic (duel-do.ts is its Durable Object; docs/areas/ranked.md): the two seats,
 * who's connected, the game's timeline around the rules (@chessroyale/chess/duel), quick chat, and handing the
 * finished game over to be recorded. Its life:
 *   waiting (both players connect, within RANKED_1V1.joinSeconds, or it's called off) → versus (the "found" moment,
 *   versusMs) → the vote → the overlay (the vote's result, then the countdown: overlayMs + countdownMs; the players' lines from their
 *   pawns go through the same chat) → play → over (results kept resultsKeepMinutes, then it closes).
 * Every way it ends: a result, an abort (a first move that never came, Abort before both first moves), nobody turning
 * up, a flag when nobody's there any more. Nothing here waits on anything but time and the two players.
 */

export type DuelOutgoing = DuelServerMessage extends infer M ? (M extends unknown ? Omit<M, "now"> : never) : never;

export interface DuelIO {
  now(): number;
  send(c: Color, msg: DuelOutgoing): void;
  /** To everyone watching (the town's spectator view, Nov 27): what both players hear of the game, never a chat or an outcome. */
  watch?(msg: DuelOutgoing): void;
  /** A socket of this side is open now. */
  connected(c: Color): boolean;
}

interface DuelChat {
  n: number;
  lines: NetChatLine[];
  sent: Partial<Record<Color, ChatSent>>;
  /** Each player's shop items (their chat packs), read when they connect. */
  owned: Partial<Record<Color, string[]>>;
  off: Partial<Record<Color, true>>;
  /** This side has muted the other (their lines aren't sent to it). */
  muted: Partial<Record<Color, true>>;
  /** Chat moderation: a side with a chat ban in force (it can't send), as the game's object last read it. */
  blocked?: Partial<Record<Color, ChatBlock>>;
  /**
   * Each side's chat ban and chat switch, read as it joins: it sends nothing until that's "done". "reading" from its hello (the chat so far
   * isn't sent to it either), "failed" once a read gave no answer.
   */
  reads?: Partial<Record<Color, "reading" | "failed" | "done">>;
  /** Typed chat (Nov 7, typed-chat.ts): who may type, who reads typed lines, when each last typed. */
  typed?: TypedSeats;
  /** Typed lines held for chat reports (Dec 3, typed-chat.ts holdTyped), apart from `lines` so quick lines never push them out. */
  held?: TypedHeld[];
}

export interface DuelRecord {
  code: string;
  /** Unique: the code and when it was made (a code is used again once its game has closed). */
  id: string;
  createdAt: number;
  players: Record<Color, DuelPlayerView>;
  /** Both players connected by then, or the game is called off. */
  joinBy: number;
  versusAt: number | null;
  game: DuelState | null;
  /** Called off before it began (nobody, or only one, turned up). */
  noShow: DuelEnd | null;
  /** A test's clock (seconds a side, no increment): the test switch `clock=`. */
  testSeconds: number | null;
  /**
   * Recording the finished game: the tries started so far, and when the next may start if no outcome has come back
   * (a try that failed, or one lost to an eviction or a deploy mid-way). Whether a try is running now is the object's
   * own, in memory: a wake tries again.
   */
  recordTries: number;
  recordAt: number | null;
  /** What it did for each player (their rank, their coins), once recorded. */
  outcomes: Partial<Record<Color, DuelOutcome>> | null;
  /**
   * recordDuel's answer (the ranks), kept when a recording got that far and failed after it (XP and its coins: duel-do.ts withXp), so
   * the next try goes on from it and never replays recordDuel, whose replay answers no rank-point change (the review's M1, Nov 25).
   */
  ranks?: Record<Color, DuelOutcome>;
  /** When the room closes (its results kept until then). */
  closeAt: number | null;
  /**
   * Who left early (ranked's leave rules, L1: conductOf), decided once as the game ends, from who was there then. Missing or
   * null: not decided yet (or a record from before Nov 9). `excused`: called off by the queue's Cancel by a player who never
   * connected to it and wasn't yet told of it (no code, no town seating them): nobody's dodge.
   */
  conduct?: DuelConduct | null;
  excused?: boolean;
  /**
   * Seated at a town's park table (Nov 27; since Dec 3 on the town's word, `townSeated`, never the player's: the ranked audit's issue 2):
   * it takes watchers, and the town is told once it's over, so the table is free (duel-do.ts `tellTown`); `townTold` once it has been.
   */
  town?: true;
  townTold?: true;
  /** Each side has connected at least once (it saw the game). */
  seen?: Partial<Record<Color, true>>;
  /**
   * A Weekly Cup game (Dec 3; docs/areas/events.md): its event, round and board. It starts at its round's start, `startsAt` (no waiting for
   * the players, no vote: Blitz 3+2; as it's made when there's none), a first move that doesn't come loses it, nothing of ranked's leave
   * rules applies, and it's recorded unrated and reported to its event (duel-do.ts). `eventTold`: its event has its result.
   */
  event?: { id: string; round: number; rounds: number | null; board: number; startsAt?: number };
  eventTold?: true;
  /**
   * A test-ladder game (Dec 12; test-ladder.ts): the tester's side and the bot's rating. The other seat is the server's own bot, which this
   * room plays (`botActs`: its vote and its moves, on the room's alarm) and counts as always here; the tester may end the game with Win or
   * Lose (`testWin`, `testLose`) once both first moves are made.
   */
  testLadder?: TestLadderMark;
  /**
   * Since when each side has had no socket (cleared as it connects): a side counts as gone for who left only once this is
   * LEAVES.goneGraceMs old. One whose close the room never heard (a deploy) is counted from when the room noticed.
   */
  goneAt?: Partial<Record<Color, number>>;
  /**
   * This side was told of the game: the queue handed it the code (an ask answered with it), or the town seated the pair at a table where
   * everyone there sees them (Dec 3). A no-show or the queue's Cancel is a dodge only then (or once seen).
   */
  delivered?: Partial<Record<Color, true>>;
  chat: DuelChat;
}

export function newDuelRecord(
  code: string,
  now: number,
  players: Record<Color, DuelPlayerView>,
  opts: { testSeconds?: number | null; town?: boolean; event?: DuelRecord["event"]; testLadder?: TestLadderMark } = {},
): DuelRecord {
  return {
    ...(opts.town ? { town: true as const } : {}),
    ...(opts.testLadder ? { testLadder: opts.testLadder } : {}),
    ...(opts.event ? { event: opts.event } : {}),
    code,
    id: `${code}-${now.toString(36)}`,
    createdAt: now,
    players,
    joinBy: now + RANKED_1V1.joinSeconds * 1000,
    versusAt: null,
    game: null,
    noShow: null,
    testSeconds: opts.testSeconds && opts.testSeconds > 0 ? Math.min(3600, Math.round(opts.testSeconds)) : null,
    recordTries: 0,
    recordAt: null,
    outcomes: null,
    closeAt: null,
    chat: { n: 0, lines: [], sent: {}, owned: {}, off: {}, muted: {} },
  };
}

/**
 * A recording with no outcome yet is tried again this long after its last try started, for the first RECORD_TRIES tries; then every
 * RANKED_1V1.recordRetrySeconds, up to RANKED_1V1.recordRetryHours after the game ended (Nov 10: four tries in a minute lost every
 * rating change of a short D1 outage).
 */
export const RECORD_RETRY_MS = 15_000;
export const RECORD_TRIES = 4;

export class DuelCore {
  constructor(
    readonly r: DuelRecord,
    private readonly io: DuelIO,
  ) {}

  /** The game's end, if it has ended (a result, an abort, or called off). */
  get end(): DuelEnd | null {
    return this.r.noShow ?? this.r.game?.end ?? null;
  }

  phase(now = this.io.now()): DuelGamePhase {
    if (this.end) return "over";
    const g = this.r.game;
    if (!g) return "waiting";
    if (g.phase === "vote" && now < g.voteAt) return "versus";
    return g.phase;
  }

  /** The game as both players see it. */
  view(): DuelView {
    const r = this.r;
    const g = r.game;
    const ctl = g?.control ? gameControl(g) : null;
    return {
      code: r.code,
      phase: this.phase(),
      players: r.players,
      versusAt: r.versusAt,
      voteAt: g?.voteAt ?? null,
      voteEndsAt: g?.voteEndsAt ?? null,
      picks: g?.picks ?? { w: null, b: null },
      control: g?.control ?? null,
      clock: ctl ? { baseSeconds: ctl.baseSeconds, incrementSeconds: ctl.incrementSeconds } : null,
      startsAt: g?.startsAt ?? null,
      fen: g?.fen ?? START_FEN,
      moves: g?.moves ?? [],
      sans: g?.sans ?? [],
      times: g?.times ?? [],
      clocks: g?.clocks ?? { w: 0, b: 0 },
      turnAt: g?.turnAt ?? r.createdAt,
      running: !!g && clocksRun(g),
      firstMoveBy: g ? firstMoveBy(g) : null,
      drawOffer: g?.drawOffer ?? null,
      canOffer: { w: !!g && canOfferDraw(g, "w"), b: !!g && canOfferDraw(g, "b") },
      connected: { w: this.here("w"), b: this.here("b") },
      end: this.end,
      ...(this.end && this.r.conduct && !r.event ? { left: this.r.conduct } : {}),
      ...(r.testLadder ? { testLadder: r.testLadder.tester } : {}),
      ...(r.event ? { event: { id: r.event.id, name: WEEKLY_CUP.name, round: r.event.round, rounds: r.event.rounds, board: r.event.board } } : {}),
    };
  }

  /** A side is here: a socket of it open, or the test ladder's bot (the room plays it, so it's always here). */
  private here(c: Color): boolean {
    return this.io.connected(c) || this.botSide() === c;
  }

  /** The test ladder's bot's side (null: not a test-ladder game). */
  private botSide(): Color | null {
    return this.r.testLadder ? other(this.r.testLadder.tester) : null;
  }

  private both(msg: DuelOutgoing) {
    this.io.send("w", msg);
    this.io.send("b", msg);
    this.io.watch?.(msg);
  }

  /** The game in full to both: a phase changed, or the game ended. */
  private broadcastGame() {
    this.both({ t: "game", game: this.view() });
  }

  // ---------------- Coming and going ----------------

  /**
   * A player connected (or reconnected): the game as it is, the chat so far; when both are here, the versus moment. `chatRead` false: their
   * chat ban and switch are still being read, so the game goes first and the chat once they're in (`chatIn`).
   */
  connect(c: Color, chatRead = true) {
    // (Moved on first with the time it went still kept: a flag that fell while it was gone was a flag while gone.)
    this.advance();
    this.r.seen = { ...this.r.seen, [c]: true };
    if (this.r.goneAt?.[c] !== undefined) {
      const { [c]: _back, ...rest } = this.r.goneAt;
      this.r.goneAt = rest;
    }
    const outcome = this.r.outcomes?.[c];
    this.io.send(c, { t: "welcome", you: c, game: this.view(), v: DUEL_PROTOCOL });
    if (outcome) this.io.send(c, { t: "outcome", outcome });
    this.r.chat.reads = { ...this.r.chat.reads, [c]: chatRead ? "done" : "reading" };
    this.sendChatLog(c);
    this.both({ t: "presence", connected: { w: this.here("w"), b: this.here("b") } });
    this.startIfBoth();
  }

  /** A player's last socket closed: the other sees them gone (their clock keeps running; they can come back). */
  disconnect(c: Color) {
    if (!this.here(c)) this.r.goneAt = { ...this.r.goneAt, [c]: this.io.now() };
    const presence: DuelOutgoing = { t: "presence", connected: { w: this.here("w"), b: this.here("b") } };
    this.io.send(other(c), presence);
    this.io.watch?.(presence);
  }

  /**
   * A player's socket said hello again (Dec 3, the ranked audit's issue 5): the game as it is now, for that socket alone. Nothing is
   * sent to anyone else (a flood of hellos reaches nobody), and the room only moves on to now.
   */
  rewelcome(c: Color): DuelOutgoing {
    this.advance();
    return { t: "welcome", you: c, game: this.view(), v: DUEL_PROTOCOL };
  }

  /** Someone watching (the town's spectator view, Nov 27): the game as it is now; nothing of the chat. */
  welcomeWatcher(): DuelOutgoing {
    return { t: "welcome", you: "w", watch: true, game: this.view(), v: DUEL_PROTOCOL };
  }

  /**
   * A Weekly Cup game is set up as it's made (duel-do.ts create): the versus moment until its round's start (`event.startsAt`, the
   * Weekly Cup audit's issue 4; none: at once), then Blitz 3+2 with no vote, whoever is here yet. The clock is the event's: White's first
   * move window opens after the overlay and the countdown, and a first move that doesn't come loses the game.
   */
  startEvent() {
    if (!this.r.event || this.r.game) return;
    const now = this.io.now();
    const at = Math.max(now + RANKED_1V1.versusMs, this.r.event.startsAt ?? 0);
    this.r.versusAt = now;
    this.r.game = newDuel(at, { fixed: WEEKLY_CUP.control, event: { drawFrom: WEEKLY_CUP.drawFromMove, firstMoveMs: WEEKLY_CUP.firstMoveSeconds * 1000 } });
  }

  /** Both here, in time: the versus moment, then the vote. */
  private startIfBoth() {
    const now = this.io.now();
    if (this.r.game || this.r.noShow || !this.here("w") || !this.here("b")) return;
    this.r.versusAt = now;
    this.r.game = newDuel(now + RANKED_1V1.versusMs, { testSeconds: this.r.testSeconds });
    this.broadcastGame();
  }

  // ---------------- Time ----------------

  /**
   * Moves the room on to now: nobody (or one) turned up by joinBy, the vote closing, the start, a first move that
   * never came, a flag. Tells both players when the phase changed.
   */
  advance() {
    const now = this.io.now();
    const before = `${this.phase(now)}:${!!this.end}`;
    const noShowAt = this.noShowAt();
    if (!this.r.game && !this.r.noShow && now >= noShowAt) {
      const here = (["w", "b"] as const).filter((c) => this.here(c));
      // (The one who didn't turn up, when one did: never seen, or gone past the grace by now.)
      const absent = here.length === 1 ? other(here[0]!) : null;
      this.r.noShow = { result: "aborted", reason: "no_show", by: absent && this.away(absent, noShowAt) ? absent : null, at: noShowAt };
    }
    if (this.r.game) this.r.game = tick(this.r.game, now);
    // (The test ladder's bot: its pick or its move, when it's due.)
    this.botActs(now);
    // (A side seen before with no socket now whose close the room never heard, a deploy's: gone from now.)
    for (const c of ["w", "b"] as const) if (this.r.seen?.[c] && !this.here(c) && this.r.goneAt?.[c] === undefined) this.r.goneAt = { ...this.r.goneAt, [c]: now };
    this.ended();
    if (`${this.phase(now)}:${!!this.end}` !== before) this.broadcastGame();
  }

  alarm() {
    this.advance();
  }

  /** When the room next has something to do: join time, the game's next deadline, a retry, its closing. */
  get nextAlarm(): number | null {
    const r = this.r;
    const times: number[] = [];
    if (!r.game && !r.noShow && Number.isFinite(this.noShowAt())) times.push(this.noShowAt());
    if (r.game && !r.game.end) {
      const d = nextDeadline(r.game);
      if (d !== null) times.push(d);
      // (The vote opens after the versus moment: no event of its own.)
      const bot = this.botAt();
      if (bot !== null) times.push(bot);
    }
    const recordAt = this.toRecord() ? r.recordAt : null;
    if (recordAt !== null) times.push(recordAt);
    // (A recording still to come: the closing waits for its try, so a closing that's due never spins the alarm.)
    if (r.closeAt !== null) times.push(recordAt !== null ? Math.max(r.closeAt, recordAt) : r.closeAt);
    return times.length ? Math.min(...times) : null;
  }

  /** The game has just ended: results are kept a while, then the room closes. */
  private ended() {
    const end = this.end;
    if (end && this.r.closeAt === null) this.r.closeAt = this.io.now() + RANKED_1V1.resultsKeepMinutes * 60_000;
    // (A Weekly Cup game: none of ranked's leave rules; its forfeits are its event's.)
    if (end && !this.r.conduct && this.r.event) this.r.conduct = {};
    if (end && !this.r.conduct) {
      const present = { w: !this.away("w", end.at), b: !this.away("b", end.at) };
      const knew = { w: !!(this.r.delivered?.w || this.r.seen?.w), b: !!(this.r.delivered?.b || this.r.seen?.b) };
      this.r.conduct = this.r.excused ? {} : conductOf(end, this.r.game, present, { knew });
    }
  }

  /**
   * When a game that hasn't begun is called a no-show: at joinBy, unless one side is here and the other had connected and
   * gone only a moment before (within LEAVES.goneGraceMs): then once that grace runs out, so a phone that blinked can still
   * come back and play, and one that closed the app is still charged (the delta review of #582, D1).
   */
  private noShowAt(): number {
    const r = this.r;
    const here = (["w", "b"] as const).filter((c) => this.here(c));
    // (Both here: the game starts, startIfBoth, whatever the clock says.)
    if (here.length === 2) return Infinity;
    if (here.length !== 1) return r.joinBy;
    const gone = r.goneAt?.[other(here[0]!)];
    return gone !== undefined && r.joinBy - gone < LEAVES.goneGraceMs ? gone + LEAVES.goneGraceMs : r.joinBy;
  }

  /**
   * Gone at `at`, for who left (conductOf): no socket for LEAVES.goneGraceMs by then. A side never seen is gone; one seen whose
   * close the room never heard (a deploy) isn't yet.
   */
  private away(c: Color, at: number): boolean {
    const since = this.r.goneAt?.[c];
    if (since !== undefined) return at - since >= LEAVES.goneGraceMs;
    return !this.here(c) && !this.r.seen?.[c];
  }

  /** A dodge to record: an aborted game (or a no-show) that someone left early. */
  private dodged(): boolean {
    return Object.values(this.r.conduct ?? {}).includes("dodge");
  }

  // ---------------- The test ladder's bot (test-ladder.ts) ----------------

  /**
   * When the bot acts next (null: nothing for it to do): its pick, TEST_LADDER.pickMs into the vote; its move, TEST_LADDER.moveMs after its
   * turn began (never more than TEST_LADDER.clockShare of its clock left, so it doesn't flag). Each wait comes from the game's id and the
   * ply, so a retry or a wake waits the same.
   */
  private botAt(): number | null {
    const bot = this.botSide();
    const g = this.r.game;
    if (!bot || !g || g.end) return null;
    const id = this.r.id;
    if (g.phase === "vote") return g.picks[bot] === null ? g.voteAt + between(TEST_LADDER.pickMs, botChance(id, "pick")) : null;
    if (g.phase !== "play" || sideToMoveOf(g) !== bot) return null;
    const think = between(TEST_LADDER.moveMs, botChance(id, `move:${g.moves.length}`));
    const cap = clocksRun(g) ? Math.max(200, g.clocks[bot] * TEST_LADDER.clockShare) : think;
    return g.turnAt + Math.min(think, cap);
  }

  /** The bot's pick or move, if it's due (from advance, so on the room's alarm or any message). */
  private botActs(now: number) {
    const bot = this.botSide();
    const g = this.r.game;
    const at = this.botAt();
    if (!bot || !g || at === null || now < at) return;
    if (g.phase === "vote") {
      const zones = ["bullet", "blitz", "rapid"] as const;
      const r = pick(g, bot, zones[Math.floor(botChance(this.r.id, "zone") * zones.length)]!, now);
      if (!r.ok) return;
      this.r.game = r.state;
      if (r.state.voteEndsAt !== g.voteEndsAt) this.broadcastGame();
      else this.both({ t: "picks", picks: r.state.picks });
      return;
    }
    const uci = testBotMove(g.fen, botChance(this.r.id, `pick:${g.moves.length}`));
    if (!uci) return;
    const r = move(g, bot, uci, now);
    this.r.game = r.state;
    if (r.ok) this.played(uci, r.san!);
  }

  /** A move made (a player's, or the bot's): both hear it; a move that ended the game, the game in full. */
  private played(uci: string, san: string) {
    const s = this.r.game!;
    this.both({
      t: "move",
      uci,
      san,
      ply: s.moves.length - 1,
      took: s.times.at(-1),
      fen: s.fen,
      clocks: s.clocks,
      turnAt: s.turnAt,
      running: clocksRun(s),
      firstMoveBy: firstMoveBy(s),
      drawOffer: s.drawOffer,
      canOffer: { w: canOfferDraw(s, "w"), b: canOfferDraw(s, "b") },
    });
    this.ended();
    if (s.end) this.broadcastGame();
  }

  /**
   * The test ladder's Win or Lose (its tester only, once both first moves are made, while the game is on): the bot resigns (`win`), or the
   * tester does, as a real resignation ends a game. Nobody left early: the room's conduct is decided here as none, so a quick Lose costs no
   * leave fee. Anything else (another player's, too early, a game that isn't a test's): nothing.
   */
  private testEnd(c: Color, win: boolean) {
    const tl = this.r.testLadder;
    const g = this.r.game;
    if (!tl || c !== tl.tester || !g || g.phase !== "play" || g.moves.length < 2) return;
    const r = resign(g, win ? other(c) : c, this.io.now());
    if (!r.ok) return;
    this.r.game = r.state;
    this.r.conduct = {};
    this.ended();
    this.broadcastGame();
  }

  // ---------------- Recording ----------------

  /**
   * A finished game (not aborted, or aborted by a dodge: ranked's leave rules) whose outcome hasn't come back, within
   * RANKED_1V1.recordRetryHours of its end. The room stays open while this holds (DuelGame.closeIfDue).
   */
  toRecord(): boolean {
    const end = this.end;
    return this.recordable() && this.r.outcomes === null && !!end && this.io.now() < end.at + RANKED_1V1.recordRetryHours * 3_600_000;
  }

  /** A game to record whose outcome never came back in RANKED_1V1.recordRetryHours: given up on (the room closes and says so). */
  recordGivenUp(): boolean {
    return this.recordable() && this.r.outcomes === null && !this.toRecord();
  }

  /** A finished game that's recorded: not aborted, or aborted by a dodge (ranked's leave rules). */
  private recordable(): boolean {
    const end = this.end;
    return !!end && (end.result !== "aborted" || this.dodged() || !!this.r.event);
  }

  /** Whether a recording try is due now (takeFinished would hand the game over). */
  takeFinishedDue(): boolean {
    const r = this.r;
    return this.toRecord() && (r.recordAt === null || this.io.now() >= r.recordAt);
  }

  /**
   * The finished game, to be recorded (ranks, coins, the kept game), when a try is due: at once when it ends, then
   * again RECORD_RETRY_MS after each of the first RECORD_TRIES tries while no outcome has come back (recordDuel's nonce makes a
   * repeat harmless), then every RANKED_1V1.recordRetrySeconds, for RANKED_1V1.recordRetryHours. The caller starts it only when
   * none of its own is running. Null when nothing is due.
   */
  takeFinished(): FinishedDuel | null {
    const r = this.r;
    const g = r.game;
    const end = this.end;
    if (!this.takeFinishedDue() || !end) return null;
    const now = this.io.now();
    r.recordTries++;
    r.recordAt = now + (r.recordTries < RECORD_TRIES ? RECORD_RETRY_MS : RANKED_1V1.recordRetrySeconds * 1000);
    return {
      id: r.id,
      players: { w: r.players.w.uid, b: r.players.b.uid },
      // (A Weekly Cup game resigned in its versus moment has no control yet: the one it was set up with.)
      control: g?.control ?? g?.fixed ?? RANKED_1V1.defaultControl,
      result: end.result,
      reason: end.reason,
      moves: g?.moves ?? [],
      times: g?.times ?? [],
      away: g?.away ?? [],
      startedAt: g?.startsAt ?? end.at,
      endedAt: end.at,
      testSeconds: r.testSeconds,
      conduct: r.conduct ?? {},
      ...(r.event ? { event: r.event, seen: { w: !!r.seen?.w, b: !!r.seen?.b } } : {}),
      ...(r.testLadder ? { testLadder: r.testLadder } : {}),
    };
  }

  /** The recording's answer: each player hears what the game did for them (null: nothing changed). */
  recorded(outcomes: Record<Color, DuelOutcome> | null) {
    const o = outcomes ?? { w: { change: null, coins: 0 }, b: { change: null, coins: 0 } };
    this.r.outcomes = o;
    for (const c of ["w", "b"] as const) this.io.send(c, { t: "outcome", outcome: o[c] });
  }

  /**
   * The queue's Cancel answered this game (DuelGame.abandon): the player's own Abort or Resign (conductOf decides), unless they never
   * connected to it and weren't yet told of it (pressed before the code reached them): then called off, nobody's dodge. Told of it and
   * never connected is a dodge, as a no-show is (Dec 3, the ranked audit's issue 2: a player who read the pairing elsewhere, a watcher's
   * view or the town's table, and cancelled without connecting left for free, as often as they liked).
   * For a player who is in the game now (another device of theirs) it says nothing: leaving is theirs to say there (Dec 24).
   */
  cancelled(c: Color) {
    if (this.end || this.here(c)) return;
    if (!this.r.game && !this.r.seen?.[c] && !this.r.delivered?.[c]) this.r.excused = true;
    this.message(c, { t: "resign" });
  }

  /** The queue handed this side the game's code (the matchmaker's answer to its ask): from now on a no-show is its dodge. */
  delivered(c: Color) {
    this.r.delivered = { ...this.r.delivered, [c]: true };
  }

  /**
   * The town seated the pair at a park table (the hub's word, after the queue's `townMatch`; Dec 3): a town game from now. `told`: the
   * sides that searched from the town, who count as told of it, since that town sees them seated (#1195's review, S2: one who searched
   * from home still reads "Finding opponent…", so their Cancel then stays free).
   */
  townSeated(told: readonly Color[]) {
    this.r.town = true;
    for (const c of told) this.r.delivered = { ...this.r.delivered, [c]: true };
  }

  // ---------------- What players send ----------------

  message(c: Color, msg: DuelClientMessage) {
    this.advance();
    const g = this.r.game;
    const now = this.io.now();
    switch (msg.t) {
      case "sync":
        this.io.send(c, { t: "game", game: this.view() });
        return;
      case "chat":
        return this.chatSay(c, msg.say, msg.text);
      case "chatPrefs":
        return this.chatPrefs(c, msg.off, msg.muted, msg.typed);
      case "pick": {
        // (Before the vote opens, during the versus moment: nothing.)
        if (!g || now < g.voteAt) return;
        const r = pick(g, c, msg.zone, now);
        if (!r.ok) return;
        this.r.game = r.state;
        // (Both picks in, the vote's close came forward, RANKED_1V1.voteBothPickedMs: the whole game, its new close in it. Else the picks.)
        if (r.state.voteEndsAt !== g.voteEndsAt) this.broadcastGame();
        else this.both({ t: "picks", picks: r.state.picks });
        return;
      }
      case "move": {
        if (!g || typeof msg.ply !== "number") return;
        // A move resent after it was played (a reconnect): nothing. One for another ply than the game is at: out of step.
        if (msg.ply < g.moves.length) return;
        if (msg.ply > g.moves.length) return this.io.send(c, { t: "moveNo", ply: msg.ply, reason: "step", game: this.view() });
        const r = move(g, c, msg.uci, now, undefined, typeof msg.away === "number" ? msg.away : 0);
        this.r.game = r.state;
        if (!r.ok) {
          this.io.send(c, { t: "moveNo", ply: msg.ply, reason: r.reason, game: this.view() });
          return;
        }
        this.played(msg.uci, r.san!);
        return;
      }
      case "testWin":
      case "testLose":
        return this.testEnd(c, msg.t === "testWin");
      case "resign": {
        // (Before both first moves, an abort: the vote and the versus moment included.)
        if (!g) {
          if (this.r.noShow) return;
          this.r.noShow = { result: "aborted", reason: "abort", by: c, at: now };
        } else {
          const r = resign(g, c, now);
          if (!r.ok) return;
          this.r.game = r.state;
        }
        this.ended();
        this.broadcastGame();
        return;
      }
      case "draw":
      case "drawNo": {
        if (!g) return;
        // (An Accept that comes after the offer lapsed, by this side's own move just before it or in another tab, isn't a new offer.)
        if (msg.t === "draw" && msg.accept && g.drawOffer !== other(c)) return;
        const r = msg.t === "draw" ? offerDraw(g, c, now) : declineDraw(g, c, now);
        if (!r.ok) return;
        this.r.game = r.state;
        if (r.state.end) {
          this.ended();
          this.broadcastGame();
        } else this.both({ t: "draw", drawOffer: r.state.drawOffer, canOffer: { w: canOfferDraw(r.state, "w"), b: canOfferDraw(r.state, "b") } });
        return;
      }
    }
  }

  // ---------------- Quick chat ----------------

  /** Who hears a line: chat on, and the sender not muted (their own lines always). */
  private hears(c: Color, line: NetChatLine): boolean {
    const ch = this.r.chat;
    if (ch.off[c]) return false;
    if (line.from === c) return true;
    return !ch.muted[c] && hearsTyped(ch.typed ?? {}, c, line);
  }

  private sendChatLog(c: Color) {
    const ch = this.r.chat;
    if (ch.reads?.[c] === "reading") return;
    this.io.send(c, { t: "chatLog", lines: ch.lines.filter((l) => this.hears(c, l)).slice(-QUICK_CHAT.feedSize), packs: ownedChatPacks(ch.owned[c]) });
  }

  /** A player's shop items (their chat packs), read as they connect. */
  chatOwned(c: Color, owned: readonly string[]) {
    this.r.chat.owned[c] = owned.filter((x) => typeof x === "string").slice(0, 200);
  }

  /**
   * Chat moderation (chat-mod.ts): a side's chat ban as the game's object read it (as they connect, and again at most
   * every CHAT_MOD.recheckMs as they chat). Null: none.
   */
  chatStanding(c: Color, block: ChatBlock | null) {
    const ch = this.r.chat;
    if (block) ch.blocked = { ...ch.blocked, [c]: block };
    else if (ch.blocked?.[c]) {
      const { [c]: _gone, ...rest } = ch.blocked;
      ch.blocked = rest;
    }
  }

  /** A side's chat reads have answered: both its ban and its switch read (`ok`), or not (it sends nothing until they are). The chat so far goes to it. */
  chatIn(c: Color, ok: boolean) {
    const was = this.r.chat.reads?.[c];
    this.r.chat.reads = { ...this.r.chat.reads, [c]: ok ? "done" : "failed" };
    if (was === "reading" || (was === "failed" && ok)) this.sendChatLog(c);
  }

  /**
   * A chat report's lines from this game (Dec 3, chat-report.ts): the typed lines account `target` sent here since `since` (the room's
   * hold, `chat.held`), when `reporter` is the other player (a 1 v 1 has one channel for both). Nothing otherwise. The server's copy,
   * never the reporter's.
   */
  typedLinesFor(target: string, reporter: string, since: number): { at: number; text: string }[] {
    const p = this.r.players;
    const theirs = (p.w.uid === target && p.b.uid === reporter) || (p.b.uid === target && p.w.uid === reporter);
    if (!theirs) return [];
    return (this.r.chat.held ?? []).filter((l) => l.by === target && l.at >= since).map((l) => ({ at: l.at, text: l.text }));
  }

  /**
   * A line from a player: only known lines they own, within the limits (QUICK_CHAT: one every 3 s, 5 in 30 s, no
   * repeats), and never from a player with a chat ban in force. There are no teams in a 1 v 1, so every line goes to
   * both (as the lobby's chat before a match).
   */
  private chatSay(c: Color, say: unknown, text?: unknown) {
    const now = this.io.now();
    const ch = this.r.chat;
    const refuse = (reason: ChatRefusal, retryAt = now, block?: ChatBlock, message?: string) =>
      this.io.send(c, { t: "chatNo", say: String(say ?? "").slice(0, 40), reason, retryAt, ...(block ? { block } : {}), ...(message ? { message } : {}) });
    if (ch.off[c]) return refuse("off");
    if (ch.reads?.[c] !== "done") return refuse("gap", now + GLOBAL_CHAT.gapMs, undefined, SERVER_LINES.busy);
    const block = ch.blocked?.[c];
    if (block && (block.until === null || block.until > now)) return refuse("mod", block.until ?? now, block);
    // (A guest's socket never gets here: the game's object refuses its line first, per socket: socketRefusal.)
    // Typed (CHAT_TYPED, typed-chat.ts): is their chat on, the filter, the length, one every 5 s.
    if (typeof text === "string") {
      const t = typedSay((ch.typed ??= {}), c, c, text, now);
      if (!t.ok) return refuse(t.reason, t.retryAt, undefined, t.message);
      const uid = this.r.players[c].uid;
      if (uid) ch.held = holdTyped(ch.held, { by: uid, at: now, text: t.text }, now);
      return this.post({ n: ++ch.n, from: c, say: "", text: t.text, to: "all", team: null, at: now });
    }
    const line = chatSay(say);
    if (!line) return refuse("unknown");
    if (!canSay(line.id, ch.owned[c])) return refuse("locked");
    const sent = ch.sent[c] ?? noChatSent();
    const check = chatCheck(sent, line.id, now);
    if (!check.ok) return refuse(check.limit, check.retryAt);
    ch.sent[c] = chatSent(sent, line.id, now);
    this.post({ n: ++ch.n, from: c, say: line.id, to: "all", team: null, at: now });
  }

  private post(full: NetChatLine) {
    const ch = this.r.chat;
    ch.lines = [...ch.lines, full].slice(-QUICK_CHAT.logSize);
    // (Your own typed line always shows; when the other player won't see it, it says so: nothing hidden, Nov 25.)
    // (A mute isn't told: the line just doesn't go.)
    const them = other(full.from as Color);
    const name = this.r.players[them].name;
    const note = full.text === undefined || ch.muted[them] ? undefined : ch.off[them] ? typedUnseen(name, "off") : !this.hears(them, full) ? typedUnseen(name, "typed") : undefined;
    for (const to of ["w", "b"] as const) if (this.hears(to, full)) this.io.send(to, { t: "chat", line: full, ...(note && to === full.from ? { note } : {}) });
  }

  /** Typed chat for a side as one of its `typer` sockets connects (or turns chat on): is its account's chat on (typed-chat.ts). */
  chatTyping(c: Color, may: boolean) {
    typedSeat((this.r.chat.typed ??= {}), c, may);
  }

  /** This device's chat choices: chat off, and whether it muted the other player (by their side: "w" or "b"). */
  private chatPrefs(c: Color, off: unknown, muted: unknown, typed?: unknown) {
    const ch = this.r.chat;
    if (typeof typed === "boolean" && typedReads((ch.typed ??= {}), c, typed) && !ch.off[c] && off !== true) this.sendChatLog(c);
    const wasOff = !!ch.off[c];
    const wasMuted = !!ch.muted[c];
    if (off === true) ch.off[c] = true;
    else if (off === false) delete ch.off[c];
    if (Array.isArray(muted)) {
      if (muted.includes(other(c))) ch.muted[c] = true;
      else delete ch.muted[c];
    }
    // Back on, or unmuted: the lines missed meanwhile.
    if ((wasOff && !ch.off[c]) || (wasMuted && !ch.muted[c])) this.sendChatLog(c);
  }
}
