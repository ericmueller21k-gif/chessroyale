# Review: Rank Protection (#1143). Read-only. Opus, xhigh. About 90 minutes

Full lane (ratings, stored data). Branch `claude/rank-protection`; its own changes are `ae8f0694..origin/claude/rank-protection` (the rest
is #1139, the AntiCheat, reviewed separately). PR body `gh api repos/ericmueller21k-gif/chessroyale/pulls/1143 --jq .body`; brief
`notes/briefs/points-back.md` on `claude/director-notes`; the decision note and `reports/rank-protection.md`. Check, each with a failing
case if wrong: points come back exactly once per match and only for points really lost to the banned player (retries, two bans, an
unban, a deleted account, a match already undone by the pool's release, a concurrent schedule run); nobody gains points they never
lost, and a cheater's alt can't farm them (losing on purpose to a soon-banned friend); the notice never reveals who or which match; the
new-account rules (half the loss to an account under 10 rated games, new meets new first within +300, the 20 s fallback) can't be gamed
by making fresh accounts to dodge losses or farm wins, and don't starve anyone's queue; 50 v 50's "players who finished behind the
banned one get their whole match loss back" (the helper flags it as generous: say whether it's right and what you'd change); stored
data, indexes and migrations (the `results_lobby_rp` index change on an old database), the download and deleting; eric.md; the
Handbook's Chess first word limit raised 280 → 350 (is that a rule of Eric's? check `docs/rules/eric.md` and `docs/rules/writing.md`).
Revert-probe the two most important guards. ≤ one page `review.md` on orphan branch `review/rank-protection`, findings ranked with a
failing case and a fix each. Commits end with only `Claude-Session: <your session URL>`. American English.
