# #1159: the review's two shoulds. Opus, high. About 30 minutes

Branch `claude/eric-dec2-calls` (head 57ea8b27; merge origin/main first). Review: `git fetch origin review/closed-email:refs/remotes/origin/review/closed-email && git show origin/review/closed-email:review.md`.
1. **Close the 90-day gap:** write the `closed_identities` rows in `chargeback`'s closing batch (not only at the erase), delete them in
   `reopen`'s batch, keep the erase's upsert (it refreshes `at`). Tests: a +tag/dot variant can't buy while the account sits closed; after
   a Reopen it can.
2. One assertion that `recordCheckout`'s statement alone refuses a barred account (with readBuyRow's `barred` forced false: `ok: false`, no
   purchase row), which fails if the statement's bar is removed.
Nits: write one line in payments.md that an erased account's bar can only be lifted by hand for 7 years; move `eraseClosed`'s DELETE after
the per-account loop (or catch it) so a failure there is counted, not thrown.
Typecheck + closed-accounts, purchases, payments-admin tests. Push; add a "Review fixes" section to `notes/pr-body.md` (checks changed old → new);
four-line report. Commits end only with `Claude-Session: <your session URL>`.
