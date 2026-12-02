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
   honest sets (320 players). With none added, the 95% range of what it adds is 0 to about 9 per 1,000.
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
