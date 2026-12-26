Eric's notes of Dec 26, evening, from playing on his iPhone.

**What a player sees**
- **Hide puzzles** (1 v 1's search, Auto chess's start): the whole puzzle area goes and the page looks as if it never existed; a small "Show puzzles" in the corner. Saved to the account (`users.puzzles_off`), and nothing loads while hidden.
- **Feet on one line:** your pawn's base is level with the boss's soles on every end page, and with the champion's and the boss's in a battle on a computer.
- **The Stranger's storm:** the champion can't be tapped for its three turns.
- **The Handbook** tells of a boss you unlock by a win only once you have him, and no longer says a hidden boss waits in town.
- **Squads' little boards:** nothing lies on a board or on the one beside it.
- **The champion's menu** loses its small white triangle.
- **Words:** "your champion" where a line is about whichever champion you have; HunChess AntiCheat "checks every move and acts on obvious cheaters by itself".
- **The 1 v 1 tutorial's vote** (admins): you Rapid, they Bullet, it lands on Blitz.

**Changed checks (no guard's meaning changed)**
- `ranked-1v1.spec.ts` "Hide puzzles": the board "keeps its box, empty and dimmed" → it's gone, on the account, in Auto chess too, and an opponent arriving moves nothing.
- `handbook.test.ts`: "never names the Hidden Boss" → never tells of him; bosses won are told of only when unlocked.
- `account-data.test.ts`, `permissions-table.ts`: the new column and route. `account-load.test.ts`: a save that failed goes back, for the puzzles too.
- `champion-words`, `champions`, `refused`, `boss-told`, `tutorial-duel`, `battle-tower.spec.ts:1248`: the new words and picks.
- `dock-words.test.ts`: four pinned lines say "Your champion" for "The God King"/"The God Queen".
- Added: `hide-puzzles.test.ts`; `body-height.test.ts` (soles); `boss-side.spec.ts` (the feet within 3 px, added to a guard, nothing removed); `stranger.spec.ts` (the button off in the storm).

Full lane (a stored column), with an independent review. It found five problems, each fixed with a check: a Hide puzzles save that fails, the last account's bosses in the Handbook after signing out, the Handbook moving as those lines arrive, the versus moment during a failed save, and your pawn's feet on tower floors' end pages. Decisions: `2026-12-26-hide-puzzles-whole.md`, `-feet-storm-handbook.md`, `-tutorial-notes-words-and-boards.md`, `-anticheat-acts.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
