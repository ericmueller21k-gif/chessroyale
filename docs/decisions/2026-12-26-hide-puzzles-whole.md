# Hide puzzles takes the whole of it away (Dec 26, 2026)

Eric: "When you tap hide puzzle, it should remove the whole thing, the whole container, and then it should like resize the screen to be
like as if it doesn't exist ever … it should switch to show there, and then it should stay there forever. Like it's a switch on your
account". It replaces Dec 21's empty, dimmed board (2026-12-21-hide-puzzles.md), on the 1 v 1 search and Auto chess's start.

Hidden, the stage is the plain one: the pawns as big as they'd be with no puzzles in the game, and "Show puzzles" small over the right end
of the row of buttons. Nothing of a puzzle loads. It's an exception, named by Eric, to "nothing hidden, nothing shifts".

Calls:
- **On the account:** `users.puzzles_off` (1 hidden, 0 shown, NULL never chosen), POST /api/me/puzzles. NULL leaves the device's own choice
  from before in force. The device keeps a copy, so the screen is right before the account has loaded.
- A change that wasn't saved goes back and says why, like Settings' switches.
- One change per `SEARCH_PUZZLES.hideTapMs`, as before.
- When an opponent arrives, the versus moment keeps the stage it had, hidden or not, so nothing moves.
