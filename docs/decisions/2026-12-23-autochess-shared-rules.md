# Auto Chess: one copy of the rules, shared (Dec 23, 2026)

Eric, Dec 23: "If pvp isn't built yet have a helper build casual 1v1 for it."

**What changed.** Auto Chess's rules (the shop, armies, gold, levels, the reveal, the move step, the fight, the bot and the meeting's lines)
moved from `packages/app/src/autochess/` to `packages/chess/src/autochess/`, imported as `@chessroyale/chess/autochess`. Nothing changes for
players.

**Why.** In a game between two people the server decides everything, and it can't import the app's code. A second copy on the server would
drift from the bot game's.

**The call.** They sit in `packages/chess` because the fight uses the HunChess engine there. Words, sounds, hops, the hit particles and the
link to the engine's worker stay in the app.
