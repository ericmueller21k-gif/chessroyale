# Rank Protection (#1143): the review's fixes. Opus, xhigh (ratings, stored data). About 2 hours

Read the review: `git fetch origin review/rank-protection && git show FETCH_HEAD:review.md`. Branch `claude/rank-protection` (the PR's;
push there; main is merged in at 94d5f270). Fix 1-9, each with a test that fails without it. The director's calls:
1. **Every point back, any age:** keep a slim row for every ranked 1 v 1 game (ids, both players, ended_at, both points) past 30 days;
   clear `moves`/`times` at 30 days instead of deleting the row. Check the privacy policy's retention line still tells the truth and
   update it in plain words if not.
2. **50 v 50:** exclude the cheater's party now; pay each player outside the party the pair's share (store the opponents count on the
   result; `ceil(-rp / opponents)` where their pair with the cheater went against them), keyed by cheater with its own paid-once key
   (the review's P3 case must pay). Ranks for 50 v 50 aren't live, but build it right now.
3. **The Wood floor:** `points = Math.max(points, -ladder)` in core's `rankedGame` and `modeMatch`, so the stored and shown points are the
   real change; a test.
4. **Pooled and resident tickets** send no `games`, so the pool's own rules pair them (the review's P4 case: the pooled account meets the
   resident).
5. **Newcomers:** the half loss applies only when the loser is established. A placement game lost to a later-banned player is given back
   too: choose the simplest correct way (re-place without that game's step if the code makes that simple, else a flat amount from the
   settings), record the call in the decision note. Fix the sim's mix (a new account's first 10 games as one session; the stated share
   of new accounts really ~8%) and add newcomers' games against smurfs and cheaters to `reports/rank-protection.md`; rerun on GitHub
   Actions through batch.yml (on main), never your box.
6. The concurrent-run test (the review's P5) in `rank-protection.test.ts`.
7. The 15-minute run re-lists bans decided in the last 24 h (`INSERT OR IGNORE`).
8. Batch about 25 rows' statements per D1 batch with one read-back; run it after the schedule's other jobs; stay well under D1's
   per-invocation limit.
9. `closePool` restores from the row inside the batch, before the DELETE.
(10 is inherent; no change.) The Handbook keeps Eric's full Rank Protection line (his words, Dec 2); rename the word-count test so its
name matches its 350 cap.
Typecheck; the units you touch; `fairplay.spec.ts` "Rank Protection" locally, both projects. Add the changed checks (old → new) to
`notes/pr-body.md` (start from the PR body: `gh api repos/ericmueller21k-gif/chessroyale/pulls/1143 --jq .body`). Don't open PRs or wait
on CI. Commits end with only `Claude-Session: <your session URL>`. American English. Report in 5 lines.
