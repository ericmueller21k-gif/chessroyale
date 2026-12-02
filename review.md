# Delta review: #1155 after its review fixes (head `5edb6e6c`, fixes `cdaf6901..ec343d0e`)

This was a read-only, full-lane review. The typecheck is green for core, anticheat, sim and server. The anticheat tests and the server's
fair-play tests pass at the head (239 of 239 in 12 files). Every must and should from the first review holds, and this round adds no new
must. The main check is unchanged: `readGames` now only returns `solidReview` as well.

## Each fix, with a revert probe

- **M1 holds.** `duelLockSettings` doubles `second.review`. Removing that turns 2 `decide` tests red.
- **M2 holds.** Anchored games feed `second.evidence`, which makes the watch. `reviewEvidence` and its solid-game count leave them out,
  and those make the review. Counting anchored moves in the review turns the test red. One part has no guard (should 3).
- **S3 holds.** The 2nd/3rd check now reads `inR.read`: the deep check's moves where it read a game, packed with their classes and
  priced, so `sound` and `human` are there. Going back to the devices' read turns the test red.
- **S2 holds.** The null guards are in `duelLevel` and `strongestReason`, and nothing else in `packages/` compares against these bars.
  Dropping the timing guard turns 19 tests red, and dropping the hard-finds guard turns 1 red.
- **S1 holds for the order.** Going back to the old `ORDER BY`, or dropping `strongest.over`, turns the server test red. The Signals
  column now shows the 2nd/3rd check, hard finds and timing, but no test covers that (should 3).
- **S6 and the nit hold.** The `minGames` guard, the lock bar, the server's clocks, increment and speed, and the mixed-speed filter
  each turn a test red when reverted.
- **The anchored re-read follows.** `anchored.ts` reads what M2 asked for: 80 games a player, games 51 to 80 with `then`, each game at
  its anchored level, through today's `duelLevel`. The script, the report and the PR body agree: 103 × 30 = 3,090 games, none reviewed or
  at watch, and 0 of 103 is 0 to 36 per 1,000. I couldn't re-run it, because its output is sealed and the key stayed on the helper's box.
- **No data files entered the branch.** Since `cdaf6901` the commits touch only code, docs, the report and `.gitignore`. No shard, plan
  or label file was added. The cache, which holds the private key and the players' keys, is ignored.

## Should

1. **Squash merging doesn't take the shard out of the public repo.** GitHub keeps `refs/pull/1155/head` after the branch is deleted, and
   `0474b0af` is its ancestor, so `sides.jsonl.gz` stays fetchable. The plan commit `5adbe3e5` (game time, clock, both ratings, side and
   level for 110 players) is named in run 46905060428's public log, and GitHub still serves it by SHA, so deleting the branch may not hide it.
   Both files hold public CC0 games and no names, and the shard holds clean sides only, so the exposure is small. Squashing keeps the
   blob out of `main`'s clones and nothing more. The director can either keep CLAUDE.md's merge-commit rule or ask Eric to have GitHub
   Support purge both commits.
2. **The report's sim table comes from before the fixes.** "The sim at these settings" (run 46890827850) ran at `cdaf6901`, when anchored
   games still made the 2nd/3rd review. Its improving rows (470 and 530) and returning row (369 per 1,000) are exactly the M2 case, so they
   should fall. Its "2nd or 3rd choice, 100% within 30" may fall too for an engine user who climbs. The PR body's "The sim disagrees"
   puts these numbers to Eric. Re-run the sim once at the head, or label the table as from before the fixes.
3. **Two fixes have no guard test.** (a) M2's review guard: changing `solidRev` to `solidIn` in `secondReview` leaves all 74 anticheat
   tests green. Failing case at `minGames` 3: two games not anchored and one anchored, every move a 2nd/3rd choice. The head reads a watch
   (correct), and `solidIn` reads a review on two games (`reviewEvidence` 49.9). Add this case to the anchored test. (b) S1's readings:
   deleting the 2nd/3rd, hard-finds and timing parts from `duelNumbers` keeps the server test green. One `toContain` on the page would
   cover them.

## Nits

- When a watch comes from a path that `strongestReason` doesn't list, it names the nearest other reason, or none. Those paths are an
  anchored game over `fast.one`, an anchored pair (`fastWatch`), and a watch past Maia's range from a run other than `aboveRun`. The tab
  then shows a reason that didn't put the player there, but the reviewer's brief says `strongest` "names the reason that put them at
  their level".
- The 2nd/3rd bars were set on the judge's top 8. The deep check's group (the best move, the move played and Maia's likely moves) counts
  `sound` over a different set. The main check's bars have the same gap, so check both once the deep check has real reads.
- `inR.solid` and `dev.solid` give the same results in every test (a harmless choice).
