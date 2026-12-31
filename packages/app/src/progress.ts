/** Marks this close together (ms) are drawn as one: every mark redraws the match's whole screen, and a 50 v 50 has 50 in a turn. */
export const MARK_STEP_MS = 50;

/**
 * Who has moved this round, for the leaderboard's green "done" marks. Bots
 * finish at their recorded thinking time; humans when their move arrives.
 * Once the round is locked, anyone still thinking finishes in a quick stagger
 * so the board lights up before the reveal.
 */
export class RoundProgress {
  done = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** When each bot still thinking finishes (Date.now() values). */
  private due = new Map<string, number>();
  /** When bots' marks were last drawn. */
  private drawnAt = 0;

  constructor(private readonly onChange: () => void) {}

  /** A new round: bots finish `botsDoneIn[id]` ms after the clock starts, `startsInMs` from now (negative: the round began before you came
   * back to it, Dec 22). A bot already past its time is done from the first draw, so the count never starts over. */
  start(botsDoneIn: Readonly<Record<string, number>>, startsInMs = 0) {
    this.reset();
    const now = Date.now();
    for (const [id, ms] of Object.entries(botsDoneIn)) {
      const at = now + startsInMs + ms;
      this.due.set(id, at);
      if (at < now) this.done.add(id);
    }
    this.schedule();
  }

  /** The clock stood still (the King's strike): bots still thinking finish `ms` later. */
  postpone(ms: number) {
    for (const [id, at] of this.due) if (!this.done.has(id)) this.due.set(id, at + ms);
    this.schedule();
  }

  private schedule() {
    clearTimeout(this.timer);
    let next = Infinity;
    for (const [id, at] of this.due) if (!this.done.has(id)) next = Math.min(next, at);
    // (On time, unless marks were drawn less than a step ago: then with whoever else is due by the step's end.)
    if (next < Infinity) this.timer = setTimeout(() => this.markDue(), Math.max(0, next - Date.now(), Math.min(MARK_STEP_MS, this.drawnAt + MARK_STEP_MS - Date.now())));
  }

  /** Everyone whose time has come, in one redraw. */
  private markDue() {
    const now = Date.now();
    for (const [id, at] of this.due) if (at <= now) this.done.add(id);
    this.drawnAt = now;
    this.schedule();
    this.onChange();
  }

  mark(id: string) {
    if (this.done.has(id)) return;
    this.done.add(id);
    this.onChange();
  }

  /** Everyone in `ids` not done yet finishes within `ms`, staggered. Resolves once they all have. */
  finishAll(ids: readonly string[], ms = 1200): Promise<void> {
    const left = ids.filter((id) => !this.done.has(id));
    const now = Date.now();
    this.due = new Map(left.map((id) => [id, now + 120 + Math.random() * (ms - 120)]));
    this.schedule();
    if (!left.length) return Promise.resolve();
    return new Promise((resolve) => setTimeout(resolve, ms + 60));
  }

  /** The reveal is on: no screen shows the marks any more, so those still to come are made without a redraw (Dec 31). */
  rest() {
    clearTimeout(this.timer);
    for (const id of this.due.keys()) this.done.add(id);
  }

  reset() {
    clearTimeout(this.timer);
    this.due = new Map();
    this.done = new Set();
  }
}
