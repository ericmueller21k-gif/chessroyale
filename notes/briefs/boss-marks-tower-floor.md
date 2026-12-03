# Beaten-boss marks and the best tower floor (Dec 3)

From the retention review (orphan branch review/fable-retention, review.md, problem 7): the tower saves a best floor (`tower_best`) and
the bosses are the game's best content, but neither shows as progress. Agent `hub`, Opus, effort high (it reads stored progress).
Branch `claude/boss-marks`. Targeted lane.
- **Each boss tile shows whether you've beaten it, and on which difficulty** (Home's boss menu and `BossSelect.tsx`): a small mark in a
  place the tile already has room for (nothing shifts; an unbeaten boss shows the mark's place greyed, per "nothing hidden"). Find
  where wins per boss are stored; if they aren't stored per difficulty on the server, say so and use what is, and record the call.
- **The profile shows the best tower floor** (yours and anyone's public profile, from `tower_best`), in an existing card's row.
- Not a tower card on home (Eric, Nov 19: no home card).
Tests: one focused check in the existing spec for each screen. One still per platform (phone 390 × 844, computer 1440 × 900) of the boss
menu and the profile. Docs: docs/areas/hub.md (and bosses' page if touched), a five-line decision note. Read CLAUDE.md,
docs/rules/eric.md, docs/rules/writing.md and .claude/LESSONS.md first. Push at each real step; at the end write
`notes/pr-body-boss-marks.md` on your branch and report in 5 lines. Don't open the PR. Commits end with only
`Claude-Session: <your session URL>`, no Co-Authored-By.
