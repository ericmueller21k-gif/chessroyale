# Tests for the champion's save in the Battle Tower: a boss who isn't next, and your items' holds

**Tests only: the three guards on the champion's save in the Battle Tower that no test caught** (the review of #1691, Part 1, point 7). Nothing changes for players. Built on #1691, which is merged.

**New tests, each seen failing with its line broken**
- `several-bosses.test.ts`: on a floor of two he sits out while a boss who isn't next to move has changed the board (Eric, Oct 24). Three pairs, every such turn of a battle. With `runner.ts` reading only the next boss, all three fail.
- `last-stand.test.ts`, "your items' holds, turn by turn" (six cases: Freeze, Roadblock, and the Dice Block's Moonbeam):
  - He sits out on a hold's last turn, when a held piece is only safe from your captures. Without the `binds === "crowd"` line in `itemsAlter`, two cases fail.
  - He is ready again once a hold no longer binds the bosses' reply. With `itemsAlter` reading this turn instead of the reply's (`crowdMoves + 1`), two cases fail.

**Changed checks (old → new):** none; only new ones.
**Lane:** targeted (tests only).
**Left out:** the narrower rule for some bosses (Part 2 of the review), which is Eric's choice.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvSHoGo7nhdAWUgQQY
