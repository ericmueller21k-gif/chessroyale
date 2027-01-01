# Second read: a chargeback that's won

**Read-only.** You're the independent reader of `claude/dispute-won` (money: full lane). You didn't write it, and you don't change it.

**Read:** the brief it was built from (`notes/briefs/dispute-won.md`), `notes/briefs/rules-common.md`, `notes/pr-body-dispute-won.md`, the branch's decision note, `docs/areas/payments.md`, then
the diff against main and the code around it: `purchases.ts`, `checkout.ts`, `payments-admin.ts`, `stripe.ts`, `ledger.ts`, `trade-reversal.ts` for how an admin's action is made here.

**Work out for yourself, before reading its tests,** what must be true, then look for a case where it isn't:
1. Coins: a chargeback, its undo, a new chargeback after the undo, a refund before, during or after, partly spent coins, a wallet below zero. Never twice, never lost, and the daily ledger check still means something.
2. **Money out:** a refund the dispute had stopped is sent by the undo. Can it go out twice, or together with coins the buyer keeps, or after a hand-made refund in Stripe's Dashboard? What if Stripe answers late, fails, or
   answers for another dispute?
3. The race: two admins, a double press, the webhook at the same moment, an account being deleted or erased in the middle. What does each batch check at the moment it writes?
4. Counts, hold, closing: another chargeback or a fair-play ban that also holds or closes the account must not be undone with this one.
5. The three new columns: how they reach the live database here (find how this repository adds a column, and check it follows that), rows written before them, and an old server running next to the new one during a deploy.
6. Take coins: exact number or nothing; odd input (0, negative, fractions, huge, blank); twice by a retry.
7. Rights: only admins, the reason never reaches the buyer's download, no buyer detail in a log or an alert that didn't have it before.
8. The words on the card: does each sentence say what the code does?

Try what you doubt with a small local test you don't commit. No live database, no Stripe call, no load.

**Report by message to the director** (session_01JuCWRvS8s1R844zXALBNfq), and save it in `notes/` on claude/director-notes: each finding with where it is, the exact steps, what happens, how bad, and the smallest fix; then what you checked and found right, and what
you didn't check. Say plainly "merge", "merge after these", or "don't merge". Style points only if a sentence is wrong. Aim for about an hour.
