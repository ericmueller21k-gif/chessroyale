# Review: #1183, one rule for the timed-out move. Opus, high, read-only. About 30 min (boss lane's one quick pass)

Branch `claude/timeout-move`. The PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1183 --jq .body`), the brief
(`git show origin/claude/director-notes:notes/briefs/timeout-move-one-rule.md`), the diff. Eric: a timed-out move must not lose you the
game but must never be a top engine move, the same in every mode; doing nothing must never pay. Check: the picker's safety (the exchange
check and mate-in-one; a needed recapture; positions where only top moves are safe), that no site still plays the best or a top-N move,
seeding (solo and online agree; nothing drawn after it shifts), Dash and the raid paths, Squads with no engine, the 50 v 50 miss score,
the Handbook lines (docs/rules/writing.md), and tests that would pass with the change reverted. Probe with unit tests where you doubt.
`review.md` on orphan branch `review/timeout-move`: verdict, Must / Should / Nits with file:line and a failing case. Three-line report.
Commits end only with `Claude-Session: <your session URL>`.
