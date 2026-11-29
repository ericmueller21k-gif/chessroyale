# Review: town phase 4, job B (PR #1069, `claude/town-phase4b`). Opus, high, read-only. About 40 minutes.

Read `notes/briefs/rules-common.md`, the PR body (#1069), `docs/ideas/town-districts.md` and the decision notes on the branch. Review
`git diff origin/main...origin/claude/town-phase4b`. Look hardest at: every picture filed under the district(s) that draw it (nothing
missing from a page a district shows; `common` right); one full page a district (an admin's and a player's town; `townWants`); the far
copies' pixels (premultiplied 2x2 mean, padding, no bleed from a neighbor); manifest v4 (an old tab or a half-deployed site with v3 files
cached: the Retry card or a clean load, never a broken town); the service worker's file list; the changed checks still guard what they
did. Write `REVIEW.md` (blockers, should-fix, nits with file:line and a failing case; Checked; Not reached) on
`claude/town-phase4b-review`; commit AND push with `.done` (`git add -f`), check `git ls-remote`, stop. No code fixes, no PRs, no
comments. Commits end ONLY with `Claude-Session:` and your link.
