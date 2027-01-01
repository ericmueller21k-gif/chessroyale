# A player moved by mistake, still in the pool after 21 games (the proof helper, Jan 1, 14:54Z)

**The residents run ended red: he was still in the pool after 21 games** (1.9 hours, 30 residents online, at 0c9daeabe). All 21 opponents were residents, and each search took 61 to 92 seconds.

**Sentence for the PR body (the PR is merged, so only if you want it there):** "The residents test has not passed yet: a player moved by mistake was let out by the server after 7 pool games in one run (the test then hit its own time limit), and was still in after 21 in the next. An earlier run with 10 residents online ran out of opponents."

**What I lost:** the server deletes its database when it stops, and my notes script then replaced my own copy with an empty file. So games 1 to 17 are complete, but for 18 to 21 I only have the log. I don't know his final evidence, or whether he reached the 20 read games that send a case to a person.

**His 21 games**
- He's a Maia 1500. His two engine games left him at 1750 (deviation 256), so the pool reads him at level 2263 throughout.
- Ratings are from before the game; `*` means the opponent's after it.
- "Counted" and "evidence" are the release's own numbers, recomputed from the database at game 17, so these are not what the server saw at the time. "Later" leaves out each game's first 4 counted moves.
- Being let out takes 4 games, 30 moves and evidence of 2, or 3.5 on "later", with nothing else against him. There is also a third way, through 10 long games with 12 counted moves each.

```
 #  him   opp    color result plies counted total evid.  later
 1  1750  2707   B     lost    27    2       2    0.27   0
 2  1745  1093   B     won     66    9      11   -0.13  -0.16
 3  1761  1333   W     won    103   19      30    0.35   0.50
 4  1792  1015   W     lost   108    0      30    0.35   0.50   no deep read
 5  1571  2561   B     lost    77   10      40    0.15  -0.01
 6  1569  1973   W     won     41    5      45    0.58   0.17
 7  1744  2205   W     lost    90    5      50   -0.45   0.48
 8  1723  2144   B     lost    57   10      60   -0.83   0.17
 9  1700  1761   W     lost    48   10      70   -2.59  -1.76
10  1636  2198   B     lost    91   10      80   -3.89  -2.92
11  1627  2210   W     lost   126   16      96   -2.07  -1.61
12  1627  1002   B     won     64    4     100   -1.69  -1.61
13  1633   996   B     won    102    5     105   -1.65  -1.69
14  1638  1378   W     won     97    4     109   -1.39  -1.69
15  1666   989   B     won     92   10     119   -0.26  -0.69
16  1670   761   W     won    125    6     125   -0.41  -0.87
17  1671  1117   B     won    100    2     127   -0.49  -0.87   deep read perhaps unfinished
18  1678  1118   W     won    109    ?
19     ?  2476*  W     lost    94    ?
20     ?  1161*  B     lost    29    ?
21     ?  1219*  W     lost    88    ?
```

**What stands out (one player, so leads, not causes)**
1. **Evidence barely builds.** After 127 counted moves he was at -0.49, and his highest was 0.58. The player who got out reached 2.34 in 79 moves.
2. **Three games did most of the damage:** 7, 9 and 10 took away 4.1 between them. An honest 1500 can play a run of engine-like moves, and nothing old ever drops out of the total.
3. **Few moves count:** about 7.5 a game. Seven of the 17 games gave 5 or fewer, not counting game 4. Only games 3 and 11 reached the 12 that the long-games way needs, and it needs 10 such games.
4. **Opponents are far from his rating.** Only game 9's was within 200 points. Lopsided games may be why so few moves count; I haven't tested that.
5. **Check game 4 first.** It had no deep read 76 minutes after it ended. I can't tell now whether it was never asked for or was still waiting. If it was waiting, it alone would block any release.

**For the way-out job:** the long test can go red by chance at 21 games, as you know from the 1 in 4 within 10. It should also save the database before the server stops. I can add that if you want it.
