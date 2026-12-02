# Rank Protection (#1143): the delta review's two. Opus, xhigh (stored data). About 45 minutes

Read `git fetch origin review/rank-protection-delta && git show FETCH_HEAD:review.md`. Branch `claude/rank-protection` (push there).
1. **A deleted account's side of its slim 1 v 1 games:** when a game is slimmed, and in `rankedErase` for games already slim, clear that
   side's points, its part of `pre` and anything else account deletion strips from results today; the other side's row stays for its
   give-back. A test that fails without it. Check the privacy policy line from the last round still says the truth.
2. **The flat 50 for a placement loss can be farmed** with a much stronger partner: scale it from `pre` to about `round(4 × 50 × E)`
   (E the loser's expected score), at most 100, in one setting; a test with the review's case (five placements lost to a 2300 by a
   1500 newcomer nets nothing positive).
3. Nits: fix the PR body's statement counts and "no searches gave up more often" (quiet queue: new accounts 0.9% → 1.0%).
Typecheck; `rank-protection.test.ts`, `ranked-store.test.ts`. Update `notes/pr-body.md` (start from
`gh api repos/ericmueller21k-gif/chessroyale/pulls/1143 --jq .body`) with the changed checks. Don't open PRs or wait on CI. Commits end
with only `Claude-Session: <your session URL>`. American English. Report in 3 lines.
