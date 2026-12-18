# Wire match challenges into the two-board match

Effort: high (a kit's start call and its result; no server, no stored data). Lane: targeted. Branch: `claude/two-boards-challenges` from origin/main.

**Why.** Both kits are on main (Dec 18): match challenges (`docs/areas/match-challenges.md`, `packages/app/src/challenge-start.ts`,
`startSolo`'s `matchChallenges` / `onChallenges` in App.tsx) and the two-board match (`docs/areas/two-boards.md`,
`packages/app/src/two-boards.ts`, `startTwoBoardMatch`). match-challenges.md line 46 says "`startTwoBoardMatch` isn't wired yet". The
Holiday Dungeon's rounds 3 and 6 are two-board matches, and its rounds carry challenges (`docs/areas/dungeon-tokens.md`).

**Do.**
1. Read CLAUDE.md, both area pages, `.claude/LESSONS.md`; `node scripts/impact.mjs` on what you plan to change.
2. Let `startTwoBoardMatch` take the same `matchChallenges` option and report the same `ChallengeResult` (through its `onResult` or an
   `onChallenges` like startSolo's). Decide, and write down, how three challenges apply across two boards (e.g. counted over both boards'
   moves, or per board), choosing what reads most plainly to a player and needs the least code; reuse the challenges' intro and tab as
   they are on one board (Eric, Oct 14: simple beats flashy; nothing hidden, nothing shifts).
3. A URL switch for tests if the one-board kit has one (`?challenges=`), and one focused e2e check in the two-board spec; unit tests for the
   counting. Check the screen at every key size (`node scripts/key-sizes.mjs`; add a scene if needed) and keep 2-3 stills for the PR.
4. Update both area pages and add a five-line decision note.
5. Push, then report with send_message to the director (session_01JuCWRsjucXVmvWfxQAC7Dn): branch, head sha, the calls you made, stills'
   paths on the branch, and a short PR body (what changed, player-visible, checks changed old → new).

**Don't.** Touch the dungeon's own screens (Duet's lane); edit a guard test in `docs/rules/eric.md` without saying so; open PRs; wait on CI;
force-push; print env vars or read auth files. Commits end only with your `Claude-Session:` line. American English.
Local note: if Playwright's pinned headless shell (1194) is missing, point PLAYWRIGHT_BROWSERS_PATH at a folder whose
chromium_headless_shell-1194/chrome-linux/headless_shell links to /opt's 1243 binary.
