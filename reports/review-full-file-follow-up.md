# Review: the full file's follow-up (five patches on 7d6b959e, tree 77819d303)

**Verdict: SHIP.** F1, F2 and F3 are fixed, and each live fix has a test that fails without it. Patches 1 to 4 change only what the full file
says. Nothing below has to be fixed first. No browser tests and none of `packages/chess`'s own tests were run: the PR's run does both.

Probes: `reports/review-anticheat-join/followup.probe.test.ts.txt` (copy it to `packages/server/test/` on that tree) and `left.mts.txt`.

## The live rules (patch 5)
- **F1, fixed.** My probe from the join's review passes: the waiting match counts once it's read, and at the ban bar it pools them again, for
  a person to decide (`again` is 1). One already read doesn't count again. A person's later decision ends the list's effect, and a release that's refused
  leaves a line nothing reads, since the line is found by the time of the decision. Deleting the account deletes the line.
- **F2, fixed.** My probe passes. The line's words are the same as before, so lines already stored are left out too.
- **F3, fixed.** One re-read of a pooled player's level with 30 room matches took about 30 ms. What's left is the one room record that's used.

## Notes, none blocking
1. **Low, older than this. Crowd matches from before the pooling are still lost at 1 v 1's release.** `poolLeft` lists only those played after
   `pool.since` (`fairplay.ts`, `poolLeft`; the call in `fairplay-duel.ts`, `poolAct`).
   - Steps: a crowd match waits for the deep check, 1 v 1 pools the player, 1 v 1 releases them, then the match is read at the ban bar. It
     counts for nothing.
   - Read while they're pooled, it reads "ban", but the pool's lock reads only pool matches, so they aren't locked, and the release then drops it.
   - Smallest fix for the unread half: list from the case's last decision (`c.decided_at ?? 0`) and not from `pool.since`. Whether 1 v 1's
     release should forgive the read half is the director's call.
2. **Very low. A match stored between the list and the release,** with a time just before the release's, never counts (probed). It needs a
   match to end in the moment between two writes. The gap J1 names, a match read in that moment, can at worst count once more at watch or
   review: at the ban level it locks them first, and the release is refused. Neither is worth code.
3. **Low, only if this deploy is undone.** The code before it reads the new line's `last` and not its `left`, so for players released in
   between, pool matches already read would count again. Worth knowing before undoing it. (By reading the code, not run.)

## The full file (patches 1 to 4)
- Nothing outside the file and its page uses the changed functions. The three new checks are on trial: stored, out of the sum, off the page.
- The fitted checks' formulas, shares, spread and hard bar match `claude/anticheat-ideas`'s `reading.ts`, in the version without "which move",
  which that lane also measured (`share.ts`). The differences are the start at move 15, the newest 25 games, and no cap by the later moves,
  which has no use once the early ones aren't read. All 30 fitted numbers equal the ones in the director's notes
  (`notes/anticheat/data/refit-numbers.json`). I didn't repeat the fit or the 30-person measurement.
- Averaging how much likelier each reading says is sound: if each is right about honest players, so is the average.
- Cost: about 9 ms a file of 100 games of 40 moves, against 6 without the three.

## Checks run on tree 77819d303
- Typecheck, all packages and e2e but `maia-worker`: pass.
- `packages/anticheat`, room-watch, fairplay-file and account-data: 232 pass. fairplay-duel-detection: 90 pass. `packages/sim`: 23 pass.
- My five probes from the join's review: all pass (F1 and F2 failed before). Five new ones pass; three of their results are only logged.
- Taken out one at a time, the `poolLeft` call, the id filter and the "back to none" exception each fail J1's test.
- `poolLeft`'s SQL on workerd's own D1: the right ids, kept as a list, and no line when nothing waits.
- `node e2e/ci-select.mjs unmapped 7d6b959e`: every added file is mapped.

## Patch 6 (tree 762ce691a): SHIP
It fixes the unread half of note 1: `poolLeft` lists from the case's last decision. Only 1 v 1's own pooling by "detection" can be released
here, and that sets no `decided_at`, so the date is the last decision before it, or a later one by a person while they're pooled.

- Run: the server's typecheck; fairplay-duel-detection and room-watch, 105 pass; my five probes from the join's review pass. Listing from
  `pool.since` fails the "before the pooling" case, and listing from 0 fails the "before a person's last decision" case.
- **One thing to know, no change needed (by reading).** At watch, the deep check stops partway through a match and leaves it not done
  (`fairplay-deep.ts`, "capped"). Such a match from before the pooling is listed too, so it counts again once it's read in full, though part
  of it was weighed before. It counts as it would have with no pooling. The area page's "those already read don't count again" holds for
  matches read in full.
