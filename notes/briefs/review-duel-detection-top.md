# Review: 1 v 1 detection, top players (PR #1126, branch claude/duel-detection-top). One independent review, read-only. Opus, xhigh

Full lane (fair play). Read `CLAUDE.md`, `docs/areas/fairplay.md`, the brief `notes/briefs/duel-detection-top.md` (branch
`claude/director-notes`), `docs/decisions/2026-12-01-duel-detection-top.md`, `reports/fairplay-duel.md`, the PR body (`gh api
repos/ericmueller21k-gif/chessroyale/pulls/1126 --jq .body`), then `git diff origin/main...origin/claude/duel-detection-top`.

1. **Honest top players:** can any honest case past Maia's range (2400-2800, settled or seeded, a strong player's run of clean games,
   a player who studies openings and endgames) cross the new run bars (`FAIRPLAY.duel.above`)? Spot-check the held-out rows from the sim.
2. **`cheatServer`:** a game the engine server checked reads the engine user's chances against its search. Is that fair to an honest
   strong player whose moves the server also finds? The PR's own caveat says the emulated server and the sim's cheater are the same
   network: how optimistic is the catch, and does the server read make honest players look worse?
3. **`deepFirst`:** at watch past the range, the newest 2 games go to tier 0: can it starve new games, reported games or the 2.5 sides a day?
4. **Verdicts:** review only on verified moves; never a ban or the pool; the #1120 rules (anchor, look-back, climb, floors) untouched.
5. **Tests** that pass for the wrong reason; the case page and reviewer brief true to the code.

Each finding: severity (must-fix / should-fix / nit), file:line, the failing case, a one-line fix. ≤ 1 page `review.md`, pushed to an
orphan branch `review/duel-detection-top`. Don't edit the PR's branch. Commits end with only `Claude-Session: <your session URL>`.
American English. About an hour.
