# PLAY opens your own 1 v 1 from any device

**What changes for players**
- **PLAY with your 1 v 1 still going opens that game**, on any device or tab, as Auto Chess does. It opens as your own game going on, never as an opponent just found.
- **A Leave pressed with no connection** is taken back by coming in again, and said after all if you back out before you were let in.
- **A Resign pressed with no connection stands**, even if you come back into that game first.
- **A phone does less work in a match** (nothing on screen changes): the computer's scoreboard beside the board, drawn there out of sight, is now drawn only where its column shows. In a 50 v 50 and its tutorial that was 51 rows beside the 3 shown.

**The rules now**
- An account is in one ranked game at a time (Dec 3, unchanged).
- A game opened by PLAY hears that its player knows of it, as when a search finds it.
- The queue's Cancel changes nothing for a player who is in the game. Leaving is said in the game.

Decision: `docs/decisions/2026-12-24-back-into-your-1v1.md`.

**Words:** none added. Removed: "You're already in a 1 v 1 game. Finish it before you start another one." (`server.alreadyPlaying`).

**Lane: full.** It touches ranked's PLAY and Cancel (`index.ts`, `matchmaker.ts`, `duel-room.ts`).

**Changed checks (old → new)**
- `duel-room.test.ts`, the queue's Cancel from a player who saw the game: in the vote and after moves the player was connected → has gone. In the game, it changes nothing (a new check).
- `parting-word.test.ts`, coming back in: takes back any last word → a Leave only. A Resign stands (a new check).
- `server-lines.test.ts`: the removed line is off its list.
- `engine-pool.test.ts`: its stand-in queue can answer that a game is still open.
- New: two in `parting-word.test.ts`, one each in `duel-queue.test.ts`, `duel-room.test.ts` and `engine-pool.test.ts`, one step in `back-into-match.spec.ts` (a second device).
- `tower-party.spec.ts`: the rows on screen are 2 → all rows in the page are 2 (the cause of its flake). New: the list beside the board comes and goes as a tablet turns.
- `back-into-match.spec.ts`: new, on a computer the list is there in every frame the game's board is.
- None in `docs/rules/eric.md` touched.

**Tests:** the new unit checks failed on the old code first. On this branch: all 8,696 app and server unit tests and the whole typecheck pass, and on a phone a second device going back into the game and the tower party. Before main was merged in: Cancel then PLAY on a phone; back into a 50 v 50 and Squads, the 50 v 50's layout and the column rule on a computer; the 50 v 50 tutorial on both. CI runs the rest.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtgF8BGFqqJdbofuHh
