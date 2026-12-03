# The slow total: engine help on a third of the moves adds up (Dec 2, 2026)

Fable's whole look, 1.1 and "results as evidence" (`review.md` on `review/fable-anticheat-whole`); Eric, Dec 2: "keep investing in
the anti-cheat ... as long as it's continuing to find improvements". Brief: `notes/briefs/fable-anchor-fixes-and-slow-total.md`.

**The gap.** The 1 v 1 level adds up the newest 10 games only. Someone using the engine on 20 to 40% of their moves stays under
those bars for as long as they like: the pool sim pools 0% of engine users on 30% of moves, and on real positions 9% of them are
reviewed within 10 games.

**The design.** No new route to a level. The run over the games (the strongest run of the newest 5 to 10 games against `levels`)
goes on past the window, to the newest `slow.games` of the last `slow.days` since the case's last decision, read as that run is
read (within Maia's range, an anchored game at the top of their rating for a review). Past the window the run's evidence:
- allows an honest player `slow.step` a game (an honest player's evidence adds up slowly too);
- counts their **results** (anticheat `duelResults`: how much likelier their results are from someone playing 100 to 400 points
  above their rating than from the player their rating says), at most `slow.results.share` of the moves' own evidence. Results
  corroborate moves. They never flag alone: an improver and a new account have standout results too.

Up to 10 games the rule is today's, to the digit. The lock reads the same run at 2 times the review bar. A release is already a
decision, so games from before it never come back.

## How the settings are chosen, written before any number was read

Measured on real games (`packages/sim/scripts/anticheat-real/slow.ts`; the privacy rules of
`2026-12-02-anticheat-real-games-fixes.md`): 160 clean players at random over 40 games (32 a rating band under Maia's top), 100
clean improvers over their games 51 to 80 (60 of them steep: 350 or more in 50 games), 60 new accounts over 30 games, and the 82
players Lichess marked among 6,000 at random, over 20 games. Candidates: `games` 20, 30 or 40; `step` 0, 0.15, 0.3 or 0.5; the
results' share 0, 0.5 or 1.

1. **Honest players don't pay.** A candidate is in only if it reviews no clean player today's rules don't, in any of the four
   honest sets (320 players). With none added, the 95% range of what it adds is 0 to about 9 per 1,000. (Written from the rule of
   three; Wilson's range, the one the reports use, is 0 to 12.)
2. **Among those, the highest catch** of the engine on 30% of moves within 30 games, planted on the players at random, their
   results the honest player's own (the moves alone). On a tie: fewer games, then the larger step, then no results.
3. **Results ship only if they earn it:** 5 points or more of catch among the marked players (their real results) or of the
   planted catch with results simulated at 200 points above their rating, at no honest player's cost. Otherwise they stay a fact
   on the case page.
4. **Not shipped at all** if no candidate that passes 1 raises that catch by 10 points or more. The numbers are then reported and
   `slow.games` stays at the window.
5. Then the pool sim and the 1 v 1 sim at the chosen settings, paired with the same run without it. Their honest people read more
   like an engine than real players do, so their honest numbers are an upper bound, and the trade is said in those numbers.

Engine preparation (the judge's best on a player's first moves past theory in every game) is reviewed 602 per 1,000 at four moves
today; it is an open item of its own and a longer run can only read more of it. It is reported, not a gate.

## What came of it (Dec 3; `reports/anticheat-slow.md`)

All 12,840 sides were judged (batch runs 46942359593 and 46959973709), and the shipped `duelLevel` agrees with the sweep's read
on 214 of 214 careers.

- **Chosen by the rule above: `slow: { games: 30, days: 90, step: 0.3 }`.** It reviews no clean real player today's rules don't
  (0 of 160 at random, 0 of 40 improvers, 0 of 60 steep improvers, the same 1 of 60 new accounts), and the engine on 30% of moves is
  reviewed within 30 games 62% of the time, from 43%. Forty games at 0.3 catch the same within 30 games, so the fewer games win.
- **Before → after, the engine planted on real positions, within 10 / 20 / 30 games:** on 20% of moves 1 / 2 / 3% → 1 / 4 / 8%; on
  30% 11 / 33 / 43% → 11 / 41 / 62%; on 40% 49 / 72 / 84% → 49 / 81 / 91%. Honest false reviews per 1,000 before → after: at random
  0 → 0, improvers 0 → 0, steep improvers 0 → 0, new accounts 17 → 17 (the same one player of 60), prepared at four engine moves a
  game 706 → 838.
- **What an honest player's longer run looks like:** lower. The highest evidence any player at random held over their newest 30
  games is 3.0 (6.4 over 11). One improver in 40 adds up, to 14.8 over 30 games; the allowance of 0.3 a game puts them at 8.8. At an
  allowance of 0.15 they are reviewed (and the catch is 69%), which is why 0.3.
- **Results as evidence: measured, left out (rule 3).** They add catch (62% → 72% at 30% of moves if such a player plays 200 points
  above their rating; one more of the 82 players Lichess marked), and at every setting that keeps the catch they review that one
  honest improver, who also wins more than their rating says, as improvers do. At an allowance of 0.5 with results at half weight no
  honest player is added, and the catch on the moves alone is 52%, under the 62% without results. So the shipped rule has no results
  in it, and no switched-off code for them either: the measure lives in the real-games script (`resultsEvidence` in `slow.ts`).
  Results stay a fact on the case page. A larger improver sample could reopen it.
- **The trade, said plainly.** Real clean players paid nothing in 320. Players with engine-checked preparation pay: four engine
  moves past theory in every game are reviewed 838 per 1,000 instead of 706 (the open item on engine preparation). The sims' honest
  people, who read more like an engine than real players do, pay too. SIMS
- **The lock reads the longer run too** (2 times the review bar; the allowance stays). So engine games played in the pool still
  lock after clean ones follow, where ten clean games used to release (Eric, Dec 2: "stuck there forever ... even if they turn it
  off"). In play the lock already reads each pool game as it's checked; this only matters for games read late. One existing test
  changed for it (anticheat `decide.test.ts`).
- **A watch** comes from the longer run too (the total at the watch's 10). A watch only sends their new games to the deep check
  first. On the real players: one more at watch among the 320 (the improver whose run adds up); at random 0 of 160 before and after.
- **Calls made here.** `days` 90: a player with three ranked games a week has their newest 30 read. Up to the window's size only
  the window's 30 days are read, as before. The server reads the newest 30 games for every relevel (60 rows at most, 20 before). The
  slow total isn't a new route: it is the run over the games, longer, with the same bars.
