## Payments PR 10: the admins' Payments tab and its actions

Full lane (money, admin actions, stored data: a new table). **Built on PR 9 (#1142, not merged yet; this branch merged its latest), so until it lands this PR also shows PR 9's commits; PR 10's own start after `34ec1476`.** The spec is the payments design's section 5 and its call 4; the calls made here are in `docs/decisions/2026-12-02-payments-admin.md`.

### What an admin sees

- **`/admin/payments`, a tab beside Fair play.** Both admin pages now have a tab bar on top (Fair play, Payments). It's for admins only: the same gate as `/admin/fairplay` (signed in with an email in `ADMIN_EMAILS`), never the reviewer's token. Anyone else gets "Not found".
- **Lists**, newest first, 25 rows a page each, with Newer and Older (greyed when there's none):
  - **Refunds:** when, account, order number, pack, money and coins, by whom (the player's Refund or support), sent or pending, and the comment.
  - **Chargebacks:** when, account, order, money and coins, which one it was (1st, 2nd, or "not counted" for a dispute on a purchase already refunded in full), and the account now (open, closed or deleted).
  - **Holds:** every account ever held, with its count, until when (or "ended"), and Buy taps while held.
  - **Closures:** when, why, and until when the account can be reopened.
  - **Recent actions:** the latest 20 entries in the admins' log.
- **Find** takes an account id or profile link, an email, an order number (typed any way), or a Stripe id (checkout session, payment intent, refund or dispute). The account's page shows its coins (bought and earned), its counts, hold and closing, every purchase (order number, session, payment intent, card country), its refunds and chargebacks, and its log. A deleted account's kept sale is shown by itself.
- **Actions.** Each is a POST from the page only (the origin is checked, as fair play's forms are), asked first with what it will do (the browser's confirm), and then the page says what happened. A button that doesn't apply shows greyed with the reason beside it. Pressing one twice does it once.
  - **Refund everything** (parents' and unauthorized claims): every purchase still paid or part refunded is refunded in full through PR 9's support path, at any age. Spent coins are taken back too, so the balance can go below zero. Items stay. It **counts as one refund toward the hold**: the count rides on the newest purchase's claim, so two presses at once still count once.
  - **Refund in full** on each purchase: support's email path (PR 9's route) as a button, for that account's own orders only.
  - **Lift hold** ends the hold now. The count stays, so the next refund or chargeback starts a new hold.
  - **Reopen** a closed account within 90 days of its closing (`PAYMENTS.closed.keepDays`), so it can sign in again. Its chargebacks stay counted, so another one closes it again. From day 90 on, the button shows greyed with the closing's date.
- **The log** (new table `payments_log`) records who (`admin:<email>`), when, the account, the action and what it did, only when something changed. Lift hold and Reopen write it in the same batch as the change. Support's JSON route (`/api/admin/payments/refund`) writes to it too. Download my data now includes the actions on the account (what and when, never which admin). Deleting the account keeps the rows under the shared deleted account, with only the day, as it does for refunds.
- **Routing:** every `/admin/*` path now reaches the Worker first (`wrangler.jsonc`), and `index.ts`'s list alone decides which are admin pages. The e2e caught the tab being served as the app because its path was missing from the second list; now there is only one list.

Still (computer, 1280 wide): `stills/payments-pr10` (`payments-pr10/payments-tab-computer.png`). It shows the tab bar, a player's refund with its comment, support's refunds, a 1st and 2nd chargeback on a closed account, a hold with Buy taps, a closure with its reopen date, and the logged Refund everything.

Not in the brief, so left for the director (`docs/areas/payments.md`, Open items): erasing a closed account after its 90 days, Download and Erase for a closed or banned account, and others seeing a closed account as deleted.

### Checks

- New: `packages/server/test/payments-admin.test.ts` (12 tests):
  - Refund everything at 40 days with spent coins: wallet below zero by what was spent, items kept, the money sent once each, one count, the log row.
  - Two presses at once, and a second press: each purchase refunded once, one count, one log row.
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

Lane: **full** (money, admin actions, a new stored table, the Worker's routing). Add the `full-e2e` label.
