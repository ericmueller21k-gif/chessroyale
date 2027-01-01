# Not engines: unfair play without one

Branch `claude/anticheat-not-engines`. Newest first. Everything here is simulated on the game's own rank math, with simple simulated people, so read the numbers as directions. No production data was read.

## Jan 1: where it stands

| What | Result | State |
|---|---|---|
| 50 v 50: small matches have a daily limit on rank points | Picked by Eric | Built (`0ece96ebc`), in review |
| One-sided 1 v 1 pairs, listed on the review page | Honest pairs listed at most 0.87% of the time, most kinds 0 | Built, its own PR after the limit |
| One account that gains from several, and "Looked at" on the pairs tab | Honest accounts listed at most 1.63% of the time (rated 300 too low, 20 regular opponents). Five accounts giving away every game: found 84%. Giving away half: 0 to 19% | Built Jan 1, a patch: `notes/patches/not-engines/pairs-many-and-looked.patch` |
| 50 v 50: two accounts on one device aren't each other's opponents, as two in one party already aren't | No sim. A family loses one opponent each | Built, its own PR after the pairs |
| Repeated pairs in 50 v 50 | Can't be judged before real results | Waiting for the opening |
| Losing on purpose, second accounts | Nothing to gain in rank | No rule yet |

50 v 50's own numbers, and what was tried and dropped there, went to the director by message. They belong here once both 50 v 50 changes are live.

## One-sided 1 v 1 pairs: alive

Two accounts with 15 or more rated games against each other in 30 days, one winning 70% or more and 3 standard deviations above what their ratings said. Shown only: it opens no case, moves no level and stores nothing.

- **Honest look-alikes, 10,000 pairs each:** friends 300 and 600 apart, and a coach with a pupil 800 weaker, are listed 0.00% of the time. Someone rated 300 too low is the likeliest to be listed, up to 0.87%.
- **Every game thrown:** 63 to 100% of pairs are found, more the more they play.
- **Dead: the same rule without the 70%.** A coach who lets the pupil win 1 game in 10 was listed in 25 to 97% of pairs.
- **Its price:** a strong account that gives away only some games to a much weaker one looks like that coach and is missed.

## Repeated pairs in 50 v 50: waiting

Whether honest regulars would be listed depends on how much skill shows in a real 50 v 50, which nobody knows yet. If as little as today's settings assume, none are. If people differ about 4 times more, 1 to 67% are. Real results after the opening settle it, so it should be measured again then.

## No rule yet

- **Losing on purpose:** five thrown placements leave a player 951 rank points behind an honest twin after 10 games (`reports/ranked-1v1.md`), and no prize found here is split by rank. It does spoil games for weaker people.
- **A strong player on a second account:** new accounts already meet new accounts first. In its first 60 games a 2100 meets someone 200 or more weaker in a middle of 6 games, a 2400 in 14.

## Not done

- Squads' rank has neither 50 v 50 change. It should get its own look once those are live.
- Whether moves far below a player's own usual give away a thrown game: not tested. Moves are kept 30 days, so it could be.
