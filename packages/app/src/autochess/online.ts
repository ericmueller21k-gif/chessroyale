import { AUTOCHESS, AUTOCHESS_PVP, AUTOCHESS_QUICK, type AutoChessSettings } from "@chessroyale/core";
import {
  AC_PROTOCOL,
  emptyArmy,
  noLocks,
  other,
  type AcAction,
  type AcClientMessage,
  type AcPlayer,
  type AcServerMessage,
  type AcView,
  type Army,
  type GoldBreakdown,
} from "@chessroyale/chess/autochess";
import { isBlocked } from "../friends.ts";
import { chatBlockText, mutes, setChatBlock } from "../chat-mod.ts";
import { typeLockNow } from "../chat.ts";
import { OFFSET_KEEP_MS, reloadOnce } from "../duel.ts";
import { t } from "../i18n/index.ts";
import { fromServer } from "../i18n/server-line.ts";
import { MatchLink } from "../link.ts";
import { chatOff } from "../prefs.ts";
import type { Game } from "../screens/AutoChess.tsx";
import { filmOf, frameAt, type FilmFrame } from "./film.ts";

/**
 * Auto chess against a person, in the app (docs/areas/autochess.md, "Two players"): the link to the game's server object, and its view
 * turned into the bot game's own state (`gameOf`), so the one screen draws both. The server decides everything: a tap is sent
 * (`act`), and what it did shows when the server's answer comes.
 */

const NO_GOLD: GoldBreakdown = { saved: 0, survivors: 0, cashIns: 0, income: 0, interest: 0, streak: 0, total: 0 };
const PHASE = { waiting: "meet", meet: "meet", buy: "buy", move: "adjust", fight: "fight", result: "result", over: "over" } as const;

/** The server's view as the screen's state. `at`: when this step began on this device (performance.now). `frame`: the fight's, now. */
export function gameOf(v: AcView, at: number, frame: FilmFrame | null): Game {
  const { color } = v;
  const theirs = other(color);
  const mine = v.you?.army ?? emptyArmy(color, "", []);
  const shownBoard = Object.fromEntries((v.them?.revealed ?? []).map((r) => [r.square, r.kind]));
  // (Before the move step only their king, their bench and what has been revealed is known here at all.)
  const army: Army = v.them?.army ?? { ...emptyArmy(theirs, v.them?.king ?? "", v.them?.bench ?? []), board: shownBoard };
  const side = (s: { hp: number; level: number; xp: number } | null) => ({ hp: s?.hp ?? 0, level: s?.level ?? 1, xp: s?.xp ?? 0, refund: { survivors: 0 } });
  // (The last round's result shows when it ended the game; one left or abandoned in the middle has none to show.)
  const o = v.end && v.end.why !== "hp" && v.end.why !== "rounds" ? null : v.outcome;
  return {
    match: {
      seed: 0,
      round: v.round,
      you: { ...side(v.you), gold: v.you?.gold ?? 0, wins: v.you?.wins ?? 0, losses: v.you?.losses ?? 0, bench: mine.bench },
      bot: { ...side(v.them), gold: 0, wins: 0, losses: 0, bench: army.bench },
    },
    phase: PHASE[v.phase],
    phaseStart: at,
    wallStart: Date.now() - (performance.now() - at),
    round: {
      you: mine,
      shop: { slots: [], rerolls: 0, ...v.you?.shop, refills: 0 },
      locks: noLocks,
      adj: v.you?.moves && v.you.start && v.them?.army ? { start: v.you.start, army: mine, actions: v.you.moves, pick: null, opponent: v.them.army } : null,
      adjustMs: v.phase === "move" && v.endsAt !== null ? v.endsAt - v.phaseAt : 0,
      botStart: v.them?.army ?? null,
      botBench: [],
      plan: { events: [], army, level: { level: v.them?.level ?? 1, xp: v.them?.xp ?? 0 }, spent: 0, lockAt: null },
      log: [],
      botFinal: v.fight ? army : null,
      gold: { you: v.you?.income ?? NO_GOLD, bot: NO_GOLD },
    },
    fight: frame && { fen: frame.fen, last: frame.last, plies: frame.plies, stars: frame.stars },
    outcome: o && { result: o.result, end: o.end, next: o.next, detail: { winner: o.winner, you: color, ...(o.gain !== undefined ? { gain: o.gain } : {}) } },
  };
}

const wsBase = () => `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;

/** Whether a game is still open; null when it can't tell (offline). */
async function statusOf(code: string): Promise<{ open: boolean; message?: string } | null> {
  try {
    const res = await fetch(`/api/autochess/game/${code}`, { signal: AbortSignal.timeout(5000) });
    const body = (await res.json()) as { open?: boolean; message?: string };
    // (Not for you: another two players' game, or you're signed out now, or a guest.)
    if (res.status === 401 || res.status === 403) return { open: false, message: body.message };
    return typeof body.open === "boolean" ? { open: body.open, message: body.message } : null;
  } catch {
    return null;
  }
}

/** What the screen hears besides the game itself. */
export interface OnlineHeard {
  /** A line said in the meeting. */
  said(from: "you" | "them", line: number): void;
  /** Something to tell the player for a moment. */
  tell(text: string): void;
  /** A pawn of the fight cashed in on this square. */
  cashIn(square: string): void;
}

export class AcOnline {
  view: AcView | null = null;
  /** The game can't be shown (refused, or it closed before you got there), and why. */
  gone: string | null = null;
  heard: OnlineHeard | null = null;
  /** The server's clock less this device's, sampled as 1 v 1 does (duel.ts): this connection's quickest message, or a new one once that is old. */
  private offset = 0;
  private offsetAt: number | null = null;
  /** When the step on screen began, on this device's clock; kept for the whole step, so nothing that counts from it jumps, but for a new connection (a phone's clock can stop while it sleeps). */
  private step = { key: "", at: 0 };
  private film: FilmFrame[] = [];
  private frame = 0;
  /** The film's round and how many moves it has. */
  private filmed = { round: 0, moves: -1 };
  private frameTimer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<() => void>();
  /** A Buy XP or Reroll is waiting for its answer. */
  private asked = false;
  /** The last round this device told the server you're there in. */
  private hereIn = 0;
  /** The last action sent, so a refused one that did nothing you'd see (`here`, just as a round turned) says nothing. */
  private lastAct: AcAction["t"] | null = null;
  /** The last action, while it waits for its answer: the same tap again is a double tap. */
  private pending = "";
  /** You've left: the link is kept until the server has heard it. */
  private leaving = false;
  /** The screen is done with this game. */
  private disposed = false;
  private giveUp: ReturnType<typeof setTimeout> | null = null;
  private readonly link: MatchLink;

  constructor(readonly code: string) {
    this.link = new MatchLink({
      label: "autochess",
      url: () => `${wsBase()}/api/autochess/game/${code}/ws`,
      opened: () => {
        this.offsetAt = null;
        this.step.key = "";
        this.asked = false;
        this.pending = "";
        // (Anything told on the last connection may not have arrived.)
        this.hereIn = 0;
        this.send({ t: "hello", v: AC_PROTOCOL });
        if (this.leaving) this.send({ t: "leave" });
      },
      message: (data) => this.onMessage(JSON.parse(data) as AcServerMessage),
      over: (e) => e.code === 4000 && (this.goneNow(t("autochess.gameEnded")), true),
      refused: async () => {
        const s = await statusOf(code);
        if (!s || s.open || this.link.closed) return false;
        this.goneNow(fromServer(s.message) ?? t("autochess.gameEnded"));
        return true;
      },
      changed: () => this.emit(),
    });
  }

  get cfg(): AutoChessSettings {
    return this.view?.quick ? AUTOCHESS_QUICK : AUTOCHESS;
  }

  get them(): AcPlayer | null {
    return this.view?.players.them ?? null;
  }

  /**
   * What the message's place says while it lasts: your connection being made again, that you'll count as gone unless you do something
   * this round (`idleRounds`), or the other player away (`name`) and how long they have. "" for nothing to say.
   */
  notice(name: string): string {
    const v = this.view;
    if (!v || v.end) return "";
    if (this.link.down) return t("autochess.reconnecting");
    if ((v.you?.idle ?? 0) >= AUTOCHESS_PVP.idleRounds - 1) return t("autochess.tapToStay");
    if (v.themGoneUntil !== null) return t("autochess.awayLoses", { name, s: Math.max(0, Math.ceil((v.themGoneUntil - this.serverNow()) / 1000)) });
    return "";
  }

  connect() {
    this.link.connect();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** The screen's state (once the round is dealt: `view.you`). */
  game(): Game {
    return gameOf(this.view!, this.step.at, this.view!.fight ? (this.film[this.frame] ?? null) : null);
  }

  act(action: AcAction) {
    if (!this.view) return;
    const key = JSON.stringify(action);
    if (key === this.pending) return;
    // (Buy XP and Reroll name what the app shows, so a second tap before the first one's answer would be refused: it waits for it.)
    if (action.t === "xp" || action.t === "reroll") {
      if (this.asked) return;
      this.asked = true;
    }
    this.pending = key;
    this.hereIn = this.view.round;
    this.lastAct = action.t;
    this.send({ ...action, round: this.view.round });
  }

  /** A tap anywhere: you're there. Told once a round at most. */
  here() {
    if (this.view?.round && !this.view.end && this.hereIn !== this.view.round) this.act({ t: "here" });
  }

  /** Leaves the game, before it has begun too. Pressed while the link is down, it goes once the link is back, after the screen has gone (`dispose`). */
  leave() {
    if (this.leaving || this.gone || this.view?.end) return;
    this.leaving = true;
    this.send({ t: "leave" });
  }

  /**
   * Why no line can go: "off" is chat's opt-in, a tap away; anything else reads only. The game's chat rules (docs/areas/chat.md); the
   * server holds to the ones that matter whatever an app does.
   */
  get chatLock(): "off" | "no" | null {
    const lock = typeLockNow();
    return lock === "off" ? "off" : (lock && lock !== "quick") || chatOff() ? "no" : null;
  }

  say(line: number) {
    if (this.chatLock === null) this.send({ t: "say", line });
  }

  dispose() {
    this.disposed = true;
    if (this.frameTimer) clearTimeout(this.frameTimer);
    // (A Leave the server hasn't answered keeps the link, no longer than an absence takes to lose by itself.)
    if (this.leaving && !this.gone && !this.view?.end) this.giveUp ??= setTimeout(() => this.link.dispose(), AUTOCHESS_PVP.goneSeconds * 1000);
    else this.unlink();
  }

  private unlink() {
    if (this.giveUp) clearTimeout(this.giveUp);
    this.link.dispose();
  }

  private send(msg: AcClientMessage) {
    this.link.send(msg);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  private sample(serverNow: number) {
    const now = Date.now();
    if (this.offsetAt !== null && serverNow - now <= this.offset && now - this.offsetAt <= OFFSET_KEEP_MS) return;
    this.offset = serverNow - now;
    this.offsetAt = now;
  }

  private serverNow(): number {
    return Date.now() + this.offset;
  }

  private goneNow(why: string) {
    // (A finished game keeps its result on screen.)
    if (!this.view?.end) this.gone = why;
    this.dispose();
    this.emit();
  }

  private onMessage(msg: AcServerMessage) {
    if (this.disposed) {
      // (Left: it only waits to hear that the game is over.)
      if (msg.t === "error" || msg.t === "closed" || (msg.t === "state" && msg.game.end)) this.unlink();
      else if (msg.t === "state") this.link.welcomed();
      return;
    }
    if (msg.now !== undefined) this.sample(msg.now);
    switch (msg.t) {
      case "state":
        this.asked = false;
        this.pending = "";
        this.link.welcomed();
        this.show(msg.game);
        if (msg.no && this.lastAct !== "here") this.heard?.tell(t("autochess.notThrough"));
        break;
      case "said":
        if (msg.from === "you" || !(chatOff() || mutes.has(this.them?.uid) || isBlocked(this.them?.uid))) this.heard?.said(msg.from, msg.line);
        break;
      case "sayNo":
        if (msg.block) setChatBlock(msg.block);
        this.heard?.tell(msg.block ? chatBlockText(msg.block) : (fromServer(msg.message) ?? t("autochess.waitToSay")));
        break;
      case "error":
        if (msg.reload && reloadOnce()) return;
        this.goneNow(fromServer(msg.message));
        break;
      case "closed":
        this.link.end();
        break;
    }
  }

  private show(v: AcView) {
    const key = `${v.phase} ${v.phaseAt}`;
    if (key !== this.step.key) this.step = { key, at: performance.now() - Math.max(0, this.serverNow() - v.phaseAt) };
    this.view = v;
    if (!v.fight) {
      this.film = [];
      this.filmed = { round: v.round, moves: -1 };
      this.frame = 0;
      return this.emit();
    }
    // (Fewer moves than before: the server started again on the same fight, which comes out the same.)
    const moves = v.fight.moves.length;
    if (this.filmed.round !== v.round) this.film = [];
    else if (moves <= this.filmed.moves) return this.play();
    const filmed = (this.filmed = { round: v.round, moves });
    void filmOf(v.fight, this.cfg).then((film) => {
      if (this.filmed !== filmed || this.disposed) return;
      if (!this.film.length) this.frame = 0;
      this.film = film;
      this.play();
    });
  }

  /** Shows the fight's frame that is due, and comes back for the next. Outside the fight it is over: its last frame. */
  private play() {
    if (this.frameTimer) clearTimeout(this.frameTimer);
    this.frameTimer = null;
    const v = this.view;
    if (!v?.fight || !this.film.length) return this.emit();
    const ms = v.phase === "fight" ? performance.now() - this.step.at : Infinity;
    const was = this.frame;
    this.frame = Math.max(was, frameAt(this.film, ms));
    // (Only what is played here is heard: a player who comes back in the middle isn't told of the pawns before.)
    if (this.frame === was + 1 && this.film[this.frame]!.cashIn) this.heard?.cashIn(this.film[this.frame]!.cashIn!);
    const next = this.film[this.frame + 1];
    if (next && v.phase === "fight") this.frameTimer = setTimeout(() => this.play(), Math.max(0, next.at - ms));
    this.emit();
  }
}
