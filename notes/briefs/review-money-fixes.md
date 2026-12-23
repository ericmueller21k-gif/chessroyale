# Independent review: money fixes (`claude/money-fixes`, sha d1732fc4d6398676d06398a9d2d81bc3745f1a8f)

Full lane (money, stored data, trades). Read-only: you change no code on that branch. Read `notes/briefs/rules-common.md` and
`notes/briefs/wave2-common.md` first (branch `claude/director-notes`), then the PR text `notes/pr-body-money-fixes.md`, the decision
`docs/decisions/2026-12-23-money-fixes.md`, `docs/areas/payments.md` and the audit's report on PR #1728. Eric's payment answers, the source of
truth: `notes/briefs/payments-answers.md`.

Check these, each with a failing case you ran if it's wrong:
1. **A balance below zero that follows the person** (`payment_counts.debt`, `debt_id`): taken exactly once (two sign-ins at the same moment,
   two identities, a retry after a lost write, delete, sign up, delete again), never taken from someone else, never turned into free coins. Rows from
   before this change and a database without the new columns still work, and so does rolling the app back a version.
2. **The hold and friend trades:** offer, confirmation, settling, and a hold that starts in the middle. Nobody loses an item or gets it twice.
3. **The price on every coin buy:** every route that takes coins, both the current and an older open page. No route is left where a missing or changed
   price charges the player, and no refusal is left without words the player can act on.
4. **Refunds on their way** when the account is deleted, and a refund pressed again after a lost answer: never twice, never lost.
5. **Coming back from Stripe:** the new request id after the browser's Back can't lead to paying twice for one purchase without the player meaning to.
   `watchPaid` stops when the window closes, and coins show once.
6. **The words** (terms, privacy, Handbook, the coin window): true to the code, plain American English (`docs/rules/writing.md`).
7. `docs/rules/eric.md`: nothing hidden, nothing shifts.

Break the two most important guards on purpose, and check that a test fails for each. Run only the touched packages' tests, not the whole suite.

**Report** by one message to the director (session_01JuCWRvS8s1R844zXALBNfq): MERGE or FIX FIRST, findings ranked with the failing case and a fix
each, and what you didn't check. A weakness that works on the live game today goes in that message only, never in a file (the repo is public).
Push nothing. About 60 minutes. Then wait: a delta review may follow.
