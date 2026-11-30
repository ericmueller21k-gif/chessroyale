# Delta review: fair play's boss guard fixes (#1088). Opus, xhigh, read-only. About 1 hour.

xhigh: fair play and D1; this is the full lane's delta re-review.

Read `notes/briefs/rules-common.md`, the first review (`git show origin/claude/fairplay-boss-guard-review:REVIEW.md`), the fix brief
(`notes/briefs/fairplay-boss-guard-fixes.md`) and the PR body (#1088). Review only `git diff ccdf1a11 origin/claude/fairplay-boss-guard`
minus main's merge. For B1, S1-S7 and N1-N7: fixed, partly, or not, with file:line. Hardest: the privacy policy's new words are true to
what's stored and for how long (and the download/deletion match them); the new `solo_games.boss_level` column add is safe on today's D1
(a default, old rows, the migration test); S2's and S3's rules can't flag an honest player the old rules wouldn't, or miss a cheater the
old ones caught beyond the PR's numbers; "Release?" tightened as claimed (the sim re-run reproduces); S4's left game is written once and
at the right level; S5's watch on every person's decision out of the pool but a ban. Write `DELTA.md` (blockers, should-fix, nits with
file:line and a failing case; Checked) on a new branch `claude/fairplay-boss-guard-delta` from `origin/main`; commit AND push with
`.done` (`git add -f`), check `git ls-remote`, stop. No code fixes, no PRs, no comments. Never name the Hidden Boss in player-facing
text. Commits end ONLY with `Claude-Session:` and your link.
