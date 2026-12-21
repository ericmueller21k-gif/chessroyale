# Brief: delta re-review of #1522's review fixes (dungeon save, Dec 21)

Full lane. Opus, effort xhigh, READ-ONLY: no commits or pushes to the PR branch. Branch `claude/dungeon-save` (PR #1522). Review only
what changed since bca59332 (`git diff bca59332..origin/claude/dungeon-save`): the fixes for notes/review-dungeon-save.md (read it) as
described in notes/pr-body-dungeon-save.md's "Review fixes" and docs/decisions/2026-12-21-dungeon-save-review-fixes.md.

Check:
1. S1 is truly closed: the `base` rule on the server (saves only over a copy the run grew from, or over nothing); can a device still
   overwrite a deeper run (late GET, failed GET, offline-then-online, two devices, a reload mid-wait)? Can a valid player get stuck
   unable to save forever (a base that never matches)? The 4 s wait: tokens greyed in place, nothing shifts.
2. S2 is truly closed: the per-maze record {user, t, base, sent}; another account's or a guest's run never shown or sent; the
   "runs kept before the records count as yours" call: does it reopen S2 for a real shared device? Delete account's sweep of every
   `hunchess.` key: does it wipe anything it shouldn't (settings that should survive, another account's data)?
3. The nits' fixes (rate limit `dungeonSaves`, guest check in the route, no resend, in-memory record) for new bugs.
4. Tests: S1/S2 tests really fail at bca59332 (spot-check one).

Write findings to notes/delta-review-dungeon-save.md on claude/director-notes (separate worktree; commit and push only that file;
`git pull --no-rebase` first), ranked Blocker / Should / Nit, with file:line, scenario and fix. Report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: count per rank and the top items. About 30 minutes. Never print env vars, list
processes or read auth files. American English.
