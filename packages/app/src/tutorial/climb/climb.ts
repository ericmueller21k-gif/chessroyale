import type { Step, TutorialContext, TutorialPart } from "../types.ts";
import { ClimbView } from "./Climb.tsx";

/**
 * A cheater climbs a column of boards, one a game (the 1 v 1 tutorial's picture of how soon our system acts; Eric, Jan 1). Two climbs over the
 * same steps: one player with an engine on every move, then one who uses it on some. Not wired in yet: `/?tutorial=climb`, the admins' switch.
 */
export interface ClimbGame {
  /** This game alone looks like an engine's (the board's mark). */
  odd: boolean;
  /** How much has been found by the end of this game, of what it takes to act (1). */
  found: number;
}
export interface ClimbRun {
  id: "open" | "careful";
  /** The last is the game the system acts on. */
  games: readonly ClimbGame[];
  /** The game after which they stand out, so the deeper check runs, and one they played on their own (indexes; null: not shown). */
  standsOut: number | null;
  own: number | null;
}

// PLACEHOLDERS: made-up runs that only set the layout. The middle player of each of our own two tests goes here, game by game.
const game = (found: number, odd = true): ClimbGame => ({ odd, found });
export const RUNS: Record<ClimbRun["id"], ClimbRun> = {
  open: { id: "open", games: [game(0.36), game(0.7), game(1)], standsOut: null, own: null },
  careful: {
    id: "careful",
    games: [game(0.12), game(0.16, false), game(0.29), game(0.29, false), game(0.42), game(0.47, false), game(0.6), game(0.74), game(0.88), game(1)],
    standsOut: 7,
    own: 3,
  },
};
/** PLACEHOLDER: a real number goes in the words only once it's measured. */
const BLANK = "N";
/** The steps drawn, the same for both climbs. */
export const BOARDS = Math.max(...Object.values(RUNS).map((r) => r.games.length));

/** A hop, and the moment on a board before the next (ms). */
export const HOP_MS = 420;
const REST_MS = 230;

export class ClimbDemo {
  run: ClimbRun = RUNS.open;
  /** The board he's on, and the newest whose game is over (its mark is up). */
  at = 0;
  over = -1;
  /** The light is on him: the system has acted. */
  acted = false;
  /** The deeper check goes over his games, up to this one (-1: not yet); each game after it is checked as it ends. */
  deep = -1;

  constructor(readonly ctx: TutorialContext) {}

  private set(to: Partial<Pick<ClimbDemo, "run" | "at" | "over" | "acted" | "deep">>) {
    Object.assign(this, to);
    this.ctx.redraw();
  }

  /** A player on the bottom board, and their first game. */
  async start(run: ClimbRun) {
    this.set({ run, at: 0, over: -1, acted: false, deep: -1 });
    await this.ctx.wait(600);
    this.set({ over: 0 });
  }

  /** Up to a board, one hop a game. */
  async climb(to: number) {
    while (this.at < to) {
      this.set({ at: this.at + 1 });
      await this.ctx.wait(this.ctx.reduced ? 0 : HOP_MS);
      this.set({ over: this.at });
      await this.ctx.wait(REST_MS);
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
  { id: "climb-acted", say: say("acted", "result"), before: (d) => d.act() },
  { id: "climb-some", say: say("some", "odd"), skipAhead: true, before: (d) => d.start(RUNS.careful) },
  { id: "climb-own", say: say("own"), when: () => RUNS.careful.own !== null, before: (d) => d.climb(RUNS.careful.own ?? 0) },
  { id: "climb-deeper", say: say("deeper"), when: () => RUNS.careful.standsOut !== null, before: async (d) => (await d.climb(RUNS.careful.standsOut ?? 0), d.check()) },
  { id: "climb-enough", say: say("enough"), before: (d) => d.act() },
];
export const CLIMB_STEPS: readonly ClimbStep[] = STEPS.map((s) => ({ ...s, clear: ["climb"], under: "climb-spot", vars: () => ({ game: BLANK }) }));

export const part: TutorialPart<ClimbDemo> = { id: "climb", words: ["climb"], plainEnd: true, open: (ctx) => new ClimbDemo(ctx), steps: CLIMB_STEPS, View: ClimbView };
