# Fix round: PR #1382 (payments PR 8, Stripe test mode). Opus, xhigh (money). About an hour.

Branch `claude/payments-pr8` (head 8c177706). Read first: notes/briefs/rules-common.md, the review `notes/review-payments-pr8.md`
(on this notes branch), the PR body `notes/pr-body-payments-pr8.md`, `docs/areas/payments.md`. Run `node scripts/impact.mjs` on the files you plan to touch.

Fix, in this PR, with a focused unit check each (in the existing test files):
1. **S2:** `checkout.ts:65` becomes `isTestKey(key) ? admin : PAYMENTS.live` (a test key never sells to non-admins, even with live on). One who-buys check.
2. **S1:** a Dashboard refund that finishes one of our own pending or failed refunds must not be booked as a new refund
   (no second coin take, no second hold strike, no doubled refunded_cents), and our row must settle so the stuck alert stops.
   Make `dashboardRefund` settle our matching pending/failed refund row for that payment intent first. Also make sure the
   retry can't send money twice after support refunds by hand: either drop the 23 h cut for the Stripe sender (its list-first check
   makes any age safe) and change the alerts (index.ts:191, checkout.ts:281) to stop sending support to the Dashboard, or show
   why your design already rules it out. Your call; write it in the decision note (a few lines added to `2026-12-13-stripe-test-mode.md`).
3. **M1:** a paid session whose amount or currency doesn't match ours: record it `unclaimed` (refunded at once) or alert ops, so it
   no longer sits pending and the sweep stops re-reading it. Your call, with the reason.
4. **M2:** add to the go-live list (docs/areas/payments.md and the design doc's §12): clear or mark the `cs_test_` rows before the live key goes in.
   Fix the PR body's nit (Dashboard refunds and disputes are never swept).

Checks: typecheck, the server package's unit tests. List every changed check in notes/pr-body-payments-pr8.md (old → new). Push the
branch (no force-push), update the PR body file on claude/director-notes, then report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn)
by send_message with the head sha. Commit messages end only with your Claude-Session line. American English.
