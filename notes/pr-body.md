1 v 1 fair play, simplified (Fable's fresh look and the #1126 review; brief `notes/briefs/duel-detection-simplify.md`). FULL lane.

**Honest players, held out** (per 1,000 reviewed within their career, 95% range; `reports/fairplay-duel.md`, one run, seed 1201):
- Steady 1500 to 2100, settled and new: **6.7 (4.3 to 10.3)**; worst kind 10.0. Improving 1300 to 1800: 28.3 (17.8 to 44.9); 1500 to 1800: 71.7 (53.6 to 95.1); returning 1800 on 1400: 75.0 (56.5 to 98.9); seeded 2000 playing 2100: 5.0 (1.7 to 14.6).
- Past Maia's range: 2400 1.7, 2500 3.3, 2600 0, 2700 6.7, 2800 0, **2900 (new) 6.7 (2.6 to 17.0)**; new accounts seeded 2200 to 2500: 11.7 to 18.3.
- **New: engine-checked preparation** (the engine's move for the first 8 moves after the book, every game): **753 at 2100, 107 at 2600**. It was read this way before too; the fix (repeats of the same position and move) needs real openings, so it's the next job's first test.
- Before this PR the sim capped Stockfish's people at 2600, so its "2800" settled at 2696: the top rows were optimistic.

**Engine users:** every move, after game 1: 1200 63%, 1500 47%, 1800 37%, 2100 27% (main 64/49/38/28); within 5: 99 to 100%. Past the range within 5 / 10: 2400 90/99%, 2500 75/100%, 2600 62/99%, 2700 44/86%; on the devices alone (the floor) 80, 67, 53, 35% within 5. 40% of moves at 1500: 42% within 30 (main 24%).

**What changed**
1. No side left alone: our residents' program scores every ply two devices didn't agree on (one never posted, a difference, two builds, one device for both accounts), on the same build; a device whose numbers differ from ours on that build lied, charged to its owner only. Devices post `{ app, engine }`; two builds are a missing check, never a dispute. Removed: `aloneCap`, `disputeTie`, charging both, `serverFirst`, projected evidence.
2. Removed what changed nothing: accuracy, results and climb points (facts on the case page; one watch bar, one review bar), the look-back and its pricing pipeline, `cheatServer`. **Shown: with 3 and 4 off, the sim reproduces main exactly** (held-out 9.0, worst 15.0, watch 133.0; every engine row to the person).
3. The deep check moves to the residents' host: one search a position over 8 moves (played, judge's best, Maia's 5%+), Maia's prices in the same pass. 7.6 s a search measured, ~$0.003 a side against ~0.9¢ on the engine server; ~276 sides a day at 500 players, ~12 vCPU-hours ($0.84). `deepFirst` tier 1, newest only, once a watch. A deep-read game is read twice; the higher level stands (S4).
4. Unscored moves: in the 19% of positions whose judge's top 8 are all sound, Maia put 13% on moves the judge never scored. The program now scores those (2%+) with the judge's search. Leaving the plies out instead cost a third of the 1800+ first-game catch.
5. Page switches per move recorded (case page only; privacy page names them). Mistakes against Maia's expectation measured: they don't separate (second choice 4% below the held-out 1st percentile), so they're a fact, not scored.
6. Bars past the range: a start and a step per game, every run length, plus an allowance of 0.7 a game per 100 rating past 2600 (honest evidence grows 0.44 a game per 100). The in-range bars are unchanged.

**Player-visible:** one line on the privacy page (page switches). Nothing on game screens.
**Stored data:** new column `ranked_1v1_games.away`; `checked` gains `x`, `dm`/`dh`/`dat`, `n.ours`; `judged` gains `r`, `v`, `a`. Old rows read as before; one device's old `u` plies are left out.
**Checks changed:** core `duel-fairplay.test.ts` (points, look-back, `cheatServer`, alone/serverFirst tests replaced by evidence-only, deep read, start+step and allowance, surplus fixture, full-top, mistakes, page switches); server `fairplay-duel-detection.test.ts` rewritten (builds, lies, program scoring, deep list/post/failures/press/tier 1), `fairplay-duel.test.ts` (engine-server groups → the deep group and the judge's build), `residents-human.test.ts` (scoring unscored moves), `account-data.test.ts` (+`away`); e2e `fairplay.spec.ts` (posts carry the build; counts and texts).
**Proved:** typecheck; core, server and chess unit tests; `e2e/fairplay.spec.ts` (8 passed, 3 skipped); one full sim run (34 min) plus paired group runs.
**Eric:** the residents' host needs `standard-3` (2 vCPU) once 1 v 1 has a few hundred daily players.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuT4Qj1n8yT3cMVn5U
