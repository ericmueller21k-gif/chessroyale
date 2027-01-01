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

# Second look: the fixes and the joins (df84bcdba, 09:03Z)

**Verdict: SHIP.** All five findings are fixed, and the three joins are right. Three small things are left; none needs to hold the merge.

**The fixes.** I undid each of these nine one at a time, and each failed a test: the lock leaving the rule out, the lift leaving out the run's own
games, the rule's reason coming first only where it alone decides, ties compared, an unsettled game waiting, an unpriced game waiting, the pool's
results left out of the lift, the noticed-first pricing order, and the noticed row going at a lock.

**A game of 4 plies between two engine games** holds the row only until our program's next ask; then the player is pooled.

**J1's release fix and this rule agree.** A made-up player this rule moved, with one unread crowd match from before the pooling and one from inside it,
got out after 5 honest pool games. Both matches were written down as unread, and each counted once it was read. Two honest games later nothing
happened; two engine games later they were pooled again, marked as a second pooling.

**The joins.** Only imports and lists clashed in `fairplay-duel.ts`, its test, `account-data.ts` and `admin.ts`, and both sides are kept.

## Left over, small

1. **The Weekly Cup's card can say "Over the bar" when the live rule doesn't.** `cupReading` (`fairplay-duel.ts:1704`) reads the Cup games alone, so the
   lift from earlier results is missing. After ten wins the live bar was 14.6 and the card's was 9.6. It hits strong winners whose rating is still too
   low. It holds nothing, but the person signing off reads it. Fix: give it their results from before the Cup.
2. **Games played while locked lift the bar.** `duelAround` leaves out pool games by their `R` mark, and a locked player's side is never checked, so it
   has none. Eight wins while locked, then a person's release: the bar was 14.6. Rare, and a person has just looked at them.
3. **Games open at the deploy can show a lie nobody told.** A number posted before the deploy has 10 entries and ours has 12, so all 26 of an honest
   device's moves counted as differences on the case page. No level reads it (`disputeWatch` is off). It only touches games waiting at that moment.

## Checks

Typecheck passed; 463 tests passed (anticheat, 1 v 1 detection, pool, queue, arrival, account data, Cup). Not run: e2e, the full suites, the
real-games scripts.

# Third look: the three leftovers' fixes (claude/gallant-hamilton-laoi45 at 354fffa1, 10:22Z)

**Verdict: SHIP.** The Cup's card and `duelAround` meet correctly. Two rare cases are left, both small.

- **The meeting:** the card gives `duelAround` a moment just before the first Cup game, so results before it lift the bar and no Cup game counts twice.
  The card's bar was 14.6, as the live rule's, and stayed 14.6 after ten more games and a person's decision. No game, or one not settled, reads as nothing.
- **Old numbers:** `lied` skips a shorter stored number. The server packs every number itself, so an app can't send a short one to avoid being caught.

**Left over**
1. **Locked games still lift the bar when the opponent was a resident or another locked player,** which is most of them. `judgeAsks` settles those at
   once with `checked` NULL, and the SQL's `checked IS NULL` lets them in, as it must for cleared games. Eight wins while locked, then a person's
   release: 9.6 against an ordinary player, still 14.6 against those two. Fix: `(checked IS NULL AND moves = '')`, since only a cleared game has no
   moves. All 107 detection tests pass with it.
2. **A ranked game can fall between two Cup games.** A player who misses a round is paused, and `inCupPlay` then allows ranked until they press I'm back.
   With an honest ranked game between two engine-like Cup games the live rule said none and the card said "over" (16.18 against 9.6). It needs a prize
   winner who missed a round and played ranked meanwhile. Fix: give the card the end times of their other ranked games between as `waiting`; at the
   least, the comment saying it can't happen is wrong. A Cup over several evenings is fine (it's `running` throughout), and so is a player signed up
   but not checked in, who has no Cup games.

Checks: the server's typecheck passed; 222 tests passed (detection, pool, events and Cup). Not run: e2e, the full suites.
