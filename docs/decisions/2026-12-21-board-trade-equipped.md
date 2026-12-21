# A traded or deleted crate board leaves its board row (Dec 21)

Boards nit 4 (#1592): a trade or locker delete left the shop's `equipped` row naming the copy, so a copy traded back came on again.
- The row now goes in the move's or delete's own batch, scoped to the givers' keys (a search, never a scan). Reversals share the trade's statements.
- Old rows: an idempotent pass in `AFTER_COLUMNS` drops any board row naming no keeper's board, admin copy or copy the account holds. It runs at every schema change; a later PR drops it once nothing can leave such a row.
- An equip (a board or a worn slot) checks the copy is yours in the statement that writes its row (`wearCopy`), so a trade landing mid-equip leaves none.
- The app needs no change: `boardOn` reads the locker, and a finished trade reloads both.
Details: `docs/areas/shop.md`, "crate boards".
