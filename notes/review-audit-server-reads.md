# Review: #1245, claude/audit-server-reads (f94f629b)

**Verdict: merge.** The notes below are small and none of them blocks.

Independent review, full lane (stored data, fair play's admin page). I read the diff before the decision note and the triage, then checked
them against what I found.

## What I ran

- `npx tsc -p packages/server --noEmit`: clean.
- `npx vitest run packages/server` on the branch: 140 files, 2,418 tests, all pass.
- The fix reverted (`accounts.ts`, `admin.ts`, `body.ts`, `index.ts` and `lobby-do.ts` from main) with the five touched test files: all 7 new
  or extended checks fail, as they should (the one query for the case list, both body caps, the profile's rows, the result's two
  fields, the games-played plan and the lobby closing mid-connect).
- None of the touched tests guards a rule in `docs/rules/eric.md`. `live.test.ts` gains a check and loses none.

## What holds

- **The case list** (`admin.ts` `openCases`): the four reads a case are now correlated subqueries with the same meaning (the 7-day
  cheating reporters, all reports, the window's top score and count, the latest strength, an open appeal). The bound parameters line up:
  the SQL fragments before them (`POOLED_SINCE`, `LONG_POOLED`, `LINK_LIVE`) inline their numbers, so the order is the deleted name, the
  week, the window twice, then the status. Reports and fair-play matches are read by their `(target, at)` and `(user_id, played_at)`
  indexes; the appeal by `fairplay_appeals_status`, which is fine while open appeals are few.
- **The profile**: each mode's sums match the old JavaScript (wins, finals, the average, the best, team wins: `SUM(team_won = 1)` skips
  nulls as the old filter did). The rating comes from `LATEST_RATING`, the same rule as `countsForRanking` (online, ranked null or 1, not
  held), now with a tie-break by id. The 10 recent rows keep every field the response used.
- **The index** `results_played` is `IF NOT EXISTS`, and the schema's fingerprint changes, so the next deploy makes it once in the schema
  batch. That's a scan of `results` today, which is small before launch. The other two parts of `gamesPlayed` already have
  `ranked_1v1_games_ended` and `ranked_conduct_at`.
- **The lobby closing mid-connect**: every await now comes first, `this.record` is checked after each, and the socket is accepted last,
  so a lobby that closed answers 404 with nothing accepted. Nothing awaits after the second check.
- **The result's fields**: `MatchResult.team` was already typed `"w" | "b" | null`, so no server caller loses a value; only a device's
  made-up body changes. `avgScore` is clamped to ±1,000,000.
- **The body caps**: the app sends `{fen, moves, boards}` with `boards` a number, so 4,096 bytes is far above any real request, and a 413
  makes the app re-check on the device, as for any refusal. Invalid JSON still reads as `{}` and gets the route's 400.

## Notes

### S1 (note). The case list's subqueries run for more than the 500 rows it returns

`packages/server/src/admin.ts:177-191`. SQLite works out a row's columns before it goes into the sorter, so with `ORDER BY … LIMIT 500` the
subqueries run for most rows the `WHERE` keeps, not only the 500 returned. I measured it with a counting function on node's SQLite: 5,000
cases, `LIMIT 500`, 3,000 evaluations of the subquery. On the "all" tab that's every case ever opened, six indexed lookups each. It's
still one query, the old query already worked this way for `since`, `long` and `linked`, and each lookup is cheap, so this is fine today.
If the "all" tab gets slow, pick the 500 ids first in a CTE (`WITH top AS (SELECT … ORDER BY … LIMIT 500)`) and read the counts for those
rows only.

### S2 (comment). The profile still reads every result inside D1

`packages/server/src/accounts.ts:1388-1393`. The comment says the profile reads "never every row of the account". The `GROUP BY mode`
still reads every result of the account inside D1 (D1's rows read, which it bills); what changed is that only a few rows come back to
the Worker, and the JavaScript no longer filters them. That's the real gain on every app load, but the cost still grows with a heavy
player's games. Suggest rewording to "never ships every row", and, if heavy players show up in D1's numbers, a per-account running total
written with each result.

### S3 (nit). A stray blank line between imports

`packages/server/src/index.ts:56`: an empty line added between two imports.
