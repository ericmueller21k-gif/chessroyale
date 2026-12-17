# The timeout move: a loss floor, a won game kept, Squads' recapture (Dec 3, 2026)

Eric, Dec 2: a timed-out move "doesn't lose you the game, but it shouldn't be like a top engine move ... it's better to just do
nothing and let your time go to 0" is the bug. #1183's review found the first rule (reports/timeout-move.md) cheaper than most
players' own moves, a Chess960 crash, a won game it could throw back to level, and Squads skipping a needed recapture.

The calls:
- **A loss floor.** The moves below the judge's top 3 that keep the game, losing 6 to 15 points (`minLoss`, `lossCap`); none, the
  kept one nearest that band. Keeping the game has its own margin now (`keepMargin` 10; the cap's 15 spoiled 0.4% of games),
  and the band is held to it too. A timed-out move now costs 6 points or more 20.4% of the time, a 900 player's own move 19.7%.
- **A won game kept.** At most `maxDrop` (30) points under the best, unless the best takes material the move passes up (a hung piece
  may still be left). Without it 0.8% of moves threw a win (0.75+ to under 0.5); with it 0.2%.
- **The floor's reach.** The judge scores only its top 8, and in most positions those all lose under 6 points, so the mean loss
  moved only from 3.0 to 3.3; a 900 player's is 6.1, carried by blunders the timeout move never makes. Reaching past the top 8 by
  the exchange check alone spoils 13% of games or more, which "doesn't lose you the game" rules out. Closing the gap needs the judge
  to score a few safe moves outside its top 8 on a turn nobody picked (the report's follow-up row): a protocol change, left to the
  director.
- **Squads** (no engine): the recapture on the other side's last square when one nets a pawn or more, then a safe move at random.
- **Chess960**: the mate check makes the move by our own rules. **The lobby's no-judge fallback** (one move scored) counts as no
  numbers. **A God King call that fell short** still plays the timeout move, but isn't Dash's flag.
