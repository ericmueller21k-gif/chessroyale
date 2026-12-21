# A traded or deleted crate board leaves its board row (Dec 21)

Boards nit 4 (#1592): a trade or locker delete left the shop's `equipped` row naming the copy, so a copy traded back came on again.
- The row now goes in the move's or delete's own batch, scoped to the givers' keys (a search, never a scan). Reversals share the trade's statements.
- Old rows: one idempotent pass in `AFTER_COLUMNS` drops any board row naming neither a keeper's board, an admin copy nor a copy the account holds. A row whose copy already came home looks like a real pick, so it stays.
- The app needs no change: `boardOn` reads the locker, and a finished trade reloads both.
Details: `docs/areas/shop.md`, "crate boards".
