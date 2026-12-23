# The Boss Battle tutorial is one scripted fight with Hollow (Dec 23, 2026)

- The fight is Hollow's real rules, screens and animations on a fixed script (`packages/app/src/tutorial/boss/`). Nothing is drawn for it.
- Lights Out plays twice: once at its real speed with nobody answering, so he moves twice, then again with each round open until the
  player finds its pieces. A player sees what it is before being asked to do it.
- The clock stands still on your turn, and the script skips ahead twice, so the part takes about six minutes with the walk.
- "Play move" gives the checkmate, so the champion's menu is taught by using it. Strike gets no line: the menu says what it does.
- A skip plays the battle again from its start, unseen, with the bulb the player lost still out (`SoloDemo.tried`).
- The battle leaves nothing behind: no boss marked as met, no power tip counted, no XP, coins or history.
- A scripted battle charges no reading time to the clock and shows no move times. Dash's stall would still add its time to the clock
  shown (`stallBeat`, solo.ts); no scripted battle has him.
- Left before the end, the screen goes black under the end card: a boss's scenes run on by their own timers and sounds for as long as
  they're drawn.
