/**
 * The stand-in clock a part holds. The game's screens count down to a moment in the device's time, so a scripted match can't simply stop:
 * the part keeps its deadlines in the script's time (`now()`), and gives a screen `real(deadline)` as it draws. While the clock is held the
 * kit draws the part's View again a few times a second (Stage.tsx), so a countdown on it stands still.
 */
export class TutorialClock {
  /** The script's time when it was last held or run, and the device's time then (null: held). */
  private base: number;
  private from: number | null = null;
  /** A screen was given a moment while the clock was held: it must be given it again as the device's time goes on (Stage.tsx). */
  standing = false;

  constructor(private readonly device: () => number = Date.now) {
    this.base = device();
  }
  /** The script's time. */
  now(): number {
    return this.from === null ? this.base : this.base + this.device() - this.from;
  }
  get held(): boolean {
    return this.from === null;
  }
  hold(): void {
    this.base = this.now();
    this.from = null;
  }
  run(): void {
    if (this.from === null) this.from = this.device();
  }
  /** Moves the script's time on at once. */
  skip(ms: number): void {
    this.base += ms;
  }
  /** A moment of the script's as the device's time, for a screen that reads `Date.now()`. */
  real(at: number): number {
    if (this.held) this.standing = true;
    return this.device() + at - this.now();
  }
}
