/**
 * While a tutorial is open, and only then, `Date.now` is its match's clock (tutorial/clock.ts), so the game's real screens stand still with it.
 * The device's own time is kept here for what mustn't follow it: the tutorial's own waits, and what lives on outside it (docs/areas/tutorial.md).
 */
let own: typeof Date.now | null = null;

/** The device's time, whatever `Date.now` is now. */
export const deviceNow = (): number => (own ?? Date.now)();

/** Makes `now` what `Date.now` answers. Answers the way back (called twice, or after another clock took over, it changes nothing). */
export function wearClock(now: () => number): () => void {
  own ??= Date.now;
  Date.now = now;
  return () => {
    if (!own || Date.now !== now) return;
    Date.now = own;
    own = null;
  };
}
