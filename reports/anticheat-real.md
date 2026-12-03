# Fair play in ranked 1 v 1 on real games

Real Lichess players run through the game's own 1 v 1 check: honest players, and players Lichess later marked for breaking its terms.
Brief: `notes/briefs/duel-detection-real-games.md` on the director's notes. The definition of done was written and pushed before any
numbers were read: `docs/decisions/2026-12-02-anticheat-real-games.md`. Scripts: `packages/sim/scripts/anticheat-real/` (how to run them
is at the end). Every number here is final: 236 clean players over 30 games picked at random, 125 more picked to test the riskiest honest kinds (25
fast improvers and 100 new accounts), 236 marked-and-gone and 154 marked players, all judged (the last 6,872 sides on GitHub Actions,
batch runs 46853727622 and 46879735280). On Dec 3 the same check ran at scale on GitHub Actions: 5,125 random clean players, 1,000 new
accounts, 1,100 improvers, 600 players of HunChess's 1+1 bullet and 2,394 marked players (36 marked players were read in 1+1 too, at
least 30 of them among the 2,394). Its section comes first ("At scale"), and the
first run's follows it unchanged, with a note where the scale run narrows one of its gaps.

## At scale (Dec 3)

The same check on far more of the month's players, judged on GitHub Actions' runners (Eric, Dec 2: keep investing in AntiCheat and use
the 40 runners; brief `notes/briefs/anticheat-real-games-scale.md` on the director's notes). What it would measure, and when a bar would
change in this PR, were written down and pushed before any of its numbers were read: `docs/decisions/2026-12-02-anticheat-real-scale.md`.
Every number in this section is final. The bars are today's on main, which has #1157's rules since Dec 2 (one game 8, two in a row 11,
the run's review 14 and watch 10, the 2nd/3rd check's watch 6 and review 20, and an anchored game read at the top of the player's rating
for a review), and since Dec 3 the slow total (#1190: the run goes on past the newest 10 games to the newest 30, less 0.3 a game past the
10). Where main's rules before #1157, or before the slow total, read differently, those are given too. A game's number below counts from
the first game read.

### In short (the scale run)

- **Random clean players:** 3 of 5,125 were reviewed over 30 games (0.6 per 1,000, 95% range 0.2 to 1.7), and 2.7 per 1,000 were at
  watch or review. Reweighted to the month's players by rating band, 0.29 per 1,000 are reviewed (0.03 to 1.6). The definition of
  done's limit is 5.
- **New accounts:** 1 of 1,000 was reviewed (1.0 per 1,000, 0.2 to 5.6), a rapid new account who climbed several hundred in their 30
  games.
- **Improvers read anchored miss the definition of done.** 6 of 1,100 were reviewed under today's rules (5.5 per 1,000, 2.5 to 12),
  past the limit of 5, and rapid improvers read 11 per 1,000 (4.4 to 28). Main's rules make it so, #1157 and the slow total (#1190),
  rather than anything in this PR: with #1157 and no slow total 5 were reviewed, and before #1157 3 (2.7 per 1,000, 0.9 to 8.0).
  Improvers are about 2% of the month's players with 30 or more games, so the overall rate barely moves, but as a kind they're past the
  limit (proposal 1).
- **HunChess's 1+1 bullet:** none of 600 was reviewed (0 to 6.4 per 1,000) and 1 was at watch, from the 2nd/3rd check. No bar needs a
  bullet setting. Timing's bullet numbers stay blitz's. Rule 4 needed 300 of the fit half's 301 with all seven timing parts, and that
  count was never made. The run's private key was on the scale helper's box, which is gone, so it can't be made from this run ("The
  run's own limits").
- **The tail fit,** over 44,782 clean games, 96,291 pairs and 4,469 runs, gives 0.48 per 1,000 reviewed over 30 games at today's bars
  within Maia's range. The run's far tail is heavier than a fit past the 90th percentile says. Fitted past the 99th percentile, which
  matches the measured runs, the rate is 0.76 per 1,000, and 0.91 with all three paths fitted that way. Past the range, 1 of 790 was
  reviewed, which adds about 0.2, so about 0.7 to 1.1 overall: about a fifth of the limit.
- **The slow total** reviews no random clean player the other paths don't, and puts one more at watch. Among the improvers it reviews
  one more, a rapid new account who climbed several hundred. So #1190's condition, that it reviews no clean player today's rules don't
  (0 of 320 then), doesn't hold at this scale. Its highest among random clean players, 22.3, belongs to a player the run
  had already reviewed; the 99.9th percentile is 13.0, against the review's 14.
- **The 2nd/3rd check's real highest** is 11.98, from a random clean player, against its review of 20. Four random clean players of
  4,271 reached its watch of 6.
- **Marked players:** 7% of the marked and gone were reviewed within 10 games (16% of those whose results stood out), against the
  definition of done's 90%. The first run read the same.
- **No bar changes in this PR.** Rules 1 and 3 call for none, and rule 4 was never read and now can't be, since the run's key is gone.
  Rule 2, read as it was meant (no clean player newly reviewed), passes the run's review at 12 alone. A call made after the numbers were
  read, that rule 2 tests only the tables' joint steps, is what keeps it out of this PR; it goes to the director and Eric as proposal 3,
  with the reasons to keep it out anyway (below).

### The sets and the runs

- **Candidates** (the month's sampled players and every titled player, as before): 85,012 with 30 or more games in their main clock
  (18,443 / 22,310 / 24,011 / 15,429 / 4,263 / 533 from under 1200 to 2400 and over; these weight the overall rate) and 1,881 titled;
  4,407 whose first game in their main clock was at Lichess's starting 1500; 1,695 with 80 or more games who climbed past the anchor's
  150 within 50 games somewhere in their games 51 to 80; 833 with 30 or more games of 1+1. The bands add to 84,989, 23 fewer than
  85,012, though every untitled player with 30 games falls in one, so one of the figures was miscopied. Which one can't be checked now,
  since the run's cache went with the scale helper's box, but either way the reweighted rate moves by under 0.01 per 1,000.
- **Labels:** every sampled player with 10 or more games in their main clock or in 1+1, 131,491 accounts, asked 300 at a time with one
  request every 45 seconds (about 4,000 players in 10 minutes, under the 10,000 Lichess allows a signed-in user) over about 5.5 hours.
  2,400 were marked, 3,046 closed and 70 missing. A closed account says nothing more, so those are left out as before.
- **Judged:** 261,955 sides with the game's judge and Maia, on GitHub Actions in three runs from a throwaway branch (46950580208 and
  46985045097 on 36 runners each, 47005027918 on 18; the month's scan before them was 46937263133 on 40), each runner's output sealed
  under the run's key. Every side planned was judged, with no errors. That came to about 280 runner-hours over 14 hours.
- **Read:** 5,125 random clean players over 30 games (850 a rating band, except 848 from 2100 to 2400 and the 472 there were at 2400 and
  over, and 405 titled), 1,000 new accounts, 1,100 improvers, 600 players of 1+1, and 2,394 marked players over 12 games; in 1+1, 36
  marked players, at least 30 of them among the 2,394. Each set's players are in a fixed random order by a hash of the name.

### Random clean players

| Random clean players over 30 games | Players | Reviewed per 1,000 (95% range) | At watch or review per 1,000 (95% range) |
| --- | --- | --- | --- |
| All | 5,125 | 0.6 (0.2 to 1.7) | 2.7 (1.6 to 4.6) |
| Under 1200 | 850 | 0 (0 to 4.5) | 0 (0 to 4.5) |
| 1200 to 1500 | 850 | 0 (0 to 4.5) | 1.2 (0.2 to 6.6) |
| 1500 to 1800 | 850 | 0 (0 to 4.5) | 4.7 (1.8 to 12) |
| 1800 to 2100 | 850 | 1.2 (0.2 to 6.6) | 1.2 (0.2 to 6.6) |
| 2100 to 2400 | 848 | 1.2 (0.2 to 6.6) | 5.9 (2.5 to 14) |
| 2400 and over | 472 | 2.1 (0.4 to 12) | 2.1 (0.4 to 12) |
| Titled | 405 | 0 (0 to 9.4) | 4.9 (1.4 to 18) |
| 2+1 bullet | 380 | 0 (0 to 10) | 2.6 (0.5 to 15) |
| Blitz | 3,590 | 0.6 (0.2 to 2.0) | 3.3 (1.9 to 5.8) |
| Rapid | 1,155 | 0.9 (0.2 to 4.9) | 0.9 (0.2 to 4.9) |
| Within Maia's range (no game past it) | 4,335 | 0.5 (0.1 to 1.7) | 2.8 (1.6 to 4.8) |
| Past Maia's range (some game past it) | 790 | 1.3 (0.2 to 7.1) | 2.5 (0.7 to 9.2) |
| New accounts among them | 150 | 0 (0 to 25) | 6.7 (1.2 to 37) |
| Climbed 150 or more over their 30 games | 110 | 0 (0 to 34) | 9.1 (1.6 to 50) |
| Reweighted to the month's players by band | | 0.29 (0.03 to 1.6) | 2.2 (0.9 to 4.4) |

The reweighted ranges are Fay and Feuer's gamma interval over the bands' counts. Main's rules before #1157 read these players, the new
accounts and 1+1 the same: #1157 changes how an anchored game is read, and
only the improvers are read anchored. Without the slow total one fewer random clean player is at watch (2.5 per 1,000).

The three reviewed each got there a different way. A blitz player from 1800 to 2100, who climbed little over the 30 games, had a run
that reached the review's 14 with no single game past 4.7: steady play close to the engine's choices over many games (22.3 over the 30
with the slow total). A rapid player from 2100 to 2400 had one game read 8.07 against the bar of 8; their run had reached 13.4, just
under the review. A blitz player over 2400 was reviewed past Maia's range, their run 1.73 over the bar set there (#1126's N3); among the 789 clean players read past the range, the 99.9th percentile is 5.4 below that bar, so this
one stands far from the rest. Lichess hadn't marked any of the three by December. A clean label means only that Lichess hasn't caught
someone, so a few of the clean players reviewed here may be engine users it missed; nothing here can tell which.

| Random clean players' highest | Count | Median | 90th | 99th | 99.9th | Highest | Bar |
| --- | --- | --- | --- | --- | --- | --- | --- |
| One game | 4,469 players | 1.3 | 3.1 | 5.2 | 6.9 | 8.07 | 8 |
| The run (the slow total past 10 games) | 4,469 players | 1.3 | 3.2 | 6.5 | 10.7 | 22.34 | 14 |
| The slow total alone, where the run went past 10 games | 864 players | 1.0 | 3.2 | 8.5 | 13.0 | 22.34 | 14 |
| Two in a row (the moves a review reads) | 96,291 pairs | 0.0 | 0.9 | 3.0 | 5.3 | 9.73 | 11 |
| The 2nd/3rd check over the window | 4,271 players | 0.3 | 1.7 | 3.8 | 5.8 | 11.98 | 6 (watch), 20 (review) |
| Past Maia's range, the run less its bar | 789 players | −14.7 | −12.5 | −10.4 | −5.4 | 1.73 | 0 |
| Hard finds (z) | 952 players | −0.5 | 0.4 | 1.3 | 2.3 | 2.85 | never |
| Timing score (bullet's read with #1198's 1+1 numbers, which main never used) | 5,125 players | 4.7 | 9.3 | 14.2 | 17.7 | 25.77 | never |

The first run's highest clean one game was 5.8 and its highest run 7.3, over 236 players. Twenty times the players reach further into
the tail: one game in 44,782 reached the one-game bar and one run in 4,469 the run's. The other sets' highest: new
accounts one game 6.68, run 15.57 (the slow total 11.64), 2nd/3rd 4.01, two in a row 9.01; improvers 10.07, 50.98 (the slow total;
33.35 within 10 games), 5.37 and 13.44; 1+1 below. The one-game and run rows count the 4,469 random clean players with a game within
Maia's range, as the tail fit and rule 2's table do; the first table's "within" row counts the 4,335 with no game past it. #1198
(closed) first set 1+1's fitted numbers, and main never used them. The bullet players' timing scores in this table (the 380 2+1 players)
and in 1+1's were read with those numbers, and with the run's key gone neither row can be read again under main's.

### The tail, fitted again

The tail is fitted as the first run fitted it: an exponential past each measure's 90th percentile with the mean excess, for one game
(each game with the 12 counted moves the fast path needs, within Maia's range; 33% of games are long enough), two in a row (each pair of
games as a review reads them) and the run (each player's highest over their 30 games, the slow total's past 10 games). The first run
left two in a row out; it's fitted here.

| Bars (one game / two in a row / the run) | A clean game over the one-game bar, fitted | Measured | A pair over the two-game bar, fitted | Measured | A run over the run's bar, fitted | Measured | Reviewed over 30 games, fitted |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 8 / 11 / 14 (today's) | 41 per million | 1 of 44,782 | 1.0 per million | 0 of 96,291 | 0.05 per 1,000 | 1 of 4,469 | 0.48 per 1,000 |
| 9 / 12 / 16 | 13 per million | 0 | 0.3 per million | 0 | 0.01 per 1,000 | 1 | 0.15 per 1,000 |
| 7 / 10 / 12 | 127 per million | 4 | 3.1 per million | 0 | 0.21 per 1,000 | 2 | 1.54 per 1,000 |
| 6 / 9 / 10 | 390 per million | 22 | 9.7 per million | 3 | 0.85 per 1,000 | 9 | 4.95 per 1,000 |
| 5 / 8 / 9 | 1,201 per million | 60 | 30 per million | 8 | 1.72 per 1,000 | 14 | 14.3 per 1,000 |

**Held out.** The fit half's one-game tail (21,591 games) predicts the held-out half's (23,191 games) counts at 5 or more (26.8
predicted, 36 measured), 6 (8.6, 13) and 7 (2.8, 3), each within the fit's Poisson 95% range. At 4 or more it predicts 83.4 and 106 were
measured, above its range of 66 to 102: the fit runs a little light where the tail begins and holds where the bars are.

**The run's far tail is heavier than the fit past the 90th percentile.** Fitted past the 99th percentile instead, it matches the
measured runs within what a count this small can tell. The 99th percentile was picked after the run's tail was seen, which suits a
pessimistic bound and is labeled so. These fits came from a one-off read. `tables` prints them since the review, for a future
run; whether it gives 0.76 and 0.91 from this run's data was never checked, since the run's key is gone, though they agree with this
table by hand:

| A clean player's run at | 9 | 10 | 12 | 14 | 16 |
| --- | --- | --- | --- | --- | --- |
| Measured, of 4,469 | 14 | 9 | 2 | 1 | 1 |
| Fitted past the 90th percentile | 7.7 | 3.8 | 0.9 | 0.2 | 0.06 |
| Fitted past the 99th percentile | 14.5 | 9.2 | 3.7 | 1.5 | 0.6 |

With the run fitted past the 99th percentile, the rate reviewed over 30 games at today's bars is 0.76 per 1,000 (0.48 before). Pairs
lean the same way (8 measured at 8, against 2.9 and 5.2 from the two fits), and with all three paths fitted past the 99th percentile the
rate is 0.91 per 1,000. The one-game tail reads the same either way (41 or 53 per million at 8).

The decision note's rule 2 reads each set of bars on the fit half and checks the held-out half's counts at those bars:

| Bars (one game / two in a row / the run) | Fit half: reviewed over 30 games, fitted per 1,000 | Held out: games over the one-game bar, predicted (95% range): measured | Pairs over the two-game bar | Runs over the run's bar | Random clean with a game within the range reaching any of the bars |
| --- | --- | --- | --- | --- | --- |
| 8 / 11 / 14 (today's) | 0.42 | 0.9 (0 to 3): 1 | 0.0 (0 to 1): 0 | 0.0 (0 to 1): 0 | 2 |
| 7 / 10 / 12 (the tables' step down) | 1.34 | 2.8 (0 to 6): 3 | 0.1 (0 to 1): 0 | 0.2 (0 to 1): 1 | 5 |
| 6 / 9 / 10 (the next step) | 4.33 | 8.6 (3 to 15): 13 | 0.4 (0 to 2): 2 | 1.1 (0 to 4): 7, outside | 28 |
| 7 / 11 / 14 (one game alone) | 1.22 | 2.8 (0 to 6): 3 | 0.0 (0 to 1): 0 | 0.0 (0 to 1): 0 | 5 |
| 8 / 10 / 14 (two in a row alone) | 0.46 | 0.9 (0 to 3): 1 | 0.1 (0 to 1): 0 | 0.0 (0 to 1): 0 | 2 |
| 8 / 11 / 12 (the run alone) | 0.50 | 0.9 (0 to 3): 1 | 0.0 (0 to 1): 0 | 0.2 (0 to 1): 1 | 2 |

**What 30 games hide.** At today's bars about 41 per million clean games reach the one-game bar, and a third of games are long enough
to be read by it, so about 14 per million games played (the first run put it at 11). Taking a year of ranked play as blocks of 30 games
at the rate above (slightly undercounting, since the blocks miss the windows that straddle two), an honest player who plays one game a day is reviewed at some point with a chance of 0.6% (1.1% with every path
fitted past the 99th percentile), three a day 1.7% (3.3%) and ten a day 5.7% (10.5%). These rest on the fitted tail, since one clean
game and one clean run reached today's bars. Since Dec 2 a review pools a player quietly rather than holding their rank, and the
pool's release frees an honest player after a median 30 pool games (`reports/anticheat-pool.md`); a person sees every pooling.

### New accounts

1,000 clean accounts made in May 2026, their first 30 games, read as HunChess reads a new account: at the top of a wide rating range that
narrows game by game. One was reviewed (1.0 per 1,000, 0.2 to 5.6) and three were at watch or review (3.0, 1.0 to 8.8). The one reviewed
plays rapid and climbed several hundred from Lichess's starting 1500 in those 30 games; their run reached the review's 14 with no single
game past 2.8. Rapid new accounts read 2.0 per 1,000 (0.3 to 11), and none of the 475 in blitz was reviewed. Their highest
one game was 6.68 against the bar of 8, and their highest 2nd/3rd 4.01 against its watch of 6.

### Improvers, read anchored

1,100 clean players with 80 or more games who climbed past the anchor's 150 within 50 games somewhere in their games 51 to 80, those
games read as HunChess reads them. Their rise from 50 games before the first game read to the last: median 169, 90th percentile 441,
highest over 1,000. 455 of them are new accounts. Each anchored game was priced twice, at the anchored level and at the top of the player's
rating.

| Improvers, reviewed per 1,000 (95% range) | Players | Today's rules (#1157 and the slow total) | #1157 alone (an anchored game read at the top of the rating for a review) | Main's before #1157 (an anchored game counts toward the watch only) |
| --- | --- | --- | --- | --- |
| All | 1,100 | 5.5 (2.5 to 12) | 4.5 (1.9 to 11) | 2.7 (0.9 to 8.0) |
| Blitz | 661 | 3.0 (0.8 to 11) | 3.0 (0.8 to 11) | 0 (0 to 5.8) |
| Rapid | 357 | 11 (4.4 to 28) | 8.4 (2.9 to 24) | 8.4 (2.9 to 24) |
| 2+1 bullet | 82 | 0 (0 to 45) | 0 (0 to 45) | 0 (0 to 45) |
| New accounts among them | 455 | 8.8 (3.4 to 22) | 6.6 (2.2 to 19) | 4.4 (1.2 to 16) |
| At watch or review | 1,100 | 10 (5.6 to 18) | 9.1 (4.9 to 17) | 10 (5.6 to 18) |

Under today's rules an improver's review reads the same as reading every game from their rating alone (5.5 per 1,000 that way too). Of
the six reviewed, four climbed several hundred over the games read and two much less. The one the slow total adds is a rapid new account
who climbed several hundred, reviewed with no single game past 5.6. One blitz player who climbed several hundred reads 33 over the
window's games at the top of their rating and 51 with the slow total, where the review is 14. The improver candidates are 1,695 of the 86,893 sampled
players with 30 or more games, about 2%.

Engine preparation planted on them (the judge's best on their first counted moves after theory in every game, their own moves the rest),
reviewed per 1,000:

| Prepared moves a game | Today's rules | #1157 alone | Main's before #1157 | From their rating alone, today's rules |
| --- | --- | --- | --- | --- |
| 2 | 77 (63 to 95) | 35 (25 to 47) | 18 (12 to 28) | 81 (66 to 99) |
| 4 | 888 (868 to 905) | 755 (728 to 779) | 608 (579 to 637) | 895 (875 to 911) |
| 8 | 988 (980 to 993) | 988 (980 to 993) | 948 (933 to 960) | 988 (980 to 993) |

The first run's 103 improvers gave 602 at four moves under main's rules before #1157; these 1,100 give 608, #1157 raises it to 755 and
the slow total to 888.

### HunChess's 1+1 bullet

600 clean players with 30 or more games of Lichess's 1+1 (a minute and a second a move, HunChess's ranked clock), their first 30 of them,
read as bullet. None was reviewed (0 to 6.4 per 1,000) and one was at watch (1.7 per 1,000, 0.3 to 9.4). Their games give the check 9.3
counted moves a game, against 11.2 for the random clean players at slower clocks, so 1+1 is read on somewhat less evidence a game.

| 1+1 clean players' highest | Count | Median | 90th | 99th | 99.9th | Highest | Bar |
| --- | --- | --- | --- | --- | --- | --- | --- |
| One game | 593 players | 1.0 | 2.8 | 4.7 | 5.7 | 6.76 | 8 |
| The run | 593 players | 1.0 | 3.0 | 5.3 | 7.7 | 8.06 | 14 |
| Two in a row | 12,724 pairs | 0.0 | 0.8 | 2.6 | 4.5 | 6.08 | 11 |
| The 2nd/3rd check over the window | 583 players | 0.4 | 1.9 | 4.2 | 6.6 | 8.05 | 6 (watch) |
| The slow total, where the run went past 10 games | 87 players | 1.0 | 4.0 | 5.5 | 6.0 | 6.09 | 14 |
| Timing score (with #1198's 1+1 numbers, which main never used) | 600 players | 5.1 | 9.2 | 12.1 | 15.0 | 15.61 | never |

The one at watch is a player under 1200 whose 2nd/3rd evidence reached 8.05. Random clean players at slower clocks reach the
same check's watch at about the same rate (4 of 4,271, with values from 6.05 to 11.98), so 1+1 isn't an outlier there. Rule 3 gives
bullet its own bar only if 1+1's review rate has a 95% range that starts above 5 per 1,000, and 1+1 has no reviews at all.

**Timing's bullet numbers** (rule 4) were never read, and can't be now. The setting uses blitz's for want of bullet data, and rule 4
would have replaced them with the 1+1 fit half's own if 300 or more of its players had the parts. The fit half holds 301 players, but
`duelTiming` leaves a part empty below its least number of moves, scored moves, recaptures or slow moves, and each part's mean and spread
was taken over the players who have it. Some of the 301 likely lack a part, and the count with all seven was never made. The run's
private key was on the scale helper's box, which is gone, so it can't be made from this run. #1198 (closed) first set bullet's numbers
from the 301, and main never used them. Bullet keeps blitz's until a new run measures 1+1 under rules written before its numbers. The
fit half's numbers are this run's alone and are never to be applied (a new run fits its own): `{ mean: [0.204, 5.035, -0.151, 0.514,
0.362, 0.66, 0.937], sd: [0.119, 4.253, 0.125, 0.138, 0.103, 0.251, 0.152] }`. The clearest difference is moves played within a second,
36% of a 1+1 player's against blitz's 27%. Clean 1+1 players' timing scores read lower with them (median 5.1, highest 15.6) than with
blitz's (5.9 and 16.9), though over all 600, half of whom set the numbers; the held-out half alone was never read, and can't be now.

A note for the new run: HunChess's 2+1 is bullet too (`duelSpeedOf`), so it would read 1+1's numbers, and a 2+1 player makes fewer
instant moves than a 1+1 player, which those numbers read as more relay-like. That run should read its 2+1 players under 1+1's numbers
and blitz's, and if 2+1 reads clearly higher, split bullet so 2+1 keeps blitz's. How this run's 380 random clean 2+1 players read under
each was never measured. Timing is shown to the reviewer and never flags, so this changes only what a reviewer reads.

### Marked players

| Marked players (10 or more games), reviewed within | Players | 1 game | 3 | 5 | 10 | All 12 | At watch or review within 10 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Marked and gone | 846 | 0% | 0% | 2% | 7% | 9% | 9% |
| Marked and gone, results far above their rating or a climb of 200+ | 274 | 0% | 0% | 3% | 16% | 21% | 21% |
| Marked and gone, results far below or a fall of 200+ | 129 | 0% | 1% | 1% | 1% | 2% | 1% |
| Marked, still seen | 1,548 | 0% | 1% | 1% | 4% | 5% | 5% |
| Marked, still seen, results far above or a climb of 200+ | 266 | 0% | 2% | 3% | 12% | 16% | 19% |
| Marked, still seen, results far below or a fall of 200+ | 179 | 0% | 0% | 0% | 1% | 1% | 1% |
| Marked, in 1+1 (gone and still seen) | 36 | 0% | 0% | 0% | 0% | 0% | 0% |

The catch reads as the first run's did. Marked players give the check fewer counted moves (7.7 a game against 11.2), and many marked
accounts are smurfs or sandbaggers that no move check should catch: 2 of the 308 who lost far below their rating were reviewed within 10
games. Those whose results stood out far above their rating are caught most (16% of the marked and gone within 10 games).

### Engine users planted on real positions

Engine users were planted on the held-out random clean players' own positions (2,615 players, their first 10 games; 2,228 within
Maia's range), with the engine's move in place of theirs on the share given. The judge's own best stands in for their engine, so these
are upper bounds, except for "another engine", whose moves match the judge's best 76% of the time.

| Kind | Reviewed within 1 game | 3 | 5 | 10 | Within the range, within 10 | At watch within 10 |
| --- | --- | --- | --- | --- | --- | --- |
| Engine on every move | 28% | 78% | 91% | 97% | 96% | 97% |
| Another engine on every move | 18% | 56% | 78% | 94% | 93% | 94% |
| Engine on 40% of moves | 2% | 5% | 12% | 39% | 44% | 57% |
| Engine on 30% of moves | 0% | 1% | 3% | 10% | 11% | 26% |
| Another engine on 30% of moves | 0% | 1% | 1% | 3% | 4% | 10% |
| Engine on 20% of moves | 0% | 0% | 0% | 1% | 1% | 5% |
| The engine's 2nd or 3rd choice, every move | 0% | 13% | 48% | 75% | 87% | 75% |
| The engine's 2nd or 3rd choice on half the moves | 0% | 0% | 1% | 11% | 12% | 66% |
| The engine's top 3 at random, every move | 2% | 6% | 15% | 52% | 61% | 75% |

### The rules set beforehand, and what they say

1. **Up** if the random clean players' review rate has a 95% range starting above 5 per 1,000, or the fitted rate is above 5: 0.6 (0.2
   to 1.7), and 0.48 fitted within Maia's range (0.91 with every path fitted past the 99th percentile; about 0.7 to 1.1 with the
   past-range path added). No.
2. **Down** only if no random clean player within the range reaches the lowered bar, the fit half's fitted rate there is at most 1 per
   1,000 with the held-out counts inside the fit's range, and some planted kind's catch within 10 games rises by 5 points. Two random
   clean players with a game within the range already reach today's bars, so read word for word the first condition fails every
   lowering. The rule was written when none of about 175 such players had been reviewed, so it means that no clean player is newly
   reviewed, and it's read that way here. The tables' step down, one game 7, two 10 and the run 12 together, fails the first two: three
   more clean players reach it (five in all), and the fit half's rate there is 1.34. The next step, 6, 9 and 10, fails the first two as
   well (26 more, and 4.33). No joint step passes.
3. **A bullet bar** if 1+1's review rate has a 95% range starting above 5 per 1,000: 0 (0 to 6.4). No.
4. **Timing's bullet numbers** from the 1+1 fit half if 300 or more have the parts: closed unread. The fit half holds 301, and the
   count with all seven parts was never made. The run's key is gone, so it can't be made from this run (above), and the setting keeps
   blitz's until a new run measures 1+1.

Rule 2 didn't name which lowered bars it tests. The steps the first run's report tabled lower all three bars together, and the call made
here, after these numbers were read, is that rule 2 tests those. A bar lowered alone is a choice made after seeing the numbers, and among
several such choices one can pass by chance. That call is the only thing that keeps a bar from moving in this PR. Read as meant, one game
alone at 7 fails the first two conditions (three more clean players reach it, and 1.22), two in a row alone at 10 fails the third (no
planted kind gains more than a point), and **the run alone at 12 meets all three**: it reviews no new clean player or new account, its
fit-half rate is 0.50 with every held-out count inside its range, and within 10 games the catch rises 8 points for an engine on 40% of
moves, 6 on 30% and 7 for the engine's top 3 at random. The reasons to keep it out anyway are in proposal 3. Keeping every bar is the
safer side for honest players, but the director and Eric should weigh proposal 3 knowing that the rule set beforehand, read as meant,
says yes. The call is recorded in the decision note.

### Proposals for the director and Eric

Each proposal's numbers come from a read of every set at those bars (`READ_BARS`), today's rules otherwise.

1. **Improvers miss the definition of done, on main's rules.** Honest improvers are reviewed 5.5 per 1,000 over their games 51 to 80
   (2.5 to 12), and rapid ones 11 (4.4 to 28): both are past the limit of 5. Main's rules do this rather than anything in this PR: #1157
   (an anchored game read at the top of the rating for a review) and the slow total (#1190). Before #1157 they read 2.7 per 1,000 (0.9
   to 8.0), and with #1157 alone 4.5. #1190 shipped on the condition that the slow total reviews no clean player today's rules don't, and
   on 320 real clean players it reviewed none ("real clean players paid nothing in 320"). At this scale that doesn't hold: it adds 1 of 1,100
   improvers reviewed and puts 1 of 5,125 random clean players at watch. What the two buy is engine preparation's catch at four moves a
   game (608 per 1,000 before #1157, 755 with it, 888 with the slow total too) and the slow total's catch of engine users on part of
   their moves. Improvers are about 2% of players, a review pools a player quietly, and the release frees an honest one, so keeping both
   is defensible, but it is past the definition of done for this kind, and it should be measured again on HunChess's own climbers.
2. **Keep today's bars.** The random clean rate is well inside the limit measured (0.6 per 1,000) and fitted (0.48 to 0.91 within
   Maia's range, about 0.7 to 1.1 overall). No joint step down meets the rules set beforehand; the run alone at 12 does, as rule 2 was
   meant (proposal 3).
3. **The run's review at 12 (the slow total's too), not recommended, though rule 2 as meant says yes.** It reviews no random clean
   player or new account today's bars don't, and it is the one lowering that adds catch: within 10 games, an engine on 40% of moves
   39% → 47%, on 30% 10% → 16%, the engine's top 3 at random 52% → 59%; the marked and gone whose results stood out 16% → 17%; engine
   preparation at two moves a game 77 → 148 per 1,000. Only the call that rule 2 tests the joint steps, made after the numbers, kept it
   out of this PR (above). The reasons to keep it out anyway:
   - honest improvers reviewed go 5.5 → 9.1 per 1,000 (10 of 1,100), and rapid ones 11 → 20 (9.5 to 40), further past the limit
     (proposal 1);
   - the run's far tail is heavier than the 90th-percentile fit that rule 2 reads (at a run of 10 the held-out half had 7, against a
     range of 0 to 4);
   - with every path fitted past the 99th percentile the clean rate goes 0.91 → 1.41 per 1,000 (0.48 → 0.64 on the 90th's fit).

   The slow total shipped on Dec 3 for the same users (an engine on 30% of moves reviewed within 30 games 43% → 62%), so its catch on
   HunChess's own games is the better thing to watch first.
4. **Two in a row at 10, not worth it.** No clean pair reached 10 (the highest 9.73), and no new clean player is reviewed, but no
   planted kind's catch within 10 games rises by more than a point (within 3 games, at most 4: another engine on every move 56% → 60%).
   It fails rule 2's third condition.
5. **Timing's blitz and rapid numbers from this run.** They come from the first run's clean players; this run's fit half has 1,741 in
   blitz and 588 in rapid. Blitz's parts move by under 0.4 of a standard deviation. Rapid's move by about half a standard deviation in
   three of the seven: how think time goes with loss, 0.15 → 0.22; the loss on their slowest quarter of moves less their quicker half,
   2.9 → 5.7; and the share of good moves there less the quicker half, −0.09 → −0.17. Timing never flags, so this changes only what a
   reviewer reads. This run's numbers: blitz `{ mean: [0.224, 5.289, -0.166, 0.554, 0.229, 0.531, 1.125], sd: [0.109, 4.275, 0.121,
   0.139, 0.113, 0.232, 0.203] }`, rapid `{ mean: [0.217, 5.66, -0.166, 0.546, 0.095, 0.513, 1.159], sd: [0.125, 5.283, 0.143, 0.154,
   0.065, 0.18, 0.246] }`. The 1,741 and 588 are the fit half's players. Each part's own count was never read, and with the run's key
   gone it can't be, so how many players each part rests on is unknown.
6. **Past Maia's range, a wider read.** One of 790 random clean players with a game past the range was reviewed (1.3 per 1,000, 0.2 to
   7.1), and that range still reaches past 5. The month's eighth of players held only 533 over 2400 with 30 or more games, 472 of them
   read. Reading every player over 2400 in the month, rather than an eighth, would settle the bars set there by the sim (#1126's N3).
7. **An active player's year.** Taken as blocks of 30 games (a slight undercount), an honest player who plays ten ranked games a day for a year is reviewed
   at some point with a chance of 5.7% to 10.5% (one a day, 0.6% to 1.1%). The quiet pool and its release carry that cost today; the
   definition of done counts 30 games, so this is worth Eric's eye.
8. **The 2nd/3rd check's watch at 6, kept.** Four random clean players of 4,271 and one of 583 in 1+1 reach it (highest 11.98). A
   watch doesn't pool or hold anyone, and the check's review at 20 stays far above any clean player.

### The run's own limits

- **What stays unread for good.** The run's private key and its cache were on the scale helper's box, which is gone, so nothing the
  runners sealed can be read again. These were never read and now can't be: rule 4's count of 1+1 players with all seven timing parts,
  and each part's own count (in 1+1, and in blitz and rapid for proposal 5); how the 380 random clean 2+1 players read under 1+1's
  numbers; the 1+1 held-out half's timing scores alone; which of 85,012 and the bands' counts was miscopied; and whether `tables` gives
  0.76 and 0.91 from this run's data (they agree with the run table by hand). Every other number in this section was read from the data.
- Lichess's marks and closings as of December 2026 are the labels: a clean player is one Lichess hasn't marked.
- Each side's level was read from the rating Lichess showed, with the deviation narrowing game by game for a new account as HunChess's
  does. The plan was made before #1157's fix round read the top with a settled deviation: 6 of the 7,018 anchored improver sides,
  whose deviation was still above 60, were priced at a top up to 4 points higher than today's, which can only read them slightly easier.
- Maia's levels are read at Lichess's ratings, as in the first run ("What the numbers don't show").
- All of it is one month of one site's players. At the bars themselves (a clean game at 8, a run at 14) the counts are one or two
  players each, so the fits carry the rate there.

## In short: the first run (Dec 2)

- **No clean real player was reviewed or put at watch**, at the old bars or the new (0 of 236 picked at random over 30 games, 95% range 0
  to 16 per 1,000; and 0 of the 51 who climbed 150 or more and the 108 new accounts, which the sim calls the riskiest honest kinds). Their
  highest one-game evidence was 5.8 against the old bar of 11, and their highest run 7.3 against 20: real honest players read far lower
  than the sim's held-out people.
- **So the bars came down** to one game 8 and two in a row 11 (were 11 and 15), the run's review 14 and watch 10 (were 20 and 12). A tail
  fitted past clean players' 90th percentile gives 0.3 to 0.4 per 1,000 reviewed over 30 games there, far inside the definition of done's 5. Real
  improvers read no higher than anyone (their highest 5.1 and 7.05). Past Maia's range the bars stay as set (the #1126 review's N3).
- **Catch:** the marked-and-gone players reviewed within 10 games went from 4% to 8%, and from 8% to 21% for those whose results were far
  above their rating; an engine user planted on real positions on every move is reviewed after one game 22% of the time (was 14%) and
  within 5 games 87% (84%); on 40% of moves, within 10 games 33% (11%).
- **The definition of done's 90% catch of marked players can't be read on Lichess's marks:** their games give the check about 8 counted
  moves each (half their moves come after the game is decided), and many marked accounts look like smurfs or sandbaggers, which Lichess
  marks too and which no move check should catch (none of the 35 who lost far below their rating is caught by anything). The planted engine
  users are the catch that tells, and every-move users reach 93% within 10 games.
- **Real improvers read anchored** (the #1155 review's re-read: 103 clean players who climbed past the anchor, their games 51 to 80):
  none reviewed or at watch; their highest one game 4.9, run 9.0 and 2nd/3rd 4.7. **Engine preparation** planted on them reviews 942 per
  1,000 at eight moves a game (874 at the old bars) and 602 at four (243): a choice for the director and Eric (below).
- **An engine's 2nd or 3rd choice** is a new check (a watch at 6, a review at 20): real clean players top out at 2.5, a player on the
  engine's 2nd or 3rd choice every move reads 55 over 10 games and is reviewed within 10 games whenever they're within Maia's range (69% of
  all of them; past the range it doesn't read), where today's check reviewed 1%; on half the moves they're put at watch.
- **Hard finds and timing are shown to the reviewer and never flag.** Hard finds separate the marked players best of anything measured
  (AUC 0.73; 0.84 for those whose results stood out), but as a watch they caught no one the level didn't already. Timing adds to accuracy
  on Lichess's evaluations over 40 games (31% of held-out marked-and-gone caught at a 1% bar, against 17% for accuracy alone), but over the
  check's 10 games on our numbers it separated too weakly (AUC 0.58). The level a player's mistakes read at doesn't separate and stays out.
- **The sim disagrees, and why:** at these bars the 1 v 1 sim puts its held-out honest people in review far more often (below), because
  they are Stockfish at a reduced skill, which weakens itself by picking among its own top moves: it plays like a 2nd/3rd-choice player and
  reads more engine-like than any real player. On real people the bars are where the data puts them; the sim's numbers are in the PR for
  the director and Eric.

## The data

- **Games:** Lichess's open database for May 2026 (database.lichess.org, CC0), every rated game on a clock HunChess has (2+1 up to rapid):
  62,855,540 games (41.8 million blitz, 15.2 million rapid, 5.8 million bullet at 2+1; HunChess's 1+1 is faster than anything read here).
  May 2026 is after Maia-3's training data and six months old, so most of Lichess's marks for it have landed.
- **Players kept:** a fixed eighth of all players, picked by a hash of the name (random with respect to how they play), and every titled
  player: 231,019 players and 14.3 million games. Of them, 90,446 played 30 or more games in the month on these clocks.
- **Labels:** Lichess's public account data for 40,000 of them (titled players first, then a random order), asked 300 at a time, one
  request at a time, about one a minute. The API's terms allow 10,000 users per 10 minutes when signed in and fewer when not, and ask that
  the endpoint never be used to export users wholesale; 40,000 of Lichess's millions is a sample. 722 were marked (`tosViolation`), 249 of
  them **marked and gone** (not seen after Aug 1, 2026, so most likely caught for this month's play); 939 were closed (a closed account says
  nothing more, so they're left out); the rest are **clean**.
- **Halves:** every player is in the fit half or the held-out half by a hash of the name. A new bar is set on the fit half and read on
  the held-out half.
- No name appears here or in anything committed. The cache (`packages/sim/data/anticheat-real/`) is never committed.

## How the game's check was run on them

- **The sample judged:** 250 clean players with 30 or more games in their main speed (35 a rating band from under 1200 to over 2400, and
  40 titled), their month's first 30 games (236 of them clean once labeled); every marked-and-gone player with 10 or more games (236),
  their first 12; and 154 marked players still seen, their first 12. The last 3,122 clean sides ran on GitHub Actions (`judge.ts batch`,
  160 shards, a shard file with an index, the side, the level and the moves only).
- **The judge's own job** on every ply of theirs from the book and theory on (chess `duel/judge.ts`: the top 8 at 250,000 nodes and any
  move played outside them, on the WebAssembly build the app runs), worked out by `duelMoveFromReport`. A ply a 12,000-node search reads as
  already decided (0.995 either way, past the judge's 0.97) is passed over, as the check would skip it; the full judge agreed on all 80 such
  plies checked.
- **Maia-3's pricing** at the level the check reads the game against (core `duelAnchor`), by the residents' program's own code
  (`human-price.ts`). A settled player's deviation is the settled 60, so they're read at their rating plus 120; an account made in the month
  starts at 350 and narrows game by game as HunChess's Glicko does (a new account at 1500 is read as 2200 in its first game).
- **Today's `duelLevel`**, unchanged, replayed after every game. Think times and clocks come from Lichess's clocks (whole seconds; HunChess
  has milliseconds). Lichess players have no HunChess history, so no game is read against a rating from 50 games before.

## Timing on Lichess's own evaluations (complete)

Each labeled player's first 40 games of the month in each speed, moves from move 9 on with 20 seconds or more on the clock (10 in bullet,
40 in rapid). A move's loss comes from Lichess's evaluations before and after it, where the game was analyzed (about 14% of games), on the
same expected-score scale the judge uses. Every part is read within one player's own moves, so a strong or improving honest player isn't
penalized: their long thinks still end worse than their quick ones.

| Blitz: 27,617 clean, 153 marked and gone | AUC | Same accuracy and rating (AUC) | Clean median | Gone median |
| --- | --- | --- | --- | --- |
| Accuracy (average loss, lower for the engine) | 0.69 | – | 3.9 | 3.0 |
| Rank correlation of think time with loss | 0.70 | 0.71 | 0.22 | 0.13 |
| Loss on the slowest quarter minus the quicker half | 0.65 | 0.66 | 2.3 | 1.1 |
| Good moves on the slowest quarter minus the quicker half | 0.69 | 0.70 | −0.20 | −0.09 |
| Good moves among slow ones (8 s or more) | 0.70 | 0.68 | 50% | 60% |
| Moves within a second (fewer for the engine) | 0.56 | 0.59 | 19% | 16% |
| A recapture's time over the usual time | 0.55 | 0.57 | 0.50 | 0.50 |
| Spread of think time (less for the engine) | 0.56 | 0.60 | 1.09 | 1.06 |

| A score fitted on the fit half, read on the held-out half | Blitz AUC | Caught at 1% of clean | At 0.5% | Rapid AUC | Caught at 1% | At 0.5% |
| --- | --- | --- | --- | --- | --- | --- |
| Accuracy alone | 0.69 | 17% | 14% | 0.75 | 17% | 13% |
| Timing alone (all seven parts) | 0.68 | 23% | 22% | 0.63 | 11% | 8% |
| Timing and accuracy | 0.73 | 31% | 22% | 0.75 | 20% | 15% |
| Time against quality alone (the first four) | 0.71 | 20% | 15% | 0.66 | 9% | 6% |
| Time against quality and accuracy | 0.73 | 24% | 20% | 0.77 | 21% | 11% |

Held out: 9,624 clean blitz players with evaluations (13,849 for timing alone) and 59 to 65 marked and gone; rapid 6,989 and 86. Against
the marked players still seen, everything is weaker (blitz timing and accuracy 0.63, 7% caught at 1%), as it should be if many of them were
marked for something other than engine use.

How it could mislead: Lichess analyzes a game only when someone asks, and an opponent who suspects a cheat asks more often, so the marked
players' analyzed games may be their most engine-like ones. In HunChess the judge scores every counted move of every game, so time against
quality can be read on all of a player's games.

## Moves a game gives the check

| A player's own moves a game | Clean | Marked and gone | Marked, still seen |
| --- | --- | --- | --- |
| Past the book and theory | 31.0 | 25.1 | 25.9 |
| Of them decided (the judge's 0.97 either way) | 16.1 | 15.1 | 16.1 |
| Counted and priced | 11.5 | 7.7 | 7.5 |

Besides decided positions, the check skips about 2 only moves (a gap of 20 or more to the second-best move) and 1 recapture a game. The
judge turns Stockfish's win, draw and loss estimate into an expected score, so a two-pawn edge already reads as about 0.97 (Lichess's own
centipawn scale reads the same position at about 0.63); but almost all of the decided moves read 0.995 or more, so counting positions up
to 0.99 instead adds 0.4 moves a game.

## Today's level on real players, and the bars

**Clean players** (236 picked at random, over 30 games: 35 or so a rating band, 40 titled, 61 read past Maia's range): none reviewed and
none at watch, at the old bars or the new. Then the kinds the sim says are riskiest, picked on purpose: **51 who climbed 150 or more** over
their 30 games (25 established accounts and 26 of the new ones) and **108 new accounts** (made in May 2026; HunChess reads a new account
at the top of a wide rating range, narrowing game by game): none reviewed and none at watch either. Their highest over 30 games:

| Clean players' highest | Median | 90th | 99th | Highest | Old bar | New bar |
| --- | --- | --- | --- | --- | --- | --- |
| One game (the fast path), 236 at random | 0.9 | 3.0 | 4.9 | 5.8 | 11 | 8 |
| The run over the games, 236 at random | 0.9 | 3.5 | 6.2 | 7.3 | 20 | 14 |
| One game, the 51 improvers | 1.2 | 3.1 | – | 5.1 | 11 | 8 |
| The run, the 51 improvers | 1.6 | 4.0 | – | 7.05 | 20 | 14 |
| One game, the 108 new accounts | 0.7 | 2.5 | – | 5.1 | 11 | 8 |
| The run, the 108 new accounts | 1.1 | 2.8 | – | 7.3 | 20 | 14 |
| Past Maia's range: the run less its bar (61 players) | −14.9 | −11.9 | −10.0 | −8.7 | 0 | 0 |

Of 1,834 clean games with the 12 counted moves the fast path needs, the highest one-game evidence was 5.8 (99.9th percentile 5.2), and 8
reached 4. The sim's held-out people (Stockfish's limited strength) read far higher, which is why the old bars were where they were. A tail
fitted past the 90th percentile (an exponential with the mean excess):

| Bars (one game / the run) | A clean game over the one-game bar | A clean player's run over the run bar | A clean player reviewed over 30 games |
| --- | --- | --- | --- |
| 11 / 20 (old) | 1.4 per million | under 0.01 per 1,000 | 0.01 per 1,000 |
| 9 / 16 | 14 per million | 0.01 per 1,000 | 0.12 per 1,000 |
| **8 / 14 (new)** | 44 per million | 0.04 per 1,000 | **0.38 per 1,000** |
| 7 / 12 | 136 per million | 0.18 per 1,000 | 1.2 per 1,000 |

8 and 14 keep the measured highest well under the bars (5.8 against 8, 7.3 against 14) and the fitted rate an order of magnitude inside
the definition of done; 7 and 12 would add little catch for three times the risk. Past Maia's range the run's bars could come down by
about 4 on these 61 players, but that gained only a few points of earlier catch and breaks the #1126 review's guard for a strong player's
near-best surplus, so they stay. Real improvers and new accounts read no higher than anyone. This run read every player from their rating
alone (it kept 30 games a player, so their rating 50 games before was missing); 103 real improvers read anchored, as the game reads them,
are below ("Anchored improvers"): none at watch. Returning players (strong, on an account rated far below them) weren't measured, since a
Lichess month doesn't show who's back from a break; the anchor holds them to a watch, the 2nd/3rd check's too since the #1155 review.

**Marked players** (catch, today's check at the new bars; the old bars' in brackets):

| Marked players with 10+ games | Players | Reviewed within 1 game | 3 | 5 | 10 | All 12 | At watch or review within 10 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Marked and gone | 236 | 0% | 1% | 3% | 8% (4%) | 11% (6%) | 10% (8%) |
| Of them, results far above their rating (z of 2 or more) or a climb of 200+ | 73 | 0% | 1% | 7% | 21% (8%) | 26% (11%) | 25% (18%) |
| Of them, results far below (z of −2 or less) or a fall of 200+ | 35 | 0% | 0% | 0% | 0% | 0% | 0% |
| Marked, still seen | 154 | 0% | 1% | 1% | 2% (1%) | 3% (1%) | 3% (3%) |

Results are never evidence in the check, so they can sort the marked players without favoring any check. 76 of the 236 marked-and-gone
accounts were made in May 2026; half are rapid players and half blitz.

**Engine users planted on real positions** (the 169 held-out clean players' own positions, the engine's move in place of theirs on the
share given, over their first 10 games; the judge's own best stands in for their engine, so these are upper bounds, and "another engine"
matches the judge's best 76% of the time, as the sim's engine users do). At the final settings, the old bars in brackets:

| Kind | Reviewed within 1 game | 3 | 5 | 10 |
| --- | --- | --- | --- | --- |
| The engine on every move | 22% (14%) | 66% (55%) | 87% (84%) | 93% (93%) |
| Another engine on every move | 12% (4%) | 41% (25%) | 70% (62%) | 90% (91%) |
| The engine on 40% of moves | 1% (0%) | 4% (1%) | 11% (3%) | 33% (11%) |
| The engine on 30% of moves | 0% | 1% | 2% | 9% (3%) |
| Another engine on 30% of moves | 0% | 0% | 1% | 5% (0%) |
| The engine on 20% of moves | 0% | 0% | 0% | 2% (0%) |
| The engine's 2nd or 3rd choice on every move | 0% | 7% (0%) | 38% (0%) | 69% (1%) |
| Its 2nd or 3rd choice on half the moves | 0% | 0% | 0% | 6% (0%) |
| Its top 3 at random | 1% | 4% | 11% | 44% (24%) |

The 2nd/3rd-choice rows' 69% is every planted player within Maia's range; past the range (the titled players) the check doesn't read,
because the person it compares with there is weaker than they are. On half the moves (12 over 10 games) they're put at watch, where a
person sees them.

## The new checks on the game's own numbers

Each read as the game reads it, by the anticheat package's own code over the check's window of 10 games (`duelSecondRatio`, `duelFinds`, `duelTiming`).
AUC within each speed, averaged (the marked players are half rapid and the clean players mostly blitz, and pacing differs by speed):

| Check | Marked and gone vs clean | Of them, results far above | Marked, still seen | Clean median | Gone median |
| --- | --- | --- | --- | --- | --- |
| Accuracy (average loss, lower for the engine) | 0.54 | 0.78 | 0.46 | 8.4 | 9.1 |
| Hard finds (z against a person at the level) | 0.73 | 0.84 | 0.70 | −0.9 | −0.4 |
| Timing: rank correlation of think time with loss | 0.59 | 0.70 | 0.51 | 0.21 | 0.18 |
| Timing: loss, slowest quarter minus quicker half | 0.57 | 0.75 | 0.54 | 4.8 | 4.0 |
| Timing: good moves, slowest quarter minus quicker half | 0.56 | 0.74 | 0.47 | −0.17 | −0.15 |
| Timing: moves within a second | 0.61 | 0.71 | 0.59 | 22% | 12% |
| Timing: a recapture's time over the usual | 0.63 | 0.80 | 0.63 | 0.40 | 0.50 |
| Timing: spread of think time | 0.63 | 0.75 | 0.65 | 1.18 | 1.08 |
| An engine's 2nd or 3rd choice (mixture evidence) | 0.58 | 0.58 | 0.57 | 0.0 | 0.0 |
| Good-but-not-best moves against clean players with the same mistakes | 0.48 | 0.34 | 0.51 | 0.20 | 0.19 |
| The level their mistakes read at, below their rating | 0.58 | 0.56 | 0.40 | 189 | 309 |
| Today's evidence (strongest single game) | 0.52 | 0.70 | 0.46 | 0.9 | 0.8 |

- **An engine's 2nd or 3rd choice** (Fable's idea 3, built as a model rather than a share): each counted move is read against a player
  who picks the judge's 2nd or 3rd best move, whose outcome the check's own counts give (`near`, `sound`), as a mixture. Clean players'
  highest over 30 games: 2.5, and none near 6 (361 players). The planted chooser reads 55 over 10 games (half the moves 12, the top 3 at
  random 13). The marked players don't separate (0.58), so they don't use that trick. Bars: a watch at 6 and a review at 20 (`second`),
  the review far past any real player because the sim's held-out people play this way by construction (below).
- **Hard finds** (Eric's idea): past move 15, moves near the engine's best in positions where a person at their level finds that at most
  15% of the time, against the number such a person would find (a z-score). The best separation of anything measured. One clean player
  reached z 3.27 on 3 lucky finds in 3 games, where 0.61 were expected, so it reads only once a person at the level would expect 1.5
  finds or more (`finds.minExpected`). As a watch at z 3.2 or 2.5 it caught no marked player the level didn't already (the evidence weighs
  the same moves), so it's shown to the reviewer (`signals.rareFinds`) and never flags (`finds.watch` off).
- **Timing** (Fable's idea 1): over ten games on our numbers the score (seven parts against clean players' means and spreads, by speed)
  separated the marked players at AUC 0.58, and its clean tail is long (the held-out clean players' highest window 16, the marked-and-gone
  median 1.2), so no bar flags anyone without flagging clean players as often. It's computed and shown to the reviewer (`signals.timing`)
  and never flags (`timing.watch` off). On Lichess's evaluations over 40 games it does add to accuracy (above), so a longer window or a
  fitted score could earn it a bar later.
- **The level a player's mistakes read at** (Fable's idea 2; each judged mistake priced by Maia at 1100, 1400, 1700, 2000 and 2300, the
  likeliest level by a parabola, for 28 clean, 46 marked-and-gone and 58 marked players): clean players' mistakes read a median 189 below
  their rating with a spread of 144, marked-and-gone players' 309 with a spread of 418. The clean spread is right at the 150 Fable named as
  the limit and the marked players overlap it on both sides, so it doesn't catch part-timers on real data, and it would need Maia at five
  more levels on our host. Out.
- **Good-but-not-best share** (Fable's rank-shape test as first described) separates nothing (0.48); the 2nd/3rd-choice model replaces it.

## The sim at these settings, and why it disagrees

`reports/fairplay-duel.md` is the 1 v 1 sim at the settings shipped here, after the review's fixes (400 players a kind, 30 games, two
draws pooled; batch run 46921333794, which replaces 46890827850 from before the fixes, when anchored games still counted toward the
2nd/3rd check's review). Its held-out honest people are Stockfish at a reduced skill (`src/skill.ts`), and the bars used to be set on them:

| The sim's held-out honest people, reviewed per 1,000 | Old settings (#1127, #1131) | These settings (before the review's fixes) |
| --- | --- | --- |
| Steady 1500 to 2100 | 6 | 67 (105) |
| Improving 1300 to 1800 / 1500 to 1800 | 24 / 48 | 244 / 415 (470 / 530) |
| Returning, 1800 on an account at 1400 | 58 | 306 (369) |

On real people the same settings review none of 236 clean players at random, 51 fast improvers or 108 new accounts. The sim's people read
higher because Stockfish weakens itself by choosing among its own top few moves: its play is an engine's 2nd or 3rd choice much of the
time, the exact pattern the new check looks for, and its moves sit nearer the engine's best than any real player's in the same positions.
Variants run before the fixes to find what moves the sim (200 players, steady held-out people per 1,000): the old bars with the new check reviewing at 10,
694; the new bars without it, 91; the new bars with it reviewing at 20, 115, at 10, 712; with it a watch only, 74. So the bars and the new
check each move the sim, and neither moves real players.

The sim's engine users at these settings: on every move, reviewed after one game 46% to 78% (were 26% to 63%); on 30% of moves at 1500,
26% within 30 games (were 4%); on its 2nd or 3rd choice, 51% within 30 (were 3%), and all of them at watch within 5 games. That one fell
from 100% with the review's fixes, which this run doesn't separate: as it climbs, its games read as anchored and count toward the watch
only, as an honest improver's do (M2), and where the deep check read a game its numbers replace the devices' (S3). Its deep check's queue grows to about 1,310 sides a day at 500 players ($3.84 a
day), because nearly all of its Stockfish people reach watch and every game at watch goes to the deep check;
no real clean player reached watch, so the real queue grows with real watches only.

## Anchored improvers (the review's re-read)

The first run extracted at most 30 games a player, so every side's rating 50 games before was missing and no real game was read
**anchored** (held below the top of their rating by where they were 50 games before, as HunChess reads a player who climbs fast). The
#1155 review's must 2 asked for real improvers read that way (`anchored.ts`; GitHub Actions runs 46902035451, the month's scan, and
46905060428, the judging, from a throwaway branch, their output sealed under a key that never left the helper's box):

- **Who:** of 227,586 sampled players, 1,688 had 80 or more games in their main speed and climbed past the anchor's 150 within 50 games
  somewhere in their games 51 to 80. The first 330 in a fixed random order were labeled (292 clean, 9 marked) and the first 110 clean ones
  with an anchored game were judged: their games 51 to 80, each read at the level the game reads it (`duelAnchor` with their rating 50
  games before). 103 have all 30 games (16 sides in 2 of the month's 222 ranges went unread: a throttled size request, now retried):
  3,090 games, 785 of them anchored; their rise from 50 games before their first game read to their last, median 192 and highest 933.
- **None reviewed and none at watch** (95% range 0 to 36 per 1,000), anchored or read from their rating alone as the first run read
  everyone. Their highest one game 4.9 (the bar 8), their highest run over the games a review reads 9.0 (the watch 10, the review 14).
- **The 2nd/3rd check:** highest 4.7 with the anchored games in (its watch 6; 90th percentile 1.6, median 0.2), 4.2 over the games a review
  reads (its review 20). Anchored games read higher than the first run's 2.5, as they're read against a weaker person, but nowhere near
  the review's failing case (42.6 on ten anchored games of a 2nd/3rd chooser). Since must 2 an anchored game counts toward its watch only.
- **Two games in a row:** 1,465 pairs over the moves a review reads: median 0.0, 99th percentile 2.8, highest 4.6 against the bar of 11;
  2,048 pairs over all their moves (an anchored pair makes a watch): 99th 3.6, highest 7.0. None reached 11.
- **Engine preparation planted on them** (the review's should 4; the judge's best on their first counted moves after theory in every
  game, their own moves the rest; with no anchor, Maia's prices stay those at the anchored level, so it reads them no lower than it would):

| Prepared moves a game | Old bars (11 / 15, 12 / 20, no 2nd/3rd) | Today's bars | Today's, no anchor | Old, no anchor |
| --- | --- | --- | --- | --- |
| 2 | – | 29 per 1,000 (19 at watch) | 49 | – |
| 4 | 243 | 602 (95 of 103 at watch) | 777 | 388 |
| 8 | 874 | 942 | 990 | 961 |

  An engine's moves are an engine's moves, so the check can't tell memorized engine lines from engine use: eight a game read as an
  engine user at any bars, which is the sim's 907 per 1,000 too. The lowered bars matter at four a game (243 to 602 per 1,000) and two a
  game reviews few. How deep real players prepare past public theory every game is what decides it: the sim's "Repeats", measured on real
  players, finds a game's path past public theory repeating one of their own earlier games for 0.05 (1500) to 0.21 (2600) of their own
  moves a game, far from four. **For the director and Eric:** a player who prepares four or more engine moves past masters' theory in
  every game would be pooled most of the time, and stay pooled while they play it. If that's a kind of player HunChess should keep, the
  check could leave out moves that repeat the player's own earlier games past theory (prepared lines recur; an engine user's don't).
  Not built: a named later item.

### Steep improvers at the top of their rating (the #1157 review's S4, Dec 3)

Since #1157 a review reads an anchored game at the top of the player's rating. The #1157 review asked for the real improvers cut by
climb. Fresh players, the same month and sample (batch runs 46942359593, the scan, and 46959973709, the judging, from a throwaway
branch and sealed; `slow.ts`, with the slow total's read): from the 1,688 improvers above, in the same fixed order, the first 60 clean
players who climbed **350 or more within 50 games** somewhere in their games 51 to 80 (452 of the 1,688 did; these 60: median 568,
highest 978) and the first 40 who climbed past 150 and under 350. Their games 51 to 80, each at the level the game reads it, every
anchored game priced a second time at the top of their rating, read through today's `duelLevel`:

| Clean improvers | Games (anchored) | Reviewed | 95% range per 1,000 | Highest run over the games a review reads (the bar 14) |
| --- | --- | --- | --- | --- |
| Climbed 350 or more in 50 games (60) | 1,800 (679) | 0 | 0 to 60 | 5.4 (median 1.2) |
| Climbed past 150, under 350 (40) | 1,200 (241) | 0 | 0 to 88 | 8.6 (median 1.1) |

The steep ones read lower than the mild ones, not higher. The sim's steep kind (Stockfish at a reduced skill climbing 500 in 50) is
reviewed 590 per 1,000 within 100 games; real steep climbers aren't that player. Sixty players can't rule out a rate under about 60 per
1,000, and all were read in their main speed alone (mixed speeds under one rating: an open item in `docs/areas/fairplay.md`).

## What the numbers don't show

The #1155 review's evidence gaps (its should 4), each said here; the re-read above narrows two of them with fresh data.

- **The fitted tail leaves out two games in a row.** The 0.38 per 1,000 above adds the one-game path and the run; the fast path's second
  path, the newest two games in a row against `fast.two`, went from 15 to 11 and isn't in it, since the first run's clean games weren't
  kept in pairs for a fit. The re-read's clean pairs are above ("Anchored improvers"): 1,465 over the moves a review reads peaked at 4.6
  (99th percentile 2.8) against the bar of 11, and none of 2,048 over all moves reached it. 103 improvers is a small sample for a tail,
  so it's a check, not a fit. At scale (Dec 3) two in a row is fitted: 1.0 per million clean pairs at 11, and none of 96,291 reached it
  (the highest 9.73).
- **"Over 30 games" hides an active player's exposure.** The fitted 44 per million clean games over the one-game bar, with about 26% of
  games long enough for it, is about 11 per million games. Over a year that's 0.4% of players who play one ranked game a day, 1.2% at three
  a day and 4% at ten (0.5%, 1.4% and 4.5% with the run's own tail, a block of 30 games at a time). Both are fitted past the highest game
  any clean player played (5.8 against the bar of 8), so they are a model's extrapolation, not a count. Since Dec 2 a review pools them
  quietly rather than holding their rank, and the pool's release frees an honest player after a median 30 pool games, about 6 days
  (`reports/anticheat-pool.md`); a person sees every pooling. Real HunChess players' tails replace this fit once they exist. At scale
  (Dec 3), with the run and two in a row added: 0.6%, 1.7% and 5.7% (1.1%, 3.3% and 10.5% with every path fitted past the 99th
  percentile).
- **Within Maia's range the clean sample at random is about 175.** 61 of the 236 at random were read past Maia's range, by their own
  bars, so the games' and the fast path's bars were tested on about 175 of them: 0 reviewed, a 95% range of 0 to 21 per 1,000 (the 236
  together: 0 to 16). The 51 improvers and 108 new accounts add more within the range, but they were picked on purpose, not at random.
  At scale (Dec 3) it's 4,335 random clean players within the range: 2 reviewed, 0.5 per 1,000 (0.1 to 1.7).
- **The sim's engine-prepared players rose** from 415 to 907 per 1,000 reviewed at 2100 and from 735 to 980 at 1500 (`reports/fairplay-duel.md`).
  They are the sim's Stockfish people (whose plain rows rose from 6 to 67 at these bars, above) with the strong engine's moves for the
  first 8 moves after the book in every game: the lower bars read the 8 prepared moves on top of play that already reads like an engine's
  2nd or 3rd choice. On real people (the re-read, above) eight prepared moves a game are reviewed 874 per 1,000 at the old bars and 942 at
  today's, so the sim's rise is mostly its people; four a game rise from 243 to 602, which is where the lowered bars bite.
- **Maia's level is read at Lichess's ratings.** Maia-3 learned from Lichess games at Lichess ratings, and these players were read at their
  Lichess ratings, so the two scales matched. HunChess's hidden rating is its own pool's: if it runs lower than Lichess's for the same
  strength, everyone is read against a weaker person than they are and reads stronger (more evidence for every honest player); if it runs
  higher, the check goes easier on everyone. Once a few hundred real players have 30 or more ranked games, compare their evidence and
  their share of moves near the engine's best, by rating band, against this report's clean players; a steady shift is an offset to add to
  the level.

## How to run it

All of it runs offline in this repository; nothing is sent anywhere but the two Lichess hosts (`database.lichess.org` for the month,
`lichess.org/api/users` for the labels).

```sh
npx tsx packages/sim/scripts/anticheat-real/scan.ts 8                 # the month in byte ranges (~50 min, 30 GB read, 4.3 GB kept)
npx tsx packages/sim/scripts/anticheat-real/labels.ts merge           # each kept player's counts
npx tsx packages/sim/scripts/anticheat-real/judge.ts select pre       # clean candidates by band (PER_BAND, TITLED)
npx tsx packages/sim/scripts/anticheat-real/labels.ts fetch           # labels within the API's limits (~2.3 h for 40,000)
npx tsx packages/sim/scripts/anticheat-real/judge.ts select marked    # the marked players (MARKED_SEEN_MAX)
npx tsx packages/sim/scripts/anticheat-real/judge.ts extract pre      # their sides (then `extract marked`)
npx tsx packages/sim/scripts/anticheat-real/judge.ts run <k> 4        # one per core: the judge and Maia (~1,200 sides an hour on 4 cores)
npx tsx packages/sim/scripts/anticheat-real/judge.ts mistakes 0 1     # Maia at five levels on mistakes (MIST_PLAYERS a group)
# or on GitHub Actions (docs/areas/ops.md, "Batch jobs"): the sides not judged yet as a shard file with no names (index, side, level,
# moves), committed with `git add -f` on a throwaway branch, never a PR's (the #1155 review's S5); batch.yml with
# job=packages/sim/scripts/anticheat-real/judge.ts, args=batch, ref=<that branch>, 40 runners × 4; then the run's `report` artifact
# merged back by index, and the throwaway branch deleted
npx tsx packages/sim/scripts/anticheat-real/judge.ts shard
npx tsx packages/sim/scripts/anticheat-real/judge.ts merge <unzipped report artifact>
npx tsx packages/sim/scripts/anticheat-real/timing.ts                 # timing on Lichess's evaluations (~4 min)
# the anchored re-read (the #1155 review): a key pair, then two batch runs from a throwaway branch, each runner's output sealed
npx tsx packages/sim/scripts/anticheat-real/anchored.ts keys          # prints ANCHOR_PUB=… for batch.yml's env; the private key stays in the cache
# batch.yml job=packages/sim/scripts/anticheat-real/anchored.ts args=scan, 40 runners × 4, env ANCHOR_PUB=…; its report artifact unzipped:
npx tsx packages/sim/scripts/anticheat-real/anchored.ts plan <dir>    # clean improvers (Lichess labels), the plan: git add -f on the throwaway branch
# batch.yml … args=judge, 40 runners × 6, env ANCHOR_PUB=…; its report artifact unzipped:
npx tsx packages/sim/scripts/anticheat-real/anchored.ts read <dir>    # the numbers (ANCHOR_PREP: prepared moves a game; FAST_ONE etc.: other bars)
npx tsx packages/sim/scripts/anticheat-real/analyze.ts                # the tables (DECIDED, ONLY_GAP: experiments)
# the scale run (Dec 2): every pass on GitHub Actions from a throwaway branch, everything a runner uploads sealed under the run's key
npx tsx packages/sim/scripts/anticheat-real/scale.ts keys             # prints SCALE_PUB=… for batch.yml's env; the private key stays in the cache
# batch.yml job=packages/sim/scripts/anticheat-real/scale.ts args=scan, 40 runners × 4, env SCALE_PUB=…; its report artifact unzipped:
npx tsx packages/sim/scripts/anticheat-real/scale.ts index <dir>      # every sampled player's games (rows.jsonl.gz in the cache)
npx tsx packages/sim/scripts/anticheat-real/scale.ts cands            # each set's candidates
npx tsx packages/sim/scripts/anticheat-real/scale.ts labels           # Lichess's labels, the sets' candidates first (~5.5 h for 131,000)
npx tsx packages/sim/scripts/anticheat-real/scale.ts plan <run>       # a judging run's plan (SHARDS = runners × 4, RUN_SIDES); git add -f on the throwaway branch
# batch.yml … args="judge <run>", 36 runners × 4, env SCALE_PUB=…; its shard artifacts unzipped into one folder:
npx tsx packages/sim/scripts/anticheat-real/scale.ts collect <run> <dir>
npx tsx packages/sim/scripts/anticheat-real/scale.ts plan <run> retry # the sides a run missed or stopped before, as a new run
npx tsx packages/sim/scripts/anticheat-real/scale.ts read <tag>       # the numbers (tables-<tag>.md in the cache); main's rules before #1157 from 73cda6014 with SCALE_DIR set
READ_PART=0/4 npx tsx packages/sim/scripts/anticheat-real/scale.ts read <tag>   # the same, a quarter of the players (0/4 to 3/4, one a core); then `tables <tag>`
READ_BARS=8/11/12 npx tsx packages/sim/scripts/anticheat-real/scale.ts read <tag>  # at other bars (one game, two in a row, the run's review): a proposal's catch
```
