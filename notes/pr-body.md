## #1157's fix round (the review on `review/anticheat-anchored-review`: no must, five shoulds, five nits)

Full lane. Brief: `notes/briefs/fable-anchor-fixes-and-slow-total.md`. Players see nothing new. Each code fix has a test that fails
without it (each line was reverted alone and its test run).

| Finding | What it became |
| --- | --- |
| **S1** a deep read with no prices at the top wipes the game's review read | A deep read of an anchored side that doesn't price every ply it scored at the review level is refused (400). The program posts a refused read as failed; after `deep.failTries` the devices' read stands. |
| **S2** the lock for a pooled climber rests on `T`, untested | The director's call, done: a pool game is anchored against the record when pooled (the side's `R`, core's `record`), as the pool sim reads it. Two server tests: a pooled player whose rating rose is locked on her level's prices alone, and one pooled while anchored is priced at the top of the pooled record. The decision and the area page say what main did (it never read such a game for a review), and the open item is gone. |
| **S3** the review level jumps with a wide deviation | `duelReviewTop` reads a settled deviation, the level where the game stops being anchored. Rated 1,700 with a deviation of 150 and a climb of 200: a review at 1,820, was 2,000. |
| **S4** the real improver evidence carries over in part | The pool sim has the steep kind (500 points in 50 games): one batch run, 46944142496. The costs are named in the decision. Mixed speeds under one rating is an open item (Lichess keeps a rating a speed, so it isn't one read). **The 350+ cut of real improvers is still running** (a real-games batch shared with the slow total, run 46959373859); it lands as a follow-up commit here. |
| **S5** two unguarded lines | Tests: the pricing list still asks for the top once every side has its level's prices, and two anchored games in a row over the two-game bar at the top are a review. |
| **N1** | "Not priced there yet" counts only games that kept a review level. |
| **N2** | `HumanWork.deep` carries `topPrices`; a test of the loop's post. |
| **N3** | The case page names both levels of an anchored game and says each move's "a person plays it" is the watch level's. The tab's explanation no longer says an anchored game counts toward a watch only. |
| **N4** | Tests pin the hold while the top's prices wait, and that prices taken at another level aren't read. |
| **N5** | The comments and the area page say what the code does past the range. |

### Numbers

- **The pool sim with steep improvers** (6,000 players, 21 days, 3 seeds; `reports/anticheat-pool.md`): 36.2 per 1,000 of them pooled
  (19 of 525; 95% range 23.3 to 55.8), against 33.8 for improvers at 300 in 60 and 25.2 for steady settled players. None locked,
  none pooled twice; 6 released after a median 29 pool games, 13 still pooled at day 21.
- The shipped rules in the same run: honest players pooled 27.4 per 1,000 (28.4 before), none locked at 2 times or 1.5 times the
  bars (8 of 15,888 at the bars themselves), 7 sent to a person on a second pooling.
- These are the sim's people, who read more like an engine than real players do: an upper bound.

### What this change costs, said plainly (the decision's S4)

- A steep climber is read for a review at the top of a rating that trails them. The 1 v 1 sim's steep kind is reviewed 590 per 1,000
  within 100 games (244 before #1157).
- A falsely pooled steep climber loses the pool games' climb at the release, and a second pooling within 90 days goes to a person.
- Prepared players pooled 9.5 → 17.1 per 1,000 with the anchored review; honest players locked at 1 times the bars 2 → 8.

### Checks changed (old → new)

- anticheat `duel-fairplay.test.ts`, "a game anchored below who they are now…": the games now carry `top: 1920` (the text "8 not
  priced there yet" needs a kept review level); added: games with no `top` say nothing about waiting.
- server `fairplay-duel-detection.test.ts`, "Fable's point 5": the post at the top answers `done: true` (was `done: false`: Bob's side
  is now priced before it, to prove the list's wait); the `deep` helper posts `topPrices` when the list names a `top`.
- No check removed. No setting changed.

### Tests run

`npm run typecheck`; anticheat (all), server `fairplay-duel-detection`, `fairplay-duel`, `residents-human`.
