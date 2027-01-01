# Ideas from public games (claude/anticheat-ideas)

## Verdict on 376 August players (Jan 1)
VERDICT ON THE 600. One idea is worth building, pending the July check. It came to 376 different people, not 600: my runners often picked the same busy players. 340 of them are clean and usable (251 at random, 89 improvers; 5,290 games, median 12 each, at most 24 read). None was looked at before the idea was chosen.

WORTH BUILDING: reading which good move was played, with a person's chances refitted on real people, and the first 12 moves left as today (`refit+move late`). I wrote the test down beforehand: no more clean, improving or prepared players than today at today's bars, and more part-time users caught. It passes.
Flagged at today's bars, today → new:
- honest: at random 0 → 0 of 251; improvers 1 → 1 of 89; rated 2100+ 0 → 0 of 66
- honest with 2 / 4 prepared moves planted in every game, per 1,000: 24 / 512 → 18 / 391
Caught per 1,000 (680 simulated careers a kind), today → new; then at bars where each flags exactly 3 of the 340, with the 95% range of the gain:
- every move 968 → 971; 988 → 988
- 40% of moves 175 → 432; 541 → 751 (+68 to +397)
- 30% 46 → 162; 253 → 512 (+13 to +387)
- 20% 10 → 41; 82 → 232 (-3 to +253)
- hard moments only 856 → 915; 944 → 965 (-12 to +53)
- every move, 1 game in 3: 526 → 656; 750 → 809 (-24 to +121)
- 60% of moves, 1 game in 3: 99 → 259; 353 → 521 (+10 to +293)
- every move when behind 38 → 91; 159 → 332 (+3 to +291)
- its top 3 at random 341 → 750; 643 → 899 (+125 to +428)
Blatant ones sooner, too: caught by game 1 / 3 / 5, 126 / 459 / 694 → 162 / 565 / 759 per 1,000; median game 4 → 3.
Cost a day: nothing at 1,000 or 10,000 players, no added search. Code: I estimate 50 to 80 lines plus the fitted numbers; the live check seems to store what it needs already, which I haven't verified.
Doesn't catch: most 20% users, players who copy a person's moves, anyone past Maia's range (left out here). 4 prepared moves a game still puts 391 per 1,000 honest players over, better than today but far too many.
BEFORE IT SHIPS: 340 people can't show a rate like today's 0.6 per 1,000. The duel helper has the frozen version for up to 785 July players. After that I'd want it on several thousand honest players, log-only. The engine users are simulated, with one engine's moves.

THE OTHERS, same 340 people
1. The refit alone: dead. It catches more, but flags prepared players far more often (24 / 512 → 112 / 794 per 1,000) and one more improver.
2. Which good move, from the first move on: dead. Prepared players again (226 / 906).
3. Think time and clock in a person's chances: dead. The same as the refit without them.
4. A player's earlier games as their baseline: dead. It excuses steady engine users: with one honest player flagged, 40% users fall from 187 to 81.
5. Their easy moves as the baseline for hard ones: dead. No difference from the refit.
6. Time against difficulty: not worth it on its own. If an engine user's times ignore the position it adds a little (one honest player flagged: 187 → 225); if they look natural it costs catch.
7. Game to game as "some games with help": no clear gain over today; the duel lane has it.
8. Speed against speed: ratings only, 7 per 1,000 people are 400+ apart (451 people). A prompt to look, never evidence. Catch not measured.
9. Deep check on the heaviest moves: dead. At a quarter of the nodes: needs several hundred honest sides.
Lichess-marked players: only 9, and every reading flags the same number, 2, so they decide nothing.

Not measured: players back after a break, mixed speeds within a player.
**Director:** `refit+move late` goes to the duel helper's July check; if it passes, its own PR, logged only at first. The dead ones stay dead: don't try them again without new evidence.

Newest first. Code: `packages/sim/scripts/anticheat-ideas/` (`data.ts` finds and judges the games, `read.ts` compares ways of reading them, `deep.ts` the deep check, `speeds.ts` ratings at two speeds). Players: Lichess open database, August 2026 (CC0), marked players left out. Unless it says otherwise a number is from 83 clean players over about 6 games each, the same people the ideas were chosen on: **a first look, not a verdict.** About 500 to 600 unseen players are being judged now (run 53050725426); this page changes when they're read.

"At an equal honest rate" means each way of reading gets its own bars, set on one half of the players and read on the other, so it may flag no more honest people than today's.

## Dec 31
| Idea | On how many | Result | State |
|---|---|---|---|
| Which good move was played: a person plays the natural one (Maia's), an engine user the engine's | 44 unseen players, 264 games | Mixed at an equal honest rate: the top-3-at-random kind better, hard moments and "every move, 1 game in 3" worse. Reads prepared openings as engine use, so it leaves the first 12 moves alone | Waits for the 600 |
| A person's chances fitted again on real people | the same 44 | At an equal honest rate better on 40% of moves and hard moments, but flagged about five times as many honest players with 4 prepared moves a game (227 against 45 per 1,000) | Waits for the 600 |
| The same, also reading think time and clock | 30, then 83 | No better than the refit without them | Dead unless the 600 say otherwise |
| Some games with help, others without, added up as such | 83 | No clear gain; the 1 v 1 lane owns it (`duel.md`) | Handed over |
| A player's own earlier games as their baseline | 5,009 moves | Once the level is known, the past predicts the next game's moves 0.0001 a move better at best | Looks dead |
| Their easy moves as the baseline for the hard ones | 83 | No clear gain over the refit | Looks dead |
| Times that don't follow how hard the position is | 337 games | People's times do follow it: the same times shuffled within a game pass a 1-in-100 honest bar in 46 of 337 games. That is only an upper limit: how engine users' times really behave isn't known, and if they look natural this mostly costs catch | Weak |
| Rapid rating far above what blitz says | 451 players, ratings only | 7 per 1,000 people are 400 or more over, so never evidence by itself, at most a prompt to look | Weak |
| Deep-checking only the few heaviest moves | 48 games of one player each | Nothing shows it helps: an all-engine game reads above a person's 93% of the time, the devices alone and the full check both 94% | Dead |
| The deep check with a smaller search on every move | the same 48 | A quarter of the nodes: 94% too, 29 s a game instead of 112. At half the nodes one honest game of 24 read 8.5, where the full check's highest was 4.3 | Alive, needs several hundred honest games first |

Reasoned about, **not measured**:
- Moves that look bad to a shallow search and good to a deep one: Maia should already price these.
- A writing-style model of each player, for shared accounts: needs very many games a player, and is a privacy problem.
- Choosing openings that tell people from engines best: it would change the game.
- Accounts that share the same rare moves: not looked at.
- An evidence rule that holds after every game, in place of the highest value so far: not tried.

## What we learned
- **Gains at today's bars mean nothing by themselves.** The first ones, on 30 players, mostly vanished at an equal honest rate on unseen players.
- Today's model of a person is close to real people: near the best 44.5% expected and 45.9% seen, mistakes 32.6% and 31.1%. It is furthest off at hard moments: mistakes 68% expected, 75% seen.
- A small sample flatters. The full deep check's lead over the devices (97% against 88% on 30 games) was gone at 48.
- Smoothing a fit too much hides the hard moments (45% mistakes expected where 75% happened).

## Not covered
Players past Maia's range, players back after a break, the same player's moves at two speeds, more than about 12 games a player, and players who cheat without a mark (an unmarked player isn't proven honest).

## Papers
Abstracts read: [Chess Signatures of Play](https://arxiv.org/abs/2606.18544), [How Much Can a Few Engine Moves Help?](https://arxiv.org/abs/2601.05386), [Temporal Conditioning for Human Behavioral Cloning in Chess](https://arxiv.org/abs/2611.33106), [Learning Models of Individual Behavior in Chess](https://arxiv.org/abs/2008.10086), [Maia](https://arxiv.org/abs/2006.01855), [Maia-2](https://arxiv.org/abs/2409.20553), [Allie](https://arxiv.org/abs/2410.03893), [anytime-valid inference](https://arxiv.org/abs/2210.01948).
Seen only as search results: Regan's slides ([FIDE congress](https://cse.buffalo.edu/faculty/regan/Talks/FIDE84CongressTalkNoPauses.pdf), [2024](https://cse.buffalo.edu/~regan/Talks/NorthwesternMay2024np.pdf)), [think time over 12 million games](https://cocosci.princeton.edu/papers/RussekThinking2025.pdf). Already linked in our bursts design: [Regan and Haworth 2011](https://ojs.aaai.org/index.php/AAAI/article/view/7951).
