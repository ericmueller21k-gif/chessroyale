# Fairer reviews and reports

Branch `claude/fair-reviews` (sha 500e16f13, Dec 31). State: alive, built and tested, with an independent reviewer; not merged. PR body: `notes/pr-body-fair-reviews.md`. Decision: `docs/decisions/2026-12-31-fair-reviews.md` on the branch.

## Dec 31: what is built

**1. The crowd's review reads an average.** The scores of the newest 10 matches in 30 days with 4 counted moves or more, added up and divided by how many there are (by 5 when there are fewer), at 3.5 or more. All crowd modes count together. `reviewAverage()` in `packages/anticheat/src/fairplay.ts`; settings `FAIRPLAY.levels.reviewAverage`, `reviewOver`, `reviewCounted`. Before: the best match at 8, or the best two adding up to 12.
Unchanged: a watch (one match at 3), the pool's bars, the new-account rule.

**2. A cheating report asks for the deep check; only the games decide.** It opens no case. It puts the player's newest 5 matches and 1 v 1 games, the reported one and those of the next 2 days in the deep check's queue, once in 7 days per player however many report. `askDeep()` in `packages/server/src/fairplay.ts`; settings `FAIRPLAY.reports`. Every report stays on the case page. Other reasons still open a watch for a person to read.

**3. Old cases are let go.** A case that rests only on the earlier rules is read again and goes to watch or closes, its held results counting again (`letGoOld()`). Anything a person, evasion or 1 v 1's own review spoke for stays.

## The table (simulated, the built code)

`crowd-review-sim.ts` from `claude/anticheat-crowd`, 30 matches a player. In review or the pool within so many matches. "Before" is the earlier rule read off the same players' final scores, so take it as close, not exact.

| Honest players, per 1,000 | 3 | 5 | 10 | 20 | 30 |
|---|---|---|---|---|---|
| Before (7,200 players) | 6 | 22 | 74 | 166 | 246 |
| **Now** (the same) | 0.1 | 2.2 | 4.2 | 8.2 | 12.4 (95% range 10.1 to 15.2) |

Left out of those 7,200 and worse: honest players simulated at 2700, 105 per 1,000 within 30. Prepared openings at 1700: 5 per 1,000 of 400. The kinds that always play the likeliest move for their level read high too (2000: 25; 2400: 85; 2600: 105, of 400 each).

| Engine users at 1500 or so, percent of 200 each | Before: 3 / 10 / 30 matches | Now: 3 / 10 / 30 |
|---|---|---|
| Every move | 96 / 100 / 100 | 90 / 100 / 100 |
| Another engine, every move | 96 / 100 / 100 | 88 / 100 / 100 |
| Hard positions only | 38 / 88 / 100 | 18 / 74 / 100 |
| Only when their own move is a mistake | 34 / 81 / 100 | 18 / 83 / 100 |
| 1st, 2nd or 3rd choice | 51 / 94 / 100 | 23 / 90 / 100 |
| 2nd or 3rd choice, every move | 0 / 9 / 32 | 0 / 0 / 0 |
| 40% of moves (two kinds) | 2 to 6 / 16 to 24 / 54 to 70 | 0 / 0 to 5 / 2 to 9 |
| 20 to 30% of moves (six kinds at 1500) | 0 to 1 / 2 to 9 / 8 to 41 | 0 / 0 / 0 to 1 |

**What it costs, plainly:** part-time engine users mostly drop out of the crowd's review. They still reach a watch (66 to 99% within 30 matches). The review found them before by a bar that also caught about a quarter of honest players. Finding them properly is the crowd lane's room record (`crowd.md`).

Real people (the crowd lane's run, 100 people at about 7 games each): 0 of 100 reach the average at 2.5, 3, 3.5 or 4; the highest reads 2.03. Too few to prove a lower bar, no reason to raise this one. 3.5 stays.

## What we decided, and why

- **4 counted moves at least:** a match left early says nothing either way.
- **A match scoring 8 is deep-checked in full** (`deep.fullScore`). A watch's match is read for 8 moves, and the one-match pool bar needs 12, so the new review rule would have weakened the pool without this.
- **1 v 1 places only past Maia's range** (about 2380). The cost lane found that reading every game inside it puts more honest people in review (28 to 53 of 1,256); past it, 1 to 2 of 1,040. A report must not hurt the person reported.
- **A reporter** must be signed in, have shared a match, and be no test account. 5 places in 7 days; none while the last 30 days' came back clean for 3 players with no review among them.
- **7 days, 5 games, 2 days** are the cost lane's judgment from the price of a deep read; 5 places a reporter is ours. None was simulated.
- **A new account linked to a pooled one** follows the same average.

## Open, help wanted

1. Nobody has measured the crowd's deep-check queue with reports in it (500 searches a day).
2. Strong honest players still read high (2700 above): the average helps them least.
3. Prepared openings beyond the one kind tested.
4. A player with only cheating reports isn't in the admin's list of open cases; their page opens by id.
5. An account pooled earlier through a link, on one match under the old bar, isn't let go by itself.
6. Closing a review opened by today's rule belongs to `by-itself.md`. A caution: an average also falls when someone plays quiet matches after a strong one, so say which matches must read clean.

## Lessons

- A new read per player at a match's end broke the cap of 120 database calls a wake (`match-end-save.test.ts`). Fold it into a read that's already there.
- Run the whole server suite, not the files you think you touched: 7 checks elsewhere depended on the old rules or on a query's exact text.
