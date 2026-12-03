# Brief: #1192's review findings (money audit fixes, round 2)

Model Opus, effort xhigh (coins: full lane). Work on `claude/money-audit-fixes` itself (pull first). Push at each real step; don't open
PRs or wait on CI. Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md, docs/areas/payments.md and shop.md. The review:
`git show origin/review/money-audit-fixes:review.md`, probes in `probes/` on that branch (7, failing at the head): each fix makes its probe
pass (as a real test).

1. **Must: the solo check doesn't close the audit's issue 1** (solo results farmed with no chess). A Classic result of one position and one
   move repeated pays a full win; a boss board made of bases (any FEN) wins at the cap; the PR's own `solo-log.ts` used as a script pays
   216 coins, 1,900 XP, 3 crates and 2 keys a day. Fix: each turn tied to a board position that follows from the last by a legal move
   (replayed on the server, cheaply), bases never count toward the cap, and no Classic win on the device's word alone (pick the simplest
   rule that holds: e.g. a Classic solo pays as a loss or a draw unless the replay proves the win). Record the call. If any part can't be
   closed in this PR, say so plainly in payments.md as open, with what closes it.
2. **Shoulds:** boss tokens back to the old wait (5 min, not 10 s: a regression); the check's limits sized to a real game (a record that
   costs ~0.8 s of CPU must be refused; a real game is ~30 ms); a refund pressed after a bank dispute is compared with the dispute's
   created time, so the unsent carve-out doesn't apply and spent coins are taken back; the kit test checks a real pick and a cap win; the
   Handbook and terms stop saying keys cost coins (say what's true, docs/rules/writing.md).
Tests: typecheck, server/core/chess unit tests, the probes as tests, the touched e2e. Decision notes about five lines each. Append a short
"Review fixes" section to `notes/pr-body-money-audit.md` on `claude/director-notes` (each finding, its fix, its test). Report in 5 lines.
