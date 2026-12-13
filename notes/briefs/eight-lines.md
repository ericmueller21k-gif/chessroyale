# Quick lines: 8, one per square (Eric, Dec 13: "I like the way you put them inside of the chess pieces [squares], so I guess we need to
# make it 8, so it's all 8, and then it makes more sense")

Opus, effort high (settings, the chat relay's cap, the 1 v 1 start's layout). Branch `claude/eight-lines` from main (main now has the 1 v 1
start, PR #1389). Read CLAUDE.md, .claude/LESSONS.md, docs/rules/eric.md, docs/areas/chat.md and ranked.md ("the start"), and
docs/decisions/2026-12-13-duel-start.md first. Run `node scripts/impact.mjs <files>` before and `--diff` before pushing.

Do:
1. `QUICK_CHAT.maxLines` 7 → 8, and `defaultLines` gets an 8th: a general line from the existing catalog that fits any game (not a crowd
   plan like "Trust the crowd" or "Defend the king!"); say which and why in the decision note. A stored list of 7 stays 7 (the player
   adds one); the server's cap takes 8. The profile/locker shows "n of 8".
2. The 1 v 1 start: the line buttons fill your third rank a to h, one per square. Your pawn now needs a spot that isn't a button's square:
   decide where it stands during the result and the countdown (for example it stays in its vote zone, or steps onto your fourth rank's a
   square), so its bubble still comes from it, the countdown digit stays clear, and nothing covers a button. The other player's pawn does
   the same on their side. Record the call.
3. While you're in DuelLines: the review's note B: the button count reads `QUICK_CHAT.maxLines` (no hard-coded 7).
4. Tests: the chat picks test (e2e/chat.spec.ts, a guard of "Chat never shows over or above the board"; its guarded check stays) counts 8;
   the lobby's count already reads `QUICK_CHAT.defaultLines.length`; the start's e2e checks 8 buttons a to h. Eric asked for 8 himself, so
   these count changes are his; list old → new in the PR body anyway. Unit tests of core/app chat.
5. Stills of the start (result and countdown) at every key size, light and dark, plus the locker's picks: about 8 images, to branch
   `stills/eight-lines`; send me their paths.

Local e2e: the project's Playwright wants browser build 1194. Make a folder of links: link each /opt/pw-browsers/* into it, then make
`chromium_headless_shell-1194/chrome-linux/` holding links to every file in
/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/ plus `headless_shell -> chrome-headless-shell`, and touch
INSTALLATION_COMPLETE and DEPENDENCIES_VALIDATED in it. Then `flock /tmp/claude-0/e2e.lock env PLAYWRIGHT_BROWSERS_PATH=<dir>
E2E_PORT=8798 npx playwright test <spec> -g "<title>" --project <p> --trace off --retries 0`.

A short decision note; area pages updated; PR body in notes/pr-body-eight-lines.md on claude/director-notes. Push each step; report to the
director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Don't open PRs or wait on CI.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. Never force-push or rebase a pushed branch. Commit messages end with only the `Claude-Session:` line.
American English.
