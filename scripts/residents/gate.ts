/**
 * The residents' way into the 1 v 1 queue (QueueGate), apart from the rest of the program so it's tested alone (no engine, no network).
 */
import { RESIDENTS, type Rng } from "@chessroyale/core";
import { between, lineBandOf, nextInLine } from "./profiles.ts";

/**
 * Lets residents into the queue a few at a time: at most `maxWaiting` unpaired at once, each `gapSeconds` after the last (quicker
 * when many are waiting to get in), so the line usually holds one resident alone for a while. A resident of a rating band nobody in
 * line holds goes first (`bands`, nextInLine), so a player at any rating finds one near (docs/decisions/2026-12-02-residents-spread.md).
 */
export class QueueGate {
  private waiters: { band: number; go: (leave: () => void) => void }[] = [];
  private inLine: number[] = [];
  private nextAt = 0;
  private closed = false;
  private timer: ReturnType<typeof setInterval>;

  constructor(
    private readonly rng: Rng,
    private readonly s = RESIDENTS.duel.queue,
  ) {
    this.timer = setInterval(() => this.tick(), 500);
  }

  /** Waits for a turn in the queue (a resident at `rating`); the answer is called on leaving it (paired, cancelled or refused). */
  enter(rating: number): Promise<() => void> {
    if (this.closed) return Promise.resolve(() => undefined);
    const band = lineBandOf(rating, this.s.bands);
    return new Promise((resolve) => this.waiters.push({ band, go: resolve }));
  }

  get waiting(): number {
    return this.waiters.length;
  }

  get queued(): number {
    return this.inLine.length;
  }

  /** One look at the line (every half second; tests call it). */
  tick(now = Date.now()) {
    if (!this.waiters.length || this.inLine.length >= this.s.maxWaiting || now < this.nextAt) return;
    const i = nextInLine(this.waiters.map((w) => w.band), this.inLine, this.rng);
    const next = this.waiters.splice(i, 1)[0]!;
    this.inLine.push(next.band);
    const [a, b] = this.waiters.length > 2 ? [1, 4] : this.s.gapSeconds;
    this.nextAt = now + between(this.rng, a, b) * 1000;
    let left = false;
    next.go(() => {
      if (left) return;
      left = true;
      this.inLine.splice(this.inLine.indexOf(next.band), 1);
    });
  }

  /** Everyone waiting goes in at once (the program is stopping: they see it and leave). */
  close(): void {
    this.closed = true;
    clearInterval(this.timer);
    for (const w of this.waiters.splice(0)) w.go(() => undefined);
  }
}
