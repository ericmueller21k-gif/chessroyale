Ranked 1 v 1 now has automatic cheat detection (Eric, Dec 1: "1v1 is exactly where we need the biggest scrutiny"). **Lane: full** (fair play, stored data): `full-e2e`, an independent review and a delta re-review.

**How games are checked**
- **Both players' devices**, once a ranked game ends: the outcome names the plies to score (from the book on), each app scores them with the judge's own job (top 8 at 250k nodes and the pick) on its own engine in the background, and posts the raw numbers (`POST /api/1v1/judge`). A player's moves come from the other player's device, never their own; their own device's numbers check it (the engine is deterministic: an honest pair matches exactly). A disputed or missing ply is left out and asks for the engine server.
- **The engine server**, when devices are missing or disagree, or the game is suspicious: every legal move in groups of 8, on `fairplay-1`, at most 250 of fair play's 500 daily searches, in this order: reported games and players in review, upsets (a win over someone 300+ above), new or fast-rising accounts, the rest. That's one or two games a day: what it doesn't reach keeps the devices' numbers.

**Signals and the score** (core `duel-fairplay.ts`, `FAIRPLAY.duel`): each counted move near the engine's best, good or a mistake, against an honest player of the strength the player's *other* games show (hard positions weigh more), summed over the strongest run of the newest 5+ games. Accuracy above what their rating shows, results beyond their rating and a rise accuracy doesn't explain add points but never flag alone. Clock use isn't scored: 1 v 1 doesn't mark premoves, and nothing shows it separates. Review at evidence 12 and score 14 (rank held, a person decides); never a ban or the pool.

**The sim** (`reports/fairplay-duel.md`; 500 honest players a kind, 250 engine users a type, 30 games each):
| | Real-length games (~24 counted moves) | The bank's short games (~12) |
| --- | --- | --- |
| Honest people flagged within 30 games, per 1,000 | 0.2 (2.4 with Maia's always-likeliest stress case; worst kind 20) | 0 (2.1; worst 16) |
| Engine every move: within 5 / 10 games, median | 64% / 99%, 5 | 5% / 62%, 10 |
| Honest 10 games, then the engine every move | 99% within 20 games (median 15) | 94% within 30 (median 16) |
| Engine on 20-40% of moves, or 2nd/3rd choices | not caught | not caught |

**Admin:** `/admin/fairplay?status=1v1` lists flagged players with their signals; a case page shows the 1 v 1 level, "Weigh their 1 v 1 games now", and each checked game (who checked it, the devices' counts, ratings going in, every move). **Players:** the privacy policy says every ranked game is checked and a 1 v 1 fair-play score is kept (nothing about signals or where checks run). Nothing on the game screens changes.

**Stored data:** `ranked_1v1_games` gains `pre`, `judged`, `fair_at`, `server_wait` (two partial indexes); new table `fairplay_duel` (deleted with the account, moved with a guest's file).

**Checks changed (old → new):** `fairplay-duel.test.ts`'s summary takes the new check shape (near-best counted); `account-data.test.ts` pins the new columns and table. New: core `duel-fairplay.test.ts`, server `fairplay-duel-detection.test.ts`, two e2e tests in `fairplay.spec.ts` (two real browsers score a game alike; a cheating account flagged and shown on the review page). No guard test edited.

**Ran locally:** typecheck; the unit suite (CI's first job: green but `faq.test.ts`, renamed by the Handbook's merge mid-run); e2e `fairplay.spec.ts` and `ranked-1v1.spec.ts`, both projects.

**For the director/Eric:** the engine server's 1 v 1 share is tiny at 5 searches a move; checking every game on it would cost about 4.5¢ a game side. Refit `honest`, `cheat` and `expect` from real cleared players once there are some. Decision: `docs/decisions/2026-12-01-duel-detection.md`.
