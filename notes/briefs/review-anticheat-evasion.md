# Review: #1169, a pooled player's new account is linked; nobody sits pooled forever. Opus, xhigh, read-only. About 45 min

Full lane (fair play, stored identities). Branch `claude/anticheat-evasion`. Read CLAUDE.md, `docs/areas/fairplay.md`, the PR body
(`gh api repos/ericmueller21k-gif/chessroyale/pulls/1169 --jq .body`), the decision notes it adds, and Fable's items 1.4 and 2
(`git fetch origin review/fable-anticheat-whole:refs/remotes/origin/review/fable-anticheat-whole && git show origin/review/fable-anticheat-whole:review.md`).
Look hardest at: honest players wrongly linked (families, shared devices, schools, a guest who signs in), any tell on screen or in timing
for a linked or pooled account, identities kept past release or past an erase (privacy; our policies say what we keep), the SQL (indexes,
cost per PLAY), the 14-day list, and tests that would pass with the change reverted. Probe with unit tests where you doubt; no sims.
Write `review.md` on an orphan branch `review/anticheat-evasion`: verdict, Must / Should / Nits, each with file:line and a failing case.
Don't push to the PR's branch. Three-line report. Commits end only with `Claude-Session: <your session URL>`. American English.
