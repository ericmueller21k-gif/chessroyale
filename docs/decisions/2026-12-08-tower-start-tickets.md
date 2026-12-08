# Tower start tickets, the seal outside a climb, Dice Blocks, selling (Dec 8, 2026)

Eric, Dec 7: "the first time you go to the shop ... Here's an extra 100 tickets to get you started." And: "if it sees that you're not
currently in a run ... it shouldn't be showing you anything in the shop ... come back when you've started a run." Dec 8: "sell it for half
of what you paid for it"; "Maybe like ... a third of the shops show a dice block."

Calls:
- The 100 comes on your first visit to the seal once the climb has won a floor, so dropped climbs pay nothing. Restarting after each
  floor-1 win still pays 130 a win; Eric can tighten that.
- Each climb pays once: your solo climb, and each party member's own copy. A host's guests hold no climb and get none. The ledger op is
  keyed by the run (`tower-start:<run id>`): no schema change.
- Outside a climb (round 2, the director's fix): the page keeps the open shop's layout, greyed, per Eric's "nothing hidden, nothing
  shifts". The seal says to come back, and the line under the buttons says "Start a climb to shop." A tower party counts as climbing,
  since a host's guest buys for its floors.
- The server refuses a buy or refresh outside a climb with the same words. A host's guest holds no climb and the server can't see a party
  between floors, so the page sends `party: true` while you're in one. A forged flag only buys at the counter's price, as any buy did
  before, so it's checked before the buy rather than in its statement. Selling back stays open outside a climb: it frees a slot and costs
  nothing.
- The Dice Block shows on a third of visits by its own chance, never by weight.
- A sale pays half your latest buy's price, from the ledger, so a new build's price change doesn't alter it.
- The Handbook's best-move cap said "three"; it now reads the setting (10).
