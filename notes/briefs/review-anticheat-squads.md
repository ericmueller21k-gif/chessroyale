# Review: Squads picks recorded for fair play (PR #1129?, branch claude/anticheat-squads). Read-only. Opus, xhigh. About 45 minutes

Full lane (fair play, a Squads server path, the Durable Object's storage). Read `CLAUDE.md`, `docs/areas/fairplay.md`, `docs/areas/squads.md`,
the brief `notes/briefs/anticheat-squads.md` (branch `claude/director-notes`), the PR body (find the PR for `claude/anticheat-squads` via
`gh api "repos/ericmueller21k-gif/chessroyale/pulls?head=ericmueller21k-gif:claude/anticheat-squads"`), then
`git diff origin/main...origin/claude/anticheat-squads`.
1. **Never at the game's cost:** the judging work can't delay or starve the bots' moves, unvouch a squad, or change any result.
2. **Trust:** a picker's own party's devices never vouch for their picks; a forged or replayed answer can't land; nothing a player can read.
3. **Skips:** the Stockfish token, powers, the new `teammate` skip (is it right to skip a teammate's same pick made first on screen?),
   admins, test lobbies; nothing an honest player does is counted as evidence it shouldn't be.
4. **Storage:** the `fair` key in the lobby record: bounded, written only when picks were added, survives a restart, no leaks.
5. **Known gap:** "a result written as a match ends can miss its last half's picks": how big, and a simple fix.
Each finding: severity, file:line, the failing case, a one-line fix. ≤ 1 page `review.md`, pushed to orphan branch `review/anticheat-squads`.
Don't edit the PR's branch. Commits end with only `Claude-Session: <your session URL>`. American English.
