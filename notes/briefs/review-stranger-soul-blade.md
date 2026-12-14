# Brief: a quick review of the Stranger's Soul Blade (boss lane, one pass)

Model Opus, effort `high`. Read-only, about 30 minutes: no fuzz marathons, no fix rounds. Branch under review `claude/stranger-soul-blade`
(PR #1408; its body `notes/pr-body-stranger-soul-blade.md`, the brief `notes/briefs/stranger-soul-blade.md`, the decision
`docs/decisions/2026-12-14-stranger-soul-blade.md`, stills on branch `stills/stranger-soul-blade`).

## Look hardest at
1. **Rules and the server:** once a battle; the pair (his bishop first, else a knight, for your rook) only from the server's own list;
   never a king left attacked, a dead draw, a handed promotion, him without a move; waits while his king is in check; the ult-quiet
   rule (#1396) and floor-wide waits; the judge and fair play on that turn (a power turn); the God King's Last Stand; solo and online
   the same. Call (1): with no engine answer the server lands its own first pair: is that pair always legal and sane?
2. **Call (2)** `hisLoss` now reads only the crowd's move: does that change any other power or boss (grep its users)?
3. **Call (3)** `MomentUi.lineLater`: shared UI, so check it can't break other bosses' moments (timing, a line cut, two lines at once).
4. **On screen:** the torn halves (call 4) in light and dark and other piece sets; nothing over the boss bar's name; the dock line whole
   at 360x640; nothing shifts; the small window's speech bubble over the board (900x700 sheet).
5. **Lines:** docs/rules/eric.md "Boss lines" (#1399): its announce 4+, other sets 3+, in boss-lines-count.test.ts.
6. **The e2e:** POWER_TEST_SWITCHES changed (so every spec runs): any spec that lists the switches needs it.

## Output
Findings ranked (blocker / should / nit), each with file:line and a concrete fix, written to `notes/review-stranger-soul-blade.md` on
claude/director-notes (pull --no-rebase, push), then report with send_message to the director. Don't push to the branch under review.
Standing rules: American English; no secrets; never list processes or read auth/config files.
