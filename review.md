# Delta review: payments PR 7 (#1136), fixes 205c8397..c8de4aea

**Verdict: merge after D1 (one line and a test).** M1 to M3, m1 to m3 and n1 are fixed. Revert-probes: with the `ref` as the order
number, 2 tests fail; without `user_id = ?`, 1 fails. Reverting `packRows`, the checkout's pack, the left-out pack's grey or `findOrder`'s
kept sales fails 1 each. The 83 units pass. CI was still running, none red.

**D1. A deleted buyer's order number still leads to the `ref`** (from PR 5, but it undoes M1). `eraseMoves` cuts `paid_at` to its day but
leaves `created_at` exact. *Probe:* a checkout at T is paid at T+3 min, then the account is deleted. `findOrder` returns the kept row, and
the only `purchase` legs of its coins in the hour after `created_at` are `pay:<ref>`, so the whole ledger history. *Fix:* cut `created_at` to
its day in the same UPDATE, and add a `created_at` window join to `byTime` in purchases.test.ts.

**D2 (minor, can go to PR 8's brief).** The screen reads `/api/buy` once, and `checkout()` posts only the pack id. A price change while the
screen is open leaves the old price on screen and on Pay, while the server charges the new one. *Fix:* post the cents shown; `recordCheckout`
refuses a mismatch, and the screen reads again.

**n1.** `packRows` appends a left-out pack at the end, not "in its place" (call 6), and a pack only the server sells adds a row. *Fix:* follow
the app's order, then append the server's new packs.

**Fine:** the order number is the session's hash, and no `ref` reaches the player or support. Support finds kept sales. The screen and
checkout use the server's pack. The guest's coin line and Purchases show greyed (`guestTap`), never hidden, with e2e checks. No schema change.
