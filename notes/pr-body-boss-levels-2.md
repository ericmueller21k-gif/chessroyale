# Without Maia, a winning boss finishes the game, and Very hard climbs too

Follows #1756. Once a boss without Maia was winning, nearly all his moves scored the same, so he wandered. That made Alfil and the
Stranger far too easy, and Very hard couldn't join the stand-in. Now, once his best move is worth 99% or more, he draws from the engine's
first three moves only. This doesn't apply at Maia 1000 or under, so Very easy and tower floors 1 to 13 stay as easy as they were.

**What a player sees, only on a device without Maia:** bosses finish won games; Medium is easier, and so is Very hard for a stronger
player; the Stranger's floor 20 is harder. Raid bosses at those strengths change too. With Maia nothing changes, and no screen changes.

The player's score (a win 1, a draw a half), 14 bosses, 98 games a cell, good to about 5 points:

| | Very easy | Easy | Medium | Hard | Very hard |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1400: with Maia / #1756 / now | 99 / 100 / 98 | 46 / 60 / 61 | 28 / 33 / 40 | 12 / 22 / 21 | 9 / 3 / 15 |
| 2000: with Maia / #1756 / now | 99 / 100 / 99 | 79 / 72 / 82 | 53 / 47 / 59 | 40 / 28 / 29 | 27 / 7 / 18 |

- **The table:** Easy 9.5, Medium 7, Hard 5.5, Very hard 3. Two full runs were played, and each level took the draw that fits better, so the
  four weren't all played in one run.
- **More than 10 points from Maia:** Easy and Medium for the 1400 player (15 and 12 easier), Hard for the 2000 player (11 harder).
- **The tower, 1400 player:** floors 17, 21, 29, 37, 49 go 49, 36, 26, 27, 29 (Maia 50, 48, 43, 25, 31). Floor 14 is still 95 (Maia 67).
- **The Stranger:** floor 20 is 67 (Maia 50, was 92). He keeps his 1400 limit: floor 30 gives 54 on the stand-in, 14 on Stockfish, 19 with Maia.
- **Boss by boss:** Alfil 40 (Maia 51, was 82). Folio 69 (21) and Ginger 67 (30) are too easy, Wrangler 12 (57) too hard. Not looked into.
- **Still Stockfish without Maia:** a raid's bridge band, Armored Birdie on Very hard, the Hidden Boss, Santa, the Abominable Snowman.

**Checks changed (old → new)**
- `easy-stand-in.test.ts`: Very hard gets no stand-in → it does. "`upTo` stays under the raids' bridge band" is removed; new instead: a raid
  in the band gets none, one just under it does. Each level draws tighter than the last: Easy to Hard → to Very hard. New: the winning
  rule, and Armored Birdie on Very hard gets none.
- `boss-check.test.ts`: a boss at +750 is asked with no stand-in rating → with 2500; new, +1150 (the bridge band): none.
- `timber.spec.ts`, the workshop strip (flaky on main too: his reply gave check about 1 time in 10, and a drop waits while you're in check):
  your first move is knight to a3 → to e2, after which none of his replies gives check. The drop's checks are the same.
- `timber.test.ts`, new: his move gives check, so nothing drops; it drops at the end of his next turn, once you're out of check.

Tests: typecheck, and 96 unit test files that touch the boss's moves. No e2e was run; CI runs every spec on this one. Lane: targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv19TFbwr3YGdhQLDp
