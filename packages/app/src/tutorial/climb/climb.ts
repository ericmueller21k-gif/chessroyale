import type { Step, TutorialContext, TutorialPart } from "../types.ts";
import { ClimbView } from "./Climb.tsx";

/**
 * A cheater climbs a column of boards, one a game (the 1 v 1 tutorial's picture of how soon our system acts; Eric, Jan 1). Two climbs over the
 * same steps: one player with an engine on every move, then one who uses it on about half. Not wired in yet: `/?tutorial=climb`, the admins' switch.
 */
export interface ClimbGame {
  /** This game alone looks like an engine's (the board's mark). */
  odd: boolean;
  /** How much has been found by the end of this game, of what it takes to act (1). */
  found: number;
}
export interface ClimbRun {
  id: "open" | "careful";
  /** Up to the game the system acts on: a real run that ends on its kind of player's middle number, so the words can count its boards. */
  games: readonly ClimbGame[];
  /** The game after which they stand out, so the deeper check runs (an index; null: not shown). */
  standsOut: number | null;
}

// PROVISIONAL (Jan 1): two real runs from our own tests of the 1 v 1 rules, each ending on its kind's middle number (every move; half the moves).
// Both are to be confirmed before this ships.
const game = (found: number, odd = false): ClimbGame => ({ odd, found });
export const RUNS: Record<ClimbRun["id"], ClimbRun> = {
  open: { id: "open", games: [game(0.65, true), game(0.81, true), game(1, true)], standsOut: null },
  careful: {
    id: "careful",
    games: [0.25, 0.25, 0.25, 0.25, 0.3, 0.43, 0.36, 0.4, 0.59, 0.64].map((f) => game(f)).concat(game(0.87, true), game(0.91), game(1, true)),
    standsOut: 10,
  },
};
/** The careful player's games before they stand out, if none of them was odd (0: one was, so that isn't said). */
const QUIET = RUNS.careful.games.slice(0, RUNS.careful.standsOut ?? 0).some((g) => g.odd) ? 0 : (RUNS.careful.standsOut ?? 0);
/** The steps drawn, the same for both climbs. */
export const BOARDS = Math.max(...Object.values(RUNS).map((r) => r.games.length));

/** A hop, and the moment on a board before the next (ms); shorter on the way through many games. */
const PACE = { hop: 420, rest: 230 };
const QUICK = { hop: 280, rest: 90 };
/** A player stepping off or on (ms; climb.css, `.tcl-pawn`). */
const STEP_MS = 220;

export class ClimbDemo {
  run: ClimbRun = RUNS.open;
  /** The board he's on, and the newest whose game is over (its mark is up). */
  at = 0;
  over = -1;
  /** He's off the boards: one player has stepped off, the next hasn't stepped on. */
  off = false;
  /** The light is on him: the system has acted. */
  acted = false;
  /** The deeper check goes over his games, up to this one (-1: not yet); each game after it is checked as it ends. */
  deep = -1;
  /** How long this hop takes (ms). */
  hop = PACE.hop;

  constructor(readonly ctx: TutorialContext) {}

  private set(to: Partial<Pick<ClimbDemo, "run" | "at" | "over" | "off" | "acted" | "deep">>) {
    Object.assign(this, to);
    this.ctx.redraw();
  }

  /** A player on the bottom board, and their first game. Only the picture changes: the last boards go dark as the last player steps off. */
  async start(run: ClimbRun) {
    if (this.over >= 0) {
      this.set({ over: -1, off: true, acted: false, deep: -1 });
      await this.ctx.wait(STEP_MS);
    }
    this.set({ run, at: 0, over: -1, acted: false, deep: -1 });
    await this.ctx.wait(50);
    this.set({ off: false });
    await this.ctx.wait(600);
    this.set({ over: 0 });
  }

  /** Up to a board, one hop a game. */
  async climb(to: number) {
    const { hop, rest } = to - this.at > 4 ? QUICK : PACE;
    this.hop = hop;
    while (this.at < to) {
      this.set({ at: this.at + 1 });
      await this.ctx.wait(this.ctx.reduced ? 0 : hop);
      this.set({ over: this.at });
      await this.ctx.wait(rest);
    }
  }

  /** To the last board, where the light lands on him. */
  async act() {
    await this.climb(this.run.games.length - 1);
    await this.ctx.wait(250);
    this.set({ acted: true });
    await this.ctx.wait(350);
  }

  check() {
    this.set({ deep: this.at });
  }
}

const say = (...names: string[]) => names.map((n) => `tutorial.climb.${n}`);
type ClimbStep = Step<ClimbDemo>;
const STEPS: readonly ClimbStep[] = [
  { id: "climb-every", say: say("every"), before: (d) => d.start(RUNS.open) },
  { id: "climb-acted", say: say("acted", "result"), vars: () => ({ games: RUNS.open.games.length }), before: (d) => d.act() },
  { id: "climb-some", say: say("some"), before: (d) => d.start(RUNS.careful) },
  { id: "climb-quiet", say: say("quiet"), vars: () => ({ games: QUIET }), when: () => QUIET > 1, before: (d) => d.climb(QUIET - 1) },
  { id: "climb-deeper", say: say("deeper"), when: () => RUNS.careful.standsOut !== null, before: async (d) => (await d.climb(RUNS.careful.standsOut ?? 0), d.check()) },
  { id: "climb-enough", say: say("enough"), vars: () => ({ games: RUNS.careful.games.length }), before: (d) => d.act() },
];
export const CLIMB_STEPS: readonly ClimbStep[] = STEPS.map((s) => ({ ...s, clear: ["climb"], under: "climb-spot" }));

export const part: TutorialPart<ClimbDemo> = { id: "climb", words: ["climb"], plainEnd: true, open: (ctx) => new ClimbDemo(ctx), steps: CLIMB_STEPS, View: ClimbView };
