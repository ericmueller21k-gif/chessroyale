# A chargeback's dispute time is required, in milliseconds (Dec 3, 2026)

The delta review of #1192, S2 and Nits 1 and 3. **Calls:** `chargeback()`'s `opened` (when the dispute opened) has no default and is
in milliseconds, named in its comment; PR 8's webhook passes `dispute.created * 1000` (Stripe's is in seconds; passed raw, no refund
would ever count as made before the dispute). A Refund in full pressed after the dispute opened counts as a chargeback too, taking 0
coins (Nit 1). A chargeback's row records the price less the refunds whose money went, a voided refund's cents included (Nit 3).
