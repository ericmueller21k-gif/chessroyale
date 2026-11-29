# Review: the Stranger's burns spare his pieces (`claude/stranger-no-self-burn`). Opus, high, read-only. About 30 minutes (boss lane).

high: a boss's rules and the judge's burn scoring; a bug scores moves wrong or splits solo from online.

Read `notes/briefs/rules-common.md`, the PR (its body: GitHub, the PR for `claude/stranger-no-self-burn`), its decision note and his two
earlier ones (`docs/decisions/2026-11-27-stranger-rules.md`, `-stranger-storm.md`). Review `git diff origin/main...origin/claude/stranger-no-self-burn`.
Hardest: every burn path (Frostfire's tile, the storm's fire marks, `burnAll`, the strike's pick, `burnLegalNow`) spares his pieces the
same way, solo and online; the judge's `burnLoss`/`burnExpected`/`burnRanked`/`burnJudged`/`burnEscapes` and `stormFair` agree with the
new rule (no move rewarded or punished for his piece on a burning square; your capture of his piece there still counts); the bots'
picks and hints; the finisher's block; the art (his spared piece: the fizzle, no burn) and the words (FAQ, card, dock) match.
Write `REVIEW.md` (blockers, should-fix, nits with file:line and a failing case; Checked; Not reached) on a new branch
`claude/stranger-no-self-burn-review` from `origin/main`; commit AND push with `.done` (`git add -f`), check `git ls-remote`, stop. No
code fixes, no PRs, no comments. Never name the Hidden Boss. Commits end ONLY with `Claude-Session:` and your link.
