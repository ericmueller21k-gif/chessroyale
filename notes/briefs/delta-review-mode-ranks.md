# Delta review: mode ranks PR 1's fix round (PR #993, `claude/mode-ranks`). Opus, xhigh, read-only. About 45 minutes.

xhigh: ratings and rank points; a bug mis-ranks every player for a season.

Read `notes/briefs/rules-common.md`, the first review (`git show origin/claude/mode-ranks-review:REVIEW.md`), the fix round's PR body
(`.pr-body.md` on the branch) and its note `docs/decisions/2026-11-29-mode-ranks-fixes.md`. Review the fix commits only
(`git diff ceeff8f2 origin/claude/mode-ranks`; ceeff8f2 is the main merge). Check each of the first review's items is fixed at the
cause, and look hardest at what the fixes brought in: `squadShare` (min(1, RD² ÷ the squad's mean RD²)): does a settled player with
new real friends barely move, win or lose, for many matches, and is that fair; can the share be gamed by a squad's make-up; does it
keep gains and losses symmetric; `squadFillBotSkill` with a party of one; the loss catch-up's `lossCatchUp` (no new way to lose a lot
or to never catch up); last place never gains RP (ties for last, a bot in last, a leaver); `perMoveAt` windows (empty lists, a cut at
move 0 or 1, ties); `lastAt` never moving back. Probe with the PR's own functions (node/tsx scratch scripts; run vitest on core).
Write `REVIEW-2.md` (blockers, should-fix, nits with file:line and a failing case; Checked; Not reached) on
`claude/mode-ranks-review` (pull it first); commit AND push with `.done2` (`git add -f`), check `git ls-remote`, stop. No code fixes,
no PRs, no comments. Commits end ONLY with `Claude-Session:` and your link.
