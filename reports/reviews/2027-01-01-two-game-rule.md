# Review: the 1 v 1 two-game rule (Jan 1, 2027)

Independent, read-only review of `claude/anticheat-duel` at df48284f0 (the rule: 883dc5f49, on main 79847e82f). Made-up players only.

**Verdict: NOT YET.** Findings 1 and 2 first. Neither changes how honest numbers are scored, so the frozen numbers and J4's test stand.

## Findings

**1. Must fix: the pool's lock fires at the single bar.** `packages/anticheat/src/decide.ts:27`, `duelLockSettings` doubles every review bar but
`odds.bars`, and `poolRead` locks on any review. Two pool games of 12 alike moves (odds 9.71, bar 9.6) lock the player, with a reason that says
"2 times the review bars". A lock has no automatic way out. 50 made-up players a row, up to 40 pool games:

| Player | Locked: rule off | As built | Bars doubled | Released: rule off | As built | Bars doubled |
|---|---|---|---|---|---|---|
| Honest, 1.25 times stronger than read | 0 | 6 | 0 | 50 | 44 | 50 |
| Honest, 1.5 times stronger than read | 0 | 25 | 11 | 50 | 25 | 39 |
| Engine on every move | 50 | 50 | 50 | 0 | 0 | 0 |

Trust the direction, not the sizes: the model overstates how often such a player crosses (28 of 50 at 1.5 times were pooled within 20 games outside
the pool). Honest players at their right rating lost nothing. Engine users locked by pool game 2: 0 with the rule off, 43 as built, 23 with the bars doubled.

**2. Must fix: an altered app can get its opponent pooled.** `packages/server/src/fairplay-duel.ts:354`, `same` compares the first 10 entries and
the opponent's copy is kept, so `ties` is never checked. In level positions where the player chose the judge's first move, the opponent's app lowers
the other tied moves by 0.0000001: the first 10 entries stay equal and ties goes from 3 to 1. Two games went from 1.73 to 18.47 and the server pooled
the honest player, with no lie recorded (every position level: the worst case). Comparing the whole entry passes all 91 detection tests.

**3. Should fix: "in a row" skips a game still waiting.** `duelInputs` (`fairplay-duel.ts:1263`) returns settled games only, and
`duel-odds.ts:71` passes over what it can't read. With game 2 unsettled, games 1 and 3 pooled the player; an honest game 2 read later doesn't undo it.

**4. The director's call: a release wipes the results that raised the bar.** The same two games met 14.6 before (ten wins) and 9.6 after, while the
release puts the old rating back. A second pooling within 90 days has no automatic release.

**5. Small.** A locked player's noticed row stays for good (`fairplay-duel.ts:1305`). The digest's count (line 1441) includes players another check
would have pooled. Two things no test guards: the lift leaving out the run's own games (`duel-odds.test.ts:87` uses two wins, which are free), and the
noticed-first order of the pricing list (line 651).

## What held up

- **Won positions:** 400 made-up players (76,040 moves, 23,765 in won positions) read by the code before and after, the new bars out of reach: levels,
  pool decisions and kept summaries identical.
- **Timing, by reading:** a game counts by when it ended, so one from before the pool or a release never counts, and a second read adds nothing.
- **The lift:** 8 wins of 10 against equals gives 4, 10 of 10 gives 5, the most. Losing on purpose never lowers the bar under 9.6. Not measured:
  losing on purpose to lower the level they're read at.
- **Old 10-entry moves** are left out by this rule and read as before by the rest.
- **Cost:** with 5,000 games waiting in each list, one ask took 18 ms (pricing) and 65 ms (judging) in a local database.
- **Players' text:** no app file changed, and the queue's answer doesn't carry the hold.

## Checks

Typecheck passed; 247 anticheat and 1 v 1 tests and 224 server tests passed. Ten parts of the rule broken one at a time: eight failed a test, the
other two are in finding 5. Not run: e2e, the full suites, the real-games scripts.

## The director's calls (08:02Z)

1: the rule stays out of the lock. 2: the whole entry is compared. 3: a waiting game breaks the row. 4: results from before a release count for the
lift only. 5: all of it, with the two missing tests. The fixes get a second look here.
