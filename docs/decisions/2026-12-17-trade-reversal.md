# Reversing a trade: the admins' tool (Dec 17, 2026)

Eric picked it for launch (Dec 17, item 1 of the launch list). The Handbook and the terms promise that when someone got into an account
and traded its items away, "we can put the items back and ban the account that took them"; until now that was done by hand in the
database. The calls made here:

- **Where:** the Payments tab, the admin page that already lists accounts and acts on them. Each account's page lists its kept trades
  (the newest 50), each with its own page, `/admin/payments/trade/<id>`. Support finds the victim by email (Find), opens the trade and
  reverses it. Code: `packages/server/src/trade-reversal.ts` (the rule and the move), `payments-admin.ts` (the pages and routes).
- **The rule for copies that moved since:** a copy goes back to the account that gave it when the account that got it in this trade
  still holds it. Every other copy stays where it is and the page says why: deleted since (it can't come back), with its giver already,
  with someone else now (a later trade moved it on: the page links that trade, to be reversed first, and then this one again), or its
  giver's account deleted. We return what can come back instead of refusing the whole reversal, because a stolen account's owner should
  get back everything still held even if the thief deleted or passed on one item. A forged copy goes back with its etchings, as etchings
  go with a copy in a trade. The rule reads only who holds each copy now, so it's the same for every way a copy can move.
- **No coins:** trades move only locker copies (never coins, crates or shop items), so a reversal moves only copies.
- **One ledger op per press, keyed by the form's request id** (`trade-reversal:<trade>:<request>`, reason `trade-reversal`), built
  with the same `moveCopiesStatements` a trade uses: a leg out of the holder and a leg into the giver for each copy, so the daily
  ledger check stays clean. The same form sent twice moves once (the key). A second press from another tab, or after anything moved,
  moves nothing more, because every move is guarded on the copy still being with the account the preview read. Keying by the request
  rather than only by the trade lets an admin reverse the trade again after reversing the later trade that had moved a copy on.
- **No schema change.** The reversal is recorded by its ledger legs and by the admin's row in `payments_log` (the Payments tab's log)
  on both accounts: who, what moved and what stayed, and the reason the admin typed (required, 5 to 300 characters). The trade's
  record keeps status `done`; its page and the account pages read the log to show it as reversed.
- **Returned copies wait `TRADES.receivedDays` (7) before they can be traded again**, as any traded copy does (the move sets
  `items.got_at`). An account just recovered from a thief shouldn't be able to send them straight on again.
- **Banning stays fair play's own button.** The trade page links each side's Fair play case page, where Ban is; reversing bans nobody.
  A banned or closed side is shown as such and doesn't stop the reversal.
- **Players aren't told on screen.** Support emails the person who asked. Both accounts' "Download my data" include the log row (with
  the reason) and the ledger legs, as they include every other admin action on an account.
