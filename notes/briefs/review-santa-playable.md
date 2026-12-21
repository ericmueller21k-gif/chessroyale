# Brief: independent review of #1591, Santa as a playable boss (Dec 21)

Full lane (a per-account unlock stored on the server, a backfill over existing accounts). Opus, effort xhigh, READ-ONLY: no commits or
pushes to the PR branch. Branch `claude/santa-playable` (PR #1591); the author's brief: notes/briefs/santa-playable.md on
claude/director-notes; PR body: notes/pr-body-santa-playable.md there. Read CLAUDE.md, docs/areas/santa-match.md, docs/areas/bosses.md.

Look hardest at:
1. **The unlock write** (`settleWin`, `CLAUS.unlocks`, `boss_unlocks`): exactly once, only on a clean refereed win that got (or had) the
   crate or a released hold; never for a held, voided or admin-tested win; idempotent under replay and concurrent settles.
2. **The backfill** (`SANTA_UNLOCK_BACKFILL` in AFTER_COLUMNS): correct op-key range, safe to run on every start, skips deleted
   accounts, no full-table scans that grow with the ledger, no write for accounts that shouldn't get it.
3. **Who can pick him:** `towerUnlocks` / `canPick` in solo, bots, parties and raids: can a player who hasn't beaten him start a match
   against him by any path (a crafted request, a party leader with the unlock and members without, a raid vote, a rejoin)? Guests never.
4. **The dungeon's own fight is unchanged** (santaMatchSettings, the Claus Crate, the maze's meeting).
5. **The admin switch** `/api/admin/santa-unlock`: admin-only, never touches the crate.
6. account-data download and delete cover the new rows; the privacy policy if it lists tables.
7. Anything else that could break a match or lose data. Then copy and nits briefly.

Run the touched unit tests if useful. Write findings to notes/review-santa-playable.md on claude/director-notes (a separate worktree;
commit and push only that file; `git pull --no-rebase` first), ranked Blocker / Should / Nit, each with file:line, the failing scenario
and a suggested fix. Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: the count per rank and the top items.
About 30 to 45 minutes. Never print env vars, list processes or read auth files. American English.
