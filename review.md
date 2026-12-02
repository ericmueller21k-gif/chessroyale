# Review: #1155, 1 v 1 fair play on real games (head `cdaf6901`)

Read-only, full lane. Typecheck green; anticheat 110/110 and the server's fair-play tests 47/47 pass. The real-data method is sound
for settled players. The judge job, theory skip, decided plies and fit/held-out halves all match the game. Two holes come from code
the data never exercised, and both matter more now that a review pools a player automatically (`enforcement: "pool"`).

## Must

1. **The lock doesn't double the new review bar.** `packages/anticheat/src/decide.ts:30` doubles `fast`, `levels.review` and `above`,
   but `second.review` stays 20. A player pooled at 20 by the 2nd/3rd check is locked as soon as their pool games read 20 again.
   Failing case: 5 pool games, every other move a good non-best one where only the best is near (`sound` 5, priced 0.5/0.3). Second
   reads 21.3 and the main evidence 0, so `poolRead` returns `lock`. At 2 × 20 it's a watch. Fix: double it in `duelLockSettings`,
   then update its test and the `lockTimes` comment.
2. **The 2nd/3rd check reviews on anchored games, and no real game was read anchored.** `duel-fairplay.ts:920,934` read every in-range
   game. The main check holds anchored games to a watch (`reviewable`). `judge.ts:321` extracts at most 30 games, so `then` (50
   games back) is always null. Every real side, the 51 improvers included, was read at the generous rating + 120. So "the anchor holds
   returning players to a watch" (`reports/anticheat-real.md:149`) is false for this check. The sim's held-out returning (369 per 1,000)
   and improving (470 to 530) rows are this case. Failing case: 10 games at rating 1900, level 1620 (anchored), the pattern above. Second
   reads 42.6, the level is `review`, and the review evidence is 0. Fix: anchored games count toward its watch only. Then re-read the
   improvers anchored (extract 80 games, read the last 30 with `then`).

## Should

1. **The reviewer can't see the new readings.** `admin.ts:951` (`duelNumbers`) shows none of `signals.second`, `rareFinds` or
   `timing`. `DUEL_ABOUT` (`:948`) never names the 2nd/3rd check. The flag list sorts by the main evidence (`fairplay-duel.ts:1205`),
   so must 1's player shows "review · evidence 0" at the bottom. "Shown to the reviewer" is true only of stored JSON.
2. **"Never flags" is a finite 999** (`settings.ts:5952,5971`). Timing's score has no upper limit (`recap` divides by max(1, median)),
   and its watch needs no solid games (`duel-fairplay.ts:935`). Failing case: one rapid game, 80 moves at 0.3 s and 8 recaptures at
   299 s. The score is 1173 and the level is `watch`. Use `null`, as `disputeWatch` does.
3. **The 2nd/3rd check reads only the devices' numbers** (`dev.read`, `:920`). Within range the deep check replaces them (#1127's S2),
   so the deep check, "Weigh now" and the deep-read release can never lower a 2nd/3rd review.
4. **Evidence gaps.** Say each in the report, or close it with the cache:
   - The fitted 0.38 per 1,000 leaves out the two-in-a-row path (`analyze.ts:876`), which went from 15 to 11.
   - "Over 30 games" hides active players' exposure. At the fitted ~11 per million games, 3 games a day is about 1% a year,
     now pooled automatically.
   - Within range the clean sample is ~175 (61 of the 236 are past it), a 95% range of 0 to 21 per 1,000.
   - The sim's engine-prepared players rose from 415 to 907 per 1,000 (2100) and from 735 to 980 (1500), and nothing names it. Planting
     the judge's best on real players' first 8 moves after theory tests it.
   - Maia's level was read at Lichess's ratings. HunChess's hidden rating is its own pool's, and if that runs low, everyone reads
     stronger. Compare once real players exist.
5. **Privacy: the shard is in the branch's history.** `0474b0af` and `5cf8e399` add `sides.jsonl.gz` (up to 3,750 sides) and
   `fa6087a2` deletes it. A merge commit keeps it in public `main` for good. It holds no names, but each line's full move list finds a
   public Lichess game and its players, lines come in runs of 30 per player, and `level` gives the rating. Squash this PR or rebase the
   blob out before merging. Run future batches from a throwaway branch (`judge.ts:615` says to commit it on the run's branch).
6. **Tests miss the new paths.** Deleting `|| secondReview`, its watch or its `solidIn` guard keeps all 110 green. Dropping the
   server's clocks and speed (`fairplay-duel.ts:184-190`) keeps all 47 green. Add one `duelLevel` test each: a review at
   `second.review`, none under `minGames`, and the lock bar.

## Nits

- `duelTiming` uses the newest game's speed for `slow` and `clean` across a mixed window (`duel-fairplay.ts:633`).
- A cheater who mixes the 1st and the 2nd/3rd choice splits the evidence across two mixtures that never combine. The report's top 3 at
  random is reviewed 44% within 10, against 93% and 69% for each alone. A three-way mixture would read both (later).

**The brief's questions.** Real clean players read at most 2.5 against 20, and theory is skipped, so a strong or theory-heavy
settled player doesn't reach it (anchored ones can: must 2). It doesn't double-count with the level, since the two are kept apart and
the higher one stands. With hard finds and timing at 999, their only path to a flag is should 2. `inputOf`: an unknown `control` falls
back to Blitz 3+2, and missing or odd `times` give no clock (NaN or none), so timing skips the game. Harmless while it's off.

**Revert probes.** These left all 110 tests green: no 2nd/3rd review or watch, no `solidIn`, `second.review` set to 6, `fast` back
to 11 / 15, `second.mix` set to 1. These turned tests red: hard finds' `minExpected`, timing's calm and no-times filters, clocks without
the increment, timing's bar set to 0 or 2.
