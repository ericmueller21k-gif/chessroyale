import { deviceNow } from "../device-time.ts";

/**
 * The match's clock while a tutorial is open: `Date.now()` is it (device-time.ts), so the game's screens follow it. It keeps the device's time
 * until the part holds it.
 * How a part uses it: 1. every time the demo gives a screen comes from `ctx.clock.now()`.
 * 2. `ctx.clock.hold()` stops every countdown, bar and banner on the screen, `run()` lets them go on, `skip(ms)` jumps ahead.
 */
export class TutorialClock {
  /** The script's time when it was last held or run, and the device's time then. */
  private base: number;
  private since: number;
  private stopped = false;

  constructor(
    /** It was held, run or moved on: the screens are drawn again. */
    private readonly changed: () => void = () => undefined,
    private readonly device: () => number = deviceNow,
  ) {
    this.base = this.since = device();
  }
  /** The script's time. */
  now(): number {
    return this.stopped ? this.base : this.base + this.device() - this.since;
  }
  /**
   * What the screens read: the script's time, creeping on by a thousandth while it's held. (A bar that waits for its next change reads the
   * clock, and only waits again if the time it reads has changed.)
   */
  screen(): number {
    return this.stopped ? this.base + (this.device() - this.since) / 1000 : this.now();
  }
  get held(): boolean {
    return this.stopped;
  }
  hold(): void {
    this.set(this.now(), true);
  }
  run(): void {
    this.set(this.now(), false);
  }
  /** Moves the script's time on at once. */
  skip(ms: number): void {
    this.set(this.now() + ms, this.stopped);
  }
  private set(base: number, stopped: boolean): void {
    this.base = base;
    this.since = this.device();
    this.stopped = stopped;
    this.changed();
  }
}

/**
 * The move clock's bars (`TimerBar`) shrink in an animation of their own, which knows no clock: each is stood where the script's time says,
 * and stopped with it. Called on every drawn frame.
 */
export class BarsOnClock {
  private readonly began = new WeakMap<Animation, number>();
  constructor(private readonly clock: TutorialClock) {}
  sync(root: ParentNode): void {
    const now = this.clock.now();
    for (const el of root.querySelectorAll(".timer-fill"))
      for (const a of el.getAnimations()) {
        const at = Number(a.currentTime ?? 0);
        const began = this.began.get(a) ?? now - at;
        this.began.set(a, began);
        if (this.clock.held && a.playState === "running") a.pause();
        // (Only when it's off: a jump, or the moment it was held.)
        if (Math.abs(now - began - at) > 60) a.currentTime = now - began;
        if (!this.clock.held && a.playState === "paused") a.play();
      }
  }
}
