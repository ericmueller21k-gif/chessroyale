# What sits around the board, in every mode: measure it, then draw it right (pictures only)

Read `rules-common.md` first. Work on `stills/board-edges` (pictures, never merges); no change to the game yet: Eric sees the pictures first.

**Eric, Dec 30 (message 193), on the 1 v 1:** "Why do I feel like this shit keeps drifting away from the board? … see where the top of the clock box is? Everything else should be that same distance from the
board. Like the top of the pieces … And then same at the top of the board … We just end up wasting all that space, and it just looks bad. … And now you're gonna have to check for the other ones. I don't care if
it's a 1v1 or a 50 versus 50, everything around the board should look nice. It's not random distances from it. There's not random boxes."
And messages 191 and 192: captured pieces belong in every mode, beside the board, with nothing moved by them.

The 1 v 1 is decided and being built by another helper on `claude/captured-pieces`: `pics/board-edge-phone.png`, `pics/board-edge-computer.png`, and part 2 of `captured-pieces.md`. Use the same rules everywhere.

1. **Measure.** Every screen with a board: 50 v 50, Solo Boss Mode and raids, the two-board fight, the Hidden Boss's phases, Squads' three boards and Relay, Auto Chess, Battle Tower, dungeon and town fights, puzzles, a watched game, the
   replay and the tutorials. All 8 KEY_SIZES. For each thing beside the board (names, clocks, bars, hearts, status lines, buttons, figures): how far its ink (not its box) is from the board's edge, above, below and at
   the sides, and whether its left and right line up with the board's. One table, the worst first, with the code line that sets each distance. Say why it drifts: which shared rule or padding each comes from.
2. **Draw.** For each mode where it looks random: today beside your proposal, one phone (390x844) and one computer (1366x768), with the captured pieces in place, then the smallest phone for the tightest one. One distance around the board,
   no box that isn't needed, the space saved goes to the board. Where captured pieces can't fit without moving something, say so plainly and show the best option.
3. **How it would be built:** the fewest lines: one shared distance all modes read, not a fix per mode. Which rules in `docs/rules/eric.md` and which guard tests it touches (`board-layout`, `boss-side`, `desktop-board`, `squads-three-boards`,
   `boss-bar-same` and others): a proposal that breaks one of his rules is out, one that needs a guard test changed says so.

Figures keep their sizes and their scale against each other, and may overlap the board as today. A boss's power that takes pieces away isn't a capture. The dock's status box, chat and the
answers' places stay where Eric put them unless the distance is the only change.
Send me: the table, the pictures' names (look at every one yourself first, at full size), and the build plan in ten lines. I pass the pictures to Eric.
