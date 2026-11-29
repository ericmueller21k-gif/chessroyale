# Town phase 4, job C: the review's fixes (PR #1073, branch `claude/town-phase4c`). Opus, high. One round, about 1.5 hours.

high: the town's loading; a bug is a soft district under your feet or a slow frame.

Read CLAUDE.md, `notes/briefs/rules-common.md` (load first, then show), and the review: `REVIEW.md` on `claude/town-phase4c-review`
(`git show origin/claude/town-phase4c-review:REVIEW.md`). Work on `claude/town-phase4c` (pull first; main is merged in). Fix at the cause,
each with a focused test (unit where it can be; one check in an existing spec otherwise):
1. A lost context during a district's fetch: `bring` stops while the painter is lost (no "no room" loop then); `lost()` clears `put`; the
   restore card waits for the reach in full again (`first(camX, camY)` with `held()`). The reviewer's scratch case as a unit test.
2. One guaranteed strip per slice, not per `kept` call (the picture service's `kept` and Town.tsx's second call); then measure frame plus
   slice on the `townreach=4` walk (slowed phone) and put the number in the PR body.
3. The loader aims at where the camera is going (`glide ?? cam`), and a resize that raises the reach brings what's now in it.
Nits 1 to 5: the "strip or two" comments; a park tap mask re-cut once its full page arrives; the e2e's upload count as a running total in
the painter (not a sampled last frame); `STRIP` into `settings.ts` (`TOWN_PICTURES`); the hook's `far` not counting a district with
neither copy (name it what it is). Nit 6: the area page's room numbers as measured. Typecheck, the town unit tests, the touched specs on
both projects. Update the PR body in `.pr-body.md` (at most 40 lines). Commit AND push `.done2` (`git add -f`), check `git ls-remote`,
stop. No PRs, no comments. Commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names).
