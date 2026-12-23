import type { TutorialPartId } from "@chessroyale/core";
import type { VNode } from "preact";
import type { TutorialClock } from "./clock.ts";

/**
 * What a tutorial part is written against (docs/areas/tutorial.md). A part is its folder's `index.tsx`, which exports `part`; its lines are
 * in its `words/<language>.json`. Everything else (the box, the light, the glow, the skip, the opening, the end card) is the kit's.
 */
export interface TutorialPart<D> {
  id: TutorialPartId;
  /** Loads what the part draws at its start (a lazy screen's chunk, pictures), under the dark: nothing shows until it's done. */
  load?: () => Promise<unknown>;
  /** The lines he says in the beam of light, before the lights come up (`t()` keys, one box each). */
  opening?: readonly string[];
  /**
   * Your pawn from the beam stays on the screen as the lights come up, in the middle, until the part sends it somewhere (`ctx.pawn.flyTo`)
   * or takes it off (`ctx.pawn.off`). Without this it fades as the lights come up.
   */
  keepPawn?: boolean;
  /** The scripted match behind the part. */
  open(ctx: TutorialContext): D;
  steps: readonly Step<D>[];
  View: (p: { demo: D }) => VNode;
}

export interface Step<D> {
  id: string;
  /** `t()` keys, one box each. */
  say?: string | readonly string[];
  /** The numbers in this step's lines (`{name}`), from the settings, never typed in. */
  vars?: (demo: D) => Record<string, string | number>;
  /** What's lit (see `light.ts`: a `data-tut` name, or `square:e4`). Nothing: `only`'s, or no dimming. */
  light?: string | readonly string[];
  /** The one thing that answers a tap (a `data-tut` name or `square:e4`): it glows, and the step ends on it. */
  only?: string;
  /** Sets the scene up. Its lines wait until it's done. Any time it takes goes through `ctx.wait`. */
  before?: (demo: D) => void | Promise<void>;
  /** What the tap does; the step ends when it's done. */
  after?: (demo: D) => void | Promise<void>;
  /** The kit's transition before this step: `before` runs in the dark. */
  skipAhead?: boolean;
}

/** Your pawn, as the opening leaves it in the middle of the screen. */
export interface StagePawn {
  /** Glides and shrinks into the box of a `data-tut` name or a square, then goes, for the part's own pawn to stand there. */
  flyTo(target: string, ms?: number): Promise<void>;
  off(): void;
}

export interface TutorialContext {
  /** You: your name and your side's pawn stay as your account has them. */
  you: { name: string };
  /** The device asks for less motion: a part's own movement is kept short. */
  reduced: boolean;
  /** The match's time (clock.ts): held until the script runs it. */
  clock: TutorialClock;
  pawn: StagePawn;
  /** Time in a `before` or an `after`. Over at once when the runner is going ahead to `&at=<step>`; never over once the part is left. */
  wait(ms: number): Promise<void>;
  /** Draws the part's View again: call it after changing the demo. */
  redraw(): void;
  /** Called once as the part is left, from any step (timers, listeners). */
  onLeave(fn: () => void): void;
}
