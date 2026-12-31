# Crowd modes: the room record (claude/anticheat-crowd)
What it is: how hard a position was, measured by the others in the room and their ratings; then how well "a person of some strength" explains a player's picks against "an engine on some of them", added over the newest 30 matches. A prototype in `packages/sim/scripts/crowd-*.ts`; nothing live. Simulated unless it says real; people are Maia at mixed strengths, the engine isn't ours (it plays our best move about 80% of the time).

**Dec 31, 23:30, prepared players: solved in the sim, alive.** The pool also needs the picks from move 15 on to say it by themselves. Bars set on other players, then run fresh. Per 1,000 within 30 matches, today's pool -> the record's:
- Honest, 15 kinds, 5,850 players: 0 -> 0 (95%: under 0.7). On watch: 1.5.
- 8 prepared moves in every match: 8 / 15 / 946 -> 8 / 0 / 8 (held-out positions / 10 people in the room / first bank, 130 each). 10 moves: 100 / 131 / 1,000 -> 0 / 8 / 15.
- Real people, 100, about 7 games each: 0 pooled, 0 on watch (rules out only more than about 37 per 1,000). Bars were partly chosen on them; a second set is being scored.
- Real people play the engine's best move past known theory about as often as expected at moves 5 to 10 (2,067 moves at moves 5 to 8: +0.5 points, give or take 2), so deep preparation in every game looks rare.

**Pooled within 3 / 5 / 10 / 30 matches, %, 100 of each** (held-out positions; first bank)
- Every move: today 21/46/83/100; 55/92/100/100. Record 75/90/100/100; 46/66/94/100.
- Half the moves at 1500: today 0/0/0/2; 2/2/2/4. Record 5/15/32/97; 7/10/32/82.
- 30% at 1500: today 0. Record 1/2/9/60; 0/1/13/44. 20%: today 0 to 1 by 30. Record 13; 12 by 30.
- A run of 4 engine moves a match, 1500: today 0. Record 1/15/32/89; 1/3/5/14. On watch by 10 matches: 81; 56.
- A run of 6: today 0/3/6/30; 1/2/3/6. Record 18/49/77/100; 3/7/9/28. On watch by 10: 99; 81.
- Real people with an engine on every move, about 7 games: today 78, record 97 of 100. Half: 4 -> 23. 30%: 0 -> 3.
Weak: on the first bank the record is SLOWER than today for every-move users (66 against 92% by match 5), because few picks there come after move 15. Runs early in a match look like preparation and mostly reach only the watch list. With 10 real people in a room everything part-time is far slower.

**Way out, 60 matches from the first pooling.** Not final: the runs were cut off by a time limit, so some engine kinds are missing, 9 to 40 of each kind here. (a) matches with engine help against honest rooms, (b) matches an honest player spends in the pool, average (middle).
- Today (one look, then a person): (b) 44 (60) first bank, 60 (60) held-out. (a) 20% users 1; 30% and up 0.
- One look a match, 12 to 1 for a person: (b) 13 to 16 (11 to 13). (a) 20%: 10 to 14; 30%: 0; 40% and up 0.
- Two steps (4.5 to 1 with 25 moves; second stay 33 to 1 with 60 moves; then a person): (b) 8 to 10 (7 to 8). (a) 20%: 22 to 31; 30%: 2 to 6; 40%: 0.5; half or more 0.
- Quicker first step (2.7 to 1 with 20 moves): (b) 6 to 7 (5 to 6). (a) 20%: 31; 30%: 6; 40%: 1 to 2.
- Whoever stops cheating is out as fast as an honest player. Of 1,020 honest stays (without prepared players), none came back.
Needs human-like players in the pool's rooms (Maia residents do).

**Dead:** pairs who agree more than their strength explains (friends on a call look the same). A position's shape alone, without the room: honest people need far higher bars. The deep check's best move alone: another engine plays it 70 to 85% of the time, the best of either check 84 to 91%. Bars from simulated people only.
**Alive, not run:** evidence added across modes (20% users 58 -> 100% in one early test, 60 of a kind or fewer).

**The lane's view:** use the record for watch and as extra evidence first; for the pool it isn't better than today on every-move users in short matches. The 2015 real people decide next.
