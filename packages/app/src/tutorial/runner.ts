import type { Line, Step, TutorialPart } from "./types.ts";

/**
 * Walks a part's steps (no screen in here: Stage.tsx draws it, the unit tests play it). A step sets its scene (`before`), says its lines
 * one box at a time, waits for a tap or for its one glowing thing, does what the tap does (`after`), and the next begins. Nothing times out.
 */
export type RunnerState =
  /** The scene is being set or the tap is being played out: no box, no tap taken. */
  | { kind: "scene"; dark: boolean }
  /**
   * A line up. `said`: the step has none of its own, so his last words stay up, whole (none yet: `line` null). `last`: the step's last box,
   * where its `only` glows.
   */
  | { kind: "line"; line: Line | null; said: boolean; at: number; whole: boolean; last: boolean }
  | { kind: "done" };

export interface RunnerHost {
  /** The state changed: draw it. */
  changed(): void;
  now(): number;
  /** How long a line takes to type (ms). */
  typeMs(line: Line): number;
  /** A step of the part threw: the tutorial can't go on. */
  failed(error: unknown): void;
  /** The skip-ahead's dark, in and out. */
  dark(on: boolean): Promise<void>;
}

const list = <T extends Line>(v: T | readonly T[] | undefined): readonly T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v as T]);

/** What a step lights: its `light`, else its `only`. */
export const litNames = (s: Step<never>): readonly string[] => list<string>(s.light ?? s.only);
export const linesOf = (s: Step<never>): readonly Line[] => list<Line>(s.say);

export class Runner<D> {
  state: RunnerState = { kind: "scene", dark: false };
  index = 0;
  /** Going ahead to `&at=<step>`: every wait is over at once (`ctx.wait` reads it). */
  fast = false;
  private box = 0;
  private left = false;
  private back = false;
  /** His last words. */
  private said: Line | null = null;

  constructor(
    readonly part: TutorialPart<D>,
    readonly demo: D,
    private readonly host: RunnerHost,
  ) {}

  get step(): Step<D> | undefined {
    return this.part.steps[this.index];
  }

  /**
   * From the first step, or from `at`: the steps before it are played through at once, so the scene is as they leave it. `back`: a return to a
   * place kept, which begins like a skip ahead, its scene set in the dark (that's on already).
   */
  start(at?: string | null, back = false): Promise<void> {
    this.back = back;
    return this.from(at).catch((e) => this.host.failed(e));
  }

  private async from(at?: string | null): Promise<void> {
    const to = at ? this.part.steps.findIndex((s) => s.id === at) : 0;
    if (to > 0) {
      this.fast = true;
      const { piece } = this.part.steps[to]!;
      // (The kit's own first steps, the opening's, are in no piece: they lift its black.)
      for (const s of this.part.steps.slice(0, to).filter((s) => s.piece === undefined || s.piece === piece)) {
        this.index = this.part.steps.indexOf(s);
        await s.before?.(this.demo);
        const last = linesOf(s as Step<never>).at(-1);
        if (last) this.say(last);
        await s.after?.(this.demo);
        if (this.left) return;
      }
      this.fast = false;
    }
    await this.begin(Math.max(0, to));
  }

  /** A tap: `onGlow`, on the one thing that glows. Answers whether it did anything (false: the glow gives its pulse). */
  tap(onGlow: boolean): boolean {
    const s = this.state;
    if (s.kind !== "line") return true;
    // (A tap on the glow while he's still talking is the tap he's asking for: it isn't spent on showing the line.)
    if (!(onGlow && s.last) && !this.typed()) {
      this.set({ ...s, whole: true });
      return true;
    }
    if (!s.last) {
      this.line(this.box + 1);
      return true;
    }
    if (this.step?.only && !onGlow) return false;
    this.finish().catch((e) => this.host.failed(e));
    return true;
  }

  /** The line up has typed out. */
  typed(): boolean {
    const s = this.state;
    return s.kind !== "line" || s.line === null || s.whole || this.host.now() - s.at >= this.host.typeMs(s.line);
  }

  /** The part is left: nothing it was doing goes on. */
  leave(): void {
    this.left = true;
  }

  private set(s: RunnerState): void {
    if (this.left) return;
    this.state = s;
    this.host.changed();
  }

  private async begin(i: number): Promise<void> {
    this.index = i;
    const s = this.step;
    if (!s) return this.set({ kind: "done" });
    if (s.when && !s.when(this.demo)) return this.begin(i + 1);
    if (s.skipAhead || this.back) {
      this.set({ kind: "scene", dark: true });
      if (!this.back) await this.host.dark(true);
      this.back = false;
      if (this.left) return;
      await s.before?.(this.demo);
      if (this.left) return;
      await this.host.dark(false);
    } else {
      this.set({ kind: "scene", dark: false });
      await s.before?.(this.demo);
    }
    if (this.left) return;
    // (Nothing to say and nothing to tap: a moment of the match that just plays.)
    if (!linesOf(s as Step<never>).length && !s.only) return this.finish();
    this.line(0);
  }

  /** His words from now on, with the numbers they have as he says them. */
  private say(l: Line): void {
    const vars = this.step?.vars?.(this.demo);
    this.said = typeof l === "string" ? (vars ? { k: l, vars } : l) : { k: l.k, vars: { ...vars, ...l.vars } };
  }

  private line(n: number): void {
    const lines = linesOf(this.step as Step<never>);
    this.box = n;
    const own = lines[n];
    if (own) this.say(own);
    this.set({ kind: "line", line: this.said, said: !own, at: this.host.now(), whole: !own, last: n >= lines.length - 1 });
  }

  private async finish(): Promise<void> {
    this.set({ kind: "scene", dark: false });
    await this.step?.after?.(this.demo);
    if (!this.left) await this.begin(this.index + 1);
  }
}
