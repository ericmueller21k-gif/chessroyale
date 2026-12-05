# Fix round for #1255 (solo coins), from notes/review-solo-coins-small.md

Opus, effort medium. Branch claude/solo-coins-small (the PR's branch: commit on top, never rebase or force-push). Read the review first.
Fix in this PR: N1 (an old result's card in its "don't earn coins" form, plus one core test); N2 (the five server comments); N3 (the
maxima: 600 in all from these games, plus up to 30 from games on one device's word); N4 (director's call, Eric's words: the game that
uses up the 30 shows "You've earned today's 30 coins from solo games." in the parts' place, same box, nothing moves; a core test);
N5 (a whole sentence, "This game was too short to earn coins.", and no (i) in that branch); N6 ("...from solo games and games like
this."). Update the PR body (notes/pr-body-solo-coins-small.md: player-visible changes and checks changed). Run typecheck, the core and
server play-coins/rewards tests, xp.spec and xp-rewards.spec on phone. One still of the strip at 390 for N4. Push to the PR branch and
report; the director watches CI.
