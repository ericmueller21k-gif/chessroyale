import { BENCH } from "@chessroyale/core";
import { applyMove, legalMoves } from "@chessroyale/chess";
import { type Color } from "@chessroyale/chess/duel";
import { BotDuel } from "../duel.ts";
import { testParams } from "../test-switches.ts";
import { Recorder, type Run, type RunKind } from "./record.ts";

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
export class BenchDuel extends BotDuel {
  readonly recorder = new Recorder();
  private stop: (() => void)[] = [];
  /** Every move's line delay, still asked or in. */
  private lines: Promise<void>[] = [];

  constructor(
    private readonly kind: RunKind,
    private readonly level: number,
    private readonly side: Color,
    private readonly onEnough: () => void = () => undefined,
  ) {
    super(level, null, { you: side, control: BENCH.control });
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
    this.lines.push(lineDelay().then((ms) => void (kept.line = ms)));
    // (The game is kept once every delay is in, 3 s at most: on a slow line the last move's was lost, Jan 1.)
    if (this.recorder.mine.length === gameMoves() && !after.end) void Promise.all(this.lines).then(() => this.onEnough());
  }

  /** What's kept of the game so far. */
  run(): Run {
    const s = this.snapshot();
    return { kind: this.kind, you: this.side, control: BENCH.control, bot: Math.round(this.level), moves: [...s.moves], sans: [...s.sans], times: [...(s.times ?? [])], mine: this.recorder.mine };
  }

  override dispose() {
    for (const f of this.stop) f();
    this.stop = [];
    super.dispose();
  }
}

/** The side for a new pair of games, and which comes first: both at random, so neither warming up nor White favors one kind of play. */
export const draw = (rnd = Math.random): { side: Color; first: RunKind } => ({ side: rnd() < 0.5 ? "w" : "b", first: rnd() < 0.5 ? "own" : "copy" });
