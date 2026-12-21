# Review of #1597: a traded or deleted crate board leaves its `equipped` row (Dec 21)

Independent, read-only review at head 163f39bd (up to date with main; merges clean). Full lane, effort xhigh.
**Count: 0 Blocker, 1 Should, 2 Nit.**

## Verified (no finding)
- **`moveCopiesStatements`'s new DELETE** (ledger.ts:674): it is scoped to the givers (`m.from`), to slot 'board' and to the moved ids.
  It sits in the move's own batch and runs only if the op's first leg is this attempt's (`ours`), so a replay deletes nothing.
  Its plan is a PK search `(user_id=?, slot=?)`. It can't drop a valid row: a moved id is a copy its giver holds (the first leg's guard),
  so the only rows it can match are the giver's real pick of that copy or stale rows. It never matches a keeper's board (`board-…`) or an admin copy.
  I also probed a two-way swap of two worn boards in one batch: both rows go (a scratch test, not pushed).
- **`deleteItems`** (ledger.ts:620): scoped to the user and gated by the `delete:<id>` op with this nonce, in the same batch. It looks up one PK row.
- **Every other path**: copies leave an account only through `UPDATE items SET user_id` (ledger.ts:680), deleteItems (625) and account
  erase (ledger.ts:770, with account-data.ts:132 erasing `equipped` for the same user). Gifts are one-sided trades, and reversals call
  `moveCopiesStatements`, where the holder (`c.to`) is the giver. There is no scrap, craft, market or admin-removal path, and forging only sets `forged_at`. The author's claim holds.
- **The cleanup** (accounts.ts:475): idempotent and never drops a valid row. It keeps keeper boards (`board-%`), admin copies (`admin:%`, never in
  `items`), copies the account holds and other slots. LIKE's case folding only keeps more rows. `items` exists before AFTER_COLUMNS on a fresh database.
- **Client**: `boardOn`/`accountBoardColors` need the copy in the locker, `refreshProfile` sets shop and locker in one `set`, and
  main.tsx `followBoard` re-applies the colors on every account change. A save queued in `boardWanted` and sent after the trade is refused
  (the copy isn't the sender's anymore), so it snaps back. No flash path found.
- **Tests**: 46/46 pass (trades, board-buy). With main's ledger.ts and accounts.ts, all 3 new unit tests fail. The second test fails only on its
  plan half, which is expected: it guards against deleting too much, and main deletes nothing. Decision note: 126 words. PR body: 33 lines. Commits carry
  only the Claude-Session line.

## Should
**S1. An equip in flight during a trade (or a delete) still leaves the stale row.** accounts.ts:2225-2227 (`equipItem`, crate-board path).
- **The problem:** the code checks ownership in one read (`SELECT def FROM items WHERE id = ? AND user_id = ?`) and writes the row in a separate `INSERT`.
- **Failing scenario, reproduced on the PR branch** (scratch test, not pushed):
  1. Ann taps Santa's Board. The read sees her copy.
  2. Bo's final confirm lands. The trade batch deletes no row, because there is none yet.
  3. Ann's INSERT lands and answers `ok: true` with `board: null`.
  4. Ann's row now names Bo's copy, and it shows in her "Download my data".
  5. When the copy is traded back, `shopState(ann).board` is the copy again: the bug this PR fixes. The cleanup removes such a row only at the next schema change.
- **This is the brief's point 4** (a save in flight during a trade) on the server side. The fix should go to the cause (CLAUDE.md, Nov 13).
- **Suggested fix:** guard the write in the same statement, for real copies only (admin copies keep their plain insert):
  `INSERT INTO equipped (user_id, slot, item_id) SELECT ?, 'board', ? WHERE EXISTS (SELECT 1 FROM items WHERE id = ? AND user_id = ?) ON CONFLICT (user_id, slot) DO UPDATE SET item_id = excluded.item_id`.
  - I checked it: the race probe then leaves no row, the board stays off when traded back, and trades plus board-buy stay green (47/47).
  - Add one unit test that runs the trade between the read and the write (wrap `sql.first`), as the probe did.
- **Same shape, older:** locker.ts:407-410 (`equipLocker`, worn slots in `equipped_items`) has the same read-then-write race. It dates from
  Dec 16, so it's outside this PR; the same one-statement guard fixes it. Fix it here or in a follow-up: the director's call.

## Nit
**N1. The cleanup scans `equipped` at every schema change, forever.** accounts.ts:475/512.
- **What happens:** the plan is `SCAN equipped`, with a PK search into `items` per row.
- **How big:** it's smaller than the rating backfill's `SCAN results` already in AFTER_COLUMNS, so it's cheap today. But unlike
  SANTA_UNLOCK_BACKFILL (a key range) it grows with the table.
- **The wording:** the decision note's "one idempotent pass" (line 5) reads as if it runs once.
- **Suggested fix:** once S1 is fixed, nothing can create these rows again, so drop STALE_BOARD_ROWS in a later PR after it has run on production. Say so in the note: "runs at each schema change until removed".

**N2. No test for a two-sided trade with both boards worn** (trades.test.ts:934 block), the brief's "several copies in one batch".
- **Status:** it works (probed: both rows go).
- **Suggested fix:** one more `doneTrade` with `[x]` ↔ `[y]` in the first test would guard it.
