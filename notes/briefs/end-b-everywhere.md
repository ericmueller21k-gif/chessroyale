# Mockup B on every end page (Eric, Dec 13: "we want that on every other page… that's the better UI… unless there's a reason not to")

Opus, effort high (one layout across every mode's end page, every key size). Branch `claude/end-b-everywhere` from main.
Read CLAUDE.md, .claude/LESSONS.md, docs/rules/eric.md, docs/rules/writing.md, docs/areas/screen-containers.md and the end page's notes
in docs/areas/ranked.md and hub.md first. Run `node scripts/impact.mjs <files>` before starting and `--diff` before pushing.

Today the 1 v 1 end page uses mockup B (PR #1388, Dec 13): no white box; the emblem big on the left, the rank bar (in the rank's own color)
and the level bar beside it; RP counts into the rank bar first, then the same spot says XP earned or the "No XP" line. The pieces are in
`packages/app/src/components/RankBar.tsx` (BarRow, RankBarRow, rankColor) and `EndScreen.tsx`, styled in `end-screen.css`
(`.es-row`, `.es-plate`). The other end pages still show the old white XP box: the boss battle (alone and raids), the Battle Tower floor,
the 50 v 50 (Crowd) and Squads. Eric wants B on every one of them.

Do:
1. Put the B row on each of those end pages, reusing BarRow / RankBarRow, the one spot for points then XP (or "No XP"), the same sizes
   and type. A mode with a rank of its own (each mode's rank: `yourModeRank` / MODE_RANK_NAME in src/ranked.ts) shows its emblem and its
   rank bar in its color; a mode without one (boss alone, tower, unranked games) shows the level row alone in the same place and size, so
   nothing jumps between pages. The white XP box goes. Keep each page's own content (the boss's defeat line, the tower's floor, the crowd's
   breakdown, Squads' team) where it is.
2. Nothing hidden, nothing shifts (eric.md): containers keep their size; no new scroll; the coin strip, quests and buttons as today.
3. Look at every end page you change at every key size (`node scripts/key-sizes.mjs <out.png> <path>`), light and dark, and keep a
   figure's size against the others. Stills (about 10) to branch `stills/end-b-everywhere`; send me their paths.
4. The specs that cover those end pages (boss-result, battle-tower, crowd, squads end checks, xp-rewards, quests): run the ones you change
   locally. A check that reads the old XP box changes with it: list old → new in the PR body. If one is a guard test of eric.md, stop and
   report.

Local e2e: the project's Playwright wants browser build 1194. Make a folder of links: link each /opt/pw-browsers/* into it, then make
`chromium_headless_shell-1194/chrome-linux/` holding links to every file in
/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/ plus `headless_shell -> chrome-headless-shell`, and touch
INSTALLATION_COMPLETE and DEPENDENCIES_VALIDATED in it. Then `flock /tmp/claude-0/e2e.lock env PLAYWRIGHT_BROWSERS_PATH=<dir>
E2E_PORT=8797 npx playwright test <spec> -g "<title>" --project <p> --trace off --retries 0`. A new source file goes in e2e/areas.json.

A short decision note; area pages updated; PR body in notes/pr-body-end-b-everywhere.md on claude/director-notes. Push each step; report to
the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Don't open PRs or wait on CI.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. Never force-push or rebase a pushed branch. Commit messages end with only the `Claude-Session:` line.
American English.
