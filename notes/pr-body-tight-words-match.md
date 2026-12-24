# Fewer words on the match screens

A line that repeated its button, title or neighbor is gone. One commit a screen, so any line can come back alone. Light lane: words, no new logic.

| Screen | Before | After |
|---|---|---|
| 50 v 50, the other team's turn: the line over a phone's board | White team is choosing · you're on Black | You're on Black |
| The same turn: the box under the board | White is choosing. Your team moves next. | White is choosing. |
| 50 v 50's last two players: that box | White is choosing. You move next. | White is choosing. |
| 50 v 50, you're cut: under Spectate and Leave the match | You're watching the live board, who's left and the scores. Leave any time from the gear. | (gone) |
| Resign? in a 50 v 50 with bots | The match ends here for you and counts as a loss. | It counts as a loss. |
| Resign? online | You'll leave this match and it counts as a loss. A bot takes your seat. | It counts as a loss. A bot takes your seat. |
| Resign? in Squads | You'll leave the lobby and it counts as a loss. A bot plays your seat for the Rooks. | It counts as a loss. A bot plays your seat for the Rooks. |
| Resign? alone against a boss | The game ends here and counts as a loss. | It counts as a loss. |
| Leave the match? before it counts | You'll go home. Nothing goes on your record. | Nothing goes on your record. |
| Leave the match? in the votes, online | You'll go home, and a bot takes your seat. | A bot takes your seat. |
| Squads, Pairs: under Lock in my pick (computer, tablet) | Pick your partner's move too and it plays for sure, using a token. You can change until you lock in. | You can change until you lock in. |
| Squads, the final: under Lock in my vote (computer, tablet) | The most picked move plays; a tie, a coin. You can change until you lock in. | You can change until you lock in. |
| Squads, a bot has your seat | After 3 missed moves in a row a bot took over, so your squad isn't left short. | After 3 missed moves in a row a bot took over. |
| 1 v 1's vote on a phone | Drag your pawn: Bullet, Blitz or Rapid | Drag your pawn to vote |

On a phone the cut screen now shows both sides' names whole; the note had pushed the buttons over them. A cut player on a computer still reads "You're watching." in the box, since a computer has no line over the board.

**Changed checks (none guards a rule in eric.md)**
- `resign.spec`, `dungeon-santa-arrival.spec`, `dungeon-santa-fight.test`: the old confirm words → the new ones.
- `crowd.spec`: "you're watching" → "You're watching". `crowd-scoring.spec`: the fit check's longest line → "White is choosing. You're watching."
- Removed from `crowd-scoring.spec`: the last two players' box says "You move next." (the line is cut).

**Run here:** typecheck; the four unit test files these words touch; `resign`, `crowd-scoring`, `dungeon-santa-arrival`, `squads-v2`, and one test each of `crowd` and `crowd-play`, all green. The 50 v 50's line and box were looked at in all eight key sizes and at 320 px: whole, nothing moved.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrqwUmUwsZhyw64F9A
