# Without Maia, the boss levels climb as they do with her

While Maia is loading, has failed or can't run on a device, every boss level from Easy up played Stockfish with no blunders. Easy was
about as hard as Hard is with Maia. The easy stand-in now covers Easy, Medium, Hard and the tower's Maia floors too.

**What a player sees, only on a device without Maia:** easier bosses at Easy, Medium and Hard and from tower floor 17, and slightly easier
ones between Maia 750 and 1000. Raids and Crowd bosses in that range too. No text or screen changes. With Maia nothing changes.

The player's score (a win 1, a draw a half), 14 bosses, 98 games a cell, good to about 5 points:

| | Very easy | Easy | Medium | Hard | Very hard |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1400: with Maia / before / now | 99 / 100 / 100 | 46 / 11 / 60 | 28 / 10 / 33 | 12 / 4 / 22 | 9 / 3 / 3 |
| 2000: with Maia / before / now | 99 / 100 / 100 | 79 / 12 / 72 | 53 / 10 / 47 | 40 / 10 / 28 | 27 / 7 / 7 |

- **The tower:** floor 17 went from 6% to 61% (50% with Maia). One-boss floors 13, 17, 21, 29, 37, 49 now go 71, 61, 45, 39, 35, 32.
- **Further than 10 points from Maia:** Easy for the 1400 player (14 easier), Hard and Very hard for the 2000 player (12 and 20 harder).
- **Very hard stays on Stockfish.** On the stand-in it would be as easy as Hard for the 1400 player.
- **The Hidden Boss, Santa and the Abominable Snowman are unchanged:** a new `own` limit in the setting keeps them off the stand-in.
- **The Stranger** is on it up to 1400. Floor 20 is much too easy (92%, 50% with Maia); from floor 30 he stays on Stockfish (10%, 19% with Maia).
- Medium was measured twice: 25% and 41% at a draw of 5, too close to Hard, so it went to 5.5 and was played again on new seeds.

**Checks changed (old → new)**
- `easy-stand-in.test.ts`, above `upTo`: Medium and floor 20 get no stand-in → Very hard and floor 51 get none. New: Easy to Hard and every
  Maia floor get it, the three bosses never do, the Stranger's limit, each level and floor draws no looser than the one below, and `upTo`
  stays under the raids' bridge band.
- `boss-check.test.ts`: a boss at +500 is asked with no stand-in rating → with 2000; at +750, none.
- `crowd.test.ts`, "boss raid: humans only…": the same checks, now with the stand-in off, as other recorded games are. **This file also
  holds a guard of Eric's rules ("50 v 50's misses"), which is untouched.**

Also: `tower-sim.ts` has `levels` and `scores`, which play every level over the batch runners.
Tests: typecheck, and the 95 unit test files that touch the boss's moves. No e2e was run; CI runs every spec on this one.
Lane: targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv19TFbwr3YGdhQLDp
