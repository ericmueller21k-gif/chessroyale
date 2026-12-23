/**
 * The time the game's screens read. The build puts `gameNow` where they say `Date.now` (packages/app/game-clock.ts lists which files), so
 * a tutorial can stop their clocks, bars and banners (tutorial/clock.ts). With no tutorial open it is `Date.now()`, and nothing else.
 */
let held: (() => number) | null = null;

export const gameNow = (): number => (held ? held() : Date.now());

/** The open tutorial's clock, or null as it closes. */
export function setGameNow(now: (() => number) | null): void {
  held = now;
}
