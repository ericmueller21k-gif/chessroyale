Ranked 1 v 1 now has automatic cheat detection (Eric, Dec 1: "1v1 is exactly where we need the biggest scrutiny"), with the review's fix round and a one-game fast path (Eric, Dec 1: "A cheater using every engine move should be flagged in about 25 moves, not 10 games"). **Lane: full** (fair play, stored data): `full-e2e`, an independent review (done: `review/duel-detection`) and a delta re-review.

**How games are checked**
- **Between two people, both devices**, once a ranked game ends: each app scores the plies after the book with the judge's own job (top 8 at 250k nodes and the pick) on its own engine and posts the raw numbers (`POST /api/1v1/judge`, which answers only `{ settled }`). A player's moves come from the other player's device; their own device's numbers check them (the engine is deterministic: an honest pair matches exactly).
  - **Agreed** counts. **One device alone** (their own never sent it) counts toward a watch only, at most 6 evidence a game: never a review. **Disputed** (their own device differs) is evidence against them: tier 0 for the engine server, and disputes against 2 different opponents are a watch. **Two accounts on one device**: every ply disputed, tier 0. **Missing**: the server.
- **Against a resident, our residents' program** scores the person's moves (`scripts/residents/judge.ts`: same job, same WebAssembly build, its own Stockfish process; `GET/POST /api/admin/residents/judge`). Ours, so agreed; the person's device isn't asked. About 0.4 s a ply, 10-20 s of one vCPU a game: at most $0.0004 a game, $0.20-0.40 a day per 1,000 games on the host it already runs on. Unscored after 24 h: the engine server. Between two residents nothing is checked.
- **The engine server** takes disputed, shared, missing and suspicious sides in tiers kept on the row (`server_wait` = tier + 1): 0 reported (first), disputed, shared, a player at watch, a verdict's asks; 1 upsets; 2 new or fast-rising accounts; 3 the rest. At most 250 of fair play's 500 daily searches. A check cut short keeps its moves beside the devices' (which stand until it's done); a position it keeps failing on is passed over, and after 3 failures (counted only when the server answered another side that run) the side stops waiting.
- **Settling** runs until 400 of D1's queries a run (not 10 games); the daily digest has a 1 v 1 line (flags, games waiting to settle, the server's queue by tier) with ⚠️ when the oldest game waits 6 h past its time.

**Signals and the score** (core `duel-fairplay.ts`, `FAIRPLAY.duel`)
- **Over the games** (as before): each counted move near the engine's best, good or a mistake, against an honest player of the strength the player's other games show; the strongest run of the newest 5+ games; accuracy, results and an unexplained rise add points but never flag alone. Review at evidence 12 and score 14.
- **The fast path** (new): one game's evidence over its agreed counted moves (12+) of **11** or more, or the newest two in a row **15**: a review at once. Each game is measured against an honest player at the top of the rating the account had going in (rating + 2 deviations: a new account reads as a 2200), so a strong player needs more.
- A review reads only agreed moves (both devices, the residents' program, the server). A flag that would rest on one device's or unscored moves sends those games to the server first (tier 0) and the player to watch; once confirmed, it flags.
- Clock use isn't scored. Never a ban or the pool: a review, the rank held, a person decides. A level that falls back to none while the case still holds them leaves a note for a person.

**The sim** (`reports/fairplay-duel.md`; 500 honest players a kind, 250 engine users a type, 30 games each; real-length games, about 24 counted moves)
| Engine every move | After game 1 | 2 | 3 | Median games (before: 5) |
| --- | --- | --- | --- | --- |
| Settled at 1200 | 26% | 64% | 79% | 2 |
| Settled at 1500 | 20% | 50% | 68% | 3 |
| Settled at 1800 | 13% | 37% | 52% | 3 |
| Settled at 2100 | 7% | 29% | 42% | 4 |
| Settled at 2400 | 3% | 16% | 25% | 5 |
| A brand-new account | 6% | 32% | 44% | 4 |

- **Honest players reviewed within 30 games, per 1,000:** people **1.1** (before 0.2; worst kind 10, a 2700-strength newcomer); held out (the honest model fitted on the other half) 0.3; the mix with missing plies, one device alone and games up to 36 counted moves 1.2. With Maia's likeliest move every time (a stress case no person plays): 16.7 (before 2.4; worst kind 140, Maia 2400).
- **Not "most cases after game 1".** One game carries about 6 evidence for an engine user and an honest strong player's best games reach 8-14: the judge's numbers say about 0.3 nats a move. Bars 10/14 would give about a third after game 1 at 1500 for 2.3 honest people per 1,000; 8/12 about half for 24 per 1,000 (one line in settings, Eric's call). The lever is what an honest player at that rating would play in *this* position (a human model per position, e.g. Maia's move chances): up to 3× the information in the sim (an upper bound). Not built here.
- Engine on 20-40% of moves, or its 2nd/3rd choices: not caught (as before).

**Admin:** the `1v1` tab adds the fast path's best game against its bar, evidence on agreed moves and disputes; a case page shows who checked each game (both devices, our residents' program, the engine server and its moves so far), a shared device, and marks moves one device sent alone. The reviewer's brief (`docs/fairplay-reviewer.md`) reads the new fields. **Players:** nothing on the game screens changes; against a resident the app no longer scores anything.

**Stored data:** `ranked_1v1_games` gains `pre`, `judged`, `fair_at`, `server_wait` (now the tier + 1; partial indexes `ranked_1v1_games_settle` and `ranked_1v1_games_wait (server_wait, ended_at)`); the side's check JSON gains `u` (alone plies), `sd`, `p` (the server's partial), `f` (failures), `t` (tier). New table `fairplay_duel` (deleted with the account, moved with a guest's file). Not merged yet, so the index changed in place.

**Checks changed (old → new):**
- core `duel-fairplay.test.ts` "never from one game, nor fewer than minGames solid ones" → "over the games: never fewer than minGames solid ones (one game, or two, flag only through the fast path)": the same checks with the fast path's bars set out of the way (one game now can flag, by design).
- server `fairplay-duel-detection.test.ts`: the post's answer `{ kept: 0, settled: true }` and `{ dropped: 1 }` → `toEqual({ ok: true, settled })` (N2); "a person's Clear": the game after the Clear "too few to flag again, still cleared" → "only it is read since the Clear (games 1), and it flags through the fast path" (the games before still never count).
- server `fairplay-duel.test.ts` "cut short": the case page's check `{ done: false, moves: [{ ply: 8 }] }` → `{ done: false, moves: [], serverSoFar: 1 }` (S1: the server's partial moves wait beside the devices' check).
- e2e `fairplay.spec.ts` "a cheating account's checked games put it in review" → "a cheating account's games, posted by both devices, put it in review on their own" (N1): rows inserted unsettled and both pages post through `/api/1v1/judge`; the case raised by detection itself before any press; the tab's row also shows "one game: …". No guard test edited.
- New: core fast path (crossing and not, a strong player's best game, rating-relative strength, a short game, forced/only/book/decided moves, two in a row, alone moves, missing plies), M1/M2, tier 0; server M1, M2, M3 (residents' list, post, wait, two residents), S1, S2, S3, S4 (budget, digest), S5, N3.

**Ran locally:** typecheck; the core and server unit suites (2,315 tests); e2e `fairplay.spec.ts`'s two 1 v 1 tests, both passing (desktop: both skip the phone project by design); the sim (above).

**For the director/Eric:** the bars are Eric's call if he wants faster at more reviews (numbers above). Refit `honest`, `cheat` and `expect` from real cleared players once there are some. Decision: `docs/decisions/2026-12-01-duel-detection.md`.
