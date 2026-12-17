# The seal's shop: auto chess's sounds for a buy and a sale (Dec 9, 2026)

Eric: "So we want to change the sound when you buy an item, change it to the exact sound that we currently have set for re-rolling in auto
chess. And then the sell back sound should be the sound when you sell a piece in auto chess."

- A buy the server takes plays `acReroll` (was `ticketBuy`). A sale it takes plays `sell` (it had none). Both are warmed as the page opens.
- `ticketBuy` is no longer played anywhere. It stays in sound.ts, so it can come back with one line.
