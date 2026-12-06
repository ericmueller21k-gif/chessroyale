# Audit job A: rules and money, pure functions (Opus xhigh, full lane: odds and wallets)

From the pass-3 audit triage, `notes/audit-pass3-triage.md`, section "A. Rules and money, pure functions" (items 10, 11, 8, 6, 17).
Read that section first: it has each bug, where it is, the failing case and the fix it proposes. Check each one is still real on
current main before fixing it (a fix may have landed since Dec 6 00:20); a stale one is reported, not changed.

## How
- One branch `claude/audit-a-rules-money` from main, one PR, one commit per item. Each fix is the smallest that removes the cause, with
  a unit test that fails before it and passes after (the failing case from the triage).
- 10 `dayStreak`: forgiveness decided oldest-first; check `bestStreak` too. Say in the PR what players with a streak today will see the
  day it ships (does anyone's number drop?), and if anyone's would, the director decides whether to keep their current number.
- 11 `swissStandings`: no head-to-head inside the comparator. Group exact ties; head-to-head only within a group where everyone met;
  otherwise a shared place, and say how a shared 1st place splits coins and the secret chest (the director's call if the code has no
  rule: the triage's "shared place" with the prize going to each player tied, and write it down).
- 8 `spendPlan`: no throw past `PAYMENTS.maxDraws`; one json_each parameter in the spend guard. Money: the ledger, the static guard and
  any test that pins the SQL must still hold.
- 6 `applyRound`: pass the move to `allowedMs`.
- 17 Squads `moveCutoffs`: floor the cut at the board's own freeMs, with a test.
- Decision note `docs/decisions/2026-12-06-audit-a.md` (short); area pages where an area's behavior changed.
Checks: `npm run typecheck`, the unit tests of the packages you touch, and the e2e specs `node e2e/ci-select.mjs files <paths>` picks if
any (run only the ones a fix could change). Write the PR body to `notes/pr-body-audit-a.md` on claude/director-notes (what changed per
item, player-visible changes, checks changed old → new). Push at each real step. Don't open PRs. Commits end only with
`Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR`. End with a 5-line report.
