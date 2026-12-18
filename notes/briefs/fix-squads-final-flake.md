# Fix: squads-play.spec.ts:172 (the Squads final) flaky on phone

Effort: high (find the cause, not a longer wait). Lane: targeted. Branch: `claude/fix-squads-final-flake` from origin/main.

**What fails.** `e2e/squads-play.spec.ts:172` "the final (a test lobby): the whole squad votes, teammates' picks named on the board, Lock in
and every Copy whole on a small phone and in a computer's panel, copy one, lock in, the most picked plays", phone project. It passed only on
its retry in main's full run on d45ec7ab (run 50246717115, Dec 18), which turned main red, and it also flaked on #1505 earlier that day.
Error at squads-play.spec.ts:204: `expect(received).toEqual(expected) // deep equality`. The trace is in that run's `e2e-report-shard-*`
artifact (`gh api repos/ericmueller21k-gif/chessroyale/actions/runs/50246717115/artifacts`). On main a test that passes only on retry turns
the run red, so this must be fixed at its cause (CLAUDE.md "Fix the cause").

**Do.**
1. Read CLAUDE.md, `docs/areas/squads.md`, `.claude/LESSONS.md`; `node scripts/impact.mjs` on what you touch.
2. Find which deep-equality check fails at line 204 on main and why: the game (a vote/tally race, a reveal that never shows, the bots'
   picks) or the test (a check read at the wrong moment, a state it assumes). Use the CI trace; run it locally in a loop
   (`npx playwright test e2e/squads-play.spec.ts:172 --project phone --trace off --retries 0 --repeat-each 10`, under the shared e2e lock).
3. If it is the game: fix the game. If it is the test: make it wait for the real condition (never a bigger timeout alone).
4. Show it: the cause from the trace, then 10/10 after. A five-line decision note; a lesson if the cause is new.
5. Push, then report with send_message to the director (session_01JuCWRsjucXVmvWfxQAC7Dn): branch, head sha, the cause in two lines,
   a short PR body (what changed, player-visible, checks changed old → new).

**Don't.** Edit a guard test listed in `docs/rules/eric.md` without saying so in your report; open PRs; wait on CI; force-push; print env
vars or read auth files. Commits end only with your `Claude-Session:` line. American English.
Local note: if Playwright's pinned headless shell (1194) is missing, point PLAYWRIGHT_BROWSERS_PATH at a folder whose
chromium_headless_shell-1194/chrome-linux/headless_shell links to /opt's 1243 binary.
