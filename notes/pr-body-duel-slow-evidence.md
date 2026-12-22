**What changed**
- When a ranked 1 v 1 game's moves and checks are cleared (30 days), the game keeps a small summary for fair play's slow total: each side's counted moves as weights in the evidence, with no moves, times or engine numbers.
- The summary is about 0.4 KB a game, against 4.8 KB for a whole game. It goes 90 days after the game, and a deleted account's side goes at once.
- New column `ranked_1v1_games.kept` with a partial index. An older database gets both by itself.
- Clearing runs in batches (`RANKED_1V1.gamesClear`).
- "Download my data" leaves the summary out, as it does the check it is made from.
- No fair-play setting changed.

**What players see**
- The privacy page's Fair play item says a small part of a ranked 1 v 1 game's fair-play check is kept for up to 90 days after the game, without the moves. Its date is December 22, 2026.

**Numbers** (`reports/anticheat-slow.md`)
- 1 v 1 sim, 4,000 held-out steady people, 30 games each: the summaries give the same reviews as whole games.

**Tests**
- New, `duel-fairplay.test.ts` (4) and `fairplay-duel-detection.test.ts` (8): the same total from summaries as from whole games; what a summary holds and when it goes; batches; a deleted account; the download; an older database.

**Changed checks (old → new)**
- `account-data.test.ts`, the pinned columns of `ranked_1v1_games`: `… unrated test_ladder event` → `… unrated test_ladder kept event`.

**Lane:** full (stored data and fair play): the `full-e2e` label and an independent review.
Decision: `docs/decisions/2026-12-22-slow-total-summary.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
