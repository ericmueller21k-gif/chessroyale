# Brief: short delta review of #1599, the dungeon save's last nits (Dec 21)

Fresh reviewer. Opus, effort xhigh, READ-ONLY (no pushes to the PR branch). PR #1599, branch `claude/dungeon-save-nits`; review its diff
against main only. Context: notes/delta2-review-dungeon-save.md (nits 1, 2, 4) and notes/briefs/dungeon-save-nits.md on claude/director-notes.

Check: the kept fight result (`dungeon-tokens/kept-result.ts`, sessionStorage) is applied exactly once in every order (dying page
settles it; reload takes it; leave, enter or a new fight drops it; two tabs); it can't grant a result the fight didn't earn (it's the
client's own copy: the ledger must stay the source of truth for prizes and Santa's daily limit) and can't strand a run; the 10 s
checkpoint timeout (`saveSendMs`) never drops a leave or orders saves wrongly (one in flight, newest last); the `elsewhere` line
stands for the visit. Tests fail before and pass after. Then nits briefly.

Write findings to notes/delta-review-dungeon-save-nits.md on claude/director-notes (separate worktree; commit and push only that
file; `git pull --no-rebase` first), ranked Blocker / Should / Nit with file:line, scenario and fix. Report the counts and top items to
the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message. About 20 minutes. Never print env vars, list processes or read auth
files. American English.
