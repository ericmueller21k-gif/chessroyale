Title: Auto chess between two people: the start screen and the game

Admins can now play Auto chess against another person. Players see no change: `AUTOCHESS_PVP.live` is false.
It builds on the server's PR, which merges first.

**What an admin sees**
- `/autochess` opens on 1 v 1's search stage with Play a bot, Find a player, Cancel and Back, and the puzzle from the start. Nothing moves when a search begins or is refused.
- Play a bot works during a search too. If a match was found at that moment, the other player goes back to searching.
- The game against a person is the bot game's own screen. Each player is at the bottom of their own board, and both watch the same fight. A reload comes back to the game.
- Where short messages show: "Reconnecting…", how long the other player has to come back, and "Tap anything to stay in the game." in the last round before doing nothing loses. Any tap or key counts.
- Leaving asks first. Play again searches again.
- The opponent's name of up to 16 letters shows whole, as yours already did. Short messages, the bot game's too, use more of the board's width.

**Everyone else** goes straight to the bot game, as before.

**On the server:** round 1 is dealt as the meeting begins, so it shows behind it as in the bot game. Its buying still starts when the meeting ends. Each player is also sent their own streaks, and their shop in every step.

**Also changed:** 1 v 1's Cancel now names the test queue it was in. This only matters in tests.

**Lane:** full. Please add `full-e2e`, and have it reviewed before it merges.
Good places to look: `AutoChessPeople` (`AutoChess.tsx`: search, found, leaving), `AcOnline` (`autochess/online.ts`) and `DuelQueue`'s new `game`.

**Not in it:** inviting a friend, and the beta testers' check.

**Checks changed**
- `autochess.spec.ts`, the admin's Settings row: opens the bot game → opens the start screen, and Play a bot opens the bot game.
- `autochess-room.test.ts`: reads the shop's offers from `shop.slots`, now sent with the reroll count.

**Tested:** typecheck of every package; the app's unit tests and the server's for Auto chess, the queue and 1 v 1; the online spec, and the 1 v 1, side menu and home tests this touches; one whole game to 0 HP and an idle player's warning, between two browsers. The rest of the browser specs weren't run here.

**Checks removed:** none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrnmF6AK6nqM9BoaP7
