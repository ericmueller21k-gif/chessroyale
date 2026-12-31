# Modes without a check of their own (lane C)

Branch `claude/anticheat-modes`. Newest first. "Today" is read from the code on main (9404c071), not from live data.

## Dec 31: which modes matter, Squads at its own length, the Weekly Cup's prizes
Status: sent to the director, waiting for a pick. Nothing built.

| Mode | What lasts if you win | Read today | Matters? |
|---|---|---|---|
| Squads | its own rank, bonus coins by place, crates | own picks, the crowd's score with no crowd rates, the crowd's review and pool | yes |
| Weekly Cup | up to 24,000 coins and a chest | 1 v 1's rules; the deep check on winners' games, then a person signs | yes, the most |
| Raids (public queue) | coins, boss tokens | the crowd's rules | little |
| Boss Battle party, Hidden Boss's room | at most 30 coins a day | results kept, moves not read (teammates see each other's picks) | no |
| Battle Tower | the same 30 coins, tickets, a boss unlock; a party's 4 crates once | results only, the boss results guard | once it has a leaderboard |
| Dungeon | Santa's and the Snowman's prizes, once an account | server-run fights, held unless the match reads clean | no |
| Auto chess, Colosseum | nothing | nothing | no |

**Squads writes one record a lobby,** so its records are longer than 50 v 50's: about 23, 60 or 90 picks by the round a squad goes out (an estimate).
Simulated: 1,000 a kind, 10 matches, no crowd, 50 v 50's positions, records mixed 1/2, 1/4, 1/4. Reviewed per 1,000:

| Who | Today, 50 v 50 length | Today, Squads | Average of claude/fair-reviews, Squads |
|---|---|---|---|
| Honest 2000 / 2400 / 2700 | 47 / 104 / 212 | 52 / 96 / 320 | 1 / 1 / 22 |
| Engine every move | 1,000 | 1,000 | 1,000 |
| Engine in hard positions only (a 1500) | 867 | 989 | 972 |
| Engine on 20 to 40% of moves (a 1900) | 194 | 181 | 16 |

Honest players pooled at Squads' mix: 0 of 1,000 a kind; finalist-length records alone, 11 per 1,000 at 2700. The average rule was applied to the sim's
scores, not run from its branch. Direction: Squads needs no bars of its own once claude/fair-reviews is in.
Cheapest real numbers: with no crowd, a Squads record is one person's scored moves, so the people lane's real games cut to 23, 60 and 90 picks would give
the honest rate. Not checked: whether their judged moves are kept.

**The Weekly Cup's prizes** wait for the deep check and a person's sign-off; nothing is paid before. 8 winners × 7 games is about 2.2 hours of reads on one
loop, 3.4 with the 4 players below them (an estimate, with nothing else at the front of the queue). After 72 hours a prize can be signed off with a note.
To fix:
1. The sign-off doesn't look at the winner's case: a prize should wait while its winner is in review, pooled or locked. (Before any automatic sign-off.)
2. The silent pool doesn't cover the Cup.
3. The card shows a case's status, not how close the Cup games read to the bar.
