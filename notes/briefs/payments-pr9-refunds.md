# Payments PR 9: refunds (Opus, xhigh; money; FULL lane)

Build refunds against the stand-in for Stripe that PR 7 uses (Stripe's test keys come later, in PR 8: keep the refund call behind the
same seam so PR 8 swaps it). **Eric's decisions are in `notes/briefs/payments-answers.md` on `claude/director-notes`: read all of it;
it is the source of truth.** In short (check every line against that file): unspent bought coins refundable within 14 days from the
profile, no questions asked; earned coins are spent first; a refund takes the unspent bought coins back and keeps opened items; 2
no-questions item returns per account for life ("2 items in all", Eric Dec 2); never fight a chargeback (the email path with the order
number; the chargeback takes the coins back); the refund pop-up with an optional comment; the 3rd refund (chargebacks count) starts the
90-day hold on buying coins and trading; the messages a player gets. PR 7 (#1136) is not merged yet: branch `claude/payments-pr9` from
`origin/claude/payments-pr7` and merge origin/main in once #1136 lands. Use PR 7's order number (derived from the session, never the
ledger `ref`). Guests can't reach any of it. eric.md: nothing hidden (greyed until it applies), nothing shifts.
Prove it: server units for each rule (the 14 days, earned-first, the item returns' count, the hold, a chargeback, a second refund of the
same purchase refused, another account's purchase refused), the e2e of a refund on phone and computer, typecheck. One still per platform
(the profile's refund flow), on `stills/payments-pr9`. PR body to `notes/pr-body.md` (what players see first, then the rules, then
checks). Push at each real step. Don't open PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`. American
English. Report in 5 lines.
