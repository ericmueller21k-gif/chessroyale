**What changed**
- Ranked 1 v 1's slow total counts the newest 30 games of the last 90 days. A game's moves and checks are cleared after 30 days, and each cleared game now leaves a small summary for the total to read: each side's counted moves as weights in the evidence, with no moves, times or engine numbers.
- The summary is about 0.4 KB a game, against 4.8 KB for a whole game. It goes 90 days after the game. A deleted account's side goes at once from a cleared game, and from a whole one as it is cleared.
- New column `ranked_1v1_games.kept` with a partial index. An older database gets both by itself. Clearing runs in batches (`RANKED_1V1.gamesClear`).
- The case page reads whole games and summaries in one query, so the pool's download stays at 556 queries for 50 players.
- Late numbers for a settled game never write to one cleared since it was read.
- The slow total's reason line and `signals.slow.summaries` say how many games were read from summaries.
- "Download my data" leaves the summary out, as it does the check it is made from. No fair-play setting changed.

**What players see:** the privacy page's Fair play item says a small part of a ranked 1 v 1 game's fair-play check is kept for up to 90 days after the game, without the moves. Its date is December 22, 2026.

**Numbers** (`reports/anticheat-slow.md`, "Games spread over 90 days"): 1 v 1 sim, 4,000 held-out steady people, 30 games each: 93.8 per 1,000 reviewed with every game whole, and 93.8 with games 3 days apart and the cleared ones read from their summaries.

**Tests**
- New, `duel-fairplay.test.ts` (4): the same total from summaries as from whole games, and the count in the reason; both reads of an anchored game; what a summary holds; never one of the newest ten, and read for 90 days only.
- New, `fairplay-duel-detection.test.ts` (11): thirty games over the 90 days all read; thirty within 30 days the same to the digit; what is stored and when it goes; when nothing is kept; more games than one round clears; a deleted account, White and Black; a case opened as a run is clearing; late numbers for a game just cleared; the download; an older database.

**Changed checks (old → new)**
- `account-data.test.ts`, the pinned columns of `ranked_1v1_games`: `… unrated test_ladder event` → `… unrated test_ladder kept event`.

**Lane:** full (stored data and fair play): the `full-e2e` label and an independent review.
Decision: `docs/decisions/2026-12-22-slow-total-summary.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
