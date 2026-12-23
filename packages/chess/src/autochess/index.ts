/**
 * Auto Chess's rules (docs/areas/autochess.md), with no screen, sound or network in them: the bot game (packages/app), a game between two
 * people (packages/server) and the sims (packages/sim) all play by these, so there is one copy of each rule.
 */
export * from "./types.ts";
export * from "./army.ts";
export * from "./shop.ts";
export * from "./level.ts";
export * from "./economy.ts";
export * from "./position.ts";
export * from "./fight.ts";
export * from "./adjust.ts";
export * from "./bot.ts";
export * from "./chat.ts";
// (Both of these name their two sides `Side`: a lock's is "you" or "bot", a reveal's "you" or "them".)
export * from "./lockin.ts";
export { boardChanges, botChanges, botSeen, revealGroup, revealsAt, revealTimes, type BoardChange, type Revealed, type RevealPiece, type Side as RevealSide } from "./reveal.ts";
export * from "./pvp.ts";
