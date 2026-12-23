# The crash hunt, part 1: whole random battles through the real rules

Branch `claude/crash-hunt`. Boss lane.

A seeded hunt plays whole battles through the real rules code with everything mixed: one to three bosses, tower floors and items, strikes,
the king's move and saves, reloads between steps, missing and junk answers. After every step it runs the boss kit's checks and what the
screen works out (its moments, its board, the eval bar's position). 7,200 battles and about 309,000 crowd moves: no crash in the game's
code and no turn that never ends. It found two bugs, both fixed here with a failing test first.

**What a player would notice**
- On a tower floor of several, a piece another boss's power moved or took off is let go at once. Before, Gravity Well could leave Alfil's
  Tusks or Santa's Nice marked on an empty square until his turn ended (battles 530, 2348, 5749).
- The Mammoth Slam never lifts a piece when that would let his pawn promote at once (battle 596). If no other lift is left, it waits for
  his next turn, as it already did when nothing could be lifted.

**What changed**
- `slamCandidates` has the Big Bounce's promotion guard.
- `edits: true` on every step that changes the board outside a move and lacked it: the Stranger's three, all of Alfil's, the Big Bounce,
  the Repaint, the watering, the piece items and the Dice Block.
- `packages/app/test/crash-hunt.test.ts`: 24 battles in CI (about 19 s), thousands by hand with `HUNT=0:2000`.

**Changed checks** (none removed or loosened)
- Boss kit: new invariant 11, a step that changes the board outside a move must be marked `edits`.
- `alfil.test.ts`: two new checks on the Slam's promotion guard. `several-bosses.test.ts`: one new check, Gravity Well and the Tusks.

**Tested here:** typecheck, the boss kit, and the unit tests of the bosses and tower steps touched (531 pass). The kit's pairs and threes and the
e2e specs are left to CI.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvBADPK2PcQoFAQEn9
