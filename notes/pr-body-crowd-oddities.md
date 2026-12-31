**50 v 50: ten fixes from playing whole games, one to eight real pages, and from five games by a blind player**

What changes for players
- **"Why was I cut?" stays open** until you close it. It vanished after 10 seconds with the cut's screen, and the next tap hit the live match.
- **Coming back in a running game:** only the last move shows. The whole game used to replay while your clock ran.
- **Coming back during a reveal:** the reveal shows. It was "Connecting…" over an empty board until the next round.
- **Coming back later:** the page knows what the votes chose, and the end page says how the game ended ("by checkmate", the move).
- **After a "Restart" vote** the end page counts the 1 v 1 from move 43 (it said 53 or 57).
- **Looking back with «** moves nothing at any key size. The words "back to live" folded over the row; now the status box says them and takes you back, and lights up if you tap the old position.
- **Long names** on the board's tags and in the cut's pile get smaller letters, 7 px at the least, before they end in dots.
- **The cut's headline** stays on one line in every language.
- **End pages:** a loss's title is readable in light mode (dark is unchanged). Plain words when only one device could check a match. A removed player reads "you were removed", not "you left".
- **The time bank's tooltip** says "Time bank". It named +5 s and 30 s whatever clock was voted.

Under the hood
- Two optional fields: `voted` in the lobby message to someone who comes back, `slots` in the results. An older page or server does without them.
- `voted` is also kept in the lobby's own record. No database change.

Checks changed, old → new
- `packages/core/test/xp.test.ts` and `e2e/xp.spec.ts`: "No XP: you left the match." → "No XP: you were removed from the match."
- No guard of `docs/rules/eric.md` changed.

Checks added (each fails on the old code unless said)
- `back-in-crowd.test.ts`, `crowd-midgame.test.ts`, `results-rows.test.ts`: coming back, the votes, the 1 v 1's first move.
- `tag-names.test.ts`: a name's width on two lines (a new function, so there is no old code to fail).
- `e2e/crowd.spec.ts`: the card stays; the cut at 360 px in six languages; « at all 8 key sizes in six languages.

Tests on 67fdfb19: app 5,699, server and core 4,839 and the typecheck pass. Coming back into a 50 v 50 (phone) also passes with main's
page on this server, and with this page on main's server.

Lane: full (the client-server messages change): `full-e2e` and an independent review.
Pictures: branch `stills/crowd-razor-b`, `stills/1` to `13`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtyTV23F2UshRkrpF3
