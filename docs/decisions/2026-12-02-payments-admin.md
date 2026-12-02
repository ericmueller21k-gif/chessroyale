# The admins' Payments tab (payments PR 10), Dec 2, 2026

The brief: `notes/briefs/payments-pr10-admin.md` (branch `claude/director-notes`); the spec: the payments design's section 5, "Admin: a
Payments tab", and its call 4 (Refund everything counts once). Built: `/admin/payments` beside Fair play (a tab bar on both pages), admins
only (fair play's gate, never the reviewer's token); the lists, Find, and the actions, each asked first and logged with the admin.
Code: `packages/server/src/payments-admin.ts`; area page: [payments.md](../areas/payments.md).

Calls made here:

1. **Refund everything counts once, whatever the timing.** Each purchase goes through PR 9's own claim (`claim:<ref>`, at any age, spent
   coins too, below zero if it must). A press's key purchase is the newest purchase it read to refund (read in the same query as the rest).
   The first of its refunds that goes through writes the press's log row in its own batch, and that batch decides the count: the press
   counts only if its key purchase was paid after the key purchase of every counted Refund everything on the account. The counted row holds
   `claimall:<ref>` (`payments_log.op_id`, unique); a press that doesn't count holds `claimall:<ref>:<nonce>`, refunds what's left, and says
   so ("It doesn't count toward the hold: an earlier Refund everything of the same purchases counted."). That covers two presses at once, a
   press that starts while another is sending money, and a retry after a cut-off, even when a newer purchase was paid and refunded in
   between. A purchase paid after the last counted press's key purchase makes a new key, so a Refund everything that refunds it counts
   again: it's a new claim. A purchase that can't go through is listed, and the rest still go. History: the first version carried the
   count on the newest purchase's claim, and a press starting during another's money step saw a different newest purchase and counted
   again (the review's finding 1). The second keyed it on the account's newest paid purchase whatever its status, read apart from the
   rest: a purchase paid and refunded between a cut-off and its retry made a new key, so the retry counted again (the delta review's
   finding 2), and one paid between the two reads was counted by a press that didn't refund it (its nit 3).
2. **The log is a new table, `payments_log`** (who, when, the account, what, and what it did). A row is written only when the action changed
   something, always in the batch of the change it records. Lift hold's and Reopen's row is in the change's batch. Refund everything's and
   Refund in full's row is in the first refund's batch, before any money is sent, so a request cut off while sending still names the admin
   (the review's finding 3). Until the action ends, Refund everything's row says "Started on N purchases ($X before tax) and not finished:
   their refunds show which went.", and Refund in full's says "pending"; then what it did. Their refunds rows (kind `claim`) stay the
   money's own record. The details give days, never a time of day: Lift hold's and Reopen's carried the minute, which undid "only the day"
   once the account was deleted (finding 2). Deleting the account keeps the rows as the deleted account's, with only their day and no
   `op_id` (Refund everything's holds a ledger ref), as the refunds rows. An account deleted between an action's read and its batch gets its
   row the same way, as the batch itself checks (the delta review's finding 1), and Refund everything then says nothing counts. The download has what and when, never which admin, as chat
   moderation's leaves out who.
3. **Lift hold ends the hold now and keeps the count** (`hold_until` = now). The count is all time (the design's section 3), so the next
   refund or chargeback starts a new 90-day hold, as each one past the 3rd does. The Holds list keeps ended holds, shown as ended, so a
   lifted one doesn't vanish from it, and its Buy taps stay.
4. **Reopen clears `closed_at` and `closed_reason` only.** The chargebacks stay counted, so another chargeback closes it again; a hold
   stays until lifted. It's allowed while less than `PAYMENTS.closed.keepDays` (90) days of 24 hours have passed since the closing. At
   exactly 90 days it's refused, as the 14-day refund edge is, and the button shows greyed with the date it closed. The write alone decides
   (guarded on the closing as read and on the 90 days), with no check of the window before it, so the day-90 test tests the write's own
   guard (the review's nit 6: the check before it made the guard's clause untestable). The page says it can be reopened "before" the
   closing's minute on its 90th day (nit 5). **A reopened account sees the chargeback message once more** at its next sign-in: the 2nd
   chargeback closed it before the message could show (`chargebacks` 2, `chargeback_seen` 1). It's left so (nit 7): its words ("Any further
   chargebacks will result in the termination of your account") still hold, since its chargebacks stay counted and another closes it again.
5. **Chargebacks: "1st or 2nd" counts only the ones that counted, and "open or closed" is the account's state now.** A counted chargeback
   always takes coins back; a dispute on a purchase refunded in full, or one never credited, takes none, so it shows "not counted". Our
   disputes are never fought and always read "lost", so the account's state (open, closed, deleted) is what the column can usefully say.
6. **Refund in full on each purchase** (PR 9's promise: "PR 10's tab adds its button"): support's email path from the page, by the
   purchase's order number, only that account's. Support's JSON route (`/api/admin/payments/refund`) now logs to the same table too. A
   deleted account's kept sale counts toward no hold, so its confirm doesn't say it does (nit 4).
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
   Bots' scans of `/admin/...` are now billed Worker requests instead of free asset hits: negligible, noted in `docs/areas/ops.md` (nit 8).
11. **Left for the director (not in the brief):** erasing a closed account after its 90 days, Download and Erase for one closed or banned
   account, and others seeing a closed account as a deleted one (payments.md, Open items).
