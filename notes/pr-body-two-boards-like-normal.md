# Two boards: a normal minion's fight with a second board
Eric, Dec 22: "Look at how small my guy is on the right … I also lost my trophy to automatically … The only difference should be 2 boards than our normal goddamn code."

**What a player sees**
- Cocoa and Nutmeg's match is drawn by the normal fight's own screens, once per board (`pane.ts`). The look-alike boards, dock line and Leave button are gone.
- Your pawn and the God King are the size of a normal minion's fight at every key size (king 356 px and pawn 277 px at 2000 x 1114; the king was 90). The boards give way. Stills: branch `stills/two-boards`, commit a1e1eadfb: every key size in light and dark, a strike at 1366 x 768, the two longest tips at 360 x 640, and a normal fight at 2000 x 1114.
- A computer has the boards side by side, both move lists under the left one, each named for its minion, and the two figures under the right one. A phone has the boards stacked.
- "My trophy" is the admins' win-at-once button. A computer draws it in the fight's title line, which this screen left out. It's back, with the engine move, and wins both boards. On a phone both are at the top line's left end, where the God King's words can't cover them.
- A minion's bubble keeps one place and covers no name, level or moves left. The God King's keeps one place too, clear of every button, board and move list, for every champion's longest line; on the smallest phones the longest tips are in the subtitles' plain font at 11 px, which takes fewer lines. On a computer each board's line and arrows are in front of the God King's raised sword.
- The side menu shows icons or labels where a normal fight does (icons at 1366 x 768). The bars say Little Snowman and Little Reindeer, as Tinsel's and Sprout's fights do.

| | Normal minion's fight | Before | Now |
|---|---|---|---|
| Gear (sound, music, look, Resign with its confirm) | yes | Leave, two taps | the same gear |
| Boss bar, level, moves left | yes | name and portrait | the same bar; a column on a phone |
| Minion's figure and speech | yes | none | the same |
| Row under the board with its arrows; move list | yes | none | one each per board; a phone has no move list, for room |
| The God King's Last Stand | dive and banner | one line of text | the same dive and banner, on its board |
| Admins' trophy and engine move | yes | none on a computer | both, in the top line; the trophy wins both boards |
| Result page | yes | its own | the same page, both minions on it |
| XP, coins, the server's record | yes | none | none ("No XP for this game."): a separate decision |

**Also fixed: losing time or the match without a lost board** (run in the maze, on main and here)

| Way | Main | Now |
|---|---|---|
| Two taps on Leave | a loss: a life (the token comes back) | the gear's Resign, with its confirm |
| Tab hidden 8 s | 8.2 s off your clock, so a long absence lost on time | 0.2 s, as a normal fight |
| Reload or a deploy | home, and both boards from move 1 (no life) | the same match, boards and clock where they stood; on the result, the maze has it |
| One lost board | loses the match | unchanged |

**Checks changed (old → new)**: `two-boards.spec.ts`: `.tb-name`, `.tb-row`, `.tb-leave`, `.tb-result-line` → the fight's own bar, pane, gear and result page; "Try again" → "Play again"; dock line "both boards" → removed with the line; nothing scrolls on the result → removed (the fight's page may scroll). `dungeon-tokens.spec.ts`: names Cocoa and Nutmeg on the boards → the minions' bars; two taps on Leave → Resign and confirm. `champion-words.test.ts`: `kingSaves` removed with its line. `perf.spec.ts`: class name. **Added**: figures and side menu against a real fight at every key size; hidden tab; reloads; the trophy through the maze; no dead Leave button while the bosses load; the Last Stand hides the attacker's own figure alone; the God King's menu whole at every key size; nothing moves as one board is won; the longest line in each bubble, every champion's too, its pixel font at least 8 px and its plain font at least 11; the board's line in front of the God King.
**For the director**: the pair gives no XP or coins, unlike a minion's fight. A normal minion's fight resumed from the home card seems not to hand its result to the maze (read in the code, not run). Both are left alone here. Not checked: a roster boss's powers on two boards. Local, with main at 750be6648 merged: typecheck, the app's unit tests (4,515), and the two-board, pair, `silly-fit` (two boards), `boss-dock` and `@perf` specs pass.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRuR2NVNvxAKd31csJs
