# The locker says "Not tradeable" on every copy that never trades: the Claus Crate's, the Forge Crate's and the Weekly Cup chest's (Dec 18)

The director's job after #1500: the locker didn't say "Not tradeable" on the Claus Crate's items (or the Forge Crate's copy).

- **One answer, the trade rules'.** Core `neverTradeable(copy)` (a stored `no_trade`, core `tradeable` of the item and crate, `neverTrades`)
  is what `copyTradeableAt` asks; `lockerState` sends it as `noTrade` on each copy, so the locker and trades can't disagree. The crate itself
  still isn't sent.
- **Where on the tile.** Its color and purity stay. Under them it made that row taller (`shop.spec.ts` wants every tile one size); over the
  drawing it hid a hat or met the magnifier. So it's a ribbon on the tile's bottom edge, over the tier stripe, 3 px into the 8 px gap. On an etched copy the scoresheet corner
  mark lifts clear of it (`.locker-never ~ .ss-corner`, from the review's S1).
- **Stacks.** A never-trading copy stacks only with copies like it, so the tag is true of the whole stack.
