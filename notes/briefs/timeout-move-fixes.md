# #1183's review fixes: Chess960 crash, doing nothing must not pay. Opus, xhigh (rules, every mode). About 1.5 h

Branch `claude/timeout-move` (PR #1183, head c0938388; merge origin/main first). The review:
`git fetch origin review/timeout-move:refs/remotes/origin/review/timeout-move && git show origin/review/timeout-move:review.md`
(probes in `probe.test.ts` on that branch). Eric's words (Dec 2): a timed-out move "doesn't lose you the game, but it shouldn't be like a
top engine move ... it's better to just do nothing and let your time go to 0" is the bug. Director's calls:
- **Must 1, Chess960:** fix as the review says (the mate check via rules.ts on 960, or plainFen), with a 960 unit check and the runner
  case (a freestyle 50 v 50, nobody picks).
- **Must 2, doing nothing must not pay:** add the loss floor: step 1 picks from the safe moves below the top whose loss is in
  [minLoss, lossCap] (start minLoss 6, lossCap 15; tune by the sim), with the `keeps` check on step 1 too; fallbacks as today. Re-run
  the move-by-move sim once: the mean loss above the 900 player's (6.1) with "spoils" at 0%. Replace the Dash battle evidence with one
  player against Dash (Boss alone ~1150, scrambled moves timed out vs played) or drop that claim. Numbers in the report and PR body.
- **Should 3 (Squads recapture):** do the recapture rule (captures on the last move's square that net ≥ materialPawns) if a few lines;
  else soften the Handbook and reveal lines. Say which.
- **Should 4 (a won game dropped to level):** do what the review suggests.
- The rest of the Shoulds/Nits: the cheap ones.
Tests that fail without each. Update notes/pr-body.md ("Review fixes": what each became; checks changed old → new; numbers). Typecheck +
the touched unit tests + the boss kit. Push; three-line report. Don't open PRs. Commits end only with `Claude-Session: <your session URL>`.
