# A chargeback that's won: give the coins back

**Why.** Coin sales open with HunChess's public opening (Eric, Dec 25). When a bank dispute becomes a chargeback we take the coins back, count it
against the buyer, may hold their buying and, after a second one, close the account (`docs/areas/payments.md`, "Chargebacks"). When that dispute
closes **won** (the buyer withdrew it, or the bank sided with us) we only alert ops: no page can undo any of it. An honest buyer whose bank made a
mistake would stay without what they paid for.

**Read first:** `notes/briefs/rules-common.md` (this branch), `docs/areas/payments.md` (the chargeback parts, "Left from PR 8"), `docs/decisions/2026-12-03-refund-after-dispute.md`,
`docs/decisions/2026-12-03-counts-follow-identity.md`, `docs/decisions/2026-12-17-trade-reversal.md` (how an admin's money action is made here: a preview, a reason,
one op, once), server `purchases.ts` (`chargeback`, `claimRefund`), `checkout.ts` (`heardDispute`), `payments-admin.ts`, `ledger.ts`.

**The job**
1. On the Payments tab, on a purchase marked `disputed`: **Undo chargeback**. Its confirm says exactly what it does, before it does it. It gives back the
   coins the chargeback took (what it took, read from its own refunds row, never worked out again), takes this chargeback off the count, lifts the hold
   if this chargeback is what set it, and reopens the account if this one is what closed it (the 90 days as Reopen has them). An admin's reason is
   required, kept as the trade reversal's is (theirs alone, never in the buyer's download).
2. **By a person, never by itself.** Stripe's "won" keeps alerting ops; the alert now says where the button is. Stripe can be asked whether the dispute
   is won: if it isn't, the page says so before the button can be pressed. Decide whether a not-won dispute can be undone at all, and write why.
3. Once, whatever happens: two presses, two admins, a retry, a second dispute or an appeal on the same payment after it, a refund already made, a
   deleted account, a closed one past its 90 days. Each has a test. The daily ledger check stays clean.
4. The records: the refunds row and the purchase's status tell the truth afterwards (sales totals too), and nothing that says "taken back" stays on the buyer's Purchases page.
   Whether the buyer gets a line about it on that page is your call; it's one plain sentence at most, and follows `docs/rules/writing.md`.
5. **Take coins only** (a small second button on the account's page there): an admin takes N coins back with a reason, for coins given by mistake. It
   never takes more than asked, and says so if the wallet would go below zero. Leave it out if it doubles the size of the job, and say so.

**Not in it:** settling the test sales (Refund everything does it), Stripe's settings, prices, limits, any player-facing rule. No live database, no Stripe
call outside its stand-in in the tests.

**A weakness that works today never goes in a file, a commit, a test name or a PR:** by message to the director only.

**Hand in:** your branch, one PR-body file (at most 40 lines), a decision note (at most 250 words), the area page brought up to date, and pictures of the
page before and after a press at a phone's and a computer's size on a stills branch. Admin pages are English only. **Full lane** (money): a second person reads it.
Languages are going in on another branch: a new text players see needs its five translations once that's merged, so list any you add.
