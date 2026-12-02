# Review: Payments PR 7 (#1136, the coin screen, the heads-up, Purchases). Read-only. Opus, xhigh. About an hour

Full lane (money). Branch `claude/payments-pr7`; PR body `gh api repos/ericmueller21k-gif/chessroyale/pulls/1136 --jq .body`; the
payments plan and Eric's answers in `notes/briefs/payments-answers.md` and the earlier payments briefs on `claude/director-notes`;
`docs/areas/shop.md`. Check: prices and coin amounts come only from the server; a client can't change what it's charged or credited;
the heads-up's "don't show again" can't hide a price or the terms; the Purchases page shows only the player's own orders; guests can't
reach any of it (#1130's 403s); refund and chargeback wording matches the answers (2 no-questions item returns; chargebacks by email
with the order number); the stand-in for Stripe can't run in production; eric.md's "nothing hidden, nothing shifts"; stored data and
migrations safe; tests that fail without each guard (revert-probe the two most important). ≤ one page `review.md` on orphan branch
`review/payments-pr7`, findings ranked with a failing case and a fix each. Commits end with only `Claude-Session: <your session URL>`.
American English.
