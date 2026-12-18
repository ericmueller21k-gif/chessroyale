# A Refund pressed after the bank's dispute counts; an unsent one takes the spent coins back (Dec 3, 2026)

The review of #1192, Should 3: the unsent-refund carve-out could be won by ordering (dispute at the bank, then tap Refund: Stripe refuses
a refund on a disputed charge, so the row stays pending and the dispute landed as "unsent"), and it forgave spent coins the bank repaid.
**Calls:** `chargeback` takes the dispute's `created` time (`opened`; PR 8's webhook passes Stripe's), and a refund counts as unsent only
when its row was made before it; one made after is a chargeback as any other. An unsent one takes back the coins the purchase still
holds, spent ones too (the bank repaid the whole price), and skips only the count, the hold, the message and the closing, as the terms
promise ("it doesn't count against you"). Probe R6 is a test (refunds.test.ts).
