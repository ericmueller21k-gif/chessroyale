# The boss tutorial: pick a champion on the board, and see its save

Eric, Dec 30. Targeted lane. `TUTORIAL.live` stays false, so only admins and test servers see it.

**What a player sees**
- After Hollow and his song, the board is empty. The 12 champions for sale land on it, the others dim and the light goes to the Turtle. You tap him, he goes to his place beside your pawn, and the pieces appear.
- He fights beside you in this part only, for everyone and on every replay. Your own champion doesn't change, on the device or the server.
- Near the end, after Play move, you're asked to play a bad move (your queen to g4). The Turtle steps in and takes it back. Then you play the checkmate yourself.
- **The save is the real rule.** It can't fire while a square is dark, and Hollow always has one, so the narrator says so and turns the lights on for that turn.

**New lines**
- "We could use some help with this one." / "These are champions. One of them can fight beside you in a boss battle." / "This Turtle looks like a strong ally. Let's pick him."
- "He's with you for this battle. You can win your own champions and switch between them in your inventory."
- "He can't do that while squares are dark, so I'll turn the lights on for a second." / "Here's a bad move, but play it anyway. Put your queen where his bishop can take it."
- "You would have lost your queen, so the Turtle stepped in and took the move back." / "That took all he had. A champion helps when you need it, but winning is up to you."
- Reworded: the crowns, late, champion and save lines. "By now Hollow covers bigger parts of the board." moved to after Play move.

**Cut:** "This is your side: your pawn and your champion." with the frame round it, and "You can switch to a different champion in your inventory."

**Length:** about 45 s longer, a little over the 40 s asked. This is an estimate: 108 more words at reading speed, 2.5 s for the scene, about 12 s from the bad move to the next line.

**Frames at 390 x 844:** worst 17 ms for the drop and the pick. With the CPU slowed 4x: mean 17 ms, worst 33 ms. Measured before the last edit, which only let the light find the fallen champion.

**Changed checks, old to new**
- `tutorial-boss.spec.ts`: the song test with Music off waits for `help`, was `bar`. The box test covers `clock` and `champion`; `yours` is gone with its step. The board-stays test starts at `mate-to`, was `play`. The full walk also expects `saved`, and its "nothing is kept" check covers champion keys too.
- `tutorial-boss.test.ts`: `late` ends at `PLY.late`, was `PLY.end`. New: the bad move, Hollow's answer and the mate stand where the script says.
- **New e2e:** the empty board, no champion still falling after quick taps, the Turtle beside you, the save, and your own champion as it was.

**Tested here:** typecheck; all app, server and core unit tests; `tutorial-boss`, `tutorial-box`, `tutorial-box-boss` and `tutorial-still-boss` on phone and computer. By hand: a return at four of the new steps, Save & exit, reduced motion.

**To know:** at 360 x 640 the narrator's box covers the fallen Turtle during the queen line; the next line moves it and lights him. Stills and key-size sheets: branch `stills/tutorial-champion`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvrN8swVhLRfAweHpn
