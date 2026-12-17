# Tower start tickets, the seal outside a climb, Dice Blocks (Dec 8, 2026)

Eric, Dec 7: "the first time you go to the shop ... Here's an extra 100 tickets to get you started." And: "if it sees that you're not
currently in a run ... it shouldn't be showing you anything in the shop ... come back when you've started a run." Dec 8: "Maybe like
... a third of the shops show a dice block."

Calls:
- The 100 comes on your first visit to the seal once the climb has won a floor, once per climb: your solo climb and each party
  member's own copy. A host's guests get none. A climb's end takes its tickets and items, so restarting gains nothing
  ([2026-12-08-tickets-last-one-climb.md](2026-12-08-tickets-last-one-climb.md), [2026-12-08-items-last-one-climb.md](2026-12-08-items-last-one-climb.md)).
- Outside a climb is Eric's own exception to "nothing hidden": the seal's box fills the page with his line, nothing else. A tower
  party counts as climbing; the page sends `party: true`, since the server can't see one between floors.
- The server refuses a buy, refresh or sale outside a climb (409, nothing spent).
- The Dice Block shows on a third of visits by its own chance.
- `startTickets` 0 turns the start tickets off: nothing is paid and his page still opens.
