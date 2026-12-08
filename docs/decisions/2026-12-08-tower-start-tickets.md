# Tower start tickets, the seal outside a climb, Dice Blocks, selling (Dec 8, 2026)

Eric, Dec 7: "the first time you go to the shop ... Here's an extra 100 tickets to get you started." And: "if it sees that you're not
currently in a run ... it shouldn't be showing you anything in the shop ... come back when you've started a run." Dec 8: "sell it for half
of what you paid for it"; "Maybe like ... a third of the shops show a dice block."

Calls:
- The 100 comes on your first visit to the seal once the climb has won a floor. Restarting after each
  floor-1 win still pays 130 a win; Eric can tighten that. (He did, Dec 8: a climb's end takes its tickets, so a restart holds one
  climb's 130 at a time: [2026-12-08-tickets-last-one-climb.md](2026-12-08-tickets-last-one-climb.md).)
- Each climb pays once: your solo climb and each party member's own copy. A host's guests get none.
- Outside a climb is Eric's own exception to "nothing hidden": the seal's box fills the page with his line, and nothing else shows. A
  tower party counts as climbing, since a host's guest buys for its floors.
- The server refuses a buy or refresh outside a climb (409, nothing spent). The page sends `party: true` in a
  tower party, since the server can't see one between floors. Selling back stays open (until round 6: a sale too).
- The Dice Block shows on a third of visits by its own chance.
- A sale pays half your latest buy's price, from the ledger. Every copy you hold sells at it, whatever each cost (the director, on the
  review: no net gain unless a price rises over 4x, so it stays). The Handbook says it as "half the price you paid the last time you bought it".
  (Round 6: items last for one climb, so a sale pays half the item's price: [2026-12-08-items-last-one-climb.md](2026-12-08-items-last-one-climb.md).)
- `startTickets` 0 turns the start tickets off: the server pays nothing and his page still opens (the review's finding 1).
