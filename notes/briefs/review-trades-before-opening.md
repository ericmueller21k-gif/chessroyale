# Independent review: the trade rules before the opening

You are a fresh, read-only reviewer (full lane: accounts and money). Read `CLAUDE.md`, `notes/briefs/rules-common.md` on
`claude/director-notes`, `docs/areas/shop.md` (trades), `docs/areas/payments.md` and the PR's own note
`docs/decisions/2026-12-25-trades-before-opening.md`. The change: branch `claude/trades-before-opening` against `origin/main`.

Form your own view of the code. Check, with small tests you run and don't push:
1. Every rule holds at every step (offer, Ready, confirm, the move's own batch) and for both people; what happens when a fact changes between
   two steps; a retried or doubled request; the pulse and the full read agree.
2. `copyHold` gives the same answers as `copyTradeableAt` did for every case that isn't new. The locker, the trade window and the server agree
   about each copy.
3. The new SQL: right for guests, closed, merged and deleted accounts; cost (rows read) on the hot paths: locker, pulse.
4. The province rule on every way to buy, and what a missing or odd region gives. Purchases already under way when it applies.
5. Words: `docs/rules/writing.md`, true in every case, American English, and nothing private about the other person.
6. The tests prove the rules. The PR text's "changed checks" list is complete.
7. How it will sit beside `claude/signup-password` (#1762): same names and waits.

Report by message to the director only: each finding with severity, file:line, how it shows, and the smallest fix; then what you checked and found
right. Findings about what someone could misuse never go in a public place: no commits, comments or notes. About an hour. No fix rounds.
