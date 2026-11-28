# Quick review: boss moments (PR #1057, branch `claude/boss-moments`). Opus, high, read-only. Boss lane: about 30 minutes, one pass.

Read CLAUDE.md, `.claude/LESSONS.md`, `docs/areas/bosses.md`. Review `git diff origin/main...origin/claude/boss-moments`. Look at:
the new `kingAttack`s for Chandy, Birdie and the Stranger (the God King's save and the loss screen: timing, sounds, where the hit lands,
a lost or skipped frame, reduced motion); that leaving them out of `KING_ATTACKERS` is safe at a mate (what plays then, online and
solo, nothing waits forever); the new rattled/defeat loops (Big Boy, Sawyer, Wrangler, Chandy every stage) under `mood` and the end
screen (no size jump: the result row's sizes unchanged); the Stranger's `showing` fix (other bosses whose one-shot shares a loop's name).
Write `REVIEW.md` (blockers, should-fix, nits with file:line and a failing case; Checked; Not reached) on `claude/boss-moments-review`;
commit AND push with `.done` (`git add -f`), check `git ls-remote`, stop. No code fixes, no PRs, no comments. Never write the Hidden
Boss's name. Commits end ONLY with `Claude-Session:` and your link.
