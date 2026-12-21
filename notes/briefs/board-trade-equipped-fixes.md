# Brief: fix round for #1597 (board trade leaves its equipped row), Dec 21

Fresh helper. Opus, effort xhigh (trades and stored data). Full lane. Work ON the PR branch `claude/board-trade-equipped` (PR #1597,
head 163f39bd; pull it first). Review: notes/review-board-trade-equipped.md on claude/director-notes. `notes/briefs/rules-common.md` holds.

Do:
1. **S1 (the race):** `equipItem` (packages/server/src/accounts.ts ~2225) checks ownership in one read and inserts in another, so an
   equip in flight during a trade leaves a row naming the other player's copy. Make the insert one guarded statement for real copies:
   `INSERT ... SELECT ?, 'board', ? WHERE EXISTS (SELECT 1 FROM items WHERE id = ? AND user_id = ?) ON CONFLICT ...` (admin copies keep
   the plain insert); if no row was written, answer as the not-owned case does today. One unit test that runs the trade between the
   read and the write.
2. **The same race in `equipLocker`** (packages/server/src/locker.ts ~407, worn slots, since Dec 16): fix it the same way here (one
   guarded statement per slot, in the same batch), with one unit test. This is the cause, so close it everywhere it lives: grep for any
   other read-then-write equip of an owned copy and do the same.
3. **N2:** one more test, a two-sided swap with both boards worn: both rows gone, neither turns on when traded back.
4. **N1:** keep STALE_BOARD_ROWS for now; fix the decision note's wording ("runs at every schema change; a later PR drops it once
   nothing can leave such a row"). Add a line for that follow-up to the PR body.

Prove: typecheck, the touched server unit tests, `node scripts/impact.mjs --since 163f39bd`. Push to the PR branch (no force-push);
update notes/pr-body-board-trade-equipped.md (what changed in this round; checks old → new). Wait for CI green (full-e2e is on), then
report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message in a few lines. About 45 minutes.
