import type { Step, TutorialPart } from "./types.ts";

/**
 * Walks a part's steps (no screen in here: Stage.tsx draws it, the unit tests play it). A step sets its scene (`before`), says its lines
 * one box at a time, waits for a tap or for its one glowing thing, does what the tap does (`after`), and the next begins. Nothing times out.
 */
export type RunnerState =
  /** The scene is being set or the tap is being played out: no box, no tap taken. */
  | { kind: "scene"; dark: boolean }
  /** A line up (`key`), or none (`key` null: the step only asks for its tap). `last`: the step's last box, where its `only` glows. */
  | { kind: "line"; key: string | null; at: number; whole: boolean; last: boolean }
  | { kind: "done" };

export interface RunnerHost {
  /** The state changed: draw it. */
  changed(): void;
  now(): number;
  /** How long a line takes to type (ms). */
  typeMs(key: string): number;
  /** The skip-ahead's dark, in and out. */
  dark(on: boolean): Promise<void>;
}

const list = (v: string | readonly string[] | undefined): readonly string[] => (v === undefined ? [] : typeof v === "string" ? [v] : v);

/** What a step lights: its `light`, else its `only`. */
export const litNames = (s: Step<never>): readonly string[] => list(s.light ?? s.only);
export const saidKeys = (s: Step<never>): readonly string[] => list(s.say);

export class Runner<D> {
  state: RunnerState = { kind: "scene", dark: false };
  index = 0;
  /** Going ahead to `&at=<step>`: every wait is over at once (`ctx.wait` reads it). */
  fast = false;
  private box = 0;
  private left = false;

  constructor(
    readonly part: TutorialPart<D>,
    readonly demo: D,
    private readonly host: RunnerHost,
  ) {}

  get step(): Step<D> | undefined {
    return this.part.steps[this.index];
  }

  /** From the first step, or from `at`: the steps before it are played through at once, so the scene is as they leave it. */
  async start(at?: string | null): Promise<void> {
    const to = at ? this.part.steps.findIndex((s) => s.id === at) : 0;
    if (to > 0) {
      this.fast = true;
      for (const s of this.part.steps.slice(0, to)) {
        await s.before?.(this.demo);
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
    if (!(onGlow && s.last) && s.key !== null && !this.typed()) {
      this.set({ ...s, whole: true });
      return true;
    }
    if (!s.last) {
      this.line(this.box + 1);
      return true;
    }
    if (this.step?.only && !onGlow) return false;
    void this.finish();
    return true;
  }

  /** The line up has typed out. */
  typed(): boolean {
    const s = this.state;
    return s.kind !== "line" || s.key === null || s.whole || this.host.now() - s.at >= this.host.typeMs(s.key);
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
    if (s.skipAhead) {
      this.set({ kind: "scene", dark: true });
      await this.host.dark(true);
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
    if (!saidKeys(s as Step<never>).length && !s.only) return this.finish();
    this.line(0);
  }

  private line(n: number): void {
    const keys = saidKeys(this.step as Step<never>);
    this.box = n;
    this.set({ kind: "line", key: keys[n] ?? null, at: this.host.now(), whole: false, last: n >= keys.length - 1 });
  }

  private async finish(): Promise<void> {
    this.set({ kind: "scene", dark: false });
    await this.step?.after?.(this.demo);
    if (!this.left) await this.begin(this.index + 1);
  }
}
