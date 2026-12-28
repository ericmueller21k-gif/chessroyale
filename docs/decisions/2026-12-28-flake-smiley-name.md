# A Smiley Face in the "Done on the first card" test (Dec 28, 2026)

- `crate-banner.spec.ts`, "crates: Done on the first card goes to the bonus…", passed only on its retry on main 4bfdb87e: the card said
  "Smiley Face · Laughing", the test expected "Smiley Face".
- Cause: the crate's items are rolled, and a Smiley Face is named with its expression (core `itemName`). The test took the item's base name, so
  it failed each time one came up. The game is right.
- The test now asks `itemName` for each item in the locker, a tighter check: the expression has to be the item's own. The director's call.
