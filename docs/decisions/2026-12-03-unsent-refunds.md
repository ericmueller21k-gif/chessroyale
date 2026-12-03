# A refund whose money failed never makes a later chargeback count (Dec 3, 2026)

The money review's issue 5: a Refund takes the coins first and sends the money second; a failed send left the row `pending` with no
retry, and a later chargeback on that part-refunded purchase counted against the player and took the spent coins below zero, against
the terms' "didn't refund what we owed you, it doesn't count against you". **Calls:** the pending row is the mark; a chargeback on a
purchase with one is treated as one on a purchase refunded in full (recorded, no coins, no count, no hold), and the pending refund is
`void`. The Worker's 15-minute schedule retries pending refunds by the same key for 23 hours only, inside Stripe's 24-hour idempotency
window, so a retry can never refund twice; later ones wait for support, and PR 8 adds Stripe's listing check and the alert.
