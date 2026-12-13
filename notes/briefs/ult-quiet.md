# Quiet around an ultimate: no boss power the turn before, during, or the turn after (Eric, Dec 13)

Opus, effort xhigh (boss rules for every boss, solo and online, the tower's floors of several). Branch `claude/ult-quiet` from main. Read
CLAUDE.md, .claude/LESSONS.md, docs/areas/bosses.md (the ultimate's meter, `ultimateRunning`, `ultCapped`) and docs/areas/battle-tower.md.
Run `node scripts/impact.mjs <files>` before you start and `--diff` before pushing.

Eric, Dec 13 (his words): "the Stranger… doesn't use any sort of normal skill or abilities while his ult is happening… nothing that he does the
turn before that, and then no moves he does while it's still on the board, or then even the turn right after, because it's just causing too many
weird bugs with text boxes and stuff… same with his gravity well… I honestly think that should be a rule for every boss. The turn before they ult,
they should not be using anything, and the turn when it ends, they shouldn't use anything. If that's just one switch that's easy to do… With the
multi-boss floors… it should check: is there an ult on the board? If yes, wait… something we could revert for the multi-bosses if needed."

Build it as one rule in the shared dispatcher (where `ultCapped` gates every boss alike), not per boss:
- A boss's own powers (strikes, freezes, marks, Frostfire, Hollow's dark, any non-ultimate power that acts on the board or speaks) don't start
  on: the turn the ultimate is due (the meter full / its warning shown, the turn before it lands), every turn `ultimateRunning` holds, and the
  first turn after it ends. A power already under way when the quiet begins (e.g. a freeze counting down) either holds its count (doesn't
  advance or fire) or finishes before: pick per power so nothing fires inside the window, and say which in the decision note.
- Passives that are rules of the board rather than events (e.g. a standing aura) are your call: the aim is no new banners, text boxes, scenes or
  board changes from his powers inside the window.
- Settings: one switch in packages/core/src/settings.ts, e.g. `BOSS_POWERS.ultQuiet = { on: true, before: 1, after: 1, floorWide: true }`
  (turns), so the window and the floor-wide part can be tuned or turned off.
- Floors of several bosses (Battle Tower): with `floorWide`, while any boss on the board is in its window, every boss's powers wait.
- Solo and online the same (the server's rules decide; the client only shows). Seeds stay deterministic.
- Tests: unit tests in the boss kit (packages/chess/test/boss-kit.test.ts or the dispatcher's own test) for: the turn before, during, the turn
  after, a multi-boss floor, the switch off. Run the boss kit and the touched bosses' unit tests; e2e: the specs areas.json names for what you
  change (boss-smoke at least). Boss lane rules from CLAUDE.md. Update docs/areas/bosses.md (the meter's paragraph) and battle-tower.md.

A short decision note in docs/decisions/, PR body in notes/pr-body-ult-quiet.md on claude/director-notes (list any test check changed old →
new). Push at each real step; report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Don't open PRs or wait on CI.
Local e2e: the project's Playwright wants browser build 1194. Make a folder of links: link each /opt/pw-browsers/* into it, then make
`chromium_headless_shell-1194/chrome-linux/` holding links to every file in
/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/ plus `headless_shell -> chrome-headless-shell`, and touch
INSTALLATION_COMPLETE and DEPENDENCIES_VALIDATED in it. Run with `flock /tmp/claude-0/e2e.lock env PLAYWRIGHT_BROWSERS_PATH=<dir>
E2E_PORT=<port> npx playwright test <spec> --trace off --retries 0`.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. Never force-push. Commit messages end with only the `Claude-Session:` line. American English.
