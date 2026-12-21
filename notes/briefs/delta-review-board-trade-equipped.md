# Brief: delta review of #1597's fix round (Dec 21)

Fresh reviewer. Opus, effort xhigh, READ-ONLY (no pushes to the PR branch). PR #1597, branch `claude/board-trade-equipped`; review the
diff 163f39bd..6a306f97 only (the fix round), against the first review's findings in notes/review-board-trade-equipped.md and the
fix brief notes/briefs/board-trade-equipped-fixes.md (both on claude/director-notes).

Check: S1 closed for real (`wearCopy` in packages/server/src/locker.ts: the guarded INSERT … SELECT … WHERE EXISTS … RETURNING is one
statement, scoped to the right user and copy; its no-row path answers exactly as the old not-owned path did; admin copies still work);
equipLocker's worn slots the same; no other read-then-write equip left; the new race tests really run the trade between the read and
the write and fail on 163f39bd; nothing in the batch can partly apply. Then nits briefly.

Write findings to notes/delta-review-board-trade-equipped.md on claude/director-notes (separate worktree; commit and push only that
file; `git pull --no-rebase` first), ranked Blocker / Should / Nit with file:line, scenario and fix. Report the counts and top items to
the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message. About 20 minutes. Never print env vars, list processes or read auth
files. American English.
