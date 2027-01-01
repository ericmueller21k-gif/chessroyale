# Crowd modes: the final table (Jan 1, 01:01Z)

From the crowd lane (crowd.md). Decided on it: build the room record for WATCH and as evidence only; today's pool rule stays; the way out is measured with today's rule first; pairs dropped.

THE ANSWER: the new rule catches far more than today's, but it is NOT ready to pool anybody by itself. Simulated honest players pass. Real ones read more engine-like than simulated ones, and the 2015 people confirm it. Build it for watch and as evidence for a person; keep today's pool rule.

1. REAL PEOPLE: 173 new ones from January 2015, 5 to 10 games each (middle 7), 9,502 counted moves. The rule was fixed before I read them (5e561cc73).
- Over their own games: new rule pooled 0, watch 1; today: review 1, pool 0. But 0 of 173 only rules out more than about 17 in 1,000, and only over 7 games.
- REAL AGAINST TWIN, in 30-match careers redrawn from each person's own games (this exaggerates luck; the twins, Maia at their rating, go through the same). % flagged, 95% range in brackets:

| | 2015 real (173) | twins | 2014 real (100) | twins |
|---|---|---|---|---|
| Today, pool | 0.4 (0 to 1.1) | 0.0 | 0.0 | 0.0 |
| Today, review | 2.1 (0.6 to 4.0) | 0.6 | 2.5 (0.5 to 5.2) | 1.1 |
| New rule, pool | 3.5 (1.9 to 5.3) | 1.1 | 3.1 (1.3 to 5.4) | 1.0 |
| Higher bar, best moves only | 2.0 (0.9 to 3.3) | 0.5 | 1.4 (0.2 to 2.9) | 0.4 |

The new rule's gap is 2.3 points (0.8 to 4.2) in 2015 and 2.1 (0.3 to 4.4) in 2014. At 2100 and up (39 people, 2015) it's 5.7 against 1.7. So it fails your bar of "no more honest people than today". Raising the bar for 2nd and 3rd choices did not close the gap. I can't tell whether anybody is in both months, or whether one of these people had help.
- Later moves starting at 13 or 11 instead of 15: 4.0 and 4.0% of real people, against 3.5. No sign that real preparation punishes the lighter cut, but it doesn't help either.

2. SIMULATED, on the 2015 positions: 6,000 honest, 200 of each engine user, engine agreement about 80%, 50 people in the room. % found within 3 / 5 / 10 / 30 matches.

| | Today, pool | New rule, pool | New, on watch |
|---|---|---|---|
| Honest, of 6,000 | 0 | 1 (0.2 per 1,000; 0.0 to 0.9) | 14 |
| Every move | 15/39/78/100 | 73/96/100/100 | 97/100/100/100 |
| 50% of moves, 1500 | 0/1/1/6 | 3/11/32/97 | 18/38/76/100 |
| 40% | 0/0/0/2 | 0/6/12/76 | 6/20/54/98 |
| 30% | 0/0/0/0 | 0/2/6/48 | 2/8/36/88 |
| 20% | 0/0/0/0 | 0/0/0/16 | 2/5/12/48 |
| 30%, 2000 | 0/0/0/1 | 0/1/4/31 | 4/10/24/72 |
| Run of 3 a match | 0/0/0/0 | 1/3/13/75 | 7/20/52/98 |
| Run of 4 | 0/0/0/2 | 4/10/32/90 | 17/34/74/100 |
| Run of 6 | 0/2/4/20 | 16/43/80/100 | 57/80/99/100 |
| Hard positions only | 4/9/20/64 | 26/50/86/100 | 57/82/98/100 |
| Chooses among its lines | 1/4/22/70 | 6/14/36/96 | 18/32/64/100 |
| Same, half the moves | 0/0/0/0 | 0/0/0/2 | 1/2/4/18 |
| Sound, never the best | 0/0/0/0 | 27/62/90/100 | 64/92/100/100 |
| Sound, never in the top 3 | 0/0/0/0 | 0/0/0/0 | 0/0/0/0 |

- Engine agreement about 72% (1,500 honest: 0 pooled; 100 a kind): every move 45/86/97/100, 30% 1/2/4/22, run of 4 2/2/11/74, among its lines 6/10/27/95.
- Only 10 real people in the room (1,500 honest: 1 pooled): every move 50/78/98/100, 30% 0/0/0/12, run of 4 0/0/5/44, run of 6 2/6/34/97.
- People who choose among the engine's lines: on the first bank the new rule is SLOWER than today (61% against 85% by match 10). Watch has all of them by match 30 there and 83 to 85% by match 10, so watch does cover them. I haven't tested the case reader on them.
- Prepared in every match, pooled of 1,000 within 30, 2 / 4 / 6 / 8 / 10 moves: today 0/0/2/5/86, new 0/1/1/1/4. First bank: today 0/0/113/967/1,000, new 0/1/10/26/35.
- Earlier runs, with the bar for 2nd and 3rd choices still at 10: odd rooms (beginners, masters) pooled 2 of 1,500 honest each. With 30% engine users in the room, runs of 4 fall to 10% and 30% users to 0 unless flagged people's picks are left out. Leaving them out didn't feed on itself.

3. WAY OUT (simulated, 60 matches from the first pooling): a look after every pool match, one automatic release, then a person. Honest players spend about 10 matches in the pool, today 45 to 60. Prepared 2 to 6 moves: about 27; 8 to 10: about 56, so a person or the case reader takes them after 20. People a month at 1,000 daily players: under about 1 by simulation, but section 1 means I can't promise that for real people.

4. COST: every match checked, at 3 crowd matches a player a day: $0.11 a day at 1,000 daily players with 50 real people a room, $0.57 with 10; ten times that at 10,000. Starting the check only when the free readings say about 2.7 to 1 lowers it. Code: about 1,160 lines of prototype; I'd guess 300 to 400 live.

5. WHAT IT WOULD NOT CATCH: sound moves outside the top three; half-time choosing among lines; 20% users mostly; early runs in short matches; part-timers with few real people or many engine users in the room; people who switch off while pooled.

6. RECOMMENDATION
- Room record for WATCH and as evidence beside a case: build.
- Room record pooling by itself: needs real players first.
- The higher bar as a reason for a PERSON's look: promising. It flags about as many real people as today's review (2.0 against 2.1; 1.4 against 2.5) and finds 50% users 92% of the time within 30 matches (today's review 36), runs of 4 84 (10). But I noticed it on these same people, so it needs a fresh test. Used beside today's review, it would add to the flags.
- One automatic way out, then a person: build; worth having with today's rule too, but measure it there first.
- Evidence added across modes: simulated only; treat as evidence, not a trigger.
- Pairs of players who agree: dropped. Squads' duty picks: copies carry little; an estimate only.
