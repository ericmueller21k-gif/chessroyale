# The admins' Payments tab (payments PR 10), Dec 2, 2026

The brief: `notes/briefs/payments-pr10-admin.md` (branch `claude/director-notes`); the spec: the payments design's section 5, "Admin: a
Payments tab", and its call 4 (Refund everything counts once). Built: `/admin/payments` beside Fair play (a tab bar on both pages), admins
only (fair play's gate, never the reviewer's token); the lists, Find, and the actions, each asked first and logged with the admin.
Code: `packages/server/src/payments-admin.ts`; area page: [payments.md](../areas/payments.md).

Calls made here:

1. **Refund everything counts once, by carrying the count on one purchase.** Each purchase goes through PR 9's own claim (`claim:<ref>`, at
   any age, spent coins too, below zero if it must). Only the newest purchase's claim counts toward the hold, in its own batch. Two presses
   at once read the same purchases, pick the same one, and its op applies once, so a double POST refunds each purchase once and counts once.
   If that first claim can't go through, nothing else is refunded. A purchase left after a partial failure counts again when retried (rare).
2. **The log is a new table, `payments_log`** (who, when, the account, what, and what it did). A row is written only when the action changed
   something. Lift hold's and Reopen's row is in the same batch as the change. Refund everything's and Refund in full's row follows the
   claims, whose refunds rows (kind `claim`) stay the money's own record. Deleting the account keeps the rows as the deleted account's,
   with only their day (as the refunds rows). The download has what and when, never which admin, as chat moderation's leaves out who.
3. **Lift hold ends the hold now and keeps the count** (`hold_until` = now). The count is all time (the design's section 3), so the next
   refund or chargeback starts a new 90-day hold, as each one past the 3rd does. The Holds list keeps ended holds, shown as ended, so a
   lifted one doesn't vanish from it, and its Buy taps stay.
4. **Reopen clears `closed_at` and `closed_reason` only.** The chargebacks stay counted, so another chargeback closes it again; a hold
   stays until lifted. It's allowed while less than `PAYMENTS.closed.keepDays` (90) days of 24 hours have passed since the closing. At
   exactly 90 days it's refused, as the 14-day refund edge is, and the button shows greyed with the date it closed.
5. **Chargebacks: "1st or 2nd" counts only the ones that counted, and "open or closed" is the account's state now.** A counted chargeback
   always takes coins back; a dispute on a purchase refunded in full, or one never credited, takes none, so it shows "not counted". Our
   disputes are never fought and always read "lost", so the account's state (open, closed, deleted) is what the column can usefully say.
6. **Refund in full on each purchase** (PR 9's promise: "PR 10's tab adds its button"): support's email path from the page, by the
   purchase's order number, only that account's. Support's JSON route (`/api/admin/payments/refund`) now logs to the same table too.
7. **Find takes more than the brief's list:** an order number (what players email support), a checkout session, a payment intent, and a
   refund's or dispute's Stripe id, as well as an account id (or profile link) and an email. A deleted account's kept sale is shown alone,
   never every deleted account's sales together, and its account actions are greyed with why.
8. **Asked first with the browser's own confirm** (a `data-confirm` on each form and one line of script in `adminPage`), with what the
   action will do in its words. It's the least code; a second confirm page would be more pages to build and test for the same safety.
9. **The tab bar is Fair play and Payments only,** as the brief says; the ops page keeps no tab. Each list is paged with Newer and Older,
   greyed when there's none (nothing hidden). The lists read without new indexes, at support's pace, as `findOrder` does.
10. **Every `/admin/*` path reaches the Worker first** (`wrangler.jsonc`'s `run_worker_first`, was each admin page by name). The e2e caught
   the Payments tab served as the app because its path was only in `index.ts`'s list. Now that list alone decides which admin paths are the
   Worker's pages (the rest still get the app), so a new admin page can't miss the second list again (Eric's "fix the cause", Nov 13).
11. **Left for the director (not in the brief):** erasing a closed account after its 90 days, Download and Erase for one closed or banned
   account, and others seeing a closed account as a deleted one (payments.md, Open items).
