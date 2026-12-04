# #1221 day streak: build it into the Quests pop-up (Dec 4)

Eric, Dec 4 03:05 UTC: "Yeah, I wanted to put the day streak into the quest. I think I've seen the mock-up earlier. It looked good."
That approves the mockup on `claude/day-streak-quests-mockup` (commit a0d68875, "MOCKUP (not for merging)"; stills on
`stills/day-streak`, folder `quests-popup/`, 01-07). Eric's words when he asked for it (Dec 3), in the mockup's comment: "repurposing
the quest pop-up and adding the daily streak there… a little line, and then the line goes into a little circle bubble that gets filled
for day 1, a little line again, day 2, … and it sort of moves as it fills, showing what you're earning … keep it small".

Agent `hub`. Model Fable, effort high (the money logic is built and reviewed; this job moves its display). You are the ONLY helper
running (wind-down: one Opus/Fable at a time), so stay lean: the helper testing budget in CLAUDE.md, about an hour.

## The job, on `claude/day-streak` (PR #1221, head ea8cbe27)
1. `git merge origin/main` first (main moved a lot since ea8cbe27: #1225 landing, #1228 guest chat, #1231 town, #1233, #1234).
   Resolve conflicts keeping both sides' intent.
2. Build the mockup for real: the streak's week as the bubble-and-line track at the top of the Quests pop-up (QuestsOverlay), the
   count above it, today's reward (or the saved streak) under it, the line filling up to today as the pop-up opens. Port from
   a0d68875 (QuestsOverlay.tsx, the Home.tsx prop, the styles), not by merging that branch.
3. **The director's call on home** (record it in `docs/decisions/2026-12-04-streak-in-quests.md`, about five lines): the 7-day strip
   and today's-reward line leave home's card, since the streak "moves into this pop-up". Home keeps only the flame and the day count
   (e.g. "🔥 4") on or beside the Quests button, so a player still sees the streak and taps through to it. The space the strip took
   on home is taken back the same on every day (nothing shifts day to day). If that frees space awkwardly or breaks an eric.md
   rule, keep the strip on home too and say why in the note.
4. Keep every money rule already on the branch exactly (prizes wait on a device's word, `STREAK.prizesFrom`, the review's M1/M3/S1
   fixes). Check the review on `claude/day-streak-review` (2c6be069): list any Must or S1 not yet fixed in your report; don't widen.
5. Update e2e/quests.spec.ts and the streak checks that looked at home's strip so they look in the pop-up; one focused check for the
   track (bubbles filled for days played, today ringed). Update docs/areas/hub.md (and the XP/quests page if it names the strip).
6. Stills on `stills/day-streak` in a new folder `build-quests/`: phone 390 x 844 light and dark (pop-up open, day 5), home before
   and after on a phone, computer 1440 x 900 dark. About 6.

## Checks
Typecheck; the unit tests of the packages you touched (real node_modules: see CLAUDE.md); e2e: quests.spec.ts and the specs
`node e2e/ci-select.mjs files <changed paths>` names for the home/quests paths (just those, under the shared e2e lock). No sims.

## Hand-off
Push to `claude/day-streak` at each real step. Write the PR body update to `notes/pr-body-day-streak.md` on the branch (what changed
since the last body, player-visible changes, changed checks old → new). Report in 5 lines: head SHA, what changed, any review item
left, the stills. Don't open PRs or wait on CI. Read first: CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md, .claude/LESSONS.md,
docs/areas/hub.md. Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By. American English.
