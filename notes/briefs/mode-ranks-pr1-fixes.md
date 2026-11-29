# Mode ranks PR 1: the review's fixes (PR #993, branch `claude/mode-ranks`). Opus, xhigh, alone. One round, about 2 hours.

xhigh: ratings and rank points; a bug here mis-ranks every player for a season.

Read CLAUDE.md, `notes/briefs/rules-common.md`, `docs/areas/ranked.md`, the design (`docs/ideas/mode-ranks.md` on the branch) and the
review (`git show origin/claude/mode-ranks-review:REVIEW.md`). First merge `origin/main` into `claude/mode-ranks` (about 580 commits
behind; resolve, typecheck). Then fix at the cause, each with a focused unit test in `mode-ranks.test.ts`:
1. **Blocker:** bots must never set a person's Squads rating. Base a squad's strength on its people only, and have ranked Squads'
   fill bots play at their squad's people's mean (the `leaverBotSkill` rule), or take E from the member's own rating against the
   other squad's strength: your call, recorded in a decision note. Test: one 1500 with 3 bots at 1200 splitting 50/50 with a 1500
   squad stays near 1500 over 400 matches; the same with strong bots; a carry with low-seeded alts.
2. The design's write path (PR 3's plan, `mode-ranks.md` ~:66, :115): read the player's own row fresh at write time (CAS, recompute
   on a miss), only the opponents from the join snapshot, `now` = the match's end time. Design text only; no D1 in this PR.
3. A loss never costs a lot because the ladder trails the hidden rating: scale or cap the catch-up on a loss (e.g. by 2·|S − E|).
   Test with the ladder above the hidden rating (the review's −11 case), and fix the design's table.
4. **Eric's rule (his default, unanswered, so it stands): last place in 50 v 50 never gains RP.** The hidden rating may move. Also
   stop a player cut at move 6 deciding 30% of a pair on other positions: compare perMove over the moves both played, or raise
   `scoreMinMoves`: your call, in the note. Tests for both.
Nits 5 to 7: "RP" in the 1st-never-loses wording; the squad-strength test with unequal ratings and `SquadEntrant.bots` documented
(a leaver's replacement bot isn't listed); thin placements noted for PR 2's spread check. Keep every tunable in `MODE_RANKS`
(settings.ts). Typecheck and the core/chess unit tests. Update `docs/areas/ranked.md` where it changes, and the PR body in
`.pr-body.md` (at most 40 lines; changed checks old → new). Commit AND push `.done` (`git add -f`), check `git ls-remote`, stop. No PRs,
no comments. Commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names).
