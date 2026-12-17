# Reversing a trade: the admins' tool (Dec 17, 2026)

Eric picked it for launch (Dec 17, item 1). The Handbook and terms promise we can put a hijacked account's traded items back.
- **Where:** the Payments tab: each account's page lists its trades; `/admin/payments/trade/<id>` previews and reverses one
  (`packages/server/src/trade-reversal.ts`, `payments-admin.ts`).
- **Copies that moved since:** a copy goes back only while the account that got it still holds it; the rest stay, each with why
  (deleted, already home, with someone else now: reverse that later trade first). Return what can come back rather than refuse it all.
- **One ledger op per press,** keyed by the form's request id, guarded on each copy's current holder, so a copy never moves twice.
- **No schema change:** "reversed" is read from the `payments_log` rows (reason required, on both accounts).
- **Returned copies wait `TRADES.receivedDays`** before trading again. Banning stays fair play's own button; players aren't told on screen.
The full reasoning is in `docs/areas/shop.md` and `docs/areas/payments.md`.
