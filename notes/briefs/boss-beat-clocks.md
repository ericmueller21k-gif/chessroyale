# Boss timing checks that trip on a slow runner (Opus, high; targeted lane, tests first)

Effort: high: timing work across the boss specs, where a wrong fix hides a real bug.

Background: the starved-runner study (Dec 14; notes/STATUS.md, "Dec 14 ~23:30Z"). 12 of the 24 e2e stalls on main and PRs since
Dec 10 were boss frame or beat timing checks that read wall-clock time and trip on a runner 10-30% slow, with or without a 3D
neighbor: zebra-home:303, boss-side:420, stranger:270, chandy:228, alfil:215, smudgy:376, pig:263, bigboy:220, claw:86, recluse:442,
opening-animations:128, boss-select:202. Several were patched one by one (#1353, #1365, #1380, #1394, #1407). #1407
(claude/ult-scene-flakes, merge fff3422f) timed its beats on the page's own clock or frames instead of wall time: read it first.

Do:
1. For each test above (line numbers drift: find the test by the study's names in `git log -S` or the e2e-summary records), say what
   it times and against which clock. List any other boss spec that does the same (grep for Date.now / performance.now / waitForTimeout
   used as a measuring stick in e2e/*boss* and the boss specs).
2. Fix the pattern once, where it lives: a helper in e2e/helpers.ts (or the app's test hooks) that reads the beat on the page's clock or
   frame count, as #1407 did, and move each test onto it. Keep what each test checks; no wider margins, no skips. If a check guards
   one of Eric's rules (docs/rules/eric.md lists guard tests), do not change what it asserts: say so in the report and leave it.
3. Prove it: each changed test under CPU load locally (4 busy loops, the e2e lock), failing or slowed before, passing after.

Branch claude/boss-beat-clocks from origin/main. Push as you go. No PR: write the PR body (at most 40 lines; rules-common.md's
template, listing every changed check old -> new) to notes/pr-body-boss-beat-clocks.md on claude/director-notes, and report in under
15 lines with send_message to "@parent". Keep about 1.5 hours.
