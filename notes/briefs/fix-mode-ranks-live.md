# Brief: #1252's review fixes (claude/mode-ranks-live), Dec 5

Opus, effort high (ranked; a small, clear fix with tests). Push onto claude/mode-ranks-live (merge origin/main in first if it moved; no
rebase, no force-push). The review: notes/review-mode-ranks-live.md on claude/director-notes. Do:
- **F1** (must): any `ticket` parameter skips the leave lock, and the matchmaker turns an unissued ticket into a fresh search: drop the
  `!ticket` condition per the review (one condition per route) and fix the PR's own test that asserts the bypass; add a test that
  `?ticket=x` from a locked player is refused.
- **F2**: a leave in a 50 v 50 that didn't count is still marked and only counted matches clear the window: mark only counted matches
  (or clear by the same window the lock reads), per the review; a test with a party of friends in bot lobbies.
- **N1** drop `crowdLastPlace` if unused (or keep the tests on `crowdIsLast`); **N2** the comment's "placed strictly ahead"; **N6** the
  two gate lines in mode-leaves.test.ts. N3 if a one-liner.
Not here (the director's calls, queued as their own full-lane job before launch): F3 (drop the mode ranks' fair-play hold to match 1 v 1)
and F4 (Squads in Rank Protection), F4 first.
Run the typecheck and the touched packages' unit tests. Append to the PR body file notes/pr-body-mode-ranks-live.md a "Review fixes"
section (what changed, checks changed old → new). Report.
