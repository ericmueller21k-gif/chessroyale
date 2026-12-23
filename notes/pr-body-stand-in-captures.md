The easy stand-in takes pieces as often as Maia's Very easy, so Dash's Clock Slap comes again

**Cause.** Without Maia, a weak boss plays the easy stand-in (#1707). It took a piece on 11% of the turns it could as Dash, where Maia took on
21%. Dash slaps only after a capture, so his Clock Slap came in 9 of 40 battles against an 800 player (Maia's 21 of 36).

**Change.** Two numbers in `BOSS_STAND_IN`, no power touched. `captures: 2`: a capture is twice as likely as its score alone makes it
(`easyDraw`). The draw at 600 goes from 60 to 120, looser, because taking more pieces won him more battles.

**Player-visible changes:** only where Maia isn't running. Very easy bosses take pieces more often, and Dash's Clock Slap comes about as often
as with Maia. Santa's draw on the server is unchanged.

**Dash and Chandy at Very easy, 40 battles a cell (Maia 36 and 30)**
| | Before | Now | Maia |
| --- | --- | --- | --- |
| Took a piece when he could, 800 / 600 player | 13% / 19% | 21% / 24% | 22% / 26% |
| Player won, 800 / 600 | 80/80, 74/80 | 78/80, 75/80 | 68/72, 56/60 |
| Clock Slap came, 800 / 600 | 9/40, 21/40 | 19/40, 24/40 | 21/36, 20/30 |
| Chandy's lock-on came, 800 / 600 (known, left as it is) | 21/40, 30/40 | 22/40, 29/40 | 27/36, 21/30 |

Tower floor 6: 58 of 60 before and now. Floor 13: 19 of 60 → 23 of 60.

**Checks changed, old → new**
- `stranger.test.ts`, "his Frostfire waits from each storm's warning…": played with the stand-in on → plays its recorded game (`recordedGame`),
  every check the same. With the new draw his strikes kept their cadence (27, 31, 35, 39), but the battle ended at move 39, before the fifth.
- New in `easy-stand-in.test.ts`: the lean to captures, en passant included, and none in Santa's draw.
- With main (5899b3458) merged in: typecheck clean, whole unit suite 11,221 passed, 6 skipped, 0 failed. No e2e run locally.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuHmJdwVRQ2Mk8r19W
