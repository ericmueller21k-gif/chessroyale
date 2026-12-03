## HunChess AntiCheat: the slow total (Fable's 1.1), and #1157's last follow-up

Full lane (fair play). Brief: `notes/briefs/fable-anchor-fixes-and-slow-total.md`. Players see nothing new. Built on #1157 (merged).

### What changed

Someone using the engine on 20 to 40% of their moves stayed under the bars for as long as they liked, because the 1 v 1 level only
ever added up the newest 10 games. Now the run over the games goes on past the window: the newest **30 games of the last 90 days**
since the case's last decision, each game past the newest ten allowing **0.3** of evidence, against the same bars
(`FAIRPLAY.duel.slow`; anticheat `duelSlowTotal`). It is the existing route, longer, not a new one. Up to ten games nothing changed.

- anticheat: `strongestRun` reads the older games; `signals.slow` and a reason line say what it read. The lock doesn't read it
  (`duelLockSettings`): the newest ten pool games at 2 times the bars, as before.
- server: `duelInputs` reads the slow total's games for every relevel (60 rows at most, 20 before); the case page reads the same
  ones, so its level is detection's.
- sims: both read the older games; `DUEL_SLOW='{"games":10}'` is the paired "before".
- **Results as evidence were measured and left out** (below). No switched-off code ships for them: the measure is in the
  real-games script.

### How the settings were chosen

The rule was written and pushed before any number was read (`docs/decisions/2026-12-02-anticheat-slow-total.md`, commit 94906003):
no clean real player reviewed that today's rules don't review; among those candidates the highest catch at 30% of moves within 30
games; results only if they earn catch at no honest player's cost; nothing shipped under 10 points of gain.

### Real games (`reports/anticheat-slow.md`; batch runs 46942359593 and 46959973709, sealed, from a throwaway branch)

12,840 sides of fresh real players: 160 clean at random over 40 games, 40 improvers and 60 steep improvers over their games 51 to
80, 60 new accounts over 30 games, 82 players Lichess marked.

| | Before | After |
| --- | --- | --- |
| Honest reviewed per 1,000: at random (160) | 0 | 0 |
| improvers, 150+ in 50 games (40) | 0 | 0 |
| steep improvers, 350+ in 50 games (60) | 0 | 0 |
| new accounts (60) | 17 (1 player) | 17 (the same player) |
| prepared, 4 engine moves past theory every game (160) | 706 | **838** |
| Engine on 20% of moves, reviewed within 10 / 20 / 30 games | 1% / 2% / 3% | 1% / 4% / 8% |
| Engine on 30% of moves | 11% / 33% / 43% | 11% / **41% / 62%** |
| Engine on 40% of moves | 49% / 72% / 84% | 49% / 81% / 91% |
| Another engine than the judge's on 30% of moves | 2% / 9% / 15% | 2% / 14% / 26% |

- None added among 320 clean players: the 95% range of what it adds is 0 to 12 per 1,000.
- An honest player's evidence falls over a longer run: the highest at random is 3.0 over 30 games (6.4 over 11). One improver in 40
  adds up (14.8 over 30 games); the allowance puts them at 8.8, and at watch. An allowance of 0.15 reviews them.
- The shipped `duelLevel` agrees with the sweep's read on 214 of 214 careers.
- **The trade:** real clean players paid nothing here. Prepared players pay (706 → 838 per 1,000 at four engine moves a game: the
  open item on engine preparation). The sims' honest people pay too (below).

**Results as evidence.** Counted at half or all of the moves' evidence they add about 10 points of catch at 30% of moves if such a
player plays 200 points above their rating (62% → 72%), one more review among the 82 marked players, and one reviewed honest
improver in 40 at every setting that keeps the catch. Left out; a fact on the case page; reopen with a larger improver sample.

### The sims, paired (the same draws with and without the slow total)

Both on GitHub's runners. The sims' honest people read more like an engine than real players do, so their honest numbers are an
upper bound; on real players the slow total added no review among 320.

| | Without | With |
| --- | --- | --- |
| 1 v 1 sim: held-out steady people reviewed per 1,000 within 30 games | 67.0 | **87.3** |
| held-out improving 1300 → 1800 in 50 / returning, within 100 games | 590 / 354 | 775 / 491 |
| people drawn from Maia / stress, per 1,000 | 0.3 / 6.7 | 0.3 / 7.7 |
| engine on 30% of moves at 1200 / 1500 / 1800 / 2100, within 30 games | 42 / 32 / 16 / 6.5% | **65 / 48 / 26 / 11%** |
| engine on 40% of moves at 1500 / 2100 | 93 / 54% | 99 / 76% |
| slow climber (20% → 40% of moves), within 100 games | 76% | 94% |
| Pool sim, shipped rules: honest pooled per 1,000 in 21 days | 27.4 | **31.8** |
| honest locked at 2 times the bars | 0 of 15,888 | 0 of 15,888 |
| prepared players locked, theory skipped / not | 0 / 118 of 525 | 0 / 129 of 525 |
| engine on 30% / 40% of moves pooled within 21 days | 0% / 21% | 5.6% / 57% |

Runs: 1 v 1 sim 47044858859 (without: it reproduced the committed report byte for byte) and 47045214388 (with); pool sim
46944142496 (without, #1157's) and 47044812375 (with, the two shipped-rule runs; the pool report's body is still the run without, its
new top section says so).

**The lock stays on the newest ten pool games.** It first read the longer run too; the pool sim (47025261042) then locked 306 of 525
engine-prepared players without the theory skip, from 118, for 3 points more of the engine users who carry on the same there. So `duelLockSettings` leaves the
slow total out: it pools, it doesn't lock.

### #1157's follow-up: real improvers cut by climb (the review's S4)

`claude/anticheat-anchor-followup` (the delta review's S1, S2's wording, the nits and this number) is merged into this branch:
merge that one first, or this one carries it. #1157 merged before the judging batch finished, so its last number lands there and here (`reports/anticheat-real.md`, "Steep improvers at the
top of their rating"; the decision `2026-12-02-anticheat-anchored-review.md`): **0 of 60** clean real players who climbed 350 or more
within 50 games (median 568) are reviewed with an anchored game read at the top of their rating (95% range 0 to 60 per 1,000; their
highest run 5.4 against 14), and 0 of 40 who climbed 150 to 350 (highest run 8.6).

### Checks changed (old → new)

- anticheat `decide.test.ts`, "the lock's bars": `duelLockSettings(1)` equalled today's settings; it now equals them with the slow
  total left out (`slow.games` at the window), since the lock doesn't read it.
- No other check changed or removed. New: the slow total's tests in anticheat `duel-fairplay.test.ts` (5), `decide.test.ts` (the
  lock reads the newest ten pool games only) and server `fairplay-duel-detection.test.ts` (1).

### Also in this branch

- The scale helper's pipeline commit b10ab2e9 (`seal.ts`, the second pricing in `judgeSide`), merged in because `slow.ts` builds on
  it. Merge after `claude/anticheat-real-scale`, or its files show in this diff too.
- The throwaway branch `claude/anticheat-slow-batch` holds only the judging plan (no names, ids or moves): the director's to delete.

### Tests run

`npm run typecheck`; anticheat (all); server `fairplay-duel-detection`, `fairplay-duel`, `fairplay-admin`.
