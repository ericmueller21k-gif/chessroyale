# Rank Protection (#1143): the pooled new account's queue tell. Opus, xhigh (matchmaking, fair play; full lane). About 40 minutes

Branch `claude/rank-protection` (head e30108fc). The AntiCheat delta 2 review's "Rank Protection" section: `git fetch origin
review/anticheat-unify-delta2:refs/remotes/origin/review/anticheat-unify-delta2 && git show origin/review/anticheat-unify-delta2:review.md`.
1. **The tell:** a pooled ticket counts no games (`queue.ts`), so a pooled account with fewer than 10 rated games meets a resident at 0 s
   while an honest new account alone with a resident waits `crossAfterMs` (20 s). Keep the pooled ticket's games, and let a pooled new
   account meet a resident after `crossAfterMs` whatever else the resident could do (the `lonely` test is what stranded them). Test: an
   honest and a pooled new account, each alone with a resident, pair at 20 s and not before (fails without the fix). Check no other
   pooled-vs-honest timing difference is left (say so in the PR body).
2. **Wording:** `rank-protection.ts`'s "often an honest player released later" → say that one look leaves more pooled engine users
   unbanned, and the crowd listing pays them as a banned player's pool-match victims too (harmless while...: copy the review's reasoning).
3. AntiCheat (#1139) is getting small fixes on `claude/anticheat-unify` in parallel: when its PR body gains "Delta 2", merge
   `origin/claude/anticheat-unify` again (and origin/main), then push.
Typecheck + server duel-queue, rank-protection and the touched tests. Push; add a "Pool tell" section to `notes/pr-body.md` (checks
changed old → new), push; four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`.
