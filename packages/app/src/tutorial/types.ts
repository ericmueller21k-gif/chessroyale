import type { VNode } from "preact";
import type { TutorialClock } from "./clock.ts";
import type { TutorialId } from "./open.ts";

/**
 * What a tutorial part is written against (docs/areas/tutorial.md). A part is its folder's `index.tsx`, which exports `part`; its lines are
 * in its `words/<language>.json`. Everything else (the box, the light, the glow, the skip, the opening, the end card) is the kit's.
 */
export interface TutorialPart<D> {
  id: TutorialId;
  /** The folders its lines are in, when they aren't its own alone (in-a-row.tsx). */
  words?: readonly string[];
  /** Loads what the part draws at its start (a lazy screen's chunk, pictures), under the dark: nothing shows until it's done. */
  load?: () => Promise<unknown>;
  /** The lines he says in the beam of light, before the lights come up (one box each; values as in `say`, and `{name}` is yours). */
  opening?: readonly Line[];
  /**
   * Your pawn from the beam stays on the screen as the lights come up, in the middle, until the part sends it somewhere (`ctx.pawn.flyTo`)
   * or takes it off (`ctx.pawn.off`). Without this it fades as the lights come up.
   */
  keepPawn?: boolean;
  /** It starts on its own page, already dimmed, with no beam of light first: the page draws your pawn itself. (`opening` and `keepPawn` don't apply.) */
  straight?: boolean;
  /** The screen under the opening draws you as the town does: in your own pawn color, on your ride. Without this, as a match does: White, on foot. */
  asInTown?: boolean;
  /** Played or skipped, the part just closes, with no end card (the locker walk played from the list; after a part's free crate, that part's end card comes after it). */
  plainEnd?: boolean;
  /** The scripted match behind the part. */
  open(ctx: TutorialContext): D;
  steps: readonly Step<D>[];
  View: (p: { demo: D }) => VNode;
}

/** A line: its key, or its key with values of its own (`{ k: "tutorial.duel.clock", vars: { minutes: 5 } }`). */
export type Line = string | { k: string; vars: Record<string, string | number> };

export interface Step<D> {
  id: string;
  /** His lines, one box each. None: his last words stay up until the step's tap (a move's second tap, its square). */
  say?: Line | readonly Line[];
  /** The numbers in all this step's lines (`{name}`), from the settings, never typed in. */
  vars?: (demo: D) => Record<string, string | number>;
  /** What's lit (see `light.ts`: a `data-tut` name, `square:e4`, or a vote zone's `vote-zone-<option>`). Nothing: `only`'s, or no dimming. */
  light?: string | readonly string[];
  /** What his box keeps clear of besides what's lit, wherever there's room (the same names): something to read. */
  clear?: readonly string[];
  /** On a computer he stands right under this (the same names), lined up with its left edge, where that covers nothing lit and none of `clear`. */
  under?: string;
  /** The one thing that answers a tap (the same names, in a pop-up too): it glows, and the step ends on it.
   * A move on the board is two steps, its piece then its square: tapped one after the other, or dragged from one to the other. */
  only?: string;
  /** Sets the scene up. Its lines wait until it's done. Any time it takes goes through `ctx.wait`. */
  before?: (demo: D) => void | Promise<void>;
  /** Asked as the step's turn comes: false, and it's passed over. */
  when?: (demo: D) => boolean;
  /** What the tap does; the step ends when it's done. */
  after?: (demo: D) => void | Promise<void>;
  /** The kit's transition before this step: `before` runs in the dark. */
  skipAhead?: boolean;
  /** Which piece it's in (in-a-row.tsx). Going ahead passes over the other pieces' steps: they leave nothing a later one needs. */
  piece?: number;
}

/** Your pawn, as the opening leaves it in the middle of the screen. */
export interface StagePawn {
  /** Glides and shrinks onto the pawn in a `data-tut` name (or into its box, if none is drawn in it), then goes, for the part's own pawn to stand there. */
  flyTo(target: string, ms?: number): Promise<void>;
  off(): void;
}

export interface TutorialContext {
  /** You: your name and your side's pawn stay as your account has them. */
  you: { name: string };
  /** The device asks for less motion: a part's own movement is kept short. */
  reduced: boolean;
  /**
   * The match's time, which every screen reads as `Date.now()` until the end card: `hold()`, `run()`, `skip(ms)` (clock.ts). In a battle played by
   * `SoloMatch`'s `demo` (solo-demo.ts) your move's clock stands still by itself: there, leave this one running and never hold it on your turn.
   */
  clock: TutorialClock;
  pawn: StagePawn;
  /** Time in a `before` or an `after`. Over at once when the runner is going ahead to `&at=<step>`; never over once the part is left. */
  wait(ms: number): Promise<void>;
  /** The runner is going ahead to a later step (a return, `&at=`): nothing plays, a step only leaves things as its end does. */
  ahead(): boolean;
  /** A return, its step's scene still being set in the dark: nobody sees it play. */
  unseen(): boolean;
  /** Draws the part's View again: call it after changing the demo. */
  redraw(): void;
  /**
   * Called once as the part is left, from any step: skipped, broken, or played to its end, as the end card comes up over it. Stop everything that
   * runs or sounds (a scene, a match, timers, listeners); the View stays drawn under the card, so leave what it draws from.
   */
  onLeave(fn: () => void): void;
}
