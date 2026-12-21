# Delta review of #1597's fix round (Dec 21)

Fresh, read-only reviewer. Diff 163f39bd..6a306f97 (one commit), against notes/review-board-trade-equipped.md and the fix brief.
**Count: 0 Blocker, 0 Should, 3 Nit.** S1 is closed for real; nothing needs another round.

## Verified (no finding)
- **`wearCopy` is one statement** (locker.ts:420-426): `INSERT … SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM items WHERE id = ? AND user_id = ?)
  ON CONFLICT … RETURNING item_id`. The parameters bind in the right order (user, slot, copy, copy, user), so it is scoped to the right user and
  copy, and the EXISTS is a primary-key lookup. The SELECT has a WHERE, so SQLite's upsert parsing ambiguity can't bite.
- **It runs in production:** `d1Sql.first` is D1's `.first()`, and writes with RETURNING through `first` already ship (tower.ts:1147,
  accounts.ts:1667). `countD1` files it as an INSERT into the right table.
- **I probed the upsert in node:sqlite 3.54:** a fresh row returns it, the same copy again returns it (so a re-tap still answers ok), a switch
  returns it, and a copy that isn't yours returns null and leaves the slot's current item alone.
- **The no-row answers match the old not-owned answers.** `equipItem` falls through to "That item isn't in the shop." (accounts.ts:2227-2229),
  as a missing `def` always did. `equipLocker` answers "That isn't yours.", as its read did.
- **Admin copies still work.** Both callers check `admin` before `wearCopy` (accounts.ts:2225, locker.ts:405-406), and its admin branch is
  the old plain upsert. admin-copies, board-buy, looks-from-locker, refunds and account-data pass (69/69).
- **No other read-then-write equip of a copy is left.** The only tables that store a worn copy are `equipped` and `equipped_items`, and their
  only writes are `wearCopy`, the shop-item upsert (accounts.ts:2234, see N1) and DELETEs. Forging (scoresheets.ts:159) and etchings
  (scoresheets-store.ts:193) already guard in the writing statement.
- **Nothing can partly apply.** Each equip is now a single statement, and `equipLocker` equips one slot per call, so no batch is needed. The
  trade's batch didn't change in this round. Both orders are covered: equip before the trade (the trade's DELETE takes the row) and trade
  before the write (EXISTS is false). A locker delete mid-equip is caught the same way.
- **The race tests are real.** `landingAfter` runs the trade after the ownership read answers and before the caller writes. Both race tests
  fail on 163f39bd's locker.ts and accounts.ts at the equip's answer (`ok: true` after the trade landed), and pass at the head (trades 41/41).
  The N2 swap test passes and checks both rows and both boards after the swap back.
- **Paperwork:** the commit ends with only its Claude-Session line. The note is 155 words (under the 250 cap) and its N1 wording is fixed. The
  PR body is 38 lines with its footer and carries the follow-up line. CI at 6a306f97: `check` and `unit` were green; the full e2e was still
  running when I looked.

## Nit
**N1. The coin-shop equip is still read-then-write (older than this PR, outside the copy scope).** accounts.ts:2230-2234.
- **The problem:** `shopState` reads `owned`, then a separate INSERT writes the row.
- **Failing scenario:** an item return (purchases.ts:1462-1473) lands between the two, from the same player on a second device. The row then
  names the returned item and is hidden while it's gone (`shopState` checks `owned`), but it comes back on if the item is bought again.
- **Why it's only a Nit:** it needs one player to return and equip at once, and the item is cosmetic.
- **Fix, if wanted (a follow-up):** `owned` includes starters and admin effects that aren't in `inventory`, so the guard is per item kind,
  not one line. Leaving it is reasonable.

**N2. The board race test pins only `ok: false`.** trades.test.ts:1013.
- **Fix:** pin `message: "That item isn't in the shop."`, as the worn-slot test pins its message (trades.test.ts:1075). That guards "answers as
  the not-owned path did".

**N3. Nothing stops a new caller passing an unchecked admin copy to `wearCopy`.** locker.ts:414-419.
- **The problem:** its admin branch writes any `admin:` id unchecked. Both callers check first, but the exported function's comment doesn't
  say a caller must.
- **Fix:** add "the caller checks it's an admin's first" to its doc comment.
