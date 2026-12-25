# Undoing a chargeback the bank decided in our favor (Dec 25, 2026)

The Payments tab gains **Undo chargeback** and **Take coins**.

- **Only a dispute Stripe says we won can be undone.** Until then the bank holds the money, so the coins would be ones nobody paid
  for. The same goes while another dispute of the payment is open or lost.
- **A refund the dispute stopped is sent with the undo,** or the buyer would have neither the coins nor the money. If support sent it by
  hand first, the undo sends nothing. Refunds stopped before this change aren't marked as owed. The live database was checked on Dec 25: it
  has none, and sales aren't open.
- **Other money sent by hand during the dispute keeps its share of the coins.**
- **The hold and the closing go only if this chargeback caused them,** or if too few are left to cause one. An account
  closed more than 90 days stays closed, as with Reopen.
- **A deleted account's undo changes only the records.** If the buyer signed up again, the new account keeps the debt and the count. The
  card says so.
- **If the bank takes the money back after an undo, that's a new chargeback.** Two disputes landing in the same instant can be read as one
  until the second one's next event corrects it.
- **The buyer gets no line in the game.** Support is in touch by email.
- **Take coins takes all or none.**
