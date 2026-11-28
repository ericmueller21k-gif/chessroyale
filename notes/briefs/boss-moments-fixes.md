# Boss moments: the review's fixes (PR #1057, branch `claude/boss-moments`). characters, Opus high. Boss lane: one round, about 1.5 hours.

Read CLAUDE.md, `.claude/agents/characters.md`, `.claude/LESSONS.md`, and the review: `REVIEW.md` on `claude/boss-moments-review`
(`git show origin/claude/boss-moments-review:REVIEW.md`). Work on `claude/boss-moments` (pull it first). Fix, at the cause:
1. Armored Birdie strikes as armored (a `poweredAnim` twin; build `p_depart` if needed from his armored frames).
2. Chandy's strike uses his current rifle stage (a per-stage attack and stand, as his `stagedKit` does), not always the first.
3. Birdie's strike sound ends with the strike (a shorter run, `trainMedium`, or none), and his depart frames aren't squeezed to 34 ms
   (fit the run to the time it has, keep its `go` toot).
4. Add the three strikes to `ASSAULTS` in `king-attack.test.ts` with their own prop keys and rule, and move what covers the king:
   Birdie's head off the king's middle (his train does the hitting), the Stranger's coat/gloves/hair inside the limit.
5. Big Boy's `defeat` frame 4 arm pulled in 4 px so his result-row reach stays 29 (the row unchanged).
Nits: each strike starts empty (no pop-in), as `ASSAULTS` checks; the stale comment at `kits.ts:75`. Lines: leave them out (Eric's
call later); say so in the PR body. Then typecheck, the touched unit tests, `npm run frames:boss` stills of the three strikes (one
sheet each) to `stills/boss-moments`. Update `.pr-body.md`-style notes in a short `.fixes.md` (what changed per finding, checks old → new);
commit AND push it with `.done2` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments. Never write the Hidden Boss's name.
Commits end ONLY with `Claude-Session:` and your link.
