# A traded or deleted crate board leaves its board row

**Lane: full** (trades and stored data; add the `full-e2e` label; independent review after).

## What changed
- A trade (and a gift, and an admin's reversal: they share `moveCopiesStatements`) now deletes the giver's shop `equipped` row
  (slot "board") that names a moved crate-board copy, in the same batch as the move, by the givers' keys (a search, never a scan).
- A locker delete (`deleteItems`) does the same for the deleted copy, in its own batch.
- Rows left on main's data go once at the schema run (`STALE_BOARD_ROWS` in `AFTER_COLUMNS`): any board row naming neither a
  keeper's board (`board-…`), an admin copy, nor a copy the account holds. Idempotent; a row whose copy already came home stays.
- Every other path that moves or removes a copy was checked: gifts and reversals use the trade's statements, account delete already
  clears `equipped`, and there's no crafting, scrap, admin removal or market path that touches `items`.
- The app needs no change: `boardOn` already reads the locker, and a finished trade reloads shop and locker together.

## What players see
- A Santa's Board you traded away and got back now arrives **off** (before, it turned itself on again).
- "Download my data" no longer lists a board you traded away or deleted.
- No new text and no screen or layout change, so no stills or key-sizes sheet.

## Changed checks (old → new)
- `packages/server/test/board-buy.test.ts`, "a crate board": a comment only (it said a trade leaves the row); no check changed.
- None removed. New: `trades.test.ts`, "a crate board on your boards (Dec 21)" (traded away, back, reversed, deleted; the download;
  a trade takes only the moved copy's row, its plan a search; the schema-run cleanup and its rerun), and `e2e/trades.spec.ts`, "a crate
  board on your boards traded away and back" (phone; the Boards tab shows it off and the page never took its colors).

## Tests
- Typecheck passes. Unit: trades, board-buy, ledger, schema-fast, 78 pass. The 3 new unit tests fail on main's server code.
- e2e: the new test passes locally on phone and fails on main's server code at the trade back (Ann's board came back on).
- Decision note: `docs/decisions/2026-12-21-board-trade-equipped.md`; area page: `docs/areas/shop.md` (crate boards, trades tests).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
