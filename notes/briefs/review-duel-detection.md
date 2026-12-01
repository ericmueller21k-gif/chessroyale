# Review: ranked 1 v 1 automatic cheat detection (PR #1120, branch claude/duel-detection). One independent review, read-only. Opus, xhigh

Full lane (fair play, stored data). Read `CLAUDE.md` (the computing priorities and the full lane), `docs/areas/fairplay.md`,
`docs/areas/ranked.md` (1 v 1), the build brief `notes/briefs/duel-detection.md` (branch `claude/director-notes`), the decision
`docs/decisions/2026-12-01-duel-detection.md`, the PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1120 --jq .body`), then
the diff `git diff origin/main...origin/claude/duel-detection`. Eric's stance: "1v1 is exactly where we need the biggest scrutiny"; a flag
puts a player in review (rank held) and a person decides; never an automatic ban.

Look for, in this order:
1. **Trust:** can a player influence the scoring of their OWN moves (their device's numbers, a forged or replayed `POST /api/1v1/judge`,
   a second account as the "other device", posting for a game they weren't in, posting twice, posting numbers that make the opponent look
   like a cheater)? Is a device disagreement always sent to the engine server, never resolved in the poster's favor?
2. **Verdicts:** a flag that should be a review or the reverse; a ban or pool anywhere; a held rank never released; an honest player
   flagged by a path the sim didn't cover (very few games, rating swings, provisional ratings, a guest, a deleted or merged account).
3. **Budget:** the engine server's share kept under the stated cap under load (many games ending at once, retries, a stuck job); the
   sampling order as stated; nothing re-queued forever.
4. **Stored data:** the migration (new columns, partial indexes, `fairplay_duel`) safe on a full table and re-runnable; deleted with the
   account and moved with a guest's file as claimed; the account-data export.
5. **Leaks:** the admin page, API or privacy text telling a player which signals or where checks run; a player seeing their own score.
6. **Tests and the sim:** tests that pass for the wrong reason; sim numbers that don't follow from the code (spot-check one).

Each finding: severity (must-fix / should-fix / nit), file:line, the failing case, a one-line fix. Write ≤ 1 page `review.md` and push it
to an orphan branch `review/duel-detection`. Don't edit the PR's branch. Commits end with only `Claude-Session: <your session URL>`.
American English. Aim for about an hour.
