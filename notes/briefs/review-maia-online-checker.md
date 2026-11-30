# Review: the online Maia raid's checker (#1087, `claude/maia-online-checker`). Opus, xhigh, read-only, full lane. About 45 minutes.

xhigh: who checks the boss's moves online (fair play, and whether a match pays as solo).

Read `notes/briefs/rules-common.md`, the PR body (#1087), its decision note, `docs/areas/engine.md` (the Maia box, "Two devices play each
online boss move") and the Nov 10 decisions on boss checking (E1: a phone loads Maia to check only with its files saved). Review
`git diff origin/main...origin/claude/maia-online-checker`. Hardest: `speed()`'s top-up of `BOSS_CHECK.loaders` once his battle began:
never more loaders than the setting, never a phone without Maia saved, never in results or the Hidden Boss's phase 2, no double load or
a loader told twice, a device that leaves and comes back, a lobby of phones only (still unchecked by design: say what a match like that
pays and records); that no other boss's or brain's checking changes; the spec's new waits can't pass without the guest's Maia really
answering. Write `REVIEW.md` (blockers, should-fix, nits with file:line and a failing case; Checked; Not reached) on a new branch
`claude/maia-online-checker-review` from `origin/main`; commit AND push with `.done` (`git add -f`), check `git ls-remote`, stop. No
code fixes, no PRs, no comments. Never name the Hidden Boss. Commits end ONLY with `Claude-Session:` and your link.
