# Real games (#1155): the delta review's should 2 and 3. Opus, high (fair play tests and a sim rerun). About 45 minutes

Branch `claude/anticheat-real-games` (head 5edb6e6c; merge origin/main first). The delta review: `git fetch origin
review/anticheat-real-games-delta:refs/remotes/origin/review/anticheat-real-games-delta && git show origin/review/anticheat-real-games-delta:review.md`.
1. **Should 3 (a):** add the review's failing case to the anchored test (minGames 3: two games not anchored and one anchored, every move
   a 2nd/3rd choice: a watch, never a review); show it fails with `solidIn` in `secondReview`. **(b):** one `toContain` on the case page for
   the 2nd/3rd, hard-finds and timing readings in `duelNumbers`.
2. **Should 2:** re-run the duel sim once at the head **on GitHub Actions (batch.yml, `fairplay-duel`, the same args as run 46890827850)**,
   never your box; commit only the report (`reports/fairplay-duel.md`), no shard or data files; update the report's sim table and the PR
   body's "The sim disagrees" with the new numbers (improving, returning, the 2nd/3rd-choice catch).
3. The nit on `strongestReason` naming a reason that didn't put the player there: fix if small (name the actual path), else write it down.
Typecheck + anticheat and the server's fair-play tests. Push; add a "Delta review" section to `notes/pr-body.md` (checks changed old → new;
the new sim numbers); four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`.
