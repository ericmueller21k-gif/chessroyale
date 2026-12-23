# The 50 v 50 tutorial (Dec 23, 2026)

- **A real match, fixed ahead of time.** The game's own rules (`MatchRunner`) run on the device with 99 bots, one fixed game and every
  move's engine score worked out beforehand (`crowd/game.json`, rebuilt by `packages/app/scripts/tutorial-crowd-game.ts`). Every score, place and cut on
  screen is what a real match would give. No engine, server, XP or saved game.
- **You win it,** with a checkmate you play yourself in the 1 v 1. It shows how a side wins and ends the part well.
- **What only shows has its own dice** (`look` in `demo.ts`), so a browser's timing can't change the match.
- **Real screens** got `data-tut` names and three optional props with today's behavior as the default: `coach` (Play), `firstHint` (Vote) and
  `practice` (Results).
