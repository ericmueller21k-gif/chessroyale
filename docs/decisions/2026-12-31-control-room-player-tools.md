# The Control Room's player tools: how giving, taking and undoing work (Dec 31, 2026)

The calls made building the server side (`control-acts.ts`).

- **Everything goes through the ledger**, once per confirm screen, so a second tap does nothing.
- **Given things are marked.** Items, and what comes out of a given crate, never trade unless he ticks it. Given coins are earned coins, so no refund or sale counts them, and what they buy trades as usual.
- **Undo takes back only what's still there.** An item since traded stays with its new owner, one etched since stays, and spent coins stay spent. What they earned or bought since is never taken. Bought coins are never taken here.
- **Bought coins an admin took go back as bought,** so they can be refunded as before, unless that purchase was refunded or disputed since (Jan 1).
- **Deleted and taken items keep their details a year** (`items_gone`), so they can be given back as they were.
- **Limits over any 24 hours** (so midnight starts nothing over): Eric 50 gifts, 50,000 coins, 25 items and 100 crates, keys and tokens; past one he's asked once more. Claude 10 gifts, 1,000 coins (500 to one player), 5 items and 10 counted things; anything bigger, and every take, waits for Eric's yes.
- **The log can't be changed and names nobody,** so deleting an account leaves it whole. The reason he typed goes with the account.
