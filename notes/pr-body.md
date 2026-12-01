Ranked 1 v 1 cheat detection (Eric, Dec 1: "1v1 is exactly where we need the biggest scrutiny"), v1 + v2 in one review cycle. **Lane: full** (fair play, stored data): `full-e2e`, an independent review, delta re-reviews. A flag is a review (rank held, a person decides), never a ban.

**The honest numbers first** (`reports/fairplay-duel.md`; held out = Stockfish's limited strength, a different model of people than Maia, which scores them; 600 people a kind, 3,000 steady)
| Held-out honest player | Reviewed per 1,000 | At watch |
| --- | --- | --- |
| Steady, 1500 to 2100, settled and new (30 games): the bars are set on this | **10.7** (worst kind 15) | 50 to 202 |
| Improving 1300 to 1800 in 50 games / 1500 to 1800 in 100 (100 games) | 225 / 85 | 857 / 597 |
| Returning at 1800 to an account settled at 1400 | 133 | 597 |
| Settled at 2400 / 2700 (past Maia's range: a watch only) | 8 / 0 | 440 / 913 |
People drawn from Maia read 0, which is circular (Maia scoring its own picks), so it's listed last and never as the honest number.

**Engine users at that setting** (fast path 11 for one game, 15 for two; the games' bars 18/20 unchanged; 100 a type)
| | After game 1 | 2 | 5 | 30 |
| --- | --- | --- | --- | --- |
| Every move, settled 1200 / 1500 / 1800 / 2100 | 61% / 52% / 41% / 25% | 95% / 91% / 70% / 53% | 99-100% | 100% |
| Every move, a new account / settled 2400 (watch only: 100% at watch) | 18% / 0% | 58% / 0% | 99% / 0% | 100% / 0% |
| Critical moments only / when their own move is a mistake (1500) | 13% / 14% | 32% / 41% | 84% / 95% | 100% |
| 30% of moves (1200 to 2100) / 40% / 2nd or 3rd choice (1500) | 0% | 0% | 0-2% | 2-9% / 51% / 7% |
- Climbers (100 games): slow (1200 to about 2000 at 20-40%) 11% reviewed, after +455; 86% at watch. Fast (60%) 100%, after +41.
- **At 5 per 1,000** (fast 12/16, games 20/22; held out 4.3): every move after game 1 53% / 42% / 31% / 15% at 1200-2100, new 13%; within 5 97% or more; 40% within 30 31%; critical moments within 5 81%; slow climbers 4%. Eric's call.

**The v2 review's fixes** (each with a test that fails without it)
- **V1** the look-back and the climb's points raise a watch only and show on the case page, never a review alone. **V2** past Maia's range (rating + 2 deviations past 2500): a watch only (`hi` on the side), not raised bars: Maia has no people there to set one on; cost: engine users settled past ~2380 are never reviewed by detection (reports still are). **V3** the report, decision and this body lead with the held-out rows; bars retuned (10/14 gave 19.7 per 1,000 held out).
- **S1** a game waiting for its prices (new, or one the engine server just checked) holds the level: no drop to none, no "release" note. **S2** after a person's decision the level is at least the top of their rating then. **S3** the look-back asks each side once a decision, again only when its level moves 50+ (`human.back.move`); the pricing list reads `human_wait` 1 own prices, 2 look-back, 3 failed. **S4** the program posts a failed pricing (`hf`/`hbf`), listed last. **S5** no climb or results points when the newest game is anchored below their rating's top. Nits: the settings comment, the report's opponent line.
- Handbook, Chess first: "We know how real players at every level play, from millions of games. Play that falls far outside that, in one game or over many, is flagged automatically, and a person reviews each one." (280 words, the cap kept). Privacy line unchanged.

**v1 + v2 as before:** both devices score each game (a player's moves from the other's device), our residents' program scores games against residents, the engine server takes disputed, missing and suspicious sides in core's order; every settled side is priced by Maia-3 on our residents' host at who they were going in (the anchor), read as a mixture with critical moments. Delta review fixes D1, D2, S-a to S-c, N-a to N-c stand.

**Stored data:** `ranked_1v1_games.human_wait` (index now `(human_wait, ended_at)`, renamed `ranked_1v1_games_pricing`); `fairplay_duel_trail`; the side's check JSON adds `hi`, `hf`, `hbf` to v2's `L`, `A`, `h`, `hb`, `hbL`.

**Checks changed (old → new):** core: the look-back test "is a review" → "is a watch, never a review alone"; "results and a climb never flag alone" gives its games levels at their rating (not anchored). Server: N3 prices the server's moves before the note; D1 expects her on the tab until the server's moves are priced. `handbook.test.ts` claims the new line. New: V1 (look-back, climb points), V2 (core, server), S1-S5. No guard test edited.

**Ran:** typecheck; core and server unit suites (server 1,795 passing); `handbook.test.ts`; e2e `fairplay.spec.ts` (8 passed, 3 skipped by design); the sim at the setting plus the 5-per-1,000 line.
