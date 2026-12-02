# Rank Protection (#1143): delta 3's R1, N1 and the merge with main. Opus, xhigh (rank points; full lane). About 1 h

Branch `claude/rank-protection` (head e76307d8). The review: `git fetch origin review/rank-protection-delta3 && git show FETCH_HEAD:review.md`.
1. **Merge first:** `git fetch origin claude/anticheat-unify main && git merge origin/claude/anticheat-unify` (f33bb5d5, which has main's
   #1116) then `git merge origin/main`. The review's trial merge hit 10 conflicts (`mode-ranks.ts`, `mode-ranks-schema.ts`,
   `squads-do.ts`, `account-data.ts`, `accounts.ts`, `Legal.tsx`, `ranked.md`, `squads.spec.ts`, two tests): keep both sides; Squads
   rank points (#1116) are on main now, and AntiCheat moved fair-play types to `@chessroyale/anticheat`. Typecheck after.
2. **R1:** `pooledThen`'s pool test uses the same bound as `closePool`: `MAX(p.since, COALESCE(p.snap_at, p.since)) < at`. Add the
   review's Bob probe as a test (fails without the fix). Fix `fairplay.md`'s line if it overstates.
3. **N1:** the internal handbook's "A game in the silent pool and a banned opponent get nothing" is 1 v 1 only now: fix
   `packages/app/internal/faq-content.ts`, run `npm run handbook:internal`.
4. **Squads victims (N2's second half):** the director's call: a named follow-up, not this PR (Squads ranked is off for players). Write it
   in `docs/areas/ranked.md` (or fairplay.md) under open items and in the PR body's Follow-ups: "Squads victims of a banned player get
   nothing until `listOwed` lists Squads."
Typecheck + the touched packages' tests (server rank-protection, duel-queue, account-data, engine-pool, fairplay*, core ranked and
mode-ranks, squads). Push at each real step; update `notes/pr-body.md` (a "Delta 3" section, checks changed old → new) and push; four-line
report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`. American English.
