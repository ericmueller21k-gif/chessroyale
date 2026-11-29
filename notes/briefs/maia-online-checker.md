# The online raid on the Maia brain: the checking device never loads Maia (branch `claude/maia-online-checker`). Opus, xhigh. About 2 hours.

xhigh: the boss's brain online, who checks whose move (fair play depends on the check); a slip lets a wrong move through or stalls a raid.

`e2e/maia.spec.ts:97` ("an online raid on the Maia brain: the host's device plays Maia's move, the second device checks it (it loads
Maia too), everyone gets the same one") never ran on CI: it carries both `@phone-only` and a skip off the desktop (decision
`docs/decisions/2026-11-29-run-once-specs.md`). Run with the tag lifted, it fails at `maia.spec.ts:134`: the checking device never
loads Maia, on main too (job B's review, `git show origin/claude/boss-phase1b-review:REVIEW.md`, section 5). Read CLAUDE.md,
`notes/briefs/rules-common.md`, `docs/areas/engine.md` (the Maia box), `docs/areas/bosses.md` (the brain), and `packages/maia-worker`'s
README. Find why at the cause (the server's choice of checkers for a Maia move, the app's load of Maia on a checker, or the test's
setup), fix it, then drop the spec's `@phone-only` tag (keep its desktop skip) so it runs once on the computer. If the cause is in the
test, say why the game is fine. Proven by: the spec passing locally three times running; typecheck; the unit tests of what you touch.
A decision note of about five lines; the area page if it changes how it works. Push work in progress; PR body in `.pr-body.md` (at
most 40 lines: what changed, player-visible, changed checks old → new, lane). Commit AND push `.done` (`git add -f`), check
`git ls-remote`, stop. No PRs, no comments. Never name the Hidden Boss. Commits end ONLY with `Claude-Session:` and your link.
