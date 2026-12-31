# Ideas from public games (claude/anticheat-ideas)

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
