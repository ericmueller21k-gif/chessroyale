Leaving, what was left after "Leave the dungeon?", and whole item names in a trade (finding 67). All four problems were reproduced on main first.

**What changes for players**
- **Chess Town, the Battle Tower's lobby:** back while "Forfeit your game in progress?" is up closes that question, like its Cancel. It used to ask "Leave Chess Town?" under it.
- **A minion's fight from the maze, left before move 1:** the question now says what happens. After move 1 its words were right and are unchanged.
  - Old: "You'll go home. Nothing goes on your record."
  - New: "You'll go back to the maze, and the Gingerbread Man wins this fight. It counts as a loss." (with that boss's name)
- **Santa's or the Snowman's match after a reload:** leaving it, or its result, goes back to the maze. It used to land at home. A reload before the battle starts, or after the match has closed, still goes home.
- **A trade's cards:** every item's name and color shows whole at every key size, at 11 px, on two lines where one is too short. The picture shrinks to make room.
  - My call: the rows are 96 px on phones (they were 92), as they already are on a computer, because the text can't go smaller.
  - The tightest card, "Puddles' Watering Hose" with two long colors, has a very small picture on a phone (the check asks for 14 px at least).

**Docs:** a battle holds about 1 MB of the pawn's pictures (`town-square.md`), and the internal handbook says which crates sell for coins.

**Checks**
- New, one per fix. Each failed on main and passes here (phone project, run locally): `battle-tower.spec.ts`, `dungeon-save.spec.ts`, `dungeon-santa-arrival.spec.ts`, `trades.spec.ts`. One new unit check for the minion's words.
- Changed: one title in `dungeon-santa-fight.test.ts`, with the same assertions. "…and that it's a loss; after a reload, home" → "…and that it's a loss; not from the maze, home". No check that guards a rule in `eric.md` changed.
- The app's unit tests: 4,695 passed, 4 skipped. The typecheck passes.

**Not in this PR:** other questions in town, such as "Cancel your game request?" in the Hidden Boss's room, seem to have no back handling either. I found this by reading the code and haven't tested it.

**For the merge:** `claude/wide-columns` and `claude/two-boards-xp` change some of the same files.

Sheets on `claude/director-notes`: `notes/sheets/leaving-fixes.png` (before and after) and `notes/sheets/leaving-fixes-key-sizes.png` (the trade at every key size).

Targeted lane.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtmKipDSxFF4VjkA34
