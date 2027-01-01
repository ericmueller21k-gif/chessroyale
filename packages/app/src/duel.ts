import { pageLocation } from "./fit/page.ts";
import type { DuelCheckView } from "./checks.ts";
import { sayWords } from "./say-words.ts";
import { controlLabel, BOSS_BRAIN, BOT_STAND_IN, DUEL_LINK, ENGINE_MAX_ELO, ENGINE_MIN_ELO, QUICK_CHAT, RANKED_1V1, RESIDENTS, TEST_LADDER, WATCH_REFUSED, botLook, chatCheck, chatPicks, chatSay, chatSays, chatSent, cleanCountry, noChatSent, ownedChatPacks, rankView, votedControl, type ChatSay, type ChatSent, type DuelControl, type DuelZone, type ChampionWorn, type InviteEnd, type ItemLook, type RankView, type WornEtching } from "@chessroyale/core";
import { applyMove, legalMoves, toSan, type ClientMessage, type HumanUciEngine } from "@chessroyale/chess";
import {
  DUEL_PING,
  DUEL_PONG,
  DUEL_PROTOCOL,
  botStandIn,
  botTakesDraw,
  canOfferDraw,
  clockLeft,
  clocksRun,
  declineDraw,
  duelStartsAt,
  endsGame,
  firstMoveBy,
  gameControl,
  move as playMove,
  newDuel,
  nextDeadline,
  offerDraw,
  other,
  pick as castPick,
  resign as resignGame,
  tick,
  type Acted,
  type Color,
  type DuelClientMessage,
  type DuelConduct,
  type DuelEnd,
  type DuelGamePhase,
  type DuelOutcome,
  type DuelServerMessage,
  type DuelState,
  type DuelView,
} from "@chessroyale/chess/duel";
import { MatchChat, typeLockNow, type ChatLine } from "./chat.ts";
import { chatOff } from "./prefs.ts";
import { account, refreshProfile } from "./account.ts";
import { maiaAllowed } from "./boss-brain.ts";
import { ownEngine, pauseEngines } from "./engine.ts";
import { judgeDuel } from "./duel-judge.ts";
import { prefetchMaia, startMaia } from "./maia.ts";
import { MaiaGate } from "./maia-gate.ts";
import { MatchLink, ServerClock, partingWord } from "./link.ts";
import { crumb } from "./problems.ts";
import { t, type Key } from "./i18n/index.ts";
import { fromServer } from "./i18n/server-line.ts";
import { queuePool, testParams, testSwitchesAllowed } from "./test-switches.ts";

/**
 * Ranked 1 v 1 in the app (docs/areas/ranked.md): the queue (`DuelQueue`), a game against a person through its
 * server object (`NetDuel`), and the unranked bot game played on this device by the same rules (`BotDuel`). Both
 * games give the screens one shape, `DuelSnapshot`, so the board, the vote, the clocks and the result card are the
 * same either way. The server decides everything in a person's game; the app only shows it, and plays your own move on
 * the board at once while the server confirms it.
 */

/** A player as the screens show them. */
export interface DuelSide {
  /** Their account (for their profile); null for the bot. */
  uid: string | null;
  name: string;
  look: ItemLook | null;
  rank: RankView;
  bot?: boolean;
  /** A town sidekick's face (an image's address), shown in place of the pawn. */
  face?: string | null;
  /** Their country's flag after their name (Dec 6; two capital letters): missing for none, a bot, or "Show my flag" off. */
  flag?: string;
  /** Scoresheets (part 3): the crate etching on each copy they wear, as the game began (the server's; missing: none, or a game that doesn't count). */
  etchings?: WornEtching[];
  /** The forged etchings on what they wear, the same way (Dec 30; missing: none, or an older server). */
  forged?: WornEtching[];
  /** The champion they wear (Dec 28; the server's read as the game was made), for the final board if they win. Missing: the God King. */
  champion?: ChampionWorn;
}

/** Everything a 1 v 1 screen draws, in this device's time. */
export interface DuelSnapshot {
  /** The game's code (null: the bot game). */
  code: string | null;
  bot: boolean;
  you: Color;
  phase: DuelGamePhase;
  players: Record<Color, DuelSide>;
  versusAt: number | null;
  voteAt: number | null;
  voteEndsAt: number | null;
  picks: Record<Color, DuelZone | null>;
  /** The control the vote gave (its id), and the clock it plays. */
  control: string | null;
  clock: { baseSeconds: number; incrementSeconds: number } | null;
  startsAt: number | null;
  fen: string;
  moves: readonly string[];
  sans: readonly string[];
  /** How long each move took (ms, the server's own times). Missing: an older server. */
  times?: readonly number[];
  lastMove: string | null;
  clocks: Record<Color, number>;
  turnAt: number;
  running: boolean;
  firstMoveBy: number | null;
  drawOffer: Color | null;
  canOffer: Record<Color, boolean>;
  connected: Record<Color, boolean>;
  end: DuelEnd | null;
  /** Who left early (ranked's leave rules, L1), as the server decided as it ended (missing: nobody said, a bot's game). */
  left?: DuelConduct;
  /** What the game did for you (your rank, your coins), once the server has recorded it. */
  outcome: DuelOutcome | null;
  /** The game can't be shown (refused, ended before you got there), and why. */
  gone: string | null;
  /** A town bot's game: Maia's loading step is on (the board under its card; the vote after). */
  loading?: boolean;
  /** A game with a town bot (casual: no rank, no coins, nothing recorded); its result goes back to the town. */
  town?: boolean;
  /** A Weekly Cup game (docs/areas/events.md): its event, round and board (null or missing: a ranked or bot game). */
  event?: { id: string; name: string; round: number; rounds: number | null; board: number } | null;
  /** A test-ladder game (an admin's, server test-ladder.ts): the tester's side; their match menu has Win and Lose. Missing otherwise. */
  testLadder?: Color;
  /**
   * Your move waiting on the server's answer (a game against a person; the Dec 17 playtest's F04): the move and when you made it (this
   * device's time). `fen` and `lastMove` draw it; everything else (`moves`, the clocks, whose turn) stays the server's until it answers.
   */
  pending?: { move: string; at: number };
  /** The game's socket dropped and is being reconnected (a game against a person). */
  reconnecting?: boolean;
  /** An extra check is on (checks.ts; scenes only so far). */
  check?: DuelCheckView;
  /** The check is just over: the clocks run again. */
  checkOver?: boolean;
  /** You asked for extra checks: whether this game has them. */
  checksOn?: boolean;
  /** Opened at its own address, and the server hasn't answered yet: nobody was just found (it may be long over). */
  back?: boolean;
}

/**
 * The game's link as your screen shows it (F04: a dropped socket showed nothing, and a move made then looked played). `down`: the socket is
 * being reconnected. `waiting`: your move is drawn as waiting (its squares in the premove color), at once while down, else once it has
 * waited DUEL_LINK.pendingShowMs on the server. `line`: what your status line says then, in place of its usual words. All off once
 * the game is over.
 */
export function linkShown(s: Pick<DuelSnapshot, "pending" | "reconnecting" | "end">, now: number): { down: boolean; waiting: boolean; line: string | null } {
  if (s.end) return { down: false, waiting: false, line: null };
  const down = !!s.reconnecting;
  const waiting = !!s.pending && (down || now - s.pending.at >= DUEL_LINK.pendingShowMs);
  return { down, waiting, line: down ? t("duel.reconnecting") : waiting ? t("duel.sending") : null };
}

/** A time control in the language shown: "Blitz 3+2". */
export function controlShown(c: DuelControl): string {
  const name = c.name.toLowerCase();
  return controlLabel({ ...c, name: name === "bullet" || name === "blitz" || name === "rapid" ? t(`duel.${name}`) : c.name });
}

/** A side's time left at `now` (only the side to move's runs, and only once the clocks run). */
export function clockAt(s: Pick<DuelSnapshot, "clocks" | "turnAt" | "running" | "moves">, c: Color, now: number): number {
  const toMove: Color = s.moves.length % 2 === 0 ? "w" : "b";
  return s.running && c === toMove ? Math.max(0, s.clocks[c] - Math.max(0, now - s.turnAt)) : s.clocks[c];
}

/** What the screens drive. */
export interface DuelSession {
  snapshot(): DuelSnapshot;
  subscribe(fn: () => void): () => void;
  pick(zone: DuelZone): void;
  move(uci: string): void;
  /** Resign; before both first moves, abort. */
  resign(): void;
  /** Offer a draw, or accept the other side's offer. */
  draw(): void;
  drawNo(): void;
  /** The test ladder's Win and Lose (its tester's online game only: the server refuses anyone else's). */
  testEnd?(win: boolean): void;
  /** Quick chat (none in the bot game). */
  readonly chat: MatchChat | null;
  /** The start's lines from your pawn (the vote's result and the countdown, Dec 13): the game's chat online, on the device in the bot game. */
  readonly talk: DuelTalk;
  dispose(): void;
}

/** A line said from a pawn in the start (the vote's result and the countdown): its words, whose, and when (this device's time). */
export interface PawnLine {
  key: string;
  from: Color;
  text: string;
  at: number;
}

/**
 * The start's lines (Eric, Dec 13: "boxes of your short text that you can send, like good luck, have fun… your pawn sort of says it…
 * if they say something, it comes out of their pawn as a text box as well"): your picked quick lines as buttons on your side of the
 * board while the vote's result and the countdown show, each said from your pawn, the other player's from theirs. Online it is the
 * game's own chat, so its relay and its rules hold (mutes, chat off, a ban, QUICK_CHAT's limits) and the line is in the chat's feed too;
 * the bot game, which has no chat, keeps them on this device, and its bot greets as a resident does. docs/decisions/2026-12-13-duel-start.md.
 */
export interface DuelTalk {
  /** Your lines (your profile's picks: at most QUICK_CHAT.maxLines), in your order. */
  lines(): ChatSay[];
  /** Whether a line can go now: no lock, chat on and open, no ban, within QUICK_CHAT's limits. */
  canSay(id: string, now?: number): boolean;
  say(id: string): void;
  /**
   * Why your lines can't go at all, as for any chat line (MatchChat.typeLock): "off" is chat's opt-in, a tap away ("Turn on chat"); a
   * guest reads only. Null: they can.
   */
  lock(): "wait" | "off" | "guest" | null;
  /** Chat off on this device (the chat's own switch): no bubbles, and the buttons show grayed. */
  off(): boolean;
  /** The lines said from `since` (this device's time) to `now`, oldest first; a muted or blocked player's never. */
  said(since: number, now?: number): PawnLine[];
}

/** Your lines' lock (DuelTalk.lock): MatchChat's, with typed chat switched off everywhere (CHAT_TYPED) counting as none. */
const talkLock = () => {
  const l = typeLockNow();
  return l === "quick" ? null : l;
};

/** A game chat's lines as the pawns say them: the players' own (never a server line), quick or typed, from `since`. */
export function pawnLines(lines: readonly ChatLine[], since: number): PawnLine[] {
  return lines.flatMap((l) => {
    if (l.at < since || (l.from !== "w" && l.from !== "b")) return [];
    const say = l.text === undefined ? chatSay(l.say) : null;
    const text = l.text ?? (say ? sayWords(say) : "");
    return text ? [{ key: String(l.n), from: l.from, text, at: l.at }] : [];
  });
}

const wsBase = () => `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;

/** A refused watch's line when its close came without the server's reason. */
const watchRefusedLine = (code: number) => (code === WATCH_REFUSED.full ? t("duel.watchFull") : t("duel.watchRefused"));
const sideOf = (moves: readonly string[]): Color => (moves.length % 2 === 0 ? "w" : "b");

/** Your own side as the screens show it: your account's name, look, 1 v 1 rank and flag (unless "Show my flag" is off). */
function yourSide(): DuelSide {
  const p = account().profile;
  const flag = p?.flag?.show ? cleanCountry(p.flag.country) : null;
  return { uid: p?.user.id ?? null, name: p?.user.name ?? t("common.you"), look: p?.locker?.look ?? null, rank: p?.ranked1v1?.rank ?? rankView(null), ...(flag ? { flag } : {}) };
}

// ---------------- A game against a person ----------------

/**
 * A ranked game through its server object (`/api/1v1/game/CODE/ws`): the game's view as the server sends it, its
 * times turned into this device's as they're read; your move drawn at once over it, as waiting, until the server's answer (which plays it, or puts the
 * board back). A dropped socket reconnects, said on screen ("Reconnecting…"), your clock running meanwhile; a game that has gone is said so.
 */
export class NetDuel implements DuelSession {
  /** The game as the server last said it, its times the server's (`localView` turns them into this device's). Your own move never changes it before the server's answer (`pendingMove`). */
  private view: DuelView | null = null;
  private you: Color = "w";
  private outcome: DuelOutcome | null = null;
  /** The last move ended the game on the board (mate, a draw by the rules), its result a moment behind it: nobody is to move meanwhile (Dec 30). */
  private done = false;
  /** (Ours is a function: the 1 v 1's words may still be loading when it goes, so it's read as it's drawn.) */
  private gone: string | (() => string) | null = null;
  /**
   * Your move sent and not yet answered (F04, Dec 17): the board draws it (`fen`), but the server still has you to move, so the turn and
   * your running clock stay the server's until its answer. Sent again after a reconnect while the game still waits for that ply.
   */
  private pendingMove: { uci: string; ply: number; fen: string; at: number; misses: number } | null = null;
  /** Your vote's pick until the server shows it back: shown over the server's word, and sent again after a reconnect. */
  private myPick: DuelZone | null = null;
  /** Resign, or a draw's offer or answer (at this ply), until the server's game shows it: sent again after a reconnect, if it still applies. */
  private asked: { t: "resign" } | { t: "draw" | "drawNo"; ply: number; answer: boolean } | null = null;
  /** The socket to the server: reconnected when it drops ("Reconnecting…"), pinged while linked (link.ts). */
  private readonly link = new MatchLink({
    label: "1v1",
    url: () => this.url,
    opened: () => {
      this.clock.fresh();
      this.send({ t: "hello", v: DUEL_PROTOCOL });
    },
    message: (data) => this.onMessage(JSON.parse(data) as DuelServerMessage),
    over: (e) => {
      if (e.code === 4000) return this.goneNow(() => t("duel.gameEnded")), true;
      // (A refused watch, #1027's review, S5: a guest, a full game, or one not from the town. Its reason on the watch screen, and no more
      // tries: before, the refusal said nothing and it tried again for as long as the game lasted.)
      if (this.watch && (e.code === WATCH_REFUSED.full || e.code === WATCH_REFUSED.notAllowed)) return this.goneNow(fromServer(e.reason) || (() => watchRefusedLine(e.code))), true;
      return false;
    },
    refused: async () => {
      const s = await duelStatus(this.code);
      if (!s || s.open || this.link.closed) return false;
      this.goneNow(fromServer(s.message) ?? (() => t("duel.gameEnded")));
      return true;
    },
    changed: () => this.emit(),
    visibility: () => {
      this.notePageSwitch();
      // (Shown again: the game asked for afresh. What was heard meanwhile may have waited out a phone's sleep, and says the time wrongly.)
      if (document.visibilityState === "visible" && this.view && !this.view.end) this.send({ t: "sync" });
    },
    // (Asked for just above: this only holds "Reconnecting…" back a moment as the page is shown, as in a 50 v 50 (`downShown`).)
    woke: () => false,
    quickTries: DUEL_LINK.quickTries,
  });
  private readonly clock = new ServerClock();
  /**
   * The clock difference the game is shown by. The game's own messages bring the one known then; any other can only take time off a turn
   * already on screen, never give it back: one heard late (it waited out a sleep, or the kept sample is old) reads as an earlier server.
   */
  private offset = 0;
  private get url(): string {
    return `${wsBase()}/api/1v1/game/${this.code}/ws${this.watch ? "?watch=1" : ""}`;
  }
  private listeners = new Set<() => void>();

  readonly chat = new MatchChat({
    code: () => `1v1-${this.code}`,
    me: () => this.you,
    // The chat's messages as they are, only `to` left off (a 1 v 1 has no teams). (Nov 25: this copied the fields by name and so dropped
    // the typed text and the typed-chat opt-in added on Nov 7: a typed "hello" went as an empty line the server refused, silently.)
    send: (m: ClientMessage) => {
      if (m.t === "chat") {
        const { to: _to, ...line } = m;
        this.send(line);
      } else if (m.t === "chatPrefs") this.send(m);
    },
    emit: () => this.emit(),
    local: (t) => this.local(t),
    teams: () => false,
    picks: () => account().profile?.shop?.chat,
    // (Each side's account: a mute is by account, for every chat on this device.)
    uidOf: (id) => (id === "w" || id === "b" ? this.view?.players[id].uid : undefined),
    seats: () => ["w", "b"],
  });

  /** The start's lines: the game's chat itself (its relay and rules), the lines your profile picked. */
  readonly talk: DuelTalk = {
    lines: () => this.chat.picked().lines,
    // (As the chat's own quick lines, behind its field: a guest or chat's opt-in off can't send them.)
    canSay: (id, now) => talkLock() === null && this.chat.canSay(id, now),
    say: (id) => void (this.talk.canSay(id) && this.chat.say(id)),
    lock: talkLock,
    off: () => chatOff(),
    said: (since, now = Date.now()) => pawnLines(this.chat.lines(now), since),
  };

  /**
   * `watch`: only watching (the town's spectator view, Nov 27: `/ws?watch=1`): anyone's game, heard as both players hear it; nothing
   * here is ever sent to it but the hello (the server answers nothing else from a watcher).
   */
  constructor(
    readonly code: string,
    readonly watch = false,
    /** Opened at its own address (a reload, the app opened again), not found by a search just now. */
    readonly back = false,
  ) {}

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  private local(t: number): number {
    return t - this.offset;
  }

  connect() {
    this.link.connect();
  }

  /** Page switches while it's your move (fair play's case page only, never scored, nothing shown: Dec 1): the ply, and how many. */
  private awayPly = -1;
  private awayN = 0;

  private notePageSwitch() {
    const v = this.view;
    if (document.visibilityState === "hidden" && !this.watch && v && v.phase === "play" && !v.end && sideOf(v.moves) === this.you) {
      if (this.awayPly !== v.moves.length) {
        this.awayPly = v.moves.length;
        this.awayN = 0;
      }
      this.awayN++;
    }
  }

  /** Kept on this device from its first word to its end (keptDuel). Once: a resign on its way isn't undone by the next word. */
  private kept = false;
  /** The welcome has said which side is yours. (The second to connect hears the game first: until then `you` is only a guess.) */
  private seated = false;
  private keepSeat() {
    const v = this.view;
    if (this.watch || !v || !this.seated) return;
    if (v.end || v.phase === "over") return forgetDuel(this.code);
    if (this.kept) return;
    this.kept = true;
    try {
      localStorage.setItem(CURRENT_KEY, JSON.stringify({ code: this.code, uid: v.players[this.you].uid }));
    } catch {
      // No storage: no way back from the front page.
    }
  }

  private goneNow(why: string | (() => string)) {
    if (!this.watch) forgetDuel(this.code);
    // (A finished game keeps its result on screen; only a game that never showed says it's gone.)
    if (!this.view?.end) this.gone = why;
    this.dispose();
    this.emit();
  }

  dispose() {
    // (Left an aborted game before its outcome came, e.g. Abort then Home at once: a dodge may still be on its way to being recorded,
    // so your profile, home's note and line, is read again a moment later.)
    if (!this.watch && this.view?.end?.result === "aborted" && !this.outcome) setTimeout(() => void refreshProfile().catch(() => undefined), 2000);
    if (this.asked?.t === "resign" && !this.link.open && !this.link.closed) partingWord(this.url, { t: "hello", v: DUEL_PROTOCOL }, this.asked);
    this.chat.dispose();
    this.link.dispose();
  }

  private send(msg: DuelClientMessage) {
    if (this.watch && msg.t !== "hello") return;
    this.link.send(msg);
  }

  /**
   * The server's view, in this device's time: turned as it's read, by the clock difference known now (`offset`), so a slow first message's wrong times
   * are put right by the next quicker one (Dec 30). The same object until the game or the difference changes.
   */
  private localView(): DuelView | null {
    const g = this.view;
    const offset = this.offset;
    if (this.shown?.of === g && this.shown.offset === offset) return this.shown.view;
    const l = <T extends number | null>(t: T) => (t === null ? t : this.local(t)) as T;
    const view = g && {
      ...g,
      versusAt: l(g.versusAt),
      voteAt: l(g.voteAt),
      voteEndsAt: l(g.voteEndsAt),
      startsAt: l(g.startsAt),
      turnAt: l(g.turnAt),
      firstMoveBy: l(g.firstMoveBy),
      end: g.end && { ...g.end, at: l(g.end.at) },
    };
    this.shown = { of: g, offset, view };
    return view;
  }
  private shown: { of: DuelView | null; offset: number; view: DuelView | null } | null = null;

  private onMessage(msg: DuelServerMessage) {
    if (msg.t === "welcome" || msg.t === "game" || msg.t === "moveNo") this.done = false;
    if (typeof msg.now === "number") {
      this.clock.heard(msg.now, Date.now());
      const game = msg.t === "welcome" || msg.t === "game" || msg.t === "move" || msg.t === "moveNo";
      this.offset = game ? this.clock.offset : Math.max(this.offset, this.clock.offset);
    }
    switch (msg.t) {
      case "welcome":
        this.you = msg.you;
        this.view = msg.game;
        this.seated = true;
        this.keepSeat();
        this.link.welcomed();
        // (The game comes before its chat, which waits for the database: the chat's panel is in its place from the start.)
        if (!this.watch) this.chat.open(ownedChatPacks(account().profile?.shop?.owned));
        this.chat.onWelcome();
        this.askAgain();
        // Back after a dropped socket with your move unanswered: sent again if the game is still waiting for it (the
        // server never plays a ply twice); dropped (below) if it was played meanwhile, or the game moved on.
        if (this.pendingMove && this.due(this.pendingMove)) this.sendMove();
        break;
      case "game":
        this.view = msg.game;
        this.keepSeat();
        break;
      case "picks":
        if (this.view) this.view = { ...this.view, picks: msg.picks };
        break;
      case "move": {
        const v = this.view;
        if (!v) break;
        const known = msg.ply < v.moves.length;
        this.view = {
          ...v,
          fen: msg.fen,
          moves: known ? v.moves.slice(0, msg.ply).concat(msg.uci) : [...v.moves, msg.uci],
          sans: known ? v.sans.slice(0, msg.ply).concat(msg.san) : [...v.sans, msg.san],
          ...(v.times && msg.took !== undefined ? { times: [...v.times.slice(0, msg.ply), msg.took] } : {}),
          clocks: msg.clocks,
          turnAt: msg.turnAt,
          running: msg.running,
          firstMoveBy: msg.firstMoveBy,
          drawOffer: msg.drawOffer,
          canOffer: msg.canOffer,
        };
        this.done = endsGame(msg.fen, this.view.moves);
        break;
      }
      case "moveNo":
        crumb(`1v1 move refused: ${msg.reason}`);
        this.view = msg.game;
        this.pendingMove = null;
        break;
      case "draw":
        if (this.view) this.view = { ...this.view, drawOffer: msg.drawOffer, canOffer: msg.canOffer };
        break;
      case "presence":
        if (this.view) this.view = { ...this.view, connected: msg.connected };
        break;
      case "outcome":
        this.outcome = msg.outcome;
        // (Fair play's check: this device scores the finished game's positions in the background; duel-judge.ts.)
        if (msg.outcome.judge && this.view) judgeDuel(msg.outcome.judge, this.view.moves);
        // (Your own game recorded: your profile again, so your rank, XP and coins (home, the search's pill, the profile, the next end
        // page's still rank) are the server's at once, not the copy from before the game (Eric, Dec 17: Paragon V on the end page, "Gold I
        // – 24" on the search until a reload). A dodge's or a leave's mark (ranked's leave rules) comes with it.)
        if (!this.watch) void refreshProfile().catch(() => undefined);
        break;
      case "chat":
        this.chat.onLine(msg.line);
        if (msg.note) this.chat.notice(fromServer(msg.note));
        break;
      case "chatLog":
        this.chat.onLog(msg.lines, msg.packs);
        break;
      case "chatNo":
        this.chat.onRefused(msg.say, msg.reason, msg.retryAt, msg.block, msg.message);
        break;
      case "error":
        // An app on an older protocol: reload once for the new one (twice in a minute: say so instead).
        if (msg.reload && reloadOnce()) return;
        this.gone = fromServer(msg.message);
        this.link.end();
        break;
      case "closed":
        this.link.end();
        break;
    }
    // (Your waiting move's ply answered, or the game moved on without it (a refusal, its end, a sync): no longer waiting.)
    if (this.pendingMove && !this.due(this.pendingMove)) this.pendingMove = null;
    this.keepPick();
    if (this.asked && !this.stands(this.asked)) this.asked = null;
    this.emit();
  }

  /** Your pick over a word of the server's from before it had it; forgotten once the server shows it, or the vote is over. */
  private keepPick() {
    const v = this.view;
    if (!v || !this.myPick) return;
    if (v.end || v.control || v.picks[this.you] === this.myPick) this.myPick = null;
    else this.view = { ...v, picks: { ...v.picks, [this.you]: this.myPick } };
  }

  /** Whether what you asked for still applies to the server's game: not yet done, and nothing has moved on from it. */
  private stands(a: NonNullable<NetDuel["asked"]>): boolean {
    const v = this.view;
    if (!v || v.end) return false;
    if (a.t === "resign") return true;
    if (v.moves.length !== a.ply) return false;
    return a.answer ? v.drawOffer === other(this.you) : v.drawOffer === null && v.canOffer[this.you];
  }

  /** Welcomed back: what you pressed as the connection dropped, again (your move goes after it: the welcome). */
  private askAgain() {
    const v = this.view!;
    if (this.myPick && v.phase === "vote" && v.picks[this.you] !== this.myPick) this.send({ t: "pick", zone: this.myPick });
    if (!this.asked || !this.stands(this.asked)) return;
    if (this.asked.t === "resign") this.send(this.asked);
    else this.sendDraw(this.asked.t, this.asked.answer);
  }

  /** Whether the server's game still waits for your move at this ply. */
  private due(p: { ply: number }): boolean {
    const v = this.view;
    return !!v && v.phase === "play" && !v.end && v.moves.length === p.ply;
  }

  snapshot(): DuelSnapshot {
    const v = this.localView();
    const you = this.you;
    const fallback: DuelSide = { uid: null, name: "…", look: null, rank: rankView(null) };
    // (The versus moment ends at the vote's opening by the clock: the server sends nothing then.)
    // (The vote closes by the clock too: past its close with the server's word not in yet (its alarm late on a busy server, which
    // once skipped the "Timer" line: it went straight from the vote to play, Nov 28), the line shows from the picks, as the server
    // closes it; its own overlay or play takes over when it comes.)
    const closed = v?.phase === "vote" && v.voteEndsAt !== null && Date.now() >= v.voteEndsAt ? votedControl(v.picks.w, v.picks.b) : null;
    const phase: DuelGamePhase = closed ? "overlay" : v && this.done ? "over" : v ? (v.phase === "versus" && v.voteAt !== null && Date.now() >= v.voteAt ? "vote" : v.phase) : "waiting";
    // (Your move waiting on the server: drawn on the board, and the other side's draw offer lapsed with it, as the server will say.)
    const p = this.pendingMove && this.due(this.pendingMove) ? this.pendingMove : null;
    return {
      code: this.code,
      bot: false,
      you,
      phase,
      // (The test ladder's bot has no account: no profile to open from its name.)
      players: v ? { w: seatOf(v.players.w), b: seatOf(v.players.b) } : { w: you === "w" ? yourSide() : fallback, b: you === "b" ? yourSide() : fallback },
      versusAt: v?.versusAt ?? null,
      voteAt: v?.voteAt ?? null,
      voteEndsAt: v?.voteEndsAt ?? null,
      picks: v?.picks ?? { w: null, b: null },
      control: closed ? closed.id : (v?.control ?? null),
      clock: closed ? { baseSeconds: closed.baseSeconds, incrementSeconds: closed.incrementSeconds } : (v?.clock ?? null),
      // (Closed by the clock, the server's word not in yet: play starts after the result and the countdown, as the server will say.)
      startsAt: closed && v?.voteEndsAt != null ? duelStartsAt(v.voteEndsAt) : (v?.startsAt ?? null),
      fen: p?.fen ?? v?.fen ?? "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      moves: v?.moves ?? [],
      sans: v?.sans ?? [],
      ...(v?.times ? { times: v.times } : {}),
      lastMove: p?.uci ?? v?.moves.at(-1) ?? null,
      clocks: v?.clocks ?? { w: 0, b: 0 },
      turnAt: v?.turnAt ?? Date.now(),
      running: v?.running ?? false,
      firstMoveBy: v?.firstMoveBy ?? null,
      drawOffer: p && v?.drawOffer !== you ? null : (v?.drawOffer ?? null),
      canOffer: v?.canOffer ?? { w: false, b: false },
      connected: v?.connected ?? { w: false, b: false },
      end: v?.end ?? null,
      ...(v?.left ? { left: v.left } : {}),
      ...(v?.event ? { event: v.event } : {}),
      ...(v?.testLadder ? { testLadder: v.testLadder } : {}),
      outcome: this.outcome,
      gone: typeof this.gone === "function" ? this.gone() : this.gone,
      ...(p ? { pending: { move: p.uci, at: p.at } } : {}),
      // (Only once the game is on screen: before the first welcome the stage shows, waiting.)
      ...(v && this.link.downShown ? { reconnecting: true } : {}),
      ...(!v && this.back ? { back: true } : {}),
    };
  }

  pick(zone: DuelZone) {
    const v = this.view;
    if (!v || this.snapshot().phase !== "vote") return;
    // (Shown at once; the server's "picks" confirms it.)
    this.myPick = zone;
    this.view = { ...v, picks: { ...v.picks, [this.you]: zone } };
    this.send({ t: "pick", zone });
    this.emit();
  }

  move(uci: string) {
    const v = this.view;
    if (!v || v.phase !== "play" || v.end || sideOf(v.moves) !== this.you || this.pendingMove) return;
    let fen: string;
    try {
      fen = applyMove(v.fen, uci);
    } catch {
      return;
    }
    // Your move on the board at once, as waiting (F04, Dec 17: it was drawn as played, your clock stopped, while a dropped socket kept
    // it from the server): the server still has you to move, so your clock runs on until its answer, which plays it with its own numbers.
    this.pendingMove = { uci, ply: v.moves.length, fen, at: Date.now(), misses: 0 };
    crumb(`1v1 move ${uci}`);
    this.sendMove();
    this.emit();
  }

  /** Your waiting move to the server (again after a reconnect): its ply, so it's never played twice; and fair play's page switches. */
  private sendMove() {
    const p = this.pendingMove;
    if (!p) return;
    const away = this.awayPly === p.ply ? this.awayN : 0;
    this.send({ t: "move", uci: p.uci, ply: p.ply, ...(away ? { away } : {}) });
    // (Its answer waited for, your clock running. None the first time, on a living line: said again on this same socket, whose second copy the
    // server ignores. None again: the link is made again, which says it again.)
    this.link.ask(() => {
      if (this.pendingMove !== p || !this.due(p)) return false;
      if (++p.misses > 1) return true;
      this.sendMove();
      return false;
    }, p.misses);
  }

  resign() {
    forgetDuel(this.code);
    this.asked = { t: "resign" };
    this.send(this.asked);
    this.link.ask();
  }

  draw() {
    this.askDraw("draw");
  }

  drawNo() {
    this.askDraw("drawNo");
  }

  private askDraw(t: "draw" | "drawNo") {
    const v = this.view;
    if (this.asked?.t !== "resign") this.asked = v && { t, ply: v.moves.length, answer: v.drawOffer === other(this.you) };
    this.sendDraw(t, v?.drawOffer === other(this.you));
    this.link.ask();
  }

  /** `answer`: it answers their offer, so an accept is only ever that: one that comes after the offer lapsed isn't a new offer of yours. */
  private sendDraw(t: "draw" | "drawNo", answer: boolean) {
    this.send(t === "draw" && answer ? { t, accept: true } : { t });
  }

  testEnd(win: boolean) {
    this.send({ t: win ? "testWin" : "testLose" });
  }
}

/**
 * The 1 v 1 this device is playing (its code, and whose account it is), so opening the app at its front page goes back into it, as a
 * 50 v 50 and Squads do: kept from the moment both players are in, forgotten once it's over, resigned or gone, or as you join another game.
 */
const CURRENT_KEY = "brc.1v1.current";
export function keptDuel(): { code: string; uid: string | null } | null {
  try {
    const kept = JSON.parse(localStorage.getItem(CURRENT_KEY) ?? "null") as { code: string; uid: string | null } | null;
    return kept && /^[A-Z2-9]{5}$/.test(kept.code) ? kept : null;
  } catch {
    return null;
  }
}
/** `code`: only that game (another one may have begun since). */
export function forgetDuel(code?: string): void {
  try {
    if (!code || keptDuel()?.code === code) localStorage.removeItem(CURRENT_KEY);
  } catch {
    // No storage: nothing was kept.
  }
}

/** A seat as the screens show it: the test ladder's bot (TEST_LADDER.botId, no account) with no profile behind its name. */
const seatOf = (p: DuelSide): DuelSide => (p.uid === TEST_LADDER.botId ? { ...p, uid: null } : { ...p });

/** Reloads the page for a new app, unless it did so in the last minute (then false: a loop helps nobody). */
export function reloadOnce(): boolean {
  const key = "brc.duelReloadAt";
  try {
    const at = Number(sessionStorage.getItem(key));
    if (Number.isFinite(at) && Date.now() - at < 60_000) return false;
    sessionStorage.setItem(key, String(Date.now()));
  } catch {
    return false;
  }
  pageLocation().reload();
  return true;
}

/** GET /api/1v1/game/CODE: whether a game is still open; null when it can't tell (offline, or an answer that doesn't say, like a passing error's). */
export async function duelStatus(code: string): Promise<{ open: boolean; phase?: string; message?: string } | null> {
  try {
    const res = await fetch(`/api/1v1/game/${code}`, { signal: AbortSignal.timeout(5000) });
    const body = (await res.json()) as { open: boolean; phase?: string; message?: string };
    return typeof body.open === "boolean" ? body : null;
  } catch {
    return null;
  }
}

// ---------------- The bot game ----------------

/** The bot's own random draws (a pick, its thinking time). */
const rnd = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

/**
 * The unranked bot game (the queue's "Play a bot (unranked)"): played on this device by the game's own rules, against
 * Maia at your hidden rating (the bosses' human-like engine, its own draw from its likeliest moves), or, while Maia loads or if it can't
 * load here, the bots' stand-in (BOT_STAND_IN). The same vote and
 * board as a ranked game; no chat, no rank, no coins, nothing recorded. The start's lines are kept on this device (`talk`).
 */
export class BotDuel implements DuelSession {
  readonly chat = null;
  /** The start's lines, on this device (no chat): yours from your picks, within QUICK_CHAT's limits; the bot's greeting. */
  private spoken: PawnLine[] = [];
  private sent: ChatSent = noChatSent();
  private greeted = false;
  readonly talk: DuelTalk = {
    lines: () => chatSays(chatPicks(account().profile?.shop?.chat, account().profile?.shop?.owned).lines),
    canSay: (id, now = Date.now()) => talkLock() === null && !chatOff() && this.talk.lines().some((l) => l.id === id) && chatCheck(this.sent, id, now).ok,
    say: (id) => {
      const now = Date.now();
      if (this.disposed || !this.talk.canSay(id, now)) return;
      this.sent = chatSent(this.sent, id, now);
      this.speak(this.you, id, now);
    },
    lock: talkLock,
    off: () => chatOff(),
    said: (since, now = Date.now()) => this.spoken.filter((l) => l.at >= since && l.at <= now),
  };
  private state: DuelState;
  private readonly players: Record<Color, DuelSide>;
  private readonly you: Color;
  private readonly versusAt: number;
  private listeners = new Set<() => void>();
  private ticker: ReturnType<typeof setInterval> | null = null;
  private thinking: number | null = null;
  private maia: HumanUciEngine | null = null;
  private disposed = false;
  /** When this page last looked at the game, and when it last came back from a sleep (`wake`). */
  private seenAt = Date.now();
  private awakeSince = 0;
  /** An extra check holds the game (checks-run.ts): since when the clocks stand, and how long the bot thinks meanwhile (null: it waits). */
  private held: { at: number; think: readonly [number, number] | null } | null = null;
  /** A town bot's game: Maia's loading step (Boss alone's: this device's Stockfish paused, Maia loaded alone). */
  private gate: MaiaGate | null = null;
  private readonly town: TownBotGame | null;
  /**
   * Your draw offer the bot will answer (RANKED_1V1.bot.draw): at `at` (a person's moment), from its Stockfish's look at the position if
   * that's back by then (`expected`, the bot's), else from the material. The ticker answers it, so an offer standing is always answered.
   */
  private offer: { ply: number; at: number; expected: number | null } | null = null;

  /**
   * `town`: a game with a town bot (docs/areas/town-square.md, "The bots and playing them"): its name and look, its
   * rating on its pill (the number alone: "Tempo Tess (bot)" and "Rating 1400" don't fit a phone's strip together); no
   * versus moment; Maia's loading step first, as Boss alone's (the same rule for who may run it, the same Stockfish
   * fallback), then the vote and the game as the bot game's.
   */
  constructor(
    private readonly rating: number,
    town: TownBotGame | null = null,
    /** The bench's (bench/bench-duel.ts): your color, and a time control with no vote. */
    private readonly preset: { you: Color; control: string } | null = null,
  ) {
    const now = Date.now();
    this.town = town;
    this.you = preset?.you ?? (Math.random() < 0.5 ? "w" : "b");
    const look = town ? town.look : botLook(`bot-${Math.floor(Math.random() * 1e9)}`).look;
    const bot: DuelSide = { uid: null, name: town?.name ?? "Bot", look, rank: { ...rankView(null), placement: null, tier: "Bot", label: town ? String(rating) : "Unranked" }, bot: true, ...(town?.face ? { face: town.face } : {}) };
    // (A town game is casual: your pill says so, not your 1 v 1 rank.)
    const me = town ? { ...yourSide(), rank: { ...rankView(null), placement: null, tier: "Casual", label: "Casual" } } : yourSide();
    this.players = this.you === "w" ? { w: me, b: bot } : { w: bot, b: me };
    this.versusAt = now;
    this.ticker = setInterval(() => this.tick(), 100);
    const maia = maiaAllowed() && rating >= RANKED_1V1.bot.maiaMin && rating <= RANKED_1V1.bot.maiaMax;
    if (!town) {
      this.state = this.begin(now + RANKED_1V1.versusMs);
      // Maia loads during the versus moment and the vote (from the service worker's cache after the first time).
      if (maia) this.maia = startMaia(BOSS_BRAIN.loadTimeoutMs);
      return;
    }
    // A town bot: its game waits (no vote yet) while Maia loads alone, at most BOSS_BRAIN.loadGateMs; then the vote.
    this.state = newDuel(Infinity);
    if (!maia || typeof Worker === "undefined") {
      this.state = this.begin(now);
      return;
    }
    prefetchMaia();
    const gate = new MaiaGate({
      start: (after) => (this.maia = startMaia(BOSS_BRAIN.loadTimeoutMs, after)),
      pause: (until) => pauseEngines(until, () => this.dropMaia(), BOSS_BRAIN.stockfishBackMs),
      gateMs: BOSS_BRAIN.loadGateMs,
    });
    this.gate = gate;
    void gate.done.then(() => {
      if (this.gate !== gate) return;
      this.gate = null;
      if (this.disposed || this.state.end) return;
      this.set(this.begin(Date.now()));
    });
  }

  /** A new game whose vote opens at `voteAt`, and the bot's pick in it: a zone at random, as a resident's (RESIDENTS.duel.pickMs) into the vote. */
  private begin(voteAt: number): DuelState {
    const test = Number(testParams().get("clock"));
    const zones: DuelZone[] = ["bullet", "blitz", "rapid"];
    setTimeout(() => this.botPick(zones[Math.floor(Math.random() * 3)]!), voteAt - Date.now() + rnd(RESIDENTS.duel.pickMs[0], RESIDENTS.duel.pickMs[1]));
    return newDuel(voteAt, { testSeconds: Number.isFinite(test) && test > 0 ? test : null, ...(this.preset ? { fixed: this.preset.control } : {}) });
  }

  /** This device's Stockfish didn't answer again beside Maia (short of memory): Maia goes, the bot plays Stockfish. */
  private dropMaia() {
    this.maia?.close();
    this.maia = null;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  private get botColor(): Color {
    return other(this.you);
  }

  private set(next: DuelState) {
    const changed = next !== this.state;
    this.state = next;
    if (changed) this.emit();
  }

  private speak(from: Color, id: string, at: number) {
    const say = chatSay(id);
    if (!say) return;
    this.spoken = [...this.spoken, { key: String(this.spoken.length + 1), from, text: sayWords(say), at }].slice(-QUICK_CHAT.feedSize);
    this.emit();
  }

  /** In the start (the vote's result and the countdown), now and then the bot greets from its pawn, as a resident does (RANKED_1V1.bot.greetMs). */
  private greet() {
    if (this.greeted) return;
    this.greeted = true;
    if (Math.random() >= QUICK_CHAT.botStartChance) return;
    const line = Math.random() < 0.5 ? "good-luck" : "have-fun";
    setTimeout(() => !this.disposed && !this.state.end && this.speak(this.botColor, line, Date.now()), rnd(RANKED_1V1.bot.greetMs[0], RANKED_1V1.bot.greetMs[1]));
  }

  /**
   * The time, for everything that acts on the game. The page may have slept since the last look (a locked phone, another tab): the bot
   * couldn't think meanwhile, so on its turn that time is taken off its clock (and its first move's window). On your turn your clock ran on.
   */
  private wake(): number {
    const now = Date.now();
    const from = this.seenAt;
    this.seenAt = now;
    // (Held: no time passes in the game.)
    if (this.held) return this.held.at;
    if (now - from <= RANKED_1V1.bot.sleptMs || this.state.end) return now;
    this.awakeSince = now;
    // (Slept through the start: each step at its own time, so the bot's first move is still to come.)
    let s = this.state;
    while (s.phase !== "play" && (nextDeadline(s) ?? Infinity) <= now) s = tick(s, nextDeadline(s)!);
    if (s.phase === "play" && sideOf(s.moves) === this.botColor) s = { ...s, turnAt: s.turnAt + now - Math.max(s.turnAt, from) };
    this.set(s);
    return now;
  }

  /** Both clocks stand from now (an extra check, on your turn): `think`, the bot may answer moves, this fast; null, it waits. */
  hold(think: readonly [number, number] | null = null) {
    this.held = { at: this.held?.at ?? this.wake(), think };
    this.emit();
  }

  /** The clocks go on as they stood. `cost`: this much off yours (ms), never below `floor`, and nothing if you have less already. */
  release(cost = 0, floor = 0) {
    const held = this.held;
    if (!held) return;
    this.held = null;
    const now = (this.seenAt = Date.now());
    const s = this.state;
    if (s.end) return;
    const left = clockLeft(s, this.you, held.at);
    const clocks = { ...s.clocks, [this.you]: s.clocks[this.you] - Math.max(0, Math.min(cost, left - floor)) };
    this.set({ ...s, clocks, turnAt: s.turnAt + now - held.at });
  }

  /** One thing done in the game, by either side: the time first, as a sleep moves the turn on, then on the game as that leaves it. */
  private act(does: (s: DuelState, now: number) => Acted): boolean {
    const now = this.wake();
    const r = does(this.state, now);
    if (r.ok) this.set(r.state);
    return r.ok;
  }

  private botPick(zone: DuelZone) {
    if (!this.disposed) this.act((s, now) => castPick(s, this.botColor, zone, now));
  }

  private tick() {
    if (this.disposed) return;
    const now = this.wake();
    const before = this.state;
    const next = tick(before, now);
    if (next.phase !== before.phase || next.end !== before.end) this.set(next);
    else this.state = next;
    if (this.state.end) return this.stopTicker();
    if (this.state.phase === "overlay") this.greet();
    this.answerOffer(now);
    if (this.state.end) return this.stopTicker();
    if (this.state.phase === "play" && sideOf(this.state.moves) === this.botColor && this.thinking !== this.state.moves.length && (!this.held || this.held.think)) void this.think(this.state.moves.length);
  }

  private stopTicker() {
    if (this.ticker) clearInterval(this.ticker);
    this.ticker = null;
    this.gate?.stop();
    this.gate = null;
    this.maia?.close();
    this.maia = null;
  }

  /** The bot's move at this ply: an engine's, after a think that fits its clock. */
  private async think(ply: number) {
    this.thinking = ply;
    const s = this.state;
    const started = Date.now();
    const [lo, hi] = this.held?.think ?? RANKED_1V1.bot.thinkMs;
    const left = clocksRun(s) ? s.clocks[this.botColor] : RANKED_1V1.firstMoveSeconds * 1000;
    const think = Math.max(200, Math.min(rnd(lo, hi), left * RANKED_1V1.bot.clockShare));
    // An engine that errs or hangs (a paused or broken worker) never leaves the bot sitting: past `stallMs` it plays a legal move at
    // random, as a resident does while Maia is down. (A sleep of the page isn't the engine's: it gets `stallMs` again from there.)
    let gaveUp: ReturnType<typeof setTimeout> | undefined;
    const stalled = new Promise<null>((r) => {
      const giveUp = () => {
        const more = this.awakeSince + RANKED_1V1.bot.stallMs - this.wake();
        if (more > 0) gaveUp = setTimeout(giveUp, more);
        else r(null);
      };
      gaveUp = setTimeout(giveUp, think + RANKED_1V1.bot.stallMs);
    });
    let move = await Promise.race([this.engineMove(s.fen, think).catch(() => null), stalled]);
    clearTimeout(gaveUp);
    const legal = legalMoves(s.fen);
    if (!move || !legal.includes(move)) move = legal[Math.floor(Math.random() * legal.length)] ?? null;
    const wait = think - (Date.now() - started);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (this.disposed || this.state.moves.length !== ply || this.state.end || !move) return;
    this.act((s, now) => playMove(s, this.botColor, move, now));
  }

  /**
   * Maia's own draw at the bot's rating when she's ready and answers in time (its think, or a boss's wait for her if that's longer), so she
   * takes over from the next move once she's loaded. Else the bots' stand-in (botStandIn), up to BOT_STAND_IN.upTo,
   * and Stockfish at that strength above it.
   */
  protected async engineMove(fen: string, budgetMs: number): Promise<string> {
    const m = this.maia;
    if (m?.ready()) {
      const asked = m.candidates(fen, Math.round(this.rating), null, { temperature: BOSS_BRAIN.temperature, topP: BOSS_BRAIN.topP, multipv: BOSS_BRAIN.multipv }).catch(() => null);
      const late = new Promise<null>((r) => setTimeout(() => r(null), Math.max(budgetMs, BOSS_BRAIN.timeoutMs)));
      const a = await Promise.race([asked, late]);
      if (a?.best) return a.best;
    }
    const engine = await ownEngine();
    const { upTo, looks, nodes } = BOT_STAND_IN;
    if (this.rating <= upTo) return botStandIn(fen, await engine.topMovesAt(fen, looks, nodes), this.rating, Math.random);
    return engine.playAtElo(fen, Math.max(ENGINE_MIN_ELO, Math.min(ENGINE_MAX_ELO, this.rating)), undefined, Math.max(150, budgetMs * 0.8));
  }

  snapshot(): DuelSnapshot {
    const s = this.state;
    const now = Date.now();
    const ctl = s.control ? gameControl(s) : null;
    const loading = !!this.town && !s.end && s.voteAt === Infinity;
    const phase: DuelGamePhase = s.end ? "over" : loading ? "vote" : s.phase === "vote" && now < s.voteAt ? "versus" : s.phase;
    return {
      code: null,
      bot: true,
      you: this.you,
      phase,
      players: this.players,
      versusAt: this.versusAt,
      voteAt: s.voteAt,
      voteEndsAt: s.voteEndsAt,
      picks: s.picks,
      control: s.control,
      clock: ctl ? { baseSeconds: ctl.baseSeconds, incrementSeconds: ctl.incrementSeconds } : null,
      startsAt: s.startsAt,
      fen: s.fen,
      moves: s.moves,
      sans: s.sans,
      times: s.times,
      lastMove: s.moves.at(-1) ?? null,
      clocks: this.held ? { w: clockLeft(s, "w", this.held.at), b: clockLeft(s, "b", this.held.at) } : s.clocks,
      turnAt: this.held ? now : s.turnAt,
      running: clocksRun(s) && !this.held,
      firstMoveBy: firstMoveBy(s),
      drawOffer: s.drawOffer,
      canOffer: { w: canOfferDraw(s, "w"), b: canOfferDraw(s, "b") },
      connected: { w: true, b: true },
      end: s.end,
      outcome: s.end ? { change: null, coins: 0 } : null,
      gone: null,
      loading,
      town: !!this.town,
    };
  }

  pick(zone: DuelZone) {
    this.act((s, now) => castPick(s, this.you, zone, now));
  }

  move(uci: string) {
    if (!this.act((s, now) => playMove(s, this.you, uci, now))) this.emit();
  }

  resign() {
    this.act((s, now) => resignGame(s, this.you, now));
  }

  /** Your draw offer: the bot looks at the position now and answers it a moment later (`answerOffer`, from the ticker). */
  draw() {
    if (!this.act((s, now) => offerDraw(s, this.you, now))) return;
    const s = this.state;
    const [lo, hi] = RANKED_1V1.bot.draw.answerMs;
    const offer = { ply: s.moves.length, at: Date.now() + rnd(lo, hi), expected: null as number | null };
    this.offer = offer;
    const fen = s.fen;
    const botToMove = sideOf(s.moves) === this.botColor;
    void ownEngine()
      .then((e) => e.topMovesAt(fen, 1, RANKED_1V1.bot.draw.evalNodes))
      .then(([best]) => {
        if (best && this.offer === offer) offer.expected = botToMove ? best.expected : 1 - best.expected;
      })
      .catch(() => undefined);
  }

  /** The bot's answer to your offer once its moment has come (RANKED_1V1.bot.draw, botTakesDraw); an offer gone meanwhile is forgotten. */
  private answerOffer(now: number) {
    const o = this.offer;
    if (!o) return;
    if (this.state.drawOffer !== this.you || this.state.phase !== "play") {
      this.offer = null;
      return;
    }
    if (now < o.at) return;
    this.offer = null;
    const take = botTakesDraw({ fen: this.state.fen, bot: this.botColor, ply: this.state.moves.length, expected: o.expected });
    const answer = take ? offerDraw(this.state, this.botColor, now) : declineDraw(this.state, this.botColor, now);
    if (answer.ok) this.set(answer.state);
  }

  drawNo() {
    this.act((s, now) => declineDraw(s, this.you, now));
  }

  dispose() {
    this.disposed = true;
    this.stopTicker();
  }
}

/** A town bot's game: the bot's name ("Tempo Tess (bot)") and its crate items, or a sidekick's face (an image's address). */
export interface TownBotGame {
  name: string;
  look: ItemLook | null;
  face?: string | null;
}

// ---------------- The queue ----------------

export type DuelQueueState =
  /** `delayUntil`: ranked's delayed queue (L1): the server pairs this search from then on (missing: now). */
  /** `lost`: the last ask got no answer (offline, the server silent): the search goes on, and the stage says "Reconnecting…" till one does. */
  | { kind: "searching"; since: number; delayUntil?: number; lost?: boolean }
  /** Refused: resting (the kill switch), signing in needed, banned, or an error; `message` says so. `ended`: a friend's invite came to nothing. */
  | { kind: "refused"; message: string; ended?: InviteEnd; banned?: boolean; signIn?: boolean }
  /** `back`: Auto chess's game you were already in. */
  | { kind: "found"; code: string; back?: boolean }
  | { kind: "cancelled" };

/** Refused with a line of ours, read as it's drawn: the 1 v 1's words may still be loading when it comes. */
const refusedAs = (key: Key, why: { ended?: InviteEnd; banned?: boolean; signIn?: boolean } = {}): DuelQueueState => ({
  kind: "refused",
  ...why,
  get message() {
    return t(key);
  },
});

/** Where a search in progress is kept for this tab (sessionStorage), so a reload carries on with it. */
const SAVED_QUEUE_KEY = "brc.duelQueue";
/** A saved search older than this (no ask since) is dropped: the server forgets an unasked ticket long before. */
const SAVED_QUEUE_MS = 2 * 60_000;

/** A search in progress, as saved: its ticket, when it began, its test switches, and when it last asked. */
interface SavedQueue {
  ticket: string | null;
  since: number;
  at: number;
  test: Record<string, string>;
}

/** The search this tab was in before a reload (null: none, or too old). */
export function savedDuelQueue(): SavedQueue | null {
  try {
    const raw = sessionStorage.getItem(SAVED_QUEUE_KEY);
    const q = raw ? (JSON.parse(raw) as SavedQueue) : null;
    return q && typeof q.since === "number" && typeof q.at === "number" && Date.now() - q.at < SAVED_QUEUE_MS ? q : null;
  } catch {
    return null;
  }
}

function saveQueue(q: SavedQueue | null) {
  try {
    if (q) sessionStorage.setItem(SAVED_QUEUE_KEY, JSON.stringify(q));
    else sessionStorage.removeItem(SAVED_QUEUE_KEY);
  } catch {
    // No storage: a reload ends the search (the server forgets its ticket).
  }
}

/** This opening of the app, and its searches so far: each search's own id, for its cancel (server queue.ts SearchId). */
const TAB = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
let searches = 0;

/**
 * The 1 v 1 queue: asks the server for an opponent (POST /api/1v1/play) and asks again at once with its ticket (each
 * ask waits up to a few seconds on the server) until it's paired, or busy (asks again when told); a ticket the server
 * no longer knows (`expired`) is dropped and it asks afresh. Cancel stops it and tells the server (a pairing made
 * that very moment is called off there). It belongs to the app, not to a screen: it keeps asking while you browse the
 * shop or a profile (docs/areas/ranked.md, "Browsing while queued"), and a reload carries on with it (`savedDuelQueue`).
 */
export class DuelQueue {
  state: DuelQueueState;
  /** Your hidden rating, rounded (the first answer's): the bot game's strength. */
  botRating: number | null = null;
  /** "Keep waiting" was picked: no more "Expanding the search" for this search. */
  keepWaiting = false;
  /** When "Expanding the search" is due (RANKED_1V1.fewPlayersSeconds after the search began; `?fewAfter=`). */
  readonly fewAt: number;
  private ticket: string | null;
  /** Which search this is: a cancel names it, so a late one never ends the game of a search begun since. */
  private readonly search = `${TAB}-${++searches}`;
  /** Test switches, read once (the address changes as you browse): a pool of its own, each side's clock. */
  private readonly test: Record<string, string>;
  private stopped = false;
  /** How many more times in a row a failing server is asked again. */
  private retries: number = RANKED_1V1.searchRetries;
  private listeners = new Set<() => void>();

  /**
   * `resume`: carry on with a search saved before a reload (its ticket, its wait). `town`: begun at a town's park table (Nov 27): the
   * first ask says so (`town=1`), and once paired the town seats the pair at that table (server live-hub.ts townMatch).
   * `game`: Auto chess's queue is asked the same way (`/api/autochess/`); its search is its start screen's, and a reload ends it.
   * `invite`: a friend invited to Auto chess, by account, or the code of the invite accepted: a search for those two alone, which ends
   * with the invite (`refused`, `ended`).
   */
  constructor(
    resume?: SavedQueue | null,
    private readonly town = false,
    private readonly game: "1v1" | "autochess" = "1v1",
    private readonly invite?: { friend: string } | { invite: string },
  ) {
    const t = testParams();
    // (A resumed search keeps its own, where the test switches are allowed: the address may have lost them.)
    this.test = resume && testSwitchesAllowed() ? { ...resume.test } : {};
    if (!resume)
      for (const k of ["pool", "clock", "fewAfter", "quick"]) {
        // (The pool as App's and Squads' queues read it: kept after a mode switch or a left queue drops it from the address.)
        const v = k === "pool" ? queuePool() : t.get(k);
        if (v) this.test[k] = v;
      }
    this.ticket = resume?.ticket ?? null;
    const since = resume?.since ?? Date.now();
    this.state = { kind: "searching", since };
    const few = Number(this.test.fewAfter);
    this.fewAt = since + (Number.isFinite(few) && few > 0 ? few : RANKED_1V1.fewPlayersSeconds) * 1000;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  private set(s: DuelQueueState) {
    this.state = s;
    if (s.kind !== "searching" && this.game === "1v1") saveQueue(null);
    this.emit();
  }

  /** The test switches the server reads (`pool`, `clock`, Auto chess's `quick`), and the ticket. */
  private params(): string {
    const q = new URLSearchParams();
    for (const k of ["pool", "clock", "quick"]) if (this.test[k]) q.set(k, this.test[k]!);
    if (this.ticket) q.set("ticket", this.ticket);
    else {
      q.set("search", this.search);
      if (this.town) q.set("town", "1");
      for (const [k, v] of Object.entries(this.invite ?? {})) q.set(k, v);
    }
    const s = q.toString();
    return s ? `?${s}` : "";
  }

  private setLost(lost: boolean) {
    if (this.stopped || this.state.kind !== "searching" || !!this.state.lost === lost) return;
    const { lost: _, ...s } = this.state;
    this.set(lost ? { ...s, lost } : s);
  }

  /** Saved for a reload, after every ask. */
  private save() {
    if (this.stopped || this.state.kind !== "searching" || this.game !== "1v1") return;
    saveQueue({ ticket: this.ticket, since: this.state.since, at: Date.now(), test: this.test });
  }

  async start() {
    this.save();
    let limit = DUEL_LINK.askMs;
    while (!this.stopped) {
      let res: Response;
      let body: {
        code?: string;
        ticket?: string;
        searching?: boolean;
        busy?: boolean;
        retryMs?: number;
        botRating?: number;
        message?: string;
        banned?: boolean;
        expired?: boolean;
        delayMs?: number;
        back?: boolean;
        ended?: InviteEnd;
      };
      // (An ask lost on a change of network can hang for minutes, its opponent found and waiting: given up at `limit` and asked again at
      // once, each time with twice as long, so a slow server's answer still gets through. A canceled search's ask is waited for: its
      // ticket is canceled too, below.)
      const ask = new AbortController();
      const timer = setTimeout(() => this.stopped || ask.abort(), limit);
      try {
        res = await fetch(`/api/${this.game}/play${this.params()}`, { method: "POST", signal: ask.signal });
        // (A good answer that isn't ours, such as a Wi-Fi sign-in page's, is a lost ask: asked again after the wait below, never at once.)
        body = await res.json().catch((e: unknown) => {
          if (ask.signal.aborted || res.ok) throw e;
          return {};
        });
        if (!body || (res.ok && !(body.code || body.searching || body.busy || body.expired || body.ended))) throw new Error("not an answer");
        limit = DUEL_LINK.askMs;
      } catch {
        this.setLost(true);
        if (ask.signal.aborted) limit = Math.min(limit * 2, DUEL_LINK.askMaxMs);
        else await new Promise((r) => setTimeout(r, 2000));
        continue;
      } finally {
        clearTimeout(timer);
      }
      this.setLost(false);
      if (this.stopped) {
        // Cancelled while this ask was out, before any ticket was known (the first ask): the server made one, so it's
        // told now; otherwise that ticket would wait in the queue to be paired with someone who has gone.
        if (this.state.kind === "cancelled" && !this.ticket && body.ticket) this.tellCancel(body.ticket);
        return;
      }
      if (typeof body.botRating === "number") this.botRating = body.botRating;
      // The server doesn't know this ticket any more (it went while this device slept): ask afresh, still searching.
      // (Expired with no ticket sent can't be: refused, rather than asking again and again.)
      // (A friend's invite is over with its ticket: asking afresh would invite them again.)
      if (body.ended || (body.expired && this.invite)) return this.set(refusedAs("duel.inviteEnded", { ended: body.ended ?? "ended" }));
      if (body.expired) {
        if (!this.ticket) return this.set(refusedAs("duel.noMatch"));
        this.ticket = null;
        this.save();
        continue;
      }
      if (body.ticket) this.ticket = body.ticket;
      // The delayed queue's wait (ranked's leave rules, L1): the stage counts it down (told again only when it moves a second or more).
      if (body.searching && this.state.kind === "searching") {
        const until = body.delayMs ? Date.now() + body.delayMs : undefined;
        const was = this.state.delayUntil;
        if ((until === undefined) !== (was === undefined) || (until !== undefined && Math.abs(until - was!) >= 1000)) this.set({ ...this.state, delayUntil: until });
      }
      this.save();
      if (res.status === 429 || body.busy) {
        await new Promise((r) => setTimeout(r, body.retryMs ?? 3000));
        continue;
      }
      // (The server failed under the search, Dec 24: every update restarts the matchmaker, which holds an ask nearly all the time, the
      // first too. Asked again, as after a dropped connection. A 503 that says why is its own answer: a paused mode, ranked off.)
      if (res.status >= 500 && !(res.status === 503 && body.message) && this.retries > 0) {
        this.retries--;
        this.setLost(true);
        await new Promise((r) => setTimeout(r, 2000));
        continue;
      }
      if (!res.ok) {
        const why = { ...(body.banned ? { banned: true } : {}), ...(res.status === 401 ? { signIn: true } : {}) };
        return this.set(body.message ? { kind: "refused", message: fromServer(body.message), ...why } : refusedAs("duel.noMatch", why));
      }
      if (body.code) {
        this.stopped = true;
        return this.set({ kind: "found", code: body.code, ...(body.back ? { back: true } : {}) });
      }
      this.retries = RANKED_1V1.searchRetries;
    }
  }

  cancel() {
    if (this.stopped) return;
    this.stopped = true;
    // (No ticket yet: the first ask is still out; its answer's ticket is told when it comes, in start.)
    if (this.ticket) this.tellCancel(this.ticket);
    this.set({ kind: "cancelled" });
  }

  private tellCancel(ticket: string) {
    // (A test's own pool is a queue of its own: told there.)
    const pool = this.test.pool ? `&pool=${encodeURIComponent(this.test.pool)}` : "";
    void fetch(`/api/${this.game}/cancel?ticket=${encodeURIComponent(ticket)}&search=${this.search}${pool}`, { method: "POST", keepalive: true }).catch(() => undefined);
  }
}

// ---------------- The way in ----------------

/**
 * The one way into ranked 1 v 1 for any screen (the home screen's button, `/1v1`): one tap, straight into the queue.
 * The app registers what it does (App.tsx); a screen just calls this.
 */
let starter: (() => void) | null = null;
export function setRanked1v1Starter(fn: (() => void) | null) {
  starter = fn;
}
export function startRanked1v1() {
  starter?.();
}
