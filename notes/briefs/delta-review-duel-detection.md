# Delta review: 1 v 1 detection after its fix round (PR #1120, branch claude/duel-detection). Read-only. Opus, xhigh

Full lane. The first review (`git show origin/review/duel-detection:review.md`) found 3 must-fix, 6 should-fix and 3 nits at `ce543ff9`.
A fix round since added those fixes, a one-game fast path (Eric, Dec 1: "A cheater using every engine move should be flagged in about 25
moves, not 10 games") and scoring of games against residents by our residents' program. Read `CLAUDE.md`, `docs/areas/fairplay.md`, the
fix brief `notes/briefs/duel-detection-fast.md` (branch `claude/director-notes`), the PR body (`gh api
repos/ericmueller21k-gif/chessroyale/pulls/1120 --jq .body`), then `git diff ce543ff9..origin/claude/duel-detection` (and the whole diff
against origin/main where you need context).

Check, in this order:
1. **Each first-review finding is really fixed** (M1-M3, S1-S6, N1-N3): name the test that would fail without the fix, or say it isn't.
2. **The fast path:** can it flag on anything but agreed moves (both devices, the residents' program, the server)? Can a forger trigger it
   against an honest opponent, or a cheater avoid it (disputes, a second account, playing only residents, short games, resigning early)?
   Is "rating + 2 deviations" right for new and provisional accounts, and does a strong honest player's best game stay under the bar?
3. **The residents' judge:** `scripts/residents/judge.ts` and `/api/admin/residents/judge`: only our residents can post (auth), a forged
   post can't land as "agreed", what happens if the residents' host is down (the 24 h fallback to the server), and its cost claim.
4. **New stored fields and indexes** (`u`, `sd`, `p`, `f`, `t`; `server_wait` as tier + 1; the changed index in place): safe on a full
   table, re-runnable, nothing a player can read.
5. **New regressions** anywhere the fix round touched; tests that pass for the wrong reason; the sim's new tables follow from the code
   (spot-check one row).

Each finding: severity (must-fix / should-fix / nit), file:line, the failing case, a one-line fix. ≤ 1 page `review.md`, pushed to an
orphan branch `review/duel-detection-delta`. Don't edit the PR's branch. Commits end with only `Claude-Session: <your session URL>`.
American English. Aim for about an hour.
