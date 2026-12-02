## HunChess AntiCheat: Fable's first change (an anchored 1 v 1 game read for a review at the top of the rating), and the pool sim at the shipped bars

Eric asked for Fable's look at the whole of HunChess AntiCheat (`review.md` on `review/fable-anticheat-whole`) and OK'd going on with
the AntiCheat work (Dec 2: "keep investing in the anti-cheat until it's more polished, as long as it keeps finding improvements"). This is
its first change, point 5 (with 1.2), and its 4.1 measured. Brief: `notes/briefs/anticheat-fable-first.md`. **Full lane** (fair play,
the residents' protocol's optional fields, stored side JSON; no schema change). Nothing tuned: the bars are main's.

### 1. The pool sim at the shipped bars (no code change; `reports/anticheat-pool.md`)

It last ran at 8edb640 on 11 / 15 / 20 with no 2nd/3rd review. Rerun at main 73cda60 (8 / 11 / 14, the 2nd/3rd review at 20, the lock at
2 times = 16 / 22 / 28) on GitHub's runners (batch 46928704276), same seeds; shipped rules (theory skipped):

| | 8edb640 | main 73cda60 |
| --- | --- | --- |
| Honest players pooled per 1,000 | 1.6 | **28.6** (455 of 15,888) |
| Honest locked, sent to a person | 0, 0 | **0**, 5 (each pooled twice within 90 days) |
| Released: median pool games (days) | 30 (6) | 30 (6); 251 still pooled at day 21 |
| Prepared players: pooled per 1,000 / locked at 2× without the theory skip | 0.0 / 2 of 525 | 9.5 / **128 of 525** |
| Pooled engine users still cheating there who were locked | 74% (9 games) | 84% (8 games) |

- The sim's honest people are Stockfish at a reduced skill, which the real-games report found far more engine-like than real players;
  on real players the same bars reviewed 0 of 236 at random, 0 of 51 improvers, 0 of 108 new accounts. So 28.6 is the sim's people's
  rate, an upper bound for real players (the 1 v 1 sim's steady 67 per 1,000 is the same effect).
- **`lockTimes` 2 holds:** no honest player (prepared aside) locked at 2× or 1.5×; 2 at 1×. Prepared players are kept out of the
  lock by the theory skip; without it 2× holds 128 of 525 (Fable estimated 64), 2.5× 22, 3× 2 (the open engine-preparation item).

### 2. Fable's point 5: an anchored game read for a review at the top of the rating

**What changed.** A game anchored below the top of the player's rating (their rating 50 games before holds its level down) counted
toward a watch only. Now a review reads it at the top of their rating, as everyone else's games are read; the watch keeps the
anchored level. Past Maia's range at the top, the bars past the range read it for a review; the 2nd/3rd check's review the same.
- anticheat: `duelReviewTop`, `duelReviewRatios`; a move's `humanTop`, a game's `top`/`topAbove`; the run, the fast path (one game and
  two in a row), the past-the-range runs and the 2nd/3rd review read the review's ratios. The reason line says how anchored games are read.
- server: a settled side that's anchored keeps `T` (`Thi` past the range); the pricing list asks for it twice (at `L`, then `T`), the POST
  at `T` is kept as `ht`; the deep check's list names `top` and its `topPrices` are kept as `dht`. The level holds while top prices wait.
- residents: the deep check prices its group at `top` too (`scripts/residents/deep-check.ts`). The human pricing program is unchanged
  (it prices whatever level it's asked). The residents' host follows `main`'s deploys.
- sims: anchored games priced at the top (`DUEL_NOTOP=1` = before, for paired runs); a 1 v 1 sim kind that climbs 1500 → 1800 as a
  person over 50 games, then the engine every move from game 61 (Fable's probe as a career).

**Numbers, before → after.**
- **Fable's probe** (a test now): ten games of the judge's best, 1700 now, 1500 fifty games back: **watch → review** (evidence 118 for
  the watch; for the review 0 → 105, one game 10.5 against the bar of 8).
- **Real improvers, already measured:** the first real-games run read everyone at the top of their rating (rating + 120, no anchor) and
  reviewed **0 of 51** who climbed 150+; the #1155 re-read reviewed **0 of 103** improvers read with no anchor (and with Maia's prices at
  the lower anchored level, which reads them more engine-like). That is this change's read.
- **The 1 v 1 sim** (400 30 on 40 runners; paired on the same draws: batch 46932101083 with `DUEL_NOTOP=1`, 46932075753 without):

| | Before | After |
| --- | --- | --- |
| Climbs 1500 → 1800 as a person, then the engine every move: reviewed within 1 / 3 / 10 engine games | 34% / 49% / 50% | 63% / 100% / 100% |
| Slow climber (engine 20% → 40% of moves): reviewed within 100 games | 4.5% (after +95) | 76% (after +453) |
| Engine on 40% of moves at 1500 / 2100, within 30 games | 75% / 48% | 93% / 54% |
| Engine on 30% of moves at 1200 / 1500, within 30 games | 28% / 26% | 42% / 32% |
| The engine's 2nd or 3rd choice every move, within 30 | 51% | 67% |
| Held-out steady people reviewed per 1,000 within 30 games | 67.0 | 67.0 |
| Held-out improving 1300 → 1800 in 50 / 1500 → 1800 in 100, per 1,000 within 100 games | 243.8 / 415.0 | **590.0** / 453.8 |
| Held-out returning (1800 on an account at 1400), per 1,000 | 306.3 | 353.8 |
| Maia people improving fast 1300 → 1800 (stress), per 1,000 | 1.3 | 2.5 |

- **The pool sim** with the change (batch 46931007849): honest pooled 28.6 → 28.4 per 1,000; improvers 32.6 → 38.9, returning 45.8 →
  51.6 (each within the other's range); none locked at 2×; engine users on 40% of moves pooled 19% → 31%.
- **The trade-off:** the change catches the climb-then-engine case Fable found and most slow climbers, and costs the sim's
  held-out fast improvers 244 → 590 per 1,000 reviewed over 100 games (a review pools them; the pool releases them after about 30
  games). Real improvers read this way: 0 of 51 and 0 of 103. Cost: a second Maia pricing for anchored sides, one more Maia call a ply
  in an anchored side's deep check.

### 3. Written down (area page open items, not built)

Fable 1.1 (a slow total over all games, results as evidence), 1.3 (past 2380, deep-check every game), 1.4 (a new account on a pooled
account's cookie or network), 1.5 (Squads partner clicks), 1.6 (re-score a share of agreed games), 2 (pooled N days with no lock goes to
a person first), 3 (timing, hard finds, disputes and 1 v 1 device agreement as complexity to cut; results as evidence; resident engine
users as a live catch rate), 4.5, 4.6. And one found here: the server anchors a pool game against the live rating, the pool sim against
the rating when pooled.

### Checks

- `npm run typecheck`; `npx vitest run packages/anticheat packages/core packages/server`: 162 files, 2,595 tests pass. e2e: the PR's run
  (anticheat and server sources are a shared foundation, so it runs everything).
- **Changed (old → new):** anticheat `duel-fairplay.test.ts`, "a game anchored below who they are now counts toward a watch only, one game
  or many" → "…, not yet priced at the top of their rating, counts toward a watch only…" (same games, same levels); its reason line
  `…: they count toward a watch only` → `…for a watch, held down… A review reads them at the top of their rating, as everyone's games are
  read; 8 not priced there yet.`
- **Added:** anticheat "an anchored game's review at the top of their rating" (5: Fable's probe, which fails on main's code; the deep
  check's read; an honest improver unchanged, which passes on both; past Maia's range at the top; the 2nd/3rd review); server
  `fairplay-duel-detection.test.ts` "Fable's point 5" (priced twice, kept apart, a watch then a review, the deep check's `top`);
  `fairplay-duel.test.ts` the deep check's second pricing (and `topPrices` absent when not asked).
- **Removed:** none.

Decision: `docs/decisions/2026-12-02-anticheat-anchored-review.md`. Area page: `docs/areas/fairplay.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvw7eYCAnsHDUwxzYX
