# Part 1, 50 v 50: the script (Dec 23, as built; the English waits for the director's word that it's settled)

**Changed Dec 26 (#1850), older lines below:** vote 2 is Normal and the game starts from move 1 (new seed 753); the clock on move 2, the power-up
on move 14 (Qxf3); then the whole list: 17th to 5th, "up 12 places", the streak flame. Truth: `docs/decisions/2026-12-26-tutorial-normal-start.md`.

**Numbers in {braces} are read from settings or from the match itself.** Each line in quotes is one text box and waits for a tap, except where the player's
own tap goes on. "Lit" is what the light shows while the rest dims. "Only" is the one thing that glows and answers a tap.

**The match behind it:** the real match rules (`MatchRunner`) with 99 fixed bots, a fixed game and its scores worked out ahead of time, so every score, place
and cut on screen is what the real game would give. You play White. The middle options win: Majority, Random opening, Blitz 5+3. The game goes from move 5 to
a checkmate in the 1 v 1, and the last move is yours. No engine, server, XP, coins, rank or history.

| # | Step | On screen | Lit | He says | You do |
| --- | --- | --- | --- | --- | --- |
| 1 | `shrink` | Your pawn shrinks from the opening onto the vote board; the other 99 fade in around it | nothing | "This is 50 v 50. {100} players play one game of chess, as two teams of {50}." | tap |
| 2 | `vote-pick` | Vote 1, "How are moves picked?" | the middle square | "I'll get to how it works in a moment. First, put your pawn on the lit spot." | **only** the middle square |
| 3 | `vote-pick-won` | The others walk to theirs, the middle wins, its banner | the winning card | "Looks like this one will be {Majority}. Your team's top pick usually gets played." / "Both teams vote. If you don't, your pawn goes along with the winner." | tap |
| 4 | `vote-start` | Vote 2, "How does it start?" | the middle square | "Next is how the game starts. Take the middle again." | **only** the middle square |
| 5 | `vote-start-won` | The same walk and banner | the winning card | "{Random opening}. The first {4} moves for each side come from a real opening." | tap |
| 6 | `vote-speed` | Vote 3, "How fast?" | the middle square | "Last one: how much time everybody gets." | **only** the middle square |
| 7 | `vote-speed-won` | The same, then the pieces drop in and the opening plays out | the winning card | "{Blitz 5+3}. You get {5} minutes for the whole game, plus {3} seconds every move." | tap |
| 8 | `board` | The real game screen, move 5, your turn | the board | "Here's the game. You're White, along with {49} teammates." / "On your team's turn, all of you pick a move at the same time." | tap |
| 9 | `pick` | The same | the glowing piece, then its square | "Go ahead and play this one." | **only** the piece, then the square |
| 10 | `picks` | Your teammates' picks come in over the board | the board | "Now you can see what your teammates picked." | tap |
| 11 | `count` | The reveal: bars count up, the move is played | the vote box | "{37} of {50} picked {d3}, so your team plays it." / "When a team is split, its 2nd or 3rd choice sometimes gets played." | tap |
| 12 | `score` | The reveal, held | your score's line | "This is what your pick scored. The closer you are to the best move, the more you get." / "You're scored on your own pick, even when your team plays something else." | tap |
| 13 | `scoreboard` | The reveal, held | the scoreboard | "This list ranks your team by score. Right now you're number {16} of {50}." | tap |
| 14 | `black` | Black's 50 choose, their picks come in, their move is played | the board | "Black's team picks next, and you get to watch." | tap |
| 15 | `chat` | The same, held | the chat (its tab on a phone) | "You can use the chat any time, with your team or with everybody." | tap |
| 16 | `clock` | Move 6, your turn | the clock | "This is your clock. It shows the time for this move, then your time for the whole game." / "If you run out, a move is picked for you and you score the same as your team's worst pick." / "Miss more than {3} moves in a game and you're out, so stay with us." | tap |
| 17 | `power` | The same | the power-up button | "This move is harder to find. Try a power-up." | **only** the power-up |
| 18 | `power-shown` | The best moves as arrows | the board | "It shows you the {3} best moves for this turn. You get {3} power-ups for the whole game." | tap |
| 19 | `power-pick` | The same | the piece, then its square | "Take the best one." | **only** the piece, then the square; the reveal plays |
| | `ahead` | The reveal, held | nothing | "Let's skip ahead a little." | tap |
| 20 | `late` | The kit's transition, then move 14, the scoreboard full of scores | the top line's cut count | "It's move {14}, and the first cut comes right after it." / "The {16} lowest scores on each side are about to be knocked out." | tap |
| 21 | `line` | The same | the cut line's score | "Anybody under this score is in trouble." | tap; the last pick plays by itself |
| | `line-safe` | The same screen | the scoreboard | "You're safe at number {9}." | tap |
| 22 | `cut` | The real cut: the gavel, the names, the slash. No box until it's done | then the count of who's left | "{32} players are out, and you're still in." / "Everybody who's left keeps half of their score, so the ones behind can still catch up." | tap |
| 23 | `cut-out` | The same | nothing | "If you're ever cut, you can stay and watch or leave. You keep your place either way." | tap |
| 24 | `cuts` | The same | the stages still to come | "There are {8} cuts in all. They go on until one player is left on each side." / "Along the way, the players still in vote on whether to start over, and later on the time." | tap |
| | `ahead-end` | The cut, held | nothing | "Let's skip ahead to the end." | tap |
| 25 | `final` | The kit's transition, the "1 V 1!" banner, then move {43} | the board | "It's down to you and {Pawn Island Isla}. From here, whatever you pick gets played." | tap |
| 26 | `mate` | The same | the piece, then its square | "You have a checkmate. Go get it." | **only** the piece, then the square |
| 27 | `won` | Checkmate on the board | the board | "Checkmate! That wins it for your whole team, even the players who were cut." / "If there's no checkmate by move {60}, the side that's clearly ahead wins, or it's a draw." | tap |
| 28 | `podium` | The real end screen | the podium | "The last player left on the winning side comes in 1st. The longer you last, the higher you finish." | tap |
| 29 | `xp` | The same | the XP | "Full games give you XP, and wins give you more. Every {2} levels, you get a crate and a key." | tap |
| 30 | `rank` | The same | the rank's row | "Your 50 v 50 rank depends on where you finish and how well you pick." / "This one was only practice, so it doesn't change your XP or your rank." | tap |
| | | The kit's end card: "Next: 1 v 1" or "Finish later" | | | |

**Length:** tapping through as fast as it allows takes about 75 seconds, plus the reading.

## Checked against the code
- Majority: 70% of the team's picks or more is always played, else one of the top 3 is drawn (`crowdSureShare`, `crowdPlayedFromTop`), so "usually" and "sometimes" hold.
- No vote: you join the winner after the count (`closePregameVote`). It isn't random and doesn't change the result.
- A miss scores as the team's worst pick; the 4th removes you (`CROWD_MISSES.allowed` 3).
- The cut: 50 to 34 a side after move 14 (`CROWD_CUTS`), half of each score kept (`crowdCarry`). A tie at the line goes through, so the count he says is the match's own.
- The end: move 60, then the engine's verdict at 75% (`crowdMoveLimit`, `crowdLimitWin`).
- Players who were cut still get the win with their team (`humanResults`: `teamWon` is the side's, cut or not).
- A crate and a key every 2nd level (`XP.levelRewardEvery`).

## What it repeats from a first game's coaching (`crowd-coach.ts`, left as it is)
All three of its lines: how to pick (steps 8 and 9), the score (step 12) and the first cut (step 20). A player who finished this part still reads them in their first two games.

## For the director
1. **You win in the tutorial.** The last pick is a checkmate you play yourself. It ends the part on a high note and shows how a side wins. Say so if you'd rather it be someone else's.
2. The votes during the game get one sentence (step 24), with no screen of their own.
