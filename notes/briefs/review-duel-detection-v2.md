# Review: 1 v 1 detection v1 + v2 (PR #1120 at its head). One independent review, read-only. Opus, xhigh

Full lane (fair play, stored data, a new server route for our residents' program). Two reviews already ran on v1
(`git show origin/review/duel-detection:review.md`, `git show origin/review/duel-detection-delta:review.md`); since then the delta's
fixes and v2 (the human-move check with Maia, the anchor, the climb, the look-back) landed. Read `CLAUDE.md`, `docs/areas/fairplay.md`,
the briefs `notes/briefs/duel-detection-v2.md` (branch `claude/director-notes`), the decisions `docs/decisions/2026-12-01-duel-detection*.md`,
`reports/fairplay-duel.md`, the PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1120 --jq .body`), then the diff (whole PR vs
origin/main; the delta since `b6a26e91` for what's new).

In this order:
1. **The delta's findings** (D1, D2, S-a, S-b, S-c, N-a, N-c): really fixed, each with a test that would fail without it?
2. **Honest players.** The sim's "people 0 per 1,000" draws honest players from Maia and scores them with Maia: is that circular? The
   held-out honest (Stockfish's limited strength) shows 28 per 1,000. Judge which is closer to real people and say what the real
   false-review rate is likely to be; find any honest case that crosses the bars (a strong player's clean game, a player whose rating
   is stale or provisional, a player who improved fast, someone who plays openings and endgames from study). Is the anchor (the lower of
   now and 50 games ago + 150) fair to a genuinely improving player?
3. **Trust and the new route.** `GET/POST /api/admin/residents/human`: only our residents' program can post prices; a player can't
   influence the price of their own moves; Maia's determinism claim (same build, same numbers) holds and what happens if it doesn't.
4. **Verdicts:** never a ban or the pool; a review only on verified, priced moves; the look-back budgeted and can't re-flag a cleared
   player from the same games; the climb can't flag someone for a rating that rose honestly.
5. **Stored data:** `human_wait`, `fairplay_duel_trail` (erased with the account, moved with a guest's file), the check JSON's new keys,
   the packed move's new index: safe on full tables, re-runnable, nothing a player can read.
6. **The player-facing lines** (the Handbook and privacy sentences in the PR body): true to what the code does, and plain
   (`docs/rules/writing.md` on main).

Each finding: severity (must-fix / should-fix / nit), file:line, the failing case, a one-line fix. ≤ 1 page `review.md`, pushed to an
orphan branch `review/duel-detection-v2`. Don't edit the PR's branch. Commits end with only `Claude-Session: <your session URL>`.
American English. Aim for about an hour.
