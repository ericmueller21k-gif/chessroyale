import { AUTOCHESS, AUTOCHESS_PVP, AUTOCHESS_QUICK, chatCheck, chatSent, noChatSent, type AutoChessSettings, type ChatSent } from "@chessroyale/core";
import {
  adjustBlock,
  adjustMove,
  adjustSecondsFor,
  beginRound,
  boardChanges,
  buyFreeze,
  buyFromSlot,
  buyXp,
  carryBench,
  emptyArmy,
  fightStart,
  goldBreakdown,
  heldBlock,
  holdFromSlot,
  KINDS,
  kingSquares,
  matchWinner,
  newMatch,
  newShop,
  noLocks,
  other,
  piecesOn,
  placeHeld,
  QUICK_CHAT,
  replaceTaken,
  rerollFor,
  revealsAt,
  revealTimes,
  sellHeld,
  sellPiece,
  settleRound,
  starsAfter,
  startStars,
  starUpsByColor,
  undoAction,
  undoBlock,
  xpBlock,
  youColor,
  type AcClientMessage,
  type AcEndWhy,
  type AcFightView,
  type AcOutcomeView,
  type AcPhase,
  type AcPlayer,
  type AcServerMessage,
  type AcThemView,
  type AcView,
  type AcYouView,
  type Adjusted,
  type Army,
  type BoardChange,
  type Color,
  type FightResult,
  type GoldBreakdown,
  type Kind,
  type MatchState,
  type RoundOutcome,
  type RoundResult,
  type Shop,
} from "@chessroyale/chess/autochess";

/**
 * One casual game of Auto Chess between two people, as pure logic (the Durable Object in autochess-do.ts keeps it, times it and works out
 * its fights; docs/areas/autochess.md, "Two players"). The rules are the bot game's own (@chessroyale/chess/autochess): this keeps both
 * sides' gold, shops and armies, takes each player's taps, moves the game from step to step and shows each player their own view of it.
 *
 * waiting (both open it within joinSeconds) → meet → buy → move → fight → result → buy … → over.
 *
 * The rules' match state has two sides, "you" and "bot": seat `a` is "you" there and White in round 1, seat `b` is "bot". What a player
 * is sent is turned to their side (`view`).
 */

export type Seat = "a" | "b";
export const SEATS: readonly Seat[] = ["a", "b"];
const foe = (s: Seat): Seat => (s === "a" ? "b" : "a");
/** The seat's name in the rules' match state. */
const KEY = { a: "you", b: "bot" } as const;

/** One side of the round being played. */
interface RoundSide {
  army: Army;
  shop: Shop;
  income: GoldBreakdown;
  /** The move step (from the buying's end). */
  adj: Adjusted | null;
}

/** The round's fight: where it starts, the moves worked out so far, and how it ends once they all are. */
interface RoomFight extends AcFightView {
  result: { winner: Color | null; end: AcOutcomeView["end"]; fen: string; cashIns: { w: number; b: number }; gain?: number } | null;
}

export interface AcRecord {
  code: string;
  createdAt: number;
  quick?: true;
  /** One of the two invited the other, so Play again invites them again. */
  invited?: true;
  players: Record<Seat, AcPlayer>;
  phase: AcPhase;
  phaseAt: number;
  endsAt: number | null;
  match: MatchState;
  /** The round being played; `at`: when its buying began (the times in `log`, for the reveals, count from it). */
  round: { a: RoundSide; b: RoundSide; log: BoardChange[]; at: number } | null;
  fight: RoomFight | null;
  outcome: { result: RoundResult; end: AcOutcomeView["end"]; winner: Color | null; gain?: number; next: Record<Seat, GoldBreakdown> | null } | null;
  ready: Partial<Record<Seat, true>>;
  /** Who has done something this round (any message for it, a refused one too), and for how many rounds in a row before it each did nothing at all (idleRounds). */
  acted: Partial<Record<Seat, true>>;
  idle: Record<Seat, number>;
  /** When a player's connection went (missing: they're here, or haven't come yet). */
  goneAt: Partial<Record<Seat, number>>;
  sent: Partial<Record<Seat, ChatSent>>;
  end: { winner: Seat | null; why: AcEndWhy; at: number } | null;
}

export function newAcRecord(code: string, now: number, players: Record<Seat, AcPlayer>, quick = false, invited = false): AcRecord {
  return {
    code,
    createdAt: now,
    ...(quick ? { quick: true as const } : {}),
    ...(invited ? { invited: true as const } : {}),
    players,
    phase: "waiting",
    phaseAt: now,
    endsAt: now + AUTOCHESS_PVP.joinSeconds * 1000,
    match: newMatch(0),
    round: null,
    fight: null,
    outcome: null,
    ready: {},
    acted: {},
    idle: { a: 0, b: 0 },
    goneAt: {},
    sent: {},
    end: null,
  };
}

export interface AcIO {
  now(): number;
  /** A fresh whole number from 0 up to 2^32: every roll draws its own, so no seed exists that a player could work out. */
  random(): number;
  connected(s: Seat): boolean;
  send(s: Seat, msg: AcServerMessage): void;
}

const SQUARE = /^[a-h][1-8]$/;
const isSquare = (x: unknown): x is string => typeof x === "string" && SQUARE.test(x);
const isKind = (x: unknown): x is Kind => (KINDS as readonly unknown[]).includes(x);

export class AcRoom {
  readonly cfg: AutoChessSettings;
  /** The view each player was last sent, so they are sent one only when theirs changed (what the other buys or rerolls unseen says nothing). */
  private shown: Partial<Record<Seat, string>> = {};

  constructor(
    readonly r: AcRecord,
    private io: AcIO,
  ) {
    this.cfg = r.quick ? AUTOCHESS_QUICK : AUTOCHESS;
  }

  // ---------------- Coming, going and time ----------------

  /** A player's app said hello: the game as it is. */
  connect(s: Seat) {
    delete this.r.goneAt[s];
    this.advance();
    delete this.shown[s];
    this.show();
  }

  /** A socket of theirs closed (they're gone once none is left). */
  disconnect() {
    this.advance();
    this.show();
  }

  /** The alarm: whatever is due. */
  alarm() {
    this.advance();
    this.show();
  }

  /** Brings the game up to now: who's away, and every step whose time is up. */
  advance() {
    const { r } = this;
    if (r.end) return;
    const now = this.io.now();
    // (Read from the sockets themselves, so one lost in a deploy, whose close never came, counts too.)
    for (const s of SEATS) {
      if (this.io.connected(s)) delete r.goneAt[s];
      else if (r.phase !== "waiting") r.goneAt[s] ??= now;
    }
    if (r.phase === "waiting") {
      if (SEATS.every((s) => this.io.connected(s))) this.startRound("meet");
      else if (now >= r.endsAt!) return this.finish(null, "noshow");
    }
    for (const s of SEATS) {
      const at = r.goneAt[s];
      if (at === undefined || now < at + AUTOCHESS_PVP.goneSeconds * 1000) continue;
      return r.goneAt[foe(s)] === undefined ? this.finish(foe(s), "gone") : this.finish(null, "both_gone");
    }
    if (r.phase === "result" && r.ready.a && r.ready.b) return this.startRound();
    const due = this.stepDue();
    if (due === null || now < due) return;
    // (A game stored in its meeting by the version before has no round dealt yet.)
    if (r.phase === "meet") r.round ? this.startBuying() : this.startRound();
    else if (r.phase === "result") this.startRound();
    else if (r.phase === "buy") this.startMoves();
    else if (r.phase === "move") this.startFight();
    else if (r.phase === "fight") this.settle();
  }

  /** When this step is over on the server: the move step waits graceMs for a last tap on its way (the buying's own lock is longer). */
  private stepDue(): number | null {
    const { phase, endsAt } = this.r;
    return endsAt === null || phase === "waiting" ? null : phase === "move" ? endsAt + AUTOCHESS_PVP.graceMs : endsAt;
  }

  /** When to wake next: the step's end, a reveal, a player away too long, or closing the finished game. */
  get nextAlarm(): number {
    const { r } = this;
    if (r.end) return this.closeAt!;
    const at: number[] = [];
    if (r.phase === "waiting") at.push(r.endsAt!);
    const due = this.stepDue();
    if (due !== null) at.push(due);
    if (this.fightWanted) at.push(this.io.now() + AUTOCHESS_PVP.fightRetrySeconds * 1000);
    if (r.phase === "buy") {
      const next = revealTimes(this.cfg).find((t) => r.phaseAt + t * 1000 > this.io.now());
      if (next !== undefined) at.push(Math.ceil(r.phaseAt + next * 1000));
    }
    for (const s of SEATS) if (r.goneAt[s] !== undefined) at.push(r.goneAt[s]! + AUTOCHESS_PVP.goneSeconds * 1000);
    return Math.min(...at);
  }

  /** When a finished game closes (null: it isn't over). */
  get closeAt(): number | null {
    return this.r.end ? this.r.end.at + AUTOCHESS_PVP.keepMinutes * 60_000 : null;
  }

  // ---------------- The steps ----------------

  private step(phase: AcPhase, ms: number | null) {
    const now = this.io.now();
    this.r.phase = phase;
    this.r.phaseAt = now;
    this.r.endsAt = ms === null ? null : now + ms;
  }

  private finish(winner: Seat | null, why: AcEndWhy) {
    this.step("over", null);
    this.r.end = { winner, why, at: this.r.phaseAt };
  }

  private color(s: Seat): Color {
    const a = youColor(Math.max(1, this.r.match.round));
    return s === "a" ? a : other(a);
  }

  /** Deals a round. The first is dealt as the meeting begins, so it shows behind it as the bot game's does; its buying waits for the meeting's end. */
  private startRound(phase: "meet" | "buy" = "buy") {
    const { r, cfg } = this;
    if (r.match.round > 0) {
      for (const s of SEATS) r.idle[s] = r.acted[s] ? 0 : r.idle[s] + 1;
      r.acted = {};
      const [idle, too] = SEATS.filter((s) => r.idle[s] >= AUTOCHESS_PVP.idleRounds);
      if (idle) return too ? this.finish(null, "both_gone") : this.finish(foe(idle), "gone");
    }
    const { match, gold } = beginRound(r.match, cfg);
    r.match = match;
    const kings = kingSquares(this.io.random(), cfg);
    const side = (s: Seat): RoundSide => {
      const color = this.color(s);
      const army = emptyArmy(color, kings[color], carryBench(match[KEY[s]].bench));
      return { army, shop: newShop(this.io.random(), army, cfg, match[KEY[s]].level), income: gold[KEY[s]], adj: null };
    };
    r.round = { a: side("a"), b: side("b"), log: [], at: this.io.now() };
    r.fight = null;
    r.outcome = null;
    r.ready = {};
    if (phase === "meet") this.step("meet", cfg.introSeconds * 1000);
    else this.startBuying();
  }

  private startBuying() {
    this.r.round!.at = this.io.now();
    this.step("buy", this.cfg.buySeconds * 1000);
  }

  private startMoves() {
    const { a, b } = this.r.round!;
    a.adj = startStars(a.army, b.army);
    b.adj = startStars(b.army, a.army);
    this.step("move", adjustSecondsFor(a.army, b.army, this.cfg) * 1000);
  }

  /** The armies as the fight begins. The object works the fight out from here (`fightWanted`, autochess-do.ts). */
  private startFight() {
    const { r } = this;
    const round = r.round!;
    for (const s of SEATS) round[s].army = round[s].adj!.army;
    const [w, b] = this.color("a") === "w" ? [round.a.army, round.b.army] : [round.b.army, round.a.army];
    const start = fightStart(w, b);
    r.fight = { fen: start.fen, stars: { ...w.stars, ...b.stars }, moves: [], done: false, result: null };
    this.step("fight", null);
    // (Both kings attacked: a draw, with no fight.)
    if (!start.draw) return;
    r.fight = { ...r.fight, done: true, result: { winner: null, end: "both_checked", fen: start.fen, cashIns: { w: 0, b: 0 } } };
    r.endsAt = r.phaseAt;
    this.settle();
  }

  /** A fight that is still to be worked out. */
  get fightWanted(): boolean {
    return this.r.phase === "fight" && !this.r.fight!.done;
  }

  /** The fight so far, as it is worked out: always well ahead of its showing (a move takes far longer to watch than to find). */
  fightMoves(moves: readonly string[]) {
    if (!this.fightWanted) return;
    this.r.fight!.moves = [...moves];
    this.show();
  }

  /** The fight is worked out: `ms`, how long it takes to watch, from the step's beginning. */
  fightDone(res: FightResult, ms: number) {
    const { r } = this;
    if (!this.fightWanted) return;
    const { winner, end, fen, cashIns, gain } = res;
    r.fight = { ...r.fight!, moves: res.moves, done: true, result: { winner, end, fen, cashIns, ...(gain !== undefined ? { gain } : {}) } };
    r.endsAt = Math.max(this.io.now(), r.phaseAt + ms);
    this.show();
  }

  /** The fight has been watched: the loser loses HP, and the round's result shows (or the game is over). */
  private settle() {
    const { r, cfg } = this;
    const fight = r.fight!;
    const res = fight.result!;
    const [a, b] = [this.color("a"), this.color("b")];
    const on = piecesOn(res.fen);
    const ups = starUpsByColor(res.fen, starsAfter(fight.stars, fight.moves));
    const who: RoundOutcome = res.winner === null ? "draw" : res.winner === a ? "you" : "bot";
    for (const s of SEATS) r.match[KEY[s]].bench = r.round![s].army.bench;
    const { match, result } = settleRound(r.match, who, { you: on[a], bot: on[b] }, cfg, { you: res.cashIns[a], bot: res.cashIns[b] }, { you: ups[a], bot: ups[b] });
    r.match = match;
    const won = matchWinner(match);
    const last = !won && match.round >= AUTOCHESS_PVP.maxRounds;
    const next = won || last ? null : { a: goldBreakdown(match.round + 1, match.you, cfg), b: goldBreakdown(match.round + 1, match.bot, cfg) };
    r.outcome = { result, end: res.end, winner: res.winner, ...(res.gain !== undefined ? { gain: res.gain } : {}), next };
    if (won) this.finish(won === "you" ? "a" : "b", "hp");
    else if (last) this.finish(match.you.hp === match.bot.hp ? null : match.you.hp > match.bot.hp ? "a" : "b", "rounds");
    else this.step("result", AUTOCHESS_PVP.resultSeconds * 1000);
  }

  // ---------------- What the players do ----------------

  message(s: Seat, msg: AcClientMessage) {
    this.advance();
    if (msg.t === "say") this.say(s, msg.line);
    else if (msg.t === "leave") {
      if (!this.r.end) this.finish(this.r.phase === "waiting" ? null : foe(s), this.r.phase === "waiting" ? "noshow" : "left");
    } else if (msg.t !== "hello") {
      // (Whatever comes of it, they're there.)
      if (!this.r.end && this.r.round && msg.round === this.r.match.round) this.r.acted[s] = true;
      if (!this.act(s, msg)) {
        // (Not taken: the game as it is, to that player, so their app never waits on it.)
        this.show();
        return this.io.send(s, { t: "state", game: this.view(s), no: true });
      }
    }
    // (Both pressed Next round.)
    this.advance();
    this.show();
  }

  /** One action, by the shared rules. False: not taken. */
  private act(s: Seat, msg: Exclude<AcClientMessage, { t: "hello" | "leave" | "say" }>): boolean {
    const { r, cfg } = this;
    const round = r.round;
    if (r.end || !round || msg.round !== r.match.round) return false;
    if (msg.t === "here") return true;
    if (msg.t === "next") {
      if (r.phase !== "result") return false;
      r.ready[s] = true;
      return true;
    }
    const side = round[s];
    if (msg.t === "move" || msg.t === "undo") {
      const adj = side.adj;
      if (r.phase !== "move" || !adj) return false;
      if (msg.t === "undo") {
        if (!isSquare(msg.at) || undoBlock(adj, msg.at, cfg)) return false;
        side.adj = undoAction(adj, msg.at, cfg);
        return true;
      }
      if (!isSquare(msg.from) || !isSquare(msg.to) || adjustBlock(adj, msg.from, msg.to, cfg)) return false;
      side.adj = adjustMove(adj, msg.from, msg.to);
      return true;
    }
    if (r.phase !== "buy" || buyFreeze(noLocks, this.io.now() - AUTOCHESS_PVP.graceMs - r.phaseAt, cfg)) return false;
    const purse = r.match[KEY[s]];
    const now = { army: side.army, gold: purse.gold, shop: side.shop, level: purse.level };
    /** The side after an action; its board's changes are logged for the reveals. */
    const set = (next: { army?: Army; gold?: number; shop?: Shop }) => {
      if (next.army) {
        round.log.push(...boardChanges(s === "a" ? "you" : "them", side.army.board, next.army.board, (this.io.now() - round.at) / 1000));
        side.army = next.army;
      }
      if (next.gold !== undefined) purse.gold = next.gold;
      if (next.shop) side.shop = next.shop;
      return true;
    };
    switch (msg.t) {
      case "buy":
      case "hold": {
        const offer = Number.isInteger(msg.slot) ? side.shop.slots[msg.slot] : undefined;
        if (!offer || offer.kind !== msg.kind || offer.square !== msg.square) return false;
        const got = msg.t === "buy" ? buyFromSlot(now, msg.slot, this.io.random(), cfg, purse.level) : holdFromSlot(now, msg.slot, this.io.random(), cfg);
        return "block" in got ? false : set(got);
      }
      case "place":
      case "sellHeld": {
        const held = Number.isInteger(msg.index) ? side.army.bench[msg.index] : undefined;
        if (!held || held.kind !== msg.kind || held.square !== msg.square) return false;
        if (msg.t === "sellHeld") {
          const sold = sellHeld(side.army, msg.index, msg.kind, cfg);
          return !!sold && set({ army: sold.army, gold: purse.gold + sold.gold });
        }
        if (heldBlock(side.army, msg.index, cfg, purse.level)) return false;
        const army = placeHeld(side.army, msg.index);
        return set({ army, shop: replaceTaken(side.shop, this.io.random(), army, cfg, purse.level).shop });
      }
      case "sell": {
        const sold = isSquare(msg.square) && isKind(msg.kind) ? sellPiece(side.army, msg.square, msg.kind, cfg) : null;
        return !!sold && set({ army: sold.army, gold: purse.gold + sold.gold });
      }
      case "reroll": {
        if (msg.done !== side.shop.rerolls) return false;
        const got = rerollFor(now, this.io.random(), cfg);
        return "block" in got ? false : set(got);
      }
      case "xp":
        if (msg.level !== purse.level || msg.xp !== purse.xp || xpBlock(purse, purse.gold, cfg)) return false;
        Object.assign(purse, buyXp(purse, purse.gold, cfg));
        return true;
      default:
        return false;
    }
  }

  /** A line of the meeting's quick chat, within 1 v 1's limits (QUICK_CHAT's: one every 3 s, no repeats). */
  private say(s: Seat, line: unknown) {
    if (this.r.phase !== "meet" || !Number.isInteger(line) || QUICK_CHAT[line as number] === undefined) return;
    const now = this.io.now();
    const sent = this.r.sent[s] ?? noChatSent();
    const check = chatCheck(sent, String(line), now);
    if (!check.ok) return this.io.send(s, { t: "sayNo", reason: check.limit, retryAt: check.retryAt });
    this.r.sent[s] = chatSent(sent, String(line), now);
    for (const to of SEATS) this.io.send(to, { t: "said", from: to === s ? "you" : "them", line: line as number });
  }

  // ---------------- What each player sees ----------------

  /** Sends each player their view, if it changed since they were last sent it. */
  show() {
    for (const s of SEATS) {
      if (!this.io.connected(s)) {
        delete this.shown[s];
        continue;
      }
      const game = this.view(s);
      const text = JSON.stringify(game);
      if (text === this.shown[s]) continue;
      this.shown[s] = text;
      this.io.send(s, { t: "state", game });
    }
  }

  /** The game as this player may see it. */
  view(s: Seat): AcView {
    const { r } = this;
    const t = foe(s);
    const gone = r.end ? undefined : r.goneAt[t];
    const sides = r.round ? this.sides(s, r.round) : { you: null, them: null };
    return {
      code: r.code,
      phase: r.phase,
      phaseAt: r.phaseAt,
      endsAt: r.endsAt,
      round: r.match.round,
      color: this.color(s),
      players: { you: r.players[s], them: r.players[t] },
      ...sides,
      fight: r.fight ? { fen: r.fight.fen, stars: r.fight.stars, moves: r.fight.moves, done: r.fight.done } : null,
      outcome: r.outcome ? this.outcome(s, r.outcome) : null,
      ready: { you: !!r.ready[s], them: !!r.ready[t] },
      themGoneUntil: gone === undefined ? null : gone + AUTOCHESS_PVP.goneSeconds * 1000,
      end: r.end ? { winner: r.end.winner === null ? null : r.end.winner === s ? "you" : "them", why: r.end.why } : null,
      ...(r.quick ? { quick: true as const } : {}),
      ...(r.invited ? { invited: true as const } : {}),
    };
  }

  private sides(s: Seat, round: NonNullable<AcRecord["round"]>): { you: AcYouView; them: AcThemView } {
    const { r, cfg } = this;
    const t = foe(s);
    const [mine, theirs] = [round[s], round[t]];
    const stats = ({ hp, level, xp }: MatchState["you"]) => ({ hp: Math.max(0, hp), level, xp });
    const purse = r.match[KEY[s]];
    const you: AcYouView = {
      ...stats(purse),
      gold: purse.gold,
      wins: purse.wins,
      losses: purse.losses,
      army: mine.adj?.army ?? mine.army,
      shop: { slots: mine.shop.slots, rerolls: mine.shop.rerolls },
      income: mine.income,
      ...(r.idle[s] && !r.acted[s] && !r.end ? { idle: r.idle[s] } : {}),
    };
    const them: AcThemView = { ...stats(r.match[KEY[t]]), king: theirs.army.king, bench: theirs.army.bench };
    // (A game that ended in the middle of a step shows no more of the other side than the step did.)
    if (!mine.adj) {
      const [me, they] = s === "a" ? (["you", "them"] as const) : (["them", "you"] as const);
      const seen = revealsAt(round.log, ((r.end?.at ?? this.io.now()) - round.at) / 1000, cfg);
      const hidden = (who: "you" | "them") => seen.pieces.filter((p) => p.side === who && p.shown === null).map((p) => p.square);
      const stars = theirs.army.stars ?? {};
      them.circles = hidden(they);
      them.revealed = seen.pieces.filter((p) => p.side === they && p.shown !== null).sort((x, y) => x.shown! - y.shown!).map((p) => ({ square: p.square, kind: p.kind, at: p.shown!, ...(stars[p.square] ? { stars: stars[p.square]! } : {}) }));
      return { you: { ...you, unseen: hidden(me), next: seen.next[me] }, them };
    }
    // (The other's moves in the move step stay theirs until the fight begins.)
    them.army = r.fight ? theirs.army : theirs.adj!.start;
    if (r.phase === "move") return { you: { ...you, moves: mine.adj.actions, start: mine.adj.start }, them };
    return { you, them };
  }

  private outcome(s: Seat, o: NonNullable<AcRecord["outcome"]>): AcOutcomeView {
    const { result } = o;
    const mine: RoundResult = s === "a" ? result : { ...result, outcome: result.outcome === "draw" ? "draw" : result.outcome === "you" ? "bot" : "you", refund: { you: result.refund.bot, bot: result.refund.you } };
    return { result: mine, end: o.end, winner: o.winner, ...(o.gain !== undefined ? { gain: o.gain } : {}), next: o.next ? o.next[s] : null };
  }
}
