# The town specs' slowdown (bloat sweep Dec 10, H1)

notes/pipeline-audit-2026-12-10.md, N1: with the same test counts since Dec 7, town-chat (40), town-controls (16), town-fixed (20),
town-afk (14) and account (3) each take 46-69% longer on main's three-run average. Main's e2e total went from about 29,150 s (through
Dec 8 22:52) to 30,400-32,800 s after the rooms moved onto the world engine (#1333, #1342, #1344, #1347, #1343). The likely cause:
every town entry and room now loads three.js and the engine chunk, and the suite-wide `penDrawsAll` fixture (e2e/helpers.ts) listens
to every console line. That is a guess, not a finding.

Read-only first, about 45 minutes: time one town-chat test locally at 60a01e46 (before) and at origin/main (after), under the shared
e2e lock, with a local config (executablePath /opt/pw-browsers/chromium). Find where the seconds go: the load curtain, engine warm-up,
a wait, the fixture. Then, if one cause in the shared path shows, make one fix on branch claude/town-specs-speed (from origin/main) and
prove it with the same timing. If the cost is the load curtain (Eric's "load first, then show" rule, docs/rules/eric.md), report it
and change nothing. Never loosen a check or skip a test to save time.

Lane: targeted. Push work in progress at each real step. PR body in docs/ideas/town-specs-speed-pr.md (numbers before and after,
changed checks old -> new); don't open the PR. Decision note of about five lines. Commit messages end only with your Claude-Session
line (no Co-Authored-By naming a model). American English. Read notes/briefs/rules-common.md first. Effort: high. End with a short report.
