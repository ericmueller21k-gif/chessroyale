# Fair play: the crowd's one look is read first, and the residents' lists read an index

Two fixes from the improvement hunt (fair play, findings 1 and 2). Players see no new text or screen.

**1. The residents' lists.** Both queries for waiting 1 v 1 games now name `ranked_1v1_games_wait`. With 50,000 games and nothing waiting,
each list reads 3 rows, not 50,001 (local D1). A query that names an index fails without it, so the index moved from its column's one-time
step to `AFTER_COLUMNS`, which every schema run makes before recording its version. An early form of the column came without this index.

**2. The one look.** The deep re-check read the newest matches first, so a pooled player's first 20 could wait for good behind newer ones.
Those 20 now go right after reviews and the closer watch, the oldest first. Everything else keeps its order, and the budget is unchanged.
- **Found on the way, fixed here:** read in this order, a look can free a player while later pool matches still wait, and the release's
  decision time would have left those out of their level for good. The release now records the last match it read (an `anticheat_events`
  row, kind `look`, no schema change), and later matches count. `decided_at` is unchanged, since 1 v 1 reads it too.
- **Not the brief's `ROW_NUMBER()` join:** it read 8.2 million rows with 20 pooled players of 2,000 matches each. This one searches the
  pool by its key: about 26 rows a waiting match (5,221 at 200 waiting, 52,201 at 2,000; before, 1,021 and 10,201). No new index.

Day the look is finished, in the real queue, budget and schedule (four matches a day each):

| Others | Before (60 days) | After |
|---|---|---|
| 2 pooled the same day | never | day 13 |
| 2 pooled, their look done | never | day 6 |
| 2 at watch | never | day 6 |

**Accepted (the brief):** watched players' matches wait while a look is pending.

**Tests:** 5 new, each failing without its fix. `fairplay-deep.test.ts`: others past their look, others at watch, the exact order with each
match read once, and never freed before all 20 are read. `schema-fast.test.ts`: the index on a fresh database, one from before the column
and one with the column alone, and both lists using it. Changed or removed checks: none. Typecheck and the touched unit tests pass.

**Lane:** full (fair play): the `full-e2e` label and a fresh reviewer.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRurpQTWrSmh8GREkKn
