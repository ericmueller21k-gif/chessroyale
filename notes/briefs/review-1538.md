# Brief: boss-lane review of PR #1538 (Duet: the minions in the token maze as themselves)

One quick read-only review pass (boss lane, about 30 minutes, no fuzz). PR #1538, branch claude/dungeon-maze-minions (green, 194/0/0).
Read CLAUDE.md, docs/areas/dungeon-tokens.md and docs/areas/dungeon-minions.md, then the diff (`git diff origin/main...origin/claude/dungeon-maze-minions`).
Look for: a fight against the wrong boss or Maia rating; a minion's sheet drawn at the wrong size against your pawn and the trees
(Eric's rule: figures keep their size against each other); anything that breaks the maze's API, saves, the perf guard from #1545
(`__dungeonFill`, overdraw budgets), or the e2e checks; images or tests that should be elsewhere; American English and writing.md in
any player-visible line. Don't push. Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: blocking findings
(with file:line and why) first, then follow-ups. Never print env vars or read auth files.
