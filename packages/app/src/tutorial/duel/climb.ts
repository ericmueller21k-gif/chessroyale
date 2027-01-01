import type { TutorialContext } from "../types.ts";

/**
 * A cheater climbs a column of boards, one a game (the 1 v 1 tutorial's picture of how soon our system acts; Eric, Jan 1): one player with an
 * engine on every move, then one who uses it on about half. Drawn by Climb.tsx.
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
  /** The game at which they stand out, so the deeper check runs (an index). None before it is odd: he says so of the careful one. */
  standsOut: number;
}

// PROVISIONAL (Jan 1): two real runs from our own tests of the 1 v 1 rules, each ending on its kind's middle number (every move; half the moves).
// Both are to be confirmed before this ships.
const game = (found: number, odd = false): ClimbGame => ({ odd, found });
export const RUNS: Record<ClimbRun["id"], ClimbRun> = {
  open: { id: "open", games: [game(0.65, true), game(0.81, true), game(1, true)], standsOut: 2 },
  careful: {
    id: "careful",
    games: [0.25, 0.25, 0.25, 0.25, 0.3, 0.43, 0.36, 0.4, 0.59, 0.64].map((f) => game(f)).concat(game(0.87, true), game(0.91), game(1, true)),
    standsOut: 10,
  },
};
/** The steps drawn, the same for both climbs. */
export const BOARDS = Math.max(...Object.values(RUNS).map((r) => r.games.length));

/** A hop, and the moment on a board before the next (ms); shorter on the way through many games. */
const PACE = { hop: 420, rest: 230 };
const QUICK = { hop: 280, rest: 90 };
/** A player stepping off or on (ms; climb.css, `.tcl-pawn`). */
const STEP_MS = 220;

/** What it uses of the tutorial (the last two: going ahead to a later step, and motion turned off). */
export type ClimbContext = Pick<TutorialContext, "wait" | "redraw"> & Partial<Pick<TutorialContext, "ahead" | "reduced">>;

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

  constructor(readonly ctx: ClimbContext) {}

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

  /** To the game at which they stand out, and the deeper check over their games so far. */
  async check() {
    await this.climb(this.run.standsOut);
    this.set({ deep: this.at });
  }
}
