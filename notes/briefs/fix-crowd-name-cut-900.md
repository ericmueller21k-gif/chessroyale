# Fix: the 50 v 50 scoreboard cuts "Queen's Gambit Quinn" at 900 × 700 (crowd.spec.ts:117 flaky)

Effort: medium (a CSS/layout fix with a test). Lane: light. Branch: `claude/fix-crowd-name-cut-900` from origin/main.

**What fails.** `e2e/crowd.spec.ts:117` ("a small computer window (900 × 700, Dec 17)…"), phone project, flaked on #1500 and #1508 (Dec 18):
`expect(at.cut, "every name whole").toEqual([])` got `["Queen's Gambit Quinn"]`. Bot names are drawn at random, so it fails only when
the longest name is drawn: a real cut a player would see, not a test problem. Fix the cause (CLAUDE.md "Fix the cause"): the name must fit
whole in that column at 900 × 700 and every key size, with no test change other than making the case deterministic.

**Do.**
1. Read `docs/areas/` for the match/Crowd page, `.claude/LESSONS.md`, `docs/rules/writing.md` (only if you touch text), and run
   `node scripts/impact.mjs <files>` first.
2. Find the longest bot name in the name pool (core) and the rule for the scoreboard's name cell at that width. Make it fit the way the
   board's other name cells already do (reuse; e.g. the column's width, the font step, or the row layout), never by ellipsis.
3. Make the test deterministic: force the longest name into the field at 900 × 700 (a test switch that already exists if there is one),
   so it can't pass by luck. One focused check in the existing spec; no new spec file.
4. Run that test locally 3 times (`npx playwright test e2e/crowd.spec.ts:117 --project phone --trace off --retries 0`), plus
   `node scripts/impact.mjs --diff`'s ★ tests. Key-size sheet of the 50 v 50 screen (`node scripts/key-sizes.mjs <out.png> <path>` or
   `--scene`) to show nothing else moved.
5. A five-line decision note in `docs/decisions/2026-12-18-crowd-name-cut-900.md`; a lesson only if the cause is new.
6. Push, then write a short PR body to `/tmp/pr-body.md` content in your final report (what changed, player-visible, checks changed old → new).

**Don't.** Edit any guard test listed in `docs/rules/eric.md`; open PRs; wait on CI; force-push; print env vars or read auth files.
Commits end only with your `Claude-Session:` line. American English.

**Report** with send_message to the director session (session_01JuCWRsjucXVmvWfxQAC7Dn): branch, head sha, cause in one line, the PR body.
