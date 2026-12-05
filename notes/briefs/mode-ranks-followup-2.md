# Ranked 50 v 50 and Squads: the last follow-ups of #1263's review. Opus, xhigh (ranked, server). Targeted lane, one PR

Read CLAUDE.md, `notes/briefs/rules-common.md`, `.claude/agents/ranked.md`, `docs/areas/ranked.md`, `docs/areas/squads.md`,
`docs/rules/eric.md`, `docs/rules/writing.md`, and `notes/review-mode-ranks-screens-2.md` on claude/director-notes (B1 is fixed and merged
in #1263: the cost line shows only with another real player / squad, `crowdOthersReal` / `squadsOthersReal`). Branch
`claude/mode-ranks-followup-2` from main. Push at each real step.

1. **The two rare lobbies** (review, after B1): everyone else is in your own matchmade party, or everyone else is a guest. Resign's cost
   line still promises a fee and a mark the server won't write. Fix it at the cause if it's small: the server tells the app whether this
   match will count for ranks (the same `counted` rule `recordModeResult` uses: core `crowdField` for 50 v 50, a squad with a person for
   Squads), so the app never guesses. If that means a protocol change beyond an optional field, stop and say so in your report instead,
   and record the accepted gap in a decision note. Unit cases: a party-only and a guests-only lobby get no line; a lobby with one outside
   real player gets it.
2. **M1:** add a "squads resign confirm" shot to `scripts/screen-stills/mode-ranks.spec.ts`; the box and its buttons stay whole at every key
   size (360 × 640 first). Fix the layout if they don't.
3. **N1:** if ranks are paused during a Squads wait, `/api/xp` answers with `xp` and no `rank`: stop `waitForRank` there (`slot.set(null)`)
   instead of asking until the deadline and promising "Your rank will show on your profile". A unit case.
4. **N2:** `RankBox`'s `late` case is never reached (the podium is 50 v 50's, which never waits). Keep it only if a test reaches it;
   otherwise drop it.

Proof: typecheck; unit tests of the packages you touched; the touched specs locally (the ranked/Squads exit and results specs) under the
shared e2e lock, `--trace off --retries 0`; the key-size sheet for item 2. A decision note of about five lines
(`docs/decisions/2026-12-05-mode-ranks-followup-2.md`); keep `docs/areas/ranked.md` true. PR body to
`notes/briefs/mode-ranks-followup-2-pr.md` on claude/director-notes (pull --rebase before pushing): what changed, player-visible changes,
checks changed old → new. Report to the director with send_message (session_01JuCWRuPpvjpkJLcU3sM3cR) in a few lines. Don't open the PR
or wait on CI. Commit messages end only with the Claude-Session line.
