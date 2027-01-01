# Crowd modes: the room record (claude/anticheat-crowd)
What it is: how hard a position was, measured by the others in the room and their ratings; then how well "a person of some strength" explains a player's picks against "an engine on some of them", added over the newest 30 matches. A prototype in `packages/sim/scripts/crowd-*.ts`; nothing live. Simulated unless it says real; people are Maia at mixed strengths, and the engine isn't ours (it plays our best move about 80% of the time).

**Jan 1, 01:05: good for watch and as evidence; NOT ready to pool anybody by itself.** Simulated honest players pass, but real people read more engine-like than simulated ones.

**The rule tested** (fixed in 5e561cc73 before the 2015 people were read): today's pool level with the picks from move 15 on leaning the same way, or the record over its bar with those picks saying it by themselves.

**Real people**
- 2015: 173 people, 5 to 10 games each (middle 7), 9,502 counted moves. Pooled 0, on watch 1; today: review 1, pool 0. That only rules out more than about 17 in 1,000, over 7 games.
- Real against simulated at the same rating, in 30-match careers redrawn from each person's own games (exaggerates luck for both), % pooled: 2015 3.5 against 1.1, gap 2.3 points (0.8 to 4.2); 2014 (100 people) 3.1 against 1.0, gap 2.1 (0.3 to 4.4). Today's pool on the same careers: 0.4 and 0.0; today's review: 2.1 and 2.5.
- At 2100 and up in 2015 (39 people): 5.7 against 1.7.
- One redraw of the rooms moved the number between 2.3 and 4.0, so always average several.
- Past known theory, real people play the engine's best move about as often as expected at moves 5 to 8 (2014: +0.5 points, give or take 2). Later in the game they play it 3 to 6 points more often than Maia at their rating: the likely cause of the gap.

**Simulated, 2015 positions**, pooled within 3 / 5 / 10 / 30 matches, %, 200 of each, today -> the rule
- Honest, 6,000: 0 -> 1 (95%: under 0.9 per 1,000). On watch 14.
- Every move: 15/39/78/100 -> 73/96/100/100.
- Half the moves at 1500: 0/1/1/6 -> 3/11/32/97. 30%: 0 -> 0/2/6/48. 20%: 0 -> 0/0/0/16.
- A run of 4 engine moves a match: 0/0/0/2 -> 4/10/32/90. A run of 6: 0/2/4/20 -> 16/43/80/100.
- On watch by 10 / 30: half 76/100, 30% 36/88, 20% 12/48, run of 4 74/100.
- Engine agreement at about 72%: every move 45/86/97/100, 30% 1/2/4/22. With 10 real people in the room: every move 50/78/98/100, 30% 0/0/0/12.
- On the first bank, people who choose among the engine's lines are found more slowly than today (61 against 85% by 10 matches); watch has 83 to 85% of them by then.
- Prepared in every match, 2 / 4 / 6 / 8 / 10 moves, pooled of 1,000 within 30: today 0/0/2/5/86 -> 0/1/1/1/4. First bank: 0/0/113/967/1,000 -> 0/1/10/26/35.

**Where the later picks start:** move 11 or 13 finds early runs sooner, and pools more of whoever prepares past it. On real people both gave 4.0% against 3.5 from move 15: no clear difference.

**Way out** (simulated, 60 matches from the first pooling): a look after every pool match, one automatic release, then a person. Honest players spend about 10 matches in the pool, today 45 to 60. A second automatic release mostly helped people who stop only while pooled. Needs human-like players in the pool's rooms.

**Cost:** every match checked, 3 crowd matches a player a day: $0.11 a day at 1,000 daily players with 50 real people a room, $0.57 with 10; ten times that at 10,000. Starting the check only when the free readings say about 2.7 to 1 lowers it, with catches within about 5 points.

**Dead:** pairs who agree more than their strength explains (friends on a call look the same). A position's shape alone, without the room. The deep check's best move alone: another engine plays it 70 to 85% of the time. Raising the bar for 2nd and 3rd choices did not close the real-people gap.
**Alive:** evidence added across modes (20% users 58 -> 100%, small simulated test). A higher bar on best moves only, as a reason for a person's look: 2.0 and 1.4% of real careers, near today's review, but noticed on these same people.

**Next:** correct the baseline for how real people play late in the game, using 2014 and 2015, then one test on a third month with people who have 30 or more games.

**Corrected (Jan 1, 01:50Z), on real people's games redrawn to 30 matches:** the record's watch reaches 7.5% of them on 2015 and 5.8% on 2014, today's one-match rule 29.9% and 31.9%. So never quote "1 on watch of 173" alone. A watch costs the player nothing. The pool rule holds 2.6% of real people on 2015 against 1.2% of simulated ones, and 3.3% against 0.9% on 2014: one more reason nobody is pooled by it.

A pick counts only with at least 9 others in the room, so small 50 v 50s aren't covered by the room record. That changes none of the numbers here.

## The way out of the pool (Jan 1, 02:11Z; to be built after the sealed test)
Today's rule looks once, after 20 matches, and needs 10 of them with 8 or more counted picks; in the 2015 games only a third of matches have that many. The new rule reads the stored room numbers after every pool match, with no deep check, and frees once they clearly read as a person: 2.5 by 40 picks, or 4.5 on the later picks by 80.

Real people, their own games redrawn to 30 matches, let out:
| | Today | New |
|---|---|---|
| 2015 (173 people) | 14% | 79%, middle match 12 |
| 2014 (100) | 23% | 83%, middle match 11 |
| 2100 and above, 2015 (39) / 2014 (17) | 24% / 25% | 69% / 85% |
| Those who reached a pool rule in some redraw, 2015 (23) / 2014 (13) | 3% / 12% | 36% / 76% |

Simulated engine users who carry on in the pool, let out within 60 matches (48 a kind): best move every time, 2nd or 3rd choice, runs of 4: 0% both ways. Half their moves 0 -> 2%; 40% 0 -> 6%; 30% 0 -> 40%; 20% 0 -> 79%. Today's pool rule hardly pools the last two in the first place.

**Decided:** for a first pooling by the crowd, one automatic release, then a person; the lock as it is. **Written down before the sealed file exists:** on the 247, their own 30 games in order, both rooms, seeds 21 to 24, it holds if at least 65% are let out within 30 matches and at most 5% of the same people with an engine's best move planted on half their moves. It merges only then, after a review.

**Decided (director, Jan 1, 01:02Z):** the record is built for watch and as evidence beside a case; today's pool rule stays; no pooling by the record alone before real players on our site read clean; the way out is measured with today's rule, then built.
