/**
 * What a boss may call the champion it attacks: only the God King is a "king", and only he and a champion with `majesty` (champion-voices.ts)
 * "majesty". champion-on.ts, which knows who's in play, says so here: boss-beats.ts asks, and it's read outside the app too (the dungeon's
 * sims), where champion-on.ts and its page can't be.
 */
export type Called = "king" | "majesty" | "other";
let ask: () => Called = () => "king";
export const called = (): Called => ask();
export const sayCalled = (now: () => Called): void => void (ask = now);
