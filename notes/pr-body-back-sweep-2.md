# Back in a queue, a lobby and a game: never off the site, and an open window closes first

The second half of the Back sweep (#1928). Eric, Dec 30: "the back button is taking us back to the screen we were just on."

**What changed for players**
- **Back never leaves a queue, a lobby or a running game for another site,** however it was opened. In a queue it does what the screen's own
  Back does (home, the search still on). In a lobby, a 50 v 50 party or a game it stays, however often it's pressed; so does a queue once its lobby has filled.
- **Forward onto a screen that's gone moves nothing** (a closed window, a queue you left, a finished battle). It left the site, on main too.
- **Once a game is over, Back leaves its end page** for the page it began from (home if there was none), or for the town, the Battle Tower
  or the dungeon. Cut from 50 v 50 or knocked out of Squads, the match is still on, so Back stays until the results.
- **A window open over a game closes first:** the gear and its questions, the moves, the leaderboard, the 1 v 1 chat, etchings, Chandy's
  rifle, and the end page's moves, coins and scoresheets. So does a player's profile: Back used to close the leaderboard behind it.
- **More windows close first:** chat settings, the "Ranked mode" menu, a trade's last check, the coin boost crate, the password and email
  cards, a boss party bot's menu, Boingo's claw machine, "Leave the queue?" and the landing's guest card.
- **Back from Report is the profile.** It showed the profile on Friends' address, and the next Back skipped a page.
- No new texts, nothing moves.

**Checks**
- New, `front-door.spec.ts`: "Back in a queue begun on the site's first page…", "a 1 v 1 opened by its link…", "a running game reopened in a new
  tab…", "a 50 v 50 party on a computer, the shop…", "Forward onto a screen that's gone…", "a 50 v 50 lobby that has filled…".
- New, unit: `front-steps.test.ts`, "a queue, a lobby or a game takes a step…"; `open-windows.test.ts`, "a window opened as another closes…"; `front-steps.test.ts`,
  "a game on screen always has home or its page under it…" and "tells Forward from Back…".
- Added to: `battle-tower`, `dungeon-gate` and `two-boards.spec.ts`, Back twice in the battle; `front-door.spec.ts`, the leaderboard's profile; `claw.spec.ts`, the token row (Back closes each first). `trade-confirm.test.ts`
  gets a stand-in for the browser's history; what it checks is the same.
- Changed (approved by the director; not one of Eric's guards): `tutorial-kit.spec.ts`, "a match that starts closes a tutorial…: one Back leaves
  the match's page" → "…: Back stays in the match, and once it's over and left, one Back is the page before". Back never leaves a running game.
- Removed: none. Run here: 265 tests at phone and computer size (front door, town, home, games, tower, dungeon, trades, tutorials), none failed; all unit
  tests; the typecheck. The seven Back-twice, new-tab, party, Forward and filled-lobby checks fail on the code before the fix.

**Left as they are:** the crate opening, the Squads party window, notices that open by themselves, and the pawn's promotion picker.
**Lane:** targeted (App.tsx, back-steps.ts, front-steps.ts and the windows). Decision: `docs/decisions/2026-12-30-back-queues.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRudcfDQ6tyKdZHXx6m
