# The town shop's board keeper (Dec 12, 2026)

Eric, Nov 28 (to the mockup): "there's no questions"; Dec 12: "Little fuzzy polar bear would be funny," and he wants to see what buying looks like.

- **The room** is behind main's shop door on Colosseum Row: Go in now enters it, and Shop & crates stays on the bar.
- **Boards are shop items** in a "board" slot, so the shop's own inventory, `equipped` row, ledger and `applySpend` carry them. No new table was needed, so there is no D1 migration.
- **A board always costs its coins**, even while `SHOP_FREE` is on. A rank board needs your best rank ever, which is the profile's peak.
- **Buying asks first**, then says the board is yours, with Put on. The keeper's card opens at his counter, as every shop's does.
- **Settings:** a board you bought and put on is saved on your account and wins over this device's free pick. Tapping a free one takes it off.
