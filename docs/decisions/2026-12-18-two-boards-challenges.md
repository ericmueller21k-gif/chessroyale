# Match challenges in the two-board match (Dec 18, 2026)

Brief: `startTwoBoardMatch` takes `matchChallenges` and reports the same `ChallengeResult` as `startSolo`. Calls made:

1. The three count over the whole match (one rule, `challengeProgressOn`): counts add up both boards; a run "in a row" is one board's;
   "Win without moving your queen" fails if either queen moves; "Win in 30 moves" counts your moves on both boards (a bonus; per board
   is one flag if Eric prefers).
2. `onChallenges` (startSolo's option) once a round, before `onResult`; Try again keeps the three.
3. The tab sits in the top line left of Leave (a phone's top-board corner is under Leave); Leave is a fixed 136 px so neither moves.
4. The intro's card delays count from the cards' first frame, not the component's mount (two boards draws it early; one board remounts).
