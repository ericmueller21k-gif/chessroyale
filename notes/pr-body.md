Ranked 1 v 1 cheat detection (Eric, Dec 1: "1v1 is exactly where we need the biggest scrutiny"), v1 + v2 in one review cycle. **Lane: full** (fair play, stored data): `full-e2e`, an independent review, delta re-reviews. A flag is a review (rank held, a person decides), never a ban.

**The honest numbers first** (`reports/fairplay-duel.md`; held out = Stockfish's limited strength, a different model of people than Maia, which scores them; 600 people a kind; people drawn from Maia read 0, which is circular, so they're listed last and never as the honest number)
| Held-out honest player | Reviewed per 1,000 (before this round) | At watch (before, where it moved) |
| --- | --- | --- |
| Steady, 1500 to 2100, settled and new (30 games): the bars are set on this | **9.0** (10.7), worst kind 13.3 | 50 to 202 |
| Improving 1300 to 1800 in 50 games / 1500 to 1800 in 100 (100 games) | **35** (225) / **77** (85) | 857 / 597 |
| Returning at 1800 to an account settled at 1400 | **83** (133) | 597 |
| Settled at 2400 / 2700 (past Maia's range: one game's bars only) | 5 (8) / 0 (0) | 85 (440) / 47 (913) |
| New accounts seeded from other modes at 2000 / 2200 / 2400, playing at 2100 / 2400 / 2700 | 7 / 13 / 10 | 140 / 180 / 72 |

**Engine users** (fast path 11 for one game, 15 for two, 16 for one game past Maia's range; the games' bars 18/20; 100 a type)
| | After game 1 | 2 | 5 | 30 |
| --- | --- | --- | --- | --- |
| Every move, settled 1200 / 1500 / 1800 / 2100 | 63% / 52% / 44% / 19% | 94% / 84% / 82% / 55% | 100% | 100% |
| Every move, a new account / seeded at 1900 / seeded at 2100 | 18% / 8% / 16% | 62% / 38% / 35% | 97% / 87% / 52% | 100% / 91% / 55% |
| Every move, settled 2400 (past the range; 37% at watch within 5) | 3% | 3% | 6% | 13% |
| Critical moments only / when their own move is a mistake (1500) | 14% / 10% | 36% / 41% | 85% / 92% | 100% |
- Part-timers (1500 unless said): 30% of moves (1200 to 2100) 0-2% within 30; 40% 25% within 30 (51% before); 20% 1%; the engine's 2nd or 3rd choice 1%.
- Climbers (100 games): slow (1200 to about 2000 at 20-40%) 1% reviewed (11% before), 84% at watch; fast (60%) 100%, after +45.
- **At 5 per 1,000** (fast 12/16, games 20/22; held out 3.7): every move after game 1 56% / 45% / 35% / 15% at 1200-2100, new 13%; within 5 95% or more; 40% within 30 14%; critical moments within 5 77%.

**The delta review's fixes** (each with a test that fails without it; revert-probed)
- **N1** past Maia's range is decided with a settled deviation (`RANKED_1V1.rating.minRd`), the level unchanged: a new account seeded high was out of a review's reach from its first game. **N4** the decision floor never sits above the top of their rating now. **N3** a failed pricing doesn't hold the level (and a failed post re-levels the player at once); the hold applies only to a level kept after the case's last decision.
- **N2** Handbook, Chess first: "Play that falls far outside that, in one game or over many, is flagged for review automatically." (the cap kept).
- **Honest improvers and returning players (the director's call):** an anchored game counts toward a watch only, and accuracy and results points raise a watch only (a review rests on the move evidence alone). Recorded in the v2 decision note.
- **Past Maia's range:** a review from one game of 16+ agreed evidence (`fast.above`), a watch from one game of 11+, never the games' bars. Nits: `reviewAll` reads the evidence's points alone; `DUEL_ABOUT` and `docs/fairplay-reviewer.md` on the floor, new accounts, anchored games; the decision's "no people there" sentence replaced by the data.

**Earlier rounds stand:** V1 (the look-back and the climb raise a watch only), S1-S5 (the held level, the decision floor, the look-back asked once, failed pricing listed last, no climb or results points when anchored), D1, D2, S-a to S-c, N-a to N-c. Both devices score each game, our residents' program scores games against residents, the engine server takes disputed, missing and suspicious sides in core's order; every settled side is priced by Maia-3 on our residents' host at who they were going in.

**Stored data:** nothing new this round (`ranked_1v1_games.human_wait` and its index `ranked_1v1_games_pricing`, `fairplay_duel_trail`, and the side's `L`, `A`, `h`, `hb`, `hbL`, `hi`, `hf`, `hbf` as before; `hi` on sides settled before keeps its old reading). The verdict's signals add `anchoredGames`.

**Checks changed (old → new):** core "past Maia's range (V2): one game or many give a watch only" → "one game's bars only: a review from fast.above, a watch from fast.one, never the games' bars" (one engine game there is now a review); server "V2: … is a watch, never a review" → "one game reviews from fast.above; a new account seeded high isn't past it (N1)"; `handbook.test.ts` claims the new line. New: N1 (core anchor, core level, server), N3 (two, server), N4 (core), anchored games and accuracy/results toward a watch only (core). No guard test edited.

**Ran:** typecheck; core and server unit suites (2,349 passing); `handbook.test.ts`; e2e `fairplay.spec.ts` (8 passed, 3 skipped by design); the sim at the setting plus the 5-per-1,000 line.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuLhB9v1GMZgZjvvuT
