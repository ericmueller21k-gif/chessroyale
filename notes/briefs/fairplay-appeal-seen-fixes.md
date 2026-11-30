# Fixes: a lifted ban closes its appeal (`claude/fairplay-appeal-seen`). Opus, xhigh, alone. About 1 hour.

xhigh: fair play, bans, a repair of stored rows.

Read `notes/briefs/rules-common.md`, the review (`git show origin/claude/fairplay-appeal-seen-review:REVIEW.md`) and the branch's
`.pr-body.md`/decision note. Work on `claude/fairplay-appeal-seen` (stacked on #1090's branch; if #1090 has merged, merge main in). Fix
(the director's calls: adopt each):
1. S1: the repair (`APPEALS_LIFTED`) never closes an appeal whose case is banned now unless a ban followed the lifting (the review's SQL
   guard on both statements); add the review's case R3 to the repair's test (it fails without the guard).
2. N1: `bossMoves` also clears a guest's moved battles' `strength`, `solid` and `duel`, so they're weighed afresh (the old verdict).
3. N2, at the cause: `decideAppeal`'s overturn goes through `setCase` with its reply as the notice, so the appeal is decided in the same
   batch as the case (no separate update or log line); a test where the batch fails leaves the appeal open and the ban standing.
4. N3 and N4: the words (a new ban "can be appealed" only matters for old rows; only a Clear emails the note; the repair runs at each
   schema change and is idempotent); escape the reply literal in the repair's SQL (or say so on the constant).
Proven by: typecheck; the fair-play, server and schema unit tests; `e2e/fairplay.spec.ts`. Update `.pr-body.md` (at most 40 lines;
"Changed checks" old → new) and the decision note. Push with `.done` (one line); check `git ls-remote`; stop. No PRs, no comments. Commits
end ONLY with `Claude-Session:` and your link.
