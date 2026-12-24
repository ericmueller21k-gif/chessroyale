Title: Without Maia, a decided boss battle can turn again

On a device that can't run Maia, Wrangler was much too hard, and Folio, Ginger and the tiger much too easy. 840 logged games gave one cause,
in the shared draw and not in anyone's powers: a losing boss handed over his pieces, and a winning one never slipped.

**What changes for players without Maia** (Easy and up, tower floors past 13 where a boss is meant for more than Maia 1000):
- A boss who is losing keeps playing sound moves, so he can come back.
- A boss who is ahead slips more often, so you can come back.
- No new text. Play with Maia, the bosses' powers, and floors 1 to 12 are the same; floor 13's draw moves by less than 0.1.

**The code:** `BOSS_STAND_IN.decided` replaces `won`, `ahead` is new, and the draw table is 9 / 6.5 / 5 / 2 (was 9.5 / 7 / 5.5 / 3).

**Your score, Easy, Medium and Hard together** (Maia and now: 126 games a boss; before: 168):

| | Maia | Before | Now |
| --- | ---: | ---: | ---: |
| Wrangler | 46 | 18 | 37 |
| Folio | 34 | 51 | 45 |
| Ginger | 32 | 58 | 48 |
| The tiger | 28 | 47 | 40 |
| Grex | 34 | 27 | 26 |

All bosses, Easy to Very hard: 59, 35, 20, 11 for a 1400 player (Maia 46, 28, 12, 9) and 67, 42, 33, 21 for a 2000 player (Maia 79, 53, 40, 27).
Very easy, a 600 player: 77 of 84 won, 76 before. The scores after the change are from new seeds, not the games it was tuned on.

**Known misses:** Ginger is still 16 easier than with Maia. Floor 14 is as easy as before, since its two bosses are under the rule's limit.

**Changed checks** (`easy-stand-in.test.ts`; none guards a rule in eric.md):
- "won: only the engine's first moves" → the same for won and lost, among the moves that tie.
- New: a winning boss can still slip; ahead he draws twice as loosely; neither at Very easy or floor 13.

**Tests:** typecheck, all chess and core unit tests, the handbook's and boss-check pass. No e2e run yet. Lane: targeted. The tower sim gets
`SIM_LOG` (a game's moves) and `SIM_STAND_IN` (settings to try).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuSuySE85VQH3upo5w
