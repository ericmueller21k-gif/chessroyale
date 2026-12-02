# AntiCheat: Fable's first change and the pool sim at the shipped bars. Opus, xhigh (fair play; full lane). About 2 h

Branch `claude/anticheat-anchor-review` from main (73cda601). Fable's fresh look: `git fetch origin
review/fable-anticheat-whole:refs/remotes/origin/review/fable-anticheat-whole && git show origin/review/fable-anticheat-whole:review.md`.
Read CLAUDE.md and `docs/areas/fairplay.md`. Two jobs; the PR is HELD for Eric's OK (he asked for this look), so build and measure,
don't tune past what's asked:
1. **Measure first (no code change): the pool sim at the shipped bars** (Fable 4.1: `reports/anticheat-pool.md` last ran at 8edb640
   on 11/15/20; main ships 8/11/14 plus the 2nd/3rd review and `lockTimes: 2` = 16/22/28). Rerun it at main's settings on GitHub
   Actions (batch.yml; docs/areas/ops.md), never your box; commit only the report. Say what changed: honest players pooled and locked,
   prepared players locked, release times.
2. **Fable 5, the anchored review:** read an anchored game for a REVIEW at the top of the player's current rating (as everyone else's
   games are read) instead of not at all; keep the anchored level for the watch. Then: the 0-of-51 real improvers read at rating + 120 in
   the first real-games run already reads them unanchored (say so and use it); the duel sim's slow climber and every-move engine user
   after a climb (Fable 1.2's probe: 10 games of the judge's best, 1700 now, 1500 fifty games back: today a watch, after the change a
   review); the sim's improving and returning rows. Tests: Fable's probe as a test that fails without the change; an honest improver
   unchanged on real-style input.
3. Write down (area page open items, one line each, no build): Fable 1.1 (slow total over all games with results as evidence), 1.3
   (past 2380: deep-check every game), 1.4 (new account on a pooled account's cookie/network), 1.5 (Squads partner clicks), 1.6
   (re-score a share of agreed games), 2 (a pooled player with no lock after N days goes to a person first), 3 (timing/hard finds/disputes
   and device agreement in 1 v 1 as complexity to cut; results as evidence; resident engine users as a live catch rate), 4.5-4.6.
Typecheck + anticheat, core and server tests. Push at each real step; `notes/pr-body.md` (what, numbers before/after, "HELD for Eric",
checks changed old → new); four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`.
