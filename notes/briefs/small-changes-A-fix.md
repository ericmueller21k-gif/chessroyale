# Fix round: part A's five red e2e checks (PR #1388)

Model Opus, effort high (screen layout across sizes, five specs). Branch `claude/small-changes-a` (PR #1388, head 9965309f).
Read CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md` and `docs/rules/writing.md` first. American English.

Part A (end page mockup B, the rank bar, the 320 px column floor, the coin strip inset, the Open chat window, the sideways-tablet
letterbox `.tablet-across`, the Home rank card, the Ranks fold) made five e2e checks red on its run (Actions run 49094172229,
head 5357566f). The sixth, the maintenance banner, is fixed already (9965309f: on a sideways tablet the banner sits at the top
of the 768 px frame). Fix each at its cause in the app's code, keeping what Eric asked for. Change a check only where part A's
design truly changed what is right, and say so in the PR body's "Changed checks" (old -> new). Never edit a guard test of
docs/rules/eric.md without Eric's OK: if one of these is a guard, stop and report.

1. `e2e/boss-result.spec.ts:145` (phone), at line 188: "1024 x 1366: the board bigger than the phone's column (380). Expected > 450,
   received 434.2." The upright tablet's boss end page board shrank (the 320 px column floor? the end-screen.css changes?).
2. `e2e/crowd.spec.ts:322` (phone), at line 443: "2000 px: nothing of the end screen beside the panel."
3. `e2e/quests.spec.ts:316` (phone), at line 371: "360 x 640: the last button inside the window. Expected <= 640, received 663.1."
4. `e2e/desktop-board.spec.ts:380` (desktop), at line 419: "crowd on the laptop 1536x730, its end page: scrolls down no more than
   today's 0 px. Expected <= 2, received 3."
5. `e2e/desktop-board.spec.ts:856` (desktop), at line 871: "duel 1280 x 800: the menu 80 px wide. Expected <= 1, received 152."
   (The side menu's labels show where icons were expected: the column beside the board narrowing rule.)

How to run e2e locally: the project's Playwright wants browser build 1194; point it at the installed one with a folder of links
(the director's recipe: make a dir, link each /opt/pw-browsers/* into it, then make `chromium_headless_shell-1194/chrome-linux/`
holding links to every file in /opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/ plus
`headless_shell -> chrome-headless-shell`, and touch INSTALLATION_COMPLETE and DEPENDENCIES_VALIDATED in it), then
`flock /tmp/claude-0/e2e.lock env PLAYWRIGHT_BROWSERS_PATH=<dir> E2E_PORT=8792 npx playwright test <spec> -g "<title>" --project <p> --trace off --retries 0`.
Run only these five tests (and any you change). Look at the end pages you touch in every key size
(`node scripts/key-sizes.mjs <out.png> <path>`) and keep the stills to about 10.

Run `node scripts/impact.mjs --diff` before pushing. Commit messages end only with the `Claude-Session:` line. Push to
`claude/small-changes-a` after each real step (`git pull --no-rebase` first: the director may push too). Append your changes and
any changed checks to `notes/pr-body-small-changes-a.md` on branch `claude/director-notes` (pull, edit, push). Then report to the
director with send_message: what each cause was, what you changed, the stills' paths. Don't open PRs or wait on CI.
Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message
to the director, or read auth/config files. Never force-push, push empty commits, or rebase a pushed branch.
