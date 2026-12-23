Title: Auto chess between two people: the start screen and the game

Admins can now play Auto chess against another person. Players see no change: `AUTOCHESS_PVP.live` is false.
It builds on #1692, which is on main.

**What an admin sees**
- `/autochess` opens on 1 v 1's search stage with Play a bot, Find a player, Cancel and Back, and the puzzle from the start. Nothing moves when a search begins or is refused.
- Play a bot works during a search too. If a match was found at that moment, the other player goes back to searching.
- The game against a person is the bot game's own screen. Each player is at the bottom of their own board, and both watch the same fight. A reload comes back to the game.
- Where short messages show: "Reconnecting…", how long the other player has to come back, and "Tap anything to stay in the game." in the last round before doing nothing loses. Any tap or key counts.
- Leaving asks first, and the server hears it even if the connection was down. Play again searches again.
- A found game that hasn't opened after 4 s lets you go Back. One that closed, or isn't yours, returns to the start with the reason.
- The opponent's name opens their profile over the game. Challenge is greyed there, as making a new game would leave this one.
- The opponent's name of up to 16 letters shows whole, as yours already did. Short messages, the bot game's too, use more of the board's width.

**Everyone else** goes straight to the bot game, as before.

**On the server:** round 1 is dealt as the meeting begins, so it shows behind it as in the bot game. Its buying still starts when the meeting ends. Each player is also sent their own streaks, and their shop in every step. `GET /api/autochess/game/CODE` now answers 403 to anyone but the game's two players.

**Also changed:** 1 v 1's Cancel now names the test queue it was in. This only matters in tests.

**Lane:** full. Please add `full-e2e`, and have it reviewed before it merges.
Good places to look: `AutoChessPeople` (`AutoChess.tsx`: search, found, leaving), `AcOnline` (`autochess/online.ts`) and `DuelQueue`'s new `game`.

**Not in it:** inviting a friend, and the beta testers' check.

**Checks changed**
- `autochess.spec.ts`, the admin's Settings row: opens the bot game → opens the start screen, and Play a bot opens the bot game.
- `autochess-room.test.ts`: reads the shop's offers from `shop.slots`, now sent with the reroll count.

**Tested** with main 6bdeaf865 merged in: typecheck of every package; the app's unit tests and the server's for Auto chess, the queue and 1 v 1; on a phone, the online spec and `autochess.spec.ts`; on a phone and a computer, `autochess-board.spec.ts` and `friends.spec.ts`. Before that merge: `autochess.spec.ts` on a computer, and one whole game to 0 HP between two browsers. 17 guards and fixes were removed once each, and a unit test failed every time. The other browser specs weren't run here.
**Checks removed:** none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrnmF6AK6nqM9BoaP7
