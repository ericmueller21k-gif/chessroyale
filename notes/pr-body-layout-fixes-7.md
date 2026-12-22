## What changed for players
- **Two boards at once:** the line under a board is whole during the champion's strike ("He strikes!") and after it ("Staggered."). A move a power refuses has shorter words for that box too. (64)
- **Boss names on phones** are whole beside "Strikes after this move", at 11 px or more. The name was fitted only as the bar first showed, so a longer status cut it later. It's fitted again now, by measuring, the same way for every boss. (28)
- **Leaving Santa's or the Snowman's match:** "You'll go back to the maze, and Santa wins this fight. It counts as a loss." Resigning: "You'll leave this match and it counts as a loss." The end page says "Santa wins", with no "1st place of 1". (63)
- **Squads' Relay:** the tails of g, p and y are whole in the turn order. The robots keep their heads on a tablet across with a 1x screen. A trade's cards had the same cut ("Candy Cane"). (65)
- **The players' list in the light theme:** names were at 1.7 and 1.5 to 1 against the white, and are at 5.9 or better now. Dark is as it was. (66)
- **Grex's rockets (27)** were settled by #1668: the row is at least 130 px wide from 900 px up and touches nothing. Only a check is added.

## Not changed
- Lines a pair can't show without a test switch (Hollow's dark, a party's count) can still be cut at 134 px.
- The Abominable Snowman's name is cut beside "Strikes after this move" on phones. Only an admin's test raid can show that; his own fight shows the moves left.

## Checks changed (old -> new)
- `boss-bar.spec.ts`: phone sizes 320, 390, 428 -> 320, 360, 390, 428, and each name beside the longest status. The narrower "room to draw in" figure applied under 360 px -> under 390 px, for the new 360 size; 390 and 428 keep theirs.
- `two-boards.spec.ts`: the strike's two lines, whole at every key size (new).
- `timber.spec.ts`, "a small window's bar": Timber and Dash -> and Grex, two more sizes, his row at least 130 px.
- `squads-three-boards.spec.ts` `rowsLaidOut`: also the tails. `trades.spec.ts`: a card's name whole.
- `panel.spec.ts`: the names' contrast, light and dark (new).
- `dungeon-santa-arrival.spec.ts` and `dungeon-santa-fight.test.ts`: the words when you leave (new).

No check that guards a rule in `docs/rules/eric.md` was changed.

## Tests
Typecheck and every changed check pass here. Each new check failed on main first, except Grex's, since main already has that fix. The e2e line in Santa's arrival was run only on this branch; its unit test failed on main.

Sheet: `notes/sheets/layout-fixes-7.png` on `claude/director-notes`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrKqEy5kHRs2gVhskA
