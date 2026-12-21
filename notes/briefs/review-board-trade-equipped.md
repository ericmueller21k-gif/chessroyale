# Brief: independent review of #1597, a traded or deleted crate board leaves its `equipped` row (Dec 21)

Full lane (trades and stored data). Opus, effort xhigh, READ-ONLY: no commits or pushes to the PR branch. Branch
`claude/board-trade-equipped` (PR #1597, head 163f39bd); brief: notes/briefs/boards-trade-equipped.md on claude/director-notes; PR
body: notes/pr-body-board-trade-equipped.md there. Read CLAUDE.md and docs/areas/shop.md (and the trades/accounts pages it names).

Look hardest at:
1. **The new statements** in `packages/server/src/ledger.ts` (`moveCopiesStatements`, `deleteItems`): scoped to the giver only, to
   slot='board', to the moved copy ids; in the same batch as the move (atomic); can't drop another player's row or a free board's
   row; correct when one batch moves several copies or the same copy twice (trade, then reversal).
2. **Every other path** that moves or removes a copy (gifts, reversals/refunds, crafting or scrap, admin removals, account delete,
   any market): the author says none is left; check it.
3. **The one-time cleanup** (`STALE_BOARD_ROWS` in AFTER_COLUMNS): idempotent, bounded, no table scan that grows each start, never
   drops a valid row (a board the player still owns, a free board, a non-board slot).
4. **The client**: after a trade the locker shows the board off with no flash; boardWanted/boardSaving (#1593) can't put the traded
   board back on (a save in flight during a trade).
5. Tests: do the new ones fail on main and pass here; is anything not covered that could lose data. Then nits briefly.

Run the touched unit tests if useful. Write findings to notes/review-board-trade-equipped.md on claude/director-notes (a separate
worktree; commit and push only that file; `git pull --no-rebase` first), ranked Blocker / Should / Nit, each with file:line, the
failing scenario and a suggested fix. Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: the count per rank
and the top items. About 30 minutes. Never print env vars, list processes or read auth files. American English.
