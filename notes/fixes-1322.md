# Fixes for PR #1322 (the Hidden Boss's slow moves and strength cap)

The fix round for `notes/review-recluse-slow-moves.md` (on `claude/director-notes`), following `notes/briefs/recluse-slow-moves-fixes.md`.
Typecheck passes, and `recluse-online.test.ts` (63) and `fairplay-deep.test.ts` (15) pass. Each new or changed test was checked with its fix
taken out (below).

## Each finding
- **M1 (a decided position: he played at random).** `EXPECTED_DECIDED` (`{ lost: 0.0006, won: 0.9994 }`) is now in settings beside
  `cpFromExpected`, which clamps with it. `hisChoices` returns the best alone when the best is at or past either bound, as `full` does.
  The decision note's line now says the window holds only off the bounds (247 words), and the bosses page says the same. No sim re-run.
  Test: "a decided position …" checks all-1.0 and all-0.0 scores (the first alone), both bounds, a 0.6 case and one just inside the won
  bound (the window as before). It fails without the fix.
- **m1 (three unguarded wiring points).**
  - His window's wiring: "his move online" sets the lobby's random numbers to 0.99 and expects exactly the second choice. It fails at
    window 0, and with no bound.
  - His nodes: the module mock's `serverAllMovesAt` is a `vi.fn`. The DO restart test asserts that every one of his searches (the
    `recluse` pool) asks for `hisStrength().nodes`. It fails with `groupNodes` there.
  - One try in flight: a new DO test holds his search pending, wakes the lobby twice past `pauseMs` (before the try's worst case) and
    sees one search and the clocks paused. Then it answers and sees his move played and the pause over. It fails with
    `phase2Searching: () => false` (3 searches) and with the `phase2Flying.add` removed.
- **m2 (the sim's boss saw longer mates).** `hisScores` keeps only `{ move, expected }` before `withMates`. The report's summary says the
  input now matches and that neither change moves the reading. Run 2's heading now says it ran on the script before these fixes. No
  test (a script; typecheck covers it) and no re-run.
- **m3 (`full` drew a random number).** His single choice is returned without a draw. **A call made:** the brief put the shortcut in
  `at`, but `at` is shared with the bots' pick, which always drew before Dec 7. A shortcut there would change the bots' draws too. So it
  sits in his path only, and `full` and the bots both match the old code exactly. Test: "one choice of his played without a random
  number …" fails without the fix and with the shortcut moved into `at`.
- **n1.** `fairplay-deep.ts` imports `moveGroups` from `judges.ts` with its other imports. The unused re-export is gone (nothing imported it).

## For the PR body's "Left" (n2, a follow-up)
- A bot's server search lost with a restarted object still waits 20 s for the quick move (`recluse.ts` `SERVER_LOST_MS`); `lost()` could
  serve it too.

One more, small: just under the won bound, exact ties (several moves all at 0.999) are still a random pick among equals. The engine
server's numbers come in steps of 0.0005, more than 100 cp apart there, so only exact ties mix.

## Checks changed (old → new)
- "his move online: one within his window, never one past it": either of the two near moves → exactly the second, with the lobby's
  random numbers at 0.99.
- "the lobby's object restarted with a try of his out …": tries ≥ 2 → also each of his searches at `hisStrength().nodes`. Its Durable
  Object setup moved into a `restarted` helper, which the new DO test shares.
- New: "a decided position …", "one choice of his played without a random number …", "a try of his still out on this object …".
- The engine mock's `serverAllMovesAt`: `async () => null` → a `vi.fn` with the same default.
- No check removed. No guard test of Eric's rules touched.
