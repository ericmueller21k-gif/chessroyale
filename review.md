# Review: Payments PR 10 (#1151), the admins' Payments tab

Independent and read-only. Opus, xhigh, full lane. I read `origin/claude/payments-pr9..13af6feb` (PR 10's own commits; PR 9's head is
the merge base) against the brief, the design's section 5 and call 4, and `2026-12-02-payments-admin.md`. Typecheck passes. The payments-admin,
purchases, refunds and account-data tests pass (75). I also ran a scratch probe file and nine revert-probes.

**Verdict:** the gate is right. Only an admin's session reaches the page and its POSTs. A player, no session and the reviewer's token all
get 404, another origin gets 403, and no GET writes. Money moves once per purchase, spent coins are taken back, a charged-back purchase
is left alone, and the deleted account is refused. Reopen's 90 days are consistent between the button and the write. The routing change
is safe: no app route or asset lives under `/admin/`, and any `/admin/*` path not on `index.ts`'s list still gets the app. The schema
fingerprint picks up the new table, and the pinned columns are updated. There is one must-fix, on the hold count.

## Must fix

1. **Refund everything counts twice when the second press arrives during the first one's money step.** `purchases.ts:1262` puts the count
   on `i === 0` of a fresh `claimable()` read. Press A claims P1 (counted) and then awaits Stripe. Press B reads `claimable()` in the
   meantime, no longer sees P1, and counts its own first purchase, P2. Failing case (probe: B starts inside A's first `send`): three
   purchases, each refunded once, but `refund_count` is 2 and there are two "refund everything" log rows. An account with one earlier
   refund gets a 90-day hold. The decision (call 1), `docs/areas/payments.md:74` and the test ("two presses at once") claim the opposite. The test
   passes only because both presses read before either writes. Fix: key the count on something that doesn't change when a purchase is
   refunded, such as `claimall:<ref>` of the account's newest credited purchase, whatever its status. Insert that key once, and guard
   `holdCount` on it, in the first successful claim's batch. Add the interleaved probe as a test.

## Should fix

2. **Deleting the account keeps the minute in Lift hold's and Reopen's log details.** `payments-admin.ts:87` and `:120` write
   `when(...)` (minute precision) into `detail`. `purchases.ts:618` truncates only `at`. Failing case (probe): after a reopen and then
   a delete, the `deleted` row reads "closed 2026-12-02 12:33 UTC (chargebacks)", while the kept chargeback rows show only the day.
   That undoes the PR's own "only the day" rule (call 2), whose purpose is that exact times don't lead back to the ledger ops. Fix: write
   `day(...)` in these details, or blank the details on erase.
3. **Refund everything's admin log row is written only after the whole loop** (`payments-admin.ts:75`), which makes one Stripe call per
   purchase. If the request is cut off mid-loop, the money has moved and the refunds rows (kind `claim`) don't name an admin. The
   design asks for each action to be logged with the admin. A retry then counts again (call 1 accepts this as "rare", but the loop runs
   for as long as the Stripe calls take). The key row from finding 1 can be this log row, written in the first claim's batch.

## Nits

4. Refund in full's confirm says "It counts as one refund toward the hold" on the deleted account's kept sale too
   (`payments-admin.ts:398`), but that path doesn't count.
5. "Can be reopened until 2027-03-02" (`:281`, `:391`) shows only the date. Reopen is refused from the closing's time of day on that
   date. Show `when()`, or say "before".
6. The keep-days clause in Reopen's write guard (`:113`) is untested. Replacing it with `0` passes all 12 tests, because the pre-check
   catches day 90. It matters only if the 90th day passes between the read and the write.
7. A reopened account sees the 1st chargeback's one-time message after its 2nd (`chargebacks` 2 > `chargeback_seen` 1;
   `Coins.tsx:587`). That's probably fine as a warning, but it isn't written down in payments.md or the decision.
8. `wrangler.jsonc:20`: bots' scans of `/admin/...` are now billed Worker requests instead of free asset hits. The cost is negligible.
   I'm noting it for ops.

Revert-probes caught by the PR's tests: the count on every claim, the origin check, day 90 allowed, any signed-in user let in, another
account's order, the erase leaving the log, the deleted account's other sales shown, and Lift hold's guard reduced to the id. Not
caught: probe 6 (nit 6). Checks changed by the PR: the account-data pin (+`payments_log`) and the purchases download key
(+`adminActions`). Neither guards a rule in eric.md.
