Title: Bots without Maia are as strong as they say

A town bot, or the bot in the 1 v 1 queue, plays Maia at its rating. While she loads, or where she can't run, it played Stockfish at that
rating, 1320 at least. Measured, that made the 700 bot a little too strong and every bot from 900 up too weak.

The bot's score against a Maia player of the same rating (50% is right), 98 games a cell, each good to about 5 points:

| Rating | 600 | 700 | 900 | 1100 | 1300 | 1500 | 1700 | 2000 | 2300 | 2500 |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| Before | – | 58% | 35% | 22% | 8% | 21% | 34% | – | 42% | – |
| Now | 47% | 52% | 46% | 58% | 48% | 49% | 55% | 51% | 53% | 51% |
| With Maia | – | 54% | – | 40% | – | 51% | – | – | – | – |

**What changed**
- `BOT_STAND_IN` (settings.ts): without Maia, bots up to 2500 draw one of Stockfish's scored moves (`botStandIn`, chess `duel/`), from a
  40,000-node search. It names every value the bots use and reads none of the bosses' (`BOSS_STAND_IN`), so neither ever moves the other.
- A Maia that is loaded but late (past 1.5 s, or the bot's think if longer) gives way to the stand-in. It was a random legal move after 4 s
  more; a random move is now only for when no engine answers.
- `packages/sim/scripts/town-bots.ts`: the sim. Report `reports/town-bots.md`; decision `docs/decisions/2026-12-24-town-bots-no-maia.md`.

**What players see:** no screen or text changes. Without Maia, bots from 900 up play stronger than before and the 700 one a little weaker.

**Not covered:** a queue bot over 2500 still plays Stockfish, with Maia or without, as before. How often real players' devices play without
Maia isn't known: nothing records it. The search's time on a real phone wasn't measured.

**Tests:** none removed. `bot-draw-offer.test.ts`: its fake Stockfish now also answers the stand-in's search; two checks added (who plays at
which rating; Maia ready but silent never gives a random move). New `duel-bot-stand-in.test.ts`: any change to `BOSS_STAND_IN` leaves the
bots' moves alone. With main merged in (#1764 included), the typecheck and every core and app unit test pass. No e2e spec changed.

**Lane:** targeted. These games move no rating, pay no coins and send the server nothing, so not the full lane.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvJLZhacTYm1t5MHbH
