import { BENCH, type DuelZone } from "@chessroyale/core";
import { applyMove, legalMoves } from "@chessroyale/chess";
import { type Color } from "@chessroyale/chess/duel";
import type { DuelCheckView } from "../checks.ts";
import { BotDuel, type DuelSession, type DuelSnapshot } from "../duel.ts";
import { testParams } from "../test-switches.ts";
import { Recorder, type BenchEvent, type Run, type RunKind } from "./record.ts";

/** There and back to our server with one small request (null: no answer). It carries nothing about the game. */
async function lineDelay(): Promise<number | null> {
  const at = performance.now();
  try {
    await fetch("/api/auth/config", { cache: "no-store", signal: AbortSignal.timeout(3_000) });
    return Math.round(performance.now() - at);
  } catch {
    return null;
  }
}

/** How many moves a game takes (`?moves=2`, a test switch: fewer). */
export const gameMoves = (): number => Number(testParams().get("moves")) || BENCH.moves;

const WORTH: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
/**
 * A capture that is an even trade (a piece for one worth the same, which can be taken back), or null. The bench's bot always makes one, so that a
 * short game has several plain take-backs: the move whose time by hand we most want to know.
 */
export function evenTrade(fen: string, rnd = Math.random): string | null {
  const on = new Map<string, string>();
  fen.split(" ")[0]!.split("/").forEach((row, r) => {
    let f = 0;
    for (const ch of row) if (/\d/.test(ch)) f += Number(ch);
      else on.set("abcdefgh"[f++]! + (8 - r), ch.toLowerCase());
  });
  const even = legalMoves(fen).filter((m) => {
    const [from, to] = [m.slice(0, 2), m.slice(2, 4)];
    return m.length === 4 && on.has(to) && WORTH[on.get(to)!] === WORTH[on.get(from)!] && legalMoves(applyMove(fen, m)).some((back) => back.slice(2, 4) === to);
  });
  return even[Math.floor(rnd() * even.length)] ?? null;
}

/**
 * The bench's bot game (BotDuel: on this device by the 1 v 1's rules, so nothing about it is sent or recorded anywhere), at a set time control
 * and color, trading whenever it's even, with a recorder beside it. `onEnough`: they've made the moves a game needs.
 */
class BenchBot extends BotDuel {
  readonly recorder = new Recorder();
  private stop: (() => void)[] = [];

  constructor(
    rating: number,
    private readonly side: Color,
    private readonly onEnough: () => void,
  ) {
    super(rating, null, { you: side, control: BENCH.control });
    if (typeof window === "undefined") return;
    const on = (at: Window | Document, type: string, f: (e: Event) => void) => {
      at.addEventListener(type, f, true);
      this.stop.push(() => at.removeEventListener(type, f, true));
    };
    on(window, "pointerdown", (e) => void ((e.target as Element | null)?.closest?.("[data-board]") && this.recorder.touch(Date.now(), (e as PointerEvent).clientX, (e as PointerEvent).clientY)));
    on(window, "pointerup", (e) => this.recorder.lift((e as PointerEvent).clientX, (e as PointerEvent).clientY));
    const look = () => (document.visibilityState === "visible" && document.hasFocus() ? this.recorder.back(Date.now()) : this.recorder.leave(Date.now()));
    for (const type of ["blur", "focus"]) on(window, type, look);
    on(document, "visibilitychange", look);
  }

  protected override async engineMove(fen: string, budgetMs: number): Promise<string> {
    return evenTrade(fen) ?? super.engineMove(fen, budgetMs);
  }

  override move(uci: string) {
    const before = this.snapshot();
    super.move(uci);
    const after = this.snapshot();
    const ply = before.moves.length;
    if (after.moves.length === ply || ply % 2 !== (this.side === "w" ? 0 : 1)) return;
    const kept = this.recorder.move({ ply, turnAt: before.turnAt, ms: after.times![ply]!, clock: before.clocks[this.side] }, BENCH.premoveMs);
    void lineDelay().then((ms) => (kept.line = ms));
    if (this.recorder.mine.length === gameMoves() && !after.end) this.onEnough();
  }

  override dispose() {
    for (const f of this.stop) f();
    this.stop = [];
    super.dispose();
  }
}

/**
 * A check inside the game (claude/opt-in-checks), if one is given: what the screen shows of it, and the moves it takes for itself. None: the
 * game is the plain bot's.
 */
export interface BenchChecks {
  view(now: number): DuelCheckView | undefined;
  over(now: number): boolean;
  /** True: the check used the move. */
  move(uci: string): boolean;
  start(): boolean;
  ready(): boolean;
  subscribe(fn: () => void): () => void;
  dispose(): void;
}
export type MakeChecks = (bot: BotDuel, event: (kind: string, data: BenchEvent["data"]) => void) => BenchChecks;

/** The bench's game as the 1 v 1 screen draws it: the bot's, with a check over it if there is one. */
export class BenchDuel implements DuelSession {
  readonly chat = null;
  readonly talk: DuelSession["talk"];
  readonly checks: BenchChecks | null;
  private readonly bot: BenchBot;

  constructor(
    readonly kind: RunKind,
    private readonly rating: number,
    private readonly side: Color,
    onEnough: () => void = () => undefined,
    checks: MakeChecks | null = null,
  ) {
    this.bot = new BenchBot(rating, side, onEnough);
    this.talk = this.bot.talk;
    this.checks = checks?.(this.bot, (kind, data) => this.note(kind, data)) ?? null;
  }

  /** Something else to keep in the file (a check inside the game), at this point of it. */
  note(kind: string, data: BenchEvent["data"] = {}): void {
    this.bot.recorder.event(kind, this.bot.snapshot().moves.length, Date.now(), data);
  }

  snapshot(): DuelSnapshot {
    const now = Date.now();
    const check = this.checks?.view(now);
    return { ...this.bot.snapshot(), ...(check ? { check } : {}), ...(this.checks?.over(now) ? { checkOver: true } : {}) };
  }

  subscribe(fn: () => void): () => void {
    const off = [this.bot.subscribe(fn), this.checks?.subscribe(fn)];
    return () => off.forEach((f) => f?.());
  }

  move(uci: string) {
    if (!this.checks?.move(uci)) this.bot.move(uci);
  }
  pick(zone: DuelZone) {
    this.bot.pick(zone);
  }
  resign() {
    this.bot.resign();
  }
  draw() {
    this.bot.draw();
  }
  drawNo() {
    this.bot.drawNo();
  }

  /** What's kept of the game so far. */
  run(): Run {
    const s = this.bot.snapshot();
    const { mine, events } = this.bot.recorder;
    return { kind: this.kind, you: this.side, control: BENCH.control, bot: Math.round(this.rating), moves: [...s.moves], sans: [...s.sans], times: [...(s.times ?? [])], mine, events };
  }

  dispose() {
    this.checks?.dispose();
    this.bot.dispose();
  }
}

/** The side for a new pair of games, and which comes first: both at random, so neither warming up nor White favors one kind of play. */
export const draw = (rnd = Math.random): { side: Color; first: RunKind } => ({ side: rnd() < 0.5 ? "w" : "b", first: rnd() < 0.5 ? "own" : "copy" });
