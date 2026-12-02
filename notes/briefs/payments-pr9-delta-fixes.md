# Payments PR 9 (#1142): the delta review's two. Opus, xhigh (money). About 30 minutes

Read `git fetch origin review/payments-pr9-delta && git show FETCH_HEAD:review.md`. Branch `claude/payments-pr9` (push there).
1. `purchaseList`'s `refundable` answers 0 while `hold_until > now` (the rows carry it from the same read), so the profile's line,
   Purchases' line and Delete account's offer never point to a greyed button; one assert in the hold test and in the e2e's held step.
2. `presence.ts`' `cachedUserId` joins `users … closed_at IS NULL` so a closed account's session counts for nothing anywhere, as
   `accounts.md` says; a test.
Typecheck; refunds, ban-sign-in and presence tests. Update `notes/pr-body.md` (start from
`gh api repos/ericmueller21k-gif/chessroyale/pulls/1142 --jq .body`). Don't open PRs or wait on CI. Commits end with only
`Claude-Session: <your session URL>`. American English. Report in 2 lines.
