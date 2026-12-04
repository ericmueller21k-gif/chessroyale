# Brief: the outside audit, pass 2b (money, ledger and progression; Dec 4): check each finding, fix the real ones

Same terms as notes/briefs/audit-pass1.md: Eric passed it along ("do nothing with it if nothing makes sense"), so each finding is a
claim to check against today's main first. Money: full lane (full-e2e label, independent review, delta review). Opus, xhigh. The
auditor's overall read: the double-entry ledger, the nonce-guarded batches and earned-first spending are tight. Stripe isn't live yet
(waiting on Eric's bank), so none of this touches real money today, but all of it must be settled before payments go live.

The director's spot checks on main (Dec 4):
- 1: `purchases.ts:603` selects no `status`, and `:605` skips the replay check when `ref` is NULL (a deleted account's kept row), so a
  retried webhook for a deleted buyer's paid purchase returns "gone". Real if anything refunds on "gone" (PR 8's contract says it will).
- 3 is real: `findOrder` (`purchases.ts:876`) reads every paid purchase with no LIMIT and hashes each session id.
- 6: `/api/locker/grant` (`api.ts:980`) checks only `admin`; check what `admin` is there against `adminSession()`.

## The findings, as the auditor wrote them (shortened)
1. High. `creditPurchase` detects an earlier credit only through `row.ref`; `eraseMoves` sets `ref` NULL and `user_id` 'deleted' but
   keeps `status = 'paid'`. A Stripe retry of checkout.session.completed (up to 72 hours) after the buyer spent the coins and deleted the
   account returns `{ok:false, why:"gone"}`, and PR 8 refunds "gone" at once: a refund of coins already spent. Fix: select `status`; if
   it's paid, refunded, part_refunded or disputed, return `credited: "before"` first.
2. High. `refundCoins` (self-serve, partly spent pack) raises `refunded_cents` and sets 'part_refunded' even when `sendMoney()` fails and
   the refund row stays 'pending'. Support's `claimSession` (Refund in full) then sends `cents - refunded_cents`, which leaves out the
   unsent part, and marks the order fully refunded; past PAYMENTS.refundRetryHours (23) `retryRefunds` never retries the pending one. So
   the buyer gets only the remainder while all their coins were taken back. Fix: count only sent refunds (void a superseded pending one
   in the same batch, like `chargeback()`'s `went`), or surface pending refunds to support.
3. High. `findOrder` scans every paid purchase (kept 7 years) and SHA-256s each session id in the Worker until one matches. Fix: store
   `order_no` on purchases with an index (it comes from `session_id` alone, which is already kept, so no new link to the ledger).
4. Medium. Every ledger index leads with `account`, so the daily cron's `coinsDay()` (asset_kind and created_at) and `ledgerCheck()`
   (16 HOLDINGS, each a `differences()` grouped scan plus correlated balance-table scans) are full scans of an append-only, never-pruned
   table: it will pass D1's limits after launch. Fix: an index on (asset_kind, created_at); scope the daily check to recently active
   accounts, with a paginated full audit spread across runs.
5. Medium. A 16-17-year-old's abandoned checkout: after 30 minutes `openCheckouts()` no longer sees it, but `SPENT` counts a pending
   row older than 30 minutes for the rest of the month, so a missed checkout.session.expired webhook can lock them out of their $50 cap.
   Fix: expire pending rows older than checkoutMinutes (checking Stripe if needed), and stop counting a pending row after a short time.
6. Medium. POST /api/locker/grant (test grants: keys, crates, boosts, crate-bonus levels, boss tokens) checks only the 365-day admin
   flag, while every other admin write uses `adminSession()` (signed in within ADMIN.sessionHours, 12). Fix: use `adminSession()`.
