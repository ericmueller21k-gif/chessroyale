## Payments PR 10: the admins' Payments tab and its actions

Full lane (money, admin actions, stored data: a new table). **Built on PR 9 (#1142, merged Dec 2; main merged in).** The spec is the payments design's section 5 and its call 4; the calls made here are in `docs/decisions/2026-12-02-payments-admin.md`.

### What an admin sees

- **`/admin/payments`, a tab beside Fair play.** Both admin pages now have a tab bar on top (Fair play, Payments). It's for admins only: the same gate as `/admin/fairplay` (signed in with an email in `ADMIN_EMAILS`), never the reviewer's token. Anyone else gets "Not found".
- **Lists**, newest first, 25 rows a page each, with Newer and Older (greyed when there's none):
  - **Refunds:** when, account, order number, pack, money and coins, by whom (the player's Refund or support), sent or pending, and the comment.
  - **Chargebacks:** when, account, order, money and coins, which one it was (1st, 2nd, or "not counted" for a dispute on a purchase already refunded in full), and the account now (open, closed or deleted).
  - **Holds:** every account ever held, with its count, until when (or "ended"), and Buy taps while held.
  - **Closures:** when, why, and the minute before which the account can be reopened.
  - **Recent actions:** the latest 20 entries in the admins' log.
- **Find** takes an account id or profile link, an email, an order number (typed any way), or a Stripe id (checkout session, payment intent, refund or dispute). The account's page shows its coins (bought and earned), its counts, hold and closing, every purchase (order number, session, payment intent, card country), its refunds and chargebacks, and its log. A deleted account's kept sale is shown by itself.
- **Actions.** Each is a POST from the page only (the origin is checked, as fair play's forms are), asked first with what it will do (the browser's confirm), and then the page says what happened. A button that doesn't apply shows greyed with the reason beside it. Pressing one twice does it once.
  - **Refund everything** (parents' and unauthorized claims): every purchase still paid or part refunded is refunded in full through PR 9's support path, at any age. Spent coins are taken back too, so the balance can go below zero. Items stay. It **counts as one refund toward the hold**, whatever the timing: a press counts only if the newest purchase it read to refund was paid after the newest purchase of every Refund everything that counted before, so a second press on the same purchases, or a retry after a cut-off, refunds what's left and doesn't count (and says so). A purchase paid after that counts again: it's a new claim.
  - **Refund in full** on each purchase: support's email path (PR 9's route) as a button, for that account's own orders only.
  - **Lift hold** ends the hold now. The count stays, so the next refund or chargeback starts a new hold.
  - **Reopen** a closed account within 90 days of its closing (`PAYMENTS.closed.keepDays`), so it can sign in again. Its chargebacks stay counted, so another one closes it again. From day 90 on, the button shows greyed with the closing's date.
- **The log** (new table `payments_log`) records who (`admin:<email>`), when, the account, the action and what it did, only when something changed, always in the batch of the change: Lift hold's and Reopen's with the change, Refund everything's and Refund in full's in the first refund's batch, before any money is sent. Its details give days, never a time of day. Support's JSON route (`/api/admin/payments/refund`) writes to it too. Download my data now includes the actions on the account (what and when, never which admin). Deleting the account keeps the rows under the shared deleted account, with only the day, as it does for refunds.
- **Routing:** every `/admin/*` path now reaches the Worker first (`wrangler.jsonc`), and `index.ts`'s list alone decides which are admin pages. The e2e caught the tab being served as the app because its path was missing from the second list; now there is only one list.

Still (computer, 1280 wide): `stills/payments-pr10` (`payments-pr10/payments-tab-computer.png`). It shows the tab bar, a player's refund with its comment, support's refunds, a 1st and 2nd chargeback on a closed account, a hold with Buy taps, a closure with its reopen date, and the logged Refund everything.

Not in the brief, so left for the director (`docs/areas/payments.md`, Open items): erasing a closed account after its 90 days, Download and Erase for a closed or banned account, and others seeing a closed account as deleted.

### Checks

- New: `packages/server/test/payments-admin.test.ts` (16 tests; 12 before the review's fixes, 14 before the delta review's):
  - Refund everything at 40 days with spent coins: wallet below zero by what was spent, items kept, the money sent once each, one count, the log row.
  - Two presses at once, and a second press: each purchase refunded once, one count.
  - The review's probe: a press that starts inside another's first money step refunds the rest, counts nothing more and says so; each press's row names its admin; a purchase paid since counts again.
  - A request cut off in its money step: its log row (the admin, "Started …") is there already, and a retry doesn't count again. Refund in full's row says "pending" before the money, then "sent".
  - The 3rd count starts the hold; a charged-back purchase is left alone; the deleted account is refused.
  - Lift hold: buying is back, the count is kept, the next refund starts a new hold, it works once (two at once too), and the log row is written.
  - Reopen: day 89 signs in again; days 90 and 91 are refused and the account stays closed; it works once; the log row is written.
  - The page: Not found for a player, with no session, or with the reviewer's token; a player's POST and a POST from another origin change nothing; the tab bar on both pages; the lists newest first and paged; 1st, 2nd and "not counted"; holds and closures; Find every way; a deleted account's sale shown alone; each action asked first and greyed with why; Refund in full only for that account's orders; an unknown action.
  - Support's JSON route writes the log row; the download (what and when, no admin); deleting keeps the rows as the deleted account's, with only the day.
- I broke three guards by hand and the tests caught each one: the count on every claim, the origin check, and the 90-day keep.
- New e2e check in the existing admin spec: `e2e/fairplay.spec.ts`, "the admins' Payments tab" (computer only, as admin pages are computer-first). It opens the tab from Fair play, finds the account, sees Lift hold and Reopen greyed with why, cancels then accepts Refund everything, sees the note and the greyed button, and checks the log and the lists. It passed locally, along with fair play's boss results test and the ops page's health test after the routing change.
- `npm run typecheck` passes. The server's and core's units passed (2,442 tests) before merging PR 9's latest; the payments, account data, ledger and fair play admin files passed again after it (162 tests).
- **Checks changed (old → new). None removed, and none guards a rule in `docs/rules/eric.md`:**
  - `account-data.test.ts`, the pinned columns: + `payments_log: "id at by user_id action detail"`.
  - `purchases.test.ts`, "the download has every purchase, refund …": the purchases store was `{purchases, refunds}` → it now also has `adminActions: []`.
  - `refunds.test.ts` is unchanged: `claimRefund` keeps its answers, and its route keeps its console line.

### Review fixes

The independent review (`review/payments-pr10`) found one must-fix, two should-fixes and five nits. All are fixed here, each with a test that fails without it (I undid each fix by hand and its test failed):

1. **Refund everything counted twice when a second press started during the first one's money step.** The count rode on the newest purchase still to refund, which the first press had just refunded, so the second press counted its own newest one. (The key changed again in the delta review, below.) This round's key was `claimall:<ref>` of the account's newest paid purchase, whatever its status, which no refund changes. The first press's log row holds the key (`payments_log.op_id`, unique) and the count is guarded on it, both in its first refund's batch. A later press, or a retry after a cut-off, refunds what's left, doesn't count, and its note and log row say so. A purchase paid since makes a new key, so that Refund everything counts.
2. **Lift hold's and Reopen's log details carried the minute**, which survived deleting the account. They carry the day now, and deleting also clears `op_id` (Refund everything's holds a ledger ref).
3. **Refund everything's log row was written after all the money calls**, so a cut-off request named no admin. It's written in the first refund's batch now, saying it started; at the end it says what it did. Refund in full does the same (its row says "pending" until the money goes).
4. A deleted account's kept sale: Refund in full's confirm no longer says it counts toward the hold.
5. The reopen window is shown to the minute, as "before".
6. Reopen's write alone decides the 90 days (the check before it made its guard untestable), so the day-90 test now tests the write.
7. A reopened account sees the chargeback message once more after its 2nd chargeback. Its words still hold, so it's left as it is, and that's now written in the decision and `payments.md`.
8. `docs/areas/ops.md`: bots' scans of `/admin/...` are now billed Worker requests (negligible).

**Checks changed by the fixes (old → new). None removed, and none guards a rule in `docs/rules/eric.md`:**
- `account-data.test.ts`, the pinned columns: `payments_log: "id at by user_id action detail"` → `"id at by user_id action detail op_id"`.
- `payments-admin.test.ts` (the PR's own):
  - Lift hold's log detail: `held until <date and minute> UTC; …` → `held until <day>; …`. Reopen's: `closed <date and minute> UTC (chargebacks)` → `closed <day> (chargebacks)`.
  - The 3rd-count test calls `refundEverything(sql, id, now, send)` → `refundEverything(sql, id, admin, now, send)`, and its answer is checked with `toMatchObject` (it now has `counted` and `logId`), plus `counted: true`.
  - The deleted account's log: one Refund everything row → Lift hold's, Reopen's and Refund everything's rows, with no time of day in any detail and no `op_id` left.
  - Added: the reopen window to the minute (list and account page), and Refund in full's confirm with the hold on an account's purchase and without it on a kept sale.
  - Added: the two tests above (the review's probe; the cut-off and retry).
- The e2e check (`e2e/fairplay.spec.ts`, "the admins' Payments tab") is unchanged and passed locally after the fixes.

Ran after the fixes: `npm run typecheck`; core's `payments.test.ts` and the server's `purchases`, `refunds`, `account-data`, `payments-admin`, `who-buys`, `coin-screen`, `schema-fast` and `ledger` tests (154 passed); the admin e2e check (desktop).

Lane: **full** (money, admin actions, a new stored table, the Worker's routing). Add the `full-e2e` label.


### Delta review

The delta review (`review/payments-pr10-delta`) found that all eight fixes hold, and raised one should-fix, one narrower one and two nits. Each fix has the review's probe as a test that fails without it (I undid each part by hand: the account check in the log row, the page's line, the ordered count, the tie order, the key read with the rest, and the deleted account's own rows; each broke its test):

1. **An account deleted between a press's read and its first refund left a log row under the erased id**, with the exact time and the `claimall:<ref>` op id (which leads back to the ledger), and the page said it counted. Every admin log row now goes through one helper (`purchases.ts` `adminLogRow`) whose batch checks that the account is still there; if it's gone, the row is written as deleting leaves one: the shared deleted account's, with only the day and no `op_id`. Refund everything then says "The account was deleted while the refunds went through, so nothing counts toward a hold." Refund in full gets the same row (it stays "pending", as a row does when the delete lands just after its batch). A kept sale's Refund in full on the deleted account itself is logged as before.
2. **A retry after a cut-off counted again when a newer purchase had been paid and refunded in between** (3 counts where 2 were due, starting the 90-day hold). A press's key is now the newest purchase it read to refund, read with the rest (this closes nit 3: a purchase paid between two reads was counted by a press that didn't refund it). In its first refund's batch, the press counts only if that purchase was paid after the key purchase of every counted Refund everything on the account (ties broken by session, as the list sorts). The decision note's rule still holds: a purchase paid since makes a new Refund everything count.
3. Nit 3: closed by fix 2, with its probe as a test.
4. Nit 4: **`op_id` gets no `COLUMNS` entry.** `COLUMNS` holds columns added after a table first shipped, and `payments_log` never reached a deployed database, so the `CREATE TABLE` has it from the start. A note in the schema's comment says so.

**Checks changed by the delta fixes (old → new):** none changed or removed, and none guards a rule in `docs/rules/eric.md`. Added to `payments-admin.test.ts`:
- "a retry after a cut-off counts nothing more, even when a newer purchase was paid and refunded in between; one paid after a press read what to refund counts" (the probes for finding 2 and nit 3).
- "an account deleted between a press's read and its first refund" (both actions; the probe for finding 1, plus a kept sale's Refund in full logged as before).
- A small test helper, `afterRead`, runs a change just after an action's read.

Ran after the delta fixes: `npm run typecheck`, and the server's `payments-admin`, `account-data`, `refunds`, `purchases` and `schema-fast` tests (90 passed).

https://claude.ai/code/session_01JuCWRuxcf2mCAY2QQreCPz

https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR

---
_Generated by [Claude Code](https://claude.ai/code)_
