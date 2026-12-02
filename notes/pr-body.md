1 v 1 fair play, simplified (Fable's fresh look and the #1126 review; brief `notes/briefs/duel-detection-simplify.md`), with the independent review's fixes (`review/duel-detection-simplify`; decision `docs/decisions/2026-12-01-duel-detection-simplify-review.md`). FULL lane.

**Honest players, held out** (per 1,000 reviewed within their career, 95% range; **two draws pooled**, seeds 1201 and 1202, 1,200 held-out people a kind; `reports/fairplay-duel.md`):
- Steady 1500 to 2100, settled and new: **6.0 (4.3 to 8.3)**, worst kind 8.3 (main, one draw: 9.0). Improving 1300 to 1800: 24.2 (16.9 to 34.5); 1500 to 1800: 48.3 (37.6 to 62.0); returning 1800 on 1400: 58.3 (46.4 to 73.1); seeded 2000 playing 2100: 4.2 (1.8 to 9.7).
- Past Maia's range: 2400 0.8, 2500 2.5, 2600 0.8, 2700 6.7, 2800 3.3, **2900 9.2 (5.1 to 16.3)**; new accounts seeded 2200 / 2400 / 2500 playing 2400 / 2700 / 2800: 8.3 / 15.0 / **20.0 (13.5 to 29.6)**. All together 16.9 (14.8 to 19.4).
- Engine-checked preparation (8 engine moves after the book, every game): 2100 661 (634 to 687), 2600 103 (87 to 121). The theory PR takes this on.
- **S2, the same careers with the higher read kept within the range** (what this PR first did): improving 1300 to 1800 35.0, 1500 to 1800 65.8, returning 82.5, prep 769, steady 1800 10.8. Replacing costs engine users at critical moments 81% → 75% within 5 games and on 40% of moves at 1500 38% → 35% within 30; every other row is the same.

**Engine users** (pooled): every move, after game 1: 1200 63%, 1500 53%, 1800 38%, 2100 26%; within 5: 99 to 100%. Part-time 40% at 1500: 35% within 30. Past the range, within 5 / 10 (main in brackets): seeded 2300 45% / 85% [65 / 99]; 2400 82 / 100 [77 / 99]; 2500 78 / 100 [70 / 100]; 2600 64 / 99 [75 / 100]; 2700 45 / 89 [73 / 98]; floor within 5: 75, 69, 54, 35%. **S4, the catch lost against main:** seeded 2300 and 2600 to 2700 within 5 (20 to 28 points at 2300 and 2700), within 10 seeded 2300 by 14 and 2700 by 9. That's the drift allowance on the newest game's rating, which keeps honest new accounts seeded 2500 playing 2800 at 20 here (the review's probe: 25 on the newest game's rating, 55 on the oldest's, 275 with no drift).

**What changed**
1. No side left alone: our residents' program scores every ply two devices didn't agree on, on the same build. Devices post `{ app, engine }`; two builds are a missing check, never a dispute.
2. The evidence alone decides (accuracy, results, climb, the look-back and `cheatServer` removed; facts on the case page).
3. The deep check on the residents' host: one search a position over 8 moves, Maia's prices in the same pass (~$0.003 a side). **Within Maia's range its read replaces the devices' for the games it read (S2); past it the higher read stands.**
4. Unscored moves: where the judge's top 8 are all sound, Maia's 2%+ moves are scored by the judge's search first.
5. Page switches per move recorded (case page only; the privacy page names them).
6. Bars past the range: a start and a step per game, plus 0.7 a game per 100 rating past 2600 (newest game's rating: S4).

**The review's fixes:** M1, the pricing loop reads a deep side whenever a pass priced nothing (a side Maia can't price no longer stops the deep check), and a refused deep post is re-posted as failed. S1, a device's numbers that differ from ours are never a watch (`disputeWatch` off); the case page shows them with each device's app version (N1, kept on the side). S3, every honest number is two pooled draws. S5, at launch every side waits at tier 2: about 2,000 a day at 500 players, 84 vCPU-hours (~$6) a day, about 4 vCPUs to read them all, while one reads ~570. So a tier 2 or 3 wait now ends 3 days after its game (`deep.waitDays`); tiers 0 and 1 always come first. N2, the case page's press sends 1 v 1 games without the engine server.

**Player-visible:** one line on the privacy page (page switches). Nothing on game screens.
**Stored data:** new column `ranked_1v1_games.away`; `checked` gains `x`, `a`, `dm`/`dh`/`dat`, `n.ours`; `judged` gains `r`, `v`, `a`. Old rows read as before.
**Checks changed:** core `duel-fairplay.test.ts` (evidence-only, deep read, start+step, surplus, full-top, mistakes, page switches; lies never a watch while off, the switch still works; S2 replace vs higher); server `fairplay-duel-detection.test.ts` (builds, lies with app versions and no watch, program scoring, the deep list/failures/press/tier 1, S2's in-range read, S5's ended waits, N2), `fairplay-duel.test.ts`, `residents-human.test.ts` (unscored moves; the pass, M1), `account-data.test.ts` (+`away`); e2e `fairplay.spec.ts`. Each review fix's test fails without it.
**Proved:** typecheck; core, server and chess unit tests; one pooled sim run (two draws, 81 min).
**Eric:** at launch the deep check reads tiers 0 and 1 and what one vCPU allows of tier 2; reading every new account's games then would take about 4 vCPUs (~$6 a day at 500 players).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvRbcncHqbkVok99SF
