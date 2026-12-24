# Engine audit (Dec 23, 2026)

An audit of Stockfish everywhere in the game, on main `18911aa3`. No game code changed on this branch. Each finding says whether it was
**run** (with its numbers) or **only read**. Fixes marked "tried" were built and measured in a throwaway copy that isn't on any branch.

**Calls made (Dec 23 and 24, 2026, the director):** finding 2 is fixed (#1750) and finding 1 is being built. Finding 3 stays as it is:
fairness before cost. So does finding 4: at the depth that's as fair, a player's own computer takes 2 to 4 times as long (`docs/areas/engine.md`).
Finding 5 waits for the next browser engine upgrade, and finding 6 for the next image. The server stays on Stockfish 17.1.

## Short answers

1. **Move the server to Stockfish 19? No, not now.** Most of the gap in the old reports came from using Stockfish 19 as its own referee.
   With 17.1 as the referee, 17.1 comes out ahead. Taking both together, 19 is at most a little better.
2. **Is the judging fair today?** Yes in every bad-device match simulated here.
3. **Is it as cheap as it can be?** No. Every device runs about twice the big searches it needs, and in small matches about 70% of the engine
   server's audits are made after every person is out.
4. **Are the boss levels in order?** With Maia, yes. Without Maia, Very easy is right and everything from Easy up is far too hard.

## Findings, in the order a player would notice them

| # | Finding | Proof | Cost to fix |
| --- | --- | --- | --- |
| 1 | Without Maia, Easy is about as hard as Hard is with Maia | Run | One number, then a sim |
| 2 | The hidden eval bar still searches, and most big searches run twice on every device | Run | About 10 lines |
| 3 | In small matches, about 70% of the server's audits come after every person is out | Run | About 10 lines, full lane |
| 4 | Solo's re-checks ask the server first, though the repo's cut replays show no gain over a computer | Read, with the repo's numbers | About 15 lines |
| 5 | The next browser engine upgrade would set honest old tabs against new ones | Part run, part read | About 30 lines, before any upgrade |
| 6 | The engine image's Stockfish download has no checksum | Read | One line, with the next image |

### 1. Without Maia, Easy is far too hard

The player's score (a win 1, a draw a half), all 14 bosses together. With Maia: 56 games a level. Without: 28. The 2000 player: 14 each.

| | Very easy | Easy | Medium | Hard | Very hard |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1400 player, with Maia | 99% | 56% | 23% | 12% | 12% |
| 1400 player, without Maia | 100% | 9% | 4% | 4% | 4% |
| 2000 player, with Maia | – | – | 54% | 36% | 21% |
| 2000 player, without Maia | – | – | 11% | 21% | 18% |

A device plays without Maia while Maia loads, when it fails, or when the device can't run it. `BOSS_STAND_IN.upTo` is 1000, so the easy
stand-in covers Very easy (Maia 600) and stops before Easy (1150). From there the boss is Stockfish, whose weakest setting is about 1320
with no blunders. `reports/easy-stand-in.md` already notes this cliff for the tower's floor 14. It is in the main Boss Battle levels too.

**Tried:** `upTo` 1300, with nothing else changed. The draw table already runs to 1400. The same 28 games at Easy went from 9% to 43% (11
wins, 2 draws). With Maia it is 56%, and 28 games can't tell those two apart.

Medium needs its own points in the draw table past 1400, and a sim, before the limit can go higher.

### 2. The eval bar nobody sees, and searches that run twice

The bar has drawn nothing since Nov 1 (`evalBarOn` is always false), but `EvalBar.tsx` still asks for every position's value. That costs a
250,000-node, 8-line search each time. The cache behind it (`TopMovesCache.get`, `runner-tools.ts`) doesn't keep a search it had to start
itself, so the next request for the same position searches again.

Counted in a real online 50 v 50, three browsers in one match, every message to the Stockfish workers logged:

| | Rounds | 8-line searches a device | Different positions | Repeats |
| --- | ---: | ---: | ---: | ---: |
| Today, the game's own pace | 8 | 17, 17, 17 | 8 | 9 each |
| Today, quick test pace | 13 | 29, 24, 25 | 13 | 16, 11, 12 |
| Tried fix, quick test pace | 10 | 8, 9, 8 | 8 or 9 | 0 |

That is battery and heat on every phone. It can also hold up the scores: in the log, a judge's job waited behind the bar's search of the
same position and then ran that search again. This shows on short turns. On a long turn the search is done before the picks lock.

**The fix tried:** the cache keeps the search it starts, and the bar asks for nothing while it's off, except in a boss battle, where the
God King's lines read the value. A gentler version is the cache change alone: no repeats, and the search still starts early at the reveal.

### 3. Audits after everyone is out

From a pair of devices' second job together, every job of theirs is audited on the engine server. In a small match that is nearly every
round. The plan in `reports/engine-budget-plan.md` counts these, but not when they happen. Its own recorded matches (six people, honest)
show it, and so does a new run here with bad devices:

| Match | Audits | Audits with no person still in |
| --- | ---: | ---: |
| Budget plan, seed 1 | 51 | 32 |
| Budget plan, seed 2 | 107 | 67 |
| Budget plan, seed 3 | 101 | 74 |
| This audit, bad devices | 111 | 89 |
| All | 370 | 262 (71%) |

The simulated people pick at random among good and bad moves and are knocked out early, so real matches will have a smaller share.

**These audits can't simply be dropped.** A person who is out still gets the win's XP and coins if their team wins, so the bots' rounds
still decide pay. The safe saving is to make them after the match, on the path that already exists for a spent day (`verifyAfter`). A failed
one still puts a strike on the account, the live server is free for close calls, and those rounds stop waiting about 3 seconds each. It has a
trade-off for fair play, and it would go in the full lane.

### 4. Solo's re-checks go to the server first

`withServerRecheck` asks the engine server for every solo close call and uses the device only when refused, up to 1,000 searches a day.
Eric's order is devices first. The repo's own cut replays put a player really in the top quarter out 0.64% of the time with the deployed
server, 0.63% with a computer's re-check and 0.70% with a phone's in the mix. Each solo game also wakes the server, whose memory is the
larger part of its bill. A computer could re-check itself and leave the server for matches. Phones could keep asking.

Those replays used Stockfish 19 as the referee. With 17.1 as the referee, the server's re-checks are about a point closer than a computer's
(4.66 against 5.75, under "Which is fairer"), so replay the cuts with that referee too, and time a re-check on a slow computer, first.

### 5. Before any browser engine upgrade

Two judges must match exactly. After a deploy with a new browser engine, an old tab and a new tab would differ on honest work. In a run with
some honest devices 0.2 points off, 8 of 9 matches had disagreements (up to 17 in 23 jobs). In the full simulation a device that
differed by 0.1 points from two others took a strike, since that rule doesn't look at the size, and strikes go on the account's fair-play
record. Nothing is wrong today, because everyone runs one build. The fix is to send the engine's build with the speed check and pair only
devices on the same build. Moving only the server's engine doesn't cause this.

### 6. The image's download has no checksum

`scripts/residents/replay.ts` checks its Stockfish file by SHA-256. `engine/Dockerfile` fetches the same file and doesn't. Docker's
`ADD --checksum=sha256:…` does it in one line. It needs a new image, so it can wait for the next one.

## Part 1: Stockfish 17.1 or 19 on the server

### How differently they judge

298 jobs, recorded with the seeds of `reports/judge-replay-parity.md`, each scored with the engine server's nodes, groups and 128 MB hash.
17.1 is npm's WebAssembly build, which gave exactly the server's recorded numbers on 6 positions (31 moves). 19 is a native build, run
through `engine/server.mjs` itself. Differences are in points of a move's loss.

| Compared | Count | Median | 90th | 99th | Largest | 5 or more | 10 or more |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 17.1 and 19, each person's pick | 1,324 | 0.7 | 7.3 | 19.6 | 35.1 | 16.0% | 6.1% |
| A device's quick judge and 17.1, each pick | 1,324 | 0.9 | 9.5 | 28.0 | 47.3 | 19.9% | 9.5% |
| A device's quick judge and 19, each pick | 1,324 | 0.8 | 12.3 | 33.6 | 46.1 | 21.5% | 12.2% |

They name a different best move in 72 of 298 jobs (24%). The server's 17.1 is no further
from what the devices say than 19 is, so mixing the two on one board isn't a fairness cost that 19 would remove. In both cases the worst
honest device was 50.3 points off, under the 60-point line.

### Which is fairer

`reports/container-accuracy.md` found 17.1's re-checks worse than 19's (6.2 points off against 4.8), with 19 as the referee, and said the
referee might lean its way. It does. The same re-checked picks, against each engine's own referee (each move searched alone at 2M nodes):

| Re-check | Mean error, 17.1 as referee | 10+ off | Mean error, 19 as referee | 10+ off |
| --- | ---: | ---: | ---: | ---: |
| None (the quick judge) | 6.84 | 51 | 7.72 | 61 |
| A computer (lite, 2M) | 5.75 | 50 | 6.00 | 43 |
| Stockfish 19, full network, 2M | 5.10 | 37 | **4.75** | 26 |
| Stockfish 17.1, 2M (the server) | **4.66** | 27 | 6.18 | 44 |

273 picks in the 47 positions that have a re-checked pick. Each engine wins with its own referee: 17.1 by 0.4 points, 19 by 1.4. Averaged
over the two, 19 is about 0.5 points closer, so it may be slightly better. The cut replays' 0.64% against 0.37% used 19's referee alone, so
it overstates how much fairer 19 would be. I didn't replay the cuts with 17.1's referee. The two referees also search slightly
differently: mine limits the search to one move, and the report's searches the position after it.

### What moving would take

- **The source doesn't build as it is.** `DECISIONS.md` (Oct 15) says the archive the site serves builds natively. It stops on one typo in
  `main.cpp` (`uci.loop()` for `uci->loop()`). With that fixed it builds with `make build ARCH=x86-64-avx2`. The network came out of npm's
  own file and matches its published hash, so no download from Stockfish's test server is needed.
- **It isn't the stand-in to the last digit.** Native 19 and npm's 19 gave identical numbers on 3 of the first 11 jobs, with a median
  difference of 0.1 points and a largest of 17. I didn't find the cause. The old reports' numbers wouldn't become the server's exactly.
- **It repeats itself.** 30 jobs gave the same numbers in four separate runs, which the replays need.
- **Size and memory:** the binary is 99 MB against a release tar of 80 MB. It peaked at 357 MB with a 128 MB hash.
- **Speed:** native 19 took a median 5.3 s a job here (30 jobs, three processes at once). The 17.1 report has 3.2 s on the same processor
  model, also three at once. npm's two builds, run side by side, also put 19 at about 1.5 to 1.6 times 17.1's time. So one server would do
  roughly 750 searches an hour where it does about 1,200 now. My build has no profile-guided optimization, which releases use.
- **Work around it:** a two-stage image, a new pin in `scripts/residents/replay.ts` (it runs the same file), the `engine-container` check,
  the 60-point line measured again, and the Hidden Boss and Santa's match checked again, since the server plays their moves. That is a
  full-lane change for a small gain at best.

**Recommendation: no.** Look again when there is an official Stockfish 19 release, or when the browsers' engine changes anyway.

**What a person would have to run to close the rest:** native 17.1's speed and memory on this machine weren't measured, since I didn't
download its release. Build both images, then run `STOCKFISH=<file> npx tsx packages/sim/scripts/judge-replay-parity.ts score native <name>`
for each on one quiet machine, and read each container's peak memory. Then do the same on a Cloudflare `standard-2`.

## Part 2: bad devices, through the real lobby code

`many-judges.ts`, one match each, real Stockfish:

| Match | Rounds | What happened | What the liar gained |
| --- | ---: | --- | --- |
| A liar, two that keep dropping, a slow phone | 120 | 26 jobs handed on, 20 late answers checked by the server, no flat round, slowest round 5.9 s. Liar out of judging at round 12; no honest device struck | Nothing: no difference on the 8 rounds the devices scored |
| A liar and one honest phone | 120 | Liar out of judging at round 18, then the honest phone scored alone | Nothing: 70.5 points of true loss, 100.9 applied |
| A liar, no engine server | 94 | Third devices settled 2 disputes, liar struck twice | Nothing: 162.5 and 162.5 |
| A device that barely searches | 116 | Struck twice, no honest device struck | Nothing: no difference on the 7 rounds the devices scored |

In the second match the applied loss is higher because the server's deeper numbers scored those rounds. One device alone scores the round,
and the match then pays as solo, as designed. Phones and computers run the same single-thread build, and
`e2e/judges.spec.ts` checks in CI that an emulated phone and a computer give identical answers. Real phones weren't tested here.

## Part 4: boss levels

`tower-sim.ts win`, seed 1, a Maia player rated 1400. Points with Maia out of 4 games, then without Maia out of 2 (60,000 nodes and
250,000 nodes). The level totals for this player and a 2000 player are under finding 1.

| Boss | Very easy | Easy | Medium | Hard | Very hard |
| --- | ---: | ---: | ---: | ---: | ---: |
| alfil | 4 / 2 | 2.5 / 1 | 2 / 0 | 0 / 0 | 0.5 / 1 |
| bigboy | 4 / 2 | 3 / 0 | 0 / 0.5 | 2 / 0 | 0 / 0 |
| clown | 4 / 2 | 2.5 / 0 | 0.5 / 0 | 0 / 0.5 | 0 / 0 |
| folio | 4 / 2 | 2 / 0 | 0.5 / 0 | 0 / 0 | 0 / 0 |
| gardener | 4 / 2 | 2.5 / 0 | 1 / 0 | 0 / 0 | 0.5 / 0 |
| gingerbread | 4 / 2 | 2.5 / 0.5 | 1 / 0 | 0 / 0 | 0 / 0 |
| grex | 4 / 2 | 2 / 0 | 1 / 0 | 0 / 0 | 1.5 / 0 |
| hollow | 4 / 2 | 3 / 0 | 1 / 0.5 | 0.5 / 0 | 0.5 / 0 |
| hopper | 4 / 2 | 3 / 0 | 1.5 / 0 | 1 / 0 | 1 / 0 |
| moo | 3.5 / 2 | 1 / 0 | 0.5 / 0 | 0 / 0 | 0 / 0 |
| pig | 4 / 2 | 1 / 0 | 0 / 0 | 0.5 / 0.5 | 2 / 0 |
| sawyer | 4 / 2 | 1.5 / 1 | 0.5 / 0 | 1 / 0 | 0 / 0 |
| smudgy | 4 / 2 | 3 / 0 | 2.5 / 0 | 0.5 / 0 | 1 / 0 |
| tiger | 4 / 2 | 2 / 0 | 1 / 0 | 1 / 0 | 0 / 0 |
| **Points of 56 / of 28** | **55.5 / 28** | **31.5 / 2.5** | **13 / 1** | **6.5 / 1** | **7 / 1** |

**With Maia the levels are in order.** For the 1400 player each level is harder than the one before, up to Hard. Hard and Very hard come out
the same because that player loses nearly everything at both. The 2000 player tells them apart: 54%, 36%, 21%. Where one boss's row steps
the wrong way, it is by 2 points of 4 at most, which so few games can't settle.

**Without Maia only Very easy is set apart.** Easy, Medium, Hard and Very hard are all lost by the 1400 player, and the 2000 player does no
better at Medium than at Very hard (11%, 21%, 18%).

## What wasn't done

- Nothing touched the live site, staging or Cloudflare, and no image was built or pushed.
- Part 2 has one match a scenario. In part 4 the level totals are the result to use: a single boss's row is only 2 to 4 games.
- Raids, Classic and Squads weren't run for part 3.
