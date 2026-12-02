# Delta review: Payments PR 10 (#1151), the review's fixes

Independent and read-only. xhigh, full lane. I read `13af6feb..e57264d1` and the merge of main (`8b059d84`: no conflict hunks, and
the server's code is unchanged since `e57264d1`). Typecheck passes. The payments-admin, account-data, refunds, purchases and schema-fast
tests pass (88). `check` is green at `2e2de628`, and its e2e was still running when I finished. I ran ten revert-probes and seven
interleaving probes in a scratch test that I didn't commit.

**Verdict:** all eight fixes hold, and each of fixes 1, 2, 3 and 6 has a test that fails without it. One new should-fix: if the account
is deleted mid-press, a log row escapes the erase. A narrow over-count is left after a cut-off.

## Revert-probes (all caught except the last, which carries no load)

- **1, the key:** counting on every press's first refund fails 3 tests. Taking the key from the claimable rows (the old bug's shape) fails 2.
  Always writing the key fails 3. Dropping the unique index on `op_id` fails none, because the `CASE` decides and the index is only a backstop.
- **2, days only:** Lift hold's minute fails 2 tests and Reopen's fails 2. Leaving `op_id` on erase fails 1. The download leaves `op_id` out.
- **3, the log row in the first refund's batch:** dropping it from Refund everything's batch fails 6 tests. Moving Refund in full's row back
  to after the money fails 1.
- **6, Reopen:** replacing the write's keep-days bound with 0 fails the day-90 test. The guard and `reopenRefusal` agree at the boundary.

Interleavings that hold: press B inside A's first send (the review's probe); B overtakes A completely (A gets "Nothing to refund" and writes
no row); a retry after a cut-off; two cut-off presses and then a third (one count and three rows, and after deleting the account they're
`deleted`'s, with the day only and no `op_id`); a purchase paid between presses (it counts again, as the decision says). Nits 4, 5, 7 and 8 are done.

## Should fix

1. **Deleting the account between a press's read and its first refund leaves a log row under the erased id.** In that window
   `claimSession` takes the kept-sale path and still runs `also`, so the row goes in after `refundsErase` has run. Probe: the row has
   `user_id` = the old id, the exact `at`, and `op_id` = `claimall:<ref>`, whose ref matches the ledger's `purchase` rows. That brings back
   the link to the ledger that fix 2 cleared `op_id` to cut. The page also says "It counts as one refund toward the hold" for an account
   that no longer exists. Refund in full does the same (the old id and exact time; `full:` op_id; window: `findOrder` to the claim). The old
   id and exact time were there before this round (the after-loop row did it too); the ledger ref is new. The window is a few D1 round
   trips, but a parent's claim is when a delete is likely. Fix: in that batch, when the account is gone, write the row as `deleted`'s with
   the day and no `op_id`, or skip it. Add the probe as a test.
2. **A retry after a cut-off still counts again when the newest purchase was paid since and then refunded or charged back.** A refunds P3
   (counted), and its request is cut off. The player buys P4 and refunds it (counted). Press B finishes P2 and P1 only, but P4 makes a new
   key, so B counts. That makes 3, which starts the 90-day hold (probe). Without the cut-off, the same events make 2. The key reaches past
   this press's own purchases. Fix direction: count only when this press's newest claimable purchase was paid after the key purchase of
   the last counted Refund everything (checked in the batch). That also closes nit 3.

## Nits

3. `claimable()` and the key are separate reads. If a purchase is paid between them, this press counts under the new purchase's key without
   refunding it, and the later press that refunds it doesn't count (probe: 1 count where 2 are due; this favors the player). Read both in
   one statement, or use the fix above.
4. Schema: `op_id` is only in `CREATE TABLE`, with no `COLUMNS` entry. That's safe because `payments_log` never reached a deployed database
   (main has no `payments_log`, and PR branches don't deploy). The pinned columns are updated. The unique index allows many NULLs (SQLite).

Checks changed by the fixes: the account-data pin (+`op_id`) and the payments-admin tests the PR body lists. None guards a rule in eric.md.
