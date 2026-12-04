# Delta review: the fixes on the audit PRs #1243, #1244, #1246 (Dec 4)

You are a fresh, read-only reviewer (Opus, xhigh: sign-in, money and the engine server are full lane). Review ONLY the fix
commits below against the findings they answer. Don't re-review the whole PRs; don't edit any branch.

Read first: CLAUDE.md, `.claude/LESSONS.md`, and on branch `claude/director-notes` the original reviews:
`notes/review-audit-accounts.md`, `notes/review-audit-engine-small.md`, `notes/review-audit-party-pay.md`.

| PR | branch | reviewed head | fix commits to review |
|---|---|---|---|
| #1244 accounts | `claude/audit-accounts` | 374f6bab | 35bc19bb (R1-R6) |
| #1246 engine-small | `claude/audit-engine-small` | 9a618118 | 23d5a69f (E1, E2) |
| #1243 party pay | `claude/audit-party-pay` | 6ad71b8a | 192c3234, 32c869d3 (the new pay kind "tower") |

`git diff <reviewed head>..<fix head>` for each. For every finding: is it fixed at its cause, does the new test fail
without the fix (check by reverting the fix locally in a scratch worktree and running just that test), and did the
fix break anything else (other callers, other modes, docs/areas pages)? Look hard at:
- #1244 R2: `googleVouches` (gmail/googlemail or the token's `hd` domain) — case, subdomains, `hd` vs the address's
  domain, a missing `hd`; R1: `evasionAccount` with `link: false` can never touch an existing account; R4's race.
- #1246 E1: the fake now matches the real container's skip rule exactly (same boundary, same "out of time" report).
- #1243: every place that switches on `SoloPay` handles "tower" (grep the server, app and core); the line is plain
  per docs/rules/writing.md.

Testing budget: typecheck plus the touched packages' unit tests. No e2e, no sims.

Write your verdict to `notes/review-audit-fixes-delta.md` on `claude/director-notes` (`git pull --rebase` before
pushing): per PR, "merge" or "fix first", with each new finding numbered (D1, D2, …), its file:line, a concrete
failing scenario and severity. Commit messages end with only the `Claude-Session:` line. Then report the verdicts
in your final message.
