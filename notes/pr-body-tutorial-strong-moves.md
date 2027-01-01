# 1 v 1 tutorial: strong moves lead to the report, and the fake rook move is gone

Eric, Jan 1: "I want to pull out the part where the rook makes like a fake move in the 1v1 tutorial." Lane: targeted. Still hidden from players (`TUTORIAL.live`).

**What a player sees now, after bringing the queen out**
1. Knightowl answers with a real move, the engine's first choice (Qf6): "Wait a second." "Those are strong moves for a Wood player."
2. "If a player ever seems too good, you can report them." "Tap their name." It opens the report sheet, with its two lines as before.
3. "Now let's take a deeper look at Knightowl." "HunChess AntiCheat, a system we built ourselves, does this on its own."
4. The board goes back a move with three choices drawn: "These are an engine's three best moves here, and Knightowl played the first one."
5. They play the third: "Some cheaters play the second or third one to look human." "Our system looks for that too."
6. The check picture, the example case and Rank Protection, as before. The report step is no longer after the case.
7. New step `game`, the pushed pawn lit: "Those moves were only an example, so back in our game Knightowl pushes a pawn instead." Then "Take it with your bishop."

- You and Knightowl borrow Wood III in place of Gold III (plates, Ranks list, end page: 45 to 66 of 80 RP).
- On a computer his box stays off the square a move goes to. It half covered the pawn he was talking about.

**Removed:** the impossible move with its lines, `MOVES.cheat`, `CHEAT_PATH`, `forced`, the `cheat` moment and `.tut-duel-path`.

**Changed checks (old → new)**
- `tutorial-duel.test.ts`: "the impossible move is one the rules refuse" → removed with the move.
- same file: they play the engine's third choice → they play its first, then its third, and the game goes on with none of the three.
- same file: new, the steps from the queen's move to `take` are in this order.
- `tutorial-duel.spec.ts`: steps seen `impossible`, `undo`, …, `flagged`, `sheet` → `strong`, `sheet`, `deeper`, `engine`, …, `flagged`, `back`, `game`.
- `i18n.test.ts`: its sample line `tutorial.duel.stop` → `tutorial.duel.wait`.

Tests: unit suites of app, server and core; `tutorial-duel.spec.ts` on phone and desktop; the narrator box rules for this part at every key size.
