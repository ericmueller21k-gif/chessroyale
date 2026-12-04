# An anchored 1 v 1 game is read for a review at the top of the player's rating (Dec 2)

Eric asked for Fable's look at the whole of HunChess AntiCheat, and OK'd going on with the work (Dec 2: "keep investing in the
anti-cheat until it's more polished, as long as it keeps finding improvements"). This is the look's first change (`review.md` on
`review/fable-anticheat-whole`, points 1.2 and 5; the director's brief `notes/briefs/anticheat-fable-first.md`).

**What changed.** A game anchored below the top of a player's rating (their rating 50 games before held its level down: core
`duelGameAnchored`) used to count toward a watch only, at the anchored level. Now a review reads it at the top of their rating, as
everyone else's games are read (core `duelReviewTop`, `duelReviewRatios`). The watch keeps the anchored level. Past Maia's range at the
top, the bars past the range read it for a review. The same holds for the 2nd/3rd check. Our residents' program prices an anchored game
a second time, at the top (`T`, `ht` on the side; the deep check prices its group there too, `topPrices` → `dht`). Until that's priced,
the game counts toward the watch only, as before, and the level holds.

**Why.** Fable's probe (1.2): ten games of nothing but the judge's best move, rated 1700, their rating 50 games before 1500, read
evidence 118 against a review bar of 14 and stayed at watch. The anchor was built for Eric's "what if somebody slowly cheats up to
2,000?" (Dec 1), and it answered that with a watch. After the change it's a review after one game (10.5 against the bar of 8).

**What it costs, measured.**
- Real players (the only real data): the first real-games run read every player at the top of their rating, with no anchor (their
  rating plus 2 × 60), and reviewed **0 of the 51** who climbed 150 or more. The #1155 review's re-read reviewed **0 of 103** real
  improvers read with no anchor, and that read used Maia's prices at the lower anchored level, which reads them more like an engine.
  So the change's read is already measured on real improvers (`reports/anticheat-real.md`).
- The 1 v 1 sim's held-out people (Stockfish at a reduced skill, which reads more like an engine than real players do): steady players
  unchanged (67 per 1,000 within 30 games); improving 1300 to 1800 in 50 games, reviewed within 100 games, 244 → 590 per 1,000; 1500 to
  1800 in 100 games 415 → 454; returning 400 stronger 306 → 354. Engine users: a climb of 1500 to 1800 as a person, then the engine
  on every move (Fable's probe as a career), reviewed within 3 engine games 49% → 100% (half were never reviewed before); the slow
  climber within 100 games 4.5% → 76%; the engine on 40% of moves within 30 games 75% → 93%; the engine's 2nd or 3rd choice every move 51% → 67%. Paired
  runs on the same draws (batch 46932101083 with `DUEL_NOTOP=1`, 46932075753 without).
- The pool sim (`reports/anticheat-pool.md`): honest players pooled 28.6 → 28.4 per 1,000, improvers 32.6 → 38.9 and returning players
  45.8 → 51.6 (each within the other's range), none locked at 2 times the bars.
- A second Maia pricing for anchored games only, and one more Maia call a ply in the deep check of an anchored side.

**Calls made here.** The top is the top of their rating at the game (`duelAnchor` with no anchor: rating plus 2 deviations), the level
an unanchored game is read at. In the pool the server anchored a game against the live rating and the pool sim against the rating
when pooled; the fix round's S2, below, made the server's the sim's. Nothing was tuned: the bars are main's.

## The review's fix round (Dec 2; `review.md` on `review/anticheat-anchored-review`: no must, five shoulds, five nits)

Brief: `notes/briefs/fable-anchor-fixes-and-slow-total.md`. Each code fix has a test that fails without it.

- **S1, a deep read with no prices at the top is refused.** Within the range the deep read replaces the devices'. A deep read of an
  anchored side that scored a ply and didn't price it at the review level (`topPrices`) left a review nothing to read in that game for
  good: three anchored engine games read review on the devices' prices and watch after such a read. An older residents' program answers
  a newer server's asks until its games end. Now a 400; the program posts a refused read as failed, and after `deep.failTries` the
  devices' read stands.
- **S2, a pool game is anchored against the record when pooled (the director's call).** The server read a pool game at the pooled
  `level` but tested the anchor against the live rating, so every pool game after a win there read as anchored and the lock rested on
  the second pricing alone, untested: a pooled climber on the engine every move, with no prices at the top, was never locked in 30
  pool games. Now the side keeps the pooled record (`R`), and the anchor's test, the review level and the drift past the range read
  it (core's `record`), as the pool sim always did. So the sim's lock numbers are now the server's rule. The area page's open item said
  the lock "then reads it at the top of the live rating"; main never read it for a review at all. Server tests: a pooled player whose
  rating rose is locked with her level's prices alone, and one pooled while anchored is priced at the top of the pooled record.
- **S3, the review level is read with a settled deviation,** as the anchor's test is: the level at which a game stops being anchored.
  With the live deviation, rated 1,700 with a deviation of 150, a climb of 200 was read for a review at 2,000 and a climb of 140 (not
  anchored) at 1,830.
- **S4, what the real improver evidence does and doesn't cover.** The two real reads (0 of 51 who climbed 150 or more, 0 of 103 read
  with no anchor) hold as far as they go. What they don't cover, and what this change costs, said plainly:
  - Real climbs are mild (the 103's median rise 192 over 80 games). The sim kind this change costs most climbs 500 in 50 games:
    reviewed within 100 games 244 → 590 per 1,000 of the sim's people.
  - **Real steep improvers, read as this change reads them** (the cut by climb the review asked for, on fresh players: batch runs
    46942359593, the month's scan, and 46959973709, the judging, sealed; `packages/sim/scripts/anticheat-real/slow.ts` on the slow
    total's branch): 60 clean players who climbed 350 or more within 50 games (median 568, highest 978), their games 51 to 80, every
    anchored game priced at the top of their rating too (1,800 games, 679 anchored). **None reviewed** (95% range 0 to 60 per 1,000);
    their highest run over the games a review reads 5.4 against the bar of 14. And 40 who climbed past 150 and under 350 (1,200
    games, 241 anchored): none reviewed (0 to 88 per 1,000), highest run 8.6. So on real players the steep kind doesn't read as the
    sim's does; 60 players can't rule out a rate under about 60 per 1,000.
  - The pool sim now has that steep kind (500 over 50 games; its improvers before climbed 300 in 60), one batch run (46944142496,
    `reports/anticheat-pool.md`): 36.2 per 1,000 of them pooled in 21 days (19 of 525; 95% range 23.3 to 55.8). **That is a 21-day
    floor, not the kind's rate** (the delta review's S2): the median steep improver plays about 42 games in the sim's 21 days, and
    the 1 v 1 sim reviews the same kind 16 per 1,000 within 10 games and **590 within 100**, once the rating trails the climb. Of the
    19 pooled, 6 were released after a median 29 pool games and 13 were still pooled at the end; none was pooled twice. "None
    locked" for them is 0 of 19, which bounds little; the lock's evidence is the population's: **0 of 15,888 honest players locked
    at 2 times the bars and at 1.5 times**. A pooled steep climber keeps improving in the pool while the top stays at the pooled
    record, so they can stay pooled past 21 days, and the sim doesn't see those stays. **The 60-day run** (Dec 3, batch run
    47065614916 at main 1327cd4b, the shipped rules with the slow total, 24 seeds, 144,000 players; `reports/anticheat-pool.md`):
    the steep kind plays a median 120 games (60% reach 100) and is pooled **136 per 1,000** in 60 days (571 of 4,200; 95% range 126
    to 147), against 93 for steady settled players, 116 for the milder improvers and 137 for returning players. **None of the 4,200
    was locked.** 435 of the 571 were released (a median 32 pool games), 138 were still pooled at day 60, and 37 went to a person on
    a second pooling. Across every honest kind but the prepared, **1 of 127,104 was locked at 2 times the bars** (a steady settled
    player, in the run without the theory skip; 0 of 127,104 with it): the first honest lock this sim has shown, and the settings'
    note on `lockTimes` names 2.5 for that case. Not changed here: the director's and Eric's call.
  - A falsely pooled steep climber loses the pool games' climb at the release (`closePool` puts rating and rank back; a median 30
    games), is then read further below their strength, and a second pooling within 90 days goes to a person.
  - Prepared players pooled went from 9.5 to 17.1 per 1,000 in the pool sim with the anchored review, and honest players locked at
    1 times the bars from 2 to 8 (the shipped lock is 2 times: none; at 1.5 times none either, in the fix round's run).
  - **Mixed speeds under one rating is an open item, not measured.** Both real reads took each player's main speed. Our 1 v 1 rating
    is one across every clock, so a player who climbs by moving from bullet to rapid is read for a review at the top of a bullet-made
    rating, and the watch-only anchor was their cushion. Lichess keeps a rating a speed, so no real player can be read that way.
- **S5, two more guards.** The pricing list's wait counts the top (without it a game left the list once both sides had their level's
  prices, the top was never asked for, and no anchored game was ever reviewed), and two anchored games in a row, each under the one-game
  bar at the top and together over the two-game bar, are a review.
- **Nits.** N1: "not priced there yet" counts only games that kept a review level (one settled before the second pricing never gets
  one). N2: the pricing loop's type carries `topPrices`, with a test of the post. N3: the case page names both levels of an anchored
  game and says each move's "a person plays it" is the watch level's; the tab's explanation no longer says an anchored game counts
  toward a watch only. N4: tests pin the hold while the top's prices wait and that prices taken at another level aren't read. N5: the
  comments and the area page say what the code does past the range (an anchored game is read at its top by the review bar and the
  watch bar there).

## The delta review's follow-up (Dec 3; `review.md` on `review/anticheat-anchored-delta`: no must)

- **S1, a player pooled before their first ranked 1 v 1 game** (by the crowd or a person) had no record to keep, so their pool
  games were still anchored against the live rating: climbing in the pool from 1,500 past about 2,080 moved their review level with
  the climb (2,220, 2,320, 2,420, then past Maia's range). Now the settled record whose top is the pool's level stands in
  (`R` = the level less 2 settled deviations, with a settled deviation; no schema change), so their pool games are never anchored
  and both reads take the pool's level. The reviewer's probe is the test. With it, "the sim's lock numbers are the server's rule"
  holds for every pooled player.
- **S2, the steep kind's numbers read as what they are:** above.
- **S3, the real improvers cut by climb:** above (0 of 60 who climbed 350 or more reviewed).
- **Nits.** N1 and N2: the two lines above that contradicted the fix round. N3: the case page says "the top of their record when
  pooled" for a pool game, and "not priced there yet" until the top's prices come (it read "engine share p 0% over 0 moves").
