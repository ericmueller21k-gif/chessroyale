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
an unanchored game is read at. In the pool the server anchors a game against the live rating and the pool sim against the rating when
pooled (written down as an open item, not changed). Nothing was tuned: the bars are main's.
