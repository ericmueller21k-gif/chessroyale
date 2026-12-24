# The town's and the queue's bots without Maia (Dec 24, 2026)

`packages/sim/scripts/town-bots.ts` on GitHub's runners: plain games from the start position, no clocks, the bot against a player who is
Maia at the bot's own rating, colors in turn. The bot's score: a win 1, a draw a half. 50% is as strong as it says. 98 games a cell, so a
cell is good to about 4 or 5 points (one standard error).

## Before, now, and with Maia

| Bot's rating | Without Maia, before (Stockfish) | Without Maia, now | With Maia |
| ---: | ---: | ---: | ---: |
| 600 | – | 47% | – |
| 700 | 58% | 52% | 54% |
| 900 | 35% | 46% | – |
| 1100 | 22% | 58% | 40% |
| 1300 | 8% | 48% | – |
| 1500 | 21% | 49% | 51% |
| 1700 | 34% | 55% | – |
| 1900 | 35% | – | – |
| 2000 | – | 51% | – |
| 2100 | 41% | – | – |
| 2300 | 42% | 53% | – |
| 2500 | – | 51% | – |

The "now" column is the shipped table on new seeds, after the tuning below. With Maia the two sides are the same player, so 50% is right by design; the cells played check the sim (1100's 40% is two standard errors out).

Stockfish's strength setting stops at 1320, yet at 1320 it's about a match for Maia 800 (between 700's 58% and 900's 35%), and at 1300 it
scored 8%. So without Maia the 700 bot was a little too strong and every bot from 900 up too weak. The bosses are another case: without
Maia they played Stockfish at much higher settings (`levelForMaia`: Maia 1300 is his level 2283).

## The draw's value, tried at each rating

| Bot's rating | Draw: score |
| ---: | --- |
| 600 | 8: 57%, 12: 41%, 16: 27% |
| 700 | 7: 56%, 9.5: 38%, 12: 28% |
| 900 | 8: 44%, 10: 31%, 12.5: 11% |
| 1100 | 7.5: 50%, 9: 36%, 11: 18% |
| 1300 | 6.5: 54%, 8: 41%, 10: 23% |
| 1500 | 5: 56%, 6.5: 43%, 8: 28% |
| 1700 | 4.5: 58%, 6: 46%, 7.5: 23% |
| 2000 | 3: 56%, 4: 57%, 5.2: 45% |
| 2300 | 2.2: 60%, 3.2: 52%, 4.3: 39% |
| 2500 | 1.4: 60%, 2.1: 60%, 3: 43% |

`BOT_STAND_IN.draw` goes through where these cross 50%. The bosses' table has about 60 at 700 and 15 at 900, far too loose here. All of it
is at 40,000 nodes, the bots' own search, and with `BOSS_STAND_IN.won` (a won position above 1000: the engine's first three moves only).

## Which bots, what they pay, and how often Maia isn't there

- **In town:** 20 bots, 600 to 2500 in steps of 100 (two more for admins, 1650 and 1850). **In the 1 v 1 queue:** "Play a bot (unranked)", at
  your hidden rating. Neither moves a rating, pays coins or sends the server anything.
- **How often, for real players:** not known; nothing records it. By cause:
  - **Loading:** the main one. On a first visit at 10 Mbit/s Maia was ready after about 30 s (easy-stand-in.md). A town bot's game waits for
    her at most 20 s, then opens the vote; the queue's bot doesn't wait. So a slow line's first game can start without her. With the files saved she loaded in 1.0 s here.
  - **Too slow:** hardly ever. She answers in 74 ms here in Chromium (the median of 40; the first took 184), and is waited for 1.5 s, or the bot's
    think if that's longer.
  - **Not allowed:** nobody today (`BOSS_BRAIN.forPlayers`). A device that can't load her plays every game without her.
- **Before,** a Maia that was loaded but didn't answer within the bot's think plus 4 s got a random legal move, at any rating. Now the stand-in answers,
  and a random move is left for when no engine does.

A bot over 2500 (the queue's only) still plays Stockfish at its rating, with Maia or without, as before: not measured here.
