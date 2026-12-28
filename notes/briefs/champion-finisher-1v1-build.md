# Build: the champion's finisher in 1 v 1

The mock is on `claude/finisher-1v1-mock` (1c011058; clips on `stills/finisher-1v1`, sent to Eric Dec 28). Keep what the clips show. Its author's list of what a real build needs, by file and line, is under "Findings" below. Branch `claude/finisher-1v1` from main, after #1875 is merged.

**Decided (director):**
- Phone: on the board before the end page, 4.2 s, a tap anywhere outside the chat goes straight to the page. A tap or typing in the chat never skips and is never lost: with the chat's box in use as the game ends, he doesn't play and the page opens as today.
- Computer: on the end page's board, nothing waits.
- Both players and a town watcher see the winner's champion. Mate, resignation, lost on time: the same. A draw, a called-off game, a bot's or town table's game: nothing.
- The winner's champion, color and primary/secondary come from the server's own read of the account, fixed as the game is made, as an optional field. Never a device's word. Read only the one worn, in the read PLAY already makes if it can join it.
- No champion worn, an older server or a field missing: the God King in the winner's side's armor.
- Practice players (residents) get one the way they get their looks (`bot-looks.ts`): from their own id, the same one every time, about half with the God King and the rest spread over the champions on sale in the common colors.
- A champion's file: asked for at the versus moment, both players'. Not in when the game ends: straight to the page, no wait.
- A reload or a finished game opened again never plays it. Stepping back through the moves ends it and stands the king up.
- Anything thrown: straight to the page.
- Reduced motion as in the mock.
- Sounds: `finisherPlan`'s, at the champion's volume; no double with the game-over sound (say what you found).
- Nothing about the game itself may wait for it: the result, rating, rank points, the rematch offer and the next search go at the same times as today.

**Lane: full** (the protocol). An independent review follows. Tests: one spec for both players at once (win, loss, resignation, tap to skip, chat in use, reload, step back), a unit test for the server's field incl. ownership and an older app, the place on the board for a king on every square, all champions.
**Watch:** `e2e/ranked-1v1.spec.ts` and others that wait for the end page right after a game on a phone: tell the director which wait for it and how you handle them; don't change an old check without saying so.

## Findings (the mock's author)
WHAT THE REAL BUILD NEEDS'); j=t.find('
