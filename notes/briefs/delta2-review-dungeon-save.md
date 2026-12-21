# Brief: final delta review of #1522 round 2 (dungeon save, Dec 21)

Full lane. Opus, effort xhigh, READ-ONLY: no commits or pushes to the PR branch. Branch `claude/dungeon-save` (PR #1522). Review only
what changed since 35b05903 (`git diff 35b05903..origin/claude/dungeon-save`, head 6f0ea458): the fixes for notes/delta-review-dungeon-save.md (read it; and review-dungeon-save.md for context) as
described in notes/pr-body-dungeon-save.md's "Review fixes, round 2" and docs/decisions/2026-12-21-dungeon-save-review-fixes-2.md.

Check:
1. Should 1 closed: the wall follow writes only when `yours()` at write time; any other path that writes the device's run without the
   record's check (setRun, took, Start over, a fight's result, the leave send)? Re-run the old probe idea against the new code.
2. Should 2 closed: the held settle on a fight return (bounded 4 s, under the cover): can a fight's result be lost or applied twice
   (take then settle; answer after the wait; reload during the hold)? The new line: true, in the existing slot, nothing shifts.
3. Nits 1-4: one send in flight (a lost leave? an answer that never comes, so later sends never go?); the random stamp step; the
   no-record rule now (does `keepMazeRun` in e2e/helpers.ts hide a real path?); greyed Start over and restart in place.
4. Anything new that could lose a run, land it in the wrong account, or stall the maze. Keep it short: Blockers and Shoulds matter.

Write findings to notes/delta2-review-dungeon-save.md on claude/director-notes (separate worktree; commit and push only that file;
`git pull --no-rebase` first), ranked Blocker / Should / Nit, with file:line, scenario and fix. Report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: count per rank and the top items. About 30 minutes. Never print env vars, list
processes or read auth files. American English.
