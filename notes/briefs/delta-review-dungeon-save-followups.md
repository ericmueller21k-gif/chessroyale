# Brief: short review of #1602, the dungeon save's follow-ups (Dec 21)

Fresh reviewer. Opus, effort xhigh, READ-ONLY (no pushes to the PR branch). PR #1602, branch `claude/dungeon-save-followups`, head
abf34150; review its diff against main only. Read `notes/briefs/rules-common.md`, `notes/briefs/dungeon-save-followups.md`,
`notes/delta3-review-dungeon-save-nits.md` (its Should 1, nits 1-2 and the two-tab row are what this PR closes) on claude/director-notes.

Check, most important first:
1. **`took` replaces #1599's `grew`/`left` guard** (server-save.ts). Does it still stop everything they stopped (an old visit's leave over
   another device's run; the visit you're in going silent)? Try: a record written before this PR (no `took`), another account on the same
   device, no storage, a run taken and then Start over, a fight's return, a copy taken in one tab while another tab is mid-play.
2. **`changed()` can refuse to write** when the tab's run is older: can one tab alone ever hit that and lose its play on reload?
3. **The three small fixes beyond the brief:** a refusal by this device's own later save; Start over (`clearRun` is gone: does a failed
   write now leave the old run where it was cleared before?); the wall of ice (`followed`).
4. **The two numbers:** 60 kept, 64 taken. D1's 100 bound values, the 16 KB body, and an app and a server on different versions during a
   deploy (a new app sending more than 8 to the old server, and the reverse).
5. `pagehide` with `persisted`, and the cleanup's plain `leave()`.
6. The random-order test: does it use the real sender on every tab, and does it fail on main for the right reasons? Write your own short
   random-order check rather than trusting its counts; keep it to about 5,000 orders a row.

Write findings to notes/delta-review-dungeon-save-followups.md on claude/director-notes (separate worktree; commit and push only that
file; `git pull --no-rebase` first), at most 70 lines, ranked Blocker / Should / Nit with file:line, scenario and fix, and say which are
already on main. Report the counts and top items to the director (session_01JuCWRvS8s1R844zXALBNfq) with send_message. About 30 minutes.
Never print env vars, list processes or read auth files. American English.
